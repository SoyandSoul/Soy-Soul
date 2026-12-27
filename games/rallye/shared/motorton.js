// Beschreibung eines Motorklangs: Regler mit Grenzen, Bauarten mit Zündabständen, Prüfung fremder Daten. Gerechnet wird in motorsynth.js.
import { BAENDER } from './motorsynth.js';
export { BAENDER };
const klemme = (v, a, b) => v < a ? a : v > b ? b : v;

/** Bauarten. w: Kurbelwinkel zwischen den Zündungen, bank: auf welcher Seite der Zylinder sitzt, in Zündfolge */
const gleich = n => Array(n).fill(720 / n), wechsel = n => Array.from({ length: n }, (_, i) => i % 2);
export const BAUARTEN = [
  { id: 'r1', name: 'Einzylinder', zyl: 1, w: [720] },
  { id: 'r2', name: 'Zweizylinder, Reihe', zyl: 2, w: [360, 360] },
  { id: 'v2', name: 'V2, 90 Grad', zyl: 2, w: [270, 450], bank: [0, 1] },
  { id: 'r3', name: 'Dreizylinder', zyl: 3, w: gleich(3) },
  { id: 'r4', name: 'Vierzylinder, Reihe', zyl: 4, w: gleich(4) },
  { id: 'r4k', name: 'Vierzylinder, versetzte Kurbelwelle', zyl: 4, w: [270, 180, 90, 180] },
  { id: 'b4', name: 'Vierzylinder, Boxer', zyl: 4, w: gleich(4), bank: [0, 0, 1, 1] },
  { id: 'v4', name: 'V4', zyl: 4, w: [180, 90, 180, 270], bank: [0, 1, 1, 0] },
  { id: 'r5', name: 'Fünfzylinder', zyl: 5, w: gleich(5) },
  { id: 'r6', name: 'Sechszylinder, Reihe', zyl: 6, w: gleich(6) },
  { id: 'v6', name: 'V6, gleichmäßig', zyl: 6, w: gleich(6), bank: wechsel(6) },
  { id: 'v6u', name: 'V6, 90 Grad, ungleichmäßig', zyl: 6, w: [90, 150, 90, 150, 90, 150], bank: wechsel(6) },
  { id: 'b6', name: 'Sechszylinder, Boxer', zyl: 6, w: gleich(6), bank: wechsel(6) },
  { id: 'v8', name: 'V8, Kreuzwelle (blubbert)', zyl: 8, w: gleich(8), bank: [0, 1, 1, 0, 1, 0, 0, 1] },
  { id: 'v8f', name: 'V8, flache Welle (kreischt)', zyl: 8, w: gleich(8), bank: wechsel(8) },
  { id: 'r8', name: 'Achtzylinder, Reihe', zyl: 8, w: gleich(8) },
  { id: 'v10', name: 'V10, gleichmäßig', zyl: 10, w: gleich(10), bank: wechsel(10) },
  { id: 'v10u', name: 'V10, 90 Grad, ungleichmäßig', zyl: 10, w: [90, 54, 90, 54, 90, 54, 90, 54, 90, 54], bank: wechsel(10) },
  { id: 'v12', name: 'V12', zyl: 12, w: gleich(12), bank: wechsel(12) },
];
export const bauart = id => BAUARTEN.find(b => b.id === id) || BAUARTEN[4];

