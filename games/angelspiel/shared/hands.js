// Angelspiel – Hände der Figur: Handfläche, vier Finger und Daumen als weich verschmolzene Form (Netz wie in torso.js)
// Haltungen: griff (Faust um eine Stange entlang z), locker (hängt neben dem Körper), offen (trägt einen Fisch)
// Lage im Gelenk: Unterarm kommt von oben (+y), Handfläche zeigt zum Körper, Daumen nach vorn (+z). Gebaut wird die linke Hand (Handfläche -x), rechts gespiegelt.
import * as THREE from 'three';
import { cone, net, smin } from './torso.js';

/* je Finger Punkte [x, y, z] und Dicke; Zeigefinger zuerst */
const POSE = {
  griff: { palm: [[0.026, 0.028, 0.004], [0.03, -0.022, 0.0]], pw: 0.036, r: [0.0165, 0.0172, 0.0168, 0.0152], tr: 0.0165,
    f: [0.043, 0.0145, -0.0145, -0.042].map((z, i) => { const q = [1, 1.04, 1, 0.93][i]; return [[0.031, -0.02, z * 0.94], [0.017 * q, -0.05 * q, z], [-0.027 * q, -0.045 * q, z], [-0.043 * q, -0.008, z * 0.97]]; }),
    t: [[0.016, 0.026, 0.034], [-0.018, 0.041, 0.052], [-0.046, 0.017, 0.046]] },
  locker: { palm: [[0.004, 0.022, 0], [0.004, -0.034, 0]], pw: 0.036, r: [0.0138, 0.0146, 0.0141, 0.0126], tr: 0.0155,
    f: [[0.0435, 0.95], [0.0148, 1.1], [-0.0138, 1.02], [-0.0415, 0.8]].map(([z, l], i) => [[0.004, -0.036, z * 0.96], [0.002, -0.036 - 0.036 * l, z * 1.04], [-0.011 - i * 0.003, -0.036 - 0.068 * l, z * 1.05], [-0.029 - i * 0.005, -0.036 - 0.088 * l, z * 1.02]]),
    t: [[-0.004, 0.008, 0.03], [-0.016, -0.02, 0.06], [-0.026, -0.052, 0.064]] },
  offen: { palm: [[0.004, 0.022, 0], [0.004, -0.036, 0]], pw: 0.037, r: [0.0142, 0.015, 0.0145, 0.013], tr: 0.016,
    f: [[0.0445, 0.95], [0.0152, 1.06], [-0.0142, 1], [-0.0425, 0.82]].map(([z, l]) => [[0.006, -0.038, z * 0.95], [0.008, -0.038 - 0.04 * l, z * 1.05], [-0.006, -0.038 - 0.074 * l, z * 1.1], [-0.036, -0.038 - 0.09 * l, z * 1.12]]),
    t: [[-0.002, 0.004, 0.032], [-0.012, -0.012, 0.058], [-0.04, -0.03, 0.064]] }
};

function shape(id) {
  const P = POSE[id], W = [0, 0.052, 0], fd = (x, y, z, q, r) => { let d = 9; for (let i = 0; i < q.length - 1; i++) d = Math.min(d, cone(x, y, z, q[i], q[i + 1], r * (1.04 - i * 0.05), r * (0.99 - i * 0.05))); return d; };
  const palm = (x, y, z) => { // flacher Handteller: Kegel, in der Breite (z) gestreckt
    const k = P.pw / 0.021; let d = cone(x, y, z / k, [P.palm[0][0], P.palm[0][1], 0], [P.palm[1][0], P.palm[1][1], 0], 0.0185, 0.021); d = Math.max(d, Math.abs(z) - 0.0565);
    return smin(d, cone(x, y, z, W, [P.palm[0][0] * 0.6, P.palm[0][1] - 0.004, 0], 0.0385, 0.031), 0.03);
  };
  const d = (x, y, z) => { let f = 9; for (let i = 0; i < 4; i++) f = smin(f, fd(x, y, z, P.f[i], P.r[i]), 0.004); return smin(smin(palm(x, y, z), f, 0.013), fd(x, y, z, P.t, P.tr), 0.014); };
  const grad = (x, y, z, o) => { const e = 0.002; o[0] = d(x + e, y, z) - d(x - e, y, z); o[1] = d(x, y + e, z) - d(x, y - e, z); o[2] = d(x, y, z + e) - d(x, y, z - e); const l = Math.hypot(...o) || 1; o[0] /= l; o[1] /= l; o[2] /= l; return o; };
  return { d, grad, box: [0.085, -0.155, 0.1, 0.115] };
}
const forms = {};
/* side: 1 links, -1 rechts; h: Größe; col: Hautfarbe. Zwischen den Fingern wird es dunkler, damit man sie einzeln sieht */
export function handGeo(id, side, h, col, flat) {
  const S = forms[id] || (forms[id] = shape(id)), { P, N, I } = net(S, flat ? 0.0125 : 0.0082, 'hand-' + id + (flat ? 'k' : '')), c = new THREE.Color(col), p = [], n = [], k = [];
  const tone = i => { const a = i * 3; let o = 0; for (const [q, w] of [[0.012, 0.6], [0.026, 0.4]]) o += w * Math.max(0, Math.min(1, S.d(P[a] + N[a] * q, P[a + 1] + N[a + 1] * q, P[a + 2] + N[a + 2] * q) / q)); return 0.6 + 0.4 * Math.min(1, o * 1.12); };
  const T = tone.cache || new Map(), tt = i => { if (!T.has(i)) T.set(i, tone(i)); return T.get(i); };
  for (let t = 0; t < I.length; t += 3) for (const j of side > 0 ? [0, 1, 2] : [0, 2, 1]) { const i = I[t + j], a = i * 3, f = tt(i) * (0.95 + 0.06 * N[a + 1]); p.push(P[a] * side * h, P[a + 1] * h, P[a + 2] * h); n.push(N[a] * side, N[a + 1], N[a + 2]); k.push(c.r * f, c.g * f * (0.94 + 0.06 * tt(i)), c.b * f * (0.9 + 0.1 * tt(i))); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(k, 3)); if (flat) g.computeVertexNormals(); return g;
}
