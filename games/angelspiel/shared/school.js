// Angelspiel – sichtbare Fische: Schatten im Wasser, die wirklich gefangen werden können.
// Jeder Schatten hat Art und Größe. Er schwimmt zum Köder, wenn der ihm schmeckt, und flieht bei Lärm.
import * as THREE from 'three';
import { WATER_Y } from './world.js';
import { BAITS, FISH_BY_ID, pickFish } from './fishdata.js';
const MAXN = 22, rnd = (a, b) => a + Math.random() * (b - a);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
const angD = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
export const shadowLen = d => 0.66 + d.len / 100 * 1.25;

function fishShape() { // Umriss von oben, Länge 1 entlang +z (Kopf vorn)
  const L = [[0.5, 0.0], [0.46, 0.05], [0.36, 0.105], [0.2, 0.135], [0.02, 0.13], [-0.16, 0.085], [-0.3, 0.04], [-0.36, 0.028]], pos = [];
  for (let i = 0; i < L.length - 1; i++) { const [z0, w0] = L[i], [z1, w1] = L[i + 1]; pos.push(-w0, 0, z0, w0, 0, z0, w1, 0, z1, -w0, 0, z0, w1, 0, z1, -w1, 0, z1); }
  pos.push(0, 0, -0.33, 0.11, 0, -0.52, 0, 0, -0.44, 0, 0, -0.33, 0, 0, -0.44, -0.11, 0, -0.52);        // Schwanzflosse
  pos.push(0.12, 0, 0.18, 0.23, 0, 0.04, 0.12, 0, 0.08, -0.12, 0, 0.18, -0.12, 0, 0.08, -0.23, 0, 0.04); // Brustflossen
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return g;
}

