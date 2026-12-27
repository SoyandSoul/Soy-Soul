// Motorklang als Rechnung: Zylinder mit Ventilen und Verbrennung, Druckwellen in Krümmer, Auspuff und Ansaugrohr, Dämpfer, Endrohr, Turbo und Mechanik.
// Läuft ohne Aufnahmen. Dieselbe Datei steckt im Tonfaden des Browsers (AudioWorklet, ganz unten), im Rechner für WAV und Abgleich und in den Tests.
// Deshalb: keine Importe und kein Zugriff auf Seite oder Speicher. Regler und Grenzen stehen in motorton.js, fuerSynth() macht daraus die Zahlen hier.
const KAPPA = 1.35, RGAS = 287, P0 = 101325, TAB = 2048, VOR = 40; // VOR: Grad vor dem oberen Totpunkt, an denen ein Arbeitsspiel anfängt
const klemme = (v, a, b) => v < a ? a : v > b ? b : v;
const schall = T => Math.sqrt(KAPPA * RGAS * T);

/** Rohr mit zwei Wellen: vor läuft vom Motor weg, rück zum Motor hin. Verluste je Durchlauf: tiefpass a und Dämpfung g */
class Rohr {
  constructor(max) { let n = 64; while (n < max + 8) n *= 2; this.v = new Float32Array(n); this.r = new Float32Array(n); this.n = n; this.m = n - 1; this.i = 0; this.D = 8; this.dD = 0; this.max = n - 6; this.a = .9; this.g = .98; this.z1 = 0; this.z2 = 0; }
  laenge(d, sofort, schritte) { d = klemme(d, 1.5, this.max); if (sofort) { this.D = d; this.dD = 0; } else this.dD = (d - this.D) / schritte; }
  vorn() { const p = this.i - this.D + this.n, k = p | 0, f = p - k, a = this.v[k & this.m], x = a + (this.v[k + 1 & this.m] - a) * f; this.z1 += (x - this.z1) * this.a; return this.z1 * this.g; }
  /** Wie vorn, aber hoher Druck läuft schneller: die Welle wird steil und schnarrt */
  steil(s) { let p = this.i - this.D + this.n, k = p | 0, f = p - k; const v = this.v, m = this.m, a = v[k & m], x0 = a + (v[k + 1 & m] - a) * f; p += this.D * klemme(x0 * s, -.30, .30); k = p | 0; if (k > this.i + this.n - 2) { k = this.i + this.n - 2; f = 0; } else f = p - k; const b = v[k & m], x = b + (v[k + 1 & m] - b) * f; this.z1 += (x - this.z1) * this.a; return this.z1 * this.g; }
  hinten() { const p = this.i - this.D + this.n, k = p | 0, f = p - k, a = this.r[k & this.m], x = a + (this.r[k + 1 & this.m] - a) * f; this.z2 += (x - this.z2) * this.a; return this.z2 * this.g; }
  rein(vor, rueck) { this.v[this.i] = vor; this.r[this.i] = rueck; this.i = this.i + 1 & this.m; this.D += this.dD; }
  leer() { this.v.fill(0); this.r.fill(0); this.z1 = this.z2 = 0; }
}
/** Filter zweiter Ordnung */
class Filter {
  constructor() { this.b0 = 1; this.b1 = this.b2 = this.a1 = this.a2 = 0; this.x = this.y = 0; }
  setze(art, f, q, db, sr) {
    f = klemme(f, 10, sr * .46); const w = 2 * Math.PI * f / sr, c = Math.cos(w), al = Math.sin(w) / 2 / q, A = Math.pow(10, db / 40); let b0, b1, b2, a0, a1, a2;
    if (art === 'glocke') { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A; }
    else if (art === 'tief' || art === 'hoch') { const s = 2 * Math.sqrt(A) * al, v = art === 'tief' ? 1 : -1; b0 = A * (A + 1 - v * (A - 1) * c + s); b1 = v * 2 * A * (A - 1 - v * (A + 1) * c); b2 = A * (A + 1 - v * (A - 1) * c - s); a0 = A + 1 + v * (A - 1) * c + s; a1 = -v * 2 * (A - 1 + v * (A + 1) * c); a2 = A + 1 + v * (A - 1) * c - s; }
    else if (art === 'band') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; } // Hochpass
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0; return this;
  }
  lauf(x) { const y = this.b0 * x + this.x; this.x = this.b1 * x - this.a1 * y + this.y; this.y = this.b2 * x - this.a2 * y; return y; }
}
/** Mittenfrequenzen der Klangfarbe */
export const BAENDER = [50, 90, 160, 300, 550, 1000, 1900, 3600, 7500];

const PAARE = ['eR', 'eS', 'mu', 'dz1', 'dz2', 'hN', 'hV', 'hK', 'hR', 'hE', 'hF', 'sB', 'rB'];

