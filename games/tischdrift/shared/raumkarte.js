// Rechenkern der 3D-Karte: Splats lesen und packen, Tischebene, Maßstab, Tischfläche, Höhenkarte und Hindernisse.
// Reine Rechnung ohne DOM und ohne three.js, läuft auch in Node (tools/tests/karte3d.mjs).
//
// Splats S = { n, pos: Float32Array(3n), skal: Float32Array(3n), dreh: Float32Array(4n) als (w,x,y,z), farbe: Uint8Array(4n) RGBA }.
// skal sind die Halbachsen (1 Sigma), farbe ist fertiges sRGB. Blickabhängige Farben (Kugelfunktionen) werden nicht benutzt.
// Ausgerichtete Karte: Tischplatte auf y = 0, y nach oben, echte Zentimeter, Mitte des Tischs im Ursprung.
import { inPoly } from './strecke.js?v=0.15';

const { min, max, abs, hypot, floor, ceil, sqrt, exp, log, PI, round, sign } = Math, klemme = (v, a, b) => v < a ? a : v > b ? b : v;
export const MAX_SPLATS = 1200000, MAX_LESEN = 6000000, C0 = 0.28209479177387814;
export class KartenFehler extends Error {}
const fehler = t => { throw new KartenFehler(t); };
const zufall = s => () => (s = s * 16807 % 2147483647) / 2147483647;
export const neu = n => ({ n, pos: new Float32Array(3 * n), skal: new Float32Array(3 * n), dreh: new Float32Array(4 * n), farbe: new Uint8Array(4 * n) });

/** Neue Splats aus einer Auswahl (Liste von Nummern) */
export function waehle(S, l) { const R = neu(l.length); for (let i = 0; i < l.length; i++) { const j = l[i]; for (let k = 0; k < 3; k++) { R.pos[3 * i + k] = S.pos[3 * j + k]; R.skal[3 * i + k] = S.skal[3 * j + k]; } for (let k = 0; k < 4; k++) { R.dreh[4 * i + k] = S.dreh[4 * j + k]; R.farbe[4 * i + k] = S.farbe[4 * j + k]; } } return R; }
// Kaputte Einträge weglassen, Drehungen auf Länge 1 bringen
function sauber(S) {
  const gut = []; for (let i = 0; i < S.n; i++) { let ok = S.farbe[4 * i + 3] > 2; for (let k = 0; k < 3; k++) ok &&= Number.isFinite(S.pos[3 * i + k]) && abs(S.pos[3 * i + k]) < 1e6 && S.skal[3 * i + k] > 0 && S.skal[3 * i + k] < 1e6; const l = hypot(S.dreh[4 * i], S.dreh[4 * i + 1], S.dreh[4 * i + 2], S.dreh[4 * i + 3]); if (!(l > 1e-6 && l < 1e6)) ok = false; if (!ok) continue; for (let k = 0; k < 4; k++) S.dreh[4 * i + k] /= l; gut.push(i); }
  if (gut.length < 50) fehler('In der Datei sind keine brauchbaren 3D-Punkte.'); return gut.length === S.n ? S : waehle(S, gut);
}

// ---------- Fremde Dateien ----------
const TYP = { float: [4, 'getFloat32'], float32: [4, 'getFloat32'], double: [8, 'getFloat64'], float64: [8, 'getFloat64'], uchar: [1, 'getUint8'], uint8: [1, 'getUint8'], char: [1, 'getInt8'], int8: [1, 'getInt8'], short: [2, 'getInt16'], int16: [2, 'getInt16'], ushort: [2, 'getUint16'], uint16: [2, 'getUint16'], int: [4, 'getInt32'], int32: [4, 'getInt32'], uint: [4, 'getUint32'], uint32: [4, 'getUint32'] };
/** Gaussian-Splat-Datei im üblichen PLY-Aufbau */
export function liesPly(b) {
  const kopf = new TextDecoder('latin1').decode(b.subarray(0, 65536)), m = /end_header\r?\n/.exec(kopf); if (!/^ply\r?\n/.test(kopf) || !m) fehler('Das ist keine gültige PLY-Datei.'); if (!/format binary_little_endian 1\.0/.test(kopf)) fehler('Diese PLY-Datei ist nicht binär gespeichert. Bitte als binäre PLY exportieren.');
  if (/packed_position/.test(kopf)) fehler('Diese PLY-Datei ist komprimiert. Bitte als normale, unkomprimierte PLY exportieren.');
  let n = 0, schritt = 0, start = m.index + m[0].length, el = '', davor = 0; const p = {};
  for (const z of kopf.slice(0, m.index).split(/\r?\n/)) { const w = z.trim().split(/\s+/); if (w[0] === 'element') { if (el === 'vertex') el = 'ende'; else if (el !== 'ende') { el = w[1]; if (el === 'vertex') n = +w[2]; else davor += +w[2]; } } else if (w[0] === 'property' && el === 'vertex') { const t = TYP[w[1]]; if (!t) fehler('Diese PLY-Datei hat einen unbekannten Aufbau.'); p[w[2]] = [schritt, t[1]]; schritt += t[0]; } }
  if (davor) fehler('Diese PLY-Datei hat einen unbekannten Aufbau.'); if (!Number.isInteger(n) || n < 1) fehler('In der PLY-Datei sind keine Punkte.'); if (n > MAX_LESEN) fehler('Diese Datei hat zu viele Punkte.'); if (b.length < start + n * schritt) fehler('Die PLY-Datei ist unvollständig.');
  if (!['x', 'y', 'z', 'opacity', 'scale_0', 'scale_1', 'scale_2', 'rot_0', 'rot_1', 'rot_2', 'rot_3', 'f_dc_0', 'f_dc_1', 'f_dc_2'].every(k => p[k])) fehler('Diese PLY-Datei enthält kein Gaussian Splatting, sondern nur Punkte oder ein Netz.');
  const dv = new DataView(b.buffer, b.byteOffset + start, n * schritt), S = neu(n), L = k => { const [o, f] = p[k]; return i => dv[f](i * schritt + o, true); }, P = ['x', 'y', 'z'].map(L), K = ['scale_0', 'scale_1', 'scale_2'].map(L), D = ['rot_0', 'rot_1', 'rot_2', 'rot_3'].map(L), F = ['f_dc_0', 'f_dc_1', 'f_dc_2'].map(L), A = L('opacity');
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { S.pos[3 * i + k] = P[k](i); S.skal[3 * i + k] = exp(K[k](i)); S.farbe[4 * i + k] = klemme(round((.5 + C0 * F[k](i)) * 255), 0, 255); } for (let k = 0; k < 4; k++) S.dreh[4 * i + k] = D[k](i); S.farbe[4 * i + 3] = klemme(round(255 / (1 + exp(-A(i)))), 0, 255); }
  return sauber(S);
}
/** .splat: 32 Byte je Punkt */
export function liesSplat(b) {
  const n = b.length / 32; if (!Number.isInteger(n) || n < 1) fehler('Das ist keine gültige .splat-Datei.'); if (n > MAX_LESEN) fehler('Diese Datei hat zu viele Punkte.'); const dv = new DataView(b.buffer, b.byteOffset, b.length), S = neu(n);
  for (let i = 0; i < n; i++) { const o = 32 * i; for (let k = 0; k < 3; k++) { S.pos[3 * i + k] = dv.getFloat32(o + 4 * k, true); S.skal[3 * i + k] = dv.getFloat32(o + 12 + 4 * k, true); } for (let k = 0; k < 4; k++) { S.farbe[4 * i + k] = b[o + 24 + k]; S.dreh[4 * i + k] = (b[o + 28 + k] - 128) / 128; } } return sauber(S);
}
/** .spz (Niantic), Fassung 1 bis 3, schon entpackt */
export function liesSpz(b) {
  const dv = new DataView(b.buffer, b.byteOffset, b.length); if (b.length < 16 || dv.getUint32(0, true) !== 0x5053474e) fehler('Das ist keine gültige .spz-Datei.'); const v = dv.getUint32(4, true), n = dv.getUint32(8, true), bruch = b[13]; if (v !== 2 && v !== 3) fehler('Diese Fassung von .spz kann ich nicht lesen. Bitte als PLY exportieren.');
  const rb = v === 3 ? 4 : 3; if (!n || n > MAX_LESEN || bruch > 24 || b.length < 16 + n * (16 + rb)) fehler('Die .spz-Datei ist unvollständig.'); const S = neu(n), f = 1 / (1 << bruch); let a = 16; const oA = a + 9 * n, oF = oA + n, oS = oF + 3 * n, oD = oS + 3 * n;
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) { const o = a + 9 * i + 3 * k; S.pos[3 * i + k] = ((b[o] | b[o + 1] << 8 | b[o + 2] << 16) << 8 >> 8) * f; S.skal[3 * i + k] = exp(b[oS + 3 * i + k] / 16 - 10); S.farbe[4 * i + k] = klemme(round((.5 + C0 * (b[oF + 3 * i + k] / 255 - .5) / .15) * 255), 0, 255); } S.farbe[4 * i + 3] = b[oA + i];
    const q = [0, 0, 0, 0]; if (v === 3) { let c = dv.getUint32(oD + 4 * i, true), s = 0; const g = c >>> 30; for (let k = 3; k >= 0; k--) if (k !== g) { const w = (c & 511) / 511 * Math.SQRT1_2; q[k] = c >> 9 & 1 ? -w : w; s += w * w; c >>>= 10; } q[g] = sqrt(max(0, 1 - s)); } else { let s = 0; for (let k = 0; k < 3; k++) { q[k] = b[oD + 3 * i + k] / 127.5 - 1; s += q[k] ** 2; } q[3] = sqrt(max(0, 1 - s)); }
    S.dreh.set([q[3], q[0], q[1], q[2]], 4 * i);
  } return sauber(S);
}

