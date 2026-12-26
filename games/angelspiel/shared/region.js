// Angelspiel – Modelle für Küste, Berge und Moor (gelten für beide Looks)
import * as THREE from 'three';
import { S } from './surface.js';
import { part, merge, neverHide, Cyl, Tube, Cone, Box, Ico, Dode, Oct, leafBlob, crossCards, boulder } from './geo.js';
const H = (i, k = 1) => { const q = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return q - Math.floor(q); }, PI = Math.PI;

export const REGION_OBJECTS = {
  strandkorb:    { name: 'Strandkorb blau', group: 'coast', radius: 0.8, hard: true },
  strandkorbrot: { name: 'Strandkorb rot', group: 'coast', radius: 0.8, hard: true },
  strandhafer:   { name: 'Strandhafer', group: 'coast', radius: 0, natural: true },
  duenenzaun:    { name: 'Dünenzaun', group: 'coast', radius: 0.35 },
  buhne:         { name: 'Buhne', group: 'coast', radius: 0, onWater: 'any', len: [3, 16], unit: 'Länge' },
  leuchtturm:    { name: 'Leuchtturm', group: 'coast', radius: 1.9, hard: true },
  fischerhuette: { name: 'Fischerhütte', group: 'coast', radius: 2.1, hard: true },
  boje:          { name: 'Boje', group: 'coast', radius: 0, onWater: true },
  fahne:         { name: 'Strandfahne', group: 'coast', radius: 0.2 },
  treibholz:     { name: 'Treibholz', group: 'coast', radius: 0.5, natural: true },
  sandburg:      { name: 'Sandburg', group: 'coast', radius: 0.4 },
  anker:         { name: 'Anker', group: 'coast', radius: 0.5 },
  findling:      { name: 'Findling', group: 'mountain', radius: 1.05, natural: true, hard: true },
  felswand:      { name: 'Felsnadel', group: 'mountain', radius: 1.5, natural: true, hard: true },
  wasserfall:    { name: 'Wasserfall', group: 'mountain', radius: 0, onWater: 'any', len: [3, 12], unit: 'Höhe' },
  almhuette:     { name: 'Almhütte', group: 'mountain', radius: 2.3, hard: true },
  gipfelkreuz:   { name: 'Gipfelkreuz', group: 'mountain', radius: 0.3, hard: true },
  steinmann:     { name: 'Steinmännchen', group: 'mountain', radius: 0.35, natural: true },
  latsche:       { name: 'Bergkiefer', group: 'mountain', radius: 0.7, natural: true },
  enzian:        { name: 'Enzian', group: 'mountain', radius: 0, natural: true },
  feldbett:      { name: 'Feldbett', group: 'camp', radius: 0.7 },
  lichterkette:  { name: 'Lichterkette', group: 'camp', radius: 0.15 },
  raeucherofen:  { name: 'Räucherofen', group: 'camp', radius: 0.5, hard: true },
  auftragstafel: { name: 'Auftragstafel', group: 'camp', radius: 0.45 },
  toterbaum:     { name: 'Toter Baum', group: 'moor', radius: 0.35, natural: true, hard: true },
  birke:         { name: 'Birke', group: 'moor', radius: 0.32, natural: true, hard: true },
  wollgras:      { name: 'Wollgras', group: 'moor', radius: 0, natural: true },
  wurzel:        { name: 'Wurzelwerk', group: 'moor', radius: 0.6, natural: true },
  hinkelstein:   { name: 'Hinkelstein', group: 'moor', radius: 0.55, natural: true, hard: true },
  bohlenweg:     { name: 'Bohlenweg', group: 'moor', radius: 0, onWater: 'any', len: [2, 16], unit: 'Länge' },
  grabkreuz:     { name: 'Altes Holzkreuz', group: 'moor', radius: 0.2 }
};
export const isDeck = t => t === 'dock' || t === 'bohlenweg';
export const hasLen = t => t === 'dock' || !!(REGION_OBJECTS[t] && REGION_OBJECTS[t].len);

/* Verstreute Kleinigkeiten auf den neuen Untergründen */
let _deco = null;
export function regionDeco() {
  if (_deco) return _deco;
  const dunegrass = merge([crossCards('#87904f', S.GRASS, 3, 0.62, 0.74, { tilt: 0.42, off: 0.05, full: true }), crossCards('#a39c62', S.GRASS, 2, 0.5, 0.9, { tilt: 0.2, off: 0.02 })]);
  const cot = [crossCards('#7d8a44', S.GRASS, 2, 0.36, 0.42, { tilt: 0.15 })]; for (let i = 0; i < 5; i++) { const a = i * 2.4, d = 0.07 + H(i) * 0.12, h = 0.42 + H(i, 2) * 0.2, x = Math.cos(a) * d, z = Math.sin(a) * d; cot.push(part(Tube(0.006, 0.008, h, 3), '#8a8a4a', [x, h / 2, z], undefined, undefined, S.PLAIN), part(Ico(0.05), '#f4f1e8', [x, h + 0.03, z], undefined, [1, 1.35, 1], S.PLAIN)); }
  const hea = [crossCards('#6d6f3e', S.GRASS, 2, 0.42, 0.3, { tilt: 0.3 })]; for (let i = 0; i < 14; i++) { const a = i * 2.4, d = 0.04 + Math.sqrt(i / 14) * 0.22, h = 0.17 + H(i, 3) * 0.16, x = Math.cos(a) * d, z = Math.sin(a) * d; hea.push(part(Cone(0.035, 0.16, 4), ['#b0609e', '#954a8c', '#c884b6'][i % 3], [x, h, z], [Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3], undefined, S.PLAIN)); }
  const alp = []; for (let i = 0; i < 4; i++) { const a = i * 1.9, d = 0.1 + i * 0.03, x = Math.cos(a) * d, z = Math.sin(a) * d, c = i % 2 ? '#3f55d0' : '#f2efe2'; alp.push(part(Cyl(0.008, 0.008, 0.12, 3), '#5d9440', [x, 0.06, z], undefined, undefined, S.PLAIN), part(Cone(0.05, 0.05, 5), c, [x, 0.135, z], [PI, 0, 0], undefined, S.PLAIN), part(Oct(0.016), '#f5d04a', [x, 0.15, z], undefined, undefined, S.PLAIN)); }
  return _deco = { dunegrass, cotton: merge(cot), heather: merge(hea), alpine: merge(alp) };
}

