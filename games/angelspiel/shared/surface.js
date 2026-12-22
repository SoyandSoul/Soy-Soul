// Angelspiel – Pixel-Oberflächen für Pflanzen und Objekte (prozedural, 64 x 64 je Lage)
// RGB ist ein Faktor (128 = unverändert) auf die Grundfarbe, Alpha schneidet Blätter und Halme aus.
// Geometrie trägt dafür das Attribut aT = (u, v, Lage, Art): Art 0 = Fläche, 1 = ausgeschnittene Blattkarte.
import * as THREE from 'three';
const N = 64;
export const S = { PLAIN: 0, WOOD: 1, RINGS: 2, STONE: 3, CLOTH: 4, LEAF: 5, LEAF2: 6, NEEDLE: 7, GRASS: 8, FROND: 9, BARK: 10 };
// Schattentöne kippen ins Blaugrüne, Lichter ins Gelbe
const RAMP = [[0.26, 0.4, 0.56], [0.44, 0.58, 0.66], [0.74, 0.84, 0.8], [1.06, 1.06, 0.88], [1.46, 1.34, 0.86], [1.85, 1.66, 0.98]];
const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

function canvas(seed, cut) {
  const R = rng(seed), m = new Float32Array(N * N * 3).fill(1), a = new Uint8Array(N * N).fill(cut ? 0 : 255), w = v => ((v % N) + N) % N;
  const at = (x, y) => { x = Math.round(x); y = Math.round(y); if (cut && (x < 1 || y < 0 || x > N - 2 || y > N - 2)) return -1; return w(y) * N + w(x); };
  const put = (x, y, c) => { const i = at(x, y); if (i < 0) return; m[i * 3] = c[0]; m[i * 3 + 1] = c[1]; m[i * 3 + 2] = c[2]; a[i] = 255; };
  const mul = (x, y, r, g = r, b = r) => { const i = at(x, y); if (i < 0) return; m[i * 3] *= r; m[i * 3 + 1] *= g; m[i * 3 + 2] *= b; };
  const noise = (cx, cy = cx) => { const g = Array.from({ length: cx * cy }, R); return (x, y) => { x = w(x) / N * cx; y = w(y) / N * cy; const xi = x | 0, yi = y | 0, f = x - xi, h = y - yi, u = f * f * (3 - 2 * f), v = h * h * (3 - 2 * h), q = (i, j) => g[(j % cy) * cx + (i % cx)]; return (q(xi, yi) * (1 - u) + q(xi + 1, yi) * u) * (1 - v) + (q(xi, yi + 1) * (1 - u) + q(xi + 1, yi + 1) * u) * v; }; };
  const each = f => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) f(x, y); };
  return { R, m, a, put, mul, noise, each };
}
const tone = t => RAMP[Math.max(0, Math.min(RAMP.length - 1, Math.round(t)))];