// ---------- Eigenes Format ----------
// 8 Byte Kennung, Länge der Beschreibung, Anzahl, dann gzip: JSON und je Eigenschaft ein Block. 17 Byte je Splat vor dem gzip.
const KENNUNG = 'TDRAUM01', BIEGE = 30, WEIT = Math.asinh(2000 / BIEGE), SK0 = log(.005), SKB = log(300 / .005), JE = 17;
const strom = async (b, S, grenze) => { const r = new Blob([b]).stream().pipeThrough(S).getReader(), t = []; let l = 0; for (;;) { const { done, value } = await r.read(); if (done) break; l += value.length; if (l > grenze) { r.cancel(); fehler('Die Datei ist zu groß.'); } t.push(value); } const o = new Uint8Array(l); let p = 0; for (const x of t) { o.set(x, p); p += x.length; } return o; };
export const entzippe = async (b, grenze = 5e8) => { try { return await strom(b, new DecompressionStream('gzip'), grenze); } catch (e) { if (e instanceof KartenFehler) throw e; fehler('Die Datei ist beschädigt.'); } };
const verzahnt = v => { v &= 1023; v = (v | v << 16) & 0x30000ff; v = (v | v << 8) & 0x300f00f; v = (v | v << 4) & 0x30c30c3; return (v | v << 2) & 0x9249249; };

/** Karte { splats, info } → Uint8Array. Reihenfolge nach Nachbarschaft, das packt besser und zeichnet schneller. */
export async function packe({ splats: S, info }) {
  const n = S.n, ord = new Uint32Array(n), key = new Float64Array(n); for (let i = 0; i < n; i++) { ord[i] = i; const q = k => klemme(floor((Math.asinh(S.pos[3 * i + k] / BIEGE) / WEIT + 1) * 512), 0, 1023); key[i] = verzahnt(q(0)) + 2 * verzahnt(q(1)) + 4 * verzahnt(q(2)); } ord.sort((a, b) => key[a] - key[b]);
  const js = new TextEncoder().encode(JSON.stringify(normiereRaum(info))), d = new Uint8Array(js.length + JE * n); d.set(js); const o = js.length;
  for (let j = 0; j < n; j++) {
    const i = ord[j]; for (let k = 0; k < 3; k++) { const u = klemme(round((Math.asinh(S.pos[3 * i + k] / BIEGE) / WEIT + 1) * 32767.5), 0, 65535); d[o + 2 * k * n + j] = u >> 8; d[o + (2 * k + 1) * n + j] = u & 255; d[o + (6 + k) * n + j] = klemme(round((log(S.skal[3 * i + k]) - SK0) / SKB * 255), 0, 255); }
    // Drehung: größter Anteil fällt weg, die drei anderen mit je 10 Bit
    let g = 0; for (let k = 1; k < 4; k++) if (abs(S.dreh[4 * i + k]) > abs(S.dreh[4 * i + g])) g = k; const vz = S.dreh[4 * i + g] < 0 ? -1 : 1; let w = g; for (let k = 0; k < 4; k++) if (k !== g) w = w * 1024 + klemme(round((S.dreh[4 * i + k] * vz / Math.SQRT1_2 + 1) * 511.5), 0, 1023);
    d[o + 9 * n + j] = w / 16777216 | 0; d[o + 10 * n + j] = w / 65536 & 255; d[o + 11 * n + j] = w / 256 & 255; d[o + 12 * n + j] = w & 255; for (let k = 0; k < 4; k++) d[o + (13 + k) * n + j] = S.farbe[4 * i + k];
  }
  const z = await strom(d, new CompressionStream('gzip'), 1e9), r = new Uint8Array(16 + z.length); r.set(new TextEncoder().encode(KENNUNG)); const dv = new DataView(r.buffer); dv.setUint32(8, js.length, true); dv.setUint32(12, n, true); r.set(z, 16); return r;
}
export const istRaum = b => b.length > 16 && new TextDecoder('latin1').decode(b.subarray(0, 8)) === KENNUNG;
/** Uint8Array → { splats, info }. Prüft alles streng, wirft KartenFehler. */
export async function entpacke(b) {
  if (!istRaum(b)) fehler('Das ist keine Tischdrift-Map.'); const kopf = new DataView(b.buffer, b.byteOffset, 16), jl = kopf.getUint32(8, true), n = kopf.getUint32(12, true); if (jl < 2 || jl > 200000 || n < 50 || n > MAX_SPLATS) fehler('Die Map-Datei ist beschädigt.');
  const soll = jl + JE * n, d = await entzippe(b.subarray(16), soll); if (d.length !== soll) fehler('Die Map-Datei ist unvollständig.'); let info; try { info = normiereRaum(JSON.parse(new TextDecoder().decode(d.subarray(0, jl))), true); } catch (e) { if (e instanceof KartenFehler) throw e; fehler('Die Map-Datei ist beschädigt.'); }
  const S = neu(n), o = jl, T = Float32Array.from({ length: 256 }, (_, i) => exp(SK0 + i / 255 * SKB));
  for (let j = 0; j < n; j++) {
    for (let k = 0; k < 3; k++) { S.pos[3 * j + k] = Math.sinh(((d[o + 2 * k * n + j] << 8 | d[o + (2 * k + 1) * n + j]) / 32767.5 - 1) * WEIT) * BIEGE; S.skal[3 * j + k] = T[d[o + (6 + k) * n + j]]; } const h = d[o + 9 * n + j], g = h >> 6, w = (h & 63) * 16777216 + d[o + 10 * n + j] * 65536 + d[o + 11 * n + j] * 256 + d[o + 12 * n + j], t = [floor(w / 1048576), floor(w / 1024) & 1023, w & 1023]; let s = 0; for (let k = 0, q = 0; k < 4; k++) if (k !== g) { const v = (t[q++] / 511.5 - 1) * Math.SQRT1_2; S.dreh[4 * j + k] = v; s += v * v; } S.dreh[4 * j + g] = sqrt(max(0, 1 - s));
    for (let k = 0; k < 4; k++) S.farbe[4 * j + k] = d[o + (13 + k) * n + j];
  } return { splats: S, info };
}
/** Irgendeine Datei erkennen und lesen → { splats, info? }. info fehlt bei fremden Dateien, sie müssen erst ausgerichtet werden. */
export async function liesDatei(b, name = '') {
  if (b.length < 32) fehler('Die Datei ist leer.'); if (istRaum(b)) return entpacke(b); if (b[0] === 0x70 && b[1] === 0x6c && b[2] === 0x79) return { splats: liesPly(b) };
  if (b[0] === 0x1f && b[1] === 0x8b) return { splats: liesSpz(await entzippe(b)) }; if (b[0] === 0x4e && b[1] === 0x47 && b[2] === 0x53 && b[3] === 0x50) fehler('Diese neue Fassung von .spz kann ich noch nicht lesen. Bitte als PLY exportieren.');
  if (/\.splat$/i.test(name)) return { splats: liesSplat(b) }; fehler('Diese Datei kenne ich nicht. Es gehen Tischdrift-Maps sowie .ply, .splat und .spz aus Scan-Apps.');
}

