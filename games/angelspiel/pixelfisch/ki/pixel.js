// Fisch-KI, Teil 1: Bild → freigestellter Fisch → detailliertes Pixel-Sprite
// Freisteller: neuronales Netz IS-Net (Apache-2.0), läuft komplett im Browser über onnxruntime-web (MIT).
import * as ort from './ort.wasm.min.mjs';
ort.env.wasm.wasmPaths = new URL('.', import.meta.url).href; ort.env.wasm.numThreads = 1; ort.env.logLevel = 'error';

let session = null;
export async function loadModel(onProgress = () => { }) {
  if (session) return session;
  const r = await fetch(new URL('freisteller.onnx', import.meta.url)); if (!r.ok) throw new Error('Freisteller nicht gefunden');
  const all = +r.headers.get('content-length') || 46740540, rd = r.body.getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; onProgress(Math.min(1, n / all)); }
  const buf = new Uint8Array(n); let o = 0; for (const p of parts) { buf.set(p, o); o += p.length; }
  return session = await ort.InferenceSession.create(buf, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
}
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const ctx2 = c => c.getContext('2d', { willReadFrequently: true });
export function toCanvas(img, max = 1280) {
  const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, k = Math.min(1, max / Math.max(w, h)), c = canvas(Math.round(w * k), Math.round(h * k));
  const g = ctx2(c); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height); return c;
}

/* ---------- 1. Fisch finden: Wahrscheinlichkeit je Bildpunkt ---------- */
export async function segment(src) {
  const s = await loadModel(), N = 1024, c = canvas(N, N), g = ctx2(c); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, N, N);
  const d = g.getImageData(0, 0, N, N).data, x = new Float32Array(3 * N * N);
  for (let i = 0; i < N * N; i++) { x[i] = d[i * 4] / 255 - 0.5; x[i + N * N] = d[i * 4 + 1] / 255 - 0.5; x[i + 2 * N * N] = d[i * 4 + 2] / 255 - 0.5; }
  const out = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, N, N]) }), a = out[s.outputNames[0]].data;
  let lo = Infinity, hi = -Infinity; for (let i = 0; i < N * N; i++) { if (a[i] < lo) lo = a[i]; if (a[i] > hi) hi = a[i]; }
  const W = src.width, H = src.height, r = new Float32Array(W * H), k = 1 / (hi - lo + 1e-6);
  for (let y = 0; y < H; y++) for (let X = 0; X < W; X++) { // bilinear zurück auf Bildgröße
    const u = Math.min(N - 1.001, (X + 0.5) * N / W - 0.5), v = Math.min(N - 1.001, (y + 0.5) * N / H - 0.5), x0 = Math.max(0, u | 0), y0 = Math.max(0, v | 0), fx = Math.max(0, u - x0), fy = Math.max(0, v - y0), i = y0 * N + x0;
    r[y * W + X] = (((a[i] * (1 - fx) + a[i + 1] * fx) * (1 - fy) + (a[i + N] * (1 - fx) + a[i + N + 1] * fx) * fy) - lo) * k;
  }
  return r;
}

/* ---------- Farbraum OKLab: Abstände wie das Auge sie sieht ---------- */
const LIN = new Float32Array(256); for (let i = 0; i < 256; i++) { const c = i / 255; LIN[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
export function lab(r, g, b) {
  r = LIN[r | 0]; g = LIN[g | 0]; b = LIN[b | 0];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
export function rgb(L, a, b) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
    .map(c => { c = Math.max(0, Math.min(1, c)); return Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055)); });
}

