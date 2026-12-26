# Prüft die Erkennung auf dem Foto in Chrome: künstliche Schreibtische mit bekannter Wahrheit (three.js) und, wenn vorhanden, ein echtes Foto.
# Aufruf: python3 games/tischdrift/tools/tests/erkennung.py [Anzahl Szenen, sonst 5]
# TESTFOTO=/pfad/foto.jpg prüft zusätzlich ein echtes Foto (die Punkte unten gelten nur für diesen einen Schreibtisch).
# BILDER=/pfad/ordner schreibt Bilder mit den gefundenen Umrissen. Das Foto und Ausschnitte davon gehören nie ins Repo.
import sys,os,base64,statistics as st;sys.path.insert(0,__file__.rsplit('/',1)[0])
import helfer as ui
from playwright.sync_api import sync_playwright
ANZ=int(sys.argv[1]) if len(sys.argv)>1 else 5
FOTO=os.environ.get('TESTFOTO','');BILD=os.environ.get('BILDER','')
B=ui.U.split('/games/')[0]
gut=schlecht=0
def pruef(n,ok,t=''):
    global gut,schlecht;gut+=bool(ok);schlecht+=not ok;print('  ok  ' if ok else 'FEHLER',n,t,flush=True)
def bild(n,u):
    if BILD and u:open(f'{BILD}/{n}.jpg','wb').write(base64.b64decode(u.split(',')[1]))
