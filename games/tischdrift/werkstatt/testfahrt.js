// Testfahrt: ein Schreibtisch mit ein paar Gegenständen, um Werte sofort zu spüren.
import * as THREE from '../lib/three.module.min.js';
import { Fahrt } from './fahrt.js?v=0.7.1';

const TABLE = { x: 90, z: 55 }, START = [-60, 32, 0]; // größer als ein echter Tisch, damit man Platz zum Üben hat

function wood() {
  const c = document.createElement('canvas'); c.width = 1536; c.height = 896; const g = c.getContext('2d');
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 7; i++) {
    const y = i * 128, l = 63 + rnd() * 6; g.fillStyle = `hsl(${30 + rnd() * 4} 42% ${l}%)`; g.fillRect(0, y, 1536, 128);
    for (let k = 0; k < 46; k++) { const y0 = y + rnd() * 128, a = rnd() * 5; g.strokeStyle = `hsla(${26 + rnd() * 6} 45% ${40 + rnd() * 16}% / ${.06 + rnd() * .16})`; g.lineWidth = .6 + rnd() * 2; g.beginPath(); for (let x = 0; x <= 1536; x += 64) g.lineTo(x, Math.min(y + 127, Math.max(y + 1, y0 + Math.sin(x / 260 + k) * a))); g.stroke(); }
    g.fillStyle = 'rgba(70,40,15,.35)'; g.fillRect(0, y, 1536, 2);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .6, ...o });

