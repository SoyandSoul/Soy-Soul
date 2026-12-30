// Probefahrt im Fahrlabor: dieselbe Fahrphysik wie im Spiel, auf einer ebenen Übungskurve, in wenigen Millisekunden durchgerechnet.
// Ohne Bild, läuft auch in node (tools/tests/simulation.mjs). Gezeichnet wird in simbild.js.
import { BELAG } from './strecke.js';
import { Auto, DT } from './physik.js';
const klemme = (v, a, b) => v < a ? a : v > b ? b : v, wickel = v => { while (v > Math.PI) v -= 2 * Math.PI; while (v < -Math.PI) v += 2 * Math.PI; return v; }, G = 180 / Math.PI;

/** Übungen. weg: Gerade ['g', Meter] oder Bogen ['b', Radius, Grad] (positiv = links). v Anfahrt in m/s, vk Tempo, auf das der Fahrer vor der Kurve herunterbremst.
 *  soll: Bereich, in dem das Fahrvideo von Art of Rally liegt (gemessen am 30.12.2026) */
export const UEBUNGEN = {
  weit: { n: 'Weite Kurve', e: 'Am Eingang kurz vom Gas, dann mit Vollgas durch.', weg: [['g', 34], ['b', 50, 75], ['g', 60]], v: 23, lupf: 9, soll: { winkel: [14, 44], drehen: [35, 95] } },
  eng: { n: 'Enge Kurve', e: 'Bremsen, einlenken, quer hinein, mit Gas heraus.', weg: [['g', 34], ['b', 18, 120], ['g', 46]], v: 23, vk: 20, lang: 24, soll: { drift: [.35, .8], winkel: [42, 76], drehen: [70, 108] } },
  wechsel: { n: 'Links, rechts', e: 'Zwei Kurven direkt hintereinander. Zeigt, wie ruhig das Auto die Seite wechselt.', weg: [['g', 26], ['b', 34, 62], ['b', 34, -72], ['g', 46]], v: 18, lupf: 8, wechsel: 1, soll: { drehen: [50, 92] } },
  hand: { n: 'Handbremse', e: 'Kehre, am Eingang ein kurzer Zug an der Handbremse.', weg: [['g', 26], ['b', 11, 160], ['g', 44]], v: 16, vk: 14, hand: .4, lang: 100, soll: { winkel: [44, 88], drehen: [75, 130] } },
  frei: { n: 'Nur lenken', e: 'Freie Fläche, immer dieselbe Handbewegung mit Vollgas: voll links, voll rechts, loslassen.', frei: true, v: 20, dauer: 5.2, wechsel: 1, soll: { drehen: [50, 92] } },
};
/** Winkel des Autos im Video, erste enge Kurve auf Asphalt: Sekunden seit dem Einlenken, Grad */
export const VIDEO = [[0, 0], [.35, 4], [.75, 26], [1.15, 51], [1.55, 61], [1.95, 64], [2.35, 43], [2.65, 30], [2.95, 9], [3.25, 1]];

