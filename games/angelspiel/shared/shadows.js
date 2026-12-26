// Angelspiel – Umrisse der Fische im Wasser, von oben gesehen. Alle Formen liegen in einem Bild (eine Kachel je Form),
// die Fläche darüber wird im Wasser gebogen. Rot = Umriss, Grün = Helligkeit (Rückenlinie, Muster).
import * as THREE from 'three';
import { FISH_BY_ID } from './fishdata.js';
const TW = 64, TH = 128; // Kachel: Kopf oben, Länge 1 = 120 Pixel
/* Form: w = [Stelle von Kopf 0 bis Schwanzansatz 1, halbe Breite], tail/fins = Flossen, wave = [Ausschlag, Wellen], mark = Muster */
export const SHAPES = [
  { key: 'weissfisch', end: 0.84, w: [[0, 0.004], [0.06, 0.05], [0.2, 0.095], [0.4, 0.105], [0.65, 0.07], [0.88, 0.028], [1, 0.022]], tail: ['gabel', 0.105], fins: [[0.3, 0.085, 0.13]], wave: [0.13, 5] },
  { key: 'karpfen', end: 0.85, w: [[0, 0.02], [0.07, 0.08], [0.22, 0.145], [0.42, 0.165], [0.66, 0.115], [0.88, 0.042], [1, 0.034]], tail: ['rund', 0.115], fins: [[0.27, 0.12, 0.17], [0.6, 0.06, 0.1]], wave: [0.1, 4.5], mark: 'schuppen' },
  { key: 'hecht', end: 0.9, w: [[0, 0.022], [0.1, 0.034], [0.2, 0.058], [0.45, 0.066], [0.72, 0.056], [0.9, 0.028], [1, 0.02]], tail: ['gabel', 0.08], fins: [[0.24, 0.05, 0.07], [0.76, 0.075, 0.1]], wave: [0.09, 5.5], mark: 'flecken' },
  { key: 'forelle', end: 0.88, w: [[0, 0.012], [0.07, 0.052], [0.22, 0.08], [0.45, 0.084], [0.7, 0.058], [0.9, 0.03], [1, 0.03]], tail: ['gerade', 0.09], fins: [[0.27, 0.07, 0.12], [0.62, 0.05, 0.07]], wave: [0.12, 5.5], mark: 'punkte' },
  { key: 'barsch', end: 0.85, w: [[0, 0.012], [0.08, 0.068], [0.24, 0.115], [0.42, 0.11], [0.68, 0.066], [0.9, 0.03], [1, 0.026]], tail: ['gerade', 0.085], fins: [[0.3, 0.1, 0.12]], wave: [0.12, 5], mark: 'streifen' },
  { key: 'wels', end: 0.95, w: [[0, 0.055], [0.06, 0.105], [0.16, 0.125], [0.28, 0.1], [0.5, 0.066], [0.75, 0.042], [1, 0.022]], tail: ['rund', 0.045], fins: [[0.22, 0.09, 0.15]], wave: [0.17, 6.5], mark: 'flecken', barbels: true },
  { key: 'aal', end: 0.98, w: [[0, 0.014], [0.04, 0.03], [0.15, 0.036], [0.6, 0.034], [0.9, 0.022], [1, 0.006]], fins: [[0.13, 0.03, 0.045]], wave: [0.2, 11] },
  { key: 'platt', end: 0.86, w: [[0, 0.02], [0.08, 0.09], [0.28, 0.2], [0.5, 0.235], [0.74, 0.17], [0.92, 0.06], [1, 0.038]], tail: ['rund', 0.085], fins: [], wave: [0.05, 6], mark: 'punkte', fringe: true },
  { key: 'stoer', end: 0.86, w: [[0, 0.004], [0.08, 0.026], [0.16, 0.06], [0.32, 0.082], [0.6, 0.06], [0.88, 0.028], [1, 0.02]], tail: ['sichel', 0.12], fins: [[0.22, 0.06, 0.13], [0.7, 0.045, 0.075]], wave: [0.12, 5], mark: 'platten' },
  { key: 'nadel', end: 0.92, w: [[0, 0.004], [0.2, 0.012], [0.27, 0.03], [0.5, 0.036], [0.8, 0.028], [1, 0.012]], tail: ['gabel', 0.055], fins: [[0.32, 0.03, 0.05], [0.8, 0.04, 0.055]], wave: [0.1, 8] }
];
const IDX = Object.fromEntries(SHAPES.map((s, i) => [s.key, i]));
const BY_ID = {
  karpfen: ['carp', 'crucian', 'gibel', 'bream', 'silverbream', 'tench'], hecht: ['pike'], barsch: ['perch', 'ruffe', 'zander', 'seabass', 'stickleback'], wels: ['wels', 'burbot', 'cod', 'loach'],
  forelle: ['browntrout', 'rainbowtrout', 'grayling', 'whitefish', 'brooktrout', 'char', 'seatrout', 'salmon', 'smelt', 'whiting', 'saithe'], aal: ['eel'], platt: ['flounder', 'plaice', 'turbot'], stoer: ['sturgeon'], nadel: ['garfish']
};
const KEY = {}; for (const k in BY_ID) for (const id of BY_ID[k]) KEY[id] = IDX[k];
export const shapeOf = id => KEY[id] ?? 0;
/* Breite je Art innerhalb derselben Form: Hering schmal, Brasse breit */
const WIDE = { bleak: 0.82, herring: 0.88, mackerel: 0.92, dace: 0.9, nase: 0.92, barbel: 0.9, asp: 0.95, tench: 0.88, crucian: 1.06, zander: 0.8, burbot: 0.8, cod: 0.95, smelt: 0.8, grayling: 0.95, salmon: 1.1, turbot: 1.15 };
export const widthOf = id => WIDE[id] ?? 1;

