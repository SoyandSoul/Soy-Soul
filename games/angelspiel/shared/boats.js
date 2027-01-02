// Angelspiel – eigene Boote: Liste mit Preisen und Fahrwerten, Modelle, Liegeplatz, Tank, Kielwasser.
// Maße in Metern, Bug zeigt nach +z, Wasserlinie bei y = 0.
import * as THREE from 'three';
import { part, merge, neverHide, Cyl, Box, Cone } from './geo.js';
import { S } from './surface.js';

import { BOATS, BOAT } from './boatlist.js';
export { BOATS, BOAT };

/* ---------------- Modelle ---------------- */
/* Rumpf aus Querschnitten: w(t) halbe Breite, top(t) Bordkante, keel(t) Kiel, t von -1 (Heck) bis 1 (Bug).
   rows = [Anteil der Höhe von, bis, Farbe, Versatz nach außen], in = Farbe innen */
export function hull({ L, n = 14, w, top, keel, rows, inner, rim, innerS = S.WOOD, rimW = 0.05, thick = 0.05, full = 2.2 }) {
  const ps = [], T = i => -1 + 2 * i / n, pt = (t, s, off = 0) => { const k = keel(t), h = top(t), W = Math.max(0, w(t) + off * Math.min(1, w(t) * 4)); return [W * (1 - Math.pow(1 - s, full)), k + (h - k) * Math.pow(s, 1.25), t * L / 2]; };
  const strip = (f, color, surf, flip) => { const q = []; for (let i = 0; i < n; i++) { const a = f(T(i), 0), b = f(T(i + 1), 0), c = f(T(i), 1), d = f(T(i + 1), 1); for (const sx of [1, -1]) { const m = v => [v[0] * sx, v[1], v[2]], A = m(a), B = m(b), C = m(c), D = m(d); if ((sx > 0) !== !!flip) q.push(...A, ...C, ...B, ...B, ...C, ...D); else q.push(...A, ...B, ...C, ...B, ...D, ...C); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); ps.push(part(g, color, undefined, undefined, undefined, surf)); };
  for (const [a, b, c, off = 0] of rows) strip((t, k) => pt(t, k ? b : a, off + (k ? 0 : 0.008)), c, S.PLAIN);
  for (const [a, b] of [[0.12, 0.45], [0.45, 1]]) strip((t, k) => { const p = pt(t, k ? b : a); return [Math.max(0, p[0] - thick), p[1] + (a < 0.2 && !k ? 0.05 : 0.01), p[2] * (1 - thick / L)]; }, inner, innerS, true);
  // Bordkante: flaches Band rundum
  for (const [dy, e] of [[0.03, 0], [-0.02, 1]]) strip((t, k) => { const W = w(t), h = top(t); return [Math.max(0, W + (k ? rimW * 0.5 : -thick - rimW * 0.3)) * (W < 0.02 ? 0.4 : 1), h + dy, t * L / 2 * (1 + (k ? 0.006 : -0.012))]; }, rim, S.PLAIN, !e);
  strip((t, k) => { const W = w(t), h = top(t); return [Math.max(0, W + rimW * 0.5), h + (k ? 0.03 : -0.02), t * L / 2 * 1.006]; }, rim, S.PLAIN);
  return ps;
}
/* Halbe Breite des Rumpfs auf Höhe y, für Böden, die genau hineinpassen */
export const wAt = (w, top, keel, y, full = 2.2) => t => { const k = keel(t), q = Math.max(0, Math.min(1, (y - k) / (top(t) - k))); return Math.max(0, w(t) * (1 - Math.pow(1 - Math.pow(q, 1 / 1.25), full))); };
export function floor(F, L, t0, t1, y, d, color) { const s = new THREE.Shape(), N = 20, P = []; for (let i = 0; i <= N; i++) { const t = t0 + (t1 - t0) * i / N; P.push([Math.max(0.01, F(t)), -t * L / 2]); } s.moveTo(...P[0]); for (const q of P.slice(1)) s.lineTo(...q); for (const q of P.reverse()) s.lineTo(-q[0], q[1]); return part(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }), color, [0, y, 0], [-Math.PI / 2, 0, 0], undefined, S.WOOD); }
const ell = (p, q) => t => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), p)), q);

