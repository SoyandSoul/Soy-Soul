// Angelspiel – Spielfigur und Spielkamera (gemeinsam für Editor-Testlauf und Spielseite)
import * as THREE from 'three';
import { DOCK_Y, WATER_Y, toonGradient } from './world.js';

export const CAM_PRESETS = [
  ['Verfolger', { yaw: 0, pitch: 17, dist: 6.5, fov: 55, follow: true }],
  ['3/4 schräg', { yaw: 30, pitch: 44, dist: 15, fov: 35, follow: false }],
  ['Top-down', { yaw: 0, pitch: 84, dist: 21, fov: 35, follow: false }],
  ['Third Person', { yaw: 20, pitch: 20, dist: 7, fov: 50, follow: false }],
  ['Seitlich', { yaw: 0, pitch: 14, dist: 19, fov: 28, follow: false }],
  ['Diorama', { yaw: 45, pitch: 36, dist: 62, fov: 12, follow: false }],
  ['Weit', { yaw: 30, pitch: 52, dist: 30, fov: 35, follow: false }],
  ['Nah dran', { yaw: 25, pitch: 32, dist: 9, fov: 40, follow: false }],
  ['Iso', { yaw: 45, pitch: 30, dist: 120, fov: 8, follow: false }]
];

export function gameCamPos(target, c, out) {
  const y = c.yaw * Math.PI / 180, p = c.pitch * Math.PI / 180;
  return out.set(target.x + Math.sin(y) * Math.cos(p) * c.dist, target.y + Math.sin(p) * c.dist, target.z + Math.cos(y) * Math.cos(p) * c.dist);
}

/* Low-Poly-Angler mit Gelenken */
export function makeAngler(grad = toonGradient()) {
  const mats = {};
  const M = c => mats[c] || (mats[c] = new THREE.MeshToonMaterial({ color: c, gradientMap: grad }));
  const box = (w, h, d, c, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(c)); m.position.set(x, y, z); m.castShadow = true; return m; };
  const pivot = (x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); return g; };
  const SKIN = '#e8b48c', PANTS = '#3a4a68', BOOT = '#4a3424', JACKET = '#4e7a3a', VEST = '#b08445', HAT = '#7a5a34';

  const root = new THREE.Group(), body = pivot(0, 0.62, 0); root.add(body);
  // Beine (Pivot an der Hüfte)
  const legL = pivot(0.1, 0, 0), legR = pivot(-0.1, 0, 0);
  for (const [leg] of [[legL], [legR]]) {
    leg.add(box(0.15, 0.36, 0.17, PANTS, 0, -0.18, 0));
    const knee = pivot(0, -0.36, 0); knee.add(box(0.14, 0.2, 0.16, PANTS, 0, -0.1, 0)); knee.add(box(0.16, 0.08, 0.24, BOOT, 0, -0.22, 0.03));
    leg.add(knee); leg.userData.knee = knee; body.add(leg);
  }
  // Oberkörper
  const torso = pivot(0, 0.02, 0); body.add(torso);
  torso.add(box(0.38, 0.42, 0.24, JACKET, 0, 0.22, 0));
  torso.add(box(0.4, 0.26, 0.26, VEST, 0, 0.27, 0));
  torso.add(box(0.12, 0.06, 0.03, '#8a6634', 0.1, 0.3, 0.135), box(0.12, 0.06, 0.03, '#8a6634', -0.1, 0.3, 0.135));
  torso.add(box(0.3, 0.32, 0.12, '#6a5a3a', 0, 0.26, -0.18)); // Rucksack
  // Kopf
  const head = pivot(0, 0.46, 0); torso.add(head);
  head.add(box(0.26, 0.26, 0.25, SKIN, 0, 0.13, 0));
  head.add(box(0.04, 0.04, 0.02, '#2a2018', 0.06, 0.15, 0.126), box(0.04, 0.04, 0.02, '#2a2018', -0.06, 0.15, 0.126));
  head.add(box(0.27, 0.06, 0.26, '#5a3a22', 0, 0.06, -0.01)); // Bart/Haar unten
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.28, 0.04, 10), M(HAT)); brim.position.y = 0.27; brim.castShadow = true; head.add(brim);
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.14, 10), M(HAT)); crown.position.y = 0.35; crown.castShadow = true; head.add(crown);
  head.add(box(0.31, 0.03, 0.31, '#5a4020', 0, 0.3, 0));
  // Arme (Pivot an der Schulter)
  const armL = pivot(0.25, 0.4, 0), armR = pivot(-0.25, 0.4, 0);
  for (const arm of [armL, armR]) { arm.add(box(0.11, 0.24, 0.13, JACKET, 0, -0.12, 0)); const el = pivot(0, -0.24, 0); el.add(box(0.1, 0.2, 0.12, JACKET, 0, -0.1, 0)); el.add(box(0.09, 0.08, 0.1, SKIN, 0, -0.23, 0)); arm.add(el); arm.userData.elbow = el; torso.add(arm); }
  // Angel in der rechten Hand
  const rod = new THREE.Group(); armR.userData.elbow.add(rod); rod.position.set(0, -0.25, 0.02);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.022, 1.9, 4), M('#2b2b2b')); pole.position.y = 0.95; pole.castShadow = true;
  const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 8), M('#9a9a9a')); reel.rotation.z = Math.PI / 2; reel.position.set(0.05, 0.2, 0);
  rod.add(pole, reel); rod.rotation.x = 1.15;
  root.userData = { body, torso, head, legL, legR, armL, armR, rod };
  return root;
}

