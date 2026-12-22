// Angelspiel – Spielfigur und Spielkamera (gemeinsam für Editor-Testlauf und Spielseite)
import * as THREE from 'three';
import { DOCK_Y, WATER_Y } from './world.js';

import { makeAngler, normalizeChar } from './character.js';
export { makeAngler };

/* Eine feste Third-Person-Kamera mit einstellbarer Trägheit (Regler im Editor) */
export const CAM_DEFAULT = { dist: 5.8, pitch: 17, fov: 52, height: 1.3, side: 0.35, lag: 0.45, turn: 0.55, lead: 0.4, fishDist: 6.4, fishPitch: 31, fishAngle: 20 };
export const CAM_FIELDS = {
  dist: ['Beim Laufen', 2, 20, 0.1, ' m'], pitch: ['Neigung', 4, 70, 1, '°'], fov: ['Sichtfeld', 25, 80, 1, '°'], height: ['Blickhöhe', 0.3, 2.5, 0.05, ' m'], side: ['Seitlich versetzt', -1.5, 1.5, 0.05, ' m'],
  lag: ['Trägheit Folgen', 0, 1, 0.05, ''], turn: ['Tempo Mitdrehen', 0, 1, 0.05, ''], lead: ['Vorausschauen', 0, 1.5, 0.05, ' m'],
  fishDist: ['Beim Angeln', 2, 20, 0.1, ' m'], fishPitch: ['Neigung', 6, 70, 1, '°'], fishAngle: ['Seitlicher Winkel', -80, 80, 1, '°']
};
export const CAM_PRESETS = [
  ['Standard', {}], ['Ruhig', { lag: 0.75, turn: 0.35, lead: 0.7, dist: 6.4 }], ['Direkt', { lag: 0.12, turn: 0.85, lead: 0.1 }],
  ['Nah dran', { dist: 3.9, pitch: 13, height: 1.45, side: 0.6, fishDist: 5, fishPitch: 26 }], ['Weit', { dist: 9, pitch: 26, fov: 48, side: 0, fishDist: 9, fishPitch: 38 }], ['Kino', { dist: 6.6, pitch: 9, fov: 40, height: 1.15, side: 0.9, lag: 0.7, turn: 0.4, fishAngle: 38, fishPitch: 20 }]
].map(([n, o]) => [n, { ...CAM_DEFAULT, ...o }]);
export function normalizeCam(c) { const o = { ...CAM_DEFAULT }; if (c) for (const k in CAM_FIELDS) { const v = +c[k]; if (Number.isFinite(v) && c[k] !== null) o[k] = Math.min(CAM_FIELDS[k][2], Math.max(CAM_FIELDS[k][1], v)); } return o; }

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/* Eigene Anpassung des Spielers (Wischen und Zoomen): kommt auf die Kamera aus dem Editor obendrauf */
export const ADJ_LIMIT = { zoom: [0.45, 2.4], pitch: [-60, 60] };
export function normalizeAdj(a) { const f = o => ({ pitch: clamp(+o?.pitch || 0, ...ADJ_LIMIT.pitch), zoom: clamp(+o?.zoom || 1, ...ADJ_LIMIT.zoom) }); return { walk: f(a?.walk), fish: { ...f(a?.fish), yaw: 0 } }; }

export function gameCamPos(target, c, out) {
  const y = c.yaw * Math.PI / 180, p = c.pitch * Math.PI / 180;
  return out.set(target.x + Math.sin(y) * Math.cos(p) * c.dist, target.y + Math.sin(p) * c.dist, target.z + Math.cos(y) * Math.cos(p) * c.dist);
}
const wrap = d => ((d % 360) + 540) % 360 - 180;

