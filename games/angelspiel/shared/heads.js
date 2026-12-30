// Angelspiel – Sonderköpfe nach Noahs Zeichnungen, nur im Testmodus wählbar. Alle tragen dazu Hemdkragen und Krawatte (character.js).
// Maße wie der Menschenkopf: Halsansatz bei y = 0, vorn ist +z. Haare, Bart, Hut und Ohren fallen weg, Hände und Hals bekommen die Farbe skin.
import * as THREE from 'three';

export const HEADS = { fisch: 'Fischkopf', wurm: 'Regenwurm', tukan: 'Tukan', hammer: 'Hammerhai', frosch: 'Frosch', katze: 'Katze', eule: 'Eule', kueken: 'Küken' };
/* neck: Halsweite für den Kragen [breit, tief], skin: Hände und Hals, lamp: Sitz der Stirnlampe [Höhe, Umfang, nach vorn, Breite des Bands] */
export const HEAD_LOOK = { fisch: { neck: [0.13, 0.15], skin: '#62ab9f', lamp: [0.347, 0.142, 0.026, 0.74] }, wurm: { neck: [0.105, 0.105], skin: '#d9837f', lamp: [0.452, 0.088, 0.006, 1] },
  tukan: { neck: [0.125, 0.125], skin: '#2e3444', lamp: [0.352, 0.1, -0.03, 1] }, hammer: { neck: [0.135, 0.125], skin: '#7f9aab', lamp: [0.352, 0.05, 0.0, 1.5] }, frosch: { neck: [0.185, 0.17], skin: '#6fa94a', lamp: [0.325, 0.105, 0.03, 1.1] },
  katze: { neck: [0.1, 0.1], skin: '#e6a052', lamp: [0.318, 0.13, 0.0, 1.05] }, eule: { neck: [0.159, 0.14], skin: '#a47b52', lamp: [0.318, 0.12, -0.02, 0.6] }, kueken: { neck: [0.187, 0.168], skin: '#f2c94c', lamp: [0.275, 0.112, 0.0, 1.08] } };

