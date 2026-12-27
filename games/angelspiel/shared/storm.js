// Angelspiel – Wetterereignisse: Blitz und Donner, Wellen je nach Wind, Regenbogen nach dem Schauer, Schneefall.
// Jedes Bild nach applyEnvironment() aufrufen.
import * as THREE from 'three';

export const EVENTS = { // Hinweis beim Aufziehen
  thunder: ['Ein Gewitter zieht auf', 'Vor dem Donner werden die Räuber munter: Raubfische beißen besser, jeder Fang bringt mehr.'],
  storm: ['Sturm!', 'Hohe Wellen wühlen das Wasser auf. Raubfische beißen besser, jeder Fang bringt mehr.'],
  snow: ['Es schneit', '']
};
export const STORM_BONUS = 0.25;
export const isStormy = w => w === 'thunder' || w === 'storm';
const rnd = (a, b) => a + Math.random() * (b - a);

export class StormFx {
  constructor(world, onThunder) {
    this.w = world; this.onThunder = onThunder; this.next = 3; this.flash = 0; this.bow = 0; this.wet = 0; this.sw = 0.03; this.su = 0.05; this.boom = [];
    this.bolt = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#f4f0ff', fog: false, transparent: true })); this.bolt.visible = false; this.bolt.frustumCulled = false; world.scene.add(this.bolt);
    // Regenbogen: Halbring mit Farbverlauf, steht der Sonne gegenüber
    const g = new THREE.RingGeometry(0.84, 1, 48, 8, 0, Math.PI), P = g.attributes.position, col = new Float32Array(P.count * 3), C = new THREE.Color();
    for (let i = 0; i < P.count; i++) { const k = (Math.hypot(P.getX(i), P.getY(i)) - 0.84) / 0.16; C.setHSL(0.78 * (1 - k), 0.85, 0.5).multiplyScalar(Math.max(0, Math.sin(k * Math.PI))); col.set([C.r, C.g, C.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); this.rainbow = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide, opacity: 0 }));
    this.rainbow.frustumCulled = false; this.rainbow.visible = false; this.rainbow.renderOrder = -8; world.scene.add(this.rainbow); this._white = new THREE.Color('#dfe4ff');
  }
  /* Blitz am Horizont: nur ein weiches Aufleuchten, kein Flackern, frühestens alle sieben Sekunden */
  strike(cam) {
    const a = Math.atan2(-(cam.matrixWorld.elements[8]), -(cam.matrixWorld.elements[10])) + rnd(-0.7, 0.7), d = rnd(42, 80), bx = cam.position.x + Math.sin(a) * d, bz = cam.position.z + Math.cos(a) * d, p = []; let x = bx + rnd(-6, 6), z = bz, y = 34;
    const go = (x0, y0, z0, y1, w) => { let X = x0, Y = y0, Z = z0; while (Y > y1) { const nx = X + rnd(-w, w), ny = Y - rnd(1.4, 3), nz = Z + rnd(-w, w) * 0.4; for (const o of [0, 0.12]) p.push(X + o, Y, Z, nx + o, ny, nz); if (w > 1 && Math.random() < 0.16) go(nx, ny, nz, Math.max(y1, ny - rnd(5, 9)), 0.9); X = nx; Y = ny; Z = nz; } };
    go(x, y, z, 0, 1.5); this.bolt.geometry.dispose(); this.bolt.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); this.flash = 1; this.boltT = 0.22; const near = 1 - (d - 42) / 60; this.boom.push([0.5 + d / 45, near]);
  }
  update(dt, clock, cam) {
    const W = this.w, bolt = clock.boltK || 0, st = clock.stormK || 0, wind = Math.min(1, clock.windK || 0), s = 1 - Math.exp(-dt * 0.8);
    // Wellen
    this.sw += (0.034 + 0.06 * wind + 0.16 * st + 0.03 * bolt - this.sw) * s; this.su += (0.06 + 0.08 * wind + 0.13 * st + 0.03 * bolt - this.su) * s; W.setWaves(this.sw, this.su); W.gale = st + wind * 0.35; W.snowK = clock.snowK || 0;
    // Gewitter
    if (bolt > 0.6) { this.next -= dt; if (this.next <= 0) { this.next = rnd(7, 15); this.strike(cam); } } else this.next = Math.min(this.next, 3);
    for (let i = this.boom.length - 1; i >= 0; i--) if ((this.boom[i][0] -= dt) <= 0) { this.onThunder(this.boom[i][1]); this.boom.splice(i, 1); }
    this.boltT = Math.max(0, (this.boltT || 0) - dt); this.bolt.visible = this.boltT > 0; this.bolt.material.opacity = Math.min(1, this.boltT * 8);
    this.flash *= Math.exp(-dt * 4.5); const f = this.flash; if (f > 0.01) { W.hemi.intensity += f * 1.1; if (W.scene.background?.isColor) W.scene.background.lerp(this._white, f * 0.45); W.scene.fog.color.lerp(this._white, f * 0.3); }
    // Regenbogen: wenn nach Regen die Sonne herauskommt
    const rain = clock.rainK || 0, sunny = clock.weather === 'sun' && clock.time > 7 && clock.time < 19.5; if (rain > 0.7) this.wet = 1; if (this.wet && rain < 0.35 && sunny) { this.wet = 0; this.bowT = 40; } if (rain < 0.05 && !this.bowT) this.wet = 0;
    this.bowT = Math.max(0, (this.bowT || 0) - dt); const want = this.bowT > 0 && sunny && rain < 0.4 ? Math.min(1, this.bowT / 8) : 0; this.bow += (want - this.bow) * (1 - Math.exp(-dt * 0.6)); const R = this.rainbow; R.visible = this.bow > 0.01;
    if (R.visible) { R.material.opacity = this.bow * 0.42; const D = W.sunDir, l = Math.hypot(D.x, D.z) || 1, x = -D.x / l, z = -D.z / l; R.position.set(cam.position.x + x * 95, -6, cam.position.z + z * 95); R.scale.setScalar(52); R.rotation.y = Math.atan2(x, z) + Math.PI; }
  }
}