/** Ebene Straße aus Geraden und Bögen, mit derselben Schnittstelle wie Strecke */
export class Uebungsplatz {
  constructor(U, art = 'schotter', breite = 9) {
    this.b = breite / 2; this.art = BELAG[art] || BELAG.schotter; this.neben = art === 'schnee' ? BELAG.tiefschnee : art === 'sand' ? BELAG.duene : BELAG.rand; this.frei = !!U.frei; this.W = this.H = 9000; const P = this.P = []; let x = 4500, z = 4500, r = 0, s = 0; this.kurven = []; const setze = () => P.push({ x, z, r, s });
    if (this.frei) for (; s <= 300; s++) { setze(); z++; } else { setze(); for (const [a, l, w] of U.weg) { const n = Math.round(a === 'g' ? l : l * Math.abs(w) / G), d = a === 'g' ? 0 : w / G / n; if (a === 'b') this.kurven.push({ a: s, e: s + n, w }); for (let i = 0; i < n; i++) { r += d / 2; x += Math.sin(r); z += Math.cos(r); r += d / 2; s++; setze(); } } } this.L = s; this.i = 0;
  }
  hoehe() { return 0; } normale(x, z, o) { o[0] = 0; o[1] = 1; o[2] = 0; return o; } nahe() { }
  suche(x, z) { const P = this.P; let i = this.i, m = 1e9, b = i; for (let k = Math.max(0, i - 12); k <= Math.min(P.length - 1, i + 14); k++) { const q = (P[k].x - x) ** 2 + (P[k].z - z) ** 2; if (q < m) { m = q; b = k; } } return b; }
  lage(x, z, o) { const i = this.i = this.suche(x, z), p = this.P[i], dx = x - p.x, dz = z - p.z, tx = Math.sin(p.r), tz = Math.cos(p.r); o.i = i; o.s = p.s + dx * tx + dz * tz; o.d = dx * tz - dz * tx; o.b = this.b; return o; }
  belag(x, z) { if (this.frei) return this.art; const p = this.P[this.suche(x, z)]; return Math.abs((x - p.x) * Math.cos(p.r) - (z - p.z) * Math.sin(p.r)) < this.b + .3 ? this.art : this.neben; }
  punkt(s, d = 0) { const p = this.P[klemme(Math.round(s), 0, this.P.length - 1)], tx = Math.sin(p.r), tz = Math.cos(p.r); return { x: p.x + tz * d, z: p.z - tx * d, y: 0, tx, tz, r: p.r }; }
}

/** Eine Übung fahren. P: Fahrwerte aus werte(), fg: Fahrgefühl, set: Hilfen wie im Spiel. Der Fahrer ist ein Mensch: 0,16 s Reaktionszeit, sieht nur nach vorn.
 *  → { bilder: 60 je Sekunde, werte: Kennzahlen, platz } */
