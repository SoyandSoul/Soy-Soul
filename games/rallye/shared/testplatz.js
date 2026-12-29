// Testgelände wie bei einem Autohersteller: mehrere Rundkurse auf einer Karte. Ohne Bild, läuft auch in node.
// Eine normale Strecke ist eine Linie. Hier sind es mehrere (WEGE), hintereinander in denselben Feldern, `bruch` markiert die Enden.
import { MARKEN } from './dinge.js';
import { Strecke, BELAG, UNEBENE, normStrecke, rausch } from './strecke.js';
const klemme = (v, a, b) => v < a ? a : v > b ? b : v, misch = (a, b, t) => a + (b - a) * t, weich = (a, b, v) => { const t = klemme((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, SCHRITT = 2;
/** Weich ein- und ausgeblendeter Abschnitt */
const zone = (v, a, b, r = 5) => weich(a - r, a + r * .4, v) * (1 - weich(b - r * .4, b + r, v));
const bogen = (x, z, r, a, b, n) => Array.from({ length: n + 1 }, (_, i) => { const w = a + (b - a) * i / n; return [x + Math.cos(w) * r, z + Math.sin(w) * r]; }), PI = Math.PI;
const OZ = [455, 625], OR = (OZ[1] - OZ[0]) / 2, OM = (OZ[0] + OZ[1]) / 2, OX = [155, 965], gerade = (x0, x1, z) => { const n = Math.round(Math.abs(x1 - x0) / 27); return Array.from({ length: n - 1 }, (_, i) => [x0 + (x1 - x0) * (i + 1) / n, z]); };
export const WEGE = [
  { n: 'Hof', belag: 'asphalt', b: 21, p: [[430, 120], [485, 120], [540, 120], [595, 120], [650, 120]] },
  { n: 'Oval', runde: 1, zu: 1, belag: 'asphalt', b: 8, p: [...gerade(OX[0], OX[1], OZ[0]), ...bogen(OX[1], OM, OR, -PI / 2, PI / 2, 14), ...gerade(OX[1], OX[0], OZ[1]), ...bogen(OX[0], OM, OR, PI / 2, PI * 1.5, 14)] },
  { n: 'Rundkurs', runde: 1, zu: 1, belag: 'asphalt', b: 5.6, p: [[388, 95], [340, 62], [235, 55], [125, 60], [72, 95], [76, 150], [130, 178], [200, 168], [252, 192], [246, 242], [180, 264], [104, 270], [66, 315], [82, 372], [142, 400], [230, 394], [300, 366], [330, 308], [312, 250], [338, 200], [386, 164], [400, 128]] },
  { n: 'Schotter', runde: 1, zu: 1, belag: 'schotter', b: 4.8, p: [[720, 122], [736, 76], [790, 50], [856, 60], [902, 98], [952, 92], [992, 56], [1044, 66], [1064, 120], [1042, 174], [986, 190], [940, 166], [892, 180], [868, 224], [810, 236], [756, 212], [728, 170]] },
  { n: 'Schnee', runde: 1, zu: 1, belag: 'schnee', b: 5.4, p: [[766, 350], [778, 306], [832, 290], [890, 308], [932, 342], [980, 330], [1012, 296], [1050, 312], [1052, 370], [1010, 404], [942, 400], [882, 384], [830, 404], [786, 392]] },
  { n: 'Gelände', runde: 1, zu: 1, belag: 'matsch', grob: 1, b: 7, p: [[485, 220], [540, 220], [600, 220], [655, 221], [688, 246], [691, 300], [689, 352], [664, 394], [610, 400], [550, 400], [496, 397], [464, 370], [461, 310], [462, 254]] },
  { n: 'Steilhang', belag: 'schotter', grob: 1, b: 5.5, p: [[575, 222], [575, 255], [575, 290], [575, 330], [575, 365], [575, 398]] },
  { n: 'Zufahrt Rundkurs', belag: 'asphalt', b: 5, p: [[436, 122], [424, 122], [412, 124], [401, 126]] },
  { n: 'Zufahrt Schotter', belag: 'schotter', b: 4.6, p: [[650, 118], [675, 119], [698, 120], [721, 122]] },
  { n: 'Rüttelpiste', belag: 'asphalt', rau: 1, b: 4.6, p: [[446, 130], [428, 176], [424, 240], [424, 310], [424, 385], [424, 455]] },
  { n: 'Zufahrt Gelände', belag: 'schotter', b: 4.6, p: [[425, 340], [436, 340], [448, 340], [461, 340]] },
  { n: 'Zufahrt Schnee', belag: 'asphalt', b: 4.6, p: [[648, 132], [690, 176], [714, 240], [722, 300], [742, 336], [767, 348]] },
  { n: 'Zubringer', belag: 'asphalt', b: 4.6, p: [[722, 298], [716, 350], [716, 400], [718, 455]] },
];
/** Werkstatt zum Hineinfahren: Mitte, halbe Breite, halbe Tiefe. Das Tor steht offen und zeigt zum Hof (−z) */
export const HALLE = { x: 622, z: 133, b: 8, t: 6.6, h: 5.2 };
/** Stellplätze: Reihe hinten (Blick nach vorn, +z) und gegenüber */
export const STELLEN = [...Array.from({ length: 11 }, (_, i) => ({ x: 440 + i * 5.2, z: 104.4, w: 0 })), ...Array.from({ length: 9 }, (_, i) => ({ x: 451 + i * 5.2, z: 135.8, w: PI }))];
const SCHNEE = [748, 1068, 274, 426], TORE = [['Zufahrt Rundkurs', .75, 'RUNDKURS', '#3c6f8f'], ['Zufahrt Schotter', .62, 'SCHOTTER', '#b9773a'], ['Zufahrt Gelände', .3, 'OFFROAD', '#5d7a3a'], ['Zufahrt Schnee', .62, 'SCHNEE', '#7fb2d4'], ['Rüttelpiste', .94, 'OVAL', '#e2653a'], ['Zubringer', .9, 'OVAL', '#e2653a']];
export const PLATZ = { ...normStrecke({ id: 'testgelaende', name: 'Testgelände', ort: 'Prüfzentrum Nord', groesse: [1120, 700], landschaft: 'wiese', stimmung: 'mittag', grund: 'asphalt', saat: 41, huegel: .5, dichte: 1, gruen: .5, schmuck: 0, punkte: WEGE[2].p.map(([x, z]) => [x, z, 5.6]) }), modus: 'frei', groesse: [1120, 700] };
PLATZ.punkte = [...WEGE[2].p, WEGE[2].p[0]].map(([x, z]) => [x, z, 5.6]);

export class Testplatz extends Strecke {
  constructor(d = PLATZ) { super({ ...d, dinge: [] }); }
  linie() {
    const X = [], Z = [], B = [], T = [], K = []; this.wege = []; const bel = [], un = [], unA = [], bruch = [];
    for (const w of WEGE) {
      const P = w.p, n = P.length, g = i => w.zu ? P[(i + n) % n] : P[klemme(i, 0, n - 1)], roh = []; for (let i = 0; i < (w.zu ? n : n - 1); i++) for (let k = 0; k < 24; k++) { const t = k / 24, a = g(i - 1), b = g(i), c = g(i + 1), e = g(i + 2), f = j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - e[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + e[j]) * t * t * t); roh.push([f(0), f(1)]); } roh.push([...(w.zu ? P[0] : P[n - 1])]);
      const s = [0]; for (let i = 1; i < roh.length; i++) s.push(s[i - 1] + Math.hypot(roh[i][0] - roh[i - 1][0], roh[i][1] - roh[i - 1][1])); const L = s.at(-1), N = Math.max(4, Math.round(L / SCHRITT) + 1), a0 = X.length, x = [], z = []; for (let i = 0, j = 0; i < N; i++) { const q = L * i / (N - 1); while (j < s.length - 2 && s[j + 1] < q) j++; const t = klemme((q - s[j]) / (s[j + 1] - s[j] || 1), 0, 1); x.push(misch(roh[j][0], roh[j + 1][0], t)); z.push(misch(roh[j][1], roh[j + 1][1], t)); }
      const nb = i => w.zu ? (i + N - 1) % (N - 1) : klemme(i, 0, N - 1), kr = x.map((_, i) => { const a = nb(i - 2), b = nb(i), c = nb(i + 2); if (a === b || b === c) return 0; const u = Math.atan2(x[b] - x[a], z[b] - z[a]), v = Math.atan2(x[c] - x[b], z[c] - z[b]); let e = v - u; while (e > PI) e -= 2 * PI; while (e < -PI) e += 2 * PI; return e / 4; });
      for (let i = 0; i < N; i++) { const a = w.zu ? nb(i - 1) : Math.max(0, i - 1), b = w.zu ? nb(i + 1) : Math.min(N - 1, i + 1), dx = x[b] - x[a], dz = z[b] - z[a], l = Math.hypot(dx, dz) || 1; X.push(x[i]); Z.push(z[i]); B.push(w.b); T.push([dx / l, dz / l]); K.push(kr[i]); const roh2 = w.rau && z[i] > 200 && z[i] < 410, grob = w.grob; bel.push(BELAG[grob && w.zu ? z[i] > 385 && x[i] > 535 && x[i] < 595 ? 'matsch' : 'schotter' : w.belag].i); un.push(roh2 ? .75 : grob ? .7 : 0); unA.push(UNEBENE.indexOf(roh2 ? z[i] < 262 ? 'waschbrett' : z[i] < 330 ? 'loecher' : 'wellen' : 'felsig')); bruch.push(i === N - 1 ? 1 : 0); }
      this.wege.push({ ...w, a: a0, e: X.length - 1, laenge: (N - 1) * SCHRITT });
    }
    const N = this.n = X.length, F = Float32Array; this.laenge = (N - 1) * SCHRITT; this.x = F.from(X); this.z = F.from(Z); this.b = F.from(B); this.y = new F(N); this.tx = F.from(T, t => t[0]); this.tz = F.from(T, t => t[1]); this.kr = F.from(K); this.quer = new F(N); this.bel = Uint8Array.from(bel); this.un = F.from(un); this.unA = Uint8Array.from(unA); this.bruch = Uint8Array.from(bruch); this.wo = []; this.start = 78; this.ziel = this.laenge - 4; this.tore = [];
  }
  weg(i) { return this.wege.find(w => i >= w.a && i <= w.e); }
  ansagen() { this.notizen = []; this.hinweise = []; this.engste = 0; }
  // ---------- Gelände ----------
  schneeHier(x, z) { return x > SCHNEE[0] + 5 * rausch(z / 9, 1, 5) && x < SCHNEE[1] && z > SCHNEE[2] + 5 * rausch(x / 9, 2, 5) && z < SCHNEE[3] + 3 * rausch(x / 9, 3, 5); }
  /** Innen eben, dahinter Hügel. Im Schnee liegt neben der geräumten Bahn eine Wand, im Gelände steht ein steiler Hügel */
  natur(x, z) {
    const a = Math.max(46 - x, 46 - z, x - this.W + 46, z - this.H + 46), h = weich(0, 90, a) * (9 + this.huegel(x, z) * 1.3); let y = h; if (x > SCHNEE[0] - 8 && x < SCHNEE[1] + 8 && z > SCHNEE[2] - 8 && z < SCHNEE[3] + 8) y += .95 * zone(x, SCHNEE[0], SCHNEE[1], 7) * zone(z, SCHNEE[2], SCHNEE[3], 7) * (.8 + .35 * rausch(x / 6, z / 6, 9)); const d2 = (x - 575) ** 2 + (z - 310) ** 2; if (d2 < 7000) y += 12.5 * Math.exp(-d2 / 700); return y;
  }
  /** Höhe und Querneigung der Fahrbahnen: alles auf null, der Steilhang folgt dem Hügel, die Kurven im Oval sind überhöht */
  profil() {
    for (const w of this.wege) for (let i = w.a; i <= w.e; i++) { this.y[i] = w.n === 'Steilhang' ? this.natur(this.x[i], this.z[i]) : 0; if (w.n === 'Oval') { let k = 0; const N = w.e - w.a; for (let j = -28; j <= 28; j++) k += Math.abs(this.kr[w.a + (i - w.a + j + N) % N]) > .008 ? 1 : 0; const q = weich(.0, 1, k / 57) * .52; this.quer[i] = -q; /* Rechtskurven */ this.y[i] = q * w.b; } else if (w.n === 'Rundkurs') this.quer[i] = klemme(this.kr[i] * 1.6, -.05, .05); }
  }
  buckel(x, z, i, s, d, b) {
    if (this.un[i] < .01) return 0; const w = this.weg(i); if (!w.grob) return super.buckel(x, z, i, s, d, b); if (Math.abs(d) > b + 2.5) return 0; const rand = 1 - weich(b, b + 2.4, Math.abs(d)); if (!w.zu) return rand * .10 * rausch(x / 1.8, z / 1.8, 3); let y = 0; const r = (q, n) => 1 - Math.abs(rausch(x / q, z / q, n));
    if (z < 240) { /* Felsgarten, dann Verschränkung */ let e = zone(x, 492, 566); if (e) y += e * (r(3.6, 61) ** 3 * .94 + r(6.5, 62) ** 2 * .55 + rausch(x / 1.6, z / 1.6, 63) * .16 - .44); e = zone(x, 584, 652, 4); if (e) y += e * .56 * Math.sin(x * 2 * PI / 5.6) * Math.tanh((z - 220.5) / .9); }
    else if (z > 384) { /* Baumstämme, dann ein Schlammloch */ let e = zone(x, 606, 646, 3); if (e) { const u = ((x + 900) % 5) - 2.5; y += e * .42 * Math.exp(-u * u / .55); } y -= zone(x, 545, 588, 8) * (.62 + .16 * rausch(x / 3, z / 3, 64)); y += zone(x, 494, 530, 4) * (r(4.2, 65) ** 3 * .55 - .12); }
    else if (x > 640) y += zone(z, 262, 342, 12) * klemme(690 - x + 8, 0, 16) * .36; /* Schräghang */ else if (x < 500) { /* Stufen hinauf und wieder hinunter */ const h = q => { let v = 0; for (let k = 0; k < 4; k++) v += .5 * weich(-.7, .7, q - 268 - k * 8); return v * (1 - weich(306, 336, q)); }; y += h(z) + zone(z, 262, 300) * .10 * rausch(x / 1.7, z / 1.7, 66); }
    return y * rand + rand * .05 * rausch(x / 1.5, z / 1.5, 67);
  }
  belag(x, z) { const b = super.belag(x, z); return b === this.neben && this.schneeHier(x, z) ? BELAG.tiefschnee : b; }
  // ---------- Bewuchs und Ausstattung ----------
  /** Kein Wald auf dem Gelände, nur am Rand und in kleinen Gruppen */
  rodet(x, z) { const a = Math.min(x, z, this.W - x, this.H - z); return a > 34 && (rausch(x / 38, z / 38, 71) < .42 || this.schneeHier(x, z) || Math.hypot(x - 575, z - 310) < 46 || z < 170 && x > 405 && x < 690 || x > 495 && x < 660 && z > 232 && z < 388); }
  torBau() { return TORE.map(([n, t, text, farbe]) => { const w = this.wege.find(q => q.n === n), s = (w.a + (w.e - w.a) * t) * SCHRITT; return { s, p: { ...this.punkt(s) }, art: 'tafel', text, farbe }; }); }
  bewuchs() {
    this.L = { ...this.L, grasmal: .42 }; super.bewuchs(); const F = this.pflanzen; let q = 77; const R = () => (q = q * 16807 % 2147483647) / 2147483647; /* lose Steine auf den groben Stücken, nur fürs Auge */
    for (let i = 0; i < 520; i++) { const unten = i % 3 < 2, x = unten ? 490 + R() * 80 : 492 + R() * 40, z = (unten ? 220 : 400) + (R() - .5) * 15, g = .12 + R() ** 3 * .42; (F.stein ??= []).push(x, this.hoehe(x, z) - g * .12, z, g, R() * 6.28, R(), R(), 0); }
    /* Felsbrocken auf den Buckeln: die Oberkante liegt auf der Fahrbahn, gefahren wird also wirklich über den Stein */ let zahl = 0; for (let i = 0; i < 5000 && zahl < 330; i++) { const k = i % 5, x = k < 3 ? 490 + R() * 78 : k === 3 ? 492 + R() * 40 : 455 + R() * 14, z = k < 3 ? 220 + (R() - .5) * 15 : k === 3 ? 400 + (R() - .5) * 14 : 262 + R() * 40, h = this.hoehe(x, z); let m = 0; for (let w = 0; w < 6; w++) m += this.hoehe(x + Math.cos(w * 1.047) * 1.5, z + Math.sin(w * 1.047) * 1.5) / 6; if (h - m < .13) continue; const g = klemme(.7 + (h - m) * 1.5, .7, 1.5) * (.8 + R() * .4); zahl++; (F.steinB ??= []).push(x, h - g * .60, z, g, R() * 6.28, R(), R(), 0); }
    for (let k = 0; k < 9; k++) (F.stamm ??= []).push(605 + k * 5 - 2.5 + 2.5, this.hoehe(605 + k * 5, 400) - .1, 400 + (k % 2 ? 2 : -2), 1.1, 0, .5, .5, 0);
  }
  /** Dinge auf dem Platz. Läuft vor statteAus, das sie aufstellt */
  stelleDinge() {
    const D = this.d.dinge = [], setz = (art, x, z, w = 0, gr = 1, v = 0) => D.push([art, x, z, w, gr, v]), quer = (i, d) => [this.x[i] + this.tz[i] * d, this.z[i] - this.tx[i] * d], hin = (x, z, i) => Math.atan2(this.x[i] - x, this.z[i] - z), W = n => this.wege.find(w => w.n === n); let w = W('Oval'); /* Rechtskurven: außen ist links, d > 0 */
    for (let i = w.a; i < w.e; i += 2) if (this.quer[i] < -.1) { const [x, z] = quer(i, w.b + 1.0); setz('leitplanke', x, z, hin(x, z, i)); } for (let i = w.a + 4; i < w.a + 380; i += 6) { const [x, z] = quer(i, w.b + 3.4); if (Math.abs(x - 424) > 14 && Math.abs(x - 718) > 14) setz('banner', x, z, hin(x, z, i), 1, i % MARKEN.length); } for (const x of [300, 560, 820]) for (const z of [OZ[0] + 15, OZ[1] - 15]) setz('flut', x, z, z > OM ? 0 : PI); setz('tribuene', 560, 480, PI); setz('tribuene', 575, 480, PI); setz('zuschauer', 590, 472, PI); setz('zuschauer', 540, 472, PI);
    w = W('Rundkurs'); for (let i = w.a; i < w.e; i++) if (Math.abs(this.kr[i]) > 1 / 34) { const v = this.kr[i] > 0 ? -1 : 1; for (const e of [0, .5]) { const [x, z] = quer(i, v * (w.b + 3.2)); const o = this.punkt((i + e) * SCHRITT, v * (w.b + 3.2)); if (Math.hypot(o.x - 401, o.z - 126) > 15) setz('reifen', o.x, o.z, 0, 1, i % 2); void x; void z; } } for (const [x, z] of [[230, 72], [150, 215], [200, 330], [345, 150]]) setz('laterne', x, z, 0); for (const i of [30, 90, 200, 260, 330]) { const [x, z] = quer(w.a + i, w.b + 4); setz('banner', x, z, hin(x, z, w.a + i), 1, i % MARKEN.length); } setz('zuschauer', 205, 210, 0); setz('zuschauer', 285, 330, 0);
    w = W('Schotter'); for (let i = w.a; i < w.e; i++) if (Math.abs(this.kr[i]) > 1 / 36 && i % 2 === 0) { const v = this.kr[i] > 0 ? -1 : 1, [x, z] = quer(i, v * (w.b + 2.6)); if (Math.hypot(x - 720, z - 122) > 13) setz('stroh', x, z, hin(x, z, i)); } setz('zuschauer', 950, 128, 0); setz('laterne', 812, 130, 0); setz('laterne', 1000, 130, 0);
    w = W('Schnee'); for (let i = w.a; i < w.e; i += 5) for (const v of [-1, 1]) { const [x, z] = quer(i, v * (w.b + .8)); if (Math.hypot(x - 766, z - 350) > 11) setz('pfosten', x, z, hin(x, z, i)); } for (const [x, z, g] of [[840, 345, 1.1], [848, 352, .8], [860, 340, .95], [905, 355, 1.2], [990, 365, 1], [1000, 358, .8], [975, 372, 1.15], [812, 340, .8], [955, 372, .7], [870, 420, 1], [760, 420, 1.1], [1062, 420, 1.2], [1064, 280, 1], [935, 282, .9]]) setz('fichteS', x, z, x, g); setz('flut', 905, 374, PI); setz('flut', 960, 356, 0);
    w = W('Gelände'); for (const [x, z, g] of [[508, 208, 1.4], [545, 232, 1.1], [672, 208, 1.6], [703, 262, 1.3], [668, 368, 1.5], [528, 414, 1.2], [448, 385, 1.5], [474, 262, 1.1], [474, 300, .9], [640, 233, 1.0]]) setz('fels', x, z, x % 6, g); for (const x of [600, 655]) setz('holz', x, 416, 0); setz('zuschauer', 545, 236, PI); setz('stativ', 520, 233, PI); setz('stativ', 625, 387, 0); setz('laterne', 480, 345, 0);
    // Hof: Licht, Zelte, Kisten, Kegel am Hallentor
    for (const x of [462, 512, 562]) { setz('laterne', x, 97, 0); setz('laterne', x, 143.5, PI); } setz('flut', 598, 96, 0); setz('flut', 440, 97, 0); setz('flut', 545, 96.5, 0); setz('flut', 488, 143.5, PI); setz('flut', 648, 98, 0); setz('zelt', 584, 137, PI, 1, 1); setz('zelt', 575, 137, PI, 1, 2); setz('bus', 650, 104, 1.2, 1, 1); setz('bus', 644, 101.5, 1.2, 1, 3); setz('kasten', 636, 141, .4); setz('kasten', 640, 138, 1.2); setz('kasten', 607, 141, .2); for (const v of [-1, 1]) { setz('kegel', HALLE.x + v * 5.4, HALLE.z - HALLE.t - 2); setz('kegel', HALLE.x + v * 5.4, HALLE.z - HALLE.t - 5); setz('fahne', HALLE.x + v * 10, HALLE.z - HALLE.t + .5, PI, 1, v > 0 ? 2 : 5); } setz('lautsprecher', 540, 143, 0); setz('zuschauer', 566, 141, PI); setz('posten', 610, 122, PI);
  }
  /** Feste Bauten: Halle und Stellplatzlinien. N ist ein Netz aus formen.js, auf setzt den Ort */
  extra(N, auf) {
    const H = HALLE, y0 = this.hoehe(H.x, H.z), W = '#e9e2d0', D = '#2c3a3f', R = '#d9602f'; auf(H.x, H.z, 0, y0); const { b, t, h } = H, T = 4.4;
    N.werte(0, .16).farbe('#a3a29c').quader(0, .015, 0, b * 2, .09, t * 2); for (const v of [-1, 1]) { N.farbe(W).quader(v * b, h / 2, 0, .3, h, t * 2); N.farbe(R).quader(v * (b + .02), 1.1, 0, .32, .5, t * 2 + .02); N.farbe(W).quader(v * (T + (b - T) / 2), h / 2, -t, b - T, h, .3); N.farbe(R).quader(v * (T + (b - T) / 2), 1.1, -t - .02, b - T, .5, .32); for (let i = 0; i < 6; i++) N.farbe(i & 1 ? '#f2c230' : D).quader(v * T, .35 + i * .5, -t - .04, .34, .5, .36); }
    N.werte(0, .16).farbe(W).quader(0, h / 2, t, b * 2, h, .3).werte(0, 0).quader(0, h - .45, -t, T * 2, .9, .3); N.farbe(D).quader(0, h + .1, 0, b * 2 + .8, .28, t * 2 + .8); N.farbe('#c9cdcc').quader(0, h - .98, -t + .25, T * 2, .34, .5);
    /* Fenster, Lampen, Bühne, Regale, Werkbank */ N.farbe('#bfe0e6').werte(0, .5); for (const x of [-5, 0, 5]) N.quader(x, 3.4, t - .17, 2.6, 1.1, .06); N.farbe('#fff4d8').werte(0, 1.5); for (const z of [-3.4, 0, 3.4]) for (const x of [-4, 4]) N.quader(x, h - .15, z, 3.2, .1, .3); N.werte(0, 0); N.farbe('#f2c230'); for (const x of [-1.75, 1.75]) N.quader(x, .1, .6, .1, .02, 7); for (const v of [-1, 1]) { N.farbe('#2f6f7d').quader(v * 2.35, 1.5, .9, .32, 3, .4); N.farbe('#d9602f').quader(v * 1.9, .16, .3, .9, .1, .16).quader(v * 1.9, .16, 1.5, .9, .1, .16); }
    N.farbe('#6b4a34').quader(-b + .8, .95, 1, 1, .12, 6); N.farbe('#b23c2a').quader(-b + .7, .5, -1, .7, .9, 1.2).quader(-b + .7, .5, 3, .7, .9, 1.2); for (const z of [-2, 0, 2, 4]) { N.farbe('#3a4448').quader(b - .6, 1.5, z, .7, .08, 1.8).quader(b - .6, .6, z, .7, .08, 1.8).quader(b - .6, 2.4, z, .7, .08, 1.8); for (const y of [.68, 1.58, 2.48]) N.farbe('#1c1e20').rohr([b - .6, y + .34, z - .75], [b - .6, y + .34, z + .7], .32, .32, 9, false); } N.farbe('#26282a'); for (let k = 0; k < 4; k++) N.rohr([-b + 1.2, .05 + k * .27, 5.2], [-b + 1.2, .30 + k * .27, 5.2], .36, .36, 9);
    /* Schild über dem Tor */ N.farbe(D).quader(0, h + .75, -t - .1, 8.4, 1.1, .2); this.schriftHier?.(N, 'WERKSTATT', h + .75, .13, .012, -t - .2);
    /* Stellplätze */ N.lage(null).farbe('#e9e6da'); const y = .045; for (const [z, v, von, bis] of [[107.4, -1, 437.4, 11], [132.8, 1, 448.4, 9]]) for (let i = 0; i <= bis; i++) { const x = von + i * 5.2, z1 = z + v * 5.8; N.vier([x - .06, y, Math.min(z, z1)], [x - .06, y, Math.max(z, z1)], [x + .06, y, Math.max(z, z1)], [x + .06, y, Math.min(z, z1)]); }
  }
  /** Wände der Halle als Hindernisse */
  waende() { const H = HALLE, L = [], p = (x, z) => L.push({ x: H.x + x, z: H.z + z, r: .3, h: 4, art: 'haus' }); for (let z = -H.t; z <= H.t; z += .55) { p(-H.b, z); p(H.b, z); } for (let x = -H.b; x <= H.b; x += .55) { p(x, H.t); if (Math.abs(x) > 4.3) p(x, -H.t); } for (const v of [-1, 1]) p(v * 2.35, .9); for (let z = -1.6; z <= 3.8; z += .6) p(-H.b + .9, z); for (let z = -2.6; z <= 4.8; z += .6) p(H.b - .7, z); return L; }
  /** Hindernisse nachträglich hinzufügen oder wegnehmen, etwa für geparkte Autos */
  dazu(L) { for (const h of L) { h.y = this.hoehe(h.x, h.z); h.id = this.hindernisse.length; this.hindernisse.push(h); const k = (h.x >> 3) * 4096 + (h.z >> 3); (this.gitter.get(k) || this.gitter.set(k, []).get(k)).push(h); } return L; }
  weg2(L) { for (const h of L) { const k = (h.x >> 3) * 4096 + (h.z >> 3), g = this.gitter.get(k), i = g?.indexOf(h) ?? -1; if (i >= 0) g.splice(i, 1); h.aus = true; } }
  inHalle(x, z) { return Math.abs(x - HALLE.x) < HALLE.b && Math.abs(z - HALLE.z) < HALLE.t; }
}
