// Gegenstände auf einem Tischfoto finden: Umriss, Name, Höhe. Läuft ganz im Browser, das Foto verlässt das Gerät nicht.
// Drei Quellen: Vergleich mit der Tischoberfläche (klassisch), Objekterkennung für Namen, Antipp-Segmentierung für genaue Umrisse.
// Laufzeit und Modelle liegen in lib/erkennung und werden erst bei Bedarf geladen (rund 25 MB).
import * as F from './foto.js?v=0.7.1';

const { min, max, abs, sqrt, hypot, floor, ceil, round, log } = Math;
const klemme = (v, a, b) => v < a ? a : v > b ? b : v;
const ORT = new URL('../lib/erkennung/', import.meta.url).href;
// kurz dem Browser Luft lassen, ohne auf den nächsten Bildwechsel zu warten
const pause = () => new Promise(r => { const k = new MessageChannel(); k.port1.onmessage = () => { k.port1.close(); r(); }; k.port2.postMessage(0); });
const leinwand = (w, h) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); return [c, c.getContext('2d', { willReadFrequently: true })]; };

// ---------- Laden ----------
let laden = null, seg = null, det = null;
async function hole(name, melde) { // mit Fortschritt
  const a = await fetch(ORT + name); if (!a.ok) throw new Error(`${name}: ${a.status}`);
  const teile = [], l = a.body?.getReader(); let n = 0; if (!l) return new Uint8Array(await a.arrayBuffer());
  for (;;) { const { done, value } = await l.read(); if (done) break; teile.push(value); melde(n += value.length); }
  const r = new Uint8Array(n); n = 0; for (const t of teile) { r.set(t, n); n += t.length; } return r;
}
// Lädt Laufzeit und Modelle, einmalig. onProgress bekommt 0..1. false, wenn gar nichts geht (dann bleibt der klassische Weg).
export function lade(onProgress) {
  const melde = v => { try { onProgress?.(klemme(v, 0, 1)); } catch { /* Anzeige darf nie stören */ } };
  if (laden) return laden.then(ok => { melde(1); return ok; });
  laden = (async () => {
    const GR = { 'vision_wasm_internal.wasm': 11.2e6, 'magic_touch.tflite': 6.2e6, 'efficientdet_lite2.tflite': 7.5e6 }, da = {}, stand = () => melde(.92 * Object.values(da).reduce((a, b) => a + b, 0) / 24.9e6);
    const lad = n => hole(n, b => { da[n] = min(b, GR[n]); stand(); }).catch(e => { console.warn('Erkennung:', e.message); return null; });
    const [V, wasm, tippen, objekte] = await Promise.all([import(ORT + 'vision_bundle.js').catch(() => null), ...Object.keys(GR).map(lad)]);
    if (!V || !wasm || !(tippen || objekte)) { laden = null; return false; }
    const adr = URL.createObjectURL(new Blob([wasm], { type: 'application/wasm' })), dateien = { wasmLoaderPath: ORT + 'vision_wasm_internal.js', wasmBinaryPath: adr };
    const bau = async (Art, modell, wege, o, pruefe) => {
      if (!modell) return null; const pfad = URL.createObjectURL(new Blob([modell]));
      try { for (const delegate of wege) try { const t = await Art.createFromOptions(dateien, { baseOptions: { modelAssetPath: pfad, delegate }, ...o }); await pause(); if (!pruefe || pruefe(t)) return t; t.close(); } catch (e) { console.warn('Erkennung:', delegate, e?.message || e); } } finally { URL.revokeObjectURL(pfad); }
      return null;
    };
    // Grafikkarte zuerst, wenn sie ein Probebild richtig löst, sonst Prozessor
    seg = await bau(V.InteractiveSegmenter, tippen, mitGrafik() ? ['GPU', 'CPU'] : ['CPU'], { outputConfidenceMasks: true, outputCategoryMask: false }, probebild); melde(.96);
    det = await bau(V.ObjectDetector, objekte, ['CPU'], { scoreThreshold: .14, maxResults: 30 }); URL.revokeObjectURL(adr); melde(1);
    if (!seg && !det) { laden = null; return false; } return true;
  })().catch(e => { console.warn('Erkennung:', e?.message || e); laden = null; return false; });
  return laden;
}
// dunkle Scheibe auf hellem Grund muss als Scheibe herauskommen
function probebild(t) {
  const [c, x] = leinwand(SEITE, SEITE); x.fillStyle = '#d8d2c6'; x.fillRect(0, 0, SEITE, SEITE); x.fillStyle = '#23374d'; x.beginPath(); x.arc(256, 256, 120, 0, 7); x.fill();
  const r = t.segment(c, { keypoint: { x: .5, y: .5 } }), m = r.confidenceMasks[0].getAsFloat32Array(); let s = 0, u = 0; for (let i = 0; i < m.length; i += 5) { const a = m[i] > .5, b = hypot(i % SEITE - 256, floor(i / SEITE) - 256) < 120; s += a && b; u += a || b; } r.close?.(); return s > .8 * u;
}
// echte Grafikkarte? Software-WebGL ist langsamer als der Prozessorweg
function mitGrafik() {
  try { const g = document.createElement('canvas').getContext('webgl2'); if (!g) return false; const i = g.getExtension('WEBGL_debug_renderer_info'), n = String(g.getParameter(i ? i.UNMASKED_RENDERER_WEBGL : g.RENDERER)); g.getExtension('WEBGL_lose_context')?.loseContext(); return !/swiftshader|llvmpipe|software|basic render/i.test(n); } catch { return false; }
}

// ---------- Bildwerkzeug ----------
const LIN = Float32Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
const KUB = Float32Array.from({ length: 4098 }, (_, i) => { const t = i / 4096; return t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; });
function lab(d, n) { // Farben, deren Abstand dem Auge entspricht
  const L = new Float32Array(n), A = new Float32Array(n), B = new Float32Array(n);
  for (let i = 0; i < n; i++) { const r = LIN[d[i * 4]], g = LIN[d[i * 4 + 1]], b = LIN[d[i * 4 + 2]], x = KUB[((.4339 * r + .3762 * g + .1899 * b) * 4096 + .5) | 0], y = KUB[((.2126 * r + .7152 * g + .0722 * b) * 4096 + .5) | 0], z = KUB[((.0177 * r + .1095 * g + .8728 * b) * 4096 + .5) | 0]; L[i] = 116 * y - 16; A[i] = 500 * (x - y); B[i] = 200 * (y - z); }
  return [L, A, B];
}
function weich(a, w, h, r, mal = 2) { // Kastenfilter
  const n = 2 * r + 1; for (let k = 0; k < mal; k++) {
    const b = new Float32Array(w * h), c = new Float32Array(w * h);
    for (let y = 0; y < h; y++) { let s = 0; const z = y * w; for (let x = -r; x <= r; x++) s += a[z + klemme(x, 0, w - 1)]; for (let x = 0; x < w; x++) { b[z + x] = s / n; s += a[z + min(w - 1, x + r + 1)] - a[z + max(0, x - r)]; } }
    for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += b[klemme(y, 0, h - 1) * w + x]; for (let y = 0; y < h; y++) { c[y * w + x] = s / n; s += b[min(h - 1, y + r + 1) * w + x] - b[max(0, y - r) * w + x]; } }
    a = c;
  } return a;
}
function tiefe(m, w, h) { // Abstand zum Rand einer Maske in Bildpunkten (Näherung), der Bildrand zählt nicht als Rand
  const d = new Float32Array(w * h), q = 4 / 3; for (let i = 0; i < d.length; i++) d[i] = m[i] ? 1e6 : 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; let v = d[i]; if (!v) continue; if (x) v = min(v, d[i - 1] + 1); if (y) { v = min(v, d[i - w] + 1); if (x) v = min(v, d[i - w - 1] + q); if (x < w - 1) v = min(v, d[i - w + 1] + q); } d[i] = v; }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x; let v = d[i]; if (!v) continue; if (x < w - 1) v = min(v, d[i + 1] + 1); if (y < h - 1) { v = min(v, d[i + w] + 1); if (x < w - 1) v = min(v, d[i + w + 1] + q); if (x) v = min(v, d[i + w - 1] + q); } d[i] = v; }
  return d;
}
function inseln(m, w, h) { // zusammenhängende Gebiete als Punktlisten, dazu die Nummer (ab 1) je Punkt
  const nr = new Int32Array(w * h), liste = [], st = new Int32Array(w * h), n = w * h;
  for (let s = 0; s < n; s++) if (m[s] && !nr[s]) {
    const z = liste.length + 1; let e = 1, k = 0; st[0] = s; nr[s] = z;
    while (k < e) { const i = st[k++], x = i % w; for (let a = x ? -1 : 0; a <= (x < w - 1 ? 1 : 0); a++) for (let b = -w; b <= w; b += w) { const j = i + a + b; if (j >= 0 && j < n && m[j] && !nr[j]) { nr[j] = z; st[e++] = j; } } }
    liste.push(st.slice(0, e));
  }
  return { nr, liste };
}
const med = l => { const s = Float32Array.from(l).sort(); return s.length ? s[s.length >> 1] : 0; };
function loese(A, b) { const n = b.length, M = A.map((r, i) => [...r, b[i]]); for (let i = 0; i < n; i++) { let p = i; for (let j = i + 1; j < n; j++) if (abs(M[j][i]) > abs(M[p][i])) p = j; [M[i], M[p]] = [M[p], M[i]]; if (abs(M[i][i]) < 1e-12) return null; for (let j = i + 1; j < n; j++) { const f = M[j][i] / M[i][i]; for (let k = i; k <= n; k++) M[j][k] -= f * M[i][k]; } } const x = Array(n).fill(0); for (let i = n - 1; i >= 0; i--) { let s = M[i][n]; for (let k = i + 1; k < n; k++) s -= M[i][k] * x[k]; x[i] = s / M[i][i]; } return x; }

