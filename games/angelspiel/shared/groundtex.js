// Angelspiel – Pixel-Texturen für alle Untergründe (prozedural, 256 x 256 je Lage, Standard 32 Pixel pro Meter)
// Alpha 255: RGB ist ein Faktor (128 = unverändert) auf die Grundfarbe; Alpha 0: RGB ist eine feste Farbe (Blüten, Laub, Steinchen).
import * as THREE from 'three';
const N = 256, K = 2; // K: Feinheit gegenüber den Grundmaßen in den Rezepten unten
export const LAYERS = { MUD: 9, SANDBED: 10, SNOW: 11, ROCK: 12, MOOR: 13, HEATH: 14 };
// Textur-Lage je Untergrund (ab 9 weichen Nummer und Lage voneinander ab)
export const LAYER_OF = [0, 1, 2, 3, 4, 5, 6, 7, 8, 12, 3, 13, 14, 11, 12], NG = LAYER_OF.length;
function rng(s) { return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const W = v => ((v % N) + N) % N;

function layer(seed) {
  const R = rng(seed), m = new Float32Array(N * N * 3).fill(1), a = new Uint8Array(N * N).fill(255);
  const at = (x, y) => W(Math.round(y)) * N + W(Math.round(x));
  const mul = (x, y, r, g = r, b = r) => { const i = at(x, y); if (!a[i]) return; m[i * 3] *= r; m[i * 3 + 1] *= g; m[i * 3 + 2] *= b; };
  const set = (x, y, hex) => { const i = at(x, y), n = parseInt(hex.slice(1), 16); a[i] = 0; m[i * 3] = (n >> 16) / 128; m[i * 3 + 1] = ((n >> 8) & 255) / 128; m[i * 3 + 2] = (n & 255) / 128; };
  // weiches, kachelbares Rauschen
  const noise = cells => { const g = Array.from({ length: cells * cells }, R), s = N / cells; return (x, y) => { x = W(x) / s; y = W(y) / s; const xi = x | 0, yi = y | 0, f = x - xi, h = y - yi, u = f * f * (3 - 2 * f), v = h * h * (3 - 2 * h), q = (i, j) => g[(j % cells) * cells + (i % cells)]; return (q(xi, yi) * (1 - u) + q(xi + 1, yi) * u) * (1 - v) + (q(xi, yi + 1) * (1 - u) + q(xi + 1, yi + 1) * u) * v; }; };
  const each = f => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) f(x, y); };
  const blob = (x, y, r, f) => { r *= 1.6; const k = Math.ceil(r); for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i++) if (i * i + j * j <= r * r) f(x + i, y + j, i, j); };
  const stroke = (x, y, dx, dy, n, f) => { for (let i = 0; i < n; i++) f(x + dx * i, y + dy * i, i); };
  const times = (n, f) => { n *= K * K * 0.8; for (let i = 0; i < n; i++) f(R() * N, R() * N, i); };
  const grain = v => each((x, y) => { const q = 1 + (R() - 0.5) * v; mul(x, y, q); });
  const pick = arr => arr[(R() * arr.length) | 0];
  const stone = (x, y, r, col) => { blob(x + 0.6, y + 1.3, r + 0.5, (i, j) => mul(i, j, 0.55)); blob(x, y, r, (i, j, u, v) => { const q = (u + v) / (r * 2.4), l = (q < -0.45 ? 1.26 : q > 0.42 ? 0.74 : 1) + (R() - 0.5) * 0.08; const c = col[0] * l, i2 = at(i, j); a[i2] = 0; m[i2 * 3] = c * col[1]; m[i2 * 3 + 1] = c * col[2]; m[i2 * 3 + 2] = c * col[3]; }); };
  return { R, m, a, mul, set, noise, each, blob, stroke, times, grain, pick, stone };
}
function patches(L, cells, amp, tint = [1, 1, 1]) { const n = L.noise(cells); L.each((x, y) => { const v = Math.round((n(x, y) - 0.5) * 5) / 5 * amp; L.mul(x, y, 1 + v * tint[0], 1 + v * tint[1], 1 + v * tint[2]); }); }
function blades(L, n, lo, hi, len = 3) { L.times(n, (x, y) => { const q = lo + L.R() * (hi - lo), l = 3 + (L.R() * len * 1.8 | 0), s = L.R() < 0.5 ? 0 : L.R() < 0.5 ? 0.5 : -0.5; L.stroke(x, y, s, -1, l, (i, j, k) => L.mul(i, j, q * (1 + k * 0.05), q * (1 + k * 0.06), q)); }); }

