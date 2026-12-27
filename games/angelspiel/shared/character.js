// Angelspiel – Figur: 3D-Angler mit Pixel-Gesicht, frei anpassbar (Editor und Spiel nutzen dieselben Optionen)
import * as THREE from 'three';
import { toonGradient } from './world.js';
import { fillRod, makeHeadlamp, makeLantern, makeNet, makeThermos } from './tackle.js';

export const CHAR_OPTIONS = {
  build:  { name: 'Statur', opts: { slim: 'Schmal', normal: 'Normal', strong: 'Kräftig' } },
  hat:    { name: 'Hut', opts: { bucket: 'Schlapphut', cap: 'Kappe', beanie: 'Mütze', straw: 'Strohhut', captain: 'Kapitän', none: 'Ohne' } },
  hair:   { name: 'Haare', opts: { short: 'Kurz', long: 'Lang', pony: 'Zopf', curly: 'Locken', bald: 'Glatze' } },
  beard:  { name: 'Bart', opts: { none: 'Ohne', stubble: 'Stoppeln', mustache: 'Schnauzer', full: 'Vollbart', long: 'Langer Bart' } },
  eyes:   { name: 'Augen', opts: { friendly: 'Freundlich', tired: 'Müde', stern: 'Streng', glasses: 'Brille' } },
  top:    { name: 'Oberteil', opts: { plaid: 'Karohemd', plain: 'Pulli', stripes: 'Ringelshirt', rain: 'Regenjacke' } },
  over:   { name: 'Darüber', opts: { vest: 'Angelweste', overall: 'Latzhose', none: 'Nichts' } },
  bag:    { name: 'Rücken', opts: { pack: 'Rucksack', net: 'Kescher', basket: 'Fischkorb', none: 'Nichts' } }
};
/* Hüte, die man nur durch Trophäen bekommt (Namen in trophies.js) */
export const EXTRA_HATS = ['frog', 'pirate', 'viking', 'star', 'fish', 'crown'];
export const CHAR_COLORS = {
  skin:   { name: 'Haut', cols: ['#f6d3b3', '#e8b48c', '#d09468', '#a86f48', '#7c4c30', '#553322'] },
  hairC:  { name: 'Haarfarbe', cols: ['#2a2018', '#5a3a22', '#8a5a2e', '#c8803a', '#e3bd62', '#c9c4bb', '#a8432c', '#4a6a9a'] },
  hatC:   { name: 'Hutfarbe', cols: ['#7a5a34', '#8a8a5a', '#d8b46a', '#2f4f86', '#b83a34', '#3f6f4a', '#33363f', '#e8743b'] },
  topC:   { name: 'Oberteil', cols: ['#4e7a3a', '#b0402f', '#c98a3a', '#34507e', '#e8e0cc', '#5a4a7a', '#3a8a8a', '#e2b52e'] },
  overC:  { name: 'Weste / Latz', cols: ['#b08445', '#6f7a4a', '#3a4a68', '#7a4a32', '#8a8f98', '#a8432c'] },
  pantsC: { name: 'Hose', cols: ['#3a4a68', '#5a6a3f', '#6a4a30', '#8a7a5a', '#33363f', '#7a3a34'] },
  bootC:  { name: 'Stiefel', cols: ['#4a3424', '#2f4a34', '#7a4a2a', '#23262e', '#c9a03a'] }
};
export const CHAR_DEFAULT = { build: 'normal', head: 1.2, hat: 'bucket', hair: 'short', beard: 'full', eyes: 'friendly', top: 'plaid', over: 'vest', bag: 'pack',
  skin: '#e8b48c', hairC: '#8a5a2e', hatC: '#7a5a34', topC: '#4e7a3a', overC: '#b08445', pantsC: '#3a4a68', bootC: '#4a3424' };
export const CHAR_PRESETS = [
  ['Waldläufer', {}],
  ['Seebär', { hat: 'beanie', hatC: '#2f4f86', beard: 'long', hairC: '#e3bd62', eyes: 'stern', top: 'rain', topC: '#34507e', over: 'none', bag: 'net', pantsC: '#3a4a68', bootC: '#4a3424', build: 'strong', skin: '#f6d3b3' }],
  ['Junger Angler', { hat: 'cap', hatC: '#5a3a22', beard: 'none', hair: 'short', hairC: '#5a3a22', eyes: 'tired', top: 'plain', topC: '#8a8a5a', over: 'none', bag: 'none', pantsC: '#7a3a34', build: 'slim', head: 1.35, skin: '#f6d3b3' }],
  ['Farmer', { hat: 'straw', hatC: '#d8b46a', beard: 'stubble', hairC: '#c8803a', top: 'plaid', topC: '#b0402f', over: 'overall', overC: '#7a4a32', pantsC: '#6a4a30', bag: 'basket' }],
  ['Anglerin', { hat: 'bucket', hatC: '#8a8a5a', beard: 'none', hair: 'pony', hairC: '#a8432c', top: 'stripes', topC: '#e8e0cc', over: 'overall', overC: '#3a4a68', pantsC: '#3a4a68', bag: 'pack', build: 'slim', skin: '#f6d3b3', head: 1.3 }],
  ['Alter Hase', { hat: 'captain', hatC: '#33363f', beard: 'full', hairC: '#c9c4bb', eyes: 'glasses', top: 'plain', topC: '#34507e', over: 'vest', overC: '#8a8f98', pantsC: '#33363f', bootC: '#23262e', build: 'strong' }]
].map(([n, o]) => [n, { ...CHAR_DEFAULT, ...o }]);

export function normalizeChar(c) {
  const o = { ...CHAR_DEFAULT }; if (!c) return o;
  for (const k in CHAR_OPTIONS) if (CHAR_OPTIONS[k].opts[c[k]]) o[k] = c[k];
  if (EXTRA_HATS.includes(c.hat)) o.hat = c.hat;
  for (const k in CHAR_COLORS) if (/^#[0-9a-f]{6}$/i.test(c[k])) o[k] = c[k];
  o.head = Math.min(1.6, Math.max(0.9, +c.head || CHAR_DEFAULT.head)); return o;
}

const shade = (h, f) => { const n = parseInt(h.slice(1), 16), q = v => Math.max(0, Math.min(255, Math.round(v * f))); return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(v => q(v).toString(16).padStart(2, '0')).join(''); };
function pixTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  draw((x, y, col, a = 1, b = 1) => { g.fillStyle = col; g.fillRect(x, y, a, b); });
  const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; return t;
}

