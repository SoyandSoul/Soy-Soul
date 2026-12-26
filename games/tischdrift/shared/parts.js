// Baukasten: alle Autoteile als berechnete 3D-Formen.
// Maße in Zentimetern (Auto rund 7 cm lang), Nase zeigt nach +x, y ist oben, z ist die linke Seite.
// Front, Mittelteil und Heck treffen sich immer an demselben Querschnitt, darum passt jede Kombination.
import * as THREE from '../lib/three.module.min.js';
import { PAKETE } from './pakete.js?v=0.5.1';

const { sin, cos, PI, max, min, abs, sqrt, sign } = Math;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => min(b, max(a, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---------- Gemeinsamer Querschnitt an den Nahtstellen ----------
const W = 1.5, SILL = .42, BELT = 1.34, TOP = 1.44;
const J = [0, W, SILL, BELT, TOP];

// ---------- Katalog ----------
// st: Stationen [Lage 0..1, halbe Breite, Unterkante, Schulter, Mitte oben], bow: Rundung von oben gesehen
export const FRONTS = [
  { id: 'gt', name: 'Sport GT', len: 2.5, axle: 1.14, bow: .5, st: [J, [.4, 1.6, .4, 1.38, 1.36], [.74, 1.55, .4, 1.17, 1.12], [.93, 1.4, .4, .94, .93], [1, 1.22, .46, .76, .78]],
    lamp: { y: .94, z: 1.02 }, decals: [{ y: [.47, .7], z: [-.62, .62], m: 'black' }, { y: [.5, .74], z: [.8, 1.08], m: 'black', twin: 1 }], bars: [{ y: .42, z: 1.24, h: .06, out: .16, m: 'black' }], vents: 1 },
  { id: 'keil', name: 'Keil', len: 2.55, axle: 1.16, bow: .12, st: [J, [.35, 1.53, .42, 1.31, 1.37], [.78, 1.51, .42, 1.09, 1.12], [.96, 1.48, .42, .95, .97], [1, 1.45, .5, .88, .9]],
    lamp: { y: .78, z: 1.08 }, decals: [{ y: [.7, .85], z: [-.66, .66], m: 'black' }, { y: [.53, .63], z: [-1.1, 1.1], m: 'black' }], bars: [{ y: .5, z: 1.42, h: .16, out: .07, m: 'black' }] },
  { id: 'klassik', name: 'Klassiker', len: 2.4, axle: 1.12, bow: .55, st: [J, [.42, 1.52, .42, 1.37, 1.53], [.74, 1.48, .44, 1.32, 1.43], [.92, 1.36, .5, 1.17, 1.24], [1, 1.12, .58, .95, 1.0]],
    lamp: { y: 1.02, z: .98 }, decals: [{ y: [.68, .92], z: [-.5, .5], m: 'grille', r: .11 }], bars: [{ y: .56, z: 1.12, h: .15, out: .14, m: 'chrome' }] },
  { id: 'muscle', name: 'Muscle', len: 2.8, axle: 1.32, bow: .1, st: [J, [.5, 1.55, .42, 1.39, 1.47], [.9, 1.55, .42, 1.35, 1.41], [1, 1.52, .46, 1.27, 1.32]],
    lamp: { y: 1.02, z: 1.14 }, decals: [{ y: [.8, 1.22], z: [-1.42, 1.42], m: 'grille', r: .08 }], bars: [{ y: .62, z: 1.5, h: .19, out: .13, m: 'chrome' }], scoop: 1 },
  { id: 'kompakt', name: 'Kompakt', len: 2.05, axle: 1.06, bow: .34, st: [J, [.45, 1.51, .42, 1.38, 1.51], [.85, 1.47, .42, 1.25, 1.35], [1, 1.34, .46, 1.08, 1.15]],
    lamp: { y: .95, z: 1.04 }, decals: [{ y: [.86, 1.0], z: [-.58, .58], m: 'grille' }, { y: [.5, .68], z: [-.86, .86], m: 'black' }], bars: [] },
  { id: 'bullig', name: 'Gelände', len: 2.25, axle: 1.14, bow: .08, st: [J, [.14, 1.55, .5, 1.5, 1.62], [.9, 1.55, .54, 1.5, 1.6], [1, 1.52, .58, 1.44, 1.53]],
    lamp: { y: 1.2, z: 1.12 }, decals: [{ y: [.98, 1.36], z: [-.78, .78], m: 'grille', r: .06 }], bars: [{ y: .72, z: 1.56, h: .24, out: .22, m: 'black' }], bull: 1 },
];

// ws: Scheibenfuß, rf: Dachbeginn (Abstand von der vorderen Naht nach hinten), h: Dachhöhe, zb/zr: halbe Breite unten/oben
export const MIDS = [
  { id: 'coupe', name: 'Coupé', len: 2.35, ws: -.02, rf: 1.0, h: 2.2, zb: 1.3, zr: .98, n: 4.6, doors: 1 },
  { id: 'kompakt', name: 'Kompakt', len: 2.4, ws: -.14, rf: .72, h: 2.48, zb: 1.32, zr: 1.08, n: 5.2, doors: 1 },
  { id: 'limousine', name: 'Limousine', len: 2.95, ws: .0, rf: .95, h: 2.32, zb: 1.31, zr: 1.03, n: 5, doors: 2 },
  { id: 'chop', name: 'Tiefdach', len: 2.4, ws: .1, rf: .92, h: 1.96, zb: 1.31, zr: 1.05, n: 5.2, doors: 1 },
  { id: 'kanzel', name: 'Kanzel', len: 2.3, ws: -.2, rf: 1.12, h: 2.05, zb: 1.16, zr: .64, n: 2.7, doors: 1 },
  { id: 'roadster', name: 'Roadster', len: 2.35, ws: .02, rf: .55, h: 1.96, zb: 1.24, zr: 1.08, n: 4, doors: 1, open: 1 },
];

// rf: Dachende, ws: Fuß der Heckscheibe (Abstand von der hinteren Naht nach hinten, negativ = weiter vorn)
export const REARS = [
  { id: 'fliess', name: 'Fließheck', len: 2.3, axle: 1.1, bow: .3, rf: -.55, ws: 1.8, win: [.3, .88], st: [J, [.45, 1.6, .42, 1.42, 1.44], [.82, 1.55, .42, 1.36, 1.38], [1, 1.4, .56, 1.24, 1.27]],
    lamp: { y: 1.08, z: 1.0 }, decals: [{ y: [.62, .8], z: [-.42, .42], m: 'plate' }], bars: [{ y: .5, z: 1.1, h: .14, out: .02, m: 'black' }] },
  { id: 'stufe', name: 'Stufenheck', len: 2.35, axle: 1.06, bow: .14, rf: -.4, ws: .55, win: [.14, .9], st: [J, [.4, 1.54, .42, 1.38, 1.46], [.9, 1.51, .42, 1.36, 1.43], [1, 1.46, .5, 1.28, 1.33]],
    lamp: { y: 1.04, z: 1.12 }, decals: [{ y: [.8, .98], z: [-.4, .4], m: 'plate' }], bars: [{ y: .6, z: 1.44, h: .19, out: .12, m: 'trim' }] },
  { id: 'steil', name: 'Steilheck', len: 1.8, axle: .96, bow: .2, rf: 1.02, ws: 1.56, win: [.2, .86], st: [J, [.5, 1.53, .42, 1.38, 1.44], [.88, 1.5, .42, 1.34, 1.4], [1, 1.42, .48, 1.28, 1.32]],
    lamp: { y: 1.06, z: 1.14 }, decals: [{ y: [.74, .92], z: [-.4, .4], m: 'plate' }], bars: [{ y: .54, z: 1.38, h: .2, out: .09, m: 'black' }] },
  { id: 'kombi', name: 'Kombi', len: 2.4, axle: 1.06, bow: .12, rf: 1.62, ws: 2.16, win: [.2, .86], st: [J, [.5, 1.53, .42, 1.38, 1.44], [.92, 1.5, .42, 1.35, 1.4], [1, 1.46, .48, 1.28, 1.32]],
    lamp: { y: 1.08, z: 1.2 }, decals: [{ y: [.76, .94], z: [-.4, .4], m: 'plate' }], bars: [{ y: .56, z: 1.42, h: .2, out: .1, m: 'black' }] },
  { id: 'pritsche', name: 'Pritsche', len: 2.7, axle: 1.24, bow: .04, rf: -.3, ws: -.06, win: [.24, .84], st: [J, [.1, 1.54, .46, 1.46, 1.48], [.94, 1.54, .46, 1.46, 1.48], [1, 1.52, .52, 1.42, 1.44]],
    lamp: { y: 1.08, z: 1.34 }, decals: [{ y: [.84, 1.02], z: [-.4, .4], m: 'plate' }], bars: [{ y: .62, z: 1.44, h: .2, out: .16, m: 'chrome' }], bed: 1 },
  { id: 'lang', name: 'Rennheck', len: 2.6, axle: 1.16, bow: .1, rf: -.75, ws: .7, win: [.24, .84], st: [J, [.35, 1.62, .4, 1.46, 1.36], [.85, 1.58, .46, 1.3, 1.22], [1, 1.52, .7, 1.2, 1.14]],
    lamp: { y: .98, z: 1.1 }, decals: [{ y: [.74, .86], z: [-1.36, 1.36], m: 'black' }], bars: [], diffuser: 1 },
];

export const HEADS = [
  { id: 'rund', name: 'Rund' }, { id: 'doppel', name: 'Doppelrund' }, { id: 'eckig', name: 'Eckig' },
  { id: 'mandel', name: 'Mandel' }, { id: 'led', name: 'LED-Band' }, { id: 'klapp', name: 'Klapplicht' }, { id: 'rallye', name: 'Rallye' },
];
export const TAILS = [
  { id: 'rund', name: 'Rund' }, { id: 'block', name: 'Block' }, { id: 'band', name: 'Lichtband' }, { id: 'hoch', name: 'Hochkant' }, { id: 'drei', name: 'Dreier' },
];
export const FENDERS = [
  { id: 'glatt', name: 'Glatt', ext: 0 }, { id: 'lippe', name: 'Lippe', ext: .05 }, { id: 'rund', name: 'Rundlich', ext: .16 },
  { id: 'breit', name: 'Breitbau', ext: .3 }, { id: 'niet', name: 'Genietet', ext: .22 }, { id: 'offroad', name: 'Gelände', ext: .2 },
];
export const EXHAUSTS = [
  { id: 'doppel', name: 'Links und rechts' }, { id: 'einzel', name: 'Einzelrohr' }, { id: 'vier', name: 'Vierrohr' }, { id: 'mitte', name: 'Mittig' },
  { id: 'seite', name: 'Sidepipes' }, { id: 'hoch', name: 'Hochgezogen' }, { id: 'kein', name: 'Ohne (E-Auto)' },
];
export const SPOILERS = [
  { id: 'kein', name: 'Ohne' }, { id: 'lippe', name: 'Lippe' }, { id: 'buerzel', name: 'Bürzel' }, { id: 'fluegel', name: 'Flügel' }, { id: 'gt', name: 'GT-Flügel' }, { id: 'dach', name: 'Dachspoiler' },
];
export const WHEELS = [
  { id: 'fuenf', name: 'Fünfstern' }, { id: 'fein', name: 'Vielspeiche' }, { id: 'tief', name: 'Tiefbett' }, { id: 'aero', name: 'Aero-Scheibe' }, { id: 'rallye', name: 'Rallye' }, { id: 'stahl', name: 'Chromkappe' },
];
// Teile aus den Paketen (pakete.js) hinten an den Katalog anhängen
const EXTRA = {};
for (const pk of PAKETE) {
  for (const [k, list] of [['front', FRONTS], ['mid', MIDS], ['rear', REARS]]) list.push(...pk.karosserie?.[k] || []);
  for (const [k, list] of [['head', HEADS], ['tail', TAILS], ['exhaust', EXHAUSTS], ['spoiler', SPOILERS], ['fender', FENDERS], ['wheel', WHEELS]]) for (const x of pk.anbauteile?.[k] || []) { list.push(x); EXTRA[k + ':' + x.id] = x; }
}
export const extra = (key, id) => EXTRA[key + ':' + id];
const by = (list, id) => list.find(p => p.id === id) || list[0];

// ---------- Netz-Baukasten ----------
// Sammelt Dreiecke je Material; weiche Kanten werden geglättet, harte bleiben scharf.
export class Builder {
  constructor() { this.tris = []; this.ready = []; }
  tri(m, a, b, c, tag) { this.tris.push({ m, tag, p: [a, b, c] }); }
  quad(m, a, b, c, d, tag) { this.tri(m, a, b, c, tag); this.tri(m, a, c, d, tag); }
  grid(m, rows, tag, flip) {
    for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k + 1 < rows[i].length; k++) {
      const a = rows[i][k], b = rows[i][k + 1], c = rows[i + 1][k + 1], d = rows[i + 1][k];
      flip ? this.quad(m, d, c, b, a, tag) : this.quad(m, a, b, c, d, tag);
    }
  }
  add(m, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
    this.ready.push({ m, pos: g.attributes.position.array, nor: g.attributes.normal.array });
    return this;
  }
  // → { tag: { material: BufferGeometry } }
  build(crease = 38) {
    const lim = cos(crease * PI / 180), at = new Map(), key = p => ((p[0] * 500 | 0) * 73856093) ^ ((p[1] * 500 | 0) * 19349663) ^ ((p[2] * 500 + 5000 | 0) * 83492791);
    const live = [];
    for (const t of this.tris) {
      const [a, b, c] = t.p, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], l = Math.hypot(...n);
      if (l < 1e-7) continue;
      t.n = n; t.u = [n[0] / l, n[1] / l, n[2] / l]; live.push(t);
      for (const p of t.p) { const k = key(p); at.has(k) ? at.get(k).push(t) : at.set(k, [t]); }
    }
    const out = {};
    const slot = (tag, m) => ((out[tag] ??= {})[m] ??= { pos: [], nor: [] });
    for (const t of live) {
      const s = slot(t.tag || 'x', t.m);
      for (const p of t.p) {
        let x = 0, y = 0, z = 0;
        for (const o of at.get(key(p))) if (o.u[0] * t.u[0] + o.u[1] * t.u[1] + o.u[2] * t.u[2] > lim) { x += o.n[0]; y += o.n[1]; z += o.n[2]; }
        const l = Math.hypot(x, y, z) || 1;
        s.pos.push(...p); s.nor.push(x / l, y / l, z / l);
      }
    }
    for (const r of this.ready) { const s = slot('x', r.m); for (let i = 0; i < r.pos.length; i++) { s.pos.push(r.pos[i]); s.nor.push(r.nor[i]); } }
    for (const tag in out) for (const m in out[tag]) {
      const { pos, nor } = out[tag][m], g = new THREE.BufferGeometry(), uv = new Float32Array(pos.length / 3 * 2);
      for (let i = 0; i < pos.length / 3; i++) { uv[i * 2] = pos[i * 3] / 8 + .5; uv[i * 2 + 1] = .5 - pos[i * 3 + 2] / 4; } // Lackbild von oben aufgelegt
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      out[tag][m] = g;
    }
    return out;
  }
}
const cyl = (r1, r2, h, n = 22, open = false) => new THREE.CylinderGeometry(r1, r2, h, n, 1, open);
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
// Abgerundeter Quader: x tief, y hoch, z breit
function rbox(x, y, z, r = .05) {
  r = min(r, y / 2 - .004, z / 2 - .004); const s = new THREE.Shape(), a = z / 2, b = y / 2;
  s.moveTo(-a + r, -b).lineTo(a - r, -b).quadraticCurveTo(a, -b, a, -b + r).lineTo(a, b - r).quadraticCurveTo(a, b, a - r, b).lineTo(-a + r, b).quadraticCurveTo(-a, b, -a, b - r).lineTo(-a, -b + r).quadraticCurveTo(-a, -b, -a + r, -b);
  const bev = min(.025, x / 4), g = new THREE.ExtrudeGeometry(s, { depth: x - bev * 2, bevelEnabled: true, bevelSize: bev * .8, bevelOffset: -bev * .8, bevelThickness: bev, bevelSegments: 2, curveSegments: 5 });
  g.translate(0, 0, -(x - bev * 2) / 2); g.rotateY(PI / 2); g.deleteAttribute('uv'); return g;
}

