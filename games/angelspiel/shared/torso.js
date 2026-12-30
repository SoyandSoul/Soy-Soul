// Angelspiel – Oberkörper der Figur: Brust, Schultern und Ärmel sind EINE Haut, die sich mit den Armen biegt (vorher einzelne Teile nebeneinander)
// Form: weich verschmolzene Grundkörper (Abstandsfunktion), daraus ein Netz. Gebaut wird mit leicht abgespreizten Armen, danach folgt jeder Punkt Rumpf, Oberarm oder Unterarm.
import * as THREE from 'three';

const { hypot, abs, min, max, sin, cos, sqrt, atan2, PI } = Math, cl = (v, a, b) => max(a, min(b, v)), ss = (a, b, x) => { const k = cl((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
export const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
/* Kegel mit runden Enden von a nach b */
export const cone = (x, y, z, a, b, ra, rb) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], t = cl((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz), 0, 1); return hypot(px - dx * t, py - dy * t, pz - dz * t) - (ra + (rb - ra) * t); };

export const SPREAD = 0.72; // Spreizung der Arme beim Bauen (Bogenmaß)

/* F: Körperform, bw: Statur, long: langer Ärmel bis zum Handgelenk. Liefert Abstand d(x,y,z), Anteile und Maße */
export function upperShape(F, bw, long) {
  const [tx, ty, tz] = F.T, r = F.arm * (0.6 + bw * 0.4), sx = F.sh * bw, sy = F.shY * ty, W = 0.172 * bw * tx, H = 0.4 * ty, D = 0.113 * tz, R = [0.079 * r, 0.07 * r, 0.0665 * r, 0.062 * r];
  const S = [sx, sy, 0], dir = [sin(SPREAD), -cos(SPREAD), 0], E = [sx + dir[0] * F.u, sy + dir[1] * F.u, 0], le = F.f * (long ? 0.76 : 0.3) - R[3] * 0.9, G = [E[0] + dir[0] * le, E[1] + dir[1] * le, 0], neck = [0, 0.345 * ty, -0.004], in_ = [sx * 0.8, sy + 0.012, -0.004];
  const chest = (x, y, z) => { // unten schmaler, auf Brusthöhe am breitesten, vorn etwas gewölbt
    const k = cl(y / H, 0, 1), hx = W * (0.98 + 0.2 * ss(0.1, 0.8, k)), hz = D * (0.97 + 0.12 * sin(PI * cl(k * 1.05, 0, 1))), c = 0.075, qx = abs(x) - hx + c, qy = abs(y - H * 0.47) - H * 0.47 + c, qz = abs(z) - hz + c;
    const q = hypot(max(qx, 0), max(qy, 0), max(qz, 0)) + min(max(qx, qy, qz), 0) - c; return F.belly ? smin(q, hypot(x * 0.8, y - 0.16 * ty, z - 0.04 * tz) - 0.165, 0.07) : q;
  };
  const trunk = (x, y, z) => smin(chest(x, y, z), cone(x, y, z * 0.94, neck, in_, 0.088, R[0] * 0.86), 0.09); // Nacken fällt zur Schulter ab
  const arm = (x, y, z) => min(smin(hypot(x - S[0], (y - S[1]) * 1.02, z * 0.97) - R[0] * 1.03, cone(x, y, z, S, E, R[0], R[2]), 0.03), cone(x, y, z, E, G, R[2], R[3]));
  const d = (x, y, z) => { x = abs(x); return smin(trunk(x, y, z), arm(x, y, z), 0.085); };
  const grad = (x, y, z, o) => { const e = 0.004; o[0] = d(x + e, y, z) - d(x - e, y, z); o[1] = d(x, y + e, z) - d(x, y - e, z); o[2] = d(x, y, z + e) - d(x, y, z - e); const l = hypot(...o) || 1; o[0] /= l; o[1] /= l; o[2] /= l; return o; };
  /* Anteile [Oberarm, Unterarm]: weicher Übergang an Achsel, Schulterdach und Ellbogen */
  const weights = (x, y, z) => { x = abs(x); const a = ss(-0.06, 0.075, trunk(x, y, z) - arm(x, y, z)), t = (x - S[0]) * dir[0] + (y - S[1]) * dir[1]; return [a, a * ss(F.u - 0.055, F.u + 0.055, t)]; };
  const along = (x, y) => (abs(x) - S[0]) * dir[0] + (y - S[1]) * dir[1];
  /* Strahl von innen nach außen bis zur Oberfläche */
  const hit = (x, y, z, dx, dy, dz) => { let t = 0; for (let i = 0; i < 40; i++) { const q = d(x + dx * t, y + dy * t, z + dz * t); if (q > -0.0008) break; t -= q * 0.9; } return t; };
  const armD = (x, y, z) => { x = abs(x); return arm(x, y, z) - trunk(x, y, z); }; // > 0: gehört zum Rumpf
  return { d, armD, grad, weights, along, hit, dir, S, E, W, H, D, R, r, ty, tz, tx, box: [G[0] + R[3] + 0.04, -0.03, max(H, sy + R[0] * 1.1, neck[1] + 0.09) + 0.04, D * 1.15 + 0.05] };
}

const cache = new Map();
/* Netz aus der Form (Surface Nets): Punkte P, Normalen N, Dreiecke I */
export function net(sh, h, key) {
  if (cache.has(key)) return cache.get(key);
  const [bx, y0, y1, bz] = sh.box, nx = Math.ceil(2 * bx / h) + 1, ny = Math.ceil((y1 - y0) / h) + 1, nz = Math.ceil(2 * bz / h) + 1, V = new Float32Array(nx * ny * nz), id = (i, j, k) => (k * ny + j) * nx + i, X = i => -bx + i * h, Y = j => y0 + j * h, Z = k => -bz + k * h;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) V[id(i, j, k)] = sh.d(X(i), Y(j), Z(k));
  const cell = new Int32Array(nx * ny * nz).fill(-1), P = [], N = [], I = [], g = [0, 0, 0];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let n = 0, ax = 0, ay = 0, az = 0; const v = []; for (let q = 0; q < 8; q++) v.push(V[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]); if (v.every(a => a > 0) || v.every(a => a <= 0)) continue;
    for (let q = 0; q < 8; q++) for (const b of [1, 2, 4]) { if (q & b) continue; const a = v[q], c = v[q | b]; if (a > 0 === c > 0) continue; const t = a / (a - c); ax += (q & 1) + (b === 1 ? t : 0); ay += (q >> 1 & 1) + (b === 2 ? t : 0); az += (q >> 2) + (b === 4 ? t : 0); n++; }
    let x = X(i) + ax / n * h, y = Y(j) + ay / n * h, z = Z(k) + az / n * h; for (let e = 0; e < 2; e++) { sh.grad(x, y, z, g); const q = sh.d(x, y, z); x -= g[0] * q; y -= g[1] * q; z -= g[2] * q; } sh.grad(x, y, z, g); cell[id(i, j, k)] = P.length / 3; P.push(x, y, z); N.push(...g);
  }
  const quad = (a, b, c, d, f) => { if (min(a, b, c, d) < 0) return; f ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = V[id(i, j, k)] <= 0, c = (a, b, e) => cell[id(i - a, j - b, k - e)];
    if (s !== V[id(i + 1, j, k)] <= 0) quad(c(0, 1, 1), c(0, 0, 1), c(0, 0, 0), c(0, 1, 0), s);
    if (s !== V[id(i, j + 1, k)] <= 0) quad(c(1, 0, 1), c(1, 0, 0), c(0, 0, 0), c(0, 0, 1), s);
    if (s !== V[id(i, j, k + 1)] <= 0) quad(c(1, 1, 0), c(0, 1, 0), c(0, 0, 0), c(1, 0, 0), s);
  }
  for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]; if ((uy * vz - uz * vy) * N[a] + (uz * vx - ux * vz) * N[a + 1] + (ux * vy - uy * vx) * N[a + 2] < 0) [I[t + 1], I[t + 2]] = [I[t + 2], I[t + 1]]; }
  const out = { P, N, I }; if (cache.size > 17) cache.delete(cache.keys().next().value); cache.set(key, out); return out;
}

