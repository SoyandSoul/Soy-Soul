// Künstlicher Schreibtisch für die 3D-Karte: daraus entstehen die eingebaute Beispiel-Map und die Testfotos (tools/beispielkarte.py).
// Kein echtes Foto. Maße in cm, Tischplatte auf Höhe 0, y nach oben.
import * as T from '../lib/three.module.min.js';

export const TISCH = { x: 60, z: 36 };
const saat = s => () => (s = s * 16807 % 2147483647) / 2147483647;
const bild = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };

function holz() {
  return bild(2048, 1228, (g, W, H) => {
    const r = saat(11); for (let i = 0; i < 6; i++) {
      const h = H / 6, y = i * h; g.fillStyle = `hsl(${28 + r() * 5} ${38 + r() * 8}% ${56 + r() * 8}%)`; g.fillRect(0, y, W, h);
      for (let k = 0; k < 80; k++) { const y0 = y + r() * h, a = r() * 6, l = 30 + r() * 26; g.strokeStyle = `hsla(${24 + r() * 8} 48% ${l}% / ${.1 + r() * .3})`; g.lineWidth = .6 + r() * 2.4; g.beginPath(); const p = r() * 6; for (let x = 0; x <= W; x += 32) g.lineTo(x, Math.min(y + h - 1, Math.max(y + 1, y0 + Math.sin(x / (160 + k * 3) + p) * a + Math.sin(x / 47 + k) * .8))); g.stroke(); }
      for (let k = 0; k < 3; k++) { const x = r() * W, yy = y + h * (.25 + r() * .5); for (let q = 7; q > 0; q--) { g.strokeStyle = `hsla(22 50% ${22 + q * 3}% / .5)`; g.lineWidth = 2; g.beginPath(); g.ellipse(x, yy, q * 5 + 3, q * 2.2 + 2, .05, 0, 7); g.stroke(); } }
      g.fillStyle = 'rgba(50,28,10,.5)'; g.fillRect(0, y, W, 3);
    }
    // Kratzer und Flecken, wie auf jedem benutzten Tisch
    for (let k = 0; k < 420; k++) { g.fillStyle = `rgba(${r() < .5 ? '40,22,8' : '245,225,195'},${.12 + r() * .3})`; g.beginPath(); g.ellipse(r() * W, r() * H, 1 + r() * 5, 1 + r() * 3, r() * 3, 0, 7); g.fill(); }
  });
}
const text = (g, x, y, w, zeilen, dy, r, f = '#2b2d33') => { g.fillStyle = f; for (let i = 0; i < zeilen; i++) { let u = x; const e = x + w * (i % 5 === 4 ? .5 : .92 + r() * .08); while (u < e) { const l = Math.min(e - u, 8 + r() * 46); g.fillRect(u, y + i * dy, l, dy * .42); u += l + dy * .36; } } };
const mat = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: .8, ...o });
const glatt = p => new T.LatheGeometry(p.map(q => new T.Vector2(...q)), 56);

