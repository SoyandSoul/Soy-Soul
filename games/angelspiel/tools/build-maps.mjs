// Angelspiel – baut die festen Maps des Spiels (maps/*.json und maps/index.json)
//
// Aufruf (aus dem Repo-Ordner):  node games/angelspiel/tools/build-maps.mjs
//   --check   nur bauen und prüfen, nichts schreiben
//   --loose   Prüf-Fehler nur als Warnung melden und trotzdem schreiben (zum Ausprobieren)
//   REACH_OUT=<ordner>  schreibt zusätzlich die erreichbare Fläche je Map als JSON (zum Debuggen)
//
// Das Skript nutzt direkt shared/world.js (createMap, encodeMap, decodeMap, hash, vnoise,
// waterDistance, World.walkable …). Damit sind Lauflängen-Kodierung, Rauschen und
// Begehbarkeit garantiert identisch mit Editor und Spiel. world.js importiert 'three'
// als nackten Namen; ein kleiner Lade-Hook biegt das auf lib/three.module.min.js um.
//
// Alle Maps sind deterministisch (feste Seeds). Nach dem Bauen prüft eine Breitensuche
// mit der echten Begehbarkeit aus world.js (Wasser, Wald/Gestrüpp, Objekte, Stege),
// dass man vom Zelt aus lange Uferstrecken erreicht – beim Fluss auf beiden Ufern über die Brücke.
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const THREE_URL = pathToFileURL(join(ROOT, 'lib/three.module.min.js')).href;
register('data:text/javascript,' + encodeURIComponent(
  `export async function resolve(s, c, n) { return s === 'three' ? { url: ${JSON.stringify(THREE_URL)}, shortCircuit: true } : n(s, c); }`));
const W = await import(pathToFileURL(join(ROOT, 'shared/world.js')).href);
const { G, DECO, OBJECTS, GROUND, World, createMap, createStarterMap, encodeMap, decodeMap, hash, vnoise, waterDistance } = W;

// Die Maps wurden nach dem Erzeugen von Hand verfeinert: ohne --ueberschreiben wird nur geprüft
const CHECK_ONLY = !process.argv.includes('--ueberschreiben');
const LOOSE = process.argv.includes('--loose'); // Entwicklung: Fehler nur melden, trotzdem schreiben
const fail = msg => { if (LOOSE) console.warn('WARNUNG:', msg); else throw new Error(msg); };
const PI = Math.PI;

/* ------------------------------------------------------------------ */
/* Helfer                                                              */
/* ------------------------------------------------------------------ */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fbm = (x, z, seed) => vnoise(x, z, seed) * 0.62 + vnoise(x * 2.1 + 17, z * 2.1 - 9, seed + 1) * 0.28 + vnoise(x * 4.3 - 31, z * 4.3 + 5, seed + 2) * 0.1;

/* Abstand jeder Landzelle zur nächsten Wasserzelle (Chamfer 1 / 1,41, Wasser = 0) */
function landDistance(m) {
  const { w, h } = m, d = new Float32Array(w * h).fill(1e9);
  for (let i = 0; i < w * h; i++) if (m.water[i]) d[i] = 0;
  const pass = (z0, z1, dz, x0, x1, dx) => {
    for (let z = z0; z !== z1; z += dz) for (let x = x0; x !== x1; x += dx) {
      const i = z * w + x;
      for (const [ox, oz, c] of [[-dx, 0, 1], [0, -dz, 1], [-dx, -dz, 1.41], [dx, -dz, 1.41]]) {
        const nx = x + ox, nz = z + oz; if (nx < 0 || nz < 0 || nx >= w || nz >= h) continue;
        const v = d[nz * w + nx] + c; if (v < d[i]) d[i] = v;
      }
    }
  };
  pass(0, h, 1, 0, w, 1); pass(h - 1, -1, -1, w - 1, -1, -1);
  return d;
}

/* Objekte setzen, mit Plausibilitätsprüfung (Land-Objekte an Land, Wasser-Objekte im Wasser) */
function placer(m) {
  const wet = (x, z) => { const cx = Math.floor(x), cz = Math.floor(z); return cx >= 0 && cz >= 0 && cx < m.w && cz < m.h && m.water[cz * m.w + cx] === 1; };
  const put = (t, x, z, r = 0, s = 1, extra = {}) => {
    const info = OBJECTS[t]; if (!info) throw new Error('Unbekanntes Objekt ' + t);
    if (x < 0 || z < 0 || x >= m.w || z >= m.h) { fail(`${m.id}: ${t} außerhalb der Map (${x}, ${z})`); return null; }
    if (info.onWater === true && !wet(x, z)) { fail(`${m.id}: ${t} braucht Wasser (${x.toFixed(1)}, ${z.toFixed(1)})`); return null; }
    if (!info.onWater && wet(x, z)) { fail(`${m.id}: ${t} steht im Wasser (${x.toFixed(1)}, ${z.toFixed(1)})`); return null; }
    const o = { t, x: +x.toFixed(3), z: +z.toFixed(3), r: +r.toFixed(3), s: +s.toFixed(3), ...extra };
    m.objects.push(o); return o;
  };
  const free = (x, z, minD) => m.objects.every(o => (o.x - x) ** 2 + (o.z - z) ** 2 >= minD * minD);
  return { put, wet, free };
}

/* Natürliche Pflanzen verstreuen: Kandidaten-Zellen per Filter, deterministisch per hash */
function scatter(m, put, free, t, count, filter, k, opt = {}) {
  const cand = [];
  for (let z = 0; z < m.h; z++) for (let x = 0; x < m.w; x++) if (filter(x, z)) cand.push([x, z, hash(x, z, k, m.seed)]);
  cand.sort((a, b) => a[2] - b[2]);
  let n = 0;
  for (const [x, z] of cand) {
    if (n >= count) break;
    const px = x + 0.2 + hash(x, z, k + 1, m.seed) * 0.6, pz = z + 0.2 + hash(x, z, k + 2, m.seed) * 0.6;
    if (!free(px, pz, opt.minD ?? 1.6)) continue;
    const s = (opt.s0 ?? 0.85) + hash(x, z, k + 3, m.seed) * (opt.sr ?? 0.35);
    put(t, px, pz, hash(x, z, k + 4, m.seed) * PI * 2, s); n++;
  }
  return n;
}

/* Baumgruppe: n Objekte um (cx, cz), nur auf Rasen/Wiese mit Abstand zum Ufer */
function grove(m, put, free, land, t, cx, cz, n, R, k, opt = {}) {
  let placed = 0;
  for (let i = 0; i < n * 8 && placed < n; i++) {
    const a = hash(i, k, 5, m.seed) * PI * 2, d = Math.sqrt(hash(i, k, 6, m.seed)) * R, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
    const ix = Math.floor(x), iz = Math.floor(z); if (ix < 0 || iz < 0 || ix >= m.w || iz >= m.h) continue;
    const j = iz * m.w + ix, g = m.ground[j];
    if (m.water[j] || !(g === G.LAWN || g === G.MEADOW || g === G.BEES || (opt.thicket && g === G.THICKET)) || land[j] < (opt.minLand ?? 2.2)) continue;
    if (!free(x, z, opt.minD ?? 1.7)) continue;
    put(t, x, z, hash(i, k, 7, m.seed) * PI * 2, (opt.s0 ?? 0.9) + hash(i, k, 8, m.seed) * (opt.sr ?? 0.4)); placed++;
  }
  return placed;
}

