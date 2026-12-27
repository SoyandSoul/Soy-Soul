// Übungsplatz: der Testtisch mit Aufgaben. Merkt sich, wie weit man ist.
import * as THREE from '../lib/three.module.min.js';
import { Drive } from '../werkstatt/testfahrt.js?v=0.15';
import * as Phys from '../shared/physics.js?v=0.15';
import { Uebungslauf, AUFGABEN } from '../shared/aufgaben.js?v=0.15';
import { store } from '../werkstatt/speicher.js?v=0.15';
const FINGER = matchMedia('(pointer: coarse)').matches;
export const uebungStand = () => Math.min(AUFGABEN.length, store.get('uebung', 0) | 0), ZAHL = AUFGABEN.length;

export class Uebung extends Drive {
  constructor(env) { super(env); this.uebt = true; this.lauf2 = new Uebungslauf(uebungStand() % AUFGABEN.length); this.ringe = new THREE.Group(); this.scene.add(this.ringe); }
  startPose() { return this.lauf2.aufgabe?.start || super.startPose(); }
  /** Von vorn, oder mit der nächsten offenen Aufgabe */
  start() { if (!this.lauf2.aufgabe) this.lauf2.stelle(0); this.lauf2.stelle(this.lauf2.n); super.start(); this.baue(); this.durch = 0; }
  zurueck() { return this.startPose(); }
  retten() { if (!this.fall) { Phys.resetCar(this.car, ...this.startPose()); this.last = [null, null]; } }
  baue() {
    for (const m of [...this.ringe.children]) { m.geometry.dispose(); m.material.dispose(); this.ringe.remove(m); } const a = this.lauf2.aufgabe; this.gebaut = this.lauf2.n; if (!a) return;
    const ring = (x, z, r) => { const m = new THREE.Mesh(new THREE.RingGeometry(r - .7, r, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff6a3d', transparent: true, opacity: .9, toneMapped: false, depthWrite: false })); m.position.set(x, .13, z); m.renderOrder = 2; this.ringe.add(m); }; a.ringe?.forEach(([x, z]) => ring(x, z, 6)); if (a.mitte) { ring(...a.mitte, 18); const m = new THREE.Mesh(new THREE.ConeGeometry(1.6, 4.2, 20).translate(0, 2.1, 0), new THREE.MeshStandardMaterial({ color: '#ff6a3d', roughness: .5, transparent: true })); m.position.set(a.mitte[0], 0, a.mitte[1]); m.castShadow = true; m.userData.fest = true; this.ringe.add(m); }
  }
  update(dt, input) { super.update(dt, input); const L = this.lauf2, a = L.aufgabe; if (this.gebaut !== L.n) this.baue(); const p = .5 + .5 * Math.sin(performance.now() / 200); this.ringe.children.forEach((m, i) => { if (m.userData.fest) return; const fertig = a?.id === 'fahren' && i < (L.z.n || 0); m.material.opacity = fertig ? .15 : a?.id === 'fahren' && i > (L.z.n || 0) ? .4 : .6 + .35 * p; }); }
  /** Zeigt am Bildrand zum Ziel der Übung */
  wegweiser() { const L = this.lauf2, a = L.aufgabe, z = L.jubel > 0 ? null : a?.ringe ? a.ringe[Math.min(L.z.n || 0, a.ringe.length - 1)] : a?.mitte; if (!z) return null; const q = new THREE.Vector3(z[0], 1, z[1]).project(this.camera), x = (q.x + 1) / 2, y = (1 - q.y) / 2, m = .09; return { x: Math.min(1 - m, Math.max(m, x)), y: Math.min(.55, Math.max(.16, y)), rand: x < .02 || x > .98 || y < .1 || y > .98, winkel: Math.atan2((y - .5) / (this.camera.aspect || 1), x - .5) }; }
  takt(dt) { const L = this.lauf2; if (L.takt(this.car, dt, !!this.fall)) { this.durch++; store.set('uebung', Math.max(uebungStand(), L.n + 1)); } }
  sturz(dt) { this.lauf2.takt(this.car, dt, true); }
  get anzeige() {
    const L = this.lauf2, a = L.aufgabe; if (!a) return { zeit: 'Geschafft!', runde: 'Alle Übungen gemeistert', best: 'Oben rechts beginnst du von vorn', winkel: true, gross: '', klein: '' };
    return { zeit: a.titel, runde: `Übung ${L.n + 1} von ${AUFGABEN.length}`, best: '', aufgabe: FINGER ? a.finger : a.tasten, balken: [L.jubel > 0 ? 1 : L.stand, 0], winkel: true, gross: L.jubel > 0 ? 'Geschafft!' : '', klein: '', jubel: L.jubel > 0 };
  }
}
