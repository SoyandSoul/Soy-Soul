// Angelspiel – Randstreifen: 24 m Landschaft rund um jede Karte, für den Spieler gesperrt.
// Solange niemand darin malt, entsteht er beim Laden von selbst aus Kartenrand und Umgebung und wird nicht gespeichert (own = false).
// Sobald im Editor etwas im Rand geändert wird, gehört er fest zur Karte (own = true, Feld "rim" in der Datei).
import { G, vnoise, hash, waterDistance } from './world.js';

export const RIM = 24;
export const RIM_KINDS = { forest: 'Wald', coast: 'Dünen', baltic: 'Klippen', mountain: 'Berge', moor: 'Moor' };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, sm = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
export const rimKind = m => RIM_KINDS[m.rimKind] ? m.rimKind : m.scene || 'forest';
export const emptyRim = m => { const n = (m.w + 2 * RIM) * (m.h + 2 * RIM); return { own: false, objects: [], ground: new Uint8Array(n), water: new Uint8Array(n), deco: new Uint8Array(n), elev: new Int8Array(n) }; };
/* Zelle irgendwo auf Karte oder Rand: { A: Felder, i: Index } oder null ganz außerhalb */
export function cellOf(m, x, z) {
  if (x >= 0 && z >= 0 && x < m.w && z < m.h) return { A: m, i: z * m.w + x };
  if (!m.rim || x < -RIM || z < -RIM || x >= m.w + RIM || z >= m.h + RIM) return null;
  return { A: m.rim, i: (z + RIM) * (m.w + 2 * RIM) + x + RIM, rim: true };
}
/* Erste Änderung im Rand: ab jetzt gehört er zur Karte, die gestellten Gegenstände werden echte */
export function ownRim(m) { const R = m.rim; if (!R || R.own) return; R.own = true; m.objects.push(...R.objects); R.objects = []; }

