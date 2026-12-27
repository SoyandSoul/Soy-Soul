// Übungsplatz: Aufgaben, die Schritt für Schritt das Driften beibringen. Reines Rechnen, die Bühne dazu steht in spiel/uebung.js.
const { hypot, atan2, sin, cos, abs, PI, sign, min } = Math, GRAD = PI / 180, dreh = w => atan2(sin(w), cos(w)), v = k => hypot(k.vx, k.vz);
/** Jede Aufgabe: text für Finger und Tasten, ziele zum Anfahren, start(z), takt(z, k, dt) → Fortschritt 0..1, bei 1 geschafft */
export const AUFGABEN = [
  { id: 'fahren', titel: 'Gas und Lenken', finger: 'Fahr durch die drei Ringe. Links lenken, rechts Gas. Je höher der Daumen auf dem Gas, desto mehr.', tasten: 'Fahr durch die drei Ringe. Pfeiltasten oder WASD.', start: [-60, 34, 0], ringe: [[-22, 33], [22, 30], [62, -8]],
    takt(z, k) { const r = this.ringe[z.n || 0]; if (r && hypot(k.x - r[0], k.z - r[1]) < 6.5) z.n = (z.n || 0) + 1; return (z.n || 0) / 3; } },
  { id: 'bremsen', titel: 'Punktgenau bremsen', finger: 'Nimm Schwung und bleib im Ring stehen.', tasten: 'Nimm Schwung und bleib im Ring stehen. Pfeil nach unten bremst.', start: [-70, 34, 0], ringe: [[36, 34]],
    takt(z, k, dt) { const d = hypot(k.x - 36, k.z - 34); if (v(k) > 24) z.schnell = true; z.ruhe = z.schnell && d < 6.5 && v(k) < 2.5 ? (z.ruhe || 0) + dt : 0; return z.ruhe > .25 ? 1 : z.schnell ? .5 : 0; } },
  { id: 'hand', titel: 'Handbremse', finger: 'Nimm Schwung, lenk ein und zieh kurz die Handbremse. Bring das Auto 25° quer.', tasten: 'Nimm Schwung, lenk ein und tipp kurz auf die Leertaste. Bring das Auto 25° quer.', start: [-10, -32, PI],
    takt(z, k) { if (k.drifting && k.lock > .3) z.hand = true; if (!k.drifting) z.hand = false; if (z.hand) z.w = Math.max(z.w || 0, abs(k.slip) / GRAD); return min(1, (z.w || 0) / 25); } },
  { id: 'halten', titel: 'Drift halten', finger: 'Halte einen Drift 1,5 Sekunden. Mehr Gas macht den Winkel größer, weniger Gas fängt das Auto.', tasten: 'Halte einen Drift 1,5 Sekunden. Gas antippen hält den Winkel.', start: [-10, -32, PI],
    takt(z, k) { z.t = k.drifting && !k.air ? k.driftTime : 0; return min(1, z.t / 1.5); } },
  { id: 'umlegen', titel: 'Umlegen', finger: 'Drifte erst in die eine, dann ohne Pause in die andere Richtung. Gas kurz weg, gegenlenken, wieder Gas.', tasten: 'Drifte erst in die eine, dann ohne Pause in die andere Richtung.', start: [-10, -32, PI],
    takt(z, k, dt) { z.pause = (z.pause || 0) + dt; const s = k.drifting && abs(k.slip) > 13 * GRAD ? sign(k.slip) : 0; if (s) { if (z.s && s !== z.s && z.pause < 1.1) return 1; z.s = s; z.pause = 0; } else if (z.pause > 1.1) z.s = 0; return z.s ? .5 : 0; } },
  { id: 'kreis', titel: 'Rund um den Kegel', finger: 'Drifte einmal ganz um den Kegel. Mehr Lenken macht den Kreis enger, mehr Gas weiter.', tasten: 'Drifte einmal ganz um den Kegel. Mehr Lenken macht den Kreis enger, mehr Gas weiter.', start: [-14, -28, PI], mitte: [-58, -8],
    takt(z, k, dt) { const [x, y] = this.mitte, d = hypot(k.x - x, k.z - y), w = atan2(k.z - y, k.x - x), dw = z.w === undefined ? 0 : dreh(w - z.w); z.w = w; z.pause = k.drifting ? 0 : (z.pause || 0) + dt; if (d > 34 || z.pause > 1.1 || k.hit > .1) z.um = 0; else if (k.drifting) z.um = sign(dw) === sign(z.um || dw) ? (z.um || 0) + dw : dw; else if (z.um) z.um += dw; return min(1, abs(z.um || 0) / (330 * GRAD)); } },
];
export class Uebungslauf {
  constructor(n = 0) { this.stelle(n); }
  stelle(n) { this.n = Math.max(0, Math.min(AUFGABEN.length, n)); this.z = {}; this.stand = 0; this.jubel = 0; }
  get aufgabe() { return AUFGABEN[this.n] || null; }
  /** → true in dem Schritt, in dem die Aufgabe geschafft ist */
  takt(k, dt, faellt) { if (this.jubel > 0) { if ((this.jubel -= dt) <= 0) this.stelle(this.n + 1); return false; } const a = this.aufgabe; if (!a) return false; if (faellt) { this.z = {}; this.stand = 0; return false; } this.stand = a.takt(this.z, k, dt); if (this.stand >= 1) { this.jubel = 1.8; return true; } return false; }
}
