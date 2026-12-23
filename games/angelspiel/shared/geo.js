// Angelspiel – Geometrie-Helfer: Einzelteile mit Farbe und Pixel-Oberfläche, Laub aus Blattkarten, Felsen
import * as THREE from 'three';
import { S } from './surface.js';
const _q = new THREE.Quaternion(), _e = new THREE.Euler();
const PX = 0.8; // Kacheln der 64er-Oberfläche pro Meter (~51 Pixel/m)
function mat(p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) {
  _e.set(r[0], r[1], r[2]); _q.setFromEuler(_e);
  return new THREE.Matrix4().compose(new THREE.Vector3(...p), _q.clone(), new THREE.Vector3(...(Array.isArray(s) ? s : [s, s, s])));
}
/* Oberfläche aus der Farbe ableiten: Braun = Holz, Grau = Stein, kräftiges Orange = Stoff */
function surfaceOf(c) {
  const h = {}; c.getHSL(h, THREE.SRGBColorSpace); const d = h.h * 360;
  if (h.s < 0.11 && h.l > 0.34 && h.l < 0.68) return S.STONE;
  if (d >= 14 && d <= 48 && h.s > 0.16 && h.s < 0.62 && h.l > 0.1 && h.l < 0.6) return S.WOOD;
  if (d >= 10 && d <= 34 && h.s >= 0.62 && h.l > 0.4) return S.CLOTH;
  return S.PLAIN;
}
let seedUV = 0;
export function part(geo, color, p, r, s, surf) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k);
  const c = new THREE.Color(color), layer = surf ?? surfaceOf(c), sc = Array.isArray(s) ? s : s ? [s, s, s] : [1, 1, 1];
  // Maserung folgt der längsten Seite des Teils, im eigenen Maßstab vor dem Drehen
  g.computeBoundingBox(); const bb = g.boundingBox, ext = [(bb.max.x - bb.min.x) * sc[0], (bb.max.y - bb.min.y) * sc[1], (bb.max.z - bb.min.z) * sc[2]], L = ext.indexOf(Math.max(...ext));
  const P = g.attributes.position, n = P.count, t = new Float32Array(n * 4), a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), ou = (seedUV = (seedUV * 7 + 3) % 97) / 97, ov = (seedUV * 5 % 97) / 97;
  for (let i = 0; i < n; i += 3) {
    a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1).sub(a); d.fromBufferAttribute(P, i + 2).sub(a); b.multiply(new THREE.Vector3(...sc)); d.multiply(new THREE.Vector3(...sc)); b.cross(d);
    const nn = [Math.abs(b.x), Math.abs(b.y), Math.abs(b.z)], D = nn.indexOf(Math.max(...nn)); let V = L, U = 3 - L - D, lay = layer;
    if (D === L) { V = (L + 1) % 3; U = (L + 2) % 3; if (layer === S.WOOD) lay = S.RINGS; }
    for (let j = 0; j < 3; j++) { const v = [P.getX(i + j) * sc[0], P.getY(i + j) * sc[1], P.getZ(i + j) * sc[2]]; t.set(lay === S.RINGS ? [v[U] * 1.1 + 0.125, v[V] * 1.1 + 0.125, lay, 0] : [v[U] * PX + ou, v[V] * PX + ov, lay, 0], (i + j) * 4); }
  }
  g.applyMatrix4(mat(p, r, s));
  const col = new Float32Array(n * 3); for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aT', new THREE.BufferAttribute(t, 4));
  geo.dispose(); return g;
}
// Höhe und Radius je Modell für das Ausblenden vor der Kamera
export function addSize(g) { const b = g.boundingBox, r = Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z), n = g.attributes.position.count, a = new Float32Array(n * 2); for (let i = 0; i < n; i++) { a[i * 2] = b.max.y; a[i * 2 + 1] = r; } g.setAttribute('aH', new THREE.BufferAttribute(a, 2)); return g; }
/* Steg und Boot liegen flach unter der Figur: nie als Sichthindernis ausblenden (Höhe weit unter jeder Sichtlinie) */
export function neverHide(g) { const a = g.attributes.aH; if (a) for (let i = 0; i < a.count; i++) a.setX(i, -99); return g; }
export function merge(parts) {
  let n = 0; for (const g of parts) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), nor = new Float32Array(n * 3), at = new Float32Array(n * 4); let o = 0;
  for (const g of parts) {
    if (!g.attributes.normal) g.computeVertexNormals();
    pos.set(g.attributes.position.array, o * 3); col.set(g.attributes.color.array, o * 3); nor.set(g.attributes.normal.array, o * 3); at.set(g.attributes.aT.array, o * 4); o += g.attributes.position.count; g.dispose();
  }
  // gleiche Ecken zusammenlegen: ein Drittel weniger Rechenarbeit je Blattkarte
  const idx = [], seen = new Map(); let m = 0;
  for (let i = 0; i < n; i++) {
    const a = i * 3, b = i * 4, k = [pos[a], pos[a + 1], pos[a + 2], nor[a], nor[a + 1], nor[a + 2], col[a], col[a + 1], col[a + 2], at[b], at[b + 1], at[b + 2], at[b + 3]].map(v => Math.round(v * 2000)).join(); let j = seen.get(k);
    if (j === undefined) { j = m++; seen.set(k, j); for (let c = 0; c < 3; c++) { pos[j * 3 + c] = pos[a + c]; nor[j * 3 + c] = nor[a + c]; col[j * 3 + c] = col[a + c]; } for (let c = 0; c < 4; c++) at[j * 4 + c] = at[b + c]; }
    idx.push(j);
  }
  const out = new THREE.BufferGeometry(); out.setIndex(idx);
  const pos_ = pos.slice(0, m * 3), col_ = col.slice(0, m * 3), nor_ = nor.slice(0, m * 3), at_ = at.slice(0, m * 4);
  out.setAttribute('position', new THREE.BufferAttribute(pos_, 3)); out.setAttribute('color', new THREE.BufferAttribute(col_, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor_, 3)); out.setAttribute('aT', new THREE.BufferAttribute(at_, 4));
  out.computeBoundingSphere(); out.computeBoundingBox(); addSize(out); if (at_.some((v, i) => i % 4 === 3 && v > 1.5)) out.boundingSphere.radius += 0.6; return out;
}
export const Cyl = (a, b, h, s) => new THREE.CylinderGeometry(a, b, h, s);
export const Tube = (a, b, h, s) => new THREE.CylinderGeometry(a, b, h, s, 1, true);
export const Cone = (r, h, s) => new THREE.ConeGeometry(r, h, s, 1, true); // offen: Boden sieht man von oben nie
export const Box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
export const Ico = r => new THREE.IcosahedronGeometry(r, 0);
export const Dode = r => new THREE.DodecahedronGeometry(r, 0);
export const Oct = r => new THREE.OctahedronGeometry(r, 0);