const MAKE = {
  /* Ovales Holzboot wie früher: oben weiß, unten rot, rote Kante, helle Bänke */
  row() {
    const e = ell(2.3, 0.56), w = t => 0.6 * e(t), top = t => 0.3 + 0.13 * t * t + 0.03 * t, keel = t => -0.17 + 0.2 * Math.pow(Math.abs(t), 3.2);
    const ps = hull({ L: 2.9, w, top, keel, n: 16, rows: [[0, 0.42, '#b3261f'], [0.42, 0.62, '#f3efe4', 0.012], [0.62, 0.81, '#f7f4ea', 0.024], [0.81, 1, '#efeade', 0.036]], inner: '#c79a62', rim: '#c22c24', rimW: 0.07 });
    for (const [z, W, d] of [[0.28, 0.98, 0.24], [-0.42, 1.0, 0.26], [-1.02, 0.66, 0.24]]) ps.push(part(Box(W, 0.045, d), '#c2955a', [0, 0.17, z], undefined, undefined, S.WOOD));
    const F = wAt(w, top, keel, 0.05); ps.push(floor(t => F(t) - 0.06, 2.9, -0.86, 0.86, 0.02, 0.035, '#a87c48')); for (const x of [-0.24, 0, 0.24]) ps.push(part(Box(0.02, 0.012, 1.7), '#7d5a33', [x, 0.058, 0], undefined, undefined, S.WOOD));
    ps.push(part(Box(0.1, 0.1, 0.1), '#c22c24', [0, 0.47, 1.36], [0.3, 0, 0], undefined, S.PLAIN), part(new THREE.TorusGeometry(0.055, 0.014, 4, 8), '#5b6066', [0, 0.38, 1.47], undefined, undefined, S.PLAIN));
    for (const s of [1, -1]) ps.push(part(Cyl(0.022, 0.022, 0.1, 6), '#5b6066', [s * 0.585, 0.36, 0.12], undefined, undefined, S.PLAIN));
    const coil = '#e6d3a0'; for (let i = 0; i < 3; i++) ps.push(part(new THREE.TorusGeometry(0.12 - i * 0.012, 0.018, 4, 10), coil, [0.02, -0.01 + i * 0.03, 0.86], [Math.PI / 2, 0, 0], undefined, S.PLAIN));
    return merge(ps);
  },
  /* Graues Schlauchboot mit zwei Schläuchen, orangem Band und Außenborder (eigenes Teil, er schwenkt) */
  gummi() {
    const ps = [], P = [[0.6, -1.5], [0.62, -0.9], [0.63, -0.2], [0.6, 0.45], [0.46, 0.98], [0.24, 1.32], [0, 1.44]], R = 0.2, y = z => 0.13 + 0.12 * Math.max(0, (z - 0.2) / 1.24) ** 2, c = new THREE.CatmullRomCurve3([...P.map(([x, z]) => new THREE.Vector3(x, y(z), z)), ...P.slice(0, -1).reverse().map(([x, z]) => new THREE.Vector3(-x, y(z), z))]);
    ps.push(part(new THREE.TubeGeometry(c, 40, R, 10), '#737c85', undefined, undefined, undefined, S.PLAIN)); // Scheuerleiste: schmales Band außen
    const c2 = new THREE.CatmullRomCurve3(c.getPoints(30).map(v => { const k = Math.hypot(v.x, Math.max(0, v.z)) || 1; return new THREE.Vector3(v.x + (v.z > 0 ? v.x / k : Math.sign(v.x)) * (R + 0.004), v.y + 0.01, v.z + (v.z > 0 ? v.z / k * (R + 0.004) : 0)); })); ps.push(part(new THREE.TubeGeometry(c2, 40, 0.035, 5), '#e8743b', undefined, undefined, undefined, S.PLAIN));
    for (const s of [1, -1]) { ps.push(part(Cone(R, 0.26, 10), '#5d656e', [s * 0.6, 0.13, -1.62], [-Math.PI / 2, 0, 0], undefined, S.PLAIN)); for (const z of [-0.8, 0.1]) ps.push(part(new THREE.TorusGeometry(0.07, 0.014, 4, 8, Math.PI), '#2b2f33', [s * 0.62, 0.32, z], [0, Math.PI / 2, 0], undefined, S.PLAIN)); }
    ps.push(part(Box(0.86, 0.05, 2.3), '#8d7350', [0, -0.02, -0.25], undefined, undefined, S.WOOD), part(Box(0.98, 0.46, 0.07), '#6d5436', [0, 0.16, -1.42], undefined, undefined, S.WOOD), part(Box(0.94, 0.06, 0.24), '#b98d57', [0, 0.2, -0.95], undefined, undefined, S.WOOD), part(Box(0.94, 0.06, 0.2), '#b98d57', [0, 0.2, 0.35], undefined, undefined, S.WOOD));
    ps.push(part(Box(0.3, 0.24, 0.22), '#c5372c', [0.2, 0.13, -1.2], undefined, undefined, S.PLAIN), part(Cyl(0.04, 0.04, 0.06, 6), '#2b2f33', [0.12, 0.28, -1.2], undefined, undefined, S.PLAIN));
    return merge(ps);
  },
  /* Kleines Fischerboot: blauer Rumpf mit weißer Kante, vorn das Steuerhaus, hinten freies Deck */
  fisch() {
    const w = t => t < 0.1 ? 0.99 - 0.14 * Math.pow(Math.max(0, -t), 2.4) : 0.99 * Math.pow(Math.max(0, 1 - Math.pow((t - 0.1) / 0.9, 2.3)), 0.72), top = t => 0.55 + 0.1 * t * t + 0.4 * Math.pow(Math.max(0, t), 2.1), keel = t => -0.42 + 0.55 * Math.pow(Math.max(0, t), 4.5);
    const L = 5.6, ps = hull({ L, n: 20, w, top, keel, rows: [[0, 0.4, '#9a2c24'], [0.4, 0.46, '#f4f1e8', 0.005], [0.46, 0.8, '#2f6299', 0.01], [0.8, 1, '#f4f1e8', 0.02]], inner: '#dfe3e0', innerS: S.PLAIN, rim: '#d9a13c', rimW: 0.09, thick: 0.07 });
    const P = (g, c, p, r, s = S.PLAIN) => ps.push(part(g, c, p, r, undefined, s)), zz = -L / 2;
    { const sh = new THREE.Shape(); sh.moveTo(-0.85, 0.63); for (let i = 0; i <= 10; i++) { const s = 1 - i / 10, x = 0.85 * (1 - Math.pow(1 - s, 2.2)); sh.lineTo(-x, -0.42 + 1.07 * Math.pow(s, 1.25)); } for (let i = 0; i <= 10; i++) { const s = i / 10, x = 0.85 * (1 - Math.pow(1 - s, 2.2)); sh.lineTo(x, -0.42 + 1.07 * Math.pow(s, 1.25)); } P(new THREE.ExtrudeGeometry(sh, { depth: 0.08, bevelEnabled: false }), '#2f6299', [0, 0, zz - 0.02]); }
    { const F = wAt(w, top, keel, 0.06); ps.push(floor(t => F(t) - 0.08, L, -1, 0.9, 0.02, 0.05, '#b98d57')); }
    for (let i = -6; i <= 6; i++) P(Box(0.012, 0.006, 3.1), '#8f6a3d', [i * 0.14, 0.076, -1.15]);
    // Steuerhaus
    const hz = 0.72, hw = 1.24, hd = 1.15; P(Box(hw, 0.74, hd), '#f4f1e8', [0, 0.44, hz]); for (const sx of [1, -1]) for (const sz of [1, -1]) P(Box(0.08, 0.66, 0.08), '#f4f1e8', [sx * (hw / 2 - 0.04), 1.13, hz + sz * (hd / 2 - 0.04)]); P(Box(0.05, 0.62, 0.05), '#f4f1e8', [0, 1.13, hz + hd / 2 - 0.03]);
    P(Box(hw + 0.26, 0.07, hd + 0.34), '#c5372c', [0, 1.49, hz]); P(Box(hw + 0.1, 0.05, hd + 0.16), '#f4f1e8', [0, 1.54, hz]); for (const sx of [1, -1]) { P(Box(0.02, 0.5, hd - 0.18), '#9cc7dc', [sx * (hw / 2 - 0.05), 1.12, hz]); P(new THREE.TorusGeometry(0.16, 0.045, 5, 12), sx > 0 ? '#e8743b' : '#f4f1e8', [sx * (hw / 2 + 0.03), 0.52, hz], [0, Math.PI / 2, 0]); } for (const sx of [1, -1]) P(Box(hw / 2 - 0.1, 0.5, 0.02), '#9cc7dc', [sx * hw / 4, 1.12, hz + hd / 2 - 0.05]);
    P(Box(hw - 0.1, 0.07, 0.34), '#a87c48', [0, 0.82, hz - hd / 2 + 0.02], undefined, S.WOOD); P(Box(0.24, 0.16, 0.05), '#2b2f33', [0.38, 0.94, hz - 0.36], [-0.3, 0, 0]); P(Box(0.2, 0.11, 0.02), '#57c7a0', [0.38, 0.95, hz - 0.39], [-0.3, 0, 0]);
    // Mast, Lampen, Poller, Kisten, Fender
    P(Cyl(0.03, 0.045, 1.25, 7), '#e6ddc8', [0, 2.1, hz - 0.3]); P(Box(0.5, 0.03, 0.03), '#e6ddc8', [0, 2.3, hz - 0.3]); P(Cyl(0.05, 0.05, 0.09, 7), '#fff0b0', [0, 2.76, hz - 0.3]); P(Cyl(0.035, 0.035, 0.07, 6), '#d2443a', [0.24, 2.36, hz - 0.3]); P(Cyl(0.035, 0.035, 0.07, 6), '#57b36a', [-0.24, 2.36, hz - 0.3]);
    P(Cyl(0.055, 0.07, 0.2, 8), '#4b5056', [0, 1.06, 2.3]); P(Cyl(0.08, 0.08, 0.03, 8), '#4b5056', [0, 1.16, 2.3]); for (const sx of [1, -1]) P(Cyl(0.04, 0.05, 0.14, 7), '#4b5056', [sx * 0.72, 0.72, -2.5]);
    P(Box(0.56, 0.3, 0.42), '#e9eef0', [-0.36, 0.22, -2.28]); P(Box(0.6, 0.06, 0.46), '#4f8cc0', [-0.36, 0.4, -2.28]); P(Box(0.44, 0.22, 0.34), '#3f7a4a', [0.36, 0.18, -2.3]); for (let i = 0; i < 4; i++) P(new THREE.TorusGeometry(0.17 - i * 0.015, 0.024, 4, 12), '#d9b25a', [0.36, 0.32 + i * 0.035, -2.3], [Math.PI / 2, 0, 0]);
    for (const sx of [1, -1]) for (const z of [-1.5, 0.1]) { P(Cyl(0.07, 0.07, 0.3, 8), '#e8743b', [sx * 1.08, 0.28, z]); P(Cyl(0.008, 0.008, 0.3, 4), '#e6ddc8', [sx * 1.06, 0.52, z]); }
    return merge(ps);
  }
};
const _geo = {};
export const boatGeo = id => _geo[id] || (_geo[id] = neverHide(MAKE[id]()));
let _parts = null;
function parts() {
  if (_parts) return _parts; const P = (g, c, p, r, s = S.PLAIN) => part(g, c, p, r, undefined, s);
  return _parts = {
    oar: neverHide(merge([P(Cyl(0.02, 0.022, 1.72, 6), '#d9b27a', [0.34, 0, 0], [0, 0, Math.PI / 2], S.WOOD), P(Box(0.44, 0.02, 0.15), '#c22c24', [1.34, 0, 0]), P(Box(0.1, 0.022, 0.152), '#f3efe4', [1.2, 0, 0]), P(Cyl(0.027, 0.027, 0.16, 6), '#8a5a30', [-0.5, 0, 0], [0, 0, Math.PI / 2])])),
    motor: neverHide(merge([P(Box(0.26, 0.3, 0.34), '#30363c', [0, 0.36, -0.14]), P(Box(0.27, 0.07, 0.35), '#d2443a', [0, 0.3, -0.14]), P(Box(0.2, 0.06, 0.28), '#454c54', [0, 0.53, -0.14]), P(Box(0.12, 0.62, 0.14), '#454c54', [0, -0.05, -0.12]), P(Box(0.14, 0.05, 0.24), '#5d656e', [0, -0.32, -0.14]), P(Box(0.14, 0.2, 0.06), '#5d656e', [0, 0.16, 0]), P(Cyl(0.02, 0.02, 0.42, 6), '#454c54', [0, 0.32, 0.22], [Math.PI / 2 - 0.12, 0, 0]), P(Cyl(0.03, 0.03, 0.13, 7), '#16191c', [0, 0.345, 0.46], [Math.PI / 2 - 0.12, 0, 0])])),
    wheel: neverHide(merge([P(new THREE.TorusGeometry(0.17, 0.02, 5, 16), '#7a4b25', [0, 0, 0], undefined, S.WOOD), P(Box(0.32, 0.022, 0.022), '#7a4b25', [0, 0, 0], undefined, S.WOOD), P(Box(0.022, 0.32, 0.022), '#7a4b25', [0, 0, 0], undefined, S.WOOD), P(Cyl(0.035, 0.035, 0.05, 8), '#d9a13c', [0, 0, 0], [Math.PI / 2, 0, 0])]))
  };
}

