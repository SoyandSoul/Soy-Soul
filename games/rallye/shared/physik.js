// Fahrphysik: starrer Körper auf vier einzeln gefederten Rädern, Allrad oder Heck, Gänge, Schlupf je Rad und Belag.
// Achsen am Auto: x links, y hoch, z vorn. Fester Takt DT, ohne Bild und ohne Zufall, läuft auch in node.
import { BELAG } from './strecke.js';
export const DT = 1 / 120, G = 9.81, STUETZE = 10000, SCHLUPF = 1.3; // STUETZE: Nm je rad/s Abweichung, SCHLUPF: Antrieb höchstens so weit über der Haftgrenze
const klemme = (v, a, b) => v < a ? a : v > b ? b : v, misch = (a, b, t) => a + (b - a) * t;

/** Grundwerte. Alle Umbauten sind Tauschgeschäfte: jede Wahl kann etwas besser und etwas schlechter (Wahl in shared/teile.js) */
export const BASIS = {
  masse: 1120, Ix: 1650, Iy: 1850, Iz: 520, radR: .32, spur: .77, vorn: 1.27, hinten: -1.23, ansatz: .10, weg: .23, // Aufhängung: Höhe über dem Schwerpunkt und Länge entlastet
  feder: 38000, daempfEin: 2500, daempfAus: 3700, stabi: 9000, radI: 1.25,
  moment: 345, umin: 1000, umax: 7300, gaenge: [3.35, 2.3, 1.7, 1.31, 1.05], achse: 4.35, rueck: 3.4, vornAnteil: .34, sperre: 42,
  bremse: 4300, bremsVorn: .6, hand: 3600, luft: .62, grip: { schotter: 1, asphalt: 1, matsch: 1 }, abstimmung: 1,
};
const KRAFT = u => { const x = u / 5200; return x < 1 ? .52 + .48 * Math.sin(x * 1.5708) : 1 - .42 * (x - 1) ** 1.6 * 2; };
const ECKEN = [[.8, -.2, 1.85], [-.8, -.2, 1.85], [.8, -.2, -1.8], [-.8, -.2, -1.8], [.56, .86, .1], [-.56, .86, .1], [.56, .86, -1], [-.56, .86, -1], [0, .3, 1.9], [0, .3, -1.85]];

export class Auto {
  constructor(strecke, werte = BASIS) {
    this.S = strecke; this.P = werte; this.p = [0, 0, 0]; this.v = [0, 0, 0]; this.w = [0, 0, 0]; this.q = [0, 0, 0, 1]; this.R = new Float64Array(9); // R: Spalten links, hoch, vorn
    this.raeder = [0, 1, 2, 3].map(i => ({ x: (i & 1 ? -1 : 1) * werte.spur, z: i < 2 ? werte.vorn : werte.hinten, vorn: i < 2, om: 0, dreh: 0, druck: 0, druckAlt: 0, last: 0, boden: false, belag: BELAG.schotter, rutsch: 0, fx: 0, px: 0, py: 0, pz: 0, rau: 0, steif: 1, spurFehler: 0 }));
    this.schaden = { motor: 0, lenkung: 0, federung: [0, 0, 0, 0] }; this.lenk = 0; this.stell = 0; this.gang = 1; this.schalt = 0; this.u = 1000; this.gas = 0; this.lader = 0; this.treffer = []; this.luftZeit = 0; this.kopfZeit = 0; this.lage = { i: -1, s: 0, d: 0, b: 3 }; this.n = [0, 1, 0]; this.hilfe = .8;
  }
  setze(s, d = 0) { const q = this.S.punkt(s, d), n = this.S.normale(q.x, q.z, this.n), P = this.P; this.p = [q.x, q.y + P.radR + P.weg - P.ansatz - P.masse * G / 4 / P.feder + .02, q.z]; this.richte(Math.atan2(q.tx, q.tz), n); this.v = [0, 0, 0]; this.w = [0, 0, 0]; for (const r of this.raeder) { r.om = 0; r.druck = r.druckAlt = 0; } this.gang = 1; this.stell = this.lenk = 0; this.u = 1000; this.luftZeit = this.kopfZeit = 0; this.dreh(); this.S.lage(q.x, q.z, this.lage); }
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