/* Karten sammeln: jede Karte ist ein Rechteck mit eigener Lichtrichtung */
export class Cards {
  constructor() { this.p = []; this.c = []; this.n = []; this.t = []; }
  add(layer, col, c, right, up, nrm, w, h, base = false) { // base: c ist die Mitte der Unterkante
    const q = (sx, sy) => { const y = base ? (sy + 1) / 2 * h : sy * h / 2; this.p.push(c.x + right.x * sx * w / 2 + up.x * y, c.y + right.y * sx * w / 2 + up.y * y, c.z + right.z * sx * w / 2 + up.z * y); this.c.push(col.r, col.g, col.b); this.n.push(nrm.x, nrm.y, nrm.z); this.t.push((sx + 1) / 2 * 0.98 + 0.01, (sy + 1) / 2 * 0.98 + 0.01, layer, 1); };
    q(-1, -1); q(1, -1); q(1, 1); q(-1, -1); q(1, 1); q(-1, 1); return this;
  }
  // zum Betrachter gedrehte Karte (siehe surface.js, Art 2)
  face(layer, col, c, nrm, w, roll) { for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { this.p.push(c.x, c.y, c.z); this.c.push(col.r, col.g, col.b); this.n.push(nrm.x, nrm.y, nrm.z); this.t.push(u, v, layer + roll * 0.35, 2 + w / 10); } }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(this.t, 4)); return g; }
}
const rng = s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* Laubkugel: dunkler Kern, darauf nach außen gerichtete Blattkarten; unten satt und kühl, oben hell */
export function leafBlob(out, color, c, r, o = {}) {
  const { n = 22, sq = 0.85, size = 0.95, seed = 5, layer = S.LEAF, core = 0.72, low = -0.55 } = o, R = rng(seed * 7919 + 13), C = new Cards(), base = new THREE.Color(color), col = new THREE.Color(), cc = V(...c);
  const dark = base.clone().multiply(new THREE.Color(0.32, 0.44, 0.5));
  out.push(part(Oct(r * core * 1.25), '#ffffff', c, [0.3, seed, 0], [1, sq, 1], S.PLAIN)); { const a = out[out.length - 1].attributes.color.array; for (let i = 0; i < a.length; i += 3) { a[i] = dark.r; a[i + 1] = dark.g; a[i + 2] = dark.b; } }
  for (let i = 0; i < n; i++) {
    const y = 1 - (i + 0.5) / n * (1 - low), a = i * 2.39996 + seed, k = Math.sqrt(Math.max(0, 1 - y * y)), d = V(Math.cos(a) * k, y, Math.sin(a) * k);
    const w = r * size * (0.85 + R() * 0.35), pos = cc.clone().add(V(d.x * r * 0.84, d.y * r * 0.84 * sq, d.z * r * 0.84)), h = d.y * 0.5 + 0.5;
    col.copy(base).multiply(new THREE.Color(0.6 + h * 0.52, 0.72 + h * 0.36, 0.86 + h * 0.06)).multiplyScalar(0.9 + R() * 0.24);
    C.face(layer, col, pos, d.clone().add(V(0, 0.3, 0)).normalize(), w, R() * 2 - 1);
  }
  out.push(C.geo()); return out;
}
/* Nadelbaum-Etagen */
export function pineTiers(out, color, tiers, snow) {
  const C = new Cards(), base = new THREE.Color(color), col = new THREE.Color(), white = new THREE.Color('#dfe8ee'), R = rng(77);
  tiers.forEach(([y, r, h, n], ti) => {
    out.push(part(Cone(r * 0.62, h * 1.02, 7), '#' + base.clone().multiply(new THREE.Color(0.3, 0.42, 0.5)).getHexString(), [0, y + h * 0.05, 0], [0, ti, 0], [1, 1, 1], S.PLAIN));
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.283 + ti * 0.7, d = V(Math.cos(a), 0, Math.sin(a)), right = V(-d.z, 0, d.x), up = d.clone().multiplyScalar(-r * 0.95).add(V(0, h * 1.02, 0)).normalize();
      const nrm = d.clone().multiplyScalar(0.8).add(V(0, 0.55, 0)).normalize(), w = r * 6.283 / n * 1.55, hh = Math.hypot(r, h) * 1.02, c = d.clone().multiplyScalar(r * 1.0).add(V(0, y - h * 0.5, 0));
      const v = (0.82 + ti * 0.09) * (0.9 + R() * 0.22); col.copy(base).multiplyScalar(v); if (snow) col.lerp(white, i % 3 === 0 ? 0.35 : 0.72);
      C.add(S.NEEDLE, col, c, right, up, nrm, w, hh, true);
    }
  });
  out.push(C.geo()); return out;
}
/* Grasbüschel / Farn aus gekreuzten Karten; Licht wie der Boden, damit alles verschmilzt */
export function crossCards(color, layer, n, w, h, o = {}) {
  const { tilt = 0.12, off = 0.05, up1 = 1 } = o, C = new Cards(), col = new THREE.Color(color), nrm = V(0, 1, 0);
  for (let i = 0; i < n; i++) { const a = i / n * (o.full ? 6.283 : Math.PI) + 0.4, r = V(Math.cos(a), 0, Math.sin(a)), f = V(-r.z, 0, r.x), up = V(0, up1, 0).addScaledVector(f, tilt).normalize(); C.add(layer, col, f.clone().multiplyScalar(off), r, up, nrm, w, h, true); }
  return C.geo();
}
/* Fels: rundlich, kantig gebrochen, oben hell (auf Wunsch moosig), unten braun und feucht */
export function boulder(r, color, p = [0, 0, 0], s = [1, 0.7, 1], seed = 1, moss = 0, det = 1) {
  const g = new THREE.IcosahedronGeometry(r, det), P = g.attributes.position, h = (x, y, z) => { const q = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + seed * 41.3) * 43758.5453; return q - Math.floor(q); };
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = 0.84 + h(Math.round(x / r * 9), Math.round(y / r * 9), Math.round(z / r * 9)) * 0.3; P.setXYZ(i, x * k, Math.min(y * k, r * 0.78), z * k); }
  const q = part(g, color, p, [0, seed, 0], s, S.STONE); q.computeVertexNormals();
  const N = q.attributes.normal, Q = q.attributes.position, C = q.attributes.color, b = new THREE.Color(color), c = new THREE.Color(), br = new THREE.Color('#6b4a34'), mo = new THREE.Color('#7f9a3a'), y0 = p[1] - r * s[1] * 0.4;
  for (let i = 0; i < Q.count; i += 3) {
    const ny = N.getY(i), my = (Q.getY(i) + Q.getY(i + 1) + Q.getY(i + 2)) / 3; c.copy(b).multiplyScalar(0.74 + Math.max(0, ny) * 0.52); if (ny < 0.35) c.multiply(new THREE.Color(0.82, 0.9, 1.05));
    if (moss && ny > 0.55 && h(i, 2, 3) < moss) c.lerp(mo, 0.75); if (my < y0 + r * s[1] * 0.35) c.lerp(br, 0.45);
    for (let j = 0; j < 3; j++) C.setXYZ(i + j, c.r, c.g, c.b);
  }
  return q;
}