/* Farben: Rücken der Art, stark abgedunkelt, damit der Fisch ein Schatten bleibt. v = -1 bis 1, kleiner Unterschied je Tier */
const DARK = new THREE.Color('#04121c'), _a = new THREE.Color(), _h = {};
const TINT = { rudd: '#6a4a26', carp: '#6b4a1c', crucian: '#7a5a1e', tench: '#34501e', perch: '#44601f', pike: '#35551f', brooktrout: '#5c4222', char: '#5a4630', browntrout: '#5a4a22', mackerel: '#1f5a6a', herring: '#35587a', garfish: '#1f6a58', plaice: '#6e4f26', bleak: '#4c7386', gibel: '#5c605a' };
export function shadowTint(id, v, back, side) {
  const L = FISH_BY_ID[id]?.look || {}; back.set(TINT[id] || L.back || '#2a3a40').lerp(DARK, 0.42); side.set(L.side || '#8a9a9a').lerp(_a.set(TINT[id] || L.back || '#2a3a40'), 0.45).lerp(DARK, 0.3);
  back.getHSL(_h); back.setHSL((_h.h + v * 0.02 + 1) % 1, _h.s, Math.max(0, _h.l * (1 + v * 0.22))); side.getHSL(_h); side.setHSL(_h.h, _h.s, _h.l * (1 + v * 0.18));
}

