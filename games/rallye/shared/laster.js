// Der Laster: Kabine über dem Motor, Kofferaufbau auf sichtbarem Rahmen, Starrachsen, Räder bis zur Hüfte. Von Hand gesetzt wie die Autos in schalen.js, aber mit eigenem Bauplan.
// Maße in Metern: x links, y ab Straße, z vorn ab Mitte des Radstands. Radstand, Radgröße und Breite stehen in form.js, die Fahrwerte in teile.js (werteLaster).
import { Schnitzer, LACK } from './schale.js';
import { linien } from './karosserie.js';
const klemme = (v, a, b) => v < a ? a : v > b ? b : v, misch = (a, b, t) => a + (b - a) * t;
const ZV = 2.05, ZH = -2.05, RY = .63, BO = .80, UNTEN = .98, XS = 1.20, XK = 1.225, VORN = .86, HINTEN = -3.15, KANTE = 2.72, STAHL = '#70859e', GRAU = '#565a60', ROHR = '#b8bec6';
/** Radausschnitt: so hoch muss das Blech bei z mindestens beginnen */
const bogen = z => { let y = UNTEN; for (const c of [ZV, ZH]) { const d = Math.abs(z - c); if (d < BO) y = Math.max(y, RY + Math.sqrt(BO * BO - d * d)); } return y; };
const stellen = (a, b, c) => { const w = Math.sqrt(BO * BO - (UNTEN - RY) ** 2), l = [a, b]; for (let i = 0; i <= 8; i++) { const z = c - w * Math.cos(i / 8 * Math.PI); if (z > a + .02 && z < b - .02) l.push(z); } return l.sort((p, q) => p - q); };
const linie = (Z, Y, z) => { let i = 0; while (i < Z.length - 2 && z > Z[i + 1]) i++; return misch(Y[i], Y[i + 1], klemme((z - Z[i]) / (Z[i + 1] - Z[i]), 0, 1)); };
class Bau extends Schnitzer { /** Fläche links und rechts, zeigt immer vom Inneren weg */ fl(a, b, c, d, art = LACK, o = {}) { const z = (a[2] + b[2] + c[2] + d[2]) / 4; return this.vier(a, b, c, d, art, { zu: [0, 1.9, klemme(z, -2.6, 2.4)], ...o }); } }

// ---------- Kabine: Grundriss je Höhe, von der Rückwand um die Ecke bis zur Mitte vorn ----------
const HOEHEN = [.72, 1.20, 1.90, 2.72, 2.90], GRUND = [
  [[XS, 1.02], [XS, 1.62], [XS, 2.62], [1.12, 2.84], [.97, 2.94], [0, 3.00]], [[XS, 1.02], [XS, 1.62], [XS, 2.62], [1.13, 2.87], [.99, 2.98], [0, 3.04]], [[XS, 1.02], [XS, 1.62], [XS, 2.62], [1.13, 2.86], [.99, 2.96], [0, 3.02]],
  [[1.10, 1.02], [1.10, 1.62], [1.10, 2.50], [1.045, 2.66], [.92, 2.75], [0, 2.81]], [[1.00, 1.05], [1.00, 1.62], [.99, 2.40], [.93, 2.54], [.82, 2.61], [0, 2.66]],
];
/** Punkt der Kabinenhaut: k Spalte (auch dazwischen), y Höhe */
const kab = (k, y, raus = 0) => { let r = 0; while (r < 3 && y > HOEHEN[r + 1]) r++; const t = klemme((y - HOEHEN[r]) / (HOEHEN[r + 1] - HOEHEN[r]), 0, 1), i = klemme(Math.floor(k), 0, 4), q = l => [0, 1].map(j => misch(GRUND[l][i][j], GRUND[l][i + 1][j], k - i)), a = q(r), b = q(r + 1); return [misch(a[0], b[0], t) + (k < 3.2 ? raus : raus * .3), y, misch(a[1], b[1], t) + (k > 2.8 ? raus : 0)]; };
/** Nach z statt nach Spalte, nur für die Flanke */
const flanke = (z, y, raus = 0) => { const o = y > 1.9 ? klemme((y - 1.9) / .82, 0, 1) : 0, z3 = misch(2.62, 2.50, o); return z < 1.62 ? kab((z - 1.02) / .6, y, raus) : kab(1 + (z - 1.62) / (z3 - 1.62), y, raus); };

