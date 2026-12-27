// Angelspiel – der Teich am Zelt als Bild: Wasser, Fische, Krümel, Springbrunnen. Steinring und Pflanzen kommen aus region.js („campteich“).
import * as THREE from 'three';
import { OBJECTS, DECO } from './world.js';
import { FISH_BY_ID } from './fishdata.js';
import { VARIANTS } from './variants.js';
import { POND } from './pond.js';
import { shadowMesh, shapeOf, widthOf } from './shadows.js';
const rnd = (a, b) => a + Math.random() * (b - a), WY = 0.2, MAXF = 14, CR = 12, FT = 60;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);

/* Abstand zum nächsten Bach (Mitte), minus halbe Breite */
export function brookDist(m, x, z) {
  let b = 99; for (const s of m.streams || []) for (let i = 1; i < s.p.length; i++) { const [ax, az] = s.p[i - 1], [bx, bz] = s.p[i], dx = bx - ax, dz = bz - az, k = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); b = Math.min(b, Math.hypot(ax + dx * k - x, az + dz * k - z) - (s.w || 1.5) * (s.pool ? 1 : 0.5)); } return b; // Becken sind breiter als der Lauf
}
/* Ebener, freier Platz am Zelt, groß genug für die letzte Stufe, damit der Teich beim Ausbau nicht umzieht */
export function pondSpot(m, world) {
  const t = m.objects.find(o => o.t === 'tent'); if (!t) return null; const H = (x, z) => world.map === m ? world.heightAt(x, z) : (m.elev ? m.elev[(z | 0) * m.w + (x | 0)] : 0) / 10, BL = new Set([4, 5, 6]); let best = null;
  for (const R of [2.45, 2.1, 1.75]) { const q = R + 0.45;
    for (let r = 3; r < 19; r += 0.5) for (let a = 0; a < 40; a++) {
      const w = a / 40 * 6.283, x = t.x + Math.sin(w) * r, z = t.z + Math.cos(w) * r; if (x < q + 1 || z < q + 1 || x > m.w - q - 1 || z > m.h - q - 1) continue; if (brookDist(m, x, z) < q + 0.7) continue; if (m.objects.some(o => !o.camp && Math.hypot(o.x - x, o.z - z) < q + Math.max(0.5, (OBJECTS[o.t]?.radius || 0) * (o.s || 1)) + (o === t ? 1.4 : 0))) continue;
      let lo = 99, hi = -99, ok = true; for (let i = 0; i < 24 && ok; i++) { const b = i / 24 * 6.283, rr = i % 3 ? q : q * 0.5, X = x + Math.sin(b) * rr, Z = z + Math.cos(b) * rr, c = (Z | 0) * m.w + (X | 0); if (m.water[c] || BL.has(m.ground[c])) ok = false; const h = H(X, Z); lo = Math.min(lo, h); hi = Math.max(hi, h); }
      if (!ok || hi - lo > 0.42) continue; const front = Math.abs(Math.atan2(Math.sin(w - (t.r || 0)), Math.cos(w - (t.r || 0)))) < 0.5 && r < 6 ? 5 : 0, s = r + (hi - lo) * 14 + front; if (!best || s < best.s) best = { s, x, z, R };
    }
    if (best) return { x: best.x, z: best.z, r: Math.atan2(t.x - best.x, t.z - best.z), max: best.R };
  }
  return null;
}
export const pondR = (lv, max = 9) => Math.min(max, POND[lv].R);
/* In die Karte stellen: Steinring als Gegenstand, darunter wächst nichts */
export function placePond(m, world, lv) {
  const s = pondSpot(m, world); if (!s) return null; const R = pondR(lv, s.max); OBJECTS.campteich.radius = R + 0.2; const o = { t: 'campteich', x: s.x, z: s.z, r: s.r, s: 1, lv, R, camp: 1 }; m.objects.push(o);
  if (m.deco) for (let z = Math.floor(s.z - R - 1); z <= s.z + R + 1; z++) for (let x = Math.floor(s.x - R - 1); x <= s.x + R + 1; x++) if (x >= 0 && z >= 0 && x < m.w && z < m.h && Math.hypot(x + 0.5 - s.x, z + 0.5 - s.z) < R + 0.75) m.deco[z * m.w + x] |= DECO.BARE;
  return o;
}

