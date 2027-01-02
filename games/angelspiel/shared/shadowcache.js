// Angelspiel – ruhige Schatten: Die Landschaft wird nur neu berechnet, wenn sich die Figur ein Stück bewegt hat oder die Sonne
// gewandert ist, und liegt sonst als fertige Karte bereit. Figur und Boot kommen in jedem Bild frisch dazu, ihr Schatten ruckelt also nicht.
import * as THREE from 'three';

const R = new THREE.Vector3(), U = new THREE.Vector3(), T = new THREE.Vector3(), Q = new THREE.Vector3();
const EDGE = 0.04;                 // so weit (Anteil der Karte) darf die Figur aus der Mitte laufen
const SUN = Math.cos(0.45 * Math.PI / 180), MAX_AGE = 0.6;

export class ShadowCache {
  /* movers: () => Liste der Objekte, die sich in jedem Bild bewegen */
  constructor(renderer, world, movers) {
    this.r = renderer; this.w = world; this.movers = movers; this.dir = new THREE.Vector3(); this.at = new THREE.Vector3(1e9, 0, 0); this.age = 9; this.stale = true; this.count = 0; world.shadowCache = this;
    const sm = renderer.shadowMap; this.orig = sm.render; sm.autoUpdate = true; sm.render = (lights, scene, cam) => this.render(lights, scene, cam);
  }
  invalidate() { this.stale = true; }
  /* Vor jedem Bild: Schattenkarte ausrichten. Sie rastet auf ganze Bildpunkte ein, damit Kanten beim Nachrücken stehen bleiben. */
  follow(dt, p) {
    const w = this.w, L = w.sun, D = w.sunDir, r = w.shadowR, tx = 2 * r / L.shadow.mapSize.x; if (!D) return; this.age += dt;
    if (this.stale || this.age > MAX_AGE || D.dot(this.dir) < SUN || Q.copy(p).sub(this.at).lengthSq() > (2 * r * EDGE) ** 2) {
      this.stale = true; this.age = 0; this.dir.copy(D); this.at.copy(p);
      const ax = Math.round(p.x / 24) * 24, az = Math.round(p.z / 24) * 24; R.set(D.z, 0, -D.x).normalize(); U.crossVectors(D, R).normalize(); Q.set(p.x - ax, p.y, p.z - az);
      this.pos = this.pos || new THREE.Vector3(); this.pos.set(ax, 0, az).addScaledVector(R, Math.round(Q.dot(R) / tx) * tx).addScaledVector(U, Math.round(Q.dot(U) / tx) * tx).addScaledVector(D, Math.round(Q.dot(D)));
    }
    L.target.position.copy(this.pos); L.target.updateMatrixWorld(); L.position.copy(this.pos).addScaledVector(this.dir, 80); L.updateMatrixWorld();
    this.p = this.p || new THREE.Vector3(); this.p.copy(p);
  }
  /* Wo steht die Figur in der Schattenkarte? Danach richten sich das Ausblenden am Rand (verpackt in shadow.radius) und der Ausschnitt, den ihr Schatten höchstens berührt */
  _place(sh, n) {
    sh.updateMatrices(this.w.sun); Q.copy(this.p).applyMatrix4(sh.matrix); const pack = v => Math.round(THREE.MathUtils.clamp(v - 0.5, -0.45, 0.45) * 1000) + 500, m = Math.ceil((this.reach || 5.5) * n / (2 * this.w.shadowR)), c = v => Math.round(THREE.MathUtils.clamp(v, 0, n));
    sh.radius = pack(Q.x) * 1000 + pack(Q.y); this.w._water(u => { if (u.uSr) u.uSr.value = sh.radius; }); this.last = this.box; this.box = [c(Q.x * n - m), c(Q.y * n - m), c(Q.x * n + m), c(Q.y * n + m)];
  }
  /* Ausschnitt [x0, y0, x1, y1] in Bildpunkten kopieren (Farbe und Tiefe) */
  _blit(a, b, q) {
    const r = this.r, gl = r.getContext(), P = r.properties, st = r.state; st.bindFramebuffer(gl.FRAMEBUFFER, P.get(b).__webglFramebuffer); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, P.get(a).__webglFramebuffer); // Lesen am Zwischenspeicher von three vorbei binden, der verfolgt es nicht
    st.setScissorTest(false); gl.blitFramebuffer(...q, ...q, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
  }
  render(lights, scene, cam) {
    const r = this.r, sun = this.w.sun, sh = sun.shadow; if (scene !== this.w.scene || !lights.includes(sun) || !this.pos) return this.orig.call(r.shadowMap, lights, scene, cam);
    const old = r.getRenderTarget(), move = this.movers().filter(Boolean), cast = [];
    for (const g of move) g.traverse(o => { if (o.castShadow) cast.push(o); });
    if (!sh.map || this.map !== sh.map) this.stale = true; const n = sh.mapSize.x; this._place(sh, n);
    if (this.stale) {
      for (const o of cast) o.castShadow = false; this.orig.call(r.shadowMap, lights, scene, cam); for (const o of cast) o.castShadow = true;
      if (this.map !== sh.map) { this.map = sh.map; this.copy?.dispose(); this.copy = new THREE.WebGLRenderTarget(n, n, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); r.initRenderTarget(this.copy); }
      this._blit(sh.map, this.copy, [0, 0, n, n]); this.stale = false; this.count++;
    } else { const a = this.last || this.box, b = this.box; this._blit(this.copy, sh.map, [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]); }
    const clear = r.clear; r.clear = () => { }; try { for (const g of move) if (g.visible && (!g.parent || g.parent.visible)) this.orig.call(r.shadowMap, [sun], g, cam); } finally { r.clear = clear; }
    r.setRenderTarget(old);
  }
}
/* Dünne Teile (Rute, Schnurführung) werfen einen etwas dickeren Schatten, sonst zerfällt er in einzelne Punkte */
export const FAT = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
FAT.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <beginnormal_vertex>\n#include <begin_vertex>\n transformed += normalize(objectNormal) * 0.022;'); };