/* Begehbarkeit wie im Spiel (World.walkable + Spieler-Radius aus Player.canStand) */
function walker(m) {
  const fake = { map: m, onDock: World.prototype.onDock, heightAt: () => -9 }; // geprüft wird nur der trockene Weg, ohne Waten
  const walkable = (x, z) => World.prototype.walkable.call(fake, x, z);
  const r = 0.22;
  const canStand = (x, z) => walkable(x, z) && walkable(x + r, z) && walkable(x - r, z) && walkable(x, z + r) && walkable(x, z - r);
  const onDock = (x, z) => World.prototype.onDock.call(fake, x, z);
  return { walkable, canStand, onDock };
}
function spawnPoint(m, canStand) { // wie Player.spawn()
  const tent = m.objects.find(o => o.t === 'tent');
  let sx = m.w / 2, sz = m.h / 2;
  if (tent) { sx = tent.x + Math.sin(tent.r || 0) * 2.3; sz = tent.z + Math.cos(tent.r || 0) * 2.3; }
  if (canStand(sx, sz)) return [sx, sz];
  for (let r = 1; r < Math.max(m.w, m.h); r++) for (let a = 0; a < 16; a++) { const x = sx + Math.cos(a / 16 * 6.283) * r, z = sz + Math.sin(a / 16 * 6.283) * r; if (canStand(x, z)) return [x, z]; }
  throw new Error('Kein Startpunkt');
}

/* Breitensuche im 25-cm-Raster vom Startpunkt aus */
function reach(m) {
  const { canStand, onDock } = walker(m), R = 4, GW = m.w * R, GH = m.h * R;
  const ok = new Uint8Array(GW * GH), seen = new Uint8Array(GW * GH);
  for (let gz = 0; gz < GH; gz++) for (let gx = 0; gx < GW; gx++) ok[gz * GW + gx] = canStand((gx + 0.5) / R, (gz + 0.5) / R) ? 1 : 0;
  const [sx, sz] = spawnPoint(m, canStand);
  const s0 = Math.floor(sz * R) * GW + Math.floor(sx * R);
  if (!ok[s0]) throw new Error('Startpunkt nicht begehbar');
  const q = [s0]; seen[s0] = 1;
  for (let qi = 0; qi < q.length; qi++) {
    const i = q[qi], gx = i % GW, gz = (i / GW) | 0;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = gx + dx, nz = gz + dz; if (nx < 0 || nz < 0 || nx >= GW || nz >= GH) continue;
      const j = nz * GW + nx; if (ok[j] && !seen[j]) { seen[j] = 1; q.push(j); }
    }
  }
  // Uferzellen: Landzellen mit begehbarem Boden neben Wasser. Erreicht, wenn ein erreichter Rasterpunkt darin liegt.
  const shoreCells = [], reachedCell = new Uint8Array(m.w * m.h);
  for (let gz = 0; gz < GH; gz++) for (let gx = 0; gx < GW; gx++) if (seen[gz * GW + gx]) reachedCell[Math.floor(gz / R) * m.w + Math.floor(gx / R)] = 1;
  for (let z = 0; z < m.h; z++) for (let x = 0; x < m.w; x++) {
    const i = z * m.w + x; if (m.water[i] || !GROUND[m.ground[i]].walk) continue;
    let nearW = false; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, nz = z + dz; if (nx >= 0 && nz >= 0 && nx < m.w && nz < m.h && m.water[nz * m.w + nx]) nearW = true; }
    if (nearW) shoreCells.push([x, z, reachedCell[i]]);
  }
  // Angelplätze: erreichte Punkte, von denen aus Wasser in 0,9–2,2 m liegt (wie Player.prompt)
  let spots = 0, dockSpots = 0;
  const wet = (x, z) => { const cx = Math.floor(x), cz = Math.floor(z); return cx >= 0 && cz >= 0 && cx < m.w && cz < m.h && m.water[cz * m.w + cx] === 1 && !onDock(x, z); };
  for (let gz = 0; gz < GH; gz += 2) for (let gx = 0; gx < GW; gx += 2) if (seen[gz * GW + gx]) {
    const x = (gx + 0.5) / R, z = (gz + 0.5) / R; let f = false;
    for (let a = 0; a < 8 && !f; a++) for (const d of [0.9, 1.5, 2.2]) if (wet(x + Math.cos(a * PI / 4) * d, z + Math.sin(a * PI / 4) * d)) { f = true; break; }
    if (f) { spots++; if (onDock(x, z)) dockSpots++; }
  }
  return { spawn: [sx, sz], seen, GW, R, shoreCells, reachedCell, spots, dockSpots, reachedArea: q.length / (R * R) };
}

/* Gesamtcheck & Ausgabe einer kurzen Statistik */
function check(m, opt = {}) {
  const enc = encodeMap(m), back = decodeMap(enc);
  if (encodeMap(back) !== enc) throw new Error(m.id + ': encode/decode nicht stabil');
  for (const k of ['id', 'level', 'waterType', 'name', 'light']) if (back[k] !== m[k]) throw new Error(m.id + ': Feld ' + k + ' geht verloren');
  if (back.flow.x !== +m.flow.x.toFixed(3) || back.flow.z !== +m.flow.z.toFixed(3)) throw new Error(m.id + ': flow geht verloren');
  let water = 0; for (let i = 0; i < m.w * m.h; i++) water += m.water[i];
  const r = reach(m), shore = r.shoreCells.length, got = r.shoreCells.filter(c => c[2]).length;
  const out = { id: m.id, size: `${m.w}x${m.h}`, water: (water / (m.w * m.h) * 100).toFixed(1) + ' %', objects: m.objects.length,
    spawn: r.spawn.map(v => +v.toFixed(2)), walkArea: Math.round(r.reachedArea) + ' m²', shoreReached: `${got}/${shore} Uferzellen (${(got / shore * 100).toFixed(0)} %)`, fishingSpots: r.spots + ' (davon auf Stegen ' + r.dockSpots + ')' };
  for (const o of m.objects) if (o.t === 'dock' && Math.abs(Math.sin(o.r || 0)) > 0.01)
    console.warn(`Hinweis ${m.id}: Steg bei (${o.x}, ${o.z}) mit Drehung ${o.r} – World.onDock() spiegelt schräge Stege, nur 0/PI sind sicher begehbar`);
  if (opt.banks) { // Fluss: Ufer nach Seite trennen
    const res = {};
    for (const [name, test] of Object.entries(opt.banks)) {
      const cells = r.shoreCells.filter(c => test(c[0], c[1])), g = cells.filter(c => c[2]).length;
      res[name] = `${g}/${cells.length} (${(g / Math.max(1, cells.length) * 100).toFixed(0)} %)`;
      if (g / Math.max(1, cells.length) < (opt.minBank ?? 0.6)) fail(`${m.id}: ${name} zu wenig erreichbar (${res[name]})`);
    }
    out.banks = res;
    // Gegenprobe: ohne Brücke darf das Südufer nicht erreichbar sein (sonst gäbe es eine Furt / Lücke im Fluss)
    const bridge = m.objects.find(o => o.t === 'dock' && o.len >= 9);
    if (bridge) {
      m.objects = m.objects.filter(o => o !== bridge);
      const r2 = reach(m), cells = r2.shoreCells.filter(c => opt.banks.south(c[0], c[1]));
      m.objects.push(bridge);
      const g = cells.filter(c => c[2]).length; out.southWithoutBridge = `${g}/${cells.length}`;
      if (g > 0) fail(`${m.id}: Südufer auch ohne Brücke erreichbar`);
    }
  }
  if (got / shore < (opt.minShore ?? 0.6)) fail(`${m.id}: nur ${(got / shore * 100).toFixed(0)} % des Ufers erreichbar`);
  if (opt.maxWater && water / (m.w * m.h) > opt.maxWater) fail(m.id + ': zu viel Wasser');
  if (opt.minWater && water / (m.w * m.h) < opt.minWater) fail(m.id + ': zu wenig Wasser');
  console.log(out);
  if (process.env.REACH_OUT) writeFileSync(join(process.env.REACH_OUT, m.id + '.reach.json'), JSON.stringify({ GW: r.GW, R: r.R, seen: Array.from(r.seen), spawn: r.spawn }));
  return { enc, reach: r };
}