const C = h => new THREE.Color(h), mix = (a, b, k) => a.clone().lerp(b, Math.max(0, Math.min(1, k)));
/* Ringe aus Punkten zu einer Haut verbinden. rings[i][j] = [x, y, z, Farbe]; zu: Enden schließen */
function skinOf(rings, zu = [false, false]) {
  const P = [], K = [], I = [], n = rings[0].length; for (const r of rings) for (const [x, y, z, c] of r) { P.push(x, y, z); K.push(c.r, c.g, c.b); }
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n; I.push(a, b, a + n, b, b + n, a + n); }
  [0, rings.length - 1].forEach((i, e) => { if (!zu[e]) return; const r = rings[i], m = P.length / 3, s = [0, 1, 2].map(k => r.reduce((q, p) => q + p[k], 0) / n), c = r[0][3]; P.push(...s); K.push(c.r, c.g, c.b); for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n; e ? I.push(a, b, m) : I.push(b, a, m); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}

/* ---------- Fischkopf ---------- Umriss von der Seite: [Höhe, vorn, hinten, halbe Breite] */
const JAW = [[0, 0.17, -0.165, 0.12], [0.014, 0.205, -0.2, 0.139], [0.05, 0.224, -0.213, 0.148], [0.085, 0.229, -0.204, 0.153], [0.123, 0.226, -0.192, 0.156]];
const TOP = [[0.123, 0.262, -0.192, 0.156], [0.15, 0.269, -0.184, 0.158], [0.185, 0.262, -0.174, 0.16], [0.225, 0.246, -0.161, 0.158], [0.265, 0.226, -0.148, 0.152], [0.3, 0.203, -0.135, 0.141], [0.332, 0.176, -0.121, 0.123], [0.358, 0.146, -0.102, 0.098], [0.376, 0.11, -0.072, 0.066], [0.386, 0.068, -0.03, 0.03]];
const FIN = [[0.075, 0.372], [0.058, 0.394], [0.03, 0.425], [-0.004, 0.438], [-0.09, 0.418], [-0.187, 0.383], [-0.218, 0.35], [-0.226, 0.32], [-0.206, 0.27], [-0.258, 0.212], [-0.232, 0.203], [-0.268, 0.142], [-0.241, 0.12], [-0.262, 0.05], [-0.19, 0.035], [-0.12, 0.2], [-0.07, 0.33], [0.02, 0.372]];
function fisch({ add, mesh, ball, M }) {
  const N = 32, back = C('#23707c'), side = C('#62ab9f'), belly = C('#f1e2bb'), lip = C('#e9a07f'), EDGE = 0.166; // EDGE: Mundwinkel
  const tone = (y, z) => mix(mix(belly, side, (y - 0.045) / 0.11 + (0.05 - z) * 0.5), back, (y - 0.24) / 0.13 - z * 0.8);
  const ring = ([y, f, b, w], mund = 0) => Array.from({ length: N }, (_, j) => { const a = j / N * 6.2832, k = Math.cos(a), s = Math.sin(a), z = (f + b) / 2 + (f - b) / 2 * k, x = w * Math.sign(s) * Math.abs(s) ** 0.8 * (1 - 0.3 * Math.max(0, k) ** 1.5), v = Math.max(0, z - EDGE), q = y + mund * v; return [x, q, z, mund && v > 0.012 ? lip : tone(q, z)]; });
  const lo = JAW.map((s, i) => ring(s, i === JAW.length - 1 ? -0.52 : 0)), up = TOP.map((s, i) => ring(s, i ? 0 : 0.29)); // Unterkiefer fällt nach vorn ab, Oberlippe steigt an
  add(mesh(skinOf(lo, [true, false]), M('#ffffff')), mesh(skinOf(up, [false, true]), M('#ffffff')));
  const rot = C('#7a2632'), cap = r => r.map(([x, y, z]) => [x * 0.985, y, z, rot]), mid = r => r.map(([x, y, z]) => [x * 0.02, 0.123, z * 0.02 + 0.09, rot]);
  add(mesh(skinOf([cap(lo.at(-1)), mid(lo.at(-1))]), M('#ffffff')), mesh(skinOf([mid(up[0]), cap(up[0])]), M('#ffffff')));
  /* Punkt auf der Wange */
  const S = [...JAW, ...TOP.slice(1)], surf = (y, z) => { let i = S.findIndex(s => s[0] >= y); i = Math.max(1, i); const p = S[i - 1], q = S[i], k = (y - p[0]) / (q[0] - p[0]), [, f, b, w] = p.map((v, n) => v + (q[n] - v) * k), c = Math.max(-0.999, Math.min(0.999, (z - (f + b) / 2) / ((f - b) / 2))); return w * Math.sqrt(1 - c * c) ** 0.8 * (1 - 0.3 * Math.max(0, c) ** 1.5); };
  // Rückenflosse, hinten gezackt
  const sh = new THREE.Shape(FIN.map(([z, y]) => new THREE.Vector2(z, y))), fin = new THREE.ExtrudeGeometry(sh, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.007, bevelSize: 0.006, bevelSegments: 1, steps: 1 }); fin.translate(0, 0, -0.011).rotateY(-Math.PI / 2); add(mesh(fin, M('#e8743b')));
  for (const [z0, y0, z1, y1] of [[-0.02, 0.38, -0.03, 0.425], [-0.075, 0.365, -0.105, 0.402], [-0.115, 0.33, -0.17, 0.365], [-0.135, 0.29, -0.2, 0.315], [-0.155, 0.235, -0.238, 0.216], [-0.175, 0.165, -0.248, 0.147], [-0.19, 0.09, -0.248, 0.066]]) { const L = Math.hypot(z1 - z0, y1 - y0), o = mesh(new THREE.BoxGeometry(0.044, 0.008, L), M('#b84f22'), 0, (y0 + y1) / 2, (z0 + z1) / 2); o.rotation.x = -Math.atan2(y1 - y0, z1 - z0); add(o); }
  for (const s of [1, -1]) {
    // Glubschauge: heller Rand, große Pupille, zwei Lichtpunkte
    const yw = s * 1.28, x = s * (surf(0.255, 0.04) - 0.012), e = new THREE.Group(); e.position.set(x, 0.255, 0.042); e.rotation.set(0, yw, 0);
    e.add(mesh(new THREE.TorusGeometry(0.066, 0.009, 6, 20), M('#1f5f6b')), ball(0.067, '#fbf6e6', 0, 0, 0.002, 1, 1, 0.58, 16), ball(0.045, '#17181c', 0, 0, 0.0225, 1, 1, 0.5, 14), ball(0.015, '#ffffff', -s * 0.014, 0.016, 0.041, 1.25, 0.85, 0.5, 8), ball(0.0075, '#ffffff', s * 0.013, -0.015, 0.042, 1, 1, 0.5, 6));
    e.updateMatrix(); for (const m of [...e.children]) { m.updateMatrix(); m.applyMatrix4(e.matrix); add(m); }
    // Kiemen: zwei Bögen
    for (const [z, y, h] of [[-0.082, 0.128, 0.1], [-0.122, 0.105, 0.105]]) { const pts = Array.from({ length: 7 }, (_, i) => { const k = i / 6, yy = y + h / 2 - k * h, zz = z + 0.004 - 0.012 * Math.sin(k * 2.2) + k * k * 0.042; return new THREE.Vector3(s * (surf(yy, zz) + 0.001), yy, zz); }); add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.0062, 5), M('#2b6f74'))); }
    for (const z of [0.168, 0.146]) { const o = mesh(new THREE.CapsuleGeometry(0.0048, 0.014, 2, 5), M('#1b5560'), s * (surf(0.306, z) + 0.001), 0.306, z); o.rotation.set(0.35, 0, s * 0.5); add(o); } // Nasenlöcher
  }
}