/* Spielfigur mit Bewegung, Kollision und Kamera */
export class Player {
  constructor(world, scene, grad, char) {
    this.world = world; this.scene = scene; this.grad = grad; this.char = normalizeChar(char); this.mesh = makeAngler(grad, this.char); this.mesh.visible = false; scene.add(this.mesh);
    this.view = { yaw: 0, pitch: 17, dist: 6, fov: 52, vYaw: 0 }; this.mode = 'walk'; this.look = 0; this.adj = normalizeAdj(null);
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
  setChar(c) { const old = this.mesh, vis = old.visible; this.char = normalizeChar(c); this.mesh = makeAngler(this.grad, this.char); this.mesh.visible = vis; this.mesh.position.copy(old.position); this.mesh.rotation.copy(old.rotation); this.scene.add(this.mesh); this.scene.remove(old); old.userData.dispose(); }
  canStand(x, z) {
    const w = this.world, r = 0.22;
    return w.walkable(x, z) && w.walkable(x + r, z) && w.walkable(x - r, z) && w.walkable(x, z + r) && w.walkable(x, z - r);
  }
  update(dt, camera, cam) {
    this.t += dt;
    let ix = this.lock ? 0 : this.input.x, iz = this.lock ? 0 : this.input.z; const l = Math.hypot(ix, iz), moving = l > 0.08;
    const yaw = this.view.yaw * Math.PI / 180;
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
    this.updateCam(dt, camera, cam, moving ? this.input.x : 0);
    return this.prompt(this.texts);
  }
  /* Umsehen: dYaw/dPitch in Grad. Seitlich dreht die Kamera nur kurz (sie folgt weiter der Figur), Neigung und Zoom bleiben. */
  orbit(dYaw, dPitch) {
    const fish = this.mode === 'fish', A = fish ? this.adj.fish : this.adj.walk, c = this._cam; if (!c || (!fish && this.mode !== 'walk')) return;
    if (fish) { const y = clamp(A.yaw + dYaw, -110, 110); this.view.yaw += y - A.yaw; A.yaw = y; } else this.look += dYaw;
    const base = fish ? c.fishPitch : c.pitch, np = clamp(base + A.pitch + dPitch, 3, 78) - base; this.view.pitch += np - A.pitch; A.pitch = np;
  }
  zoomBy(f) {
    const fish = this.mode === 'fish', A = fish ? this.adj.fish : this.adj.walk, c = this._cam; if (!c || (!fish && this.mode !== 'walk')) return;
    const base = fish ? c.fishDist : c.dist, z = clamp(A.zoom * f, Math.max(ADJ_LIMIT.zoom[0], 2 / base), Math.min(ADJ_LIMIT.zoom[1], 22 / base)); this.view.dist *= z / A.zoom; A.zoom = z;
  }
  /* Verfolgerkamera. Modi: walk (hinter der Figur), fish (Figur + Pose), show (Fang zeigen), free (Editor: Figur von vorn) */
  updateCam(dt, camera, c, turnIn) {
    this._cam = c; const v = this.view, W = this.world, A = this.adj, snap = this.snapCam, portrait = camera.aspect < 1, D = Math.PI / 180; this.snapCam = false;
    const ease = tau => snap ? 1 : 1 - Math.exp(-dt / Math.max(0.001, tau));
    if (snap) { v.yaw = this.rot / D + 180; v.vYaw = 0; }
    let pitch = clamp(c.pitch + A.walk.pitch, 3, 78), dist = c.dist * A.walk.zoom, fov = c.fov, side = c.side, tau = 0.03 + c.lag * 0.42;
    const f = this.focus.set(this.x, this.y + c.height, this.z);
    if (this.mode === 'show' || this.mode === 'free') {
      const sh = this.mode === 'show'; pitch = sh ? 7 : 9; fov = 42; side = 0; tau = 0.22; dist = portrait ? (sh ? 5.4 : 4.6) : sh ? 5.2 : 4.4; f.y = this.y + (portrait ? (sh ? 0.62 : 0.1) : sh ? 1.32 : 1.05);
      if (this.boat) { dist += 0.6; f.y -= 0.1; } if (!portrait) side = sh ? 1.05 : this.freeSide ?? -0.9;
      if (this.mode === 'free') { const want = this.rot / D + (this.freeYaw || 0); v.yaw += wrap(want - v.yaw) * ease(0.18); } v.vYaw = 0;
    } else if (this.mode === 'fish') {
      const want = this.rot / D + 180 + c.fishAngle + A.fish.yaw; v.yaw += wrap(want - v.yaw) * ease(0.55); v.vYaw = 0;
      pitch = clamp(c.fishPitch + A.fish.pitch, 3, 78); dist = c.fishDist; side = 0; tau = 0.35;
      if (this.camFocus) {
        const sep = Math.hypot(this.camFocus.x - this.x, this.camFocus.z - this.z), need = sep * 0.95 / (2 * Math.tan(fov * D / 2) * Math.min(1, camera.aspect * 1.25));
        dist = Math.max(dist, Math.min(16, need + 1.5)); f.lerp(this.camFocus, portrait ? 0.42 : 0.4); f.y = this.y + 0.6;
      }
      dist *= A.fish.zoom;
    } else {
      A.fish.yaw = 0;
      // Mitdrehen: nur so stark, wie seitlich gelaufen wird. Geradeaus und rückwärts bleibt der Blick ruhig.
      const k = Math.min(1, this.speed / 2.4), d = wrap(this.rot / D + 180 - v.yaw);
      let rate = this.speed > 0.25 ? -Math.sin(-d * D) * c.turn * 150 * k * (this.boat ? 0.7 : 1) : 0;
      if (this.look) { v.yaw += this.look; this.look = 0; rate = 0; this.manual = 0.8; } this.manual = Math.max(0, (this.manual || 0) - dt); if (this.manual > 0) rate = 0;
      v.vYaw += (rate - v.vYaw) * ease(0.08 + c.lag * 0.35); v.yaw += v.vYaw * dt;
      const ld = c.lead * k; f.x += Math.sin(this.rot) * ld; f.z += Math.cos(this.rot) * ld;
      if (this.speed > 3.4) { dist += 0.5; fov += 3; }
    }
    v.yaw = ((v.yaw % 360) + 360) % 360;
    if (portrait) fov += 9;
    v.pitch += (pitch - v.pitch) * ease(0.3); v.dist += (dist - v.dist) * ease(this.mode === 'walk' ? 0.35 : 0.4); v.fov += (fov - v.fov) * ease(0.35); v.side = (v.side || 0) + (side - (v.side || 0)) * ease(0.35);
    this.camT.x += (f.x - this.camT.x) * ease(tau); this.camT.z += (f.z - this.camT.z) * ease(tau); this.camT.y += (f.y - this.camT.y) * ease(Math.max(0.18, tau));
    const y = v.yaw * D, tx = this.camT.x + Math.cos(y) * v.side, tz = this.camT.z - Math.sin(y) * v.side; this.lookAt = this.lookAt || new THREE.Vector3(); this.lookAt.set(tx, this.camT.y, tz);
    gameCamPos(this.lookAt, v, camera.position);
    const gh = Math.max(W.heightAt(camera.position.x, camera.position.z) || 0, WATER_Y) + 0.55; if (camera.position.y < gh) camera.position.y = gh;
    camera.lookAt(this.lookAt);
    if (Math.abs(camera.fov - v.fov) > 0.02) { camera.fov = v.fov; camera.updateProjectionMatrix(); }
  }
  animate(dt) {
    const u = this.mesh.userData, s = Math.min(1, this.speed / 4.6), sw = Math.sin(this.walk), amp = this.speed > 0.05 ? 0.35 + s * 0.45 : 0;
    this.mesh.position.set(this.x, this.y, this.z); this.mesh.rotation.y = this.rot;
    u.legL.rotation.x = sw * amp; u.legR.rotation.x = -sw * amp;
    const sg = sw >= 0 ? 1 : -1; if (amp && this.onStep && sg !== this._sg) this.onStep(this.surface()); this._sg = sg;
    u.legL.userData.knee.rotation.x = Math.max(0, -Math.cos(this.walk)) * amp * 1.2; u.legR.userData.knee.rotation.x = Math.max(0, Math.cos(this.walk)) * amp * 1.2;
    u.armL.rotation.x = -sw * amp * 0.8; u.armR.rotation.x = sw * amp * 0.3 - 0.15;
    u.armL.userData.elbow.rotation.x = -0.3 - s * 0.5; u.armR.userData.elbow.rotation.x = -0.6;
    u.body.position.y = u.bodyY + (amp ? Math.abs(Math.cos(this.walk)) * 0.05 * (0.6 + s) : Math.sin(this.t * 2) * 0.006);
    if (this.boat) { // sitzen und rudern
      u.body.position.y = 0.36; u.legL.rotation.x = u.legR.rotation.x = -1.35; u.legL.userData.knee.rotation.x = u.legR.userData.knee.rotation.x = 1.3;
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
      if (p.hold != null) { // Fang hochhalten: beide Arme nach oben, kleiner Freudenhüpfer
        u.armL.rotation.x = u.armR.rotation.x = -3 * p.hold; u.armL.rotation.z = -0.3 * p.hold; u.armR.rotation.z = 0.3 * p.hold; u.armL.scale.y = u.armR.scale.y = 1 + 0.45 * p.hold; u.armL.userData.elbow.rotation.x = u.armR.userData.elbow.rotation.x = -0.25;
        u.torso.rotation.x = -0.06; u.head.rotation.x = -0.1; u.head.rotation.z = Math.sin(this.t * 3) * 0.06; u.body.position.y += Math.abs(Math.sin(this.t * 7)) * 0.07 * (p.cheer || 0);
      } else { u.armR.rotation.z = 0; u.armL.scale.y = u.armR.scale.y = 1; }
      u.rod.visible = p.hold == null;
    } else { u.rod.visible = true; u.armL.scale.y = u.armR.scale.y = 1; u.armR.rotation.z = 0; u.head.rotation.z = 0; u.rod.rotation.x = 1.15; u.rod.rotation.z = 0; u.armL.rotation.z = 0; }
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
  rodTip(out) { const pole = this.mesh.userData.pole; this.mesh.updateMatrixWorld(true); return pole.localToWorld(out.set(0, 0.95, 0)); }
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

/* Kamera-Regler (HTML) */
const CF = (k, c) => { const [n, a, b, s, u] = CAM_FIELDS[k]; return `<div class="cr"><label for="cf_${k}">${n}</label><input type="range" id="cf_${k}" data-cf="${k}" min="${a}" max="${b}" step="${s}" value="${c[k]}"><output id="cf_${k}O">${fmtCam(k, c[k])}</output></div>`; };
const fmtCam = (k, v) => k === 'lag' || k === 'turn' ? Math.round(v * 100) + ' %' : (+v).toLocaleString('de-DE', { maximumFractionDigits: 2 }) + CAM_FIELDS[k][4];
export function cameraPanelHTML(c) {
  return `<div class="cp-chips">${CAM_PRESETS.map((p, i) => `<button data-cp="${i}">${p[0]}</button>`).join('')}</div>
    <div class="cp-h">Entfernung</div><div class="cp-zoom"><button data-cz="0.88">＋ Näher dran</button><button data-cz="1.136">－ Weiter weg</button></div>${['dist', 'fishDist'].map(k => CF(k, c)).join('')}
    <div class="cp-h">Verfolgung</div>${['lag', 'turn', 'lead'].map(k => CF(k, c)).join('')}
    <div class="cp-h">Bildausschnitt</div>${['pitch', 'height', 'side', 'fov'].map(k => CF(k, c)).join('')}
    <div class="cp-h">Beim Angeln</div>${['fishPitch', 'fishAngle'].map(k => CF(k, c)).join('')}`;
}
export function bindCameraPanel(root, getCam, onChange) {
  const sync = () => { const c = getCam(); for (const k in CAM_FIELDS) { const el = root.querySelector('#cf_' + k); if (el) { el.value = c[k]; root.querySelector('#cf_' + k + 'O').textContent = fmtCam(k, c[k]); } } };
  root.addEventListener('input', e => { const k = e.target.dataset.cf; if (!k) return; getCam()[k] = +e.target.value; root.querySelector('#cf_' + k + 'O').textContent = fmtCam(k, e.target.value); onChange(k); });
  root.addEventListener('click', e => { const z = e.target.closest('[data-cz]'); if (z) { const c = getCam(); for (const k of ['dist', 'fishDist']) c[k] = Math.round(clamp(c[k] * +z.dataset.cz, CAM_FIELDS[k][1], CAM_FIELDS[k][2]) * 10) / 10; sync(); onChange('dist'); return; }
    const b = e.target.closest('[data-cp]'); if (!b) return; Object.assign(getCam(), CAM_PRESETS[+b.dataset.cp][1]); sync(); onChange(''); });
  return sync;
}