/* Waldrand: Wald/Nadelwald außen, Gestrüpp als Saum. Nadelwald-Anteil wie im Außenrand von world.js (nahtloser Übergang). */
const forestType = (m, x, z) => vnoise(x * 0.1, z * 0.1, m.seed + 5) > 0.5 ? G.PINES : G.FOREST;

/* ------------------------------------------------------------------ */
/* Map 1: Waldteich (Vorlage aus world.js, fester Seed)                */
/* ------------------------------------------------------------------ */
function buildWaldteich() {
  // createStarterMap() würfelt den Seed über Math.random in createMap – hier fest, damit die Datei stabil bleibt
  const rnd = Math.random; Math.random = () => 0.512347;
  let m; try { m = createStarterMap(); } finally { Math.random = rnd; }
  m.id = 'waldteich'; m.level = 1; m.waterType = 'pond'; m.flow = { x: 0, z: 0 };
  return m;
}

/* ------------------------------------------------------------------ */
/* Map 2: Kleiner See                                                  */
/* ------------------------------------------------------------------ */
function buildSee() {
  const m = createMap(64, 64);
  Object.assign(m, { id: 'see', name: 'Kleiner See', level: 3, waterType: 'lake', light: 'morning', seed: 731905, flow: { x: 0, z: 0 } });
  m.camera = { yaw: 30, pitch: 44, dist: 16, fov: 35 };
  const { w: Wd, h: Ht, seed: S } = m, I = (x, z) => z * Wd + x;

  // 1) Seeform: unregelmäßige Ellipse + Bucht im Nordosten (durch eine Landzunge halb abgetrennt), Insel ausgespart
  const CX = 30.5, CZ = 29;
  const island = (x, z) => { const ix = (x + 0.5 - 24.5) / 3.3, iz = (z + 0.5 - 25) / 2.7; return ix * ix + iz * iz + (vnoise(x * 0.55, z * 0.55, S + 3) - 0.5) * 0.7; };
  const bay = (x, z) => { const bx = (x + 0.5 - 50) / 8, bz = (z + 0.5 - 11.5) / 5.4; return bx * bx + bz * bz + (vnoise(x * 0.3, z * 0.3, S + 2) - 0.5) * 0.5; };
  const spit = (x, z) => { // Abstand zur Landzunge (Segment Ost -> West, verjüngt)
    const ax = 61, az = 21, bx = 45.5, bz = 17, vx = bx - ax, vz = bz - az, t = clamp(((x + 0.5 - ax) * vx + (z + 0.5 - az) * vz) / (vx * vx + vz * vz), 0, 1);
    return Math.hypot(x + 0.5 - (ax + vx * t), z + 0.5 - (az + vz * t)) - (2.3 - 1.3 * t + (vnoise(x * 0.5, z * 0.5, S + 4) - 0.5) * 0.9);
  };
  for (let z = 0; z < Ht; z++) for (let x = 0; x < Wd; x++) {
    const dx = x + 0.5 - CX, dz = z + 0.5 - CZ, a = Math.atan2(dz, dx);
    let rr = Math.hypot(dx / 23.8, dz / 20.6);
    rr *= 1 + 0.08 * Math.cos(2 * a - 0.5) + 0.06 * Math.cos(3 * a + 1.3) + 0.035 * Math.cos(5 * a + 0.4);
    rr += (fbm(x * 0.11, z * 0.11, S + 1) - 0.5) * 0.3;
    const cove = ((x + 0.5 - 53.5) / 3.4) ** 2 + ((z + 0.5 - 30.5) / 2.4) ** 2 + (vnoise(x * 0.5, z * 0.5, S + 5) - 0.5) * 0.6; // kleine Bucht vor der Bienenwiese
    const head = ((x + 0.5 - 49.5) / 4.4) ** 2 + ((z + 0.5 - 41) / 2.8) ** 2 + (vnoise(x * 0.5, z * 0.5, S + 6) - 0.5) * 0.6; // Landnase im Südosten
    let wet = rr < 1 || bay(x, z) < 1 || cove < 1;
    if (island(x, z) < 1 || spit(x, z) < 0 || head < 1) wet = false;
    m.water[I(x, z)] = wet ? 1 : 0;
  }
  // kleine Wasser-Inseln und Einzel-Landzellen glätten
  for (let pass = 0; pass < 2; pass++) for (let z = 1; z < Ht - 1; z++) for (let x = 1; x < Wd - 1; x++) {
    let n = 0; for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) n += m.water[I(x + ox, z + oz)];
    if (!m.water[I(x, z)] && n >= 3 && island(x, z) >= 1) m.water[I(x, z)] = 1;
    if (m.water[I(x, z)] && n <= 1) m.water[I(x, z)] = 0;
  }
  const dist = waterDistance(m), land = landDistance(m);

  // 2) Untergrund: Rasen ans Ufer, Wiese weiter weg, Waldrand ringsum
  for (let z = 0; z < Ht; z++) for (let x = 0; x < Wd; x++) {
    const i = I(x, z);
    if (m.water[i]) { m.ground[i] = G.LAWN; continue; }
    const e = Math.min(x + 0.5, z + 0.5, Wd - x - 0.5, Ht - z - 0.5);
    const T = 2.6 + fbm(x * 0.09, z * 0.09, S + 5) * 5.2;   // Waldbreite am Rand
    const ring = 2.6 + vnoise(x * 0.2, z * 0.2, S + 6) * 1.6; // Mindestbreite des Uferwegs
    const L = land[i];
    if (e < T && L > ring + 1.2) m.ground[i] = forestType(m, x, z);
    else if (e < T + 1.4 + vnoise(x * 0.4, z * 0.4, S + 7) * 1.2 && L > ring) m.ground[i] = G.THICKET;
    else m.ground[i] = L < 2.2 + vnoise(x * 0.3, z * 0.3, S + 8) * 1.5 ? G.LAWN : (vnoise(x * 0.14, z * 0.14, S + 9) > 0.42 ? G.MEADOW : G.LAWN);
  }
  // Waldzungen im Süden und Osten, damit der Rand nicht wie mit dem Zirkel gezogen wirkt
  const blob = (cx, cz, rx, rz, g, k) => { for (let z = 0; z < Ht; z++) for (let x = 0; x < Wd; x++) { const i = I(x, z); if (m.water[i]) continue; const dx = (x + 0.5 - cx) / rx, dz = (z + 0.5 - cz) / rz, v = dx * dx + dz * dz + (vnoise(x * 0.4, z * 0.4, S + k) - 0.5) * 0.6; if (v < 1 && land[i] > 2.4) m.ground[i] = v < 0.55 ? g : (m.ground[i] === G.FOREST || m.ground[i] === G.PINES ? m.ground[i] : G.THICKET); } };
  blob(4, 31, 4, 5, G.PINES, 31);        // Nadelwald drückt im Westen bis ans Schilf
  blob(53, 59, 7, 4.5, G.FOREST, 32);     // Laubwald im Südosten
  blob(28, 61, 6, 3.2, G.FOREST, 33);
  blob(63, 30, 3.5, 6, G.PINES, 35);      // Nadelwald im Osten
  blob(24, 1, 6, 3.4, G.FOREST, 36);      // Laubwald im Norden
  blob(1, 56, 5, 6, G.PINES, 37);
  // Landzunge: Rasen, an der Wurzel Gestrüpp
  for (let z = 0; z < Ht; z++) for (let x = 0; x < Wd; x++) { const i = I(x, z); if (!m.water[i] && spit(x, z) < 0.5 && x > 44) m.ground[i] = x > 57 && land[i] > 1.4 ? G.THICKET : G.LAWN; }
  // Unterbrechung des Rundwegs: Gestrüpp reicht im Nordwesten bis ans Wasser
  for (let z = 0; z < Ht; z++) for (let x = 0; x < Wd; x++) {
    const i = I(x, z); if (m.water[i]) continue;
    const dx = (x + 0.5 - 10.5) / 4.2, dz = (z + 0.5 - 12) / 3.4, v = dx * dx + dz * dz + (vnoise(x * 0.5, z * 0.5, S + 34) - 0.5) * 0.5;
    if (v < 1) m.ground[i] = v < 0.4 && land[i] > 1.5 ? G.FOREST : G.THICKET;
  }

  // 3) Insel: Kiefern in der Mitte, Sandsaum
  for (let z = 0; z < Ht; z++) for (let x = 0; x < Wd; x++) {
    const i = I(x, z), v = island(x, z); if (m.water[i] || v >= 1.25) continue;
    m.ground[i] = v < 0.35 ? G.PINES : v < 0.7 ? G.THICKET : G.SAND;
  }

  // 4) Sandstrand im Süden (auch flaches Wasser davor wird sandig)
  for (let z = 30; z < Ht; z++) for (let x = 20; x < 50; x++) {
    const i = I(x, z), dx = (x + 0.5 - 39.5) / 7.5, dz = (z + 0.5 - 49) / 4, v = dx * dx + dz * dz + (vnoise(x * 0.45, z * 0.45, S + 11) - 0.5) * 0.7;
    if (v < 1 && (m.water[i] ? dist[i] <= 2 : (m.ground[i] <= G.SAND || m.ground[i] === G.BEES) && land[i] <= 3.2 + vnoise(x * 0.6, z * 0.6, S + 12) * 1.5)) m.ground[i] = G.SAND;
  }
  // 5) Bienenwiese am Ostufer
  for (let z = 0; z < Ht; z++) for (let x = 0; x < Wd; x++) {
    const i = I(x, z); if (m.water[i] || !(m.ground[i] === G.LAWN || m.ground[i] === G.MEADOW)) continue;
    const dx = (x + 0.5 - 56.5) / 4.2, dz = (z + 0.5 - 33) / 7.5, v = dx * dx + dz * dz + (vnoise(x * 0.5, z * 0.5, S + 13) - 0.5) * 0.7;
    if (v < 1 && land[i] >= 1.4) m.ground[i] = G.BEES;
    else if (v < 1.9 && m.ground[i] === G.LAWN && land[i] >= 2) m.ground[i] = G.MEADOW;
  }
  // 6) Kies-Lichtung fürs Camp am Südufer (Blick über den See nach Norden)
  const CAMP = { x: 28.5, z: 53.8 };
  for (let z = 0; z < Ht; z++) for (let x = 0; x < Wd; x++) {
    const i = I(x, z); if (m.water[i]) continue;
    const dx = (x + 0.5 - CAMP.x) / 6, dz = (z + 0.5 - CAMP.z) / 3.8, v = dx * dx + dz * dz + (vnoise(x * 0.6, z * 0.6, S + 17) - 0.5) * 0.55;
    if (v < 1) m.ground[i] = G.GRAVEL;
    else if (v < 1.9 && (m.ground[i] === G.FOREST || m.ground[i] === G.PINES)) m.ground[i] = G.THICKET;
    else if (v < 2.6 && m.ground[i] === G.THICKET && land[i] > 3) m.ground[i] = G.MEADOW;
  }
  // 7) Erdweg vom Camp zum Strand und zum Steg
  const path = (pts, wdt = 1.1, k = 19) => {
    for (let t = 0; t <= 1; t += 0.004) {
      const n = pts.length - 1, f = t * n, j = Math.min(n - 1, Math.floor(f)), u = f - j;
      const p0 = pts[Math.max(0, j - 1)], p1 = pts[j], p2 = pts[j + 1], p3 = pts[Math.min(n, j + 2)];
      const cr = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u * u * u);
      const px = cr(p0[0], p1[0], p2[0], p3[0]), pz = cr(p0[1], p1[1], p2[1], p3[1]);
      const ww = wdt * (0.8 + vnoise(px * 0.5, pz * 0.5, S + k) * 0.5);
      for (let z = Math.floor(pz - 2); z <= pz + 2; z++) for (let x = Math.floor(px - 2); x <= px + 2; x++) {
        if (x < 0 || z < 0 || x >= Wd || z >= Ht) continue; const i = I(x, z);
        if (m.water[i] || Math.hypot(x + 0.5 - px, z + 0.5 - pz) > ww) continue;
        if (m.ground[i] !== G.GRAVEL && m.ground[i] !== G.SAND) m.ground[i] = G.PATH;
      }
    }
  };
  path([[32.5, 52.2], [35, 51.6], [37.6, 50.6]]);                                         // Camp -> Steg
  path([[24.5, 51.8], [20.5, 50.2], [15.5, 49.6], [11.5, 46.8], [9.2, 41.5], [8.4, 36]], 0.9, 23); // Trampelpfad am Schilf entlang

  // 8) Schilfgürtel im Westen (breit), vereinzelt im Norden, Seerosen in der Bucht
  for (let z = 0; z < Ht; z++) for (let x = 0; x < Wd; x++) {
    const i = I(x, z), h = hash(x, z, 77, S), west = (CX - (x + 0.5)) / 22;
    if (m.water[i]) {
      const belt = west > 0.35 && z > 10 && z < 50 ? 1.1 + (west - 0.35) * 3.6 + vnoise(x * 0.3, z * 0.3, S + 40) * 1.5 : 0;
      if (dist[i] <= belt && h < 0.85 && (dist[i] <= 1.5 || vnoise(x * 0.22, z * 0.22, S + 43) > 0.3)) m.deco[i] |= DECO.REEDS;
      if (dist[i] <= 1 && z < 16 && x > 18 && x < 40 && vnoise(x * 0.35, z * 0.35, S + 41) > 0.58 && h < 0.7) m.deco[i] |= DECO.REEDS;
      if (dist[i] <= 1 && island(x, z) < 2.2 && x < 26 && h < 0.6) m.deco[i] |= DECO.REEDS; // Schilf an der Insel-Westseite
      if (bay(x, z) < 0.95 && dist[i] >= 2 && h < 0.5 + vnoise(x * 0.4, z * 0.4, S + 42) * 0.35) m.deco[i] |= DECO.LILIES;
    } else if (land[i] <= 1.5 && west > 0.45 && z > 12 && z < 48 && m.ground[i] !== G.PATH && GROUND[m.ground[i]].walk && h < 0.45) m.deco[i] |= DECO.REEDS;
  }
  // einzelne Seerosen-Inseln im Südwesten zwischen dem Schilf
  for (let z = 0; z < Ht; z++) for (let x = 0; x < Wd; x++) { const i = I(x, z), dx = (x + 0.5 - 16) / 2.6, dz = (z + 0.5 - 40) / 2; if (m.water[i] && !(m.deco[i] & DECO.REEDS) && dx * dx + dz * dz < 1 && hash(x, z, 78, S) < 0.6) m.deco[i] |= DECO.LILIES; }

  // 9) Objekte
  const { put, free } = placer(m);
  const shoreZ = (x, fromSouth) => { if (fromSouth) { for (let z = Ht - 1; z >= 0; z--) if (m.water[I(x, z)]) return z; } else { for (let z = 0; z < Ht; z++) if (m.water[I(x, z)]) return z; } return -1; };
  // Hauptsteg vom Strand in tiefes Wasser (Drehung PI = nach Norden)
  const jx = 38, jz = shoreZ(jx, true) + 1 + 1.3, jl = 8;
  put('dock', jx + 0.5, jz, PI, 1, { len: jl });
  if (dist[I(jx, Math.floor(jz - jl + 0.6))] < 4) fail('see: Steg endet nicht im tiefen Wasser');
  put('boat', jx + 2.1, jz - 4.6, PI - 0.16, 1);
  put('rodstand', jx - 0.9, jz + 0.9, 0.5);
  // zweiter, kurzer Steg am Nordufer (Drehung 0 = nach Süden)
  const kx = 33, kz = shoreZ(kx, false) - 1.2;
  put('dock', kx + 0.5, kz, 0, 1, { len: 4 });

  // Camp: Zelteingang nach Ostnordost (Strand und Steg), Feuer mit zwei Stühlen und Baumstamm-Bank
  const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z); // Stuhl schaut nach lokal +z
  put('tent', CAMP.x - 2.3, CAMP.z, 2.0, 1);
  const fire = put('campfire', CAMP.x + 2.0, CAMP.z + 0.7, 0);
  put('chair', CAMP.x + 3.5, CAMP.z + 1.7, face(CAMP.x + 3.5, CAMP.z + 1.7, fire.x, fire.z));
  put('chair', CAMP.x + 0.7, CAMP.z + 2.1, face(CAMP.x + 0.7, CAMP.z + 2.1, fire.x, fire.z));
  put('log', CAMP.x + 3.4, CAMP.z - 0.9, 0.25, 0.95);
  put('cooler', CAMP.x - 4.6, CAMP.z + 1.8, 0.3); put('lantern', CAMP.x - 0.7, CAMP.z - 2.5, 0); put('woodpile', CAMP.x - 5.1, CAMP.z - 1.6, 1.2);
  put('stump', CAMP.x + 5.6, CAMP.z + 2.2, 0, 1);

  // Insel-Bäume
  put('pine', 24.2, 24.6, 0.3, 1.35); put('pine', 25.8, 25.6, 1.4, 1.05); put('oak', 23.2, 26.1, 2, 0.85); put('rock', 26.4, 24.0, 0.8, 0.8);
  // Steine im Wasser
  put('waterrock', 44.4, 18.6, 1.2, 0.9); put('waterrock', 27.4, 9.8, 2.4, 0.8); put('waterrock', 41.2, 43.4, 0.7, 0.75);
  // markante Bäume und Felsen am Ufer
  put('oak', 55.4, 4.6, 0.6, 1.25); put('oak', 59.2, 44.6, 1.9, 1.15); put('oak', 7.4, 45.0, 0.2, 1.2); put('pine', 5.4, 19.4, 1.1, 1.15);
  put('oak', 41.4, 4.6, 2.6, 1.1); put('pine', 20.6, 5.2, 0.2, 1.2); put('bush', 21.4, 55.2, 1, 1.1); put('bush', 46.8, 53.2, 2.1, 0.95);
  put('pine', 12.4, 52.6, 0.7, 1.2); put('pine', 14.2, 54.8, 2.2, 1.0); put('oak', 16.6, 52.0, 1.3, 1.05);
  put('rock', 48.6, 49.6, 0.4, 1.15); put('rock', 58.0, 23.6, 1.9, 0.95); put('rock', 4.6, 36.5, 2.7, 0.8);
  put('stump', 43.2, 6.6, 0.3, 1); put('log', 57.6, 14.2, 1.2, 1); put('log', 18.4, 56.2, 2.8, 0.9);
  put('lavender', CAMP.x - 5.4, CAMP.z + 3.6, 0, 1); put('lavender', CAMP.x - 4.4, CAMP.z + 4.2, 1, 0.9); put('lavender', CAMP.x + 6.2, CAMP.z - 0.6, 2, 0.95);
  put('sunflower', 59.4, 27.4, 3.4, 1); put('sunflower', 60.2, 28.6, 3.1, 0.9); put('sunflower', 59.1, 38.8, 3.3, 1.05);

  // Baumgruppen auf den Wiesen (lockern die offenen Flächen auf, blockieren den Uferweg nicht)
  grove(m, put, free, land, 'oak', 51.5, 54.5, 3, 3.2, 11, { s0: 1.0 });
  grove(m, put, free, land, 'bush', 50.5, 52.5, 3, 3.5, 12, { s0: 0.8 });
  grove(m, put, free, land, 'pine', 8.5, 51.5, 3, 3, 13, { s0: 1.0 });
  grove(m, put, free, land, 'oak', 46, 4.5, 2, 2.5, 14, { minLand: 2.4 });
  grove(m, put, free, land, 'pine', 6.5, 22, 2, 2.5, 15, { minLand: 2.6 });
  grove(m, put, free, land, 'bush', 57.5, 45.5, 2, 2.5, 16);

  // verstreute Pflanzen am Waldsaum (Himbeeren am Gestrüpp, Blaubeeren unter Kiefern, Farn & Pilze im Schatten)
  const nb = (x, z, f) => { for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + ox, nz = z + oz; if (nx >= 0 && nz >= 0 && nx < Wd && nz < Ht && f(m.ground[I(nx, nz)])) return true; } return false; };
  const walkCell = (x, z) => !m.water[I(x, z)] && GROUND[m.ground[I(x, z)]].walk && m.ground[I(x, z)] !== G.GRAVEL && m.ground[I(x, z)] !== G.SAND && m.ground[I(x, z)] !== G.PATH;
  const notCamp = (x, z) => Math.hypot(x - CAMP.x, z - CAMP.z) > 8 && Math.hypot(x - jx, z - jz) > 3;
  scatter(m, put, free, 'raspberry', 6, (x, z) => walkCell(x, z) && notCamp(x, z) && nb(x, z, g => g === G.THICKET), 101);
  scatter(m, put, free, 'blueberry', 7, (x, z) => walkCell(x, z) && notCamp(x, z) && nb(x, z, g => g === G.PINES || g === G.THICKET) && forestType(m, x, z) === G.PINES, 102);
  scatter(m, put, free, 'fern', 9, (x, z) => !m.water[I(x, z)] && (m.ground[I(x, z)] === G.THICKET || (walkCell(x, z) && nb(x, z, g => g === G.FOREST || g === G.PINES))) && notCamp(x, z), 103, { minD: 1.3 });
  scatter(m, put, free, 'mushrooms', 6, (x, z) => walkCell(x, z) && nb(x, z, g => g === G.FOREST || g === G.PINES || g === G.THICKET), 104, { minD: 2.5 });
  scatter(m, put, free, 'bush', 5, (x, z) => walkCell(x, z) && land[I(x, z)] > 3 && notCamp(x, z) && nb(x, z, g => g === G.THICKET), 105, { minD: 3 });
  scatter(m, put, free, 'stump', 2, (x, z) => walkCell(x, z) && land[I(x, z)] > 2.5 && notCamp(x, z), 106, { minD: 6 });
  return m;
}