/* ein Blatt: spitz zulaufend, Licht oben links, dunkle Unterkante */
function leaf(C, x, y, ang, len, wid, t) {
  const ca = Math.cos(ang), sa = Math.sin(ang), n = Math.ceil(len) + 1;
  for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
    const u = (i * ca + j * sa) / len, v = -i * sa + j * ca; if (u < -0.5 || u > 0.5) continue;
    const hw = wid * 0.5 * Math.sqrt(Math.max(0, 1 - 4 * u * u)) * (1.1 - u * 0.5); if (Math.abs(v) > hw + 0.25) continue;
    const edge = Math.abs(v) > hw - 0.75, low = j < -0.3; C.put(x + i, y + j, tone(edge && low ? t - 1.6 : edge && !low ? t + 0.6 : Math.abs(v) < 0.45 && wid > 4 ? t - 0.7 : t));
  }
}
function leaves(seed, len, wid, count) {
  const C = canvas(seed, true), R = C.R, c = N / 2, items = [];
  for (let i = 0; i < count; i++) { const a = i * 2.39996, r = Math.sqrt((i + 0.5) / count) * 25, k = i / count; items.push([c + Math.cos(a) * r + (R() - 0.5) * 4, c + Math.sin(a) * r + (R() - 0.5) * 4, a, R()]); }
  items.sort((p, q) => (p[1] - q[1]) + (p[3] - q[3]) * 26); // untere zuerst, damit helle obere darüberliegen
  for (const [x, y, a, q] of items) { const up = (y - c) / 25 * 0.9 - (x - c) / 25 * 0.45; leaf(C, x, y, a + (q - 0.5) * 1.5, len * (0.8 + q * 0.45), wid * (0.85 + q * 0.3), 2.3 + up * 1.5 + (q - 0.5) * 2.3); }
  return C;
}
const MAKE = [
  () => { const C = canvas(1), n = C.noise(8); C.each((x, y) => C.mul(x, y, 0.94 + Math.round(n(x, y) * 4) / 4 * 0.12 + (C.R() - 0.5) * 0.05)); return C; },
  () => { // Holz: Maserung entlang v, Fugen, Astlöcher
    const C = canvas(2), n = C.noise(16, 3), n2 = C.noise(6, 2), wob = C.noise(3, 4);
    C.each((x, y) => { const u = x + wob(x, y) * 5, g = n(u, y), h = n2(u, y); let v = 1 + (Math.round(g * 5) / 5 - 0.5) * 0.5 + (h - 0.5) * 0.4; const r = (Math.floor(u) % 9 + 9) % 9; if (r === 0) v *= 0.62; else if (r === 1) v *= 1.22; C.mul(x, y, v * 1.03, v, v * 0.94); });
    for (let i = 0; i < 4; i++) { const x = C.R() * N, y = C.R() * N; for (let j = -4; j <= 4; j++) for (let k = -3; k <= 3; k++) { const d = Math.hypot(k / 2.6, j / 4); if (d < 1) C.mul(x + k, y + j, d < 0.45 ? 0.5 : d > 0.8 ? 0.72 : 1.05); } }
    for (let i = 0; i < 26; i++) { const x = C.R() * N, y = C.R() * N, l = 5 + C.R() * 14, q = C.R() < 0.5 ? 0.72 : 1.2; for (let j = 0; j < l; j++) C.mul(x, y + j, q); }
    return C; },
  () => { const C = canvas(3); C.each((x, y) => { const d = Math.hypot((x % 16) - 7.5, (y % 16) - 7.5); C.mul(x, y, d > 7 ? 0.6 : Math.floor(d) % 2 ? 0.86 : 1.12); }); return C; },
  () => { // Stein: Platten mit hellen Oberkanten, Rissen und Sprenkeln
    const C = canvas(4), P = Array.from({ length: 13 }, () => [C.R() * N, C.R() * N, C.R()]), n = C.noise(9);
    C.each((x, y) => { let a = 1e9, b = 1e9, k = 0; for (const p of P) for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { const d = Math.hypot(x - p[0] - ox + (n(x, y) - 0.5) * 7, (y - p[1] - oy) * 1.25); if (d < a) { b = a; a = d; k = p[2]; } else if (d < b) b = d; }
      const e = b - a; let v = 0.9 + k * 0.24 + (Math.round(n(x + 20, y) * 4) / 4 - 0.5) * 0.24; if (e < 1.3) v *= 0.56; else if (e < 3) v *= 1.2; C.mul(x, y, v, v, v * (1.03 - k * 0.05)); });
    for (let i = 0; i < 90; i++) { const x = C.R() * N, y = C.R() * N, q = C.R() < 0.6 ? 0.78 : 1.24; C.mul(x, y, q); C.mul(x + 1, y, q); }
    return C; },
  () => { const C = canvas(5), n = C.noise(5); C.each((x, y) => { const v = (((x + y) % 2) ? 0.95 : 1.04) * (0.88 + Math.round(n(x, y) * 4) / 4 * 0.24); C.mul(x, y, v, v * 0.99, v * 0.97); if (x % 32 === 0) C.mul(x, y, 0.66); if (x % 32 === 2 && y % 4 < 2) C.mul(x, y, 1.3); }); return C; },
  () => leaves(6, 11, 6.2, 62),
  () => leaves(7, 8.5, 5.2, 84),
  () => { // Nadelzweig: oben am Stamm, Spitzen hängen nach unten
    const C = canvas(8, true), R = C.R;
    for (let row = 0; row < 7; row++) { const y0 = 12 + row * 7.4, half = 30 - row * 3.6, n = 15 - row; // unten breit, oben schmal
      for (let i = 0; i <= n; i++) { const k = i / n * 2 - 1, x = 32 + k * half + (R() - 0.5) * 3, l = 11 + R() * 5 - Math.abs(k) * 2, dx = k * 0.55, t = 1.5 + row * 0.24 + R() * 1.1;
        for (let j = 0; j < l; j++) { const q = j / l, wd = q > 0.82 ? 0 : 1; for (let s = -wd; s <= wd; s++) C.put(x + dx * j + s, y0 + 5 - j, tone(t + (q > 0.55 ? 1.25 : 0) + (s < 0 ? 0.5 : s > 0 ? -0.7 : 0))); } } }
    return C; },
  () => { // Grasbüschel: gebogene Halme
    const C = canvas(9, true), R = C.R, B = [];
    for (let i = 0; i < 27; i++) B.push([10 + i / 26 * 44 + (R() - 0.5) * 6, 22 + R() * 34 * (1 - Math.abs(i / 26 - 0.5) * 0.9), (i / 26 - 0.5) * 30 + (R() - 0.5) * 16, R()]);
    B.sort((a, b) => b[1] - a[1]);
    for (const [x, h, bend, q] of B) for (let j = 0; j < h; j++) { const k = j / h, xx = x + bend * k * k, wd = k < 0.35 ? 1.5 : k < 0.75 ? 1 : 0; for (let s = 0; s <= wd; s++) C.put(xx + s, j, tone(1.3 + k * 2.3 + q * 1.2 - (s ? 0.9 : 0))); }
    return C; },
  () => { // Farnwedel
    const C = canvas(10, true); for (let j = 0; j < 62; j++) { const k = j / 62, half = Math.sin(Math.min(1, k * 1.25 + 0.1) * Math.PI * 0.92) * 24 * (1 - k * 0.35) + 1; if (j % 5 === 0) for (const sd of [-1, 1]) for (let i = 0; i < half; i++) { const q = i / half; for (let s = 0; s < (q < 0.7 ? 3 : 2); s++) C.put(32 + sd * i, j + i * 0.42 - s, tone(3.4 - s * 1.1 + (sd < 0 ? 0.6 : 0) - (1 - k) * 0.7)); } C.put(32, j, tone(1.2)); }
    return C; },
  () => { const C = canvas(11), n = C.noise(12, 5), w2 = C.noise(4, 6); C.each((x, y) => { const u = x + w2(x, y) * 7, r = (Math.floor(u) % 7 + 7) % 7, g = n(x, y); let v = 0.86 + Math.round(g * 4) / 4 * 0.4; if (r === 0 || (r === 1 && g > 0.6)) v *= 0.5; else if (r === 2) v *= 1.28; C.mul(x, y, v, v * 0.98, v * 0.95); }); return C; }
];