/** Baut die Szene. raum: Boden, Wände und Möbel dazu, damit die Fotos einen Hintergrund haben. */
export function baue({ raum = true } = {}) {
  const sc = new T.Scene(), dinge = [], r = saat(5); sc.background = new T.Color('#b9b4aa');
  const m = (geo, ma, x = 0, y = 0, z = 0, eltern = sc, d = [0, 0, 0]) => { const o = new T.Mesh(geo, ma); o.position.set(x, y, z); o.rotation.set(...d); o.castShadow = o.receiveShadow = true; eltern.add(o); return o; };
  const box = (a, b, c) => new T.BoxGeometry(a, b, c), zyl = (a, b, h, n = 48) => new T.CylinderGeometry(a, b, h, n);
  const ding = (name, hoehe, x, z, yaw = 0, fest = true) => { const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = yaw; sc.add(g); dinge.push({ name, hoehe, x, z, yaw, fest, g }); return (geo, ma, px = 0, py = 0, pz = 0, d) => m(geo, ma, px, py, pz, g, d); };
  const kante = mat('#8d633a'), platte = m(box(TISCH.x * 2, 2.6, TISCH.z * 2), [kante, kante, mat('#fff', { map: holz(), roughness: .7 }), kante, kante, kante], 0, -1.3, 0);
  // Tasse mit Muster
  { const a = ding('Tasse', 9.4, -33, -14, .6), t = bild(1024, 256, (g, W, H) => { g.fillStyle = '#2d6d8c'; g.fillRect(0, 0, W, H); for (let i = 0; i < 90; i++) { g.fillStyle = ['#f4ede0', '#f2b13c', '#e2603a', '#17394b'][i % 4]; const x = r() * W, y = 20 + r() * (H - 40), q = 6 + r() * 15; g.beginPath(); i % 3 ? g.arc(x, y, q, 0, 7) : g.rect(x - q, y - q, q * 2, q * 1.5); g.fill(); } });
    a(zyl(4.4, 4.1, 9.4), mat('#fff', { map: t, side: 2, roughness: .6 }), 0, 4.7, 0).material = [mat('#fff', { map: t, roughness: .6 }), mat('#e9e2d4'), mat('#2d6d8c')]; a(zyl(3.95, 3.95, .3), mat('#3a2012', { roughness: .5 }), 0, 9.32, 0); a(new T.TorusGeometry(2.5, .62, 14, 30), mat('#2d6d8c', { roughness: .6 }), 5, 4.9, 0); }
  // Bücherstapel
  { const a = ding('Bücher', 5.6, 24, -16, .2), deck = (f, q, ti) => bild(768, 560, (g, W, H) => { g.fillStyle = f; g.fillRect(0, 0, W, H); g.strokeStyle = q; g.lineWidth = 12; g.strokeRect(26, 26, W - 52, H - 52); g.fillStyle = q; g.font = '700 86px sans-serif'; ti.forEach((s, i) => g.fillText(s, 66, 150 + i * 92)); for (let i = 0; i < 26; i++) { g.beginPath(); g.arc(80 + i % 13 * 50, 430 + (i / 13 | 0) * 50, 8 + (i * 7) % 15, 0, 7); g.fill(); } }); let y = 0;
    for (const [l, b, h, c, q, d, ti] of [[26, 19, 3, '#a8322a', '#f6e3b4', 0, ['ATLAS DER', 'WEGE', '']], [22, 15.5, 2.6, '#23576b', '#f3efe4', .24, ['Kurven', 'und Kanten', '']]]) { const s = mat('#efe7d2'), u = mat(c), o = mat('#fff', { map: deck(c, q, ti) }); a(box(l, h, b), [s, u, o, u, s, s], 0, y + h / 2, 0, [0, d, 0]); y += h; } }
  // Klebeband, Bleistift, Radiergummi, Stiftebecher
  { const a = ding('Klebeband', 2.4, -10, -22), b = mat('#d49a3f', { side: 2 }); a(glatt([[2.6, 0], [4.5, 0], [4.5, 2.4], [2.6, 2.4], [2.6, 0]]), b); a(glatt([[2.3, 0], [2.6, 0], [2.6, 2.4], [2.3, 2.4], [2.3, 0]]), mat('#f3ede2', { side: 2 })); }
  { const a = ding('Bleistift', .9, 14, 14, .55), p = (r1, r2, l, x, c) => a(zyl(r1, r2, l, 6), mat(c), x, .45, 0, [0, 0, -Math.PI / 2]); p(.45, .45, 14, 0, '#efa41c'); p(.1, .45, 1.7, 7.8, '#e9c79a'); p(.02, .1, .4, 8.8, '#2b2b2e'); p(.47, .47, .9, -7.4, '#c9ced4'); p(.43, .45, 1.1, -8.3, '#e58a8a'); }
  { const a = ding('Radiergummi', 1.4, -20, 9, -.4); a(box(2.2, 1.4, 2.4), mat('#f4f4ee'), 2, .7, 0); a(box(3.6, 1.45, 2.45), mat('#fff', { map: bild(256, 160, (g, W, H) => { g.fillStyle = '#2f62b8'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.font = '700 60px sans-serif'; g.fillText('RADI', 40, 100); }) }), -.9, .72, 0); }
  { const a = ding('Stiftebecher', 10, 47, 12), t = bild(512, 256, (g, W, H) => { for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#e9e4d8' : '#3f7a57'; g.fillRect(i * W / 16, 0, W / 16, H); } g.fillStyle = '#d9542f'; for (let i = 0; i < 22; i++) { g.beginPath(); g.arc(r() * W, r() * H, 7 + r() * 9, 0, 7); g.fill(); } }); a(zyl(3.9, 3.6, 10), [mat('#fff', { map: t }), mat('#22302a'), mat('#22302a')], 0, 5, 0); [['#d9542f', .5, .14, 1], ['#2f62b8', 2.4, .2, -1], ['#efa41c', 4.2, .16, 1.2], ['#22262b', 5.4, .1, 0]].forEach(([c, w, k, q]) => { const o = a(zyl(.42, .42, 15, 10), mat(c), Math.cos(w) * 1.9, 10.5, Math.sin(w) * 1.9); o.rotation.set(Math.sin(w) * k, 0, -Math.cos(w) * k); }); }
  // Flaches: Papier, Haftnotizen, Mauspad
  { const a = ding('Papier', .05, -36, 16, .12, false); a(box(29.7, .05, 21), [mat('#eee'), mat('#eee'), mat('#fff', { map: bild(1188, 840, (g, W, H) => { g.fillStyle = '#f8f6ef'; g.fillRect(0, 0, W, H); g.fillStyle = '#c0452c'; g.font = '700 74px sans-serif'; g.fillText('Notizen zur Strecke', 70, 120); text(g, 70, 180, 620, 21, 28, r); g.strokeStyle = '#2f62b8'; g.lineWidth = 9; g.strokeRect(750, 190, 360, 270); g.beginPath(); for (let i = 0; i < 40; i++) g.lineTo(780 + i * 7.6, 400 - Math.sin(i / 5) * 70 - i * 2); g.stroke(); text(g, 750, 500, 360, 9, 28, r); }) }), mat('#eee'), mat('#eee'), mat('#eee')], 0, .025, 0); }
  { const a = ding('Mauspad', .25, 38, 24, -.08, false); a(box(24, .25, 17), [mat('#1c2228'), mat('#1c2228'), mat('#fff', { map: bild(720, 512, (g, W, H) => { g.fillStyle = '#28323b'; g.fillRect(0, 0, W, H); for (let i = 0; i < 46; i++) { g.strokeStyle = ['#51707f', '#d9784a', '#7f8f97'][i % 3]; g.lineWidth = 2 + r() * 5; g.beginPath(); const x = r() * W, y = r() * H; g.moveTo(x, y); g.lineTo(x + 40 + r() * 120, y - 60 + r() * 120); g.stroke(); } }) }), mat('#1c2228'), mat('#1c2228'), mat('#1c2228')], 0, .125, 0); }
  for (const [x, z, w, c, s] of [[4, 24, .2, '#ffe15a', 'Bremsen!'], [-4, 3, -.25, '#ff9dbb', 'Kaffee?'], [52, -26, .4, '#9fe0a8', '18:30']]) { const a = ding('Haftnotiz', .05, x, z, w, false); a(box(7.6, .05, 7.6), [mat(c), mat(c), mat('#fff', { map: bild(256, 256, (g) => { g.fillStyle = c; g.fillRect(0, 0, 256, 256); g.fillStyle = '#2b2d33'; g.font = '700 50px sans-serif'; g.fillText(s, 14, 110); text(g, 20, 150, 200, 3, 26, r); }) }), mat(c), mat(c), mat(c)], 0, .025, 0); }
  if (raum) {
    const teppich = bild(1024, 1024, (g, W, H) => { g.fillStyle = '#6d6259'; g.fillRect(0, 0, W, H); for (let i = 0; i < 2600; i++) { g.fillStyle = `hsla(${r() * 50} ${14 + r() * 28}% ${26 + r() * 40}% / .55)`; g.fillRect(r() * W, r() * H, 5 + r() * 24, 5 + r() * 24); } }), wand = f => bild(1024, 512, (g, W, H) => { g.fillStyle = f; g.fillRect(0, 0, W, H); for (let i = 0; i < 9; i++) { const x = 30 + i * 110, y = 60 + r() * 200, w = 60 + r() * 40, h = 70 + r() * 70; g.fillStyle = '#fff'; g.fillRect(x - 6, y - 6, w + 12, h + 12); for (let k = 0; k < 14; k++) { g.fillStyle = `hsl(${r() * 360} 45% ${30 + r() * 40}%)`; g.fillRect(x + r() * w * .8, y + r() * h * .8, w * .2, h * .2); } } });
    m(new T.PlaneGeometry(520, 520), mat('#fff', { map: teppich }), 0, -74, 0, sc, [-Math.PI / 2, 0, 0]); for (const [x, z, w, f] of [[0, -220, 0, '#cfc6b4'], [0, 220, Math.PI, '#b7c0c0'], [-220, 0, Math.PI / 2, '#c4b8a8'], [220, 0, -Math.PI / 2, '#bcc4b4']]) m(new T.PlaneGeometry(520, 260), mat('#fff', { map: wand(f) }), x, 50, z, sc, [0, w, 0]);
    for (const [x, z] of [[-54, -30], [54, -30], [-54, 30], [54, 30]]) m(box(5, 72, 5), kante, x, -38, z);
  }
  const himmel = new T.HemisphereLight('#fff6ea', '#8d8478', 1.5), sonne = new T.DirectionalLight('#fff1dc', 2.1); sonne.position.set(-55, 90, -40); sonne.castShadow = true; Object.assign(sonne.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 5, far: 240 }); sonne.shadow.mapSize.set(4096, 4096); sonne.shadow.radius = 5; sonne.shadow.bias = -.0006; sonne.shadow.normalBias = .05; sc.add(himmel, sonne, sonne.target);
  return { scene: sc, dinge, platte, tisch: TISCH };
}

/** Kamerastandorte rundherum in drei Höhen, wie es die Fotohilfe empfiehlt */
export function standorte(n = 30) {
  const l = []; const ringe = [[.42, 100, 62], [.36, 92, 34], [.22, 84, 15]]; let w = 0;
  for (const [anteil, d, h] of ringe) { const m = Math.max(4, Math.round(n * anteil)); for (let i = 0; i < m; i++) { const a = (i + w) / m * Math.PI * 2, x = Math.cos(a) * d, z = Math.sin(a) * d * .82; l.push({ pos: [x, h, z], ziel: [-Math.cos(a) * 6, 1, -Math.sin(a) * 5], fov: 52 }); } w += .37; }
  return l;
}
