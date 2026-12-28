// Kopie aus games/angelspiel/shared, erzeugt von tools/figur.mjs. Nicht hier ändern.
// Angelspiel – sichtbare Ausrüstung an der Figur: sieben Ruten, vier Rollen, Köder am Haken, Stirnlampe, Laterne, Kescher
import * as THREE from '../../lib/three.module.min.js';

/* L: Länge ab der Hand (m), B: Griff unterhalb der Hand (m) */
export const ROD_LOOK = {
  bamboo: { L: 1.8, B: 0.1 }, tele: { L: 1.95, B: 0.1 }, ice: { L: 0.72, B: 0.1 }, feeder: { L: 2.25, B: 0.2 }, spin: { L: 1.7, B: 0.14 }, carp: { L: 2.1, B: 0.24 }, surf: { L: 2.6, B: 0.34 }
};
const shade = (h, f) => { const n = parseInt(h.slice(1), 16), q = v => Math.max(0, Math.min(255, Math.round(v * f))); return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(v => q(v).toString(16).padStart(2, '0')).join(''); };
const HALF = Math.PI / 2;

/* Werkzeugkasten für kleine Netze; M(col) liefert das Material */
function kit(M) {
  const mesh = (g, c, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, typeof c === 'string' ? M(c) : c); o.position.set(x, y, z); o.castShadow = true; return o; };
  return {
    mesh, at: (o, x = 0, y = 0, z = 0) => { o.rotation.set(x, y, z); return o; },
    cyl: (a, b, h, n, c, x, y, z) => mesh(new THREE.CylinderGeometry(a, b, h, n), c, x, y, z), box: (w, h, d, c, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), c, x, y, z),
    ball: (r, c, x, y, z, sx = 1, sy = 1, sz = 1, n = 8) => { const o = mesh(new THREE.SphereGeometry(r, n, Math.max(5, n - 2)), c, x, y, z); o.scale.set(sx, sy, sz); return o; },
    ring: (r, t, c, x, y, z) => { const o = mesh(new THREE.TorusGeometry(r, t, 4, 9), c, x, y, z); o.rotation.x = HALF; return o; }
  };
}