  /** Ein Takt. ein: { gas 0..1, bremse 0..1, hand 0..1, lenk -1..1 (positiv = links) } */
  takt(ein) {
    const P = this.P, S = this.S, R = this.R, p = this.p, v = this.v, w = this.w, F = this.F ??= [0, 0, 0], T = this.T ??= [0, 0, 0]; F[0] = F[2] = 0; F[1] = -P.masse * G; T[0] = T[1] = T[2] = 0; this.treffer.length = 0; S.lage(p[0], p[2], this.lage);
    const vz = this.tempo, vx = v[0] * R[0] + v[1] * R[1] + v[2] * R[2], tempo = Math.hypot(v[0], v[1], v[2]), gier = w[0] * R[3] + w[1] * R[4] + w[2] * R[5];
    // Bremse im Stand legt den Rückwärtsgang ein, Gas im Rückwärtsrollen bremst
    let gas = ein.gas, br = ein.bremse; if (this.gang > 0 && br > .3 && vz < .6 && gas < .1) this.gang = -1; else if (this.gang < 0 && (gas > .1 || br < .1 && vz > -.3)) { if (vz > -1.5) this.gang = 1; } if (this.gang < 0) { const h = gas; gas = br; br = h; }
    // Lenkung: Die Räder folgen teilweise der Bewegungsrichtung (Gegenlenkhilfe), der Fahrer legt darauf einen Winkel nach Tempo
    const beta = vz > 3 ? Math.atan2(vx + gier * P.vorn, Math.max(vz, 1)) : 0, rate = Math.abs(ein.lenk) < .05 || Math.sign(ein.lenk) !== Math.sign(this.stell) ? 7 : misch(5, 2.6, klemme(tempo / 24, 0, 1)); this.stell += klemme(ein.lenk - this.stell, -rate * DT, rate * DT);
    const max = misch(.60, .235, klemme((tempo - 3) / 24, 0, 1) ** .7), wunsch = Math.sign(this.stell) * Math.abs(this.stell) ** 1.25 * max, ziel = klemme(wunsch + beta * this.hilfe * klemme((tempo - 3) / 5, 0, 1) + this.schaden.lenkung * .045 * Math.min(1, tempo / 8), -.66, .66); this.lenk += klemme(ziel - this.lenk, -6.5 * DT, 6.5 * DT);

    // Motor und Getriebe
    const RA = this.raeder, G_ = P.gaenge, i = this.gang < 0 ? -P.rueck : G_[this.gang - 1], ue = i * P.achse; let omA = 0; for (const r of RA) omA += r.om * (r.vorn ? P.vornAnteil : 1 - P.vornAnteil) / 2; const vU = u => Math.abs(vz) / P.radR * u * P.achse * 9.549;
    this.schalt = Math.max(0, this.schalt - DT); const rad = Math.abs(omA * ue) * 9.549, frei = P.umin + gas * 3600, uz = Math.max(rad, rad < frei && this.gang <= 1 ? misch(frei, rad, klemme(Math.abs(vz) / 9, 0, 1)) : P.umin); this.u += (uz - this.u) * .22;
    if (this.gang > 0 && !this.schalt) { const uv = vU(G_[this.gang - 1]); if (this.gang < G_.length && uv > P.umax * .945 && this.boden > 1) { this.gang++; this.schalt = .13; } else if (this.gang > 1 && vU(G_[this.gang - 2]) < P.umax * (gas > .5 ? .74 : .6)) { this.gang--; this.schalt = .09; } }
    this.gas += (gas - this.gas) * .16; this.lader += ((this.gas > .5 ? klemme((this.u - 2200) / 1800, 0, 1) : 0) - this.lader) * (this.gas > .5 ? .035 : .1); const begrenzt = this.u > P.umax; let M = this.schalt || begrenzt ? 0 : P.moment * KRAFT(this.u) * this.gas * (.8 + .2 * this.lader) * (1 - .45 * this.schaden.motor); M -= (1 - this.gas) * 38 * klemme((this.u - 900) / 3000, 0, 1.4); this.last = M / P.moment;
    const antrieb = M * ue * .9 / 4; let mv = 0, mh = 0; mv = antrieb * 2 * P.vornAnteil; mh = antrieb * 2 * (1 - P.vornAnteil);

    // Räder
    let boden = 0; const co = [0, 0, 0, 0];
    for (let k = 0; k < 4; k++) {
      const r = RA[k], hx = R[0] * r.x + R[3] * P.ansatz + R[6] * r.z, hy = R[1] * r.x + R[4] * P.ansatz + R[7] * r.z, hz = R[2] * r.x + R[5] * P.ansatz + R[8] * r.z, ax = p[0] + hx, ay = p[1] + hy, az = p[2] + hz; const uy = Math.max(.25, R[4]);
      let t = P.weg; for (let q = 0; q < 2; q++) t = (ay - S.hoehe(ax - R[3] * t, az - R[5] * t)) / uy; const wx = ax - R[3] * t, wz = az - R[5] * t; r.belag = S.belag(wx, wz); const rohr = Math.sin(wx * 5.1 + wz * 2.3) * .5 + Math.sin(wx * 1.9 - wz * 6.7) * .5 + Math.sin(wx * 11.3 + 2.1) * Math.sin(wz * 9.7) * .55; r.rau += (rohr * r.belag.rau - r.rau) * .4; t -= r.rau;
      const lang = t - P.radR, druck = P.weg - lang; r.boden = druck > 0 && R[4] > .1; r.t = Math.min(lang, P.weg); r.druck = r.boden ? Math.min(druck, P.weg + .12) : 0; co[k] = r.druck; r.wx = wx; r.wz = wz; r.wy = ay - R[4] * t; if (r.boden) boden++;
    }
    this.boden = boden; this.luftZeit = boden ? 0 : this.luftZeit + DT; const n = this.nR ??= [0, 1, 0]; let staub = 0;
    for (let k = 0; k < 4; k++) {
      const r = RA[k], voll = r.boden ? (r.belag.i === 5 ? .3 : r.belag.mu) * r.last * P.radR : 1e9; let bremsM = br * P.bremse * (r.vorn ? P.bremsVorn : 1 - P.bremsVorn) / 2 + (r.vorn ? 0 : ein.hand * P.hand / 2); const partner = RA[k ^ 1], sperre = P.sperre * (partner.om - r.om) + P.sperre * .5 * (RA[(k + 2) & 3].om - r.om) * (ein.hand > .3 ? 0 : 1), roh = (r.vorn ? mv : mh) * (ein.hand > .3 && !r.vorn ? 0 : 1), mAn = klemme(roh, -voll * SCHLUPF, voll * SCHLUPF) + sperre;
      // Bremshilfe: kurz vor dem Blockieren, beim Einlenken früher, damit das Auto auch mit voll gedrückter Bremse lenkbar bleibt
      if (ein.hand < .3 || r.vorn) bremsM = Math.min(bremsM, voll * (.95 - .42 * Math.abs(this.stell)) * (vz > 1.5 ? 1 : 2));
      let om = r.om + mAn / P.radI * DT; r.fx = 0; r.rutsch = 0;
      if (r.boden) {
        S.normale(r.wx, r.wz, n); const rx = r.wx - p[0], ry = r.wy - p[1], rz = r.wz - p[2], px = v[0] + w[1] * rz - w[2] * ry, py = v[1] + w[2] * rx - w[0] * rz, pz = v[2] + w[0] * ry - w[1] * rx;
        const ein2 = klemme((r.druck - r.druckAlt) / DT, -4, 4), f = P.feder * (1 - .35 * this.schaden.federung[k]), anschlag = Math.max(0, r.druck - P.weg * .78); let N = f * r.druck + (ein2 > 0 ? P.daempfEin : P.daempfAus) * ein2 + anschlag * f * 5 + P.stabi * (r.druck - co[k ^ 1]); N = klemme(N, 0, 26000) * klemme(n[1] * R[4] + n[0] * R[3] + n[2] * R[5], 0, 1); r.last = N;
        // Rollrichtung in der Bodenebene
        const st = r.vorn ? this.lenk + r.spurFehler : r.spurFehler, cs = Math.cos(st), sn = Math.sin(st); let fx = R[6] * cs + R[0] * sn, fy = R[7] * cs + R[1] * sn, fz = R[8] * cs + R[2] * sn; const dn = fx * n[0] + fy * n[1] + fz * n[2]; fx -= n[0] * dn; fy -= n[1] * dn; fz -= n[2] * dn; const l = 1 / Math.hypot(fx, fy, fz); fx *= l; fy *= l; fz *= l; const lx = n[1] * fz - n[2] * fy, ly = n[2] * fx - n[0] * fz, lz = n[0] * fy - n[1] * fx;
        const vl = px * fx + py * fy + pz * fz, vq = px * lx + py * ly + pz * lz, B = r.belag, bez = Math.max(Math.abs(vl), 2.6), g = B.i === 1 ? P.grip.asphalt : B.i === 2 ? P.grip.matsch : P.grip.schotter, mu = B.mu * g * (1 - .05 * (N / 2750 - 1)) * (r.last > 0 ? 1 : 0), sq = vq / bez / B.a;
        const kr = (o, was) => { const sk = (o * P.radR - vl) / bez / B.k, s = Math.sqrt(sk * sk + sq * sq); const d = s < 1 ? s * (2 - s) : 1 - B.ab * (1 - Math.exp(-(s - 1) * .8)); const f0 = s > 1e-5 ? mu * N * d / s : mu * N * 2; return was ? -f0 * sq : f0 * sk; };
        // Drehzahl so lösen, dass Antrieb, Bremse und Reifenkraft im Gleichgewicht sind (Halbierung, immer stabil)
        const frei = vl / P.radR, dI = DT / P.radI; const brems = (o) => klemme(o / 1.5, -1, 1) * bremsM; let a = Math.min(om, frei) - bremsM * dI * .02 - .01, b = Math.max(om, frei) + bremsM * dI * .02 + .01; if (bremsM > 0) { a = Math.min(a, 0); b = Math.max(b, 0); }
        for (let q = 0; q < 14; q++) { const m = (a + b) / 2; if (m - om + dI * (P.radR * kr(m, 0) + brems(m)) > 0) b = m; else a = m; } r.om = om = (a + b) / 2;
        let Fl = kr(om, 0), Fq = kr(om, 1); r.fx = Fl; const rutsch = Math.hypot(om * P.radR - vl, vq); r.rutsch = rutsch; const roll = B.roll * N * klemme(vl / 1.5, -1, 1), pflug = B.i === 1 ? 0 : .055 * N * klemme(Math.abs(vq) / 6, 0, 1); Fl -= roll; const vb = Math.hypot(vl, vq) + .5; Fl -= pflug * vl / vb; Fq -= pflug * vq / vb;
        if (B.i === 5) { Fl -= vl * 260; Fq -= vq * 260; }
        const hx = rx, hz = rz, hy = ry + .24; this._kraft(n[0] * N, n[1] * N, n[2] * N, rx, ry, rz); this._kraft(lx * Fq, ly * Fq, lz * Fq, hx, hy, hz); this._kraft(fx * Fl, fy * Fl, fz * Fl, rx, ry + .12, rz); staub += rutsch;
      } else { const b = bremsM / P.radI * DT; om = Math.abs(om) < b ? 0 : om - Math.sign(om) * b; r.om = om * .999; r.last = 0; }
      r.druckAlt = r.druck; r.dreh = (r.dreh + r.om * DT) % 6.283185;
    }
    this.gleiten = staub / 4;
    // Luft, Dämpfung, sanfte Hilfe gegen Dreher
    const cl = P.luft * tempo; F[0] -= cl * v[0]; F[1] -= cl * v[1] * .5; F[2] -= cl * v[2]; if (boden) { // Stabilitätshilfe: zieht die Drehung sanft auf das, was die Lenkung verlangt. Mit Handbremse schweigt sie
      const soll = klemme(vz * wunsch / (P.vorn - P.hinten), -9 / Math.max(vz, 4), 9 / Math.max(vz, 4)), ab = gier - soll, halt = vz > 4 && ein.hand < .3 ? -klemme(ab, -1.2, 1.2) * STUETZE * this.hilfe * (boden / 4) : -gier * 200; T[0] += R[3] * halt; T[1] += R[4] * halt; T[2] += R[5] * halt; } else { T[0] -= w[0] * 900; T[1] -= w[1] * 500; T[2] -= w[2] * 700; }
    // Karosserie am Boden
    if (R[4] < .75 || boden < 4) for (const e of ECKEN) { const rx = R[0] * e[0] + R[3] * e[1] + R[6] * e[2], ry = R[1] * e[0] + R[4] * e[1] + R[7] * e[2], rz = R[2] * e[0] + R[5] * e[1] + R[8] * e[2], tief = S.hoehe(p[0] + rx, p[2] + rz) - p[1] - ry; if (tief <= 0) continue; const px = v[0] + w[1] * rz - w[2] * ry, py = v[1] + w[2] * rx - w[0] * rz, pz = v[2] + w[0] * ry - w[1] * rx, N = klemme(tief * 70000 - py * 5000, 0, 42000), q = Math.hypot(px, pz) + .3; this._kraft(-px / q * N * .45, N, -pz / q * N * .45, rx, ry, rz); if (py < -3.2 && tief < .12) this.treffer.push({ wucht: -py * .55, x: e[0], y: e[1], z: e[2], nx: 0, ny: e[1] > 0 ? -1 : 1, nz: 0, art: 'boden' }); }

    // Fortschreiten
    const m = P.masse; v[0] += F[0] / m * DT; v[1] += F[1] / m * DT; v[2] += F[2] / m * DT; this._drehe(T[0] * DT, T[1] * DT, T[2] * DT); const wl = Math.hypot(w[0], w[1], w[2]); if (wl > 9) { w[0] *= 9 / wl; w[1] *= 9 / wl; w[2] *= 9 / wl; }
    if (tempo < .5 && gas < .05 && boden > 2 && (br < .05 || this.gang > 0)) { const h = ein.hand > .2 || br > .05 || Math.abs(vz) < .25 ? .82 : .99; v[0] *= h; v[2] *= h; w[1] *= .9; }
    this._anprall(); p[0] += v[0] * DT; p[1] += v[1] * DT; p[2] += v[2] * DT; p[0] = klemme(p[0], 3, S.W - 3); p[2] = klemme(p[2], 3, S.H - 3); const q = this.q, h = DT / 2, [a, b, c, d] = q; q[0] += h * (w[0] * d + w[1] * c - w[2] * b); q[1] += h * (w[1] * d + w[2] * a - w[0] * c); q[2] += h * (w[2] * d + w[0] * b - w[1] * a); q[3] += h * (-w[0] * a - w[1] * b - w[2] * c); const ql = 1 / Math.hypot(q[0], q[1], q[2], q[3]); q[0] *= ql; q[1] *= ql; q[2] *= ql; q[3] *= ql; this.dreh();
    this.kopfZeit = R[4] < .35 && tempo < 4 ? this.kopfZeit + DT : 0;
  }