const STUFEN = [1.05, 1.1, 1.16, 1.22, 1.29, 1.36]; // Kubikwurzeln, also 86 % bis 40 % der Helligkeit
// ---------- Tischoberfläche ----------
// Lernt aus dem Foto, wie der Tisch aussieht: sanfter Helligkeits- und Farbverlauf plus alle Farben, die überall verstreut vorkommen
// (Maserung, Karos). T = sieht aus wie Tisch, S = wie Tisch im Schatten, K = Kanten im Verhältnis zum Tischmuster, fremd = weder noch.
async function tischmodell(canvas, flaeche) {
  const s = min(1, 800 / max(canvas.width, canvas.height)), w = round(canvas.width * s), h = round(canvas.height * s), [, x] = leinwand(w, h); x.imageSmoothingQuality = 'high'; x.drawImage(canvas, 0, 0, w, h);
  const n = w * h, f = lab(x.getImageData(0, 0, w, h).data, n), geb = flaeche?.length > 2 ? flaeche.map(p => [p[0] * s, p[1] * s]) : null, G = geb ? F.inMaske(geb, w, h) : new Float32Array(n).fill(1); await pause();
  const [x0, y0, x1, y1] = geb ? F.kasten(geb).map((v, i) => klemme(round(v), 0, i % 2 ? h : w)) : [0, 0, w, h], sp = 10, ze = 7, kach = new Int16Array(n).fill(-1), kn = Array(sp * ze).fill(0), st = [];
  for (let v = y0; v < y1; v++) for (let u = x0; u < x1; u++) { const i = v * w + u; if (G[i] < .5) continue; const k = floor((v - y0) / (y1 - y0) * ze) * sp + floor((u - x0) / (x1 - x0) * sp); kach[i] = k; kn[k]++; if ((u + v * 3) % 5 === 0) st.push(i); }
  const basis = i => { const a = (i % w) / w - .5, b = floor(i / w) / h - .5; return [1, a, b, a * a, a * b, b * b]; }, P = st.map(basis);
  const feld = f.map(q => { // Verlauf quadratisch, Gegenstände zählen als Ausreißer kaum
    let c = [med(st.map(i => q[i])), 0, 0, 0, 0, 0], str = 25;
    for (let r = 0; r < 8; r++) { const A = c.map(() => Array(6).fill(0)), b = Array(6).fill(0); st.forEach((i, z) => { const p = P[z]; let e = q[i]; for (let k = 0; k < 6; k++) e -= c[k] * p[k]; const g = 1 / (1 + (e / str) ** 2) ** 2; for (let k = 0; k < 6; k++) { b[k] += g * p[k] * q[i]; for (let l = 0; l <= k; l++) A[k][l] += g * p[k] * p[l]; } }); for (let k = 0; k < 6; k++) { for (let l = k + 1; l < 6; l++) A[k][l] = A[l][k]; A[k][k] += st.length * (k > 2 ? 6e-3 : k ? 3e-3 : 1e-9); } c = loese(A, b) || c; str = max(5, str * .75); }
    return c;
  }); await pause();
  const e = f.map(() => new Float32Array(n)), L0 = new Float32Array(n);
  for (let i = 0; i < n; i++) { const p = basis(i); for (let k = 0; k < 3; k++) { let v = 0; for (let l = 0; l < 6; l++) v += feld[k][l] * p[l]; if (k) e[k][i] = f[k][i] - v; else { L0[i] = max(12, v); e[0][i] = 65 * log(max(2, f[0][i]) / L0[i]); } } }
  // Farbtafel über Kacheln: Tisch ist, was in vielen Kacheln vorkommt
  const NL = 72, NA = 24, bl = v => klemme(round(v / 4 + 42), 0, NL - 1), ba = v => klemme(round(v / 4 + 12), 0, NA - 1), fach = i => (bl(e[0][i]) * NA + ba(e[1][i])) * NA + ba(e[2][i]), hist = new Map();
  for (let i = 0; i < n; i++) if (kach[i] >= 0) { const b = fach(i); let q = hist.get(b); if (!q) hist.set(b, q = new Uint16Array(sp * ze)); q[kach[i]]++; } await pause();
  const gross = max(...kn), gut = kn.map((v, k) => v > gross * .2 ? k : -1).filter(k => k >= 0), tafel = new Float32Array(NL * NA * NA), nb = [], alle = new Set();
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) if (abs(a) + abs(b) + abs(c) < 3) nb.push((a * NA + b) * NA + c);
  for (const b of hist.keys()) for (const d of nb) if (b + d >= 0 && b + d < tafel.length) alle.add(b + d);
  for (const b of alle) { const q = nb.map(d => hist.get(b + d)).filter(Boolean); let z = 0; for (const k of gut) { let m = 0; for (const r of q) m += r[k]; z += min(1, m / kn[k] / .015); } tafel[b] = klemme((z / (gut.length || 1) - .22) / .3, 0, 1); } await pause();
  const T = new Float32Array(n), S = new Float32Array(n), fremd = new Float32Array(n);
  // Schatten: dieselben Farben, nur dunkler. Darum jeden dunklen Punkt in Stufen aufhellen und noch einmal in der Tafel nachsehen.
  const heller = (i, c) => { const l = 116 * c * (f[0][i] + 16) / 116 - 16; return tafel[(bl(65 * log(max(2, l) / L0[i])) * NA + ba(f[1][i] * c - (f[1][i] - e[1][i]))) * NA + ba(f[2][i] * c - (f[2][i] - e[2][i]))]; };
  for (let i = 0; i < n; i++) { T[i] = tafel[fach(i)]; if (f[0][i] < L0[i] * 1.02 && T[i] < 1) for (const c of STUFEN) { const v = heller(i, c); if (v > S[i]) S[i] = v; } fremd[i] = 1 - max(T[i], S[i] * .92); } await pause();
  // Kanten im Verhältnis zum üblichen Muster der Kacheln
  const [l, a, b] = f.map(q => weich(q, w, h, 1, 1)), K = new Float32Array(n);
  for (let v = 1; v < h - 1; v++) for (let u = 1; u < w - 1; u++) { const i = v * w + u; K[i] = sqrt((l[i + 1] - l[i - 1]) ** 2 + (l[i + w] - l[i - w]) ** 2 + 1.4 * ((a[i + 1] - a[i - 1]) ** 2 + (a[i + w] - a[i - w]) ** 2 + (b[i + 1] - b[i - 1]) ** 2 + (b[i + w] - b[i - w]) ** 2)); }
  const je = new Map(gut.map(k => [k, []])); for (const i of st) je.get(kach[i])?.push(K[i]);
  const stark = [...je.values()].map(q => Float32Array.from(q).sort()).map(q => q[floor(q.length * .9)] || 0).sort((p, q) => p - q), muster = max(1.3, stark[floor(stark.length * .3)] || 0); for (let i = 0; i < n; i++) K[i] /= muster; await pause();
  return { w, h, s, T, S, K, G, f, e, L0, muster, heller, fremd: weich(fremd, w, h, 1) };
}
const merker = new WeakMap(); // je Foto: Tischmodell und Namen, damit Antippen schnell bleibt
async function wissen(canvas, flaeche) {
  const [, x] = leinwand(12, 12); x.drawImage(canvas, 0, 0, 12, 12); // Fingerabdruck, falls dieselbe Leinwand ein neues Foto bekommt
  const key = `${canvas.width}x${canvas.height}|${x.getImageData(0, 0, 12, 12).data.join('')}|${(flaeche || []).map(p => p.map(v => round(v))).join()}`; let m = merker.get(canvas);
  if (!m || m.key !== key) { m = { key, tisch: await tischmodell(canvas, flaeche), namen: null }; merker.set(canvas, m); } return m;
}