function dilate(m, W, H, r) { // quadratisch, in zwei Durchgängen
  const t = new Uint8Array(W * H), o = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) { let c = 0; for (let x = -r; x < W; x++) { if (x + r < W && m[y * W + x + r]) c++; if (x - r - 1 >= 0 && m[y * W + x - r - 1]) c--; if (x >= 0) t[y * W + x] = c > 0; } }
  for (let x = 0; x < W; x++) { let c = 0; for (let y = -r; y < H; y++) { if (y + r < H && t[(y + r) * W + x]) c++; if (y - r - 1 >= 0 && t[(y - r - 1) * W + x]) c--; if (y >= 0) o[y * W + x] = c > 0; } }
  return o;
}
function components(m, W, H) { // zusammenhängende Flächen
  const lab = new Int32Array(W * H), q = new Int32Array(W * H), size = [0];
  for (let s = 0; s < W * H; s++) if (m[s] && !lab[s]) {
    let h = 0, t = 0; const id = size.length; q[t++] = s; lab[s] = id;
    while (h < t) { const i = q[h++], x = i % W; for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < W * H && m[j] && !lab[j]) { lab[j] = id; q[t++] = j; } }
    size.push(t);
  }
  return { lab, size };
}

/* ---------- 2. Maske säubern, Flossen nachholen, Güte messen ---------- */
export function makeMask(src, prob, { thr = 0.42 } = {}) {
  const W = src.width, H = src.height, d = ctx2(src).getImageData(0, 0, W, H).data, n = W * H; let m = new Uint8Array(n);
  for (let i = 0; i < n; i++) m[i] = prob[i] > thr ? 1 : 0;
  let { lab: L, size } = components(m, W, H), tot = size.reduce((a, b) => a + b, 0), best = size.indexOf(Math.max(...size)); const main = tot ? size[best] / tot : 0;
  for (let i = 0; i < n; i++) m[i] = L[i] === best && best ? 1 : 0;
  // Ruhiger Hintergrund (Papier, weiße Wand)? Dann dürfen zarte Flossenspitzen direkt am Fisch über die Farbe dazukommen.
  const far = dilate(m, W, H, Math.round(W * 0.012)), ring = dilate(m, W, H, Math.round(W * 0.05)), s = [0, 0, 0], ss = [0, 0, 0]; let c = 0;
  for (let i = 0; i < n; i += 3) if (ring[i] && !far[i]) { const v = lab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); for (let k = 0; k < 3; k++) { s[k] += v[k]; ss[k] += v[k] * v[k]; } c++; }
  const bg = s.map(v => v / (c || 1)), sd = Math.sqrt(ss.reduce((a, v, k) => a + Math.max(0, v / (c || 1) - bg[k] ** 2), 0)), calm = c > 50 && sd < 0.075;
  if (calm) {
    const reach = dilate(m, W, H, Math.round(W * 0.02)), lim = Math.max(0.055, sd * 2.6), dist = i => { const v = lab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); return Math.hypot(v[0] - bg[0], (v[1] - bg[1]) * 1.6, (v[2] - bg[2]) * 1.6); };
    for (let i = 0; i < n; i++) if (reach[i] && !m[i] && (prob[i] > 0.12 || far[i]) && dist(i) > lim) m[i] = 1;
    // Papierreste am Rand wegnehmen, aber nie mitten im Fisch
    const inv = new Uint8Array(n); for (let i = 0; i < n; i++) inv[i] = m[i] ? 0 : 1; const edge = dilate(inv, W, H, Math.max(2, Math.round(W * 0.006)));
    for (let i = 0; i < n; i++) if (m[i] && edge[i] && prob[i] < 0.9 && dist(i) < lim * 0.55) m[i] = 0;
    ({ lab: L, size } = components(m, W, H)); best = size.indexOf(Math.max(...size)); for (let i = 0; i < n; i++) m[i] = L[i] === best && best ? 1 : 0;
  }
  const inv = new Uint8Array(n); for (let i = 0; i < n; i++) inv[i] = m[i] ? 0 : 1; // kleine Löcher schließen (Auge, Glanzstellen)
  const h = components(inv, W, H); for (let i = 0; i < n; i++) if (inv[i] && h.size[h.lab[i]] < W * H * 0.0012) m[i] = 1;
  return { m, W, H, calm, main, bg };
}

