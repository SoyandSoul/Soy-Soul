// Angelspiel – Figur: 3D-Angler mit Pixel-Gesicht, frei anpassbar (Editor und Spiel nutzen dieselben Optionen)
import * as THREE from 'three';
import { toonGradient } from './world.js';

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
  for (const k in CHAR_COLORS) if (/^#[0-9a-f]{6}$/i.test(c[k])) o[k] = c[k];
  o.head = Math.min(1.6, Math.max(0.9, +c.head || CHAR_DEFAULT.head)); return o;
}

const shade = (h, f) => { const n = parseInt(h.slice(1), 16), q = v => Math.max(0, Math.min(255, Math.round(v * f))); return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(v => q(v).toString(16).padStart(2, '0')).join(''); };
function pixTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  draw((x, y, col, a = 1, b = 1) => { g.fillStyle = col; g.fillRect(x, y, a, b); });
  const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; return t;
}

function faceTex(c) {
  return pixTex(16, 16, p => {
    const S = c.skin, D = shade(S, 0.8), H = c.hairC, B = '#2a1c14';
    p(0, 0, S, 16, 16); p(0, 14, D, 16, 2); p(0, 0, D, 1, 16); p(15, 0, D, 1, 16);
    if (c.hair !== 'bald' || c.hat !== 'none') { p(0, 0, H, 16, 2); p(0, 2, H, 2, 3); p(14, 2, H, 2, 3); }
    // Augen
    const ey = 7;
    if (c.eyes === 'tired') { p(3, ey, B, 3, 1); p(10, ey, B, 3, 1); p(4, ey + 1, B, 1, 1); p(11, ey + 1, B, 1, 1); p(3, ey + 2, D, 3, 1); p(10, ey + 2, D, 3, 1); }
    else { p(4, ey, B, 2, 3); p(10, ey, B, 2, 3); p(4, ey, '#ffffff'); p(10, ey, '#ffffff'); }
    const br = shade(H, 0.8);
    if (c.eyes === 'stern') { p(3, 5, br, 2, 1); p(5, 6, br, 2, 1); p(11, 5, br, 2, 1); p(9, 6, br, 2, 1); } else { p(3, 5, br, 3, 1); p(10, 5, br, 3, 1); }
    if (c.eyes === 'glasses') { const G = '#2b2f38'; for (const x of [2, 9]) { p(x, 6, G, 5, 1); p(x, 10, G, 5, 1); p(x, 6, G, 1, 5); p(x + 4, 6, G, 1, 5); } p(7, 7, G, 2, 1); }
    p(2, 10, '#e58a76', 2, 1); p(12, 10, '#e58a76', 2, 1); p(7, 9, D, 2, 2);
    if (c.beard === 'stubble') { for (let y = 11; y < 16; y++) for (let x = 1; x < 15; x++) if ((x + y) % 2) p(x, y, shade(S, 0.68)); }
    if (c.beard === 'full' || c.beard === 'long') { p(1, 10, H, 2, 6); p(13, 10, H, 2, 6); p(2, 12, H, 12, 4); p(4, 11, H, 8, 1); p(6, 13, '#8a3a30', 4, 1); p(3, 14, br, 2, 1); p(9, 15, br, 3, 1); }
    else p(6, 13, '#9a4a3a', 4, 1);
    if (c.beard === 'mustache') { p(4, 11, H, 8, 2); p(3, 12, H); p(12, 12, H); }
  });
}
function clothTex(c, front, mode) {
  return pixTex(16, 16, p => {
    const T = c.topC, L = shade(T, 1.25), D = shade(T, 0.72); p(0, 0, T, 16, 16);
    if (c.top === 'plaid') { for (const x of [2, 7, 12]) p(x, 0, D, 2, 16); for (const y of [2, 7, 12]) { p(0, y, D, 16, 2); for (const x of [2, 7, 12]) p(x, y, shade(T, 0.5), 2, 2); } for (const y of [5, 10]) p(0, y, L, 16, 1); }
    if (c.top === 'stripes') for (let y = 1; y < 16; y += 4) p(0, y, '#34507e', 16, 2);
    if (c.top === 'plain') { for (let y = 0; y < 16; y += 2) for (let x = (y / 2) % 2; x < 16; x += 2) p(x, y, shade(T, 0.92)); p(0, 14, D, 16, 2); }
    if (c.top === 'rain') { p(0, 0, L, 16, 1); if (front) { p(7, 0, D, 2, 16); for (const y of [3, 7, 11]) p(7, y, '#f0d27a', 2, 1); } p(0, 13, D, 16, 1); }
    if (mode === 'arm') { p(0, 13, D, 16, 3); return; }
    const V = c.overC, VD = shade(V, 0.7), VL = shade(V, 1.22);
    if (c.over === 'vest') {
      if (front) { p(0, 0, V, 5, 16); p(11, 0, V, 5, 16); p(5, 0, VD, 1, 16); p(10, 0, VD, 1, 16); for (const x of [1, 12]) { p(x, 4, VD, 3, 1); p(x, 5, VL, 3, 2); p(x, 10, VD, 3, 1); p(x, 11, VL, 3, 3); } p(2, 2, '#d8443a'); p(13, 2, '#f0d27a'); }
      else { p(0, 0, V, 16, 16); p(0, 9, VD, 16, 1); p(0, 0, VL, 16, 1); }
    }
    if (c.over === 'overall') { p(0, 10, V, 16, 6); p(2, 0, V, 2, 10); p(12, 0, V, 2, 10); if (front) { p(3, 5, V, 10, 6); p(6, 7, VD, 4, 1); p(6, 8, VL, 4, 2); p(3, 5, '#f0d27a'); p(12, 5, '#f0d27a'); } }
  });
}