// ---------- Modelle anwenden ----------
const SEITE = 512; let feldC = null, feldX = null;
// quadratischer Ausschnitt [x0, y0, Kante] um einen Punkt, möglichst innerhalb des Fotos
function ausschnitt(canvas, u, v, kante) {
  const { width: W, height: H } = canvas, e = min(kante, max(W, H)); return [e >= W ? (W - e) / 2 : klemme(u - e / 2, 0, W - e), e >= H ? (H - e) / 2 : klemme(v - e / 2, 0, H - e), e];
}
function segmentiere(canvas, [x0, y0, e], punkte) { // Wahrscheinlichkeit je Punkt, 512 × 512
  if (!feldC) [feldC, feldX] = leinwand(SEITE, SEITE); feldX.fillStyle = '#808080'; feldX.fillRect(0, 0, SEITE, SEITE); feldX.imageSmoothingQuality = 'high'; feldX.drawImage(canvas, x0, y0, e, e, 0, 0, SEITE, SEITE);
  const q = punkte.map(([u, v]) => ({ x: klemme((u - x0) / e, .002, .998), y: klemme((v - y0) / e, .002, .998) })), _ = _intern.zahl.seg++, r = seg.segment(feldC, q.length > 1 ? { scribble: q } : { keypoint: q[0] }), m = r.confidenceMasks[0].getAsFloat32Array().slice(); r.close?.(); return m;
}
function erkenne(canvas, [x0, y0, e], grenze = .14) { // Namen und Kästen in Fotokoordinaten
  if (!det) return []; const gr = round(min(e, 900)), [c, x] = leinwand(gr, gr); x.fillStyle = '#808080'; x.fillRect(0, 0, gr, gr); x.imageSmoothingQuality = 'high'; x.drawImage(canvas, x0, y0, e, e, 0, 0, gr, gr); const k = e / gr;
  try { return det.detect(c).detections.map(d => ({ label: d.categories[0].categoryName, score: d.categories[0].score, kasten: [x0 + d.boundingBox.originX * k, y0 + d.boundingBox.originY * k, x0 + (d.boundingBox.originX + d.boundingBox.width) * k, y0 + (d.boundingBox.originY + d.boundingBox.height) * k] })).filter(d => d.score >= grenze); } catch (f) { console.warn('Erkennung:', f?.message || f); return []; }
}
const kreuzung = (a, b) => max(0, min(a[2], b[2]) - max(a[0], b[0])) * max(0, min(a[3], b[3]) - max(a[1], b[1])), inhalt = k => max(0, k[2] - k[0]) * max(0, k[3] - k[1]), kastenIoU = (a, b) => { const s = kreuzung(a, b); return s / (inhalt(a) + inhalt(b) - s || 1); };
// Namen für das ganze Foto, einmal je Foto: ganzes Bild und der Tischausschnitt
async function namenFuer(canvas, W, flaeche) {
  if (W.namen) return W.namen; const { width: B, height: H } = canvas, l = erkenne(canvas, ausschnitt(canvas, B / 2, H / 2, max(B, H))); await pause();
  if (flaeche?.length) { const k = F.kasten(flaeche), a = [max(0, k[0]), max(0, k[1]), min(B, k[2]), min(H, k[3])], g = max(a[2] - a[0], a[3] - a[1]); for (const q of g > .5 * H ? [0, 1] : [.5]) { l.push(...erkenne(canvas, ausschnitt(canvas, a[0] + g * .3 + (a[2] - a[0] - g * .6) * q, (a[1] + a[3]) / 2, g * .6))); await pause(); } }
  l.sort((a, b) => b.score - a.score); const n = l.filter((d, i) => !l.slice(0, i).some(e => kastenIoU(d.kasten, e.kasten) > .6 && (e.label === d.label || e.score > d.score * 1.6)));
  return W.namen = n.filter(d => !n.some(e => e.label === d.label && e.score > d.score * .7 && inhalt(e.kasten) > 1.6 * inhalt(d.kasten) && kreuzung(d.kasten, e.kasten) > .85 * inhalt(d.kasten))); // halbe Tastaturen weg
}

