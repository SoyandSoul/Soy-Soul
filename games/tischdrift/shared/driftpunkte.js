// Punkte im Drift-Modus. Reines Rechnen ohne Bild und Uhr, je Physikschritt einmal takt().
// Ein Drift sammelt offene Punkte. Winkel, Tempo und Dauer zählen, der Faktor steigt, solange die Kette hält. Endet sie sauber, sind die
// Punkte sicher. Ein Stoß, ein Sturz oder ein Ausflug neben die Strecke kostet die offenen Punkte, nie die sicheren.
/** 12345 → 12.345 */
export const zahl = n => String(n).replace(/\B(?=(\d{3})+$)/g, '.');
export const ZIELE = [3000, 5000, 10000];
const GRAD = Math.PI / 180, JE_SEKUNDE = 200, PAUSE = .8; // so lange darf zwischen zwei Drifts einer Kette Ruhe sein (s)

export class DriftPunkte {
  /** tempo: Zeitmaß der Fahrphysik (TEMPO in physics.js), damit dieselbe Fahrt gleich viele Punkte je Sekunde bringt */
  constructor(ziel, tempo = 1) { this.ziel = ziel; this.tempo = tempo; this.summe = 0; this.offen = 0; this.dauer = 0; this.ruhe = 0; this.beste = 0; this.meldung = null; this.nah = null; }
  /** ×1 bis ×3, alle 0,7 s Drift einen halben mehr */
  get mal() { return 1 + Math.min(4, Math.floor(this.dauer / .7)) * .5; }
  get stand() { return Math.min(this.ziel, Math.floor(this.summe + this.offen)); }
  /** k: Auto, stoss: Wucht 0..1 gegen ein Hindernis, raus: neben der Strecke, falsch herum oder gestürzt. → true, sobald das Ziel erreicht ist */
  takt(k, stoss, raus, dt) {
    if (this.stand >= this.ziel) return true; if (stoss > .22 * this.tempo || raus) { this.verliere(); return false; }
    const w = Math.abs(k.slip), v = Math.sqrt(k.vx * k.vx + k.vz * k.vz) / this.tempo;
    if (k.drifting && !k.air && w > 7 * GRAD && w < 100 * GRAD && v > 14) { this.ruhe = 0; this.dauer += dt; this.offen += dt * JE_SEKUNDE * Math.min(1.5, w / (30 * GRAD)) * Math.min(1.5, v / 42) * this.mal; }
    else if (this.dauer && !k.air && (this.ruhe += dt) > PAUSE) this.sichere();
    return this.stand >= this.ziel;
  }
  /** Im Drift knapp an etwas vorbei: Bonus auf die offenen Punkte, je knapper desto mehr. abstand in Einheiten, etwa 1 cm am echten Auto */
  knapp({ art, abstand }) { if (!this.dauer) return; const p = Math.round((art === 'kante' ? 160 : 120) * (1 + 1.2 * Math.max(0, 1 - abstand / 1.7)) / 10) * 10; this.offen += p * this.mal; this.nah = { p: Math.round(p * this.mal), text: art === 'kante' ? 'Kante' : 'Haarscharf', bis: this.dauer + 1.1 }; }
  sichere() { const p = Math.floor(this.offen); this.summe += p; this.beste = Math.max(this.beste, p); this.ende(p, true); }
  verliere() { if (this.dauer) this.ende(Math.floor(this.offen), false); }
  ende(p, gut) { if (p >= 40) this.meldung = { p, gut }; this.offen = this.dauer = this.ruhe = 0; this.nah = null; }
}