/* ---------- Regenwurm ---------- Mittellinie von der Seite [vor, hoch, Radius]; er wächst aus dem Kragen, kippt nach vorn und hängt herunter */
const LINE = [[0, -0.03, 0.1], [0, 0.03, 0.104], [-0.002, 0.1, 0.106], [0, 0.18, 0.107], [0.012, 0.245, 0.11], [0.05, 0.283, 0.115], [0.105, 0.277, 0.12], [0.165, 0.243, 0.124], [0.225, 0.2, 0.124], [0.28, 0.155, 0.117], [0.32, 0.12, 0.1]];
function wurm({ add, mesh, cyl, M }) {
  const V = new THREE.CatmullRomCurve3(LINE.map(([z, y]) => new THREE.Vector3(0, y, z))), Q = 66, N = 18, SEG = 6, base = C('#d9837f'), dark = C('#a9545a'), hell = C('#eca69b'), sattel = C('#f0b48c'), sd = C('#cd8462'), rings = [], p = new THREE.Vector3(), t = new THREE.Vector3();
  const rad = u => { const q = u * (LINE.length - 1), i = Math.min(LINE.length - 2, q | 0); return LINE[i][2] + (LINE[i + 1][2] - LINE[i][2]) * (q - i); };
  const ring = (c, d, r, col) => Array.from({ length: N }, (_, j) => { const a = j / N * 6.2832, ny = -d.z, nz = d.y, k = Math.cos(a); return [Math.sin(a) * r, c.y + ny * k * r, c.z + nz * k * r, col(Math.sin(a), ny * k)]; }); // Querschnitt senkrecht zur Mittellinie
  for (let i = 0; i <= Q; i++) {
    const u = i / Q; V.getPoint(u, p); V.getTangent(u, t); const m = i % SEG, rille = m === 0 && i > 0, S = u > 0.1 && u < 0.29, r = rad(u) * (rille ? 0.955 : m === 3 ? 1.02 : 1.005) * (S ? 1.05 : 1);
    rings.push(ring(p, t, r, (x, h) => rille ? (S ? sd : dark) : mix(S ? sattel : base, hell, S ? 0 : 0.15 - h * 0.6))); // Rillen dunkler, Unterseite heller, heller Sattel wie beim echten Regenwurm
  }
  V.getPoint(1, p); V.getTangent(1, t); const R = rad(1); for (const a of [0.3, 0.6, 0.9, 1.2, 1.45]) { const c = p.clone().addScaledVector(t, Math.sin(a) * R * 0.92); rings.push(ring(c, t, R * Math.cos(a), (x, h) => mix(base, hell, 0.25 + a * 0.3))); } // stumpfes, rundes Ende
  add(mesh(skinOf(rings, [false, true]), M('#ffffff')));
  // Zylinder, sitzt leicht nach hinten gekippt auf dem Bogen
  const g = new THREE.Group(), K = '#2c2a33'; g.position.set(0, 0.386, 0.012); g.rotation.x = -0.1;
  const prof = [[0, 0.006], [0.1, 0.004], [0.128, 0.012], [0.131, 0.02], [0.124, 0.022], [0.087, 0.018], [0.085, 0.09], [0.093, 0.148], [0.09, 0.155], [0, 0.156]].map(([x, y]) => new THREE.Vector2(x, y));
  g.add(mesh(new THREE.LatheGeometry(prof, 20), M(K)), cyl(0.0885, 0.0895, 0.03, 20, '#b8362e', 0, 0.038, 0)); g.updateMatrix(); for (const m of [...g.children]) { m.updateMatrix(); m.applyMatrix4(g.matrix); add(m); }
}