/* Rute mit Rolle in eine Gruppe bauen: Hand bei y = 0, Spitze bei y = L. skin: Farbe aus den Trophäen */
export function fillRod(rod, M, id = 'bamboo', reel = 'r1', skin = null) {
  const K = kit(M), { mesh, at, cyl, box, ball, ring } = K, S = ROD_LOOK[id] || ROD_LOOK.bamboo, L = S.L, add = (...o) => rod.add(...o);
  const col = (a, b) => skin ? b : a, grip = (y0, y1, r, c) => { add(cyl(r * 0.92, r, y1 - y0, 9, c, 0, (y0 + y1) / 2, 0), cyl(r * 1.06, r * 1.06, 0.014, 9, shade('#8a8a8a', 0.45), 0, y1, 0)); };
  // Blank aus Stücken, dadurch wird er nach vorn dünner; r0 am Griff, r1 an der Spitze
  const blank = (n, r0, r1, colors, joint) => { for (let i = 0; i < n; i++) { const y0 = L * i / n, a = r0 + (r1 - r0) * i / n, b = r0 + (r1 - r0) * (i + 1) / n; add(cyl(b, a, L / n + 0.004, 7, colors[i % colors.length], 0, y0 + L / n / 2, 0)); if (joint && i) joint(y0, a); } };
  const guides = (ys, r0, c = '#cfd4d8') => ys.forEach((k, i) => { const r = r0 * (1 - k * 0.62); add(ring(r, 0.0052, c, 0, L * k, 0.012 + r), box(0.008, 0.02, r + 0.012, c, 0, L * k, 0.008)); });
  let ry = 0.2, rk = 1; // Sitz und Größe der Rolle
  if (id === 'bamboo') {
    blank(8, 0.021, 0.008, [col('#d2a94e', skin?.pole), col('#c59a40', skin && shade(skin.pole, 0.9))], (y, r) => add(cyl(r * 1.32, r * 1.36, 0.022, 8, col('#8f6a24', skin?.band || '#8f6a24'), 0, y, 0)));
    grip(-S.B, 0.13, 0.028, col('#b5523c', skin?.grip)); for (let i = 0; i < 6; i++) add(cyl(0.0295, 0.0295, 0.008, 9, col('#8e3c2a', skin && shade(skin.grip, 0.78)), 0, -0.08 + i * 0.036, 0)); guides([0.36, 0.6, 0.82, 1], 0.017, '#b98f3a');
  } else if (id === 'tele') {
    const n = 5; for (let i = 0; i < n; i++) { const r = 0.026 - i * 0.0043, y = L * i / n; add(cyl(r * 0.94, r, L / n + 0.01, 8, i % 2 ? col('#3f6fa8', skin?.pole) : col('#28507f', skin && shade(skin.pole, 0.8)), 0, y + L / n / 2, 0), cyl(r * 1.14, r * 1.14, 0.034, 8, '#c9d0d6', 0, y + L / n, 0)); }
    grip(-S.B, 0.3, 0.031, col('#22262c', skin?.grip)); add(cyl(0.033, 0.03, 0.03, 9, '#c9d0d6', 0, -S.B, 0)); guides([0.4, 0.6, 0.8, 1], 0.02); ry = 0.2;
  } else if (id === 'ice') {
    blank(3, 0.012, 0.005, [col('#eef3f6', skin?.pole)]); add(cyl(0.0075, 0.009, 0.16, 7, '#ff5a2a', 0, L - 0.08, 0), ball(0.014, '#ff5a2a', 0, L, 0, 1, 1, 1, 6)); grip(-S.B - 0.03, 0.12, 0.034, col('#f0862e', skin?.grip)); add(ball(0.037, col('#d96a18', skin && shade(skin.grip, 0.8)), 0, -S.B - 0.03, 0, 1, 0.7, 1, 9)); guides([0.45, 0.75], 0.018); ry = 0.16; rk = 0.78;
  } else if (id === 'feeder') {
    blank(7, 0.018, 0.0065, [col('#3f6b3a', skin?.pole), col('#376033', skin && shade(skin.pole, 0.9))]); add(cyl(0.0062, 0.0085, L * 0.17, 7, '#ff7a2a', 0, L * 0.915, 0), cyl(0.0088, 0.0088, 0.05, 7, '#f7f2e4', 0, L * 0.88, 0), cyl(0.008, 0.008, 0.05, 7, '#f7f2e4', 0, L * 0.94, 0));
    grip(-S.B, 0.1, 0.029, col('#d3a768', skin?.grip)); grip(0.26, 0.42, 0.026, col('#d3a768', skin?.grip)); add(cyl(0.021, 0.021, 0.18, 8, '#23262b', 0, 0.18, 0)); guides([0.34, 0.5, 0.64, 0.77, 0.88, 1], 0.021); ry = 0.18;
  } else if (id === 'spin') {
    blank(6, 0.017, 0.006, [col('#c8322c', skin?.pole), col('#b32a26', skin && shade(skin.pole, 0.88))]); for (const y of [0.46, 0.5, 0.54]) add(cyl(0.0175, 0.0175, 0.014, 8, '#f2c14a', 0, y, 0));
    grip(-S.B, -0.03, 0.029, col('#1f2226', skin?.grip)); grip(0.08, 0.13, 0.026, col('#1f2226', skin?.grip)); grip(0.25, 0.36, 0.026, col('#1f2226', skin?.grip)); add(cyl(0.02, 0.02, 0.4, 8, '#5a5f66', 0, 0.12, 0), cyl(0.031, 0.031, 0.018, 9, '#f2c14a', 0, -S.B, 0)); guides([0.36, 0.55, 0.72, 0.87, 1], 0.024, '#e9edf0'); ry = 0.19;
  } else if (id === 'carp') {
    blank(5, 0.025, 0.01, [col('#2c3129', skin?.pole), col('#353b30', skin && shade(skin.pole, 0.9))], (y, r) => add(cyl(r * 1.16, r * 1.16, 0.05, 8, '#c79a3c', 0, y, 0))); grip(-S.B, 0.1, 0.034, col('#59683a', skin?.grip)); grip(0.28, 0.46, 0.031, col('#59683a', skin?.grip)); add(cyl(0.025, 0.025, 0.2, 8, '#20231d', 0, 0.19, 0), cyl(0.037, 0.034, 0.03, 9, '#c79a3c', 0, -S.B, 0)); guides([0.36, 0.56, 0.75, 1], 0.036, '#8f979c'); ry = 0.19; rk = 1.22;
  } else {
    blank(9, 0.029, 0.011, [col('#f1f3f4', skin?.pole), col('#f1f3f4', skin?.pole), col('#2f7fc4', skin?.band || '#2f7fc4')]); grip(-S.B, -0.08, 0.036, col('#1d2a3a', skin?.grip)); grip(-0.05, 0.1, 0.034, col('#1d2a3a', skin?.grip)); grip(0.3, 0.44, 0.034, col('#1d2a3a', skin?.grip)); add(cyl(0.028, 0.028, 0.24, 8, '#c9d0d6', 0, 0.2, 0), ball(0.041, '#ff7a2a', 0, -S.B, 0, 1, 0.8, 1, 9), cyl(0.013, 0.014, 0.16, 7, '#ff7a2a', 0, L - 0.08, 0)); guides([0.32, 0.48, 0.64, 0.82, 1], 0.045, '#dfe4e8'); ry = 0.2; rk = 1.3;
  }
  // Rolle: unter der Rute (+z zeigt nach vorn unten), Kurbel links als eigenes Gelenk
  const crank = new THREE.Group(), g = (...o) => { for (const q of o) { q.position.multiplyScalar(rk); q.position.y += ry; q.scale.multiplyScalar(rk); rod.add(q); } };
  if (reel === 'r1') { g(box(0.018, 0.02, 0.05, '#6d5a3c', 0, 0, 0.035), at(cyl(0.056, 0.056, 0.03, 14, '#9a6a3a', 0, 0, 0.085), 0, 0, HALF), at(cyl(0.046, 0.046, 0.036, 14, '#c08a4c', 0, 0, 0.085), 0, 0, HALF), at(cyl(0.014, 0.014, 0.046, 8, '#d8b45a', 0, 0, 0.085), 0, 0, HALF)); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; g(at(cyl(0.008, 0.008, 0.04, 6, '#5f3f20', 0, Math.sin(a) * 0.031, 0.085 + Math.cos(a) * 0.031), 0, 0, HALF)); } crank.add(box(0.008, 0.055, 0.012, '#d8b45a', 0.028, 0.02, 0), ball(0.012, '#3a2a1c', 0.04, 0.045, 0, 1, 1, 1, 6)); crank.position.set(0, ry, 0.085 * rk); }
  else {
    const C = { r2: ['#aab2b8', '#e8743b', '#6c757c'], r3: ['#e9eef1', '#2f7fc4', '#244f7a'], r4: ['#2a2a30', '#e9b83a', '#17171b'] }[reel] || ['#aab2b8', '#e8743b', '#6c757c'], big = reel === 'r2' ? 1 : reel === 'r3' ? 1.12 : 1.18; rk *= big;
    g(box(0.016, 0.022, 0.06, C[0], 0, 0.004, 0.04), box(0.034, 0.062, 0.05, C[0], 0, -0.012, 0.09), ball(0.03, C[2], 0, -0.042, 0.09, 0.9, 1, 1, 8), cyl(0.036, 0.042, 0.026, 12, C[2], 0, 0.03, 0.09), cyl(0.034, 0.034, 0.05, 12, C[1], 0, 0.066, 0.09), cyl(0.0355, 0.0355, 0.02, 12, '#f1ead6', 0, 0.066, 0.09), cyl(0.028, 0.034, 0.014, 12, C[2], 0, 0.097, 0.09), at(mesh(new THREE.TorusGeometry(0.042, 0.004, 4, 10, Math.PI), '#dfe4e8', 0, 0.06, 0.092), 0.5, 0, 0));
    crank.add(at(cyl(0.007, 0.007, 0.03, 6, C[2], 0.03, 0, 0), 0, 0, HALF), box(0.008, 0.07, 0.012, C[0], 0.046, 0.03, 0), ball(0.015, reel === 'r4' ? '#e9b83a' : '#2a2a30', 0.06, 0.062, 0, 1, 1, 1, 7)); if (reel === 'r4') crank.add(box(0.008, 0.07, 0.012, C[0], 0.046, -0.03, 0), ball(0.015, '#e9b83a', 0.06, -0.062, 0, 1, 1, 1, 7)); crank.scale.setScalar(rk); crank.position.set(0, ry - 0.012 * rk, 0.09 * rk);
  }
  rod.add(crank); return { L, crank, B: S.B };
}

