// Angelspiel – Angel-Ablauf in 3D: Auswerfen, Warten, Biss, Drill, Fang
import * as THREE from 'three';
import { DECO, WATER_Y } from './world.js';
import { RODS, BAITS, FISH_BY_ID, biteDelay, pickFish, newFight, fightStep } from './fishdata.js';

const V = () => new THREE.Vector3();

export class Fishing {
  constructor(world, scene, player, emit) {
    this.world = world; this.scene = scene; this.player = player; this.emit = emit || (() => {});
    this.state = 'off'; this.rod = RODS[0]; this.bait = BAITS[0];
    this.input = { hold: false, steer: 0 };
    this.getEnv = () => ({}); this.canCast = () => true; this.flow = { x: 0, z: 0 };
    // Pose / Schwimmer
    const bob = new THREE.Group(), M = c => new THREE.MeshBasicMaterial({ color: c });
    const top = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.13, 6), M('#ff4a2e')); top.position.y = 0.09;
    const mid = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 4), M('#ffffff')); mid.position.y = 0.01;
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 3), M('#ffdd55')); ant.position.y = 0.2;
    bob.add(top, mid, ant); bob.scale.setScalar(1.5); bob.visible = false; scene.add(bob); this.bob = bob;
    // Schnur
    this.lineN = 24;
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.lineN * 3), 3));
    this.line = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: '#efeee6', transparent: true, opacity: 0.85 }));
    this.line.frustumCulled = false; this.line.visible = false; scene.add(this.line);
    // Spritzer-Ringe
    this.rings = [];
    for (let i = 0; i < 8; i++) {
      const r = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 20), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }));
      r.rotation.x = -Math.PI / 2; r.visible = false; scene.add(r); this.rings.push({ m: r, t: 1, s: 1 });
    }
    // Fischschatten
    this.shadow = new THREE.Mesh(new THREE.CircleGeometry(0.5, 12), new THREE.MeshBasicMaterial({ color: '#0b1a22', transparent: true, opacity: 0.45, depthWrite: false }));
    this.shadow.rotation.x = -Math.PI / 2; this.shadow.visible = false; scene.add(this.shadow);
    // Eisloch
    const hole = new THREE.Group(), hm = new THREE.Mesh(new THREE.CircleGeometry(0.28, 10), new THREE.MeshBasicMaterial({ color: '#0d2430' })), rim = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.4, 10), new THREE.MeshBasicMaterial({ color: '#f4f8fb' }));
    hm.rotation.x = rim.rotation.x = -Math.PI / 2; hm.position.y = 0.055; rim.position.y = 0.05; hole.add(hm, rim); hole.visible = false; scene.add(hole); this.hole = hole; this.ice = false;
    this.tip = V(); this.bobPos = V(); this.from = V(); this.to = V(); this.dir = V(); this.tmp = V(); this.tmp2 = V();
  }

  /* ---------- Steuerung von außen ---------- */
  start() {
    const p = this.player; if (this.state !== 'off') return;
    p.lock = true; this.dir.set(Math.sin(p.rot), 0, Math.cos(p.rot));
    this.ice = p.context === 'ice';
    if (this.ice) { this.hole.position.set(p.x + this.dir.x * 0.95, 0, p.z + this.dir.z * 0.95); this.hole.visible = true; this.emit('drill'); }
    this.setState('ready'); this.power = 0; this.charging = false;
  }
  stop() {
    if (this.state === 'off') return;
    this.player.lock = false; this.player.pose = null; this.player.camFocus = null;
    this.bob.visible = this.line.visible = this.shadow.visible = false; this.hole.visible = false; this.ice = false; this.setState('off');
  }
  setState(s) { this.state = s; this.t = 0; this.emit('state', s); }
  // Hauptknopf gedrückt / losgelassen (Leertaste, Touch-Knopf)
  press() {
    this.input.hold = true;
    if (this.state === 'ready' && this.ice) { if (this.canCast()) this.dropIce(); }
    else if (this.state === 'ready') { this.charging = true; this.power = 0; this.powerDir = 1; }
    else if (this.state === 'wait') this.retrieve('');
    else if (this.state === 'bite') this.strike();
  }
  release() {
    this.input.hold = false;
    if (this.state === 'ready' && this.charging) { this.charging = false; if (this.canCast()) this.cast(); }
  }
  continueAfterCatch() { if (this.state === 'landed') { this.bob.visible = this.line.visible = false; this.setState('ready'); } }

  /* ---------- Ablauf ---------- */
  cast() {
    const p = this.player, w = this.world;
    this.castDist = 2 + this.power * (this.rod.range - 2);
    const side = (Math.random() - 0.5) * 0.5;
    this.to.copy(this.dir).multiplyScalar(this.castDist).add(this.tmp.set(p.x, 0, p.z)).add(this.tmp2.set(this.dir.z * side, 0, -this.dir.x * side));
    this.onWater = w.isWaterPoint(this.to.x, this.to.z);
    this.to.y = this.onWater ? WATER_Y : w.heightAt(this.to.x, this.to.z) + 0.05;
    this.setState('casting'); this.flight = 0.35 + this.castDist * 0.045; this.emit('cast', this.power);
  }
  dropIce() { // Eisangeln: Pose senkrecht ins Loch lassen
    this.to.set(this.hole.position.x, WATER_Y, this.hole.position.z); this.castDist = 6; this.onWater = true;
    this.bob.visible = this.line.visible = true; this.bobPos.copy(this.to); this.splash(this.to, 0.3); this.emit('land');
    this.ctx = this.context(); this.biteT = biteDelay(this.ctx) * 1.2; this.nibbles = [this.biteT - 1.2 - Math.random()].filter(x => x > 1);
    this.setState('wait');
  }
  retrieve(msg) { if (msg) this.emit('msg', msg); this.from.copy(this.bobPos); this.setState('retrieve'); this.shadow.visible = false; }
  strike() {
    this.fight = newFight(this.fish, this.castDist);
    this.fightBase = this.dir.clone(); this.setState('fight'); this.splash(this.bobPos, 1.2);
    this.emit('fightStart', this.fish);
  }
  context() {
    const w = this.world, m = w.map, cx = Math.floor(this.to.x), cz = Math.floor(this.to.z);
    const depth = cx >= 0 && cz >= 0 && cx < m.w && cz < m.h ? Math.max(1, w.dist[cz * m.w + cx] || 1) : 1;
    let nearReeds = false;
    for (let dz = -2; dz <= 2 && !nearReeds; dz++) for (let dx = -2; dx <= 2; dx++) if (w.decoAt(cx + dx, cz + dz) & DECO.REEDS) { nearReeds = true; break; }
    const env = this.getEnv() || {};
    return { bait: this.bait.id, waterType: m.waterType || 'pond', depth: Math.min(6, Math.round(depth)), nearReeds, light: env.light || m.light, phase: env.phase, season: env.season, weather: env.weather, current: (m.waterType === 'river'), iced: !!env.iced || this.ice };
  }
  splash(pos, size = 1) {
    const r = this.rings.find(x => x.t >= 1) || this.rings[0];
    r.t = 0; r.s = size; r.m.position.set(pos.x, WATER_Y + 0.02, pos.z); r.m.visible = true;
  }

  /* ---------- Bild für Bild ---------- */
  update(dt) {
    const p = this.player;
    for (const r of this.rings) if (r.t < 1) { r.t = Math.min(1, r.t + dt * 1.6); const k = 0.15 + r.t * 0.6 * r.s; r.m.scale.set(k, k, k); r.m.material.opacity = (1 - r.t) * 0.8; if (r.t >= 1) r.m.visible = false; }
    if (this.state === 'off') return null;
    this.t += dt;
    const S = this.state, hud = { state: S };
    // Haltung der Figur: Gesamtwinkel der Rute (0 = senkrecht, + = nach vorn)
    let rodAng = 0.95, rodZ = 0, arm = -0.95;
    if (S === 'ready') { if (this.charging) { this.power += this.powerDir * dt / 1.1; if (this.power >= 1) { this.power = 1; this.powerDir = -1; } if (this.power <= 0) { this.power = 0; this.powerDir = 1; } rodAng = 0.5 - this.power * 0.9; arm = -1.4; } hud.power = this.charging ? this.power : null; hud.range = this.rod.range; }
    if (S === 'casting') {
      const k = Math.min(1, this.t / 0.18); rodAng = -0.4 + k * 1.5; arm = -1.4 + k * 0.6;
      const ft = Math.max(0, this.t - 0.12) / this.flight;
      if (this.t > 0.12) {
        if (!this.bob.visible) { p.rodTip(this.from); this.bob.visible = this.line.visible = true; }
        const tt = Math.min(1, ft);
        this.bobPos.lerpVectors(this.from, this.to, tt); this.bobPos.y += Math.sin(tt * Math.PI) * (1.2 + this.castDist * 0.25);
        if (tt >= 1) {
          if (this.onWater) {
            this.splash(this.to, 0.8); this.emit('land'); const ctx = this.context(); this.ctx = ctx;
            this.biteT = biteDelay(ctx); this.nibbles = [this.biteT - 1.1 - Math.random(), this.biteT - 0.5 - Math.random() * 0.3].filter(x => x > 1);
            this.setState('wait');
          } else this.retrieve('Daneben, der Köder liegt an Land.');
        }
      } else p.rodTip(this.bobPos);
    }
    if (S === 'wait' && !this.ice && (this.flow.x || this.flow.z)) { // Strömung: die Pose treibt ab
      this.to.x += this.flow.x * dt * 0.55; this.to.z += this.flow.z * dt * 0.55;
      if (!this.world.isWaterPoint(this.to.x, this.to.z) || Math.hypot(this.to.x - p.x, this.to.z - p.z) > this.rod.range + 4) { this.bobPos.copy(this.to); this.retrieve('Die Pose ist abgetrieben. Wirf neu aus.'); }
    }
    if (this.state === 'wait') {
      this.bobPos.copy(this.to); this.bobPos.y = (this.ice ? 0.06 : WATER_Y) + Math.sin(this.t * 2.2) * 0.015;
      for (let i = this.nibbles.length - 1; i >= 0; i--) if (this.t > this.nibbles[i]) { const d = this.t - this.nibbles[i]; if (d < 0.35) this.bobPos.y -= Math.sin(d / 0.35 * Math.PI) * 0.07; else { this.splash(this.bobPos, 0.35); this.emit('nibble'); this.nibbles.splice(i, 1); } }
      if (this.t > this.biteT) {
        this.fish = pickFish(this.ctx);
        if (this.fish) { this.window = 0.85 + (1 - Math.min(1, this.fish.power)) * 0.35; this.setState('bite'); this.splash(this.bobPos, 0.9); this.emit('bite'); }
      }
      if (!isFinite(this.biteT) && this.t > 18 && !this.hinted) { this.hinted = true; this.emit('msg', 'Hier beißt mit ' + this.bait.name + ' nichts. Probier einen anderen Köder.'); }
      hud.wait = this.t;
    } else this.hinted = false;
    if (S === 'bite') {
      this.bobPos.copy(this.to); this.bobPos.y = WATER_Y - 0.13 - Math.sin(this.t * 18) * 0.03;
      rodAng = 0.95 + Math.sin(this.t * 30) * 0.03;
      if (this.t > this.window) { this.fish = null; this.retrieve('Zu spät, der Fisch hat den Köder geklaut.'); }
    }
    if (S === 'fight') {
      const f = this.fight, res = fightStep(f, { reel: this.input.hold ? 1 : 0, steer: this.input.steer }, this.rod, dt);
      const ca = Math.cos(f.angle), sa = Math.sin(f.angle);
      this.tmp.set(this.dir.x * ca + this.dir.z * sa, 0, -this.dir.x * sa + this.dir.z * ca);
      if (this.ice) { f.angle = 0; this.bobPos.set(this.hole.position.x, 0.02 + Math.sin(this.t * 12) * 0.02, this.hole.position.z); }
      else this.bobPos.set(p.x + this.tmp.x * f.dist, WATER_Y - 0.06, p.z + this.tmp.z * f.dist);
      if (!this.ice && !this.world.isWaterPoint(this.bobPos.x, this.bobPos.z) && f.dist > 2) { f.angle *= 0.9; }
      if (f.pull && Math.random() < dt * 3) { this.splash(this.bobPos, 0.5 + this.fish.size * 0.6); this.emit('splash', 0.4 + this.fish.size * 0.4); }
      const len = FISH_BY_ID[this.fish.id].len, lm = (len[0] + (len[1] - len[0]) * this.fish.size) / 100;
      this.shadow.visible = !this.ice; this.shadow.position.set(this.bobPos.x + this.tmp.x * lm * 0.5, WATER_Y - 0.08, this.bobPos.z + this.tmp.z * lm * 0.5);
      this.shadow.scale.set(lm * 0.35, lm * 1.1, 1); this.shadow.rotation.z = Math.atan2(this.tmp.x, this.tmp.z) + f.pull * 0.6 + Math.sin(this.t * 9) * 0.15;
      rodAng = 0.95 - f.tension * 0.55; rodZ = -f.pull * 0.3 * Math.min(1, f.tension + 0.3); arm = -0.95 + f.tension * 0.25;
      hud.tension = f.tension; hud.stamina = f.stamina; hud.dist = f.dist; hud.pull = f.pull; hud.danger = f.snapT > 0.05;
      if (res === 'caught') { this.shadow.visible = false; this.setState('landed'); this.emit('caught', this.fish); }
      else if (res) {
        const msg = { snap: 'Die Schnur ist gerissen! Weniger kurbeln, wenn die Spannung rot wird.', slack: 'Die Schnur war zu locker, der Fisch hat sich losgeschüttelt.', runout: 'Der Fisch ist zu weit weggezogen. Öfter kurbeln!' }[res];
        this.emit('lost', res); if (res === 'snap') { this.bob.visible = false; this.shadow.visible = false; this.emit('msg', msg); this.setState('snapped'); } else this.retrieve(msg);
      }
    }
    if (S === 'snapped') { this.line.visible = this.t < 0.15; if (this.t > 0.8) this.setState('ready'); }
    if (S === 'retrieve') {
      p.rodTip(this.tip); const k = Math.min(1, this.t / 0.6);
      this.bobPos.lerpVectors(this.from, this.tip, k); this.bobPos.y += Math.sin(k * Math.PI) * 0.4;
      if (k >= 1) { this.bob.visible = this.line.visible = false; this.setState('ready'); }
    }
    if (S === 'landed') { p.rodTip(this.tip); this.bobPos.copy(this.tip); this.bobPos.y -= 0.6; rodAng = 0.2; arm = -1.2; }
    // Figur
    if (this.ice && S !== 'landed') { rodAng = 1.25 + (S === 'fight' ? this.fight.tension * 0.2 : 0); rodZ = 0; }
    p.pose = { arm, elbow: -0.35, rod: rodAng - arm + 0.35, rodZ, lean: S === 'fight' ? -0.08 : 0.05 };
    p.camFocus = (S === 'wait' || S === 'bite' || S === 'fight') ? this.bobPos : null;
    // Schwimmer & Schnur
    if (this.bob.visible) { this.bob.position.copy(this.bobPos); this.bob.rotation.z = S === 'bite' ? Math.sin(this.t * 20) * 0.3 : 0; }
    if (this.line.visible) {
      p.rodTip(this.tip);
      const a = this.line.geometry.attributes.position.array, n = this.lineN, d = this.tip.distanceTo(this.bobPos);
      const slack = S === 'fight' ? (1 - Math.min(1, this.fight.tension * 1.4)) * 0.12 : S === 'casting' ? 0.02 : 0.1;
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1);
        a[i * 3] = this.tip.x + (this.bobPos.x - this.tip.x) * u;
        a[i * 3 + 1] = this.tip.y + (this.bobPos.y - this.tip.y) * u - Math.sin(u * Math.PI) * d * slack;
        a[i * 3 + 2] = this.tip.z + (this.bobPos.z - this.tip.z) * u;
      }
      this.line.geometry.attributes.position.needsUpdate = true;
    }
    return hud;
  }
}
