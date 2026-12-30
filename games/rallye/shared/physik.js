// Fahrphysik: starrer Körper auf vier einzeln gefederten Rädern, Motor mit Schwungmasse und Turbolader, Schlupf je Rad und Belag, Abtrieb.
// Achsen am Auto: x links, y hoch, z vorn. Fester Takt DT, ohne Bild und ohne Zufall, läuft auch in node. Fahrwerte P kommen aus werte() in teile.js.
import { BELAG } from './strecke.js';
import { saug } from './teile.js';
import { GRUND } from './fahrgefuehl.js';
export const DT = 1 / 120, HOEHE = .44; // HOEHE: Schwerpunkt über der Straße im Stand bei normaler Bodenfreiheit
const G = 9.81, STUETZE = 8.5; // Drehmoment, mit dem das Auto dem gewünschten Winkel folgt: 1/s, mal Trägheit
const klemme = (v, a, b) => v < a ? a : v > b ? b : v, misch = (a, b, t) => a + (b - a) * t, wickel = v => v > Math.PI ? v - 2 * Math.PI : v < -Math.PI ? v + 2 * Math.PI : v;

export class Auto {
  constructor(strecke, werte) {
    const P = this.P = werte; this.S = strecke; this.p = [0, 0, 0]; this.v = [0, 0, 0]; this.w = [0, 0, 0]; this.q = [0, 0, 0, 1]; this.R = new Float64Array(9); // R: Spalten links, hoch, vorn
    P.ansatz = P.radR + P.weg - P.statisch - (HOEHE + P.hoehe - .40); // Federbein so hoch am Aufbau, dass die gewünschte Bodenfreiheit entsteht
    this.raeder = [0, 1, 2, 3].map(i => ({ x: (i & 1 ? -1 : 1) * P.spur, z: i < 2 ? P.vorn : P.hinten, vorn: i < 2, om: 0, dreh: 0, druck: 0, druckAlt: 0, last: 0, boden: false, belag: BELAG.schotter, rutsch: 0, fx: 0, rau: 0, tief: 0, spurFehler: 0 })); const b = P.halbB, l = P.halbL, m = P.mitteZ; this.ecken = [[b, -.24, m + l - .1], [-b, -.24, m + l - .1], [b, -.24, m - l + .1], [-b, -.24, m - l + .1], [.54, .82, .1], [-.54, .82, .1], [.54, .82, -.9], [-.54, .82, -.9], [0, .25, m + l], [0, .25, m - l]];
    this.schaden = { motor: 0, lenkung: 0, federung: [0, 0, 0, 0] }; this.lenk = 0; this.stell = 0; this.gang = 1; this.schalt = 0; this.u = P.motor.leer; this.gas = 0; this.lader = 0; this.druck = 0; this.treffer = []; this.luftZeit = 0; this.kopfZeit = 0; this.lage = { i: -1, s: 0, d: 0, b: 3 }; this.n = [0, 1, 0]; this.hilfe = 1; this.drifthilfe = 1; this.traktion = 1; this.fest = 0; this.drift = 0; this.beta = 0; this.lupf = 9; this.kursrate = 0; this.kurs = null; this.blase = 0; this.sperrZeit = 0; this.schwere = 1; this.fg = GRUND; this.soll = 0; this.stellR = 0; this.eng = .5; this.wank = 0; this.nick = 0; this.quer1 = 0; this.rastet = 0; this.anZeit = 0; this.abZeit = 0; this.sollV = 0; this.frei = 0;
  }
  get ruhe() { return HOEHE + this.P.hoehe - .40; }
  setze(s, d = 0) { const q = this.S.punkt(s, d), n = this.S.normale(q.x, q.z, this.n), P = this.P; this.p = [q.x, q.y + this.ruhe + .01, q.z]; this.richte(Math.atan2(q.tx, q.tz), n); this.v = [0, 0, 0]; this.w = [0, 0, 0]; for (const r of this.raeder) { r.om = 0; r.druck = r.druckAlt = P.statisch; } this.gang = 1; this.stell = this.stellR = this.lenk = 0; this.u = P.motor.leer; this.luftZeit = this.kopfZeit = 0; this.drift = this.soll = 0; this.quer1 = this.rastet = this.anZeit = this.abZeit = this.sollV = this.frei = 0; this.lupf = 9; this.kurs = null; this.kursrate = 0; this.lader = 0; this.gas = 0; this.dreh(); this.S.lage(q.x, q.z, this.lage); }
  richte(yaw, n) { // Blickrichtung und Bodennormale → Quaternion
    let fx = Math.sin(yaw), fz = Math.cos(yaw), fy = -(fx * n[0] + fz * n[2]) / n[1], l = Math.hypot(fx, fy, fz); fx /= l; fy /= l; fz /= l; const lx = n[1] * fz - n[2] * fy, ly = n[2] * fx - n[0] * fz, lz = n[0] * fy - n[1] * fx; const m00 = lx, m01 = n[0], m02 = fx, m10 = ly, m11 = n[1], m12 = fy, m20 = lz, m21 = n[2], m22 = fz, t = m00 + m11 + m22; let x, y, z, w, s;
    if (t > 0) { s = .5 / Math.sqrt(t + 1); w = .25 / s; x = (m21 - m12) * s; y = (m02 - m20) * s; z = (m10 - m01) * s; } else if (m00 > m11 && m00 > m22) { s = 2 * Math.sqrt(1 + m00 - m11 - m22); w = (m21 - m12) / s; x = .25 * s; y = (m01 + m10) / s; z = (m02 + m20) / s; } else if (m11 > m22) { s = 2 * Math.sqrt(1 + m11 - m00 - m22); w = (m02 - m20) / s; x = (m01 + m10) / s; y = .25 * s; z = (m12 + m21) / s; } else { s = 2 * Math.sqrt(1 + m22 - m00 - m11); w = (m10 - m01) / s; x = (m02 + m20) / s; y = (m12 + m21) / s; z = .25 * s; } this.q = [x, y, z, w];
  }
  dreh() { const [x, y, z, w] = this.q, R = this.R; R[0] = 1 - 2 * (y * y + z * z); R[1] = 2 * (x * y + w * z); R[2] = 2 * (x * z - w * y); R[3] = 2 * (x * y - w * z); R[4] = 1 - 2 * (x * x + z * z); R[5] = 2 * (y * z + w * x); R[6] = 2 * (x * z + w * y); R[7] = 2 * (y * z - w * x); R[8] = 1 - 2 * (x * x + y * y); }
  get tempo() { const R = this.R, v = this.v; return v[0] * R[6] + v[1] * R[7] + v[2] * R[8]; }
  get yaw() { return Math.atan2(this.R[6], this.R[8]); }
  /** Kraft F am Weltpunkt (relativ r zum Schwerpunkt) aufsummieren */
  _kraft(fx, fy, fz, rx, ry, rz) { const F = this.F, T = this.T; F[0] += fx; F[1] += fy; F[2] += fz; T[0] += ry * fz - rz * fy; T[1] += rz * fx - rx * fz; T[2] += rx * fy - ry * fx; }
  /** Stoß J (kg·m/s) am Punkt r, Drehung über die Trägheit im Autosystem */
  _stoss(jx, jy, jz, rx, ry, rz) { const v = this.v, m = this.P.masse; v[0] += jx / m; v[1] += jy / m; v[2] += jz / m; this._drehe(ry * jz - rz * jy, rz * jx - rx * jz, rx * jy - ry * jx); }
  _drehe(tx, ty, tz) { const R = this.R, P = this.P, w = this.w; const a = (tx * R[0] + ty * R[1] + tz * R[2]) / P.Ix, b = (tx * R[3] + ty * R[4] + tz * R[5]) / P.Iy, c = (tx * R[6] + ty * R[7] + tz * R[8]) / P.Iz; w[0] += R[0] * a + R[3] * b + R[6] * c; w[1] += R[1] * a + R[4] * b + R[7] * c; w[2] += R[2] * a + R[5] * b + R[8] * c; }