/** Regler: k Kürzel, n Name, a..b Bereich, s Schritt, e Einheit, v Vorgabe, l/r Beschriftung der Enden, h Erklärung, g Gruppe */
export const FELDER = [
  { g: 'motor', k: 'hubraum', n: 'Hubraum', a: .2, b: 8, s: .05, e: 'l', v: 2, h: 'Mehr Hubraum klingt tiefer und schwerer.' },
  { g: 'motor', k: 'verd', n: 'Verdichtung', a: 7, b: 15, s: .1, e: ':1', v: 10, l: 'weich', r: 'hart', h: 'Hohe Verdichtung macht die Stöße kürzer und härter.' },
  { g: 'motor', k: 'nocke', n: 'Nockenwelle', a: 0, b: 1, s: .01, v: .35, l: 'brav', r: 'Rennen', h: 'Scharfe Nockenwellen schütteln im Leerlauf und schreien oben.' },
  { g: 'motor', k: 'unruhe', n: 'Rundlauf', a: 0, b: 1, s: .01, v: .25, l: 'seidig', r: 'rau', h: 'Wie unterschiedlich die Zylinder arbeiten. Echte Motoren sind nie ganz gleichmäßig.' },
  { g: 'motor', k: 'mechanik', n: 'Ventile und Block', a: 0, b: 1, s: .01, v: .25, l: 'leise', r: 'laut', h: 'Ticken, Klappern und das Knurren des Motorblocks.' },
  { g: 'motor', k: 'getriebe', n: 'Getriebeheulen', a: 0, b: 1, s: .01, v: .05, l: 'Serie', r: 'Rennen', h: 'Gerade verzahnte Renngetriebe singen mit der Drehzahl.' },
  { g: 'auspuff', k: 'auspuff', n: 'Lautstärke Auspuff', a: 0, b: 1.5, s: .01, v: 1, l: 'leise', r: 'laut' },
  { g: 'auspuff', k: 'daempfer', n: 'Schalldämpfer', a: 0, b: 1, s: .01, v: .25, l: 'offen', r: 'Serie', h: 'Schluckt alles Helle.' },
  { g: 'auspuff', k: 'kruemmer', n: 'Krümmerlänge', a: .12, b: 1.1, s: .01, e: 'm', v: .5, h: 'Kurze Krümmer klingen hell und hart, lange singen.' },
  { g: 'auspuff', k: 'ungleich', n: 'Krümmer ungleich lang', a: 0, b: 1, s: .01, v: .1, l: 'gleich', r: 'ungleich', h: 'Bringt Blubbern und Grollen, typisch für den Boxer.' },
  { g: 'auspuff', k: 'krumm', n: 'Krümmerdurchmesser', a: 26, b: 60, s: .5, e: 'mm', v: 40 },
  { g: 'auspuff', k: 'rohr', n: 'Rohrlänge', a: .4, b: 5, s: .05, e: 'm', v: 2.6, h: 'Lange Rohre dröhnen tief, kurze bellen.' },
  { g: 'auspuff', k: 'rohrd', n: 'Rohrdurchmesser', a: 34, b: 110, s: 1, e: 'mm', v: 62 },
  { g: 'auspuff', k: 'kammer', n: 'Topfgröße', a: 0, b: 1, s: .01, v: .25, l: 'keiner', r: 'groß', h: 'Der Topf gibt einen hohlen, runden Ton.' },
  { g: 'auspuff', k: 'endrohr', n: 'Endrohr', a: .08, b: 1.6, s: .01, e: 'm', v: .45 },
  { g: 'auspuff', k: 'trennung', n: 'Zwei Stränge', a: 0, b: 1, s: .01, v: .3, l: 'vereint', r: 'getrennt', h: 'Nur bei V- und Boxermotoren: ob sich die beiden Seiten im Auspuff treffen.', paar: 1 },
  { g: 'auspuff', k: 'schaerfe', n: 'Schärfe', a: 0, b: 1, s: .01, v: .4, l: 'rund', r: 'schnarrt', h: 'Bei viel Druck werden die Wellen im Rohr steil. Das ist das Schnarren echter Rennauspuffe.' },
  { g: 'auspuff', k: 'rausch', n: 'Zischen und Fauchen', a: 0, b: 1, s: .01, v: .35, l: 'sauber', r: 'dreckig' },
  { g: 'auspuff', k: 'blech', n: 'Blech', a: 0, b: 1, s: .01, v: .12, l: 'dumpf', r: 'klingelt' },
  { g: 'auspuff', k: 'knall', n: 'Schubknallen', a: 0, b: 1, s: .01, v: .3, l: 'nie', r: 'oft und laut', h: 'Pops und Bangs beim Gaswegnehmen und Schalten.' },
  { g: 'ansaug', k: 'ansaug', n: 'Lautstärke Ansaugen', a: 0, b: 1.5, s: .01, v: .4, l: 'leise', r: 'laut' },
  { g: 'ansaug', k: 'trichter', n: 'Ansauglänge', a: .08, b: .9, s: .01, e: 'm', v: .35, h: 'Kurz singt oben, lang trägt unten.' },
  { g: 'ansaug', k: 'pfeifen', n: 'Turbopfeifen', a: 0, b: 1, s: .01, v: .3, l: 'leise', r: 'laut', turbo: 1 },
  { g: 'ansaug', k: 'ablassen', n: 'Abblasen', a: 0, b: 1, s: .01, v: .5, l: 'leise', r: 'laut', turbo: 1 },
  { g: 'farbe', k: 'laut', n: 'Gesamtlautstärke', a: -18, b: 18, s: .5, e: 'dB', v: 0 },
  { g: 'farbe', k: 'biss', n: 'Biss', a: 0, b: 1, s: .01, v: .25, l: 'sauber', r: 'übersteuert', h: 'Wie eine Aufnahme direkt am Auspuff.' },
  { g: 'farbe', k: 'raum', n: 'Umgebung', a: 0, b: 1, s: .01, v: .35, l: 'trocken', r: 'Waldstück' },
];
export const FELD = Object.fromEntries(FELDER.map(f => [f.k, f]));
export const SCHALTER = { einzel: ['Einzeldrosseln mit offenen Trichtern', 0], flattern: ['Abblasen flattert statt zu zischen', 0] };
const runde = (v, s) => Math.round(Math.round(v / s) * s * 1000) / 1000;