export class MotorSynth {
  /** sr: Abtastrate, t: Zahlen aus fuerSynth() */
  constructor(sr, t, samen = 1) {
    this.sr = sr; this.s = Math.imul(samen, 48271) + 11 | 0; this.w = Math.imul(samen, 69621) + 77 | 0; this.zyl = 0; this.ph = 0; this.u = this.uz = t.leer; this.gas = this.gz = 0; this.druck = this.dz = 0; this.lad = this.lz = 0; this.zu = false; this.tempo = 0; this.v = 0; this.pman = .35 * P0; this.warm = 0; this.block = 0;
    this.spritz = 0; this.knallZeit = 0; this.gezuendet = 0; this.bums = 0; this.bumsA = 0; this.bumsT = 1; this.blas = 0; this.blasT = 0; this.phT = 0; this.phG = 0; this.phG2 = 0; this.phF = 0; this.hub4 = 0; this.tick = 0; this.rs2 = 0; this.rz = 0; this.ladung = 0; this.bumsP = 0; this.sL = 0; this.sL2 = 0; this.sH = 0; this.env = .12;
    this.eq = BAENDER.map(() => new Filter()); this.hp = new Filter().setze('hochpass', 26, .7, 0, sr); this.hp2 = new Filter().setze('hochpass', 24, .7, 0, sr); this.block4 = [0, 1, 2, 3].map(() => new Filter()); this.rohr3 = [0, 1, 2].map(() => new Filter()); this.tf = new Filter(); this.bf = new Filter(); this.zf = new Filter(); this.af = new Filter();
    const L = sr > 50000 ? 2 : 1; this.haupt = [new Rohr(1100 * L), new Rohr(1100 * L)]; this.nach = [new Rohr(1100 * L), new Rohr(1100 * L)]; this.kammer = [new Rohr(260 * L), new Rohr(260 * L)]; this.end = [new Rohr(420 * L), new Rohr(420 * L)]; this.schnorchel = new Rohr(260 * L); for (const q of PAARE) this[q] = new Float64Array(2); this.wK = new Float64Array(16); this.wN = new Float64Array(16); this.plen = 0; this.sR = 0; this.sS = 0;
    this.hallL = [1103, 1511, 1987, 2503].map(n => new Float32Array(Math.round(n * sr / 48000))); this.hallI = [0, 0, 0, 0]; this.hallZ = [0, 0, 0, 0]; this.boden = new Float32Array(512 * L); this.bi = 0; this.bz = 0; this.gl = 0; this.setze(t, true);
  }
  zufall() { this.w = Math.imul(this.w, 1664525) + 1013904223 | 0; return (this.w >>> 0) * 2.3283064e-10; }
  /** ungefähr normalverteilt */
  normal() { return (this.zufall() + this.zufall() + this.zufall() + this.zufall() - 2) * 1.73; }

