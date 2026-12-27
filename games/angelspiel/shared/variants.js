// Angelspiel – seltene Varianten: färbt das normale Fischbild um, damit jede Art ohne neue Bilder auskommt.
// ENTWURF, noch nicht im Spiel eingebaut (Auswahl durch Noah steht aus). Vorschau: tools/tests/varianten-vorschau.py
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
/* ramp: Farben von dunkel nach hell. keep: Anteil der echten Farbe. back/side: Farben des Schattens im Wasser */
export const VARIANTS = {
  gold: { name: 'Gold', ramp: ['#4a2408', '#a35a0c', '#e39a1c', '#ffd34a', '#fff6bf'], back: '#e8a21e', side: '#ffe27a' },
  albino: { name: 'Albino', ramp: ['#c4566a', '#e9c2b6', '#f7e3d6', '#fff5ec', '#ffffff'], back: '#f0d8cc', side: '#ffffff' },
  mond: { name: 'Mondlicht', ramp: ['#0c0d38', '#23307e', '#3f6fc4', '#7fd4ec', '#eaffff'], glow: '#7fe3ff', back: '#4f8fe0', side: '#b6f6ff' },
  koi: { name: 'Koi', ramp: ['#5a4a48', '#b9aaa2', '#e6dbd0', '#f8f1e6', '#ffffff'], patch: [['#5c1606', '#b8360c', '#ec5e1a', '#ff8a3a', '#ffc489'], ['#0b0d12', '#1b1f28', '#2c323e', '#48505e', '#8590a0']], back: '#f0e6da', side: '#ff7a2a' },
  sturm: { name: 'Sturm', ramp: ['#14101f', '#2c2946', '#4b4d72', '#8088a8', '#d5def0'], bolt: ['#ffe96b', '#fffbe0'], glow: '#ffe45a', back: '#6a6f98', side: '#ffe45a' },
  tinte: { name: 'Tinte', ramp: ['#030407', '#0c0f16', '#1a2029', '#333d49', '#7d8d9b'], back: '#020304', side: '#2a323c' }
};
const mix = (R, t) => { const x = Math.max(0, Math.min(0.9999, t)) * (R.length - 1), i = x | 0, k = x - i; return R[i].map((v, j) => v + (R[i + 1][j] - v) * k); };
const hash = (x, y, s) => { const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return n - Math.floor(n); };
const noise = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hash(i, j, s) * (1 - a) + hash(i + 1, j, s) * a) * (1 - b) + (hash(i, j + 1, s) * (1 - a) + hash(i + 1, j + 1, s) * a) * b; };
/* Färbt eine Zeichenfläche um, auf der schon der normale Fisch liegt */
export function paintVariant(cv, kind, seed = 1) {
  const V = VARIANTS[kind]; if (!V) return cv; const g = cv.getContext('2d'), W = cv.width, H = cv.height, im = g.getImageData(0, 0, W, H), d = im.data, L = [], lum = i => (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 40) L.push(lum(i)); if (!L.length) return cv; L.sort((a, b) => a - b); const lo = L[L.length * 0.03 | 0], hi = L[L.length * 0.97 | 0], span = Math.max(0.08, hi - lo);
  const R = V.ramp.map(hex), P = V.patch && V.patch.map(p => p.map(hex)), B = V.bolt && V.bolt.map(hex), solid = (x, y) => x >= 0 && y >= 0 && x < W && y < H && im0[(y * W + x) * 4 + 3] > 110, im0 = d.slice();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; if (d[i + 3] < 8) continue; const t = (lum(i) - lo) / span; let c = mix(R, t);
    if (P) { const a = noise(x / 19, y / 15, seed), b = noise(x / 11 + 40, y / 9, seed + 3); if (a > 0.54) c = mix(P[0], t); else if (b > 0.74) c = mix(P[1], t); }
    if (B) { const e = Math.abs(noise(x / 13, y / 7, seed + 5) - 0.5); if (e < 0.022) c = B[1]; else if (e < 0.05) c = B[0]; }
    d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; }
  if (V.glow) { const G = hex(V.glow); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (solid(x, y) && !(solid(x - 1, y) && solid(x + 1, y) && solid(x, y - 1) && solid(x, y + 1))) { const i = (y * W + x) * 4; for (let j = 0; j < 3; j++) d[i + j] = d[i + j] * 0.35 + G[j] * 0.65; } }
  g.putImageData(im, 0, 0); return cv;
}