SZENE=r"""// Künstliche Schreibtische mit bekannter Wahrheit (three.js): Kamera, Umrisse, Standflächen, Höhen
import * as THREE from '/games/tischdrift/lib/three.module.min.js';
import * as F from '/games/tischdrift/shared/foto.js';
export function zufall(s) { return () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648; }
const leinwand = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
function tischbild(art, r) {
  const [c, x] = leinwand(2048, 1024);
  if (art === 'weiss') { x.fillStyle = '#d9d3c7'; x.fillRect(0, 0, 2048, 1024); }
  if (art === 'dunkel') { x.fillStyle = '#33302e'; x.fillRect(0, 0, 2048, 1024); }
  if (art === 'holz') { x.fillStyle = '#a8743f'; x.fillRect(0, 0, 2048, 1024); for (let i = 0; i < 700; i++) { const y = r() * 1024, a = r() * 6, l = 300 + r() * 1700, s = r() * 2048 - 300; x.strokeStyle = `rgba(${r() > .5 ? '70,38,12' : '215,165,105'},${.05 + r() * .2})`; x.lineWidth = .6 + r() * 4; x.beginPath(); for (let k = 0; k <= 20; k++) x.lineTo(s + l * k / 20, y + 7 * Math.sin(a + k * .35) + 3 * Math.sin(a * 3 + k)); x.stroke(); } for (let y = 0; y < 1024; y += 256) { x.fillStyle = 'rgba(40,20,5,.5)'; x.fillRect(0, y, 2048, 2); } }
  if (art === 'karo') { x.fillStyle = '#e9e4da'; x.fillRect(0, 0, 2048, 1024); x.fillStyle = 'rgba(178,60,52,.45)'; for (let i = 0; i < 2048; i += 96) x.fillRect(i, 0, 48, 1024); for (let i = 0; i < 1024; i += 96) x.fillRect(0, i, 2048, 48); }
  if (art === 'blumen') { x.fillStyle = '#5f7f8d'; x.fillRect(0, 0, 2048, 1024); for (let i = 0; i < 34; i++) for (let j = 0; j < 17; j++) { const u = i * 60 + (j % 2) * 30 + 20, v = j * 60 + 20; x.fillStyle = '#d8d2b0'; for (let k = 0; k < 5; k++) { x.beginPath(); x.arc(u + 9 * Math.cos(k * 1.257), v + 9 * Math.sin(k * 1.257), 6, 0, 7); x.fill(); } x.fillStyle = '#c98b3a'; x.beginPath(); x.arc(u, v, 5, 0, 7); x.fill(); } }
  const D = x.getImageData(0, 0, 2048, 1024); for (let i = 0; i < D.data.length; i += 4) { const n = (r() - .5) * 7; D.data[i] += n; D.data[i + 1] += n; D.data[i + 2] += n; } x.putImageData(D, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const stoff = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .55, metalness: 0, ...o });
const dreh = (pts, m) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 64), m);
const kreis = (r, k = 40) => Array.from({ length: k }, (_, i) => [r * Math.cos(2 * Math.PI * i / k), r * Math.sin(2 * Math.PI * i / k)]);
const recht = (b, t) => [[-b / 2, -t / 2], [b / 2, -t / 2], [b / 2, t / 2], [-b / 2, t / 2]];
const FARBEN = ['#1d1f24', '#c23b30', '#2d62a8', '#3f8a4d', '#e2b53a', '#7a4ea0', '#e8e4dc', '#d97a2b', '#6d7680'];
function rundkasten(b, h, t, e) { const s = new THREE.Shape(), x = b / 2, y = t / 2; s.moveTo(-x + e, -y); s.lineTo(x - e, -y); s.quadraticCurveTo(x, -y, x, -y + e); s.lineTo(x, y - e); s.quadraticCurveTo(x, y, x - e, y); s.lineTo(-x + e, y); s.quadraticCurveTo(-x, y, -x, y - e); s.lineTo(-x, -y + e); s.quadraticCurveTo(-x, -y, -x + e, -y); const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 6 }); g.rotateX(-Math.PI / 2); return g; }
const BAU = {
  Tasse(r) { const R = 3.7 + r() * .8, h = 8.5 + r() * 2, m = stoff(FARBEN[r() * 9 | 0], { roughness: .3, side: THREE.DoubleSide }), g = new THREE.Group(); g.add(dreh([[0, .3], [R - .5, .3], [R - .1, .02], [R, .4], [R, h], [R - .35, h], [R - .4, .9], [0, .8]], m)); const k = new THREE.Mesh(new THREE.TorusGeometry(2.4, .5, 12, 24, Math.PI), m); k.rotation.z = -Math.PI / 2; k.position.set(R - .2, h * .5, 0); g.add(k); return { g, h, foot: kreis(R), label: 'cup', rund: true }; },
  Becher(r) { const R = 3.5 + r(), h = 9 + r() * 4, m = stoff(FARBEN[r() * 9 | 0], { side: THREE.DoubleSide }), g = new THREE.Group(); g.add(dreh([[0, .1], [R * .8, .1], [R, h], [R - .3, h], [R * .75, .6], [0, .6]], m)); return { g, h, foot: kreis(R * .9), label: 'cup', rund: true }; },
  Dose(r) { const R = 3.3, h = 11.5, g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.CylinderGeometry(R, R, h, 48).translate(0, h / 2, 0), [stoff(FARBEN[r() * 9 | 0], { roughness: .25, metalness: .3 }), stoff('#c8ccd0', { metalness: .6, roughness: .3 }), stoff('#888')])); return { g, h, foot: kreis(R), label: 'bottle' }; },
  Flasche(r) { const R = 3.2 + r() * .6, h = 19 + r() * 6, g = new THREE.Group(); g.add(dreh([[0, .1], [R, .1], [R, h * .58], [R * .45, h * .78], [R * .42, h * .9]], stoff(FARBEN[r() * 9 | 0], { roughness: .25 }))); g.add(new THREE.Mesh(new THREE.CylinderGeometry(R * .48, R * .48, h * .1, 32).translate(0, h * .95, 0), stoff('#f0f0ee'))); return { g, h, foot: kreis(R), label: 'bottle' }; },
  Glas(r) { const R = 3.4 + r() * .6, h = 11 + r() * 4, g = new THREE.Group(), m = new THREE.MeshPhysicalMaterial({ color: '#dfeef0', roughness: .05, transparent: true, opacity: .22, side: THREE.DoubleSide, clearcoat: 1, depthWrite: false }); g.add(dreh([[0, .1], [R * .85, .1], [R, h], [R - .2, h], [R * .82, 1], [0, 1]], m)); const rand = new THREE.MeshStandardMaterial({ color: '#f4fbff', transparent: true, opacity: .75, roughness: .1 }); for (const [y, q] of [[h, R - .1], [.25, R * .85], [1, R * .8]]) { const t = new THREE.Mesh(new THREE.TorusGeometry(q, .12, 8, 48), rand); t.rotation.x = Math.PI / 2; t.position.y = y; g.add(t); } const w = new THREE.Mesh(new THREE.CylinderGeometry(R * .93, R * .84, h * .5, 40).translate(0, h * .27 + .5, 0), new THREE.MeshStandardMaterial({ color: '#9fb6bd', transparent: true, opacity: .3, depthWrite: false })); g.add(w); return { g, h, foot: kreis(R * .92), label: 'cup', glas: true, rund: true }; },
  Tastatur(r) { const b = 36 + r() * 10, t = 14 + r() * 3, h = 2.4, hell = r() > .4, g = new THREE.Group(); g.add(new THREE.Mesh(rundkasten(b, h - .7, t, .8), stoff(hell ? '#dcd6ca' : '#24262a'))); const k = stoff(hell ? '#e6e1d6' : '#33363b'), n = Math.floor((b - 1.5) / 1.9), q = new THREE.InstancedMesh(new THREE.BoxGeometry(1.6, .7, 1.6), k, n * 6), M = new THREE.Matrix4(); let i = 0; for (let y = 0; y < 6; y++) for (let x = 0; x < n; x++) { M.setPosition(-b / 2 + 1.4 + x * (b - 2.8) / (n - 1), h - .35, -t / 2 + 1.7 + y * (t - 4) / 5); q.setMatrixAt(i++, M); } g.add(q); return { g, h, foot: recht(b, t), label: 'keyboard' }; },
  Maus(r) { const g = new THREE.Group(), s = new THREE.SphereGeometry(1, 40, 24, 0, Math.PI * 2, 0, Math.PI / 2), m = new THREE.Mesh(s, stoff(FARBEN[r() * 9 | 0], { roughness: .35 })), h = 3.7; const p = s.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), q = Math.hypot(x, z) || 1, e = Math.hypot(x, z) < 1e-6 ? 1 : (Math.abs(x / q) ** 3 + Math.abs(z / q) ** 3) ** (-1 / 3); p.setX(i, x * e); p.setZ(i, z * e); } s.computeVertexNormals(); m.scale.set(3.1, h, 5.6); g.add(m); return { g, h, foot: Array.from({ length: 40 }, (_, i) => { const w = 2 * Math.PI * i / 40, c = Math.cos(w), s = Math.sin(w), e = (Math.abs(c) ** 3 + Math.abs(s) ** 3) ** (-1 / 3); return [3.1 * c * e, 5.6 * s * e]; }), label: 'mouse' }; },
  Schachtel(r) { const b = 6 + r() * 9, t = 5 + r() * 6, h = 4 + r() * 9, g = new THREE.Group(), f = FARBEN[r() * 9 | 0]; g.add(new THREE.Mesh(new THREE.BoxGeometry(b, h, t).translate(0, h / 2, 0), stoff(f))); const z = new THREE.Mesh(new THREE.PlaneGeometry(b * .6, h * .4), stoff(FARBEN[r() * 9 | 0])); z.position.set(0, h / 2, t / 2 + .02); g.add(z); return { g, h, foot: recht(b, t), label: '' }; },
  Buch(r) { const b = 13 + r() * 4, t = 19 + r() * 4, h = 1.8 + r() * 2, g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(b, h, t).translate(0, h / 2, 0), stoff(FARBEN[1 + r() * 5 | 0]))); const s = new THREE.Mesh(new THREE.BoxGeometry(b * .97, h * .7, t * .99).translate(b * .03, h / 2, 0), stoff('#eee7d6')); s.scale.z = 1.015; g.add(s); return { g, h, foot: recht(b, t), label: 'book' }; },
  Papier(r) { const g = new THREE.Group(); const [c, x] = leinwand(420, 594); x.fillStyle = '#f6f5f1'; x.fillRect(0, 0, 420, 594); x.fillStyle = '#555'; for (let y = 50; y < 540; y += 16) x.fillRect(40, y, 180 + r() * 160, 4); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(14.8, 21), new THREE.MeshStandardMaterial({ map: t })); m.rotation.x = -Math.PI / 2; m.position.y = .05; g.add(m); return { g, h: .05, foot: recht(14.8, 21), label: '', flach: true }; },
  Kabel(r) { const p = [], a = r() * 6; let x = 0, z = 0, w = a; for (let i = 0; i < 9; i++) { p.push(new THREE.Vector3(x, .25, z)); w += (r() - .5) * 1.6; x += 7 * Math.cos(w); z += 7 * Math.sin(w); } const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 120, .22, 8), stoff(r() > .4 ? '#17181a' : '#e6e6e2'))); return { g, h: .45, foot: [], label: '', flach: true, kabel: true }; },
};
let R3 = null;
export function szene(saat, { W = 2000, H = 1500, tisch, pitch, mm, arten, kabel = 1 } = {}) {
  const r = zufall(saat * 7919 + 13); for (let i = 0; i < 5; i++) r();
  tisch ??= ['weiss', 'holz', 'karo', 'dunkel', 'blumen'][saat % 5]; pitch ??= 32 + r() * 40; mm ??= [26, 26, 24, 35, 50][r() * 5 | 0];
  if (!R3) { R3 = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); R3.shadowMap.enabled = true; R3.shadowMap.type = THREE.PCFSoftShadowMap; } R3.toneMapping = THREE.ACESFilmicToneMapping; R3.setPixelRatio(1); R3.setSize(W, H, false);
  const S = new THREE.Scene(); S.background = new THREE.Color('#4b4d52'); S.add(new THREE.HemisphereLight('#ffffff', '#8a7f70', 1.5));
  const l = new THREE.DirectionalLight('#fff1dc', 2.2); l.position.set(-50 + r() * 100, 90, -60 + r() * 90); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.radius = 5; l.shadow.camera.left = l.shadow.camera.bottom = -90; l.shadow.camera.right = l.shadow.camera.top = 90; S.add(l); const p = new THREE.PointLight('#fff6e6', 2600, 0, 2); p.position.set(-40 + r() * 80, 55, -40 + r() * 40); S.add(p);
  const boden = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshStandardMaterial({ map: (() => { const [c, x] = leinwand(512, 512); const D = x.createImageData(512, 512); for (let i = 0; i < D.data.length; i += 4) { const v = 70 + r() * 60; D.data[i] = v; D.data[i + 1] = v * 1.02; D.data[i + 2] = v * 1.06; D.data[i + 3] = 255; } x.putImageData(D, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(14, 14); return t; })() })); boden.rotation.x = -Math.PI / 2; boden.position.y = -72; S.add(boden);
  const TB = 130, TT = 75, platte = new THREE.Mesh(new THREE.BoxGeometry(TB, 2.5, TT).translate(0, -1.25, 0), [0, 1, 2, 3, 4, 5].map(i => i === 2 ? new THREE.MeshStandardMaterial({ map: tischbild(tisch, r), roughness: tisch === 'weiss' || tisch === 'dunkel' ? .38 : .7 }) : stoff('#8d8a84'))); platte.receiveShadow = true; S.add(platte);
  // Gegenstände ohne Überlappung verteilen
  const dinge = [], wahl = arten || (() => { const a = ['Tastatur', 'Maus', 'Tasse', 'Flasche', 'Schachtel', 'Glas', 'Dose', 'Buch', 'Becher', 'Papier']; for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return [...a.slice(0, 6 + r() * 3 | 0), ...Array(kabel).fill('Kabel')]; })();
  for (const art of wahl) {
    const d = BAU[art](r), um = Math.max(4, ...d.foot.map(q => Math.hypot(...q))); let ok = false, x, z;
    for (let t = 0; t < 200 && !ok; t++) { x = (r() - .5) * (78 - um); z = (r() - .5) * (52 - um); ok = art === 'Kabel' || dinge.every(e => e.art === 'Kabel' || Math.hypot(e.x - x, e.z - z) > e.um + um + .5 || (e.um + um > 20 && Math.abs(e.z - z) > 13 && Math.hypot(e.x - x, e.z - z) > (e.um + um) * .62)); } if (!ok) continue;
    const w = art === 'Tastatur' ? (r() - .5) * .5 : r() * 6.28; d.g.position.set(x, 0, z); d.g.rotation.y = w; d.g.traverse(o => { if (o.isMesh) { o.castShadow = !d.glas; o.receiveShadow = !d.glas; } }); S.add(d.g);
    const c = Math.cos(w), s = Math.sin(w); dinge.push({ ...d, art, x, z, um, foot: d.foot.map(([a, b]) => [x + a * c + b * s, z - a * s + b * c]) });
  }
  const f = mm / 36 * W, cam = new THREE.PerspectiveCamera(2 * Math.atan(H / 2 / f) * 180 / Math.PI, W / H, 1, 2000), weit = f * 118 / W * (.8 + r() * .25), g = (r() - .5) * .5, ph = pitch * Math.PI / 180; cam.position.set(Math.sin(g) * Math.cos(ph) * weit, Math.sin(ph) * weit, Math.cos(g) * Math.cos(ph) * weit); cam.lookAt((r() - .5) * 10, 0, (r() - .5) * 8); cam.rotateZ((r() - .5) * .08); cam.updateMatrixWorld();
  R3.render(S, cam); const [C, X] = leinwand(W, H); X.filter = 'blur(.7px)'; X.drawImage(R3.domElement, 0, 0); X.filter = 'none';
  const D = X.getImageData(0, 0, W, H); for (let i = 0; i < D.data.length; i += 4) { const n = (r() + r() - 1) * 9; for (let k = 0; k < 3; k++) D.data[i + k] += n + (r() - .5) * 5; } X.putImageData(D, 0, 0);
  // Wahrheit: jeden Gegenstand in eigener Farbe, der Rest schwarz
  const schwarz = new THREE.MeshBasicMaterial({ color: 0 }), alt = new Map(); S.background = new THREE.Color(0); R3.toneMapping = THREE.NoToneMapping; S.traverse(o => { if (o.isMesh) { alt.set(o, o.material); o.material = schwarz; } });
  dinge.forEach((d, i) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0, (i + 1) * 12 / 255, 1, THREE.SRGBColorSpace), side: THREE.DoubleSide }); d.g.traverse(o => { if (o.isMesh) o.material = m; }); }); R3.render(S, cam);
  const [, Y] = leinwand(W, H); Y.drawImage(R3.domElement, 0, 0); const I = Y.getImageData(0, 0, W, H).data;
  const e = cam.matrixWorld.elements, cal = { W, H, f, k: 1, sicher: 1, pos: cam.position.toArray(), rechts: [e[0], e[1], e[2]], oben: [e[4], e[5], e[6]], hinten: [e[8], e[9], e[10]], quat: cam.quaternion.toArray(), fov: cam.fov, aspect: W / H, breite: TB, tiefe: TT };
  dinge.forEach((d, i) => { const m = new Uint8Array(W * H), w = (i + 1) * 12; let n = 0; for (let k = 0; k < m.length; k++) if (I[k * 4 + 2] > 128 && Math.abs(I[k * 4 + 1] - w) < 5) { m[k] = 1; n++; } d.maske = m; d.pixel = n; delete d.g; });
  S.traverse(o => { o.geometry?.dispose(); }); for (const m of alt.values()) for (const q of [m].flat()) { q.map?.dispose(); q.dispose(); }
  const ecken = [[-TB / 2, -TT / 2], [TB / 2, -TT / 2], [TB / 2, TT / 2], [-TB / 2, TT / 2]].map(([x, z]) => F.toImage(cal, x, 0, z));
  return { canvas: C, cal, tisch, pitch, mm, flaeche: ecken, dinge, W, H };
}
"""
PRUEF=r"""
import * as E from '/games/tischdrift/shared/erkennung.js';
import * as F from '/games/tischdrift/shared/foto.js';
import { szene, zufall } from '/szene.js';
const { max, floor, sqrt } = Math;
const iou = (m, p, W, H) => { const r = F.inMaske(p, W, H); let i = 0, u = 0; for (let k = 0; k < r.length; k++) { const a = m[k] === 1, b = r[k] > .5; i += a && b; u += a || b; } return i / u; };
const FARB = ['#ff2d2d', '#22d13a', '#2f7bff', '#ffd400', '#ff4df0', '#00e5e5', '#ff8a00', '#9dff00'];
function male(canvas, dinge, cal) {
  const c = document.createElement('canvas'), s = 1600 / canvas.width; c.width = 1600; c.height = canvas.height * s; const x = c.getContext('2d'); x.drawImage(canvas, 0, 0, c.width, c.height); x.scale(s, s); const zug = p => { x.beginPath(); p.forEach((q, i) => i ? x.lineTo(...q) : x.moveTo(...q)); x.closePath(); x.stroke(); };
  dinge.forEach((d, i) => { x.strokeStyle = x.fillStyle = FARB[i % 8]; x.lineWidth = 1.6 / s; zug(d.poly); const k = F.kasten(d.poly); x.font = `bold ${13 / s}px sans-serif`; x.fillText(`${d.name} ${d.hoehe} cm${d.art === 'flach' ? ' flach' : ''}${d.glas ? ' Glas' : ''}`, k[0], k[1] - 4 / s); if (d.art === 'fest') { x.strokeStyle = '#000'; x.setLineDash([6, 4]); zug(F.footprint(cal, d.poly, d.hoehe).map(([a, b]) => F.toImage(cal, a, 0, b))); x.setLineDash([]); } });
  return c.toDataURL('image/jpeg', .85);
}
export const lade = async () => { const t = performance.now(), p = [], ok = await E.lade(v => p.push(v)); return { ok, ms: performance.now() - t, steigt: p.every((v, i) => !i || v >= p[i - 1] - 1e-9) }; };
// jede Szene: jedes Ding antippen, dreimal auf den leeren Tisch tippen, danach alles suchen lassen
export async function pruefe(s, nurAlles) {
  const z = szene(s), { W, H } = z, o = { cal: z.cal, flaeche: z.flaeche }, r = zufall(s * 31 + 5), hier = []; r(); let leer = 0;
  const wahr = z.dinge.filter(d => !d.kabel && d.pixel > 3000).map(d => ({ ...d, ganz: F.flaeche(F.ausMaske(d.maske, W, H)[0]) / d.pixel }));
  if (!nurAlles) {
    for (const d of wahr) {
      const kand = []; for (let i = 0; i < d.maske.length; i += 11) if (d.maske[i]) { const x = i % W, y = (i / W) | 0; if ([[18, 0], [-18, 0], [0, 18], [0, -18]].every(([a, b]) => d.maske[(y + b) * W + x + a])) kand.push([x + .5, y + .5]); }
      if (!kand.length) continue; const [u, v] = kand[floor(r() * kand.length)], t = performance.now(), g = await E.findeHier(z.canvas, u, v, o), ms = performance.now() - t; let fuss = null;
      if (g && d.foot.length && !d.flach && g.art === 'fest') { const f = F.footprint(z.cal, g.poly, g.hoehe); fuss = max(...F.gleichmaessig(f, .3).map(q => F.abstand(d.foot, ...q)), ...F.gleichmaessig(d.foot, .3).map(q => F.abstand(f, ...q))); }
      hier.push({ art: d.art, ganz: d.ganz, iou: g ? iou(d.maske, g.poly, W, H) : 0, artIst: g?.art, flach: !!d.flach, fuss, ms, form: !g || (g.poly.length <= 80 && !F.kreuztSich(g.poly) && typeof g.glas === 'boolean' && g.score > 0) });
    }
    for (let n = 0, k = 0; n < 3 && k < 400; k++) { const x = (r() - .5) * 90, y = (r() - .5) * 55, q = F.toImage(z.cal, x, 0, y), R = 70; if (!q || q[0] < R || q[1] < R || q[0] > W - R || q[1] > H - R || z.dinge.some(d => { for (let b = -R; b <= R; b += 7) for (let a = -R; a <= R; a += 7) if (d.maske[floor(q[1] + b) * W + floor(q[0] + a)]) return true; return false; })) continue; n++; if (await E.findeHier(z.canvas, ...q, o)) leer++; }
  }
  const p = [], t = performance.now(), l = await E.findeAlles(z.canvas, { ...o, onProgress: v => p.push(v) }), ms = performance.now() - t, nutz = new Set(), alles = wahr.map(d => { let b = 0, w = -1; l.forEach((g, i) => { const v = iou(d.maske, g.poly, W, H); if (v > b) { b = v; w = i; } }); if (b > .5) nutz.add(w); return { art: d.art, ganz: d.ganz, flach: !!d.flach, iou: b }; });
  return { tisch: z.tisch, hier, leer, alles, ms, falsch: l.filter((g, i) => !nutz.has(i) && g.art === 'fest').map(g => g.name), steigt: p.every((v, i) => !i || v >= p[i - 1] - 1e-9) && p.at(-1) === 1, bild: male(z.canvas, l, z.cal) };
}
export async function echt(url, punkte, leere, flaeche, quad) {
  const img = new Image(); img.src = url; await img.decode(); const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; c.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0); const cal = F.calibrate({ W: c.width, H: c.height, quad, breite: 45.8, tiefe: 17 }), o = { cal, flaeche };
  let t = performance.now(); const l = await E.findeAlles(c, o), ms = performance.now() - t, kurz = g => g && { name: g.name, glas: g.glas, h: g.hoehe, viereck: g.viereck, cm: sqrt(F.flaeche(g.poly.map(p => F.toPlane(cal, ...p) || [0, 0]))) }, treffer = {}, hier = {}; let leer = 0;
  for (const [n, [u, v]] of Object.entries(punkte)) { const i = l.map((g, i) => i).filter(i => l[i].art === 'fest' && F.inPoly(l[i].poly, u, v)); treffer[n] = i.map(i => ({ nr: i, ...kurz(l[i]) })); t = performance.now(); const g = await E.findeHier(c, u, v, o); hier[n] = { ...kurz(g), ms: performance.now() - t, iou: g && i.length ? F.flaeche(F.schneide(g.poly, l[i[0]].poly)) / F.flaeche(F.vereinige(g.poly, l[i[0]].poly)) : 0 }; }
  for (const [u, v] of leere) if (await E.findeHier(c, u, v, o)) leer++;
  return { ms, zahl: l.length, fest: l.filter(g => g.art === 'fest').length, treffer, hier, leer, aufLeer: leere.filter(([u, v]) => l.some(g => F.inPoly(g.poly, u, v))).length, bild: male(c, l, cal) };
}
"""
def seite(p,sperre=None):
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']);g=b.new_page();g.set_default_timeout(900000);fremd=[]
    def weg(r):
        u=r.request.url
        if sperre and sperre in u:return r.abort()
        for n,t,k in (('/leer.html','<!doctype html><meta charset=utf-8>','text/html'),('/szene.js',SZENE,'text/javascript'),('/pruef.js',PRUEF,'text/javascript')):
            if u==B+n:return r.fulfill(body=t,content_type=k)
        if u==B+'/foto.jpg':return r.fulfill(path=FOTO)
        if u.startswith((B,'blob:','data:')):return r.continue_()
        fremd.append(u);r.abort()
    g.route('**/*',weg);g.on('pageerror',lambda e:pruef('Seite ohne Fehler',False,str(e)));g.goto(B+'/leer.html');return b,g,fremd