  setze(t, sofort = false) {
    const sr = this.sr, neu = t.zyl !== this.zyl; this.t = t;
    if (neu) {
      const n = this.zyl = t.zyl; this.P = new Float64Array(n).fill(P0); this.M = new Float64Array(n); this.V = new Float64Array(n); this.B = new Float64Array(n); this.Q = new Float64Array(n); this.J = new Float64Array(n); this.Mr = new Float64Array(n); this.pa = new Float64Array(n).fill(2); 
      const m = sr > 50000 ? 700 : 350; this.kr = Array.from({ length: n }, () => new Rohr(m)); this.ar = Array.from({ length: n }, () => new Rohr(m)); this.iR = new Float64Array(n); sofort = true;
    }
    const n = t.zyl, w = t.winkel; this.off = new Float64Array(n); let s = 0; for (let k = 0; k < n; k++) { this.off[k] = 1 - s / 720; s += w[k]; } this.bank = Int32Array.from(t.bank);
    // feste kleine Unterschiede zwischen den Zylindern, immer gleich für denselben Motor
    let q = 7919 + n * 131; const z = () => (q = q * 16807 % 2147483647) / 2147483647 * 2 - 1; this.lk = []; this.la = []; this.kraft = []; for (let k = 0; k < n; k++) { const a = z(), b = z(), c = z(), muster = [-.55, .75, .1, -.25, 1, -.8, .4, -.05, .6, -.4, .25, -.65][k % 12]; this.lk.push(1 + a * .05 + muster * .75 * t.ungleich); this.la.push(1 + b * .025); this.kraft.push(1 + c * (.04 + .52 * t.unruhe)); }
    // Tabellen über ein Arbeitsspiel (720 Grad), Anfang VOR Grad vor dem Zünd-OT
    const vh = t.hub, vc = vh / (t.verd - 1), T = this.tab = { V: new Float64Array(TAB + 2), a: new Float64Array(TAB + 2), e: new Float64Array(TAB + 2), b: new Float64Array(TAB + 2) }, sch = t.nocke, auf = 142 - 34 * sch, zuA = 366 + 40 * sch, einAuf = 354 - 38 * sch, einZu = 578 + 52 * sch, gr = Math.pow(vh / 5e-4, .67) * klemme(t.umax / 7000, .75, 1.4), Aa = 7.6e-4 * gr, Ae = 9.6e-4 * gr;
    const hubk = (g, a, b) => { if (g <= a || g >= b) return 0; const x = Math.sin(Math.PI * (g - a) / (b - a)); return Math.min(1, 1.22 * Math.pow(x, 1.7)); };
    for (let i = 0; i < TAB + 2; i++) { const g = i / TAB * 720 - VOR, r = g * Math.PI / 180, c = Math.cos(r), si = Math.sin(r) * .29; T.V[i] = vc + vh * .5 * (1 - c + (1 - Math.sqrt(1 - si * si)) / .29); T.a[i] = Aa * hubk(g, auf, zuA); T.e[i] = Ae * hubk(g, einAuf, einZu); const x = klemme((g + 18) / (52 + 10 * sch), 0, 1); T.b[i] = x * x * (3 - 2 * x); }
    if (neu) for (let k = 0; k < n; k++) { const p = this.off[k] % 1, i = p * TAB | 0; this.V[k] = T.V[i]; this.M[k] = P0 * T.V[i] / (RGAS * 420); this.Mr[k] = this.M[k] * .2; this.pa[k] = p; }
    // Querschnitte
    const kreis = mm => Math.PI * mm * mm / 4e6; this.Sk = kreis(t.krumm); this.Sr = kreis(t.rohrd); this.Sa = Math.max(kreis(30), 1.05e-3 * gr); this.Skam = this.Sr * (1 + 9 * t.kammer); this.Se = this.Sr * .92;
    this.klang(t); this.fern(true, sofort);
  }
  /** Klangfarbe, Mechanik und feste Filter */
  klang(t) {
    const sr = this.sr; BAENDER.forEach((f, i) => { const e = this.eq[i], db = t.eq[i] || 0; e.an = Math.abs(db) > .05; e.setze(i === 0 ? 'tief' : i === BAENDER.length - 1 ? 'hoch' : 'glocke', i === 0 ? 65 : i === BAENDER.length - 1 ? 5600 : f, i === 0 || i === BAENDER.length - 1 ? .7 : 1.15, db, sr); });
    const g = Math.pow(5e-4 / t.hub, .2); [[620, 5], [1350, 7], [2450, 9], [4300, 11]].forEach(([f, q], i) => this.block4[i].setze('band', f * g, q, 0, sr)); [[1750, 16], [2920, 20], [4650, 24]].forEach(([f, q], i) => this.rohr3[i].setze('band', f * (60 / t.rohrd) ** .5, q, 0, sr)); this.zf.setze('band', 1500 * (60 / t.rohrd) ** .5, .55, 0, sr); this.af.setze('band', 900, .6, 0, sr);
    this.pegel = Math.pow(10, (t.norm || 0) / 20) * 6.2e-5; this.nachP = Math.pow(10, t.laut / 20); this.trieb = 1 + t.biss * 5; this.triebN = 1 / Math.tanh(this.trieb * .55) * .55;
  }
  /** Langsames: Temperaturen, Schallgeschwindigkeit, Rohrlängen in Abtastwerten. Alle 64 Werte */
  fern(erst, sofort) {
    const t = this.t, sr = this.sr, um = klemme(this.u / t.umax, 0, 1.1), last = this.zu ? .15 : this.gas, N = 64, warmZiel = klemme(last * (.45 + .55 * um) + .12 * um, 0, 1); this.warm += (warmZiel - this.warm) * (sofort ? 1 : .006); const T1 = 620 + 560 * this.warm, T2 = T1 * .80, T3 = T1 * .66;
    this.c1 = schall(T1); this.c2 = schall(T2); this.c3 = schall(T3); this.T1 = T1; const c = this.c1; for (let k = 0; k < this.zyl; k++) { const R = this.kr[k], L = t.kruemmer * this.lk[k]; R.laenge(L / c * sr, sofort, N); R.a = .86; R.g = 1 - .035 * Math.sqrt(L * 40 / t.krumm) - .02; const A = this.ar[k]; A.laenge(t.trichter * this.la[k] / 348 * sr, sofort, N); A.a = .88; A.g = .965; }
    const teil = t.paar ? klemme(.25 + .5 * t.trennung, .2, .8) : .4; for (let b = 0; b < 2; b++) { const L1 = t.rohr * teil + (b ? t.ungleich * .85 : 0), L2 = t.rohr * (1 - teil), v = b ? 1.043 : 1; this.haupt[b].laenge(L1 / this.c2 * sr, sofort, N); this.nach[b].laenge(L2 * v / this.c2 * sr, sofort, N); this.kammer[b].laenge((.32 + .25 * t.kammer) * v / this.c3 * sr, sofort, N); this.end[b].laenge(t.endrohr * v / this.c3 * sr, sofort, N); const v1 = .012 * Math.sqrt(1 + t.rohr) * 60 / t.rohrd; for (const [R, l] of [[this.haupt[b], L1], [this.nach[b], L2], [this.kammer[b], .4], [this.end[b], t.endrohr]]) { R.g = 1 - v1 * (1 + l) - .008; R.a = klemme(.93 - .07 * l, .4, .95); } }
    this.schnorchel.laenge(.55 / 345 * sr, sofort, N); this.schnorchel.a = .7; this.schnorchel.g = .95; const a = t.rohrd / 2000; this.eA = 1 - Math.exp(-this.c3 / (a * sr) * .95); this.eI = 1 - Math.exp(-345 / (.024 * sr) * .9); this.dA = 1 - Math.exp(-2 * Math.PI * (650 + 15000 * Math.pow(1 - t.daempfer, 2.4)) * (.32 + .68 * Math.sqrt(last)) / sr);
    this.zk = this.c1 / this.Sk; this.za = 348 / this.Sa; this.Yk = this.Sk / this.c1; this.Yh = this.Sr / this.c2; const s1 = this.Sr, s2 = this.Skam, s3 = this.Se; this.k1 = (s1 - s2) / (s1 + s2); this.k2 = (s2 - s3) / (s2 + s3);
    if (erst || t.turbo) { this.tf.setze('band', 3200 + 5200 * this.lad, 3.5, 0, sr); }
  }
  /** Zustand von außen: Drehzahl, Gas 0..1, Ladedruck in bar, Laderdrehzahl 0..1, Zündung aus, Tempo in m/s */
  steuer(u, gas, druck = 0, lader = 0, zu = false, tempo = 0) { this.uz = klemme(u, 200, 14000); this.gz = klemme(gas, 0, 1); this.dz = klemme(druck, 0, 2.5); this.lz = klemme(lader, 0, 1.2); this.tempo = tempo; if (zu && !this.zu && this.gas > .4) this.spritz = Math.min(1.5, this.spritz + .55 * this.gas); this.zu = !!zu; }
  abblasen(w) { this.blas = klemme(w, 0, 1.3); this.blasT = 0; }
  /** Drehzahl und Gas ohne Übergang setzen (für Proben) */
  sofort() { this.u = this.uz; this.gas = this.gz; this.druck = this.dz; this.lad = this.lz; this.warm = klemme(this.gas * (.45 + .55 * this.u / this.t.umax), 0, 1); this.fern(true, true); }