/* Ein Boot als Objekt für die Szene: Rumpf, dazu bewegliche Teile */
export class BoatModel {
  constructor(id, mat) {
    this.def = BOAT[id]; this.g = new THREE.Group(); this.t = 0; this.row = 0; const P = parts(), add = (geo, to = this.g) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
    add(boatGeo(id)); this.g.rotation.order = 'YXZ'; if (this.def.big) return;
    if (this.def.oars) this.oars = [1, -1].map(s => { const o = new THREE.Group(); o.position.set(s * 0.585, 0.4, 0.12); o.rotation.order = 'YZX'; const m = add(P.oar, o); if (s < 0) m.scale.x = -1; this.g.add(o); return o; });
    if (this.def.tiller) { this.motor = add(P.motor); this.motor.position.set(0, 0.1, -1.47); }
    if (this.def.stand) { this.wheel = add(P.wheel); this.wheel.position.set(-0.12, 0.98, -0.1); this.wheel.rotation.x = -0.25; }
  }
  /* Griffpunkte der Hände in der Welt: [links, rechts] */
  grips() {
    this.g.updateMatrixWorld(true); const V = (o, x, y, z) => o.localToWorld(new THREE.Vector3(x, y, z)).toArray();
    if (this.oars) return [V(this.oars[0], -0.5, 0, 0), V(this.oars[1], 0.5, 0, 0)];
    if (this.motor) return [null, V(this.motor, 0, 0.35, 0.45)];
    if (this.wheel) { const c = Math.cos(0.5), s = Math.sin(0.5), P = (x, y) => this.g.localToWorld(new THREE.Vector3(this.wheel.position.x + x, this.wheel.position.y + y, this.wheel.position.z - 0.02)).toArray(); return [P(0.17 * c, 0.17 * s), P(-0.17 * c, 0.17 * s)]; }
    return [null, null];
  }
  /* go 0..1 = wie kräftig gefahren wird, steer -1..1 */
  animate(dt, go, steer, idle = false) {
    this.t += dt; this.st = (this.st || 0) + (steer - (this.st || 0)) * Math.min(1, dt * 6);
    if (this.oars) { this.row += dt * (go > 0.05 ? 2.2 + go * 1.4 : 0); this.in = (this.in || 0) + ((go > 0.05 ? 1 : 0) - (this.in || 0)) * Math.min(1, dt * 5); const k = this.in, a = Math.sin(this.row) * 0.5 * k, up = Math.cos(this.row); for (const [i, s] of [[0, 1], [1, -1]]) { const o = this.oars[i], t = s * (this.st || 0) * 0.15 * k; o.rotation.y = s * (-a) + t + (idle ? s * 0.95 : 0); o.rotation.z = s * (idle ? 0.02 : -0.24 + 0.2 * Math.max(-0.35, up) * k + 0.05 * (1 - k)); } }
    if (this.motor) { this.motor.rotation.y = this.st * 0.5; this.motor.position.y = 0.1 + (go > 0.05 ? Math.sin(this.t * 60) * 0.004 : 0); }
    if (this.wheel) this.wheel.rotation.z = -this.st * 1.4;
  }
}

