// Angelspiel – Welt-Look „Klassisch“: Pixel-Texturen für alle Untergründe (prozedural, 128 x 128 je Lage, 16 Pixel pro Meter)
// Alpha 255: RGB ist ein Faktor (128 = unverändert) auf die Grundfarbe; Alpha 0: RGB ist eine feste Farbe (Blüten, Laub, Steinchen).
import * as THREE from 'three';
const N = 128;
export const LAYERS = { MUD: 9, SANDBED: 10, SNOW: 11, ROCK: 12, MOOR: 13, HEATH: 14 };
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
  const blob = (x, y, r, f) => { const k = Math.ceil(r); for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i++) if (i * i + j * j <= r * r) f(x + i, y + j, i, j); };
  const stroke = (x, y, dx, dy, n, f) => { for (let i = 0; i < n; i++) f(x + dx * i, y + dy * i, i); };
  const times = (n, f) => { for (let i = 0; i < n; i++) f(R() * N, R() * N, i); };
  const grain = v => each((x, y) => { const q = 1 + (R() - 0.5) * v; mul(x, y, q); });
  const pick = arr => arr[(R() * arr.length) | 0];
  const stone = (x, y, r, col) => { blob(x, y + 0.8, r + 0.4, (i, j) => mul(i, j, 0.62)); blob(x, y, r, (i, j, u, v) => { const l = 1 - (u + v) / (r * 5) + (R() - 0.5) * 0.08; const c = col[0] * l, i2 = at(i, j); a[i2] = 0; m[i2 * 3] = c * col[1]; m[i2 * 3 + 1] = c * col[2]; m[i2 * 3 + 2] = c * col[3]; }); };
  return { R, m, a, mul, set, noise, each, blob, stroke, times, grain, pick, stone };
}
function patches(L, cells, amp, tint = [1, 1, 1]) { const n = L.noise(cells); L.each((x, y) => { const v = Math.round((n(x, y) - 0.5) * 5) / 5 * amp; L.mul(x, y, 1 + v * tint[0], 1 + v * tint[1], 1 + v * tint[2]); }); }
function blades(L, n, lo, hi, len = 3) { L.times(n, (x, y) => { const q = lo + L.R() * (hi - lo), l = 2 + (L.R() * len | 0), s = L.R() < 0.5 ? 0 : L.R() < 0.5 ? 0.5 : -0.5; L.stroke(x, y, s, -1, l, (i, j, k) => L.mul(i, j, q * (1 + k * 0.05), q * (1 + k * 0.06), q)); }); }