  /** n Werte rechnen, Stereo. → Zahl der Schubknaller in diesem Stück */
  rechne(L, R, von, n) {
    const t = this.t, sr = this.sr, dt = 1 / sr, Z = this.zyl, { V: tV, a: tA, e: tE, b: tB } = this.tab, { P, M, V, B, Q, J, Mr, pa, off, bank, kr, ar, iR, kraft, wK, wN } = this, kU = 1 - Math.exp(-dt / .011), kG = 1 - Math.exp(-dt / .010), itb = !!t.einzel, kP = 1 - Math.exp(-dt / (itb ? .012 : .035)), paar = t.paar ? 2 : 1, wd = t.turbo ? .8 : 0, tT = 2 / (2 + wd), tR = wd / (2 + wd), steil = t.schaerfe * 2.1 / P0, reib = .9 / P0, rau = t.rausch * t.rausch, turb = .012 + .85 * rau, kr1 = 1 - Math.exp(-2 * Math.PI * 5200 / sr), kS = 1 - Math.exp(-2 * Math.PI * (itb ? 2600 : 3400) / sr), kE = 1 - Math.exp(-dt / .22), kH = 1 - Math.exp(-2 * Math.PI * 170 / sr), eqs = this.eq.filter(e => e.an), raum = t.raum, { haupt, nach, kammer, end, mu, dz1, dz2, eR, eS, hN, hV, hK, hR, hE, hF, sB, rB } = this, nb = Z / paar, daempf = 1 - .25 * t.daempfer, seite = 1 - .55 * t.trennung, tauschen = paar > 1 ? (1 - t.trennung) * .5 : 0; let knaller = 0, s = this.s;
    for (let i = von; i < von + n; i++) {
      if (!(this.block++ & 63)) this.fern(false, false);
      this.u += (this.uz - this.u) * kU; this.gas += (this.gz - this.gas) * kG; this.druck += (this.dz - this.druck) * kG; this.lad += (this.lz - this.lad) * kU * .5; const u = this.u, gas = this.gas, um = u / t.umax;
      s = Math.imul(s, 1664525) + 1013904223 | 0; const weiss = s * 4.656612e-10, rz = this.rz += (weiss - this.rz) * kr1; this.rs2 += (weiss - this.rs2 * .02) * .004;
      // Saugrohrdruck: bei wenig Drehzahl reicht wenig Gas für volle Füllung
      const auf = klemme(gas * (1.05 + .55 * (1 - um)), 0, 1), offen = (1 - Math.exp(-3.4 * auf)) / .9666, pz = P0 * (.27 + .09 * t.nocke + (.70 - .09 * t.nocke) * offen + this.druck); this.pman += (pz - this.pman) * kP; const pm = this.pman, gegen = t.turbo ? this.druck * .75 * P0 : 0, schub = gas < .03 && u > t.leer * 1.35, T1 = this.T1, zk = this.zk, za = this.za, klappe = .25 + .75 * auf;
      const dp = u / 120 * dt * (1 + this.rs2 * .005 * (1 + t.unruhe) * klemme(2 - um * 3, .15, 1)); this.ph += dp; if (this.ph >= 1) this.ph -= 1; const ph = this.ph; let klopf = 0, saug = 0, pSum = 0; sB[0] = sB[1] = 0;
      for (let k = 0; k < Z; k++) {
        let p = ph + off[k]; if (p >= 1) p -= 1; const x = p * TAB, j = x | 0, f = x - j, v = tV[j] + (tV[j + 1] - tV[j]) * f, dV = v - V[k], vor = pa[k]; V[k] = v; pa[k] = p; let pk = P[k], m = M[k], dQ = 0, dmo = 0, dmi = 0, qa = 0, qe = 0;
        if (p < vor) { // neues Arbeitsspiel: frische Füllung abschätzen, Zündung würfeln
          const frisch = Math.max(0, m - Mr[k]), l = klemme(pm / P0, .2, 1), wild = (.007 + .045 * (1 - l)) * (1 + 4 * t.unruhe * (1.25 - l)); let e = kraft[k] * (1 + wild * this.normal()); if (this.zu) { e = 0; this.spritz = Math.min(1.5, this.spritz + .06 * gas); } else if (schub) e = 0; else if (t.unruhe > .25 && l < .55 && this.zufall() < (t.unruhe - .25) * .16) e *= .25; Q[k] = frisch * 2.15e6 * Math.max(0, e); B[k] = 0; J[k] = (this.normal() * .0010 * (1 + 2 * t.unruhe) + (1 - l) * .006) * TAB;
        } else if (p >= .5556 && vor < .5556) Mr[k] = m; // Restgas im oberen Totpunkt
        if (Q[k] > 0 && p < .16) { const y = klemme(x - J[k], 0, TAB - 1), yj = y | 0, b = tB[yj] + (tB[yj + 1] - tB[yj]) * (y - yj); dQ = Q[k] * (b - B[k]); if (dQ > 0) B[k] = b; else dQ = 0; }
        const Aa = tA[j] + (tA[j + 1] - tA[j]) * f, Ae = tE[j] + (tE[j + 1] - tE[j]) * f, K1 = kr[k], A1 = ar[k], rk = K1.hinten(), ri = A1.hinten();
        if (Aa > 1e-8) { // Auslass: Druckausgleich mit Rückwirkung des Rohrs, begrenzt durch Schallgeschwindigkeit im Ventil
          const pb = Math.max(2e3, P0 + gegen + 2 * rk), d = pk - pb, raus = d > 0, rho = raus ? m / v : pb / (RGAS * T1), K = 2 * Aa * Aa * rho, g = .68 * Aa * Math.sqrt((raus ? pk : pb) * rho); let q = (Math.sqrt(K * K * zk * zk + 4 * K * (raus ? d : -d)) - K * zk) * .5; if (q > g) q = g; qa = raus ? q : -q * .55; dmo = qa * dt; if (dmo > m * .3) dmo = m * .3;
        }
        if (Ae > 1e-8) { const pi = Math.max(2e3, pm + 2 * ri), d = pi - pk, rein = d > 0, rho = rein ? pi / (RGAS * 310) : m / v, K = 2 * Ae * Ae * rho, g = .68 * Ae * Math.sqrt((rein ? pi : pk) * rho); let q = (Math.sqrt(K * K * za * za + 4 * K * (rein ? d : -d)) - K * za) * .5; if (q > g) q = g; qe = rein ? q : -q; dmi = qe * dt; if (dmi < -m * .3) dmi = -m * .3; }
        const alt = pk; pk += (-KAPPA * pk * dV + (KAPPA - 1) * dQ - KAPPA * (dmo > 0 ? pk * v / m : RGAS * T1) * dmo + KAPPA * (dmi > 0 ? RGAS * 310 : pk * v / m) * dmi) / v; m += dmi - dmo; P[k] = pk < 2e3 ? 2e3 : pk > 2.5e7 ? 2.5e7 : pk; M[k] = m < 1e-7 ? 1e-7 : m; klopf += (pk - alt) * (dQ > 0 ? 1 : .12);
        // Welle in den Krümmer: Rückwelle plus Ausstoß, mit Verwirbelung im Ventilspalt
        wN[k] = rk * .97 + zk * qa * (1 + turb * rz); let an = K1.vorn(); an *= 1 - klemme(Math.abs(an) * reib, 0, .6); wK[k] = an; sB[bank[k]] += an;
        // Ansaugrohr: Sog in Richtung Trichter
        const av = ri * .97 - za * qe * (1 + .06 * rz), ax = A1.vorn(); if (itb) { iR[k] += (ax - iR[k]) * this.eI; const y = -iR[k] * (klappe * 1.9 - .95); saug += (ax + y) * klappe * .30; A1.rein(av, y * .96); } else { pSum += ax; A1.rein(av, this.plen * .5 - ax * .88); }
      }
      if (!itb) { this.plen += (pSum * .85 / Math.sqrt(Z) - this.plen) * .035; const sk = this.schnorchel, sv = sk.vorn(); this.sR += (sv - this.sR) * this.eI; sk.rein(this.plen * (.10 + .9 * auf), -this.sR * .9); saug = (sv - this.sR * .9) * Math.sqrt(Z) * 2.4; } this.sL += (saug - this.sL) * kS; this.sL2 += (this.sL - this.sL2) * kS; this.sH += (this.sL2 - this.sH) * kH; saug = this.sL2 - this.sH; // kleine Öffnungen strahlen Tiefes kaum ab
      // Schubknallen: unverbranntes Gemisch zündet im Rohr
      let bu = 0; if (gas > .55 && !this.zu && um > .45) this.ladung = Math.min(1, this.ladung + dt * 1.6); else if (gas < .2) { if (this.ladung > .25 && um > .38) this.spritz = Math.min(1.5, this.spritz + this.ladung * (.35 + .8 * um)); this.ladung = 0; }
      if (this.spritz > .02 && t.knall > .01) { this.knallZeit -= dt; if (this.knallZeit < 0 && (gas < .35 || this.zu)) { const z1 = this.zufall(), z2 = this.zufall(); this.knallZeit = .035 + z1 * z2 * .32; this.bumsA = (.35 + .65 * this.zufall()) * Math.min(1, .4 + this.spritz) * t.knall * 1.5e5; this.bums = 1; this.bumsT = Math.exp(-1 / ((.0011 + .0028 * z2) * sr)); this.spritz -= .12 + .16 * z1; this.bumsP = z1 < .5 ? 0 : 1; knaller++; } if (gas > .5 && !this.zu) this.spritz *= 1 - dt * 3; }
      if (this.bums > .001) { bu = this.bumsA * this.bums * (.75 + .5 * weiss); this.bums *= this.bumsT; }
      // Sammler je Zylinderbank, dahinter die Turbine: sie bremst und glättet
      const Yk = this.Yk, Yh = this.Yh, YS = nb * Yk + Yh, k1 = this.k1, k2 = this.k2; let aus = 0, strom = 0;
      for (let b = 0; b < paar; b++) { const H = haupt[b], N = nach[b], m0 = H.hinten(), pJ = 2 * (Yk * sB[b] + Yh * m0) / YS, an = H.steil(steil), n0 = N.hinten(); rB[b] = pJ; let hin = an, her = n0; if (wd) { mu[b] += (an - mu[b]) * .72; hin = mu[b] * tT + n0 * tR; her = n0 * tT + an * tR; } H.rein(pJ - m0 + (paar === 1 || this.bumsP === b ? bu : 0), her); hN[b] = hin; hV[b] = N.steil(steil); hK[b] = kammer[b].hinten(); hR[b] = kammer[b].vorn(); hE[b] = end[b].hinten(); hF[b] = end[b].vorn(); }
      for (let k = 0; k < Z; k++) kr[k].rein(wN[k], (rB[bank[k]] - wK[k]) * .985);
      if (paar > 1) { const a = hN[0], b = hN[1]; hN[0] = a * (1 - tauschen) + b * tauschen; hN[1] = b * (1 - tauschen) + a * tauschen; }
      for (let b = 0; b < paar; b++) { // Topf und Endrohr
        const nv = hV[b], kh = hK[b], kv = hR[b], eh = hE[b], ev = hF[b]; nach[b].rein(hN[b], nv * k1 + kh * (1 - k1)); dz1[b] += (nv * (1 + k1) - kh * k1 - dz1[b]) * this.dA; dz2[b] += (dz1[b] - dz2[b]) * this.dA; kammer[b].rein(dz2[b] * daempf, kv * k2 + eh * (1 - k2)); end[b].rein(kv * (1 + k2) - eh * k2, eS[b]); eR[b] += (ev - eR[b]) * this.eA; const z = -eR[b] * .97; eS[b] = z; aus += (ev + z) * (b ? seite : 1); strom += ev - z;
      }
      // Strömungsrauschen am Endrohr: folgt den Stößen
      const mach = Math.abs(strom) / (P0 * 1.35 * paar) + .12 * um * (.2 + .8 * gas); aus += this.zf.lauf(weiss) * mach * mach * rau * 5.2e4 * (1 - .6 * t.daempfer);
      if (t.blech > .01) { const e = aus, F = this.rohr3; aus += (F[0].lauf(e) + F[1].lauf(e) * .9 + F[2].lauf(e) * .8) * t.blech * 3.2; } // das Rohr klingelt mit
      // Motorblock und Ventiltrieb, Getriebe
      let mech = 0; if (t.mechanik > .005) { this.hub4 += dp * Z * 2; if (this.hub4 >= 1) { this.hub4 -= 1; this.tick = (.5 + this.zufall()) * (.25 + um); } this.tick *= .986; const e = klopf * .0016 + this.tick * weiss * 85, F = this.block4; mech = (F[0].lauf(e) * 1.1 + F[1].lauf(e) + F[2].lauf(e) * .9 + F[3].lauf(e) * .75) * t.mechanik * 15; }
      if (t.getriebe > .005) { this.phG += u / 60 * 21.3 * dt; if (this.phG > 1) this.phG -= 1; this.phG2 += this.tempo * 6.1 * dt; if (this.phG2 > 1) this.phG2 -= 1; const a = this.phG * 6.2831853, b = this.phG2 * 6.2831853; mech += (Math.sin(a) + .45 * Math.sin(2 * a) + (this.tempo > 1 ? .7 * Math.sin(b) + .4 * Math.sin(3 * b) : 0)) * t.getriebe * (.35 + .65 * gas) * um * 560; }
      // Turbo: Pfeifen, Abblasen
      let tu = 0; if (t.turbo && t.pfeifen > .005) { const l = this.lad; this.phT += (2300 + 7400 * l + 900 * um) * dt; if (this.phT > 1) this.phT -= 1; tu = (Math.sin(this.phT * 6.2831853) * .55 + this.tf.lauf(weiss) * 2.2) * l * l * t.pfeifen * 520; }
      if (this.blas > .01) { this.blasT += dt; const T = this.blasT, w = this.blas; if (!(this.block & 31)) this.bf.setze('band', t.flattern ? 1300 + 1500 * Math.exp(-T * 4) : 1500 + 4200 * Math.exp(-T * 7), t.flattern ? 1.6 : 1, 0, sr); if (t.flattern) { const p = T * (19 + 9 * Math.exp(-T * 3)), z = Math.max(0, Math.sin(p * 6.2831853)); tu += this.bf.lauf(weiss) * z * z * z * w * Math.exp(-T * 4.2) * t.ablassen * 1.5e4; } else tu += this.bf.lauf(weiss) * w * Math.min(1, T * 160) * Math.exp(-T * 9) * t.ablassen * 1.15e4; if (T > 1) this.blas = 0; }
      const an = saug * t.ansaug * .62 + this.af.lauf(weiss) * t.ansaug * offen * um * 260; let y = this.hp2.lauf(this.hp.lauf(aus * t.auspuff * (1 - .55 * (1 - Math.sqrt(gas)) * klemme(um * 3.3 - .66, 0, 1)) + an + mech + tu)) * this.pegel; for (let e = 0; e < eqs.length; e++) y = eqs[e].lauf(y);
      if (!t.roh) { this.env += (Math.abs(y) - this.env) * kE; y *= klemme(Math.pow(.12 / (this.env + .0015), .36), .75, 4.6); } // Ohr und Aufnahmegerät gleichen laut und leise zum Teil aus
      y = Math.tanh(y * this.trieb) * this.triebN * this.nachP; // Biss: wie ein übersteuertes Mikrofon am Auspuff
      // Umgebung: Bodenreflexion und wenig Nachhall im Freien
      let l = y, r = y; if (raum > .005) { const B0 = this.boden, bm = B0.length - 1; B0[this.bi] = y; this.bz += (B0[this.bi - 87 & bm] - this.bz) * .35; this.bi = this.bi + 1 & bm; const H = this.hallL, I = this.hallI, zf = this.hallZ, a = H[0][I[0]], b = H[1][I[1]], c = H[2][I[2]], e = H[3][I[3]], su = (a + b + c + e) * .5, yy = y * .5; zf[0] += ((a - su) * .8 + yy - zf[0]) * .42; zf[1] += ((b - su) * .8 + yy - zf[1]) * .42; zf[2] += ((c - su) * .8 + yy - zf[2]) * .42; zf[3] += ((e - su) * .8 + yy - zf[3]) * .42; for (let q = 0; q < 4; q++) { H[q][I[q]] = zf[q]; if (++I[q] >= H[q].length) I[q] = 0; } l += this.bz * raum * .5 + (a - c) * raum * .34; r += this.bz * raum * .5 + (b - e) * raum * .34; }
      L[i] = l; R[i] = r;
    }
    this.s = s; if (!Number.isFinite(haupt[0].z1 + nach[0].z1 + end[0].z1 + this.plen + L[von + n - 1])) { this.rette(); for (let i = von; i < von + n; i++) L[i] = R[i] = 0; } return knaller;
  }
  /** Notbremse, falls sich eine Rechnung aufschaukelt */
  rette() { for (const r of [...this.kr, ...this.ar, ...this.haupt, ...this.nach, ...this.kammer, ...this.end, this.schnorchel]) r.leer(); this.P.fill(P0); for (let k = 0; k < this.zyl; k++) this.M[k] = P0 * this.V[k] / (RGAS * 420); for (const q of PAARE) this[q].fill(0); this.plen = this.sR = this.rz = this.sL = this.sL2 = 0; this.sH = 0; this.env = .12; for (const f of [...this.eq, ...this.block4, ...this.rohr3, this.hp, this.hp2, this.tf, this.bf, this.zf, this.af]) f.x = f.y = 0; for (const h of this.hallL) h.fill(0); this.hallZ.fill(0); this.boden.fill(0); this.iR.fill(0); this.kaputt = (this.kaputt || 0) + 1; }
}