// ---------- Beschreibung der Karte (JSON) ----------
const zahl = (v, a, b, d) => typeof v === 'number' && Number.isFinite(v) ? klemme(v, a, b) : d, r2 = v => round(v * 100) / 100, winkel = a => Math.atan2(Math.sin(a), Math.cos(a));
const punkte = (l, m, g = 400) => (Array.isArray(l) ? l : []).slice(0, m).filter(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]) && abs(p[0]) <= g && abs(p[1]) <= g).map(p => [r2(p[0]), r2(p[1])]);
export const flaeche2 = P => { let f = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) f += P[j][0] * P[i][1] - P[i][0] * P[j][1]; return f / 2; };
export const SICHT = { yaw: 0, neigung: .92, abstand: 62 };
/** streng: Fehlendes nicht erfinden, sondern ablehnen (beim Einlesen fremder Karten) */
export function normiereRaum(o, streng = false) {
  if (!o || typeof o !== 'object' || (streng && (o.kind !== 'raum' || o.v !== 1))) fehler('Die Beschreibung der Map fehlt oder passt nicht.'); const fl = punkte(o.flaeche, 12); if (fl.length < 3 || abs(flaeche2(fl)) < 100) { if (streng) fehler('Der Map fehlt die Tischfläche.'); fl.splice(0, 12, [-60, -35], [60, -35], [60, 35], [-60, 35]); }
  const h = (Array.isArray(o.hindernisse) ? o.hindernisse : []).slice(0, 120).map(q => ({ pts: punkte(q?.pts, 80), h: r2(zahl(q?.h, .3, 80, 5)) })).filter(q => q.pts.length > 2 && abs(flaeche2(q.pts)) > .05), s = Array.isArray(o.start) ? o.start : [], [x, z] = mitte(fl);
  return { v: 1, kind: 'raum', id: typeof o.id === 'string' && /^[a-z0-9]{6,14}$/.test(o.id) ? o.id : neueId(), name: String(o.name ?? 'Mein Tisch').replace(/[\u0000-\u001f<>]/g, '').slice(0, 24) || 'Mein Tisch', quelle: ['fotos', 'datei', 'beispiel'].includes(o.quelle) ? o.quelle : 'datei', flaeche: fl, hindernisse: h, start: [r2(zahl(s[0], -400, 400, x)), r2(zahl(s[1], -400, 400, z)), r2(zahl(s[2], -7, 7, 0))], autocm: r2(zahl(o.autocm, 2.5, 14, 7)), wand: !!o.wand,
    tore: (Array.isArray(o.tore) ? o.tore : []).slice(0, 20).filter(t => Array.isArray(t) && Number.isFinite(t[0]) && Number.isFinite(t[1])).map(t => [r2(zahl(t[0], -400, 400, 0)), r2(zahl(t[1], -400, 400, 0)), Math.round(zahl(t[2], -180, 180, 0)), r2(zahl(t[3], 6, 80, 20))]), rund: !!o.rund, runden: Math.round(zahl(o.runden, 1, 9, 3)), // Strecke: [x, z, Drehung in Grad, Breite], erstes Tor ist der Start
    sicht: { yaw: r2(winkel(zahl(o.sicht?.yaw, -7, 7, SICHT.yaw))), neigung: r2(zahl(o.sicht?.neigung, .3, 1.5, SICHT.neigung)), abstand: r2(zahl(o.sicht?.abstand, 25, 160, SICHT.abstand)) }, licht: [0, 1, 2].map(k => r2(zahl(o.licht?.[k], .1, 1.6, 1))) };
}
export const neueId = () => [...crypto.getRandomValues(new Uint8Array(6))].map(b => b.toString(36).padStart(2, '0')).join('').slice(0, 10);
export const mitte = P => { let a = 0, x = 0, z = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const c = P[j][0] * P[i][1] - P[i][0] * P[j][1]; a += c; x += (P[j][0] + P[i][0]) * c; z += (P[j][1] + P[i][1]) * c; } return [x / (3 * a || 1), z / (3 * a || 1)]; };