/* wie skinOf, dreht die Flächen bei Bedarf nach außen (Vorzeichen des Rauminhalts) */
function haut(rings, zu) {
  const g = skinOf(rings, zu), P = g.attributes.position.array, I = g.index.array; let v = 0; for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3]; v += P[a] * (P[b + 1] * P[c + 2] - P[b + 2] * P[c + 1]) - P[a + 1] * (P[b] * P[c + 2] - P[b + 2] * P[c]) + P[a + 2] * (P[b] * P[c + 1] - P[b + 1] * P[c]); }
  if (v < 0) { for (let t = 0; t < I.length; t += 3) [I[t + 1], I[t + 2]] = [I[t + 2], I[t + 1]]; g.computeVertexNormals(); } return g;
}
/* ---------- Köpfe aus Ringen ---------- Umriss: [Höhe, halbe Breite, halbe Tiefe, nach vorn]; e: 2 = rund, größer = kastiger */
function form(rows, e, tone, n = 30) {
  const geo = haut(rows.map(([y, w, d, z = 0]) => Array.from({ length: n }, (_, j) => { const a = j / n * 6.2832, s = Math.sin(a), c = Math.cos(a), x = w * Math.sign(s) * Math.abs(s) ** (2 / e), q = z + d * Math.sign(c) * Math.abs(c) ** (2 / e); return [x, y, q, tone(x, y, q)]; })), [true, true]);
  /* Tiefe der Vorderseite an der Stelle (x, y), dazu die Richtung nach außen */
  const front = (x, y) => { let i = rows.findIndex(r => r[0] >= y); i = Math.max(1, i < 0 ? rows.length - 1 : i); const p = rows[i - 1], q = rows[i], k = (y - p[0]) / (q[0] - p[0] || 1), [, w, d, z] = [0, 1, 2, 3].map(m => (p[m] || 0) + ((q[m] || 0) - (p[m] || 0)) * k); return z + d * (1 - Math.min(0.999, Math.abs(x) / w) ** e) ** (1 / e); };
  const out = (x, y) => { const h = 0.006, dx = front(x + h, y) - front(x - h, y), dy = front(x, y + h) - front(x, y - h); return new THREE.Vector3(-dx / (2 * h), -dy / (2 * h), 1).normalize(); };
  return { geo, front, out };
}
const Z = new THREE.Vector3(0, 0, 1);
/* Gruppe an eine Stelle setzen und auflösen, damit alles zu einem Netz verschmelzen kann */
function put(add, parts, pos, dir) { const g = new THREE.Group(); g.position.copy(pos); if (dir) g.quaternion.setFromUnitVectors(Z, dir); g.add(...parts); g.updateMatrix(); for (const m of [...g.children]) { m.updateMatrix(); m.applyMatrix4(g.matrix); add(m); } }
const tube = (mesh, M, pts, r, col, seg = 14) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), seg, r, 5), M(col));
/* Glubschauge mit Ring, Pupille und Lichtpunkt; schaut nach +z */
const auge = ({ mesh, ball, M }, r, { ring = '#1d1d22', weiss = '#fbf6e6', pw = 0.62, ph = 0.62, s = 1, flach = 0.5, px = 0 } = {}) => [mesh(new THREE.TorusGeometry(r, r * 0.12, 6, 20), M(ring)), ball(r, weiss, 0, 0, 0, 1, 1, flach, 16), ball(r * 0.8, '#17181c', px, 0, r * flach * 0.42, pw / 0.8, ph / 0.8, flach * 0.86, 14), ball(r * 0.17, '#ffffff', px - s * r * 0.18, r * 0.24, r * flach * 1.06, 1.1, 1, 0.45, 8)];
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