/* Sammler für Dreiecke mit Gelenk-Anteilen. Gelenke: 0 Rumpf, 1/2 linker Ober- und Unterarm, 3/4 rechter */
class Bag {
  constructor(sh) { this.sh = sh; this.p = []; this.n = []; this.uv = []; this.c = []; this.si = []; this.sw = []; }
  v(x, y, z, nx, ny, nz, u, v, c) { const [a, b] = this.sh.weights(x, y, z), o = x >= 0 ? 1 : 3; this.p.push(x, y, z); this.n.push(nx, ny, nz); this.uv.push(u, v); if (c) { const f = 0.93 + 0.09 * ny; this.c.push(c.r * f, c.g * f, c.b * f); } this.si.push(0, o, o + 1, 0); this.sw.push(1 - a, a - b, b, 0); }
  geo(flat) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); if (this.c.length) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4)); if (flat) g.computeVertexNormals(); return g; }
}

/* Kleiderhaut in drei Stücke (Brust vorn, Rücken und Seiten, Ärmel), die Normalen laufen über die Nähte durch */
export function clothSkin(sh, flat, key) {
  const m = net(sh, flat ? 0.05 : 0.026, key), bags = { front: new Bag(sh), back: new Bag(sh), arm: new Bag(sh) }, { P, N, I } = m, W2 = sh.W * 2.5;
  for (let t = 0; t < I.length; t += 3) {
    const T = [I[t], I[t + 1], I[t + 2]], q = k => T.reduce((s, i) => s + k[i * 3], 0) / 3, cx = T.reduce((s, i) => s + P[i * 3], 0) / 3, cy = T.reduce((s, i) => s + P[i * 3 + 1], 0) / 3, cz = T.reduce((s, i) => s + P[i * 3 + 2], 0) / 3, nz = T.reduce((s, i) => s + N[i * 3 + 2], 0) / 3;
    const kind = sh.weights(cx, cy, cz)[0] > 0.5 ? 'arm' : nz > 0.45 && cz > 0 ? 'front' : 'back', uv = T.map(i => { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; if (kind === 'front') return [x / W2 + 0.5, cl(y / sh.H, 0.01, 0.99)]; if (kind === 'back') return [atan2(x, -z) / (2 * PI) * 3 + 0.5, y / sh.H]; const l = sh.along(x, y), px = abs(x) - sh.S[0] - sh.dir[0] * l, py = y - sh.S[1] - sh.dir[1] * l; return [atan2(z, px * -sh.dir[1] + py * sh.dir[0]) / (2 * PI) * 2, -(l < 0 ? sh.R[0] * Math.asin(max(-1, l / sh.R[0])) : l) / 0.32]; });
    if (kind !== 'front') { const per = kind === 'back' ? 3 : 2; for (const u of uv) { while (u[0] - uv[0][0] > per / 2) u[0] -= per; while (u[0] - uv[0][0] < -per / 2) u[0] += per; } } // Naht des Winkels
    T.forEach((i, n) => bags[kind].v(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], N[i * 3], N[i * 3 + 1], N[i * 3 + 2], ...uv[n]));
  }
  return bags;
}
/* Stoff darüber (Weste, Latz): alle Flächen, auf denen f(x, y, z) > 0 ist, um off nach außen gesetzt, mit Kante */
export function overlay(bag, sh, key, flat, f, off, col) {
  const { P, N, I } = net(sh, flat ? 0.05 : 0.026, key), c = new THREE.Color(col), e = c.clone().multiplyScalar(0.62);
  const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), out = (p, o) => [p[0] + p[3] * o, p[1] + p[4] * o, p[2] + p[5] * o];
  for (let t = 0; t < I.length; t += 3) {
    const V = [0, 1, 2].map(k => { const i = I[t + k] * 3; return [P[i], P[i + 1], P[i + 2], N[i], N[i + 1], N[i + 2]]; }), F = V.map(p => f(p[0], p[1], p[2])), poly = [], cut = [];
    for (let k = 0; k < 3; k++) { const a = V[k], b = V[(k + 1) % 3], fa = F[k], fb = F[(k + 1) % 3]; if (fa > 0) poly.push(a); if (fa > 0 !== fb > 0) { const q = lerp(a, b, fa / (fa - fb)); poly.push(q); cut.push(q); } }
    for (let k = 1; k + 1 < poly.length; k++) for (const p of [poly[0], poly[k], poly[k + 1]]) bag.v(...out(p, off), p[3], p[4], p[5], 0, 0, c);
    if (cut.length === 2) { const [a, b] = cut; for (const w of [[a, b], [b, a]]) { const A = out(w[0], off), B = out(w[1], off), C = out(w[0], -0.004), D = out(w[1], -0.004); for (const p of [A, C, B, B, C, D]) bag.v(...p, a[3], a[4], a[5], 0, 0, e); } }
  }
}
/* Gurt, der auf dem Körper aufliegt: von vorn über die Schulter nach hinten. from/to: Winkel (0 = vorn waagerecht, 90° = oben, 180° = hinten), x0..x1 seitliche Lage */
export function strap(bag, sh, { x0, x1, y = 0.24, from, to, w, th = 0.014, col, n = 14 }) {
  const c = new THREE.Color(col), e = c.clone().multiplyScalar(0.72), rows = [], g = [0, 0, 0], y0 = y * sh.ty;
  for (let i = 0; i <= n; i++) { const k = i / n, a = from + (to - from) * k, x = x0 + (x1 - x0) * k, dy = sin(a), dz = cos(a), row = []; for (const s of [-1, 1]) { const X = x + s * w / 2, t = sh.hit(X, y0, 0, 0, dy, dz); sh.grad(X, y0 + dy * t, dz * t, g); row.push([X, y0 + dy * t, dz * t, ...g]); } rows.push(row); }
  const o = (p, d) => [p[0] + p[3] * d, p[1] + p[4] * d, p[2] + p[5] * d], face = (A, B, C, D, na, nb, cc) => { const u = B.map((v, i) => v - A[i]), v = C.map((q, i) => q - A[i]), up = (u[1] * v[2] - u[2] * v[1]) * na[0] + (u[2] * v[0] - u[0] * v[2]) * na[1] + (u[0] * v[1] - u[1] * v[0]) * na[2] > 0; for (const [p, q] of up ? [[A, na], [B, na], [C, nb], [C, nb], [B, na], [D, nb]] : [[A, na], [C, nb], [B, na], [C, nb], [D, nb], [B, na]]) bag.v(...p, ...q, 0, 0, cc); };
  for (let i = 0; i < n; i++) { const [l, r] = rows[i], [L, R] = rows[i + 1], N1 = [l[3], l[4], l[5]], N2 = [L[3], L[4], L[5]]; face(o(l, th), o(r, th), o(L, th), o(R, th), N1, N2, c); face(o(l, -0.01), o(l, th), o(L, -0.01), o(L, th), [-1, 0, 0], [-1, 0, 0], e); face(o(r, th), o(r, -0.01), o(R, th), o(R, -0.01), [1, 0, 0], [1, 0, 0], e); }
  for (const [p, s] of [[rows[0], 1], [rows[n], -1]]) { const A = o(p[0], th), B = o(p[1], th), C = o(p[0], -0.01), D = o(p[1], -0.01); s > 0 ? face(C, D, A, B, [0, -1, 0], [0, -1, 0], e) : face(A, B, C, D, [0, -1, 0], [0, -1, 0], e); }
}
export const newBag = sh => new Bag(sh);