/* Figur bauen. Gelenke in userData: body, torso, head, legL/R (knee), armL/R (elbow), rod, hands */
export function makeAngler(grad = toonGradient(), char = CHAR_DEFAULT) {
  const c = normalizeChar(char), mats = {}, texs = [];
  const M = col => mats[col] || (mats[col] = new THREE.MeshToonMaterial({ color: col, gradientMap: grad }));
  const TM = tex => { texs.push(tex); return new THREE.MeshToonMaterial({ map: tex, gradientMap: grad }); };
  const mesh = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; return o; };
  const box = (w, h, d, m, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), typeof m === 'string' ? M(m) : m, x, y, z);
  const cyl = (a, b, h, n, m, x, y, z) => mesh(new THREE.CylinderGeometry(a, b, h, n), M(m), x, y, z);
  const pivot = (x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); return g; };
  const bw = { slim: 0.88, normal: 1, strong: 1.2 }[c.build];

  const root = new THREE.Group(), body = pivot(0, 0.52, 0); root.add(body);
  const legL = pivot(0.11 * bw, 0, 0), legR = pivot(-0.11 * bw, 0, 0), P = c.over === 'overall' ? c.overC : c.pantsC;
  for (const leg of [legL, legR]) {
    leg.add(box(0.18 * bw, 0.28, 0.2, P, 0, -0.13, 0));
    const knee = pivot(0, -0.26, 0); knee.add(box(0.17 * bw, 0.14, 0.19, P, 0, -0.06, 0)); knee.add(box(0.2 * bw, 0.13, 0.22, c.bootC, 0, -0.16, 0)); knee.add(box(0.2 * bw, 0.09, 0.12, shade(c.bootC, 1.15), 0, -0.21, 0.13));
    leg.add(knee); leg.userData.knee = knee; body.add(leg);
  }
  const torso = pivot(0, 0.0, 0); body.add(torso);
  const fr = TM(clothTex(c, true)), bk = TM(clothTex(c, false));
  torso.add(mesh(new THREE.BoxGeometry(0.44 * bw, 0.44, 0.28), [bk, bk, bk, M(P), fr, bk], 0, 0.22, 0));
  torso.add(box(0.45 * bw, 0.05, 0.29, '#3a2a1c', 0, 0.02, 0), box(0.08, 0.06, 0.02, '#d8b45a', 0, 0.02, 0.15));
  if (c.bag === 'pack') { torso.add(box(0.32, 0.34, 0.16, '#8a5a34', 0, 0.24, -0.22), box(0.34, 0.12, 0.18, '#a8713f', 0, 0.37, -0.22), box(0.2, 0.12, 0.05, '#6e4528', 0, 0.17, -0.32)); const roll = cyl(0.07, 0.07, 0.4, 7, '#6f7a4a', 0, 0.48, -0.22); roll.rotation.z = Math.PI / 2; torso.add(roll); }
  if (c.bag === 'net') { const st = cyl(0.015, 0.015, 0.7, 4, '#8a6a3a', 0.05, 0.25, -0.18); st.rotation.z = 0.5; const rg = mesh(new THREE.TorusGeometry(0.16, 0.014, 4, 10), M('#4a4a4a'), -0.16, 0.6, -0.18); const nt = mesh(new THREE.ConeGeometry(0.15, 0.2, 7, 1, true), M('#e4ddc8'), -0.16, 0.6, -0.27); nt.rotation.x = -Math.PI / 2; torso.add(st, rg, nt); }
  if (c.bag === 'basket') { torso.add(box(0.34, 0.24, 0.18, '#b98a4e', 0, 0.16, -0.23), box(0.36, 0.05, 0.2, '#d3a564', 0, 0.29, -0.23), box(0.06, 0.08, 0.02, '#6e4528', 0, 0.22, -0.33)); }
  // Kopf
  const head = pivot(0, 0.44, 0); torso.add(head); const hs = c.head; head.scale.setScalar(hs);
  const sk = M(c.skin), H = c.hairC, hasHair = c.hair !== 'bald', hw = 0.36, hh = 0.33, hd = 0.33;
  head.add(mesh(new THREE.BoxGeometry(hw, hh, hd), [sk, sk, hasHair ? M(H) : sk, sk, TM(faceTex(c)), hasHair ? M(H) : sk], 0, hh / 2, 0));
  head.add(box(0.05, 0.07, 0.06, shade(c.skin, 0.94), hw / 2 + 0.015, 0.14, 0), box(0.05, 0.07, 0.06, shade(c.skin, 0.94), -hw / 2 - 0.015, 0.14, 0), box(0.06, 0.05, 0.05, shade(c.skin, 0.92), 0, 0.12, hd / 2 + 0.015));
  if (hasHair) head.add(box(hw + 0.03, 0.16, hd - 0.08, H, 0, 0.25, -0.05), box(hw + 0.02, 0.2, 0.05, H, 0, 0.2, -hd / 2 - 0.01));
  if (c.hair === 'long') head.add(box(hw + 0.04, 0.34, 0.1, H, 0, 0.08, -hd / 2 + 0.01), box(0.05, 0.28, 0.16, H, hw / 2 + 0.02, 0.1, -0.06), box(0.05, 0.28, 0.16, H, -hw / 2 - 0.02, 0.1, -0.06));
  if (c.hair === 'pony') { const z = box(0.11, 0.3, 0.1, H, 0, 0.08, -hd / 2 - 0.08); z.rotation.x = 0.25; head.add(z, box(0.12, 0.05, 0.11, '#c94f3c', 0, 0.21, -hd / 2 - 0.05)); }
  if (c.hair === 'curly') for (const [x, y, z] of [[0.17, 0.2, -0.06], [-0.17, 0.2, -0.06], [0.12, 0.12, -0.17], [-0.12, 0.12, -0.17], [0, 0.2, -0.19], [0.16, 0.1, -0.1], [-0.16, 0.1, -0.1]]) head.add(mesh(new THREE.IcosahedronGeometry(0.085, 0), M(H), x, y, z));
  if (c.beard === 'full') head.add(box(0.3, 0.11, 0.07, H, 0, 0.015, hd / 2), box(0.2, 0.06, 0.06, shade(H, 0.88), 0, -0.05, hd / 2 - 0.01));
  if (c.beard === 'long') head.add(box(0.3, 0.13, 0.08, H, 0, 0.01, hd / 2), box(0.23, 0.12, 0.07, shade(H, 0.93), 0, -0.09, hd / 2), box(0.13, 0.1, 0.06, shade(H, 0.86), 0, -0.18, hd / 2));
  if (c.beard === 'mustache') head.add(box(0.2, 0.05, 0.05, H, 0, 0.09, hd / 2 + 0.02));
  const hc = c.hatC, hD = shade(hc, 0.72), hL = shade(hc, 1.18);
  if (c.hat === 'none' && c.hair !== 'bald') { head.add(box(hw + 0.02, 0.07, hd + 0.02, H, 0, 0.345, 0), box(0.2, 0.05, 0.12, shade(H, 1.12), 0.05, 0.39, 0.06)); }
  if (c.hat === 'bucket' || c.hat === 'straw') { const w = c.hat === 'straw' ? 0.37 : 0.31; head.add(cyl(w, w + 0.02, 0.04, 12, hc, 0, 0.29, 0), cyl(0.185, 0.225, 0.15, 10, hL, 0, 0.375, 0), cyl(0.228, 0.232, 0.05, 10, c.hat === 'straw' ? '#a8432c' : hD, 0, 0.325, 0)); if (c.hat === 'bucket') head.add(box(0.04, 0.05, 0.03, '#e8743b', 0.13, 0.34, 0.2), box(0.03, 0.03, 0.03, '#f4f1ea', 0.13, 0.38, 0.2)); }
  if (c.hat === 'cap') head.add(box(hw + 0.05, 0.13, hd + 0.05, hc, 0, 0.33, 0), box(hw - 0.06, 0.05, hd - 0.06, hL, 0, 0.41, 0), box(hw - 0.02, 0.035, 0.17, hD, 0, 0.285, hd / 2 + 0.09), box(0.12, 0.08, 0.02, '#f4f1ea', 0, 0.34, hd / 2 + 0.03));
  if (c.hat === 'beanie') head.add(box(hw + 0.06, 0.09, hd + 0.06, hD, 0, 0.28, 0), box(hw + 0.03, 0.13, hd + 0.03, hc, 0, 0.37, 0), box(hw - 0.08, 0.06, hd - 0.08, hL, 0, 0.45, 0));
  if (c.hat === 'captain') head.add(cyl(0.21, 0.2, 0.07, 10, hc, 0, 0.3, 0), cyl(0.27, 0.22, 0.09, 10, '#f4f1ea', 0, 0.375, 0), box(0.3, 0.03, 0.12, hD, 0, 0.275, hd / 2 + 0.07), box(0.08, 0.07, 0.02, '#ffcf5a', 0, 0.32, 0.215));
  // Arme
  const armL = pivot(0.27 * bw, 0.4, 0), armR = pivot(-0.27 * bw, 0.4, 0), am = TM(clothTex(c, false, 'arm'));
  for (const arm of [armL, armR]) { arm.add(box(0.13, 0.23, 0.15, am, 0, -0.1, 0)); const el = pivot(0, -0.21, 0); el.add(box(0.12, 0.17, 0.14, am, 0, -0.07, 0)); el.add(box(0.11, 0.1, 0.12, c.skin, 0, -0.19, 0)); arm.add(el); arm.userData.elbow = el; torso.add(arm); }
  // Angel in der rechten Hand
  const rod = new THREE.Group(); armR.userData.elbow.add(rod); rod.position.set(0, -0.2, 0.02);
  const pole = cyl(0.01, 0.024, 1.9, 4, '#2b2b2b', 0, 0.95, 0), grip = cyl(0.03, 0.03, 0.3, 5, '#a8713f', 0, 0.08, 0), reel = cyl(0.05, 0.05, 0.07, 8, '#c9c4bb', 0.05, 0.22, 0); reel.rotation.z = Math.PI / 2;
  rod.add(pole, grip, reel); rod.rotation.x = 1.15;
  // einfarbige Teile je Gelenk zu einem Netz zusammenfassen (viel weniger Zeichenaufrufe)
  const vm = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: grad });
  for (const g of [body, torso, head, rod, legL, legR, armL, armR, legL.userData.knee, legR.userData.knee, armL.userData.elbow, armR.userData.elbow]) {
    const parts = g.children.filter(o => o.isMesh && o !== pole && !Array.isArray(o.material) && !o.material.map); if (parts.length < 2) continue;
    const P3 = [], N3 = [], C3 = [];
    for (const o of parts) { o.updateMatrix(); const q = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrix), n = q.attributes.position.count; for (const v of q.attributes.position.array) P3.push(v); for (const v of q.attributes.normal.array) N3.push(v); const k = o.material.color; for (let i = 0; i < n; i++) C3.push(k.r, k.g, k.b); q.dispose(); o.geometry.dispose(); g.remove(o); }
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(P3, 3)); bg.setAttribute('normal', new THREE.Float32BufferAttribute(N3, 3)); bg.setAttribute('color', new THREE.Float32BufferAttribute(C3, 3));
    const bm = new THREE.Mesh(bg, vm); bm.castShadow = true; g.add(bm);
  }
  root.userData = { body, torso, head, legL, legR, armL, armR, rod, pole, bodyY: 0.52, dispose() { for (const t of texs) t.dispose(); root.traverse(o => o.geometry && o.geometry.dispose()); } };
  return root;
}