// Weicher Verlauf durch die Stationen (ohne Überschwingen)
function curve(st, col) {
  const x = st.map(s => s[0]), y = st.map(s => s[col]), n = x.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((y[i + 1] - y[i]) / (x[i + 1] - x[i]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? 0 : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return t => {
    let i = 0; while (i < n - 2 && t > x[i + 1]) i++;
    const h = x[i + 1] - x[i], u = clamp((t - x[i]) / h, 0, 1), u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * y[i] + (u3 - 2 * u2 + u) * h * m[i] + (3 * u2 - 2 * u3) * y[i + 1] + (u3 - u2) * h * m[i + 1];
  };
}

// ---------- Karosserie ----------
// Liefert Netze je Teil, dazu Hilfen, um andere Teile passgenau anzusetzen.
export function buildShell(spec) {
  const P = spec.parts, F = by(FRONTS, P.front.id), M = by(MIDS, P.mid.id), R = by(REARS, P.rear.id);
  const [fl, fh, fw] = P.front.s, [ml, mh, mw] = P.mid.s, [rl, rh, rw] = P.rear.s;
  const len = M.len * ml, xf = len / 2, xr = -len / 2, Lf = F.len * fl, Lr = R.len * rl;
  const shift = ((xf + Lf) + (xr - Lr)) / -2;                       // Auto mittig auf den Nullpunkt setzen
  const wf = P.wheelF, wr = P.wheelR, rad0 = .56;
  const axF = xf + F.axle * fl + wf.p[0], axR = xr - R.axle * rl + wr.p[0], rF = rad0 * wf.s[0], rR = rad0 * wr.s[0];
  const ride = spec.ride || 0;

  const cf = [1, 2, 3, 4].map(k => curve(F.st, k)), cr = [1, 2, 3, 4].map(k => curve(R.st, k));
  const side = (c, t, h, w) => {
    const b = smooth(0, .4, t), s = c[1](t), up = 1 + (h - 1) * b;
    return { w: c[0](t) * (1 + (w - 1) * b) * mw, sill: s, belt: s + (c[2](t) - s) * up, top: s + (c[3](t) - s) * up };
  };
  const sec = x => x > xf ? side(cf, (x - xf) / Lf, fh, fw) : x < xr ? side(cr, (xr - x) / Lr, rh, rw) : { w: (W - .035 * sin(PI * (x - xr) / len)) * mw, sill: SILL, belt: BELT, top: TOP };
  const arch = x => {
    let y = 0;
    for (const [c, r] of [[axF, rF + .09], [axR, rR + .09]]) if (abs(x - c) < r) y = max(y, r - .09 - ride + sqrt(r * r - (x - c) ** 2));
    return y;
  };
  const bowX = (x, z) => x > xf ? -F.bow * smooth(.7, 1, (x - xf) / Lf) * abs(z / W) ** 2.2 : x < xr ? R.bow * smooth(.72, 1, (xr - x) / Lr) * abs(z / W) ** 2.2 : 0;

  // offene Bereiche: Cockpit des Roadsters und Ladefläche
  const tubs = [];
  if (M.open) tubs.push([xr + .22, xf - .72, .72]);
  if (R.bed) tubs.push([xr - Lr + .14, xr - .16, .8]);
  const tubAt = x => tubs.find(t => x > t[0] && x < t[1]);

  const xs = [];
  const e = .0015;
  for (let i = 0; i <= 14; i++) xs.push(lerp(xr, xr - Lr, i / 14), lerp(xf, xf + Lf, i / 14));
  for (const q of [.95, .975, .99]) xs.push(xr - Lr * q, xf + Lf * q);
  for (let i = 1; i < 6; i++) xs.push(lerp(xr, xf, i / 6));
  for (const [c, r] of [[axF, rF + .09], [axR, rR + .09]]) for (let i = 0; i <= 16; i++) { const x = c + r * cos(PI * i / 16); if (i === 0 || i === 16) xs.push(x - e, x + e); else xs.push(x); }
  for (const t of tubs) xs.push(t[0] - e, t[0] + e, t[1] - e, t[1] + e);
  const X = xs.filter(x => x >= xr - Lr - 1e-6 && x <= xf + Lf + 1e-6).sort((a, b) => a - b).filter((x, i, a) => !i || x - a[i - 1] > 1e-4);

  const ring = x => {
    const s = sec(x), a = arch(x), yl = a ? clamp(a, s.sill, s.belt - .05) : s.sill, crown = s.top - s.belt, w = s.w, zi = w - .9, mid = s.sill + (s.belt - s.sill) * .5;
    // Seitenwand: Breite hängt nur von der Höhe ab, damit über dem Rad keine Wellen entstehen
    const wy = y => w * (y < s.sill + .12 ? lerp(.94, .99, max(0, y - s.sill) / .12) : y < mid ? lerp(.99, 1, (y - s.sill - .12) / (mid - s.sill - .12)) : y < s.belt - .11 ? lerp(1, .985, (y - mid) / (s.belt - .11 - mid)) : lerp(.985, .93, (y - s.belt + .11) / .11));
    const y4 = max(s.sill + .12, yl + .012), y5 = max(mid, yl + .024), y6 = max(s.belt - .11, yl + .034);
    const p = [[0, s.sill], [zi, s.sill], [zi, yl], [wy(yl), yl], [wy(y4), y4], [wy(y5), y5], [wy(y6), y6], [w * .93, s.belt]];
    const t = tubAt(x);
    if (t) p.push([w * .82, s.belt + crown * .45], [w * .8, t[2]], [w * .4, t[2]], [0, t[2]]);
    else p.push([w * .8, s.belt + crown * .48], [w * .52, s.belt + crown * .84], [w * .24, s.belt + crown * .97], [0, s.top]);
    return p.map(([z, y]) => [x + bowX(x, z), y, z]);
  };
  const flipZ = p => [p[0], p[1], -p[2]];
  const b = new Builder(), rings = X.map(ring);
  const tagOf = x => x > xf ? 'front' : x < xr ? 'rear' : 'mid';
  for (let i = 0; i + 1 < X.length; i++) {
    const xm = (X[i] + X[i + 1]) / 2, tag = tagOf(xm), A = rings[i], B = rings[i + 1], tub = tubAt(xm), ar = arch(xm) > sec(xm).sill;
    for (let k = 0; k < 11; k++) {
      const m = k < 2 || (k === 2) ? 'under' : tub && k >= 8 ? 'inside' : 'paint';
      if (k === 1 && !ar) continue;
      b.quad(m, A[k], B[k], B[k + 1], A[k + 1], tag);
      b.quad(m, flipZ(A[k + 1]), flipZ(B[k + 1]), flipZ(B[k]), flipZ(A[k]), tag);
    }
  }
  for (const [r, x, tag, flip] of [[rings.at(-1), X.at(-1), 'front', false], [rings[0], X[0], 'rear', true]]) {
    const rows = r.slice(3).map(p => Array.from({ length: 13 }, (_, i) => { const z = p[2] * (i / 6 - 1); return [x + bowX(x, z), p[1], z]; }));
    b.grid('paint', rows, tag, !flip);
  }

  // Fahrgastzelle
  let gx0 = xf - M.ws, rx0 = xf - M.rf - (ml - 1) * .3, rx1 = xr - R.rf * (R.rf > 0 ? rl : 1), gx1 = xr - R.ws * (R.ws > 0 ? rl : 1), yb = 1.27, yr = yb + (M.h - yb) * mh, zb = M.zb * mw, zr = M.zr * mw;
  { const L = .34, c = (rx0 + rx1) / 2; if (rx0 - rx1 < 2 * L) { rx0 = c + L; rx1 = c - L; } gx0 = max(gx0, rx0 + .3); gx1 = min(gx1, rx1 - .02); } // Dach nie kürzer als 7 mm
  const cab = v => { const q = v ** 1.12, f = lerp(gx0, rx0, q), k = lerp(gx1, rx1, q); return { c: (f + k) / 2, a: (f - k) / 2, h: lerp(zb, zr, v ** 1.3), y: lerp(yb, yr, v), n: lerp(M.n + 1, M.n, v), f, k }; };
  const zAt = (v, x) => { const g = cab(v), u = min(1, abs((x - g.c) / g.a)); return g.h * (1 - u ** g.n) ** (1 / g.n); };
  const xAt = (v, z, s) => { const g = cab(v), u = min(1, abs(z / g.h)); return g.c + s * g.a * (1 - u ** g.n) ** (1 / g.n); };
  // Scheibe mit runden Ecken: fn(u,v) → Punkt
  const pane = (m, v0, v1, H, wid, fn, flip, r = .1) => {
    const vs = [0, .2 * r, .55 * r, r, H * .35, H * .65, H - r, H - .55 * r, H - .2 * r, H].map(q => clamp(q / H, 0, 1));
    const rows = vs.map(q => { const d = min(q, 1 - q) * H, ins = d < r ? r - sqrt(max(0, r * r - (r - d) ** 2)) : 0, v = lerp(v0, v1, q); return Array.from({ length: 13 }, (_, i) => fn(i / 12, v, ins)); });
    b.grid(m, rows, 'glass', flip);
  };
  if (!M.open) {
    const ringAt = (v, s = 1, up = 0) => { const g = cab(v); return Array.from({ length: 49 }, (_, i) => { const a = i / 48 * 2 * PI, c = cos(a), d = sin(a); return [g.c + g.a * s * sign(c) * abs(c) ** (2 / g.n), g.y + up, g.h * s * sign(d) * abs(d) ** (2 / g.n)]; }); };
    const rows = [0, .15, .3, .5, .7, .85, 1].map(v => ringAt(v));
    rows.push(ringAt(1, .975, .022), ringAt(1, .93, .04), ringAt(1, .8, .062), ringAt(1, .55, .08), ringAt(1, .28, .09), ringAt(1, 0, .092));
    b.grid('paint', rows, 'mid', true);
    const o = .014;
    pane('glass', .13, .93, .8, 0, (u, v, ins) => { const g = cab(v), zz = (g.h * .9 - ins) * (u * 2 - 1); return [xAt(v, zz, 1) + o * 1.4, g.y + o, zz]; }, true, .13);
    pane('glass', R.win[0], R.win[1], .7, 0, (u, v, ins) => { const g = cab(v), zz = (g.h * .86 - ins) * (u * 2 - 1); return [xAt(v, zz, -1) - o * 1.4, g.y + o * 1.2, zz]; }, false, .13);
    const cuts = M.doors === 2 ? [xf - 1.72 * ml, xr + .12] : [xr + .5];
    const ext = cab(.55).k, edges = [99, ...cuts.filter(c => c - ext > .42), -99];
    for (let i = 0; i + 1 < edges.length; i++) for (const s of [1, -1])
      pane('glass', .17, .9, .72, 0, (u, v, ins) => {
        const g = cab(v), m = .2 + (M.n < 3 ? .12 : 0), a0 = min(g.f - m, edges[i] - .045) - ins, b0 = max(g.k + m, edges[i + 1] + .045) + ins, a = a0, bb = min(a0, b0), x = lerp(a, bb, u);
        return [x, g.y + o * .4, s * (zAt(v, x) + o)];
      }, s > 0, .08);
  } else {
    // Roadster: Windschutzscheibe mit Rahmen, Sitze, Lenkrad, Bügel
    const g0 = cab(0), g1 = cab(1), fr = (v, z) => [xAt(v, z, 1), cab(v).y, z];
    pane('clear', .05, .95, .7, 0, (u, v, ins) => fr(v, (cab(v).h * .93 - ins) * (u * 2 - 1)), false, .06);
    const tube = (a, c, r) => { const d = new THREE.Vector3(...c).sub(new THREE.Vector3(...a)), g = cyl(r, r, d.length(), 10); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); b.add('trim', g, (a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2); };
    for (const s of [1, -1]) tube(fr(0, s * g0.h * .94), fr(1, s * g1.h * .94), .035);
    for (let i = 0; i < 8; i++) tube(fr(1, g1.h * .94 * (i / 4 - 1)), fr(1, g1.h * .94 * ((i + 1) / 4 - 1)), .035);
    const sx = xr + .62;
    for (const s of [1, -1]) {
      b.add('seat', rbox(.62, .2, .62, .08), sx + .22, .84, s * .52 * mw); b.add('seat', rbox(.2, .78, .62, .12), sx - .1, 1.2, s * .52 * mw, 0, 0, .16);
      const hoop = new THREE.TorusGeometry(.27, .045, 8, 20, PI); b.add('chrome', hoop, xr + .16, 1.42, s * .52 * mw, 0, PI / 2, 0);
    }
    b.add('black', new THREE.TorusGeometry(.2, .03, 8, 22), xf - .98, 1.28, .52 * mw, 0, PI / 2, .35);
    b.add('black', rbox(.3, .22, 2.1 * mw, .08), xf - .78, 1.22, 0);
  }

  // Oberfläche von vorn/hinten bzw. oben abtasten, damit Anbauteile immer aufliegen
  const pick = b.tris.filter(t => t.m === 'paint');
  const T = pick.map(t => t.p);
  function castX(y, z, s) {
    let best = null; const lim = s > 0 ? xf : -xr;
    for (const [a, c, d] of T) {
      if (a[0] * s < lim * .6 && c[0] * s < lim * .6) continue;
      const D = (c[1] - d[1]) * (a[2] - d[2]) + (d[2] - c[2]) * (a[1] - d[1]); if (abs(D) < 1e-9) continue;
      const u = ((c[1] - d[1]) * (z - d[2]) + (d[2] - c[2]) * (y - d[1])) / D, v = ((d[1] - a[1]) * (z - d[2]) + (a[2] - d[2]) * (y - d[1])) / D;
      if (u < -.001 || v < -.001 || u + v > 1.001) continue;
      const x = u * a[0] + v * c[0] + (1 - u - v) * d[0]; if (best === null || x * s > best * s) best = x;
    }
    return best;
  }
  function castY(x, z) {
    let best = null;
    for (const [a, c, d] of T) {
      const D = (c[0] - d[0]) * (a[2] - d[2]) + (d[2] - c[2]) * (a[0] - d[0]); if (abs(D) < 1e-9) continue;
      const u = ((c[0] - d[0]) * (z - d[2]) + (d[2] - c[2]) * (x - d[0])) / D, v = ((d[0] - a[0]) * (z - d[2]) + (a[2] - d[2]) * (x - d[0])) / D;
      if (u < -.001 || v < -.001 || u + v > 1.001) continue;
      const y = u * a[1] + v * c[1] + (1 - u - v) * d[1]; if (best === null || y > best) best = y;
    }
    return best;
  }
  const endX = s => s > 0 ? xf + Lf : xr - Lr;
  const faceX = (y, z, s) => castX(y, z, s) ?? endX(s) + bowX(endX(s), z) - s * .06;
  // Höhen der Anbauteile wandern mit, wenn Front oder Heck höher gezogen werden
  const lift = (y, s) => { const k = s > 0 ? F : R, h = s > 0 ? fh : rh, low = k.st.at(-1)[2]; return y < low ? y : low + (y - low) * h; };

  const lay = new Builder();
  const decal = (d, s, tag) => {
    const wide = (s > 0 ? fw : rw) * mw, y0 = lift(d.y[0], s), y1 = lift(d.y[1], s), H = y1 - y0, r = min(d.r ?? .05, H / 2 - .002);
    for (const t of d.twin ? [1, -1] : [1]) {
      let z0 = d.z[0] * wide, z1 = d.z[1] * wide; if (t < 0) [z0, z1] = [-z1, -z0];
      const vs = [0, .2 * r, .55 * r, r, H / 2, H - r, H - .55 * r, H - .2 * r, H];
      const rows = vs.map(h => { const q = min(h, H - h), ins = q < r ? r - sqrt(max(0, r * r - (r - q) ** 2)) : 0; return Array.from({ length: 17 }, (_, i) => { const z = lerp(z0 + ins, z1 - ins, i / 16); return [faceX(y0 + h, z, s) + s * .016, y0 + h, z]; }); });
      lay.grid(d.m, rows, tag, s > 0);
      if (d.m === 'grille') for (let i = 1; i < 4 && H > .2; i++) { const y = y0 + H * i / 4; bar({ y, z: z1 - .06, h: .02, out: .03, m: 'chrome', abs: 1 }, s, tag); }
    }
  };
  // Leiste, die der Rundung von Nase oder Heck folgt (Stoßstange, Splitter)
  const bar = (d, s, tag) => {
    const y = d.abs ? d.y : lift(d.y, s), Z = d.abs ? d.z : d.z * (s > 0 ? fw : rw) * mw, n = 18, rows = [];
    for (let i = 0; i <= n; i++) { const z = Z * (i / n * 2 - 1), x = faceX(max(y, sec(endX(s)).sill + .03), z * .985, s), o = d.out * (1 - .5 * abs(z / Z) ** 10); rows.push([[x - s * .12, y - d.h / 2, z], [x + s * o * .8, y - d.h / 2, z], [x + s * o, y - d.h / 4, z], [x + s * o, y + d.h / 4, z], [x + s * o * .8, y + d.h / 2, z], [x - s * .12, y + d.h / 2, z]]); }
    lay.grid(d.m, rows, tag, s < 0);
    for (const [r, f] of [[rows[0], s > 0], [rows[n], s < 0]]) for (let k = 1; k + 1 < r.length; k++) f ? lay.tri(d.m, r[0], r[k], r[k + 1], tag) : lay.tri(d.m, r[0], r[k + 1], r[k], tag);
  };
  F.decals.forEach(d => decal(d, 1, 'front')); F.bars.forEach(d => bar(d, 1, 'front'));
  R.decals.forEach(d => decal(d, -1, 'rear')); R.bars.forEach(d => bar(d, -1, 'rear'));

  // Türfugen und Griffe
  const sideP = (x, q, o) => { const r = ring(x), i = min(r.length - 1, Math.floor(q)), a = r[i], c = r[min(i + 1, r.length - 1)], u = q - i; return [x, lerp(a[1], c[1], u), lerp(a[2], c[2], u) + o]; };
  const seams = M.doors === 2 ? [xf - .28, xf - 1.72 * ml, xr + .12] : [xf - .3, xr + .36];
  for (const s of [1, -1]) {
    const f = s > 0 ? p => p : flipZ;
    seams.forEach((x, i) => { if (arch(x) > sec(x).sill) return; const qs = [4, 4.5, 5, 5.5, 6, 6.6, 7]; lay.grid('seam', qs.map(q => [f(sideP(x - .011, q, .005)), f(sideP(x + .011, q, .005))]), 'mid', s > 0); if (i) lay.add('trim', rbox(.26, .055, .05, .02), x + .24, 1.13, s * (sideP(x + .24, 5.6, 0)[2] + .015)); });
    // Außenspiegel
    const mz = M.open ? zb : zAt(.2, gx0 - .42); lay.add('mirror', rbox(.16, .17, .27, .07), gx0 - .38, 1.55, s * (mz + .2)); lay.add('black', box(.06, .05, .2), gx0 - .38, 1.48, s * (mz + .06));
  }
  if (F.scoop) { const x = xf + Lf * .42, y = castY(x, 0) ?? TOP; lay.add('paintSolid', rbox(1.05, .2, .78, .09), x, y + .05, 0, 0, 0, -.03); lay.add('black', rbox(.05, .11, .6, .04), x + .52, y + .055, 0); }
  if (F.vents) for (const s of [1, -1]) for (let i = 0; i < 3; i++) { const x = xf + Lf * (.3 + i * .055), y = castY(x, s * .55); if (y) lay.add('black', rbox(.05, .03, .5, .012), x, y + .004, s * .56, 0, 0, -.05); }
  if (F.bull) { const x = faceX(1, 0, 1) + .26; for (const s of [1, -1]) lay.add('black', cyl(.045, .045, .86, 10), x, 1.0, s * .5); lay.add('black', cyl(.045, .045, 1.5, 10), x, 1.42, 0, PI / 2); lay.add('black', cyl(.035, .035, 1.2, 10), x, 1.12, 0, PI / 2); }
  if (R.diffuser) { const x = endX(-1); for (let i = -3; i <= 3; i++) lay.add('black', box(.5, .26, .035), x + .16, .56, i * .3 * mw); lay.add('black', box(.7, .04, 2.6 * mw), x + .22, .46, 0, 0, 0, -.18); }

  return { b, lay, F, M, R, xf, xr, Lf, Lr, axF, axR, rF, rR, ride, shift, sec, ring, faceX, castY, lift, endX, cab, wideF: fw * mw, wideR: rw * mw, roofY: M.open ? 0 : yr, front: xf + Lf, back: xr - Lr, yr, gx1 };
}

// ---------- Paketteile: Form aus der Bausteinliste ----------
function bricks(b, kind, item, half = 1.5) {
  const form = {
    box: t => rbox(...t.s, t.rund ?? .03),
    zyl: t => { const g = cyl(t.r, t.r, t.l, 24); if (t.achse === 'x') g.rotateZ(PI / 2); if (t.achse === 'z') g.rotateX(PI / 2); return g; },
    kuppel: t => new THREE.SphereGeometry(t.r, 22, 10, 0, 2 * PI, 0, PI / 2).scale(1, t.tief / t.r, 1).rotateZ(kind === 'head' ? -PI / 2 : PI / 2),
    ring: t => { const g = new THREE.TorusGeometry(t.r, t.dick, 8, 28); if (t.achse === 'x') g.rotateY(PI / 2); if (t.achse === 'y') g.rotateX(PI / 2); return g; },
    dreh: t => new THREE.LatheGeometry(t.pts.map(q => new THREE.Vector2(...q)), 40).rotateX(PI / 2),
  };
  for (const t of item.teile) {
    let [x, y, z] = t.p || [0, 0, 0]; const [rx, ry, rz] = t.rot || [0, 0, 0];
    if (kind === 'spoiler' && abs(z) > 1.2) z *= half / 1.5; // Endplatten wandern mit der Autobreite
    if (t.f === 'fluegel') wing(b, t.m, t.tiefe, t.dick, half * t.breit, y, x, rz);
    else if (t.f === 'speichen') spokes(b, t.m, t.n, t.w0, t.w1, t.r0, t.r1, t.z, t.th, t.off);
    else if (t.kreis) for (let i = 0; i < t.kreis.n; i++) { const a = i / t.kreis.n * 2 * PI; b.add(t.m, form[t.f](t), x + cos(a) * t.kreis.r, y + sin(a) * t.kreis.r, z, rx, ry, rz); }
    else { b.add(t.m, form[t.f](t), x, y, z, rx, ry, rz); if (t.beide) b.add(t.m, form[t.f](t), x, y, -z, -rx, -ry, rz); }
  }
  return b;
}
function spokes(b, m, n, w0, w1, r0, r1, z, th, off = 0) {
  for (let i = 0; i < n; i++) { const s = new THREE.Shape(); s.moveTo(r0, -w0).lineTo(r1, -w1).lineTo(r1, w1).lineTo(r0, w0).closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: true, bevelSize: .012, bevelThickness: .02, bevelSegments: 1 }); g.deleteAttribute('uv'); b.add(m, g, 0, 0, z, 0, 0, off + i / n * 2 * PI); }
}