/* ------------------------------------------------------------------ */
/* Map 3: Fluss                                                        */
/* ------------------------------------------------------------------ */
function buildFluss() {
  const m = createMap(64, 56);
  Object.assign(m, { id: 'fluss', name: 'Fluss', level: 6, waterType: 'river', light: 'noon', seed: 260413 });
  m.camera = { yaw: 30, pitch: 44, dist: 16, fov: 35 };
  const { w: Wd, h: Ht, seed: S } = m, I = (x, z) => z * Wd + x;

  // 1) Mittellinie als Catmull-Rom-Kurve, Rand zu Rand (West -> Ost)
  const P = [[-10, 13], [0, 12.5], [9, 15], [16, 23], [22, 33], [29, 38.5], [36, 38.5], [42, 33], [47, 24.5], [53, 20], [60, 21.5], [66, 25], [76, 28]];
  const pts = [];
  for (let j = 1; j < P.length - 2; j++) for (let u = 0; u < 1; u += 0.01) {
    const p0 = P[j - 1], p1 = P[j], p2 = P[j + 1], p3 = P[j + 2];
    const cr = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u * u * u);
    pts.push({ x: cr(p0[0], p1[0], p2[0], p3[0]), z: cr(p0[1], p1[1], p2[1], p3[1]) });
  }
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    pts[i].tx = (b.x - a.x) / l; pts[i].tz = (b.z - a.z) / l;
    if (i) s += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z); pts[i].s = s;
  }
  for (let i = 0; i < pts.length; i++) { // Krümmung (vorzeichenbehaftet), geglättet
    let k = 0, n = 0;
    for (let j = Math.max(1, i - 12); j <= Math.min(pts.length - 2, i + 12); j++) { const a = pts[j - 1], b = pts[j + 1], ds = b.s - a.s || 1; k += (a.tx * b.tz - a.tz * b.tx) / ds; n++; }
    pts[i].k = k / n;
    pts[i].hw = 3.15 + vnoise(pts[i].s * 0.09, 3, S + 1) * 0.8 + Math.min(1, Math.abs(pts[i].k) * 9) * 0.35; // halbe Breite ~3,2–4,3 m
  }
  // pro Zelle: Abstand zur Mittellinie, Seite, Krümmung
  const info = new Array(Wd * Ht);
  for (let z = 0; z < Ht; z++) for (let x = 0; x < Wd; x++) {
    const px = x + 0.5, pz = z + 0.5; let best = 1e9, bi = 0;
    for (let i = 0; i < pts.length; i += 2) { const d = (pts[i].x - px) ** 2 + (pts[i].z - pz) ** 2; if (d < best) { best = d; bi = i; } }
    const p = pts[bi], side = p.tx * (pz - p.z) - p.tz * (px - p.x); // >0: links der Fließrichtung
    info[I(x, z)] = { d: Math.sqrt(best), p, side: Math.sign(side), inner: Math.sign(side) * Math.sign(p.k) > 0 ? Math.abs(p.k) : 0 };
  }
  for (let z = 0; z < Ht; z++) for (let x = 0; x < Wd; x++) {
    const c = info[I(x, z)], wob = (vnoise(x * 0.35, z * 0.35, S + 2) - 0.5) * 0.8;
    // Innenkurven etwas schmaler (Gleithang), Außenkurven greifen weiter aus (Prallhang)
    const hw = c.p.hw + wob - c.inner * 10 + (c.inner === 0 ? Math.min(0.6, Math.abs(c.p.k) * 8) : 0);
    m.water[I(x, z)] = c.d < hw ? 1 : 0;
  }
  const dist = waterDistance(m), land = landDistance(m);
  { // Breite quer zur Fließrichtung messen (Ziel 6–9 m)
    const ws = [], wetP = (x, z) => x >= 0 && z >= 0 && x < Wd && z < Ht && m.water[I(Math.floor(x), Math.floor(z))];
    for (let i = 0; i < pts.length; i += 6) { const p = pts[i]; if (p.x < 2 || p.x > Wd - 2 || !wetP(p.x, p.z)) continue;
      let a = 0, b = 0; while (wetP(p.x - p.tz * a, p.z + p.tx * a) && a < 20) a += 0.25; while (wetP(p.x + p.tz * b, p.z - p.tx * b) && b < 20) b += 0.25; ws.push(a + b); }
    ws.sort((a, b) => a - b);
    m._width = `${ws[0].toFixed(1)}–${ws[ws.length - 1].toFixed(1)} m (Median ${ws[ws.length >> 1].toFixed(1)}, 10–90 %: ${ws[Math.floor(ws.length * 0.1)].toFixed(1)}–${ws[Math.floor(ws.length * 0.9)].toFixed(1)})`;
  }

  // 2) Untergrund
  for (let z = 0; z < Ht; z++) for (let x = 0; x < Wd; x++) {
    const i = I(x, z), c = info[i];
    if (m.water[i]) {
      m.ground[i] = c.inner > 0.025 && dist[i] <= 2 ? (c.inner > 0.05 ? G.GRAVEL : G.SAND) : G.LAWN;
      continue;
    }
    const e = Math.min(z + 0.5, Ht - z - 0.5) * 1.0, ex = Math.min(x + 0.5, Wd - x - 0.5);
    const T = 3.2 + fbm(x * 0.08, z * 0.08, S + 5) * 6.5, L = land[i];
    const edge = Math.min(e, ex + 1.5);
    if (edge < T && L > 3.2 + vnoise(x * 0.3, z * 0.3, S + 6) * 1.5) m.ground[i] = forestType(m, x, z);
    else if (edge < T + 1.6 + vnoise(x * 0.4, z * 0.4, S + 7) * 1.3 && L > 2.4) m.ground[i] = G.THICKET;
    else if (c.inner > 0.03 && L < 2.6 + vnoise(x * 0.5, z * 0.5, S + 8) * 1.6) m.ground[i] = c.inner > 0.05 ? G.GRAVEL : G.SAND; // Kies- und Sandbänke in Innenkurven
    else if (L < 1.6 + vnoise(x * 0.4, z * 0.4, S + 9) * 1.2) m.ground[i] = G.LAWN;
    else m.ground[i] = vnoise(x * 0.13, z * 0.13, S + 10) > 0.4 ? G.MEADOW : G.LAWN;
  }
  // Waldinseln / Feldgehölze
  const blob = (cx, cz, rx, rz, g, k) => { for (let z = 0; z < Ht; z++) for (let x = 0; x < Wd; x++) { const i = I(x, z); if (m.water[i]) continue; const dx = (x + 0.5 - cx) / rx, dz = (z + 0.5 - cz) / rz, v = dx * dx + dz * dz + (vnoise(x * 0.45, z * 0.45, S + k) - 0.5) * 0.6; if (v < 1 && land[i] > 2.5) m.ground[i] = v < 0.5 ? g : (BLOCKING_G(m.ground[i]) ? m.ground[i] : G.THICKET); } };
  const BLOCKING_G = g => g === G.FOREST || g === G.PINES || g === G.THICKET;
  blob(55, 42, 5, 5, G.FOREST, 31);   // Laubwäldchen im Südost-Bogen
  blob(6, 30, 4.5, 6, G.PINES, 32);   // Nadelwald im Westen

  // 3) Camp auf der Wiese im Nordbogen, Weg zur Brücke
  const CAMP = { x: 26, z: 19 };
  for (let z = 0; z < Ht; z++) for (let x = 0; x < Wd; x++) {
    const i = I(x, z); if (m.water[i]) continue;
    const dx = (x + 0.5 - CAMP.x) / 7.5, dz = (z + 0.5 - CAMP.z) / 5.5, v = dx * dx + dz * dz + (vnoise(x * 0.5, z * 0.5, S + 12) - 0.5) * 0.6;
    if (v < 1) m.ground[i] = v < 0.35 ? G.LAWN : G.MEADOW;
    else if (v < 1.6 && BLOCKING_G(m.ground[i]) && land[i] > 2) m.ground[i] = G.MEADOW;
  }
  // Bienenwiese im Südost-Bogen (auf der anderen Flussseite)
  for (let z = 0; z < Ht; z++) for (let x = 0; x < Wd; x++) {
    const i = I(x, z); if (m.water[i] || !(m.ground[i] === G.LAWN || m.ground[i] === G.MEADOW)) continue;
    const dx = (x + 0.5 - 46) / 4, dz = (z + 0.5 - 45.5) / 2.8, v = dx * dx + dz * dz + (fbm(x * 0.3, z * 0.3, S + 14) - 0.5) * 1.3;
    if (v < 1) m.ground[i] = G.BEES;
  }

  // 4) Brücke: dort, wo der Fluss fast genau nach Osten fließt (Drehung 0 = Steg zeigt nach Süden)
  const bx = 32; let z1 = -1, z2 = -1;
  for (let z = 0; z < Ht; z++) if (m.water[I(bx, z)]) { if (z1 < 0) z1 = z; z2 = z; }
  for (let z = z1; z <= z2; z++) if (!m.water[I(bx, z)]) fail('fluss: Brückenspalte nicht durchgehend Wasser');
  const bStart = z1 - 1.7, bLen = Math.round(z2 + 1 + 1.7 - bStart);
  // Ufer an beiden Brückenköpfen frei machen (Wiese/Erdweg)
  const path = (pts, wdt = 1.1, k = 19) => {
    for (let t = 0; t <= 1; t += 0.004) {
      const n = pts.length - 1, f = t * n, j = Math.min(n - 1, Math.floor(f)), u = f - j;
      const p0 = pts[Math.max(0, j - 1)], p1 = pts[j], p2 = pts[j + 1], p3 = pts[Math.min(n, j + 2)];
      const cr = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u * u * u);
      const px = cr(p0[0], p1[0], p2[0], p3[0]), pz = cr(p0[1], p1[1], p2[1], p3[1]);
      const ww = wdt * (0.8 + vnoise(px * 0.5, pz * 0.5, S + k) * 0.5);
      for (let z = Math.floor(pz - 2); z <= pz + 2; z++) for (let x = Math.floor(px - 2); x <= px + 2; x++) {
        if (x < 0 || z < 0 || x >= Wd || z >= Ht) continue; const i = I(x, z);
        if (m.water[i] || Math.hypot(x + 0.5 - px, z + 0.5 - pz) > ww) continue;
        m.ground[i] = G.PATH; m.deco[i] &= ~DECO.REEDS;
      }
    }
  };
  path([[CAMP.x + 2.5, CAMP.z + 2.5], [29.5, 26], [32.2, 30.5], [bx + 0.5, z1 - 0.6]], 1.05, 19);
  path([[bx + 0.5, z2 + 1.4], [32.5, z2 + 4], [29, z2 + 7.5], [24.5, Ht - 4]], 0.95, 20); // Trampelpfad am Südufer in den Wald
  path([[bx + 0.5, z2 + 1.4], [37, z2 + 3.2], [42.5, z2 + 5.5]], 0.9, 21);

  // 5) Schilf in ruhigen Bereichen (Innenkurven, Gleithang), nicht auf Kies
  for (let z = 0; z < Ht; z++) for (let x = 0; x < Wd; x++) {
    const i = I(x, z), c = info[i], h = hash(x, z, 77, S);
    const calm = vnoise(x * 0.25, z * 0.25, S + 40);
    if (m.water[i]) {
      if (dist[i] <= 1 && c.inner > 0.012 && c.inner < 0.05 && calm > 0.45 && h < 0.8) m.deco[i] |= DECO.REEDS;
      if (dist[i] <= 1 && (x < 4 || x > Wd - 5) && h < 0.75) m.deco[i] |= DECO.REEDS; // Ränder: Fluss verschwindet im Schilf
    } else if (land[i] <= 1.5 && m.ground[i] !== G.GRAVEL && m.ground[i] !== G.PATH && GROUND[m.ground[i]].walk && ((c.inner > 0.012 && calm > 0.5) || x < 4 || x > Wd - 5) && h < 0.5) m.deco[i] |= DECO.REEDS;
  }
  // Seerosen in einem stillen Altwasser-Winkel (Innenkurve West)
  for (let z = 0; z < Ht; z++) for (let x = 0; x < Wd; x++) { const i = I(x, z), c = info[i]; if (m.water[i] && dist[i] === 2 && c.inner > 0.02 && x > 10 && x < 22 && hash(x, z, 78, S) < 0.4) m.deco[i] |= DECO.LILIES; }

  // 6) Objekte
  const { put, free, wet } = placer(m);
  for (let z = Math.floor(bStart); z <= bStart + bLen; z++) { const i = I(bx, z); m.deco[i] &= ~DECO.REEDS; m.deco[I(bx + 1, z)] &= ~DECO.REEDS; }
  put('dock', bx + 0.5, bStart, 0, 1, { len: bLen });
  // Angelsteg am Prallhang des Nordbogens (Ostteil), zeigt nach Süden
  const fx = 53; let fz = -1; for (let z = 0; z < Ht; z++) if (m.water[I(fx, z)]) { fz = z; break; }
  put('dock', fx + 0.5, fz - 1.2, 0, 1, { len: 4 });
  put('rodstand', fx - 0.6, fz - 2.0, 0.2);
  // Camp
  put('tent', CAMP.x - 1.5, CAMP.z - 1.2, 0.35, 1);
  put('campfire', CAMP.x + 1.6, CAMP.z + 1.4, 0); put('chair', CAMP.x + 2.9, CAMP.z + 0.4, -1.9); put('chair', CAMP.x + 0.4, CAMP.z + 2.7, 2.8);
  put('cooler', CAMP.x - 3.9, CAMP.z + 0.2, 0.3); put('lantern', CAMP.x + 0.2, CAMP.z - 0.4, 0); put('woodpile', CAMP.x - 3.6, CAMP.z - 3.2, 0.25);
  put('log', CAMP.x + 3.4, CAMP.z + 2.9, 1.2, 0.9);
  // Steine im Wasser: Schwelle unterhalb der Brücke, einzelne an den Außenkurven
  const rockIn = (x, z, r, sc) => { if (wet(x, z)) put('waterrock', x, z, r, sc); };
  rockIn(37.4, 36.2, 0.5, 0.8); rockIn(38.6, 38.4, 1.7, 0.7); rockIn(39.4, 36.9, 2.6, 0.6);
  rockIn(12.8, 21.8, 0.9, 0.85); rockIn(46.4, 27.8, 2.2, 0.8); rockIn(58.6, 23.4, 1.1, 0.75); rockIn(3.6, 13.4, 0.4, 0.7); rockIn(21.6, 31.6, 2.0, 0.7);
  // Bäume und Felsen
  put('oak', 36.2, 31.2, 0.4, 1.25); put('oak', 18.4, 10.2, 1.6, 1.1); put('pine', 44.4, 15.6, 0.7, 1.2); put('oak', 27.6, 45.6, 2.2, 1.15);
  put('oak', 49.8, 31.6, 0.9, 1.05); put('pine', 9.8, 21.4, 1.4, 1.1); put('bush', 30.6, 26.6, 0.2, 1); put('bush', 41.6, 22.2, 1.1, 1.05);
  put('rock', 41.4, 44.2, 0.6, 1.05); put('rock', 12.6, 30.6, 2.1, 0.9); put('rock', 58.4, 12.8, 1.1, 1); put('stump', 34.8, 28.4, 0.4, 1);
  put('log', 22.6, 23.6, 0.6, 1); put('log', 51.6, 37.2, 2.2, 0.95);
  put('lavender', CAMP.x - 5.2, CAMP.z + 2.6, 0, 0.95); put('lavender', CAMP.x - 4.4, CAMP.z + 3.6, 1, 0.9);
  put('sunflower', 50.4, 45.2, 3.3, 1); put('sunflower', 49.6, 46.6, 3.0, 0.9); put('sunflower', 42.0, 47.0, 3.4, 1.05);

  // Baumgruppen auf den Wiesen
  grove(m, put, free, land, 'oak', 39, 10.5, 3, 3.5, 11, { s0: 1.0 });
  grove(m, put, free, land, 'pine', 46.5, 9, 2, 2.5, 12);
  grove(m, put, free, land, 'oak', 8, 41, 3, 3.5, 13, { s0: 1.0 });
  grove(m, put, free, land, 'bush', 10, 37.5, 3, 3, 14, { s0: 0.8 });
  grove(m, put, free, land, 'pine', 17.5, 47, 2, 2.5, 15);
  grove(m, put, free, land, 'oak', 59, 34, 2, 2.5, 16);
  grove(m, put, free, land, 'bush', 33.5, 12, 2, 2.5, 17, { s0: 0.8 });

  const nb = (x, z, f) => { for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + ox, nz = z + oz; if (nx >= 0 && nz >= 0 && nx < Wd && nz < Ht && f(m.ground[I(nx, nz)])) return true; } return false; };
  const walkCell = (x, z) => !m.water[I(x, z)] && GROUND[m.ground[I(x, z)]].walk && m.ground[I(x, z)] !== G.GRAVEL && m.ground[I(x, z)] !== G.SAND && m.ground[I(x, z)] !== G.PATH;
  const notCamp = (x, z) => Math.hypot(x - CAMP.x, z - CAMP.z) > 7 && Math.abs(x - bx - 0.5) > 2.5;
  scatter(m, put, free, 'raspberry', 6, (x, z) => walkCell(x, z) && notCamp(x, z) && nb(x, z, g => g === G.THICKET), 101);
  scatter(m, put, free, 'blueberry', 6, (x, z) => walkCell(x, z) && notCamp(x, z) && nb(x, z, g => g === G.PINES || g === G.THICKET) && forestType(m, x, z) === G.PINES, 102);
  scatter(m, put, free, 'fern', 9, (x, z) => !m.water[I(x, z)] && (m.ground[I(x, z)] === G.THICKET || (walkCell(x, z) && nb(x, z, g => g === G.FOREST || g === G.PINES))) && notCamp(x, z), 103, { minD: 1.3 });
  scatter(m, put, free, 'mushrooms', 5, (x, z) => walkCell(x, z) && nb(x, z, g => g === G.FOREST || g === G.PINES || g === G.THICKET), 104, { minD: 2.5 });
  scatter(m, put, free, 'bush', 5, (x, z) => walkCell(x, z) && land[I(x, z)] > 3 && notCamp(x, z) && nb(x, z, g => g === G.THICKET), 105, { minD: 3 });

  // Strömung entlang der Hauptrichtung (West -> Ost), ~0,6 m/s
  const a = pts[0], b = pts[pts.length - 1], l = Math.hypot(b.x - a.x, b.z - a.z);
  m.flow = { x: +((b.x - a.x) / l * 0.6).toFixed(3), z: +((b.z - a.z) / l * 0.6).toFixed(3) };
  m._banks = { // nur für die Prüfung: Nord- und Südufer über Zusammenhangskomponenten
    north: (x, z) => info[I(x, z)].side < 0, south: (x, z) => info[I(x, z)].side > 0 };
  return m;
}