/* Köder am Haken, Haken hängt an y = 0 nach unten. Größe etwas übertrieben, damit man ihn erkennt */
export function makeBait(M, id, s = 1) {
  const g = new THREE.Group(), K = kit(M), { mesh, at, cyl, box, ball } = K, add = (...o) => g.add(...o), hook = (y = 0, k = 1) => add(cyl(0.004 * k, 0.004 * k, 0.07 * k, 5, '#b9c0c6', 0, y - 0.035 * k, 0), at(mesh(new THREE.TorusGeometry(0.02 * k, 0.004 * k, 4, 9, Math.PI * 1.15), '#b9c0c6', -0.02 * k, y - 0.07 * k, 0), 0, 0, Math.PI));
  if (id === 'bread') { hook(); add(ball(0.034, '#f1e2bd', -0.012, -0.078, 0, 1.15, 0.9, 1, 7), ball(0.022, '#e4cb92', -0.034, -0.064, 0.012, 1, 1, 1, 6), ball(0.02, '#c9995a', 0.012, -0.092, 0.01, 1.2, 0.7, 1, 6)); }
  else if (id === 'corn') { hook(); for (const [x, y, r] of [[-0.002, -0.052, 0], [-0.022, -0.09, 0.5], [-0.042, -0.066, 1]]) add(at(ball(0.02, '#f7cf3a', x, y, 0, 1, 1.25, 0.85, 7), 0, 0, r), ball(0.009, '#fdf0b0', x, y + 0.017, 0.002, 1, 1, 1, 5)); }
  else if (id === 'maggot') { hook(); for (const [x, y, r] of [[-0.012, -0.095, 1.2], [-0.036, -0.08, 0.3], [0.006, -0.07, -0.5]]) add(at(mesh(new THREE.CapsuleGeometry(0.0095, 0.036, 3, 7), '#f6eed8', x, y, 0.004), 0, 0, r), ball(0.005, '#6b4a2a', x + Math.sin(-r) * 0.024, y + Math.cos(r) * 0.024, 0.006, 1, 1, 1, 5)); }
  else if (id === 'worm' || id === 'lugworm') { hook(); const c = id === 'worm' ? ['#d0686a', '#bb5357', '#e39a92'] : ['#8a4a3a', '#743c30', '#c9785a'], n = 13; for (let i = 0; i < n; i++) { const k = i / (n - 1), a = k * 7.2; add(ball((id === 'worm' ? 0.0125 : 0.0165) * (1 - Math.abs(k - 0.45) * 0.55), i === 4 || i === 5 ? c[2] : c[i % 2], -0.02 + Math.sin(a) * 0.028, -0.045 - k * 0.095, Math.cos(a) * 0.012, 1, 1.15, 1, 6)); } }
  else if (id === 'dough') { hook(); add(ball(0.036, '#e7c08b', -0.014, -0.082, 0, 1, 1.12, 1, 8), ball(0.012, '#f3dcb4', -0.024, -0.066, 0.026, 1, 1, 1, 5), ball(0.007, '#8a5a34', 0.002, -0.09, 0.032, 1, 1, 1, 5)); }
  else if (id === 'boilie') { hook(0, 1); add(ball(0.024, '#c9733d', -0.012, -0.125, 0, 1, 1, 1, 10), ball(0.024, '#a8542a', -0.012, -0.172, 0, 1, 1, 1, 10), cyl(0.003, 0.003, 0.05, 4, '#7a8a5a', -0.014, -0.1, 0)); }
  else if (id === 'lure') { add(cyl(0.004, 0.004, 0.04, 5, '#b9c0c6', 0, -0.02, 0), ball(0.02, '#f4f1ea', 0, -0.046, 0, 1, 1.1, 1, 8), ball(0.007, '#1a1a1a', 0, -0.044, 0.018, 1, 1, 0.6, 6), at(mesh(new THREE.CapsuleGeometry(0.017, 0.07, 3, 8), '#7ad36b', 0, -0.105, 0), 0.08), ball(0.013, '#f6e58a', 0, -0.1, -0.01, 0.8, 3, 0.8, 7), at(cyl(0.008, 0.013, 0.04, 7, '#5fba52', 0, -0.165, 0.004), 0.25), at(ball(0.024, '#58b04b', 0, -0.195, 0.02, 0.3, 0.8, 1.1, 7), 0.5)); hook(-0.075, 0.9); }
  else if (id === 'spinner') { add(cyl(0.003, 0.003, 0.17, 5, '#b9c0c6', 0, -0.085, 0), at(ball(0.03, '#f4f7fa', 0.018, -0.06, 0.012, 0.75, 1.35, 0.22, 9), 0, 0.5, 0.35), ball(0.008, '#d8322c', 0.022, -0.056, 0.022, 1, 1, 0.5, 6), cyl(0.009, 0.012, 0.045, 8, '#d8b45a', 0, -0.12, 0), ball(0.011, '#d8322c', 0, -0.092, 0, 1, 1, 1, 6), at(mesh(new THREE.ConeGeometry(0.022, 0.055, 7), '#c8322c', 0, -0.19, 0), 0)); hook(-0.15, 0.85); }
  else if (id === 'deadbait') { add(cyl(0.003, 0.003, 0.05, 5, '#b9c0c6', 0, -0.025, 0), ball(0.03, '#9fb4c2', 0, -0.115, 0, 0.55, 2.1, 1, 9), ball(0.024, '#eef3f6', 0, -0.115, 0.012, 0.5, 2.1, 0.8, 8), ball(0.006, '#1a1a1a', 0.013, -0.076, 0.008, 1, 1, 1, 5), ball(0.006, '#1a1a1a', -0.013, -0.076, 0.008, 1, 1, 1, 5), at(mesh(new THREE.ConeGeometry(0.03, 0.045, 4), '#7f98a8', 0, -0.192, 0), 0, 0, 0)); hook(-0.05, 0.9); }
  else { add(cyl(0.003, 0.003, 0.24, 4, '#cfd8dc', 0, -0.12, 0)); ['#ff6a8a', '#6ad0d8', '#f7e27a'].forEach((c, i) => { const y = -0.06 - i * 0.075, s = i % 2 ? -1 : 1; add(at(mesh(new THREE.ConeGeometry(0.013, 0.055, 5), c, s * 0.022, y - 0.014, 0), 0, 0, s * 0.55), at(mesh(new THREE.ConeGeometry(0.008, 0.045, 5), '#fdfaf0', s * 0.03, y - 0.01, 0.006), 0, 0, s * 0.8), ball(0.007, '#d8322c', s * 0.006, y + 0.008, 0, 1, 1, 1, 5)); }); }
  g.scale.setScalar(s); return g;
}

