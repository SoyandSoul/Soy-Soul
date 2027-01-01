// Angelspiel – Nacht: Mut, Augen im Dunkeln, Schatten, Geräusche. Beginnt leise und steigert sich langsam.
import * as THREE from 'three';
import { BLOCKING } from './world.js';
import { has } from './gear.js';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, rnd = (a, b) => a + Math.random() * (b - a);
const LIGHT = { campfire: 7.5, lichterkette: 6.5, tent: 3.6, lantern: 4, leuchtturm: 7.5, almhuette: 5, fischerhuette: 5, reetdachhaus: 5 }; // so weit fühlt man sich sicher (m)

function shape(kind) { // Silhouetten als Pixelbild
  const c = document.createElement('canvas'), g = c.getContext('2d'), R = (x, y, w, h) => g.fillRect(x, y, w, h); g.fillStyle = '#fff';
  if (kind === 'tall') { c.width = 24; c.height = 48; g.fillStyle = '#fff'; R(9, 8, 6, 8); R(10, 16, 4, 3); R(7, 19, 10, 13); R(5, 20, 2, 18); R(17, 20, 2, 18); R(4, 37, 2, 4); R(18, 37, 2, 4); R(8, 32, 3, 15); R(13, 32, 3, 15); for (const s of [0, 1]) { const x = s ? 15 : 8; R(x, 3, 1, 6); R(s ? 18 : 5, 1, 1, 5); R(s ? 16 : 6, 5, 2, 1); R(s ? 20 : 3, 0, 1, 3); R(s ? 19 : 4, 3, 1, 1); } }
  else { c.width = 34; c.height = 18; g.fillStyle = '#fff'; R(6, 6, 19, 6); R(23, 3, 7, 6); R(30, 5, 3, 3); R(24, 1, 2, 3); R(28, 1, 2, 3); R(1, 4, 6, 3); R(7, 12, 2, 6); R(11, 12, 2, 5); R(19, 12, 2, 5); R(23, 12, 2, 6); }
  const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; return t;
}