// ---------- Ein Gegenstand an einem Punkt ----------
// Bildpunkte je cm auf dem Tisch an dieser Stelle; ohne Kamera grob ein Tisch von 110 cm über die Bildbreite
function massstab(canvas, cal, u, v) {
  const p = cal && F.toPlane(cal, u, v); if (p) { const k = cal.k || 1, a = F.toImage(cal, p[0] + cal.rechts[0] * k, 0, p[1] + cal.rechts[2] * k); if (a) return klemme(hypot(a[0] - u, a[1] - v) / hypot(cal.rechts[0], cal.rechts[2]), canvas.width / 400, canvas.width / 25); } return canvas.width / 110;
}
// Maske auswerten: nur das Stück am Punkt, ohne dünne Fortsätze (Kabel, dünner als `duenn` Bildpunkte). guete: wie sicher ist sich das Modell?
function stueck(canvas, m, k, u, v, duenn = 0) {
  const [x0, y0, e] = k, N = SEITE, q = e / N, su = klemme(floor((u - x0) / q), 0, N - 1), sv = klemme(floor((v - y0) / q), 0, N - 1), NN = N * N;
  const naechster = da => { let s = -1, w = 1e9; for (let r = 0; r < 16 && s < 0; r++) for (let b = max(0, sv - r); b <= min(N - 1, sv + r); b++) for (let a = max(0, su - r); a <= min(N - 1, su + r); a++) if (da[b * N + a]) { const d = (a - su) ** 2 + (b - sv) ** 2; if (d < w) { w = d; s = b * N + a; } } return s; };
  const gebiet = (da, s) => { const r = new Uint8Array(NN), st = [s]; r[s] = 1; while (st.length) { const i = st.pop(), a = i % N; if (a && da[i - 1] && !r[i - 1]) { r[i - 1] = 1; st.push(i - 1); } if (a < N - 1 && da[i + 1] && !r[i + 1]) { r[i + 1] = 1; st.push(i + 1); } if (i >= N && da[i - N] && !r[i - N]) { r[i - N] = 1; st.push(i - N); } if (i < NN - N && da[i + N] && !r[i + N]) { r[i + N] = 1; st.push(i + N); } } return r; };
  let da = Uint8Array.from(m, p => p > .5 ? 1 : 0), s = naechster(da); if (s < 0) return null; da = gebiet(da, s);
  const r = duenn / 2 / q; if (r > 1.2) { // öffnen: Kern suchen und um die gleiche Breite wieder wachsen lassen
    const d = tiefe(da, N, N), kern = Uint8Array.from(d, w => w > r ? 1 : 0), o = naechster(kern); let z = o >= 0 ? gebiet(kern, o) : null; if (z) { let n0 = 0, n1 = 0; for (let i = 0; i < NN; i++) { n0 += kern[i]; n1 += z[i]; } if (n1 < .3 * n0) z = kern; const w = tiefe(z.map(v => v ? 0 : 1), N, N); for (let i = 0; i < NN; i++) da[i] = da[i] && w[i] <= r + .8 ? 1 : 0; s = naechster(da); if (s < 0) return null; da = gebiet(da, s); }
  }
  let n = 0, klar = 0, rand = 0, unklar = 0; const li = x0 > 1, ob = y0 > 1, re = x0 + e < canvas.width - 1, un = y0 + e < canvas.height - 1, f = new Float32Array(NN);
  for (let i = 0; i < NN; i++) {
    const a = i % N, b = (i / N) | 0; if (!da[i]) { if (m[i] > .15) unklar++; if ((a && da[i - 1]) || (a < N - 1 && da[i + 1]) || (i >= N && da[i - N]) || (i < NN - N && da[i + N])) f[i] = m[i] > .5 ? .2 : m[i]; continue; }
    f[i] = m[i]; n++; if (m[i] > .85) klar++; if ((a < 2 && li) || (a > N - 3 && re) || (b < 2 && ob) || (b > N - 3 && un)) rand++;
  }
  if (n < 80) return null; const p = F.ausMaske(f, N, N)[0]; if (!p) return null; klar /= n; unklar = min(1, unklar / n);
  return { poly: F.vereinfache(p, .35).map(([a, b]) => [klemme(x0 + a * q, 0, canvas.width), klemme(y0 + b * q, 0, canvas.height)]), n, klar, unklar, guete: klar - .35 * unklar, rand: rand / (8 * N), k, q };
}
const deckung = (a, b) => { const s = F.flaeche(F.schneide(a, b)), x = F.flaeche(a), y = F.flaeche(b); return { iou: s / (x + y - s || 1), a: s / (x || 1), b: s / (y || 1) }; };
const mitteVon = p => { const k = F.kasten(p); return [(k[0] + k[2]) / 2, (k[1] + k[3]) / 2, max(k[2] - k[0], k[3] - k[1])]; };
// Mittelwerte einer Karte des Tischmodells in einem Umriss
function imUmriss(t, poly, karten) { const p = poly.map(q => [q[0] * t.s, q[1] * t.s]), k = F.kasten(p), x = max(0, floor(k[0])), y = max(0, floor(k[1])), w = max(1, min(t.w, ceil(k[2])) - x), h = max(1, min(t.h, ceil(k[3])) - y), m = F.inMaske(p, w, h, x, y); let n = 0; const s = karten.map(() => 0); for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) { const g = m[b * w + a]; if (g > .3) { n += g; karten.forEach((q, i) => { s[i] += g * q[(b + y) * t.w + a + x]; }); } } return s.map(v => v / (n || 1)); }
// Gehört der kleinere Umriss zum größeren (Taste zur Tastatur, Deckel zur Flasche) oder liegt nur etwas Fremdes daneben?
function teilVon(kl, gr, d) {
  const p = F.gleichmaessig(kl, max(1, d)), n = p.length; let ges = 0, unten = 0, u = 0;
  for (let i = 0; i < n; i++) { const a = p[(i + n - 1) % n], b = p[(i + 1) % n], l = hypot(b[0] - a[0], b[1] - a[1]) || 1; let nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l; if (F.inPoly(kl, p[i][0] + nx * .5, p[i][1] + ny * .5)) { nx = -nx; ny = -ny; } const drin = F.inPoly(gr, p[i][0] + nx * d * 2, p[i][1] + ny * d * 2); ges += drin; if (ny > .5) { u++; unten += drin; } }
  return { ges: ges / n, unten: u ? unten / u : 0 };
}
// Liegt vor dem unteren Rand freier Tisch, steht dort das ganze Ding (und nicht nur ein Aufdruck oder Deckel)
function untenFrei(t, poly, d) {
  const p = F.gleichmaessig(poly, max(2, d)), n = p.length; let u = 0, f = 0;
  for (let i = 0; i < n; i++) { const a = p[(i + n - 1) % n], b = p[(i + 1) % n], l = hypot(b[0] - a[0], b[1] - a[1]) || 1; let nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l; if (F.inPoly(poly, p[i][0] + nx * .5, p[i][1] + ny * .5)) { nx = -nx; ny = -ny; } if (ny < .5) continue; const x = floor((p[i][0] + nx * d) * t.s), y = floor((p[i][1] + ny * d) * t.s); u++; if (y >= t.h || x < 0 || x >= t.w || (t.fremd[y * t.w + x] < .5 && t.K[y * t.w + x] < 3)) f++; }
  return u ? f / u : 0;
}
// zwei bis drei Punkte längs durch den Umriss, damit die Segmentierung das ganze Ding meint
function strich(poly, u, v) {
  const p = F.gleichmaessig(poly, sqrt(F.flaeche(poly)) / 12), mx = p.reduce((s, q) => s + q[0], 0) / p.length, my = p.reduce((s, q) => s + q[1], 0) / p.length; let a = 0, b = 0, c = 0; for (const q of p) { a += (q[0] - mx) ** 2; b += (q[0] - mx) * (q[1] - my); c += (q[1] - my) ** 2; } const w = .5 * Math.atan2(2 * b, a - c), l = sqrt(max(a, c) / p.length);
  const r = [-.75, 0, .75].map(f => [mx + Math.cos(w) * l * f, my + Math.sin(w) * l * f]).filter(q => F.inPoly(poly, ...q) && F.abstand(poly, ...q) > l * .12); return r.length > 1 ? r : [[u, v]];
}
// Bester Umriss am Punkt. groesse: erwartete Kantenlänge in Bildpunkten, sonst werden mehrere Ausschnitte probiert.
async function umrissBei(canvas, W, u, v, { cal, groesse, flaeche, kasten, eng } = {}) {
  if (!seg) return null; const m = massstab(canvas, cal, u, v), t = W.tisch, tischGr = flaeche ? F.flaeche(flaeche) : canvas.width * canvas.height, probe = [], duenn = .66 * m, gross = max(canvas.width, canvas.height);
  const kanten = groesse ? (kasten ? [1.3, 1.5, 1.75, 2.1] : [1.25, 2.1, 3.6]).map(q => q * groesse) : [6, 10.5, 18, 31, 54, 80].map(c => c * m), km = kasten && [(kasten[0] + kasten[2]) / 2, (kasten[1] + kasten[3]) / 2]; let zuletzt = 0, stoss = false;
  // im erkannten Kasten zusätzlich auf dessen Mitte tippen, wenn sie weit vom Punkt weg ist
  let tipp = kasten && hypot(km[0] - u, km[1] - v) > .15 * groesse ? [[u, v], km] : [[u, v]], lauf = 0;
  while (kanten.length) {
    const e = kanten.shift(); if (e < 60 || (zuletzt && e > gross * 1.02 && zuletzt >= gross)) continue;
    const k = ausschnitt(canvas, ...(km || [u, v]), e), s = stueck(canvas, segmentiere(canvas, k, kasten && lauf++ ? laengs(kasten, u, v) : tipp), k, u, v, duenn); await pause();
    if (stoss && s && s.rand <= .02 && !kasten && e / zuletzt > 1.5) { stoss = false; kanten.unshift(e); const z = sqrt(e * zuletzt); kanten.unshift(z); continue; } // zu grob gesprungen, Zwischengröße probieren
    zuletzt = e; stoss = !!s && s.rand > .02; if (!s || s.rand > .02 || s.klar < .5) continue; const fl = F.flaeche(s.poly); if (fl > .3 * tischGr) continue; const [T] = imUmriss(t, s.poly, [t.T]); if (fl > .12 * tischGr && T > .8 && s.klar < .9) continue;
    s.frei = untenFrei(t, s.poly, .9 * m); probe.push(s); _intern.spur?.push(`   ${round(e)} guete ${s.guete.toFixed(2)} frei ${s.frei.toFixed(2)} T ${T.toFixed(2)} gr ${round(sqrt(fl) / m)}`); const kk = F.kasten(s.poly), g = max(kk[2] - kk[0], kk[3] - kk[1]) / m;
    if (kasten ? s.guete > .93 && kastenIoU(kk, kasten) > .75 : s.guete > .9 && s.frei > .7 && g > 3.2 && T < .6) break; const vor = probe.at(-2); if (vor && s.guete > .9 && g > 3 && deckung(vor.poly, s.poly).iou > .9) break;
  }
  if (!probe.length) return null;
  let best = probe[0]; best.zahl = 1;
  for (const s of probe.slice(1)) {
    const d = deckung(best.poly, s.poly); if (d.iou > .82) { best.zahl++; if (s.guete > best.guete + .03) { s.zahl = best.zahl; best = s; } continue; }
    s.zahl = 1; if (d.a < .7) { if (s.guete > best.guete + .1 && best.zahl < 2) best = s; continue; }
    const r = teilVon(best.poly, s.poly, max(1, .12 * m)); if (r.ges > .8 || (r.unten > .6 && s.klar > .7)) best = s; // Teil eines Größeren
  }
  // noch einmal bildfüllend mit einem Strich durch das ganze Ding, der sauberste Lauf gewinnt
  const [cu, cv, g] = mitteVon(best.poly), st = strich(best.poly, u, v), zahl = best.zahl;
  const voll = best.k[2] / g; for (const q of best.guete < .9 ? [1.28, 1.55] : g > 25 * m ? [1.5] : best.guete > .95 && voll < 1.75 && voll > 1.12 ? [] : [1.28]) { const k = ausschnitt(canvas, cu, cv, max(48, g * q)), s = stueck(canvas, segmentiere(canvas, k, st), k, ...st[0], duenn); await pause(); if (s && s.rand < .03 && s.guete > best.guete - .02 && deckung(best.poly, s.poly).iou > (best.guete < .8 ? .6 : .8)) best = s; }
  // ragt der Umriss weit aus dem erkannten Kasten, hängt etwas Fremdes dran (Serviette hinter dem Glas): eng ausschneiden
  if (kasten && ueberstand(best.poly, kasten) > .09 * groesse) { const k = ausschnitt(canvas, ...km, groesse * 1.12), s = stueck(canvas, segmentiere(canvas, k, tipp), k, u, v, duenn); await pause(); if (s && s.guete > .55 && s.rand < .08 && kastenIoU(F.kasten(s.poly), kasten) > kastenIoU(F.kasten(best.poly), kasten) + .05) best = s; }
  return { ...best, zahl };
}
const ueberstand = (p, k) => { const b = F.kasten(p); return max(k[0] - b[0], k[1] - b[1], b[2] - k[2], b[3] - k[3]); };
// Punkte längs durch einen langen Kasten (Tastatur), sonst Mitte und Tipp
const laengs = (k, u, v) => { const w = k[2] - k[0], h = k[3] - k[1], x = (k[0] + k[2]) / 2, y = (k[1] + k[3]) / 2; return w > 1.8 * h ? [[x - .28 * w, y], [x, y], [x + .28 * w, y]] : h > 1.8 * w ? [[x, y - .28 * h], [x, y], [x, y + .28 * h]] : [[u, v], [x, y]]; };