// ---------- Kleine Vektorhilfen ----------
const kreuz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], punkt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], eins = a => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const matrix = (w, x, y, z) => [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y), 2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x), 2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)];
function drehungAus(m) { const [a, b, c, d, e, f, g, h, i] = m, t = a + e + i; let q; if (t > 0) { const s = sqrt(t + 1) * 2; q = [s / 4, (h - f) / s, (c - g) / s, (d - b) / s]; } else if (a > e && a > i) { const s = sqrt(1 + a - e - i) * 2; q = [(h - f) / s, s / 4, (b + d) / s, (c + g) / s]; } else if (e > i) { const s = sqrt(1 + e - a - i) * 2; q = [(c - g) / s, (b + d) / s, s / 4, (f + h) / s]; } else { const s = sqrt(1 + i - a - e) * 2; q = [(d - b) / s, (c + g) / s, (f + h) / s, s / 4]; } const l = hypot(...q); return q.map(v => v / l); }
/** Kleinste Hauptachse einer 3×3-Kovarianz (Jacobi) → Normale */
function kleinsteAchse(C) { const a = [...C], v = [1, 0, 0, 0, 1, 0, 0, 0, 1]; for (let r = 0; r < 24; r++) for (const [p, q] of [[0, 1], [0, 2], [1, 2]]) { const w = a[3 * p + q]; if (abs(w) < 1e-18) continue; const t0 = (a[4 * q] - a[4 * p]) / (2 * w), t = (sign(t0) || 1) / (abs(t0) + sqrt(t0 * t0 + 1)), c = 1 / sqrt(t * t + 1), s = t * c; for (let k = 0; k < 3; k++) { const x = a[3 * k + p], y = a[3 * k + q]; a[3 * k + p] = c * x - s * y; a[3 * k + q] = s * x + c * y; } for (let k = 0; k < 3; k++) { const x = a[3 * p + k], y = a[3 * q + k]; a[3 * p + k] = c * x - s * y; a[3 * q + k] = s * x + c * y; } for (let k = 0; k < 3; k++) { const x = v[3 * k + p], y = v[3 * k + q]; v[3 * k + p] = c * x - s * y; v[3 * k + q] = s * x + c * y; } } let g = 0; for (let k = 1; k < 3; k++) if (a[4 * k] < a[4 * g]) g = k; return [v[g], v[3 + g], v[6 + g]]; }

// ---------- Tischebene ----------
/** Worauf die Kameras gemeinsam schauen (kleinster Abstand zu allen Blickachsen). kameras: [{ pos, blick, oben }] */
export function blickpunkt(kam) { const A = [0, 0, 0, 0, 0, 0, 0, 0, 0], b = [0, 0, 0]; for (const { pos, blick } of kam) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const m = (i === j ? 1 : 0) - blick[i] * blick[j]; A[3 * i + j] += m; b[i] += m * pos[j]; } const det = (a, b, c) => punkt(a, kreuz(b, c)), s = k => [A[k], A[3 + k], A[6 + k]], D = det(s(0), s(1), s(2)); if (abs(D) < 1e-9) return null; return [det(b, s(1), s(2)) / D, det(s(0), b, s(2)) / D, det(s(0), s(1), b) / D]; }
/** Sucht waagerechte Flächen. → bis zu `m` Ebenen { n, d, anteil }, die beste zuerst. n zeigt zur Seite der Kameras, Punkte darauf erfüllen n·p + d = 0. */
export function findeEbenen(S, { kameras = null, m = 4, versuche = 700, saat = 7 } = {}) {
  const r = zufall(saat), al = [], F = kameras?.length > 2 ? blickpunkt(kameras) : null, oben = kameras?.length ? eins(kameras.reduce((a, k) => a.map((v, i) => v + k.oben[i]), [0, 0, 0])) : null; for (let i = 0; i < S.n; i++) if (S.farbe[4 * i + 3] > 90) al.push(i); if (al.length < 50) for (let i = 0; i < S.n; i++) al.push(i);
  // Mitte und Größe: mit Kameras der gemeinsame Blickpunkt, sonst der Median
  const med = k => { const v = Float32Array.from({ length: min(20001, al.length) }, () => S.pos[3 * al[r() * al.length | 0] + k]).sort(); return v[v.length >> 1]; }, M = F || [med(0), med(1), med(2)], weg = i => hypot(S.pos[3 * i] - M[0], S.pos[3 * i + 1] - M[1], S.pos[3 * i + 2] - M[2]); let R; if (F) { const v = kameras.map(k => hypot(...k.pos.map((x, i) => x - F[i]))).sort((a, b) => a - b); R = v[v.length >> 1] * .7; } else { const v = Float32Array.from({ length: min(20001, al.length) }, () => weg(al[r() * al.length | 0])).sort(); R = v[v.length * .55 | 0]; }
  // Stichprobe, gewichtet nach Nähe zur Mitte, Deckkraft und Größe
  const N = min(9000, al.length), P = new Float32Array(3 * N), W = new Float32Array(N); for (let j = 0; j < N; j++) { const i = al.length === N ? al[j] : al[r() * al.length | 0], e = weg(i) / R, s = [S.skal[3 * i], S.skal[3 * i + 1], S.skal[3 * i + 2]].sort((a, b) => b - a); for (let k = 0; k < 3; k++) P[3 * j + k] = S.pos[3 * i + k]; W[j] = S.farbe[4 * i + 3] / 255 / (1 + e * e * e * e) * sqrt(klemme(sqrt(s[0] * s[1]) / R / .006, .15, 4)); }
  const t0 = R * .012, frei = new Uint8Array(N).fill(1), P3 = j => [P[3 * j], P[3 * j + 1], P[3 * j + 2]], erg = []; let gesamt = 0; for (const w of W) gesamt += w;
  for (let e = 0; e < m; e++) {
    const fr = []; for (let j = 0; j < N; j++) if (frei[j]) fr.push(j); if (fr.length < 60) break; let best = 0, B = null;
    for (let v = 0; v < versuche; v++) { const [a, b, c] = [0, 1, 2].map(() => P3(fr[r() * fr.length | 0])), q = kreuz(b.map((x, k) => x - a[k]), c.map((x, k) => x - a[k])), l = hypot(...q); if (l < R * R * .01) continue; const n = q.map(x => x / l); if (oben && abs(punkt(n, oben)) < .35) continue; const d = -punkt(n, a); let s = 0; for (const j of fr) if (abs(n[0] * P[3 * j] + n[1] * P[3 * j + 1] + n[2] * P[3 * j + 2] + d) < t0) s += W[j]; if (kameras && s > best) { let p = 0; for (const k of kameras) p += sign(punkt(n, k.pos) + d); if (abs(p) < kameras.length * .8) s = 0; } if (s > best) { best = s; B = { n, d }; } }
    if (!B) break;
    // Verfeinern: Ausgleichsebene durch die nahen Punkte, die Schwelle wird enger
    for (const t of [1.4, 1, .7, .5, .5]) { let w = 0; const c = [0, 0, 0], C = new Array(9).fill(0), nah = fr.filter(j => abs(punkt(B.n, P3(j)) + B.d) < t0 * t); if (nah.length < 20) break; for (const j of nah) { w += W[j]; for (let k = 0; k < 3; k++) c[k] += W[j] * P[3 * j + k]; } for (let k = 0; k < 3; k++) c[k] /= w; for (const j of nah) for (let p = 0; p < 3; p++) for (let q = 0; q < 3; q++) C[3 * p + q] += W[j] * (P[3 * j + p] - c[p]) * (P[3 * j + q] - c[q]) / w; const n = kleinsteAchse(C); B = { n, d: -punkt(n, c), c }; }
    // Richtung: zu den Kameras, sonst dorthin, wo mehr Dinge stehen
    let s = 0; if (kameras?.length) for (const k of kameras) s += punkt(B.n, k.pos) + B.d; else for (let j = 0; j < N; j++) { const h = punkt(B.n, P3(j)) + B.d; if (abs(h) > t0 && abs(h) < R * .35) s += W[j] * sign(h); } if (s < 0) { B.n = B.n.map(x => -x); B.d = -B.d; }
    let a = 0; for (const j of fr) if (abs(punkt(B.n, P3(j)) + B.d) < t0) { a += W[j]; frei[j] = 0; } erg.push({ n: B.n, d: B.d, c: B.c, anteil: a / gesamt, dick: t0, R });
  }
  // Bei fast gleich guten Flächen gewinnt nicht der Zufall, sondern die höhere: der Tisch, nicht der Boden
  if (erg.length > 1 && !F) erg.sort((a, b) => b.anteil - a.anteil); return erg;
}
/** Ebene durch drei angetippte Punkte, Richtung wie bisher */
export function ebeneAus(a, b, c, alt) { const q = kreuz(b.map((x, k) => x - a[k]), c.map((x, k) => x - a[k])), l = hypot(...q); if (l < 1e-9) return null; let n = q.map(x => x / l); if (alt && punkt(n, alt.n) < 0) n = n.map(x => -x); return { ...alt, n, d: -punkt(n, a), c: a.map((x, k) => (x + b[k] + c[k]) / 3) }; }
/** Höhe genau auf die Tischplatte legen: häufigste Höhe der flachen Splats nahe der Ebene */
export function schaerfe(S, E) { const h = new Float32Array(81), t = E.dick || 1; for (let i = 0; i < S.n; i++) { const y = (E.n[0] * S.pos[3 * i] + E.n[1] * S.pos[3 * i + 1] + E.n[2] * S.pos[3 * i + 2] + E.d) / t; if (abs(y) < 2 && (!E.c || hypot(S.pos[3 * i] - E.c[0], S.pos[3 * i + 1] - E.c[1], S.pos[3 * i + 2] - E.c[2]) < (E.R || 1e9))) h[round(y * 20 + 40)] += S.farbe[4 * i + 3] * S.skal[3 * i] * S.skal[3 * i + 1]; } let b = -1, g = 40; for (let i = 3; i < 78; i++) { const s = h[i - 3] + 2 * h[i - 2] + 3 * h[i - 1] + 4 * h[i] + 3 * h[i + 1] + 2 * h[i + 2] + h[i + 3]; if (s > b) { b = s; g = i; } } return { ...E, d: E.d - (g - 40) / 20 * t }; }