/* Kragen: gefaltetes Band um den Hals, vorn offen mit zwei Spitzen. r: Halsweite (breit, tief), Mitte bei (0, y, z) */
export function collar(r, y, z, h, tip) {
  const n = 26, P = [], I = []; const rows = [];
  for (let i = 0; i <= n; i++) { const k = i / n, a = 0.1 + k * (2 * PI - 0.2), f = Math.pow(max(0, cos(a)), 3), sx = sin(a), cz = cos(a), hh = h * (1 + f * tip), fl = 0.03 + f * 0.012, lift = -f * 0.02; rows.push([[r[0] + 0.004, h * 0.62 + lift], [r[0] + 0.016, h * 0.6 + lift], [r[0] + fl, h * 0.6 - hh + lift], [r[0] + fl - 0.012, h * 0.6 - hh + lift]].map(([q, v]) => [sx * q, y + v + 0.012 * (1 - cz) / 2, z + cz * (q * r[1] / r[0])])); }
  for (const row of rows) for (const p of row) P.push(...p); for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const a = i * 4 + j, b = i * 4 + (j + 1) % 4; I.push(a, a + 4, b, b, a + 4, b + 4); } I.push(0, 1, 2, 0, 2, 3); const e = n * 4; I.push(e, e + 2, e + 1, e, e + 3, e + 2);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const q = g.toNonIndexed(); q.computeVertexNormals(); return q;
}
/* Krawattenblatt, oben am Knoten bei (0, 0), hängt nach unten */
export function tieBlade(len, w) {
  const s = new THREE.Shape([[-w * 0.2, 0], [-w * 0.5, -len * 0.8], [0, -len], [w * 0.5, -len * 0.8], [w * 0.2, 0]].map(([x, y]) => new THREE.Vector2(x, y))), g = new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1, steps: 1 }); return g;
}