// ---------- Anbauteile (Blick nach +x, Rückseite steckt im Blech) ----------
export function headlight(id, S) {
  if (extra('head', id)) return bricks(new Builder(), 'head', extra('head', id));
  const b = new Builder(), round = (r, y, z, x = 0) => { b.add('chrome', cyl(r, r, .3, 26), x - .1, y, z, 0, 0, PI / 2); b.add('lamp', new THREE.SphereGeometry(r * .84, 22, 10, 0, 2 * PI, 0, PI / 2).scale(1, .42, 1), x + .045, y, z, 0, 0, -PI / 2); };
  if (id === 'rund') round(.24, 0, 0);
  if (id === 'doppel') { round(.17, 0, .19); round(.17, 0, -.21); }
  if (id === 'eckig') { b.add('chrome', rbox(.3, .32, .58, .05), -.1, 0, 0); b.add('lamp', rbox(.05, .24, .5, .04), .06, 0, 0); }
  if (id === 'mandel') { b.add('black', rbox(.34, .24, .66, .11), -.1, .02, 0, .22, -.3); b.add('lamp', rbox(.05, .13, .54, .06), .075, .02, 0, .22, -.3); }
  if (id === 'led') { b.add('black', rbox(.3, .15, .72, .05), -.09, .02, 0, .1, -.22); b.add('lamp', rbox(.05, .045, .66, .02), .07, .05, 0, .1, -.22); for (let i = 0; i < 3; i++) b.add('lamp', rbox(.05, .045, .1, .02), .065, -.02, -.2 + i * .17, .1, -.22); }
  if (id === 'klapp') { b.add('paintSolid', rbox(.46, .34, .56, .05), -.22, .3, 0); b.add('black', rbox(.05, .28, .5, .04), .0, .3, 0); b.add('lamp', rbox(.05, .2, .42, .03), .02, .3, 0); }
  if (id === 'rallye') { round(.19, .02, .1); b.add('black', cyl(.2, .2, .2, 24), .16, -.24, -.38, 0, 0, PI / 2); b.add('lampY', cyl(.17, .17, .04, 24), .27, -.24, -.38, 0, 0, PI / 2); b.add('black', cyl(.2, .2, .2, 24), .16, -.24, -.82, 0, 0, PI / 2); b.add('lampY', cyl(.17, .17, .04, 24), .27, -.24, -.82, 0, 0, PI / 2); }
  return b;
}
export function taillight(id, S) {
  if (extra('tail', id)) return bricks(new Builder(), 'tail', extra('tail', id));
  const b = new Builder(), rnd = (r, y, z) => { b.add('chrome', cyl(r, r, .24, 24), .08, y, z, 0, 0, PI / 2); b.add('red', new THREE.SphereGeometry(r * .82, 20, 8, 0, 2 * PI, 0, PI / 2).scale(1, .35, 1), -.035, y, z, 0, 0, PI / 2); };
  if (id === 'rund') { rnd(.16, 0, .14); rnd(.16, 0, -.24); }
  if (id === 'block') { b.add('red', rbox(.24, .24, .62, .05), .07, 0, 0); b.add('amber', rbox(.24, .24, .14, .03), .065, 0, .24); }
  if (id === 'band') { b.add('black', rbox(.2, .17, .9, .05), .06, 0, -.12); b.add('red', rbox(.05, .06, .84, .025), -.045, .01, -.12); }
  if (id === 'hoch') { b.add('red', rbox(.24, .42, .2, .05), .07, .0, .1); b.add('lamp', rbox(.24, .1, .16, .03), .062, -.12, .1); }
  if (id === 'drei') for (let i = 0; i < 3; i++) b.add('red', rbox(.24, .28, .16, .03), .07, 0, .2 - i * .21);
  return b;
}
// Lichtband quer über das Heck gehört zu „Lichtband"
export function exhaust(id) {
  if (extra('exhaust', id)) return bricks(new Builder(), 'exhaust', extra('exhaust', id));
  const b = new Builder(), pipe = (r, x, y, z, L = .5) => { b.add('chrome', cyl(r, r, L, 20, true), x + L / 2 - .12, y, z, 0, 0, PI / 2); b.add('chrome', new THREE.TorusGeometry(r, r * .13, 8, 24), x - .12, y, z, 0, PI / 2); b.add('black', cyl(r * .9, r * .9, .04, 20), x + .02, y, z, 0, 0, PI / 2); };
  if (id === 'doppel') pipe(.13, 0, 0, 0);
  if (id === 'einzel') pipe(.19, 0, 0, 0, .6);
  if (id === 'vier') { pipe(.11, 0, 0, .14); pipe(.11, 0, 0, -.14); }
  if (id === 'mitte') { pipe(.15, 0, 0, .18); pipe(.15, 0, 0, -.18); }
  if (id === 'seite') { b.add('chrome', cyl(.1, .1, 1.5, 16), 0, 0, 0, 0, 0, PI / 2); b.add('chrome', cyl(.1, .1, .4, 16), .85, .07, -.1, 0, .5, PI / 2 + .2); b.add('black', cyl(.085, .085, .04, 16), -.745, 0, 0, 0, 0, PI / 2); for (let i = 0; i < 4; i++) b.add('trim', cyl(.112, .112, .05, 16), -.45 + i * .3, 0, 0, 0, 0, PI / 2); }
  if (id === 'hoch') { b.add('chrome', cyl(.1, .1, 1.35, 16), 0, .4, 0); b.add('chrome', cyl(.1, .1, .3, 16), -.07, 1.16, 0, 0, 0, .55); b.add('black', cyl(.08, .08, .03, 14), -.15, 1.285, 0, 0, 0, .55); b.add('trim', cyl(.13, .13, .5, 16), 0, .5, 0); }
  return b;
}
// Flügelprofil quer zur Fahrtrichtung
function wing(b, m, chord, th, half, y, x, tilt) {
  const s = new THREE.Shape(); s.moveTo(chord / 2, 0).quadraticCurveTo(chord * .3, th, -chord * .1, th * .75).lineTo(-chord / 2, 0).lineTo(-chord * .1, -th * .2).quadraticCurveTo(chord * .35, -th * .5, chord / 2, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: half * 2, bevelEnabled: false, curveSegments: 8 }); g.translate(0, 0, -half); g.deleteAttribute('uv'); b.add(m, g, x, y, 0, 0, 0, tilt);
}
export function spoiler(id, half) {
  if (extra('spoiler', id)) return bricks(new Builder(), 'spoiler', extra('spoiler', id), half);
  const b = new Builder();
  if (id === 'lippe') wing(b, 'paintSolid', .46, .1, half * .9, .04, .02, .22);
  if (id === 'buerzel') { wing(b, 'paintSolid', .72, .2, half * .86, .04, .06, .36); }
  if (id === 'fluegel') { wing(b, 'paintSolid', .52, .1, half * .96, .44, -.04, .12); for (const s of [1, -1]) b.add('paintSolid', rbox(.34, .5, .09, .03), .0, .19, s * half * .72); }
  if (id === 'gt') { wing(b, 'black', .6, .11, half * 1.08, .82, -.2, .16); for (const s of [1, -1]) { b.add('trim', box(.14, .84, .05), .0, .38, s * .5, 0, 0, .18); b.add('paintSolid', rbox(.72, .34, .05, .02).rotateY(0), -.2, .84, s * half * 1.09); } }
  if (id === 'dach') { wing(b, 'paintSolid', .62, .13, half * .92, .02, -.12, .1); }
  return b;
}
// Verbreiterung rund um den Radausschnitt. r: Radius Ausschnitt, z(x,y): Blechkante
export function fender(id, r, zIn, sillY, cy, topAt) {
  const b = new Builder(), f = by(FENDERS, id), prof = {
    lippe: [[0, .05], [.05, .05], [.08, 0]], rund: [[0, .1], [.03, .16], [.12, .15], [.22, .08], [.3, 0]],
    breit: [[0, .3], [.09, .3], [.17, .2], [.24, 0]], niet: [[0, .22], [.05, .22], [.09, .05], [.24, .035], [.25, 0]], offroad: [[0, .2], [.13, .2], [.16, .16], [.19, 0]],
  }[id] || f.profil;
  if (!prof) return b;
  const m = f.m || (id === 'niet' || id === 'offroad' ? 'plastic' : 'paintSolid'), a0 = Math.asin(clamp((sillY - cy) / r, -.9, .2)), rows = [], n = 26, pt = (a, q) => { const k = id === 'offroad' ? 1 + .1 * abs(sin(2 * a)) ** 2 : 1; const x = cos(a) * (r + q[0]) * k, y = min(sin(a) * (r + q[0]) * k, topAt(x) - cy - .012 + q[1] * .12); return [x, y, zIn(x, y + cy) + q[1]]; };
  for (let i = 0; i <= n; i++) { const a = lerp(a0, PI - a0, i / n); rows.push([[cos(a) * r, sin(a) * r, zIn(cos(a) * r, sin(a) * r + cy) - .3], ...prof.map(q => pt(a, q)), (([x, y, z]) => [x, y, z - .12])(pt(a, prof.at(-1)))]); }
  b.grid(m, rows, 'x', false);
  for (const [row, fl] of [[rows[0], false], [rows[n], true]]) for (let k = 1; k + 1 < row.length; k++) fl ? b.tri(m, row[0], row[k + 1], row[k], 'x') : b.tri(m, row[0], row[k], row[k + 1], 'x');
  if (id === 'niet') for (let i = 0; i < 9; i++) { const a = lerp(a0 + .16, PI - a0 - .16, i / 8), p = pt(a, [.17, .05]); b.add('chrome', cyl(.028, .034, .03, 8), p[0], p[1], p[2], PI / 2); }
  return b;
}