const WZ = [1.02, 1.62, 2.20, 2.62], WY = [1.52, 1.66, 1.60, 1.86]; // heller Dünenkamm auf der Tür
function kabine(B) {
  // Flanke unten: bis zum Kamm hell, darüber ein schwarzer Strich, dann Hauptfarbe
  for (const Z = stellen(1.02, 2.62, ZV), i = { v: 0 }; i.v < Z.length - 1; i.v++) { const a = Z[i.v], b = Z[i.v + 1]; B.fl(flanke(a, bogen(a)), flanke(b, bogen(b)), flanke(b, linie(WZ, WY, b)), flanke(a, linie(WZ, WY, a)), LACK, { v: 3, ton: a < 1.62 ? .96 : a < 2.2 ? 1.04 : .99 }); }
  for (let i = 0; i < 3; i++) { const a = WZ[i], b = WZ[i + 1], d = [.05, .035, .06, .03]; B.fl(flanke(a, WY[i]), flanke(b, WY[i + 1]), flanke(b, WY[i + 1] + d[i + 1]), flanke(a, WY[i] + d[i]), LACK, { v: 4 }).fl(flanke(a, WY[i] + d[i]), flanke(b, WY[i + 1] + d[i + 1]), flanke(b, 1.92), flanke(a, 1.92), LACK, { v: 2 }); }
  for (const [y0, y1] of [[.98, 1.20], [1.20, 1.86]]) B.fl(kab(2, y0), kab(3, y0), kab(3, y1), kab(2, y1), LACK, { v: 3 }).fl(kab(3, y0), kab(4, y0), kab(4, y1), kab(3, y1), LACK, { v: y0 > 1 ? 2 : 3 });
  B.fl(kab(2, 1.86), kab(3, 1.86), kab(3, 1.92), kab(2, 1.92), LACK, { v: 4 }).fl(kab(3, 1.86), kab(4, 1.86), kab(4, 1.92), kab(3, 1.92), LACK, { v: 2 });
  // Oberteil: Rückfeld, Türrahmen, Pfosten
  B.fl(kab(0, 1.92), kab(1, 1.92), kab(1, KANTE), kab(0, KANTE), LACK, { v: 2 });
  const T = (u, y, r = 0) => kab(1 + u, y, r), F = [[.10, 1.99], [.93, 1.99], [.88, 2.64], [.12, 2.64]], A = [[0, 1.92], [1, 1.92], [1, KANTE], [0, KANTE]]; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; B.fl(T(...A[i]), T(...A[j]), T(...F[j]), T(...F[i]), LACK, { v: 2, ton: 1.02 }).fl(T(...F[i], .004), T(...F[j], .004), T(F[j][0], F[j][1], -.045), T(F[i][0], F[i][1], -.045), 2, { zu: [1.16, 2.3, 2.05], innen: true }); }
  for (const [a, b] of [[2, 3], [3, 4]]) B.fl(kab(a, 1.92), kab(b, 1.92), kab(b, KANTE), kab(a, KANTE), LACK, { v: a === 2 ? 2 : 4 });
  for (let i = 0; i < 5; i++) B.fl(kab(i, KANTE), kab(i + 1, KANTE), kab(i + 1, 2.90), kab(i, 2.90), LACK, { v: 2 }); // Dachkante
  const D = [0, 1, 2, 3, 4, 5].map(i => kab(i, 2.90)), M = [[0, 2.93, 1.05], [0, 2.945, 1.62], [0, 2.94, 2.3], [0, 2.92, 2.66]]; B.fl(D[0], D[1], M[1], M[0], LACK, { v: 2 }).fl(D[1], D[2], M[2], M[1], LACK, { v: 2 }).fl(D[2], D[3], D[4], M[2], LACK, { v: 2, ton: 1.03 }).fl(D[4], D[5], M[3], M[2], LACK, { v: 2 });
  B.fl([XS, UNTEN, 1.02], [1.20, 1.92, 1.02], [0, 1.92, 1.02], [0, UNTEN, 1.02], 6).fl([1.20, 1.90, 1.02], [1.10, KANTE, 1.02], [0, KANTE, 1.02], [0, 1.90, 1.02], LACK, { v: 6 }).fl([1.10, KANTE, 1.02], [1.0, 2.90, 1.05], [0, 2.93, 1.05], [0, KANTE, 1.02], LACK, { v: 6 }); // Rückwand
  // Türfugen, Griff, Trittstufe
  for (const z of [1.66, 2.58]) B.fl(flanke(z - .006, bogen(z) + .02, .004), flanke(z + .006, bogen(z) + .02, .004), flanke(z + .006 - .05 * (z > 2), 2.70, .004), flanke(z - .006 - .05 * (z > 2), 2.70, .004), 6);
  B.farbe('#1b1d20', 3).platte([[XS + .004, 1.80, 1.74], [XS + .004, 1.80, 1.96], [XS + .004, 1.845, 1.96], [XS + .004, 1.845, 1.74]], [.03, 0, 0], 15);
  B.farbe('#e29a1e', 4).platte([[XS, 1.34, 2.74], [XS, 1.34, 2.84], [XS, 1.39, 2.84], [XS, 1.39, 2.74]].map(p => [1.145, p[1], p[2]]), [.035, 0, 0], 15);
  // Dach: Sonnenblende, Lampenbügel, Hutze für den Ladeluftkühler
  B.platte([[0, 2.76, 2.82], [.93, 2.75, 2.76], [.90, 2.71, 2.90], [0, 2.72, 2.965]], [0, .028, -.004], LACK, 2);
  B.farbe('#2a2d31', 3).stab([.74, 2.90, 2.34], [.74, 3.05, 2.40], .018, 15).rohr([-.80, 3.05, 2.40], [.80, 3.05, 2.40], .018, .018, 6, 15); for (const x of [.20, .58]) B.lampe(x, 3.06, 2.50, .105, .10, 2, -.06, 10);
}
/** Koffer: Dünen aus drei Lagen, die Kämme sind schwarz nachgezogen */
const KZ = [HINTEN, -2.72, -2.05, -1.35, -.70, .05, .55, VORN], K1 = [1.55, 1.95, 1.72, 1.52, 1.80, 1.46, 1.36, 1.50], K2 = [.05, .09, .05, .035, .10, .05, .04, .05], K3 = [2.30, 2.16, 2.34, 2.56, 2.34, 2.02, 2.20, 2.40];
function koffer(B) {
  for (const Z = stellen(HINTEN, VORN, ZH).concat(KZ.slice(1, -1)).sort((a, b) => a - b), i = { v: 0 }; i.v < Z.length - 1; i.v++) { const a = Z[i.v], b = Z[i.v + 1]; if (b - a < 1e-4) continue; const m = (a + b) / 2, s = KZ.findIndex(z => z > m); B.fl([XK, bogen(a), a], [XK, bogen(b), b], [XK, linie(KZ, K1, b), b], [XK, linie(KZ, K1, a), a], LACK, { v: 2, ton: [1, .95, 1.04, .98, 1.05, .96, 1.02, .99][s] }); }
  const lage = (U, O, v, ton) => { for (let i = 0; i < KZ.length - 1; i++) B.fl([XK, U[i], KZ[i]], [XK, U[i + 1], KZ[i + 1]], [XK, O[i + 1], KZ[i + 1]], [XK, O[i], KZ[i]], LACK, { v, ton: ton(i) }); }, K12 = K1.map((y, i) => y + K2[i]); lage(K1, K12, 4, () => 1); lage(K12, K3, 3, i => .76 + .05 * (i * 5 % 3)); lage(K3, K3.map(() => KANTE), 3, i => 1 + .05 * (i * 7 % 3));
  const D = (z, k) => k ? [1.02, 2.985, klemme(z, HINTEN + .10, VORN - .05)] : [XK, KANTE, z], M = z => [0, 3.03, klemme(z, HINTEN + .10, VORN - .05)]; for (let i = 0; i < KZ.length - 1; i++) { const a = KZ[i], b = KZ[i + 1]; B.fl(D(a), D(b), D(b, 1), D(a, 1), LACK, { v: 2 }).fl(D(a, 1), D(b, 1), M(b), M(a), LACK, { v: 3 }); }
  for (const [z, s, v] of [[VORN, -.05, 2], [HINTEN, .10, 3]]) { B.fl([XK, UNTEN, z], [0, UNTEN, z], [0, KANTE, z], [XK, KANTE, z], LACK, { v }).fl([XK, KANTE, z], [0, KANTE, z], [0, 3.03, z + s], [1.02, 2.985, z + s], LACK, { v: 2 }); }
  // Hecktüren: Fuge, Scharniere, Kamm
  const H = HINTEN - .004; B.quer([[UNTEN + .04, H], [UNTEN + .04, H - .004], [2.68, H - .004], [2.68, H]], .006, 6); B.fl([XK, UNTEN, H], [0, UNTEN, H], [0, 1.42, H], [XK, K1[0], H], LACK, { v: 2 }).fl([XK, K1[0], H], [0, 1.42, H], [0, 1.47, H], [XK, K12[0], H], LACK, { v: 4 }); B.farbe('#8b9097', 4); for (const y of [1.30, 2.35]) B.platte([[1.06, y, H], [1.20, y, H], [1.20, y + .07, H], [1.06, y + .07, H]], [0, 0, -.03], 15); B.platte([[.05, 1.7, H], [.09, 1.7, H], [.09, 2.15, H], [.05, 2.15, H]], [0, 0, -.035], 15);
  // Klappenfugen und Regenleiste an der Seite
  for (const z of [-1.18, .10]) B.fl([XK + .003, UNTEN + .02, z - .006], [XK + .003, UNTEN + .02, z + .006], [XK + .003, KANTE - .03, z + .006], [XK + .003, KANTE - .03, z - .006], 6); B.farbe('#aeb4bb', 4).platte([[XK, 2.44, -2.95], [XK, 2.44, .75], [XK, 2.475, .75], [XK, 2.475, -2.95]], [.022, 0, 0], 15);
  // Lufthutze vorn auf dem Dach
  B.prisma([[-.46, 2.99, .62], [-.42, 3.20, .58], [-.42, 3.20, .20], [-.46, 3.02, -.42]], [.0001, 0, 0], 2); const von = B.p.length / 3; B.prisma([[-.46, 2.99, .62], [-.46, 3.20, .60], [-.46, 3.20, .22], [-.46, 3.01, -.45]], [.92, 0, 0], LACK).faerbe(von, LACK, 2); B.prisma([[-.38, 3.045, .622], [.38, 3.045, .622], [.38, 3.165, .613], [-.38, 3.165, .613]], [0, 0, .006], 6);
  for (const z of [-1.2, -2.0]) B.platte([[0, 3.02, z - .2], [.30, 3.01, z - .2], [.30, 3.01, z + .2], [0, 3.02, z + .2]], [0, .035, 0], LACK, 3);
}
/** Rahmen, Achsaufnahmen, Tank, Auspuff hinter der Kabine */
function rahmen(B) {
  B.farbe('#33373c', 2); for (const s of [1, -1]) B.quader(s * .44, .93, -.10, .10, .22, 6.05); for (const z of [-2.9, -1.2, -.2, 1.0]) B.quader(0, .93, z, .80, .16, .10);
  B.fl([XK, UNTEN, VORN], [0, UNTEN, VORN], [0, UNTEN, HINTEN], [XK, UNTEN, HINTEN], 6, { zu: [0, 3, 0] }).fl([XS, 1.18, 1.02], [0, 1.18, 1.02], [0, 1.18, 2.90], [1.1, 1.18, 2.90], 6, { zu: [0, 3, 2] });
  for (const c of [ZV, ZH]) { const N = 8, a0 = Math.asin((UNTEN - RY) / BO), q = (i, x, r = BO) => { const a = misch(a0, Math.PI - a0, i / N); return [x, RY + Math.sin(a) * r, c - Math.cos(a) * r]; }, xo = c > 0 ? XS : XK; for (let i = 0; i < N; i++) B.vier(q(i, xo), q(i + 1, xo), q(i + 1, .60), q(i, .60), 6, { zu: [.9, RY, c], innen: true }).vier(q(i, .60), q(i + 1, .60), [.60, UNTEN, c], [.60, UNTEN, c], 6, { zu: [0, RY, c] });
    // Schwarze Verbreiterung
    B.farbe('#26282b', 1); for (let i = 0; i < N; i++) { const o = { zu: [0, RY, c] }, b = BO + .085, x = xo + .055; B.vier(q(i, x, BO - .01), q(i + 1, x, BO - .01), q(i + 1, x - .015, b), q(i, x - .015, b), 15, o).vier(q(i, x - .015, b), q(i + 1, x - .015, b), q(i + 1, xo - .01, b + .02), q(i, xo - .01, b + .02), 15, o).vier(q(i, x, BO - .01), q(i + 1, x, BO - .01), q(i + 1, xo - .05, BO - .01), q(i, xo - .05, BO - .01), 15, { zu: [.9, RY, c], innen: true }); } for (const i of [0, N]) B.platte([q(i, xo - .03, BO - .01), q(i, xo + .05, BO - .01), q(i, xo + .035, BO + .085), q(i, xo - .03, BO + .085)], [0, -.06, 0], 15); }
  B.farbe('#8d939a', 5); for (const s of [1, -1]) B.quader(s * .86, .80, -.42, .56, .40, .92); B.farbe('#3b3f45', 3); for (const z of [-.72, -.12]) for (const s of [1, -1]) B.quader(s * .86, .80, z, .575, .415, .05); B.farbe('#2b2e33', 2); for (const s of [1, -1]) B.quader(s * 1.02, .70, .93, .26, .04, .42).quader(s * 1.02, .88, .93, .26, .03, .36); // Tanks, Tritte
  B.farbe('#a9aeb5', 6).rohr([-1.02, .95, .94], [-1.02, 2.96, .94], .062, .062, 9, 15, null).rohr([-1.02, 2.90, .94], [-1.02, 3.10, .86], .064, .060, 9, 15, 6); B.farbe('#3a3e43', 2).rohr([-1.02, 1.5, .94], [-1.02, 2.45, .94], .085, .085, 9, 15); // Auspuff
  B.farbe('#1e2023', 2).rohr([1.0, 1.0, .94], [1.0, 2.98, .94], .07, .07, 8, 15).rohr([1.0, 2.98, .94], [1.0, 3.08, .94], .11, .11, 8, 15); // Ansaugrohr
  B.farbe(ROHR, 5); for (const z of [ZV, ZH]) B.stab([.58, 1.02, z + .18], [.50, 1.52, z + .05], .022, 15, 6);
}
export function lRumpf(L, spec) { const B = new Bau(); kabine(B); koffer(B); nummernfeld(B); rahmen(B); lappen(B, spec); return B; }
function lappen(B, spec) { const f = spec.bau.lappen; if (!f) return; B.farbe(['', '#c4262b', '#e5b32a', '#1f2124'][f], 1); for (const z of [1.16, -2.98]) B.platte([[.66, .96, z], [1.20, .96, z], [1.20, .44, z - .10], [.66, .44, z - .10]], [0, 0, -.018], 15).platte([[.66, .44, z - .10], [1.20, .44, z - .10], [1.20, .39, z - .22], [.66, .39, z - .22]], [0, .015, 0], 15); }