/** Jede Klangbeschreibung, auch fremde, läuft hier durch. melde sammelt Hinweise, was angepasst wurde */
export function normTon(o, melde) {
  o = o && typeof o === 'object' ? o : {}; const r = { v: 1, bau: BAUARTEN.some(b => b.id === o.bau) ? o.bau : 'r4' }; if (melde && o.bau !== r.bau) melde(`Bauart „${String(o.bau).slice(0, 20)}“ gibt es nicht, ${r.bau} genommen`);
  for (const f of FELDER) { const v = o[f.k]; if (v === undefined || v === null || !Number.isFinite(+v)) { r[f.k] = f.v; if (melde && v !== undefined) melde(`${f.k} war keine Zahl`); continue; } r[f.k] = runde(klemme(+v, f.a, f.b), f.s); if (melde && Math.abs(r[f.k] - v) > f.s * 1.01) melde(`${f.k} ${v} geht nicht, ${r[f.k]} genommen`); }
  for (const k in SCHALTER) r[k] = o[k] ? 1 : 0; const e = Array.isArray(o.eq) ? o.eq : []; r.norm = Number.isFinite(+o.norm) ? runde(klemme(+o.norm, -40, 60), .1) : 12; r.eq = BAENDER.map((_, i) => Number.isFinite(+e[i]) ? runde(klemme(+e[i], -14, 14), .1) : 0); if (melde) for (const k in o) if (!(k in r) && !['name', 'text', 'warum'].includes(k)) melde(`„${String(k).slice(0, 20)}“ gibt es nicht`); return r;
}
/** Zahlen für motorsynth.js. m: Motor aus teile.js (leer, umax, turbo) */
export function fuerSynth(ton, m) {
  const t = normTon(ton), b = bauart(t.bau), paar = !!b.bank; return { ...t, zyl: b.zyl, winkel: b.w, bank: b.bank || Array(b.zyl).fill(0), paar, hub: t.hubraum / 1000 / b.zyl, leer: m?.leer || 900, umax: m?.umax || 7000, turbo: m?.turbo ? 1 : 0 };
}
/** Klang, den ein Motor ohne eigene Einstellung bekommt: Bauart und Hubraum aus dem Katalog */
export function grundTon(m) { const l = parseFloat(m?.name) || 2, A = { R4: 'r4', R3: 'r3', B4: 'b4', V6: 'v6', R5: 'r5', V8: 'v8', R6: 'r6', V10: 'v10', V12: 'v12' }; return normTon({ bau: A[m?.bau] || 'r4', hubraum: l }); }