export class Night {
  constructor({ world, scene, camera, player, audio, save, calm, vib }) {
    Object.assign(this, { world, scene, camera, player, audio, save, calm, vib }); this.mut = 100; this.k = 0; this.t = 0; this.next = 6; this.tea = -1; this.inLight = false;
    this.eyes = Array.from({ length: 4 }, () => { const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: '#ffd84a', fog: false }); for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.13), m); e.position.x = s * 0.17; g.add(e); } g.visible = false; scene.add(g); return { g, m, life: 0, t: 0, blink: 0 }; });
    this.shades = ['tall', 'beast'].map(kind => { const m = new THREE.Mesh(new THREE.PlaneGeometry(kind === 'tall' ? 1.25 : 1.7, kind === 'tall' ? 2.5 : 0.9), new THREE.MeshBasicMaterial({ map: shape(kind), color: '#04060c', alphaTest: 0.5, side: THREE.DoubleSide, fog: false })); m.visible = false; scene.add(m); return { m, kind, life: 0 }; });
    this.wisps = Array.from({ length: 4 }, (_, i) => { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.09), new THREE.MeshBasicMaterial({ color: '#9dffc8', fog: false })); m.visible = false; scene.add(m); return { m, i, x: 0, z: 0, set: 0 }; });
  }
  lamp() { // Stirnlampe: erst anlegen, wenn man sie besitzt
    if (!this.spot && has(this.save, 'lamp')) { this.spot = new THREE.SpotLight('#ffe8c0', 0, 19, 0.62, 0.7, 1.1); this.scene.add(this.spot, this.spot.target); } return this.spot;
  }
  reset() { this.mut = 100; this.next = 6; this.clear(); }
  clear() { for (const e of this.eyes) { e.g.visible = false; e.life = 0; } for (const s of this.shades) { s.m.visible = false; s.life = 0; } for (const w of this.wisps) w.m.visible = false; }
  bright(x, z) { let k = 0; const B = this.player.my; if (B?.def.stand) k = clamp((6 - Math.hypot(B.o.x - x, B.o.z - z)) / 1.5, 0, 1); // Licht auf dem Fischerboot
    for (const o of this.world.map.objects) { const r = LIGHT[o.t]; if (r) k = Math.max(k, clamp((r - Math.hypot(o.x - x, o.z - z)) / 1.5, 0, 1)); } return k; }
  spot2(a, r) { const p = this.player, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r, w = this.world, cx = Math.floor(x), cz = Math.floor(z), m = w.map; if (cx < 1 || cz < 1 || cx >= m.w - 1 || cz >= m.h - 1) return null; if (this.bright(x, z) > 0) return null; const wet = !!m.water[cz * m.w + cx], y = w.heightAt(x, z); return { x, z, y: wet ? 0 : y, wet, wood: BLOCKING.has(m.ground[cz * m.w + cx]) }; }
  find(rmin, rmax, need) { const back = (this.player.view?.yaw ?? 0) * Math.PI / 180 + Math.PI; for (let i = 0; i < 26; i++) { const s = this.spot2(back + rnd(-0.75, 0.75), rnd(rmin, rmax)); if (s && (!need || need(s, i))) return s; } return null; }

  /* time: Uhrzeit, on: Nacht ist an, play: false in Menüs. Rückgabe: 'flee', wenn der Mut weg ist, 'tea' bei Tee */
  update(dt, { time, on, play, fishing, day }) {
    this.t += dt; const p = this.player, calm = !!this.calm(), moor = this.world.map.scene === 'moor'; let ev = null;
    const deep = on ? clamp((time >= 21 ? time - 21 : time + 3) / 1.2, 0, 1) * clamp((time < 12 ? 5 - time : 9) / 0.7, 0, 1) : 0; this.k += (deep - this.k) * Math.min(1, dt * 1.5);
    const sp = this.lamp(); if (sp) { const c = Math.sin(p.rot), d = Math.cos(p.rot); sp.position.set(p.x + c * 0.42, p.y + 1.62, p.z + d * 0.42); sp.target.position.set(p.x + c * 6, p.y + 0.35, p.z + d * 6); sp.intensity = this.k > 0.02 || on ? 26 * Math.max(this.k, 0.15) : 0; }
    if (!on && this.k < 0.02) { if (this.mut < 100) this.mut = 100; if (this.was) { this.was = false; this.clear(); } return null; } this.was = true;
    if (!play) return null;
    const br = this.bright(p.x, p.z); this.inLight = br > 0.4;
    // Mut
    let v = br > 0.4 ? 9 * (has(this.save, 'lights') ? 2 : 1) : -(1.05 + (moor ? 0.35 : 0)) * deep * (has(this.save, 'lamp') ? 0.5 : 1) * (calm ? 0.3 : 1) * (fishing === 'fight' ? 0.35 : 1);
    this.mut = clamp(this.mut + v * dt, calm ? 25 : 0, 100);
    if (this.mut < 24 && !calm && has(this.save, 'thermos') && this.tea !== day) { this.tea = day; this.mut = 65; ev = 'tea'; }
    if (this.mut <= 0) { this.clear(); return 'flee'; }
    const fear = 1 - this.mut / 100; this.audio.setFear?.(calm ? 0 : clamp(deep * 0.35 + fear * 0.75, 0, 1));
    // Herzklopfen
    if (this.mut < 32 && !calm) { this.ht = (this.ht || 0) - dt; if (this.ht <= 0) { this.ht = 0.72 + this.mut / 45; this.audio.heart?.(1 - this.mut / 40); this.vib([18, 110, 26]); } }
    // Ereignisse: erst Rascheln, dann Augen, später Schatten
    if (!calm && br < 0.6 && deep > 0.5) { this.next -= dt; if (this.next <= 0) { this.next = rnd(5, 11) * (1.15 - fear * 0.6); this.event(fear, moor, fishing); } }
    for (const e of this.eyes) if (e.life > 0) { e.life -= dt; e.t += dt; const d = Math.hypot(e.x - p.x, e.z - p.z); if (d < 6.2 || br > 0.8) e.life = Math.min(e.life, 0.12); e.blink -= dt; if (e.blink < -0.13) e.blink = rnd(1, 3.4); { const z = Math.max(0.75, Math.hypot(e.x - this.camera.position.x, e.z - this.camera.position.z) / 11); e.g.scale.set(z, z * (e.blink < 0 ? 0.08 : Math.min(1, e.t * 3) * Math.min(1, e.life * 6)), 1); } e.g.rotation.y = Math.atan2(this.camera.position.x - e.x, this.camera.position.z - e.z); if (e.life <= 0) { e.g.visible = false; if (d < 7) this.audio.rustle?.(this.pan(e), 0.9); } }
    for (const s of this.shades) if (s.life > 0) { s.life -= dt; s.x += s.vx * dt; s.z += s.vz * dt; const h = this.world.heightAt(s.x, s.z), gone = Math.hypot(s.x - p.x, s.z - p.z) < 7.5 || this.bright(s.x, s.z) > 0; if (gone) s.life = Math.min(s.life, 0.1); const hop = s.kind === 'beast' ? Math.abs(Math.sin(this.t * 11)) * 0.12 : Math.abs(Math.sin(this.t * 4)) * 0.05, a = Math.min(1, s.life * 3, s.age += dt * 2); s.m.position.set(s.x, Math.max(0, h) + (s.kind === 'tall' ? 1.25 : 0.45) + hop - (1 - a) * 1.4, s.z); s.m.rotation.y = Math.atan2(p.x - s.x, p.z - s.z); s.m.scale.x = s.dir; if (s.life <= 0) s.m.visible = false; }
    for (const w of this.wisps) { const vis = moor && this.k > 0.3; w.m.visible = vis; if (!vis) continue; if (this.t > w.set) { const s = this.find(7, 16, q => q.wet); w.set = this.t + rnd(9, 18); if (s) { w.x = s.x; w.z = s.z; } } w.m.position.set(w.x + Math.sin(this.t * 0.4 + w.i * 2) * 1.6, 0.55 + Math.sin(this.t * 0.9 + w.i) * 0.25, w.z + Math.cos(this.t * 0.33 + w.i) * 1.6); w.m.scale.setScalar(0.7 + Math.sin(this.t * 3 + w.i * 2) * 0.3); }
    return ev;
  }
  pan(o) { const p = this.player, a = Math.atan2(o.x - p.x, o.z - p.z) - (p.view?.yaw ?? 0) * Math.PI / 180 - Math.PI; return clamp(-Math.sin(a), -1, 1) * 0.85; }
  event(fear, moor, fishing) {
    const r = Math.random(), A = this.audio;
    if (fear < 0.18 || r < 0.34) { const pan = rnd(-0.9, 0.9); if (Math.random() < 0.6) A.rustle?.(pan, 0.5 + fear * 0.6); else if (Math.random() < 0.5) A.owl?.(pan); else A.twig?.(pan); return; }
    if (r < 0.72 || fear < 0.42) { const s = this.find(8.5, 15, (q, i) => q.wood || i > 14), e = s && this.eyes.find(x => x.life <= 0); if (e) { e.x = s.x; e.z = s.z; e.life = rnd(3.5, 8); e.t = 0; e.blink = rnd(0.8, 2); e.m.color.set(fear > 0.65 && Math.random() < 0.5 ? '#ff5a3a' : moor ? '#b8ff9a' : '#ffd84a'); e.g.position.set(s.x, s.y + (s.wet ? 0.16 : rnd(0.5, 1.5)), s.z); e.g.visible = true; A.rustle?.(this.pan(s), 0.4); } return; }
    const s = this.find(11, 17, q => !q.wet), kind = fear > 0.55 && Math.random() < 0.6 ? 0 : 1, o = this.shades[kind];
    if (s && o.life <= 0 && fishing !== 'fight') { const a = Math.atan2(s.x - this.player.x, s.z - this.player.z), side = Math.random() < 0.5 ? -1 : 1, v = kind ? 4.6 : 1.1; Object.assign(o, { x: s.x, z: s.z, vx: Math.cos(a) * side * v, vz: -Math.sin(a) * side * v, life: kind ? 1.9 : 4.2, age: 0, dir: side }); o.m.visible = true; if (kind) A.rustle?.(this.pan(s), 1.1); else if (Math.random() < 0.6) A.growl?.(this.pan(s)); }
    else A.twig?.(rnd(-0.9, 0.9));
  }
}