/** Ein Stück am Stück rechnen. verlauf(sekunde) → [u, gas, druck, lader, zu, tempo] oder feste Werte. → { l, r } */
export function rendere(t, sr, dauer, verlauf, { samen = 1, vorlauf = .35, blase } = {}) {
  const S = new MotorSynth(sr, t, samen), n = Math.round(dauer * sr), v = Math.round(vorlauf * sr), l = new Float32Array(n), r = new Float32Array(n), w = typeof verlauf === 'function' ? verlauf : () => verlauf; S.steuer(...w(0)); S.sofort(); const vl = new Float32Array(256), vr = new Float32Array(256); for (let i = 0; i < v; i += 256) S.rechne(vl, vr, 0, 256);
  for (let i = 0; i < n; i += 128) { S.steuer(...w(i / sr)); const b = blase?.(i / sr, 128 / sr); if (b) S.abblasen(b); S.rechne(l, r, i, Math.min(128, n - i)); } return { l, r, S };
}

/** Vorverstärkung, mit der jeder Klang gleich laut ist: gemessen bei Vollgas in der Mitte und oben. → dB */
export function gleichLaut(t, sr = 32000) { const q = { ...t, roh: 1, norm: 0, laut: 0, biss: 0, raum: 0 }; let e = 0, n = 0; for (const [a, d] of [[.48, .6], [.8, 1]]) { const { l } = rendere(q, sr, .3, [t.umax * a, 1, t.turbo * d, d], { vorlauf: .15 }); for (const v of l) { const y = Math.atanh(Math.min(.99, Math.max(-.99, v / (.55 / Math.tanh(.55))))); e += y * y; n++; } } return Math.round(20 * Math.log10(.15 / Math.sqrt(e / n + 1e-12)) * 10) / 10; }

