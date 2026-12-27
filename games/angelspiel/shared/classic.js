// Angelspiel – Welt-Look „Klassisch“ (Stand v0.12): Low-Poly-Modelle mit glatten Flächen, Bodenkacheln, ruhiges Wasser.
// Nur das Aussehen steckt hier. Aufbau, Regeln und Verhalten der Welt kommen aus world.js und gelten für beide Looks.
import * as THREE from 'three';
import { LAYER_OF } from './groundtex.js';
import { G, GRASSY, SANDY, DOCK_Y, hash, vnoise, waterPlants } from './world.js';
import { LAYERS } from './classicground.js';
import { addSize, neverHide } from './geo.js';
const COLORS = ['#5c9a45', '#78a94a', '#9b7752', '#d8c38c', '#3e6b35', '#355e2f', '#2d5131', '#a39e92', '#84ad4c', '#92948f', '#dccb96', '#6b673d', '#7d7850', '#e2eaf0'];
const VARIANTS = [['#8fae4e', '#3f8a48', '#7a9a3e'], ['#a9b24c', '#4f9348', '#98a83f'], ['#b08a5c', '#7d5c3e', '#8c7a4c'], ['#e6d6a4', '#c4ab74', '#d9b98a'], ['#54803a', '#2c5a3a', '#5f7a34'],
  ['#5a6a30', '#284f34', '#6a5a32'], ['#4a5a34', '#234838', '#5a4c30'], ['#b8b2a2', '#87867f', '#a5987f'], ['#a3b850', '#5f9a48', '#b0a848'],
  ['#a9aaa4', '#777b80', '#908b7d'], ['#ead9a6', '#c4b07a', '#cbb984'], ['#807a44', '#465236', '#6e5438'], ['#94795a', '#5f6b42', '#94648a'], ['#f2f6f9', '#c9d6e0', '#dde6ec']].map(v => v.map(c => new THREE.Color(c)));

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
function mat(p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) {
  _e.set(r[0], r[1], r[2]); _q.setFromEuler(_e);
  return new THREE.Matrix4().compose(new THREE.Vector3(...p), _q.clone(), new THREE.Vector3(...(Array.isArray(s) ? s : [s, s, s])));
}
function part(geo, color, p, r, s) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k);
  g.applyMatrix4(mat(p, r, s));
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  geo.dispose(); return g;
}
function merge(parts) {
  let n = 0; for (const g of parts) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0;
  for (const g of parts) { pos.set(g.attributes.position.array, o); col.set(g.attributes.color.array, o); o += g.attributes.position.array.length; g.dispose(); }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3)); out.setAttribute('aT', new THREE.BufferAttribute(new Float32Array(n * 4), 4)); // Lage 0, Art 0 = glatte Fläche
  out.computeVertexNormals(); out.computeBoundingSphere(); out.computeBoundingBox(); addSize(out);
  return out;
}
const Cyl = (a, b, h, s) => new THREE.CylinderGeometry(a, b, h, s);
const Cone = (r, h, s) => new THREE.ConeGeometry(r, h, s, 1, true); // offen: Boden sieht man von oben nie
const Box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const Ico = r => new THREE.IcosahedronGeometry(r, 0);
const Dode = r => new THREE.DodecahedronGeometry(r, 0);
const Oct = r => new THREE.OctahedronGeometry(r, 0);

const AUT_LEAVES = ['#e07a2a', '#c0432c', '#e2b43a', '#9a6a32', '#d9962e'], PETALS = ['#f6c6d8', '#ffffff', '#f3a6c4'];

