// Angelspiel – Überraschungen am Tag: ein Schwarm, der an der Oberfläche springt (dort beißt es viel schneller), und Sternschnuppennächte.
import * as THREE from 'three';
const rnd = (a, b) => a + Math.random() * (b - a), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _d = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0);
export const SHOAL_R = 3.2;

export class Surprises {
  /* hooks: { splash(pos, größe), near(k) = Geräusch, toast(html) } */
  constructor(world, hooks) {
    this.w = world; this.h = hooks; this.day = -1; this.at = null; this.fish = []; this.starsOn = false; this.starT = 4; this.rings = 0;
    const g = new THREE.SphereGeometry(0.5, 7, 5); g.scale(1, 0.34, 0.2); const tail = new THREE.ConeGeometry(0.17, 0.3, 4); tail.scale(1, 1, 0.3); tail.rotateZ(-Math.PI / 2); tail.translate(-0.56, 0, 0);
    const pos = [], nor = []; for (const q of [g.toNonIndexed(), tail.toNonIndexed()]) { pos.push(...q.attributes.position.array); nor.push(...q.attributes.normal.array); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    this.mesh = new THREE.InstancedMesh(geo, new THREE.MeshToonMaterial({ color: '#b9cbd6' }), 8); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.castShadow = false; world.scene.add(this.mesh);
    this.streak = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(18), 3)).setAttribute('color', new THREE.BufferAttribute(new Float32Array(18), 3)), new THREE.LineBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); this.streak.frustumCulled = false; this.streak.visible = false; this.streak.renderOrder = -9; world.scene.add(this.streak);
  }
  /* Neuer Tag: auslosen, was heute passiert */
  plan(day) { this.day = day; this.at = null; this.todo = Math.random() < 0.34 ? rnd(7.5, 18) : 0; this.starsOn = Math.random() < 0.2; this.told = false; }
  /* Ein Platz im Wasser, den man vom Ufer in der Nähe erreicht */
  spot(px, pz) {
    const W = this.w, m = W.map, c = []; for (let i = 0; i < 260; i++) { const x = rnd(2, m.w - 2), z = rnd(2, m.h - 2), d = W.dist[Math.floor(z) * m.w + Math.floor(x)] || 0; if (d < 2.5 || !W.isWaterPoint(x, z)) continue; let shore = 99; for (let a = 0; a < 6.28; a += 0.52) for (let r = 2; r < 9; r += 1) if (r < shore && W.walkable(x + Math.cos(a) * r, z + Math.sin(a) * r)) shore = r; if (shore > 7.5) continue; c.push([Math.hypot(x - px, z - pz) + shore * 0.5, x, z]); }
    c.sort((a, b) => a[0] - b[0]); const k = c.find(q => q[0] > 7) || c[0]; return k ? { x: k[1], z: k[2] } : null;
  }
  start(px, pz, secs = 42) { const s = this.w.frozen ? null : this.spot(px, pz); if (!s) return false; this.at = { ...s, t: secs }; this.next = 0; this.h.toast('<b>Ein Schwarm!</b><small>Siehst du die springenden Fische? Wirf dorthin, da beißt es viel schneller.</small>'); return true; }
  clear() { this.at = null; this.fish.length = 0; this.mesh.count = 0; }
  /* Faktor auf die Wartezeit beim Angeln an dieser Stelle */
  rate(x, z) { return (this.at && Math.hypot(x - this.at.x, z - this.at.z) < SHOAL_R ? 0.3 : 1) * (this.shooting ? 0.8 : 1); }
  update(dt, clock, cam, p, play, day) {
    if (day !== this.day) this.plan(day);
    if (play && this.todo && !this.at && clock.time >= this.todo && clock.time < this.todo + 2) { this.todo = 0; this.start(p.x, p.z); }
    if (this.at) {
      const A = this.at, W = this.w; A.t -= dt; this.next -= dt;
      if (A.t > 0 && this.next <= 0 && this.fish.length < 8) { this.next = rnd(0.12, 0.5); const a = rnd(0, 6.28), r = rnd(0, SHOAL_R - 1), h = rnd(0, 6.28), f = { x: A.x + Math.cos(a) * r, z: A.z + Math.sin(a) * r, h, t: 0, T: rnd(0.55, 0.85), v: rnd(0.7, 1.4), s: rnd(0.24, 0.42) }; if (W.isWaterPoint(f.x, f.z)) { this.fish.push(f); this.h.splash(f, 0.5); if (Math.random() < 0.5) this.h.near(Math.max(0, 1 - Math.hypot(p.x - A.x, p.z - A.z) / 18)); } }
      let n = 0; for (let i = this.fish.length - 1; i >= 0; i--) { const f = this.fish[i]; f.t += dt; const k = f.t / f.T; if (k >= 1) { this.h.splash({ x: f.x + Math.sin(f.h) * f.v * f.T, z: f.z + Math.cos(f.h) * f.v * f.T }, 0.7); this.fish.splice(i, 1); continue; }
        const y = Math.sin(k * Math.PI) * f.T * 0.95, x = f.x + Math.sin(f.h) * f.v * f.t, z = f.z + Math.cos(f.h) * f.v * f.t; _d.set(Math.sin(f.h) * f.v, Math.cos(k * Math.PI) * 2.6, Math.cos(f.h) * f.v).normalize(); _q.setFromUnitVectors(X, _d); _m.compose(_p.set(x, W.surfaceAt(x, z) + y - 0.05, z), _q, _s.setScalar(f.s)); this.mesh.setMatrixAt(n++, _m); }
      this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; if (A.t <= 0 && !this.fish.length) this.clear();
    }
    // Sternschnuppen: klare Nacht, alle paar Sekunden ein Strich am Himmel
    const clear = clock.isNight && (clock.cloudK || 0) < 0.3 && (clock.fogK || 0) < 0.3; this.shooting = this.starsOn && clear; const L = this.streak;
    if (this.shooting && play) { if (!this.told && clock.time > 21.6) { this.told = true; this.h.toast('<b>Sternschnuppennacht</b><small>Heute Nacht beißen die Fische schneller. Schau mal nach oben.</small>'); } this.starT -= dt; if (this.starT <= 0) { this.starT = rnd(2.5, 7); const e = cam.matrixWorld.elements, a = Math.atan2(-e[8], -e[10]) + rnd(-0.6, 0.6), el = rnd(0.2, 0.62); this.sh = { a, el, da: rnd(0.25, 0.5) * (Math.random() < 0.5 ? -1 : 1), de: -rnd(0.06, 0.16), t: 0 }; } }
    if (this.sh) { const s = this.sh; s.t += dt * 1.5; if (s.t > 1.35) { this.sh = null; L.visible = false; } else { L.visible = true; const P = L.geometry.attributes.position, C = L.geometry.attributes.color; for (let i = 0; i < 6; i++) { const k = Math.max(0, Math.min(1, s.t - i * 0.06)), a = s.a + s.da * k, el = s.el + s.de * k, R = 58, b = Math.max(0, 1 - i / 5) * Math.min(1, (1.35 - s.t) * 3); P.setXYZ(i, cam.position.x + Math.sin(a) * Math.cos(el) * R, cam.position.y + Math.sin(el) * R, cam.position.z + Math.cos(a) * Math.cos(el) * R); C.setXYZ(i, b, b, b * 0.9); } P.needsUpdate = C.needsUpdate = true; } }
  }
}