/* Tukan: riesiger gebogener Schnabel mit dunkler Spitze und zwei Streifen */
function tukan(k) {
  const { add, mesh, M } = k, dark = C('#2e3444'), hell = C('#f3ecd6'), f = form([[-0.01, 0.122, 0.12], [0.06, 0.126, 0.125], [0.14, 0.13, 0.13], [0.22, 0.131, 0.131], [0.28, 0.122, 0.121], [0.32, 0.102, 0.1], [0.348, 0.07, 0.068], [0.362, 0.03, 0.03]], 2.1, (x, y, z) => mix(dark, hell, (z - 0.05) * 14 - Math.max(0, y - 0.12) * 14 - Math.abs(x) * 3)); add(mesh(f.geo, M('#ffffff')));
  // Schnabel: Ringe entlang einer nach unten gebogenen Linie [vor, hoch, halbe Höhe, halbe Breite]
  const L = [[0.075, 0.2, 0.088, 0.07], [0.115, 0.203, 0.09, 0.072], [0.2, 0.2, 0.086, 0.066], [0.29, 0.184, 0.078, 0.057], [0.37, 0.158, 0.068, 0.047], [0.44, 0.122, 0.055, 0.036], [0.49, 0.083, 0.038, 0.024], [0.515, 0.05, 0.016, 0.01]], or = C('#f08a2c'), ge = C('#f9c23c'), sp = C('#2a2226'), n = 20, N = 34, rings = [];
  for (let i = 0; i <= N; i++) { const u = i / N * (L.length - 1), a = Math.min(L.length - 2, u | 0), q = u - a, p = L[a].map((v, m) => v + (L[a + 1][m] - v) * q), t = [L[a + 1][0] - L[a][0], L[a + 1][1] - L[a][1]], l = Math.hypot(...t), tz = t[0] / l, ty = t[1] / l;
    rings.push(Array.from({ length: n }, (_, j) => { const w = j / n * 6.2832, h = Math.cos(w), x = Math.sin(w) * p[3], y = p[1] + h * p[2] * tz, z = p[0] - h * p[2] * ty, g = p[0] - 0.02 * Math.cos(w * 1) + 0.03 * (1 - h * h); let c = mix(or, ge, 0.35 + h * 0.6); if (g > 0.4) c = sp; else for (const m of [0.15, 0.2]) if (Math.abs(p[0] + (1 - h) * 0.012 - m) < 0.013 && h > -0.25 && h < 0.96) c = C('#8f2f1c'); if (i === 0) c = C('#1d2029'); return [x, y, z, c]; })); }
  add(mesh(haut(rings, [true, true]), M('#ffffff')));
  for (const s of [1, -1]) { add(tube(mesh, M, L.slice(1, 5).map(([z, y, h, w]) => [s * (w * 0.93 + 0.001), y - h * 0.42, z]), 0.0042, '#7a2f16')); put(add, auge(k, 0.058, { s, ring: '#e8743b' }), V3(s * 0.106, 0.278, 0.062), V3(s * 0.9, 0.12, 0.62).normalize()); }
}