/* Spielfigur mit Bewegung, Kollision und Kamera */
export class Player {
  constructor(world, scene, grad) {
    this.world = world; this.mesh = makeAngler(grad); this.mesh.visible = false; scene.add(this.mesh);
    this.x = 0; this.z = 0; this.y = 0; this.rot = 0; this.walk = 0; this.speed = 0; this.t = 0;
    this.input = { x: 0, z: 0, run: false }; this.lock = false; this.pose = null; this.camFocus = null; this.context = '';
    this.camT = new THREE.Vector3(); this.camP = new THREE.Vector3(); this.focus = new THREE.Vector3();
  }
  spawn() {
    this.boat = null;
    const w = this.world, m = w.map, tent = m.objects.find(o => o.t === 'tent');
    let sx = m.w / 2, sz = m.h / 2;
    if (tent) { sx = tent.x + Math.sin(tent.r || 0) * 2.3; sz = tent.z + Math.cos(tent.r || 0) * 2.3; }
    let found = this.canStand(sx, sz);
    for (let r = 1; !found && r < Math.max(m.w, m.h); r++) for (let a = 0; a < 16 && !found; a++) {
      const x = sx + Math.cos(a / 16 * 6.283) * r, z = sz + Math.sin(a / 16 * 6.283) * r;
      if (this.canStand(x, z)) { sx = x; sz = z; found = true; }
    }
    this.x = sx; this.z = sz; this.y = w.heightAt(sx, sz); this.rot = tent ? (tent.r || 0) : 0;
    this.mesh.visible = true; this.camT.set(this.x, this.y + 0.8, this.z); this.snapCam = true;
  }
  hide() { this.mesh.visible = false; }
  canStand(x, z) {
    const w = this.world, r = 0.22;
    return w.walkable(x, z) && w.walkable(x + r, z) && w.walkable(x - r, z) && w.walkable(x, z + r) && w.walkable(x, z - r);
  }
  update(dt, camera, cam) {
    this.t += dt;
    let ix = this.lock ? 0 : this.input.x, iz = this.lock ? 0 : this.input.z; const l = Math.hypot(ix, iz), moving = l > 0.08;
    const yaw = cam.yaw * Math.PI / 180;
    const target = moving ? (this.boat ? 1.9 : this.input.run ? 4.6 : 2.4) * Math.min(1, l) : 0;
    this.speed += (target - this.speed) * Math.min(1, dt * (moving ? 7 : 10));
    if (moving) { ix /= l; iz /= l; this.dir = [ix * Math.cos(yaw) + iz * Math.sin(yaw), -ix * Math.sin(yaw) + iz * Math.cos(yaw)]; }
    if (this.speed > 0.02 && this.dir) {
      const [wx, wz] = this.dir, sp = this.speed * dt, nx = this.x + wx * sp, nz = this.z + wz * sp;
      const ok = this.boat ? (x, z) => this.boatMove(x, z) : (x, z) => this.canStand(x, z);
      if (ok(nx, this.z)) this.x = nx; if (ok(this.x, nz)) this.z = nz;
      if (moving) { let d = Math.atan2(wx, wz) - this.rot; d = Math.atan2(Math.sin(d), Math.cos(d)); this.rot += d * Math.min(1, dt * (this.boat ? 3 : 11)); }
      this.walk += dt * (2.2 + this.speed * 2.6);
    }
    const w = this.world;
    let gy = w.onDock(this.x, this.z) ? DOCK_Y + 0.04 : w.frozen && w.waterAt(Math.floor(this.x), Math.floor(this.z)) ? Math.max(0.04, w.heightAt(this.x, this.z)) : w.heightAt(this.x, this.z);
    if (this.boat) { // Boot schaukelt mit, Figur sitzt darin
      const b = this.boat, bob = Math.sin(this.t * 1.6) * 0.025;
      b.o.x = this.x; b.o.z = this.z; b.o.r = this.rot;
      b.g.position.set(this.x, WATER_Y - 0.08 + bob, this.z); b.g.rotation.set(Math.sin(this.t * 1.3) * 0.03, this.rot, Math.sin(this.t * 1.1) * 0.04);
      gy = WATER_Y - 0.22 + bob;
    }
    this.y += (gy - this.y) * Math.min(1, dt * 14);
    this.animate(dt);
    // Kamera
    if (this.snapCam && cam.follow) cam.yaw = ((this.rot * 180 / Math.PI) % 360 + 360) % 360; // Start: Blick aufs Gesicht, Zelt im Hintergrund
    const k = this.snapCam ? 1 : Math.min(1, dt * 6); this.snapCam = false;
    // Verfolger-Kamera: dreht sich beim Laufen langsam hinter den Spieler (nicht beim Angeln, kurz nach eigenem Drehen pausiert)
    this.manualCam = Math.max(0, (this.manualCam || 0) - dt);
    if (cam.follow && !this.camFocus && !this.lock && this.manualCam <= 0 && this.speed > 0.3) {
      const want = this.rot * 180 / Math.PI + 180; let d = ((want - cam.yaw) % 360 + 540) % 360 - 180;
      if (Math.abs(d) < 140) cam.yaw = ((cam.yaw + d * Math.min(1, dt * (this.boat ? 1.6 : 2.4) * Math.min(1, this.speed / 2.4))) % 360 + 360) % 360;
    }
    this.focus.set(this.x, this.y + (cam.follow ? 1.25 : 0.8), this.z);
    let need = 0;
    if (this.camFocus) { // beim Angeln Spieler und Pose gemeinsam im Bild halten
      const sep = Math.hypot(this.camFocus.x - this.x, this.camFocus.z - this.z);
      need = sep * 1.35 / (2 * Math.tan(cam.fov * Math.PI / 360) * Math.min(1, camera.aspect));
      this.focus.lerp(this.camFocus, 0.5); this.focus.y = this.y + 0.5;
    }
    this.extraDist = (this.extraDist || 0) + (Math.max(0, need - cam.dist) - (this.extraDist || 0)) * Math.min(1, dt * 2);
    this.camT.lerp(this.focus, this.camFocus ? Math.min(1, dt * 2.5) : k);
    gameCamPos(this.camT, this.extraDist > 0.05 ? { ...cam, dist: cam.dist + this.extraDist } : cam, this.camP); camera.position.lerp(this.camP, k);
    if (cam.follow) { const W = this.world, gh = Math.max(W.heightAt(camera.position.x, camera.position.z) || 0, WATER_Y); if (camera.position.y < gh + 0.7) camera.position.y = gh + 0.7; }
    camera.lookAt(this.camT);
    if (camera.fov !== cam.fov) { camera.fov = cam.fov; camera.updateProjectionMatrix(); }
    return this.prompt(this.texts);
  }
  animate(dt) {
    const u = this.mesh.userData, s = Math.min(1, this.speed / 4.6), sw = Math.sin(this.walk), amp = this.speed > 0.05 ? 0.35 + s * 0.45 : 0;
    this.mesh.position.set(this.x, this.y, this.z); this.mesh.rotation.y = this.rot;
    u.legL.rotation.x = sw * amp; u.legR.rotation.x = -sw * amp;
    const sg = sw >= 0 ? 1 : -1; if (amp && this.onStep && sg !== this._sg) this.onStep(this.surface()); this._sg = sg;
    u.legL.userData.knee.rotation.x = Math.max(0, -Math.cos(this.walk)) * amp * 1.2; u.legR.userData.knee.rotation.x = Math.max(0, Math.cos(this.walk)) * amp * 1.2;
    u.armL.rotation.x = -sw * amp * 0.8; u.armR.rotation.x = sw * amp * 0.3 - 0.15;
    u.armL.userData.elbow.rotation.x = -0.3 - s * 0.5; u.armR.userData.elbow.rotation.x = -0.6;
    u.body.position.y = 0.62 + (amp ? Math.abs(Math.cos(this.walk)) * 0.04 * (0.6 + s) : Math.sin(this.t * 2) * 0.006);
    if (this.boat) { // sitzen und rudern
      u.body.position.y = 0.42; u.legL.rotation.x = u.legR.rotation.x = -1.35; u.legL.userData.knee.rotation.x = u.legR.userData.knee.rotation.x = 1.3;
      if (!this.pose) { const row = this.speed > 0.05 ? Math.sin(this.t * 4) : 0; u.armL.rotation.x = u.armR.rotation.x = -0.9 + row * 0.5; u.torso.rotation.x = row * 0.15; }
    }
    u.torso.rotation.x = s * 0.18; u.head.rotation.x = -s * 0.12;
    u.head.rotation.y = amp ? 0 : Math.sin(this.t * 0.6) * 0.25;
    u.torso.scale.y = amp ? 1 : 1 + Math.sin(this.t * 2) * 0.012;
    if (this.pose) { // Angel-Haltung: Arm nach vorn, Rute schräg nach oben
      const p = this.pose;
      u.armR.rotation.x = p.arm; u.armR.userData.elbow.rotation.x = p.elbow ?? -0.35; u.rod.rotation.x = p.rod;
      u.rod.rotation.z = p.rodZ || 0; u.armL.rotation.x = p.armL ?? -0.9; u.armL.userData.elbow.rotation.x = -0.9; u.armL.rotation.z = -0.35;
      u.torso.rotation.x = p.lean || 0.05; u.head.rotation.y = 0;
    } else { u.rod.rotation.x = 1.15; u.rod.rotation.z = 0; u.armL.rotation.z = 0; }
  }
  surface() {
    const w = this.world; if (w.onDock(this.x, this.z)) return 'wood';
    const g = w.groundAt(Math.floor(this.x), Math.floor(this.z));
    return g === 7 ? 'gravel' : g === 3 ? 'sand' : g === 2 ? 'dirt' : 'grass';
  }
  floatScore(x, z) { const w = this.world, r = 0.5; if (!w.isWaterPoint(x, z) || w.onDock(x, z)) return -1; let n = 0; for (const [a, b] of [[r, 0], [-r, 0], [0, r], [0, -r]]) if (w.isWaterPoint(x + a, z + b)) n++; return n; }
  canFloat(x, z) { return this.floatScore(x, z) >= 3; }
  // Boot darf sich bewegen, wenn es dort mindestens so frei schwimmt wie jetzt (so kommt es auch vom Steg/Ufer los)
  boatMove(x, z) { const s = this.floatScore(x, z); return s >= 3 || (s >= 0 && s >= this.floatScore(this.x, this.z)); }
  findBoat() {
    const w = this.world; if (w.frozen) return null;
    for (const g of w.propGroup.children) { const o = g.userData.prop; if (o && o.t === 'boat' && Math.hypot(o.x - this.x, o.z - this.z) < 2.4) return { o, g }; }
    return null;
  }
  shoreSpot() { // freie Stelle an Land neben dem Boot
    for (const d of [1.2, 1.6, 2.0]) for (let i = 0; i < 16; i++) { const a = this.rot + i / 16 * Math.PI * 2, x = this.x + Math.sin(a) * d, z = this.z + Math.cos(a) * d; if (this.canStand(x, z)) return [x, z]; }
    return null;
  }
  enterBoat() {
    const b = this.findBoat(); if (!b) return false; this.boat = b; this.x = b.o.x; this.z = b.o.z; this.rot = b.o.r || 0; this.speed = 0;
    if (!this.canFloat(this.x, this.z)) { // liegt zu dicht am Ufer: zur nächsten freien Wasserstelle schieben
      let best = null;
      for (let r = 0.4; r <= 3 && !best; r += 0.3) for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, x = this.x + Math.sin(a) * r, z = this.z + Math.cos(a) * r; if (this.canFloat(x, z)) { best = [x, z, a]; break; } }
      if (best) { this.x = best[0]; this.z = best[1]; this.rot = best[2]; }
    }
    return true;
  }
  exitBoat() { const s = this.boat && this.shoreSpot(); if (!s) return false; this.boat = null; [this.x, this.z] = s; this.speed = 0; return true; }
  rodTip(out) { const pole = this.mesh.userData.rod.children[0]; this.mesh.updateMatrixWorld(true); return pole.localToWorld(out.set(0, 0.95, 0)); }
  prompt(texts = {}) {
    const m = this.world.map, tent = m.objects.find(o => o.t === 'tent');
    this.context = ''; this.canExit = false;
    if (this.lock) return '';
    if (this.boat) {
      this.canExit = !!this.shoreSpot(); this.context = 'fish';
      return this.canExit ? (texts.land ?? 'Im Boot<small>Angeln oder hier aussteigen</small>') : (texts.boatFish ?? 'Im Boot<small>Von hier aus kannst du überall angeln</small>');
    }
    if (this.findBoat()) { this.context = 'boat'; return texts.boat ?? 'Ruderboot<small>Einsteigen und auf den See rudern</small>'; }
    if (tent && Math.hypot(tent.x - this.x, tent.z - this.z) < 2.8) { this.context = 'tent'; return texts.tent ?? 'Zelt (Home Point)<small>Kühlbox, Fischbuch und Ausrüstung gibt es im Spiel</small>'; }
    const fx = Math.sin(this.rot), fz = Math.cos(this.rot);
    if (this.world.frozen && this.world.isIcePoint && this.world.isIcePoint(this.x + fx * 0.9, this.z + fz * 0.9)) { this.context = 'ice'; return texts.ice ?? 'Auf dem Eis<small>Hier kannst du ein Eisloch bohren</small>'; }
    for (const d of [0.9, 1.5, 2.2]) if (this.world.isWaterPoint(this.x + fx * d, this.z + fz * d)) { this.context = 'fish'; return texts.fish ?? 'Angelplatz<small>Auswerfen kannst du im Spiel</small>'; }
    return '';
  }
}