/** Frontklappe mit Kühlergrill: dreht sich um ihre Oberkante, dahinter sitzt der Motor */
export function lHaube() {
  const B = new Bau(), p = (x, y, r = 0) => { const q = kab(5 - x / .99, y); return [x, y, q[2] + r]; }, X = [0, .50, .96]; // x ab Mitte
  for (let i = 0; i < 2; i++) { for (const [a, b] of [[1.62, 1.84], [1.16, 1.24]]) B.fl(p(X[i], a), p(X[i + 1], a), p(X[i + 1], b), p(X[i], b), LACK, { v: 2 }); B.fl(p(X[i], 1.24, -.05), p(X[i + 1] * .97, 1.24, -.05), p(X[i + 1] * .97, 1.62, -.05), p(X[i], 1.62, -.05), 6); }
  B.fl(p(.84, 1.24), p(.96, 1.24), p(.96, 1.62), p(.90, 1.62), LACK, { v: 2 });
  // Drei Streben in flacher V-Form
  B.farbe(STAHL, 5); for (const [y, h] of [[1.285, .055], [1.395, .060], [1.515, .070]]) B.platte([p(0, y - .03, -.01), p(.86, y + .035, -.01), p(.87, y + .035 + h, -.01), p(0, y - .03 + h, -.01)], [0, 0, .045], 15);
  B.platte([p(0, 1.245, .03), p(.075, 1.275, .03), p(.075, 1.55, .03), p(0, 1.60, .03)], [0, 0, .022], LACK, 4); // Mittelsteg
  B.platte([p(0, 1.695, .002), p(.66, 1.700, .002), p(.66, 1.785, .002), p(0, 1.790, .002)], [0, 0, .022], 2); for (const [a, b] of [[.02, .20], [.225, .405], [.43, .63]]) B.platte([p(a, 1.712, .025), p(b, 1.715, .025), p(b, 1.770, .025), p(a, 1.773, .025)], [0, 0, .006], 3); // Lichtleiste
  B.platte([p(.72, 1.70), p(.94, 1.80), p(.94, 1.66)], [0, 0, .006], LACK, 4); return B;
}
export function lStossV() {
  const B = new Bau(), P = [[0, 3.10], [.82, 3.05], [1.13, 2.90], [1.245, 2.70]], q = (i, y, r = 0) => [P[i][0] - r, y, P[i][1] - r]; for (let i = 0; i < 3; i++) B.fl(q(i, .84, .03), q(i + 1, .84, .03), q(i + 1, .93), q(i, .93), LACK, { v: 2 }).fl(q(i, .93), q(i + 1, .93), q(i + 1, 1.12), q(i, 1.12), LACK, { v: i ? 4 : 2 }).fl(q(i, 1.12), q(i + 1, 1.12), q(i + 1, 1.165, .10), q(i, 1.165, .10), LACK, { v: 2, zu: [0, .9, 2.4] }).fl(q(i, .84, .03), q(i + 1, .84, .03), q(i + 1, .86, .4), q(i, .86, .4), 6, { zu: [0, 2, 2.6] });
  B.fl([1.245, .84, 2.70], [1.245, 1.12, 2.70], [1.14, 1.12, 2.66], [1.14, .84, 2.66], 6, { zu: [1.2, 1, 3] });
  B.platte([[0, .965, 3.095], [.62, .965, 3.058], [.62, 1.07, 3.058], [0, 1.07, 3.095]], [0, 0, .008], 6); // Schlitz
  // Scheinwerfer um die Ecke, mit Blinker
  const F = (x0, z0, x1, z1, y0, y1, r, art) => B.fl([x0 + r * .5, y0, z0 + r], [x1 + r * .5, y0, z1 + r], [x1 + r * .5, y1, z1 + r], [x0 + r * .5, y1, z0 + r], art); F(.80, 3.055, 1.13, 2.90, .935, 1.11, .012, 2); F(.90, 3.012, 1.08, 2.928, .955, 1.095, .020, 3); F(1.15, 2.87, 1.225, 2.74, .955, 1.095, .018, 19);
  // Bergehalter: gelochte Dreiecke unter dem Rahmen, gelbe Haken
  B.farbe('#aab0b7', 4).platte([[.40, .90, 2.96], [.70, .90, 2.96], [.58, .52, 2.90], [.50, .52, 2.90]], [0, 0, -.05], 15); B.platte([[.50, .84, 2.962], [.60, .84, 2.962], [.55, .64, 2.93]], [0, 0, .006], 6); B.farbe('#33373c', 3).rohr([-.66, .55, 2.88], [.66, .55, 2.88], .03, .03, 7, 15); B.farbe('#e3a21c', 3).platte([[.28, .86, 3.06], [.36, .86, 3.06], [.36, .86, 3.19], [.28, .86, 3.19]], [0, .03, 0], 15); return B;
}
export function lStossH() {
  const B = new Bau(), z = HINTEN; B.farbe('#2b2e33', 2).quader(0, .82, z + .10, 2.20, .16, .12); for (const x of [.96]) { B.platte([[x - .14, .87, z + .02], [x + .14, .87, z + .02], [x + .14, .97, z + .02], [x - .14, .97, z + .02]], [0, 0, -.03], 2).platte([[x - .12, .885, z - .01], [x + .02, .885, z - .01], [x + .02, .955, z - .01], [x - .12, .955, z - .01]], [0, 0, -.006], 4).platte([[x + .04, .885, z - .01], [x + .12, .885, z - .01], [x + .12, .955, z - .01], [x + .04, .955, z - .01]], [0, 0, -.006], 19); } B.platte([[1.10, 2.58, z - .002], [1.18, 2.58, z - .002], [1.18, 2.67, z - .002], [1.10, 2.67, z - .002]], [0, 0, -.015], 4); B.farbe('#e3a21c', 3).quader(.5, .74, z + .02, .07, .05, .14).quader(-.5, .74, z + .02, .07, .05, .14); return B;
}
export function lSpiegel(L, s) { const B = new Bau(); B.farbe('#1c1e21', 2).zug([[s * 1.10, 2.66, 2.56], [s * 1.34, 2.62, 2.62], [s * 1.38, 2.10, 2.66], [s * 1.18, 1.88, 2.64]], .016, 15, 5); const von = B.p.length / 3; B.prisma([[s * 1.26, 2.12, 2.70], [s * 1.50, 2.12, 2.64], [s * 1.50, 2.54, 2.62], [s * 1.26, 2.54, 2.68]], [0, 0, -.09], LACK); B.faerbe(von, LACK, 2); B.prisma([[s * 1.28, 2.15, 2.605], [s * 1.48, 2.15, 2.545], [s * 1.48, 2.51, 2.525], [s * 1.28, 2.51, 2.585]], [0, 0, -.008], 5); return B; }
export function lGlas() {
  const B = new Bau(), T = (u, y) => kab(1 + u, y, -.02); B.fl(T(.10, 1.99), T(.93, 1.99), T(.88, 2.64), T(.12, 2.64), 1); const p = (x, y) => { const t = klemme((y - 1.9) / .82, 0, 1), b = misch(.99, .92, t); return [x * b, y, kab(5 - x, y)[2] - .004]; }; for (const [a, b] of [[0, .5], [.5, 1]]) B.fl(p(a, 1.86), p(b, 1.86), p(b, 2.72), p(a, 2.72), 1);
  B.farbe('#131416', 1); for (const x of [-.42, .38]) B.rohr([x + .30, 1.88, 3.045], [x - .12, 2.02, 3.02], .010, .008, 4, 15).rohr([x + .24, 2.00, 3.03], [x - .42, 2.03, 3.01], .009, .009, 4, 15); return B;
}
/** Was man durch die Scheiben sieht: Schalensitze, Käfig, Netz, Armaturen */
export function lInnen() {
  const B = new Bau(), d = { einmal: true }; B.farbe('#1d1f23', 1).quader(0, 1.24, 1.95, 2.24, .06, 1.84); B.quader(0, 1.95, 1.06, 2.10, 1.5, .04); B.farbe('#26292e', 1).quader(0, 1.72, 2.72, 2.06, .28, .30, 15, .25);
  for (const s of [1, -1]) { B.farbe('#2f4f86', 1).quader(s * .55, 1.52, 1.68, .52, .14, .52).quader(s * .55, 1.92, 1.40, .52, .84, .14, 15, -.16).quader(s * .55, 2.36, 1.33, .30, .22, .12, 15, -.16); B.farbe('#c9792a', 1).quader(s * .55 - .12, 1.92, 1.485, .05, .66, .02, 15, -.16).quader(s * .55 + .12, 1.92, 1.485, .05, .66, .02, 15, -.16); }
  B.farbe(ROHR, 4).stab([1.02, 1.28, 1.14], [1.0, 2.68, 1.16], .026).stab([1.0, 2.68, 1.16], [.94, 2.68, 2.42], .026).stab([.94, 2.68, 2.42], [1.04, 1.80, 2.74], .026).stab([1.0, 2.60, 1.16], [1.08, 1.40, 2.10], .022).rohr([-.94, 2.68, 2.42], [.94, 2.68, 2.42], .026, .026, 5).rohr([-1.0, 2.68, 1.16], [1.0, 2.68, 1.16], .026, .026, 5).rohr([-1.0, 2.66, 1.16], [1.02, 1.3, 1.16], .024, .024, 5).rohr([1.0, 2.66, 1.16], [-1.02, 1.3, 1.16], .024, .024, 5);
  B.farbe('#17181b', 1); const r = .21, M = [.55, 2.02, 2.36]; for (let i = 0; i < 10; i++) { const q = a => [M[0] + Math.cos(a) * r, M[1] + Math.sin(a) * r * .8, M[2] - Math.sin(a) * r * .6]; B.rohr(q(i * .6283), q((i + 1) * .6283), .014, .014, 4); } B.rohr([.55, 1.98, 2.40], [.55, 1.80, 2.66], .022, .022, 5);
  B.farbe('#101113', 0); for (let i = 1; i < 6; i++) { const z = 1.72 + i * .085; B.stab([1.12, 2.02, z], [1.06, 2.62, z], .004, 15, 3); } for (let i = 1; i < 7; i++) { const y = 2.00 + i * .088; B.stab([1.12 - (y - 2.02) * .1, y, 1.72], [1.12 - (y - 2.02) * .1, y, 2.24], .004, 15, 3); } return B;
}
/** Achse mit Ausgleichsgetriebe, Blattfedern und Streben: bewegt sich mit den Rädern, steht deshalb nicht im Aufbau. Mitte der Räder ist y 0 */
export function lAchse(v) { const B = new Bau(), y = .44; B.farbe('#2c2f34', 2).rohr([-.86, y, 0], [.86, y, 0], .085, .085, 8).rohr([.16 * v - .17, y, 0], [.16 * v + .17, y, 0], .20, .20, 9).rohr([.16 * v, y, 0], [.16 * v, y + .05, -.5 * v], .10, .06, 7); B.farbe('#b7bcc3', 5).quader(.16 * v, y, .20 * v, .20, .20, .05); B.farbe('#3a3e44', 2); for (const s of [1, -1]) for (let i = 0; i < 3; i++) B.quader(s * .44, y + .13 + i * .022, 0, .09, .018, 1.30 - i * .30); B.farbe('#22252a', 2).stab([.62, y - .02, .05 * v], [.50, y + .24, -.95 * v], .028, 15, 6); return B; }
/** Rad: Stollenreifen auf tiefer Felge mit farbigem Ring, Radbolzen und Nabe */
export function lRad(R, b, grob = true) {
  const B = new Bau(), n = 20, f = R * .50, s = (a, r, x) => [x, Math.cos(a) * r, Math.sin(a) * r], dreh = (P, art, m = n) => { for (let k = 0; k < P.length - 1; k++) B.feld(m, 1, art, (u, v) => s(u * 6.28319, ...P[k + v])); }, h = grob ? .038 : .018, RR = R - h;
  B.farbe('#2e2d2d', 1); dreh([[f, -b * .9], [R * .80, -b * 1.06], [RR - .03, -b], [RR, -b * .80], [RR, b * .80], [RR - .03, b], [R * .80, b * 1.06], [f + .02, b * .98], [f, b * .9]], 15);
  const N = 18; for (let i = 0; i < N; i++) for (const [x0, x1, w, dv] of [[.10, .98, .105, .03], [-.98, -.10, .105, -.03]]) { const a = (i + (x0 > 0 ? 0 : .5)) / N * 6.28319, q = (r, x, t) => s(a + t + dv * (Math.abs(x) - .5) * 3, r, x * b), P = [[x0, -w * .75], [x1, -w], [x1, w * .7], [x0, w * .75]]; B.prisma(P.map(([x, t]) => q(RR - .012, x, t * .92)), [0, 0, 0].map((_, k) => s(a, h + .012, 0)[k]), 15); if (x0 > 0) B.poly([q(R * .985, .99, -w * .8), q(R * .985, .99, w * .55), q(R * .88, 1.055, w * .4), q(R * .88, 1.055, -w * .6)], 15, [1, 0, 0]); }
  dreh([[f + .022, b * .99], [f - .004, b * 1.02], [f - .030, b * .99], [f - .045, b * .72]], 12); B.farbe('#b9bec5', 5); dreh([[f - .045, b * .72], [f - .062, b * .74], [f - .075, b * .58]], 15); dreh([[f - .075, b * .58], [f * .62, b * .50]], 12); dreh([[f * .62, b * .50], [f * .56, b * .50]], 6); B.farbe(GRAU, 3); dreh([[f * .56, b * .50], [f * .54, b * .98], [f * .44, b * 1.06], [0, b * 1.07]], 15, 12);
  B.farbe('#cfd3d8', 6); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28319, p = s(a, f * .695, b * .50), q = s(a, f * .695, b * .66); B.rohr(p, q, .015, .012, 5); } B.farbe('#3a3c40', 3); for (let i = 0; i < 5; i++) { const a = (i + .5) / 5 * 6.28319; B.rohr(s(a, f * .26, b * 1.05), s(a, f * .26, b * 1.10), .020, .018, 6); }
  B.feld(n, 1, 6, (u, v) => s(u * 6.28319, f * v, -b * .9)); return B;
}
/** Der Innenraum der Autos passt auch hier, nur höher, weiter vorn und breiter: So liegt er in der Kabine */
export const LCOCKPIT = { haube: [2.98, 1.93], dachV: [2.38, 2.47] };
/** Frontscheibe von innen, u von rechts nach links, v von unten nach oben */
export const lScheibe = (u, v) => { const y = misch(1.88, 2.70, v), t = (y - 1.9) / .82, x = (u - .5) * 2, b = misch(.99, .92, klemme(t, 0, 1)); return [x * b, y, kab(5 - Math.abs(x), y)[2] - .01]; };
/** Maße, mit denen Werkstatt, Kamera, Lampen und Schaden rechnen */
export const lLinien = F => ({ ...linien(F), SV: 2.98, SY: 1.84, N0: 3.05, K0: HINTEN, T0: 2.58, T1: -99, T2: 1.66 });
export const LMASSE = { tuer: [-99, -99, -99, 9], nr: [.34, 1.9, .62] };
/** Feld für die Startnummer am Koffer: liegt als eigene Fläche auf, weil nur Musterlack (v 0) die Nummer trägt */
export function nummernfeld(B) { const [z, y, g] = LMASSE.nr, a = g * .47, x = XK + .006; return B.fl([x, y - a, z - a], [x, y - a, z + a], [x, y + a, z + a], [x, y + a, z - a], LACK, { v: 0, ton: 1.1 }); }