/* Deko-Modelle (instanziert) */
export function classicDecoModels() {
  const M = {};
  M.pine = merge([
    part(new THREE.CylinderGeometry(0.11, 0.16, 0.9, 5, 1, true), '#5a3a24', [0, 0.45, 0]),
    part(Cone(0.95, 1.4, 7), '#2d5c39', [0, 1.35, 0]),
    part(Cone(0.74, 1.2, 7), '#336840', [0, 2.0, 0], [0, 0.4, 0]),
    part(Cone(0.48, 1.0, 7), '#3b7646', [0, 2.6, 0], [0, 0.2, 0])
  ]);
  M.oak = merge([
    part(new THREE.CylinderGeometry(0.13, 0.2, 1.3, 5, 1, true), '#5c3d26', [0, 0.65, 0]),
    part(Ico(0.95), '#4b8536', [0, 1.95, 0], [0.3, 0.2, 0]),
    part(Ico(0.66), '#5a973e', [0.5, 1.6, 0.25], [0.1, 1, 0]),
    part(Ico(0.6), '#437a32', [-0.45, 2.35, -0.15], [0.6, 0.4, 0.2])
  ]);
  M.bush = merge([
    part(Ico(0.55), '#3d7633', [0, 0.32, 0], [0.2, 0, 0.3], [1, 0.72, 1]),
    part(Ico(0.4), '#4a8a3a', [0.35, 0.3, 0.15], [0.5, 0.2, 0], [1, 0.8, 1]),
    part(Ico(0.36), '#356a2e', [-0.3, 0.26, -0.2], [0.1, 0.9, 0], [1, 0.8, 1])
  ]);
  // Jahreszeiten-Varianten
  M.oakA = merge([ // Laub hell, wird pro Baum eingefärbt (Herbst)
    part(new THREE.CylinderGeometry(0.13, 0.2, 1.3, 5, 1, true), '#8a6a52', [0, 0.65, 0]),
    part(Ico(0.95), '#ffffff', [0, 1.95, 0], [0.3, 0.2, 0]),
    part(Ico(0.66), '#f2f2f2', [0.5, 1.6, 0.25], [0.1, 1, 0]),
    part(Ico(0.6), '#e2e2e2', [-0.45, 2.35, -0.15], [0.6, 0.4, 0.2])
  ]);
  M.oakAut = merge([
    part(new THREE.CylinderGeometry(0.13, 0.2, 1.3, 5, 1, true), '#5c3d26', [0, 0.65, 0]),
    part(Ico(0.95), '#d9822b', [0, 1.95, 0], [0.3, 0.2, 0]),
    part(Ico(0.66), '#c4502c', [0.5, 1.6, 0.25], [0.1, 1, 0]),
    part(Ico(0.6), '#e0b13a', [-0.45, 2.35, -0.15], [0.6, 0.4, 0.2])
  ]);
  M.oakBare = merge([
    part(new THREE.CylinderGeometry(0.11, 0.2, 2.2, 5, 1, true), '#5c4430', [0, 1.1, 0]),
    part(new THREE.CylinderGeometry(0.03, 0.07, 1.1, 4, 1, true), '#5c4430', [0.35, 1.9, 0], [0, 0, -0.8]),
    part(new THREE.CylinderGeometry(0.03, 0.07, 1.0, 4, 1, true), '#5c4430', [-0.32, 2.0, 0.1], [0.2, 0, 0.75]),
    part(new THREE.CylinderGeometry(0.03, 0.06, 0.9, 4, 1, true), '#5c4430', [0.05, 2.1, 0.32], [0.8, 0, 0]),
    part(new THREE.CylinderGeometry(0.02, 0.05, 0.8, 4, 1, true), '#5c4430', [-0.05, 1.7, -0.3], [-0.85, 0, 0]),
    part(Ico(0.16), '#eef3f6', [0.55, 2.25, 0], [0, 0, 0], [1.6, 0.5, 1]), part(Ico(0.14), '#eef3f6', [-0.5, 2.35, 0.1], [0, 0, 0], [1.6, 0.5, 1])
  ]);
  M.bushA = merge([
    part(Ico(0.55), '#ffffff', [0, 0.32, 0], [0.2, 0, 0.3], [1, 0.72, 1]),
    part(Ico(0.4), '#f0f0f0', [0.35, 0.3, 0.15], [0.5, 0.2, 0], [1, 0.8, 1]),
    part(Ico(0.36), '#e4e4e4', [-0.3, 0.26, -0.2], [0.1, 0.9, 0], [1, 0.8, 1])
  ]);
  M.bushAut = merge([
    part(Ico(0.55), '#b8562c', [0, 0.32, 0], [0.2, 0, 0.3], [1, 0.72, 1]),
    part(Ico(0.4), '#d98a2e', [0.35, 0.3, 0.15], [0.5, 0.2, 0], [1, 0.8, 1]),
    part(Ico(0.36), '#9a5a2a', [-0.3, 0.26, -0.2], [0.1, 0.9, 0], [1, 0.8, 1])
  ]);
  M.bushSnow = merge([
    part(Ico(0.55), '#e8eef2', [0, 0.3, 0], [0.2, 0, 0.3], [1, 0.62, 1]),
    part(Ico(0.4), '#dfe6ea', [0.35, 0.26, 0.15], [0.5, 0.2, 0], [1, 0.7, 1]),
    part(Ico(0.36), '#f3f6f8', [-0.3, 0.22, -0.2], [0.1, 0.9, 0], [1, 0.7, 1])
  ]);
  M.pineSnow = merge([
    part(new THREE.CylinderGeometry(0.11, 0.16, 0.9, 5, 1, true), '#5a3a24', [0, 0.45, 0]),
    part(Cone(0.95, 1.4, 7), '#2d5c39', [0, 1.35, 0]), part(Cone(0.62, 0.55, 7), '#eef3f6', [0, 1.8, 0]),
    part(Cone(0.74, 1.2, 7), '#336840', [0, 2.0, 0], [0, 0.4, 0]), part(Cone(0.48, 0.5, 7), '#eef3f6', [0, 2.38, 0], [0, 0.4, 0]),
    part(Cone(0.48, 1.0, 7), '#3b7646', [0, 2.6, 0], [0, 0.2, 0]), part(Cone(0.3, 0.42, 7), '#f6f8fa', [0, 2.92, 0], [0, 0.2, 0])
  ]);
  M.tuft = merge([
    part(Cone(0.05, 0.38, 3), '#6aa548', [0, 0.17, 0], [0.25, 0, 0.1]),
    part(Cone(0.05, 0.32, 3), '#5f9a42', [0.07, 0.14, 0.04], [-0.1, 1, -0.35]),
    part(Cone(0.05, 0.3, 3), '#78b452', [-0.06, 0.13, -0.03], [0.1, 2, 0.35])
  ]);
  M.flower = merge([part(Cyl(0.012, 0.012, 0.3, 3), '#ffffff', [0, 0.15, 0]), part(Oct(0.075), '#ffffff', [0, 0.32, 0])]);
  M.reeds = merge([
    part(Cone(0.035, 1.25, 3), '#7a9a46', [0, 0.6, 0], [0.08, 0, 0.06]),
    part(Cone(0.035, 1.05, 3), '#8aa94f', [0.14, 0.5, 0.06], [-0.12, 0, 0.14]),
    part(Cone(0.035, 1.35, 3), '#6f8f40', [-0.1, 0.65, 0.08], [0.1, 0, -0.1]),
    part(Cone(0.035, 0.9, 3), '#86a44c', [0.02, 0.42, -0.13], [-0.16, 0, 0]),
    part(Cyl(0.045, 0.045, 0.22, 5), '#5b3b22', [0.0, 1.05, 0.02]),
    part(Cyl(0.045, 0.045, 0.2, 5), '#5b3b22', [-0.14, 1.12, 0.12])
  ]);
  M.lily = merge([part(new THREE.CircleGeometry(0.36, 7, 0.45, 5.4), '#4c8e3d', [0, 0.03, 0], [-Math.PI / 2, 0, 0])]);
  M.lotus = merge([
    part(Cone(0.13, 0.16, 5), '#ffffff', [0, 0.12, 0]),
    part(Cone(0.09, 0.2, 5), '#ffffff', [0, 0.16, 0], [0, 0.6, 0]),
    part(Cyl(0.035, 0.035, 0.05, 5), '#f5d04a', [0, 0.22, 0])
  ]);
  M.pebble = merge([part(Ico(0.2), '#8a8b82', [0, 0.06, 0], [0.3, 0.2, 0], [1, 0.55, 0.85])]);
  M.gravel = merge([part(Oct(0.1), '#ffffff', [0, 0.02, 0], [0.3, 0.2, 0], [1, 0.5, 0.85]), part(Oct(0.08), '#e8e8e8', [0.16, 0.02, 0.1], [0.8, 1, 0], [1, 0.5, 1]), part(Oct(0.07), '#f4f4f4', [-0.12, 0.02, 0.14], [0.1, 0.4, 0.6], [1, 0.6, 1])]);
  M.stem = merge([part(Cyl(0.014, 0.014, 0.52, 3), '#5f9a42', [0, 0.26, 0]), part(Cone(0.04, 0.16, 3), '#6aa548', [0.05, 0.12, 0], [0, 0, -0.7])]);
  M.bloom = merge([part(Cyl(0.16, 0.07, 0.06, 6), '#ffffff', [0, 0.53, 0]), part(Cyl(0.055, 0.055, 0.07, 5), '#ffe9a0', [0, 0.57, 0])]);
  // Details (werden automatisch verstreut)
  M.mush = merge([
    part(Cyl(0.025, 0.03, 0.1, 5), '#efe6d2', [0, 0.05, 0]), part(Cone(0.075, 0.06, 6), '#c9412e', [0, 0.12, 0]), part(Cyl(0.075, 0.075, 0.012, 6), '#f3e9d8', [0, 0.09, 0]),
    part(Cyl(0.018, 0.022, 0.07, 5), '#efe6d2', [0.09, 0.035, 0.05]), part(Cone(0.05, 0.045, 6), '#b8392a', [0.09, 0.085, 0.05]),
    part(Cyl(0.018, 0.022, 0.06, 5), '#e8dcc4', [-0.07, 0.03, 0.08]), part(Cone(0.045, 0.04, 6), '#a2703f', [-0.07, 0.075, 0.08])
  ]);
  M.twig = merge([part(Cyl(0.025, 0.035, 0.9, 4), '#6b4a2e', [0, 0.03, 0], [0, 0, Math.PI / 2]), part(Cyl(0.015, 0.02, 0.35, 4), '#6b4a2e', [0.15, 0.04, 0.12], [Math.PI / 2, 0, 0.9]), part(Cyl(0.012, 0.016, 0.25, 4), '#5d3f26', [-0.25, 0.04, -0.08], [Math.PI / 2, 0, -0.7])]);
  { const ps = [], LC = ['#9a6a32', '#7d5a2c', '#b07a36', '#6e7a34', '#8a5a2a'];
    for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.12 + (i % 4) * 0.11; ps.push(part(new THREE.CircleGeometry(0.075, 5), LC[i % LC.length], [Math.cos(a) * r, 0.012 + i * 0.001, Math.sin(a) * r], [-Math.PI / 2, 0, a], [1, 0.6, 1])); }
    M.leaves = merge(ps); }
  { const ps = [];
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; ps.push(part(Cone(0.08, 0.62, 3), i % 2 ? '#4f8a3a' : '#5e9a44', [Math.sin(a) * 0.16, 0.2, Math.cos(a) * 0.16], [Math.cos(a) * 0.9, a, 0], [1, 1, 0.35])); }
    M.fernD = merge(ps); }
  M.clover = merge([part(Ico(0.07), '#4f9a3e', [0, 0.03, 0], [0, 0, 0], [1, 0.35, 1]), part(Ico(0.06), '#5aa648', [0.09, 0.025, 0.04], [0, 0, 0], [1, 0.35, 1]), part(Ico(0.06), '#4a9038', [-0.04, 0.025, 0.09], [0, 0, 0], [1, 0.35, 1]),
    part(Oct(0.025), '#ffffff', [0.02, 0.07, 0.02]), part(Cyl(0.006, 0.006, 0.06, 3), '#6aa548', [0.02, 0.04, 0.02])]);
  M.daisy = merge([part(Cyl(0.008, 0.008, 0.14, 3), '#6aa548', [0, 0.07, 0]), part(Cyl(0.045, 0.045, 0.012, 6), '#ffffff', [0, 0.145, 0]), part(Cyl(0.018, 0.018, 0.02, 5), '#f5d04a', [0, 0.152, 0]),
    part(Cyl(0.008, 0.008, 0.11, 3), '#6aa548', [0.08, 0.055, 0.05]), part(Cyl(0.035, 0.035, 0.012, 6), '#ffffff', [0.08, 0.11, 0.05]), part(Cyl(0.014, 0.014, 0.02, 5), '#f5d04a', [0.08, 0.117, 0.05])]);
  M.shoreRock = merge([part(Dode(0.22), '#7d7f78', [0, 0.04, 0], [0.4, 0.2, 0.1], [1.2, 0.55, 0.9]), part(Dode(0.13), '#8e9088', [0.24, 0.02, 0.1], [0.2, 1, 0], [1, 0.6, 1]), part(Dode(0.08), '#6e706a', [-0.2, 0.01, 0.14], [1, 0.3, 0], [1, 0.6, 1])]);
  M.drift = merge([part(Cyl(0.08, 0.1, 1.2, 6), '#a89a86', [0, 0.06, 0], [0, 0, Math.PI / 2]), part(Cyl(0.03, 0.045, 0.4, 4), '#9c8e7a', [0.3, 0.08, 0.15], [Math.PI / 2, 0, 0.7])]);
  { const mk = (cols, w) => { const ps = []; for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.3, h = 0.6 + (i % 3) * 0.2; ps.push(part(Cone(w, h, 3), cols[i % cols.length], [Math.sin(a) * 0.1, h / 2, Math.cos(a) * 0.1], [Math.cos(a) * 0.22, a, -Math.sin(a) * 0.22], [1, 1, 0.4])); } return merge(ps); };
    M.weed = mk(['#4f9a4a', '#6ab04e', '#3f8446'], 0.06); M.weedB = mk(['#8a7a3a', '#a08a42', '#6f7a38'], 0.075); }
  M.sunk = merge([part(Cyl(0.09, 0.13, 1.5, 6), '#5d4a34', [0, 0.05, 0], [0, 0, Math.PI / 2]), part(Cyl(0.03, 0.05, 0.55, 4), '#54422e', [0.3, 0.22, 0.1], [0.5, 0, 0.5]), part(Cyl(0.025, 0.04, 0.45, 4), '#66523a', [-0.35, 0.16, -0.12], [-0.7, 0, -0.4]), part(Ico(0.12), '#5a8a44', [0.1, 0.13, 0.03], [0, 0, 0], [1.4, 0.4, 1])]);
  M.shell = merge([part(Ico(0.055), '#efe2cf', [0, 0.02, 0], [0, 0, 0], [1.2, 0.5, 0.9]), part(Ico(0.045), '#d9a58e', [0.1, 0.015, 0.05], [0, 0.8, 0], [1.1, 0.5, 0.9])]);
  return M;
}