export class Drive extends Fahrt {
  constructor(env) {
    super(env); const sc = this.scene; sc.background = new THREE.Color('#3b4046'); sc.fog = new THREE.Fog('#3b4046', 90, 190);
    const add = (geo, m, x, y, z, ry = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = o.receiveShadow = true; sc.add(o); return o; };
    const top = add(new THREE.BoxGeometry(TABLE.x * 2, 3, TABLE.z * 2), [mat('#a97b4c'), mat('#a97b4c'), new THREE.MeshStandardMaterial({ map: wood(), roughness: .55 }), mat('#a97b4c'), mat('#a97b4c'), mat('#a97b4c')], 0, -1.5, 0); top.castShadow = false;
    const C = c => (this.fixed.push(c), c);
    // Tasse
    const lathe = (pts, n = 40) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n);
    add(lathe([[0, 0], [3.6, 0], [4, .4], [4.1, 8.6], [3.8, 8.6], [3.7, 7.4], [0, 7.4]]), mat('#f3efe6', { roughness: .25, side: 2 }), -22, 0, -10); add(new THREE.CylinderGeometry(3.7, 3.7, .1, 36), mat('#3a2012', { roughness: .15 }), -22, 7.4, -10);
    const h = add(new THREE.TorusGeometry(2.3, .55, 12, 28), mat('#f3efe6', { roughness: .25 }), -17.4, 4.4, -11.4, .3); C({ type: 'circle', x: -22, z: -10, r: 4.1 }); C({ type: 'circle', x: -16, z: -11.8, r: .7 });
    // Wasserglas
    add(lathe([[0, .3], [3, .3], [3.4, 11], [3.2, 11], [2.8, .8], [0, .8]]), new THREE.MeshStandardMaterial({ color: '#e8f6fa', transparent: true, opacity: .32, roughness: .04, side: 2, depthWrite: false }), 45, 0, 14); add(new THREE.CylinderGeometry(3.05, 2.85, 6.4, 36), new THREE.MeshStandardMaterial({ color: '#a9dbe8', transparent: true, opacity: .38, roughness: .02 }), 45, 4, 14).castShadow = false; C({ type: 'circle', x: 45, z: 14, r: 3.3 });
    // Buch
    const book = new THREE.Group(); book.position.set(26, 0, -14); book.rotation.y = .22; sc.add(book);
    for (const [w, hh, d, y, col, x] of [[23, .3, 16, .15, '#20518c', 0], [22.4, 2, 15.3, 1.3, '#f2ead8', .3], [23, .3, 16, 2.45, '#20518c', 0]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), mat(col)); m.position.set(x, y, 0); m.castShadow = m.receiveShadow = true; book.add(m); }
    for (const [w, x, z] of [[11, 2.4, -3.6], [7, .4, -1.6]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, .03, 1.1), mat('#f4c542')); m.position.set(x, 2.62, z); book.add(m); }
    C({ type: 'box', x: 26, z: -14, hx: 11.5, hz: 8, yaw: .22 });
    // Bleistift
    const pen = new THREE.Group(); pen.position.set(10, .42, 13); pen.rotation.y = .5; sc.add(pen); const pc = (r1, r2, l, x, col) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, l, 6), mat(col)); m.rotation.z = -Math.PI / 2; m.position.x = x; m.castShadow = true; pen.add(m); };
    pc(.42, .42, 14, 0, '#f0a81c'); pc(.1, .42, 1.6, 7.8, '#e9c79a'); pc(.02, .1, .4, 8.8, '#2b2b2e'); pc(.44, .44, .8, -7.4, '#c9ced4'); pc(.4, .42, 1, -8.3, '#e58a8a'); C({ type: 'box', x: 10, z: 13, hx: 8.8, hz: .42, yaw: .5 });
    // Radiergummi zum Wegschieben
    this.eraser = C({ type: 'box', x: -3, z: 2, hx: 2.4, hz: 1.2, yaw: .3, mass: .6, vx: 0, vz: 0, yawRate: 0, h: 1.2, home: { x: -3, z: 2, yaw: .3, vx: 0, vz: 0, yawRate: 0 } });
    this.bodies0.push(this.eraser); this.erMesh = new THREE.Group(); sc.add(this.erMesh); for (const [w, x, col] of [[1.7, 1.55, '#f7f7f4'], [3.1, -.85, '#2f6fd0']]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 1.2, 2.4), mat(col, { roughness: .85 })); m.position.set(x, .6, 0); m.castShadow = m.receiveShadow = true; this.erMesh.add(m); }
    // Münzen als Slalom
    [[-30, 12], [-20, 15], [-10, 12], [40, -28], [2, -24]].forEach(([x, z], i) => { const n = 3 + i % 3; for (let k = 0; k < n; k++) add(new THREE.CylinderGeometry(1.15, 1.15, .2, 28), mat(i % 2 ? '#d9a441' : '#c97f4b', { metalness: .8, roughness: .35 }), x + (k % 2) * .08, .1 + k * .21, z); C({ type: 'circle', x, z, r: 1.15 }); });
    // Haftnotizen (rutschig) und Mauspad (griffig)
    const zone = (x, z, hx, hz, yaw, name, col, y) => { const m = add(new THREE.BoxGeometry(hx * 2, y, hz * 2), mat(col, { roughness: .95 }), x, y / 2, z, yaw); m.castShadow = false; this.zones0.push({ x, z, hx, hz, c: Math.cos(yaw), s: Math.sin(yaw), surf: name }); };
    zone(-2, -14, 5.5, 5.5, .15, 'papier', '#ffe15a', .05); zone(-6.5, -22, 4.2, 4.2, -.2, 'papier', '#ff8fb3', .05); zone(32, 14, 7.5, 9.5, 0, 'stoff', '#30343a', .12);
  }
  startPose() { return START; }
  draussen(x, z) { return Math.abs(x) > TABLE.x + .6 || Math.abs(z) > TABLE.z + .6; }
  kamera(dt) {
    const k = this.car; this.erMesh.position.set(this.eraser.x, 0, this.eraser.z); this.erMesh.rotation.y = this.eraser.yaw;
    // Kamera: feste Blickrichtung, schaut in Fahrtrichtung voraus
    const c = this.camera, tall = c.aspect < 1, D = tall ? 58 : 50, f = 1 - Math.exp(-dt * 4.5), tx = Math.max(-74, Math.min(74, k.x + k.vx * .16)), tz = Math.max(-44, Math.min(44, k.z + k.vz * .16));
    this.look.x += (tx - this.look.x) * f; this.look.z += (tz - this.look.z) * f; const sh = this.shake * .7, t = performance.now();
    c.position.set(this.look.x + Math.sin(t * .09) * sh, D * .83, this.look.z + D * .56 + Math.cos(t * .11) * sh); c.lookAt(this.look.x, 0, this.look.z + (tall ? 3 : 0));
    this.sun.position.set(this.look.x - 22, 46, this.look.z - 16); this.sun.target.position.copy(this.look);
  }
}