function basket(stripe) { // Strandkorb: geflochtener Korb, gestreifter Stoff, Haube, Fußstütze
  const W = '#e9e2cf', W2 = '#cbbf9f', ps = [part(Box(1.3, 0.42, 0.86), W, [0, 0.27, 0], undefined, undefined, S.CLOTH), part(Box(1.34, 0.07, 0.9), '#8a6238', [0, 0.05, 0])];
  for (let i = 0; i < 4; i++) ps.push(part(Box(1.32, 0.018, 0.88), W2, [0, 0.13 + i * 0.1, 0], undefined, undefined, S.PLAIN));
  ps.push(part(Box(1.3, 1.02, 0.09), W, [0, 0.98, -0.46], [-0.16, 0, 0], undefined, S.CLOTH));
  for (const x of [-0.63, 0.63]) { ps.push(part(Box(0.09, 0.8, 0.8), W, [x, 0.82, -0.14], [-0.1, 0, 0], undefined, S.CLOTH), part(Box(0.1, 0.05, 0.62), '#8a6238', [x, 0.62, 0.16])); }
  // Haube aus Bögen
  for (let i = 0; i < 5; i++) { const a = i / 4 * 1.35, y = 1.42 + Math.sin(a) * 0.36, z = -0.52 + (1 - Math.cos(a)) * 0.72 + i * 0.05; ps.push(part(Box(1.34, 0.07, 0.34), i % 2 ? W : W2, [0, y, z], [-1.35 + a, 0, 0], undefined, S.CLOTH)); }
  // Polster: Längsstreifen
  for (let i = 0; i < 9; i++) { const x = (i - 4) * 0.125, c = i % 2 ? '#f7f4ea' : stripe; ps.push(part(Box(0.125, 0.86, 0.05), c, [x, 0.96, -0.39], [-0.16, 0, 0], undefined, S.PLAIN), part(Box(0.125, 0.08, 0.6), c, [x, 0.5, 0.02], undefined, undefined, S.PLAIN), part(Box(0.125, 0.05, 0.42), c, [x, 1.72, -0.05], [0.12, 0, 0], undefined, S.PLAIN), part(Box(0.125, 0.16, 0.02), c, [x, 1.62, 0.17], undefined, undefined, S.PLAIN)); }
  ps.push(part(Box(0.52, 0.16, 0.4), W, [-0.3, 0.14, 0.62], undefined, undefined, S.CLOTH), part(Box(0.52, 0.16, 0.4), W, [0.3, 0.14, 0.62], undefined, undefined, S.CLOTH), part(Box(0.2, 0.14, 0.02), '#f7f4ea', [0.4, 0.3, 0.44], undefined, undefined, S.PLAIN), part(Box(0.05, 0.08, 0.025), '#2f2f2f', [0.4, 0.3, 0.443], undefined, undefined, S.PLAIN));
  return merge(ps);
}
function house({ w, d, h, wall, wall2, roof, roofH, over = 0.35, door = '#5a3a22', logs, chimney }) {
  const ps = [part(Box(w, h, d), wall, [0, h / 2, 0])];
  if (logs) for (let y = 0.14; y < h; y += 0.27) for (const z of [d / 2 + 0.03, -d / 2 - 0.03]) ps.push(part(Box(w + 0.36, 0.17, 0.1), wall2, [0, y, z]));
  if (logs) for (let y = 0.27; y < h; y += 0.27) for (const x of [w / 2 + 0.03, -w / 2 - 0.03]) ps.push(part(Box(0.1, 0.17, d + 0.36), wall2, [x, y, 0]));
  const sh = new THREE.Shape(); sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(0, roofH); sh.lineTo(-w / 2, 0); ps.push(part(new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false }), wall2, [0, h, -d / 2]));
  const L = Math.hypot(w / 2 + over, roofH * (1 + over / (w / 2))), a = Math.atan2(roofH, w / 2);
  for (const s of [-1, 1]) { ps.push(part(Box(L, 0.16, d + over * 2), roof, [s * (w / 4 + over / 2 - 0.02), h + roofH / 2 - over * Math.tan(a) / 2 + 0.1, 0], [0, 0, -s * a])); for (let i = 0; i < 4; i++) ps.push(part(Box(0.05, 0.03, d + over * 2 + 0.02), '#2f2a24', [s * (w / 2 + over) * (i + 0.6) / 4.2, h + roofH + 0.2 - (w / 2 + over) * (i + 0.6) / 4.2 * Math.tan(a), 0], [0, 0, -s * a], undefined, S.PLAIN)); }
  ps.push(part(Box(0.86, 1.75, 0.08), door, [-w * 0.18, 0.88, d / 2 + 0.07]), part(Box(0.05, 0.05, 0.06), '#d9c27a', [-w * 0.18 + 0.32, 0.9, d / 2 + 0.13], undefined, undefined, S.PLAIN));
  const win = (x, y, z, ry) => { ps.push(part(Box(0.78, 0.72, 0.07), '#f2ecdc', [x, y, z], [0, ry, 0], undefined, S.PLAIN), part(Box(0.62, 0.56, 0.09), '#ffd98a', [x, y, z], [0, ry, 0], undefined, S.PLAIN), part(Box(0.05, 0.56, 0.11), '#f2ecdc', [x, y, z], [0, ry, 0], undefined, S.PLAIN), part(Box(0.62, 0.05, 0.11), '#f2ecdc', [x, y, z], [0, ry, 0], undefined, S.PLAIN)); };
  win(w * 0.24, 1.25, d / 2 + 0.06, 0); win(w / 2 + 0.06, 1.25, 0, PI / 2); win(-w / 2 - 0.06, 1.25, 0, PI / 2);
  if (chimney) ps.push(part(Box(0.4, 1, 0.4), chimney, [w * 0.24, h + roofH * 0.85, -d * 0.2], undefined, undefined, S.STONE), part(Box(0.5, 0.1, 0.5), '#6d6a66', [w * 0.24, h + roofH * 0.85 + 0.52, -d * 0.2], undefined, undefined, S.STONE));
  return ps;
}
function limb(ps, col, x, y, z, ax, az, len, r, depth, seed) { // knorriger Ast mit Verzweigungen
  const dx = Math.sin(az) * Math.cos(ax), dy = Math.cos(az) * Math.cos(ax), dz = Math.sin(ax), n = 2; let px = x, py = y, pz = z, a = ax, b = az;
  for (let i = 0; i < n; i++) { const l = len / n, sx = Math.sin(b) * Math.cos(a), sy = Math.cos(b) * Math.cos(a), sz = Math.sin(a), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(sx, sy, sz).normalize()), e = new THREE.Euler().setFromQuaternion(q); ps.push(part(Tube(r * (1 - (i + 1) / n * 0.55), r * (1 - i / n * 0.55), l * 1.06, 5), col, [px + sx * l / 2, py + sy * l / 2, pz + sz * l / 2], [e.x, e.y, e.z], undefined, S.BARK)); px += sx * l; py += sy * l; pz += sz * l; a += (H(seed + i, 4) - 0.5) * 0.9; b += (H(seed + i, 5) - 0.5) * 0.9; }
  if (depth > 0) for (let k = 0; k < 2 + (depth > 1 ? 1 : 0); k++) limb(ps, col, px - dx * len * 0.1 * k, py - dy * len * 0.14 * k, pz - dz * len * 0.1 * k, a + (H(seed + k, 6) - 0.5) * 2.1, b + (H(seed + k, 7) - 0.5) * 2.1, len * (0.5 + H(seed + k, 8) * 0.2), r * 0.42, depth - 1, seed * 3 + k + 1);
}