export function drawShape(g, S, ox) {
  const cx = ox + TW / 2, X = w => w * 120, Y = k => 4 + k * S.end * 120, half = k => { for (let i = 1; i < S.w.length; i++) if (k <= S.w[i][0]) { const [a, p] = S.w[i - 1], [b, q] = S.w[i], t = (k - a) / (b - a), e = t * t * (3 - 2 * t); return p + (q - p) * (t * 0.5 + e * 0.5); } return S.w.at(-1)[1]; };
  const body = (s = 1) => { g.beginPath(); for (let i = 0; i <= 40; i++) g.lineTo(cx - X(half(i / 40)) * s, Y(i / 40)); for (let i = 40; i >= 0; i--) g.lineTo(cx + X(half(i / 40)) * s, Y(i / 40)); g.closePath(); };
  const col = v => g.fillStyle = `rgb(255,${v},0)`, tri = (...p) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); };
  g.save(); g.beginPath(); g.rect(ox, 0, TW, TH); g.clip(); col(20);
  if (S.fringe) { g.save(); g.fillStyle = 'rgb(255,70,0)'; body(1.16); g.fill(); g.restore(); }
  for (const [k, w0, w1] of S.fins || []) for (const s of [-1, 1]) { const y = Y(k), L = (w1 - w0) * 120; col(45); tri(cx + s * X(w0 * 0.6), y - 3, cx + s * X(w1), y + L * 1.1 + 3, cx + s * X(w1 * 0.86), y + L * 1.5 + 5, cx + s * X(w0 * 0.55), y + 9); }
  if (S.tail) { const [t, w] = S.tail, y = Y(1) - 3, b = 124, r = X(S.w.at(-1)[1]); col(40);
    if (t === 'gabel') { tri(cx - r, y, cx - X(w), b, cx, b - 7, cx + X(w), b, cx + r, y); }
    if (t === 'gerade') tri(cx - r, y, cx - X(w), b - 1, cx, b - 3, cx + X(w), b - 1, cx + r, y);
    if (t === 'rund') { g.beginPath(); g.moveTo(cx - r, y); g.quadraticCurveTo(cx - X(w) * 1.25, b - 3, cx, b); g.quadraticCurveTo(cx + X(w) * 1.25, b - 3, cx + r, y); g.fill(); }
    if (t === 'sichel') tri(cx - r, y, cx - X(w), b, cx - 1, y + 7, cx + X(w) * 0.45, b - 7, cx + r, y); }
  col(0); body(); g.fill();
  if (S.barbels) { g.strokeStyle = 'rgb(255,0,0)'; g.lineWidth = 2.2; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx + s * 5, Y(0.02)); g.quadraticCurveTo(cx + s * 20, Y(-0.02), cx + s * 27, Y(0.17)); g.stroke(); } }
  // Zeichnung nur auf dem Körper
  g.save(); body(0.96); g.clip(); const R = i => { const x = Math.sin(i * 127.1 + S.end * 311) * 43758.5; return x - Math.floor(x); };
  for (const s of [-1, 1]) { col(95); g.beginPath(); for (let i = 0; i <= 20; i++) g.lineTo(cx + s * X(half(i / 20)), Y(i / 20)); for (let i = 20; i >= 0; i--) g.lineTo(cx + s * X(half(i / 20)) * 0.62, Y(i / 20)); g.fill(); } // hellere Flanken
  if (S.mark === 'streifen') { col(190); for (let i = 0; i < 5; i++) g.fillRect(ox, Y(0.22 + i * 0.145), TW, 5); }
  if (S.mark === 'schuppen') { col(150); for (let y = 0; y < 14; y++) for (let x = -5; x <= 5; x++) { g.beginPath(); g.arc(cx + (x + (y & 1) / 2) * 7, Y(0.24) + y * 5.4, 1.5, 0, 7); g.fill(); } }
  if (S.mark === 'punkte' || S.mark === 'flecken') { const big = S.mark === 'flecken'; col(big ? 165 : 185); for (let i = 0; i < (big ? 26 : 34); i++) { g.beginPath(); g.ellipse(cx + (R(i) - 0.5) * X(0.36), Y(0.18 + R(i + 50) * 0.78), big ? 3.4 : 1.9, big ? 2.2 : 1.9, 0, 0, 7); g.fill(); } }
  if (S.mark === 'platten') { col(180); for (let i = 0; i < 10; i++) for (const s of [-1, 0, 1]) tri(cx + s * X(half(0.2 + i * 0.075)) * 0.72, Y(0.2 + i * 0.075) - 3, cx + s * X(half(0.2 + i * 0.075)) * 0.72 + 2.4, Y(0.2 + i * 0.075), cx + s * X(half(0.2 + i * 0.075)) * 0.72, Y(0.2 + i * 0.075) + 3, cx + s * X(half(0.2 + i * 0.075)) * 0.72 - 2.4, Y(0.2 + i * 0.075)); }
  g.restore(); g.restore();
}
export function shapeAtlas() {
  const cv = document.createElement('canvas'); cv.width = TW * SHAPES.length; cv.height = TH; const g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, TH); SHAPES.forEach((s, i) => drawShape(g, s, i * TW)); return cv;
}
/* Netz und Material für bis zu max Fische. Eigenschaften je Fisch: aA = Deckkraft, Schlag, Form, Phase; aB/aS = Farben */
export function shadowMesh(max) {
  const g = new THREE.PlaneGeometry(TW / 120, TH / 120, 2, 16); g.rotateX(-Math.PI / 2); g.rotateY(Math.PI); // Kopf nach +z
  const at = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }, aA = at('aA', 4), aB = at('aB', 3), aS = at('aS', 3);
  const tex = new THREE.CanvasTexture(shapeAtlas()); tex.generateMipmaps = false; tex.minFilter = tex.magFilter = THREE.LinearFilter; const N = SHAPES.length;
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uL: { value: 1 }, uM: { value: tex }, uW: { value: SHAPES.map(s => new THREE.Vector2(...s.wave)) } },
    vertexShader: `attribute vec4 aA; attribute vec3 aB, aS; varying vec2 vU; varying float vA; varying vec3 vB, vS; uniform float uT; uniform vec2 uW[${N}];
      void main(){ vA = aA.x; vB = aB; vS = aS; int k = int(aA.z + 0.5); vU = vec2((aA.z + uv.x) / ${N}.0, uv.y); vec3 p = position; vec2 w = uW[k]; float b = clamp(0.42 - p.z, 0.0, 1.0); p.x += sin(uT * aA.y + p.z * w.y + aA.w) * w.x * (b * b + (w.y > 9.0 ? 0.22 : 0.0)); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform sampler2D uM; uniform float uL; varying vec2 vU; varying float vA; varying vec3 vB, vS; void main(){ vec4 t = texture2D(uM, vU); float a = smoothstep(0.3, 0.62, t.r); if (a < 0.02) discard; float s = t.g / max(t.r, 0.3); gl_FragColor = vec4(mix(vB, vS, clamp(s, 0.0, 1.0) * 0.75) * uL, vA * a); }` });
  const mesh = new THREE.InstancedMesh(g, mat, max); mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.count = 0; return { mesh, mat, aA, aB, aS };
}