// 32 × 32 Bildpunkte: genug für Augen mit Glanz, Wangen, einzelne Barthaare
function faceTex(c, closed = false) {
  return pixTex(32, 32, p => {
    const S = c.skin, D = shade(S, 0.82), D2 = shade(S, 0.7), L = shade(S, 1.08), H = c.hairC, HD = shade(H, 0.78), HL = shade(H, 1.2), B = '#2a1c14';
    p(0, 0, S, 32, 32); p(8, 6, L, 16, 5); p(0, 28, D, 32, 4); p(0, 0, D, 2, 32); p(30, 0, D, 2, 32);
    if (c.hair !== 'bald' || c.hat !== 'none') { p(0, 0, H, 32, 4); for (let x = 0; x < 32; x += 3) p(x, 4, x % 2 ? H : HD, 2, 1 + (x * 7) % 3); p(0, 4, H, 3, 9); p(29, 4, H, 3, 9); p(2, 4, HD, 1, 7); p(29, 4, HD, 1, 7); }
    const ey = 14;
    if (closed) { p(7, ey + 4, B, 5, 1); p(20, ey + 4, B, 5, 1); p(7, ey + 1, D, 5, 3); p(20, ey + 1, D, 5, 3); }
    else if (c.eyes === 'tired') for (const x of [7, 20]) { p(x, ey, D, 5, 2); p(x, ey + 2, B, 5, 1); p(x + 1, ey + 3, B, 3, 2); p(x + 1, ey + 3, '#ffffff'); p(x, ey + 6, D, 5, 1); }
    else for (const x of [8, 20]) { p(x - 1, ey, '#f7f2ea', 6, 5); p(x, ey - 1, B, 4, 1); p(x + (x < 16 ? 1 : 0), ey, '#5b3b22', 3, 5); p(x + (x < 16 ? 1 : 0), ey + 1, B, 3, 3); p(x + (x < 16 ? 1 : 0), ey, '#ffffff', 1, 2); p(x - 1, ey + 5, D, 6, 1); }
    if (c.eyes === 'stern') { p(6, 10, HD, 4, 2); p(9, 11, HD, 4, 2); p(22, 10, HD, 4, 2); p(19, 11, HD, 4, 2); } else { p(7, 10, HD, 5, 2); p(6, 11, HD, 2, 1); p(20, 10, HD, 5, 2); p(24, 11, HD, 2, 1); }
    if (c.eyes === 'glasses') { const G = '#2b2f38'; for (const x of [5, 18]) { p(x, 12, G, 9, 1); p(x, 20, G, 9, 1); p(x, 12, G, 1, 9); p(x + 8, 12, G, 1, 9); p(x + 6, 13, '#dfeef5', 1, 2); } p(14, 14, G, 4, 1); p(0, 14, G, 5, 1); p(27, 14, G, 5, 1); }
    p(4, 20, '#e58a76', 4, 2); p(24, 20, '#e58a76', 4, 2); p(5, 19, '#eda08c', 2, 1); p(25, 19, '#eda08c', 2, 1); p(14, 17, D, 4, 4); p(14, 20, D2, 4, 1); p(15, 16, L, 1, 3);
    const hairs = (y0, y1, x0, x1) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const q = (x * 13 + y * 7) % 9; if (q < 2) p(x, y, HD); else if (q > 7) p(x, y, HL); } };
    if (c.beard === 'stubble') { for (let y = 21; y < 32; y++) for (let x = 2; x < 30; x++) if ((x * 3 + y * 5) % 4 === 0) p(x, y, D2); }
    if (c.beard === 'full' || c.beard === 'long') { p(1, 19, H, 4, 13); p(27, 19, H, 4, 13); p(4, 24, H, 24, 8); p(9, 22, H, 14, 3); hairs(20, 32, 1, 31); p(12, 26, '#8a3a30', 8, 1); p(13, 27, '#c96a58', 6, 1); }
    else { p(12, 26, '#8f4236', 8, 1); p(13, 27, '#d98873', 6, 1); p(11, 25, D); p(20, 25, D); }
    if (c.beard === 'mustache') { p(8, 22, H, 16, 3); p(6, 24, H, 3, 2); p(23, 24, H, 3, 2); hairs(22, 25, 8, 24); }
  });
}
function clothTex(c, front, mode) {
  return pixTex(32, 32, p => {
    const T = c.topC, L = shade(T, 1.22), D = shade(T, 0.74), DD = shade(T, 0.55); p(0, 0, T, 32, 32);
    if (c.top === 'plaid') { for (const x of [3, 13, 23]) p(x, 0, D, 5, 32); for (const y of [3, 13, 23]) { p(0, y, D, 32, 5); for (const x of [3, 13, 23]) p(x, y, DD, 5, 5); } for (const v of [0, 10, 20, 30]) { p(0, v, L, 32, 1); p(v, 0, L, 1, 32); } }
    if (c.top === 'stripes') for (let y = 1; y < 32; y += 7) { p(0, y, '#34507e', 32, 3); p(0, y + 3, '#2a4068', 32, 1); }
    if (c.top === 'plain') { for (let y = 0; y < 32; y += 2) for (let x = 0; x < 32; x += 4) { p(x + (y % 4 ? 2 : 0), y, shade(T, 0.9), 1, 2); p(x + (y % 4 ? 3 : 1), y, L, 1, 1); } for (let x = 0; x < 32; x += 2) p(x, 28, D, 1, 4); }
    if (c.top === 'rain') { p(0, 0, L, 32, 2); if (front) { p(14, 0, D, 1, 32); p(18, 0, D, 1, 32); for (const y of [5, 13, 21]) { p(15, y, '#8a6a2a', 3, 3); p(15, y, '#f0d27a', 2, 2); } } p(0, 26, D, 32, 1); for (const x of [6, 25]) p(x, 6, L, 1, 14); }
    if (mode === 'arm') { for (const [x, y] of [[4, 9], [18, 12], [10, 20], [24, 22]]) { p(x, y, D, 6, 1); p(x + 1, y + 1, D, 4, 1); } return; } // Falten
    if (front && c.over !== 'overall') { p(15, 0, D, 1, 32); for (const y of [4, 11, 18, 25]) p(16, y, '#e9dfc4', 1, 1); }
    p(0, 0, D, 2, 32); p(30, 0, D, 2, 32);
  });
}

/* Kasten mit runden Kanten; UV und Seiten-Gruppen bleiben erhalten. tx/tz: oben schmaler (<1) oder breiter (>1) */
function rbox(w, h, d, r = 0.05, seg = 3, tx = 1, tz = 1) {
  const g = new THREE.BoxGeometry(w, h, d, seg, seg, seg), P = g.attributes.position, N = g.attributes.normal, a = new THREE.Vector3(), b = new THREE.Vector3(); r = Math.min(r, w / 2, h / 2, d / 2);
  const ix = w / 2 - r, iy = h / 2 - r, iz = d / 2 - r, cl = (v, m) => Math.max(-m, Math.min(m, v));
  // Stützpunkte an den Rand legen, damit die Rundung auch bei wenigen Unterteilungen sitzt
  const grid = (v, half, inner) => { const q = Math.round((v / half + 1) / 2 * seg); return q === 0 ? -half : q === seg ? half : seg <= 2 ? 0 : -inner + (q - 1) / (seg - 2) * 2 * inner; };
  for (let i = 0; i < P.count; i++) {
    a.set(grid(P.getX(i), w / 2, ix), grid(P.getY(i), h / 2, iy), grid(P.getZ(i), d / 2, iz)); b.set(cl(a.x, ix), cl(a.y, iy), cl(a.z, iz)); a.sub(b); if (a.lengthSq() < 1e-9) a.fromBufferAttribute(N, i); a.normalize(); b.addScaledVector(a, r);
    const k = (b.y / h + 0.5); P.setXYZ(i, b.x * (1 + (tx - 1) * k), b.y, b.z * (1 + (tz - 1) * k)); N.setXYZ(i, a.x, a.y, a.z);
  }
  return g;
}
const LEG = { hip: 0.568, l1: 0.245, l2: 0.235, ankle: 0.085 }; // Beinmaße, die Laufanimation rechnet damit
export { LEG };
/* Körperformen. l1/l2/ankle: Beine, T: Rumpf (breit, hoch, tief), u/f: Ober- und Unterarm, sh: Schulterbreite, flat: kantige Flächen */
export const MODELS = {
  a: { name: 'Gemütlich', l1: 0.225, l2: 0.222, ankle: 0.092, T: [1.2, 1.0, 1.3], belly: 1, u: 0.2, f: 0.182, sh: 0.262, arm: 1.32, hand: 1.36, boot: 1.28, head: 1.06, leg: 1.3 },
  b: { name: 'Kräftig', l1: 0.315, l2: 0.3, ankle: 0.097, T: [1.08, 1.16, 1.08], belly: 0, u: 0.235, f: 0.215, sh: 0.27, arm: 1.28, hand: 1.26, boot: 1.24, head: 0.88, leg: 1.12 },
  c: { name: 'Kantig', l1: 0.275, l2: 0.27, ankle: 0.096, T: [1.1, 1.1, 1.02], belly: 0, u: 0.22, f: 0.21, sh: 0.3, arm: 1.3, hand: 1.66, boot: 1.52, head: 0.98, leg: 1.1, flat: true }
};

/* Fülllicht von vorn, nur auf der Figur: macht sie nachts beim Fang gut sichtbar, ohne die Nacht drumherum aufzuhellen */
export const charFill = { value: new THREE.Color(0, 0, 0) };
function fillLight(sh) {
  sh.uniforms.uFill = charFill;
  sh.fragmentShader = 'uniform vec3 uFill;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `outgoingLight += diffuseColor.rgb * uFill * (0.4 + 0.6 * smoothstep(0.15, 0.95, dot(normal, normalize(vViewPosition))));
#include <opaque_fragment>`);
}

