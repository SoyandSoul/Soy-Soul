// Angelspiel – das offene Meer vor Nordsee und Ostsee: Fahrwassertonnen, Robbenbank, Wrack und Windpark, jenseits des Kartenrands.
// Die Karten selbst bleiben unverändert. Alles steht an festen Plätzen, gemessen vom Kartenrand hinaus.
import * as THREE from 'three';
import { part, merge, neverHide, boulder, Cyl, Box, Cone } from './geo.js';
import { S } from './surface.js';
const P = (g, c, p, r, s, f = S.PLAIN) => part(g, c, p, r, s, f);

/* Angelplätze draußen: r = Umkreis, in dem es schneller beißt, rate = Faktor auf die Wartezeit, hard = so nah kommt kein Boot heran */
const SPOTS = [
  { k: 'bank', name: 'Robbenbank', d: 62, side: -0.55, r: 15, rate: 0.8, hard: 5.6, text: 'Hier ruhen sich die Robben aus. Rundherum stehen Plattfische und Aale.' },
  { k: 'wrack', name: 'Das alte Wrack', d: 122, side: 0.3, r: 17, rate: 0.55, hard: 4.4, text: 'Zwischen den Spanten stehen große Räuber.' },
  { k: 'park', name: 'Windpark', d: 222, side: -0.2, r: 34, rate: 0.5, hard: 0, text: 'An den Fundamenten wachsen Muscheln, das zieht die größten Fische an.' }
];
function seal(c, x, y, z, r, s = 1) { const g = new THREE.SphereGeometry(0.34, 9, 6); g.scale(0.72, 0.62, 2.1); const a = merge([P(g, c, [0, 0.19, 0]), P(new THREE.SphereGeometry(0.19, 8, 6), c, [0, 0.36, 0.68]), P(new THREE.SphereGeometry(0.1, 7, 5), '#c9c2b4', [0, 0.32, 0.84]), P(Box(0.045, 0.045, 0.03), '#14161a', [0.075, 0.41, 0.83]), P(Box(0.045, 0.045, 0.03), '#14161a', [-0.075, 0.41, 0.83]), P(Box(0.05, 0.035, 0.03), '#14161a', [0, 0.35, 0.935]), P(Box(0.5, 0.05, 0.2), c, [0, 0.1, 0.25], [0, 0, 0.1]), P(Box(0.42, 0.06, 0.26), c, [0, 0.14, -0.74], [0.25, 0, 0])]); return { g: a, x, y, z, r, s }; }
const MAKE = {
  bank() {
    const ps = []; const d = new THREE.SphereGeometry(1, 22, 10), q = d.attributes.position; for (let i = 0; i < q.count; i++) { const a = Math.atan2(q.getZ(i), q.getX(i)), k = 1 + Math.sin(a * 3 + 1) * 0.1 + Math.sin(a * 5) * 0.05; q.setXYZ(i, q.getX(i) * 5.2 * k, q.getY(i) * 0.5, q.getZ(i) * 3.1 * k); }
    ps.push(P(d, '#d9bf86', [0, -0.16, 0], undefined, undefined, S.CLOTH)); for (let i = 0; i < 7; i++) ps.push(boulder(0.2 + (i % 3) * 0.08, i % 2 ? '#6f7478' : '#84888a', [Math.cos(i * 2.1) * 3.9, 0.02, Math.sin(i * 2.1) * 2.1], [1, 0.7, 1], 70 + i)); return { g: merge(ps), seals: [seal('#6d665c', -1.2, 0.27, 0.5, 0.5), seal('#8b8272', 0.6, 0.3, -0.4, 1.9, 1.1), seal('#565049', 1.9, 0.22, 0.9, -0.7, 0.92), seal('#a39a88', -2.6, 0.2, -0.5, 2.7, 0.7)] };
  },
  wrack() {
    const ps = [], rust = ['#643a29', '#74462f', '#503428', '#7f5a42'];
    // Bug ragt schräg heraus
    const sh = new THREE.Shape(); sh.moveTo(-1.5, -1.4); sh.lineTo(2.9, -1.1); sh.lineTo(3.5, 1.35); sh.lineTo(-1.5, 1.0); sh.lineTo(-1.5, -1.4); for (const s of [1, -1]) ps.push(P(new THREE.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: false }), rust[s > 0 ? 0 : 1], [s * 0.7 - 0.05 + (s > 0 ? 0 : 0.1), 0.3, 1.2], [-0.3, -Math.PI / 2 + s * 0.17, 0]));
    ps.push(P(Box(1.5, 0.1, 2.6), rust[2], [0, 1.02, 1.9], [-0.3, 0, 0])); for (let i = 0; i < 6; i++) for (const s of [1, -1]) { const h = 1.9 - i * 0.16 + (i * 7 % 3) * 0.25; ps.push(P(Box(0.13, h, 0.15), rust[(i + (s > 0 ? 1 : 0)) % 4], [s * (1.25 + Math.sin(i) * 0.1), h * 0.5 - 0.8, -0.4 - i * 0.85], [0, 0, -s * 0.2])); }
    ps.push(P(Cyl(0.11, 0.15, 5.4, 8), '#5f4a38', [0.2, 2.2, -2.2], [0.16, 0, 0.2]), P(Box(2.1, 0.09, 0.09), '#5f4a38', [-0.25, 3.9, -1.9], [0.1, 0.2, 0.3])); for (const [x, z] of [[-0.9, -1], [0.6, -3.2]]) ps.push(P(Cyl(0.012, 0.012, 4, 4), '#3b3a38', [x, 2.2, z], [0.3, 0, x * 0.4]));
    for (let i = 0; i < 9; i++) ps.push(boulder(0.16, '#35503c', [Math.sin(i * 2.4) * 1.5, 0.02, -i * 0.5], [1.5, 0.5, 1.2], 90 + i)); return { g: merge(ps) };
  },
  park() { return { g: merge([P(Cyl(1.15, 1.25, 3.2, 14), '#e8b82c', [0, 0.6, 0]), P(Cyl(1.5, 1.5, 0.16, 14), '#5d656e', [0, 2.2, 0]), P(new THREE.TorusGeometry(1.45, 0.035, 4, 18), '#e8b82c', [0, 2.95, 0], [Math.PI / 2, 0, 0]), ...Array.from({ length: 8 }, (_, i) => P(Box(0.05, 0.75, 0.05), '#e8b82c', [Math.cos(i * 0.785) * 1.45, 2.6, Math.sin(i * 0.785) * 1.45])), P(Cyl(0.55, 0.95, 21, 14), '#eef1f2', [0, 12.6, 0]), P(Box(1.15, 1.2, 2.8), '#eef1f2', [0, 23.4, -0.2]), P(Cyl(1.3, 1.34, 0.4, 14), '#4c5a40', [0, -0.1, 0])]), rotor: merge([P(new THREE.SphereGeometry(0.6, 9, 7), '#eef1f2', [0, 0, 0]), ...[0, 1, 2].map(i => { const a = i * Math.PI * 2 / 3; return P(new THREE.CylinderGeometry(0.14, 0.5, 11, 5), '#f6f8f8', [Math.sin(a) * 5.8, Math.cos(a) * 5.8, 0], [0, 0, -a], [1, 1, 0.28]); })]) }; },
  tonne(c) { const r = c === 'r'; return { g: merge([P(Cyl(0.42, 0.52, 0.5, 10), r ? '#c5372c' : '#2f8a4e', [0, 0.08, 0]), P(Cyl(0.16, 0.3, 1.25, 8), r ? '#d2443a' : '#3a9e5c', [0, 0.95, 0]), r ? P(Cyl(0.22, 0.22, 0.34, 8), '#c5372c', [0, 1.72, 0]) : P(Cone(0.26, 0.42, 8), '#2f8a4e', [0, 1.76, 0]), P(Box(0.34, 0.14, 0.02), '#f4f1e8', [0, 0.95, 0.24])]) }; }
};
const _c = {}; const geo = k => { if (!_c[k]) { const m = _c[k] = k === 'rot' ? MAKE.tonne('r') : k === 'gruen' ? MAKE.tonne('g') : MAKE[k](); for (const g of [m.g, m.rotor, ...(m.seals || []).map(s => s.g)]) if (g) neverHide(g); } return _c[k]; };

