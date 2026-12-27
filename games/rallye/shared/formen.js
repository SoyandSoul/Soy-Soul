// Netz-Baukasten: sammelt Dreiecke mit Farbe und Zusatzwerten und macht daraus eine Form mit flachen Flächen
import * as THREE from '../lib/three.module.min.js';
import { zufall } from './strecke.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), C = new THREE.Color();
export class Netz {
  constructor() { this.p = []; this.n = []; this.f = []; this.w = []; this.farbe('#ffffff'); this.wx = 0; this.wy = 1; this.m = null; }
  farbe(h, k = 1) { C.set(h); this.c = [C.r * k, C.g * k, C.b * k]; return this; }
  werte(x, y) { this.wx = x; this.wy = y; return this; }
  lage(m) { this.m = m; return this; }
  /** Dreieck. cs: optional Farbfaktor je Ecke, ws: optional Wiegen je Ecke */
  drei(a, b, c, cs, ws, nn) {
    const q = [a, b, c].map(p => { const v = p.isVector3 ? p.clone() : V(...p); return this.m ? v.applyMatrix4(this.m) : v; }), n = nn ? V(...nn) : q[1].clone().sub(q[0]).cross(q[2].clone().sub(q[0])).normalize();
    for (let i = 0; i < 3; i++) { this.p.push(q[i].x, q[i].y, q[i].z); this.n.push(n.x, n.y, n.z); const k = cs ? cs[i] : 1; this.f.push(this.c[0] * k, this.c[1] * k, this.c[2] * k); this.w.push(ws ? ws[i] : this.wx, this.wy); } return this;
  }
  vier(a, b, c, d, cs, ws) { this.drei(a, b, c, cs && [cs[0], cs[1], cs[2]], ws && [ws[0], ws[1], ws[2]]); return this.drei(a, c, d, cs && [cs[0], cs[2], cs[3]], ws && [ws[0], ws[2], ws[3]]); }
  quader(x, y, z, bx, by, bz, ry = 0, rx = 0, rz = 0) { const M = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(1, 1, 1)), a = bx / 2, b = by / 2, c = bz / 2, E = [[-a, -b, -c], [a, -b, -c], [a, b, -c], [-a, b, -c], [-a, -b, c], [a, -b, c], [a, b, c], [-a, b, c]].map(p => V(...p).applyMatrix4(M)); for (const [i, j, k, l] of [[1, 0, 3, 2], [4, 5, 6, 7], [0, 4, 7, 3], [5, 1, 2, 6], [3, 7, 6, 2], [0, 1, 5, 4]]) this.vier(E[i], E[j], E[k], E[l]); return this; }
  /** Rohr von a nach b */
  rohr(a, b, r1, r2, n = 6, deckel = true, dreh = 0) { const A = V(...a), B = V(...b), d = B.clone().sub(A).normalize(), u = (Math.abs(d.y) < .9 ? V(0, 1, 0) : V(1, 0, 0)).cross(d).normalize(), w = d.clone().cross(u), P = (o, r, i) => { const t = i / n * 6.28319 + dreh; return o.clone().addScaledVector(u, Math.cos(t) * r).addScaledVector(w, Math.sin(t) * r); }; for (let i = 0; i < n; i++) { const a1 = P(A, r1, i), a2 = P(A, r1, i + 1), b1 = P(B, r2, i), b2 = P(B, r2, i + 1); if (r2 > .001) this.vier(a1, a2, b2, b1); else this.drei(a1, a2, B); if (deckel) { this.drei(B, b1, b2); this.drei(A, a2, a1); } } return this; }
  /** Klumpen: verbeultes Zwanzig- oder Achtzigflach. schatten: unten dunkler */
  klumpen(x, y, z, r, { sy = 1, fein = 0, beule = .18, saat = 1, unten = .55, w = 0, oben } = {}) { const g = new THREE.IcosahedronGeometry(1, fein), P = g.attributes.position, R = new Map(), z2 = zufall(saat), k = i => [P.getX(i), P.getY(i), P.getZ(i)].map(v => v.toFixed(2)).join(), Q = i => { const s = k(i); if (!R.has(s)) R.set(s, 1 + (z2() - .5) * 2 * beule); const f = R.get(s) * r; return V(x + P.getX(i) * f, y + P.getY(i) * f * sy, z + P.getZ(i) * f); }; const alt = this.c; for (let i = 0; i < P.count; i += 3) { const a = Q(i), b = Q(i + 1), c = Q(i + 2), h = v => unten + (1 - unten) * Math.min(1, Math.max(0, ((v.y - y) / (r * sy) + 1) / 2 * 1.15)); if (oben) { const ny = b.clone().sub(a).cross(c.clone().sub(a)).normalize().y; this.c = ny > .45 ? oben : alt; } this.drei(a, b, c, [h(a), h(b), h(c)], w ? [w, w, w] : null); } this.c = alt; return this; }
  get zahl() { return this.p.length / 9; }
  geo() { const g = new THREE.BufferGeometry(), A = (n, a, k) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), k)); A('position', this.p, 3); A('normal', this.n, 3); A('aF', this.f, 3); A('aW', this.w, 2); g.computeBoundingSphere(); return g; }
}