  /** Motor: Drosselklappe, Schwungmasse, Lader. Gibt das Drehmoment an der Kurbelwelle zurück */
  _motor(gas) {
    const m = this.P.motor, u = this.u; this.gas += (gas - this.gas) * (gas > this.gas ? DT / (DT + (m.turbo ? .055 : .035)) : DT / (DT + .05)); const dk = this.gas;
    if (m.turbo) { // Die Turbine hängt am Abgas: wenig Drehzahl oder zu = sie fällt zurück, danach muss sie erst wieder hochlaufen
      const n = this.lader, ziel = Math.pow(klemme((u - 1500) / (m.ab - 1500), 0, 1), .85) * (.10 + .90 * dk), tau = ziel > n ? m.traege * (1.75 - 1.1 * klemme(u / m.ab, 0, 1)) : dk > .3 ? .45 : m.traege * .9 + .35; this.lader = n + (ziel - n) * DT / tau; const vorher = this.druck, soll = m.turbo * this.lader * this.lader * klemme(dk * 1.25 - .15, 0, 1); this.druck += (soll - this.druck) * DT / (soll > this.druck ? .05 : .035); if (vorher > m.turbo * .45 && dk > .5) this.voll = true; if (this.voll && dk < .4 && soll < vorher * .5) { this.voll = false; this.blase = klemme(vorher, .3, 1.4); };
    } else { this.lader = 0; this.druck = 0; }
    this.sperrZeit = Math.max(0, this.sperrZeit - DT); if (u > m.umax + 60) this.sperrZeit = .055; const zu = this.sperrZeit > 0 || this.schalt > 0; const reib = (m.reib * .55 + m.reib * .75 * u / m.umax) * (1 - dk * .85); this.zuend = zu ? 0 : 1; return (zu ? 0 : saug(m, u) * (dk < .02 ? 0 : Math.pow(dk, .8)) * (1 + .84 * this.druck) * (1 - .45 * this.schaden.motor)) - (u > m.leer * 1.15 ? reib : reib * .2);
  }

