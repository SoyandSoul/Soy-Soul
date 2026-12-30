// Probefahrt ohne Strecke: Leerlauf, Gasstöße, Anfahren, hochschalten, vom Gas, herunterschalten, ausrollen. Für Motorklang-Editor, WAV und Tests.
const klemme = (v, a, b) => v < a ? a : v > b ? b : v;
/** Ladedruck wie in physik.js, vereinfacht */
export class Antrieb {
  constructor(m) { this.m = m; this.u = m.leer; this.gas = 0; this.lader = 0; this.druck = 0; this.voll = false; this.zu = 0; this.v = 0; this.gang = 0; this.schalt = 0; this.blase = 0; }
  lade(dt) { const m = this.m; if (!m.turbo) return; if (m.traege < .1) { this.lader = this.gas; } const u = this.u, dk = this.schalt > 0 ? .3 : this.gas, n = this.lader, ziel = Math.pow(klemme((u - 1500) / (m.ab - 1500), 0, 1), .85) * (.10 + .90 * dk), tau = ziel > n ? m.traege * (1.75 - 1.1 * klemme(u / m.ab, 0, 1)) : dk > .3 ? .45 : m.traege * .9 + .35; this.lader = n + (ziel - n) * dt / tau; const vor = this.druck, soll = m.turbo * this.lader * this.lader * klemme(dk * 1.25 - .15, 0, 1); this.druck += (soll - this.druck) * Math.min(1, dt / (soll > this.druck ? .05 : .035)); if (vor > m.turbo * .45 && dk > .5) this.voll = true; if (this.voll && dk < .4 && soll < vor * .5) { this.voll = false; this.blase = klemme(vor, .3, 1.4); } }
  /** Im Stand: der Motor hängt nur an seiner Schwungmasse */
  stand(dt, gas) { const m = this.m; this.gas += (gas - this.gas) * Math.min(1, dt / .03); this.zu = Math.max(0, this.zu - dt); if (this.u > m.umax + 40) this.zu = .055; const zug = this.zu > 0 ? 0 : Math.max(this.gas, 0) * (.55 + .45 * Math.min(1, this.u / m.umax * 1.6)) * (1 + this.druck * .5), brems = .10 + .24 * this.u / m.umax, k = m.umax * 2.1 * Math.pow(.14 / m.im, .35); this.u = Math.max(m.leer * (1 + .006 * Math.sin(performance.now() / 170)), this.u + (zug - (this.u > m.leer * 1.02 ? brems : 0)) * k * dt); this.lade(dt); this.v = 0; this.gang = 0; return this.lage(); }
  lage() { const b = this.blase; this.blase = 0; return { u: this.u, gas: this.gas, druck: this.druck, lader: this.lader, zu: this.zu > 0 || this.schalt > 0, tempo: this.v, gang: this.gang, blase: b }; }
}
/** Feste Probefahrt, rund 24 s. zeit läuft innen mit */
export class Probefahrt extends Antrieb {
  constructor(m) { super(m); this.t = 0; this.G = [0, 1 / 9.5, 1 / 15.5, 1 / 22, 1 / 29.5, 1 / 38].map(x => x * m.umax); this.dauer = 24; }
  schritt(dt) {
    const m = this.m, t = this.t += dt; this.schalt = Math.max(0, this.schalt - dt); this.zu = Math.max(0, this.zu - dt); if (this.u > m.umax + 40) this.zu = .055; let g = 0;
    if (t < 4.2) { g = t > 1.4 && t < 1.75 ? .8 : t > 2.6 && t < 3.15 ? 1 : 0; const zug = this.zu > 0 ? 0 : g, k = m.umax * 2.2; this.gas += (g - this.gas) * Math.min(1, dt / .03); this.u = Math.max(m.leer, this.u + (zug * 1.05 - (this.u > m.leer ? .12 + .28 * this.u / m.umax : 0)) * k * dt); this.gang = 0; }
    else {
      const hoch = t < 14.2, teil = t > 19.2 && t < 21; g = hoch ? 1 : teil ? .55 : 0; if (this.gang < 1) this.gang = 1; this.gas += (g - this.gas) * Math.min(1, dt / .04); const gang = this.G[this.gang], kraft = this.schalt > 0 ? 0 : this.gas * (.6 + .4 * Math.min(1, this.u / m.umax * 1.7)) * (m.turbo ? .62 + .38 * this.lader * this.lader : 1) * (10.5 / Math.pow(this.gang, .72)), br = !hoch && !teil ? 6.2 : 0; this.v = Math.max(0, this.v + (kraft - br - .35 - this.v * this.v * .0011) * dt); const rad = this.v * gang, schleif = m.leer + (Math.min(4300, m.umax * .58) - m.leer) * this.gas; const ziel = this.gang === 1 && rad < schleif ? schleif : Math.max(rad, m.leer); this.u += (ziel - this.u) * Math.min(1, dt / (this.schalt > 0 ? .05 : .03));
      if (!this.schalt) { if (hoch && rad > m.umax * .965 && this.gang < 5) { this.gang++; this.schalt = .14; } else if (!hoch && this.gang > 1 && rad < m.umax * (teil ? .3 : .52)) { this.gang--; this.schalt = .11; } }
    }
    this.lade(dt); return this.lage();
  }
}