const cache = {};
export function regionProp(t, o = {}) {
  if (!REGION_OBJECTS[t]) return null; const len = o.len || 6, key = hasLen(t) ? t + len : t; if (cache[key]) return cache[key]; let g;
  switch (t) {
    case 'strandkorb': g = basket('#2f6fb8'); break;
    case 'strandkorbrot': g = basket('#c8402f'); break;
    case 'strandhafer': g = merge([crossCards('#838d4d', S.GRASS, 5, 0.85, 0.95, { tilt: 0.5, off: 0.1, full: true }), crossCards('#a59d63', S.GRASS, 4, 0.7, 1.2, { tilt: 0.25, off: 0.05, full: true })]); break;
    case 'duenenzaun': { const ps = []; for (let i = 0; i < 13; i++) ps.push(part(Box(0.075, 0.95 + H(i) * 0.25, 0.03), ['#a58a63', '#927751', '#b49a72'][i % 3], [(i - 6) * 0.2, 0.45, (H(i, 2) - 0.5) * 0.05], [0, 0, (H(i, 3) - 0.5) * 0.16])); for (const y of [0.32, 0.76]) ps.push(part(Box(2.5, 0.025, 0.04), '#6f6a60', [0, y, 0.03], undefined, undefined, S.PLAIN)); for (const x of [-1.2, 1.2]) ps.push(part(Cyl(0.05, 0.06, 1.3, 6), '#7d6140', [x, 0.5, -0.03])); g = merge(ps); break; }
    case 'buhne': { const ps = []; for (let i = 0; i < len * 2.6; i++) { const z = i / 2.6, h = 1.7 + H(i) * 0.35 - z * 0.03; ps.push(part(Cyl(0.13, 0.15, h, 7), ['#57483a', '#4b4036', '#645443'][i % 3], [(i % 2 ? 0.16 : -0.16) + (H(i, 2) - 0.5) * 0.06, h / 2 - 1.25, z], [0, i, (H(i, 3) - 0.5) * 0.08]), part(Cyl(0.155, 0.16, 0.34, 7), '#4f6b3a', [(i % 2 ? 0.16 : -0.16), -0.02, z], undefined, undefined, S.PLAIN)); } g = merge(ps); break; }
    case 'leuchtturm': { const ps = [part(Cyl(1.95, 2.1, 0.5, 12), '#8d8f8a', [0, 0.2, 0], undefined, undefined, S.STONE)], hs = 1.55; for (let i = 0; i < 5; i++) { const r0 = 1.5 - i * 0.13, r1 = 1.5 - (i + 1) * 0.13; ps.push(part(Cyl(r1, r0, hs, 14), i % 2 ? '#f3efe4' : '#c23a2c', [0, 0.45 + hs * (i + 0.5), 0], undefined, undefined, S.CLOTH)); }
      const y = 0.45 + hs * 5; ps.push(part(Cyl(1.25, 1.05, 0.16, 14), '#3d4247', [0, y + 0.06, 0], undefined, undefined, S.PLAIN)); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; ps.push(part(Box(0.04, 0.5, 0.04), '#e9e6dc', [Math.cos(a) * 1.16, y + 0.38, Math.sin(a) * 1.16], undefined, undefined, S.PLAIN)); } ps.push(part(new THREE.TorusGeometry(1.16, 0.03, 4, 18), '#e9e6dc', [0, y + 0.62, 0], [PI / 2, 0, 0], undefined, S.PLAIN));
      for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; ps.push(part(Box(0.07, 0.95, 0.07), '#3d4247', [Math.cos(a) * 0.62, y + 0.6, Math.sin(a) * 0.62], undefined, undefined, S.PLAIN)); } ps.push(part(Cone(0.86, 0.62, 12), '#c23a2c', [0, y + 1.38, 0], undefined, undefined, S.CLOTH), part(Cyl(0.72, 0.72, 0.08, 12), '#3d4247', [0, y + 1.08, 0], undefined, undefined, S.PLAIN), part(Oct(0.12), '#d9c27a', [0, y + 1.74, 0], undefined, undefined, S.PLAIN));
      ps.push(part(Box(0.8, 1.6, 0.14), '#4a3526', [0, 1.22, 1.44], [-0.08, 0, 0])); for (let i = 1; i < 4; i++) ps.push(part(Box(0.34, 0.5, 0.1), '#ffd98a', [0, 1.4 + i * 1.55, 1.44 - i * 0.135], [-0.08, 0, 0], undefined, S.PLAIN)); g = merge(ps); break; }
    case 'fischerhuette': { const ps = house({ w: 3.1, d: 2.6, h: 1.95, wall: '#5f87a0', wall2: '#547a92', roof: '#6b5a44', roofH: 1.35, door: '#f0ead8' }); for (let i = 0; i < 9; i++) for (const z of [1.32, -1.32]) ps.push(part(Box(0.04, 1.95, 0.03), '#486a80', [-1.4 + i * 0.35, 0.98, z], undefined, undefined, S.PLAIN)); // Netz und Schwimmer an der Wand
      for (let i = 0; i < 5; i++) ps.push(part(Ico(0.11), i % 2 ? '#e0813a' : '#f2ecdc', [1.68, 1.5 - i * 0.2, 0.95 - (i % 2) * 0.16], undefined, undefined, S.PLAIN)); ps.push(part(Cyl(0.28, 0.28, 0.66, 9), '#7a5634', [1.95, 0.33, -0.7])); g = merge(ps); break; }
    case 'boje': g = merge([part(Cyl(0.34, 0.42, 0.34, 10), '#c8402f', [0, 0.06, 0], undefined, undefined, S.PLAIN), part(Cone(0.3, 0.72, 9), '#d9503a', [0, 0.58, 0], undefined, undefined, S.PLAIN), part(Cyl(0.2, 0.24, 0.16, 9), '#f3efe4', [0, 0.52, 0], undefined, undefined, S.PLAIN), part(Cyl(0.02, 0.02, 0.4, 4), '#3d4247', [0, 1.05, 0], undefined, undefined, S.PLAIN), part(Oct(0.09), '#ffcf5a', [0, 1.28, 0], undefined, undefined, S.PLAIN)]); break;
    case 'fahne': { const ps = [part(Cyl(0.03, 0.05, 3.4, 6), '#ece6d6', [0, 1.7, 0], undefined, undefined, S.PLAIN), part(Oct(0.07), '#d9c27a', [0, 3.43, 0], undefined, undefined, S.PLAIN)]; for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) ps.push(part(Box(0.17, 0.3, 0.025), j ? '#f7d046' : '#c8402f', [0.1 + i * 0.165, 3.12 - j * 0.3 - i * 0.012, Math.sin(i * 1.1) * 0.07], [0, Math.cos(i * 1.1) * 0.5, 0], undefined, S.PLAIN)); g = merge(ps); break; }
    case 'treibholz': { const ps = []; limb(ps, '#b4a792', -0.8, 0.12, 0, 0.1, 1.45, 1.7, 0.13, 1, 5); ps.push(part(Cyl(0.05, 0.08, 0.7, 5), '#a59882', [0.1, 0.2, 0.2], [0.9, 0, 0.6], undefined, S.BARK)); g = merge(ps); break; }
    case 'sandburg': { const c = '#d9bf86', ps = [part(Cyl(0.5, 0.62, 0.16, 12), c, [0, 0.06, 0], undefined, undefined, S.CLOTH), part(Cyl(0.22, 0.27, 0.36, 9), c, [0, 0.3, 0], undefined, undefined, S.CLOTH), part(Cone(0.2, 0.22, 9), '#e6d09c', [0, 0.58, 0], undefined, undefined, S.CLOTH)]; for (let i = 0; i < 4; i++) { const a = i * PI / 2 + 0.78; ps.push(part(Cyl(0.1, 0.13, 0.26, 7), c, [Math.cos(a) * 0.42, 0.24, Math.sin(a) * 0.42], undefined, undefined, S.CLOTH), part(Cone(0.11, 0.13, 7), '#e6d09c', [Math.cos(a) * 0.42, 0.43, Math.sin(a) * 0.42], undefined, undefined, S.CLOTH)); } ps.push(part(Cyl(0.008, 0.008, 0.26, 3), '#7a5634', [0, 0.78, 0]), part(Box(0.13, 0.08, 0.01), '#2f6fb8', [0.07, 0.86, 0], undefined, undefined, S.PLAIN)); g = merge(ps); break; }
    case 'anker': g = merge([part(Cyl(0.055, 0.065, 1.5, 7), '#4a4f54', [0, 0.72, 0], [0, 0, 0.22], undefined, S.PLAIN), part(new THREE.TorusGeometry(0.5, 0.055, 5, 10, PI), '#4a4f54', [0.17, 0.52, 0], [0, 0, PI + 0.22], undefined, S.PLAIN), part(Box(0.7, 0.07, 0.07), '#6b4a2e', [-0.12, 1.26, 0], [0, 0, 0.22]), part(new THREE.TorusGeometry(0.11, 0.025, 4, 9), '#5c6166', [-0.18, 1.56, 0], undefined, undefined, S.PLAIN), part(Cone(0.09, 0.2, 4), '#4a4f54', [0.7, 0.45, 0], [0, 0, 0.3], undefined, S.PLAIN), part(Cone(0.09, 0.2, 4), '#4a4f54', [-0.36, 0.64, 0], [0, 0, 0.5], undefined, S.PLAIN)]); break;
    case 'feldbett': { const ps = [part(Box(1.9, 0.09, 0.78), '#4f6f3a', [0, 0.4, 0], undefined, undefined, S.CLOTH), part(Box(0.46, 0.13, 0.6), '#f1ead6', [-0.68, 0.49, 0], undefined, undefined, S.CLOTH), part(Box(1.15, 0.07, 0.82), '#c05a34', [0.34, 0.47, 0], undefined, undefined, S.CLOTH)]; for (const x of [-0.72, 0, 0.72]) for (const s of [-1, 1]) ps.push(part(Cyl(0.022, 0.022, 0.86, 5), '#7a5a3a', [x, 0.2, 0], [s * 1.02, 0, 0])); g = merge(ps); break; }
    case 'lichterkette': { const ps = []; for (const s of [-1, 1]) ps.push(part(Cyl(0.04, 0.055, 2.3, 6), '#7a5a3a', [s * 1.7, 1.12, 0])); for (let i = 0; i < 12; i++) { const u = (i + 0.5) / 12, x = (u - 0.5) * 3.4, y = 2.18 - Math.sin(u * PI) * 0.42; ps.push(part(Box(0.3, 0.018, 0.018), '#2c2a28', [x, y, 0], [0, 0, (u - 0.5) * 1.15])); } g = merge(ps); break; }
    case 'raeucherofen': { const c = '#4a4c4e'; g = merge([part(Box(0.7, 1.0, 0.56), c, [0, 0.72, 0], undefined, undefined, S.PLAIN), part(Box(0.56, 0.44, 0.04), '#5d6062', [0, 0.94, 0.29], undefined, undefined, S.PLAIN), part(Box(0.4, 0.2, 0.04), '#d9642c', [0, 0.42, 0.29], undefined, undefined, S.PLAIN), part(Box(0.16, 0.03, 0.05), '#c9a24a', [0.1, 0.94, 0.33], undefined, undefined, S.PLAIN), part(Cyl(0.08, 0.09, 0.62, 8), '#3a3c3e', [0.16, 1.5, -0.08], undefined, undefined, S.PLAIN), part(Cone(0.15, 0.1, 8), '#3a3c3e', [0.16, 1.86, -0.08], undefined, undefined, S.PLAIN), ...[-1, 1].flatMap(x => [-1, 1].map(z => part(Box(0.07, 0.24, 0.07), '#3a3c3e', [x * 0.28, 0.1, z * 0.2], undefined, undefined, S.PLAIN)))]); break; }
    case 'auftragstafel': { const ps = [part(Box(1.3, 0.86, 0.06), '#8a6238', [0, 1.2, 0]), part(Box(1.44, 0.08, 0.12), '#5c3a1e', [0, 1.66, 0]), part(Box(1.44, 0.07, 0.1), '#5c3a1e', [0, 0.76, 0])]; for (const s of [-1, 1]) ps.push(part(Box(0.1, 1.72, 0.1), '#5c3a1e', [s * 0.66, 0.84, 0])); [[-0.4, 1.36, 0.06], [0.02, 1.3, -0.05], [0.42, 1.38, 0.04], [-0.3, 0.98, -0.04], [0.26, 0.98, 0.07]].forEach(([x, y, r], i) => ps.push(part(Box(0.27, 0.3, 0.015), i % 2 ? '#efe2bd' : '#f7f1de', [x, y, 0.04], [0, 0, r], undefined, S.PLAIN), part(Box(0.035, 0.035, 0.03), '#d2443a', [x, y + 0.12, 0.05], undefined, undefined, S.PLAIN))); g = merge(ps); break; }
    case 'findling': g = merge([boulder(1.1, '#8b8e8c', [0, 0.42, 0], [1.1, 0.85, 0.95], 23, 0.25, 2), boulder(0.42, '#9a9c98', [1.0, 0.12, 0.35], [1, 0.75, 1], 24, 0.15), boulder(0.28, '#7f827f', [-0.95, 0.06, 0.5], [1, 0.7, 1], 25)]); break;
    case 'felswand': g = merge([boulder(1.35, '#84888a', [0, 1.1, 0], [1, 1.75, 0.85], 31, 0.08, 2), boulder(0.95, '#8f9394', [0.85, 0.62, 0.3], [1, 1.35, 0.9], 32, 0.12, 2), boulder(0.75, '#7a7e81', [-0.9, 0.45, 0.1], [1, 1.2, 1], 33, 0.12), boulder(0.6, '#94979a', [0.1, 2.35, -0.05], [0.9, 1.5, 0.8], 34), boulder(0.35, '#8b8e8c', [0.4, 0.08, 1.05], [1, 0.7, 1], 35)]); break;
    case 'wasserfall': { const ps = []; for (let i = 0; i < len * 1.6; i++) { const y = i / 1.6; for (const s of [-1, 1]) ps.push(boulder(0.42 + H(i, s + 3) * 0.3, ['#7a7e81', '#868a8b', '#6e7275'][i % 3], [s * (1.35 + H(i, 5) * 0.25), y, -0.25 + (H(i, s + 7) - 0.5) * 0.4], [1, 0.95, 1], i * 2 + s + 50, 0.12)); } ps.push(part(Box(2.7, len + 0.2, 0.3), '#4c5254', [0, len / 2 - 0.1, -0.62], undefined, undefined, S.STONE)); for (let i = 0; i < 6; i++) ps.push(boulder(0.24 + H(i, 9) * 0.2, '#6e7275', [(i - 2.5) * 0.48, -0.08, 0.45 + H(i, 10) * 0.5], [1, 0.7, 1], 70 + i, 0.2)); g = merge(ps); break; }
    case 'almhuette': { const ps = house({ w: 3.4, d: 2.9, h: 1.9, wall: '#7a5232', wall2: '#8b6240', roof: '#5b5148', roofH: 1.15, over: 0.55, logs: true, chimney: '#87847e' }); for (let i = 0; i < 7; i++) ps.push(boulder(0.15, '#8b8e8c', [(i - 3) * 0.55, 2.42 + (3 - Math.abs(i - 3)) * 0.19, 1.15 - (i % 2) * 2.2], [1, 0.7, 1], 80 + i, 0, 0)); ps.push(part(Box(0.9, 0.16, 0.2), '#6a4a2c', [0.82, 0.82, 1.62])); for (let i = 0; i < 6; i++) ps.push(part(Oct(0.09), i % 2 ? '#d8344a' : '#f0f0ea', [0.48 + i * 0.14, 0.96, 1.64], undefined, undefined, S.PLAIN)); g = merge(ps); break; }
    case 'gipfelkreuz': g = merge([part(Box(0.16, 2.7, 0.16), '#7a5a3a', [0, 1.35, 0]), part(Box(1.25, 0.15, 0.14), '#7a5a3a', [0, 2.05, 0]), ...[0, 1, 2, 3, 4].map(i => boulder(0.26, '#8b8e8c', [Math.cos(i * 1.26) * 0.34, 0.1, Math.sin(i * 1.26) * 0.34], [1, 0.8, 1], 90 + i))]); break;
    case 'steinmann': g = merge([[0.34, 0.1], [0.27, 0.32], [0.23, 0.52], [0.17, 0.69], [0.12, 0.83]].map(([r, y], i) => boulder(r, i % 2 ? '#9a9c98' : '#85898a', [(H(i, 1) - 0.5) * 0.06, y, (H(i, 2) - 0.5) * 0.06], [1.1, 0.5, 1], 100 + i))); break;
    case 'latsche': { const ps = []; for (let i = 0; i < 5; i++) { const a = i * 1.26; limb(ps, '#5a4230', 0, 0.05, 0, Math.sin(a) * 1.0, Math.cos(a) * 1.0, 0.75, 0.05, 0, 40 + i); } leafBlob(ps, '#2f6140', [0, 0.55, 0], 0.55, { n: 14, layer: S.NEEDLE, seed: 61, sq: 0.7, size: 1.1 }); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.5; leafBlob(ps, ['#376f49', '#2a5839'][i % 2], [Math.cos(a) * 0.55, 0.4, Math.sin(a) * 0.55], 0.4, { n: 9, layer: S.NEEDLE, seed: 62 + i, sq: 0.7, size: 1.1 }); } g = merge(ps); break; }
    case 'enzian': { const ps = [crossCards('#5d9a44', S.GRASS, 2, 0.3, 0.2, { tilt: 0.4 })]; for (let i = 0; i < 7; i++) { const a = i * 2.4, d = 0.06 + i * 0.022, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 0.16 + H(i, 11) * 0.08; ps.push(part(Cone(0.055, 0.11, 5), i % 3 ? '#2f49cf' : '#4a68ea', [x, h, z], [PI + Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3], undefined, S.PLAIN), part(Oct(0.017), '#eef0ff', [x, h + 0.05, z], undefined, undefined, S.PLAIN)); } g = merge(ps); break; }
    case 'toterbaum': { const ps = [part(Tube(0.13, 0.24, 1.5, 7), '#6b6257', [0, 0.72, 0], [0.04, 0, -0.06], undefined, S.BARK)]; for (let i = 0; i < 4; i++) { const a = i * 1.57; ps.push(part(Cone(0.1, 0.6, 4), '#5d554b', [Math.cos(a) * 0.28, 0.1, Math.sin(a) * 0.28], [Math.sin(a) * 1.25, 0, -Math.cos(a) * 1.25], undefined, S.BARK)); } limb(ps, '#6b6257', 0.08, 1.4, 0.02, 0.12, 0.35, 1.5, 0.12, 2, 7); limb(ps, '#726a5e', 0.02, 1.35, 0, -0.55, -0.75, 1.15, 0.09, 1, 9); limb(ps, '#645c51', 0.0, 1.0, 0, 0.9, 0.5, 0.8, 0.06, 1, 13); g = merge(ps); break; }
    case 'birke': { const ps = [part(Tube(0.07, 0.13, 2.5, 7), '#ece8dc', [0, 1.25, 0], [0, 0, 0.04], undefined, S.PLAIN)]; for (let i = 0; i < 9; i++) ps.push(part(Box(0.13, 0.035, 0.03), '#3a3530', [Math.cos(i * 2.1) * 0.08 - 0.02, 0.25 + i * 0.25, Math.sin(i * 2.1) * 0.08], [0, -i * 2.1 + 1.57, 0], undefined, S.PLAIN)); [[0, 2.7, 0, 0.62, 15], [0.38, 2.25, 0.15, 0.42, 10], [-0.36, 2.35, -0.12, 0.42, 10], [0.02, 3.2, 0.04, 0.4, 9]].forEach(([x, y, z, r, n], i) => leafBlob(ps, ['#8aa83e', '#9ab84a', '#7c9c38', '#a4bf55'][i], [x, y, z], r, { n, seed: 120 + i, layer: S.LEAF2, sq: 1.15, size: 0.9 })); g = merge(ps); break; }
    case 'wollgras': { const ps = [crossCards('#7d8a44', S.GRASS, 3, 0.55, 0.5, { tilt: 0.2, full: true })]; for (let i = 0; i < 13; i++) { const a = i * 2.4, d = 0.06 + Math.sqrt(i / 13) * 0.32, h = 0.5 + H(i, 12) * 0.28, x = Math.cos(a) * d, z = Math.sin(a) * d; ps.push(part(Tube(0.007, 0.009, h, 3), '#8a8a4a', [x, h / 2, z], undefined, undefined, S.PLAIN), part(Ico(0.062), '#f6f3ea', [x, h + 0.03, z], undefined, [1, 1.4, 1], S.PLAIN)); } g = merge(ps); break; }
    case 'wurzel': { const ps = [part(Cyl(0.22, 0.4, 0.5, 8), '#54432f', [0, 0.2, 0], [0.1, 0, 0.15], undefined, S.BARK)]; for (let i = 0; i < 7; i++) { const a = i * 0.9; limb(ps, i % 2 ? '#5d4a34' : '#4a3b2a', Math.cos(a) * 0.2, 0.28, Math.sin(a) * 0.2, Math.sin(a) * 1.35, Math.cos(a) * 1.35, 0.9 + H(i, 13) * 0.5, 0.09, i % 3 ? 0 : 1, 140 + i); } ps.push(part(Ico(0.2), '#5f7a34', [0.05, 0.44, 0], undefined, [1.4, 0.4, 1.2], S.PLAIN)); g = merge(ps); break; }
    case 'hinkelstein': g = merge([boulder(0.62, '#7b7f7c', [0, 0.95, 0], [0.9, 2.1, 0.7], 151, 0.45, 2), boulder(0.28, '#8b8e8c', [0.5, 0.06, 0.3], [1, 0.7, 1], 152, 0.4), boulder(0.22, '#6f7371', [-0.45, 0.04, 0.35], [1, 0.7, 1], 153, 0.4)]); break;
    case 'bohlenweg': { const ps = [], y = 0.42; for (let i = 0; i < len * 2.5; i++) { const v = H(i, 14), w = H(i, 15); if (w > 0.95 && i > 1 && i < len * 2.5 - 2) continue; ps.push(part(Box(1.2 + v * 0.22, 0.08, 0.34), ['#6e5a42', '#5f4d38', '#7a664c', '#544532'][(w * 4) | 0], [(v - 0.5) * 0.12, y + (w - 0.5) * 0.03, i * 0.4 + 0.2], [(v - 0.5) * 0.05, (v - 0.5) * 0.14, (w - 0.5) * 0.04])); } for (const x of [-0.42, 0.42]) ps.push(part(Box(0.12, 0.12, len), '#41352a', [x, y - 0.1, len / 2])); for (let z = 0.3; z < len; z += 2) for (const x of [-0.5, 0.5]) ps.push(part(Cyl(0.08, 0.09, 1.9, 6), '#41352a', [x, -0.58, z])); g = merge(ps); break; }
    case 'grabkreuz': g = merge([part(Box(0.12, 1.15, 0.08), '#5d5346', [0, 0.55, 0], [0.08, 0, 0.13]), part(Box(0.62, 0.12, 0.08), '#665b4d', [-0.05, 0.82, 0.05], [0.08, 0, 0.2]), boulder(0.18, '#7b7f7c', [0.2, 0.05, 0.1], [1.2, 0.6, 1], 161, 0.5), boulder(0.14, '#8b8e8c', [-0.2, 0.04, 0.12], [1.2, 0.6, 1], 162, 0.5)]); break;
  }
  if (t === 'bohlenweg' || t === 'buhne' || t === 'wasserfall') neverHide(g);
  return cache[key] = g;
}

