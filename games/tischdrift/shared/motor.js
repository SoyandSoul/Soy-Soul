// Der Motor für Ohr und Auge: Gang, Drehzahl, Begrenzer, Ladedruck, Knaller aus dem Auspuff. Rechnet keine Fahrwerte, die stehen in physics.js.
// Kennt weder Bild noch Ton, läuft auch in node. Zufall ist erlaubt, denn am Rennen ändert er nichts.
export const MOTOREN = [
  { id: 'sauger', name: 'Sauger', info: 'Dreht hoch und singt.' }, { id: 'turbo', name: 'Turbo', info: 'Pfeift, zischt und knallt.' },
  { id: 'v8', name: 'V8', info: 'Tief und blubbernd.' }, { id: 'elektro', name: 'Elektro', info: 'Leises Surren, kein Abgas.' },
];
const ART = { // hoch: Zündungen je Sekunde bei voller Drehzahl, knall: Neigung zu Knallern, traege: Sekunden zum Hochdrehen
  sauger: { leer: 27, hoch: 235, knall: .45, traege: .06, gaenge: [.27, .52, .78, 1.08] }, turbo: { leer: 25, hoch: 205, knall: 1, traege: .09, gaenge: [.3, .58, .86, 1.12] },
  v8: { leer: 30, hoch: 182, knall: .8, traege: .1, gaenge: [.36, .7, 1.1] }, elektro: { leer: 12, hoch: 330, knall: 0, traege: .04, gaenge: [1.12] },
};
const klemme = (v, a, b) => v < a ? a : v > b ? b : v;
export const motorId = spec => ART[spec?.motor] ? spec.motor : spec?.parts?.exhaust?.id === 'ohne' ? 'elektro' : 'sauger';

export class Motor {
  constructor(id = 'sauger', kraft = 5) { this.id = ART[id] ? id : 'sauger'; this.art = ART[this.id]; this.kraft = kraft; this.leer(); }
  leer() { this.u = .14; this.gang = 0; this.schalt = 0; this.gas = 0; this.druck = 0; this.cut = 0; this.limit = 0; this.warte = 0; this.rest = 0; this.voll = 0; this.knaller = []; this.zisch = 0; }
  get hz() { return (this.art.leer + this.u * (this.art.hoch - this.art.leer)) * (.94 + this.kraft * .012); }
  /** v: Tempo als Anteil des Höchsttempos, gas 0..1, rutsch: durchdrehende Räder 0..1, frei: kein Bodenkontakt. Danach stehen in knaller die Knalle dieses Augenblicks (Wucht 0..1) */
  takt(dt, { v, gas, rutsch = 0, frei = false, hand = false }) {
    const A = this.art, G = A.gaenge, s = klemme(v, 0, 1.4), n = G.length; this.knaller.length = 0; this.zisch = 0;
    if (!frei && rutsch < .45 && s > G[this.gang] - .03 && this.gang < n - 1) { this.gang++; this.schalt = .1; if (gas > .6) this.puste(.5, .55); } else if (this.gang && s < G[this.gang - 1] - .09) { this.gang--; if (gas < .3 && Math.random() < A.knall * .4) this.rest = Math.max(this.rest, 1); }
    this.schalt = Math.max(0, this.schalt - dt); const last = this.schalt || this.cut > 0 ? 0 : gas; this.gas += (last - this.gas) * (1 - Math.exp(-dt / .045));
    // Drehzahl folgt dem Tempo im Gang. Durchdrehende Räder, gezogene Handbremse oder Luft unter den Rädern lassen ihn hochdrehen
    const roll = .15 + .8 * Math.min(1.1, s / G[this.gang]), frei2 = frei || hand || s < .04 ? gas * .92 : gas * rutsch * .3, ziel = klemme(Math.max(.14 + gas * .1, roll + (frei2 && s >= .04 && !frei ? frei2 : 0), frei || s < .04 ? .14 + frei2 : 0), .14, 1.12);
    this.u += (ziel - this.u) * (1 - Math.exp(-dt / (ziel > this.u ? A.traege : A.traege * 1.7)));
    // Begrenzer: nimmt kurz die Zündung weg, dabei knallt unverbranntes Benzin
    this.cut = Math.max(0, this.cut - dt); this.limit = Math.max(0, this.limit - dt * 4); if (this.u > 1 && gas > .5) { this.u = .965; this.cut = .045; this.limit = 1; if (Math.random() < A.knall * .28) this.knall(.35 + Math.random() * .4); }
    // Ladedruck und Abblasen
    if (this.id === 'turbo') { this.druck += ((gas > .5 ? klemme((this.u - .3) * 1.8, 0, 1) * this.gas : 0) - this.druck) * (1 - Math.exp(-dt / (gas > .5 ? .28 : .06))); }
    // Gas weg bei hoher Drehzahl: eine kurze Salve
    if (gas > .6) this.voll = Math.min(1, this.voll + dt * 3); else if (this.voll > .35) { if (this.u > .5) { this.rest = Math.round(A.knall * (1.5 + Math.random() * 4) * this.u); this.warte = .03 + Math.random() * .06; this.puste(this.druck, .3); } this.voll = 0; } else this.voll = 0;
    if (this.rest > 0 && (this.warte -= dt) < 0) { this.rest--; this.warte = .035 + Math.random() * .13; this.knall(.25 + Math.random() * .75 * (.4 + .6 * this.u)); }
  }
  knall(w) { if (this.art.knall) this.knaller.push(klemme(w, 0, 1)); }
  puste(druck, knallChance) { if (this.id === 'turbo' && this.druck > .3) this.zisch = Math.max(druck, .4); if (Math.random() < this.art.knall * knallChance) this.knall(.5 + Math.random() * .5); }
}