export function fahre(name, P, fg, { art = 'schotter', set = {} } = {}) {
  const U0 = UEBUNGEN[name], S = new Uebungsplatz(U0, art), vf = klemme(Math.sqrt(S.art.mu / BELAG.schotter.mu) * .96, .6, 1), U = vf < .9 ? { ...U0, v: U0.v * vf, vk: U0.vk && U0.vk * vf } : U0 /* auf Schnee fährt jeder langsamer an */, a = new Auto(S, P); a.fg = fg; Object.assign(a, set); a.setze(2); const STEH = { gas: 0, bremse: 0, hand: 1, lenk: 0 }; for (let i = 0; i < 50; i++) a.takt(STEH);
  const p0 = S.punkt(2), v0 = U.v; a.v = [p0.tx * v0, 0, p0.tz * v0]; for (const r of a.raeder) r.om = v0 / P.radR; const Z = P.gaenge, M = P.motor; a.gang = 1; while (a.gang < Z.length && v0 / P.radR * Z[a.gang - 1] * P.achse * 9.549 > M.umax * .82) a.gang++; a.lupf = 9; a.vorGas = 1; a.hattGas = true; a.gasL = a.gas = 1; if (M.turbo) a.lader = .6; a.u = v0 / P.radR * Z[a.gang - 1] * P.achse * 9.549;
  const ein = { gas: 1, bremse: 0, hand: 0, lenk: 0 }, rueck = [], B = [], N = Math.round((U.dauer || 9) / DT), K = S.kurven, letzte = K.at(-1), ziel = letzte ? S.punkt(letzte.e).r : 0; let hz = 0, gasAb = null, anfang = null;
  for (let i = 0; i < N; i++) {
    const t = i * DT, v = Math.hypot(a.v[0], a.v[2]), yaw = a.yaw, kurs = v > 3 ? Math.atan2(a.v[0], a.v[2]) : yaw; let lenk = 0, gas = 1, br = 0, hand = 0;
    if (U.frei) { lenk = t < .4 ? 0 : t < 2.3 ? 1 : t < 3.9 ? -1 : 0; if (t >= .4 && anfang === null) anfang = t; }
    else {
      const s = a.lage.s, in1 = K.find(k => s > k.a - 14 && s < k.e + 2), q = S.punkt(s + 4.5 + v * .56, klemme((in1?.w ?? 0) * .02, -1, 1) * (S.b - 2.6)), e = wickel(Math.atan2(q.x - a.p[0], q.z - a.p[2]) - kurs - .35 * wickel(yaw - kurs) - a.kursrate * .13); lenk = klemme(e * (s > letzte.e - 2 ? 1.7 : 2.7), -1, 1); /* auf der Geraden danach lenkt er ruhiger */ if (Math.abs(lenk) < .06) lenk = 0;
      // Gas und Bremse wie ein Mensch: nur ganz oder gar nicht. Gas kommt wieder, sobald die Nase ungefähr dorthin zeigt, wo es hinausgeht
      const vorne = K.find(k => s < k.e - 1); if (vorne) { const rest = Math.abs(wickel(S.punkt(vorne.e).r - yaw)) * G, hin = vorne.a - s; if (U.vk) { const bw = (v * v - U.vk * U.vk) / 13; if (v > U.vk && hin < bw + 3 && hin > -4) { br = 1; gas = 0; } else if (hin < 9 && rest > U.lang) gas = 0; } else if (hin < U.lupf && hin > -U.lupf * .8 && rest > 26) gas = 0; }
      if (U.hand && letzte.a - s < 5 && hz < U.hand) { hand = 1; hz += DT; gas = 0; } if (anfang === null && Math.abs(lenk) > .3) anfang = t;
      if (s > S.L - 3) break;
    }
    rueck.push([lenk, gas, br, hand]); const r = rueck.length > .16 / DT ? rueck.shift() : [0, 1, 0, 0]; ein.lenk = r[0]; ein.gas += klemme(r[1] - ein.gas, -DT * 9, DT * 7); ein.bremse += klemme(r[2] - ein.bremse, -DT * 12, DT * 8); ein.hand = r[3]; a.takt(ein);
    if (!(i & 1)) B.push({ t, x: a.p[0], z: a.p[2], y: a.yaw, w: v > 2.5 ? wickel(a.yaw - Math.atan2(a.v[0], a.v[2])) * G : 0, g: a.w[1] * G, v: Math.hypot(a.v[0], a.v[2]) * 3.6, l: a.lenk, st: ein.lenk, gas: ein.gas, br: ein.bremse, h: ein.hand, r: a.raeder[2].rutsch, d: a.lage.d });
    if (v < 1.2 && t > 2 || Math.abs(a.lage.d) > 26 && !U.frei) break;
  }
  return { name, bilder: B, platz: S, werte: messe(U, B, S, (anfang ?? 0) + .16) };
}

/** Kennzahlen einer Fahrt */
function messe(U, B, S, t0) {
  const gl = []; let g = 0; for (const b of B) gl.push(g += (b.g - g) * .25); const nach = B.findIndex(b => b.t >= t0), y0 = B[Math.max(0, nach)].y, W = { t0 }; let max = 0, seite = 0, kipp = 0, spitze = 0, ruck = 0, vmin = 1e9;
  for (let i = 1; i < B.length; i++) { const b = B[i], q = Math.abs(b.w); if (b.t >= t0) { if (W.nase == null && Math.abs(wickel(b.y - y0)) * G > 5) W.nase = b.t - t0; if (W.drift == null && q > 10) { W.drift = b.t - t0; W.iD = i; } } if (q > max) { max = q; W.iM = i; } if (q > 7) W.iG = i; if (q > 12 && b.v > 25) { const s = Math.sign(b.w); if (seite && s !== seite) { kipp++; W.iK ??= i; } seite = s; } spitze = Math.max(spitze, Math.abs(gl[i])); vmin = Math.min(vmin, b.v); if (i > 3) ruck = Math.max(ruck, Math.abs(gl[i] - gl[i - 3]) / (B[i].t - B[i - 3].t)); }
  W.iE = Math.max(0, nach); W.winkel = max; W.drehen = spitze; W.ruck = ruck; W.dauer = W.drift != null && W.iG ? B[W.iG].t - B[W.iD].t : 0; W.v0 = B[0].v; W.vmin = vmin; W.v1 = B.at(-1).v; W.zeit = B.at(-1).t; W.pendel = Math.max(0, kipp - (U.wechsel || 0)); W.raus = !U.frei && B.some(b => Math.abs(b.d) > S.b + 1.2); W.dreher = max > 105; W.fertig = U.frei || B.at(-1).v > 4 && Math.abs(B.at(-1).d) < S.b + 4;
  // Wechsel: von 80 % des Winkels auf der einen bis 80 % auf der anderen Seite
  if (U.wechsel) { let i1 = 0, m1 = 0; const s0 = Math.sign(B[W.iD ?? 0].w) || 1; let k = B.findIndex((b, i) => i > (W.iD ?? 0) && b.w * s0 < 0); if (k > 0) { for (let i = 0; i < k; i++) if (B[i].w * s0 >= m1) { m1 = B[i].w * s0; i1 = i; } let m2 = 0, i2 = k; for (let i = k; i < B.length; i++) if (-B[i].w * s0 > m2) { m2 = -B[i].w * s0; i2 = i; } const a = B.findLastIndex((b, i) => i < k && b.w * s0 >= m1 * .8), c = B.findIndex((b, i) => i >= k && -b.w * s0 >= m2 * .8); if (m2 > 6 && c > a) { W.wechsel = B[c].t - B[a].t; W.iK = k; } } }
  return W;
}