const MAKE = [
  L => { patches(L, 8, 0.24, [1.3, 1, 0.8]); patches(L, 21, 0.16); blades(L, 520, 1.12, 1.4); blades(L, 420, 0.68, 0.88); L.times(26, (x, y) => { L.blob(x, y, 1.6, (i, j) => L.mul(i, j, 0.8, 1.02, 0.86)); L.mul(x, y, 1.4, 1.35, 1.2); }); L.times(9, (x, y) => L.set(x, y, '#e8e4d0')); L.grain(0.1); },
  L => { patches(L, 7, 0.34, [1.6, 1, 0.5]); patches(L, 19, 0.2); blades(L, 640, 1.12, 1.5, 4); blades(L, 520, 0.62, 0.86, 4); L.times(40, (x, y) => { const c = L.pick(['#f0c93f', '#efe9d8', '#c58ad8', '#e98a5a']); L.set(x, y, c); if (L.R() < 0.6) L.set(x + 1, y, c); L.mul(x, y + 1, 0.75); }); L.grain(0.12); },
  L => { patches(L, 6, 0.28, [1, 0.95, 0.85]); patches(L, 24, 0.2); const n = L.noise(5); L.each((x, y) => { if (n(x, y) > 0.68) L.mul(x, y, 0.82, 0.8, 0.76); }); L.times(46, (x, y) => { const v = 0.95 + L.R() * 0.5; L.stone(x, y, 0.7 + L.R() * 1.4, [v, 0.98, 0.92, 0.84]); }); L.times(60, (x, y) => L.stroke(x, y, 1, L.R() - 0.5, 3 + L.R() * 5, (i, j) => L.mul(i, j, 0.8))); L.times(26, (x, y) => L.stroke(x, y, 0.3, -1, 3, (i, j) => L.set(i, j, L.pick(['#7f8f45', '#a08a4a'])))); L.grain(0.16); },
  L => { const n = L.noise(6); L.each((x, y) => { const s = Math.sin((y + n(x, y) * 26) * Math.PI * 2 / 8); L.mul(x, y, 1 + (s > 0.55 ? 0.1 : s < -0.6 ? -0.12 : 0)); }); patches(L, 9, 0.16, [0.8, 1, 1.4]); L.times(26, (x, y) => { const v = 0.9 + L.R() * 0.6; L.stone(x, y, 0.6 + L.R() * 0.9, [v, 1, 0.96, 0.9]); }); L.times(12, (x, y) => { L.set(x, y, '#fbf1e0'); L.set(x + 1, y, '#f0b9a0'); L.set(x, y - 1, '#f7dcc8'); }); L.grain(0.12); },
  L => { patches(L, 9, 0.4, [1.1, 1, 0.8]); blades(L, 560, 1.15, 1.6, 3); blades(L, 520, 0.5, 0.78, 3); L.times(60, (x, y) => L.set(x, y, L.pick(['#6f5a34', '#8a6b3a', '#4f7a3a']))); L.grain(0.18); },
  L => { patches(L, 7, 0.4, [1.5, 1, 0.8]); L.times(260, (x, y) => { const c = L.pick(['#8a5a2c', '#a8713a', '#6e4a28', '#b98a42', '#7a6a34']); L.set(x, y, c); L.set(x + 1, y, c); if (L.R() < 0.5) L.set(x + 1, y + 1, c); L.mul(x, y + 1, 0.7); }); L.times(26, (x, y) => L.stroke(x, y, L.R() < 0.5 ? 1 : 0.7, L.R() - 0.5, 4 + L.R() * 8, (i, j) => L.set(i, j, '#4c3624'))); L.times(18, (x, y) => L.blob(x, y, 2 + L.R() * 3, (i, j) => L.mul(i, j, 0.95, 1.35, 0.8))); L.grain(0.18); },
  L => { patches(L, 8, 0.36, [1.4, 1, 0.8]); L.times(620, (x, y) => { const c = L.pick(['#7a4f2c', '#94633a', '#5e4028', '#a87844']), d = L.R() * 6.28; L.stroke(x, y, Math.cos(d), Math.sin(d), 3, (i, j) => L.set(i, j, c)); }); L.times(12, (x, y) => { L.blob(x, y, 1.6, (i, j) => L.set(i, j, '#5a3d26')); L.set(x, y - 1, '#8c6440'); }); L.times(16, (x, y) => L.blob(x, y, 2 + L.R() * 3, (i, j) => L.mul(i, j, 0.9, 1.4, 0.95))); L.grain(0.16); },
  L => { L.each((x, y) => L.mul(x, y, 0.66)); L.times(620, (x, y) => { const v = 0.62 + L.R() * 0.62, w = L.R(); L.stone(x, y, 1 + L.R() * 2.1, [v, 1 + w * 0.05, 1, 0.98 - w * 0.12]); }); L.times(14, (x, y) => L.stone(x, y, 1.6, [0.9, 1.15, 0.92, 0.8])); L.grain(0.08); },
  L => { patches(L, 7, 0.3, [1.4, 1, 0.6]); blades(L, 620, 1.12, 1.5, 4); blades(L, 480, 0.62, 0.86, 4); L.times(130, (x, y) => { const c = L.pick(['#f0c93f', '#f4f1ea', '#e85a48', '#7d9af0', '#c58ad8', '#ff9a5a']); L.set(x, y, c); L.set(x + 1, y, c); if (L.R() < 0.4) L.set(x, y - 1, c); L.mul(x, y + 1, 0.7); }); L.grain(0.12); },
  L => { patches(L, 6, 0.42, [0.8, 1, 0.9]); patches(L, 17, 0.26); L.times(120, (x, y) => { const v = 0.5 + L.R() * 0.55, w = L.R(); L.stone(x, y, 0.8 + L.R() * L.R() * 4, [v, 0.95 + w * 0.1, 1, 0.86 - w * 0.1]); }); L.times(110, (x, y) => L.stroke(x, y, (L.R() - 0.5) * 0.8, -1, 3 + L.R() * 4, (i, j) => L.mul(i, j, 0.75, 1.3, 0.75))); L.times(26, (x, y) => { const c = L.pick(['#6a5a34', '#7d6a3c']); L.set(x, y, c); L.set(x + 1, y, c); }); L.grain(0.16); },
  L => { const n = L.noise(5); L.each((x, y) => { const s = Math.sin((y + n(x, y) * 34) * Math.PI * 2 / 10.6667); L.mul(x, y, 1 + (s > 0.4 ? 0.16 : s < -0.5 ? -0.18 : 0)); }); L.times(56, (x, y) => { const v = 0.6 + L.R() * 0.6; L.stone(x, y, 0.8 + L.R() * L.R() * 3, [v, 1, 0.96, 0.86]); }); L.times(18, (x, y) => { L.set(x, y, '#f7e9d2'); L.set(x + 1, y, '#e7b59c'); }); L.grain(0.12); },
  L => { patches(L, 6, 0.1, [1.3, 1, 0.6]); const n = L.noise(4); L.each((x, y) => { const s = Math.sin((x * 0.5 + y + n(x, y) * 40) * Math.PI * 2 / 16); if (s > 0.8) L.mul(x, y, 0.9, 0.95, 1.02); }); L.times(70, (x, y) => L.set(x, y, '#ffffff')); L.times(16, (x, y) => L.stroke(x, y, 0.3, -1, 3, (i, j) => L.set(i, j, '#a89a6a'))); L.grain(0.04); },
  L => { patches(L, 5, 0.3); patches(L, 13, 0.22, [1.1, 1, 0.9]); L.times(9, (x, y) => { let a = L.R() * 6.28; for (let k = 0; k < 3 + L.R() * 4; k++) { const l = 4 + L.R() * 11, dx = Math.cos(a), dy = Math.sin(a); L.stroke(x, y, dx, dy, l, (i, j) => { L.mul(i, j, 0.62, 0.64, 0.7); L.mul(i, j + 1, 1.13, 1.12, 1.08); }); x += dx * l; y += dy * l; a += (L.R() - 0.5) * 2.2; } }); L.grain(0.1); },
  L => { patches(L, 6, 0.46, [1.2, 1, 0.7]); patches(L, 17, 0.26); blades(L, 420, 1.12, 1.6, 4); blades(L, 380, 0.5, 0.78, 4); L.times(20, (x, y) => L.blob(x, y, 1.4 + L.R() * 2, (i, j) => L.mul(i, j, 0.58, 0.58, 0.64))); L.grain(0.14); },
  L => { patches(L, 7, 0.36, [1.4, 0.9, 1.2]); blades(L, 380, 1.1, 1.5, 3); blades(L, 380, 0.52, 0.8, 3); L.times(190, (x, y) => { const c = L.pick(['#a8609a', '#8a4c86', '#c07ab0', '#7a4a70']); L.set(x, y, c); L.mul(x, y + 1, 0.72); }); L.grain(0.12); }
];