export class OpenSea {
  constructor(world) { this.w = world; this.g = new THREE.Group(); world.scene.add(this.g); this.list = []; this.t = 0; this.seen = {}; }
  /* Wohin geht es hinaus? Die Seite der Karte mit dem meisten Wasser am Rand */
  _dir(m) { const c = [0, 0, 0, 0]; for (let x = 0; x < m.w; x++) { c[0] += m.water[x]; c[1] += m.water[(m.h - 1) * m.w + x]; } for (let z = 0; z < m.h; z++) { c[2] += m.water[z * m.w]; c[3] += m.water[z * m.w + m.w - 1]; } const i = c.indexOf(Math.max(...c)); return [[0, -1], [0, 1], [-1, 0], [1, 0]][i]; }
  build() {
    this.g.clear(); this.list = []; const m = this.w.map; this.on = m.waterType === 'sea' && !this.w.classic; if (!this.on) return;
    const [dx, dz] = this.dir = this._dir(m), at = (d, side) => dz ? [m.w * (0.5 + side), dz < 0 ? -d : m.h + d] : [dx < 0 ? -d : m.w + d, m.h * (0.5 + side)], flip = m.id === 'ostsee' ? -1 : 1, mat = this.w.matProp;
    const add = (g, x, y, z, r = 0, to = this.g) => { const o = new THREE.Mesh(g, mat); o.castShadow = o.receiveShadow = true; o.customDepthMaterial = this.w.matDepth; o.position.set(x, y, z); o.rotation.y = r; to.add(o); return o; };
    for (let i = 0; i < 6; i++) for (const s of [1, -1]) { const d = 18 + i * 38, [x, z] = at(d, (s * 9) / (dz ? m.w : m.h) + Math.sin(i * 1.3) * 0.05); this.list.push({ k: 'tonne', x, z, hard: 0.9, o: add(geo(s > 0 ? 'gruen' : 'rot').g, x, 0, z), float: i + s * 0.4 }); }
    for (const q of SPOTS) { const [x, z] = at(q.d, q.side * flip), G = geo(q.k), L = { ...q, x, z }; if (q.k === 'park') { L.rot = []; const T = [[0, 0], [-46, -24], [44, -30], [-8, -62]]; L.towers = T.map(([a, b]) => { const X = x + a, Z = z + b * (dz < 0 || !dz ? 1 : -1), t = add(G.g, X, 0, Z); const ro = add(G.rotor, 0, 23.4, 1.45, 0, t); L.rot.push(ro); return { x: X, z: Z }; }); } else { L.o = add(G.g, x, 0, z, q.k === 'wrack' ? 0.8 : 0.3); if (G.seals) L.seals = G.seals.map(s => { const o = add(s.g, s.x, s.y, s.z, s.r, L.o); o.scale.setScalar(s.s); return o; }); } this.list.push(L); }
    this.g.traverse(o => { o.matrixAutoUpdate = true; });
  }
  /* Steht hier etwas im Weg? */
  blocked(x, z, pad = 1) { for (const q of this.list) { if (q.hard && Math.hypot(x - q.x, z - q.z) < q.hard + pad * 0.6) return true; if (q.towers) for (const t of q.towers) if (Math.hypot(x - t.x, z - t.z) < 1.4 + pad * 0.6) return true; } return false; }
  spotAt(x, z) { for (const q of this.list) if (q.r) { if (q.towers) { if (q.towers.some(t => Math.hypot(x - t.x, z - t.z) < 14)) return q; } else if (Math.hypot(x - q.x, z - q.z) < q.r) return q; } return null; }
  rate(x, z) { const s = this.on && this.spotAt(x, z); return s ? s.rate : 1; }
  update(dt, px, pz, wind = 1) {
    if (!this.on) return; this.t += dt; const t = this.t;
    for (const q of this.list) { const d = Math.hypot(q.x - px, q.z - pz); if (q.o) q.o.visible = d < 190;
      if (q.float != null && d < 90) { q.o.position.y = this.w.waveAt(q.x, q.z); q.o.rotation.z = Math.sin(t * 1.1 + q.float * 2) * 0.09; q.o.rotation.x = Math.cos(t * 0.9 + q.float) * 0.07; }
      if (q.rot) for (const [i, r] of q.rot.entries()) r.rotation.z = -(t * (0.5 + 0.35 * wind) + i * 0.7);
      if (q.seals && d < 60) q.seals.forEach((s, i) => { const k = Math.sin(t * 0.5 + i * 1.7); s.rotation.x = -Math.max(0, k - 0.4) * 0.35; s.scale.y = s.scale.x * (1 + Math.sin(t * 1.6 + i) * 0.03); }); }
  }
}
