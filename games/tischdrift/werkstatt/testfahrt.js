// Testfahrt: ein Schreibtisch mit ein paar Gegenständen, um Werte sofort zu spüren.
import * as THREE from '../lib/three.module.min.js';
import { buildCar } from '../shared/car.js?v=0.3.1';
import * as Phys from '../shared/physics.js?v=0.3.1';
import { buildProp, toPhysics } from '../shared/props.js?v=0.3.1';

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

export class Drive {
  constructor(env) {
    const sc = this.scene = new THREE.Scene(); sc.background = new THREE.Color('#3b4046'); sc.environment = env; sc.environmentIntensity = .55; sc.fog = new THREE.Fog('#3b4046', 90, 190);
    this.camera = new THREE.PerspectiveCamera(36, 1, 1, 400);
    const sun = this.sun = new THREE.DirectionalLight('#fff3df', 2.3); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 5, far: 120 }); sun.shadow.bias = -.0008; sun.shadow.normalBias = .06; sc.add(sun, sun.target);
    const add = (geo, m, x, y, z, ry = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = o.receiveShadow = true; sc.add(o); return o; };
    const top = add(new THREE.BoxGeometry(TABLE.x * 2, 3, TABLE.z * 2), [mat('#a97b4c'), mat('#a97b4c'), new THREE.MeshStandardMaterial({ map: wood(), roughness: .55 }), mat('#a97b4c'), mat('#a97b4c'), mat('#a97b4c')], 0, -1.5, 0); top.castShadow = false;
    this.fixed = []; this.zones0 = []; this.props = []; this.terrain = []; this.bodies = []; const C = c => (this.fixed.push(c), c);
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
    this.erMesh = new THREE.Group(); sc.add(this.erMesh); for (const [w, x, col] of [[1.7, 1.55, '#f7f7f4'], [3.1, -.85, '#2f6fd0']]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 1.2, 2.4), mat(col, { roughness: .85 })); m.position.set(x, .6, 0); m.castShadow = m.receiveShadow = true; this.erMesh.add(m); }
    // Münzen als Slalom
    [[-30, 12], [-20, 15], [-10, 12], [40, -28], [2, -24]].forEach(([x, z], i) => { const n = 3 + i % 3; for (let k = 0; k < n; k++) add(new THREE.CylinderGeometry(1.15, 1.15, .2, 28), mat(i % 2 ? '#d9a441' : '#c97f4b', { metalness: .8, roughness: .35 }), x + (k % 2) * .08, .1 + k * .21, z); C({ type: 'circle', x, z, r: 1.15 }); });
    // Haftnotizen (rutschig) und Mauspad (griffig)
    const zone = (x, z, hx, hz, yaw, name, col, y) => { const m = add(new THREE.BoxGeometry(hx * 2, y, hz * 2), mat(col, { roughness: .95 }), x, y / 2, z, yaw); m.castShadow = false; this.zones0.push({ x, z, hx, hz, c: Math.cos(yaw), s: Math.sin(yaw), surf: name }); };
    zone(-2, -14, 5.5, 5.5, .15, 'papier', '#ffe15a', .05); zone(-6.5, -22, 4.2, 4.2, -.2, 'papier', '#ff8fb3', .05); zone(32, 14, 7.5, 9.5, 0, 'stoff', '#30343a', .12);

    // Reifenspuren
    const N = this.N = 1600, geo = new THREE.BufferGeometry(); this.sp = new Float32Array(N * 12); this.sc = new Float32Array(N * 16); const idx = []; for (let i = 0; i < N; i++) { const a = i * 4; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    geo.setAttribute('position', new THREE.BufferAttribute(this.sp, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('color', new THREE.BufferAttribute(this.sc, 4).setUsage(THREE.DynamicDrawUsage)); geo.setIndex(idx);
    this.skid = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: 2, polygonOffset: true, polygonOffsetFactor: -2 })); this.skid.frustumCulled = false; sc.add(this.skid); this.si = 0; this.last = [null, null];
    // Reifenqualm
    const pc2 = document.createElement('canvas'); pc2.width = pc2.height = 64; const pg = pc2.getContext('2d'), gr = pg.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(.6, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); pg.fillStyle = gr; pg.fillRect(0, 0, 64, 64);
    const pt = new THREE.CanvasTexture(pc2); this.puffs = Array.from({ length: 44 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: pt, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; sc.add(s); return { s, t: 9, vx: 0, vz: 0 }; }); this.pi = 0;
    this.look = new THREE.Vector3(...[START[0], 0, START[1]]); this.acc = 0; this.shake = 0;
  }
  setCar(spec) { this.model?.dispose(); this.spec = spec; this.model = buildCar(spec); this.scene.add(this.model.group); this.setStats(spec.stats); }
  // Gegenstände aufstellen: [{ prop, x, z, yaw }]
  setProps(list) {
    for (const p of this.props) p.model.dispose(); this.terrain = []; this.zones = [...this.zones0]; this.colliders = [...this.fixed]; this.bodies = [this.eraser];
    this.props = list.map(({ prop, x, z, yaw = 0 }) => { const model = buildProp(prop), ph = toPhysics(prop, x, z, yaw); model.group.position.set(x, 0, z); model.group.rotation.y = yaw; this.scene.add(model.group); this.terrain.push(...ph.terrain); this.colliders.push(...ph.colliders); this.zones.push(...ph.zones); if (ph.body) { ph.body.home = { x: ph.body.x, z: ph.body.z, yaw, vx: 0, vz: 0, yawRate: 0 }; this.bodies.push(ph.body); } return { model, ...ph }; });
  }
  setStats(stats) { this.params = Phys.deriveParams(stats); }
  start() { this.flight = this.jumpT = 0; this.jumpText = ''; for (const b of this.bodies) Object.assign(b, b.home); this.model.group.position.y = this.model.group.rotation.z = 0; this.car = Phys.createCar(...START); this.fall = 0; this.best = 0; this.last = [null, null]; this.look.set(START[0], 0, START[1]); }
  surface(x, z) { for (let i = this.zones.length - 1; i >= 0; i--) { const o = this.zones[i]; const dx = x - o.x, dz = z - o.z, a = dx * o.c - dz * o.s, b = dx * o.s + dz * o.c; if (Math.abs(a) < o.hx && Math.abs(b) < o.hz && (!o.round || (a / o.hx) ** 2 + (b / o.hz) ** 2 < 1)) return Phys.SURFACES[o.surf] || Phys.NORMAL; } return Phys.SURFACES?.holz || Phys.NORMAL; }
  update(dt, input) {
    const k = this.car; this.acc = Math.min(this.acc + dt, .1); let hit = 0;
    while (this.acc >= Phys.DT) {
      this.acc -= Phys.DT; if (this.fall) continue;
      Phys.step(k, input, this.params, Phys.DT, k.surf ?? (k.y > .3 ? Phys.NORMAL : this.surface(k.x, k.z))); Phys.collide(k, this.colliders, this.params); hit = Math.max(hit, k.hit || 0); Phys.collideTerrain(k, this.terrain, this.params); hit = Math.max(hit, k.hit || 0); Phys.stepHeight(k, this.terrain, this.params);
      for (const b of this.bodies) { Phys.stepBody(b, Phys.DT); if (Math.abs(b.x) > TABLE.x || Math.abs(b.z) > TABLE.z) Object.assign(b, b.home); }
      if (k.air) this.flight = k.airTime; else if (this.flight) { if (this.flight > .2) { this.jumpText = this.flight.toFixed(1).replace('.', ',') + ' s Flug'; this.jumpT = 1.2; } this.flight = 0; }
      if (Math.abs(k.x) > TABLE.x + .6 || Math.abs(k.z) > TABLE.z + .6) { this.fall = .001; this.fv = 0; }
    }
    const g = this.model.group;
    if (this.fall) { this.fall += dt; this.fv += 130 * dt; k.x += k.vx * dt; k.z += k.vz * dt; g.position.y -= this.fv * dt; g.rotation.z -= dt * 2.4; if (this.fall > 1.1) { this.fall = 0; g.rotation.z = 0; g.position.y = 0; Phys.resetCar(k, ...START); this.last = [null, null]; } }
    if ((this.jumpT -= dt) < 0) this.jumpText = '';
    g.rotation.order = 'YXZ'; g.position.x = k.x; g.position.z = k.z; g.rotation.y = k.yaw; if (!this.fall) { g.position.y = k.y || 0; g.rotation.x = k.slopeRoll || 0; g.rotation.z = k.slopePitch || 0; }
    this.model.body.rotation.x = k.roll || 0; this.model.body.rotation.z = k.pitch || 0; this.model.setSteer(k.steer || 0); this.model.spin((k.wheelSpin || 0) * (this.params.r || .56) / this.model.wheels[0].r);
    this.erMesh.position.set(this.eraser.x, 0, this.eraser.z); this.erMesh.rotation.y = this.eraser.yaw;
    for (const p of this.props) if (p.body) { const b = p.body, c = Math.cos(b.yaw), s = Math.sin(b.yaw), [ox, oz] = p.off; p.model.group.position.set(b.x - ox * c - oz * s, 0, b.z + ox * s - oz * c); p.model.group.rotation.y = b.yaw; }
    if (hit > .15) this.shake = Math.max(this.shake, hit);
    this.marks(dt); this.best = k.drifting ? Math.max(this.best, k.driftTime || 0) : this.best;
    // Kamera: feste Blickrichtung, schaut in Fahrtrichtung voraus
    const c = this.camera, tall = c.aspect < 1, D = tall ? 58 : 50, f = 1 - Math.exp(-dt * 4.5), tx = Math.max(-74, Math.min(74, k.x + k.vx * .16)), tz = Math.max(-44, Math.min(44, k.z + k.vz * .16));
    this.look.x += (tx - this.look.x) * f; this.look.z += (tz - this.look.z) * f; this.shake *= Math.exp(-dt * 9); const sh = this.shake * .7, t = performance.now();
    c.position.set(this.look.x + Math.sin(t * .09) * sh, D * .83, this.look.z + D * .56 + Math.cos(t * .11) * sh); c.lookAt(this.look.x, 0, this.look.z + (tall ? 3 : 0));
    this.sun.position.set(this.look.x - 22, 46, this.look.z - 16); this.sun.target.position.copy(this.look);
  }
  marks(dt) {
    const k = this.car, on = !this.fall && !k.air && (k.skidR || 0) > .12, cy = Math.cos(k.yaw), sy = Math.sin(k.yaw), rear = this.model.wheels.filter(w => !w.front);
    rear.forEach((w, i) => {
      const lx = w.steer.position.x, lz = w.steer.position.z, x = k.x + lx * cy + lz * sy, z = k.z - lx * sy + lz * cy, L = this.last[i];
      if (!on) { this.last[i] = null; return; }
      if (L && Math.hypot(x - L.x, z - L.z) < .5) return;
      const dx = L ? x - L.x : 1, dz = L ? z - L.z : 0, l = Math.hypot(dx, dz) || 1, nx = -dz / l * .2, nz = dx / l * .2, y = Phys.groundHeight(this.terrain, x, z, (k.y || 0) + .8) + .07, cur = { x, y, z, nx, nz, a: Math.min(.55, k.skidR * .6) };
      if (L && l < 6 && Math.abs(y - L.y) < .8) { const q = this.si++ % this.N; this.sp.set([L.x - L.nx, L.y, L.z - L.nz, L.x + L.nx, L.y, L.z + L.nz, x - nx, y, z - nz, x + nx, y, z + nz], q * 12); this.sc.set([.07, .06, .06, L.a, .07, .06, .06, L.a, .07, .06, .06, cur.a, .07, .06, .06, cur.a], q * 16); this.dirty = true; }
      this.last[i] = cur;
      if (k.skidR > .3 && Math.random() < .5) { const p = this.puffs[this.pi++ % this.puffs.length]; p.t = 0; p.vx = k.vx * .15 + (Math.random() - .5) * 4; p.vz = k.vz * .15 + (Math.random() - .5) * 4; p.s.position.set(x, y + .4, z); p.s.visible = true; p.lv = k.driftLevel || 0; }
    });
    if (this.dirty) { this.skid.geometry.attributes.position.needsUpdate = this.skid.geometry.attributes.color.needsUpdate = true; this.dirty = false; }
    for (const p of this.puffs) if (p.s.visible) { p.t += dt; const u = p.t / .7; if (u >= 1) { p.s.visible = false; continue; } p.s.position.x += p.vx * dt; p.s.position.z += p.vz * dt; p.s.position.y += dt * 2; p.s.scale.setScalar(.9 + u * 3.2); p.s.material.opacity = .5 * (1 - u); p.s.material.color.set(['#ffffff', '#bfe3ff', '#ffd48a', '#ff9a7a'][p.lv | 0] || '#fff'); }
  }
}