export class PondScene {
  constructor(world, scene, hooks = {}) {
    this.w = world; this.h = hooks; this.g = new THREE.Group(); this.g.visible = false; scene.add(this.g); this.fish = []; this.crumbs = []; this.t = 0; this.o = null;
    this.water = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: world.grad })); this.water.receiveShadow = true; this.g.add(this.water);
    Object.assign(this, { sh: shadowMesh(MAXF) }); this.g.add(this.sh.mesh);
    this.rings = Array.from({ length: 7 }, () => { const r = new THREE.Mesh(new THREE.RingGeometry(0.84, 1, 22).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#e6f8fb', transparent: true, opacity: 0, depthWrite: false })); r.visible = false; r.renderOrder = 4; this.g.add(r); return { r, t: 1, s: 1 }; });
    this.cm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.04, 0.06), new THREE.MeshToonMaterial({ color: '#efcf94', gradientMap: world.grad }), CR); this.cm.count = 0; this.cm.frustumCulled = false; this.g.add(this.cm);
    const f = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(FT * 3), 3)); this.fount = new THREE.Points(f, new THREE.PointsMaterial({ size: 0.07, color: '#e8f8ff', transparent: true, opacity: 0.85, depthWrite: false })); this.fount.frustumCulled = false; this.g.add(this.fount);
  }
  /* o = Gegenstand aus placePond (oder null), list = save.pond.fish */
  set(o, list) {
    this.o = o; this.g.visible = !!o; if (!o) return; const R = this.R = o.R; this.y = this.w.heightAt(o.x, o.z) + WY; this.g.position.set(o.x, this.y, o.z);
    const n = 40, rows = 5, P = [], C = [], I = [], a = new THREE.Color('#74c6c8'), b = new THREE.Color('#2b8298'), c = new THREE.Color(); for (let j = 0; j <= rows; j++) for (let i = 0; i < n; i++) { const w = i / n * 6.283, r = R * j / rows; P.push(Math.sin(w) * r, 0, Math.cos(w) * r); c.copy(b).lerp(a, Math.pow(j / rows, 2.4)); C.push(c.r, c.g, c.b); if (j) { const p = (j - 1) * n, q = j * n, k = (i + 1) % n; I.push(p + i, q + i, q + k, p + i, q + k, p + k); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); this.water.geometry.dispose(); this.water.geometry = g; this.fount.visible = o.lv >= 4; this.sync(list);
  }
  sync(list) {
    const old = this.fish; this.fish = list.slice(0, MAXF).map(d => { const k = old.find(f => f.d === d); if (k) return k; const L = FISH_BY_ID[d.id].look || {}, V = d.v && VARIANTS[d.v], len = Math.min(this.R * 0.7, 0.5 + d.len / 100 * 0.72), a = rnd(0, 6.28), r = Math.sqrt(Math.random()) * this.R * 0.75;
      const back = new THREE.Color(V ? V.back : L.back || '#4a5a4a'), side = new THREE.Color(V ? V.side : L.side || '#c0c0a8'); if (!V) { back.multiplyScalar(1.15); side.lerp(back, 0.2); }
      return { d, len, w: widthOf(d.id), shape: shapeOf(d.id), back, side, rare: V ? 1 : 0, x: Math.sin(a) * r, z: Math.cos(a) * r, h: rnd(0, 6.28), sp: 0.2, tx: 0, tz: 0, t: 0, rest: 0, ph: rnd(0, 6.28), a: 0, k: rnd(0.8, 1.25) }; });
    if (old.length && this.fish.length > old.length) { const f = this.fish.at(-1); this.ring(f.x, f.z, 1.6); if (this.h.splash) this.h.splash(0.8); }
  }
  ring(x, z, s = 1) { const r = this.rings.find(q => q.t >= 1) || this.rings[0]; r.t = 0; r.s = s; r.r.position.set(x, 0.02, z); r.r.visible = true; }
  feed() { this.crumbs = Array.from({ length: CR }, (_, i) => { const a = rnd(0, 6.28), r = Math.sqrt(Math.random()) * this.R * 0.72; return { x: Math.sin(a) * r, z: Math.cos(a) * r, y: 1.2 + i * 0.09, l: 14 }; }); this.fedT = 0; }
  near(x, z, rot) { const o = this.o; if (!o) return false; const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz); return d < this.R + 1.7 && (d < this.R + 0.8 || (Math.sin(rot) * dx + Math.cos(rot) * dz) / d > 0.1); }
  update(dt, px, pz) {
    const o = this.o; if (!o) return; if (Math.hypot(o.x - px, o.z - pz) > 30) { this.g.visible = false; return; } this.g.visible = true; this.t += dt; const U = this.sh.mat.uniforms, day = Math.min(1, this.w.daylight ?? 1), R = this.R; U.uT.value = this.t; U.uL.value = (o.lv >= 3 ? 0.5 : 0.32) + (o.lv >= 3 ? 0.5 : 0.68) * day;
    for (const c of this.crumbs) { c.l -= dt; if (c.y > 0) { c.y -= dt * 2.6; if (c.y <= 0) { c.y = 0; this.ring(c.x, c.z, 0.5); } } } this.crumbs = this.crumbs.filter(c => c.l > 0); let n = 0;
    for (const f of this.fish) {
      f.t += dt; f.a = Math.min(1, f.a + dt); const lim = Math.max(0.2, R - 0.22 - f.len * 0.42); let sp = (0.16 + f.len * 0.16) * f.k, turn = 1.7, best = null, bd = 9;
      for (const c of this.crumbs) if (c.y <= 0) { const d = Math.hypot(c.x - f.x, c.z - f.z); if (d < bd) { bd = d; best = c; } }
      if (best) { f.tx = best.x; f.tz = best.z; f.rest = 0; sp = 0.9 * f.k; turn = 4.5; if (Math.hypot(best.x - f.x - Math.sin(f.h) * f.len * 0.4, best.z - f.z - Math.cos(f.h) * f.len * 0.4) < 0.16 || bd < 0.12) { best.l = 0; this.ring(best.x, best.z, 0.8); if (this.h.eat) this.h.eat(); } }
      else if (Math.hypot(f.tx - f.x, f.tz - f.z) < 0.25 || f.t > 8) { f.t = 0; f.rest = Math.random() < 0.4 ? rnd(0.8, 3) : 0; const a = rnd(0, 6.28), r = Math.sqrt(Math.random()) * lim; f.tx = Math.sin(a) * r; f.tz = Math.cos(a) * r; }
      if (f.rest > 0) { f.rest -= dt; sp *= 0.1; } const wh = Math.atan2(f.tx - f.x, f.tz - f.z), dh = Math.atan2(Math.sin(wh - f.h), Math.cos(wh - f.h)); f.h += dh * Math.min(1, dt * turn); f.sp += (sp * (Math.abs(dh) > 1.4 ? 0.45 : 1) - f.sp) * Math.min(1, dt * 3); f.x += Math.sin(f.h) * f.sp * dt; f.z += Math.cos(f.h) * f.sp * dt; const d = Math.hypot(f.x, f.z); if (d > lim) { f.x *= lim / d; f.z *= lim / d; } if (o.lv >= 4 && d < 0.42) { const k = 0.42 / (d || 0.01); f.x *= k; f.z *= k; }
      _q.setFromAxisAngle(_up, f.h); _m.compose(_p.set(f.x, 0.012 + n * 0.0015, f.z), _q, _s.set(f.len * f.w, 1, f.len)); this.sh.mesh.setMatrixAt(n, _m); const lit = f.rare ? Math.min(2, 0.95 / U.uL.value) : 1; this.sh.aA.setXYZW(n, f.a * 0.96, 3.5 + Math.min(14, f.sp * 12), f.shape, f.ph); this.sh.aB.setXYZ(n, f.back.r * lit, f.back.g * lit, f.back.b * lit); this.sh.aS.setXYZ(n, f.side.r * lit, f.side.g * lit, f.side.b * lit); n++;
      if (Math.random() < dt * 0.02) this.ring(f.x, f.z, 0.7);
    }
    this.sh.mesh.count = n; if (n) { this.sh.mesh.instanceMatrix.needsUpdate = true; this.sh.aA.needsUpdate = this.sh.aB.needsUpdate = this.sh.aS.needsUpdate = true; }
    n = 0; for (const c of this.crumbs) { _m.makeTranslation(c.x, c.y + 0.02, c.z); this.cm.setMatrixAt(n++, _m); } this.cm.count = n; this.cm.instanceMatrix.needsUpdate = true;
    for (const r of this.rings) if (r.t < 1) { r.t = Math.min(1, r.t + dt * 1.3); const k = 0.06 + r.t * 0.34 * r.s; r.r.scale.set(k, k, k); r.r.material.opacity = (1 - r.t) * 0.7 * (0.35 + 0.65 * day); if (r.t >= 1) r.r.visible = false; }
    if (o.lv >= 4) { const A = this.fount.geometry.attributes.position; for (let i = 0; i < FT; i++) { const q = (this.t * 0.95 + i / FT * 7.3) % 1, a = i * 2.4, s = 0.24 + (i % 3) * 0.13; A.setXYZ(i, Math.sin(a) * s * q * 1.5, 0.72 + q * 1.45 - q * q * 2.15, Math.cos(a) * s * q * 1.5); } A.needsUpdate = true; this.fount.material.opacity = 0.3 + 0.55 * day; if ((this.ft = (this.ft || 0) + dt) > 0.5) { this.ft = 0; const a = rnd(0, 6.28); this.ring(Math.sin(a) * 0.6, Math.cos(a) * 0.6, 0.8); } }
  }
}