/* Stirnlampe am Kopf (Kopfmaße der Figur), Laterne am Rucksack oder in der Hand. glow: Material, das nachts leuchtet */
/* Sitz der Stirnlampe je Hut: Höhe und Umfang am Kopf */
export const LAMP_AT = { bucket: [0.345, 0.237], straw: [0.345, 0.237], cap: [0.29, 0.226], beanie: [0.29, 0.236], captain: [0.3, 0.222], frog: [0.285, 0.238], viking: [0.285, 0.238], fish: [0.285, 0.238], pirate: [0.235, 0.215], star: [0.33, 0.24], crown: [0.27, 0.212], none: [0.28, 0.21] };
export function makeHeadlamp(M, glow, hat, seat) { // seat: eigener Sitz für Sonderköpfe
  const K = kit(M), { at, cyl, box } = K, g = new THREE.Group(), [y, r] = seat || LAMP_AT[hat] || LAMP_AT.none;
  g.add(cyl(r, r + 0.003, 0.034, 18, '#23262b', 0, y, 0), cyl(r + 0.002, r + 0.004, 0.01, 18, '#e8743b', 0, y, 0));
  g.add(box(0.1, 0.062, 0.04, '#2c3036', 0, y + 0.004, r + 0.012), at(cyl(0.031, 0.027, 0.036, 12, '#c9d0d6', 0, y + 0.006, r + 0.045), HALF), at(cyl(0.025, 0.025, 0.012, 12, glow, 0, y + 0.006, r + 0.062), HALF), box(0.02, 0.012, 0.02, '#d8322c', 0.03, y + 0.038, r + 0.012));
  return g;
}
let haloT = null;
export function halo(size, x, y, z) { // weicher Lichtschein, Helligkeit setzt player.js
  if (!haloT) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), a = g.createRadialGradient(32, 32, 2, 32, 32, 32); a.addColorStop(0, 'rgba(255,214,130,.95)'); a.addColorStop(0.25, 'rgba(255,190,90,.4)'); a.addColorStop(1, 'rgba(255,170,60,0)'); g.fillStyle = a; g.fillRect(0, 0, 64, 64); haloT = new THREE.CanvasTexture(c); haloT.colorSpace = THREE.SRGBColorSpace; }
  const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); o.scale.setScalar(size); o.position.set(x, y, z); o.visible = false; return o;
}
export function makeLantern(M, glow) {
  const K = kit(M), { mesh, cyl, box, ball } = K, g = new THREE.Group(), R = '#b8432e', D = '#6e2618'; // Aufhängung bei y = 0
  g.add(mesh(new THREE.TorusGeometry(0.052, 0.005, 5, 12, Math.PI), '#4a4a4a', 0, -0.052, 0), cyl(0.026, 0.04, 0.03, 10, D, 0, -0.062, 0), cyl(0.05, 0.05, 0.012, 10, R, 0, -0.08, 0), cyl(0.036, 0.036, 0.078, 10, glow, 0, -0.123, 0), cyl(0.05, 0.05, 0.012, 10, R, 0, -0.166, 0), cyl(0.05, 0.057, 0.04, 10, R, 0, -0.19, 0), cyl(0.059, 0.059, 0.01, 10, D, 0, -0.213, 0));
  for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283 + 0.78; g.add(box(0.007, 0.09, 0.007, '#4a4a4a', Math.sin(a) * 0.045, -0.123, Math.cos(a) * 0.045)); } return g;
}
export function makeNet(M) { // Kescher quer auf dem Rücken
  const { mesh, at, cyl } = kit(M), g = new THREE.Group(); g.add(at(cyl(0.013, 0.016, 0.62, 7, '#8a6a3a', 0.1, 0.02, 0), 0, 0, 0.6), at(mesh(new THREE.TorusGeometry(0.135, 0.012, 5, 16), '#3f454c', -0.18, 0.36, 0), 0, 0, 0)); for (let i = 0; i < 4; i++) g.add(at(mesh(new THREE.TorusGeometry(0.125 - i * 0.026, 0.0045, 4, 12), '#e9e4d2', -0.18, 0.36, -0.03 - i * 0.032), 0, 0, 0)); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; g.add(at(cyl(0.004, 0.004, 0.155, 4, '#e9e4d2', -0.18 + Math.cos(a) * 0.085, 0.36 + Math.sin(a) * 0.085, -0.066), HALF - Math.sin(a) * 0.6, 0, 0)); } return g;
}
export function makeThermos(M) { const { cyl } = kit(M), g = new THREE.Group(); g.add(cyl(0.034, 0.034, 0.15, 10, '#3f7f6a', 0, 0, 0), cyl(0.0345, 0.0345, 0.02, 10, '#e9e4d2', 0, 0.03, 0), cyl(0.028, 0.032, 0.045, 10, '#c9d0d6', 0, 0.095, 0)); return g; }