/* ---------------- Liegeplatz und Fahrt ---------------- */
/* Punkte am Rumpf, die im Wasser liegen müssen */
export function hullPoints(def, x, z, r) { const s = Math.sin(r), c = Math.cos(r), a = def.L * 0.42, b = def.W * 0.42; return [[x + s * a, z + c * a], [x - s * a, z - c * a], [x + c * b, z - s * b], [x - c * b, z + s * b], [x + s * a * 0.5 + c * b * 0.9, z + c * a * 0.5 - s * b * 0.9], [x + s * a * 0.5 - c * b * 0.9, z + c * a * 0.5 + s * b * 0.9]]; }
const deep = (world, def, x, z) => !def.draft || world.offshore(x, z) > 0 || world.heightAt(x, z) < -def.draft * 0.85; // große Kutter brauchen Wasser unter dem Kiel
export function fits(world, def, x, z, r) { if (!world.seaWater(x, z)) return -1; if (def.big) { const s = Math.sin(r), c = Math.cos(r), a = def.L * 0.48; let n = 0, k = 0; for (let t = -1; t <= 1.001; t += 0.2) { const w = def.W * 0.5 * (t > 0.3 ? Math.max(0.1, 1 - ((t - 0.3) / 0.7) ** 2) : 1) + 0.15; for (const q of [-w, 0, w]) { const X = x + s * a * t + c * q, Z = z + c * a * t - s * q; k++; if (world.seaWater(X, Z) && !world.onDock(X, Z) && deep(world, def, X, Z)) n++; } } return n === k ? 6 : Math.min(5, n / k * 6); } // lange Rümpfe an vielen Stellen prüfen, sonst passt ein Steg dazwischen
  let n = 0; for (const [a, b] of hullPoints(def, x, z, r)) if (world.seaWater(a, b) && deep(world, def, a, b)) n++; return n; }