  /** Ein Takt. ein: { gas 0..1, bremse 0..1, hand 0..1, lenk -1..1 (positiv = links) } */
  takt(ein) {
    const P = this.P, S = this.S, R = this.R, p = this.p, v = this.v, w = this.w, F = this.F ??= [0, 0, 0], T = this.T ??= [0, 0, 0], H = this.hilfe, HD = this.drifthilfe; F[0] = F[2] = 0; F[1] = -P.masse * G; T[0] = T[1] = T[2] = 0; this.treffer.length = 0; S.lage(p[0], p[2], this.lage);
    const vz = this.tempo, vx = v[0] * R[0] + v[1] * R[1] + v[2] * R[2], tempo = Math.hypot(v[0], v[1], v[2]), gier = w[0] * R[3] + w[1] * R[4] + w[2] * R[5], RA = this.raeder;
    // Bremse im Stand legt den Rückwärtsgang ein, Gas im Rückwärtsrollen bremst
    let gas = ein.gas, br = ein.bremse; if (this.gang > 0 && br > .3 && vz < .6 && gas < .1) this.gang = -1; else if (this.gang < 0 && (gas > .1 || br < .1 && vz > -.3)) { if (vz > -1.5) this.gang = 1; } if (this.gang < 0) { const h = gas; gas = br; br = h; }

    // ---------- Absicht des Fahrers ----------
    // Lenkung und Gas bestimmen stufenlos, wie quer das Auto stehen soll (`bs`). Es gibt keinen Schalter zwischen Griff und Drift: Bis `ab` fährt das Auto sauber,
    // darüber wächst der Winkel mit dem Ausschlag. Die Werte stehen in fahrgefuehl.js und lassen sich im Fahrlabor verstellen.
    const FG = this.fg, m0 = P.masse, PV = FG.pivot > 0, beta = this.beta = PV ? tempo > 3 && vz > -4 ? klemme(Math.atan2(vx, vz), -2, 2) : 0 : vz > 3 ? Math.atan2(vx, Math.max(vz, 1)) : 0, betaV = vz > 3 ? Math.atan2(vx + gier * P.vorn, Math.max(vz, 1)) : 0, flott = klemme(tempo / 32, 0, 1) ** .8, SW = this.schwere * FG.gewicht;
    // Gewicht in der Lenkung: Je schneller, desto träger geht das Rad vom Geradeauslauf weg. Zurück zur Mitte hilft die Rückstellkraft, ins Rutschen hinein (Gegenlenken) läuft es von selbst leicht
    const fang = Math.abs(betaV) > .10 && Math.sign(ein.lenk) === Math.sign(betaV) && ein.lenk !== 0, heim = Math.abs(ein.lenk) < Math.abs(this.stell) || Math.sign(ein.lenk) !== Math.sign(this.stell), rate = fang ? 9 : heim ? misch(9, 5, flott) : misch(8, 8 / (1 + 1.5 * SW), flott); this.stellR += klemme(klemme((ein.lenk - this.stell) * 18, -rate, rate) - this.stellR, -DT * 120, DT * 120); this.stell = klemme(this.stell + this.stellR * DT, -1, 1); const st = this.stell, ast = Math.abs(st), seite = Math.sign(st);
    this.lupf = gas > .6 ? (this.lupf < 5 ? this.lupf + DT : 9) : gas < .28 ? (this.vorGas > .6 || this.lupf > 5 && this.hattGas ? 0 : Math.min(4, this.lupf + DT)) : this.lupf; if (gas > .6) this.hattGas = true; else if (gas < .28) this.hattGas = false; this.vorGas = gas; // Zeit seit dem letzten Gaswegnehmen
    const k0 = tempo > 3 ? Math.atan2(v[0], v[2]) : null; if (k0 !== null && this.kurs !== null) this.kursrate += (wickel(k0 - this.kurs) / DT - this.kursrate) * .09; else this.kursrate = 0; this.kurs = k0;
    // Umsetzen: Wer aus dem Drift heraus auf die andere Seite lenkt, nimmt den Schwung mit
    this.wende = Math.max(0, (this.wende || 0) - DT); if (seite && ast > .25 && seite !== this.altSeite) { if (Math.abs(beta) > .16 && Math.sign(beta) === seite) this.wende = .8; this.altSeite = seite; }
    const va0 = P.vornAnteil, ab1 = Math.min(.8, FG.ab + .20 * klemme((vz - 24) / 22, 0, 1)), sauber = klemme((ast - ab1) / Math.max(.12, .96 - ab1), 0, 1), /* bei hohem Tempo braucht es mehr Ausschlag, sonst stellte schon eine kleine Korrektur auf der Geraden das Auto quer */ tor = this.boden > 1 ? PV && vz > -4 ? klemme((tempo - 4) / 4, 0, 1) : klemme((vz - 5) / 6, 0, 1) : 0; this.gasL = (this.gasL ?? 0) + (gas - (this.gasL ?? 0)) * DT * 9;
    // Einrasten (`rast`): Das Auto fährt sauber, bis der Fahrer es anstellt (Gas kurz weg, Bremse, Handbremse oder voller Einschlag unter Last, beim Fronttriebler am spätesten). Danach bleibt es quer, bis er die Lenkung oder das Gas loslässt. `rastet` läuft weich nach, sonst gäbe es wieder den Sprung zwischen Griff und Drift
    let sau = sauber; if (FG.rast > 0) {
      const lenkt = ast > .45 && vz > 8, wollen = ein.hand > .3 && ast > .15 || lenkt && (this.lupf < .35 || br > .3), last1 = gas > .6 && ast > misch(.56, .74, va0); this.anZeit = last1 ? this.anZeit + DT : 0; const setzt = seite && seite * beta > .05; // schon auf der anderen Seite quer: umsetzen, nicht abbrechen
      if (tor > .3 && (wollen || this.anZeit > .12)) { this.quer1 = 1; this.abZeit = 0; } else if (this.quer1) { this.abZeit = ast < .24 || gas < .2 && br < .2 && this.lupf > .5 && ein.hand < .3 ? this.abZeit + DT : 0; if (this.abZeit > .14 && !setzt || tor < .05) this.quer1 = 0; }
      this.rastet += (this.quer1 - this.rastet) * DT * (this.quer1 ? 11 : 6); sau = misch(sauber, misch(sauber * .18, klemme((ast - .14) * 3, 0, 1) * misch(.62, 1, ast), this.rastet), FG.rast);
    }
    let last = misch(1, misch(.30, 1, klemme(this.gasL * 1.15, 0, 1)), FG.gaswinkel); if (this.lupf < .75 && ast > .3) last = Math.max(last, .55 + .55 * FG.lupfer); if (br > .3) last = Math.max(last, .80); if (ein.hand > .3) last = Math.max(last, 1) + .45 * FG.hand; if (this.wende > 0) last *= 1 + .35 * FG.pendel * Math.min(1, this.wende * 2);
    const vonSelbst = FG.gegen * H * HD, selbst = 1 - klemme(1 - vonSelbst, 0, 1) * klemme((Math.abs(beta) - .08) / .2, 0, 1) * (seite * beta > 0 ? 1 : 0), bs0 = -seite * selbst /* wer von Hand gegenlenkt, fängt damit das Auto ab und will nicht gleich auf die andere Seite */ * FG.winkel / 57.3 * sau * tor * last * (1 - (gas > .3 ? .30 : .16) * va0) * (1 - .30 * this.fest) * (1 - .22 * klemme((vz - 28) / 22, 0, 1)); // so quer soll das Auto stehen
    // Schwung (`pivot`, v0.19.1, nach einem Fahrvideo gemessen): Wer eingelenkt vom Gas geht oder bremst, bringt das Auto ins Drehen. Der Winkel wächst mit Masse und Schwung (zweite Ordnung), bis Gas oder Geradeauslenken ihn abbaut, und schwingt danach etwas nach
    if (PV) {
      const los1 = ein.hand > .3 ? 1.2 : klemme(Math.max(1 - this.gasL * 2.2, br > .25 ? 1 : 0), 0, 1); this.frei += (los1 - this.frei) * DT * 10; const gegenan = seite * beta > .12, pw = -seite * Math.min(85, FG.pivot * this.frei * (1 - .30 * klemme((tempo - 24) / 20, 0, 1))) / 57.3 * klemme((ast - .26) / .52, 0, 1) * tor, ziel1 = gegenan ? 0 : Math.abs(pw) > Math.abs(bs0) ? pw : bs0, rein = Math.abs(ziel1) > Math.abs(this.soll) && ziel1 * this.soll >= 0 || ziel1 * this.soll < 0, kk = rein ? FG.biss * misch(1.25, 1, klemme(this.frei, 0, 1)) : FG.auf, z1 = misch(1, .62, FG.wucht);
      this.sollV += (kk * kk * (ziel1 - this.soll) - 2 * z1 * kk * this.sollV) * DT; this.soll += this.sollV * DT; if (tempo < 4) { this.soll *= .96; this.sollV *= .9; }
    } else this.soll += (bs0 - this.soll) * Math.min(1, DT * (Math.abs(bs0) > Math.abs(this.soll) && bs0 * this.soll >= 0 ? 5 + 3 * FG.biss : 1.4 + 1.25 * FG.auf)); if (tempo < 4 && !PV) this.soll = 0; const bs = this.soll; // läuft weich nach, damit das Auto beim Loslassen nicht zurückschnappt
    const quer = klemme((Math.abs(beta) - .09) / .16, 0, 1), dz = tor * Math.max(sau > 0 ? klemme(sau * 3.2, 0, 1) : 0, quer); this.drift += (dz - this.drift) * DT * (dz > this.drift ? 14 : 6); const D = this.drift; // Anteil Drift 0..1, weich
    const mub = this.muB ?? .9, max = misch(.68, misch(.60, .25, klemme((tempo - 3) / 25, 0, 1) ** .7), H), LG = P.vorn - P.hinten, eng0 = klemme(LG * mub * G / Math.max(vz * vz, 9) + (RA[0].belag.a ?? .22) * 1.25, .15, .62); this.eng += (eng0 - this.eng) * .05; /* so weit, wie der Vorderreifen bei diesem Tempo noch etwas davon hat. Wer rutscht, darf in Rutschrichtung entsprechend weiter gegenlenken */ const voll0 = klemme(this.eng + Math.max(0, seite * betaV), .15, .66), wunsch = seite * Math.pow(ast, misch(1.25, 1.15, H)) * misch(voll0, Math.min(max, this.eng * 1.05), H) * FG.einschlag;
    // Die Räder laufen dem Rutschen von selbst nach (`gegen`), der Stick lenkt dazu. Mit ausgeschalteter Lenk- oder Drifthilfe folgen sie allein dem Fahrer, nie von selbst dagegen
    let soll0 = wunsch * misch(1, .72, D * vonSelbst) + betaV * vonSelbst * misch(.75, .94, D); if (HD < .5 || H < .05) { soll0 = wunsch + betaV * .5 * H * (1 - ast); if (soll0 * Math.sign(wunsch) < Math.abs(wunsch) * .35) soll0 = wunsch ? wunsch * .35 : soll0; if (H < .05) soll0 = wunsch; }
    const ziel = klemme(soll0 + this.schaden.lenkung * .045 * Math.min(1, tempo / 8), -.72, .72); this.lenk += klemme((tempo < 3 ? st * .6 : ziel) - this.lenk, -9 * DT, 9 * DT);

    // ---------- Motor und Getriebe ----------
    const M0 = P.motor, GA = P.gaenge, i = this.gang < 0 ? -P.rueck : GA[this.gang - 1], ue = i * P.achse, va = P.vornAnteil; let omA = 0; for (const r of RA) omA += r.om * (r.vorn ? va : 1 - va) / 2; const vU = u => Math.abs(vz) / P.radR * u * P.achse * 9.549, rad = Math.abs(omA * ue) * 9.549; this.schalt = Math.max(0, this.schalt - DT);
    const anfahr = M0.turbo ? 4300 : Math.min(4200, M0.umax * .55), schleif = M0.leer + (anfahr - M0.leer) * gas, uz = rad < schleif && Math.abs(this.gang) <= 1 ? misch(schleif, rad, klemme(Math.abs(vz) / 7.5, 0, 1)) : rad, u1 = Math.max(uz, M0.leer); this.u += (u1 - this.u) * (this.schalt > 0 ? .10 : .30);
    if (this.gang > 0 && !this.schalt && ein.hand < .3) { const uv = vU(i), dreht = rad > M0.umax * .985; this.amEnde = dreht ? (this.amEnde || 0) + DT : rad > M0.umax * .90 ? Math.max(0, (this.amEnde || 0) - DT * .12) : 0; if (this.gang < GA.length && this.boden > 1 && (uv > M0.umax * .955 || this.amEnde > .30 && (vU(GA[this.gang]) > M0.umax * .42 || this.amEnde > 1.1 && vz > 5.5))) { this.gang++; this.schalt = P.schaltzeit; this.hochZeit = this.amEnde > .7 ? 2.2 : .5; this.amEnde = 0; } else if (this.gang > 1) { const unten = vU(GA[this.gang - 2]); this.hochZeit = Math.max(0, (this.hochZeit || 0) - DT); if ((gas < .6 || rad < M0.umax * .60 && (!this.hochZeit || rad < M0.umax * .34)) && unten < M0.umax * (gas > .6 ? (M0.turbo && this.u < M0.ab ? .84 : .74) : br > .3 ? .80 : .56)) { this.gang--; this.schalt = P.schaltzeit * .6; } } }
    const M = this._motor(this.schalt ? gas * .3 : gas); this.last = klemme(M / (M0.nm[2] * (1 + (M0.turbo || 0) * .84)), -.3, 1.2); const kupp = this.schalt > 0 || ein.hand > .3 ? 0 : 1, antrieb = M * ue * .9 * kupp, Irad = P.radI + (kupp && gas + br < 1.5 && br < .3 ? M0.im * ue * ue * .25 : 0); // Schwungmasse hängt über den Gang an den Rädern

    // ---------- Federbeine ----------
    let boden = 0, fest = 0; const co = [0, 0, 0, 0]; let mus = 0;
    for (let k = 0; k < 4; k++) {
      const r = RA[k], hx = R[0] * r.x + R[3] * P.ansatz + R[6] * r.z, hy = R[1] * r.x + R[4] * P.ansatz + R[7] * r.z, hz = R[2] * r.x + R[5] * P.ansatz + R[8] * r.z, ax = p[0] + hx, ay = p[1] + hy, az = p[2] + hz; const uy = Math.max(.25, R[4]), lang0 = P.weg + P.radR;
      let t = P.weg; for (let q = 0; q < 2; q++) t = (ay - S.hoehe(ax - R[3] * t, az - R[5] * t)) / uy; const wx = ax - R[3] * t, wz = az - R[5] * t; r.belag = S.belag(wx, wz); const rohr = Math.sin(wx * 5.1 + wz * 2.3) * .5 + Math.sin(wx * 1.9 - wz * 6.7) * .5 + Math.sin(wx * 11.3 + 2.1) * Math.sin(wz * 9.7) * .55 + Math.sin(wx * .9 + wz * 1.3) * .5; const un = S.ruettel ? S.ruettel() : 0; r.rau += (rohr * (r.belag.rau + un * .022) - r.rau) * .38; t -= r.rau; /* Einsinken: langsam und mit durchdrehenden Rädern tiefer, bei Tempo trägt der Boden besser. Stellen sind verschieden fest */ { const f = klemme(1 - tempo / 48, .45, 1) + .55 * klemme(r.rutsch / 9, 0, 1) * klemme(1.3 - tempo / 14, 0, 1), fest2 = .85 + .22 * Math.sin(wx * .83 + 1.7 * Math.sin(wz * .31)) * Math.sin(wz * .71 + wx * .17); r.tief += ((r.belag.tief || 0) * this.fg.sinken * f * fest2 - r.tief) * .07; t += r.tief; }
      const lang = t - P.radR, druck = P.weg - lang; r.boden = druck > 0 && R[4] > .1; r.t = Math.min(lang, P.weg); r.druck = r.boden ? Math.min(druck, P.weg + .12) : Math.max(0, r.druck - DT * 2.2); co[k] = r.boden ? r.druck : 0; r.wx = wx; r.wz = wz; r.wy = ay - R[4] * t; if (r.boden) { boden++; mus += r.belag.mu * P.grip[r.belag.g]; if (r.belag.i === 1) fest++; }
    }
    this.boden = boden; this.fest = boden ? fest / boden : this.fest; this.muB = boden ? mus / boden : this.muB; this.luftZeit = boden ? 0 : this.luftZeit + DT; const n = this.nR ??= [0, 1, 0], ab = 1.1 * vz * vz; let staub = 0, RX = 0, RZ = 0;
    const om0 = this._om ??= [0, 0, 0, 0]; for (let k = 0; k < 4; k++) om0[k] = RA[k].om;

    // ---------- Räder ----------
    // Traktionshilfe: nimmt Gas weg, sobald ein Antriebsrad mehr Schlupf hat, als der Reifen in Vortrieb umsetzt. Wer driftet oder hart einlenkt, darf die Räder durchdrehen lassen
    const TR = this.traktion, los = klemme(Math.max(D, klemme((Math.abs(beta) - .10) / .22, 0, 1), ast > .6 && vz > 6 ? (ast - .6) * 1.6 : 0), 0, 1);
    for (let k = 0; k < 4; k++) {
      const r = RA[k], B = r.belag, voll = r.boden ? B.mu * P.grip[B.g] * r.last * P.radR : 1e9; let bremsM = br * P.bremse * (r.vorn ? P.bremsVorn : 1 - P.bremsVorn) / 2 + (r.vorn ? 0 : ein.hand * P.hand / 2 * (1 - .55 * FG.flitz * klemme(ast * 3, 0, 1)));
      const anteil = (r.vorn ? va : 1 - va) / 2, sperre = P.sperre * (om0[k ^ 1] - om0[k]) * (anteil > 0 ? 1 : 0) + (va > 0 && va < 1 && ein.hand < .3 ? P.sperre * .5 * (om0[(k + 2) & 3] - om0[k]) : 0), kappe = voll * 3.2, mAn = klemme(antrieb * anteil, -voll * .85, kappe) + sperre, I = anteil > 0 ? Irad : P.radI;
      // Bremshilfe: kurz vor dem Blockieren, beim Einlenken früher, damit das Auto auch mit voll gedrückter Bremse lenkbar bleibt
      if (ein.hand < .3 || r.vorn) bremsM = Math.min(bremsM, voll * (.97 * (P.bremsGriff ?? 1) - .40 * ast) * (vz > 1.5 ? 1 : 2));
      let om = r.om + mAn / I * DT; r.fx = 0; r.rutsch = 0;
      if (r.boden) {
        S.normale(r.wx, r.wz, n); const rx = r.wx - p[0], ry = r.wy - p[1], rz = r.wz - p[2], px = v[0] + w[1] * rz - w[2] * ry, py = v[1] + w[2] * rx - w[0] * rz, pz = v[2] + w[0] * ry - w[1] * rx;
        // Feder wird zum Ende hin härter, Dämpfer bremst Ausfedern stärker als Einfedern, Stabilisator verbindet die Seiten
        const ge = klemme((r.druck - r.druckAlt) / DT, -4.5, 4.5), f = P.feder * (1 - .35 * this.schaden.federung[k]), x = r.druck, anschlag = Math.max(0, x - P.weg * .74); let N = f * x * (1 + .55 * Math.max(0, x / P.weg - .4)) + (ge > 0 ? P.daempfEin * (ge > 1.2 ? 1.2 / ge * .75 + .25 : 1) : P.daempfAus) * ge + anschlag * f * 6 + (r.vorn ? P.stabiV : P.stabiH) * (x - co[k ^ 1]) + ab * (r.vorn ? P.abV : P.abH) / 2; N = klemme(N, 0, 30000) * klemme(n[1] * R[4] + n[0] * R[3] + n[2] * R[5], 0, 1); r.last = N;
        // Rollrichtung in der Bodenebene
        const sw = r.vorn ? this.lenk + r.spurFehler : r.spurFehler, cs = Math.cos(sw), sn = Math.sin(sw); let fx = R[6] * cs + R[0] * sn, fy = R[7] * cs + R[1] * sn, fz = R[8] * cs + R[2] * sn; const dn = fx * n[0] + fy * n[1] + fz * n[2]; fx -= n[0] * dn; fy -= n[1] * dn; fz -= n[2] * dn; const l = 1 / Math.hypot(fx, fy, fz); fx *= l; fy *= l; fz *= l; const lx = n[1] * fz - n[2] * fy, ly = n[2] * fx - n[0] * fz, lz = n[0] * fy - n[1] * fx;
        const vl = px * fx + py * fy + pz * fz, vq = px * lx + py * ly + pz * lz, bez = Math.max(Math.abs(vl), 2.6), mu = B.mu * P.grip[B.g] * (1 - .07 * (N / (P.masse * 2.45) - 1)) * FG.grip * (r.vorn ? misch(1.045, 1.12, H) + .05 * D : misch(1.01 + .045 * flott, .985 + .03 * flott, H) + .05 * D), seit = r.vorn ? 1 : 1 - FG.heck * .42 * D * this.gasL, sq = vq / bez / B.a;
        const kr = (o, was) => { const sk = (o * P.radR - vl) / bez / B.k, s = Math.sqrt(sk * sk + sq * sq), d = s < 1 ? s * (2 - s) : 1 - B.ab * .6 * (1 - Math.exp(-(s - 1) * .45)), f0 = s > 1e-5 ? mu * N * d / s : mu * N * 2; return was ? -f0 * sq * seit : f0 * sk; };
        // Drehzahl so lösen, dass Antrieb, Bremse und Reifenkraft im Gleichgewicht sind (Halbierung, immer stabil)
        const rollt = vl / P.radR, dI = DT / I, brems = o => klemme(o / 1.5, -1, 1) * bremsM; let a = Math.min(om, rollt) - bremsM * dI * .02 - .01, b = Math.max(om, rollt) + bremsM * dI * .02 + .01; if (bremsM > 0) { a = Math.min(a, 0); b = Math.max(b, 0); }
        for (let q = 0; q < 14; q++) { const m = (a + b) / 2; if (m - om + dI * (P.radR * kr(m, 0) + brems(m)) > 0) b = m; else a = m; } om = (a + b) / 2; if (TR > 0 && anteil > 0 && antrieb > 0) { const g = (vl + bez * B.k * (1.12 + (1 - TR) * 3 + los * 2.6)) / P.radR; if (om > g) om = Math.max(g, om - (om - g) * .5); } r.om = om;
        let Fl = kr(om, 0), Fq = kr(om, 1); r.fx = Fl; const rutsch = Math.hypot(om * P.radR - vl, vq); r.rutsch = rutsch; r.quer = vq / (Math.hypot(vl, vq) + .5); const weich = B.i === 5 ? 1 : this.fg.bremst, roll = (B.roll > .02 ? .02 + (B.roll - .02) * weich : B.roll) * N * klemme(vl / 1.5, -1, 1), pflug = (B.i === 0 || B.i === 1 ? 1 : weich) * B.pflug * N * klemme(Math.abs(vq) / 6, 0, 1), vb = Math.hypot(vl, vq) + .5; Fl -= roll + pflug * vl / vb; Fq -= pflug * vq / vb; if (B.i === 5) { Fl -= vl * 260; Fq -= vq * 260; }
        // Seitenkraft greift nah am Rollzentrum an: Der Aufbau neigt sich sichtbar, kippt aber nicht
        this._kraft(n[0] * N, n[1] * N, n[2] * N, rx, ry, rz); this._kraft(lx * Fq, ly * Fq, lz * Fq, rx, ry + .17, rz); this._kraft(fx * Fl, fy * Fl, fz * Fl, rx, ry + .10, rz); RX += lx * Fq + fx * Fl; RZ += lz * Fq + fz * Fl; staub += rutsch;
      } else { const b = bremsM / I * DT; om = Math.abs(om) < b ? 0 : om - Math.sign(om) * b; r.om = om * .999; r.last = 0; }
      r.druckAlt = r.druck; r.dreh = (r.dreh + r.om * DT) % 6.283185;
    }
    this.gleiten = staub / 4; this.wank += ((co[1] + co[3] - co[0] - co[2]) / 2 - this.wank) * .12; this.nick += ((co[0] + co[1] - co[2] - co[3]) / 2 - this.nick) * .12;

    // ---------- Luft und Lenkhilfe ----------
    const cl = P.luft * tempo; F[0] -= cl * v[0]; F[1] -= cl * v[1] * .5; F[2] -= cl * v[2];
    if (boden) {
      const grenze = mub * FG.grip * 11.6 / Math.max(vz, 4), normal = klemme(vz * wunsch / LG, -grenze, grenze); // so schnell sollte sich das Auto im Griff drehen
      // Im Drift dreht sich das Auto auf den gewünschten Winkel zu: hinein mit `biss`, zurück mit `auf`. Schwenkt es weiter aus, als der Fahrer will, wächst der Widerstand
      const fehl = beta - bs, hinein = Math.abs(beta) < Math.abs(bs) && beta * bs >= 0 || bs * beta < 0, zuWeit = Math.max(0, Math.abs(beta) - Math.abs(bs) - .16), k = (hinein && bs ? FG.biss * (this.wende > 0 ? 1 + .3 * FG.pendel : 1) : FG.auf) * (ein.hand > .3 ? 1.25 + .9 * FG.flitz : 1), gd = klemme(this.kursrate + (PV ? -this.sollV + 6 * fehl : k * fehl) + Math.sign(beta) * zuWeit * FG.grenze * misch(.6, 1, HD) * 7, -2.7, 2.7), soll = misch(normal, gd, D), ab2 = klemme(gier - soll, -1.7, 1.7);
      const fest1 = FG.halt * misch(.55, 1, HD) + (zuWeit > 0 ? klemme(zuWeit * 3, 0, 1) * FG.grenze * .5 : 0), halt0 = PV && vz > -4 ? tempo : vz /* quer stehend rollt das Auto kaum noch vorwärts, gehalten werden muss es trotzdem */, kraft = halt0 > 3 ? STUETZE * P.Iy * misch(FG.halt * misch(.25, .75, H), fest1, D) * (boden / 4) * klemme((halt0 - 3) / 4, 0, 1) : 0, halt = -ab2 * kraft - gier * (120 + P.masse * .7 * flott * (1 - D * .7));
      T[0] += R[3] * halt; T[1] += R[4] * halt; T[2] += R[5] * halt;
      // Power-Drift: Unter Last bremst das Querrutschen weniger (`schub`), und der Vortrieb zieht das Auto zur Kurveninnenseite (`zug`)
      if (D > .02 && tempo > 5 && boden > 1) { const vx1 = v[0] / tempo, vz1 = v[2] / tempo, laengs = RX * vx1 + RZ * vz1, g1 = this.gasL * D * (boden / 4); if (laengs < 0 && br < .2 && ein.hand < .3) { const f = -laengs * FG.schub * g1; F[0] += vx1 * f; F[2] += vz1 * f; } const z = P.masse * G * mub * FG.zug * .62 * D * (boden / 4) * misch(.30, 1, this.gasL) * klemme(Math.abs(beta) / .42, 0, 1) * -Math.sign(beta) * (Math.sign(beta) === -seite || !seite ? 1 : .2) * klemme(ast * 1.6, 0, 1); F[0] += vz1 * z; F[2] -= vx1 * z; }
      // Starke Bremse (`bremse`) wirkt zusätzlich zu den Reifen, damit nichts blockiert. Handbremse mit Einschlag dreht vor allem und kostet kaum Tempo (`flitz`)
      if (tempo > 2 && (FG.bremse !== 1 && br > .02 && this.gang > 0 || FG.flitz > 0 && ein.hand > .3)) { const vx1 = v[0] / tempo, vz1 = v[2] / tempo; let f = br > .02 && this.gang > 0 ? -(FG.bremse - 1) * br * .85 * mub * m0 * G * (boden / 4) * klemme((tempo - 2) / 4, 0, 1) : 0; const laengs = RX * vx1 + RZ * vz1; if (ein.hand > .3 && br < .2 && laengs < 0) f += -laengs * FG.flitz * .8 * klemme(ast * 3, 0, 1); F[0] += vx1 * f; F[2] += vz1 * f; }
      // Schwung: Das Gas zieht dorthin, wohin die Nase zeigt, im selben Maß, wie der Motor gerade drückt (Turboloch spürbar). Quer stehende Räder allein brächten kaum Vortrieb
      if (PV && FG.nase > 0 && boden > 1 && tempo > 2 && this.gang > 0) { const z = m0 * G * mub * FG.nase * .75 * (boden / 4) * klemme(this.last, 0, 1) * klemme((Math.abs(beta) - .2) / .6, 0, 1); F[0] += R[6] * z; F[2] += R[8] * z; }
      // Im Drift zieht das Gas enger: zusätzliche Kraft zur Kurveninnenseite, wächst mit dem Pedal
      if (FG.gaszug > 0 && D > .02 && tempo > 5 && boden > 1 && seite && seite * beta < 0) { const z = m0 * G * mub * FG.gaszug * .85 * D * (boden / 4) * this.gasL ** 1.5 * klemme(Math.abs(beta) / .35, 0, 1) * seite * klemme(ast * 1.4, 0, 1); F[0] += v[2] / tempo * z; F[2] -= v[0] / tempo * z; }
    } else { T[0] -= w[0] * 900; T[1] -= w[1] * 500; T[2] -= w[2] * 700; }
    // Karosserie am Boden
    if (R[4] < .75 || boden < 4) for (const e of this.ecken) { const rx = R[0] * e[0] + R[3] * e[1] + R[6] * e[2], ry = R[1] * e[0] + R[4] * e[1] + R[7] * e[2], rz = R[2] * e[0] + R[5] * e[1] + R[8] * e[2], tief = S.hoehe(p[0] + rx, p[2] + rz) - p[1] - ry; if (tief <= 0) continue; const px = v[0] + w[1] * rz - w[2] * ry, py = v[1] + w[2] * rx - w[0] * rz, pz = v[2] + w[0] * ry - w[1] * rx, N = klemme(tief * 70000 - py * 5000, 0, 42000), q = Math.hypot(px, pz) + .3; this._kraft(-px / q * N * .45, N, -pz / q * N * .45, rx, ry, rz); if (py < -3.4 && tief < .12) this.treffer.push({ wucht: -py * .5, x: e[0], y: e[1], z: e[2], nx: 0, ny: e[1] > 0 ? -1 : 1, nz: 0, art: 'boden' }); }

    // ---------- Fortschreiten ----------
    const m = P.masse; v[0] += F[0] / m * DT; v[1] += F[1] / m * DT; v[2] += F[2] / m * DT; this._drehe(T[0] * DT, T[1] * DT, T[2] * DT); const wl = Math.hypot(w[0], w[1], w[2]); if (wl > 9) { w[0] *= 9 / wl; w[1] *= 9 / wl; w[2] *= 9 / wl; }
    if (tempo < .5 && gas < .05 && boden > 2 && (br < .05 || this.gang > 0)) { const h = ein.hand > .2 || br > .05 || Math.abs(vz) < .25 ? .82 : .99; v[0] *= h; v[2] *= h; w[1] *= .9; }
    this._anprall(); p[0] += v[0] * DT; p[1] += v[1] * DT; p[2] += v[2] * DT; p[0] = klemme(p[0], 3, S.W - 3); p[2] = klemme(p[2], 3, S.H - 3); const q = this.q, h = DT / 2, [a, b, c, d] = q; q[0] += h * (w[0] * d + w[1] * c - w[2] * b); q[1] += h * (w[1] * d + w[2] * a - w[0] * c); q[2] += h * (w[2] * d + w[0] * b - w[1] * a); q[3] += h * (-w[0] * a - w[1] * b - w[2] * c); const ql = 1 / Math.hypot(q[0], q[1], q[2], q[3]); q[0] *= ql; q[1] *= ql; q[2] *= ql; q[3] *= ql; this.dreh();
    this.kopfZeit = R[4] < .35 && tempo < 4 ? this.kopfZeit + DT : 0;
  }