/* Hammerhai: Kopf wie ein Querrohr, an beiden Enden ein Auge, Kiemen am Hals */
function hammer(k) {
  const { add, mesh, ball, M } = k, top = C('#7f9aab'), hell = C('#e6edee'), tone = (x, y, z) => mix(top, hell, (z - 0.055) * 13 - Math.max(0, y - 0.17) * 9), f = form([[-0.01, 0.132, 0.12], [0.04, 0.126, 0.116], [0.1, 0.118, 0.112], [0.16, 0.12, 0.114, 0.004], [0.22, 0.13, 0.112, 0.006], [0.3, 0.12, 0.09, 0]], 2.3, tone); add(mesh(f.geo, M('#ffffff')));
  const n = 22, X = [-0.262, -0.25, -0.21, -0.13, -0.06, 0, 0.06, 0.13, 0.21, 0.25, 0.262], rings = X.map(x => { const q = Math.abs(x) / 0.262, ry = 0.078 + 0.008 * q * q, rz = 0.1 - 0.018 * q; return Array.from({ length: n }, (_, j) => { const a = -j / n * 6.2832, y = 0.262 + Math.cos(a) * ry, z = 0.012 + Math.sin(a) * rz; return [x, y, z, mix(top, hell, (0.225 - y) * 16)]; }); }); add(mesh(haut(rings, [true, true]), M('#ffffff')));
  for (const s of [1, -1]) {
    put(add, [mesh(new THREE.TorusGeometry(0.074, 0.009, 6, 20), M('#5d7788')), ball(0.073, '#fbf6e6', 0, 0, 0, 1, 1, 0.2, 18), ball(0.05, '#17181c', 0, 0, 0.0075, 0.78, 1.12, 0.24, 14), ball(0.013, '#ffffff', -s * 0.012, 0.022, 0.018, 1, 1.2, 0.4, 7)], V3(s * 0.264, 0.262, 0.012), V3(s, 0, 0.0));
    for (const [y, a, b] of [[0.105, 0.062, 0.098], [0.075, 0.066, 0.106], [0.045, 0.074, 0.112]]) add(tube(mesh, M, [0, 0.5, 1].map(q => { const x = a + (b - a) * q, h = y + 0.012 * q * (y > 0.09 ? 1.4 : 1); return [s * x, h, f.front(x, h) + 0.001]; }), 0.0042, '#4a6474', 8));
  }
  add(tube(mesh, M, [-1, -0.6, 0, 0.6, 1].map(q => { const x = q * 0.034, y = 0.172 - q * q * 0.028; return [x, y, Math.max(f.front(x, y), 0) + 0.003]; }), 0.0055, '#3b4a55')); // Mund wie gezeichnet: ein kleiner Bogen
}

