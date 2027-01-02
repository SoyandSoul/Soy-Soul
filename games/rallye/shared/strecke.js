// Aus wenigen Punkten wird die ganze Landschaft: Fahrlinie, Höhenkarte, Beläge, Ansagen, Bäume und Hindernisse.
// Reines Rechnen ohne Bild, läuft auch in node. Gleiche Saat ergibt immer dieselbe Welt.
import { mauern } from './bauten.js';
import { normTaeler, reliefProfil, Tal } from './taeler.js';
import { DINGE, normDinge, statteAus, haerte } from './dinge.js';
import { FELD, MALBODEN, MALBAUM, MALGRUEN, BAUMDICHTE, ausWert, rasterMass, entpacke, normMal, normWasser, normWetter, nass } from './malen.js';
export const BELAG = { // mu Haftung, k/a Schlupf bzw. Schräglauf mit dem besten Halt, ab Verlust beim Rutschen, pflug Bremswirkung beim Querrutschen, rau Unebenheit in m, tief Einsinken in m, g zugehöriger Reifenwert
  schotter: { i: 0, mu: 1.06, k: .17, a: .22, ab: .10, roll: .020, pflug: .05, rau: .014, staub: 1, kies: 1, g: 'schotter', tief: .012 },
  asphalt: { i: 1, mu: 1.22, k: .11, a: .15, ab: .20, roll: .012, pflug: 0, rau: .004, staub: .04, kies: 0, g: 'asphalt', tief: 0 },
  matsch: { i: 2, mu: .80, k: .24, a: .30, ab: .05, roll: .045, pflug: .07, rau: .022, staub: 0, kies: .8, g: 'matsch', tief: .065 },
  rand: { i: 3, mu: .93, k: .20, a: .27, ab: .07, roll: .034, pflug: .06, rau: .026, staub: .9, kies: 1, g: 'schotter', tief: .02 },
  wald: { i: 4, mu: .92, k: .21, a: .27, ab: .06, roll: .040, pflug: .05, rau: .030, staub: .35, kies: .35, g: 'rasen', tief: .022 },
  wasser: { i: 5, mu: .35, k: .3, a: .35, ab: .02, roll: .5, pflug: .1, rau: .02, staub: 0, kies: 0, g: 'matsch', tief: 0 },
  sand: { i: 6, mu: .88, k: .24, a: .30, ab: .04, roll: .042, pflug: .09, rau: .020, staub: 1.3, kies: .5, g: 'sand', tief: .060 },
  rasen: { i: 7, mu: .93, k: .20, a: .26, ab: .08, roll: .036, pflug: .05, rau: .024, staub: .15, kies: .7, g: 'rasen', tief: .018 },
  schnee: { i: 8, mu: .64, k: .22, a: .28, ab: .06, roll: .024, pflug: .07, rau: .012, staub: .9, kies: .5, g: 'schnee', tief: .055 },
  tiefschnee: { i: 9, mu: .59, k: .28, a: .34, ab: .04, roll: .070, pflug: .08, rau: .024, staub: 1.6, kies: .6, g: 'schnee', tief: .11 },
  duene: { i: 10, mu: .82, k: .26, a: .32, ab: .03, roll: .065, pflug: .08, rau: .026, staub: 1.5, kies: .4, g: 'sand', tief: .085 },
  wiese: { i: 11, mu: .92, k: .21, a: .27, ab: .06, roll: .040, pflug: .05, rau: .026, staub: .2, kies: .8, g: 'rasen', tief: .024 },
  feldweg: { i: 12, mu: 1.0, k: .19, a: .25, ab: .09, roll: .027, pflug: .05, rau: .024, staub: .45, kies: .8, g: 'rasen', tief: .016 },
  furt: { i: 13, mu: .84, k: .20, a: .27, ab: .06, roll: .36, pflug: .06, rau: .024, staub: 0, kies: 0, g: 'schotter', tief: 0 }, // flaches Wasser über der Straße
  eis: { i: 14, mu: .46, k: .16, a: .20, ab: .08, roll: .014, pflug: .02, rau: .006, staub: .1, kies: 0, g: 'schnee', tief: 0 }, // gefrorener Bach
};
export const BELAEGE = ['schotter', 'asphalt', 'matsch', 'sand', 'rasen', 'schnee', 'feldweg'];
/** Landschaften: Untergrund neben der Straße, Pflanzenarten und Dichte. Aussehen dazu in bild.js (BODEN) und formen.js */
export const LANDSCHAFT = {
  wald: { name: 'Nordwald', neben: 'wald', grund: 'schotter', nadel: ['fichte', 'fichte2'], laub: 'birke', laubab: .42, dichte: .74, busch: 'busch', farn: 'farn', blume: 'blume', gras: 'gras', grasmal: 1, stein: 'stein', stamm: 'stamm', schilf: 'schilf', welle: 1 },
  winter: { name: 'Winterwald', neben: 'tiefschnee', grund: 'schnee', nadel: ['fichteS', 'fichteS2'], laub: 'birkeK', laubab: .46, dichte: .66, busch: 'buschS', farn: null, blume: null, gras: 'grasS', grasmal: .22, stein: 'steinS', stamm: 'stammS', schilf: null, welle: 1.15 },
  sand: { name: 'Dünen', neben: 'duene', grund: 'sand', nadel: ['kiefer', 'kiefer2'], laub: 'kiefer', laubab: 9, dichte: .17, busch: 'heide', farn: null, blume: null, gras: 'strandgras', grasmal: .75, stein: 'steinB', stamm: 'stamm', schilf: 'strandgras', welle: .8 },
  wiese: { name: 'Hügelwiesen', neben: 'wiese', grund: 'rasen', nadel: ['fichte', 'eiche'], laub: 'eiche', laubab: .12, dichte: .13, busch: 'busch', farn: 'blume', blume: 'blume', gras: 'gras', grasmal: 1.25, stein: 'stein', stamm: 'ballen', schilf: 'schilf', welle: 1.2 },
  kueste: { name: 'Küste', neben: 'wiese', grund: 'asphalt', nadel: ['kiefer', 'kiefer2'], laub: 'birke', laubab: .5, dichte: .32, busch: 'heide', farn: 'heide', blume: 'blume', gras: 'strandgras', grasmal: 1, stein: 'stein', stamm: 'stamm', schilf: 'schilf', welle: 1 },
  felder: { name: 'Felder', neben: 'wiese', grund: 'feldweg', nadel: ['eiche', 'eiche'], laub: 'birke', laubab: .5, dichte: .13, busch: 'busch', farn: 'blume', blume: 'blume', gras: 'gras', grasmal: 1.1, stein: 'stein', stamm: 'ballen', schilf: 'schilf', korn: 'weizen', welle: .8 },
  gebirge: { name: 'Gebirge', neben: 'wiese', grund: 'asphalt', nadel: ['fichte', 'fichte2'], laub: 'birke', laubab: .8, dichte: .5, busch: 'busch', farn: 'farn', blume: 'blume', gras: 'gras', grasmal: 1, stein: 'stein', stamm: 'stamm', schilf: null, welle: 1 },
  herbst: { name: 'Herbstpass', neben: 'wiese', grund: 'asphalt', nadel: ['fichte', 'fichte2'], laub: 'ahorn', laubab: -.22, dichte: .86, busch: 'buschH', farn: 'goldgras', blume: null, gras: 'goldgras', grasmal: 1, stein: 'stein', stamm: 'stamm', schilf: 'schilf', welle: 1.1 },
};
/** Laubbäume und Büsche im Herbst stehen in Farbgruppen: 0 dunkelrot, .2 rot, .4 orange, .6 bernstein, .8 gold, 1 oliv */
export const BUNT = { ahorn: 1, buschH: 1 }; const buntHier = (x, z, s, r) => { const n = rausch(x / 31, z / 31, s + 90) * .95 + rausch(x / 11, z / 11, s + 91) * .28 + (r - .5) * .34; return klemme(.56 + n * .82, 0, 1); };
const klemme = (v, a, b) => v < a ? a : v > b ? b : v, misch = (a, b, t) => a + (b - a) * t, weich = (a, b, v) => { const t = klemme((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const zufall = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hash = (x, z, s) => { let h = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(s, 1442695041) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export function rausch(x, z, s) { const a = Math.floor(x), b = Math.floor(z); let u = x - a, v = z - b; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return misch(misch(hash(a, b, s), hash(a + 1, b, s), u), misch(hash(a, b + 1, s), hash(a + 1, b + 1, s), u), v) * 2 - 1; }

/** Unebenheiten auf der Fahrbahn: Name, Hub in m bei voller Stärke, Feinrütteln der Räder */
export const UNEBEN = { wellen: { n: 'Bodenwellen', rau: .3 }, loecher: { n: 'Schlaglöcher', rau: .5 }, waschbrett: { n: 'Waschbrett', rau: 1.6 }, felsig: { n: 'Felsig und grob', rau: 1.2 } };
export const UNEBENE = Object.keys(UNEBEN);
/** Rennarten. Drift zählt Punkte statt Zeit */
export const MODI = { rallye: 'Rallye', berg: 'Bergrennen', drift: 'Drift' };
/** Größte Karte: Seite und Fläche in m, mehr dauert auf dem Handy zu lange beim Laden */
export const MAXSEITE = 2600, MAXFLAECHE = 2.8e6, MAXPUNKTE = 420, MAXTORE = 30;
/** Prüft und begrenzt Streckendaten, auch fremde aus dem Netz oder dem Editor. null, wenn nichts Fahrbares herauskommt */
export function normStrecke(o) {
  if (!o || typeof o !== 'object' || !Array.isArray(o.punkte)) return null; const z = (v, a, b, d) => Number.isFinite(+v) && v !== null && v !== '' ? klemme(+v, a, b) : d, L = LANDSCHAFT[o.landschaft] ? o.landschaft : 'wald', W = Math.round(z(o.groesse?.[0], 300, MAXSEITE, 600)), H = Math.round(Math.min(z(o.groesse?.[1], 300, MAXSEITE, 600), MAXFLAECHE / W)), p = o.punkte.slice(0, MAXPUNKTE).filter(q => Array.isArray(q) && Number.isFinite(+q[0]) && Number.isFinite(+q[1])).map(q => [+klemme(+q[0], 28, W - 28).toFixed(1), +klemme(+q[1], 28, H - 28).toFixed(1), +z(q[2], 3, 8, 5).toFixed(2)]); if (p.length < 4) return null;
  const an = (l, f, n) => (Array.isArray(l) ? l : []).slice(0, n).map(f).filter(Boolean), text = (t, n, d) => String(t ?? d).replace(/[<>&"]/g, '').trim().slice(0, n) || d; let see = null; if (o.see && Number.isFinite(+o.see.x) && Number.isFinite(+o.see.z)) see = { x: z(o.see.x, -300, W + 300, 0), z: z(o.see.z, -300, H + 300, 0), r: z(o.see.r, 12, 420, 40) };
  return { id: /^[a-z0-9-]{1,32}$/.test(o.id) ? o.id : 'eigen', fassung: Math.round(z(o.fassung, 1, 9999, 1)), name: text(o.name, 28, 'Neue Strecke'), ort: text(o.ort, 28, LANDSCHAFT[L].name), groesse: [W, H], saat: Math.round(z(o.saat, 1, 99999, 7)), landschaft: L, stimmung: text(o.stimmung, 12, 'morgen').replace(/[^a-z]/g, ''), grund: BELAEGE.includes(o.grund) ? o.grund : LANDSCHAFT[L].grund, huegel: z(o.huegel, 0, 2, 1), dichte: z(o.dichte, 0, 1.6, 1), saum: z(o.saum, 2.4, 9, 3.9), gruen: z(o.gruen, 0, 2.2, 1), steil: z(o.steil, .08, .30, .15), relief: o.relief ? 1 : 0, taeler: o.relief ? normTaeler(o.taeler, W, H) : [], laubab: Number.isFinite(+o.laubab) && o.laubab != null ? z(o.laubab, -1.5, 9, 9) : null, modus: MODI[o.modus] ? o.modus : 'rallye', punkte: p, see, wasser: normWasser(o.wasser, W, H), mal: normMal(o.mal, W, H), wetter: normWetter(o.wetter), regel: ['frei', 'nur'].includes(o.regel) ? o.regel : null, fuer: /^[a-z0-9-]{1,32}$/.test(o.fuer || '') ? o.fuer : null, schau: Number.isFinite(+o.schau) && o.schau !== null ? z(o.schau, 5, 3000, 40) : null, klasse: ['C', 'B', 'A', 'S'].includes(o.klasse) ? o.klasse : 'C',
    berge: an(o.berge, k => Array.isArray(k) && k.slice(0, 4).every(v => Number.isFinite(+v)) && k.length > 3 ? [z(k[0], -1500, 3000, 0), z(k[1], -1500, 3000, 0), z(k[2], -120, 320, 0), z(k[3], 12, 1600, 200)] : null, 80), kahl: an(o.kahl, k => Array.isArray(k) && k.slice(0, 3).every(v => Number.isFinite(+v)) && k.length > 2 ? [Math.round(z(k[0], 0, W, 0)), Math.round(z(k[1], 0, H, 0)), Math.round(z(k[2], 2, 60, 10))] : null, 160), wuchs: o.wuchs === 2 ? 2 : 1, hecke: an(o.hecke, k => Array.isArray(k) ? [z(k[0], 0, 1, 0), z(k[1], 0, 1, 0), Math.sign(z(k[2], -1, 1, 0))] : null, 24), zaun: an(o.zaun, k => Array.isArray(k) ? [z(k[0], 0, 1, 0), z(k[1], 0, 1, 0), Math.sign(z(k[2], -1, 1, 0))] : null, 24),
    kuppen: an(o.kuppen, k => Array.isArray(k) && Number.isFinite(+k[0]) ? [z(k[0], .02, .97, .5), z(k[1], -2.5, 3.2, 1), z(k[2], 7, 26, 10)] : null, 80).sort((a, b) => a[0] - b[0]), belag: an(o.belag, k => Array.isArray(k) && BELAEGE.includes(k[2]) ? [z(k[0], 0, 1, 0), z(k[1], 0, 1, 0), k[2]] : null, 160), uneben: an(o.uneben, k => Array.isArray(k) && UNEBEN[k[3]] ? [z(k[0], 0, 1, 0), z(k[1], 0, 1, 0), z(k[2], 0, 1.5, .5), k[3]] : null, 160), schmuck: z(o.schmuck, 0, 1, 1), dinge: normDinge(o.dinge, W, H), tore: an(o.tore, t => Number.isFinite(+t) ? z(t, .01, .99, .5) : null, MAXTORE).sort((a, b) => a - b), haus: an(o.haus, h => Array.isArray(h) && Number.isFinite(+h[0]) && Number.isFinite(+h[1]) ? [z(h[0], 10, W - 10, 50), z(h[1], 10, H - 10, 50), z(h[2], -7, 7, 0)] : null, 16) };
}

const SCHRITT = 2; // Abstand der Stützstellen auf der Linie
export class Strecke {
  /** nurLinie: für den Editor, ohne Höhen und Bewuchs. bergig: hohe Berge bis zum Horizont, kleine Hügel aus dem Editor zählen nicht */
  constructor(d, nurLinie = false) { this.d = d; this.id = d.id; this.name = d.name; this.L = LANDSCHAFT[d.landschaft] || LANDSCHAFT.wald; const re = d.wetter?.regen || 0; this.liste = re ? LISTE.map(b => nass(b, re)) : LISTE; this.neben = this.liste[BELAG[this.L.neben].i];[this.W, this.H] = d.groesse; this.tal = []; this.gewaesser(); this.gemalt(); this.bergig = (d.berge || []).some(b => b[3] >= 100); this.linie(); if (nurLinie) { this.ansagen(); return; } this.landschaft(); this.ansagen(); this.stelleDinge?.(); statteAus(this); this.bewuchs(); }

  // ---------- Wasser und Gemaltes ----------
  /** Alle Wasserflächen: der See aus den Streckendaten und gemalte Flächen aus mehreren Kreisen. y: Wasserstand, kommt in profil() */
  gewaesser() { const d = this.d, G = this.gew = []; this._g = 0; if (d.see) G.push({ K: [d.see], y: -1e3 }); for (const w of d.wasser || []) { const K = []; for (let i = 0; i + 2 < w.length; i += 3) K.push({ x: w[i], z: w[i + 1], r: w[i + 2] }); if (K.length) G.push({ K, y: -1e3 }); } for (const g of G) g.box = [Math.min(...g.K.map(k => k.x - k.r)) - 90, Math.min(...g.K.map(k => k.z - k.r)) - 90, Math.max(...g.K.map(k => k.x + k.r)) + 90, Math.max(...g.K.map(k => k.z + k.r)) + 90]; }
  flaeche(g, x, z) { let b = 1e9; for (const q of g.K) { const a = Math.atan2(z - q.z, x - q.x), k = Math.min(1, 60 / q.r), v = Math.hypot(x - q.x, z - q.z) - q.r * (1 + (.16 * Math.sin(a * 2 + 1) + .09 * Math.sin(a * 5) + .05 * Math.sin(a * 9 + 2)) * k); if (v < b) b = v; } return b; }
  /** Abstand zum nächsten Ufer, innen negativ. Merkt sich in _g, welche Fläche es war */
  seeAbstand(x, z) { const G = this.gew, n = G.length; if (!n) return 1e3; if (n === 1) return this.flaeche(G[0], x, z); let b = 1e3; for (let i = 0; i < n; i++) { const B = G[i].box; if (x < B[0] || z < B[1] || x > B[2] || z > B[3]) continue; const v = this.flaeche(G[i], x, z); if (v < b) { b = v; this._g = i; } } return b; }
  /** Wasserstand der nächsten Fläche */
  wasserBei(x, z) { this.seeAbstand(x, z); return this.gew[this._g]?.y ?? -1e3; }
  gemalt() { const m = this.d.mal; this.mal = null; if (!m) return; const [a, b] = rasterMass(this.W, this.H); this.mw = a; this.mh = b; this.mal = {}; for (const e in m) this.mal[e] = entpacke(m[e], a * b); }
  /** Wert im Malraster, 0 heißt unberührt */
  malHier(e, x, z) { const A = this.mal?.[e]; if (!A) return 0; const a = x / FELD | 0, b = z / FELD | 0; return a < 0 || b < 0 || a >= this.mw || b >= this.mh ? 0 : A[b * this.mw + a]; }
  /** Gemalter Boden, die Ränder leicht ausgefranst statt eckig */
  malBoden(x, z) { return this.mal?.boden ? this.malHier('boden', x + rausch(x / 4.7, z / 4.7, 71) * 1.9, z + rausch(x / 4.7, z / 4.7, 72) * 1.9) : 0; }

  buntHier(x, z, r) { return buntHier(x, z, this.d.saat, r); }

  // ---------- Fahrlinie ----------
  linie() {
    const P = this.d.punkte, n = P.length, roh = []; const g = i => P[klemme(i, 0, n - 1)]; this.wo = []; // wo: Lage der Punkte entlang der Strecke
    for (let i = 0; i < n - 1; i++) { this.wo.push(roh.length); for (let k = 0; k < 24; k++) { const t = k / 24, a = g(i - 1), b = g(i), c = g(i + 1), e = g(i + 2), f = j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - e[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + e[j]) * t * t * t); roh.push([f(0), f(1), misch(b[2], c[2], t)]); } }
    this.wo.push(roh.length); roh.push([...P[n - 1]]); let L = 0; const s = [0]; for (let i = 1; i < roh.length; i++) s.push(L += Math.hypot(roh[i][0] - roh[i - 1][0], roh[i][1] - roh[i - 1][1])); this.wo = this.wo.map(i => s[i]);
    const N = this.n = Math.max(20, Math.floor(L / SCHRITT) + 1); this.laenge = (N - 1) * SCHRITT; const F = () => new Float32Array(N); this.x = F(); this.z = F(); this.b = F(); this.y = F(); this.tx = F(); this.tz = F(); this.kr = F(); this.quer = F(); this.bel = new Uint8Array(N).fill(BELAG[this.d.grund || this.L.grund].i);
    for (let i = 0, j = 0; i < N; i++) { const q = i * SCHRITT; while (j < s.length - 2 && s[j + 1] < q) j++; const t = klemme((q - s[j]) / (s[j + 1] - s[j] || 1), 0, 1); this.x[i] = misch(roh[j][0], roh[j + 1][0], t); this.z[i] = misch(roh[j][1], roh[j + 1][1], t); this.b[i] = misch(roh[j][2], roh[j + 1][2], t); }
    for (let i = 0; i < N; i++) { const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1), dx = this.x[b] - this.x[a], dz = this.z[b] - this.z[a], l = Math.hypot(dx, dz) || 1; this.tx[i] = dx / l; this.tz[i] = dz / l; }
    // Krümmung: positiv = Linkskurve (dreht zur +x-Seite des Autos)
    const roh2 = F(); for (let i = 1; i < N - 1; i++) { const a = Math.atan2(this.tx[i - 1], this.tz[i - 1]), b = Math.atan2(this.tx[i + 1], this.tz[i + 1]); let e = b - a; while (e > Math.PI) e -= 2 * Math.PI; while (e < -Math.PI) e += 2 * Math.PI; roh2[i] = e / (2 * SCHRITT); }
    for (let i = 0; i < N; i++) { let m = 0, w = 0; for (let k = -3; k <= 3; k++) { const j = klemme(i + k, 0, N - 1), g2 = 4 - Math.abs(k); m += roh2[j] * g2; w += g2; } this.kr[i] = m / w; }
    for (const [a, b, art] of this.d.belag || []) for (let i = Math.round(a * N); i < Math.min(N, Math.round(b * N)); i++) this.bel[i] = BELAG[art].i;
    this.un = new Float32Array(N); this.unA = new Uint8Array(N); for (const [a, b, m, art] of this.d.uneben || []) for (let i = Math.round(a * N); i < Math.min(N, Math.round(b * N)); i++) { const e = Math.min(i - a * N, b * N - i) / 5; this.un[i] = m * klemme(e, 0, 1); this.unA[i] = UNEBENE.indexOf(art); }
    this.start = 14; this.ziel = this.laenge - Math.min(34, this.laenge * .1); let t = this.d.tore || []; if (!t.length) { const n = this.d.wuchs === 2 && this.laenge > 2500 ? klemme(Math.round(this.laenge / 480), 5, MAXTORE) : klemme(Math.round(this.laenge / 330), 1, 7); t = Array.from({ length: n }, (_, i) => (i + 1) / (n + 1)); } this.tore = t.map(q => q * this.laenge).filter(q => q > this.start + 25 && q < this.ziel - 25);
  }

  // ---------- Höhen ----------
  /** Höhe der Unebenheit an einer Stelle der Fahrbahn. s längs, d quer */
  buckel(x, z, i, s, d, b) {
    const m = this.un[i]; if (m < .01 || Math.abs(d) > b + 1.5) return 0; const k = m * (1 - weich(b - .2, b + 1.4, Math.abs(d))), a = this.unA[i], n = this.d.saat;
    if (a === 0) return k * (rausch(x / 4.6, z / 4.6, n + 81) * .15 + rausch(x / 9, z / 9, n + 82) * .12); if (a === 2) return k * .045 * Math.sin(s * 2.1);
    if (a === 1) { let y = 0; for (let q = -1; q <= 1; q++) for (let w = -1; w <= 1; w++) { const u = Math.floor(x / 3.4) + q, v = Math.floor(z / 3.4) + w; if (hash(u, v, n + 83) > .52) continue; const e = Math.hypot((u + .2 + .6 * hash(u, v, n + 84)) * 3.4 - x, (v + .2 + .6 * hash(u, v, n + 85)) * 3.4 - z) / (.85 + .75 * hash(u, v, n + 86)); if (e < 1.25) y = Math.min(y, -(1 - weich(.25, 1.1, e)) * .20 + .03 * Math.exp(-(((e - 1.1) / .2) ** 2))); } return y * k; }
    const r = q => 1 - Math.abs(rausch(x / q, z / q, n + 87)); return k * (r(3.1) ** 3 * .42 + r(6.8) ** 2 * .40 + rausch(x / 1.7, z / 1.7, n + 88) * .09 - .22);
  }
  /** Große Berge und Täler: weiche Glocken [x, z, Höhe, Radius], auch außerhalb der Karte */
  gebirge(x, z) { const G = this.bergR; if (!G || x < 0 || z < 0 || x >= this.W || z >= this.H) return this.berge(x, z); const u = x / 4, v = z / 4, a = u | 0, b = v | 0, k = b * G.w + a, p = u - a, q = v - b, H = G.h; return (H[k] * (1 - p) + H[k + 1] * p) * (1 - q) + (H[k + G.w] * (1 - p) + H[k + G.w + 1] * p) * q; }
  /** Viele Glocken sind teuer: für die Karte einmal auf ein 4-m-Raster rechnen */
  bergRaster() { const w = Math.ceil(this.W / 4) + 2, t = Math.ceil(this.H / 4) + 2, h = new Float32Array(w * t); for (let b = 0; b < t; b++) for (let a = 0; a < w; a++) h[b * w + a] = this.berge(a * 4, b * 4); this.bergR = { w, h }; }
  berge(x, z) { let y = 0; for (const [a, b, h, r] of this.d.berge) if (Math.abs(x - a) < r * 3 && Math.abs(z - b) < r * 3 || r >= 100) y += h * Math.exp(-((x - a) ** 2 + (z - b) ** 2) / (r * r)); return y; }
  natur(x, z) { return this.d.berge?.length ? this.huegel(x, z) + this.gebirge(x, z) : this.huegel(x, z); }
  huegel(x, z) { const s = this.d.saat, h = (this.d.huegel ?? 1) * this.L.welle; if (this.d.landschaft === 'sand') { const k = 1 - Math.abs(rausch(x / 74 + z / 160, z / 74, s + 1)); return (rausch(x / 170, z / 170, s) * 8 + k * k * 6.5 + rausch(x / 19, z / 19, s + 2) * .7) * h; } return (rausch(x / 170, z / 170, s) * 13 + rausch(x / 62, z / 62, s + 1) * 4.2 + rausch(x / 21, z / 21, s + 2) * .9) * h; }
  /** Gelände ohne Straße, auch jenseits des Kartenrands */
  gelaende(x, z, ohne = false) { let n = this.natur(x, z); for (const t of this.tal) if (!ohne || t.furt) n = t.grabe(n, x, z, rausch); if (!this.gew.length) return n; const sd = this.seeAbstand(x, z), W = this.gew[this._g].y; if (sd < 60 && n < W + .7) n = misch(W + .7, n, weich(30, 60, sd)); return sd < 26 ? misch(this.d.landschaft === 'winter' ? W - .03 + weich(-1, 3, sd) * .5 : W - 2.6 + weich(-14, 3, sd) * 3.1, n, weich(2, 26, sd)) : n; }
  profil() {
    const N = this.n; if (this.d.relief) { this.tal = (this.d.taeler || []).map(t => new Tal(t, this)); reliefProfil(this, rausch); this.pegel(this.y); this.ueberhoehe(); return; }
    // Höhe der Fahrbahn: Gelände stark geglättet, Steigung begrenzt, dazu Kuppen
    let y = Float32Array.from({ length: N }, (_, i) => this.natur(this.x[i], this.z[i])); const glatt = r => { const o = new Float32Array(N); for (let i = 0; i < N; i++) { let m = 0, w = 0; for (let k = -r; k <= r; k++) { const j = klemme(i + k, 0, N - 1), g = r + 1 - Math.abs(k); m += y[j] * g; w += g; } o[i] = m / w; } y = o; }; glatt(18); glatt(12); glatt(8); for (let q = 0; q < 6; q++) { let steil = 0; for (let i = 1; i < N; i++) steil = Math.max(steil, Math.abs(y[i] - y[i - 1]) / SCHRITT); if (steil < (this.d.steil ?? .15)) break; glatt(14); }
    this.pegel(y);
    for (const [a, h, w] of this.d.kuppen || []) for (let i = 0; i < N; i++) { const e = (i - a * N) * SCHRITT / w; y[i] += h * Math.exp(-e * e / 2); } this.y.set(y);
    this.ueberhoehe();
  }
  /** Kurven leicht überhöht */
  ueberhoehe() { for (let i = 0; i < this.n; i++) this.quer[i] = klemme(this.kr[i] * 1.6, -.06, .06); }
  /** Wasserstand aller Seen: knapp unter der tiefsten Straße am Ufer */
  pegel(y) {
    const N = this.n;
    for (const g of this.gew) { let tief = 1e9; for (let i = 0; i < N; i++) if (this.flaeche(g, this.x[i], this.z[i]) < 40) tief = Math.min(tief, y[i]); if (tief > 1e8) { tief = 1e9; for (const q of g.K) for (let i = 0; i < 12; i++) tief = Math.min(tief, this.natur(q.x + Math.cos(i) * q.r, q.z + Math.sin(i) * q.r)); } g.y = tief - 1.5; }
    /* Flächen, die sich fast berühren, bekommen denselben Wasserstand */ const G = this.gew; for (let q = 0; q < 3; q++) for (let a = 0; a < G.length; a++) for (let b = 0; b < a; b++) if (G[a].y !== G[b].y && G[a].K.some(p => G[b].K.some(o => Math.hypot(p.x - o.x, p.z - o.z) - (p.r + o.r) * 1.2 < 56))) G[a].y = G[b].y = Math.min(G[a].y, G[b].y); this.wasser = G[0]?.y ?? -1e3;
  }
  landschaft() {
    const { W, H, n: N } = this;
    this.profil(); if (this.d.relief) this.bergRaster();
    // Nächste Stelle der Strecke je 1-m-Punkt
    const gw = this.gw = W + 1, gh = this.gh = H + 1, naeh = new Float32Array(gw * gh).fill(1e9), idx = this.idx = new Int16Array(gw * gh).fill(-1), R = 38;
    for (let i = 0; i < N; i++) { const cx = this.x[i], cz = this.z[i], x0 = Math.max(0, Math.ceil(cx - R)), x1 = Math.min(W, Math.floor(cx + R)), z0 = Math.max(0, Math.ceil(cz - R)), z1 = Math.min(H, Math.floor(cz + R)); for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const q2 = (x - cx) ** 2 + (z - cz) ** 2, k = z * gw + x, q = this.wege ? Math.sqrt(q2) - this.b[i] : q2; /* an Kreuzungen gewinnt die Straße, auf der man steht */ if (q < naeh[k] && q2 < R * R) { naeh[k] = q; idx[k] = i; } } }
    const h = this.h = new Float32Array(gw * gh), D = this.dd = new Float32Array(gw * gh).fill(60), o = {}, schnee = this.d.landschaft === 'winter';
    // Fern der Straße reicht ein grobes Raster, das spart auf dem Handy gut die Hälfte der Ladezeit
    const Q = 4, qw = Math.ceil(W / Q) + 2, qh = Math.ceil(H / Q) + 2, G = new Float32Array(qw * qh); for (let b = 0; b < qh; b++) for (let a = 0; a < qw; a++) G[b * qw + a] = this.gelaende(a * Q, b * Q);
    const TB = this.tal, TS = TB.filter(t => !t.furt), deck = [], hu = this.hu = this.bruecken?.length ? new Float32Array(gw * gh) : null; /* hu: Boden unter den Brücken, h: worauf man fährt */
    for (let z = 0; z <= H; z++) for (let x = 0; x <= W; x++) {
      const k = z * gw + x; if (idx[k] < 0) { if (TB.length && TB.some(t => t.nah(x, z))) { h[k] = this.gelaende(x, z); continue; } const a = x / Q | 0, b = z / Q | 0, u = x / Q - a, v = z / Q - b, e = b * qw + a; h[k] = (G[e] * (1 - u) + G[e + 1] * u) * (1 - v) + (G[e + qw] * (1 - u) + G[e + qw + 1] * u) * v; continue; } const nat = this.gelaende(x, z, true); this.fein(x, z, idx[k], o); const d = Math.abs(o.d), b = o.b, i = o.s / SCHRITT, a = Math.min(N - 2, i | 0), t = i - a, y0 = misch(this.y[a], this.y[a + 1], t), q = misch(this.quer[a], this.quer[a + 1], t); D[k] = o.d;
      const bahn = y0 - .035 * Math.min(1, (d / b) ** 2) * b / 3 + -q * klemme(o.d, -b - 1.5, b + 1.5); // leicht gewölbt, in Kurven geneigt (innen tiefer)
      const rand = schnee ? .20 * Math.exp(-(((d - b - 1.3) / .7) ** 2)) : -.15 * Math.exp(-(((d - b - 2.4) / 1.0) ** 2)); h[k] = misch(bahn, nat, weich(b + 1.6, b + 14, d)) + rand + this.buckel(x, z, a, o.s, o.d, b); // Winter: Schneewall, sonst Graben
      if (TS.length) { let c = h[k]; for (const t of TS) c = t.grabe(c, x, z, rausch); const sp = this.spanne[a]; c = misch(h[k], c, Math.max(weich(b + 1.6, b + 6, d), this.spNah[a])); if (sp && d < b + 2) { h[k] = bahn; deck.push(k, Math.min(c, bahn - .45)); } else h[k] = c; }
    }
    // Am Hang liegen zwei Kehren oft dicht übereinander. Wo ihre Böschungen sich treffen, wird die Kante weich gezogen
    if (hu) { hu.set(h); for (let i = 0; i < deck.length; i += 2) hu[deck[i]] = deck[i + 1]; }
    if (this.bergig) for (const h of hu ? [hu] : [this.h]) for (let q = 0; q < 5; q++) { const alt = h.slice(); for (let z = 1; z < H; z++) for (let x = 1; x < W; x++) { const k = z * gw + x, i = idx[k]; if (i < 0 || Math.abs(D[k]) < this.b[i] + 2.6) continue; h[k] = (alt[k] * 2 + alt[k - 1] + alt[k + 1] + alt[k - gw] + alt[k + gw]) / 6; } }
    if (hu) { const oben = new Map(); for (let i = 0; i < deck.length; i += 2) oben.set(deck[i], h[deck[i]]); h.set(hu); for (const [k, y] of oben) h[k] = y; }
  }
  /** Genaue Lage zur Strecke ausgehend von einer Stützstelle: s Meter ab Start, d seitlicher Abstand (links positiv), b halbe Breite */
  fein(x, z, i, o) {
    let best = 1e9; const N = this.n; for (let k = Math.max(0, i - 2); k <= Math.min(N - 2, i + 1); k++) { if (this.bruch?.[k]) continue; const ax = this.x[k], az = this.z[k], ex = this.x[k + 1] - ax, ez = this.z[k + 1] - az, t = klemme(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1), 0, 1), px = x - ax - ex * t, pz = z - az - ez * t, q = px * px + pz * pz; if (q < best) { best = q; const l = Math.hypot(ex, ez) || 1; o.d = (px * ez - pz * ex) / l; if (Math.abs(o.d) < Math.sqrt(q) - .01) o.d = Math.sqrt(q) * (o.d < 0 ? -1 : 1); o.s = (k + t) * SCHRITT; o.i = k; o.b = misch(this.b[k], this.b[k + 1], t); } } return o;
  }
  lage(x, z, o = {}) { const i = this.idx[klemme(Math.round(z), 0, this.H) * this.gw + klemme(Math.round(x), 0, this.W)]; if (i < 0) { o.i = -1; o.d = 99; o.b = 3; o.s = -1; return o; } return this.fein(x, z, i, o); }
  hoehe(x, z) { x = klemme(x, 0, this.W - .001); z = klemme(z, 0, this.H - .001); const a = x | 0, b = z | 0, u = x - a, v = z - b, k = b * this.gw + a, h = this.h; return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + this.gw] * (1 - u) + h[k + this.gw + 1] * u) * v; }
  /** Sichtbarer Boden: wie hoehe(), aber unter Brücken der Grund des Tals */
  boden(x, z) { if (!this.hu) return this.hoehe(x, z); const h = this.h; this.h = this.hu; const y = this.hoehe(x, z); this.h = h; return y; }
  /** Auf oder dicht neben einer Brücke. luft: wie weit neben der Fahrbahn das noch zählt */
  aufBruecke(x, z, luft = 2) { if (!this.hu) return 0; const o = this.lage(x, z, this._b ??= {}); return o.i >= 0 && this.spNah[o.i] > .6 && Math.abs(o.d) < o.b + luft ? this.spanne[o.i] || 1 : 0; }
  /** Hier darf nichts wachsen oder stehen: Bachbett, Brücke */
  sperre(x, z, luft = 4) { if (!this.tal.length) return false; for (const t of this.tal) { const o = t.nah(x, z); if (o && (t.bach && o.r < t.bach + 1.1 || luft > 6 && o.r < (t.furt ? t.bach + 5 : t.breit + t.hang * .55))) return true; /* der Grund der Schlucht bleibt frei von Bäumen, damit man hineinsieht */ } return !!this.aufBruecke(x, z, luft); }
  /** Wasserstand des Bachs oder −1000 */
  bachBei(x, z) { let y = -1e3; for (const t of this.tal) y = Math.max(y, t.wasser(x, z)); return y; }
  normale(x, z, o) { const e = .9, a = this.hoehe(x - e, z) - this.hoehe(x + e, z), b = this.hoehe(x, z - e) - this.hoehe(x, z + e), l = 1 / Math.hypot(a, 2 * e, b); o[0] = a * l; o[1] = 2 * e * l; o[2] = b * l; return o; }
  /** Belag unter einem Punkt */
  belag(x, z) { const o = this.lage(x, z, this._o ??= {}), Q = this.liste; if (this.tal.length) { const w = this.bachBei(x, z), eis = this.d.landschaft === 'winter'; if (w > -999 && w + (eis ? .03 : 0) > this.hoehe(x, z)) return Q[eis ? 14 : 13]; } const  ab = () => { if (this.gew.length && this.wasserHier(x, z)) return this.d.landschaft === 'winter' ? Q[8] : Q[5]; const m = this.malBoden(x, z); return m ? Q[BELAG[MALBODEN[m]].i] : this.neben; }; if (o.i < 0) return ab(); const d = Math.abs(o.d), b = this.bel[o.i]; if (d < o.b - .3) return Q[b]; if (d < o.b + 1) return b === 0 || b === 1 ? this.neben.i === 9 ? this.neben : Q[3] : Q[b]; return ab(); }
  /** Feines Rütteln an der Stelle, die belag() zuletzt nachgesehen hat */
  ruettel() { const o = this._o; if (!(o?.i >= 0) || Math.abs(o.d) > o.b + .5) return 0; const m = this.un[o.i]; return m ? m * UNEBEN[UNEBENE[this.unA[o.i]]].rau : 0; }
  /** Wie viel der gewerteten Strecke liegt auf welchem Untergrund? Schlüssel wie die Reifenwerte */
  anteile() { const r = {}, a = Math.round(this.start / SCHRITT), b = Math.round(this.ziel / SCHRITT); for (let i = a; i <= b; i++) { const g = LISTE[this.bel[i]].g; r[g] = (r[g] || 0) + 1 / (b - a + 1); } return r; }
  wasserHier(x, z) { return this.seeAbstand(x, z) < 6 && (this.gew[this._g]?.y ?? -1e3) > this.hoehe(x, z); }
  punkt(s, d = 0, o = {}) { const i = klemme(s / SCHRITT, 0, this.n - 1.001), a = i | 0, t = this.bruch?.[a] ? 0 : i - a; o.tx = misch(this.tx[a], this.tx[a + 1], t); o.tz = misch(this.tz[a], this.tz[a + 1], t); const l = Math.hypot(o.tx, o.tz) || 1; o.tx /= l; o.tz /= l; o.x = misch(this.x[a], this.x[a + 1], t) + o.tz * d; o.z = misch(this.z[a], this.z[a + 1], t) - o.tx * d; o.b = misch(this.b[a], this.b[a + 1], t); o.k = misch(this.kr[a], this.kr[a + 1], t); o.y = this.h ? this.hoehe(o.x, o.z) : 0; return o; }

  /** Für den Editor: Dinge, Tore und Bewuchs neu, Gelände und Straße bleiben */
  neuBelebt(d) { this.d = d; this.gemalt(); const { y, quer } = this; this.linie(); this.y = y; this.quer = quer; this.ansagen(); statteAus(this); this.bewuchs(); }

  // ---------- Ansagen des Beifahrers ----------
  ansagen() {
    const N = this.n, K = this.kr, L = []; let i = 0;
    while (i < N) {
      if (Math.abs(K[i]) < 1 / 130) { i++; continue; } const v = Math.sign(K[i]), a = i; let e = i, max = 0, wo = i, luecke = 0;
      while (i < N && luecke < 5) { if (Math.sign(K[i]) === v && Math.abs(K[i]) >= 1 / 130) { e = i; luecke = 0; if (Math.abs(K[i]) > max) { max = Math.abs(K[i]); wo = i; } } else { if (Math.sign(K[i]) !== v && Math.abs(K[i]) > 1 / 130) break; luecke++; } i++; }
      let w = 0; for (let k = a; k <= e; k++) w += Math.abs(K[k]) * SCHRITT; if (w < .16) continue; const r = 1 / max, grad = r < 18 && w > 1.7 ? 1 : r < 25 ? 2 : r < 37 ? 3 : r < 54 ? 4 : r < 80 ? 5 : 6; // 1 = Kehre
      L.push({ art: 'kurve', s: a * SCHRITT, e: e * SCHRITT, v, grad, lang: (e - a) * SCHRITT > 62, zu: (wo - a) / (e - a || 1) > .68 && grad < 5, winkel: w });
    }
    if (this.d.relief && this.h) { /* Kuppen dort, wo die Straße wirklich wegknickt */ const c = i => -(this.y[i + 4] + this.y[i - 4] - 2 * this.y[i]) / 64; for (let i = 8, z = -99; i < N - 8; i++) { const v = c(i); if (v > .0085 && v >= c(i - 1) && v > c(i + 1) && i - z > 16) { z = i; L.push({ art: 'kuppe', s: i * SCHRITT - 8, e: i * SCHRITT + 6, sprung: v > .0135 }); } } } else for (const [a, h] of this.d.kuppen || []) if (h > .6) L.push({ art: 'kuppe', s: a * this.laenge - 8, e: a * this.laenge + 6, sprung: h > 1.75 }); L.sort((a, b) => a.s - b.s); this.notizen = L;
    // Was der Beifahrer nebenbei sagt: neuer Belag und Engstellen
    const Q = this.hinweise = []; for (let i = 12; i < N - 20; i++) { if (this.bel[i] !== this.bel[i - 1]) Q.push({ s: i * SCHRITT, k: Object.keys(BELAG)[this.bel[i]].replace('feldweg', 'rasen') }); else if (i > 40 && this.b[i] < 4.1 && this.b[i - 20] > this.b[i] + .8 && !(Q.at(-1)?.k === 'schmal' && i * SCHRITT - Q.at(-1).s < 200)) Q.push({ s: i * SCHRITT, k: 'schmal' }); } this.engste = K.reduce((m, k) => Math.max(m, Math.abs(k)), 0);
  }

  // ---------- Bäume, Steine, Gras ----------
  bewuchs() {
    let Z = zufall(this.d.saat); /* wuchs 2 (Editor): jede Stelle würfelt für sich. So bleibt der Wald stehen, wenn daneben etwas gebaut wird */ const R = () => Z(), W2 = this.d.wuchs === 2, neuZ = (a, b, c = 0) => { if (W2) Z = zufall(hash(Math.round(a), Math.round(b), s + 301 + c) * 1e9 | 0); }, kahl = this.d.kahl || [], ks = kahl.length || !!this.rodet, roden = (x, z) => this.rodet?.(x, z) || kahl.some(k => (k[0] - x) ** 2 + (k[1] - z) ** 2 < k[2] * k[2]), F = this.pflanzen = {}, hart = this.hindernisse = [], o = {}, s = this.d.saat, L = this.L, TA = this.tal.length > 0, neu = (art, x, z, gr, ton = R()) => { if (art) (F[art] ??= []).push(x, this.hoehe(x, z), z, gr, R() * 6.283, ton, R(), BUNT[art] ? buntHier(x, z, s, R()) : 0); };
    const haeuser = this.haeuser.filter(h => !h[4]).map(h => ({ x: h[0], z: h[1] })), NG = new Map(), platz = this.deko.filter(e => e.A.frei).concat(this.leute.map(l => ({ x: l.x, z: l.z, A: { frei: 1.3 } }))); for (const e of platz) { const k = (e.x >> 4) * 4096 + (e.z >> 4); (NG.get(k) || NG.set(k, []).get(k)).push(e); }
    /* d >= 9: große Pflanzen, die auch von Bannern, Zelten und Zuschauern Abstand halten */ const frei = (x, z, d) => { if (TA && this.sperre(x, z, d >= 9 ? 7 : 4)) return false; if (!haeuser.every(h => Math.hypot(h.x - x, h.z - z) > d)) return false; const g = d >= 7 ? 1 : .45; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = NG.get(((x >> 4) + a) * 4096 + (z >> 4) + b); if (l) for (const e of l) if (Math.hypot(e.x - x, e.z - z) < e.A.frei * g + (d >= 9 ? .6 : 0)) return false; } return true; }, dm = L.dichte * (this.d.dichte ?? 1), offen = L.dichte < .4, SA = this.d.saum ?? 3.9, gruen = this.d.gruen ?? 1, hoch = this.bergig ? this.y.reduce((m, y) => Math.max(m, y), -1e9) : 0, tief = hoch ? this.y.reduce((m, y) => Math.min(m, y), 1e9) : 0, grenze = this.grenze = (x, z, y = this.hoehe(x, z)) => this.d.landschaft === 'gebirge' ? 1 - weich(.52, .86, (y - tief) / (hoch - tief || 1) + rausch(x / 40, z / 40, s + 60) * .10) : 1; // im Gebirge wird der Wald nach oben licht
    // Wald auf versetztem Raster. Dichte aus Rauschen: Lichtungen lassen Licht auf die Straße
    const MB = this.mal?.baum, MG = this.mal?.gruen, MO = this.mal?.boden, winter = this.d.landschaft === 'winter', SCHNEE = { fichte: 'fichteS', birke: 'birkeK', busch: 'buschS', stein: 'steinS', stamm: 'stammS', gras: 'grasS', ahorn: 'birkeK', buschH: 'buschS', goldgras: 'grasS' }, verschneit = a => winter && SCHNEE[a] || a, /* hier wächst von selbst nichts am Boden */ blank = (x, z) => MG && this.malHier('gruen', x, z) > 0 || MO && this.malBoden(x, z) > 1;
    const T = 4.4; for (let gz = 0; gz * T < this.H; gz++) for (let gx = 0; gx * T < this.W; gx++) {
      neuZ(gx, gz); const x = (gx + .15 + R() * .7) * T, z = (gz + .15 + R() * .7) * T, r1 = R(), r2 = R(), r3 = R(); if (x >= this.W || z >= this.H) continue; this.lage(x, z, o); const d = Math.abs(o.d), sd = this.seeAbstand(x, z); if (sd < 3.5 || !frei(x, z, 11)) continue; const mb = MB ? this.malHier('baum', x, z) : 0; if (mb === 1 || !mb && (ks && roden(x, z) || MO && [3, 6].includes(this.malBoden(x, z)))) continue;
      if (mb) { const [a, q] = ausWert(mb); if (d < o.b + 1.9 || r1 > BAUMDICHTE[q]) continue; const mi = MALBAUM[a][0] === 'misch', art = verschneit(mi ? r3 > .62 ? L.laub : L.nadel[r3 > .3 ? 0 : 1] : MALBAUM[a][0]), br = art === 'eiche' || art === 'ahorn', la = art[0] === 'b', g = la ? .8 + r2 * .5 : br ? .75 + r2 * .5 : .62 + r2 * r2 * .75; neu(art, x, z, g); if (d < 34) hart.push({ x, z, r: (br ? .34 : la ? .17 : .24) * g, h: 6, art: 'baum' }); continue; }
      const licht = rausch(x / 34, z / 34, s + 7), birke = rausch(x / 58, z / 58, s + 9) + rausch(x / 13, z / 13, s + 10) * .35, rand = o.b + SA + r3 * 2.4; if (d < rand) continue;
      const dicht = klemme(offen ? dm * (.35 + Math.max(0, licht) * 3.2) : dm + licht * (this.d.landschaft === 'herbst' ? .5 : .85), offen ? 0 : .08 * (this.d.dichte ?? 1), 1) * (d < rand + 7 ? .62 : 1) * (sd < 34 ? .10 + .25 * weich(20, 34, sd) : 1); if (r1 > dicht) continue; if (this.d.landschaft === 'gebirge') { const w = grenze(x, z); if (r1 > dicht * w) { if (r2 < .13 && d > rand + 1) { const g = .5 + r3 * r3 * 2.1; neu(L.stein, x, z, g); if (g > .62 && d < 34) hart.push({ x, z, r: .62 * g, h: .8 * g, art: 'stein' }); } continue; } }
      const laub = birke > (this.d.laubab ?? L.laubab), art = laub ? L.laub : L.nadel[r3 > .5 ? 0 : 1], breit = art === 'eiche' || art === 'ahorn', g = laub && !breit ? .8 + r2 * .5 : breit ? .75 + r2 * .5 : (.62 + r2 * r2 * .75) * (d < rand + 4 ? .85 : 1); neu(art, x, z, g); if (d < 34) hart.push({ x, z, r: (breit ? .34 : laub ? .17 : .24) * g, h: 6, art: 'baum' });
    }
    for (let i = 0; i < this.laenge * .29; i++) { neuZ(i, 7, 1); const q = this.punkt(R() * this.laenge), v = R() < .5 ? -1 : 1, d = q.b + 2.6 + R() * R() * 22, x = q.x + q.tz * d * v, z = q.z - q.tx * d * v; if (x < 2 || z < 2 || x > this.W - 2 || z > this.H - 2) continue; this.lage(x, z, o); if (Math.abs(o.d) < o.b + 2.3 || !frei(x, z, 7) || ks && roden(x, z) || blank(x, z)) continue; const g = .35 + R() ** 3 * 1.9; if (g > 1 && Math.abs(o.d) < o.b + 3.4 + g) continue; neu(L.stein, x, z, g); if (g > .62) hart.push({ x, z, r: .62 * g, h: .8 * g, art: 'stein' }); }
    // Bodenwuchs entlang der Strecke
    for (let i = 0; i < this.n; i++) for (let v = -1; v <= 1; v += 2) {
      neuZ(this.x[i], this.z[i], v + 3); const dichte = .5 + .5 * rausch(this.x[i] / 19, this.z[i] / 19, s + 21 + v), viele = (a, n, von, tief, gr, art) => { if (!art) return; for (let k = 0; k < n; k++) if (R() < a) { const d = this.b[i] + von + R() ** 1.6 * tief, l = (R() - .5) * SCHRITT, x = this.x[i] + this.tz[i] * d * v + this.tx[i] * l, z = this.z[i] - this.tx[i] * d * v + this.tz[i] * l; if (x < 1 || z < 1 || x > this.W - 1 || z > this.H - 1) continue; this.lage(x, z, o); if (Math.abs(o.d) < o.b + von * .8 || this.seeAbstand(x, z) < .5 || !frei(x, z, 5.5) || ks && (this.schneeHier?.(x, z) || art !== L.gras && art !== L.blume && roden(x, z)) || blank(x, z)) continue; neu(art, x, z, gr * (.7 + R() * .6), dichte); } };
      const m = L.grasmal; viele((.6 + .4 * dichte) * Math.min(1, m), m > 1 ? 18 : 15, .35, 6, 1, L.gras); viele(.6 * Math.min(1, m), m > 1 ? 12 : 8, 4, 16, 1.1, L.gras); viele(.42, Math.round(2 * gruen), Math.min(2.4, SA - .9), 15, 1, L.farn); viele((offen ? .22 : .3) * Math.min(1.8, gruen), 2, Math.min(2.8, SA - .5), 17, 1, L.busch); if (gruen > 1.2) viele(.5, Math.round(3 * (gruen - 1)), 1.1, 9, .8, L.farn);
      const a0 = i / this.n; for (const [von, bis, seite] of this.d.hecke || []) if (a0 >= von && a0 <= bis && (!seite || seite === v)) for (let k = 0; k < 2; k++) { const d = this.b[i] + 2.1 + R() * .5, l = (k - .5) * SCHRITT * .55, x = this.x[i] + this.tz[i] * d * v + this.tx[i] * l, z = this.z[i] - this.tx[i] * d * v + this.tz[i] * l; if (x < 1 || z < 1 || x > this.W - 1 || z > this.H - 1) continue; this.lage(x, z, o); if (Math.abs(o.d) > o.b + 1.7 && frei(x, z, 6)) neu(L.busch, x, z, 1.25 + R() * .55, .3 + R() * .4); }
      if (L.korn && rausch(this.x[i] / 80 + v * 9, this.z[i] / 80, s + 50) > -.12) viele(.92, 30, 3.4, 26, 1.25, L.korn); if (rausch(this.x[i] / 26, this.z[i] / 26, s + 30 + v) > (offen ? 0 : .2)) viele(.6, 3, 1, 5, 1, L.blume);
    }
    // Stämme oder Heuballen zum Liegenlassen, Schilf am See
    for (let i = 0; i < 46; i++) { neuZ(i, 9, 5); const q = this.punkt(R() * this.laenge), v = R() < .5 ? -1 : 1, d = q.b + 6.5 + R() * 12, x = q.x + q.tz * d * v, z = q.z - q.tx * d * v; if (x < 4 || z < 4 || x > this.W - 4 || z > this.H - 4) continue; this.lage(x, z, o); if (Math.abs(o.d) > o.b + 5.5 && this.seeAbstand(x, z) > 3 && frei(x, z, 9) && !roden(x, z) && !blank(x, z)) { neu(L.stamm, x, z, .8 + R() * .5); if (L.stamm === 'ballen') hart.push({ x, z, r: .8, h: 1.3, art: 'ballen' }); } }
    if (L.schilf) this.gew.forEach((G, gi) => G.K.forEach((w, wi) => { const nr = gi * 97 + wi; for (let i = 0; i < Math.min(1500, w.r * 14) / (nr ? Math.max(1, G.K.length / 4) : 1); i++) { neuZ(i, 11 + nr * 13, 6); const a = R() * 6.283, r = w.r * (.7 + R() * .5), x = w.x + Math.cos(a) * r, z = w.z + Math.sin(a) * r, q = this.seeAbstand(x, z); if (x < 1 || z < 1 || x > this.W - 1 || z > this.H - 1) continue; if (q > -3.6 && q < 1.4 && rausch(x / 9, z / 9, s + 40) > -.25 && (nr || !this.d.see ? (this.lage(x, z, o), o.i < 0 || Math.abs(o.d) > o.b + 1.5) : true)) { neu(L.schilf, x, z, .8 + R() * .7); const f = F[L.schilf]; f[f.length - 7] = Math.max((this.gew[this._g]?.y ?? this.wasser) - .1, this.hoehe(x, z)); } } }));
    // Gemalter Bodenwuchs: je Feld eine Handvoll
    if (MG) { let da = 0; for (let b = 0; b < this.mh; b++) for (let a = 0; a < this.mw; a++) { const v = MG[b * this.mw + a]; if (v < 2 || da > 70000) continue; const [k, q] = ausWert(v), [id, , je] = MALGRUEN[k], art = verschneit(id), st = id === 'stein', gr = id === 'gras' || id === 'weizen' || id === 'strandgras' || id === 'goldgras'; neuZ(a, b, 17); const n = je[q], m = Math.floor(n) + (R() < n % 1 ? 1 : 0); for (let i = 0; i < m; i++) { const x = (a + R()) * FELD, z = (b + R()) * FELD, r1 = R(), r2 = R(); if (x < 1 || z < 1 || x > this.W - 1 || z > this.H - 1) continue; this.lage(x, z, o); if (o.i >= 0 && Math.abs(o.d) < o.b + (gr ? .35 : st ? 1.6 : 1)) continue; const sd = this.seeAbstand(x, z); if (sd < (id === 'schilf' ? -5 : .5) || !frei(x, z, 5.5)) continue; const g = st ? .4 + r1 ** 2 * 1.5 : (.75 + r1 * .5) * (id === 'weizen' ? 1.25 : 1); neu(art, x, z, g, r2); if (id === 'schilf' && sd < 1) { const f = F[art]; f[f.length - 7] = Math.max(this.gew[this._g].y - .1, this.hoehe(x, z)); } if (st && g > .62) hart.push({ x, z, r: .62 * g, h: .8 * g, art: 'stein' }); da++; } } }
    for (const [art, x, z, w, gr, v] of this.d.dinge || []) { const A = DINGE[art]; if (!A.pflanze) continue; const n = art === 'fichteS' || this.d.landschaft !== 'winter' ? art : { fichte: 'fichteS', birke: 'birkeK', busch: 'buschS', stein: 'steinS', stamm: 'stammS', ahorn: 'birkeK', buschH: 'buschS' }[art] || art; (F[n] ??= []).push(x, this.hoehe(x, z), z, gr, w, .5, .5, BUNT[n] ? (nr => nr ? (nr - 1) / 5 : buntHier(x, z, s, .5))(v || 0) : 0); if (A.r) hart.push({ x, z, r: A.r * gr, h: A.h * gr, art: ['stein', 'ballen'].includes(art) ? art : 'baum' }); }
    /* Für dazugekommene Häuser wird erst am Ende gerodet, damit der übrige Wald genau so bleibt, wie er war */ const dazu = this.haeuser.filter(h => h[4]), nahDran = (x, z, r) => dazu.some(h => Math.hypot(h[0] - x, h[1] - z) < r); if (dazu.length) { for (const k in F) { const f = F[k], q = [], r = /gras|farn|blume|schilf|korn|heide/i.test(k) ? 6 : 10; for (let i = 0; i < f.length; i += 8) if (!nahDran(f[i], f[i + 2], r)) for (let j = 0; j < 8; j++) q.push(f[i + j]); F[k] = q; } for (let i = hart.length - 1; i >= 0; i--) if (nahDran(hart[i].x, hart[i].z, 10)) hart.splice(i, 1); }
    // Findlinge am Bach, Geländer an den Brücken
    if (TA) { const q = zufall(s + 909); for (const t of this.tal) for (let i = 1; i < t.n - 1; i++) for (let k = 0; k < (t.furt ? 2 : 3); k++) { const a = q(), b = q(), c = q(), e = q(), v = a < .5 ? -1 : 1, r = (t.bach || 1) * .5 + b * (t.breit + 1.5), lx = t.Z[i + 1] - t.Z[i], lz = t.X[i] - t.X[i + 1], l = Math.hypot(lx, lz) || 1, x = t.X[i] + lx / l * r * v + (c - .5) * 4, z = t.Z[i] + lz / l * r * v + (c - .5) * 4; if (x < 2 || z < 2 || x > this.W - 2 || z > this.H - 2) continue; this.lage(x, z, o); const g = .35 + e * e * 1.7; if (o.i >= 0 && Math.abs(o.d) < o.b + 2.4 + g || this.aufBruecke(x, z, 1)) continue; (F[L.stein] ??= []).push(x, this.hoehe(x, z), z, g, a * 12.5, b, c, 0); if (g > .62) hart.push({ x, z, r: .62 * g, h: .8 * g, art: 'stein' }); } }
    for (const B of this.bruecken || []) for (const v of [-1, 1]) for (let m = B.a * 2 - 3, e = B.e * 2 + 3; m <= e; m += .8) { const aus = Math.max(0, B.a * 2 - m, m - B.e * 2), p = this.punkt(m), d = (p.b + .8 + aus * .3) * v, x = p.x + p.tz * d, z = p.z - p.tx * d; hart.push({ x, z, r: .34, h: 1, art: 'bogen', gelaender: 1 }); }
    this.deko.forEach((e, i) => { hart.push(...haerte(e, i)); });
    for (const h of this.haeuser) hart.push(...mauern(h));
    // Kurvenschilder und Torstangen, die umfallen dürfen
    this.schilder = []; for (const k of this.notizen) if (k.art === 'kurve' && k.grad <= 3) for (let q = k.s + 6; q < k.e - 2; q += 9) { const p = this.punkt(q, 0), d = -k.v * (p.b + 1.7), P = this.punkt(q, d); this.lage(P.x, P.z, o); if (Math.abs(o.d) < o.b + 1 || this.sperre(P.x, P.z)) continue; this.schilder.push({ x: P.x, z: P.z, y: this.hoehe(P.x, P.z), w: Math.atan2(p.tx, p.tz), v: k.v }); hart.push({ x: P.x, z: P.z, r: .12, h: 1.2, art: 'schild', nr: this.schilder.length - 1, weich: 1 }); }
    this.torStangen = this.torBau?.() || [this.start, ...this.tore, this.ziel].map((q, i, a) => { const p = this.punkt(q); return { s: q, p, art: i === 0 ? 'start' : i === a.length - 1 ? 'ziel' : 'tor' }; });
    for (const t of this.torStangen) for (const v of [-1, 1]) { const p = this.punkt(t.s, v * (t.p.b + (t.art === 'tor' ? 1 : 1.6))); hart.push({ x: p.x, z: p.z, r: t.art === 'tor' ? .1 : .3, h: 3, art: t.art === 'tor' ? 'fahne' : 'bogen', weich: t.art === 'tor' ? 1 : 0, tor: t, seite: v }); if (t.art === 'tor') { const q = this.punkt(t.s, v * (t.p.b + 2.4)); hart.push({ x: q.x, z: q.z, r: .18, h: 4, art: 'bogen', weich: 0, tor: t, seite: v }); } }
    if (this.waende) hart.push(...this.waende()); const G = this.gitter = new Map(); hart.forEach((h, i) => { h.id = i; h.y = this.hoehe(h.x, h.z); const k = (h.x >> 3) * 4096 + (h.z >> 3); (G.get(k) || G.set(k, []).get(k)).push(h); });
  }
  nahe(x, z, f) { const a = x >> 3, b = z >> 3; for (let i = a - 1; i <= a + 1; i++) for (let k = b - 1; k <= b + 1; k++) { const l = this.gitter.get(i * 4096 + k); if (l) for (let q = 0; q < l.length; q++) f(l[q]); } }
  /** Probleme für den Editor: zu eng, zu nah beieinander */
  maengel() { const m = []; for (let i = 0; i < this.n; i++) if (Math.abs(this.kr[i]) > 1 / 9) { m.push({ art: 'eng', x: this.x[i], z: this.z[i] }); i += 12; } for (let i = 0; i < this.n; i += 4) for (let k = i + 24; k < this.n; k += 4) if (Math.hypot(this.x[i] - this.x[k], this.z[i] - this.z[k]) < this.b[i] + this.b[k] + 5) { m.push({ art: 'nah', x: (this.x[i] + this.x[k]) / 2, z: (this.z[i] + this.z[k]) / 2 }); i += 16; break; } return m; }
}
const LISTE = Object.values(BELAG);