// ---------- Pflanzen (Größe in Metern bei Maßstab 1) ----------
const lin = h => { C.set(h); return [C.r, C.g, C.b]; };
function fichte({ h = 13, r = 2.5, lagen = 7, zacken = 8, saat = 1, schlank = 1, hoch = .21 }) {
  const N = new Netz(), R = zufall(saat); N.farbe('#5d4030').rohr([0, -.5, 0], [0, h * .34, 0], .24, .15, 5, false);
  for (let l = 0; l < lagen; l++) {
    const t = l / (lagen - 1), y = h * (.13 + .72 * Math.pow(t, .92)), rad = r * schlank * Math.pow(1 - t * .88, .95) * (.9 + R() * .2), top = y + h * (hoch - .05 * t), dr = R() * 6.28, zx = (R() - .5) * .22, zz = (R() - .5) * .22, W = [.012 * t, .012 * t + .006, .012 * t + .006]; const n = zacken * 2, P = []; for (let i = 0; i < n; i++) { const a = dr + i / n * 6.28319, k = i & 1 ? .64 : .92 + R() * .22; P.push(V(zx + Math.cos(a) * rad * k, y - (i & 1 ? -.10 : .42 + R() * .3) * rad * .32, zz + Math.sin(a) * rad * k)); }
    N.farbe(l % 2 ? '#3f6a42' : '#386140'); const S = V(zx, top, zz), hell = .82 + t * .4; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; N.drei(a, S, b, [i & 1 ? .8 * hell : 1.25 * hell, .5, i & 1 ? 1.25 * hell : .8 * hell], W); }
    if (l < 3) { N.farbe('#16302a'); for (let i = 0; i < n; i += 2) N.drei(P[i], P[(i + 2) % n], V(zx, y + .35, zz), [.7, .7, .4], W); }
  }
  return N;
}
const FORMEN = {
  fichte: () => fichte({ saat: 3 }), fichte2: () => fichte({ saat: 11, h: 15, r: 2.15, lagen: 8, zacken: 7 }),
  fichteFern: () => fichte({ saat: 3, lagen: 4, zacken: 3, r: 2.4, hoch: .36 }), fichte2Fern: () => fichte({ saat: 11, h: 15, r: 2.1, lagen: 4, zacken: 3, hoch: .36 }),
  birke(fern) {
    const N = new Netz(), P = [[0, -.4, 0], [.12, 2.2, .05], [.34, 4.6, .02], [.3, 7.2, .2], [.5, 9.2, .1]], r = [.17, .145, .115, .08, .03]; for (let i = 0; i < 4; i++) { N.farbe(i % 2 ? '#e9e4d6' : '#d8d2c2'); N.rohr(P[i], P[i + 1], r[i], r[i + 1], fern ? 3 : 5, false); if (!fern) for (let k = 0; k < 3; k++) { const y = P[i][1] + 2 * (k + .4) / 3, x = P[i][0] + (P[i + 1][0] - P[i][0]) * (k + .4) / 3; N.farbe('#2d2a2a').quader(x + (k % 2 ? .05 : -.06), y, P[i][2] + r[i] * .82 * (k % 2 ? 1 : -1), .13, .07, .05); } }
    const K = [[.3, 5.6, .9, 1.35], [-.75, 6.4, -.2, 1.35], [1.25, 6.9, -.3, 1.25], [.25, 8.1, .3, 1.55], [.5, 9.7, .05, 1.1]]; if (!fern) { N.farbe('#cfc8b8'); for (const k of K.slice(0, 3)) N.rohr([.25, k[1] - 1.6, .05], [k[0], k[1], k[2]], .05, .02, 3, false); } K.forEach((k, i) => { N.farbe(['#7f9a3c', '#93a53f', '#86a043', '#a5ad48', '#b5b552'][i]).klumpen(k[0], k[1], k[2], k[3] * (fern ? 1.08 : 1), { sy: 1.02, fein: fern ? 0 : 1, beule: .2, saat: i + 5, unten: .5, w: .02 }); }); return N;
  },
  stein() { const N = new Netz(); N.farbe('#8b8a86').klumpen(0, .22, 0, .78, { sy: .72, beule: .24, saat: 4, unten: .6, oben: lin('#77864d') }); return N; },
  gras() { const N = new Netz(), R = zufall(8); for (let i = 0; i < 11; i++) { const a = R() * 6.28, d = R() * .42, x = Math.cos(a) * d, z = Math.sin(a) * d, h = .38 + R() * .5, w = .035 + R() * .03, b = R() * 6.28, kx = Math.cos(b) * h * .34, kz = Math.sin(b) * h * .34, cx = Math.cos(a + 1.57) * w, cz = Math.sin(a + 1.57) * w; N.farbe(['#7c9a3a', '#91a844', '#6a8c38', '#a9ae52'][i & 3]); N.drei([x - cx, -.05, z - cz], [x + cx, -.05, z + cz], [x + kx, h, z + kz], [.5, .5, 1.25], [0, 0, .06]); } return N; },
  farn() { const N = new Netz(), R = zufall(9); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28 + R() * .4, c = Math.cos(a), s = Math.sin(a), q = .17, P = (d, y, w) => [c * d - s * w, y, s * d + c * w]; N.farbe(i & 1 ? '#5f8f3e' : '#4f8038'); N.drei(P(0, 0, 0), P(.45, .52, q), P(.45, .52, -q), [.45, 1, 1], [0, .02, .02]); N.drei(P(.45, .52, -q), P(.45, .52, q), P(1.0, .34, 0), [1, 1, 1.2], [.02, .02, .04]); } return N; },
  busch() { const N = new Netz(); N.farbe('#4d7238').klumpen(0, .3, 0, .55, { sy: .8, saat: 3, w: .008 }); N.farbe('#5e823c').klumpen(.5, .22, .2, .4, { sy: .8, saat: 4, w: .008 }); N.farbe('#456a38').klumpen(-.38, .2, .34, .38, { saat: 6, w: .008 }); return N; },
  blume() { const N = new Netz(), R = zufall(5); for (let i = 0; i < 5; i++) { const x = (R() - .5) * .9, z = (R() - .5) * .9, h = .5 + R() * .45; N.farbe('#5f8638').drei([x - .03, 0, z], [x + .03, 0, z], [x, h, z], [.6, .6, 1], [0, 0, .04]); N.farbe(['#8a4fb0', '#b0569a', '#6a55b8', '#c96aa0', '#8a4fb0'][i]); const w = [.03, .03, .05]; for (let k = 0; k < 4; k++) { const a = k * 1.571, b = a + 1.571, r = .075; N.drei([x + Math.cos(b) * r, h * .55, z + Math.sin(b) * r], [x + Math.cos(a) * r, h * .55, z + Math.sin(a) * r], [x, h * 1.25, z], [.85, .85, 1.3], w); } for (let k = 0; k < 2; k++) { const a = R() * 6.28; N.farbe('#6f9640').drei([x, .04, z], [x + Math.cos(a) * .24, .2, z + Math.sin(a) * .24], [x + Math.cos(a + .6) * .24, .2, z + Math.sin(a + .6) * .24], [.6, 1, 1], [0, .02, .02]); } } return N; },
  stamm() { const N = new Netz(); N.farbe('#6b4b36').rohr([-2.6, .24, 0], [2.4, .3, .3], .27, .22, 7); N.farbe('#d9b98a').rohr([2.4, .3, .3], [2.42, .3, .3], .2, .2, 7); N.farbe('#6b4b36').rohr([-.6, .3, .1], [-.9, .95, .5], .07, .03, 4); N.farbe('#6f8a45').klumpen(-1.3, .42, .02, .33, { sy: .4, saat: 2 }); return N; },
  schilf() { const N = new Netz(), R = zufall(4); for (let i = 0; i < 9; i++) { const x = (R() - .5) * 1.1, z = (R() - .5) * 1.1, h = 1.1 + R() * .8, b = R() * 6.28; N.farbe(i & 1 ? '#a0a45a' : '#86954a').drei([x - .03, 0, z], [x + .03, 0, z], [x + Math.cos(b) * .25, h, z + Math.sin(b) * .25], [.5, .5, 1.1], [0, 0, .09]); if (i % 3 === 0) N.farbe('#6b4328').rohr([x, h * .7, z], [x, h * .7 + .22, z], .035, .035, 4); } return N; },
};
export const pflanzenGeo = id => (id.endsWith('Fern') && id !== 'birkeFern' ? FORMEN[id]() : id === 'birkeFern' ? FORMEN.birke(true) : FORMEN[id]()).geo();