/* Frosch: breites Maul rundherum, Punkte auf dem Kopf, Augen seitlich */
function frosch(k) {
  const { add, mesh, ball, M } = k, gr = C('#6fa94a'), hell = C('#d6e4a2'), MY = 0.125, R = [[-0.01, 0.18, 0.165], [0.04, 0.186, 0.172], [0.09, 0.19, 0.178, 0.004], [MY, 0.192, 0.182, 0.008], [0.165, 0.19, 0.18, 0.008], [0.21, 0.18, 0.168, 0.004], [0.255, 0.16, 0.148], [0.29, 0.132, 0.12], [0.318, 0.094, 0.085], [0.334, 0.05, 0.045], [0.338, 0.015, 0.014]], f = form(R, 2.15, (x, y, z) => mix(gr, hell, y < MY + 0.001 && z > -0.06 ? 0.95 : (z - 0.1) * 1.5)); add(mesh(f.geo, M('#ffffff')));
  add(tube(mesh, M, Array.from({ length: 15 }, (_, i) => { const a = (i / 14 * 2 - 1) * 1.85, s = Math.sin(a), c = Math.cos(a), p = 2 / 2.15; return [0.1925 * Math.sign(s) * Math.abs(s) ** p, MY + 0.002, 0.008 + 0.1825 * Math.sign(c) * Math.abs(c) ** p]; }), 0.0055, '#2f4a22', 40));
  for (const s of [1, -1]) { put(add, auge(k, 0.05, { s, ring: '#3f6f2c', pw: 0.6, ph: 0.74 }), V3(s * 0.152, 0.226, 0.082), V3(s * 0.8, 0.18, 0.62).normalize()); add(...[0].map(() => { const o = mesh(new THREE.CapsuleGeometry(0.0045, 0.014, 2, 5), M('#2f4a22'), s * 0.018, 0.178, f.front(0.018, 0.178) + 0.001); return o; })); }
  for (const [x, y, r, e] of [[0.012, 0.302, 0.017, 1.7], [-0.04, 0.293, 0.011, 1.2], [-0.068, 0.276, 0.007, 1], [-0.04, 0.268, 0.009, 1.2], [0.048, 0.276, 0.013, 1.4], [0.004, 0.272, 0.006, 1], [0.078, 0.268, 0.007, 1.3], [0.095, 0.288, 0.005, 1], [-0.066, 0.225, 0.005, 1], [0.05, 0.2, 0.005, 1]]) put(add, [ball(r, '#2f5a26', 0, 0, 0, e, 1, 0.3, 8)], V3(x, y, f.front(x, y)), f.out(x, y));
}

/* Katze: breiter Kopf auf dünnem Hals, Ohren an den Ecken, Schnurrhaare stehen über */
function katze(k) {
  const { add, mesh, ball, cyl, M } = k, or = C('#e6a052'), hell = C('#f7dcae'), f = form([[0.045, 0.14, 0.11], [0.056, 0.172, 0.142], [0.09, 0.192, 0.158, 0.004], [0.15, 0.194, 0.16, 0.006], [0.21, 0.187, 0.154, 0.004], [0.262, 0.176, 0.142], [0.29, 0.155, 0.12], [0.303, 0.115, 0.08]], 3.1, (x, y, z) => mix(or, hell, (z - 0.1) * 16 - Math.hypot(x * 1.0, (y - 0.115) * 1.5) * 13)); add(mesh(f.geo, M('#ffffff')), cyl(0.09, 0.096, 0.09, 12, '#d8934a', 0, 0.02, 0));
  for (const s of [1, -1]) {
    const ear = (w, h, d, c) => { const g = new THREE.ConeGeometry(w, h, 4, 1); g.rotateY(Math.PI / 4).scale(1, 1, d); return mesh(g, M(c)); }, a = ear(0.088, 0.15, 0.55, '#e6a052'), i = ear(0.047, 0.084, 0.32, '#f0a7a0'); a.position.set(s * 0.124, 0.335, 0.0); a.rotation.z = -s * 0.26; i.position.set(s * 0.126, 0.328, 0.027); i.rotation.z = -s * 0.26; add(a, i);
    put(add, [ball(0.0145, '#1d1a1c', 0, 0, 0, 1, 1.1, 0.6, 9), ball(0.0045, '#ffffff', -s * 0.004, 0.006, 0.008, 1, 1, 0.5, 6)], V3(s * 0.088, 0.2, f.front(0.088, 0.2)), f.out(s * 0.088, 0.2));
    add(tube(mesh, M, [[0, 0.166], [0.003, 0.148], [0.016, 0.131], [0.034, 0.128], [0.047, 0.139], [0.05, 0.152]].map(([x, y]) => [s * x, y, f.front(x, y) + 0.002]), 0.0045, '#5a3420'));
    for (const [y0, y1] of [[0.158, 0.186], [0.146, 0.158], [0.133, 0.13]]) add(tube(mesh, M, [[s * 0.108, y0, f.front(0.108, y0) + 0.002], [s * 0.168, (y0 + y1) / 2 + 0.002, f.front(0.168, (y0 + y1) / 2) + 0.012], [s * 0.245, y1, 0.108]], 0.0036, '#4a2f20', 8));
  }
  const nose = new THREE.ConeGeometry(0.02, 0.022, 3); nose.rotateX(Math.PI).rotateY(0).scale(1, 1, 0.6); add(mesh(nose, M('#d8737a'), 0, 0.173, f.front(0, 0.173) + 0.002));
}