/* Nächster freier Platz am Ufer, möglichst nah am Zelt */
export function findMooring(world, def, canStand) {
  const m = world.map, t = m.objects.find(o => o.t === 'tent') || { x: m.w / 2, z: m.h / 2 }, big = def.L > 4, hard = m.objects.filter(o => ['boat', 'waterrock', 'boje', 'buhne', 'wasserfall'].includes(o.t)); let best = null, bs = 1e9;
  for (let z = 1; z < m.h - 1; z++) for (let x = 1; x < m.w - 1; x++) {
    if (!m.water[z * m.w + x]) continue; const X = x + 0.5, Z = z + 0.5, d = world.dist[z * m.w + x], D = Math.hypot(X - t.x, Z - t.z); if (d > (big ? Math.max(6, def.L * 0.55) : 3) || D > bs) continue;
    if (hard.some(o => { const l = o.len || 0, s = Math.sin(o.r || 0), c = Math.cos(o.r || 0), k = Math.max(0, Math.min(l, (X - o.x) * s + (Z - o.z) * c)); return Math.hypot(X - o.x - s * k, Z - o.z - c * k) < (def.big ? def.W * 0.5 + 1.6 : def.L * 0.5 + 0.9); })) continue;
    if (big && world.heightAt(X, Z) > -0.3) continue;
    for (let i = 0; i < 8; i++) { const r = i / 8 * Math.PI * 2; if (fits(world, def, X, Z, r) < 6) continue; const s = landing(world, def, X, Z, r, canStand); if (!s) continue; const sc = D + s[2] * 0.8 + (big ? 0 : Math.abs(Math.sin(i)) * 0.05); if (sc < bs) { bs = sc; best = { x: X, z: Z, r }; } }
  }
  return best;
}
/* Wo kann man vom Boot an Land, auf den Steg oder ins flache Wasser steigen? [x, z, Abstand] */
export function landing(world, def, x, z, r, canStand) { for (let d = def.W * 0.5 + 0.35; d <= def.L * 0.5 + 1.4; d += 0.4) for (let i = 0; i < 16; i++) { const a = r + i / 16 * Math.PI * 2, X = x + Math.sin(a) * d, Z = z + Math.cos(a) * d; if (canStand(X, Z)) return [X, Z, d]; } return null; }