// ---------- Tonfaden ----------
if (typeof registerProcessor === 'function') registerProcessor('motor', class extends AudioWorkletProcessor {
  constructor(o) {
    super(); this.S = new MotorSynth(sampleRate, o.processorOptions.ton, 3); this.still = 0; this.z = 0; this.zeig = false; this.port.onmessage = ({ data: d }) => { if (d.st) { if (this.still > STILL) { this.S.steuer(...d.st); this.S.sofort(); } this.S.steuer(...d.st); this.still = 0; } if (d.ton) this.S.setze(d.ton); if (d.blase) this.S.abblasen(d.blase); if (d.zeig !== undefined) this.zeig = d.zeig; if (d.ende) this.ende = true; };
  }
  process(_, [aus]) {
    if (this.ende) return false; if (++this.still > STILL) return true; // seit einer halben Sekunde kein Lebenszeichen vom Spiel: nichts rechnen
    const L = aus[0], R = aus[1] || L, n = L.length, k = this.S.rechne(L, R, 0, n), rest = STILL - this.still; if (rest < 60) for (let i = 0; i < n; i++) { const g = Math.max(0, rest - i / n) / 60; L[i] *= g; if (R !== L) R[i] *= g; }
    if (k) this.port.postMessage({ knall: k }); if (this.zeig && ++this.z % 10 === 0) this.port.postMessage({ ph: this.S.ph, u: this.S.u }); return true;
  }
});
const STILL = Math.round(.5 * (typeof sampleRate === 'number' ? sampleRate : 48000) / 128);