// ---------- Räder: Radius 1, Breite 1, Außenseite +z ----------
export function wheel(id) {
  const b = new Builder(), lathe = (m, pts, n = 40) => { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n); g.rotateX(PI / 2); b.add(m, g); };
  // Reifen
  lathe('rubber', [[.66, -.5], [.86, -.5], [.96, -.44], [1, -.34], [1, -.12], [.985, -.11], [.985, -.07], [1, -.06], [1, .06], [.985, .07], [.985, .11], [1, .12], [1, .34], [.96, .44], [.86, .5], [.68, .5], [.655, .44]]);
  lathe('dark', [[.66, .02], [0, .02]]); lathe('dark', [[0, -.42], [.66, -.5]]);
  const lip = (d, m = 'rim') => lathe(m, [[.7, .5], [.69, .53], [.655, .52], [.63, .45], [.61, d]]);
  const spoke = (n, w0, w1, r0, r1, z, th, m = 'rim', off = 0) => spokes(b, m, n, w0, w1, r0, r1, z, th, off);
  const hub = (r, z, h = .08, m = 'rim') => b.add(m, cyl(r * .85, r, h, 24), 0, 0, z, PI / 2);
  if (extra('wheel', id)) return bricks(b, 'wheel', extra('wheel', id));
  if (id === 'fuenf') { lip(.05); spoke(5, .13, .075, .08, .64, .32, .1); hub(.17, .45); hub(.08, .5, .05, 'chrome'); }
  if (id === 'fein') { lip(.05); spoke(14, .025, .02, .1, .64, .34, .08); hub(.15, .43); hub(.07, .48, .05, 'chrome'); }
  if (id === 'tief') { lathe('chrome', [[.7, .5], [.69, .54], [.65, .53], [.62, .44], [.6, .12], [.44, .06]]); spoke(5, .12, .1, .06, .46, .06, .07); hub(.15, .16); for (let i = 0; i < 10; i++) b.add('trim', cyl(.018, .018, .04, 6), cos(i / 5 * PI) * .52, sin(i / 5 * PI) * .52, .13, PI / 2); }
  if (id === 'aero') { lip(.3); lathe('rim', [[.63, .42], [.5, .47], [.2, .5], [0, .5]]); for (let i = 0; i < 6; i++) { const a = i / 3 * PI, g = rbox(.03, .07, .26, .03); g.rotateY(PI / 2); g.rotateY(0); b.add('dark', new THREE.BoxGeometry(.24, .055, .03), cos(a) * .42, sin(a) * .42, .48, 0, 0, a + .5); } hub(.1, .51, .04, 'chrome'); }
  if (id === 'rallye') { lip(.3); lathe('rim', [[.63, .34], [.34, .4], [.2, .42], [0, .42]]); for (let i = 0; i < 8; i++) { const a = i / 4 * PI; b.add('dark', cyl(.085, .085, .03, 18), cos(a) * .46, sin(a) * .46, .378, PI / 2); } for (let i = 0; i < 4; i++) { const a = i / 2 * PI + .4; b.add('chrome', cyl(.03, .03, .05, 8), cos(a) * .14, sin(a) * .14, .44, PI / 2); } }
  if (id === 'stahl') { lathe('chrome', [[.7, .5], [.69, .54], [.64, .53], [.6, .42], [.56, .4]]); lathe('rim', [[.6, .4], [.44, .38], [.42, .42]]); b.add('chrome', new THREE.SphereGeometry(.42, 28, 10, 0, 2 * PI, 0, PI / 2).scale(1, .42, 1), 0, 0, .38, PI / 2); }
  return b;
}