// ---------- Namen, Höhe, Art ----------
const NAMEN = { keyboard: 'Tastatur', mouse: 'Maus', cup: 'Tasse', bottle: 'Flasche', 'wine glass': 'Weinglas', 'cell phone': 'Handy', book: 'Buch', remote: 'Fernbedienung', laptop: 'Laptop', tv: 'Bildschirm', bowl: 'Schüssel', vase: 'Vase', 'potted plant': 'Pflanze', clock: 'Uhr', scissors: 'Schere', fork: 'Gabel', knife: 'Messer', spoon: 'Löffel', apple: 'Apfel', orange: 'Orange', banana: 'Banane', sandwich: 'Brot', donut: 'Donut', cake: 'Kuchen', pizza: 'Pizza', carrot: 'Karotte', broccoli: 'Brokkoli', 'hot dog': 'Hotdog', toothbrush: 'Zahnbürste', 'teddy bear': 'Teddy', handbag: 'Tasche', backpack: 'Rucksack', suitcase: 'Koffer', 'hair drier': 'Föhn', 'sports ball': 'Ball', toaster: 'Toaster', microwave: 'Mikrowelle', tie: 'Band', frisbee: 'Scheibe' };
const SCHIRM = new Set(['tv', 'laptop', 'cell phone']);
// Größter Durchmesser in cm, den so ein Ding auf dem Tisch haben darf und muss (gegen falsche Namen)
const WEITE = { keyboard: [22, 60], mouse: [5, 16], cup: [4, 22], bottle: [4, 45], 'wine glass': [5, 40], 'cell phone': [9, 22], remote: [8, 30], book: [8, 50], bowl: [7, 40], apple: [4, 14], orange: [4, 14], laptop: [22, 70], tv: [25, 200], scissors: [8, 30], 'sports ball': [3, 35], clock: [3, 40] };
// So sicher muss ein Name sein, und so hoch (cm) darf das Ding höchstens gemessen sein
const SICHER = { keyboard: .45, 'cell phone': .45, remote: .45, 'sports ball': .55, book: .35, laptop: .4, tv: .4, mouse: .28, cup: .15, bottle: .15, 'wine glass': .2, vase: .2 }, FLACH = { keyboard: 6, 'cell phone': 2.5, remote: 4.5, scissors: 3, book: 9, mouse: 8, fork: 4, knife: 4, spoon: 4, tie: 4, pizza: 6 };
function passenderName(poly, namen, m, mess) {
  const k = F.kasten(poly), g = hypot(k[2] - k[0], k[3] - k[1]) / m; let best = null, wert = 0;
  for (const d of namen) { if (!NAMEN[d.label] || d.score < (SICHER[d.label] ?? .3)) continue; const w = WEITE[d.label]; if (w && (g < w[0] || g > w[1] * 1.3)) continue; if (mess && FLACH[d.label] && mess.h > FLACH[d.label]) continue; const u = F.HOEHEN[d.label]; if (mess && u && u[1] <= 15 && mess.streu < .2 && d.label !== 'mouse' && d.label !== 'keyboard' && abs(log(mess.h / u[0])) > .4) continue; const i = kastenIoU(k, d.kasten); if (i > .5 && i * d.score > wert) { wert = i * d.score; best = d; } }
  return best;
}
// Durchsichtig? Farbe und Helligkeit laufen über die Seitenkanten hinweg weiter, innen gibt es aber Kanten
function durchsichtig(t, poly, label, m) {
  if (!['cup', 'bottle', 'wine glass', 'vase', 'bowl', ''].includes(label)) return false; const w = glasWerte(t, poly, m); return label ? w.sprung < 14.5 && w.kanten > 2.2 : w.sprung < 12.5 && w.kanten > 4;
}
function glasWerte(t, poly, m) {
  const p = F.gleichmaessig(poly.map(q => [q[0] * t.s, q[1] * t.s]), 2), n = p.length, d = klemme(.5 * m * t.s, 2.5, 6), I = [], A = [], l = [];
  for (let i = 0; i < n; i++) { const a = p[(i + n - 1) % n], b = p[(i + 1) % n], g = hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / g * d, ny = -(b[0] - a[0]) / g * d, dr = F.inPoly(p, p[i][0] + nx, p[i][1] + ny) ? 1 : -1, u = [dr, -dr].map(s => { const x = floor(p[i][0] + s * nx), y = floor(p[i][1] + s * ny); return x >= 0 && y >= 0 && x < t.w && y < t.h ? y * t.w + x : -1; }); if (u[0] < 0 || u[1] < 0) continue; l.push(hypot(t.f[0][u[0]] - t.f[0][u[1]], t.f[1][u[0]] - t.f[1][u[1]], t.f[2][u[0]] - t.f[2][u[1]])); I.push(t.f[0][u[0]]); A.push(t.f[0][u[1]]); }
  const mi = I.reduce((s, v) => s + v, 0) / I.length, ma = A.reduce((s, v) => s + v, 0) / A.length; let sa = 0, si = 0, sai = 0; for (let i = 0; i < I.length; i++) { sa += (A[i] - ma) ** 2; si += (I[i] - mi) ** 2; sai += (A[i] - ma) * (I[i] - mi); }
  return { sprung: med(l), kanten: imUmriss(t, poly, [t.K])[0] * t.muster, gleich: sai / sqrt(sa * si || 1), wechsel: sqrt(sa / I.length) };
}
const hoechstens80 = p => { let e = .5, r = F.vereinfache(p, e); while (r.length > 80) r = F.vereinfache(p, e *= 1.3); return r.map(q => q.map(v => round(v * 10) / 10)); };
function alsDing(canvas, W, cal, s, namen) {
  const t = W.tisch, k = F.kasten(s.poly), kk = cal?.k || 1, m = massstab(canvas, cal, (k[0] + k[2]) / 2, k[3]), poly = hoechstens80(F.glaette(s.poly)), g = cal && F.gemessen(cal, poly), mess = g && { h: g.h / kk, streu: g.streu, art: g.art };
  const d = passenderName(poly, namen, m, mess), label = d?.label || '', glas = !s.klassisch && durchsichtig(t, poly, label, m), weit = hypot(k[2] - k[0], k[3] - k[1]) / m;
  // Papier: groß genug zum Messen und die Form passt nur ohne Höhe
  const flach = !s.klassisch && (!label || label === 'book') && weit > 8 && mess && mess.art === 'eckig' && mess.h < (weit > 14 ? 1.3 : .85), hoehe = flach ? .1 : cal ? F.hoeheVon(cal, poly, label) / kk : F.HOEHEN[label]?.[0] ?? 4;
  const name = flach ? 'Papier' : glas ? (hoehe > 17 ? 'Karaffe' : 'Glas') : NAMEN[label] || 'Gegenstand', r = { poly, label, name, score: round(100 * (s.klar * .6 + (d ? d.score * .4 : .1))) / 100, hoehe: round(hoehe * 10) / 10, art: flach || hoehe < .7 ? 'flach' : 'fest', glas };
  if (SCHIRM.has(label)) r.bildschirm = true; if (label === 'keyboard') { const q = viereckVon(canvas, poly); if (q) r.viereck = q; } return r;
}
// Vier Ecken einer Tastatur auf Tischhöhe, hinten links zuerst, dann im Uhrzeigersinn. Ohne Kamera: grobes Viereck, daraus eine Kamera,
// daraus der Quader (Höhe 2 % der Breite, die Kanten sind abgeschrägt), der am besten zum Umriss passt, und das ein paar Mal hintereinander.
function viereckVon(canvas, poly) {
  const o = { W: canvas.width, H: canvas.height, breite: 45 }, h = F.hoechstens(poly, 22, 1.5), n = h.length; let q = null, w = 0; if (n < 4) return null;
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let c = b + 1; c < n; c++) for (let d = c + 1; d < n; d++) { const f = F.flaeche([h[a], h[b], h[c], h[d]]); if (f > w) { w = f; q = [h[a], h[b], h[c], h[d]]; } }
  if (w < .8 * F.flaeche(poly)) return null; const ordne = e => { // Breite ist die lange Seite, hinten liegt im Bild oben
    const mu = e.reduce((s, p) => s + p[0], 0) / 4, mv = e.reduce((s, p) => s + p[1], 0) / 4; e = [...e].sort((a, b) => Math.atan2(a[1] - mv, a[0] - mu) - Math.atan2(b[1] - mv, b[0] - mu));
    const l = i => hypot(e[i % 4][0] - e[(i + 1) % 4][0], e[i % 4][1] - e[(i + 1) % 4][1]); let s = l(0) + l(2) > l(1) + l(3) ? 0 : 1; if (e[s][1] + e[s + 1][1] > e[(s + 2) % 4][1] + e[(s + 3) % 4][1]) s += 2; return [0, 1, 2, 3].map(i => e[(i + s) % 4]);
  }; q = ordne(q); let gut = null;
  for (let r = 0; r < 6; r++) { const c = F.calibrate({ ...o, quad: q }), e = c && F.rechteck(c, poly, .9); if (!e) break; const p = e.map(([x, z]) => F.toImage(c, x, 0, z)); if (p.some(v => !v)) break; gut = ordne(p); const weg = max(...gut.map((v, i) => hypot(v[0] - q[i][0], v[1] - q[i][1]))); q = gut; if (weg < .3) break; }
  return gut && gut.map(a => a.map(v => round(v * 10) / 10));
}