  /** Bäume, Steine, Schilder: Rechteck des Autos gegen Kreise */
  _anprall() {
    const R = this.R, p = this.p, v = this.v, w = this.w, l = Math.hypot(R[6], R[8]) || 1, fx = R[6] / l, fz = R[8] / l, lx = fz, lz = -fx, HB = this.P.halbB, HL = this.P.halbL, ZM = this.P.mitteZ;
    this.S.nahe(p[0], p[2], h => {
      if (h.um || p[1] - .5 > h.y + h.h) return; const dx = h.x - p[0], dz = h.z - p[2], a = dx * lx + dz * lz, b = dx * fx + dz * fz - ZM, ca = klemme(a, -HB, HB), cb = klemme(b, -HL, HL); let ex = a - ca, ez = b - cb, d = Math.hypot(ex, ez); if (d >= h.r) return; let na, nb, tief;
      if (d > 1e-4) { na = -ex / d; nb = -ez / d; tief = h.r - d; } else { const qa = HB - Math.abs(a), qb = HL - Math.abs(b); if (qa < qb) { na = -Math.sign(a) || 1; nb = 0; tief = qa + h.r; } else { na = 0; nb = -Math.sign(b) || 1; tief = qb + h.r; } }
      const nx = na * lx + nb * fx, nz = na * lz + nb * fz, cz = cb + ZM, rx = ca * lx + cz * fx, rz = ca * lz + cz * fz, ry = .02, px = v[0] + w[1] * rz - w[2] * ry, pz = v[2] + w[0] * ry - w[1] * rx, vn = px * nx + pz * nz;
      if (h.weich) { h.um = true; const t = Math.hypot(v[0], v[2]); if (t > 1) { v[0] *= .992; v[2] *= .992; } this.treffer.push({ wucht: 0, art: h.art, h, vx: v[0], vz: v[2] }); return; }
      p[0] += nx * tief * .6; p[2] += nz * tief * .6; if (vn >= 0) return; const rn = rz * nx - rx * nz, K = 1 / this.P.masse + rn * rn / this.P.Iy, j = -(1.18) * vn / K, tx = -nz, tz = nx, vt = px * tx + pz * tz, rt = rz * tx - rx * tz, Kt = 1 / this.P.masse + rt * rt / this.P.Iy, jt = klemme(-vt / Kt, -.32 * j, .32 * j); this._stoss(nx * j + tx * jt, 0, nz * j + tz * jt, rx, ry, rz); 
      this.treffer.push({ wucht: j / this.P.masse, x: ca, y: h.art === 'stein' ? -.1 : .08, z: cz, nx: na, ny: 0, nz: nb, art: h.art, h });
    });
  }
}

/** Trifft das Auto hart, leidet auch die Technik. Werte 0..1, bewusst mild: Man kommt immer ins Ziel */
export function leide(auto, t) {
  const w = t.wucht; if (w < 1.6 || t.art === 'boden' && t.y > 0) return; const s = auto.schaden, k = (w - 1.6) * .04; if (t.z > 1.1) s.motor = Math.min(1, s.motor + k * .8); if (Math.abs(t.x) > .5) { const i = (t.z > 0 ? 0 : 2) + (t.x > 0 ? 0 : 1); s.federung[i] = Math.min(1, s.federung[i] + k); if (t.z > 0) s.lenkung = klemme(s.lenkung + Math.sign(t.x) * k * .7, -.6, .6); }
}
