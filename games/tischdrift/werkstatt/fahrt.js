// Gemeinsamer Kern aller Fahrten: Physik-Takt, Auto, Gegenstände, Reifenspuren, Qualm. Die Welt drumherum liefern testfahrt.js und fotofahrt.js.
import * as THREE from '../lib/three.module.min.js';
import { buildCar } from '../shared/car.js?v=0.9';
import * as Phys from '../shared/physics.js?v=0.9';
import { buildProp, toPhysics } from '../shared/props.js?v=0.9';
import { Rauch } from './rauch.js?v=0.9';
import { Motor, motorId } from '../shared/motor.js?v=0.9';

export class Fahrt {
  constructor(env) {
    const sc = this.scene = new THREE.Scene(); sc.environment = env; sc.environmentIntensity = .55; this.camera = new THREE.PerspectiveCamera(36, 1, 1, 400);
    const sun = this.sun = new THREE.DirectionalLight('#fff3df', 2.3); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 5, far: 120 }); sun.shadow.bias = -.0008; sun.shadow.normalBias = .06; sc.add(sun, sun.target);
    this.fixed = []; this.zones0 = []; this.bodies0 = []; this.props = []; this.terrain = []; this.colliders = []; this.zones = []; this.bodies = []; this.look = new THREE.Vector3(); this.acc = 0; this.shake = 0;
    // Reifenspuren
    const N = this.N = 1600, geo = new THREE.BufferGeometry(); this.sp = new Float32Array(N * 12); this.sc = new Float32Array(N * 16); const idx = []; for (let i = 0; i < N; i++) { const a = i * 4; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    geo.setAttribute('position', new THREE.BufferAttribute(this.sp, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('color', new THREE.BufferAttribute(this.sc, 4).setUsage(THREE.DynamicDrawUsage)); geo.setIndex(idx);
    this.skid = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: 2, polygonOffset: true, polygonOffsetFactor: -2 })); this.skid.frustumCulled = false; sc.add(this.skid); this.si = 0; this.last = [null, null];
    this.rauch = new Rauch(sc); this.flammen = new Rauch(sc, 60, true); this.profi = false;
  }
  setCar(spec) { this.model?.dispose(); this.spec = spec; this.model = buildCar(spec); this.scene.add(this.model.group); this.setStats(spec.stats); this.motor = new Motor(motorId(spec), spec.stats?.power); }
  // Gegenstände aufstellen: [{ prop, x, z, yaw }]
  setProps(list) {
    for (const p of this.props) p.model.dispose(); this.terrain = []; this.zones = [...this.zones0]; this.colliders = [...this.fixed]; this.bodies = [...this.bodies0];
    this.props = list.map(({ prop, x, z, yaw = 0 }) => { const model = buildProp(prop), ph = toPhysics(prop, x, z, yaw); model.group.position.set(x, 0, z); model.group.rotation.y = yaw; this.scene.add(model.group); this.terrain.push(...ph.terrain); this.colliders.push(...ph.colliders); this.zones.push(...ph.zones); if (ph.body) { ph.body.home = { x: ph.body.x, z: ph.body.z, yaw, vx: 0, vz: 0, yawRate: 0 }; this.bodies.push(ph.body); } return { model, ...ph }; });
  }
  setStats(stats) { this.params = Phys.deriveParams(stats, this.profi); }
  start() { this.flight = this.jumpT = 0; this.jumpText = ''; for (const b of this.bodies) Object.assign(b, b.home); this.model.group.position.y = this.model.group.rotation.z = 0; const p = this.startPose(); this.car = Phys.createCar(...p); this.fall = 0; this.aufprall = 0; this.best = 0; this.last = [null, null]; this.rauch.leer(); this.flammen.leer(); this.motor.leer(); this.look.set(p[0], 0, p[1]); }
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
      this.rolle(k, input, this.params); this.zusammen(); const auto = k.hit || 0, h = this.stosse(k, this.params); this.angestossen = h > auto ? h : 0; hit = Math.max(hit, h); // angestossen: nur Hindernisse, nicht das andere Auto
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
    this.aufprall = hit; if (hit > .15) this.shake = Math.max(this.shake, hit);
    this.laeuft(this.motor, this.model, k, this.gasFuerMotor(input), this.fall, dt); this.marks(dt); this.best = k.drifting ? Math.max(this.best, k.driftTime || 0) : this.best;
    this.shake *= Math.exp(-dt * 9); this.kamera(dt);
  }
  bewege(m, k, params) { m.body.rotation.x = k.roll || 0; m.body.rotation.z = k.pitch || 0; m.setSteer(k.steer || 0); m.spin((k.wheelSpin || 0) * (params.r || .56) / m.wheels[0].r); }
  gasFuerMotor(input) { return input.throttle || 0; }
  // Motor eines Autos: Drehzahl rechnen, Abgase und Flammen am Auspuff
  laeuft(M, model, k, gas, fall, dt) {
    const v = Math.hypot(k.vx, k.vz), alt = M.gas; M.takt(dt, { v: v / this.params.topSpeed, gas, rutsch: k.skidR || 0, frei: k.air || !!fall, hand: k.lock > .6 }); if (fall || M.id === 'elektro') return;
    const rohre = model.auspuff ?? [{ x: -3.5, y: .5, z: .7, dx: -1, dy: 0, dz: 0 }]; if (!rohre.length) return; const cy = Math.cos(k.yaw), sy = Math.sin(k.yaw), welt = r => [k.x + r.x * cy + r.z * sy, (k.y || 0) + r.y, k.z - r.x * sy + r.z * cy, r.dx * cy + r.dz * sy, -r.dx * sy + r.dz * cy];
    // Beim Gasgeben kommt am meisten, im Leerlauf nur ein Hauch
    M.abgas = (M.abgas || 0) + dt * (M.gas * (6 + 16 * (1 - Math.min(1, v / 45))) + Math.max(0, M.gas - alt) * 260 + (v < 6 ? 5 : 0)); while (M.abgas >= 1) { M.abgas--; const [x, y, z, dx, dz] = welt(rohre[Math.floor(Math.random() * rohre.length)]); this.rauch.abgas(x, y, z, k.vx * .55 + dx * (5 + 14 * M.gas), k.vz * .55 + dz * (5 + 14 * M.gas), Math.min(1, .15 + M.gas * .7), M.id === 'v8' ? .42 : .58); }
    for (const w of M.knaller) for (const r of rohre) { if (rohre.length > 2 && Math.random() < .4) continue; const [x, y, z, dx, dz] = welt(r); this.flammen.flamme(x + dx * .25, y, z + dz * .25, k.vx + dx * (16 + 26 * w), k.vz + dz * (16 + 26 * w), w); if (w > .5) this.rauch.abgas(x, y, z, k.vx * .5 + dx * 12, k.vz * .5 + dz * 12, .8, .3); }
  }
  marks(dt) { this.reifen(this.car, this.model, this.last, this.fall, dt); this.wolken(dt); }
  // Reifenspuren und Qualm eines Autos. last: letzter Punkt je Hinterrad
  reifen(k, model, last, fall, dt) {
    const on = !fall && !k.air && (k.skidR || 0) > .12, cy = Math.cos(k.yaw), sy = Math.sin(k.yaw), rear = model.wheels.filter(w => !w.front);
    rear.forEach((w, i) => {
      const lx = w.steer.position.x, lz = w.steer.position.z, x = k.x + lx * cy + lz * sy, z = k.z - lx * sy + lz * cy, L = last[i];
      if (!on) { last[i] = null; return; }
      // Qualm: je mehr die Reifen rutschen oder durchdrehen, desto dichter
      const q = Math.min(1, Math.max(0, (k.skidR - .3) / .6)), boden = () => Phys.groundHeight(this.terrain, x, z, (k.y || 0) + .8); w.qualm = (w.qualm || 0) + dt * (q ? 12 + 34 * q : 0); while (w.qualm >= 1) { w.qualm--; this.rauch.puff(x, boden(), z, k.vx * .22, k.vz * .22, q); }
      if (L && Math.hypot(x - L.x, z - L.z) < .5) return;
      const dx = L ? x - L.x : 1, dz = L ? z - L.z : 0, l = Math.hypot(dx, dz) || 1, nx = -dz / l * .2, nz = dx / l * .2, y = boden() + .07, cur = { x, y, z, nx, nz, a: Math.min(.55, k.skidR * .6) };
      if (L && l < 6 && Math.abs(y - L.y) < .8) { const n = this.si++ % this.N; this.sp.set([L.x - L.nx, L.y, L.z - L.nz, L.x + L.nx, L.y, L.z + L.nz, x - nx, y, z - nz, x + nx, y, z + nz], n * 12); this.sc.set([.07, .06, .06, L.a, .07, .06, .06, L.a, .07, .06, .06, cur.a, .07, .06, .06, cur.a], n * 16); this.dirty = true; }
      last[i] = cur;
    });
  }
  wolken(dt) {
    if (this.dirty) { this.skid.geometry.attributes.position.needsUpdate = this.skid.geometry.attributes.color.needsUpdate = true; this.dirty = false; }
    this.rauch.takt(dt); this.flammen.takt(dt);
  }
}