// ---------- Klassischer Weg ----------
// Gebiete, die nicht nach Tisch aussehen, getrennt nach dicken Körpern und dünnen Kabeln
function gebiete(canvas, W, cal) {
  if (W.gebiete) return W.gebiete; const t = W.tisch, { w, h } = t, n = w * h, m = new Uint8Array(n), innen = t.G ? tiefe(Uint8Array.from(t.G, v => v > .5 ? 1 : 0), w, h) : null;
  // starke Kanten schließen (Tasten, Rillen), am Rand der Tischfläche nichts werten
  const kante = tiefe(tiefe(Uint8Array.from(t.K, v => v > 2.2 && t.muster < 4 ? 0 : 1), w, h).map(v => v > 2.5 ? 0 : 1), w, h);
  for (let i = 0; i < n; i++) m[i] = innen[i] > 3 && (t.fremd[i] > .5 || kante[i] > 2.5) ? 1 : 0;
  const d = tiefe(m, w, h), reihe = Float32Array.from({ length: h }, (_, y) => massstab(canvas, cal, canvas.width / 2, (y + .5) / t.s) * t.s), kern = new Uint8Array(n); // Bildpunkte je cm in dieser Zeile
  for (let i = 0; i < n; i++) if (d[i] > 2.2 + .5 * reihe[(i / w) | 0]) kern[i] = 1;
  // Kerne wieder auf volle Dicke wachsen lassen, der Rest ist dünn
  const weg = tiefe(kern.map(v => v ? 0 : 1), w, h), dick = new Uint8Array(n), duenn = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (m[i]) { if (weg[i] <= 3.4 + .5 * reihe[(i / w) | 0]) dick[i] = 1; else duenn[i] = 1; }
  return W.gebiete = { m, d, dick, duenn, reihe };
}
// Umriss eines klassischen Gebiets an einem Punkt, wenn keine Segmentierung da ist. Dünnes (Kabel) wird vorher weggeschnitten,
// jeder dicke Kern wächst dann bis zu seinem Rand oder bis zum Nachbarkern zurück.
function kerne(canvas, W, cal) {
  if (W.kerne) return W.kerne; const t = W.tisch, { w, h } = t, g = gebiete(canvas, W, cal), n = w * h, r = Float32Array.from({ length: n }, (_, i) => 2 + .8 * g.reihe[(i / w) | 0]), I = inseln(Uint8Array.from(g.d, (v, i) => v > r[i] ? 1 : 0), w, h), nr = Int32Array.from(I.nr);
  let rand = []; for (let i = 0; i < n; i++) if (nr[i]) rand.push(i); // schichtweise wachsen
  for (let k = 0; k < 16; k++) { const neu = []; for (const i of rand) for (const j of [i - 1, i + 1, i - w, i + w]) if (j >= 0 && j < n && !nr[j] && g.m[j] && k < r[i]) { nr[j] = nr[i]; neu.push(j); } rand = neu; }
  return W.kerne = { nr, zahl: I.liste.length };
}
function klassisch(canvas, W, cal, u, v) {
  const t = W.tisch, { w, h, s } = t, K = kerne(canvas, W, cal), x = klemme(floor(u * s), 0, w - 1), y = klemme(floor(v * s), 0, h - 1); let z = K.nr[y * w + x];
  for (let r = 1; r < 12 && !z; r++) for (let a = -r; a <= r && !z; a++) for (const [b, c] of [[a, -r], [a, r], [-r, a], [r, a]]) if (x + b >= 0 && x + b < w && y + c >= 0 && y + c < h && K.nr[(y + c) * w + x + b]) { z = K.nr[(y + c) * w + x + b]; break; }
  if (!z) return null; const auf = tiefe(Uint8Array.from(K.nr, v => v === z ? 0 : 1), w, h), zu = tiefe(Uint8Array.from(auf, d => d > 5 ? 0 : 1), w, h), m = Uint8Array.from(zu, d => d > 6 ? 1 : 0), p = F.ausMaske(m, w, h)[0]; // Lücken schließen
  return p && F.flaeche(p) > 12 && F.flaeche(p) < .15 * w * h && kompakt(p) ? { poly: p.map(q => [q[0] / s, q[1] / s]), klar: .4, guete: .9, klassisch: true } : null;
}
const kompakt = p => { const l = F.gleichmaessig(p, sqrt(F.flaeche(p)) / 10), um = l.length * sqrt(F.flaeche(p)) / 10; return um * um / F.flaeche(p) < 30; };