/* Live-Kamera-Panel (HTML), schreibt direkt in cam */
export function cameraPanelHTML(cam) {
  const r = (id, l, min, max, v, u) => `<div class="cr"><label for="${id}">${l}</label><input type="range" id="${id}" min="${min}" max="${max}" value="${v}"><output id="${id}O">${v}${u}</output></div>`;
  return `<div class="cp-chips">${CAM_PRESETS.map((p, i) => `<button data-cp="${i}">${p[0]}</button>`).join('')}</div>
    ${r('cpYaw', 'Drehung', 0, 359, cam.yaw, '°')}${r('cpPitch', 'Neigung', 8, 88, cam.pitch, '°')}${r('cpDist', 'Abstand', 4, 140, cam.dist, ' m')}${r('cpFov', 'Sichtfeld', 6, 70, cam.fov, '°')}
    <div class="srow"><span>Mitdrehen<small>Kamera fliegt hinter dem Spieler her</small></span><label class="sw"><input type="checkbox" id="cpFollow"${cam.follow ? ' checked' : ''}><span></span></label></div>`;
}
export function bindCameraPanel(root, getCam, onChange) {
  const units = { cpYaw: '°', cpPitch: '°', cpDist: ' m', cpFov: '°' }, keys = { cpYaw: 'yaw', cpPitch: 'pitch', cpDist: 'dist', cpFov: 'fov' };
  const sync = () => { const c = getCam(); for (const id in keys) { const el = root.querySelector('#' + id); if (el) { el.value = Math.round(c[keys[id]]); root.querySelector('#' + id + 'O').textContent = Math.round(c[keys[id]]) + units[id]; } } const fo = root.querySelector('#cpFollow'); if (fo) fo.checked = !!c.follow; };
  root.addEventListener('change', e => { if (e.target.id !== 'cpFollow') return; getCam().follow = e.target.checked; onChange(); });
  root.addEventListener('input', e => { const k = keys[e.target.id]; if (!k) return; getCam()[k] = +e.target.value; root.querySelector('#' + e.target.id + 'O').textContent = e.target.value + units[e.target.id]; onChange(); });
  root.addEventListener('click', e => { const b = e.target.closest('[data-cp]'); if (!b) return; Object.assign(getCam(), CAM_PRESETS[+b.dataset.cp][1]); sync(); onChange(); });
  return sync;
}