const MAKE = [
  L => { patches(L, 8, 0.24, [1.3, 1, 0.8]); patches(L, 21, 0.16); blades(L, 520, 1.12, 1.4); blades(L, 420, 0.68, 0.88); L.times(26, (x, y) => { L.blob(x, y, 1.6, (i, j) => L.mul(i, j, 0.8, 1.02, 0.86)); L.mul(x, y, 1.4, 1.35, 1.2); }); L.times(9, (x, y) => L.set(x, y, '#e8e4d0')); L.grain(0.1); },
  L => { patches(L, 7, 0.34, [1.6, 1, 0.5]); patches(L, 19, 0.2); blades(L, 640, 1.12, 1.5, 4); blades(L, 520, 0.62, 0.86, 4); L.times(40, (x, y) => { const c = L.pick(['#f0c93f', '#efe9d8', '#c58ad8', '#e98a5a']); L.set(x, y, c); if (L.R() < 0.6) L.set(x + 1, y, c); L.mul(x, y + 1, 0.75); }); L.grain(0.12); },
  L => { patches(L, 6, 0.28, [1, 0.95, 0.85]); patches(L, 24, 0.14);
    { const P = Array.from({ length: 270 }, () => [L.R() * N, L.R() * N, L.R()]), wob = L.noise(40), G2 = 32, C = N / G2, grid = Array.from({ length: C * C }, () => []); P.forEach(p => grid[(p[1] / G2 | 0) * C + (p[0] / G2 | 0)].push(p));
      L.each((x, y) => { let a = 1e9, b = 1e9, k = 0, dx = 0; const gx = x / G2 | 0, gy = y / G2 | 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const ox = gx + i < 0 ? -N : gx + i >= C ? N : 0, oy = gy + j < 0 ? -N : gy + j >= C ? N : 0; for (const p of grid[((gy + j + C) % C) * C + ((gx + i + C) % C)]) { const ex = x - p[0] - ox, ey = (y - p[1] - oy) * 1.35, d = Math.hypot(ex, ey) + (wob(x, y) - 0.5) * 4; if (d < a) { b = a; a = d; k = p[2]; dx = ex + ey; } else if (d < b) b = d; } }
        const e = b - a, q = k < 0.24 ? 0.35 : 1; if (e < 1.6) L.mul(x, y, 1 - 0.34 * q, 1 - 0.36 * q, 1 - 0.36 * q); else { const v = 1 + ((k - 0.5) * 0.2 + (e < 3.6 ? (dx < 0 ? 0.2 : -0.14) : 0)) * q; L.mul(x, y, v); } }); } const n = L.noise(5); L.each((x, y) => { if (n(x, y) > 0.68) L.mul(x, y, 0.82, 0.8, 0.76); }); L.times(46, (x, y) => { const v = 0.95 + L.R() * 0.5; L.stone(x, y, 0.7 + L.R() * 1.4, [v, 0.98, 0.92, 0.84]); }); L.times(60, (x, y) => L.stroke(x, y, 1, L.R() - 0.5, 3 + L.R() * 5, (i, j) => L.mul(i, j, 0.8))); L.times(26, (x, y) => L.stroke(x, y, 0.3, -1, 3, (i, j) => L.set(i, j, L.pick(['#7f8f45', '#a08a4a'])))); L.grain(0.16); },
  L => { const n = L.noise(6); L.each((x, y) => { const s = Math.sin((y + n(x, y) * 52) * Math.PI * 2 / 12.8); L.mul(x, y, 1 + (s > 0.55 ? 0.1 : s < -0.6 ? -0.12 : 0)); }); patches(L, 9, 0.16, [0.8, 1, 1.4]); L.times(26, (x, y) => { const v = 0.9 + L.R() * 0.6; L.stone(x, y, 0.6 + L.R() * 0.9, [v, 1, 0.96, 0.9]); }); L.times(12, (x, y) => { L.set(x, y, '#fbf1e0'); L.set(x + 1, y, '#f0b9a0'); L.set(x, y - 1, '#f7dcc8'); }); L.grain(0.12); },
  L => { patches(L, 9, 0.4, [1.1, 1, 0.8]); blades(L, 560, 1.15, 1.6, 3); blades(L, 520, 0.5, 0.78, 3); L.times(60, (x, y) => L.set(x, y, L.pick(['#6f5a34', '#8a6b3a', '#4f7a3a']))); L.grain(0.18); },
  L => { patches(L, 7, 0.4, [1.5, 1, 0.8]); L.times(260, (x, y) => { const c = L.pick(['#8a5a2c', '#a8713a', '#6e4a28', '#b98a42', '#7a6a34']); L.set(x, y, c); L.set(x + 1, y, c); if (L.R() < 0.5) L.set(x + 1, y + 1, c); L.mul(x, y + 1, 0.7); }); L.times(26, (x, y) => L.stroke(x, y, L.R() < 0.5 ? 1 : 0.7, L.R() - 0.5, 4 + L.R() * 8, (i, j) => L.set(i, j, '#4c3624'))); L.times(18, (x, y) => L.blob(x, y, 2 + L.R() * 3, (i, j) => L.mul(i, j, 0.95, 1.35, 0.8))); L.grain(0.18); },
  L => { patches(L, 8, 0.36, [1.4, 1, 0.8]); L.times(620, (x, y) => { const c = L.pick(['#7a4f2c', '#94633a', '#5e4028', '#a87844']), d = L.R() * 6.28; L.stroke(x, y, Math.cos(d), Math.sin(d), 3, (i, j) => L.set(i, j, c)); }); L.times(12, (x, y) => { L.blob(x, y, 1.6, (i, j) => L.set(i, j, '#5a3d26')); L.set(x, y - 1, '#8c6440'); }); L.times(16, (x, y) => L.blob(x, y, 2 + L.R() * 3, (i, j) => L.mul(i, j, 0.9, 1.4, 0.95))); L.grain(0.16); },
  L => { L.each((x, y) => L.mul(x, y, 0.66)); L.times(620, (x, y) => { const v = 0.62 + L.R() * 0.62, w = L.R(); L.stone(x, y, 1 + L.R() * 2.1, [v, 1 + w * 0.05, 1, 0.98 - w * 0.12]); }); L.times(14, (x, y) => L.stone(x, y, 1.6, [0.9, 1.15, 0.92, 0.8])); L.grain(0.08); },
  L => { patches(L, 7, 0.3, [1.4, 1, 0.6]); blades(L, 620, 1.12, 1.5, 4); blades(L, 480, 0.62, 0.86, 4); L.times(130, (x, y) => { const c = L.pick(['#f0c93f', '#f4f1ea', '#e85a48', '#7d9af0', '#c58ad8', '#ff9a5a']); L.set(x, y, c); L.set(x + 1, y, c); if (L.R() < 0.4) L.set(x, y - 1, c); L.mul(x, y + 1, 0.7); }); L.grain(0.12); },
  L => { patches(L, 6, 0.42, [0.8, 1, 0.9]); patches(L, 17, 0.26); L.times(120, (x, y) => { const v = 0.5 + L.R() * 0.55, w = L.R(); L.stone(x, y, 0.8 + L.R() * L.R() * 4, [v, 0.95 + w * 0.1, 1, 0.86 - w * 0.1]); }); L.times(110, (x, y) => L.stroke(x, y, (L.R() - 0.5) * 0.8, -1, 3 + L.R() * 4, (i, j) => L.mul(i, j, 0.75, 1.3, 0.75))); L.times(26, (x, y) => { const c = L.pick(['#6a5a34', '#7d6a3c']); L.set(x, y, c); L.set(x + 1, y, c); }); L.grain(0.16); },
  L => { const n = L.noise(5); L.each((x, y) => { const s = Math.sin((y + n(x, y) * 68) * Math.PI * 2 / 18.2857); L.mul(x, y, 1 + (s > 0.4 ? 0.16 : s < -0.5 ? -0.18 : 0)); }); L.times(56, (x, y) => { const v = 0.6 + L.R() * 0.6; L.stone(x, y, 0.8 + L.R() * L.R() * 3, [v, 1, 0.96, 0.86]); }); L.times(18, (x, y) => { L.set(x, y, '#f7e9d2'); L.set(x + 1, y, '#e7b59c'); }); L.grain(0.12); },
  L => { patches(L, 6, 0.1, [1.3, 1, 0.6]); const n = L.noise(4); L.each((x, y) => { const s = Math.sin((x * 0.5 + y + n(x, y) * 80) * Math.PI * 2 / 32); if (s > 0.8) L.mul(x, y, 0.9, 0.95, 1.02); }); L.times(70, (x, y) => L.set(x, y, '#ffffff')); L.times(16, (x, y) => L.stroke(x, y, 0.3, -1, 3, (i, j) => L.set(i, j, '#a89a6a'))); L.grain(0.04); },
  L => { patches(L, 5, 0.34, [1, 1, 1.05]); patches(L, 15, 0.26, [1.1, 1, 0.9]); L.times(7, (x, y) => { let a = L.R() * 6.28; for (let k = 0; k < 3 + L.R() * 4; k++) { const l = 4 + L.R() * 11, dx = Math.cos(a), dy = Math.sin(a); L.stroke(x, y, dx, dy, l, (i, j) => { L.mul(i, j, 0.62, 0.64, 0.7); L.mul(i, j + 1, 1.13, 1.12, 1.08); }); x += dx * l; y += dy * l; a += (L.R() - 0.5) * 2.2; } }); L.times(20, (x, y) => L.blob(x, y, 1 + L.R() * 2.4, (i, j) => L.mul(i, j, 0.86, 1.08, 0.72))); L.grain(0.12); },
  L => { patches(L, 6, 0.5, [1.2, 1, 0.7]); patches(L, 17, 0.3); blades(L, 520, 1.15, 1.7, 4); blades(L, 460, 0.45, 0.75, 4); L.times(36, (x, y) => L.blob(x, y, 1.4 + L.R() * 3, (i, j) => L.mul(i, j, 0.55, 0.55, 0.62))); L.times(60, (x, y) => L.set(x, y, L.pick(['#8a7a3c', '#a06a34', '#6f7a3a']))); L.grain(0.16); },
  L => { patches(L, 7, 0.4, [1.4, 0.9, 1.2]); blades(L, 420, 1.1, 1.5, 3); blades(L, 420, 0.5, 0.8, 3); L.times(240, (x, y) => { const c = L.pick(['#a8609a', '#8a4c86', '#c07ab0', '#7a4a70']); L.set(x, y, c); L.set(x + 1, y, c); L.mul(x, y + 1, 0.7); }); L.grain(0.14); }
];