/* Lage und Güte: Achse, Seitenverhältnis, abgeschnitten? Farbe? Ein guter Kandidat ist ein einzelner, ganzer Fisch von der Seite */
export function analyse(src, M) {
  const { m, W, H } = M, d = ctx2(src).getImageData(0, 0, W, H).data; let c = 0, sx = 0, sy = 0, touch = 0, col = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (!m[i]) continue; c++; sx += x; sy += y; if (x < 2 || y < 2 || x > W - 3 || y > H - 3) touch++; const j = i * 4; col += Math.max(d[j], d[j + 1], d[j + 2]) - Math.min(d[j], d[j + 1], d[j + 2]); }
  if (c < 400) return { ok: false, score: 0, why: 'kein Fisch erkannt' };
  const cx = sx / c, cy = sy / c; let a = 0, b = 0, e = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m[y * W + x]) { const u = x - cx, v = y - cy; a += u * u; b += u * v; e += v * v; }
  let ang = 0.5 * Math.atan2(2 * b, a - e); if (ang > Math.PI / 2) ang -= Math.PI; if (ang < -Math.PI / 2) ang += Math.PI;
  const P = profile(M, cx, cy, ang), asp = P.len / P.high, area = c / (W * H), color = col / c;
  let sc = 1; const why = []; const pen = (f, t) => { sc *= f; if (f < 0.8) why.push(t); };
  pen(M.main > 0.93 ? 1 : M.main > 0.75 ? 0.7 : 0.35, 'mehrere Fische'); pen(asp < 1.6 ? 0.25 : asp < 2 ? 0.7 : asp > 16 ? 0.6 : 1, 'keine Seitenansicht'); pen(touch > W * 0.05 ? 0.35 : touch > 12 ? 0.75 : 1, 'abgeschnitten');
  pen(color < 14 ? 0.35 : color < 24 ? 0.75 : 1, 'fast schwarz-weiß'); pen(area < 0.04 ? 0.5 : area < 0.1 ? 0.85 : 1, 'sehr klein im Bild'); pen(Math.abs(ang) > 0.5 ? 0.6 : 1, 'schräg'); if (M.calm) sc = Math.min(1, sc * 1.1); else sc *= 0.88;
  return { ok: sc > 0.3, score: sc, why: why.join(', '), cx, cy, ang, asp, headRight: P.headRight, box: P.box, len: P.len, high: P.high };
}
function profile({ m, W, H }, cx, cy, ang) { // Dicke entlang der Körperachse. Schwanzseite = schmale Stelle vor der Flosse
  const co = Math.cos(ang), si = Math.sin(ang); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; const T = new Map();
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (m[y * W + x]) { const u = (x - cx) * co + (y - cy) * si, v = -(x - cx) * si + (y - cy) * co; if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v; const k = Math.round(u / 4); T.set(k, (T.get(k) || 0) + 1); }
  const len = u1 - u0, at = f => { let s = 0, n = 0; for (let k = Math.round((u0 + len * (f - 0.02)) / 4); k <= Math.round((u0 + len * (f + 0.02)) / 4); k++) { s += T.get(k) || 0; n++; } return s / n; };
  const neck = side => { let b = 1e9; for (let f = 0.08; f <= 0.36; f += 0.02) b = Math.min(b, at(side ? 1 - f : f)); return b; }, half = side => { let s = 0; for (let f = 0.12; f < 0.5; f += 0.03) s += at(side ? 1 - f : f); return s; };
  const nl = neck(0), nr = neck(1), r = (nl - nr) / (nl + nr + 1e-6), h = (half(1) - half(0)) / (half(0) + half(1) + 1e-6);
  return { len, high: v1 - v0, box: [u0, v0, u1, v1], headRight: r * -1 + h * 0.8 > 0 };
}