// ---------- Öffentlich ----------
// Das Ding unter dem angetippten Punkt
export async function findeHier(canvas, u, v, { cal, flaeche } = {}) {
  await lade(); const W = await wissen(canvas, flaeche), namen = await namenFuer(canvas, W, flaeche); let s = null;
  // ein erkannter Kasten um den Punkt verrät die Größe
  const alle = namen.filter(d => NAMEN[d.label] && d.label !== 'tv' && u > d.kasten[0] && u < d.kasten[2] && v > d.kasten[1] && v < d.kasten[3]).sort((a, b) => (b.score > .3) - (a.score > .3) || inhalt(a.kasten) - inhalt(b.kasten)).slice(0, 2);
  for (const { kasten: k, score } of alle) if (!s) { s = await umrissBei(canvas, W, u, v, { cal, flaeche, kasten: k, groesse: max(k[2] - k[0], k[3] - k[1]) }); if (s && kastenIoU(F.kasten(s.poly), k) < (score > .3 ? .55 : .7)) s = null; }
  s ||= await umrissBei(canvas, W, u, v, { cal, flaeche }) || klassisch(canvas, W, cal, u, v); if (!s) return null;
  const m = massstab(canvas, cal, u, v); if (F.flaeche(s.poly) < (1.3 * m) ** 2 || nurTisch(W.tisch, s.poly, m) || (F.flaeche(s.poly) < (7 * m) ** 2 && freierTisch(W.tisch, u, v, 1.2 * m))) return null; // leere Tischfläche, Spiegelung oder Schatten angetippt
  const d = passenderName(s.poly, namen, massstab(canvas, cal, u, v)) ? namen : [...namen, ...erkenne(canvas, ausschnitt(canvas, ...mitteVon(s.poly).slice(0, 2), mitteVon(s.poly)[2] * 1.7), .2)]; return alsDing(canvas, W, cal, s, d);
}
// Alle Dinge, die innerhalb der Fläche auf dem Tisch stehen
export async function findeAlles(canvas, { cal, flaeche, onProgress } = {}) {
  const t0 = performance.now(), melde = v => { try { onProgress?.(klemme(v, 0, 1)); } catch { /* Anzeige darf nie stören */ } };
  await lade(v => melde(v * .1)); const W = await wissen(canvas, flaeche); melde(.16); const namen = await namenFuer(canvas, W, flaeche); melde(.22);
  const t = W.tisch, { w, h, s } = t, g = gebiete(canvas, W, cal), gef = [], nein = [], belegt = new Uint8Array(w * h); await pause();
  const steht = p => { if (!flaeche) return true; const k = F.kasten(p), l = F.gleichmaessig(p, max(2, (k[3] - k[1]) / 40)).filter(q => q[1] > k[3] - (k[3] - k[1]) * .12); return l.filter(q => F.inPoly(flaeche, ...q) || F.abstand(flaeche, ...q) < 4).length > l.length * .5; };
  const merke = (p, wert) => { const q = p.map(a => [a[0] * s, a[1] * s]), m = F.inMaske(q, w, h); for (let i = 0; i < m.length; i++) if (m[i] > .5) belegt[i] = wert; };
  const nimm = (z, sicher) => {
    const fl = F.flaeche(z.poly), kk = F.kasten(z.poly), m = massstab(canvas, cal, (kk[0] + kk[2]) / 2, kk[3]);
    if (fl < (1.5 * m) ** 2 || !steht(z.poly) || nurTisch(t, z.poly, m)) return false; if (!sicher && fl < (6 * m) ** 2 && z.guete < .8) return false; // kleine unscharfe Flecken
    for (const a of gef) { const d = deckung(a.poly, z.poly); if (d.iou > .6 || d.b > .85) return false; }
    gef.push(z); merke(z.poly, 1); return true;
  };
  // Startpunkte: erst erkannte Kästen, dann klassische Gebiete von dick nach dünn
  const ziele = namen.filter(d => NAMEN[d.label] && d.label !== 'tv' && d.score > .14).map(d => ({ u: (d.kasten[0] + d.kasten[2]) / 2, v: (d.kasten[1] + d.kasten[3]) / 2, kasten: d.kasten, groesse: max(d.kasten[2] - d.kasten[0], d.kasten[3] - d.kasten[1]), score: d.score })).filter(z => !flaeche || F.inPoly(flaeche, z.u, z.kasten[3] - 4));
  const LIMIT = seg ? 26 : 60; let schritte = 0; const naechstes = () => {
    if (ziele.length) return ziele.shift(); const frei = new Uint8Array(w * h); let z = 0; for (let i = 0; i < frei.length; i++) if (g.dick[i] && !belegt[i] && t.G[i] > .5) { frei[i] = 1; z++; } if (!z) return null;
    const d = tiefe(frei, w, h); let b = 0, o = -1; for (let i = 0; i < d.length; i++) { const v = min(d[i], 40) / g.reihe[(i / w) | 0]; if (v > b) { b = v; o = i; } } if (o < 0 || b < .55) return null; return { u: (o % w + .5) / s, v: (((o / w) | 0) + .5) / s, groesse: max(2.2 * d[o] / s * 1.6, 5 * g.reihe[(o / w) | 0] / s), frei: true, o };
  };
  for (; schritte < LIMIT && performance.now() - t0 < 10500; schritte++) {
    const z = naechstes(); if (!z) break; if (z.kasten && belegt[floor(z.v * s) * w + floor(z.u * s)]) continue;
    const r = await umrissBei(canvas, W, z.u, z.v, { cal, flaeche, kasten: z.kasten, groesse: z.groesse }) || (seg ? null : klassisch(canvas, W, cal, z.u, z.v)), ok = r && nimm(r, !!z.kasten && z.score > .3); _intern.spur?.push([z.u, z.v, z.groesse, z.kasten ? 'kasten' : 'frei', ok, r?.guete, _intern.zahl.seg, performance.now() - t0].map(v => typeof v === 'number' ? round(v * 100) / 100 : v).join(' ')); if (!ok) { if (r && !z.kasten) nein.push(r); if (z.frei) { if (r && !r.klassisch) merke(r.poly, 2); const R = max(3, round(1.2 * g.reihe[(z.o / w) | 0])), x = z.o % w, y = (z.o / w) | 0; for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) if (x + a >= 0 && x + a < w && y + b >= 0 && y + b < h) belegt[(y + b) * w + x + a] ||= 2; } }
    melde(.22 + .7 * (1 - .9 ** (schritte + 1))); await pause();
  }
  // Überlappungen: was weiter vorn steht, verdeckt das andere
  gef.sort((a, b) => F.kasten(b.poly)[3] - F.kasten(a.poly)[3]); for (let i = 0; i < gef.length; i++) for (let j = 0; j < i; j++) { const d = deckung(gef[i].poly, gef[j].poly); if (d.a > .02 && d.a < .85) { const r = F.zieheAb(gef[i].poly, gef[j].poly); if (F.flaeche(r) > .3 * F.flaeche(gef[i].poly)) gef[i].poly = r; } }
  const dinge = []; for (const z of gef) { dinge.push(alsDing(canvas, W, cal, z, namen)); await pause(); } melde(.96);
  let l = kabel(canvas, W, cal, flaeche, dinge); await pause();
  if (l.buendel && seg) { // viele gleichlaufende Linien: die Reihen einer übersehenen Tastatur
    const k = l.buendel, g = max(k[2] - k[0], k[3] - k[1]), r = await umrissBei(canvas, W, (k[0] + k[2]) / 2, (k[1] + k[3]) / 2, { cal, flaeche, kasten: k, groesse: g }); if (r && nimm(r, true)) { dinge.push(alsDing(canvas, W, cal, r, namen)); l = kabel(canvas, W, cal, flaeche, dinge); }
  }
  dinge.push(...l); melde(1); return dinge;
}
// rund um den Punkt nichts als ruhiger Tisch?
function freierTisch(t, u, v, r) { u *= t.s; v *= t.s; r = max(3, r * t.s); let n = 0, k = 0; for (let y = max(0, ceil(v - r)); y <= min(t.h - 1, v + r); y++) for (let x = max(0, ceil(u - r)); x <= min(t.w - 1, u + r); x++) { n++; const i = y * t.w + x; if (max(t.T[i], t.S[i]) > .5 && t.K[i] < 1.8) k++; } return k > .93 * n; }
// Streuung quer zur Hauptrichtung in Bildpunkten
function gerade(l, w) { let x = 0, y = 0, a = 0, b = 0, c = 0; for (const i of l) { x += i % w; y += (i / w) | 0; } x /= l.length; y /= l.length; for (const i of l) { const p = i % w - x, q = ((i / w) | 0) - y; a += p * p; b += p * q; c += q * q; } return sqrt(max(0, (a + c - hypot(a - c, 2 * b)) / 2 / l.length)); }
// Spiegelung, Schatten oder ein Stück Tisch zwischen Kabeln: innen Tischfarbe ohne Kanten, oder ein Rand ohne scharfe Kante
function nurTisch(t, poly, m) {
  const d = max(1.5, .35 * m * t.s), p = poly.map(q => [q[0] * t.s, q[1] * t.s]), k = F.kasten(p), x = max(0, floor(k[0]) - 1), y = max(0, floor(k[1]) - 1), w = min(t.w, ceil(k[2]) + 1) - x, h = min(t.h, ceil(k[3]) + 1) - y; if (w < 3 || h < 3) return true;
  const ti = tiefe(Uint8Array.from(F.inMaske(p, w, h, x, y), v => v > .5 ? 1 : 0), w, h); let n = 0, tisch = 0, kante = 0; const stufe = STUFEN.map(() => 0);
  for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) if (ti[b * w + a] > d) { const i = (b + y) * t.w + a + x; n++; if (t.T[i] > .5) tisch++; STUFEN.forEach((c, j) => { if (t.heller(i, c) > .5) stufe[j]++; }); if (t.K[i] > 1.8) kante++; }
  const l = F.gleichmaessig(p, 1.5).map(([a, b]) => { let g = 0; for (let e = -1; e <= 1; e++) for (let f = -1; f <= 1; f++) { const u = round(a - .5) + e, v = round(b - .5) + f; if (u >= 0 && v >= 0 && u < t.w && v < t.h) g = max(g, t.K[v * t.w + u]); } return g; }).sort((a, b) => a - b), rand = l[floor(l.length * .35)];
  if (n < 6) return rand < 1.5; if (rand < 1.5 && t.muster < 4) return true; return (tisch / n > .85 && kante / n < .1) || (max(...stufe) / n > .8 && kante / n < .12); // Schatten: überall gleich viel dunkler
}
// Kabel: lange dünne Linien, durchgehend dunkler oder heller als der Tisch daneben. Schleifen werden an einer Stelle aufgeschnitten,
// sonst umschließt der Umriss den Tisch darin.
function kabel(canvas, W, cal, flaeche, dinge) {
  const t = W.tisch, { w, h, s } = t, g = gebiete(canvas, W, cal), n = w * h, frei = new Uint8Array(n).fill(1), r = [], L = weich(t.f[0], w, h, 1, 1), rand = tiefe(Uint8Array.from(t.G, v => v > .5 ? 1 : 0), w, h);
  for (const d of dinge) { const q = F.inMaske(d.poly.map(a => [a[0] * s, a[1] * s]), w, h); for (let i = 0; i < n; i++) if (q[i] > .2) frei[i] = 0; }
  const ab = tiefe(frei, w, h), m1 = new Float32Array(n), m2 = new Float32Array(n), probe = [];
  for (let y = 8; y < h - 8; y++) { const d = klemme(round(.4 * g.reihe[y] + 2), 3, 8), q = round(d * .71); for (let x = 8; x < w - 8; x++) { const i = y * w + x, v = L[i]; if (t.G[i] < .5) continue; for (const o of [d, d * w, q * w + q, q * w - q]) { m1[i] = max(m1[i], min(L[i - o], L[i + o]) - v); m2[i] = max(m2[i], v - max(L[i - o], L[i + o])); } if ((i % 7) === 0) probe.push(max(m1[i], m2[i])); } }
  probe.sort((a, b) => a - b); const grenze = max(3.5, 2.5 * (probe[floor(probe.length * .75)] || 0)); // auf beiden Seiten muss es anders aussehen als in der Mitte
  for (const q of [m1, m2]) linien(Uint8Array.from(q, (v, i) => v > grenze && ab[i] > 1.5 && rand[i] > .8 * g.reihe[(i / w) | 0] ? 1 : 0));
  function linien(m) {
  const d = tiefe(m, w, h), dick = Uint8Array.from(d, (v, i) => v > 1.5 + .45 * g.reihe[(i / w) | 0] ? 0 : 1), weg = tiefe(dick, w, h); for (let i = 0; i < n; i++) if (m[i] && weg[i] < 2.5 + .45 * g.reihe[(i / w) | 0]) m[i] = 0; // Dickes ist kein Kabel
  for (const l of inseln(m, w, h).liste) {
    if (l.length < 40) continue; let a = w, b = h, c = 0, e = 0, dm = 0, kk = 0; for (const i of l) { if (ab[i] < 1.3 * g.reihe[(i / w) | 0]) kk++; const x = i % w, y = (i / w) | 0; a = min(a, x); c = max(c, x); b = min(b, y); e = max(e, y); dm += d[i]; } dm /= l.length;
    const cm = g.reihe[(b + e) >> 1], breit = max(1, 3 * dm), lang = l.length / breit / cm; if (lang < 9 || hypot(c - a, e - b) / cm < 5 || lang * cm < 9 * breit || kk > .45 * l.length || gerade(l, w) < .25 * cm) continue; // Fugen sind gerade, Schattenrand neben einem Ding zählt nicht
    const bw = c - a + 5, bh = e - b + 5, q = new Uint8Array(bw * bh); for (const i of l) q[(((i / w) | 0) - b + 2) * bw + (i % w) - a + 2] = 1;
    for (let runde = 0; runde < 12; runde++) { // größtes Loch vom tiefsten Punkt nach unten öffnen
      const I = inseln(q.map(v => v ? 0 : 1), bw, bh).liste.filter(z => z[0] !== 0 && z.length > 6).sort((x, y) => y.length - x.length)[0]; if (!I) break;
      let o = 0; for (const i of I) o = max(o, i); let y = (o / bw) | 0; const x = o % bw; for (y++; y < bh && q[y * bw + x]; y++) q[y * bw + x] = 0;
    }
    const p = F.ausMaske(q, bw, bh)[0]; if (p) r.push({ poly: hoechstens80(p.map(v => [(v[0] + a - 2) / s, (v[1] + b - 2) / s])), label: '', name: 'Kabel', score: .5, hoehe: .4, art: 'flach', glas: false });
  }
  }
  const k = r.map(d => F.kasten(d.poly)), viele = r.map((_, i) => k.filter((q, j) => j !== i && kastenIoU(q, k[i]) > .15).length >= 2), b = k.filter((_, i) => viele[i]);
  const aus = r.filter((_, i) => !viele[i]).sort((a, b) => F.flaeche(b.poly) - F.flaeche(a.poly)).slice(0, 8);
  if (b.length) aus.buendel = [min(...b.map(q => q[0])), min(...b.map(q => q[1])), max(...b.map(q => q[2])), max(...b.map(q => q[3]))]; return aus;
}
// nur für Tests
export const _intern = { glasWerte, viereckVon, wissen, gebiete, imUmriss, umrissBei, stueck, segmentiere, ausschnitt, massstab, namenFuer, durchsichtig, tiefe, zahl: { seg: 0 } };