/* Bewegte Teile: fallendes Wasser, Leuchtfeuer */
let _wf = null;
function fallMat() {
  return _wf || (_wf = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uL: { value: new THREE.Color(1, 1, 1) } },
    vertexShader: 'varying vec2 v; void main(){ v = vec2(position.x, position.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 v; uniform float uT; uniform vec3 uL; float h(vec2 p){ vec3 q = fract(vec3(p.xyx)*0.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); } float n(vec2 x){ vec2 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      void main(){ vec2 p = floor(v * 20.0) / 20.0; float s = n(vec2(p.x * 5.5, p.y * 0.85 + uT * 4.2)) * 0.6 + n(vec2(p.x * 11.0, p.y * 1.7 + uT * 6.0)) * 0.4, e = 1.0 - smoothstep(0.85, 1.22, abs(p.x) + n(vec2(p.y * 1.5 + uT * 3.0, 2.0)) * 0.22), foam = 1.0 - smoothstep(0.0, 1.1, v.y);
        vec3 c = mix(vec3(0.42, 0.68, 0.8), vec3(0.95, 0.98, 1.0), step(0.52, s) * 0.75 + foam * 0.5); float a = (0.62 + 0.33 * step(0.45, s)) * e; if (a < 0.05) discard; gl_FragColor = vec4(c * uL, a); }` }));
}
export function regionExtras(o, g, world) {
  if (o.t === 'wasserfall') {
    const L = o.len || 6, m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, L, 1, 6).translate(0, L / 2, 0), fallMat()), P = m.geometry.attributes.position; for (let i = 0; i < P.count; i++) { const k = P.getY(i) / L; P.setZ(i, -0.35 + (1 - k) * (1 - k) * 0.55); } m.renderOrder = 3; g.add(m); // Schaum am Fuß
    const N = 46, pos = new Float32Array(N * 3), pt = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)), world.matMist || (world.matMist = new THREE.PointsMaterial({ size: 0.22, color: '#eaf6fb', transparent: true, opacity: 0.5, depthWrite: false }))); pt.frustumCulled = false; g.add(pt); (world.falls = world.falls || []).push({ g, pt, L });
  }
  if (o.t === 'lichterkette') {
    const cols = ['#ffd98a', '#ff9a6a', '#ffe9b8', '#a8e0ff'], mats = cols.map(c => new THREE.MeshBasicMaterial({ color: c })); for (let i = 0; i < 9; i++) { const u = (i + 0.5) / 9, b = new THREE.Mesh(new THREE.OctahedronGeometry(0.07), mats[i % 4]); b.position.set((u - 0.5) * 3.3, 2.06 - Math.sin(u * PI) * 0.42, 0); g.add(b); }
    world.fireLights.push({ g, y: 1.7, color: '#ffc884', range: 9, decay: 1.4, base: 4, ph: o.x * 3 });
  }
  if (o.t === 'raeucherofen') world.smokeSrc.push(g);
  if (o.t === 'leuchtturm') {
    const y = 0.45 + 1.55 * 5 + 0.62, lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.62, 8), new THREE.MeshBasicMaterial({ color: '#ffe9a8' })); lamp.position.y = y; g.add(lamp);
    const beam = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: '#ffe7a6', transparent: true, opacity: 0.13, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }); for (const s of [0, PI]) { const c = new THREE.Mesh(new THREE.ConeGeometry(3.4, 34, 12, 1, true).translate(0, -17, 0).rotateX(PI / 2 - 0.02), mat); c.rotation.y = s; beam.add(c); } beam.position.y = y; g.add(beam); (world.beams = world.beams || []).push({ g, beam, mat, lamp });
  }
}
export function updateRegion(world, dt) {
  const t = world.time, day = Math.min(1, world.daylight ?? 1);
  if (_wf) { _wf.uniforms.uT.value = t; _wf.uniforms.uL.value.copy(world.water.material.uniforms.uLight.value).multiplyScalar(0.95).addScalar(0.05); }
  for (const f of world.falls || []) { if (!f.g.parent) continue; const a = f.pt.geometry.attributes.position.array, n = a.length / 3; for (let i = 0; i < n; i++) { const q = (t * (0.5 + H(i, 21) * 0.5) + H(i, 22)) % 1, s = (H(i, 23) - 0.5) * 2; a[i * 3] = s * (1 + q * 0.7); a[i * 3 + 1] = 0.1 + Math.sin(q * PI) * (0.35 + H(i, 24) * 0.6); a[i * 3 + 2] = 0.25 + q * (0.5 + H(i, 25) * 0.9); } f.pt.geometry.attributes.position.needsUpdate = true; }
  for (const b of world.beams || []) { if (!b.g.parent) continue; const k = Math.max(0, 1 - day * 1.7); b.beam.visible = k > 0.02; b.beam.rotation.y = t * 0.45; b.mat.opacity = 0.17 * k; b.lamp.material.color.set(k > 0.1 ? '#fff0b8' : '#cfd6d8'); }
}
