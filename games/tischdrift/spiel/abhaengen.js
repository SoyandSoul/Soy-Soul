// Spielart „Abhängen“: Wer zu weit zurückfällt, verliert die Runde. Dann stellen sich beide dort auf, wo der Vordere war. Drei Runden gewinnen.
// Reines Rechnen. Jeder prüft nur sich selbst: Der Zurückgefallene erklärt die Runde für verloren, der andere erfährt es mit der nächsten Meldung.
export const SIEGE = 3, PAUSE = 2.8;
const WEIT = 58, ENG = 15, AB = 20; // Abstand am Anfang einer Runde, kleinster Abstand, Sekunden bis er zu schrumpfen beginnt
/** So weit darf man t Sekunden nach dem Start der Runde zurückliegen (Einheiten der Spielwelt, ein Auto ist 7 lang) */
export const grenze = t => Math.max(ENG, WEIT - Math.max(0, t - AB) * 1.05);

export class Abhaengen {
  constructor() { this.ich = 0; this.er = 0; this.neu = 0; this.weg0 = 0; this.zu = 0; this.abstand = 0; this.passt = true; }
  get runden() { return this.ich + this.er; } // schon entschiedene Runden
  get schluss() { return this.ich >= SIEGE ? 'er' : this.er >= SIEGE ? 'ich' : ''; }
  /** Je Rechenschritt. t: Rennzeit, zurueck: so weit liege ich hinten (negativ: vorn), wegVorn: Stelle des Vorderen, da: Verbindung steht. → true, wenn ich die Runde gerade verloren habe */
  takt(t, zurueck, wegVorn, da, dt) {
    this.abstand = zurueck; if (this.schluss || t < this.neu + 1.5) { this.zu = 0; return false; } this.zu = da && this.passt && zurueck > grenze(t - this.neu) ? this.zu + dt : 0; if (this.zu < .3) return false;
    this.ich++; this.ichZuletzt = true; this.zu = 0; this.neu = Math.round((t + PAUSE) * 1000) / 1000; this.weg0 = Math.round(wegVorn); this.passt = false; return true;
  }
  /** Was in jeder Meldung mitgeht */
  get paket() { return [this.ich, this.er, Math.round(this.neu * 1000), this.weg0]; }
  /** Paket des anderen. → true, wenn dadurch eine neue Runde beginnt. Danach ist passt nur wahr, wenn beide in derselben Runde sind */
  empfange(p) {
    if (!Array.isArray(p) || p.length !== 4 || !p.every(Number.isFinite)) return false; const [er, ich, neu, weg0] = p; let los = false;
    if (er > this.er && er <= SIEGE) { this.er = er; this.ichZuletzt = false; this.zu = 0; if (neu / 1000 > this.neu) { this.neu = neu / 1000; this.weg0 = weg0; } los = true; } // haben beide zugleich verloren, gilt auf beiden Geräten der spätere Start
    else if (er === this.er && ich === this.ich && neu / 1000 > this.neu + .0005) { this.neu = neu / 1000; this.weg0 = weg0; los = true; }
    this.passt = er === this.er && ich === this.ich; return los;
  }
}