export class School {
  constructor(world, scene) {
    this.world = world; this.list = []; this.count = 14; this.getEnv = () => ({}); this.t = 0; this.strength = 0.74;
    const g = fishShape(); this.aA = new THREE.InstancedBufferAttribute(new Float32Array(MAXN * 2), 2); g.setAttribute('aA', this.aA);
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uC: { value: new THREE.Color('#04121c') } },
      vertexShader: `attribute vec2 aA; varying float vA; uniform float uT; void main(){ vA = aA.x; vec3 p = position; float k = clamp(0.42 - p.z, 0.0, 1.0); p.x += sin(uT*aA.y + p.z*5.0 + instanceMatrix[3].x*3.0) * 0.13 * k*k; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0); }`,
      fragmentShader: `varying float vA; uniform vec3 uC; void main(){ gl_FragColor = vec4(uC, vA); }`
    });
    this.mesh = new THREE.InstancedMesh(g, this.mat, MAXN); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; this.mesh.count = 0; scene.add(this.mesh);
  }
  reset() { this.list.length = 0; this.cells = null; }
  env() { const e = this.getEnv() || {}; return { species: this.world.map.species, waterType: this.world.map.waterType || 'pond', phase: e.phase, season: e.season, weather: e.weather, current: this.world.map.waterType === 'river' }; }
  depth(x, z) { const w = this.world, m = w.map, cx = Math.floor(x), cz = Math.floor(z); return cx >= 0 && cz >= 0 && cx < m.w && cz < m.h ? (m.water[cz * m.w + cx] ? w.dist[cz * m.w + cx] || 1 : 0) : w.castWater(x, z) ? 6 : 0; }
  free(x, z) { return this.depth(x, z) >= 1 && this.world.castWater(x, z); }
  _cells() { const m = this.world.map, c = []; for (let z = 0; z < m.h; z++) for (let x = 0; x < m.w; x++) if (m.water[z * m.w + x] && this.world.dist[z * m.w + x] >= 1.5) c.push([x + 0.5, z + 0.5]);
    this.calm = []; const [fx, fz] = this.world.eddyDir || [0, 0]; for (const e of this.world.eddies || []) { const x = e.x + fx * e.len * 0.4, z = e.z + fz * e.len * 0.4; if (this.free(x, z)) this.calm.push([x, z]); }
    return c; }
  spawn(x, z, data) {
    if (!data) { const b = BAITS[(Math.random() * BAITS.length) | 0]; data = pickFish({ ...this.env(), bait: b.id, depth: Math.min(6, this.depth(x, z)) }); if (!data) return null; }
    const f = { x, z, h: Math.random() * 6.28, sp: 0.4, data, len: shadowLen(data), w: Math.max(0.42, Math.min(1.5, (FISH_BY_ID[data.id].look?.h || 0.34) / 0.34)), state: 'wander', t: 0, a: 0, tx: x, tz: z, beat: 6 };
    if (data.id === 'eel') f.w = 0.34; this.list.push(f); return f;
  }
  /* Welcher Fisch interessiert sich für den Köder? pos = Pose, ctx = Angel-Kontext */
  choose(pos, ctx) {
    let best = null, sum = 0; const c = [];
    for (const f of this.list) {
      if (f.state !== 'wander') continue; const d = Math.hypot(f.x - pos.x, f.z - pos.z); if (d > 6.5) continue;
      const F = FISH_BY_ID[f.data.id], w = (F.bait[ctx.bait] || 0) * (F.times[ctx.phase] ?? 1) * (F.seasons[ctx.season] ?? 1) / (0.6 + d * 0.45);
      if (w > 0.06) { c.push([f, w]); sum += w; }
    }
    if (!sum || Math.random() > Math.min(0.94, 0.35 + sum * 0.75)) return null;
    let r = Math.random() * sum; for (const [f, w] of c) { best = f; r -= w; if (r <= 0) break; }
    return best;
  }
  arrive(pos, data) { // Fisch kommt aus der Ferne dazu
    for (let i = 0; i < 24; i++) { const a = Math.random() * 6.283, r = rnd(3.5, 5.5), x = pos.x + Math.sin(a) * r, z = pos.z + Math.cos(a) * r; if (this.free(x, z)) { if (this.list.length >= MAXN) this.list.shift(); return this.spawn(x, z, data); } }
    return null;
  }
  come(f, pos) { f.state = 'come'; f.target = pos; f.t = 0; }
  scare(pos, r = 1.1) { let n = 0; for (const f of this.list) if (f.state === 'wander' && Math.hypot(f.x - pos.x, f.z - pos.z) < r) { this.flee(f, pos); n++; } return n; }
  flee(f, pos) { f.state = 'flee'; f.t = 0; f.h = Math.atan2(f.x - pos.x, f.z - pos.z) + rnd(-0.5, 0.5); }
  release(f) { if (f && f.state !== 'flee') { f.state = 'wander'; f.t = 9; f.target = null; } }
  remove(f) { const i = this.list.indexOf(f); if (i >= 0) this.list.splice(i, 1); }

  update(dt, px, pz) {
    const w = this.world; this.t += dt; this.mat.uniforms.uT.value = this.t;
    if (w.frozen || !w.map) { this.mesh.visible = false; return; } this.mesh.visible = true;
    if (!this.cells) this.cells = this._cells();
    const want = Math.min(this.count, Math.ceil(this.cells.length / 9));
    if (this.list.length < want && this.cells.length) {
      const first = this.list.length < want * 0.6;
      for (let k = 0; k < 6; k++) { const src = this.calm.length && Math.random() < 0.35 ? this.calm : this.cells, c = src[(Math.random() * src.length) | 0], d = Math.hypot(c[0] - px, c[1] - pz); if (d < 26 && (first || d > 7)) { this.spawn(c[0], c[1]); break; } }
    }
    let n = 0;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const f = this.list[i]; f.t += dt; const far = Math.hypot(f.x - px, f.z - pz);
      if (f.state === 'wander' && far > 34) { this.list.splice(i, 1); continue; }
      let sp = 0.35 + f.len * 0.22, turn = 1.6;
      if (f.state === 'wander') {
        if (Math.hypot(f.tx - f.x, f.tz - f.z) < 0.6 || f.t > 7) { f.t = 0; f.rest = Math.random() < 0.35 ? rnd(0.8, 2.6) : 0; for (let k = 0; k < 8; k++) { const a = f.h + rnd(-1.5, 1.5), r = rnd(2, 5), x = f.x + Math.sin(a) * r, z = f.z + Math.cos(a) * r; if (this.free(x, z)) { f.tx = x; f.tz = z; break; } if (k === 7) { const c = this.cells[(Math.random() * this.cells.length) | 0]; f.tx = c[0]; f.tz = c[1]; } } }
        if (f.rest > 0) { f.rest -= dt; sp *= 0.12; }
        const calm = this.calm.length ? w.eddyAt(f.x, f.z) : 0; if (calm > 0.2 && !(f.leave > 0)) { const [fx, fz] = w.eddyDir; f.tx = f.x - fx * 2; f.tz = f.z - fz * 2; sp *= 0.1; f.t = Math.min(f.t, 6); f.stay = (f.stay ?? rnd(8, 25)) - dt; if (f.stay < 0) { f.stay = undefined; f.leave = 8; f.t = 9; } } else f.leave = (f.leave || 0) - dt; // steht im Kehrwasser, Kopf gegen die Strömung
        if (this.onRise && far < 20 && Math.random() < dt * 0.05) this.onRise(f); // kommt kurz an die Oberfläche
      } else if (f.state === 'come') {
        const d = Math.hypot(f.target.x - f.x, f.target.z - f.z); f.tx = f.target.x; f.tz = f.target.z; turn = 3.2; sp = d > 1.6 ? 1.15 + f.len * 0.3 : 0.45;
        const stop = f.len * 0.5 + 0.1; if (d < stop + 0.12) { f.state = 'inspect'; f.t = 0; }
      } else if (f.state === 'inspect') { // langsam vor und zurück am Köder
        f.tx = f.target.x; f.tz = f.target.z; const d = Math.hypot(f.tx - f.x, f.tz - f.z), goal = f.len * 0.5 + 0.12 + Math.max(0, Math.sin(f.t * 1.9)) * 0.28; sp = (d - goal) * 2.4; turn = 3;
      } else if (f.state === 'flee') { sp = 4.2 * Math.max(0.2, 1 - f.t * 0.6); f.tx = f.x + Math.sin(f.h) * 3; f.tz = f.z + Math.cos(f.h) * 3; if (f.t > 1.6) { f.state = 'wander'; f.t = 9; } }
      if (f.state !== 'hooked') {
        const wantH = Math.atan2(f.tx - f.x, f.tz - f.z); f.h += angD(f.h, wantH) * Math.min(1, dt * turn); f.sp += (sp - f.sp) * Math.min(1, dt * 3);
        const nx = f.x + Math.sin(f.h) * f.sp * dt, nz = f.z + Math.cos(f.h) * f.sp * dt;
        if (this.free(nx, nz)) { f.x = nx; f.z = nz; } else { f.h += 2.4 * dt * (i & 1 ? 1 : -1); if (f.state === 'wander') f.t = 9; if (f.state === 'flee') f.t = 2; }
      }
      f.a = Math.min(1, f.a + dt * 0.8); f.beat = 4 + Math.min(16, Math.abs(f.sp) * 7);
      if (n < MAXN) {
        const dep = this.depth(f.x, f.z), al = f.a * this.strength * (f.state === 'wander' ? Math.max(0.55, 1 - dep * 0.09) : 1);
        _q.setFromAxisAngle(_up, f.h); _m.compose(_p.set(f.x, WATER_Y + 0.012, f.z), _q, _s.set(f.len * f.w, 1, f.len)); this.mesh.setMatrixAt(n, _m); this.aA.setXY(n, al, f.beat); n++;
      }
    }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; this.aA.needsUpdate = true;
  }
}