let cached = null;
export function groundTexture() {
  if (cached) return cached;
  const data = new Uint8Array(N * N * 4 * MAKE.length);
  MAKE.forEach((f, k) => {
    const L = layer(911 + k * 37); f(L); const o = k * N * N * 4;
    for (let i = 0; i < N * N; i++) { for (let c = 0; c < 3; c++) data[o + i * 4 + c] = Math.max(0, Math.min(255, Math.round(L.m[i * 3 + c] * 128))); data[o + i * 4 + 3] = L.a[i]; }
  });
  const t = new THREE.DataArrayTexture(data, N, N, MAKE.length);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return cached = t;
}

/* Terrain-Shader: Untergrund je Pixel aus der Zellkarte (uGid) mit krummen, ausgefransten Kanten,
   Grasrand über Erde und Sand, Uferböschung, Farbflecken wie gemalt, Lichtmuster unter Wasser */
export function patchTerrain(mat, U) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec3 vGp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vGp = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = `precision highp sampler2DArray; uniform sampler2DArray uGT; uniform sampler2D uGid, uTone; uniform vec3 uGSize, uShoreC; uniform vec3 uBase[15], uVarA[15], uVarB[15], uVarC[15]; uniform int uCliff; uniform float uDet, uTime, uCaus, uTx, uDap, uSnow; varying vec3 vGp;
      float gh(vec2 p){ vec3 q = fract(vec3(p.xyx)*0.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      float gn(vec2 x){ vec2 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(gh(i),gh(i+vec2(1,0)),f.x), mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x), f.y); }
      float caus(vec2 p, float t){ vec2 q = p*1.7; float v = 0.0; for (int i = 0; i < 3; i++) { q += vec2(sin(q.y*1.3 + t*0.9 + float(i)*1.7), cos(q.x*1.2 - t*0.7 + float(i)*2.3))*0.55; v += 1.0 - abs(sin(q.x + q.y*0.6 + float(i)*0.9)); } return smoothstep(0.62, 0.92, v/3.0); }
      const int LY[15] = int[15](0, 1, 2, 3, 4, 5, 6, 7, 8, 12, 3, 13, 14, 11, 12);
      float wetc(vec2 c){ return texelFetch(uGid, ivec2(clamp(floor(c) + uGSize.z, vec2(0.0), uGSize.xy - 1.0)), 0).g; }
      int gid(vec2 c){ return int(texelFetch(uGid, ivec2(clamp(c + uGSize.z, vec2(0.0), uGSize.xy - 1.0)), 0).r * 255.0 + 0.5); }
      bool grassy(int g){ return g < 2 || g == 8 || (g >= 4 && g <= 6) || g == 11 || g == 12; }
      vec3 terrainColor(vec3 P, float dc){
        vec2 p = (floor(P.xz * uTx) + 0.5) / uTx; float fd = min(uDet, 1.0) * (1.0 - smoothstep(18.0, 50.0, dc) * 0.7);
        // Untergrund: nächste Zellen gewichten, Kanten verbiegen; Grashalme ragen über den Rand
        float jag = gh(vec2(floor(p.x * uTx * 0.5), floor(p.y * uTx * 0.34))) , wa = gn(p * 0.95 + 3.1), wb = gn(p * 0.95 + 51.7), wc = gn(p * 4.3), wd = gn(p * 4.3 + 17.0);
        vec2 q = p + (vec2(wa, wb) - 0.5) * 0.85 + (vec2(wc, wd) - 0.5) * 0.3, c0 = floor(q); float acc[15]; for (int i = 0; i < 15; i++) acc[i] = 0.0;
        for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 c = c0 + vec2(i, j); float w = 1.2 - length(c + 0.5 - q); if (w > 0.0) { int g = gid(c); acc[g] += w + (grassy(g) ? 0.0 : 0.0); } }
        float gr = 0.0, og = 0.0; int g = 0, g2 = 3; float bg = -1.0, bo = -1.0;
        for (int i = 0; i < 15; i++) { if (acc[i] <= 0.0) continue; if (grassy(i)) { gr += acc[i]; if (acc[i] > bg) { bg = acc[i]; g = i; } } else { og += acc[i]; if (acc[i] > bo) { bo = acc[i]; g2 = i; } } }
        float e = (gr - og) / max(gr + og, 0.001) + (jag - 0.35) * 0.2; bool isG = e > 0.0; if (!isG) g = g2;
        vec2 tn = texture2D(uTone, (p + uGSize.z + 0.5) / uGSize.xy).rg;
        float ly = float(LY[g]);
        // Steile Hänge zeigen Fels (Sand bleibt Sand); die Textur läuft dort senkrecht statt gestreckt
        vec3 sn = normalize(cross(dFdx(P), dFdy(P))); float up = abs(sn.y); bool dry = wetc(P.xz) < 0.5, sandy = g == 3 || g == 10;
        bool cliff = up < 0.77 + (gn(p * 1.6) - 0.5) * 0.12 && P.y > 0.25 && g != 13; vec2 tp = up < 0.7 ? (abs(sn.x) > abs(sn.z) ? P.zy : P.xy) : P.xz;
        if (cliff) { isG = false; if (!sandy) { g = g == 14 ? 14 : uCliff; ly = 12.0; } }
        vec4 tx = texture(uGT, vec3(tp * uTx / 256.0, ly));
        float lum = dot(tx.rgb, vec3(0.33)) * 2.0 - 1.0;
        vec3 b = uBase[g]; if (tn.x > 0.52) b = mix(b, uVarA[g], min(1.0, (tn.x - 0.52) * 3.4) * 0.62); else if (tn.x < 0.44) b = mix(b, uVarB[g], min(1.0, (0.44 - tn.x) * 3.4) * 0.62);
        if (tn.y > 0.66) b = mix(b, uVarC[g], min(1.0, (tn.y - 0.66) * 4.0) * 0.5);
        float lay = ly; bool sand = g == 3 || g == 7 || g == 9 || g == 10 || g == 14, wet = P.y < -0.02 && !dry;
        // Uferböschung: erdiger, steiniger Streifen unter der Grasnarbe
        float bankY = 0.075 + (gn(p * 2.3) - 0.5) * 0.07 + jag * 0.025; bool bank = !wet && !dry && isG && uSnow < 0.5 && P.y < bankY;
        if (wet) { lay = sand ? 10.0 : 9.0; vec3 bed = sand ? uBase[3] : mix(vec3(0.185, 0.162, 0.07), vec3(0.27, 0.228, 0.1), step(0.55, tn.y)); b = mix(bed * 0.72, vec3(0.012, 0.036, 0.03), min(0.94, max(0.0, (-P.y - 0.12) / 1.0))); }
        else if (bank) { lay = 7.0; b = uShoreC * 1.25; }
        else if (uSnow > 0.5 && isG) lay = 11.0;
        if (lay != ly) tx = texture(uGT, vec3(P.xz * uTx / 256.0, lay)); else if (cliff) b *= 0.62 + 0.5 * up;
        vec3 modu = b * mix(vec3(1.0), pow(tx.rgb * 1.992, vec3(isG ? 1.2 : 1.45)), fd);
        vec3 absC = pow(tx.rgb, vec3(2.2)); if (bank) absC = b * dot(absC, vec3(0.33)) * 3.4;
        vec3 col = mix(absC, modu, mix(1.0, tx.a, min(fd * 1.1, 1.0)));
        // gemalte Flecken: satte Schatteninseln und sonnige Stellen mit zackigem Rand
        if (!wet && !bank && uSnow < 0.5) { float n = gn(p * 0.62 + 7.0) * 0.65 + gn(p * 1.7) * 0.35 + lum * 0.16 + (gh(floor(p * uTx * 0.5)) - 0.5) * 0.09; float k = isG ? 1.0 : 0.55;
          if (n > 0.62) col *= mix(vec3(1.0), vec3(1.34, 1.2, 0.84), uDap * k); else if (n > 0.55) col *= mix(vec3(1.0), vec3(1.18, 1.12, 0.93), uDap * k); else if (n < 0.33) col *= mix(vec3(1.0), vec3(0.56, 0.74, 0.8), uDap * k); else if (n < 0.41) col *= mix(vec3(1.0), vec3(0.78, 0.88, 0.92), uDap * k); }
        // Kanten: heller Halmsaum, darunter dunkler Schatten auf Erde und Sand
        if (!wet && !cliff && uSnow < 0.5) { if (isG && e < 0.1) col *= vec3(1.3, 1.24, 0.95); else if (!isG && e > -0.13) col *= vec3(0.46, 0.42, 0.44); else if (!isG && e > -0.24) col *= vec3(0.76, 0.73, 0.74); }
        if (bank && P.y > bankY - 0.022) col *= vec3(0.5, 0.48, 0.52);
        if (wet) { float dp = -P.y; col *= 1.0 + caus(p, uTime) * uCaus * smoothstep(0.02, 0.25, dp) * (1.0 - smoothstep(0.7, 2.4, dp)) * 1.5; }
        else if (P.y < 0.05 && !dry) col *= 0.74;
        return col;
      }
      ` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb = terrainColor(vGp, length(vGp - cameraPosition));`);
  };
}