/* Figur bauen. Gelenke in userData: body, torso, head, legL/R (knee, foot), armL/R (elbow, hand), rod */
export function makeAngler(grad = toonGradient(), char = CHAR_DEFAULT, skin = null, kit = null) { // kit: { model, rod, reel, lamp, lantern, net, thermos, waders }
  // skin: Rutenfarbe aus trophies.js
  const c = normalizeChar(char), mats = {}, texs = [];
  const M = col => mats[col] || (mats[col] = new THREE.MeshToonMaterial({ color: col, gradientMap: grad }));
  const TM = tex => { texs.push(tex); return new THREE.MeshToonMaterial({ map: tex, gradientMap: grad }); };
  const few = n => kit?.model === 'c' && n > 6 && n < 13 ? 6 : n;
  const mesh = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; return o; };
  const at = (o, rx = 0, ry = 0, rz = 0) => { o.rotation.set(rx, ry, rz); return o; };
  const box = (w, h, d, m, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), typeof m === 'string' ? M(m) : m, x, y, z);
  const rb = (w, h, d, m, x, y, z, r = 0.03, tx = 1, tz = 1, seg = 3) => mesh(rbox(w, h, d, r, seg, tx, tz), typeof m === 'string' ? M(m) : m, x, y, z);
  const cyl = (a, b, h, n, m, x, y, z) => mesh(new THREE.CylinderGeometry(a, b, h, few(n)), typeof m === 'string' ? M(m) : m, x, y, z);
  const ball = (r, m, x, y, z, sx = 1, sy = 1, sz = 1, n = 8) => { if (few(n) < n) { sx *= 1.06; sz *= 1.06; } n = few(n); const o = mesh(new THREE.SphereGeometry(r, n, Math.max(4, n - 2)), typeof m === 'string' ? M(m) : m, x, y, z); o.scale.set(sx, sy, sz); return o; };
  const pivot = (x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); return g; };
  const bw = { slim: 0.88, normal: 1, strong: 1.2 }[c.build], F = kit && MODELS[kit.model] || null, LG = F ? { hip: F.l1 + F.l2 + F.ankle + 0.003, l1: F.l1, l2: F.l2, ankle: F.ankle } : LEG;
  const glow = new THREE.MeshToonMaterial({ color: '#fff1c4', gradientMap: grad, emissive: '#ffc860', emissiveIntensity: 0 });
  const bake = (g, x, y, z) => { for (const o of g.children) if (o.isMesh) { o.updateMatrix(); o.geometry.applyMatrix4(o.matrix).scale(x, y, z); o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); } }; // fertige Teile in eine andere Körperform strecken

  let amT = null; const am2 = () => amT || (amT = TM(clothTex(c, false, 'arm')));
  const root = new THREE.Group(), body = pivot(0, LG.hip, 0); root.add(body);
  // Beine: Oberschenkel, Knie, Schaft und ein Fuß, der abrollt
  const legL = pivot(0.1 * bw, 0, 0), legR = pivot(-0.1 * bw, 0, 0), P = c.over === 'overall' ? c.overC : c.pantsC, PD = shade(P, 0.84), PL = shade(P, 1.1), BC = c.bootC, BD = shade(BC, 0.6), BL = shade(BC, 1.28);
  if (F) for (const leg of [legL, legR]) {
    const s = leg === legL ? 1 : -1, r = bw * F.leg, b = bw * F.boot, W = kit.waders, Q = W ? '#5d6b46' : P, QD = shade(Q, 0.82), QL = shade(Q, 1.12); leg.position.x = s * 0.102 * bw * (F.T[0] * 0.55 + 0.45);
    leg.add(cyl(0.1 * r, 0.08 * r, F.l1 + 0.03, 9, Q, 0, -F.l1 / 2, 0), at(cyl(0.0955 * r, 0.0925 * r, 0.02, 9, QD, 0, -F.l1 * 0.5, 0), 0.12, 0, s * 0.1), at(cyl(0.088 * r, 0.0885 * r, 0.018, 9, QD, 0, -F.l1 * 0.82, 0), -0.14, 0, 0));
    if (!W) leg.add(rb(0.024, 0.11, 0.11, QD, s * 0.094 * r, -F.l1 * 0.5, 0, 0.01), rb(0.03, 0.034, 0.118, QL, s * 0.095 * r, -F.l1 * 0.5 + 0.052, 0, 0.012));
    const knee = pivot(0, -F.l1, 0), L2 = F.l2; knee.add(ball(0.083 * r, Q, 0, 0, 0.002, 1, 0.95, 1), rb(0.105 * r, 0.1, 0.03, W ? QL : QL, 0, 0.0, 0.069 * r, 0.013), cyl(0.079 * r, 0.082 * r, L2 * 0.42, 9, Q, 0, -L2 * 0.2, 0), at(cyl(0.0835 * r, 0.0845 * r, 0.02, 9, QD, 0, -L2 * 0.22, 0), 0.1, 0, 0));
    if (W) knee.add(cyl(0.08 * r, 0.074 * r, L2 * 0.6, 9, Q, 0, -L2 * 0.62, 0)); // Wathose geht bis in den Stiefel
    else knee.add(cyl(0.094 * r, 0.09 * r, 0.03, 9, QD, 0, -L2 * 0.38, 0), cyl(0.087 * b, 0.092 * b, 0.05, 10, BL, 0, -L2 * 0.46, 0), cyl(0.086 * b, 0.086 * b, 0.012, 10, BD, 0, -L2 * 0.46 - 0.03, 0), cyl(0.079 * b, 0.069 * b, L2 * 0.5, 9, BC, 0, -L2 * 0.72, 0), at(cyl(0.0755 * b, 0.0745 * b, 0.02, 9, BD, 0, -L2 * 0.76, 0), 0.08, 0, 0), box(0.018, 0.022, 0.012, '#d8b45a', s * 0.075 * b, -L2 * 0.76, 0.012));
    const foot = pivot(0, -L2, 0), k = F.boot, fc = W ? shade(Q, 0.7) : BC, y0 = -F.ankle; // Sohle liegt auf y0
    foot.add(rb(0.132 * b, 0.1, 0.15 * k, fc, 0, y0 + 0.078, -0.012, 0.045), at(rb(0.13 * b, 0.08, 0.14 * k, fc, 0, y0 + 0.074, 0.075 * k, 0.036), 0.16), ball(0.07 * b, fc, 0, y0 + 0.05, 0.128 * k, 1.02, 0.66, 0.92, 10), rb(0.148 * b, 0.026, 0.19 * k, BD, 0, y0 + 0.014, 0.088 * k, 0.012), rb(0.138 * b, 0.04, 0.095 * k, shade(BC, 0.5), 0, y0 + 0.02, -0.042 * k, 0.012));
    if (!W) for (let i = 0; i < 3; i++) foot.add(at(rb(0.074 * b, 0.012, 0.016, BL, 0, y0 + 0.128 - i * 0.014, 0.035 * k + i * 0.032, 0.005), 0.2));
    knee.add(foot); leg.add(knee); leg.userData.knee = knee; leg.userData.foot = foot; body.add(leg);
  } else for (const leg of [legL, legR]) {
    const s = leg === legL ? 1 : -1;
    leg.add(cyl(0.098 * bw, 0.078 * bw, LEG.l1 + 0.03, 9, P, 0, -LEG.l1 / 2, 0), rb(0.022, 0.1, 0.1, PD, s * 0.088 * bw, -0.12, 0, 0.01), rb(0.026, 0.03, 0.105, PL, s * 0.089 * bw, -0.075, 0, 0.01));
    const knee = pivot(0, -LEG.l1, 0); knee.add(ball(0.08 * bw, P, 0, 0, 0.002, 1, 0.95, 1), cyl(0.077 * bw, 0.074 * bw, 0.1, 9, P, 0, -0.045, 0), cyl(0.092 * bw, 0.088 * bw, 0.035, 9, BL, 0, -0.1, 0), cyl(0.084 * bw, 0.07 * bw, 0.15, 9, BC, 0, -0.17, 0));
    const foot = pivot(0, -LEG.l2, 0); foot.add(rb(0.135 * bw, 0.1, 0.17, BC, 0, -0.02, 0.0, 0.045), rb(0.14 * bw, 0.08, 0.16, BC, 0, -0.035, 0.09, 0.04), rb(0.15 * bw, 0.028, 0.285, BD, 0, -0.071, 0.045, 0.012), box(0.07 * bw, 0.01, 0.018, BL, 0, 0.012, 0.075), box(0.08 * bw, 0.01, 0.018, BL, 0, 0.0, 0.11));
    knee.add(foot); leg.add(knee); leg.userData.knee = knee; leg.userData.foot = foot; body.add(leg);
  }
  body.add(rb(0.35 * bw, 0.17, 0.235, F && kit.waders ? '#5d6b46' : P, 0, 0.0, 0, 0.07, 1.02, 1)); if (F) bake(body, F.T[0], 1.06, F.T[2]);
  // Rumpf
  const torso = pivot(0, 0.05, 0); body.add(torso);
  const fr = TM(clothTex(c, true)), bk = TM(clothTex(c, false));
  torso.add(mesh(rbox(0.35 * bw, 0.4, 0.23, 0.075, 4, 1.17, 1.04), [bk, bk, bk, bk, fr, bk], 0, 0.21, 0));
  torso.add(rb(0.365 * bw, 0.048, 0.25, '#3a2a1c', 0, 0.025, 0, 0.02), rb(0.07, 0.055, 0.02, '#d8b45a', 0, 0.025, 0.125, 0.008), box(0.035, 0.024, 0.012, '#7a5a24', 0, 0.025, 0.134));
  torso.add(cyl(0.06, 0.068, 0.09, 8, shade(c.skin, 0.88), 0, 0.42, 0.005)); // Hals
  const tc = shade(c.topC, 1.12), td = shade(c.topC, 0.72), V = c.overC, VD = shade(V, 0.68), VL = shade(V, 1.2);
  if (c.top === 'plaid' || c.top === 'rain') torso.add(at(rb(0.1, 0.035, 0.09, tc, 0.052, 0.408, 0.07, 0.012), 0.5, 0.4, -0.35), at(rb(0.1, 0.035, 0.09, tc, -0.052, 0.408, 0.07, 0.012), 0.5, -0.4, 0.35), cyl(0.082, 0.092, 0.045, 9, tc, 0, 0.41, -0.012));
  else torso.add(cyl(0.078, 0.092, 0.05, 9, td, 0, 0.41, 0));
  if (c.top === 'rain') torso.add(ball(0.13, td, 0, 0.38, -0.12, 1, 0.6, 0.62)); // Kapuze im Nacken
  if (c.over === 'vest') {
    for (const s of [1, -1]) {
      torso.add(rb(0.125 * bw, 0.35, 0.245, V, s * 0.137 * bw, 0.215, 0.008, 0.045, 1.13, 1.05), rb(0.085 * bw, 0.085, 0.03, VL, s * 0.142 * bw, 0.115, 0.13, 0.014), rb(0.09 * bw, 0.028, 0.036, VD, s * 0.142 * bw, 0.157, 0.132, 0.01), rb(0.07 * bw, 0.06, 0.028, VL, s * 0.148 * bw, 0.262, 0.134, 0.012), rb(0.075 * bw, 0.022, 0.034, VD, s * 0.148 * bw, 0.295, 0.135, 0.008), box(0.008, 0.33, 0.012, VD, s * 0.076 * bw, 0.215, 0.128));
      torso.add(box(0.014, 0.014, 0.02, '#d8b45a', s * 0.142 * bw, 0.15, 0.152));
    }
    torso.add(rb(0.37 * bw, 0.35, 0.05, V, 0, 0.215, -0.1, 0.022, 1.14), box(0.36 * bw, 0.012, 0.012, VD, 0, 0.29, -0.128));
    torso.add(ball(0.016, '#d8443a', 0.12 * bw, 0.34, 0.128, 1, 1, 0.6, 6), at(box(0.006, 0.035, 0.006, '#f4f1ea', 0.13 * bw, 0.352, 0.13), 0, 0, 0.6), ball(0.014, '#f0d27a', 0.16 * bw, 0.33, 0.126, 1, 1, 0.6, 6)); // Fliegen am Stoff
  }
  if (c.over === 'overall') {
    torso.add(rb(0.375 * bw, 0.16, 0.25, V, 0, 0.09, 0, 0.05), rb(0.25 * bw, 0.2, 0.03, V, 0, 0.235, 0.115, 0.014), rb(0.13 * bw, 0.09, 0.02, VL, 0, 0.225, 0.133, 0.01), box(0.13 * bw, 0.012, 0.024, VD, 0, 0.268, 0.134));
    for (const s of [1, -1]) torso.add(at(rb(0.042, 0.17, 0.02, V, s * 0.105 * bw, 0.37, 0.095, 0.008), -0.45), rb(0.042, 0.03, 0.25, V, s * 0.105 * bw, 0.42, 0, 0.01), at(rb(0.042, 0.3, 0.02, V, s * 0.08 * bw, 0.28, -0.125, 0.008), 0, 0, s * 0.18), ball(0.018, '#f0d27a', s * 0.105 * bw, 0.318, 0.132, 1, 1, 0.5, 6));
  }
  if (c.bag === 'pack') {
    torso.add(rb(0.3, 0.33, 0.15, '#8a5a34', 0, 0.225, -0.2, 0.055), rb(0.315, 0.12, 0.17, '#a8713f', 0, 0.355, -0.205, 0.05), rb(0.2, 0.13, 0.06, '#7a4e2c', 0, 0.16, -0.285, 0.022), rb(0.205, 0.045, 0.066, '#a8713f', 0, 0.22, -0.287, 0.016), rb(0.05, 0.12, 0.1, '#7a4e2c', 0.165, 0.17, -0.2, 0.02), rb(0.05, 0.12, 0.1, '#7a4e2c', -0.165, 0.17, -0.2, 0.02));
    for (const s of [1, -1]) torso.add(box(0.026, 0.2, 0.012, '#5a3a20', s * 0.07, 0.28, -0.292), box(0.034, 0.026, 0.016, '#d8b45a', s * 0.07, 0.265, -0.3), at(rb(0.045, 0.2, 0.022, '#6e4528', s * 0.13 * bw, 0.33, 0.118, 0.008), -0.12), rb(0.045, 0.026, 0.25, '#6e4528', s * 0.13 * bw, 0.424, -0.01, 0.01));
    torso.add(at(cyl(0.065, 0.065, 0.36, 10, '#6f7a4a', 0, 0.465, -0.2), 0, 0, Math.PI / 2), at(cyl(0.068, 0.068, 0.025, 10, '#4a5232', 0.1, 0.465, -0.2), 0, 0, Math.PI / 2), at(cyl(0.068, 0.068, 0.025, 10, '#4a5232', -0.1, 0.465, -0.2), 0, 0, Math.PI / 2), at(cyl(0.035, 0.035, 0.365, 8, '#565f39', 0, 0.465, -0.2), 0, 0, Math.PI / 2));
    torso.add(cyl(0.032, 0.03, 0.06, 8, '#b9c2c4', 0.2, 0.1, -0.21)); // Blechbecher
  }
  if (c.bag === 'net') { const st = at(cyl(0.015, 0.018, 0.75, 6, '#8a6a3a', 0.05, 0.25, -0.16), 0, 0, 0.5), rg = mesh(new THREE.TorusGeometry(0.16, 0.014, 5, 14), M('#4a4a4a'), -0.18, 0.62, -0.16), nt = at(mesh(new THREE.ConeGeometry(0.15, 0.2, 10, 1, true), M('#e4ddc8'), -0.18, 0.62, -0.25), -Math.PI / 2); torso.add(st, rg, nt, at(rb(0.04, 0.46, 0.018, '#6e4528', 0, 0.23, 0.125, 0.006), 0, 0, 0.62)); }
  if (c.bag === 'basket') { torso.add(rb(0.32, 0.23, 0.17, '#b98a4e', 0, 0.15, -0.21, 0.04), rb(0.34, 0.045, 0.19, '#d3a564', 0, 0.275, -0.21, 0.018), rb(0.06, 0.09, 0.02, '#6e4528', 0, 0.22, -0.3, 0.006), at(rb(0.04, 0.46, 0.018, '#6e4528', 0, 0.24, 0.125, 0.006), 0, 0, 0.62)); for (const y of [0.09, 0.14, 0.19]) torso.add(box(0.325, 0.008, 0.176, '#93693a', 0, y, -0.211)); }
  if (F) {
    if (kit.net && c.bag === 'pack') { const n = makeNet(M); n.position.set(-0.03, 0.27, -0.315); n.updateMatrixWorld(true); for (const m of [...n.children]) { m.updateMatrix(); m.applyMatrix4(n.matrix); torso.add(m); } }
    if (kit.thermos && c.bag === 'pack') { const n = makeThermos(M); n.position.set(0.215, 0.2, -0.2); n.updateMatrix(); for (const m of [...n.children]) { m.applyMatrix4(n.matrix); torso.add(m); } }
    bake(torso, ...F.T); const [tx, ty, tz] = F.T, K = c.over === 'overall' ? c.overC : c.over === 'vest' ? shade(c.topC, 0.96) : c.topC;
    if (F.belly) torso.add(ball(0.185 * bw, K, 0, 0.205 * ty, 0.045 * tz, tx * 0.96, 0.76, 0.9, 14));
    for (const s of [1, -1]) torso.add(at(ball(0.1, am2(), s * 0.15 * bw * tx, 0.362 * ty, 0, 1.25, 0.72, 0.98, 9), 0, 0, -s * 0.42)); // Schulteransatz
    if (c.over === 'overall') { torso.add(at(rb(0.05, 0.1, 0.016, '#e9dfc4', -0.04, 0.262 * ty, 0.158 * tz, 0.006), 0, 0, 0.12), box(0.008, 0.07, 0.01, '#8a5a2e', 0.02, 0.29 * ty, 0.152 * tz)); torso.add(rb(0.09, 0.085, 0.055, '#6e4528', 0.2 * bw * tx, 0.0, 0.055, 0.02), rb(0.095, 0.032, 0.062, '#8a5a34', 0.2 * bw * tx, 0.034, 0.056, 0.012), box(0.018, 0.018, 0.012, '#d8b45a', 0.2 * bw * tx, 0.016, 0.092)); }
    torso.add(at(cyl(0.011, 0.011, 0.09, 6, '#4a3020', -0.205 * bw * tx, -0.035, 0.05), 0.1, 0, 0), at(rb(0.02, 0.1, 0.036, '#6e4528', -0.2 * bw * tx, -0.02, 0.05, 0.008), 0.1)); // Messer am Gürtel
  }
  // Kopf: rund, mit Ohren, Nase und Haarsträhnen
  const head = pivot(0, F ? 0.45 * F.T[1] - 0.012 : 0.45, F ? 0.012 : 0); torso.add(head); const hs = c.head * (F ? F.head : 1); head.scale.setScalar(hs);
  const sk = M(c.skin), H = c.hairC, HD = shade(H, 0.82), HL = shade(H, 1.15), hasHair = c.hair !== 'bald', hw = 0.35, hh = 0.34, hd = 0.33, face = TM(faceTex(c)), blink = faceTex(c, true); texs.push(blink);
  head.add(mesh(rbox(hw, hh, hd, 0.105, 5, 1.02, 1), [sk, sk, hasHair ? M(H) : sk, sk, face, hasHair ? M(H) : sk], 0, hh / 2, 0));
  const skD = shade(c.skin, 0.94), skN = shade(c.skin, 1.04);
  for (const s of [1, -1]) head.add(ball(0.038, skD, s * (hw / 2 + 0.008), 0.145, -0.01, 0.6, 1.1, 0.9), ball(0.02, shade(c.skin, 0.78), s * (hw / 2 + 0.022), 0.145, -0.002, 0.4, 1, 0.8, 6));
  head.add(ball(0.034, skN, 0, 0.125, hd / 2 + 0.012, 0.95, 0.85, 0.95));
  if (hasHair) { head.add(rb(hw + 0.03, 0.19, hd - 0.06, H, 0, 0.245, -0.045, 0.03), rb(hw + 0.01, 0.2, 0.07, H, 0, 0.19, -hd / 2 + 0.005, 0.03)); for (let i = 0; i < 5; i++) head.add(at(rb(0.06, 0.1, 0.035, i % 2 ? HD : H, (i - 2) * 0.066, 0.1 + (i % 2) * 0.012, -hd / 2 - 0.004, 0.014), 0.12)); for (const s of [1, -1]) head.add(rb(0.022, 0.13, 0.06, HD, s * (hw / 2 + 0.004), 0.2, 0.06, 0.01)); }
  if (c.hair === 'long') { head.add(rb(hw + 0.045, 0.36, 0.11, H, 0, 0.06, -hd / 2 + 0.02, 0.045), rb(hw - 0.05, 0.06, 0.09, HD, 0, -0.125, -hd / 2 + 0.02, 0.03)); for (const s of [1, -1]) head.add(rb(0.055, 0.31, 0.17, H, s * (hw / 2 + 0.018), 0.085, -0.055, 0.024), rb(0.045, 0.2, 0.05, HL, s * (hw / 2 + 0.022), 0.1, 0.035, 0.018)); }
  if (c.hair === 'pony') head.add(ball(0.05, H, 0, 0.215, -hd / 2 - 0.05), at(cyl(0.028, 0.055, 0.13, 8, H, 0, 0.15, -hd / 2 - 0.085), 0.35), at(cyl(0.055, 0.022, 0.16, 8, HD, 0, 0.02, -hd / 2 - 0.11), 0.1), at(cyl(0.045, 0.045, 0.028, 8, '#c94f3c', 0, 0.205, -hd / 2 - 0.066), 0.35));
  if (c.hair === 'curly') for (const [x, y, z] of [[0.17, 0.22, -0.04], [-0.17, 0.22, -0.04], [0.12, 0.12, -0.17], [-0.12, 0.12, -0.17], [0, 0.2, -0.19], [0.17, 0.1, -0.09], [-0.17, 0.1, -0.09], [0, 0.07, -0.18], [0.09, 0.24, -0.17], [-0.09, 0.24, -0.17]]) head.add(ball(0.075, x > 0 ? H : HD, x, y, z, 1, 1, 1, 7));
  if (c.beard === 'full') head.add(rb(0.31, 0.13, 0.1, H, 0, 0.02, hd / 2 - 0.035, 0.045, 1.05), rb(0.2, 0.08, 0.08, HD, 0, -0.045, hd / 2 - 0.03, 0.035), at(rb(0.1, 0.035, 0.035, HL, 0.045, 0.087, hd / 2 + 0.014, 0.014), 0, 0, -0.25), at(rb(0.1, 0.035, 0.035, HL, -0.045, 0.087, hd / 2 + 0.014, 0.014), 0, 0, 0.25));
  if (c.beard === 'long') head.add(rb(0.31, 0.15, 0.1, H, 0, 0.01, hd / 2 - 0.035, 0.045), rb(0.24, 0.14, 0.09, shade(H, 0.94), 0, -0.09, hd / 2 - 0.025, 0.04), rb(0.14, 0.13, 0.07, HD, 0, -0.18, hd / 2 - 0.02, 0.032), at(rb(0.11, 0.04, 0.04, HL, 0.05, 0.085, hd / 2 + 0.015, 0.015), 0, 0, -0.3), at(rb(0.11, 0.04, 0.04, HL, -0.05, 0.085, hd / 2 + 0.015, 0.015), 0, 0, 0.3));
  if (c.beard === 'mustache') head.add(at(rb(0.11, 0.042, 0.04, H, 0.048, 0.088, hd / 2 + 0.014, 0.016), 0, 0, -0.28), at(rb(0.11, 0.042, 0.04, H, -0.048, 0.088, hd / 2 + 0.014, 0.016), 0, 0, 0.28));
  const hc = c.hatC, hD = shade(hc, 0.72), hL = shade(hc, 1.16);
  if ((c.hat === 'none' || c.hat === 'crown') && hasHair) { head.add(rb(hw + 0.015, 0.1, hd + 0.01, H, 0, 0.325, -0.005, 0.045)); for (let i = 0; i < 5; i++) head.add(at(rb(0.075, 0.05, 0.12, i % 2 ? HL : H, -0.12 + i * 0.06, 0.36 + (i % 2) * 0.012, 0.09, 0.02), 0.3, 0, 0.12 * (i - 2))); }
  if (c.hat === 'bucket' || c.hat === 'straw') {
    const st = c.hat === 'straw', w = st ? 0.38 : 0.32, prof = [[0.215, 0.018], [w * 0.8, 0.0], [w, -0.032], [w + 0.006, -0.02], [w * 0.8, 0.018], [0.222, 0.036]].map(([x, y]) => new THREE.Vector2(x, y));
    const top = [[0.226, 0.0], [0.214, 0.09], [0.196, 0.135], [0.15, 0.158], [0.0, st ? 0.166 : 0.15]].map(([x, y]) => new THREE.Vector2(x, y));
    head.add(mesh(new THREE.LatheGeometry(prof, 18), M(hc), 0, 0.29, 0), mesh(new THREE.LatheGeometry(top, 16), M(hL), 0, 0.3, 0), cyl(0.228, 0.233, 0.046, 16, st ? '#a8432c' : hD, 0, 0.328, 0));
    head.add(cyl(w * 0.985, w * 0.985, 0.006, 18, hD, 0, 0.268, 0)); // dunkle Unterseite
    if (!st) head.add(at(rb(0.03, 0.075, 0.018, '#e8743b', 0.15, 0.352, 0.17, 0.006), 0, 0.7, 0.35), at(rb(0.018, 0.055, 0.014, '#f4f1ea', 0.172, 0.35, 0.15, 0.005), 0, 0.7, -0.1), ball(0.016, '#d8443a', 0.155, 0.325, 0.172, 1, 1, 1, 6));
  }
  if (c.hat === 'cap') { head.add(ball(0.205, hc, 0, 0.27, -0.005, 0.98, 0.82, 0.95, 12), rb(hw + 0.035, 0.05, hd + 0.03, hD, 0, 0.275, 0, 0.024), at(rb(0.27, 0.025, 0.19, hD, 0, 0.272, hd / 2 + 0.07, 0.012), 0.16), rb(0.12, 0.08, 0.02, '#f4f1ea', 0, 0.35, hd / 2 - 0.012, 0.01), ball(0.02, hL, 0, 0.438, -0.005, 1, 0.6, 1, 6)); head.children[head.children.length - 2].rotation.x = -0.35; }
  if (c.hat === 'beanie') { head.add(ball(0.21, hc, 0, 0.29, -0.005, 0.97, 0.92, 0.94, 12), rb(hw + 0.055, 0.09, hd + 0.05, hD, 0, 0.272, 0, 0.04), ball(0.05, hL, 0, 0.5, -0.01, 1, 0.9, 1, 7)); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; head.add(at(box(0.012, 0.08, 0.012, hc, Math.sin(a) * (hw / 2 + 0.024), 0.272, Math.cos(a) * (hd / 2 + 0.02)), 0, a)); } }
  if (c.hat === 'captain') head.add(cyl(0.212, 0.206, 0.075, 16, hc, 0, 0.3, 0), mesh(new THREE.LatheGeometry([[0.208, 0], [0.272, 0.055], [0.262, 0.09], [0.0, 0.112]].map(([x, y]) => new THREE.Vector2(x, y)), 18), M('#f4f1ea'), 0, 0.335, 0), at(rb(0.29, 0.02, 0.15, hD, 0, 0.268, hd / 2 + 0.06, 0.01), 0.3), cyl(0.216, 0.216, 0.014, 16, '#d8b45a', 0, 0.275, 0), ball(0.03, '#ffcf5a', 0, 0.312, 0.212, 1, 1, 0.4, 7), rb(0.06, 0.02, 0.012, '#ffcf5a', 0, 0.312, 0.214, 0.004));
  // Trophäenhüte
  const lathe = (pts, col, y, n = 18) => mesh(new THREE.LatheGeometry(pts.map(([x, q]) => new THREE.Vector2(x, q)), n), M(col), 0, y, 0);
  if (c.hat === 'frog') { head.add(ball(0.215, '#6bb23a', 0, 0.285, -0.005, 0.99, 0.86, 0.96, 12), rb(hw + 0.05, 0.075, hd + 0.045, '#4f8f2a', 0, 0.268, 0, 0.034)); for (const s of [1, -1]) head.add(ball(0.066, '#7cc648', s * 0.105, 0.46, 0.06, 1, 1, 1, 9), ball(0.05, '#fbfaf0', s * 0.108, 0.468, 0.092, 1, 1, 0.8, 9), ball(0.027, '#1a1a1a', s * 0.106, 0.47, 0.13, 1, 1.1, 0.5, 7), ball(0.02, '#f08a8a', s * 0.12, 0.345, 0.185, 1.2, 0.7, 0.4, 6)); head.add(rb(0.13, 0.014, 0.014, '#2f5a18', 0, 0.36, 0.2, 0.006)); }
  if (c.hat === 'pirate') { const K = '#2b2430', G = '#e0b040'; head.add(ball(0.2, K, 0, 0.3, -0.005, 0.98, 0.85, 0.96, 12)); for (const a of [0, 2.094, -2.094]) { const w = a ? 0.46 : 0.5, g = pivot(0, 0.3, 0); g.rotation.y = a + Math.PI; g.add(at(rb(w, 0.17, 0.028, K, 0, 0.05, 0.19, 0.013, 0.72), 0.22), at(rb(w * 0.8, 0.018, 0.034, G, 0, 0.128, 0.21, 0.008), 0.22)); g.updateMatrixWorld(true); for (const m of [...g.children]) { m.applyMatrix4(g.matrixWorld); head.add(m); } } head.add(at(rb(0.045, 0.24, 0.022, '#c8352c', 0.2, 0.46, -0.06, 0.01), -0.35, 0, -0.35), ball(0.03, G, 0.165, 0.36, 0.0, 1, 1, 1, 7)); }
  if (c.hat === 'viking') { head.add(ball(0.212, '#9aa4ae', 0, 0.29, -0.005, 0.99, 0.96, 0.97, 12), rb(hw + 0.045, 0.055, hd + 0.04, '#b98a3a', 0, 0.272, 0, 0.022), rb(0.045, 0.2, 0.03, '#b98a3a', 0, 0.385, 0.165, 0.012), rb(0.04, 0.09, 0.026, '#8a949e', 0, 0.225, hd / 2 + 0.026, 0.01)); head.children[head.children.length - 2].rotation.x = -0.55; for (const s of [1, -1]) head.add(ball(0.06, '#b98a3a', s * 0.2, 0.33, 0, 0.7, 1, 1, 8), at(cyl(0.042, 0.056, 0.11, 9, '#f1e6cc', s * 0.255, 0.36, 0), 0, 0, -s * 1.0), at(cyl(0.024, 0.042, 0.11, 9, '#e6d6b2', s * 0.325, 0.42, 0), 0, 0, -s * 0.5), at(cyl(0.003, 0.024, 0.11, 8, '#8a7550', s * 0.348, 0.52, 0), 0, 0, -s * 0.05)); for (const s of [-0.12, -0.06, 0.06, 0.12]) head.add(ball(0.012, '#f0d27a', s, 0.274, hd / 2 + 0.022, 1, 1, 0.6, 5)); }
  if (c.hat === 'star') { head.add(lathe([[0.21, 0.02], [0.34, -0.02], [0.345, -0.008], [0.215, 0.04]], '#2b2f6e', 0.29), cyl(0.335, 0.335, 0.006, 18, '#1c1f4a', 0, 0.27, 0), cyl(0.226, 0.232, 0.05, 16, '#e8b23a', 0, 0.325, 0), cyl(0.15, 0.222, 0.17, 14, '#3a3f8e', 0, 0.42, 0), at(cyl(0.085, 0.15, 0.15, 12, '#3a3f8e', 0.015, 0.57, -0.015), -0.12, 0, -0.12), at(cyl(0.012, 0.085, 0.17, 10, '#333882', 0.06, 0.71, -0.05), -0.35, 0, -0.42), ball(0.03, '#ffd34a', 0.105, 0.79, -0.085, 1, 1, 1, 7)); for (const [x, y, z, r] of [[0.02, 0.43, 0.192, 0.3], [-0.12, 0.4, 0.158, -0.2], [0.13, 0.47, 0.125, 0.5], [-0.04, 0.55, 0.128, 0.1], [0.05, 0.63, 0.075, -0.3], [-0.13, 0.46, -0.12, 0.2], [0.12, 0.41, -0.16, 0.4]]) for (const q of [0, 0.785]) head.add(at(box(0.04, 0.04, 0.012, '#ffe27a', x, y, z), -0.3 * Math.sign(z), Math.atan2(x, z), r + q)); }
  if (c.hat === 'fish') { const O = '#ef7a2c', W = '#fbf3e4'; head.add(ball(0.205, '#3a7fae', 0, 0.27, -0.005, 0.98, 0.7, 0.95, 12), rb(hw + 0.045, 0.06, hd + 0.04, '#2c638a', 0, 0.268, 0, 0.026), ball(0.13, O, 0, 0.47, 0.02, 0.72, 0.86, 1.5, 12), ball(0.1, W, 0, 0.43, 0.05, 0.74, 0.7, 1.5, 10), at(mesh(new THREE.ConeGeometry(0.105, 0.15, 4), M('#d85f1a'), 0, 0.49, -0.235), 1.4, 0.78, 0), at(rb(0.02, 0.1, 0.15, '#d85f1a', 0, 0.585, -0.01, 0.009), 0.25), ball(0.028, '#8a2f1a', 0, 0.45, 0.212, 1, 0.8, 0.5, 7)); for (const s of [1, -1]) head.add(ball(0.036, '#ffffff', s * 0.075, 0.5, 0.115, 0.6, 1, 1, 8), ball(0.02, '#161616', s * 0.093, 0.502, 0.124, 0.5, 1, 1, 6), at(rb(0.09, 0.016, 0.07, '#d85f1a', s * 0.125, 0.43, 0.02, 0.007), 0, 0, -s * 0.5)); for (const z of [0.04, -0.07]) head.add(mesh(new THREE.TorusGeometry(z > 0 ? 0.099 : 0.085, 0.012, 5, 14), M(W), 0, 0.472, z)); }
  if (c.hat === 'crown') { const G = '#f0b52c', GL = '#ffe28a'; head.add(lathe([[0.205, 0], [0.222, 0], [0.238, 0.1], [0.22, 0.1], [0.205, 0]], G, 0.325, 20), cyl(0.226, 0.226, 0.022, 20, GL, 0, 0.335, 0)); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, x = Math.sin(a) * 0.228, z = Math.cos(a) * 0.228; head.add(at(mesh(new THREE.ConeGeometry(0.052, 0.12, 4), M(G), x, 0.478, z), 0, a, 0), ball(0.02, GL, x, 0.545, z, 1, 1, 1, 6), ball(0.021, ['#d8322c', '#2f8fd8', '#3fae5a'][i % 3], x * 1.02, 0.385, z * 1.02, 1, 1, 1, 6)); } }
  if (F) { // kräftigere Gesichtszüge: Brauen, Nase, Bart in Strähnen
    const bz = hd / 2 + 0.008; for (const s of [1, -1]) if (hasHair || c.beard !== 'none') head.add(at(rb(0.092, 0.03, 0.032, c.eyes === 'stern' ? HD : H, s * 0.076, 0.226, bz, 0.012), 0, 0, s * (c.eyes === 'stern' ? 0.3 : -0.1)));
    head.add(ball(0.04, skN, 0, 0.12, hd / 2 + 0.018, 1.05, 0.86, 1.0, 9), ball(0.02, skN, 0.03, 0.112, hd / 2 + 0.01, 1, 0.8, 1, 6), ball(0.02, skN, -0.03, 0.112, hd / 2 + 0.01, 1, 0.8, 1, 6));
    if (c.beard === 'long' || c.beard === 'full') { const n = 7, lg = c.beard === 'long'; for (let i = 0; i < n; i++) { const q = i / (n - 1) * 2 - 1, a = q * 1.02, len = lg ? 0.25 - Math.abs(q) * 0.13 : 0.1; head.add(at(mesh(new THREE.ConeGeometry(0.04, len, 6), M([H, HL, HD][i % 3]), Math.sin(a) * 0.128, (lg ? -0.1 : -0.055) + Math.abs(q) * 0.055, Math.cos(a) * 0.075 + hd / 2 - 0.055), Math.PI - 0.1, 0, q * 0.2)); } for (const s of [1, -1]) head.add(rb(0.05, 0.15, 0.075, H, s * (hw / 2 - 0.004), 0.06, hd / 2 - 0.075, 0.02)); }
  }
  if (kit?.lamp) { const n = makeHeadlamp(M, glow, c.hat === 'bucket' || c.hat === 'straw'); n.updateMatrix(); for (const m of [...n.children]) { m.updateMatrix(); m.applyMatrix4(n.matrix); head.add(m); } }
  // Arme: Schulter, Ärmel, Unterarm und Hand mit Daumen
  const armL = pivot((F ? F.sh : 0.232) * bw, F ? 0.352 * F.T[1] : 0.365, 0), armR = pivot(-(F ? F.sh : 0.232) * bw, F ? 0.352 * F.T[1] : 0.365, 0), am = am2(), cuff = c.top === 'plain' || c.top === 'stripes' ? td : tc, roll = c.top === 'plaid';
  if (F) for (const arm of [armL, armR]) {
    const s = arm === armL ? 1 : -1, r = F.arm * (0.6 + bw * 0.4), U = F.u, L = F.f, h = F.hand;
    arm.add(ball(0.088 * r, am, 0, 0, 0, 1, 1, 1.02, 10), cyl(0.08 * r, 0.068 * r, U, 9, am, 0, -U / 2, 0));
    const el = pivot(0, -U, 0); el.add(ball(0.0685 * r, am, 0, 0, 0, 1, 1, 1, 8));
    if (c.top !== 'rain') el.add(cyl(0.0685 * r, 0.066 * r, L * 0.3, 9, am, 0, -L * 0.14, 0), cyl(0.077 * r, 0.075 * r, 0.036, 9, cuff, 0, -L * 0.3, 0), cyl(0.074 * r, 0.074 * r, 0.012, 9, shade(c.topC, 0.62), 0, -L * 0.3 - 0.02, 0), cyl(0.056 * r, 0.043 * r, L * 0.62, 9, c.skin, 0, -L * 0.62, 0)); // aufgekrempelt
    else el.add(cyl(0.066 * r, 0.058 * r, L * 0.8, 9, am, 0, -L * 0.38, 0), cyl(0.064 * r, 0.062 * r, 0.034, 9, cuff, 0, -L * 0.78, 0));
    const hand = pivot(0, -L, 0); hand.add(rb(0.07 * h, 0.075 * h, 0.05 * h, c.skin, 0, -0.012 * h, -0.012 * h, 0.022 * h)); for (let i = 0; i < 4; i++) hand.add(rb(0.0725 * h, 0.021 * h, 0.036 * h, i % 2 ? c.skin : skN, 0, (0.018 - i * 0.0195) * h, 0.027 * h, 0.009 * h, 1, 1, 2)); // Faust mit vier Fingern
    hand.add(at(rb(0.026 * h, 0.056 * h, 0.028 * h, skD, -s * 0.034 * h, 0.012 * h, 0.022 * h, 0.011 * h), -0.6, 0, s * 0.35)); el.add(hand); arm.add(el); arm.userData.elbow = el; arm.userData.hand = hand; torso.add(arm);
  } else for (const arm of [armL, armR]) {
    const s = arm === armL ? 1 : -1;
    arm.add(ball(0.082, am, 0, 0, 0, 1, 1, 1.02, 9), cyl(0.076, 0.062, 0.2, 9, am, 0, -0.1, 0));
    const el = pivot(0, -0.205, 0); el.add(ball(0.063, am, 0, 0, 0, 1, 1, 1, 8));
    if (roll) el.add(cyl(0.063, 0.058, 0.07, 9, am, 0, -0.03, 0), cyl(0.068, 0.066, 0.035, 9, cuff, 0, -0.072, 0), cyl(0.05, 0.042, 0.1, 8, c.skin, 0, -0.125, 0));
    else el.add(cyl(0.062, 0.052, 0.14, 9, am, 0, -0.07, 0), cyl(0.058, 0.055, 0.03, 9, cuff, 0, -0.145, 0));
    const hand = pivot(0, -0.19, 0); hand.add(rb(0.08, 0.09, 0.088, c.skin, 0, -0.012, 0, 0.032), at(rb(0.03, 0.06, 0.034, skD, -s * 0.034, -0.002, 0.038, 0.012), -0.5, 0, s * 0.3), box(0.07, 0.004, 0.006, shade(c.skin, 0.8), 0, -0.03, 0.043));
    el.add(hand); arm.add(el); arm.userData.elbow = el; arm.userData.hand = hand; torso.add(arm);
  }
  // Angel in der rechten Hand: Korkgriff, Rolle mit Kurbel, Rutenringe
  const rod = new THREE.Group(); armR.userData.elbow.add(rod); rod.position.set(0, -0.2, 0.02);
  let pole, tipY = 0.95, crank = null, rodL = 1.9, rodB = 0.08;
  if (F) { rod.position.set(0, -F.f - 0.012, 0.012); const q = fillRod(rod, M, kit.rod, kit.reel, skin); crank = q.crank; rodL = q.L; rodB = q.B; pole = new THREE.Object3D(); pole.position.y = q.L; rod.add(pole); tipY = 0; rod.rotation.x = 1.15; }
  else {
    const Kp = skin ? new THREE.MeshToonMaterial({ color: skin.pole, gradientMap: grad, emissive: skin.glow || '#000000' }) : '#2b2b2b', kg = skin ? skin.grip : '#c99a5e', pole0 = cyl(skin ? 0.011 : 0.008, skin ? 0.023 : 0.02, 1.9, 6, Kp, 0, 0.95, 0), reel = at(cyl(0.045, 0.045, 0.05, 12, skin ? shade(skin.reel, 0.85) : '#c9c4bb', 0, 0.2, -0.055), 0, 0, Math.PI / 2);
  pole = pole0; rod.add(pole, cyl(0.028, 0.03, 0.16, 8, kg, 0, 0.0, 0), cyl(0.026, 0.028, 0.12, 8, shade(kg, 0.9), 0, 0.28, 0), cyl(0.031, 0.031, 0.02, 8, '#3a3a3a', 0, -0.085, 0), reel, at(cyl(0.03, 0.03, 0.056, 12, skin ? skin.reel : '#e8743b', 0, 0.2, -0.055), 0, 0, Math.PI / 2), box(0.014, 0.05, 0.05, '#6d6a64', 0, 0.2, -0.03), at(box(0.01, 0.07, 0.014, '#8d8a84', 0.034, 0.2, -0.055), 0.7), ball(0.014, '#3a2a1c', 0.045, 0.222, -0.075, 1, 1, 1, 6));
  if (skin) for (let i = 0; i < 10; i++) { const y = 0.42 + i * 0.145, r = 0.0225 - y * 0.0063, B = skin.bands; rod.add(cyl(r, r + 0.001, B ? 0.115 : 0.05, 7, B ? B[Math.floor(i / 2) % B.length] : skin.band, 0, y, 0)); } // farbige Ringe
  for (const y of [0.55, 0.9, 1.25, 1.6, 1.88]) rod.add(at(mesh(new THREE.TorusGeometry(0.018 - y * 0.004, 0.0045, 4, 8), M('#b9b4aa'), 0, y, -0.02), Math.PI / 2)); rod.rotation.x = 1.15;
  }
  let lantern = null; if (F && kit.lantern) { lantern = makeLantern(M, glow); if (c.bag === 'pack') lantern.position.set(-0.225 * F.T[0], 0.3 * F.T[1], -0.2 * F.T[2]); else lantern.position.set(-0.2 * bw, 0.02, -0.08); torso.add(lantern); }
  // einfarbige Teile je Gelenk zu einem Netz zusammenfassen (viel weniger Zeichenaufrufe)
  const vm = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: grad });
  const joints = [body, torso, head, rod]; for (const l of [legL, legR]) joints.push(l, l.userData.knee, l.userData.foot); for (const a of [armL, armR]) joints.push(a, a.userData.elbow, a.userData.hand); if (crank) joints.push(crank); if (lantern) joints.push(lantern);
  const fuse = (g, parts, mat, key) => {
    if (parts.length < 2) return; const flat = F && F.flat && !key; const P3 = [], N3 = [], C3 = [], U = [];
    for (const o of parts) { o.updateMatrix(); const q = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrix), n = q.attributes.position.count, k = o.material.color; for (const v of q.attributes.position.array) P3.push(v); for (const v of q.attributes.normal.array) N3.push(v); if (key) for (const v of q.attributes.uv.array) U.push(v); else for (let i = 0; i < n; i++) { const f = 0.93 + 0.09 * q.attributes.normal.getY(i); C3.push(k.r * f, k.g * f, k.b * f); } q.dispose(); o.geometry.dispose(); g.remove(o); }
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(P3, 3)); bg.setAttribute('normal', new THREE.Float32BufferAttribute(N3, 3)); if (key) bg.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); else bg.setAttribute('color', new THREE.Float32BufferAttribute(C3, 3));
    if (flat) { bg.computeVertexNormals(); const Q = bg.attributes.position.count; for (let i = 0; i < Q; i += 3) { const l = 0.95 + 0.075 * ((i * 7919) % 97) / 97; for (let j = 0; j < 9; j++) C3[i * 3 + j] *= l; } bg.setAttribute('color', new THREE.Float32BufferAttribute(C3, 3)); } // kantig: jede Fläche für sich
    const bm = new THREE.Mesh(bg, mat); bm.castShadow = true; g.add(bm);
  };
  for (const g of joints) { fuse(g, g.children.filter(o => o.isMesh && o !== pole && o.material !== glow && !Array.isArray(o.material) && !o.material.map), vm); fuse(g, g.children.filter(o => o.isMesh && o.material === am), am, true); }
  root.traverse(o => { for (const m of [].concat(o.material || [])) m.onBeforeCompile = fillLight; });
  const open = face.map; let shut = false;
  root.userData = { body, torso, head, legL, legR, armL, armR, rod, pole, tipY, crank, lantern, glow, rodL, rodB, F, LEG: LG, bodyY: LG.hip, blink(on) { if (on !== shut) { shut = on; face.map = on ? blink : open; } }, dispose() { for (const t of texs) t.dispose(); root.traverse(o => o.geometry && o.geometry.dispose()); } };
  return root;
}

