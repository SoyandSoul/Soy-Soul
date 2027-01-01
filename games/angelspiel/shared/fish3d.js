// Angelspiel – schwimmende Fische fürs Aquarium: Aus dem Pixelbild wird ein gewölbter Körper, der sich beim Schwimmen schlängelt.
import * as THREE from 'three';
import { FISH_BY_ID } from './fishdata.js';
import { drawFishV as drawV, VARIANTS } from './variants.js';

export const uTimeA = { value: 0 }; // gemeinsame Uhr aller Becken
const FLAT = new Set(['flounder', 'plaice', 'turbot']), DRAWN = new Set(['eel', 'garfish', 'wels']); // auf den Tafeln gebogen: hier gestreckt gezeichnet
const hex = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }, mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
/* Aal, Hornhecht und Wels gestreckt zeichnen: w x h Bildpunkte, Maul rechts */
function drawLong(cv, id, kind) {
  const W = 150, H = id === 'wels' ? 52 : 30, L = FISH_BY_ID[id].look || {}, V = kind && VARIANTS[kind], B = hex(V ? V.back : { eel: '#3a3524', garfish: '#3f7a78', wels: '#4a4a34' }[id]), S = hex(V ? V.side : { eel: '#8a7434', garfish: '#d5e2e4', wels: '#9a9468' }[id]), U = V ? mix(S, [255, 255, 255], 0.5) : hex({ eel: '#d9c98a', garfish: '#f4fafa', wels: '#e0d8b4' }[id]); void L;
  cv.width = W; cv.height = H; const g = cv.getContext('2d'), px = (x, y, c, a = 1) => { g.fillStyle = `rgba(${c.map(v => Math.max(0, Math.min(255, v | 0))).join()},${a})`; g.fillRect(x, y, 1, 1); }, cy = H / 2 - 1, D = mix(B, [10, 10, 8], 0.55);
  const half = u => id === 'eel' ? 5.2 * Math.min(1, u * 5) ** 0.7 * (1 - Math.max(0, (u - 0.9) / 0.1) ** 2 * 0.45) : id === 'garfish' ? (u > 0.79 ? 1.5 - (u - 0.79) * 4 : 5 * Math.sin(Math.min(1, (u - 0.05) / 0.5) * Math.PI / 2) ** 0.7 * (1 - Math.max(0, (u - 0.6) / 0.19) ** 2 * 0.55)) : (2.2 + 10.5 * Math.max(0, Math.min(1, (u - 0.03) / 0.68)) ** 1.15) * (1 - Math.max(0, (u - 0.86) / 0.14) ** 2.2 * 0.62);
  for (let x = 2; x < W - 3; x++) {
    const u = (x - 2) / (W - 5), h = Math.max(0.6, half(u)), fin = id === 'eel' ? (u < 0.68 ? 2.6 * Math.min(1, (0.68 - u) * 9) : 0) : 0;
    for (let y = Math.floor(cy - h - fin); y <= cy + h + fin; y++) { const v = (y - cy) / h, n = ((x * 7919 + y * 104729) % 97) / 97; if (Math.abs(v) > 1) { px(x, y, mix(B, S, 0.35 + 0.25 * ((x >> 1) % 2)), 1); continue; } let c = v < -0.25 ? mix(B, S, (v + 1) / 1.5) : mix(S, U, (v + 0.25) / 1.25); if (id === 'wels' && n > 0.62) c = mix(c, D, 0.35); if (id === 'garfish' && Math.abs(v + 0.15) < 0.13 && u < 0.78) c = mix(c, [90, 200, 200], 0.55); if (Math.abs(v) > 1 - 1 / h) c = mix(c, D, 0.75); px(x, y, c); }
  }
  const tri = (pts, c) => { g.fillStyle = `rgb(${c.map(v => v | 0).join()})`; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); }, F = mix(B, S, 0.45);
  if (id === 'garfish') { tri([[10, cy], [0, cy - 8], [4, cy]], F); tri([[10, cy], [0, cy + 9], [4, cy]], F); tri([[26, cy - 4], [44, cy - 4], [28, cy - 10]], F); tri([[24, cy + 4], [46, cy + 4], [28, cy + 11]], F); }
  if (id === 'wels') { tri([[10, cy - 2], [0, cy - 8], [0, cy + 8], [10, cy + 2]], F); tri([[8, cy + 2], [84, cy + 9], [70, cy + 16], [14, cy + 9]], F); tri([[92, cy - 9], [99, cy - 11], [93, cy - 17]], F); tri([[104, cy + 7], [116, cy + 9], [100, cy + 17]], F); g.fillStyle = `rgb(${D.map(v => v | 0).join()})`; for (let i = 0; i < 26; i++) { g.fillRect(W - 9 - i, Math.round(cy - 3 - Math.sin(i / 26 * 2.4) * 11), 2, 1); g.fillRect(W - 12 - i, Math.round(cy + 7 + Math.sin(i / 18 * 2) * 6), 1, 1); } }
  if (id === 'eel') tri([[121, cy + 1], [113, cy + 5], [112, cy - 1]], F);
  const ex = id === 'garfish' ? 115 : id === 'eel' ? 140 : 135, ey = Math.round(cy - (id === 'wels' ? 3 : 2)); g.fillStyle = '#e8d890'; g.fillRect(ex, ey, 2, 2); g.fillStyle = '#0a0a0a'; g.fillRect(ex + 1, ey, 1, 1);
}
export function fishCanvas(id, kind) { const cv = document.createElement('canvas'); if (DRAWN.has(id)) drawLong(cv, id, kind); else drawV(cv, id, kind || null); return cv; }