/** Drehung und Mitte: Tisch waagerecht, lange Kante quer. → { M (Zeilen x, y, z), o } für p' = s·M·(p − o) */
export function rahmen(S, E, vorne = null) {
  const y = E.n, h = abs(y[0]) < .8 ? [1, 0, 0] : [0, 0, 1], x0 = eins(kreuz(h, y)), z0 = kreuz(x0, y), pt = [], ort = E.c || y.map(v => -v * E.d), R = E.R || 1e9; for (let i = 0; i < S.n; i++) { const p = [S.pos[3 * i] - ort[0], S.pos[3 * i + 1] - ort[1], S.pos[3 * i + 2] - ort[2]]; if (abs(punkt(y, S.pos.subarray(3 * i, 3 * i + 3)) + E.d) < (E.dick || 1) && S.farbe[4 * i + 3] > 90 && hypot(...p) < R * 1.6) pt.push([punkt(p, x0), punkt(p, z0)]); }
  const q = rechteck(pt), w = q ? q.w : 0; let x = x0.map((v, k) => v * Math.cos(w) + z0[k] * Math.sin(w)), z = kreuz(x, y); if (vorne && punkt(z, vorne) < 0) { x = x.map(v => -v); z = z.map(v => -v); } const c = q ? [0, 1, 2].map(k => ort[k] + x0[k] * q.mx + z0[k] * q.mz) : ort, hh = punkt(y, c) + E.d; return { M: [...x, ...y, ...z], o: c.map((v, k) => v - y[k] * hh) };
}
/** Kleinstes Rechteck um die Punkte, Ausreißer zählen nicht. Lange Seite zuerst. */
function rechteck(pt) { if (pt.length < 20) return null; const l = pt.length > 4000 ? pt.filter((_, i) => i % ceil(pt.length / 4000) === 0) : pt; let b = null; for (let g = 0; g < 90; g += 1.5) { const w = g * PI / 180, c = Math.cos(w), s = Math.sin(w), u = Float32Array.from(l, p => p[0] * c + p[1] * s).sort(), v = Float32Array.from(l, p => p[1] * c - p[0] * s).sort(), a = u.length * .012 | 0, e = u.length - 1 - a, B = u[e] - u[a], T = v[e] - v[a]; if (!b || B * T < b.f) { const mu = (u[e] + u[a]) / 2, mv = (v[e] + v[a]) / 2; b = { f: B * T, w, b: B, t: T, mx: mu * c - mv * s, mz: mu * s + mv * c }; } } if (b.t > b.b) { b.w += PI / 2; [b.b, b.t] = [b.t, b.b]; } return b; }

/** Splats drehen, verschieben, vergrößern: p' = s·M·(p − o) */
export function verwandle(S, { M, o }, s = 1) {
  const R = neu(S.n), q = drehungAus(M); R.farbe.set(S.farbe); for (let i = 0; i < S.n; i++) { const a = 3 * i, x = S.pos[a] - o[0], y = S.pos[a + 1] - o[1], z = S.pos[a + 2] - o[2]; for (let k = 0; k < 3; k++) { R.pos[a + k] = s * (M[3 * k] * x + M[3 * k + 1] * y + M[3 * k + 2] * z); R.skal[a + k] = S.skal[a + k] * s; } const b = 4 * i, w = S.dreh[b], u = S.dreh[b + 1], v = S.dreh[b + 2], t = S.dreh[b + 3]; R.dreh[b] = q[0] * w - q[1] * u - q[2] * v - q[3] * t; R.dreh[b + 1] = q[0] * u + q[1] * w + q[2] * t - q[3] * v; R.dreh[b + 2] = q[0] * v - q[1] * t + q[2] * w + q[3] * u; R.dreh[b + 3] = q[0] * t + q[1] * v - q[2] * u + q[3] * w; } return R;
}
export const wandlePunkt = (p, { M, o }, s = 1) => [0, 1, 2].map(k => s * (M[3 * k] * (p[0] - o[0]) + M[3 * k + 1] * (p[1] - o[1]) + M[3 * k + 2] * (p[2] - o[2])));
export const wandleRichtung = (p, { M }) => [0, 1, 2].map(k => M[3 * k] * p[0] + M[3 * k + 1] * p[1] + M[3 * k + 2] * p[2]);