/* Objekt-Modelle (einzeln platziert) */

const _propGeoCache = {};
export function classicPropGeometry(t, o) {
  const key = t === 'dock' ? 'dock' + (o.len || 4) : t;
  if (_propGeoCache[key]) return _propGeoCache[key];
  let g;
  switch (t) {
    case 'oak': case 'pine': case 'bush': g = null; break; // nutzt Deko-Geometrie
    case 'rock': g = merge([part(Dode(0.55), '#7f817a', [0, 0.18, 0], [0.4, 0.2, 0.1], [1, 0.62, 0.9]), part(Dode(0.3), '#8f9189', [0.42, 0.1, 0.2], [0.2, 1, 0], [1, 0.6, 1])]); break;
    case 'waterrock': g = merge(waterPlants(3, 1.15, true)); break;
    case 'raspberry': {
      const ps = [part(Ico(0.5), '#3c7a33', [0, 0.45, 0], [0.2, 0, 0.3], [1, 0.9, 1]), part(Ico(0.38), '#47893a', [0.32, 0.35, 0.18], [0.5, 0.2, 0]), part(Ico(0.36), '#336b2c', [-0.3, 0.32, -0.16], [0.1, 0.9, 0])];
      for (let i = 0; i < 16; i++) { const a = hash(i, 1, 2, 9) * 6.28, e = 0.2 + hash(i, 2, 2, 9) * 1.1, r = 0.5; ps.push(part(Oct(0.055), i % 5 ? '#d8344a' : '#f06a7a', [Math.cos(a) * Math.cos(e) * r, 0.42 + Math.sin(e) * r * 0.85, Math.sin(a) * Math.cos(e) * r])); }
      g = merge(ps); break;
    }
    case 'blueberry': {
      const ps = [part(Ico(0.34), '#4a7d3a', [0, 0.24, 0], [0.2, 0, 0.3], [1.2, 0.7, 1.1]), part(Ico(0.26), '#567f3c', [0.28, 0.2, 0.1], [0.5, 0.2, 0], [1, 0.7, 1]), part(Ico(0.25), '#3f6f32', [-0.24, 0.18, -0.12], [0.1, 0.9, 0], [1, 0.7, 1])];
      for (let i = 0; i < 14; i++) { const a = hash(i, 3, 2, 9) * 6.28, e = 0.15 + hash(i, 4, 2, 9) * 1.0, r = 0.38; ps.push(part(Dode(0.045), i % 4 ? '#3b4fb0' : '#6d7fd6', [Math.cos(a) * Math.cos(e) * r * 1.1, 0.2 + Math.sin(e) * r * 0.6, Math.sin(a) * Math.cos(e) * r])); }
      g = merge(ps); break;
    }
    case 'lavender': {
      const ps = [];
      for (let i = 0; i < 11; i++) { const a = i / 11 * 6.28 + hash(i, 5, 2, 9), d = 0.05 + hash(i, 6, 2, 9) * 0.18, tl = (hash(i, 7, 2, 9) - 0.5) * 0.5, h = 0.45 + hash(i, 8, 2, 9) * 0.2;
        const x = Math.cos(a) * d, z = Math.sin(a) * d;
        ps.push(part(Cyl(0.012, 0.012, h, 3), '#6f8f5a', [x, h / 2, z], [Math.sin(a) * 0.25, 0, Math.cos(a) * 0.25 + tl]));
        ps.push(part(Cyl(0.035, 0.03, 0.16, 4), i % 3 ? '#9a6fd8' : '#b892ee', [x + Math.cos(a) * h * 0.24, h + 0.04, z + Math.sin(a) * h * 0.24])); }
      ps.push(part(Ico(0.18), '#6d8f5e', [0, 0.08, 0], [0, 0, 0], [1.3, 0.5, 1.3]));
      g = merge(ps); break;
    }
    case 'fern': {
      const ps = [];
      for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; ps.push(part(Cone(0.09, 0.75, 3), i % 2 ? '#4f9a3f' : '#5aa848', [Math.cos(a) * 0.28, 0.22, Math.sin(a) * 0.28], [0, -a, 0], [1.6, 1, 0.35]).applyMatrix4(new THREE.Matrix4())); }
      g = merge(ps.map((q, i) => { const a = i / 7 * 6.28; const m4 = new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)), 0.9); const t = new THREE.Matrix4().makeTranslation(Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12); q.applyMatrix4(new THREE.Matrix4().makeTranslation(-Math.cos(a) * 0.28, -0.22, -Math.sin(a) * 0.28)); q.applyMatrix4(m4); q.applyMatrix4(new THREE.Matrix4().makeTranslation(Math.cos(a) * 0.28, 0.12, Math.sin(a) * 0.28)); return q; }));
      break;
    }
    case 'mushrooms': {
      const ps = [];
      [[0, 0, 1], [0.22, 0.12, 0.7], [-0.16, 0.18, 0.55]].forEach(([x, z, k], i) => {
        ps.push(part(Cyl(0.035 * k, 0.045 * k, 0.2 * k, 5), '#f1ead8', [x, 0.1 * k, z]));
        ps.push(part(new THREE.SphereGeometry(0.13 * k, 7, 3, 0, 6.29, 0, 1.4), '#d8382c', [x, 0.18 * k, z]));
        for (let j = 0; j < 4; j++) { const a = j * 1.7 + i; ps.push(part(Box(0.035 * k, 0.02 * k, 0.035 * k), '#ffffff', [x + Math.cos(a) * 0.08 * k, 0.27 * k + (j === 0 ? 0.02 * k : 0), z + Math.sin(a) * 0.08 * k])); }
      });
      g = merge(ps); break;
    }
    case 'sunflower': {
      const ps = [part(Cyl(0.03, 0.04, 1.5, 5), '#4f8a36', [0, 0.75, 0]), part(Cone(0.12, 0.35, 3), '#5a9a40', [0.12, 0.6, 0], [0, 0, -1.0], [1, 1, 0.3]), part(Cone(0.12, 0.35, 3), '#5a9a40', [-0.12, 0.9, 0], [0, 0, 1.0], [1, 1, 0.3])];
      ps.push(part(Cyl(0.26, 0.26, 0.04, 10), '#f5c21b', [0, 1.55, 0.06], [Math.PI / 2 - 0.35, 0, 0]));
      ps.push(part(Cyl(0.13, 0.13, 0.06, 8), '#5a3a1a', [0, 1.56, 0.09], [Math.PI / 2 - 0.35, 0, 0]));
      g = merge(ps); break;
    }
    case 'stump': g = merge([part(Cyl(0.26, 0.32, 0.38, 7), '#6a472c', [0, 0.19, 0]), part(Cyl(0.24, 0.24, 0.02, 7), '#c49a68', [0, 0.39, 0])]); break;
    case 'log': g = merge([part(Cyl(0.19, 0.19, 1.7, 7), '#6a472c', [0, 0.19, 0], [0, 0, Math.PI / 2]), part(Cyl(0.17, 0.17, 0.02, 7), '#c49a68', [0.86, 0.19, 0], [0, 0, Math.PI / 2]), part(Cyl(0.17, 0.17, 0.02, 7), '#c49a68', [-0.86, 0.19, 0], [0, 0, Math.PI / 2])]); break;
    case 'dock': {
      const len = o.len || 4, ps = [];
      for (let i = 0; i < len * 2; i++) ps.push(part(Box(1.3, 0.08, 0.44), i % 2 ? '#8a6440' : '#7b5737', [0, DOCK_Y, i * 0.5 + 0.25], [0, (hash(i, len, 3, 1) - 0.5) * 0.04, 0]));
      ps.push(part(Box(0.12, 0.1, len), '#5e4129', [0.55, DOCK_Y - 0.08, len / 2]), part(Box(0.12, 0.1, len), '#5e4129', [-0.55, DOCK_Y - 0.08, len / 2]));
      for (let z = 0.2; z <= len; z += 1.6) for (const x of [-0.6, 0.6]) ps.push(part(Cyl(0.07, 0.07, 2.4, 5), '#4e3622', [x, DOCK_Y - 1.0, Math.min(z, len - 0.15)]));
      g = merge(ps); break;
    }
    case 'boat': {
      const hull = Box(0.95, 0.36, 2.3), p = hull.attributes.position;
      for (let i = 0; i < p.count; i++) { const z = p.getZ(i), y = p.getY(i); let k = 1; if (z > 0) k = 0.18; if (y < 0) k *= 0.7; p.setX(i, p.getX(i) * k); if (z > 0 && y > 0) p.setY(i, y + 0.08); }
      g = merge([part(hull, '#b8903e', [0, 0.1, 0]), part(Box(0.68, 0.06, 1.5), '#5c3d22', [0, 0.2, -0.25]), part(Box(0.78, 0.06, 0.22), '#8a6230', [0, 0.3, 0.05]), part(Box(0.6, 0.06, 0.2), '#8a6230', [0, 0.3, -0.75]),
        part(Cyl(0.025, 0.025, 1.6, 4), '#6a4a2a', [0.42, 0.33, -0.2], [1.35, 0, 0.25]), part(Box(0.12, 0.02, 0.32), '#6a4a2a', [0.5, 0.26, 0.55], [0, 0.25, 0])]); break;
    }
    case 'tent': {
      const sh = new THREE.Shape(); sh.moveTo(-1.05, 0); sh.lineTo(1.05, 0); sh.lineTo(0, 1.35); sh.lineTo(-1.05, 0);
      const ex = new THREE.ExtrudeGeometry(sh, { depth: 2.3, bevelEnabled: false });
      const door = new THREE.Shape(); door.moveTo(-0.45, 0); door.lineTo(0.45, 0); door.lineTo(0, 0.95); door.lineTo(-0.45, 0);
      g = merge([part(ex, '#d9773b', [0, 0, -1.15]), part(new THREE.ShapeGeometry(door), '#3a2618', [0, 0.01, 1.16]),
        part(Box(0.04, 0.04, 2.5), '#e9d9b5', [0, 1.36, 0]), part(Box(2.6, 0.03, 2.9), '#6c6a4f', [0, 0.015, 0.1]),
        part(Cyl(0.02, 0.02, 0.5, 3), '#d8d0bb', [1.25, 0.2, 1.1], [0, 0, 0.5]), part(Cyl(0.02, 0.02, 0.5, 3), '#d8d0bb', [-1.25, 0.2, 1.1], [0, 0, -0.5])]); break;
    }
    case 'chair': g = merge([part(Box(0.52, 0.06, 0.46), '#2e6e8e', [0, 0.4, 0]), part(Box(0.52, 0.5, 0.05), '#2e6e8e', [0, 0.68, -0.24], [-0.25, 0, 0]),
      part(Box(0.04, 0.42, 0.04), '#2b2b2b', [0.24, 0.2, 0.2], [0.3, 0, 0]), part(Box(0.04, 0.42, 0.04), '#2b2b2b', [-0.24, 0.2, 0.2], [0.3, 0, 0]),
      part(Box(0.04, 0.42, 0.04), '#2b2b2b', [0.24, 0.2, -0.2], [-0.3, 0, 0]), part(Box(0.04, 0.42, 0.04), '#2b2b2b', [-0.24, 0.2, -0.2], [-0.3, 0, 0]),
      part(Box(0.04, 0.04, 0.4), '#2b2b2b', [0.28, 0.55, 0]), part(Box(0.04, 0.04, 0.4), '#2b2b2b', [-0.28, 0.55, 0])]); break;
    case 'campfire': {
      const ps = [];
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; ps.push(part(Dode(0.13), i % 2 ? '#7a7b75' : '#8d8e87', [Math.cos(a) * 0.45, 0.07, Math.sin(a) * 0.45], [i, i * 2, 0], [1, 0.7, 1])); }
      for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; ps.push(part(Cyl(0.06, 0.07, 0.7, 5), '#5a3a22', [Math.cos(a) * 0.12, 0.16, Math.sin(a) * 0.12], [0.5 * Math.cos(a + 1.57), a, 1.2])); }
      ps.push(part(Cyl(0.32, 0.32, 0.02, 8), '#2a2420', [0, 0.01, 0]));
      g = merge(ps); break;
    }
    case 'lantern': g = merge([part(Box(0.2, 0.04, 0.2), '#2c2a28', [0, 0.02, 0]), part(Box(0.2, 0.04, 0.2), '#2c2a28', [0, 0.3, 0]), part(Cone(0.12, 0.1, 4), '#2c2a28', [0, 0.37, 0], [0, Math.PI / 4, 0]),
      part(Box(0.03, 0.28, 0.03), '#2c2a28', [0.085, 0.16, 0.085]), part(Box(0.03, 0.28, 0.03), '#2c2a28', [-0.085, 0.16, 0.085]), part(Box(0.03, 0.28, 0.03), '#2c2a28', [0.085, 0.16, -0.085]), part(Box(0.03, 0.28, 0.03), '#2c2a28', [-0.085, 0.16, -0.085]),
      part(new THREE.TorusGeometry(0.05, 0.01, 3, 6), '#2c2a28', [0, 0.45, 0])]); break;
    case 'cooler': g = merge([part(Box(0.62, 0.36, 0.4), '#3b7cc2', [0, 0.18, 0]), part(Box(0.66, 0.08, 0.44), '#f1f1ec', [0, 0.4, 0]), part(Box(0.34, 0.04, 0.06), '#d6d6cf', [0, 0.46, 0])]); break;
    case 'rodstand': g = merge([part(Cyl(0.025, 0.03, 0.7, 4), '#6a4a2a', [0.06, 0.3, 0], [0, 0, 0.25]), part(Cyl(0.025, 0.03, 0.7, 4), '#6a4a2a', [-0.06, 0.3, 0], [0, 0, -0.25]),
      part(Cyl(0.015, 0.02, 2.6, 4), '#2b2b2b', [0, 0.95, 0.75], [1.05, 0, 0]), part(Cyl(0.06, 0.06, 0.08, 6), '#9a9a9a', [0, 0.5, -0.05], [0, 0, Math.PI / 2])]); break;
    case 'woodpile': {
      const ps = []; let k = 0;
      for (let r = 0; r < 3; r++) for (let i = 0; i < 3 - r; i++) ps.push(part(Cyl(0.13, 0.13, 1.0, 6), k++ % 2 ? '#6a472c' : '#7a5232', [(i - (2 - r) / 2) * 0.27, 0.13 + r * 0.23, 0], [Math.PI / 2, 0, 0]));
      g = merge(ps); break;
    }
    case 'bucket': g = merge([part(Cyl(0.17, 0.13, 0.3, 8), '#5f86a8', [0, 0.15, 0]), part(Cyl(0.15, 0.15, 0.01, 8), '#3d5a73', [0, 0.29, 0]), part(new THREE.TorusGeometry(0.17, 0.008, 3, 10, Math.PI), '#3a3a3a', [0, 0.3, 0])]); break;
    case 'tackle': g = merge([part(Box(0.5, 0.2, 0.28), '#3f7a4a', [0, 0.1, 0]), part(Box(0.52, 0.05, 0.3), '#2f5f38', [0, 0.22, 0]), part(Box(0.04, 0.02, 0.06), '#c9c9c0', [0, 0.18, 0.15]),
      part(Box(0.22, 0.04, 0.04), '#2b2b2b', [0, 0.27, 0]), part(Box(0.03, 0.05, 0.03), '#2b2b2b', [0.1, 0.25, 0]), part(Box(0.03, 0.05, 0.03), '#2b2b2b', [-0.1, 0.25, 0])]); break;
    case 'crate': { const ps = [part(Box(0.62, 0.46, 0.5), '#9a7448', [0, 0.23, 0])];
      for (const y of [0.08, 0.23, 0.38]) { ps.push(part(Box(0.64, 0.07, 0.02), '#b48a58', [0, y, 0.255]), part(Box(0.64, 0.07, 0.02), '#b48a58', [0, y, -0.255])); }
      ps.push(part(Box(0.05, 0.46, 0.52), '#7a5634', [0.3, 0.23, 0]), part(Box(0.05, 0.46, 0.52), '#7a5634', [-0.3, 0.23, 0]));
      g = merge(ps); break; }
    case 'net': g = merge([part(Cyl(0.018, 0.018, 1.7, 4), '#8a6a3a', [0, 0.8, -0.15], [-0.18, 0, 0]), part(new THREE.TorusGeometry(0.22, 0.015, 3, 10), '#4a4a4a', [0, 1.72, 0.02], [0.2, 0, 0]),
      part(Cone(0.21, 0.4, 8), '#d9d4c4', [0, 1.5, 0.06], [Math.PI + 0.2, 0, 0])]); break;
    case 'bench': g = merge([part(Cyl(0.16, 0.18, 0.36, 7), '#6a472c', [0.55, 0.18, 0]), part(Cyl(0.16, 0.18, 0.36, 7), '#6a472c', [-0.55, 0.18, 0]),
      part(Box(1.6, 0.09, 0.36), '#9a7046', [0, 0.41, 0]), part(Box(1.6, 0.02, 0.36), '#b48a58', [0, 0.46, 0])]); break;
    case 'barrel': g = merge([part(Cyl(0.27, 0.27, 0.72, 10), '#8a5f36', [0, 0.36, 0]), part(Cyl(0.29, 0.29, 0.05, 10), '#3d3a36', [0, 0.14, 0]), part(Cyl(0.29, 0.29, 0.05, 10), '#3d3a36', [0, 0.58, 0]), part(Cyl(0.24, 0.24, 0.02, 10), '#6e4a2a', [0, 0.72, 0])]); break;
    case 'sign': g = merge([part(Box(0.09, 1.3, 0.09), '#6a4a2a', [0, 0.65, 0]), part(Box(0.7, 0.2, 0.04), '#b48a58', [0.22, 1.08, 0.05], [0, 0, 0.06]), part(Cone(0.1, 0.16, 3), '#b48a58', [0.62, 1.1, 0.05], [0, 0, -Math.PI / 2], [1, 1, 0.3]),
      part(Box(0.6, 0.18, 0.04), '#a27a4c', [-0.18, 0.82, 0.05], [0, 0, -0.05]), part(Box(0.5, 0.03, 0.01), '#5a3a22', [0.2, 1.08, 0.075]), part(Box(0.4, 0.03, 0.01), '#5a3a22', [-0.2, 0.82, 0.075])]); break;
    case 'pot': g = merge([part(Cyl(0.035, 0.035, 0.9, 4), '#3a3a3a', [0.35, 0.45, 0], [0, 0, 0.35]), part(Cyl(0.035, 0.035, 0.9, 4), '#3a3a3a', [-0.35, 0.45, 0], [0, 0, -0.35]),
      part(Cyl(0.02, 0.02, 0.6, 4), '#3a3a3a', [0, 0.86, 0], [0, 0, Math.PI / 2]), part(Cyl(0.16, 0.13, 0.2, 8), '#4a4f55', [0, 0.6, 0]), part(Cyl(0.005, 0.005, 0.2, 3), '#3a3a3a', [0, 0.76, 0])]); break;
  }
  if (t === 'dock' || t === 'boat') neverHide(g);
  _propGeoCache[key] = g; return g;
}


