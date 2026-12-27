// Angelspiel – Spielfigur und Spielkamera (gemeinsam für Editor-Testlauf und Spielseite)
import * as THREE from 'three';
import { DOCK_Y, WATER_Y, OBJECTS } from './world.js';

import { makeAngler, normalizeChar, LEG, charFill } from './character.js';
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

const STEP = { cooler: 0.4, crate: 0.42, woodpile: 0.4, bench: 0.42, barrel: 0.55, chair: 0.4, campfire: 0.25, log: 0.35, stump: 0.4, bucket: 0.25, tackle: 0.22, lantern: 0.25 }; // Höhe beim Darübersteigen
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
    this.world = world; this.scene = scene; this.grad = grad; this.char = normalizeChar(char); this.skin = null; this.mesh = makeAngler(grad, this.char); this.mesh.visible = false; scene.add(this.mesh);
    this.view = { yaw: 0, pitch: 17, dist: 6, fov: 52, vYaw: 0 }; this.mode = 'walk'; this.look = 0; this.adj = normalizeAdj(null);
    this.x = 0; this.z = 0; this.y = 0; this.rot = 0; this.walk = 0; this.speed = 0; this.t = 0;
    this.vx = 0; this.vz = 0; this.phase = 0; this.gait = 0; this.wade = 0; this.ghost = 0; this.stuck = 0; this.hop = 0; this.J = null; this.input = { x: 0, z: 0, run: false }; this.lock = false; this.pose = null; this.camFocus = null; this.context = '';
    // Wellenringe um die Beine beim Waten
    this.ripG = new THREE.RingGeometry(0.86, 1, 22); this.ripG.rotateX(-Math.PI / 2); this.ripples = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(this.ripG, new THREE.MeshBasicMaterial({ color: '#dff4f2', transparent: true, depthWrite: false, opacity: 0 })); m.renderOrder = 4; m.visible = false; scene.add(m); return { m, t: 1, s: 1 }; }); this.ripT = 0;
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
    this.vx = this.vz = this.speed = this.ghost = this.hop = 0; this.x = sx; this.z = sz; this.y = w.heightAt(sx, sz); this.rot = tent ? (tent.r || 0) : 0;
    this.mesh.visible = true; this.camT.set(this.x, this.y + 0.8, this.z); this.snapCam = true;
  }
  hide() { this.mesh.visible = false; }
  setChar(c) { const old = this.mesh, vis = old.visible; this.char = normalizeChar(c); this.mesh = makeAngler(this.grad, this.char, this.skin); this.mesh.visible = vis; this.mesh.position.copy(old.position); this.mesh.rotation.copy(old.rotation); this.scene.add(this.mesh); this.scene.remove(old); old.userData.dispose(); }
  canStand(x, z) {
    const w = this.world, r = 0.22;
    return w.walkable(x, z) && w.walkable(x + r, z) && w.walkable(x - r, z) && w.walkable(x, z + r) && w.walkable(x, z - r);
  }
  /* Untergrund begehbar? Vom Steg fällt man nicht ins Wasser, und aus dem Wasser läuft man nicht unter den Steg */
  ground(x, z) {
    const w = this.world, r = 0.17; if (!(w.tileOK(x, z) && w.tileOK(x + r, z) && w.tileOK(x - r, z) && w.tileOK(x, z + r) && w.tileOK(x, z - r))) { const X = this.x, Z = this.z; if (!w.tileOK(x, z) || (w.tileOK(X + r, Z) && w.tileOK(X - r, Z) && w.tileOK(X, Z + r) && w.tileOK(X, Z - r))) return false; } // eingeklemmt: Mitte frei reicht, um wieder herauszukommen
    const a = w.onDock(this.x, this.z), b = w.onDock(x, z); if (a === b) return true;
    return !w.isWaterPoint(a ? x : this.x, a ? z : this.z);
  }
  // Gegenstände in der Nähe als Kreise. Camp-Sachen zählen kleiner als ihr Umriss, damit überall ein Weg bleibt.
  circles() {
    const out = []; for (const o of this.world.map.objects) {
      const r0 = OBJECTS[o.t].radius * (o.s || 1); if (!r0) continue; const dx = o.x - this.x, dz = o.z - this.z; if (dx * dx + dz * dz > 9) continue;
      const hard = o.t === 'tent' || o.t === 'oak' || o.t === 'pine' || o.t === 'rock' || !!OBJECTS[o.t].hard; if (this.ghost > 0 && !hard) continue;
      out.push({ o, hard, R: r0 * (hard ? 0.88 : 0.72) + 0.17 });
    } return out;
  }
  /* Laufen mit automatischem Ausweichen: kurz vor einem Gegenstand dreht die Laufrichtung sanft zur Seite, die Figur gleitet daran vorbei */
  walkMove(dt, wx, wz, speed) {
    const C = this.circles(); this.ghost = Math.max(0, this.ghost - dt);
    if (speed > 0.05) {
      let best = null; for (const c of C) {
        const dx = c.o.x - this.x, dz = c.o.z - this.z, d = Math.hypot(dx, dz) || 0.001, look = c.R + 0.75; if (d > look || dx * wx + dz * wz <= 0) continue;
        const lat = (wx * dz - wz * dx), miss = Math.abs(lat); if (miss >= c.R) continue; const k = d - c.R; if (!best || k < best.k) best = { c, dx, dz, d, lat, k, look };
      }
      if (best) {
        const b = best, A = this.avoid; let side; // side +1: links vorbei, -1: rechts
        if (A && A.o === b.c.o && A.t > 0) side = A.side;
        else {
          side = b.lat > 0 ? 1 : -1; const free = s => { const nx = -b.dz / b.d * s, nz = b.dx / b.d * s, q = b.c.R + 0.25, x = b.c.o.x - nx * q, z = b.c.o.z - nz * q; return this.ground(x, z) && !C.some(c => c !== b.c && Math.hypot(c.o.x - x, c.o.z - z) < c.R); };
          if (Math.abs(b.lat) < b.c.R * 0.7 && !free(side) && free(-side)) side = -side;
        }
        this.avoid = { o: b.c.o, side, t: 0.6 };
        const th = Math.asin(Math.min(1, b.c.R * 1.04 / b.d)) * side, cd = b.dx / b.d, sd = b.dz / b.d, c0 = Math.cos(th), s0 = Math.sin(th), tx = cd * c0 + sd * s0, tz = -cd * s0 + sd * c0, w = clamp((b.look - b.d) / 0.55, 0, 1);
        wx += (tx - wx) * w; wz += (tz - wz) * w; const l = Math.hypot(wx, wz) || 1; wx /= l; wz /= l;
      } else if (this.avoid) this.avoid.t -= dt;
    }
    // Geschwindigkeit als Vektor glätten: weiches Anlaufen, Bögen statt Haken, weiches Auslaufen
    const k = 1 - Math.exp(-dt * (speed > 0.05 ? 7.5 : 9)); this.vx += (wx * speed - this.vx) * k; this.vz += (wz * speed - this.vz) * k;
    const sp = Math.hypot(this.vx, this.vz); if (sp < 0.02) { this.vx = this.vz = 0; this.stuck = 0; return 0; }
    const x0 = this.x, z0 = this.z, sx = this.vx * dt, sz = this.vz * dt;
    if (this.ground(x0 + sx, z0 + sz)) { this.x += sx; this.z += sz; }
    else { // am Rand entlang gleiten: den kleinsten freien Winkel suchen
      for (const a of [0.45, -0.45, 0.9, -0.9, 1.3, -1.3]) { const c = Math.cos(a), s = Math.sin(a), nx = x0 + (sx * c + sz * s) * c, nz = z0 + (-sx * s + sz * c) * c; if (this.ground(nx, nz)) { this.x = nx; this.z = nz; break; } }
    }
    for (let n = 0; n < 2; n++) for (const c of C) { // nie im Gegenstand stehen
      const dx = this.x - c.o.x, dz = this.z - c.o.z, d = Math.hypot(dx, dz) || 0.001; if (d >= c.R) continue; const q = Math.min(c.R - d, 2.5 * dt + 0.004), nx = this.x + dx / d * q, nz = this.z + dz / d * q; if (this.ground(nx, nz)) { this.x = nx; this.z = nz; }
    }
    const real = Math.hypot(this.x - x0, this.z - z0) / dt;
    // kommt nicht voran, obwohl nur Camp-Sachen im Weg stehen: einfach darüber steigen
    if (speed > 0.5 && real < speed * 0.3 && C.some(c => !c.hard && Math.hypot(c.o.x - this.x, c.o.z - this.z) < c.R + 0.3)) { this.stuck += dt; if (this.stuck > 0.28) { this.ghost = 0.9; this.stuck = 0; } } else this.stuck = Math.max(0, this.stuck - dt * 2);
    return Math.min(sp, real + 0.4);
  }
  // Bergauf wird es langsamer
  uphill(D) { const w = this.world; if (w.onDock(this.x, this.z)) return 1; const s = (w.heightAt(this.x + D[0] * 0.5, this.z + D[1] * 0.5) - w.heightAt(this.x, this.z)) / 0.5; return 1 - clamp(s * 0.55, -0.08, 0.5); }
  // Höhe beim Übersteigen eines Gegenstands
  stepOver() {
    if (this.ghost <= 0) return 0; let h = 0; for (const o of this.world.map.objects) { const r = OBJECTS[o.t].radius * (o.s || 1); if (!r || OBJECTS[o.t].hard || OBJECTS[o.t].natural && r > 0.55) continue; const d = Math.hypot(o.x - this.x, o.z - this.z); if (d < r + 0.12) { this.ghost = Math.max(this.ghost, 0.25); h = Math.max(h, (STEP[o.t] ?? 0.3) * (o.s || 1) * clamp((r + 0.12 - d) / 0.2, 0, 1)); } } return h;
  }
  ripple(s) { const r = this.ripples.find(q => q.t >= 1) || this.ripples[0]; r.t = 0; r.s = s; r.m.position.set(this.x, this.world.surfaceAt(this.x, this.z) + 0.022, this.z); r.m.visible = true; }
  update(dt, camera, cam) {
    this.t += dt;
    let ix = this.lock ? 0 : this.input.x, iz = this.lock ? 0 : this.input.z; const l = Math.hypot(ix, iz), moving = l > 0.08;
    const yaw = this.view.yaw * Math.PI / 180;
    if (moving) { ix /= l; iz /= l; this.dir = [ix * Math.cos(yaw) + iz * Math.sin(yaw), -ix * Math.sin(yaw) + iz * Math.cos(yaw)]; }
    const D = this.dir || [0, 1];
    if (this.boat) {
      const target = moving ? 1.9 * Math.min(1, l) : 0; this.speed += (target - this.speed) * Math.min(1, dt * (moving ? 4 : 3)); this.vx = this.vz = 0; this.wade = 0;
      if (this.speed > 0.02 && this.dir) { const nx = this.x + D[0] * this.speed * dt, nz = this.z + D[1] * this.speed * dt; if (this.boatMove(nx, this.z)) this.x = nx; if (this.boatMove(this.x, nz)) this.z = nz; if (moving) this.rot += Math.atan2(Math.sin(Math.atan2(D[0], D[1]) - this.rot), Math.cos(Math.atan2(D[0], D[1]) - this.rot)) * Math.min(1, dt * 3); }
    } else {
      const dep = this.world.wadeDepth(this.x, this.z); this.wade += (dep - this.wade) * Math.min(1, dt * 8);
      const target = moving ? (this.input.run ? 4.2 : 2.05) * Math.min(1, l) * (1 - 0.55 * clamp(this.wade / 0.5, 0, 1)) * this.uphill(D) : 0;
      const real = this.walkMove(dt, D[0], D[1], target); this.speed += (real - this.speed) * Math.min(1, dt * 12);
      const v = Math.hypot(this.vx, this.vz); if (moving && v > 0.15) { let d = Math.atan2(this.vx, this.vz) - this.rot; d = Math.atan2(Math.sin(d), Math.cos(d)); const q = d * (1 - Math.exp(-dt * 9)); this.rot += q; this.turnV = (this.turnV || 0) + (q / dt - (this.turnV || 0)) * Math.min(1, dt * 6); } else this.turnV = (this.turnV || 0) * Math.max(0, 1 - dt * 6);
    }
    const w = this.world;
    let gy = w.onDock(this.x, this.z) ? DOCK_Y + 0.04 : w.frozen && w.waterAt(Math.floor(this.x), Math.floor(this.z)) ? Math.max(0.04, w.heightAt(this.x, this.z)) : w.heightAt(this.x, this.z);
    if (this.boat) { // Boot schaukelt mit, Figur sitzt darin
      const b = this.boat, bob = Math.sin(this.t * 1.6) * 0.025 + this.world.waveAt(this.x, this.z), g0 = this.world.gale || 0, sw = 1 + g0 * 1.6;
      b.o.x = this.x; b.o.z = this.z; b.o.r = this.rot;
      b.g.position.set(this.x, WATER_Y - 0.08 + bob, this.z); b.g.rotation.set(Math.sin(this.t * 1.3) * 0.03 * sw, this.rot, Math.sin(this.t * 1.1) * 0.04 * sw);
      gy = WATER_Y - 0.22 + bob;
    }
    if (!this.boat) { const h = this.stepOver(); this.hop += (h - this.hop) * Math.min(1, dt * 10); gy += this.hop; }
    this.y += (gy - this.y) * Math.min(1, dt * 14);
    if (this.wade > 0.06 && !this.boat) { this.ripT -= dt * (0.7 + this.speed * 1.5); if (this.ripT <= 0) { this.ripT = 1; this.ripple(0.5 + Math.min(0.5, this.speed * 0.3)); } }
    for (const r of this.ripples) if (r.t < 1) { r.t = Math.min(1, r.t + dt * 0.75); const k = 0.17 + r.t * r.s * 0.75; r.m.scale.set(k, 1, k); r.m.material.opacity = (1 - r.t) * 0.55 * Math.max(0.25, this.world.daylight ?? 1); if (r.t >= 1) r.m.visible = false; }
    this.animate(dt);
    this.updateCam(dt, camera, cam, moving ? this.input.x : 0);
    return this.prompt(this.texts);
  }
  /* Umsehen: dYaw/dPitch in Grad. Beim Laufen ist die Neigung nur vorübergehend (tilt) und geht von selbst zurück,
     die feste Neigung kommt aus den Einstellungen (adj.walk.pitch). Nach dem Umsehen wartet das Mitdrehen kurz. */
  orbit(dYaw, dPitch) {
    const fish = this.mode === 'fish', A = fish ? this.adj.fish : this.adj.walk, c = this._cam; if (!c || (!fish && this.mode !== 'walk')) return;
    if (fish) { const y = clamp(A.yaw + dYaw, -110, 110); this.view.yaw += y - A.yaw; A.yaw = y; }
    else { this.look += dYaw; this.hold(); const b = c.pitch + A.pitch + this.tuneP(), t = this.tilt || 0, n = clamp(b + t + dPitch, 3, 78) - b; this.view.pitch += n - t; this.tilt = n; return; }
    const base = fish ? c.fishPitch : c.pitch, np = clamp(base + A.pitch + dPitch, 3, 78) - base; this.view.pitch += np - A.pitch; A.pitch = np;
  }
  /* Solange der Spieler selbst steuert, dreht nichts von allein. recenter: Kamera zügig hinter die Figur */
  hold() { this.manual = 2.5; this.auto = 0; this.center = 0; }
  recenter() { if (this.mode === 'walk') { this.center = 0.9; this.manual = 0; this.look = 0; } }
  tuneP() { return this.tall ? 5 : 0; }
  zoomBy(f) {
    const fish = this.mode === 'fish', A = fish ? this.adj.fish : this.adj.walk, c = this._cam; if (!c || (!fish && this.mode !== 'walk')) return;
    const base = fish ? c.fishDist : c.dist, z = clamp(A.zoom * f, Math.max(ADJ_LIMIT.zoom[0], 2 / base), Math.min(ADJ_LIMIT.zoom[1], 22 / base)); this.view.dist *= z / A.zoom; A.zoom = z;
  }
  /* Verfolgerkamera. Modi: walk (hinter der Figur), fish (Figur + Pose), show (Fang zeigen), free (Editor: Figur von vorn) */
  updateCam(dt, camera, c, turnIn) {
    const dark = 1 - Math.min(1, this.world.daylight ?? 1), want = dark * (this.mode === 'show' ? 0.85 : this.mode === 'free' ? 0.8 : 0.1);
    this.fill = (this.fill || 0) + (want - (this.fill || 0)) * (this.snapCam ? 1 : 1 - Math.exp(-dt / 0.35)); charFill.value.setRGB(this.fill, this.fill * 0.86, this.fill * 0.68);
    this._cam = c; const v = this.view, W = this.world, A = this.adj, snap = this.snapCam, portrait = this.tall = camera.aspect < 1, D = Math.PI / 180; this.snapCam = false;
    const ease = tau => snap ? 1 : 1 - Math.exp(-dt / Math.max(0.001, tau));
    if (snap) { v.yaw = this.rot / D + 180; v.vYaw = 0; this.tilt = this.center = this.manual = 0; }
    let pitch = clamp(c.pitch + A.walk.pitch + this.tuneP() + (this.tilt || 0), 3, 78), dist = c.dist * A.walk.zoom, fov = c.fov, side = c.side, tau = 0.03 + c.lag * 0.42;
    const f = this.focus.set(this.x, this.y + c.height, this.z);
    if (this.mode === 'show' || this.mode === 'free') {
      const sh = this.mode === 'show'; pitch = sh ? 7 : 9; fov = 42; side = 0; tau = 0.22; dist = portrait ? (sh ? 6.5 : 4.6) : sh ? 5.2 : 4.4; f.y = this.y + (portrait ? (sh ? 0.7 : 0.1) : sh ? 1.32 : 1.05);
      if (this.boat) { dist += 0.6; f.y -= 0.1; } if (!portrait) side = sh ? 1.05 : this.freeSide ?? -0.9; else if (sh) side = -0.52; // hochkant: Figur rechts, links Platz für den Fisch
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
      if (this.look) { v.yaw += this.look; this.look = 0; v.vYaw = 0; this.hold(); }
      // Danach setzt das Mitdrehen sanft wieder ein, und die Neigung geht beim Laufen in die Grundstellung zurück
      this.manual = Math.max(0, (this.manual || 0) - dt); this.auto = this.manual > 0 ? 0 : Math.min(1, (this.auto ?? 1) + dt / 1.5); rate *= this.auto;
      if (this.center > 0) { this.center -= dt; rate = 0; v.vYaw = 0; v.yaw += d * ease(0.13); this.tilt = (this.tilt || 0) * (1 - ease(0.13)); if (Math.abs(d) < 0.5 || this.center <= 0) this.center = this.tilt = 0; }
      else if (this.tilt && this.speed > 0.5) this.tilt *= 1 - ease(1.8) * this.auto;
      if (portrait) { dist *= 1.22; fov += 5; side *= 0.5; } // hochkant ist das Bild seitlich sehr schmal: weiter weg, etwas höher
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
    // Hügel zwischen Kamera und Figur: erst anheben, dann heranholen
    let lift = 0; for (let i = 3; i <= 10; i++) { const k = i / 10, x = tx + (camera.position.x - tx) * k, z = tz + (camera.position.z - tz) * k, need = Math.max(W.heightAt(x, z) || 0, WATER_Y) + 0.3 + k * 0.25 - (this.camT.y + (camera.position.y - this.camT.y) * k); if (need > 0) lift = Math.max(lift, need / k); }
    lift = Math.min(lift, 9); this.lift = (this.lift || 0) + (lift - (this.lift || 0)) * (snap ? 1 : 1 - Math.exp(-dt / (lift > (this.lift || 0) ? 0.12 : 0.6))); camera.position.y += this.lift;
    const gh = Math.max(W.heightAt(camera.position.x, camera.position.z) || 0, WATER_Y) + 0.4; if (camera.position.y < gh) camera.position.y = gh;
    camera.lookAt(this.lookAt);
    if (Math.abs(camera.fov - v.fov) > 0.02) { camera.fov = v.fov; camera.updateProjectionMatrix(); }
  }
  /* Laufzyklus: Jeder Fuß hat eine Bahn (aufsetzen, abrollen, abstoßen, nach vorn schwingen), Hüfte und Knie rechnen sich daraus.
     Alle Gelenke laufen gedämpft auf ihr Ziel zu, dadurch gibt es zwischen Stehen, Gehen, Rennen und Angeln keine Sprünge. */
  animate(dt) {
    const u = this.mesh.userData, v = this.speed, run = clamp((v - 2.4) / 1.6, 0, 1), W = clamp(this.wade / 0.5, 0, 1), sin = Math.sin, cos = Math.cos, TAU = Math.PI * 2;
    this.gait += (clamp(v / 0.9, 0, 1) - this.gait) * (1 - Math.exp(-dt * 8)); const g = this.boat ? 0 : this.gait, amt = Math.min(1, v / 2.1);
    const cyc = 1.36 + run * 0.72 - W * 0.45, p0 = this.phase; if (v > 0.03 && !this.boat) this.phase += v / cyc * dt; const ph = this.phase;
    if (this.onStep && v > 0.3 && !this.boat && Math.floor(ph * 2) !== Math.floor(p0 * 2)) this.onStep(this.surface());
    const T = {}, st = 0.62 - run * 0.16, S = (0.16 + 0.3 * amt + run * 0.24) * g * (1 - W * 0.25), lift = (0.05 + 0.03 * amt + run * 0.12 + W * 0.05) * g, idle = 1 - g, br = sin(this.t * 1.7), sway = sin(this.t * 0.55);
    const bob = -cos(ph * TAU * 2 + run * 1.6) * (0.012 + run * 0.022) * g; let hipY = LEG.hip - 0.004 - 0.028 * g - run * 0.03 - (this.pose ? 0.012 : 0) + bob + br * 0.003 * idle; const stance = this.pose ? 1 : 0;
    const leg = (q, side, name) => {
      q -= Math.floor(q); let z, y = 0, pit;
      if (q < st) { const k = q / st; z = S * (0.5 - k); pit = k < 0.16 ? -0.3 * (1 - k / 0.16) : k > 0.62 ? (k - 0.62) / 0.38 * 0.62 : 0; y = Math.max(0, pit) * 0.085; pit *= g; y *= g; }
      else { const k = (q - st) / (1 - st), e = k * k * (3 - 2 * k); z = S * (-0.5 + e); y = sin(Math.PI * Math.pow(k, 0.85)) * lift + (1 - k) * (1 - k) * 0.05 * g; pit = (0.62 * (1 - e) - 0.3 * e) * g; }
      z += (side * 0.035 * stance + 0.012) * idle; // im Stand ein Fuß leicht vor dem anderen
      const dy = hipY - LEG.ankle - y, D = Math.min(LEG.l1 + LEG.l2 - 0.002, Math.hypot(dy, z)), a = Math.atan2(z, dy), B = Math.acos(clamp((LEG.l1 ** 2 + D * D - LEG.l2 ** 2) / (2 * LEG.l1 * D), -1, 1)), K = Math.PI - Math.acos(clamp((LEG.l1 ** 2 + LEG.l2 ** 2 - D * D) / (2 * LEG.l1 * LEG.l2), -1, 1));
      T[name] = -(a + B); T[name + 'k'] = K; T[name + 'f'] = a + B - K + pit; T[name + 'z'] = side * (0.025 + 0.03 * idle + 0.05 * W);
    };
    leg(ph, 1, 'lL'); leg(ph + 0.5, -1, 'lR');
    const c1 = cos(ph * TAU), s1 = sin(ph * TAU); // c1 = +1: linker Fuß vorn
    T.by = hipY; T.bx = (s1 * 0.012 * g) + sway * 0.009 * idle * (1 - stance); T.brz = s1 * 0.028 * g - sway * 0.018 * idle * (1 - stance); T.bry = -c1 * (0.1 + run * 0.08) * g * amt;
    T.trx = 0.03 + 0.035 * amt * g + run * 0.17 + br * 0.008 * idle + W * 0.05; T.try = c1 * (0.17 + run * 0.13) * g * amt; T.trz = -s1 * 0.022 * g + sway * 0.014 * idle - clamp((this.turnV || 0) * 0.02, -0.1, 0.1) * g;
    T.hrx = -0.02 - run * 0.13 + bob * 0.8 + sin(this.t * 0.37) * 0.03 * idle; T.hry = -T.try * 0.6 - T.bry * 0.6 + clamp((this.turnV || 0) * 0.07, -0.3, 0.3) * g + (sin(this.t * 0.31) * 0.3 + sin(this.t * 0.83) * 0.1) * idle * (1 - stance); T.hrz = 0;
    const sw = 0.4 * amt + run * 0.42; // Arme gegengleich zu den Beinen, der Unterarm schwingt etwas nach
    T.aLx = c1 * sw * g + 0.05 * idle * br - W * 0.5; T.aLz = 0.11 + run * 0.06 + W * 0.42; T.eLx = -0.22 - 0.16 * g - run * 0.95 - Math.max(0, -cos((ph - 0.06) * TAU)) * 0.3 * g; T.aRx = -c1 * sw * 0.42 * g - 0.16 - W * 0.35; T.aRz = -0.1 - W * 0.25; T.eRx = -0.62 - run * 0.35 - Math.max(0, cos((ph - 0.06) * TAU)) * 0.1 * g;
    T.rx = 1.15 + 0.12 * (T.aRx + 0.16) * -1; T.rz = 0; T.sL = T.sR = 1; let hop = 0;
    if (this.boat) { // sitzen und rudern
      T.by = 0.36; T.lL = T.lR = -1.42; T.lLk = T.lRk = 1.2; T.lLf = T.lRf = 0.15; T.lLz = 0.12; T.lRz = -0.12;
      if (!this.pose) { const o = v > 0.05 ? this.t * 3.4 : 0, row = v > 0.05 ? sin(o) : 0; T.aLx = T.aRx = -0.85 + row * 0.5; T.eLx = T.eRx = -0.55 - (v > 0.05 ? cos(o) * 0.35 : 0); T.trx = 0.05 + row * 0.2; T.aLz = 0.2; T.aRz = -0.2; T.hrx = -row * 0.12; }
    }
    if (this.pose) { // Angel-Haltung: Arm nach vorn, Rute schräg nach oben, linke Hand an der Rolle
      const p = this.pose; T.aRx = p.arm; T.aRz = -0.04; T.eRx = p.elbow ?? -0.35; T.rx = p.rod; T.rz = p.rodZ || 0; T.aLx = p.armL ?? -0.86; T.eLx = -0.95; T.aLz = -0.4; T.trx = (p.lean || 0.05) + br * 0.008; T.try = 0.1; T.trz = 0; T.hry = -0.05; T.hrx = 0.04;
      if (p.hold != null) { // Fang zeigen: Rute aufrecht in der rechten Hand, der Fisch hängt daran, linke Faust hoch
        const h = p.hold, c = p.cheer || 0; T.aRx = -0.75 * h; T.aRz = -0.42 * h; T.eRx = -0.95; T.rx = 1.7 + 0.32 * h; T.rz = (this.tall ? 0.6 : 0.72) * h; T.trx = -0.05; T.try = 0; T.trz = 0.03 * h; T.hrx = -0.12; T.hry = -0.2 * h; T.hrz = sin(this.t * 3) * 0.05 * c;
        T.aLx = -0.25 - 2.45 * Math.min(1, c * 1.6) * h; T.aLz = 0.35 + sin(this.t * 9) * 0.12 * c; T.eLx = -1.1 + 0.55 * Math.min(1, c * 1.6); hop = Math.abs(sin(this.t * 7)) * 0.05 * c;
      }
    }
    // gedämpft übernehmen; Beine folgen beim Laufen fast direkt, damit die Füße genau aufsetzen
    const J = this.J && this.Jm === this.mesh ? this.J : null, kl = 1 - Math.exp(-dt * 26), ka = 1 - Math.exp(-dt * (this.pose ? 18 : 13)); this.Jm = this.mesh; this.J = J || {}; for (const k in T) this.J[k] = J ? J[k] + (T[k] - J[k]) * (k[0] === 'l' || k[0] === 'b' ? kl : ka) : T[k]; const q = this.J;
    this.mesh.position.set(this.x, this.y, this.z); this.mesh.rotation.y = this.rot;
    u.body.position.set(q.bx, q.by + hop, 0); u.body.rotation.set(0, q.bry, q.brz); u.torso.rotation.set(q.trx, q.try, q.trz); u.torso.scale.set(1, 1 + br * 0.006 * idle, 1 + br * 0.012 * idle); u.head.rotation.set(q.hrx, q.hry, q.hrz);
    for (const [m, n] of [[u.legL, 'lL'], [u.legR, 'lR']]) { m.rotation.set(q[n], -q.bry, q[n + 'z'] - q.brz); m.userData.knee.rotation.x = q[n + 'k']; m.userData.foot.rotation.x = q[n + 'f']; }
    u.armL.rotation.set(q.aLx, 0, q.aLz); u.armR.rotation.set(q.aRx, 0, q.aRz); u.armL.userData.elbow.rotation.x = q.eLx; u.armR.userData.elbow.rotation.x = q.eRx; u.armL.scale.y = q.sL; u.armR.scale.y = q.sR; u.rod.rotation.set(q.rx, 0, q.rz);
    this.blinkT = (this.blinkT ?? 2) - dt; if (this.blinkT < -0.13) this.blinkT = 2.2 + Math.random() * 3.5; u.blink(this.blinkT < 0);
  }
  surface() {
    const w = this.world; if (w.onDock(this.x, this.z)) return 'wood'; if (w.wadeDepth(this.x, this.z) > 0.04) return 'water';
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
    if (this.atPond && this.atPond(this)) { this._atTent = false; this.context = 'pond'; return texts.pond ?? 'Dein Teich'; }
    this._atTent = !!tent && Math.hypot(tent.x - this.x, tent.z - this.z) < (this._atTent ? 3.7 : 3.3); // etwas Spielraum, damit der Knopf an der Grenze nicht flackert
    if (this._atTent) { this.context = 'tent'; return texts.tent ?? 'Zelt (Home Point)<small>Kühlbox, Fischbuch und Ausrüstung gibt es im Spiel</small>'; }
    const fx = Math.sin(this.rot), fz = Math.cos(this.rot);
    if (this.world.wadeDepth(this.x, this.z) > 0.12) { this.context = 'fish'; return texts.fish ?? 'Angelplatz<small>Auswerfen kannst du im Spiel</small>'; }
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