// ---------- Tischfläche ----------
/** Vorschlag für die Tischfläche als Vieleck. S ist ausgerichtet, die Einheit ist egal. */
export function tischflaeche(S, { dick, weit } = {}) {
  const pt = []; for (let i = 0; i < S.n; i++) if (abs(S.pos[3 * i + 1]) < dick && S.farbe[4 * i + 3] > 80 && hypot(S.pos[3 * i], S.pos[3 * i + 2]) < weit) pt.push(i); if (pt.length < 40) return null;
  const u = Float32Array.from(pt, i => S.pos[3 * i]).sort(), v = Float32Array.from(pt, i => S.pos[3 * i + 2]).sort(), a = pt.length * .002 | 0, x0 = u[a], x1 = u[u.length - 1 - a], z0 = v[a], z1 = v[v.length - 1 - a], z = max(x1 - x0, z1 - z0) / 110; if (!(z > 0)) return null; const nx = ceil((x1 - x0) / z) + 6, nz = ceil((z1 - z0) / z) + 6, G = new Float32Array(nx * nz);
  for (const i of pt) { const s = [S.skal[3 * i], S.skal[3 * i + 1], S.skal[3 * i + 2]].sort((p, q) => q - p), r = min(2, floor(s[1] / z * 1.2)), cx = floor((S.pos[3 * i] - x0) / z) + 3, cz = floor((S.pos[3 * i + 2] - z0) / z) + 3, w = S.farbe[4 * i + 3] / 255 * min(1, 5 * s[0] * s[1] / (z * z) / (2 * r + 1) ** 2); for (let q = -r; q <= r; q++) for (let p = -r; p <= r; p++) if (cx + p >= 0 && cx + p < nx && cz + q >= 0 && cz + q < nz) G[(cz + q) * nx + cx + p] += w; }
  let B = Uint8Array.from(G, g => g > .3 ? 1 : 0); B = wachse(wachse(B, nx, nz, 2, 1), nx, nz, 3, 0); B = wachse(B, nx, nz, 1, 1); const T = teile(B, nx, nz); if (!T.length) return null; const t = T.reduce((p, q) => q.length > p.length ? q : p), ecken = [], e = new Set(t); for (const c of t) { const x = c % nx, y = c / nx | 0; if (!e.has(c - 1) || !e.has(c + 1) || !e.has(c - nx) || !e.has(c + nx)) for (const [p, q] of [[0, 0], [1, 0], [0, 1], [1, 1]]) ecken.push([x0 + (x - 3 + p) * z, z0 + (y - 3 + q) * z]); }
  const H = huelle(ecken), q = rechteck(t.map(c => [x0 + (c % nx - 2.5) * z, z0 + ((c / nx | 0) - 2.5) * z])), f = t.length * z * z, rand = z * .8; if (q && f > q.f * .8) { const c = Math.cos(q.w), s = Math.sin(q.w), b = q.b / 2 - rand * .9, h = q.t / 2 - rand * .9; return [[-b, -h], [b, -h], [b, h], [-b, h]].map(([p, r]) => [q.mx + p * c - r * s, q.mz + p * s + r * c]); }
  let P = H; for (let g = z; P.length > 8; g *= 1.3) P = duenne(H, g); const [mx, mz] = mitte(P); return P.map(([x, y]) => { const l = hypot(x - mx, y - mz); return [mx + (x - mx) * (l - rand) / l, mz + (y - mz) * (l - rand) / l]; });
}
function huelle(l) { l = [...l].sort((a, b) => a[0] - b[0] || a[1] - b[1]); const k = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), h = q => { const s = []; for (const p of q) { while (s.length > 1 && k(s.at(-2), s.at(-1), p) <= 0) s.pop(); s.push(p); } s.pop(); return s; }; return [...h(l), ...h([...l].reverse())]; }
// Bild aus 0 und 1: wert 1 vergrößert die Einsen, wert 0 die Nullen
function wachse(B, nx, nz, r, wert) { for (let q = 0; q < r; q++) { const R = B.slice(); for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) { const i = z * nx + x; if (B[i] === wert) continue; if ((x && B[i - 1] === wert) || (x < nx - 1 && B[i + 1] === wert) || (z && B[i - nx] === wert) || (z < nz - 1 && B[i + nx] === wert) || (q % 2 && ((x && z && B[i - nx - 1] === wert) || (x < nx - 1 && z && B[i - nx + 1] === wert) || (x && z < nz - 1 && B[i + nx - 1] === wert) || (x < nx - 1 && z < nz - 1 && B[i + nx + 1] === wert)))) R[i] = wert; } B = R; } return B; }
function teile(B, nx, nz) { const s = new Uint8Array(B.length), l = []; for (let i = 0; i < B.length; i++) { if (!B[i] || s[i]) continue; const t = [i]; s[i] = 1; for (let k = 0; k < t.length; k++) { const c = t[k], x = c % nx, z = c / nx | 0; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const p = x + dx, q = z + dz, j = q * nx + p; if (p < 0 || q < 0 || p >= nx || q >= nz || s[j] || !B[j]) continue; s[j] = 1; t.push(j); } } l.push(t); } return l; }
/** Vieleck vereinfachen (Douglas-Peucker), geschlossen */
export function duenne(P, eps) { if (P.length < 5) return P; let a = 0, b = 0, w = -1; P.forEach((p, i) => { const d = hypot(p[0] - P[0][0], p[1] - P[0][1]); if (d > w) { w = d; b = i; } }); const lauf = (l) => { if (l.length < 3) return l; const [p, q] = [l[0], l.at(-1)], L = hypot(q[0] - p[0], q[1] - p[1]) || 1e-9; let m = 0, g = 0; for (let i = 1; i < l.length - 1; i++) { const d = abs((q[0] - p[0]) * (l[i][1] - p[1]) - (q[1] - p[1]) * (l[i][0] - p[0])) / L; if (d > m) { m = d; g = i; } } return m > eps ? [...lauf(l.slice(0, g + 1)).slice(0, -1), ...lauf(l.slice(g))] : [p, q]; }; const r = [...lauf(P.slice(a, b + 1)).slice(0, -1), ...lauf([...P.slice(b), P[0]]).slice(0, -1)]; return r.length > 2 ? r : P; }

// ---------- Höhenkarte und Hindernisse ----------
const STUFE = .5, LAGEN = 64; // Höhenlagen zu 0,5 cm, von rund −1,5 bis 30 cm. Die Grenze `ab` liegt genau zwischen zwei Lagen
/** Verteilt die Splats auf ein Gitter über dem Tisch. S in echten cm. masse[lage][zelle] ≈ wie dicht eine Fläche dort ist (1 = geschlossen).
 *  Die Deckkraft zählt im Quadrat: Gegenstände sind dicht, schwebende Reste durchscheinend. */