/* Wasser: teilt sich die Uniforms mit dem neuen Wasser */
export function classicWaterMaterial(uniforms) {
  return new THREE.ShaderMaterial({
    transparent: true, fog: true, uniforms,
    vertexShader: `
      varying vec3 vW;
      #include <fog_pars_vertex>
      void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; vec4 mvPosition = viewMatrix*w; gl_Position = projectionMatrix*mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform vec3 uColor, uLight, uSky, uSpark, uSunDir; uniform float uTime, uRain, uAlpha, uStyle;
      uniform vec2 uFlow, uFlowOff, uWSize; uniform sampler2D uWData; varying vec3 vW;
      #include <fog_pars_fragment>
      float h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
      float vn(vec2 x){ vec2 i = floor(x), f = fract(x), u = f*f*(3.0-2.0*f);
        return mix(mix(h12(i), h12(i+vec2(1.0,0.0)), u.x), mix(h12(i+vec2(0.0,1.0)), h12(i+vec2(1.0,1.0)), u.x), u.y); }
      // Wertrauschen mit Ableitung (quintisch, damit die Normalen keine Kanten haben): x = Wert, yz = Gradient
      vec3 vnd(vec2 x){ vec2 i = floor(x), f = fract(x);
        vec2 u = f*f*f*(f*(f*6.0-15.0)+10.0), du = 30.0*f*f*(f*(f-2.0)+1.0);
        float a = h12(i), b = h12(i+vec2(1.0,0.0)), c = h12(i+vec2(0.0,1.0)), d = h12(i+vec2(1.0,1.0)), k = a-b-c+d;
        return vec3(a + (b-a)*u.x + (c-a)*u.y + k*u.x*u.y, du*(vec2(b-a, c-a) + k*u.yx)); }
      // drei langsame Wellenlagen: x = Höhe (0..1), yz = Gradient in Weltmetern; big = nur die großen Lagen
      vec3 waves(vec2 p, float t, out vec3 big){
        // große Lagen leicht gestreckt (Wind) -> lesen sich als weiche Wellenbänder statt Flecken
        const mat2 R0 = mat2(0.88, 0.47, -0.47, 0.88), R1 = mat2(0.97, 0.26, -0.26, 0.97), R2 = mat2(0.28, -0.96, 0.96, 0.28);
        const vec2 S0 = vec2(0.14, 0.27), S1 = vec2(0.3, 0.78);
        vec3 n = vnd((R0*p)*S0 + t*vec2(0.008, 0.024)); vec3 acc = vec3(n.x, (n.yz*S0)*R0) * 0.52;
        n = vnd((R1*p)*S1 + t*vec2(-0.012, 0.05) + 7.3); acc += vec3(n.x, (n.yz*S1)*R1) * 0.32;
        big = acc / 0.84;
        n = vnd(R2*p*1.25 + t*vec2(0.06, 0.045)); acc += vec3(n.x, (n.yz*R2)*1.25) * 0.16;
        return acc;
      }
      void main(){
        float t = uTime;
        vec4 wd = texture2D(uWData, (vW.xz + 24.5) / uWSize);
        float shore = wd.r, mask = wd.g, depth = wd.b * 4.0 - 0.5; if (mask < 0.004) discard;
        float sG = 1.0 - step(0.5, abs(uStyle - 1.0)), sK = step(1.5, uStyle);
        float fl = length(uFlow), flowK = clamp(fl * 1.5, 0.0, 1.0);
        vec2 p = vW.xz - uFlowOff;   // Muster treibt mit der Strömung
        vec3 big, wv = waves(p, t, big);
        vec3 N = normalize(vec3(-wv.y * 0.5, 1.0, -wv.z * 0.5)), N1 = normalize(vec3(-big.y * 0.5, 1.0, -big.z * 0.5));
        vec3 V = normalize(cameraPosition - vW), L = normalize(uSunDir);

        // Farbe nach Tiefe: flach heller/türkis, tief dunkler blau
        float deepK = smoothstep(0.08, 0.8, shore), shalK = 1.0 - smoothstep(0.0, 0.8, depth);
        float lum = dot(uColor, vec3(0.3, 0.59, 0.11));
        vec3 shal = mix(uColor, vec3(lum) * vec3(0.5, 1.5, 1.05), 0.6) * 1.22;
        vec3 col = mix(mix(uColor, shal, 0.4), uColor * vec3(0.55, 0.7, 0.88), deepK);
        col = mix(col, shal * 1.1, shalK * 0.75);
        col = mix(col, uSky, 0.1 * sK) * uLight;

        col *= mix(1.0, 0.7, smoothstep(0.35, 1.5, depth)); // nach unten hin verschluckt das Wasser das Licht
        // sanfte, großflächige Farbbewegung + weiche helle Wellenbänder
        float hgt = wv.x;
        col *= 0.9 + 0.2 * smoothstep(0.2, 0.8, big.x);
        col *= 0.96 + 0.08 * clamp(dot(N, L), 0.0, 1.0);
        float crest = smoothstep(0.56, 0.64, hgt) * (1.0 - smoothstep(0.66, 0.8, hgt)) * (1.0 - sK);
        col += (uSpark * 0.6 + uSky * uLight * 0.4) * crest * (0.045 + 0.02 * sG);

        // Himmelsspiegelung bei flachem Blickwinkel (Fresnel)
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float fr = clamp(0.02 + 0.95 * pow(1.0 - ndv, 3.0), 0.0, 0.8);
        col = mix(col, uSky * (0.8 + 0.2 * uLight), fr);

        // Sonnenglanz: weiche, zum Betrachter gestreckte Bahn, darin sanfte Querstriche (quer zur Sonnenrichtung, fest in der Welt)
        vec3 Rl = reflect(-V, N1);
        vec2 lz = L.xz / max(length(L.xz), 1e-3), rz = Rl.xz / max(length(Rl.xz), 1e-3), vp = vec2(-lz.y, lz.x);
        float dAz = (lz.x * rz.y - lz.y * rz.x) + (1.0 - step(0.0, dot(lz, rz))) * 3.0, dEl = Rl.y - L.y;
        float env = exp(-dAz * dAz / 0.016 - dEl * dEl / 0.12) * step(0.0, L.y);
        float dash = smoothstep(0.52, 0.78, vn(vec2(dot(p, vp) * 0.55, dot(p, lz) * 4.2) + vec2(t * 0.1, t * 0.3)));
        float sd = max(dot(reflect(-V, N), L), 0.0);
        float gl = env * (0.045 + 0.26 * dash + 0.3 * smoothstep(0.97, 0.995, sd));
        col += uSpark * gl;

        // Glitzer: feine, einzelne Funken, die weich auf- und abblenden
        float spark = 0.0;
        if (sG > 0.5) {
          vec2 sp = p * 2.6 + vec2(t * 0.05, 0.0), ci = floor(sp), cf = fract(sp);
          float r = h12(ci + 17.0);
          vec2 c = vec2(h12(ci + 3.1), h12(ci + 9.7)) * 0.6 + 0.2;
          float d = length(cf - c), aa = max(fwidth(sp.x), 0.02);
          float tw = pow(max(sin(t * 1.7 + r * 40.0), 0.0), 8.0);
          spark = (1.0 - smoothstep(0.05, 0.05 + aa * 1.2, d)) * tw * step(0.5, r);
          spark *= 0.45 + 0.55 * smoothstep(0.0, 0.6, env + crest);
          col += uSpark * spark * 0.42;
        }
        // Klassisch: die alten Wellenbänder, aber weich statt Pixelblöcke
        float band = 0.0;
        if (sK > 0.5) {
          vec2 q = p; float tk = t * 0.75;
          float w = sin(q.x*1.6 + tk*1.1 + sin(q.y*0.8 + tk*0.5)*1.6) * sin(q.y*2.1 - tk*0.8 + q.x*0.3);
          band = smoothstep(0.78, 0.94, w + (vn(q * 1.7 - t * 0.2) - 0.5) * 0.22) * smoothstep(0.3, 0.7, vn(q * 0.8 + vec2(t * 0.25, -t * 0.18)));
          col += uSpark * band * 0.22;
        }

        // Strömung: feine Schlieren entlang der Fließrichtung
        float streak = 0.0;
        if (fl > 0.001) {
          vec2 fd = uFlow / fl, fp = vec2(dot(p, fd), dot(p, vec2(-fd.y, fd.x)));
          float s = vn(vec2(fp.x * 0.32, fp.y * 2.6)) * 0.65 + vn(vec2(fp.x * 0.7 + 13.0, fp.y * 5.0)) * 0.35;
          streak = smoothstep(0.6, 0.8, s) * flowK * (1.0 - shalK * 0.5);
          col = mix(col, col * 1.1 + uSky * 0.04 + uSpark * uLight * 0.025, streak);
        }

        // Regen: dünne, weiche Ringe
        float rings = 0.0;
        if (uRain > 0.0) {
          for (int k = 0; k < 2; k++) {
            vec2 g = p / 1.3 + float(k) * vec2(0.43, 0.71), cell = floor(g);
            float ph = h12(cell + float(k) * 7.3), tt = fract(t * 0.75 + ph);
            vec2 c0 = vec2(0.3) + 0.4 * vec2(h12(cell + 3.1), h12(cell + 7.7));
            float d = length(fract(g) - c0) * 1.3, rr = 0.03 + tt * 0.42, wdt = max(0.03, fwidth(d) * 0.9);
            rings += (1.0 - smoothstep(0.0, wdt, abs(d - rr))) * (1.0 - tt) * (1.0 - tt);
          }
          col += uRain * rings * (uSpark * 0.16 + uSky * 0.18);
        }

        // Uferschaum: schmales, weiches, sanft pulsierendes Band an der Uferlinie + leise auslaufende Welle
        float fn = vn(p * 1.1 + vec2(t * 0.08, -t * 0.05));
        float pulse = 0.5 + 0.5 * sin(t * 0.8 + fn * 5.0);
        float fw = 0.026 + 0.026 * pulse;
        float foam = (1.0 - smoothstep(fw * 0.25, fw, depth)) * (0.65 + 0.35 * fn);
        float lp = fract(t * 0.1 + fn * 0.3), d2 = 0.04 + lp * 0.2;
        float lap = (1.0 - smoothstep(0.0, 0.03, abs(depth - d2))) * (1.0 - lp) * smoothstep(0.0, 0.15, lp) * 0.35;
        foam = max(foam, lap) * smoothstep(0.0, 0.2, mask);
        vec3 foamCol = mix(vec3(0.9, 0.95, 1.0), uSky, 0.15) * uLight;
        col = mix(col, foamCol, foam * 0.62);

        // Transparenz: flach durchsichtiger, tief satter
        float a = mix(0.3, 0.985, smoothstep(0.0, 0.95, depth)) * min(1.0, uAlpha / 0.66);
        a = mix(a, 0.95, fr * 0.5 + foam * 0.55);
        a += gl * 0.5 + spark * 0.3 + band * 0.12 + rings * uRain * 0.1 + streak * 0.05;
        gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
        #include <fog_fragment>
      }`
  });
}