  /** Bäume, Steine, Schilder: Rechteck des Autos gegen Kreise */
  _anprall() {
    const R = this.R, p = this.p, v = this.v, w = this.w, l = Math.hypot(R[6], R[8]) || 1, fx = R[6] / l, fz = R[8] / l, lx = fz, lz = -fx, HB = .84, HL = 1.95;
    this.S.nahe(p[0], p[2], h => {
      if (h.um || p[1] - .5 > h.y + h.h) return; const dx = h.x - p[0], dz = h.z - p[2], a = dx * lx + dz * lz, b = dx * fx + dz * fz, ca = klemme(a, -HB, HB), cb = klemme(b, -HL, HL); let ex = a - ca, ez = b - cb, d = Math.hypot(ex, ez); if (d >= h.r) return; let na, nb, tief;
      if (d > 1e-4) { na = -ex / d; nb = -ez / d; tief = h.r - d; } else { const qa = HB - Math.abs(a), qb = HL - Math.abs(b); if (qa < qb) { na = -Math.sign(a) || 1; nb = 0; tief = qa + h.r; } else { na = 0; nb = -Math.sign(b) || 1; tief = qb + h.r; } }
      const nx = na * lx + nb * fx, nz = na * lz + nb * fz, rx = ca * lx + cb * fx, rz = ca * lz + cb * fz, ry = .02, px = v[0] + w[1] * rz - w[2] * ry, pz = v[2] + w[0] * ry - w[1] * rx, vn = px * nx + pz * nz;
      if (h.weich) { h.um = true; const t = Math.hypot(v[0], v[2]); if (t > 1) { v[0] *= .992; v[2] *= .992; } this.treffer.push({ wucht: 0, art: h.art, h, vx: v[0], vz: v[2] }); return; }
      p[0] += nx * tief * .6; p[2] += nz * tief * .6; if (vn >= 0) return; const rn = rz * nx - rx * nz, K = 1 / this.P.masse + rn * rn / this.P.Iy, j = -(1.18) * vn / K, tx = -nz, tz = nx, vt = px * tx + pz * tz, rt = rz * tx - rx * tz, Kt = 1 / this.P.masse + rt * rt / this.P.Iy, jt = klemme(-vt / Kt, -.32 * j, .32 * j); this._stoss(nx * j + tx * jt, 0, nz * j + tz * jt, rx, ry, rz);
      this.treffer.push({ wucht: j / this.P.masse, x: ca, y: h.art === 'stein' ? -.05 : .12, z: cb, nx: na, ny: 0, nz: nb, art: h.art, h });
    });
  }
}

/** Trifft das Auto hart, leidet auch die Technik. Werte 0..1, bewusst mild: Man kommt immer ins Ziel */
export function leide(auto, t) {
  const w = t.wucht; if (w < 1.6 || t.art === 'boden' && t.y > 0) return; const s = auto.schaden, k = (w - 1.6) * .04; if (t.z > 1.2) s.motor = Math.min(1, s.motor + k * .8); if (Math.abs(t.x) > .5) { const i = (t.z > 0 ? 0 : 2) + (t.x > 0 ? 0 : 1); s.federung[i] = Math.min(1, s.federung[i] + k); if (t.z > 0) s.lenkung = klemme(s.lenkung + Math.sign(t.x) * k * .7, -.6, .6); }
}