export function hoehenkarte(S, flaeche, { zelle = .5, ab = .7 } = {}) {
  const UNTEN = ab - ceil((ab + 1.3) / STUFE) * STUFE;
  const xs = flaeche.map(p => p[0]), zs = flaeche.map(p => p[1]), x0 = min(...xs) - 2, z0 = min(...zs) - 2, nx = min(700, ceil((max(...xs) + 2 - x0) / zelle)), nz = min(700, ceil((max(...zs) + 2 - z0) / zelle)), N = nx * nz, m = new Float32Array(N * LAGEN), farbe = new Float32Array(N * 4), A = zelle * STUFE;
  for (let i = 0; i < S.n; i++) {
    const x = S.pos[3 * i], y = S.pos[3 * i + 1], z = S.pos[3 * i + 2], s0 = S.skal[3 * i], s1 = S.skal[3 * i + 1], s2 = S.skal[3 * i + 2], g = max(s0, s1, s2); if (x < x0 - g || z < z0 - g || x > x0 + nx * zelle + g || z > z0 + nz * zelle + g || y < UNTEN - g || y > UNTEN + LAGEN * STUFE + g || g > 12) continue; const al = S.farbe[4 * i + 3] / 255; if (al < .08) continue;
    const f = 2 * PI * s0 * s1 * s2 / min(s0, s1, s2) * al * al, R = matrix(S.dreh[4 * i], S.dreh[4 * i + 1], S.dreh[4 * i + 2], S.dreh[4 * i + 3]), a = [0, 1, 2].sort((p, q) => [s0, s1, s2][q] - [s0, s1, s2][p]), s = [s0, s1, s2], [p, q] = a, k1 = klemme(ceil(2.4 * s[p] / zelle), 1, 24), k2 = klemme(ceil(2.4 * s[q] / zelle), 1, 24); let w = 0; const G = []; for (let u = 0; u < k1; u++) for (let v = 0; v < k2; v++) { const e = k1 > 1 ? ((u + .5) / k1 - .5) * 3.4 : 0, t = k2 > 1 ? ((v + .5) / k2 - .5) * 3.4 : 0, h = exp(-.5 * (e * e + t * t)); w += h; G.push(e * s[p], t * s[q], h); }
    for (let k = 0; k < G.length; k += 3) { const e = G[k], t = G[k + 1], cx = floor((x + R[p] * e + R[q] * t - x0) / zelle), cz = floor((z + R[6 + p] * e + R[6 + q] * t - z0) / zelle), cy = floor((y + R[3 + p] * e + R[3 + q] * t - UNTEN) / STUFE); if (cx < 0 || cz < 0 || cy < 0 || cx >= nx || cz >= nz || cy >= LAGEN) continue; const c = cz * nx + cx, g = f * G[k + 2] / w / A; m[cy * N + c] += g; for (let u = 0; u < 3; u++) farbe[4 * c + u] += g * S.farbe[4 * i + u] / 255; farbe[4 * c + 3] += g; }
  } return { x0, z0, nx, nz, zelle, m, farbe, ab, unten: UNTEN };
}
const lage = (H, h) => floor((h - H.unten) / STUFE + 1e-6);
/** Feste Hindernisse als Vielecke für Phys.collide. Ab H.ab (cm) stört ein Gegenstand, über `durch` passt das Auto darunter her. → [{ pts, h }] */
export function hindernisse(H, flaeche, { durch = 3.4, dicht = .4, klein = 1.6 } = {}) {
  const { x0, z0, nx, nz, zelle, m, farbe, ab, unten: UNTEN } = H, N = nx * nz, B = new Uint8Array(N), hoch = new Float32Array(N), dichte = new Float32Array(N), steht = new Uint8Array(N), l0 = lage(H, ab), l1 = lage(H, durch), in_ = new Uint8Array(N); for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) in_[z * nx + x] = inPoly(flaeche, x0 + (x + .5) * zelle, z0 + (z + .5) * zelle) ? 1 : 0;
  const hoch0 = lage(H, 14), voll = (i, l) => m[l * N + i] + m[(l - 1) * N + i] > dicht;
  for (let i = 0; i < N; i++) {
    if (!in_[i]) continue; let tisch = 0, im = 0, top = 0, fuss = 0; for (let l = 0; l < l0; l++) tisch += m[l * N + i]; for (let l = l0; l < l1; l++) im += m[l * N + i];
    // Oberkante: von unten nach oben, bis eine Lücke von mehr als 1,5 cm kommt. Nebel weit darüber zählt nicht zur Höhe
    for (let l = l0, leer = 0; l < LAGEN; l++) if (voll(i, l) && (l > l0 || m[l * N + i] > dicht * .5)) { fuss ||= l; leer = 0; const u = m[(l - 1) * N + i]; top = UNTEN + (l + .8 - u / (m[l * N + i] + u)) * STUFE; } else if (fuss && ++leer > 3) break;
    if (im > dicht || (tisch < .25 && fuss && fuss < hoch0)) { B[i] = 1; hoch[i] = max(top, ab); dichte[i] = im; steht[i] = tisch < .25 || m[l0 * N + i] + m[(l0 + 1) * N + i] > dicht ? 1 : 0; }
  }
  // Lücken schließen, Eingeschlossenes füllen (von einem Buch sieht man nur Rand und Deckel), Krümel weglassen
  let C = wachse(wachse(B, nx, nz, 1, 1), nx, nz, 1, 0); for (let i = 0; i < N; i++) if (!in_[i]) C[i] = 0; const aus = new Uint8Array(N), st = []; for (let i = 0; i < N; i++) if (!C[i] && (i < nx || i >= N - nx || i % nx === 0 || i % nx === nx - 1)) { aus[i] = 1; st.push(i); } while (st.length) { const c = st.pop(), x = c % nx; for (const j of [x ? c - 1 : -1, x < nx - 1 ? c + 1 : -1, c - nx, c + nx]) if (j >= 0 && j < N && !C[j] && !aus[j]) { aus[j] = 1; st.push(j); } } for (let i = 0; i < N; i++) if (!aus[i]) C[i] = 1;
    // Echte Dinge stehen auf dem Tisch. Was über sichtbarer Platte schwebt oder klein und dünn ist, sind Reste aus der Rechnung
  const echt = t => { const f = t.length * zelle * zelle; if (f < klein) return false; let s = 0, d = 0, n = 0; for (const i of t) if (B[i]) { n++; s += steht[i]; d += dichte[i]; } if (!n || s <= n * .35 || (f <= 5 && d <= n * dicht * 2.2)) return false;
    // Beulen: niedrig und so gefärbt wie der Tisch gleich daneben. Glatte Flächen ohne Muster werden in der Rechnung leicht wellig
    const h = t.map(i => hoch[i]).filter(v => v).sort((a, b) => a - b); if (h[h.length >> 1] > 2.2) return true; const T = new Set(t), ring = new Set(), F = l => { const c = [0, 0, 0, 0]; for (const i of l) for (let k = 0; k < 4; k++) c[k] += farbe[4 * i + k] / max(farbe[4 * i + 3], .1); return c.map(v => v / (c[3] || 1)); }; for (const i of t) for (const [a, b] of [[5, 0], [-5, 0], [0, 5], [0, -5], [4, 4], [-4, 4], [4, -4], [-4, -4]]) { const x = i % nx + a, z = (i / nx | 0) + b, j = z * nx + x; if (x >= 0 && z >= 0 && x < nx && z < nz && in_[j] && !T.has(j) && !C[j]) ring.add(j); } if (ring.size < 6) return true; const p = F(t), q = F(ring); return hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > .07; };
  return teile(C, nx, nz).filter(echt).map(t => { const h = t.map(i => hoch[i]).filter(v => v > 0).sort((a, b) => a - b), pts = umriss(t, nx, nz).map(([x, z]) => [r2(x0 + x * zelle), r2(z0 + z * zelle)]); return { pts, h: r2(h[h.length * .92 | 0] || ab), f: t.length * zelle * zelle }; }).filter(o => o.pts.length > 2).sort((a, b) => b.f - a.f).slice(0, 80).map(({ pts, h }) => ({ pts, h }));
}
// Außenrand einer Zellgruppe, geglättet und ausgedünnt
function umriss(t, nx) {
  const s = new Set(t), K = new Map(), kante = (a, b, c, d) => { const k = a + ',' + b; (K.get(k) || K.set(k, []).get(k)).push([c, d]); }; for (const i of t) { const x = i % nx, z = i / nx | 0; if (!s.has(i - nx) || !z) kante(x, z, x + 1, z); if (!s.has(i + 1) || x === nx - 1) kante(x + 1, z, x + 1, z + 1); if (!s.has(i + nx)) kante(x + 1, z + 1, x, z + 1); if (!s.has(i - 1) || !x) kante(x, z + 1, x, z); }
  let best = []; while (K.size) { const [k0] = K.keys(); let p = k0.split(',').map(Number), R = [], vor = null; for (;;) { const k = p.join(), l = K.get(k); if (!l) break; let j = 0; if (l.length > 1 && vor) j = l.findIndex(q => (q[0] - p[0]) * vor[1] - (q[1] - p[1]) * vor[0] < 0); if (j < 0) j = 0; const q = l.splice(j, 1)[0]; if (!l.length) K.delete(k); R.push(p); vor = [q[0] - p[0], q[1] - p[1]]; p = q; } if (abs(flaeche2(R)) > abs(flaeche2(best.length ? best : [[0, 0], [0, 0], [0, 0]]))) best = R; }
  let G = best.map((p, i) => { const a = best[(i + best.length - 1) % best.length], b = best[(i + 1) % best.length]; return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4]; }), e = .5; let P = duenne(G, e); while (P.length > 60) P = duenne(G, e *= 1.4); return P;
}
/** Über freien Stellen ist der Tisch flach: schwebende Reste kommen weg, dicke Wolken auf der Platte werden plattgedrückt. Sonst hängen sie beim Verfolgen
 *  wie Nebel vor der Kamera. Was über `durch` hängt und dicht ist, bleibt (Lampenarm, Bildschirmkante). */