/* Körper: Gitter über dem Bild, Dicke aus dem Abstand zum Umriss. Länge 1, Maul zeigt nach +z */
const NX = 26, NY = 13, bodies = {};
function buildBody(id, kind) {
  const key = id + (kind || ''); if (bodies[key]) return bodies[key]; const cv = fishCanvas(id, kind), W = cv.width, H = cv.height, d = cv.getContext('2d').getImageData(0, 0, W, H).data, on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && d[(y * W + x) * 4 + 3] > 90;
  let x0 = W, x1 = 0, y0 = H, y1 = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (on(x, y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); } if (x1 <= x0) return null;
  const BW = x1 - x0, BH = y1 - y0, flat = FLAT.has(id), dist = new Float32Array(BW * BH); for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) dist[y * BW + x] = on(x + x0, y + y0) ? 1e3 : 0; // Abstand zum Rand, zwei Durchgänge
  const at = (x, y) => x < 0 || y < 0 || x >= BW || y >= BH ? 0 : dist[y * BW + x]; for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) if (dist[y * BW + x]) dist[y * BW + x] = Math.min(dist[y * BW + x], at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + 1.4, at(x + 1, y - 1) + 1.4); for (let y = BH - 1; y >= 0; y--) for (let x = BW - 1; x >= 0; x--) if (dist[y * BW + x]) dist[y * BW + x] = Math.min(dist[y * BW + x], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + 1.4, at(x - 1, y + 1) + 1.4);
  const mx = dist.reduce((a, b) => Math.max(a, b), 0), wMax = flat ? 0.022 : Math.min(0.085, mx / BW * 0.62), sc = 1 / BW, P = [], U = [], I = [], idx = {};
  const cell = (i, j) => { for (let y = Math.floor(j / NY * BH); y < Math.ceil((j + 1) / NY * BH); y++) for (let x = Math.floor(i / NX * BW); x < Math.ceil((i + 1) / NX * BW); x++) if (at(x, y)) return true; return false; };
  const vert = (i, j, s) => { const k = i + ',' + j + ',' + s; if (idx[k] != null) return idx[k]; const x = i / NX * BW, y = j / NY * BH, t = Math.min(1, at(Math.min(BW - 1, x | 0), Math.min(BH - 1, y | 0)) / mx), w = wMax * Math.sqrt(1 - (1 - t) ** 2) * s, z = x * sc - 0.5, h = (BH / 2 - y) * sc; flat ? P.push(h, w + 0.012, z) : P.push(w, h, z); U.push((x + x0) / W, 1 - (y + y0) / H); return idx[k] = P.length / 3 - 1; };
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) if (cell(i, j)) for (const s of [1, -1]) { const a = vert(i, j, s), b = vert(i + 1, j, s), c = vert(i + 1, j + 1, s), e = vert(i, j + 1, s); I.push(a, e, b, b, e, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  // Normalen: nach außen gewölbt, je Seite
  const N = new Float32Array(P.length); for (let i = 0; i < P.length; i += 3) { const a = flat ? 1 : 0, b = flat ? 0 : 1, n = [0, 0, 0]; n[a] = P[i + a] - (flat ? 0.012 : 0) >= 0 ? 0.7 : -0.7; n[b] = P[i + b] / (BH * sc) * 1.7; const l = Math.hypot(...n); N[i] = n[0] / l; N[i + 1] = n[1] / l; N[i + 2] = n[2] / l; } g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  const tex = new THREE.CanvasTexture(cv); tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.colorSpace = THREE.SRGBColorSpace;
  return bodies[key] = { g, tex, flat, h: BH * sc, long: id === 'eel' ? 1 : 0 };
}
/* Lichtnetz (Kaustik) und Tiefenfärbung, gemeinsam für Fische, Pflanzen und Rückwand */
export const WATER_GLSL = `
  uniform float uT; uniform vec3 uWater, uGlass, uGlassN; uniform float uDen;
  float cst(vec2 p){ p *= 1.35; float t = uT * 0.55; vec2 q = p; float c = 0.0; for (int i = 0; i < 3; i++) { q = p + vec2(cos(t - q.x) + sin(t + q.y), sin(t - q.y) + cos(t + q.x)) * 0.9; c += 1.0 / length(vec2(sin(q.x + t) + 0.05, cos(q.y + t) + 0.05) * 7.0); p += 2.3; t *= 1.25; } return clamp(c * 0.55, 0.0, 1.0); }
  vec3 inWater(vec3 c, vec3 w){ float d = uGlassN.x == 0.0 && uGlassN.z == 0.0 ? length(w - cameraPosition) * 0.55 : max(0.0, dot(uGlass - w, uGlassN)); return mix(c, uWater, 1.0 - exp(-d * uDen)); }`;
const FV = `varying vec2 vU; varying vec3 vN, vW; uniform float uT, uPh, uFl, uSwim, uBend, uLong;
  void main(){ vU = uv; vec3 p = position; float k = 0.5 - p.z, a = (0.012 + 0.085 * k * k) * (1.0 + uLong * 1.3) * (0.35 + uSwim * 0.65), s = sin(uT * 0.0 + uPh - k * (4.2 + uLong * 5.0)) * a + uBend * k * k * 0.35; if (uFl > 0.5) p.y += sin(uPh * 1.6 - k * 7.0) * 0.016 * (0.3 + uSwim); else p.x += s;
    vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FF = `varying vec2 vU; varying vec3 vN, vW; uniform sampler2D tF; uniform vec3 uTint; uniform float uGlow; ` + WATER_GLSL + `
  void main(){ vec4 t = texture2D(tF, vU); if (t.a < 0.5) discard; float l = 0.62 + 0.42 * clamp(vN.y * 0.75 + 0.45, 0.0, 1.0); l = floor(l * 9.0 + 0.5) / 9.0; vec3 c = t.rgb * uTint * l * 1.35; c += c * cst(vW.xz * 0.9 + vW.y * 0.3) * 0.55 * clamp(vN.y + 0.7, 0.0, 1.0); c = inWater(c, vW); gl_FragColor = vec4(c + t.rgb * uGlow, 1.0); }`;
/* tank: { uWater, uGlass, uGlassN, uDen } als Uniform-Werte. Gibt ein Mesh zurück, Länge in Metern = scale */
export function makeFish3(id, kind, len, tank, tint) {
  const B = buildBody(id, kind); if (!B) return null;
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: FV, fragmentShader: FF, uniforms: { uT: uTimeA, tF: { value: B.tex }, uPh: { value: Math.random() * 6.28 }, uFl: { value: B.flat ? 1 : 0 }, uSwim: { value: 1 }, uBend: { value: 0 }, uLong: { value: B.long }, uTint: { value: new THREE.Color(...(tint || [1, 1, 1])) }, uGlow: { value: 0 }, ...tank } });
  const o = new THREE.Mesh(B.g, m); o.scale.setScalar(len); o.userData = { id, kind, flat: B.flat, h: B.h * len, L: len }; o.rotation.order = 'YXZ'; return o;
}
export const showLen = cm => 0.3 + cm / 100 * 0.88; // kleine Fische etwas größer als in echt, sonst sieht man sie nicht
