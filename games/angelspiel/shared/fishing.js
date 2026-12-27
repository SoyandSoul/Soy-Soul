// Angelspiel – Angel-Ablauf in 3D: Auswerfen, Warten, Biss, Drill, Fang
import * as THREE from 'three';
import { DECO, WATER_Y } from './world.js';
import { VARIANTS, paintVariant, pickKind } from './variants.js';
import { RODS, BAITS, biteDelay, pickFish, makeFish, drawFish } from './fishdata.js';
import { newFight, fightStep, easeFight } from './fight.js';
import { School } from './school.js';

const V = () => new THREE.Vector3();

export class Fishing {
  constructor(world, scene, player, emit) {
    this.world = world; this.scene = scene; this.player = player; this.emit = emit || (() => {});
    this.state = 'off'; this.rod = RODS[0]; this.bait = BAITS[0];
    this.input = { hold: false, steer: 0 }; this.school = new School(world, scene); this.school.getEnv = () => this.getEnv(); this.school.onRise = f => { this.splash(f, 0.35 + f.len * 0.5); }; this.mark = null;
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
    // Zielring beim Auswerfen
    this.aim = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.4, 20), new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0.9, depthWrite: false, depthTest: false }));
    this.aim.rotation.x = -Math.PI / 2; this.aim.visible = false; this.aim.renderOrder = 5; scene.add(this.aim);
    this._initShow(scene);
    // Eisloch
    const hole = new THREE.Group(), hm = new THREE.Mesh(new THREE.CircleGeometry(0.28, 10), new THREE.MeshBasicMaterial({ color: '#0d2430' })), rim = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.4, 10), new THREE.MeshBasicMaterial({ color: '#f4f8fb' }));
    hm.rotation.x = rim.rotation.x = -Math.PI / 2; hm.position.y = 0.055; rim.position.y = 0.05; hole.add(hm, rim); hole.visible = false; scene.add(hole); this.hole = hole; this.ice = false;
    this.tip = V(); this.bobPos = V(); this.from = V(); this.to = V(); this.dir = V(); this.tmp = V(); this.tmp2 = V();
  }

  /* ---------- Steuerung von außen ---------- */
  start() {
    const p = this.player; if (this.state !== 'off') return;
    p.lock = true; this.dir.set(Math.sin(p.rot), 0, Math.cos(p.rot));
    this.ice = p.context === 'ice'; p.mode = 'fish';
    if (this.ice) { this.hole.position.set(p.x + this.dir.x * 0.95, 0, p.z + this.dir.z * 0.95); this.hole.visible = true; this.emit('drill'); }
    this.setState('ready'); this.power = 0; this.charging = false;
  }
  stop() {
    if (this.state === 'off') return;
    this.player.lock = false; this.player.pose = null; this.player.camFocus = null; this.player.mode = 'walk'; this._letGo(); this._hideShow();
    this.bob.visible = this.line.visible = this.aim.visible = false; this.hole.visible = false; this.ice = false; this.setState('off');
  }
  _letGo(scared) { const f = this.mark; this.mark = null; if (f) { if (f.data.v && scared) f.gone = true; if (scared) this.school.flee(f, this.bobPos); else this.school.release(f); } }
  setState(s) { this.state = s; this.t = 0; this.emit('state', s); }
  // Hauptknopf gedrückt / losgelassen (Leertaste, Touch-Knopf)
  press() {
    this.input.hold = true;
    if (this.state === 'ready' && this.ice) { if (this.canCast()) this.dropIce(); }
    else if (this.state === 'ready') { this.charging = true; this.power = 0; this.powerDir = 1; }
    else if (this.state === 'wait') { if (this.nibN && !this.ice) this.tooEarly(); else this.retrieve(''); }
    else if (this.state === 'bite') this.strike();
  }
  release() {
    this.input.hold = false;
    if (this.state === 'ready' && this.charging) { this.charging = false; if (this.canCast()) this.cast(); }
  }
  continueAfterCatch() {
    if (this.state !== 'landed') return; const p = this.player; this._hideShow(); this.bob.visible = this.line.visible = false; p.mode = 'fish'; p.rot = Math.atan2(this.dir.x, this.dir.z); this.setState('ready');
  }
  // Zielen vor dem Wurf: seitlich drehen
  turn(d) { if (this.state !== 'ready' || this.ice || !d) return; const p = this.player; p.rot += d; this.dir.set(Math.sin(p.rot), 0, Math.cos(p.rot)); }

  /* Sekunden bis zur vollen Weite: der Ring wandert etwa 3 bis 5,5 m je Sekunde, bei weiten Ruten dauert es länger */
  chargeTime() { return 1.5 + this.rod.range * 0.12; }

  /* ---------- Ablauf ---------- */
  cast() {
    const p = this.player, w = this.world;
    this.castDist = 2 + this.power * (this.rod.range - 2);
    const side = (Math.random() - 0.5) * 0.12;
    this.to.copy(this.dir).multiplyScalar(this.castDist).add(this.tmp.set(p.x, 0, p.z)).add(this.tmp2.set(this.dir.z * side, 0, -this.dir.x * side));
    this.onWater = w.castWater(this.to.x, this.to.z);
    this.to.y = this.onWater ? w.surfaceAt(this.to.x, this.to.z) : w.heightAt(this.to.x, this.to.z) + 0.05;
    this.aim.visible = false; this.setState('casting'); this.flight = 0.5 + this.castDist * 0.055; this.emit('cast', this.power);
  }
  dropIce() { // Eisangeln: Pose senkrecht ins Loch lassen
    this.to.set(this.hole.position.x, WATER_Y, this.hole.position.z); this.castDist = 6; this.onWater = true;
    this.bob.visible = this.line.visible = true; this.bobPos.copy(this.to); this.splash(this.to, 0.3); this.emit('land');
    this.ctx = this.context(); this.biteT = biteDelay(this.ctx) * 1.2; this.nibbles = [this.biteT - 1.2 - Math.random()].filter(x => x > 1);
    this.setState('wait');
  }
  retrieve(msg) { if (msg) this.emit('msg', msg); this.from.copy(this.bobPos); this.setState('retrieve'); this._letGo(!!msg); }
  /* Schon beim Knabbern gezogen: der Fisch ist weg */
  tooEarly() { this.emit('early'); this.retrieve('Zu früh! Warte, bis die Pose ganz untertaucht.'); }
  strike() {
    const k = this.t / this.window; this.perfect = k < 0.42; this.fight = newFight(this.fish, this.rod, Math.max(3.5, this.castDist), Math.random, { easy: this.easy, start: this.perfect ? 0.46 : k < 0.75 ? 0.36 : 0.28 }); this.emit('strike', this.perfect);
    if (this.force?.easy) easeFight(this.fight); if (this.mark) this.mark.state = 'hooked';
    this.fightBase = this.dir.clone(); this.setState('fight'); this.splash(this.bobPos, 1.2);
    this.emit('fightStart', this.fish);
  }
  // Köder liegt im Wasser: Welcher Fisch kommt?
  _lure() {
    this.mark = null; this.comeAt = 0; this.nibN = 0; if (this.rate) this.biteT *= this.rate();
    this.next = this.force?.id ? null : this.special?.(this.ctx) || null;
    if (this.ice) return;
    if (this.school.scare(this.to, 0.75)) this.emit('scared');
    const f = this.next ? null : this.school.choose(this.to, this.ctx); if (this.next) this.biteT = 6 + Math.random() * 4;
    if (f) { this.mark = f; this.school.come(f, this.to); const d = Math.hypot(f.x - this.to.x, f.z - this.to.z); this.biteT = 1.4 + d / 1.15 + Math.random() * 2.6; }
    else if (isFinite(this.biteT)) this.comeAt = Math.max(0.5, this.biteT - 4.5);
    if (this.force?.quick || this.force?.id && !isFinite(this.biteT)) this.biteT = 1.5;
    // Knabbern: ein bis vier kleine Zupfer in unregelmäßigem Abstand, erst danach taucht die Pose richtig ab
    const n = this.easy ? 1 : 1 + (Math.random() * 3.4 | 0), gap = 0.55 + Math.random() * 0.5; this.biteT = Math.max(this.biteT, 1.2 + n * gap); this.nibbles = [];
    for (let i = 1; i <= n; i++) this.nibbles.push(this.biteT - i * gap - Math.random() * 0.25);
  }
  context() {
    const w = this.world, m = w.map, cx = Math.floor(this.to.x), cz = Math.floor(this.to.z);
    const depth = cx >= 0 && cz >= 0 && cx < m.w && cz < m.h ? Math.max(1, w.dist[cz * m.w + cx] || 1) : m.waterType === 'sea' ? 6 : 1; // draußen vor der Karte ist das Meer tief
    const pool = w.brook && w.brook.poolAt(this.to.x, this.to.z); // Becken im Bach: tief genug und mit Strömung
    let nearReeds = false;
    for (let dz = -2; dz <= 2 && !nearReeds; dz++) for (let dx = -2; dx <= 2; dx++) if (w.decoAt(cx + dx, cz + dz) & DECO.REEDS) { nearReeds = true; break; }
    const env = this.getEnv() || {};
    return { species: m.species, bait: this.bait.id, waterType: m.waterType || 'pond', depth: pool ? 3 : Math.min(6, Math.round(depth)), nearReeds, light: env.light || m.light, phase: env.phase, season: env.season, weather: env.weather, current: !!pool || m.waterType === 'river', iced: !!env.iced || this.ice };
  }
  splash(pos, size = 1) {
    const r = this.rings.find(x => x.t >= 1) || this.rings[0];
    r.t = 0; r.s = size; r.m.position.set(pos.x, this.world.surfaceAt(pos.x, pos.z) + 0.02, pos.z); r.m.visible = true;
  }

  /* ---------- Bild für Bild ---------- */
  update(dt) {
    const p = this.player;
    for (const r of this.rings) if (r.t < 1) { r.t = Math.min(1, r.t + dt * 1.6); const k = 0.15 + r.t * 0.6 * r.s; r.m.scale.set(k, k, k); r.m.material.opacity = (1 - r.t) * 0.8; if (r.t >= 1) r.m.visible = false; }
    this.time = (this.time || 0) + dt; this.school.update(dt, p.x, p.z);
    if (this.state === 'off') return null;
    this.t += dt;
    const S = this.state, hud = { state: S };
    // Haltung der Figur: Gesamtwinkel der Rute (0 = senkrecht, + = nach vorn)
    let rodAng = 0.95, rodZ = 0, arm = -0.95;
    if (S === 'ready') { if (this.charging) { this.power += this.powerDir * dt / this.chargeTime(); if (this.power >= 1) { this.power = 1; this.powerDir = -1; } if (this.power <= 0) { this.power = 0; this.powerDir = 1; } rodAng = 0.5 - this.power * 0.9; arm = -1.4; } hud.power = this.charging ? this.power : null; hud.range = this.rod.range;
      const d = 2 + (this.charging ? this.power : 0.5) * (this.rod.range - 2); this.aim.visible = this.charging && !this.ice; if (this.aim.visible) { const x = p.x + this.dir.x * d, z = p.z + this.dir.z * d, wet = this.world.castWater(x, z); this.aim.position.set(x, wet ? this.world.surfaceAt(x, z) + 0.03 : this.world.heightAt(x, z) + 0.06, z); this.aim.material.color.set(!wet ? '#ff6a4a' : this.world.eddyAt(x, z) > 0.25 ? '#a8f07a' : '#fff3c4'); this.aim.scale.setScalar(1 + Math.sin(this.time * 9) * 0.12); } }
    if (S === 'casting') {
      const k = Math.min(1, this.t / 0.18); rodAng = -0.4 + k * 1.5; arm = -1.4 + k * 0.6;
      const ft = Math.max(0, this.t - 0.12) / this.flight;
      if (this.t > 0.12) {
        if (!this.bob.visible) { p.rodTip(this.from); this.bob.visible = this.line.visible = true; }
        const tt = Math.min(1, ft);
        this.bobPos.lerpVectors(this.from, this.to, tt); this.bobPos.y += Math.sin(tt * Math.PI) * (1.2 + this.castDist * 0.25);
        if (tt >= 1) {
          if (this.onWater) {
            const w0 = this.world; this.splash(this.to, 0.8); this.emit('land'); const ctx = this.context(); this.ctx = ctx;
            const ed = w0.eddyAt(this.to.x, this.to.z); this.biteT = biteDelay(ctx) * 0.85 * (1 - 0.4 * ed); this._lure(); // im Kehrwasser stehen mehr Fische
            if (ed > 0.25) this.emit('eddy');
            this.setState('wait');
          } else this.retrieve('Daneben, der Köder liegt an Land.');
        }
      } else p.rodTip(this.bobPos);
    }
    if (S === 'wait' && !this.ice && (this.flow.x || this.flow.z) && !(this.world.brook && this.world.brook.poolAt(this.to.x, this.to.z))) { // Strömung: die Pose treibt ab
      const v = dt * 0.55 * (1 - 0.92 * this.world.eddyAt(this.to.x, this.to.z)); // im Kehrwasser bleibt sie fast stehen
      this.to.x += this.flow.x * v; this.to.z += this.flow.z * v;
      if (!this.world.castWater(this.to.x, this.to.z) || Math.hypot(this.to.x - p.x, this.to.z - p.z) > this.rod.range + 4) { this.bobPos.copy(this.to); this.retrieve('Die Pose ist abgetrieben. Wirf neu aus.'); }
    }
    if (this.state === 'wait') {
      this.bobPos.copy(this.to); this.bobPos.y = (this.ice ? 0.06 : this.world.surfaceAt(this.to.x, this.to.z)) + Math.sin(this.t * 2.2) * 0.015;
      for (let i = this.nibbles.length - 1; i >= 0; i--) if (this.t > this.nibbles[i]) { const d = this.t - this.nibbles[i]; if (d < 0.35) this.bobPos.y -= Math.sin(d / 0.35 * Math.PI) * 0.07; else { this.splash(this.bobPos, 0.35); this.nibN++; this.emit('nibble'); this.nibbles.splice(i, 1); } }
      if (!this.mark && this.comeAt && this.t > this.comeAt) { this.comeAt = 0; const d = this.next || pickFish(this.ctx), f = d && this.school.arrive(this.to, d); if (f) { this.mark = f; this.school.come(f, this.to); } }
      if (this.t > this.biteT) {
        this.fish = this.force?.id ? makeFish(this.force.id) : this.next || (this.mark ? this.mark.data : pickFish(this.ctx)); this.next = null;
        if (this.ice && this.school.roll(this.fish)) this.fish = { ...this.fish, v: pickKind(this.ctx), power: Math.min(1.7, this.fish.power * 1.2) };
        if (this.fish) { this.window = this.easy ? 1.9 : 0.72 + (1 - Math.min(1, this.fish.power)) * 0.38; this.setState('bite'); this.splash(this.bobPos, 0.9); this.emit('bite'); }
      }
      if (!isFinite(this.biteT) && this.t > 18 && !this.hinted) { this.hinted = true; this.emit('msg', 'Hier beißt mit ' + this.bait.name + ' nichts. Probier einen anderen Köder.'); }
      hud.wait = this.t;
    } else this.hinted = false;
    if (S === 'bite') {
      this.bobPos.copy(this.to); this.bobPos.y = this.world.surfaceAt(this.to.x, this.to.z) - 0.13 - Math.sin(this.t * 18) * 0.03;
      rodAng = 0.95 + Math.sin(this.t * 30) * 0.03;
      if (this.t > this.window) { this.emit('late'); this.fish = null; this.retrieve('Zu spät, der Fisch hat den Köder geklaut.'); }
    }
    if (S === 'fight') {
      const f = this.fight, res = fightStep(f, this.input.hold, dt);
      const ca = Math.cos(f.angle), sa = Math.sin(f.angle);
      this.tmp.set(this.dir.x * ca + this.dir.z * sa, 0, -this.dir.x * sa + this.dir.z * ca);
      if (this.ice) this.bobPos.set(this.hole.position.x, 0.02 + Math.sin(this.t * 12) * 0.02, this.hole.position.z);
      else { // auf dem Wasser bleiben: näher heran, wenn die Stelle an Land läge
        let d = f.dist; for (let i = 0; i < 12 && d > 1.4 && !this.world.castWater(p.x + this.tmp.x * d, p.z + this.tmp.z * d); i++) d -= 0.5;
        this.tmp2.set(p.x + this.tmp.x * d, 0, p.z + this.tmp.z * d); this.bobPos.lerp(this.tmp2, Math.min(1, dt * 7)); this.bobPos.y = this.world.surfaceAt(this.bobPos.x, this.bobPos.z) - 0.06;
      }
      if ((f.run > 0 && Math.random() < dt * 9) || Math.random() < dt * 1.2) { this.splash(this.bobPos, 0.5 + this.fish.size * 0.8 + (f.run > 0 ? 0.4 : 0)); this.emit('splash', 0.35 + this.fish.size * 0.4); }
      if (f.run > 0 !== this._run) { this._run = f.run > 0; if (this._run) this.emit('run'); }
      if (this.mark) { const m = this.mark, zig = Math.sin(this.t * (f.run > 0 ? 13 : 5)) * (f.run > 0 ? 0.7 : 0.35); m.h = Math.atan2(this.tmp.x, this.tmp.z) + f.side * 0.6 + zig; m.sp = f.run > 0 ? 2.4 : 1; m.x = this.bobPos.x + Math.sin(m.h) * m.len * 0.4; m.z = this.bobPos.z + Math.cos(m.h) * m.len * 0.4; }
      const bend = 0.25 + f.tension * 0.75; rodAng = 0.98 - bend * 0.62 + (f.run > 0 ? Math.sin(this.t * 34) * 0.05 : 0); rodZ = -f.angle * 0.5; arm = -0.95 + bend * 0.22;
      hud.fight = f;
      if (res === 'caught') { this.school.remove(this.mark); this.mark = null; this.from.copy(this.bobPos); this.setState('landed'); this.splash(this.bobPos, 2.2); this.show = null; this.emit('caught', this.fish); this._startShow(); }
      else if (res === 'snapped') { this.emit('snapped', this.fish); this.school.remove(this.mark); this.mark = null; this.bob.visible = false; this.setState('snapped'); }
      else if (res) { this.emit('lost', res); this.retrieve('Entwischt! Halte den Balken am Fisch, sonst reißt er sich los.'); }
    }
    if (S === 'snapped') { this.line.visible = this.t < 0.15; if (this.t > 0.8) this.setState('ready'); }
    if (S === 'retrieve') {
      p.rodTip(this.tip); const k = Math.min(1, this.t / 0.6);
      this.bobPos.lerpVectors(this.from, this.tip, k); this.bobPos.y += Math.sin(k * Math.PI) * 0.4;
      if (k >= 1) { this.bob.visible = this.line.visible = false; this.setState('ready'); }
    }
    if (S === 'landed') { this._updateShow(dt); this.bob.visible = false; }
    // Figur
    if (this.ice && S !== 'landed') { rodAng = 1.25 + (S === 'fight' ? this.fight.tension * 0.15 : 0); rodZ = 0; }
    if (S === 'landed') { p.pose = { ...p.pose, ...(this.pose2 || {}), hold: p.mesh.userData.F ? this.hold2 : Math.min(1, this.showT * 2.4), cheer: (this.show && this.show.full ? 1 : 0.35) * Math.max(0, 1 - this.showT / 3.2) }; return hud; }
    p.pose = { arm, elbow: -0.35, rod: rodAng - arm + 0.35, rodZ, lean: S === 'fight' ? -0.08 : 0.05 };
    p.camFocus = (S === 'wait' || S === 'bite' || S === 'fight') ? this.bobPos : null;
    // Schwimmer & Schnur
    if (this.bob.visible) { this.bob.position.copy(this.bobPos); this.bob.rotation.z = S === 'bite' ? Math.sin(this.t * 20) * 0.3 : 0; }
    if (this.line.visible) {
      p.rodTip(this.tip);
      const a = this.line.geometry.attributes.position.array, n = this.lineN, d = this.tip.distanceTo(this.bobPos);
      const slack = S === 'fight' ? (1 - Math.min(1, this.fight.tension * 1.4)) * 0.08 : S === 'casting' ? 0.02 : 0.1;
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

  /* ---------- Fangmoment: Fisch hebt sich aus dem Wasser und hängt senkrecht an der Rute, Strahlen, Funken ---------- */
  _initShow(scene) {
    const cv = document.createElement('canvas'); cv.width = 140; cv.height = 70; this.fishCv = cv;
    const tex = new THREE.CanvasTexture(cv); tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.colorSpace = THREE.SRGBColorSpace; this.fishTex = tex;
    this.fishM = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.5), new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.4, side: THREE.DoubleSide })); this.fishM.visible = false; scene.add(this.fishM);
    this.rayM = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 }, uA: { value: 0 }, uC: { value: new THREE.Color('#ffd76a') } },
      vertexShader: 'varying vec2 v; void main(){ v = uv - 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec2 v; uniform float uT, uA; uniform vec3 uC; void main(){ float r = length(v) * 2.0, a = atan(v.y, v.x); float k = smoothstep(-0.15, 0.25, sin(a * 7.0 + uT * 0.8)) * 0.7 + smoothstep(0.2, 0.5, sin(a * 11.0 - uT * 0.5)) * 0.3; gl_FragColor = vec4(uC * (k * 0.75 + (1.0 - smoothstep(0.0, 0.45, r)) * 0.7) * (1.0 - smoothstep(0.35, 1.0, r)) * uA, 1.0); }' }));
    this.rayM.visible = false; this.rayM.renderOrder = 4; scene.add(this.rayM);
    const N = 130, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    this.conf = new THREE.Points(g, new THREE.PointsMaterial({ size: 4, sizeAttenuation: false, vertexColors: true, fog: false, transparent: true })); this.conf.frustumCulled = false; this.conf.visible = false; this.conf.renderOrder = 5; scene.add(this.conf); this.cd = Array.from({ length: N }, () => ({ x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0, l: 0 }));
  }
  _burst(x, y, z, n, cols, sp = 2.6, up = 2.4) {
    const c = new THREE.Color(), col = this.conf.geometry.attributes.color; this.ci = this.ci || 0;
    for (let i = 0; i < n; i++) { const j = this.ci = (this.ci + 1) % this.cd.length, d = this.cd[j], a = Math.random() * 6.283, s = sp * (0.3 + Math.random()); d.x = x; d.y = y; d.z = z; d.vx = Math.sin(a) * s; d.vz = Math.cos(a) * s; d.vy = up * (0.5 + Math.random()); d.l = 1.6 + Math.random() * 1.4; c.set(cols[(Math.random() * cols.length) | 0]); col.setXYZ(j, c.r, c.g, c.b); }
    col.needsUpdate = true; this.conf.visible = true;
  }
  // show: { full, color } setzt das Spiel beim Ereignis "caught"
  _startShow() {
    const s = this.show = this.show || { full: true, color: '#ffd76a' }; this.showT = 0; this.landedT = 0; this.presented = false;
    const pic = document.createElement('canvas'), fg = this.fishCv.getContext('2d', { willReadFrequently: true }); drawFish(pic, this.fish.id); fg.imageSmoothingEnabled = false; fg.clearRect(0, 0, 140, 70); fg.drawImage(pic, 0, 0, 140, 70); if (this.fish.v) paintVariant(this.fishCv, this.fish.v, 1 + this.fish.weight % 97); this.fishTex.needsUpdate = true; this._findMouth(fg);
    this.vis = Math.max(0.55, Math.min(1.75, 0.35 + this.fish.len / 100 * 1.35)); this.fishM.scale.set(this.vis, this.vis, 1); this.fishM.visible = true;
    this.fishM.material.color.setScalar(0.9 + 0.1 * Math.min(1, this.world.daylight ?? 1)); this.rayM.material.uniforms.uC.value.set(s.color); this.player.mode = 'show';
    this._burst(this.from.x, 0.1, this.from.z, 34, ['#ffffff', '#cfeaf5', '#9fd2ea'], 1.6, 3);
  }
  /* Maul: vorderste Stelle des Bildes (Köpfe zeigen nach rechts), als Anteil von der Mitte aus */
  _findMouth(g) {
    const d = g.getImageData(0, 0, 140, 70).data; let mx = 0; const on = (x, y) => d[(y * 140 + x) * 4 + 3] > 110; for (let x = 139; x > 70 && !mx; x--) for (let y = 0; y < 70; y++) if (on(x, y)) { mx = x; break; }
    let s = 0, n = 0; for (let x = Math.max(0, mx - 3); x <= mx; x++) for (let y = 0; y < 70; y++) if (on(x, y)) { s += y; n++; } this.mouth = mx ? [(mx - 2) / 140 - 0.5, 0.25 - s / n / 140] : [0.48, 0];
  }
  _hideShow() { this.player.standRod?.(false); if (!this.fishM) return; this.fishM.visible = this.rayM.visible = this.conf.visible = false; }
  _updateShow(dt) {
    if (this.player.mesh.userData.F) return this._showFast(dt);
    const p = this.player, s = this.show, D = Math.PI / 180, yaw = p.view.yaw * D, dur = s.full ? 1.25 : 0.75;
    // Zeitlupe im Scheitel des Sprungs
    const k0 = this.landedT / dur, slow = s.full && k0 > 0.3 && k0 < 0.62 ? 0.42 : 1; this.landedT += dt * slow; const k = Math.min(1, this.landedT / dur); this.showT = Math.max(0, this.landedT - dur * 0.55);
    let d = yaw - p.rot; d = Math.atan2(Math.sin(d), Math.cos(d)); p.rot += d * Math.min(1, dt * 7); // Figur dreht sich zur Kamera
    // Haken: unter der Rutenspitze. Große Fische hängen an kurzer Schnur, kleine etwa auf Brusthöhe
    p.rodTip(this.tip); const T = this.tip, hookY = Math.min(T.y - 0.16, p.y + (p.boat ? 1.2 : 1.36) + this.vis * 0.5), e = k * k * (3 - 2 * k), m = this.fishM, V0 = this.vis;
    // Pendeln: schwingt aus und kommt fast zur Ruhe, dazu zappelt der Fisch noch ein wenig
    const st = this.showT, sw = k >= 1 ? Math.sin(st * 4.2) * 0.2 * Math.exp(-st * 0.7) + Math.sin(st * 1.5) * 0.025 + Math.sin(st * 19) * 0.05 * Math.exp(-st * 1.1) : 0, len = T.y - hookY;
    const ox = Math.sin(sw) * len, hx = T.x + Math.cos(yaw) * ox, hz = T.z - Math.sin(yaw) * ox, hy = T.y - Math.cos(sw) * len;
    const bx = this.from.x + (hx - this.from.x) * e, by = (this.from.y + 0.1) * (1 - e) + hy * e + Math.sin(k * Math.PI) * (0.35 + V0 * 0.2), bz = this.from.z + (hz - this.from.z) * e;
    const a = Math.PI / 2 * Math.min(1, k * 1.8) + sw * 1.3 + (k < 1 ? Math.sin(this.landedT * 24) * 0.22 * (1 - k) : 0), ca = Math.cos(a), sa = Math.sin(a), qx = (this.mouth[0] * ca - this.mouth[1] * sa) * V0, qy = (this.mouth[0] * sa + this.mouth[1] * ca) * V0;
    m.rotation.set(0, yaw, a); m.position.set(bx - Math.cos(yaw) * qx, by - qy, bz + Math.sin(yaw) * qx); // Maul genau am Haken
    this.line.visible = true; const la = this.line.geometry.attributes.position, sag = (1 - e) * 0.06 * T.distanceTo(m.position); for (let i = 0; i < this.lineN; i++) { const q = i / (this.lineN - 1); la.setXYZ(i, T.x + (bx - T.x) * q, T.y + (by - T.y) * q - Math.sin(q * Math.PI) * sag, T.z + (bz - T.z) * q); } la.needsUpdate = true;
    if (k < 1 && Math.random() < dt * 26) this._burst(m.position.x, m.position.y, m.position.z, 1, this.fish.v ? [VARIANTS[this.fish.v].side, '#ffffff'] : ['#dff3fb', '#ffffff'], 0.4, 0.4);
    if (k >= 1 && this.fish.v && Math.random() < dt * 12) this._burst(hx + (Math.random() - 0.5) * 0.5, hy - Math.random() * V0, hz, 1, [VARIANTS[this.fish.v].side, '#ffffff'], 0.15, 0.5);
    if (k >= 1 && st < 2.5 && Math.random() < dt * 7) this._burst(m.position.x, m.position.y - V0 * 0.3, m.position.z, 1, ['#dff3fb', '#bfe2f0'], 0.12, 0.05); // es tropft
    if (k >= 1 && !this.presented) { const cy = hy - V0 * 0.45; this.presented = true; if (s.full) this._burst(hx, cy, hz, 90, ['#ffcf5a', '#ff7a4a', '#8fd16a', '#7ec4ea', '#f7ecd6', '#e58ac0'], 2.8, 3.2); else this._burst(hx, cy, hz, 16, ['#ffcf5a', '#ffffff'], 1.6, 1.6); this.emit('present', this.fish); }
    this._rays(dt, k >= 1, s, yaw);
  }
  _rays(dt, on, s, yaw) {
    const p = this.player;
    const u = this.rayM.material.uniforms; u.uT.value += dt; u.uA.value += ((on ? (s.full ? 0.85 : 0.25) : 0) - u.uA.value) * Math.min(1, dt * 5); this.rayM.visible = u.uA.value > 0.01;
    this.rayM.position.set(p.x - Math.sin(yaw) * 0.9, p.y + 1.35, p.z - Math.cos(yaw) * 0.9); this.rayM.rotation.y = yaw;
    if (this.conf.visible) { const a = this.conf.geometry.attributes.position; for (let i = 0; i < this.cd.length; i++) { const q = this.cd[i]; if (q.l > 0) { q.l -= dt; q.vy -= 5.2 * dt; q.vx *= 1 - dt * 0.9; q.vz *= 1 - dt * 0.9; if (q.vy < -1.1) q.vy = -1.1; q.x += q.vx * dt + Math.sin(this.time * 6 + i) * dt * 0.3; q.y += q.vy * dt; q.z += q.vz * dt; } else q.y = -9; a.setXYZ(i, q.x, q.y, q.z); } a.needsUpdate = true; }
  }
  /* Fang, neuer Ablauf: schnell herausgezogen. Kleine Fische hängen an der Rute, große hält die Figur mit beiden Händen.
     bigHold: 'brust' quer vor der Brust, 'hoch' über den Kopf gestemmt */
  _showFast(dt) {
    const p = this.player, s = this.show, yaw = p.view.yaw * Math.PI / 180, V = this.vis, m = this.fishM, big = this.big = this.fish.len >= 60 || this.fish.weight >= 3000, over = big && (this.bigHold || 'brust') === 'hoch', H = p.mesh.userData.LEG.hip + 0.05;
    const sm = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
    this.landedT += dt; const t = this.landedT, fly = big ? 0.52 : 0.42; this.showT = Math.max(0, t - fly);
    let d = yaw - p.rot; d = Math.atan2(Math.sin(d), Math.cos(d)); p.rot += d * Math.min(1, dt * 11);
    const fx = Math.sin(p.rot), fz = Math.cos(p.rot), rx = Math.cos(p.rot), rz = -Math.sin(p.rot), k = Math.min(1, t / fly), st = t - fly, done = big ? (over ? 1.05 : 0.8) : 0.55;
    // Rute: kräftiger Ruck nach oben, schießt etwas über das Ziel hinaus
    this.hold2 = sm(0.02, 0.3, t) + 0.22 * Math.sin(Math.PI * sm(0.16, 0.62, t)); this.pose2 = null; p.rodTip(this.tip); const T = this.tip, la = this.line.geometry.attributes.position;
    if (!big) {
      const hookY = Math.min(T.y - 0.2, p.y + (p.boat ? 1.2 : 1.42) + V * 0.42), len = T.y - hookY, e = 1 - Math.pow(1 - k, 2.4);
      const sw = st > 0 ? Math.sin(st * 6.4 + 0.5) * 0.52 * Math.exp(-st * 1.5) + Math.sin(st * 1.6) * 0.03 + Math.sin(st * 25) * 0.11 * Math.exp(-st * 1.4) : 0.25 * k, ox = Math.sin(sw) * len;
      const hx = T.x + Math.cos(yaw) * ox, hz = T.z - Math.sin(yaw) * ox, hy = T.y - Math.cos(sw) * len, bx = this.from.x + (hx - this.from.x) * e, by = (this.from.y + 0.05) * (1 - e) + hy * e + Math.sin(k * Math.PI) * 0.45, bz = this.from.z + (hz - this.from.z) * e;
      const a = Math.PI / 2 * Math.min(1, k * 2.2) + sw * 1.2 + (k < 1 ? Math.sin(t * 34) * 0.3 * (1 - k) : Math.sin(st * 31) * 0.16 * Math.exp(-st * 1.6)), ca = Math.cos(a), sa = Math.sin(a), qx = (this.mouth[0] * ca - this.mouth[1] * sa) * V, qy = (this.mouth[0] * sa + this.mouth[1] * ca) * V;
      m.rotation.set(0, yaw, a); m.position.set(bx - Math.cos(yaw) * qx, by - qy, bz + Math.sin(yaw) * qx); this.line.visible = true;
      for (let i = 0; i < this.lineN; i++) { const q = i / (this.lineN - 1); la.setXYZ(i, T.x + (bx - T.x) * q, T.y + (by - T.y) * q, T.z + (bz - T.z) * q); } la.needsUpdate = true;
      this.pose2 = { look: 0.34 * sm(0.3, 0.6, t) };
    } else {
      // Bahn: aus dem Wasser im Bogen in die Arme, Aufprall, dann hochheben
      const chest = H + 0.2 * p.mesh.userData.F.T[1], low = chest - 0.2, top = H + 0.9 + V * 0.1, lift = sm(fly + 0.1, done, t), y1 = low + (chest + 0.06 - low) * Math.min(1, lift * (over ? 2 : 1)) + (over ? (top - chest - 0.06) * sm(fly + 0.22, done, t) : 0);
      const hit = st > 0 ? Math.exp(-st * 7) * Math.sin(Math.min(Math.PI, st * 16)) : 0, br = Math.sin(t * 1.9) * 0.008, fwd = over ? 0.34 - 0.26 * sm(fly + 0.2, done, t) : 0.36, ex = 1 - Math.pow(1 - k, 1.7);
      const flap = st > 0 ? Math.sin(t * 27) * (0.13 * Math.exp(-st * 2.2) + 0.07 * Math.pow(Math.max(0, Math.sin(st * 1.7 - 1.2)), 14)) : Math.sin(t * 30) * 0.22 * (1 - k), tilt = (1 - k) * 1.1 + flap + (over ? 0.02 : 0.07);
      const cx = p.x + fx * fwd, cz = p.z + fz * fwd, cy = p.y + y1 - hit * 0.1 + br; const by = Math.sin(k * Math.PI), sd = by * (0.55 + V * 0.35); m.position.set(this.from.x + (cx - this.from.x) * ex + rx * sd, (this.from.y) * (1 - ex) + cy * ex + by * 0.6, this.from.z + (cz - this.from.z) * ex + rz * sd); /* seitlich an der Figur vorbei */ m.rotation.set(0, p.rot, tilt);
      this.line.visible = false; if (t > 0.2) p.standRod?.(true);
      // Hände unter Bauch und Schwanzansatz
      const gx = Math.min(0.4, V * (over ? 0.19 : 0.25)), gy = -V * (over ? 0.1 : 0.115), ct = Math.cos(tilt), sn = Math.sin(tilt), g = q => { const X = q * ct - gy * sn, Y = q * sn + gy * ct; return [m.position.x + rx * X + fx * 0.05, m.position.y + Y, m.position.z + rz * X + fz * 0.05]; };
      this.pose2 = { grip: { k: sm(0.12, fly, t), L: g(gx), R: g(-gx) }, dip: 0.07 * sm(fly - 0.12, fly + 0.05, t) * (1 - sm(fly + 0.12, done, t)) + hit * 0.05, lean: -0.13 * sm(fly - 0.1, done, t) - (over ? 0.05 : 0), wide: 0.07, look: over ? -0.28 * sm(fly + 0.2, done, t) : 0.2 * sm(fly, fly + 0.2, t) * (1 - sm(done + 0.7, done + 1.2, t)) };
    }
    if (this.big && st > 0 && !this._hit) { this._hit = true; this._burst(m.position.x, m.position.y, m.position.z, 26, ['#dff3fb', '#ffffff', '#bfe2f0'], 1.5, 1.4); this.emit('splash', 0.5); }
    if (t < 0.1) this._hit = false;
    if (k < 1 && Math.random() < dt * 60) this._burst(m.position.x, m.position.y, m.position.z, 2, this.fish.v ? [VARIANTS[this.fish.v].side, '#ffffff'] : ['#dff3fb', '#ffffff'], 0.5, 0.4);
    if (k >= 1 && this.fish.v && Math.random() < dt * 12) this._burst(m.position.x + (Math.random() - 0.5) * V, m.position.y, m.position.z, 1, [VARIANTS[this.fish.v].side, '#ffffff'], 0.15, 0.5);
    if (k >= 1 && st < 3 && Math.random() < dt * 9) this._burst(m.position.x + rx * (Math.random() - 0.5) * V * (big ? 0.7 : 0), m.position.y - V * (big ? 0.15 : 0.35), m.position.z + rz * 0, 1, ['#dff3fb', '#bfe2f0'], 0.12, 0.05);
    if (t >= done && !this.presented) { this.presented = true; const c = m.position; if (s.full) this._burst(c.x, c.y, c.z, 90, ['#ffcf5a', '#ff7a4a', '#8fd16a', '#7ec4ea', '#f7ecd6', '#e58ac0'], 2.8, 3.2); else this._burst(c.x, c.y, c.z, 16, ['#ffcf5a', '#ffffff'], 1.6, 1.6); this.emit('present', this.fish); }
    this._rays(dt, t >= done, s, yaw);
  }
}