/* Bedienfeld (HTML) für Editor und Spiel */
export function charPanelHTML(c) {
  const chip = (k, v, n) => `<button data-ck="${k}" data-cv="${v}" class="${c[k] === v ? 'on' : ''}" aria-pressed="${c[k] === v}">${n}</button>`;
  return `<div class="ch-sec"><b>Vorlagen</b><div class="ch-chips">${CHAR_PRESETS.map((p, i) => `<button data-cpreset="${i}">${p[0]}</button>`).join('')}<button data-crand="1">Zufall</button></div></div>
    <div class="ch-sec"><b>Kopfgröße</b><input type="range" min="90" max="160" value="${Math.round(c.head * 100)}" data-chead aria-label="Kopfgröße"></div>
    ${Object.entries(CHAR_OPTIONS).map(([k, o]) => `<div class="ch-sec"><b>${o.name}</b><div class="ch-chips">${Object.entries(o.opts).map(([v, n]) => chip(k, v, n)).join('')}</div></div>`).join('')}
    ${Object.entries(CHAR_COLORS).map(([k, o]) => `<div class="ch-sec"><b>${o.name}</b><div class="ch-cols">${o.cols.map(v => `<button data-ck="${k}" data-cv="${v}" class="${c[k] === v ? 'on' : ''}" aria-label="${o.name} ${v}" style="background:${v}"></button>`).join('')}<label class="ch-own" title="Eigene Farbe"><input type="color" data-cc="${k}" value="${c[k]}"></label></div></div>`).join('')}`;
}
export function bindCharPanel(root, get, set) {
  const re = () => { const s = root.scrollTop; root.innerHTML = charPanelHTML(get()); root.scrollTop = s; };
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
