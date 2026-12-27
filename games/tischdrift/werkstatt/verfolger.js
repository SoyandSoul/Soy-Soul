// Kameras für die 3D-Karte. Beide sind reine Rechnung auf { x, y, z } des Autos und kennen keine Karte im Besonderen,
// darum lassen sie sich auch für andere Fahrten benutzen: const k = new Verfolger(); k.start(auto); k.takt(dt, auto, camera, hoehe).
import * as THREE from '../lib/three.module.min.js';

const klemme = (v, a, b) => v < a ? a : v > b ? b : v, winkel = a => Math.atan2(Math.sin(a), Math.cos(a)), hin = (dt, k) => 1 - Math.exp(-dt * k);
// Mögliche Plätze hinter dem Auto (Abstand, Höhe), der liebste zuerst. Ist einer verdeckt, kommt der nächste dran.
const PLATZ = [[20, 8.6], [20, 12], [16, 13], [18, 17], [13, 10], [12, 15], [9.5, 12], [13, 21], [9, 18], [7, 24], [3, 30]];

export class Verfolger {
  constructor() { this.blick = new THREE.Vector3(); this.start(); }
  start(k) { this.neu = true; this.dreh = 0; this.w = k ? k.yaw : 0; this.platz = 0; this.warte = 0; this.d = PLATZ[0][0]; this.h = PLATZ[0][1]; this.tempo = 0; this.quer = 0; this.yy = 0; }
  /** Richtung, aus der die Kamera schaut: hinter der Fahrtrichtung, nicht hinter der Nase. So steht das Auto im Drift sichtbar quer. */
  ziel(k) {
    const v = Math.hypot(k.vx, k.vz), vor = k.vx * Math.cos(k.yaw) - k.vz * Math.sin(k.yaw), rueck = vor < -4 && Math.abs(winkel(Math.atan2(-k.vz, k.vx) - k.yaw)) > 2.2; if (v < 3 || rueck) return k.yaw; // langsam oder rückwärts: hinter dem Heck bleiben
    return k.yaw + klemme(winkel(Math.atan2(-k.vz, k.vx) - k.yaw), -1.35, 1.35) * klemme((v - 3) / 16, 0, 1) * .82;
  }
  /** hoehe(x, z): Höhe des Hindernisses an dieser Stelle, 0 = frei */
  takt(dt, k, cam, hoehe = () => 0) {
    dt = Math.min(dt, .1); const v = Math.hypot(k.vx, k.vz), z = this.ziel(k), hoch = cam.aspect < 1, y = k.y || 0;
    if (this.neu) { this.w = z; this.dreh = 0; this.tempo = v; this.yy = y; }
    // Gedämpfte Feder auf den Winkel, mit begrenzter Drehgeschwindigkeit: zittert nicht, wenn das Heck schlägt
    const e = winkel(z - this.w), om = 4.6; for (let i = 0; i < 4; i++) { this.dreh += (om * om * winkel(z - this.w) - 2 * om * this.dreh) * dt / 4; this.dreh = klemme(this.dreh, -3.4, 3.4); this.w += this.dreh * dt / 4; } if (Math.abs(e) > 2.9 && v < 3) this.w += e * hin(dt, 1.5);
    this.tempo += (v - this.tempo) * hin(dt, 2.2); this.yy += (y - this.yy) * hin(dt, 5);
    // Freie Sicht suchen: der erste Platz, von dem aus kein Hindernis zwischen Kamera und Auto steht
    const f = hoch ? 1.22 : 1, lang = this.tempo * .055, c = Math.cos(this.w), s = Math.sin(this.w), frei = ([D, H]) => { D = D * f + lang; H = H * (hoch ? 1.12 : 1) + this.yy; for (let q = 3; q <= D + 1.5; q += .7) { const h = hoehe(k.x - c * q, k.z + s * q); if (h && h + .9 > 1.6 + this.yy + (H - 1.6 - this.yy) * q / D) return false; } return true; };
    let p = PLATZ.findIndex(frei); if (p < 0) p = PLATZ.length - 1; if (p > this.platz) { this.platz = p; this.warte = .45; } else if (p < this.platz) { if ((this.warte -= dt) <= 0) this.platz = p; } else this.warte = .45;
    const [D, H] = PLATZ[this.platz], schnell = this.neu ? 1 : hin(dt, D * f + lang < this.d ? 9 : 2.6); this.d += (D * f + lang - this.d) * schnell; this.h += (H * (hoch ? 1.12 : 1) - this.h) * (this.neu ? 1 : hin(dt, H > this.h ? 8 : 2.4));
    // Blick etwas vor das Auto, in Fahrtrichtung
    const bx = k.x + k.vx * .075 + c * 3, bz = k.z + k.vz * .075 - s * 3, q = this.neu ? 1 : hin(dt, 11); this.blick.x += (bx - this.blick.x) * q; this.blick.z += (bz - this.blick.z) * q; this.blick.y = this.yy + 2.4;
    const kx = k.x - c * this.d, kz = k.z + s * this.d; cam.position.set(kx, Math.max(this.yy + this.h, hoehe(kx, kz) + 1.6), kz); cam.up.set(0, 1, 0); cam.lookAt(this.blick);
    const o = (hoch ? 64 : 50) + Math.min(7, this.tempo * .08); if (this.neu || Math.abs(cam.fov - o) > .05) { cam.fov = o; cam.updateProjectionMatrix(); } this.neu = false;
  }
}

/** Feste Blickrichtung wie im Foto, die Kamera schiebt sich nur mit. sicht: { yaw, neigung, abstand } */
export class Fest {
  constructor(sicht) { this.sicht = sicht; this.blick = new THREE.Vector3(); this.start(); }
  start() { this.neu = true; }
  takt(dt, k, cam, _, grenze = [80, 50]) {
    const { yaw, neigung, abstand } = this.sicht, hoch = cam.aspect < 1, f = this.neu ? 1 : hin(dt, 4.5), D = abstand * (hoch ? 1.18 : 1); this.neu = false;
    this.blick.x += (klemme(k.x + k.vx * .16, -grenze[0], grenze[0]) - this.blick.x) * f; this.blick.z += (klemme(k.z + k.vz * .16, -grenze[1], grenze[1]) - this.blick.z) * f;
    cam.position.set(this.blick.x + Math.sin(yaw) * Math.cos(neigung) * D, Math.sin(neigung) * D, this.blick.z + Math.cos(yaw) * Math.cos(neigung) * D); cam.up.set(0, 1, 0); cam.lookAt(this.blick); const o = hoch ? 50 : 38; if (cam.fov !== o) { cam.fov = o; cam.updateProjectionMatrix(); }
  }
}