/* Boden: jede Teilkachel mit eigener Farbe. W0 = Welt, vh = Eckhöhen, Rest siehe World.rebuildTerrain */
export function classicTerrain(W0, { SUB, st, GW, GH, vw, vh, sd, M }) {
    const c = new THREE.Color(), mud = new THREE.Color('#77704a'), bedB = new THREE.Color('#8f8358'), deep = new THREE.Color('#29453b'), shore = new THREE.Color('#857a52');
    const base = COLORS.map(h => new THREE.Color(h)), acc = new Float32Array(COLORS.length);
    const CH = 16 * SUB, chunks = [];
    for (let cz0 = 0; cz0 < GH; cz0 += CH) for (let cx0 = 0; cx0 < GW; cx0 += CH) {
      const cw2 = Math.min(CH, GW - cx0), chh = Math.min(CH, GH - cz0);
      const pos = new Float32Array(cw2 * chh * 18), col = new Float32Array(cw2 * chh * 18), gid = new Float32Array(cw2 * chh * 6);
      let p = 0;
      for (let gz = cz0; gz < cz0 + chh; gz++) for (let gx = cx0; gx < cx0 + cw2; gx++) {
        const x0 = gx * st - M, z0 = gz * st - M, wx = x0 + st / 2, wz = z0 + st / 2;
        const ux = wx + (vnoise(wx * 0.9, wz * 0.9, sd + 21) - 0.5) * 0.7, uz = wz + (vnoise(wx * 0.9 + 50, wz * 0.9, sd + 22) - 0.5) * 0.7;
        const cx = Math.floor(ux), cz = Math.floor(uz); acc.fill(0);
        for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
          const w = 1.15 - Math.hypot(cx + dx + 0.5 - ux, cz + dz + 0.5 - uz);
          if (w > 0) acc[W0.groundAt(cx + dx, cz + dz)] += w;
        }
        let g = 0; for (let i = 1; i < acc.length; i++) if (acc[i] > acc[g]) g = i;
        const h00 = vh[gz * vw + gx], h10 = vh[gz * vw + gx + 1], h01 = vh[(gz + 1) * vw + gx], h11 = vh[(gz + 1) * vw + gx + 1];
        const hm = (h00 + h10 + h01 + h11) / 4;
        c.copy(base[g]);
        // großflächige Farbnuancen: trockene, satte und erdige Stellen
        const va = VARIANTS[g], n1 = vnoise(wx * 0.13, wz * 0.13, sd + 61), n2 = vnoise(wx * 0.31 + 9, wz * 0.31, sd + 62);
        if (n1 > 0.52) c.lerp(va[0], Math.min(1, (n1 - 0.52) * 3.4) * 0.62); else if (n1 < 0.44) c.lerp(va[1], Math.min(1, (0.44 - n1) * 3.4) * 0.62);
        if (n2 > 0.66) c.lerp(va[2], Math.min(1, (n2 - 0.66) * 4) * 0.5);
        const wetC = hm < -0.03 && W0.nearWaterCell(Math.floor(wx), Math.floor(wz)), stp = Math.max(Math.abs(h10 - h00), Math.abs(h01 - h00), Math.abs(h11 - h10), Math.abs(h11 - h01)) / st, cliff = hm > 0.3 && stp > 0.85 && g !== G.SAND && g !== G.DUNE && g !== G.FIRN; if (cliff) c.set(g === G.CHALK || W0.map.scene === 'baltic' ? '#e4e2d4' : '#85888a').multiplyScalar(0.9 + hash(gx, gz, 8, sd) * 0.2);
        const snowy = W0.season === 'winter' && hm >= -0.03 && g !== G.PATH && g !== G.GRAVEL && g !== G.SAND;
        gid.fill(wetC ? (SANDY.has(g) ? LAYERS.SANDBED : LAYERS.MUD) : cliff ? LAYERS.ROCK : snowy ? LAYERS.SNOW : LAYER_OF[g], p / 3, p / 3 + 6);
        if (!wetC && !cliff) W0._seasonTint(c, g, hm);
        if (wetC) c.lerp(SANDY.has(g) ? base[G.SAND] : n2 > 0.55 ? bedB : mud, 0.8).lerp(deep, Math.min(0.92, Math.max(0, (-hm - 0.15) / 1.1))).multiplyScalar(0.8);
        else if (hm < 0.13 && hm > -0.03 && GRASSY.has(g)) c.lerp(shore, 0.5 * (1 - hm / 0.13));
        const v = 1 + (hash(gx, gz, 7, sd) - 0.5) * (SUB === 1 ? 0.09 : 0.06) + (vnoise(wx * 0.35, wz * 0.35, sd + 30) - 0.5) * 0.08;
        const X0 = x0, X1 = x0 + st, Z0 = z0, Z1 = z0 + st;
        const tris = ((gx + gz) & 1)
          ? [X0, h00, Z0, X0, h01, Z1, X1, h10, Z0, X1, h10, Z0, X0, h01, Z1, X1, h11, Z1]
          : [X0, h00, Z0, X0, h01, Z1, X1, h11, Z1, X0, h00, Z0, X1, h11, Z1, X1, h10, Z0];
        pos.set(tris, p);
        for (let i = 0; i < 6; i++) { col[p + i * 3] = c.r * v; col[p + i * 3 + 1] = c.g * v; col[p + i * 3 + 2] = c.b * v; }
        p += 18;
      }
      chunks.push([pos, col, gid]);
    }
    return chunks.map(([pos, col, gid]) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('aG', new THREE.BufferAttribute(gid, 1));
      geo.computeVertexNormals(); geo.computeBoundingSphere(); return geo;
    });
}