/** Ein Satz dazu, wie nah die Einstellung am Video liegt. → { text, art: 'gut' | 'nah' | 'weit' } */
export function urteil(name, W) {
  const s = UEBUNGEN[name].soll, z = (v, k) => !s[k] || v == null ? 0 : v < s[k][0] ? -1 : v > s[k][1] ? 1 : 0, n = v => Math.round(v), ab = k => s[k] ? `Ziel ${String(s[k][0]).replace('.', ',')} bis ${String(s[k][1]).replace('.', ',')}` : '';
  if (W.dreher) return { text: 'Das Auto dreht sich weg', art: 'weit' }; if (!W.fertig) return { text: 'Das Auto kommt nicht durch die Kurve', art: 'weit' }; if (W.pendel) return { text: `Pendelt ${W.pendel}-mal hin und her`, art: 'weit' };
  if (z(W.drehen, 'drehen') > 0) return { text: `Dreht zu hektisch: ${n(W.drehen)}°/s, ${ab('drehen')}`, art: W.drehen > s.drehen[1] * 1.3 ? 'weit' : 'nah' }; if (s.winkel && z(W.winkel, 'winkel') > 0) return { text: `Sehr quer: ${n(W.winkel)}°, ${ab('winkel')}`, art: 'nah' };
  if (s.winkel && z(W.winkel, 'winkel') < 0) return { text: `Wenig Drift: ${n(W.winkel)}°, ${ab('winkel')}`, art: W.winkel < s.winkel[0] * .6 ? 'weit' : 'nah' }; if (s.drift && W.drift != null && z(W.drift, 'drift')) return { text: `Drift beginnt ${z(W.drift, 'drift') > 0 ? 'spät' : 'früh'}: ${W.drift.toFixed(2).replace('.', ',')} s, ${ab('drift')}`, art: 'nah' };
  if (z(W.drehen, 'drehen') < 0) return { text: `Dreht gemächlich: ${n(W.drehen)}°/s, ${ab('drehen')}`, art: 'nah' }; if (W.raus) return { text: 'Kommt neben die Straße', art: 'nah' }; return { text: 'Ruhig und im Zielbereich', art: 'gut' };
}

/** Wie verschieden sind zwei Fahrten? 0 = gleich, ab etwa 1 sieht man es */
export function unterschied(A, B) { const n = Math.min(A.bilder.length, B.bilder.length); let s = 0; for (let i = 0; i < n; i += 4) { const a = A.bilder[i], b = B.bilder[i]; s += Math.abs(a.w - b.w) / 6 + Math.hypot(a.x - b.x, a.z - b.z) / 2.5; } return s / Math.max(1, n / 4) + Math.abs(A.bilder.length - B.bilder.length) / 120; }