/* ---------------- Kielwasser ---------------- */
const WN = 34;
/* Schaum: Rauschen in der Welt, das mit dem Alter in Flocken zerfällt */
function wakeMat() {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: `attribute vec4 color; varying vec4 vC; varying vec2 vP;
      #include <fog_pars_vertex>
      void main(){ vC = color; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `varying vec4 vC; varying vec2 vP;
      #include <fog_pars_fragment>
      float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float n(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){ vec2 p = (floor(vP * 30.0) + 0.5) / 30.0; float k = n(p * 2.3) * 0.6 + n(p * 6.1) * 0.4, a = smoothstep(0.0, 0.07, k - (1.0 - vC.a * 0.92)); if (a < 0.02) discard;
        gl_FragColor = vec4(vC.rgb, a * 0.82);
      #include <fog_fragment>
      }` });
}
export class Wake {
  constructor(scene, world) {
    this.w = world; this.p = []; const g = new THREE.BufferGeometry(), idx = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(WN * 6 * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(WN * 6 * 4), 4));
    for (let i = 0; i < WN - 1; i++) for (const o of [0, 2, 4]) { const a = i * 6 + o, b = a + 6; idx.push(a, b, a + 1, a + 1, b, b + 1); } g.setIndex(idx);
    this.m = new THREE.Mesh(g, wakeMat()); this.m.frustumCulled = false; this.m.renderOrder = 3; this.m.visible = false; scene.add(this.m);
  }
  clear() { this.p.length = 0; this.m.visible = false; }
  update(dt, def, x, z, r, v, light = 1) {
    const P = this.p; for (const q of P) q.a += dt; while (P.length && P[P.length - 1].a > 3.4) P.pop();
    if (def && v > 0.35) { const X = x - Math.sin(r) * def.L * 0.4, Z = z - Math.cos(r) * def.L * 0.4, l = P[0]; if (!l || Math.hypot(l.x - X, l.z - Z) > 0.34) { P.unshift({ x: X, z: Z, r, a: 0, v, W: def.W }); if (P.length > WN) P.length = WN; } }
    this.m.visible = P.length > 1; if (!this.m.visible) return; const A = this.m.geometry.attributes.position, C = this.m.geometry.attributes.color;
    for (let i = 0; i < WN; i++) { const q = P[Math.min(i, P.length - 1)], c = Math.cos(q.r), s = Math.sin(q.r), k = q.a / 3.4, f = Math.max(0, 1 - k) * Math.min(1, 0.25 + q.v / 4) * (i >= P.length - 1 ? 0 : 1) * (i ? 1 : 0.4), sp = q.W * 0.36 + q.a * (0.25 + q.v * 0.13), wd = 0.05 + q.a * 0.16; let j = i * 6;
      for (const [o, w, a] of [[sp - wd, 0, 0.25], [sp + wd, 1, 0.8], [-sp - wd, 1, 0.8], [-sp + wd, 0, 0.25], [-q.W * 0.34, 0, 0.72], [q.W * 0.34, 0, 0.72]]) { const X = q.x + c * o, Z = q.z - s * o; A.setXYZ(j, X, this.w.surfaceAt(X, Z) + 0.025, Z); const e = a * f * (Math.abs(o) < q.W * 0.345 ? Math.max(0, 1 - k * 2.4)  : 1); C.setXYZW(j, 0.93 * light, 0.98 * light, light, e); j++; } }
    A.needsUpdate = C.needsUpdate = true;
  }
}