/* Eule: zwei riesige Augen an den oberen Ecken, dazwischen ein kleiner Schnabel */
function eule(k) {
  const { add, mesh, M } = k, br = C('#a47b52'), hell = C('#ecd9b4'), f = form([[-0.01, 0.158, 0.138], [0.05, 0.162, 0.143], [0.12, 0.165, 0.146], [0.2, 0.163, 0.144], [0.255, 0.155, 0.134], [0.285, 0.135, 0.114], [0.298, 0.09, 0.076]], 2.5, (x, y, z) => mix(br, hell, (z - 0.06) * 13 - Math.max(0, y - 0.12) * 10 - Math.abs(x) * 5)); add(mesh(f.geo, M('#ffffff')));
  for (const s of [1, -1]) { const e = auge(k, 0.08, { s, ring: '#6e4d30', pw: 0.5, ph: 0.72, px: -s * 0.006 }); for (const m of e) { m.scale.x *= 0.92; m.scale.y *= 1.1; m.position.y *= 1.1; } put(add, e, V3(s * 0.118, 0.248, 0.088), V3(s * 0.62, 0.16, 0.8).normalize()); }
  schnabel(k, f, 0, 0.205, 0.028, 0.042, 0.06, '#efb13a', '#c98a22');
}
/* Küken: runde Kuppel, zwei Punktaugen, spitzer Schnabel */
function kueken(k) {
  const { add, mesh, ball, M } = k, ge = C('#f2c94c'), hell = C('#f9e08a'), f = form([[-0.01, 0.186, 0.165], [0.04, 0.188, 0.168], [0.1, 0.184, 0.166, 0.003], [0.16, 0.172, 0.156, 0.003], [0.215, 0.149, 0.136], [0.258, 0.116, 0.106], [0.29, 0.074, 0.067], [0.303, 0.03, 0.028]], 2.1, (x, y, z) => mix(ge, hell, (0.1 - y) * 6)); add(mesh(f.geo, M('#ffffff')));
  for (const s of [1, -1]) put(add, [ball(0.0145, '#1d1a1c', 0, 0, 0, 1, 1, 0.6, 9), ball(0.0045, '#ffffff', -s * 0.004, 0.005, 0.008, 1, 1, 0.5, 6)], V3(s * 0.088, 0.21, f.front(0.088, 0.21)), f.out(s * 0.088, 0.21));
  schnabel(k, f, 0, 0.098, 0.056, 0.085, 0.115, '#f0862e', '#b8561a');
}
/* Schnabel mit flacher Unterkante und runder Oberseite; die Spitze zeigt nach vorn und etwas nach unten. y: Unterkante */
function schnabel({ add, mesh, M }, f, x, y, w, h, len, col, unten) {
  const n = 16, z = f.front(x, y + h * 0.3) - 0.012, o = C(col), u = C(unten), rings = [0, 0.18, 0.4, 0.62, 0.82, 0.95, 1].map(q => { const g = Math.sqrt(1 - q * q * 0.97), b = 1 - q * 0.9; return Array.from({ length: n }, (_, j) => { const a = j / n * 6.2832, c = Math.cos(a), s = Math.sin(a); return [x + s * w * g, y + (c > 0 ? c * h * b * g : c * h * 0.07) - q * q * h * 0.12, z + 0.012 + q * len - (1 - Math.min(1, q * 5)) * 0.012, c > -0.12 ? o : u]; }); });
  add(mesh(haut(rings, [false, true]), M('#ffffff')));
}

const BAU = { fisch, wurm, tukan, hammer, frosch, katze, eule, kueken };
export const buildHead = (id, kit) => BAU[id](kit);
