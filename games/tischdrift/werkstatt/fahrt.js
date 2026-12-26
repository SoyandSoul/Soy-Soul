// Gemeinsamer Kern aller Fahrten: Physik-Takt, Auto, Gegenstände, Reifenspuren, Qualm. Die Welt drumherum liefern testfahrt.js und fotofahrt.js.
import * as THREE from '../lib/three.module.min.js';
import { buildCar } from '../shared/car.js?v=0.7.1';
import * as Phys from '../shared/physics.js?v=0.7.1';
import { buildProp, toPhysics } from '../shared/props.js?v=0.7.1';

export class Fahrt {
  constructor(env) {
    const sc = this.scene = new THREE.Scene(); sc.environment = env; sc.environmentIntensity = .55; this.camera = new THREE.PerspectiveCamera(36, 1, 1, 400);
    const sun = this.sun = new THREE.DirectionalLight('#fff3df', 2.3); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 5, far: 120 }); sun.shadow.bias = -.0008; sun.shadow.normalBias = .06; sc.add(sun, sun.target);
    this.fixed = []; this.zones0 = []; this.bodies0 = []; this.props = []; this.terrain = []; this.colliders = []; this.zones = []; this.bodies = []; this.look = new THREE.Vector3(); this.acc = 0; this.shake = 0;
    // Reifenspuren
    const N = this.N = 1600, geo = new THREE.BufferGeometry(); this.sp = new Float32Array(N * 12); this.sc = new Float32Array(N * 16); const idx = []; for (let i = 0; i < N; i++) { const a = i * 4; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    geo.setAttribute('position', new THREE.BufferAttribute(this.sp, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('color', new THREE.BufferAttribute(this.sc, 4).setUsage(THREE.DynamicDrawUsage)); geo.setIndex(idx);
    this.skid = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: 2, polygonOffset: true, polygonOffsetFactor: -2 })); this.skid.frustumCulled = false; sc.add(this.skid); this.si = 0; this.last = [null, null];
    // Reifenqualm
    const pc2 = document.createElement('canvas'); pc2.width = pc2.height = 64; const pg = pc2.getContext('2d'), gr = pg.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(.6, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); pg.fillStyle = gr; pg.fillRect(0, 0, 64, 64);
    const pt = new THREE.CanvasTexture(pc2); this.puffs = Array.from({ length: 44 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: pt, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; sc.add(s); return { s, t: 9, vx: 0, vz: 0 }; }); this.pi = 0;
  }
  setCar(spec) { this.model?.dispose(); this.spec = spec; this.model = buildCar(spec); this.scene.add(this.model.group); this.setStats(spec.stats); }
  // Gegenstände aufstellen: [{ prop, x, z, yaw }]
  setProps(list) {
    for (const p of this.props) p.model.dispose(); this.terrain = []; this.zones = [...this.zones0]; this.colliders = [...this.fixed]; this.bodies = [...this.bodies0];
    this.props = list.map(({ prop, x, z, yaw = 0 }) => { const model = buildProp(prop), ph = toPhysics(prop, x, z, yaw); model.group.position.set(x, 0, z); model.group.rotation.y = yaw; this.scene.add(model.group); this.terrain.push(...ph.terrain); this.colliders.push(...ph.colliders); this.zones.push(...ph.zones); if (ph.body) { ph.body.home = { x: ph.body.x, z: ph.body.z, yaw, vx: 0, vz: 0, yawRate: 0 }; this.bodies.push(ph.body); } return { model, ...ph }; });
  }
  setStats(stats) { this.params = Phys.deriveParams(stats); }
  start() { this.flight = this.jumpT = 0; this.jumpText = ''; for (const b of this.bodies) Object.assign(b, b.home); this.model.group.position.y = this.model.group.rotation.z = 0; const p = this.startPose(); this.car = Phys.createCar(...p); this.fall = 0; this.best = 0; this.last = [null, null]; this.look.set(p[0], 0, p[1]); }
  // Von der jeweiligen Welt überschrieben: Startplatz, Platz nach einem Sturz, Tischrand, Untergrund ohne Zone
  startPose() { return [0, 0, 0]; }
  zurueck() { return this.startPose(); }
  draussen() { return false; }
  takt() {}
  sturz() {} // ein Schritt, während das eigene Auto vom Tisch fällt
  // Ein Rechenschritt für ein Auto in zwei Teilen, dazwischen stoßen im Rennen zu zweit die Autos zusammen (duell.js)
  rolle(k, input, params) { Phys.step(k, input, params, Phys.DT, k.surf ?? (k.y > .3 ? Phys.NORMAL : this.surface(k.x, k.z))); }
  stosse(k, params) { Phys.collide(k, this.colliders, params); const h = k.hit || 0; Phys.collideTerrain(k, this.terrain, params); Phys.stepHeight(k, this.terrain, params); return Math.max(h, k.hit || 0); }
  zusammen() { return 0; }
  surface(x, z) { for (let i = this.zones.length - 1; i >= 0; i--) { const o = this.zones[i]; const dx = x - o.x, dz = z - o.z, a = dx * o.c - dz * o.s, b = dx * o.s + dz * o.c; if (Math.abs(a) < o.hx && Math.abs(b) < o.hz && (!o.round || (a / o.hx) ** 2 + (b / o.hz) ** 2 < 1)) return Phys.SURFACES[o.surf] || Phys.NORMAL; } return Phys.SURFACES?.holz || Phys.NORMAL; }
  update(dt, input) {
    const k = this.car; this.acc = Math.min(this.acc + dt, .1); let hit = 0;
    while (this.acc >= Phys.DT) {
      this.acc -= Phys.DT; if (this.fall) { this.sturz(Phys.DT); continue; }
      this.rolle(k, input, this.params); hit = Math.max(hit, this.zusammen() || 0, this.stosse(k, this.params));
      for (const b of this.bodies) { Phys.stepBody(b, Phys.DT); if (this.draussen(b.x, b.z)) Object.assign(b, b.home); }
      if (k.air) this.flight = k.airTime; else if (this.flight) { if (this.flight > .2) { this.jumpText = this.flight.toFixed(1).replace('.', ',') + ' s Flug'; this.jumpT = 1.2; } this.flight = 0; }
      if (this.draussen(k.x, k.z)) { this.fall = .001; this.fv = 0; }
      this.takt(Phys.DT);
    }
    const g = this.model.group;
    if (this.fall) { this.fall += dt; this.fv += 130 * dt; k.x += k.vx * dt; k.z += k.vz * dt; g.position.y -= this.fv * dt; g.rotation.z -= dt * 2.4; if (this.fall > 1.1) { this.fall = 0; g.rotation.z = 0; g.position.y = 0; Phys.resetCar(k, ...this.zurueck()); this.last = [null, null]; } }
    if ((this.jumpT -= dt) < 0) this.jumpText = '';
    g.rotation.order = 'YXZ'; g.position.x = k.x; g.position.z = k.z; g.rotation.y = k.yaw; if (!this.fall) { g.position.y = k.y || 0; g.rotation.x = k.slopeRoll || 0; g.rotation.z = k.slopePitch || 0; }
    this.bewege(this.model, k, this.params);
    for (const p of this.props) if (p.body) { const b = p.body, c = Math.cos(b.yaw), s = Math.sin(b.yaw), [ox, oz] = p.off; p.model.group.position.set(b.x - ox * c - oz * s, 0, b.z + ox * s - oz * c); p.model.group.rotation.y = b.yaw; }
    if (hit > .15) this.shake = Math.max(this.shake, hit);
    this.marks(dt); this.best = k.drifting ? Math.max(this.best, k.driftTime || 0) : this.best;
    this.shake *= Math.exp(-dt * 9); this.kamera(dt);
  }
  bewege(m, k, params) { m.body.rotation.x = k.roll || 0; m.body.rotation.z = k.pitch || 0; m.setSteer(k.steer || 0); m.spin((k.wheelSpin || 0) * (params.r || .56) / m.wheels[0].r); }
  marks(dt) { this.reifen(this.car, this.model, this.last, this.fall); this.wolken(dt); }
  // Reifenspuren und Qualm eines Autos. last: letzter Punkt je Hinterrad
  reifen(k, model, last, fall) {
    const on = !fall && !k.air && (k.skidR || 0) > .12, cy = Math.cos(k.yaw), sy = Math.sin(k.yaw), rear = model.wheels.filter(w => !w.front);
    rear.forEach((w, i) => {
      const lx = w.steer.position.x, lz = w.steer.position.z, x = k.x + lx * cy + lz * sy, z = k.z - lx * sy + lz * cy, L = last[i];
      if (!on) { last[i] = null; return; }
      if (L && Math.hypot(x - L.x, z - L.z) < .5) return;
      const dx = L ? x - L.x : 1, dz = L ? z - L.z : 0, l = Math.hypot(dx, dz) || 1, nx = -dz / l * .2, nz = dx / l * .2, y = Phys.groundHeight(this.terrain, x, z, (k.y || 0) + .8) + .07, cur = { x, y, z, nx, nz, a: Math.min(.55, k.skidR * .6) };
      if (L && l < 6 && Math.abs(y - L.y) < .8) { const q = this.si++ % this.N; this.sp.set([L.x - L.nx, L.y, L.z - L.nz, L.x + L.nx, L.y, L.z + L.nz, x - nx, y, z - nz, x + nx, y, z + nz], q * 12); this.sc.set([.07, .06, .06, L.a, .07, .06, .06, L.a, .07, .06, .06, cur.a, .07, .06, .06, cur.a], q * 16); this.dirty = true; }
      last[i] = cur;
      if (k.skidR > .3 && Math.random() < .5) { const p = this.puffs[this.pi++ % this.puffs.length]; p.t = 0; p.vx = k.vx * .15 + (Math.random() - .5) * 4; p.vz = k.vz * .15 + (Math.random() - .5) * 4; p.s.position.set(x, y + .4, z); p.s.visible = true; p.lv = k.driftLevel || 0; }
    });
  }
  wolken(dt) {
    if (this.dirty) { this.skid.geometry.attributes.position.needsUpdate = this.skid.geometry.attributes.color.needsUpdate = true; this.dirty = false; }
    for (const p of this.puffs) if (p.s.visible) { p.t += dt; const u = p.t / .7; if (u >= 1) { p.s.visible = false; continue; } p.s.position.x += p.vx * dt; p.s.position.z += p.vz * dt; p.s.position.y += dt * 2; p.s.scale.setScalar(.9 + u * 3.2); p.s.material.opacity = .5 * (1 - u); p.s.material.color.set(['#ffffff', '#bfe3ff', '#ffd48a', '#ff9a7a'][p.lv | 0] || '#fff'); }
  }
}