export function fillRim(m) {
  const R = m.rim = emptyRim(m), w = m.w, h = m.h, W = w + 2 * RIM, H = h + 2 * RIM, s = m.seed, K = rimKind(m), sea = m.waterType === 'sea', flows = m.waterType === 'river' || Math.hypot(m.flow?.x || 0, m.flow?.z || 0) > 0.02;
  const cell = (x, z) => clamp(z, 0, h - 1) * w + clamp(x, 0, w - 1);
  // Liegt das Land am linken/rechten Rand oben oder unten? Dorthin holt sich die Landzunge ihren Boden (gleiches für oben/unten)
  const lean = n => { const side = f => { let a = 0, na = 0, b = 0, nb = 0; for (let k = 0; k < n; k++) f(k) ? (b += k, nb++) : (a += k, na++); return na && nb ? Math.sign(a / na - b / nb) : 0; }; return side; };
  const dirL = lean(h)(k => m.water[k * w]), dirR = lean(h)(k => m.water[k * w + w - 1]), dirT = lean(w)(k => m.water[k]), dirB = lean(w)(k => m.water[(h - 1) * w + k]);
  const src = new Int32Array(W * H), dst = new Float32Array(W * H);
  for (let Z = 0; Z < H; Z++) for (let X = 0; X < W; X++) {
    const x = X - RIM, z = Z - RIM, i = Z * W + X, dx = x < 0 ? -x : x >= w ? x - w + 1 : 0, dz = z < 0 ? -z : z >= h ? z - h + 1 : 0;
    if (!dx && !dz) { src[i] = z * w + x; continue; }
    const d = Math.hypot(dx, dz), wob = (vnoise(x * 0.09, z * 0.09, s + 301) - 0.5) * Math.min(d, 16), tongue = sea ? 15 * sm(4, RIM, d) : 0;
    let sx = x, sz = z;
    if (dx) sz += wob * (flows ? 1.3 : 0.7) + (x < 0 ? dirL : dirR) * tongue; if (dz) sx += wob * (flows ? 1.3 : 0.7) + (z < 0 ? dirT : dirB) * tongue;
    const c = src[i] = cell(Math.round(sx), Math.round(sz)); dst[i] = d;
    // Meer läuft weiter, Flüsse verschwinden hinter der nächsten Biegung, Teiche und Seen enden nach wenigen Metern
    R.water[i] = m.water[c] && (sea || d < (flows ? 17 + wob * 0.3 : 3 + vnoise(x * 0.2, z * 0.2, s + 302) * 4)) ? 1 : 0;
  }
  // Abstand jeder Landzelle zum Wasser, für Strand, Düne und Klippe
  const wet = Uint8Array.from(R.water); for (let z = 0; z < h; z++) wet.set(m.water.subarray(z * w, z * w + w), (z + RIM) * W + RIM);
  const land = waterDistance({ w: W, h: H, water: wet.map(v => 1 - v), waterType: 'sea' }), any = wet.some(v => v);
  for (let Z = 0; Z < H; Z++) for (let X = 0; X < W; X++) {
    const i = Z * W + X, d = dst[i]; if (!d) continue; const x = X - RIM, z = Z - RIM, c = src[i], e0 = m.elev[c] || 0, g0 = m.ground[c], dw = any ? land[i] : 40;
    const n1 = vnoise(x * 0.07, z * 0.07, s + 303), n2 = vnoise(x * 0.19, z * 0.19, s + 304), n3 = hash(x, z, 305, s), near = 1.6 + n2 * 3.4; let g = g0, e = 0;
    if (R.water[i]) { R.ground[i] = g0 === G.SAND || g0 === G.DUNE || g0 === G.GRAVEL || g0 === G.ROCK || g0 === G.CHALK || g0 === G.MOOR ? g0 : sea ? G.SAND : G.LAWN; R.elev[i] = Math.round(Math.min(0, e0) * (1 - sm(0, 8, d))); continue; }
    if (K === 'coast') {
      e = (22 + 46 * n1 + 14 * n2) * sm(3, 15, d) * sm(4, 13, dw);
      if (d > near) g = dw < 5 + n2 * 3 ? G.SAND : dw > 17 && d > 13 && n1 > 0.42 ? G.PINES : dw > 13 && n2 > 0.62 ? G.THICKET : G.DUNE;
    } else if (K === 'baltic') {
      e = (46 + 42 * n1) * sm(2, 13, d) * sm(4.5, 8.5, dw);
      if (d > near) g = dw < 4.5 + n2 * 2 ? (n2 > 0.55 ? G.GRAVEL : G.SAND) : dw < 9 ? G.CHALK : n1 > 0.62 && d < 16 ? G.MEADOW : G.FOREST;
    } else if (K === 'mountain') {
      e = (40 + 82 * n1) * sm(1, RIM - 2, d) * sm(1, 6, dw) + (n2 - 0.5) * 22 * sm(4, 14, d);
      if (d > near) g = e > 78 + n2 * 22 ? G.FIRN : e > 44 + n2 * 26 ? G.ROCK : n2 > 0.44 ? G.PINES : n2 > 0.3 ? G.MEADOW : G.ROCK;
    } else if (K === 'moor') {
      e = (6 + 24 * n1) * sm(5, 20, d) * sm(1, 5, dw);
      if (d > near) g = d > 12 && n1 > 0.38 ? (n2 > 0.4 ? G.PINES : G.THICKET) : n2 > 0.66 ? G.THICKET : n2 > 0.42 ? G.HEATH : G.MOOR;
    } else {
      e = (26 + 52 * n1) * sm(4, 21, d) * sm(1, 10, dw);
      if (d > near * 0.6) g = d < 4 && n3 < 0.6 ? G.THICKET : vnoise(x * 0.1, z * 0.1, s + 5) > 0.5 ? G.PINES : G.FOREST;
    }
    if (g === G.PATH) g = K === 'coast' ? G.DUNE : G.THICKET; // Wege enden am Kartenrand im Grünen
    const t = sm(0, 7, d); R.ground[i] = g; R.elev[i] = Math.round(clamp(e0 * (1 - t) + e * t, -60, 120));
  }
  if (sea) shoreGuards(m, R, W, H, wet, land); else edgeGuards(m, R, K);
  return R;
}
/* Natürliche Grenze: Am Strand stehen Buhnen und Dünenzäune, im Land Steine und Totholz direkt hinter dem Kartenrand */
function edgeCells(m, f) { for (let k = 0; k < m.w; k++) { f(k, 0, 0, -1); f(k, m.h - 1, 0, 1); } for (let k = 0; k < m.h; k++) { f(0, k, -1, 0); f(m.w - 1, k, 1, 0); } }
const free = (m, x, z, r = 1.4) => !m.objects.some(o => Math.hypot(o.x - x, o.z - z) < r) && !m.rim.objects.some(o => Math.hypot(o.x - x, o.z - z) < r);
const open = (m, i) => !m.water[i] && ![G.FOREST, G.PINES, G.THICKET].includes(m.ground[i]) && Math.abs(m.elev[i] || 0) < 70;
function shoreGuards(m, R, W, H, wet, land) {
  let last = {}; edgeCells(m, (x, z, ox, oz) => {
    const key = ox + ',' + oz, i = z * m.w + x; if (!open(m, i)) return; const dw = land[(z + RIM) * W + x + RIM], px = x + 0.5 + ox * 1.1, pz = z + 0.5 + oz * 1.1;
    if (dw === 1) { // hier trifft die Wasserlinie den Rand: Buhne vom Strand ins Meer
      for (const [ax, az] of oz ? [[1, 0], [-1, 0]] : [[0, 1], [0, -1]]) { if (!m.water[Math.max(0, Math.min(m.h - 1, z + az)) * m.w + Math.max(0, Math.min(m.w - 1, x + ax))]) continue; const bx = px - ax * 3.2, bz = pz - az * 3.2; if (free(m, bx, bz, 1)) R.objects.push({ t: 'buhne', x: bx, z: bz, r: Math.atan2(ax, az), s: 1, len: 12 }); break; }
    } else if (dw > 5) { const k = oz ? x : z; if (last[key] !== undefined && k - last[key] < 3) return; if (!free(m, px, pz, 1.2)) return; last[key] = k; R.objects.push({ t: 'duenenzaun', x: px, z: pz, r: oz ? 0 : Math.PI / 2, s: 1.15 }); }
  });
}
function edgeGuards(m, R, K) {
  const T = { mountain: ['findling', 'rock', 'latsche'], moor: ['wurzel', 'toterbaum', 'hinkelstein'], forest: ['rock', 'log', 'bush'], coast: ['duenenzaun'], baltic: ['findling', 'sanddorn'] }[K]; let n = 0;
  edgeCells(m, (x, z, ox, oz) => {
    const i = z * m.w + x, q = hash(x, z, 311, m.seed); if (!open(m, i) || (x * 7 + z * 11) % 3 || q > 0.8) return; const px = x + 0.5 + ox * (1 + q), pz = z + 0.5 + oz * (1 + q); if (!free(m, px, pz, 1.7) || R.water[cellOf(m, Math.floor(px), Math.floor(pz)).i]) return;
    const t = T[(hash(x, z, 312, m.seed) * T.length) | 0]; R.objects.push({ t, x: +px.toFixed(2), z: +pz.toFixed(2), r: t === 'duenenzaun' ? (oz ? 0 : Math.PI / 2) : q * 7, s: 0.8 + hash(x, z, 313, m.seed) * 0.5 }); n++;
  });
}