let cached = null;
export function surfaceTexture() {
  if (cached) return cached;
  const L = MAKE.length, data = new Uint8Array(N * N * 4 * L);
  MAKE.forEach((f, k) => {
    const C = f(), o = k * N * N * 4; let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < N * N; i++) if (C.a[i]) { r += C.m[i * 3]; g += C.m[i * 3 + 1]; b += C.m[i * 3 + 2]; n++; }
    for (let i = 0; i < N * N; i++) { const on = C.a[i], v = on ? [C.m[i * 3], C.m[i * 3 + 1], C.m[i * 3 + 2]] : [r / n * 0.8, g / n * 0.8, b / n * 0.8]; for (let c = 0; c < 3; c++) data[o + i * 4 + c] = Math.max(0, Math.min(255, Math.round(v[c] * 128))); data[o + i * 4 + 3] = on; }
  });
  const t = new THREE.DataArrayTexture(data, N, N, L);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return cached = t;
}

/* Shader-Baustein: Oberfläche auf Toon- oder Tiefen-Material legen */
export function patchSurface(sh, U, depthOnly = false) {
  sh.uniforms.uST = U.uST; sh.uniforms.uSurf = U.uSurf;
  // Art 2+: Blattkarte dreht sich immer zum Betrachter; Größe und Drehung stecken in den Nachkommastellen
  sh.vertexShader = 'attribute vec4 aT; varying vec4 vT;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vT = aT;').replace('#include <project_vertex>', `#include <project_vertex>
    if (aT.w > 1.5) { float sz = (aT.w - 2.0) * 5.0, ro = (aT.z - floor(aT.z + 0.5)) * 3.0; vec2 co = (aT.xy * 2.0 - 1.0) * sz; co = mat2(cos(ro), sin(ro), -sin(ro), cos(ro)) * co;
      #ifdef USE_INSTANCING
        co *= length(instanceMatrix[0].xyz);
      #endif
      co *= length(modelMatrix[0].xyz); mvPosition.xy += co; gl_Position = projectionMatrix * mvPosition; }`);
  const head = 'precision highp sampler2DArray; uniform sampler2DArray uST; uniform float uSurf; varying vec4 vT;\n';
  if (depthOnly) { sh.fragmentShader = head + sh.fragmentShader.replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n if (vT.w > 0.5 && texture(uST, vec3(vT.xy, floor(vT.z + 0.5))).a < 0.4) discard;'); return; }
  sh.fragmentShader = head + sh.fragmentShader
    .replace('#include <color_fragment>', `#include <color_fragment>
      { vec4 sf = texture(uST, vec3(vT.xy, floor(vT.z + 0.5))); if (vT.w > 0.5 && sf.a < 0.4) discard; diffuseColor.rgb *= mix(vec3(1.0), sf.rgb * 1.992, vT.w > 0.5 ? max(uSurf, 0.55) : uSurf); }`)
    // Blattkarten: Licht nach der Rundung der Krone, nicht nach der Kartenseite
    .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;', 'float faceDirection = (gl_FrontFacing || vT.w > 0.5) ? 1.0 : - 1.0;'));
}