/* ---------- 3. Pixel-Sprite: Kopf rechts, gerade gerichtet, wenige satte Farben, farbige Kontur ---------- */
export const LEVELS = { fein: { w: 96, cols: 20, name: 'Fein' }, detail: { w: 136, cols: 28, name: 'Detailliert' }, sehr: { w: 184, cols: 36, name: 'Sehr detailliert' } };
export function pixelate(src, M, A, { w = 136, cols = 28, flip = false, sat = 1.22, contrast = 1, detail = 0.9 } = {}) {
  const { m, W, H } = M, d = ctx2(src).getImageData(0, 0, W, H).data, [u0, v0, u1, v1] = A.box, k = w / (u1 - u0), h = Math.max(8, Math.ceil((v1 - v0) * k)), co = Math.cos(A.ang), si = Math.sin(A.ang), right = A.headRight !== flip;
  const pw = w + 2, ph = h + 2, S = 4, acc = [new Float32Array(pw * ph), new Float32Array(pw * ph), new Float32Array(pw * ph)], cov = new Float32Array(pw * ph), dark = new Float32Array(pw * ph).fill(9);
  // Überabtasten: jede Zielzelle mittelt mindestens 4×4 Proben
  const ss = Math.max(S, Math.ceil(1 / k)), mirY = Math.cos(A.ang) < 0;
  for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) {
    let L = 0, a = 0, b = 0, c = 0, mn = 9; const o = (ty + 1) * pw + tx + 1;
    for (let j = 0; j < ss; j++) for (let i = 0; i < ss; i++) {
      let u = (tx + (i + 0.5) / ss) / k; if (!right) u = (u1 - u0) - u; const v = (ty + (j + 0.5) / ss) / k, U = u0 + u, V = v0 + v, x = Math.round(A.cx + U * co - V * si), y = Math.round(A.cy + U * si + V * co);
      if (x < 0 || y < 0 || x >= W || y >= H || !m[y * W + x]) continue; const q = (y * W + x) * 4, z = lab(d[q], d[q + 1], d[q + 2]); L += z[0]; a += z[1]; b += z[2]; c++; if (z[0] < mn) mn = z[0];
    }
    cov[o] = c / (ss * ss); if (c) { acc[0][o] = L / c; acc[1][o] = a / c; acc[2][o] = b / c; dark[o] = mn; }
  }
  const on = new Uint8Array(pw * ph); for (let i = 0; i < pw * ph; i++) on[i] = cov[i] >= 0.42 ? 1 : 0;
  { const C = components(on, pw, ph), b = C.size.indexOf(Math.max(...C.size)); for (let i = 0; i < pw * ph; i++) if (on[i] && C.lab[i] !== b) on[i] = 0; }
  // Zeichnung zurückholen: dunkle Schuppenlinien und Flossenstrahlen gehen beim Verkleinern sonst verloren
  const idx = []; for (let i = 0; i < pw * ph; i++) if (on[i]) idx.push(i);
  for (const i of idx) acc[0][i] += (dark[i] - acc[0][i]) * 0.16;
  const blur = new Float32Array(pw * ph); for (const i of idx) { let s = 0, c = 0; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) { const j = i + y * pw + x; if (j >= 0 && j < pw * ph && on[j]) { s += acc[0][j]; c++; } } blur[i] = s / c; }
  const Ls = idx.map(i => acc[0][i]).sort((p, q) => p - q), lo = Ls[Math.floor(Ls.length * 0.02)], hi = Ls[Math.floor(Ls.length * 0.985)], g = (0.95 - 0.2) / Math.max(0.25, hi - lo), mid = (lo + hi) / 2, gg = 1 + (Math.min(1.7, g) - 1) * 0.85 * contrast;
  const px = new Float32Array(idx.length * 3); let top = 1e9, bot = -1e9;
  idx.forEach((i, n) => { px[n * 3] = Math.max(0.1, Math.min(0.97, 0.575 + (acc[0][i] - mid) * gg + (acc[0][i] - blur[i]) * detail)); px[n * 3 + 1] = acc[1][i] * sat; px[n * 3 + 2] = acc[2][i] * sat; });
  // Farbpalette: k-Means++ im OKLab-Raum, kräftige Farben (rote Flossen, Augen) zählen mehr
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, N = idx.length, K = Math.min(cols, N), wt = new Float32Array(N); for (let n = 0; n < N; n++) wt[n] = 1 + Math.hypot(px[n * 3 + 1], px[n * 3 + 2]) * 9;
  const D = (n, c) => (px[n * 3] - c[0]) ** 2 + ((px[n * 3 + 1] - c[1]) * 1.8) ** 2 + ((px[n * 3 + 2] - c[2]) * 1.8) ** 2, cen = [[px[0], px[1], px[2]]], near = new Float32Array(N).fill(1e9);
  while (cen.length < K) { let t = 0; const c = cen[cen.length - 1]; for (let n = 0; n < N; n++) { near[n] = Math.min(near[n], D(n, c)); t += near[n] * wt[n]; } let r = rnd() * t, p = 0; for (let n = 0; n < N; n++) { r -= near[n] * wt[n]; if (r <= 0) { p = n; break; } } cen.push([px[p * 3], px[p * 3 + 1], px[p * 3 + 2]]); }
  const as = new Int16Array(N); for (let it = 0; it < 14; it++) { const s = cen.map(() => [0, 0, 0, 0]); for (let n = 0; n < N; n++) { let bi = 0, bd = 1e9; for (let c = 0; c < K; c++) { const q = D(n, cen[c]); if (q < bd) { bd = q; bi = c; } } as[n] = bi; const t = s[bi], w2 = wt[n]; t[0] += px[n * 3] * w2; t[1] += px[n * 3 + 1] * w2; t[2] += px[n * 3 + 2] * w2; t[3] += w2; } s.forEach((t, c) => { if (t[3]) cen[c] = [t[0] / t[3], t[1] / t[3], t[2] / t[3]]; }); }
  // Einzelne Störpixel an die Nachbarn angleichen, wenn die Farbe ohnehin ähnlich ist
  const at = new Int16Array(pw * ph).fill(-1); idx.forEach((i, n) => { at[i] = as[n]; });
  for (const i of idx) { const nb = [at[i - 1], at[i + 1], at[i - pw], at[i + pw]].filter(v => v >= 0); if (nb.length < 3 || nb.includes(at[i])) continue; const cnt = {}; nb.forEach(v => cnt[v] = (cnt[v] || 0) + 1); const [v, c] = Object.entries(cnt).sort((p, q) => q[1] - p[1])[0], A1 = cen[at[i]], B1 = cen[v]; if (c >= 2 && Math.hypot(A1[0] - B1[0], A1[1] - B1[1], A1[2] - B1[2]) < 0.09) at[i] = +v; }
  const out = new Uint8ClampedArray(pw * ph * 4), pal = cen.map(c => rgb(...c));
  for (const i of idx) { const c = pal[at[i]]; out.set([c[0], c[1], c[2], 255], i * 4); }
  // Farbige, dunkle Kontur statt Schwarz: passt zum Strich im Spiel
  for (let i = 0; i < pw * ph; i++) if (!on[i]) { const x = i % pw, nb = [x ? i - 1 : -1, x < pw - 1 ? i + 1 : -1, i - pw, i + pw].filter(j => j >= 0 && j < pw * ph && on[j]); if (!nb.length) continue; const s = [0, 0, 0]; nb.forEach(j => { const c = cen[at[j]]; for (let q = 0; q < 3; q++) s[q] += c[q] / nb.length; }); const c = rgb(0.2 + s[0] * 0.13, s[1] * 0.55, s[2] * 0.55); out.set([...c, 255], i * 4); }
  return { w: pw, h: ph, data: out, palette: pal };
}
export function spriteCanvas(sp, scale = 1) { const c = canvas(sp.w, sp.h); c.getContext('2d').putImageData(new ImageData(sp.data, sp.w, sp.h), 0, 0); if (scale === 1) return c; const b = canvas(sp.w * scale, sp.h * scale), g = b.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(c, 0, 0, b.width, b.height); return b; }
export function cutoutCanvas(src, M) { const c = canvas(M.W, M.H), g = ctx2(c); g.drawImage(src, 0, 0); const d = g.getImageData(0, 0, M.W, M.H); for (let i = 0; i < M.m.length; i++) if (!M.m[i]) d.data[i * 4 + 3] = 0; g.putImageData(d, 0, 0); return c; }