/* Bedienfeld (HTML) für Editor und Spiel */
export function charPanelHTML(c, hats = {}) { // hats: freigeschaltete Trophäenhüte { id: Name }
  const chip = (k, v, n) => `<button data-ck="${k}" data-cv="${v}" class="${c[k] === v ? 'on' : ''}" aria-pressed="${c[k] === v}">${n}</button>`;
  return `<div class="ch-sec"><b>Vorlagen</b><div class="ch-chips">${CHAR_PRESETS.map((p, i) => `<button data-cpreset="${i}">${p[0]}</button>`).join('')}<button data-crand="1">Zufall</button></div></div>
    <div class="ch-sec"><b>Kopfgröße</b><input type="range" min="90" max="160" value="${Math.round(c.head * 100)}" data-chead aria-label="Kopfgröße"></div>
    ${Object.entries(CHAR_OPTIONS).map(([k, o]) => `<div class="ch-sec"><b>${o.name}</b><div class="ch-chips">${Object.entries(k === 'hat' ? { ...o.opts, ...hats } : o.opts).map(([v, n]) => chip(k, v, n)).join('')}</div></div>`).join('')}
    ${Object.entries(CHAR_COLORS).map(([k, o]) => `<div class="ch-sec"><b>${o.name}</b><div class="ch-cols">${o.cols.map(v => `<button data-ck="${k}" data-cv="${v}" class="${c[k] === v ? 'on' : ''}" aria-label="${o.name} ${v}" style="background:${v}"></button>`).join('')}<label class="ch-own" title="Eigene Farbe"><input type="color" data-cc="${k}" value="${c[k]}"></label></div></div>`).join('')}`;
}
export function bindCharPanel(root, get, set, hats) {
  const re = () => { const s = root.scrollTop; root.innerHTML = charPanelHTML(get(), hats); root.scrollTop = s; };
  root.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.cpreset) set({ ...CHAR_PRESETS[+b.dataset.cpreset][1] });
    else if (b.dataset.crand) { const o = { ...get() }, pick = a => a[(Math.random() * a.length) | 0]; for (const k in CHAR_OPTIONS) o[k] = pick(Object.keys(CHAR_OPTIONS[k].opts)); for (const k in CHAR_COLORS) o[k] = pick(CHAR_COLORS[k].cols); o.head = 1 + Math.random() * 0.45; set(o); }
    else if (b.dataset.ck) set({ ...get(), [b.dataset.ck]: b.dataset.cv }); else return;
    re();
  };
  root.oninput = e => { if (e.target.dataset.chead !== undefined) set({ ...get(), head: +e.target.value / 100 }); if (e.target.dataset.cc) set({ ...get(), [e.target.dataset.cc]: e.target.value }); };
  re(); return re;
}