def ruf(g,name,*a):return g.evaluate("async([n,a])=>(await import('/pruef.js'))[n](...a)",[name,list(a)])
with sync_playwright() as p:
    b,g,fremd=seite(p);r=ruf(g,'lade');pruef('Modelle geladen, Fortschritt steigt',r['ok'] and r['steigt'],f"{r['ms']:.0f} ms")
    H=[];A=[];falsch=[];ms=[];form=True;leer=0
    for s in range(ANZ):
        r=ruf(g,'pruefe',s);bild(f'szene{s}',r['bild']);H+=[(s,r['tisch'],h) for h in r['hier']];A+=[(s,r['tisch'],a) for a in r['alles']];falsch+=[(s,f) for f in r['falsch']];ms.append(r['ms']);leer+=r['leer'];form&=r['steigt'] and all(h['form'] for h in r['hier'])
        print(f"       Szene {s} ({r['tisch']}): "+' '.join(f"{h['art']} {h['iou']:.2f}" for h in r['hier'])+f" | alles in {r['ms']/1000:.1f} s, falsch {r['falsch']}",flush=True)
    # bekannte Grenzen, die nur angezeigt werden: weiße Tastatur auf gemusterter Decke, von Kabeln oder anderen Dingen zerteilte Gegenstände
    schwer=lambda t,h:(h['art']=='Tastatur' and t in('karo','blumen')) or h['ganz']<.8
    n=[h for s,t,h in H if not schwer(t,h)];i=[h['iou'] for h in n];fu=sorted(h['fuss'] for h in n if h['fuss'] is not None and h['iou']>.88)
    pruef('Antippen: mittlere Deckung über 0,95',st.median(i)>.95,f'{st.median(i):.3f} bei {len(i)} Dingen');pruef('Antippen: neun von zehn über 0,88',sum(v>.88 for v in i)>=.9*len(i),f"{sum(v>.88 for v in i)} von {len(i)}, daneben: {[(s,h['art'],round(h['iou'],2)) for s,t,h in H if h['iou']<=.88]}");pruef('leerer Tisch angetippt: nichts',leer<=.1*3*ANZ,f'{leer} von {3*ANZ} doch etwas')
    pruef('Standfläche samt geschätzter Höhe: Mitte unter 0,8 cm',st.median(fu)<.8,f'Mitte {st.median(fu):.2f}, 75 % {fu[int(.75*len(fu))]:.2f}, 90 % {fu[int(.9*len(fu))]:.2f} cm')
    fl=[h for h in n if h['iou']>.88];z=sum((h['artIst']=='flach')==h['flach'] for h in fl);pruef('flach und fest unterschieden',z>=.93*len(fl),f"{z} von {len(fl)}")
    f=[a for s,t,a in A if not a['flach'] and not schwer(t,a)];z=sum(a['iou']>.75 for a in f);pruef('Alles suchen: 85 % der festen Dinge gefunden',z>=.85*len(f),f"{z} von {len(f)}");pruef('höchstens ein Fehlalarm je Szene',len(falsch)<=ANZ,f'{len(falsch)}: {falsch}');pruef('Rechenzeit je Foto unter 15 s',max(ms)<15000,f'{max(ms)/1000:.1f} s');pruef('Ergebnisse haben die vereinbarte Form',form)
    if FOTO and os.path.exists(FOTO):
        P={'Tastatur':[632,905],'Maus':[1160,985],'Ladepuck':[1415,895],'Tasse':[1275,650],'Karaffe':[1175,560],'Lüfter':[1665,550],'Fläschchen':[1775,860],'Tücher':[1695,400],'Krug':[120,790]}
        CM={'Tastatur':(22,33),'Maus':(6,10),'Ladepuck':(6,11),'Tasse':(8,14),'Karaffe':(14,45),'Lüfter':(10,18),'Fläschchen':(6,13),'Tücher':(9,30),'Krug':(10,20)}
        r=ruf(g,'echt','/foto.jpg',P,[[900,1300],[700,1190],[1500,1250],[300,1300],[1800,1200]],[[0,640],[420,500],[1500,480],[1700,400],[1712,400],[2165,1475],[0,1465]],[[325,780],[1028,810],[1005,1035],[238,1003]]);bild('echt',r['bild'])
        for k,t in r['treffer'].items():
            h=r['hier'][k];allein=len(t)==1 and all(t[0]['nr']!=u['nr'] for q,v in r['treffer'].items() if q!=k for u in v);pruef(f'Foto: {k}',allein and CM[k][0]<t[0]['cm']<CM[k][1] and h['iou']>.8,(f"{t[0]['name']}, {t[0]['h']} cm hoch{', Glas' if t[0]['glas'] else ''}, Größe {t[0]['cm']:.0f} cm" if t else 'fehlt')+f"; Antippen deckt sich zu {h['iou']:.2f}, {h['ms']/1000:.1f} s")
        pruef('Foto: Glas erkannt',all(r['treffer'][k] and r['treffer'][k][0]['glas'] for k in('Karaffe','Krug')) and all(not t['glas'] for t in r['treffer']['Tasse']));pruef('Foto: Viereck der Tastatur',any(t.get('viereck') for t in r['treffer']['Tastatur']));pruef('Foto: freier Tisch und Spiegelung bleiben leer',not r['leer'] and not r['aufLeer'],f"{r['leer']} beim Antippen, {r['aufLeer']} beim Suchen");pruef('Foto: unter 15 s',r['ms']<15000,f"{r['ms']/1000:.1f} s, {r['fest']} feste Dinge, {r['zahl']} insgesamt")
    else:print('       TESTFOTO fehlt, echtes Foto übersprungen')
    pruef('nichts von fremden Servern geladen',not fremd,fremd[:3]);b.close()
    b,g,_=seite(p,'/lib/erkennung/');r=ruf(g,'lade');q=ruf(g,'pruefe',1,True);z=sum(a['iou']>.5 for a in q['alles']);pruef('ohne Modelle: klassischer Weg läuft weiter',not r['ok'] and z>=2,f"{z} von {len(q['alles'])} grob gefunden");b.close()
print(f'\n{gut} in Ordnung, {schlecht} Fehler');sys.exit(schlecht>0)
