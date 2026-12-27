// Das Auto des anderen im Rennen zu zweit. Es kommen nur rund 10 Meldungen in der Sekunde an, dazwischen fährt es hier mit derselben Physik weiter.
// Jede Meldung wird bis zur Gegenwart vorgespult, der Unterschied zum bisher gezeigten Platz läuft weich aus. Kennt weder Bild noch Netz, läuft auch in node.
import * as Phys from '../shared/physics.js?v=0.14';

// Feld und Nachkommastellen, Reihenfolge ist Teil der Übertragung
const FELDER = [['x', 2], ['z', 2], ['yaw', 3], ['vx', 1], ['vz', 1], ['yawRate', 2], ['steer', 2], ['wheel', 2], ['path', 2], ['ax', 1], ['ay', 1], ['lock', 2], ['pedal', 2], ['schwung', 2], ['driftTime', 2], ['driftLevel', 0], ['driftDir', 0], ['y', 2], ['vy', 1]];
const VORAUS = .35, STUMM = .7, WEG = 1.6; // so weit wird höchstens vorgespult / so lange fährt es ohne Meldung mit der letzten Eingabe weiter / ab dann gilt es als weg (s)
const dreh = w => Math.atan2(Math.sin(w), Math.cos(w)), klein = v => Math.abs(v) < 1e5 ? v : 0;

export const packe = (k, i, fall) => [...FELDER.map(([n, d]) => +(n === 'yaw' ? dreh(k[n]) : +k[n] || 0).toFixed(d)), (k.drifting ? 1 : 0) | (k.air ? 2 : 0) | (fall ? 4 : 0) | (i.brake ? 8 : 0) | (i.handbrake ? 16 : 0) | Math.round((i.steer || 0) * 7 + 7) << 5 | Math.round((i.throttle || 0) * 7) << 9]; // Lenkung in 15, Gas in 8 Stufen
export const eingabe = i => (i.brake ? 1 : 0) | (i.handbrake ? 2 : 0) | Math.round((i.steer || 0) * 3 + 3) << 2 | Math.round((i.throttle || 0) * 2) << 5;

export class Gegner {
  /** fahre(k, eingabe, params): ein Rechenschritt in der Welt samt Hindernissen */
  constructor(params, fahre) { this.params = params; this.fahre = fahre; this.k = Phys.createCar(); this.setze(0, 0, 0); }
  setze(x, z, yaw) { Phys.resetCar(this.k, x, z, yaw); this.inp = { throttle: 0, brake: 0, steer: 0, handbrake: 1 }; this.ab = { x: 0, z: 0, yaw: 0, y: 0 }; this.t = -1e9; this.still = 0; this.fall = 0; this.weg = 0; this.da = true; }
  /** Meldung: z aus packe(), t ihre Rennzeit, jetzt die eigene (s) */
  empfange(z, t, jetzt, weg = 0) {
    if (!Array.isArray(z) || z.length !== FELDER.length + 1 || z.some(v => !Number.isFinite(v)) || t <= this.t) return false;
    const k = this.k, war = { x: k.x + this.ab.x, z: k.z + this.ab.z, yaw: k.yaw + this.ab.yaw, y: k.y + this.ab.y }, fiel = this.fall, b = z.at(-1); this.t = t; this.still = 0; this.da = true; this.weg = +weg || 0;
    FELDER.forEach(([n], i) => { k[n] = klein(z[i]); }); k.drifting = !!(b & 1); k.air = !!(b & 2); this.inp = { throttle: (b >> 9 & 7) / 7, brake: b & 8 ? 1 : 0, handbrake: b & 16 ? 1 : 0, steer: Math.min(14, b >> 5 & 15) / 7 - 1 }; if (!k.drifting) k.driftTime = k.driftLevel = 0; k.surf = null;
    if (b & 4) { this.fall ||= .001; } else this.fall = 0;
    if (!this.fall) { let n = Math.round(Math.min(VORAUS, Math.max(0, jetzt - t)) / Phys.DT); while (n-- > 0) this.fahre(k, this.inp, this.params); }
    const a = this.ab = { x: war.x - k.x, z: war.z - k.z, yaw: dreh(war.yaw - k.yaw), y: war.y - k.y }; if (Math.hypot(a.x, a.z) > 22 || (fiel && !this.fall)) this.ab = { x: 0, z: 0, yaw: 0, y: 0 }; // zu weit weg: springen statt gleiten
    return true;
  }
  /** Eingabe für den nächsten Schritt: bleibt die Leitung stumm, geht das Auto vom Gas */
  get eingabe() { return this.still > STUMM ? { throttle: 0, brake: .5, steer: 0, handbrake: 0 } : this.inp; }
  /** einmal je Bild: Abweichung ausblenden. → Platz zum Zeichnen */
  zeichne(dt) { this.still += dt; if (this.still > WEG) this.da = false; if (this.fall) this.fall += dt; const f = Math.exp(-dt / .1), a = this.ab, k = this.k; for (const n in a) a[n] *= f; return { x: k.x + a.x, z: k.z + a.z, yaw: k.yaw + a.yaw, y: (k.y || 0) + a.y - (this.fall ? 65 * this.fall ** 2 : 0) }; }
}
