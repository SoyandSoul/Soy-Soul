// Angelspiel – Leute: Bewohner auf den Karten, Besucher im Aquarium. Stehen, gehen, winken, reden, schauen; dazu Ausrufezeichen und Porträtbild.
import * as THREE from 'three';
import { makeAngler } from './character.js';

let blobT = null;
export function blob(r = 0.42) { // weicher Schattenfleck für Räume ohne Sonnenschatten
  if (!blobT) { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), q = g.createRadialGradient(16, 16, 2, 16, 16, 16); q.addColorStop(0, 'rgba(0,0,0,.5)'); q.addColorStop(0.6, 'rgba(0,0,0,.26)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 32, 32); blobT = new THREE.CanvasTexture(c); }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blobT, transparent: true, depthWrite: false })); m.position.y = 0.02; m.renderOrder = 3; return m;
}
/* Ausrufezeichen oder Fragezeichen über dem Kopf: gold = Belohnung wartet oder neue Aufgabe, grau = Aufgabe läuft */
const MARK = { '!': ['.kkkk.', '.kXXk.', '.kXXk.', '.kXXk.', '.kXXk.', '.kkkk.', '.kXXk.', '.kkkk.'], '?': ['kkkkkk', 'kXXXXk', 'kkkkXk', '.kXXXk', '.kXkkk', '.kkkk.', '.kXXk.', '.kkkk.'] }, marks = {};
function markTex(k, col) { const id = k + col; if (marks[id]) return marks[id]; const c = document.createElement('canvas'); c.width = 6; c.height = 8; const g = c.getContext('2d'); MARK[k].forEach((r, y) => [...r].forEach((q, x) => { if (q === '.') return; g.fillStyle = q === 'k' ? '#1c120a' : col; g.fillRect(x, y, 1, 1); })); const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; return marks[id] = t; }

const ang = d => Math.atan2(Math.sin(d), Math.cos(d)), lerp = (a, b, k) => a + (b - a) * k;
export class Figure {
  constructor(grad, char, { size = 1, shadow = false } = {}) {
    this.g = makeAngler(grad, char, null, {}); this.u = this.g.userData; this.u.rod.visible = false; this.u.hold('locker', 'locker'); this.g.scale.setScalar(size); this.size = size; this.x = this.z = this.y = this.rot = 0; this.t = Math.random() * 9; this.ph = 0; this.v = 0; this.wave = 0; this.talking = 0; this.path = null; this.hy = 0; this.cheer = 0;
    if (shadow) { this.g.traverse(o => { o.castShadow = false; }); this.s = blob(0.42); this.g.add(this.s); this.s.scale.setScalar(1 / size * size); }
  }
  at(x, z, rot = this.rot, y = 0) { this.x = x; this.z = z; this.y = y; this.rot = rot; return this; }
  mark(k, col = '#ffcf3a') { const key = k ? k + col : ''; if (key === this._mk) return; this._mk = key; if (this.m) { this.g.remove(this.m); this.m.material.dispose(); this.m = null; } if (k) { this.m = new THREE.Sprite(new THREE.SpriteMaterial({ map: markTex(k, col), fog: false, transparent: true })); this.m.scale.set(0.36, 0.48, 1); this.g.add(this.m); } }
  go(path, v = 1.05) { this.path = path; this.sp = v; }
  /* look: Punkt, zu dem der Kopf schaut */
  update(dt, look) {
    this.t += dt; const u = this.u, t = this.t, s = Math.sin, k = 1 - Math.exp(-dt * 9); let want = 0;
    if (this.path && this.path.length) { const [x, z] = this.path[0], dx = x - this.x, dz = z - this.z, d = Math.hypot(dx, dz); if (d < 0.18) { this.path.shift(); } else { want = this.sp; this.rot += ang(Math.atan2(dx, dz) - this.rot) * Math.min(1, dt * 6); } }
    else if (this.face != null) this.rot += ang(this.face - this.rot) * Math.min(1, dt * 4);
    this.v += (want - this.v) * Math.min(1, dt * 6); if (this.path && this.path.length) { const [x, z] = this.path[0], d = Math.hypot(x - this.x, z - this.z) || 1; this.x += (x - this.x) / d * Math.min(d, this.v * dt); this.z += (z - this.z) / d * Math.min(d, this.v * dt); }
    this.ph += this.v * dt * 4.6 / this.size; const a = Math.min(1, this.v / 0.9), p = this.ph, br = s(t * 1.7), sw = s(t * 0.6);
    for (const [leg, q] of [[u.legL, p], [u.legR, p + Math.PI]]) { const sn = s(q), up = Math.max(0, Math.cos(q)); leg.rotation.x = -sn * 0.44 * a; leg.userData.knee.rotation.x = (0.12 + up * 0.75) * a; leg.userData.foot.rotation.x = -leg.rotation.x - leg.userData.knee.rotation.x + (sn < 0 ? -sn * 0.5 * a : 0); leg.rotation.z = (leg === u.legL ? 1 : -1) * 0.035; }
    u.body.position.y = u.bodyY - 0.012 * a - Math.abs(s(p)) * 0.018 * a + this.cheer * Math.abs(s(t * 7)) * 0.1; u.body.rotation.z = sw * 0.018 * (1 - a) + s(p) * 0.03 * a; u.torso.rotation.set(0.03 + a * 0.05 + br * 0.008, s(p) * 0.08 * a, -sw * 0.014);
    const T = this.talking > 0 ? 1 : 0, L = [0, 0.1, -0.12], R = [0, -0.1, -0.12]; L[0] = s(p) * 0.45 * a + br * 0.015; R[0] = -s(p) * 0.45 * a - br * 0.015;
    if (T) { this.talking -= dt; const q = s(t * 2.6), w = s(t * 1.9 + 1); L[0] = -0.45 - q * 0.22; L[1] = 0.22; L[2] = -1.05 - w * 0.25; if (w > 0.1) { R[0] = -0.35 * w; R[2] = -0.9 * w; } } if (this.wave > 0) { this.wave -= dt; R[0] = -2.5; R[1] = -0.35 + s(t * 11) * 0.28; R[2] = -0.5; } if (this.cheer) { L[0] = R[0] = -2.75 + s(t * 9) * 0.2; L[1] = 0.25; R[1] = -0.25; L[2] = R[2] = -0.3; }
    for (const [arm, q] of [[u.armL, L], [u.armR, R]]) { arm.rotation.x = lerp(arm.rotation.x, q[0], k); arm.rotation.z = lerp(arm.rotation.z, q[1], k); arm.userData.elbow.rotation.x = lerp(arm.userData.elbow.rotation.x, q[2], k); }
    let hy = s(t * 0.33) * 0.35 * (1 - a), hx = s(t * 0.41) * 0.03; if (look) { const d = ang(Math.atan2(look.x - this.x, look.z - this.z) - this.rot); if (Math.abs(d) < 1.9) { hy = Math.max(-1, Math.min(1, d)); hx = look.up || 0; } } if (T) hx += s(t * 5.2) * 0.045; this.hy += (hy - this.hy) * Math.min(1, dt * 5); u.head.rotation.set(hx, this.hy, s(t * 0.5) * 0.03); u.blink(t % 4.1 > 3.97);
    this.g.position.set(this.x, this.y, this.z); this.g.rotation.y = this.rot; if (this.m) this.m.position.set(0, 2.1 + s(t * 3.2) * 0.05, 0);
  }
  dispose() { this.g.parent && this.g.parent.remove(this.g); this.u.dispose(); }
}
/* Kopf und Schultern als kleines Pixelbild fürs Gesprächsfenster */
const faces = {};
export function portrait(renderer, grad, id, char) {
  if (faces[id]) return faces[id]; const S = 112, f = new Figure(grad, char), sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 20), rt = new THREE.WebGLRenderTarget(S, S), c = document.createElement('canvas'), px = new Uint8Array(S * S * 4); sc.add(f.g, new THREE.HemisphereLight('#fff4e0', '#8a7a6a', 2.2)); const d = new THREE.DirectionalLight('#ffe2b8', 2); d.position.set(-2, 3, 4); sc.add(d); f.update(0.016); f.u.head.rotation.set(0, 0.16, 0); f.g.rotation.y = -0.22; f.g.updateMatrixWorld(true);
  const h = new THREE.Vector3(); f.u.head.getWorldPosition(h); cam.position.set(0, h.y + 0.14, 2.65); cam.lookAt(0, h.y + 0.1, 0); const old = renderer.getRenderTarget(), cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha(); renderer.setClearColor('#000', 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(sc, cam); renderer.readRenderTargetPixels(rt, 0, 0, S, S, px); renderer.setRenderTarget(old); renderer.setClearColor(cc, ca);
  c.width = c.height = S; const g = c.getContext('2d'), im = g.createImageData(S, S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const a = ((S - 1 - y) * S + x) * 4, b = (y * S + x) * 4; for (let i = 0; i < 3; i++) im.data[b + i] = Math.pow(px[a + i] / 255, 1 / 2.2) * 255; im.data[b + 3] = px[a + 3]; } g.putImageData(im, 0, 0); rt.dispose(); f.dispose(); return faces[id] = c.toDataURL();
}
