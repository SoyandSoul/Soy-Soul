// Fahren in einer 3D-Karte: Splats als Welt, Hindernisse aus der Höhenkarte, feste Kamera oder Verfolgerkamera.
import * as THREE from '../lib/three.module.min.js';
import { FotoFahrt } from './fotofahrt.js?v=0.13';
import { raumStrecke } from '../shared/raumstrecke.js?v=0.13';
import { SplatBild } from './splats.js?v=0.13';
import { Verfolger, Fest } from './verfolger.js?v=0.13';
import { inPoly } from '../shared/strecke.js?v=0.13';

export const skaliere = (P, k) => P.map(([x, z]) => [x * k, z * k]);
/** Unsichtbarer Körper in der Form eines Hindernisses, für Tiefe und Antippen */
export function koerper(pts, h, mat) { const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))), g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2); return new THREE.Mesh(g, mat); }

export class RaumFahrt extends FotoFahrt {
  constructor(env) {
    super(env); this.bild.removeFromParent(); this.bild = null; this.welt = null; this.camera.near = 1; this.camera.far = 3000; this.kulisse = new THREE.Group(); this.scene.add(this.kulisse); this.skid.renderOrder = 4; this.skid.material.toneMapped = false; this.scene.background = new THREE.Color('#26282b');
    this.folge = new Verfolger(); this.fest = new Fest({ yaw: 0, neigung: .9, abstand: 60 }); this.kam = 'verfolger';
  }
  /** karte: { splats, info } in echten cm. bild: schon gebautes SplatBild derselben Splats, sonst entsteht eines. */
  setRaum({ splats, info }, bild = null) {
    const k = this.k = 7 / info.autocm, fl = this.flaeche = skaliere(info.flaeche, k); this.info = info; if (this.eigen) this.bild?.dispose(); else this.bild?.netz.removeFromParent(); this.eigen = !bild; this.bild = bild || new SplatBild(splats, info.flaeche); this.bild.netz.scale.setScalar(k); this.bild.mat.uniforms.klar.value = 1; this.scene.add(this.bild.netz);
    for (const m of [...this.kulisse.children]) { m.geometry.dispose(); m.material.dispose(); m.removeFromParent(); }
    // Die Tischplatte fängt den Schatten der Autos
    const boden = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(fl.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: .42, depthWrite: false })); boden.receiveShadow = true; boden.position.y = .02; boden.renderOrder = 3; boden.material.toneMapped = false; this.kulisse.add(boden);
    // Hindernisse: für die Physik, und unsichtbar in die Tiefe, damit Schatten, Spuren und Qualm nicht durch sie hindurch zu sehen sind
    this.fixed = info.hindernisse.map(o => ({ type: 'poly', pts: skaliere(o.pts, k), h: o.h * k })); for (const o of this.fixed) { const m = koerper(o.pts, o.h, new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true })); m.renderOrder = -4; this.kulisse.add(m); }
    const n = fl.length; let dreh = 0; fl.forEach((a, i) => { const b = fl[(i + 1) % n]; dreh += a[0] * b[1] - b[0] * a[1]; }); dreh = Math.sign(dreh); if (info.wand) fl.forEach((a, i) => { const b = fl[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, d = 3; this.fixed.push({ type: 'box', x: (a[0] + b[0]) / 2 + dz / l * d * dreh, z: (a[1] + b[1]) / 2 - dx / l * d * dreh, hx: l / 2 + d, hz: d, yaw: Math.atan2(-dz, dx) }); });
    for (const g of [...this.band.children]) { g.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); g.removeFromParent(); }
    ({ karte: this.karte, welt: this.welt } = raumStrecke(info)); this.torbilder = null; if (this.welt.frei) this.torbau(); this.skid.geometry.attributes.color.array.fill(0); this.skid.geometry.attributes.position.array.fill(0); this.dirty = true; this.rauch.leer(); this.si = 0; this.last = [null, null]; this.gitter(); this.setProps([]); this.fest.sicht = { ...info.sicht, abstand: info.sicht.abstand }; const xs = fl.map(p => p[0]), zs = fl.map(p => p[1]); this.grenze = [Math.max(8, Math.max(...xs.map(Math.abs)) - 14), Math.max(8, Math.max(...zs.map(Math.abs)) - 10)];
    const [r, g, b] = info.licht, m = (r + g + b) / 3; this.sun.color.setRGB(1 + (r / m - 1) * .4, 1 + (g / m - 1) * .4, 1 + (b / m - 1) * .4); const hell = this.hell = Math.min(1.2, Math.max(.6, .5 + m)); this.sun.intensity = 2 * hell; this.scene.environmentIntensity = .62 * hell; this.rauch.hell = Math.min(1, .6 + .4 * hell);
  }
  // Höhen der Hindernisse als Raster, damit die Kamera schnell nachsehen kann
  gitter() {
    const Z = .8, xs = this.flaeche.map(p => p[0]), zs = this.flaeche.map(p => p[1]), x0 = Math.min(...xs), z0 = Math.min(...zs), nx = Math.ceil((Math.max(...xs) - x0) / Z) + 1, nz = Math.ceil((Math.max(...zs) - z0) / Z) + 1, G = new Float32Array(nx * nz);
    for (const o of this.fixed) { if (o.type !== 'poly') continue; const ox = o.pts.map(p => p[0]), oz = o.pts.map(p => p[1]), rund = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]; for (let j = Math.max(0, Math.floor((Math.min(...oz) - z0) / Z) - 2); j < Math.min(nz, (Math.max(...oz) - z0) / Z + 3); j++) for (let i = Math.max(0, Math.floor((Math.min(...ox) - x0) / Z) - 2); i < Math.min(nx, (Math.max(...ox) - x0) / Z + 3); i++) if (rund.some(([a, b]) => inPoly(o.pts, x0 + (i + .5) * Z + a, z0 + (j + .5) * Z + b))) G[j * nx + i] = Math.max(G[j * nx + i], o.h); }
    this.hoehe = (x, z) => { const i = Math.floor((x - x0) / Z), j = Math.floor((z - z0) / Z); return i < 0 || j < 0 || i >= nx || j >= nz ? 0 : G[j * nx + i]; };
  }
  /** Von hinten sieht man Tore schlechter als von oben: Über dem nächsten schwebt ein Pfeil */
  torbau() { super.torbau(); const k = this.pfeil = new THREE.Mesh(new THREE.ConeGeometry(1.5, 2.6, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: '#ff6a3d', toneMapped: false, transparent: true, opacity: .95 })); k.visible = false; k.renderOrder = 5; this.band.add(k); }
  leuchte() { super.leuchte(); const p = this.pfeil, t = this.welt?.frei?.tore[this.lauf?.naechstes]; if (!p) return; p.visible = !!t && !!this.rennen && ['bereit', 'los'].includes(this.phase); if (!p.visible) return; const n = performance.now() / 1000; p.position.set(t.x, 7.4 + Math.sin(n * 4) * .5, t.z); p.rotation.y = n * 1.6; }
  // Von hinten steht der Qualm zwischen Kamera und Auto: beim Durchdrehen am Start weniger davon
  marks(dt) { const b = this.brenn; if (this.hinterher) this.brenn = b * .5; super.marks(dt); this.brenn = b; }
  setKarte(karte, welt) { this.karte = karte; if (welt) this.welt = welt; } plane() {} // die Kulisse kommt aus setRaum, Rennen zu zweit gibt es hier noch nicht
  sonne(x, z) { this.sun.position.set(x - 20, 46, z - 15); this.sun.target.position.set(x, 0, z); }
  /** Vor dem Rennen: der ganze Tisch im Bild */
  totale(aspekt) {
    const c = this.camera, xs = this.flaeche.map(p => p[0]), zs = this.flaeche.map(p => p[1]), mx = (Math.min(...xs) + Math.max(...xs)) / 2, mz = (Math.min(...zs) + Math.max(...zs)) / 2, y = this.info.sicht.yaw, n = .98, v = new THREE.Vector3(); c.aspect = aspekt; c.fov = 38; c.updateProjectionMatrix();
    for (let D = 30; D < 900; D *= 1.04) { c.position.set(mx + Math.sin(y) * Math.cos(n) * D, Math.sin(n) * D, mz + Math.cos(y) * Math.cos(n) * D); c.up.set(0, 1, 0); c.lookAt(mx, 0, mz); c.updateMatrixWorld(); if (this.flaeche.every(([x, z]) => { v.set(x, 0, z).project(c); return Math.abs(v.x) < .97 && Math.abs(v.y) < .93; })) break; }
  }
  startPose() { if (this.rennen) return super.startPose(); const [x, z, y] = this.info.start; return [x * this.k, z * this.k, y]; }
  /** Nach einem Sturz an die letzte sichere Stelle, nicht zurück an den Anfang */
  zurueck() { return this.rennen ? super.zurueck() : this.sicher || this.startPose(); }
  retten() { if (this.fall) return; if (this.phase === 'los') this.punkte?.verliere(); const [x, z, y] = this.zurueck(); Object.assign(this.car, { x, z, yaw: y, vx: 0, vz: 0, yawRate: 0, y: 0 }); this.last = [null, null]; this.kameraNeu(); }
  start() { super.start(); this.sicher = null; this.sichere = []; this.uhr2 = 0; this.kameraNeu(); }
  kameraNeu() { this.folge.start(this.car); this.fest.start(); }
  setKamera(art) { this.kam = art; this.kameraNeu(); this.nachKamera?.(art); }
  // Für Anzeige und Steuerung ab v0.9: Kameraknopf zeigen, und hinter dem Auto lenkt der Stick nach links und rechts
  get kameras() { return true; }
  get hinterher() { return this.kam === 'verfolger'; }
  naechsteKamera() { this.setKamera(this.kam === 'fest' ? 'verfolger' : 'fest'); }
  draussen(x, z) { return !inPoly(this.flaeche, x, z) && !this.info.wand; }
  // Das Bild kommt aus dem Raum, nicht aus einem Fotoausschnitt
  setSicht() {} fenster() { return this.sicht; }
  wiederhole() { const ok = super.wiederhole(); if (ok) this.kameraNeu(); return ok; }
  filmSchluss() { super.filmSchluss(); this.kameraNeu(); }
  /** Hinter dem Auto liegt das nächste Tor oft im Rücken: dann zeigt der Pfeil zur Seite, zu der man wenden muss */
  wegweiser() {
    const L = this.lauf; if (!this.welt?.frei || !this.rennen || !L || this.phase === 'ziel') return null; const t = this.welt.frei.tore[L.naechstes], q = new THREE.Vector3(t.x, 1.5, t.z).applyMatrix4(this.camera.matrixWorldInverse), m = .09; if (q.z > -1) return { x: q.x < 0 ? m : 1 - m, y: .42, rand: true, winkel: q.x < 0 ? Math.PI : 0 };
    const p = this.imBild(t.x, 1.5, t.z); return { x: Math.min(1 - m, Math.max(m, p.x)), y: Math.min(.62, Math.max(.16, p.y)), rand: p.x < .03 || p.x > .97 || p.y < .08 || p.y > .95, winkel: Math.atan2((p.y - .5) / (this.camera.aspect || 1), p.x - .5) };
  }
  takt(dt) { super.takt(dt); const k = this.car; if ((this.uhr2 += dt) < .25) return; this.uhr2 = 0; if (this.fall || k.air) return; const rand = [[6, 0], [-6, 0], [0, 6], [0, -6]].every(([a, b]) => inPoly(this.flaeche, k.x + a, k.z + b) && !this.hoehe(k.x + a, k.z + b)); if (rand) { this.sichere.push([k.x, k.z, k.yaw]); if (this.sichere.length > 5) this.sichere.shift(); this.sicher = this.sichere[0]; } }
  update(dt, input) { const f = this.fall; super.update(dt, input); if (f && !this.fall) { this.sichere = []; this.kameraNeu(); } }
  kamera(dt) {
    const c = this.camera, k = this.car; if (!this.fall || this.kam === 'fest') (this.kam === 'fest' ? this.fest : this.folge).takt(dt, k, c, this.hoehe, this.grenze); // beim Sturz bleibt die Verfolgerkamera oben stehen
    const sh = Math.min(.5, this.shake) * .5, t = performance.now(); if (sh > .01) { c.position.x += Math.sin(t * .09) * sh; c.position.z += Math.cos(t * .11) * sh; }
    const s = this.sun; s.position.set(k.x - 20, 46, k.z - 15); s.target.position.set(k.x, 0, k.z);
  }
  dispose() { if (this.eigen) this.bild?.dispose(); this.model?.dispose(); }
}
