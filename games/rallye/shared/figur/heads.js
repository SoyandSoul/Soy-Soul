// Kopie aus games/angelspiel/shared, erzeugt von tools/figur.mjs. Nicht hier ändern.
// Angelspiel – Sonderköpfe nach Noahs Bleistiftskizzen: Fischkopf und Regenwurm mit Zylinder. Nur im Testmodus wählbar.
// Maße wie der Menschenkopf: Halsansatz bei y = 0, vorn ist +z. Haare, Bart, Hut und Ohren fallen weg, Hände und Hals bekommen die Farbe skin.
import * as THREE from '../../lib/three.module.min.js';

export const HEADS = { fisch: 'Fischkopf', wurm: 'Regenwurm' };
/* skin: Hände und Hals, lamp: Sitz der Stirnlampe [Höhe, Umfang, nach vorn, Breite des Bands] */
export const HEAD_LOOK = { fisch: { skin: '#62ab9f', lamp: [0.347, 0.142, 0.026, 0.74] }, wurm: { skin: '#d9837f', lamp: [0.452, 0.088, 0.006, 1] } };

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
export const buildHead = (id, kit) => (id === 'fisch' ? fisch : wurm)(kit);