let cached = null;
export function classicGroundTexture() {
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

/* Terrain-Material um Bodentextur und Lichtmuster unter Wasser erweitern (Attribut aG = Lage) */
export function patchClassicTerrain(mat, U) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'attribute float aG; varying float vG; varying vec3 vGp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vG = aG; vGp = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = `precision highp sampler2DArray; uniform sampler2DArray uGT; uniform float uDet, uTime, uCaus; varying float vG; varying vec3 vGp;
      float gh(vec2 p){ vec3 q = fract(vec3(p.xyx)*0.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      float caus(vec2 p, float t){ vec2 q = p*1.7; float v = 0.0; for (int i = 0; i < 3; i++) { q += vec2(sin(q.y*1.3 + t*0.9 + float(i)*1.7), cos(q.x*1.2 - t*0.7 + float(i)*2.3))*0.55; v += 1.0 - abs(sin(q.x + q.y*0.6 + float(i)*0.9)); } return smoothstep(0.62, 0.92, v/3.0); }
      ` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      {
        float dc = length(vGp - cameraPosition), fd = uDet * (1.0 - smoothstep(16.0, 46.0, dc) * 0.75);
        vec4 tx = texture(uGT, vec3(vGp.xz / 8.0, floor(vG + 0.5)));
        vec3 modu = diffuseColor.rgb * mix(vec3(1.0), pow(tx.rgb * 1.992, vec3(1.35)), min(fd, 1.0));
        diffuseColor.rgb = mix(pow(tx.rgb, vec3(2.2)), modu, mix(1.0, tx.a, min(fd * 1.1, 1.0)));
        if (vGp.y < 0.0 && vG > 8.5 && vG < 10.5) { float dp = -vGp.y; diffuseColor.rgb *= 1.0 + caus(vGp.xz, uTime) * uCaus * smoothstep(0.02, 0.25, dp) * (1.0 - smoothstep(0.7, 2.4, dp)) * 1.5; }
        else if (vGp.y < 0.09 && vGp.y > -0.04) diffuseColor.rgb *= mix(0.72, 1.0, smoothstep(0.0, 0.09, vGp.y));
      }`);
  };
}