/* ------------------------------------------------------------------ */
/* Bauen, prüfen, schreiben                                            */
/* ------------------------------------------------------------------ */
const MAPS = [
  { build: buildWaldteich, file: 'waldteich.json', at: 'am Waldteich', desc: 'Stiller Teich mitten im Wald. Schilf, Seerosen, ein kleiner Steg und das erste Lagerfeuer.', opt: { minShore: 0.5 } },
  { build: buildSee, file: 'see.json', at: 'am Kleinen See', desc: 'Ein See mit tiefer Mitte, breitem Schilfgürtel, Seerosenbucht und einer kleinen Insel. Zwei Stege, Strand und Ruderboot.', opt: { minShore: 0.7, minWater: 0.36, maxWater: 0.45 } },
  { build: buildFluss, file: 'fluss.json', at: 'am Fluss', desc: 'Ein Fluss schlängelt sich durch Wiesen und Wald. Strömung, Kiesbänke in den Kurven und eine Holzbrücke zum anderen Ufer. Tipp: Hinter Wasserpflanzen ist es ruhig, dort stehen die Fische.', opt: { minShore: 0.6, banks: true } }
];
const index = [];
const outDir = join(ROOT, 'maps');
if (!CHECK_ONLY) mkdirSync(outDir, { recursive: true });
for (const def of MAPS) {
  const m = def.build(), banks = m._banks; delete m._banks;
  if (m._width) { console.log(m.id + ': Flussbreite ' + m._width); delete m._width; }
  const { enc } = check(m, { ...def.opt, banks: def.opt.banks ? banks : undefined });
  if (!CHECK_ONLY) writeFileSync(join(outDir, def.file), enc + '\n');
  index.push({ id: m.id, name: m.name, file: def.file, level: m.level, waterType: m.waterType, desc: def.desc, at: def.at });
}
// Von Hand im Map-Editor gebaute Maps: Datei bleibt unangetastet, nur der Eintrag kommt ins Verzeichnis
const HANDMADE = [
  { file: 'delta.json', desc: 'Weites, verzweigtes Flussdelta mit vielen Armen und kleinen Inseln. Sanfte Strömung, Lavendelfelder, Pilzwald und ein Boot am Steg. Tipp: Hinter Wasserpflanzen ist es ruhig, dort stehen die Fische.', at: 'im Wilden Delta' }
];
for (const h of HANDMADE) { const m = JSON.parse(readFileSync(join(outDir, h.file), 'utf8')); index.push({ id: m.id, name: m.name, file: h.file, level: m.level, waterType: m.waterType, desc: h.desc, at: h.at }); }
if (!CHECK_ONLY) writeFileSync(join(outDir, 'index.json'), JSON.stringify(index, null, 2) + '\n');
console.log(CHECK_ONLY ? 'Geprüft, nichts geschrieben.' : `Geschrieben: ${MAPS.map(d => d.file).join(', ')}, index.json`);