export function raeumeAuf(S, H, dinge = [], flaeche = null, durch = 3.4) {
  const { x0, z0, nx, nz, zelle, m, ab } = H, N = nx * nz, l0 = lage(H, ab), zu = new Uint8Array(N), auf = new Uint8Array(N); for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) { const p = x0 + (x + .5) * zelle, q = z0 + (z + .5) * zelle, i = z * nx + x; if (dinge.some(d => inPoly(d.pts, p, q))) zu[i] = 1; if (!flaeche || inPoly(flaeche, p, q)) auf[i] = 1; }
  const nah = wachse(zu, nx, nz, max(2, round(1.2 / zelle)), 1), gut = [], platt = [];
  for (let i = 0; i < S.n; i++) {
    const x = S.pos[3 * i], y = S.pos[3 * i + 1], z = S.pos[3 * i + 2], cx = floor((x - x0) / zelle), cz = floor((z - z0) / zelle), l = lage(H, y), c = cz * nx + cx; if (cx < 1 || cz < 1 || cx >= nx - 1 || cz >= nz - 1 || nah[c] || !auf[c] || l >= LAGEN - 1 || y < -2.5) { gut.push(i); continue; }
    if (l >= l0) { const soll = y < durch ? .9 : .3; let ok = false; for (let a = -1; a <= 1 && !ok; a++) for (let b = -1; b <= 1 && !ok; b++) for (let e = -1; e <= 1; e++) if (m[(l + a) * N + (cz + b) * nx + cx + e] > soll) { ok = true; break; } if (ok) gut.push(i); continue; }
    const R = matrix(S.dreh[4 * i], S.dreh[4 * i + 1], S.dreh[4 * i + 2], S.dreh[4 * i + 3]); let h = 0; for (let k = 0; k < 3; k++) h += (R[3 + k] * S.skal[3 * i + k]) ** 2; if (h > .06) platt.push(gut.length); gut.push(i);
  }
  const T = waehle(S, gut); for (const i of platt) { const R = matrix(T.dreh[4 * i], T.dreh[4 * i + 1], T.dreh[4 * i + 2], T.dreh[4 * i + 3]); let a = 0, b = 0, d = 0; for (let k = 0; k < 3; k++) { const s = T.skal[3 * i + k] ** 2; a += R[k] * R[k] * s; b += R[k] * R[6 + k] * s; d += R[6 + k] * R[6 + k] * s; } const w = .5 * Math.atan2(2 * b, a - d), g = hypot((a - d) / 2, b), c = Math.cos(w), s = Math.sin(w); T.skal.set([sqrt((a + d) / 2 + g), .05, sqrt(max(1e-4, (a + d) / 2 - g))], 3 * i); T.dreh.set(drehungAus([c, 0, -s, 0, 1, 0, s, 0, c]), 4 * i); T.pos[3 * i + 1] *= .3; }
  return T;
}
/** Höchstens m Splats behalten: Tisch zuerst, dann nach sichtbarer Größe */
export function begrenze(S, m, flaeche) {
  const w = new Float32Array(S.n), xs = flaeche.map(p => p[0]), zs = flaeche.map(p => p[1]), mx = (min(...xs) + max(...xs)) / 2, mz = (min(...zs) + max(...zs)) / 2, R = max(max(...xs) - min(...xs), max(...zs) - min(...zs)) / 2 || 50; for (let i = 0; i < S.n; i++) { const d = hypot(S.pos[3 * i] - mx, S.pos[3 * i + 1], S.pos[3 * i + 2] - mz), s = [S.skal[3 * i], S.skal[3 * i + 1], S.skal[3 * i + 2]].sort((a, b) => b - a); w[i] = d > 1950 ? 0 : S.farbe[4 * i + 3] / 255 * sqrt(s[0] * s[1]) / max(R, d) * (d < R * 1.5 ? 6 : 1); }
  const g = m >= S.n ? 0 : Float32Array.from(w).sort()[S.n - m], l = []; for (let i = 0; i < S.n && l.length < m; i++) if (w[i] > g || (!g && w[i] > 0)) l.push(i); return l.length === S.n ? S : waehle(S, l);
}
/** Mittlere Farbe der Tischfläche 0..1, daraus wird das Licht für die Autos */
export function tischfarbe(S, flaeche) { const f = [0, 0, 0]; let w = 0; for (let i = 0; i < S.n; i += 3) if (abs(S.pos[3 * i + 1]) < .8 && inPoly(flaeche, S.pos[3 * i], S.pos[3 * i + 2])) { const a = S.farbe[4 * i + 3] * S.skal[3 * i]; w += a; for (let k = 0; k < 3; k++) f[k] += S.farbe[4 * i + k] / 255 * a; } return w ? f.map(v => v / w) : [.6, .55, .5]; }

// ---------- Antippen ----------
/** Erster sichtbarer Punkt auf einem Strahl (o Ursprung, d Richtung der Länge 1) → [x, y, z] oder null */
export function strahl(S, o, d) {
  const T = []; for (let i = 0; i < S.n; i++) { const x = S.pos[3 * i] - o[0], y = S.pos[3 * i + 1] - o[1], z = S.pos[3 * i + 2] - o[2], t = x * d[0] + y * d[1] + z * d[2]; if (t <= 0) continue; const g = max(S.skal[3 * i], S.skal[3 * i + 1], S.skal[3 * i + 2]) * 2.6, e = x * x + y * y + z * z - t * t; if (e > g * g) continue;
    // Deckkraft genau auf dem Strahl
    const R = matrix(S.dreh[4 * i], S.dreh[4 * i + 1], S.dreh[4 * i + 2], S.dreh[4 * i + 3]); let a = 0, b = 0, c = 0; for (let k = 0; k < 3; k++) { const s = max(S.skal[3 * i + k], g * .02), u = (R[k] * x + R[3 + k] * y + R[6 + k] * z) / s, v = (R[k] * d[0] + R[3 + k] * d[1] + R[6 + k] * d[2]) / s; a += v * v; b += u * v; c += u * u; } const w = S.farbe[4 * i + 3] / 255 * exp(-.5 * max(0, c - b * b / a)); if (w > .02) T.push([b / a, w]); }
  T.sort((p, q) => p[0] - q[0]); let r = 1; for (const [t, w] of T) { r *= 1 - w; if (r < .5) return [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t]; } return null;
}