const plus = (t, d) => { const r = { ...t }; for (const k in d) if (k === 'eq') r.eq = t.eq.map((v, i) => v + (d.eq[i] || 0)); else if (k in SCHALTER) r[k] = d[k]; else r[k] = FELD[k] ? klemme(t[k] + d[k], FELD[k].a, FELD[k].b) : t[k]; return r; };
/** Ausbaustufe im Spiel: offener, schärfer, mehr Knallen. Stufe 0 ist der Klang selbst */
export const mitStufe = (ton, st) => st > 0 ? plus(ton, { daempfer: -.05 * st, schaerfe: .06 * st, nocke: .07 * st, unruhe: .02 * st, knall: .12 * st, getriebe: .07 * st, ansaug: .07 * st, pfeifen: .08 * st, ablassen: .06 * st, biss: .03 * st, laut: .4 * st }) : ton;
/** Schnelle Richtungen für den Editor. z: feste Werte, d: Zuschläge */
export const STILE = [
  { id: 'serie', name: 'Brave Serie', info: 'Leise, rund, mit großem Topf', z: { daempfer: .62, kammer: .6, schaerfe: .2, rausch: .3, blech: .08, knall: .05, getriebe: .03, mechanik: .16, biss: .12, nocke: .2, einzel: 0, flattern: 0 } },
  { id: 'offen', name: 'Sportauspuff', info: 'Offener, kerniger, ab und zu ein Knall', z: { daempfer: .25, kammer: .25, schaerfe: .5, rausch: .38, blech: .16, knall: .4, getriebe: .06, biss: .3, nocke: .45 } },
  { id: 'rallye', name: 'Rallye', info: 'Laut, rau, Schubknallen, Getriebe singt', z: { daempfer: .1, kammer: .14, schaerfe: .7, rausch: .58, blech: .15, knall: .85, getriebe: .32, biss: .44, nocke: .62, unruhe: .48, ablassen: .8, flattern: 1 } },
  { id: 'rennen', name: 'Rennwagen', info: 'Kurze Rohre, offene Trichter, schreit oben', z: { daempfer: 0, kammer: .05, schaerfe: .85, rausch: .36, blech: .24, knall: .55, getriebe: .4, biss: .4, nocke: .85, ansaug: 1.05, einzel: 1, rohr: 1.4, endrohr: .22, trichter: .2 } },
  { id: 'alt', name: 'Alt und müde', info: 'Klappert, schüttelt, der Auspuff scheppert', z: { daempfer: .35, unruhe: .85, mechanik: .6, blech: .55, rausch: .5, schaerfe: .25, knall: .3, nocke: .15, verd: 8.4, biss: .3 } },
  { id: 'tief', name: 'Tiefer', info: 'Lange, dicke Rohre, mehr Bass', d: { rohr: .7, rohrd: 8, kruemmer: .12, kammer: .1, eq: [1.5, 2.5, 1.5, 0, 0, 0, -1, -1.5, -1.5] } },
  { id: 'hell', name: 'Heller', info: 'Kürzere Rohre, mehr Biss oben', d: { rohr: -.5, kruemmer: -.08, daempfer: -.08, schaerfe: .08, eq: [-1, -1.5, -1, 0, .5, 1.5, 1.5, 1.5, 1] } },
];
export const mitStil = (ton, id) => { const s = STILE.find(q => q.id === id); return s ? normTon(plus({ ...ton, ...s.z }, s.d || {})) : ton; };
