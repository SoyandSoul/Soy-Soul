// Katalog: Autos, Motoren, Reifen, Flügel, Licht, Fahrwerk, Aussehen. Dazu die Umrechnung einer Autobeschreibung in Fahrwerte und Leistungsklasse.
import { normForm, FORMEN, MESSFORMEN, GRUND } from './form.js';
import { normalisiere } from './modell.js';
const klemme = (v, a, b) => v < a ? a : v > b ? b : v, zahl = (v, a, b, d) => Number.isFinite(+v) && v !== null && v !== '' ? klemme(+v, a, b) : d, ganz = (v, a, b, d) => Math.round(zahl(v, a, b, d));

/** Motoren. nm: Drehmoment des Saugmotors an den Stützstellen u (1/min), turbo: höchster Ladedruck in bar, traege: Trägheit des Laders in s, ab: volle Ladung ab dieser Drehzahl. ton: Klangbank in ton/klang.wav, zug: wie stark Tuning wirkt (große Motoren weniger), bild: Modell in motorbilder.js (sonst zeichnet motor3d.js) */
export const MOTOREN = [
  { id: 'r4a', name: '1.3 Vergaser', bau: 'R4', zyl: 4, preis: 0, kg: 0, umax: 6300, leer: 850, im: .11, reib: 34, u: [1000, 2500, 3800, 5000, 6300], nm: [82, 104, 112, 103, 76], ton: 'alt', info: 'Der Anfang. Hängt brav am Gas und verzeiht viel.' },
  { id: 'r4b', name: '1.6 Doppelnocker', bau: 'R4', zyl: 4, preis: 1400, kg: 12, umax: 8000, leer: 950, im: .095, reib: 38, u: [1000, 3000, 5000, 6500, 8000], nm: [98, 132, 152, 158, 128], ton: 'r4h', bild: 'eng_i4_na_itb', info: 'Drehfreudiger Sauger. Kommt sofort, will aber Drehzahl.' },
  { id: 'r3t', name: '1.2 Dreizylinder Turbo', bau: 'R3', zyl: 3, preis: 1900, kg: 2, umax: 6800, leer: 950, im: .09, reib: 30, u: [1000, 2500, 4000, 5300, 6800], nm: [95, 121, 116, 102, 73], turbo: .85, traege: .34, ab: 3000, ton: 'r4', bild: 'eng_i3_turbo', info: 'Winzig und leicht, der kleine Lader ist sofort da. Oben raus geht ihm die Luft aus.' },
  { id: 'r4t', name: '2.0 Turbo', bau: 'R4', zyl: 4, preis: 3800, kg: 38, umax: 7200, leer: 950, im: .14, reib: 46, u: [1000, 2500, 4000, 5500, 7200], nm: [120, 152, 170, 168, 130], turbo: .85, traege: .55, ab: 3400, ton: 'r4', bild: 'eng_i4_turbo', info: 'Der klassische Rallyemotor. Unter 3.000 Umdrehungen Luft holen, dann schiebt er.' },
  { id: 'b4t', name: '2.0 Boxer Turbo', bau: 'B4', zyl: 4, preis: 4300, kg: 30, umax: 7000, leer: 800, im: .13, reib: 46, u: [1000, 2500, 4000, 5500, 7000], nm: [126, 160, 174, 166, 128], turbo: .85, traege: .62, ab: 3200, ton: 'b4', schwer: -.02, bild: 'eng_b4_turbo', info: 'Liegt flach und tief, ruhigeres Auto in der Kurve. Typisches Blubbern.' },
  { id: 'v6', name: '3.0 V6', bau: 'V6', zyl: 6, preis: 5200, kg: 62, umax: 7300, leer: 850, im: .17, reib: 60, u: [1000, 2500, 4000, 5500, 7300], nm: [205, 255, 288, 292, 232], ton: 'r6', info: 'Kein Turboloch, gleichmäßiger Druck. Etwas schwer auf der Vorderachse.' },
  { id: 'r5t', name: '2.1 Fünfzylinder Turbo', bau: 'R5', zyl: 5, preis: 7800, kg: 56, umax: 7600, leer: 950, im: .16, reib: 54, u: [1000, 2500, 4000, 5500, 7600], nm: [132, 172, 198, 206, 172], turbo: 1.15, traege: .95, ab: 4100, ton: 'r6', bild: 'eng_i5_turbo', info: 'Großer Lader, großes Turboloch. Wer den Druck hält, fliegt.' },
  { id: 'v8', name: '4.9 V8', bau: 'V8', zyl: 8, preis: 8600, kg: 118, umax: 6600, leer: 700, im: .27, reib: 86, u: [1000, 2500, 4000, 5200, 6600], nm: [390, 455, 482, 452, 345], ton: 'v8', bild: 'eng_v8_na_itb', info: 'Drehmoment in jeder Lage. Reifen, bitte festhalten.' },
  { id: 'r6s', name: '3.2 Reihensechser', bau: 'R6', zyl: 6, preis: 9800, kg: 82, umax: 8400, leer: 950, im: .19, reib: 62, u: [1000, 2500, 4000, 6600, 8400], nm: [195, 286, 346, 341, 282], ton: 'r6', bild: 'eng_i6_na_itb', zug: .5, info: 'Sechs offene Trichter. Seidig unten, eine Säge oben, am liebsten auf Asphalt.' },
  { id: 'v6t', name: '3.0 V6 Biturbo', bau: 'V6', zyl: 6, preis: 16000, kg: 90, umax: 7600, leer: 950, im: .18, reib: 62, u: [1000, 2500, 4000, 5900, 7600], nm: [225, 291, 270, 254, 199], turbo: 1.5, traege: .45, ab: 3300, ton: 'r6', bild: 'eng_v6_tt', zug: .6, info: 'Zwei kleine Lader statt einem großen. Druck wie ein Brett ab 3.300.' },
  { id: 'v10', name: '5.2 V10', bau: 'V10', zyl: 10, preis: 27000, kg: 132, umax: 9000, leer: 1150, im: .26, reib: 84, u: [1000, 2500, 4000, 7000, 9000], nm: [310, 450, 520, 576, 495], ton: 'r6', bild: 'eng_v10_na', zug: .46, info: 'Dreht bis 9.000 und hängt messerscharf am Gas. Für lange Asphaltstücke.' },
  { id: 'v12', name: '6.0 V12', bau: 'V12', zyl: 12, preis: 39000, kg: 162, umax: 9300, leer: 1200, im: .31, reib: 96, u: [1000, 2500, 4000, 7300, 9300], nm: [355, 510, 595, 659, 572], ton: 'r6', bild: 'eng_v12_na_itb', zug: .4, info: 'Das Ende der Liste. Schwer auf der Vorderachse, gewaltig überall sonst.' },
];
/** Ausbaustufen, gelten für jeden Motor */
export const STUFEN = [
  { name: 'Serie', mal: 1, dreh: 0, preis: 0, info: 'Wie vom Band.' },
  { name: 'Stufe 1', mal: 1.13, dreh: 150, preis: .35, info: 'Offener Luftfilter, Fächerkrümmer, roter Ventildeckel.' },
  { name: 'Stufe 2', mal: 1.29, dreh: 350, preis: .7, info: 'Scharfe Nockenwelle, größerer Lader oder Einzeldrosseln, Ladeluftkühler.' },
  { name: 'Stufe 3', mal: 1.5, dreh: 600, preis: 1.3, info: 'Rennmotor: geschmiedet, großer Lader mit Gold und Blau, Domstrebe.' },
];
const G = (schotter, asphalt, matsch, sand, rasen, schnee) => ({ schotter, asphalt, matsch, sand, rasen, schnee });
export const REIFEN = [
  { id: 'serie', name: 'Serienreifen', preis: 0, info: 'Kann alles ein bisschen.', w: G(.93, .92, .90, .92, .92, .90) },
  { id: 'schotter1', name: 'Schotter Sport', preis: 700, info: 'Steife Flanken für Schotter und Wiese.', w: G(1.02, .92, 1.0, .98, 1.02, .96) },
  { id: 'schotter2', name: 'Schotter Rennen', preis: 2200, info: 'Das Beste auf Schotter.', w: G(1.10, .90, 1.05, 1.03, 1.08, .98) },
  { id: 'asphalt1', name: 'Asphalt Sport', preis: 800, info: 'Klebt auf Asphalt, hilflos im Dreck.', w: G(.90, 1.06, .80, .82, .84, .74) },
  { id: 'asphalt2', name: 'Slicks', preis: 2400, info: 'Nur für trockenen Asphalt.', w: G(.84, 1.18, .68, .72, .72, .58) },
  { id: 'stollen', name: 'Stollen', preis: 1300, info: 'Beißt sich durch Matsch, Sand und Wiese.', w: G(1.0, .82, 1.20, 1.16, 1.14, 1.04) },
  { id: 'winter', name: 'Spikes', preis: 1500, info: 'Nägel für Schnee und Eis.', w: G(.97, .78, 1.0, .92, .98, 1.42) },
];
export const FLUEGEL = [
  { id: 0, name: 'Ohne', preis: 0, ab: 0, cw: 0, info: 'Kein Abtrieb, wenig Luftwiderstand.' },
  { id: 1, name: 'Lippe', preis: 250, ab: .16, cw: .015, info: 'Etwas Ruhe im Heck.' },
  { id: 2, name: 'Rallyeflügel', preis: 1100, ab: .46, cw: .05, info: 'Drückt das Heck auf schnellen Stücken an.' },
  { id: 3, name: 'Doppeldecker', preis: 2600, ab: .95, cw: .11, info: 'Viel Abtrieb, kostet Spitze.' },
];
export const LICHT = [
  { id: 0, name: 'Serienlicht', preis: 0, weit: 42, hell: 1, breit: .82, info: 'Reicht für die Dämmerung.' },
  { id: 1, name: 'Vier Zusatzlampen', preis: 500, weit: 66, hell: 1.7, breit: .86, info: 'Leuchten weit voraus.' },
  { id: 2, name: 'Dachbalken', preis: 1200, weit: 84, hell: 2.1, breit: .72, info: 'Weit und breit, auch in der Kurve.' },
];
export const BREMSEN = [{ id: 0, name: 'Serie', preis: 0, w: 3500, info: 'Für kleine Motoren genug.' }, { id: 1, name: 'Sport', preis: 600, w: 4500, info: 'Kürzerer Weg, bessere Dosierung.' }, { id: 2, name: 'Rennen', preis: 1700, w: 5600, info: 'Beißt sofort, auch bergab.' }];
export const GETRIEBE = [{ id: 'normal', name: 'Normal', preis: 0, m: 1, schalt: .20, info: 'Passt überall.' }, { id: 'kurz', name: 'Kurz', preis: 500, m: 1.14, schalt: .17, info: 'Schießt aus Kehren, weniger Spitze.' }, { id: 'lang', name: 'Lang', preis: 500, m: .90, schalt: .17, info: 'Mehr Spitze, träger aus Kehren.' }, { id: 'renn', name: 'Sequentiell', preis: 2600, m: 1.06, schalt: .06, info: 'Schaltet ohne Pause, der Lader bleibt auf Druck.' }];
export const ANTRIEB = [{ id: 'front', name: 'Vorderrad', preis: 0, v: 1, kg: -10, info: 'Zieht sich aus der Kurve, dreht nur mit Lastwechsel.' }, { id: 'heck', name: 'Hinterrad', preis: 0, v: 0, kg: 0, info: 'Leicht und quer.' }, { id: 'allrad', name: 'Allrad', preis: 2800, v: .36, kg: 70, info: 'Traktion auf jedem Boden.' }];
export const TECHNIK = { reifen: ['Reifen', REIFEN], bremse: ['Bremsen', BREMSEN], getriebe: ['Getriebe', GETRIEBE], antrieb: ['Antrieb', ANTRIEB], fluegel: ['Heckflügel', FLUEGEL], licht: ['Licht', LICHT] };
export const OPTIK = {
  muster: ['Muster', [[0, 'Uni'], [1, 'Keil'], [2, 'Zweiton'], [3, 'Blöcke'], [4, 'Balken'], [5, 'Rennstreifen'], [6, 'Welle'], [7, 'Doppelstreifen'], [8, 'Schrägband'], [9, 'Safari'], [10, 'Pfeil'], [11, 'Schwung'], [12, 'Splitter'], [13, 'Stufen'], [14, 'Eisband'], [15, 'Kante']]],
  felge: ['Felgen', [[0, 'Stern'], [1, 'Acht Speichen'], [2, 'Scheibe'], [3, 'Langloch'], [4, 'Gitter']]],
};
/** Anbauteile, nur fürs Aussehen und ohne Preis. Reihenfolge der Werte nicht ändern, sie stehen in den Spielständen */
export const BAU = {
  vorbau: ['Front', ['Ohne', 'Splitter', 'Rammschutz', 'Splitter und Flügelchen']], backen: ['Kotflügel', ['Glatt', 'Genietet', 'Genietet, schwarz']], leisten: ['Schweller', ['Ohne', 'Seitenleisten', 'Trittrohr']],
  einlass: ['Luftschächte', ['Ohne', 'Mit']], lamellen: ['Heckscheibe', ['Frei', 'Lamellen']], diffusor: ['Diffusor', ['Ohne', 'Mit']], traeger: ['Dachträger', ['Ohne', 'Mit Ersatzrad']], schnorchel: ['Schnorchel', ['Ohne', 'Mit']],
  fluegelfarbe: ['Farbe des Flügels', ['Lack', 'Schwarz']], spiegel: ['Spiegel', ['Lack', 'Schwarz']], lappen: ['Schmutzfänger', ['Ohne', 'Rot', 'Gelb', 'Schwarz']], oese: ['Abschleppösen', ['Ohne', 'Rot', 'Schwarz', 'Gelb']], zahl: ['Startnummer', ['Auf hellem Feld', 'Direkt auf dem Lack']],
};
export const LACKE = ['#f2ead8', '#c8452b', '#eaa23a', '#2f6f7d', '#1f3a4d', '#5f7f3a', '#8d3f63', '#d97fa0', '#24262b', '#7fb3b5', '#6a4a35', '#e8d24a', '#3c5fa8', '#d9d9d6', '#7a1f24', '#b7c77a'];

/** Käufliche Autos nach Geminis Bildern und Fahrzeugdatei. Das erste ist der Einstieg. bau: Anbauteile ab Werk */
export const MODELLE = [
  { id: 'jungfuchs', name: 'Jungfuchs', preis: 0, kg: 930, motor: 'r3t', antrieb: 'front', bremse: 0, licht: 0, fluegel: 1, cw: .34, gaenge: 5, farben: ['#eef0f2', '#23262b', '#e8662e'], muster: 15, felge: 1, bau: { backen: 2, lappen: 3, spiegel: 1, oese: 1, zahl: 1 }, cockpit: 0, info: 'Fünf Türen, Vorderradantrieb, gutmütig. Verzeiht fast alles.' },
  { id: 'nachtfalke', name: 'Nachtfalke', preis: 2600, kg: 940, motor: 'r4b', antrieb: 'heck', bremse: 0, licht: 1, fluegel: 1, cw: .38, gaenge: 5, farben: ['#1b2a3d', '#f0b429', '#b9b8ae'], muster: 7, felge: 1, bau: { backen: 1, lamellen: 1, diffusor: 1, lappen: 2, oese: 3, zahl: 1 }, cockpit: 4, info: 'Coupé mit willigem Heck und vier großen Lampen. Der Lehrer für lange Drifts.' },
  { id: 'wuestenluchs', name: 'Wüstenluchs', preis: 5200, kg: 1150, motor: 'r4t', antrieb: 'allrad', bremse: 1, licht: 2, fluegel: 1, cw: .42, gaenge: 5, farben: ['#cfb088', '#ee7420', '#f6ecd6'], muster: 9, felge: 3, reifen: 'stollen', hoehe: .85, bau: { vorbau: 2, backen: 2, leisten: 2, traeger: 1, schnorchel: 1, spiegel: 1, lappen: 1 }, cockpit: 1, info: 'Hochgelegt, mit Rammschutz, Schnorchel und Ersatzrad. Unbeirrbar in Sand und Matsch.' },
  { id: 'schotterstern', name: 'Schotterstern', preis: 8400, kg: 1130, motor: 'b4t', antrieb: 'allrad', bremse: 1, licht: 0, fluegel: 2, cw: .37, gaenge: 5, farben: ['#1c56b5', '#22252a', '#e9d132'], muster: 11, felge: 4, felgenfarbe: '#bfa043', bau: { vorbau: 1, leisten: 1, lappen: 3, oese: 1, zahl: 1 }, cockpit: 2, info: 'Tiefer Boxer, Allrad, Stufenheck. Ruhig auf Schotter und Schnee.' },
  { id: 'boxerfeile', name: 'Boxerfeile Safari', preis: 12800, kg: 1090, motor: 'r6s', antrieb: 'heck', bremse: 1, licht: 1, fluegel: 1, cw: .35, gaenge: 5, farben: ['#eceef1', '#d62d27', '#2d78bc'], muster: 12, felge: 0, bau: { backen: 1, lamellen: 1, lappen: 3, oese: 1 }, cockpit: 0, info: 'Hochgelegt, kurz, viel Druck auf der Hinterachse. Lastwechsel verzeiht es nicht.' },
  { id: 'keilblitz', name: 'Keilblitz', preis: 14600, kg: 880, motor: 'r5t', antrieb: 'heck', bremse: 2, licht: 1, fluegel: 2, cw: .36, gaenge: 5, farben: ['#e9ecef', '#1d3254', '#d6342f'], muster: 13, felge: 3, felgenfarbe: '#8a8d92', bau: { einlass: 1, lamellen: 1, lappen: 3, oese: 1, spiegel: 1, zahl: 1 }, cockpit: 1, info: 'Flacher Keil unter 900 Kilo. Auf Asphalt eine Waffe, im Regen eine Prüfung.' },
  { id: 'nordlicht', name: 'Nordlicht', preis: 16500, kg: 960, motor: 'r5t', antrieb: 'allrad', bremse: 2, licht: 0, fluegel: 3, cw: .40, gaenge: 5, farben: ['#f3ead6', '#d8302a', '#2c5aa8'], muster: 8, felge: 2, felgenfarbe: '#efe7d6', bau: { vorbau: 3, leisten: 1, einlass: 1, lappen: 1, oese: 1, zahl: 1 }, cockpit: 1, info: 'Kurz, breit, brutal. Der Gipfel der alten Zeit.' },
  { id: 'eisblitz', name: 'Eisblitz', preis: 19500, kg: 1040, motor: 'r5t', antrieb: 'allrad', bremse: 2, licht: 0, fluegel: 3, cw: .40, gaenge: 5, farben: ['#a8c1da', '#1e3160', '#df3f38'], muster: 14, felge: 0, felgenfarbe: '#d92626', bau: { vorbau: 3, leisten: 1, diffusor: 1, fluegelfarbe: 1, lappen: 3, oese: 1, spiegel: 1 }, cockpit: 3, info: 'Breite Backen, viel Flügel, beißt sich in jede Kurve.' },
  { id: 'blitz', name: 'Blitz Rally1', preis: 29500, kg: 1040, motor: 'v6t', antrieb: 'allrad', bremse: 2, licht: 0, fluegel: 3, cw: .39, gaenge: 5, farben: ['#1c6fd1', '#f2c529', '#d92626'], muster: 10, felge: 1, bau: { vorbau: 3, leisten: 1, einlass: 1, diffusor: 1, fluegelfarbe: 1, lappen: 3, oese: 1 }, cockpit: 3, info: 'Das Neueste, was der Wald gesehen hat. Klebt auf jedem Belag.' },
];
/** Unsichtbar: Mit diesen Wagen sind die Medaillenzeiten gerechnet. Nicht ändern, sonst müssen alle Zeiten neu */
export const MESSWAGEN = [
  { id: 'mess_c', name: 'Messwagen C', kg: 830, motor: 'r4a', antrieb: 'heck', bremse: 0, licht: 0, fluegel: 0, cw: .40, gaenge: 4 }, { id: 'mess_b', name: 'Messwagen B', kg: 1190, motor: 'r4t', antrieb: 'allrad', bremse: 1, licht: 0, fluegel: 0, cw: .39, gaenge: 5 }, { id: 'mess_a', name: 'Messwagen A', kg: 1080, motor: 'r4t', antrieb: 'allrad', bremse: 1, licht: 1, fluegel: 2, cw: .37, gaenge: 5 }, { id: 'mess_s', name: 'Messwagen S', kg: 960, motor: 'r5t', antrieb: 'allrad', bremse: 2, licht: 1, fluegel: 3, cw: .40, gaenge: 5 },
].map(m => ({ preis: 0, farben: ['#7fb3b5', '#f2ead8', '#1f3a4d'], muster: 2, felge: 0, info: '', ...m }));
/** Autos aus v0.1 bis v0.3 → ihr Nachfolger. Wer eins besaß, fährt mit dem neuen weiter */
export const NACHFOLGER = { kiesel: 'jungfuchs', falke: 'nachtfalke', dachs: 'wuestenluchs', varg: 'schotterstern', bison: 'boxerfeile', komet: 'nordlicht' }, ALTMOTOR = { kiesel: 'r4a', falke: 'r4b', dachs: 'r4t', varg: 'r4t', bison: 'v8', komet: 'r5t' };
export const COCKPITS = ['Holz und Chrom', 'Gruppe Rot', 'Winterrallye', 'Bergrennen', 'Nachtfahrt'];
export const BAUSATZ = 900; // Preis, um einen eigenen Entwurf als Auto zu bauen
const drin = (l, id, d) => l.some(w => w.id === id) ? id : d, hex = (h, d) => typeof h === 'string' && /^#[0-9a-f]{6}$/i.test(h) ? h.toLowerCase() : d;
export const modell = id => MODELLE.find(m => m.id === id) || MESSWAGEN.find(m => m.id === id) || MODELLE[0], motor = id => MOTOREN.find(m => m.id === id) || MOTOREN[0];
/** Anbauten eines Entwurfs: Bausteine aus modell.js in Autokoordinaten (z ab Mitte des Radstands, y ab Straße). Klein gehalten, weil sie mit dem Auto gespeichert und verschickt werden */
export const ANBAU_MAX = 5200; const fertigerAnbau = new Map();
export function normAnbau(l, melde) {
  if (!Array.isArray(l) || !l.length) return null; const k = JSON.stringify(l); if (k.length > 40000) return null; if (!melde && fertigerAnbau.has(k)) return fertigerAnbau.get(k); const { modell: m, hinweise } = normalisiere({ art: 'frei', teile: l.slice(0, 60) }); melde?.(hinweise); let t = m && JSON.parse(JSON.stringify(m.teile, (q, v) => q === 'name' || q === 'umfeld' ? undefined : typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)); while (t?.length && JSON.stringify(t).length > ANBAU_MAX) { t.pop(); if (melde) melde.zuviel = true; } if (!t?.length) t = null; if (fertigerAnbau.size > 60) fertigerAnbau.clear(); fertigerAnbau.set(k, t); if (t) fertigerAnbau.set(JSON.stringify(t), t); return t;
}
/** Beschreibung aus dem Katalog */
export const neuesAuto = id => normiere({ modell: modell(id).id });
/** Jede Autobeschreibung, auch fremde aus Rangliste oder Editor, läuft hier durch */
export function normiere(o) {
  o = o && typeof o === 'object' ? o : {}; const nach = typeof o.modell === 'string' && Object.hasOwn(NACHFOLGER, o.modell) ? NACHFOLGER[o.modell] : null; if (nach) { const { farben, muster, felge, felgenfarbe, fluegel, licht, bau, name, ...rest } = o; if (rest.motor?.id === ALTMOTOR[o.modell]) rest.motor = { ...rest.motor, id: modell(nach).motor }; if (rest.antrieb && nach === 'jungfuchs') delete rest.antrieb; o = { ...rest, modell: nach }; } // alte Autos
  const M = modell(o.modell), eigen = o.modell === 'eigen', r = { v: 2, modell: eigen ? 'eigen' : M.id, name: String(o.name || (eigen ? 'Eigenbau' : M.name)).replace(/[<>&"]/g, '').slice(0, 24) }; r.form = eigen ? normForm(o.form) : null; r.kg = eigen ? ganz(o.kg, 760, 1350, 950) : M.kg; const an = eigen && normAnbau(o.anbau); if (an) r.anbau = an;
  const m = o.motor && typeof o.motor === 'object' ? o.motor : {}; r.motor = { id: drin(MOTOREN, m.id, M.motor), stufe: ganz(m.stufe, 0, 3, 0) }; r.reifen = drin(REIFEN, o.reifen, M.reifen || 'serie'); r.luft = zahl(o.luft, 0, 1, .5); r.profil = zahl(o.profil, 0, 1, .5); r.bremse = drin(BREMSEN, o.bremse, M.bremse); r.getriebe = drin(GETRIEBE, o.getriebe, 'normal'); r.antrieb = drin(ANTRIEB, o.antrieb, M.antrieb); r.fluegel = drin(FLUEGEL, o.fluegel, M.fluegel); r.licht = drin(LICHT, o.licht, M.licht);
  const f = o.fahrwerk && typeof o.fahrwerk === 'object' ? o.fahrwerk : {}; r.fahrwerk = { haerte: zahl(f.haerte, 0, 1, .4), daempf: zahl(f.daempf, 0, 1, .5), hoehe: zahl(f.hoehe, 0, 1, M.hoehe ?? .55), stabi: zahl(f.stabi, 0, 1, .5) };
  const l = Array.isArray(o.farben) ? o.farben : []; r.farben = [0, 1, 2].map(i => hex(l[i], M.farben[i])); r.muster = ganz(o.muster, 0, 15, M.muster); r.felge = ganz(o.felge, 0, 4, M.felge); r.felgenfarbe = hex(o.felgenfarbe, M.felgenfarbe || '#e8e2d2'); r.nr = ganz(o.nr, 1, 99, 27);
  const b = o.bau && typeof o.bau === 'object' ? o.bau : {}, Mb = eigen ? { lappen: 1 } : M.bau || {}; r.bau = {}; for (const k in BAU) { const n = ganz(b[k], 0, BAU[k][1].length - 1, Mb[k] || 0); r.bau[k] = n; } r.cockpit = ganz(o.cockpit, 0, 4, eigen ? 1 : M.cockpit || 0); return r;
}
/** Haftung je Untergrund: Reifensorte mal Einstellung. luft 0 weich bis 1 hart, profil 0 fein bis 1 grob. Beide auf .5 lassen den Reifen, wie er ist, jede andere Einstellung hilft hier und kostet dort */
const LUFT = { schotter: -.012, asphalt: .045, matsch: -.05, sand: -.08, rasen: -.03, schnee: -.05 }, PROFIL = { schotter: .035, asphalt: -.07, matsch: .09, sand: .04, rasen: .06, schnee: .07 };
export function haftung(a, sorte = a.reifen, luft = a.luft ?? .5, profil = a.profil ?? .5) { const w = REIFEN.find(q => q.id === sorte).w, d = luft * 2 - 1, p = profil * 2 - 1, r = {}; for (const k in w) r[k] = w[k] * (1 + LUFT[k] * d + PROFIL[k] * p - .014 * d * d - .014 * p * p); return r; }
/** Haftung auf einer Strecke. anteile: { schotter: .6, … } aus Strecke.anteile() */
export const haftungAuf = (h, anteile) => Object.entries(anteile).reduce((s, [k, v]) => s + h[k] * v, 0);
/** Beste Einstellung für eine Strecke, sorten: Liste der erlaubten Reifen */
export function passend(a, anteile, sorten) { let best = null; for (const id of sorten) for (let l = 0; l <= 10; l++) for (let p = 0; p <= 10; p++) { const g = haftungAuf(haftung(a, id, l / 10, p / 10), anteile); if (!best || g > best.g + 1e-9) best = { id, luft: l / 10, profil: p / 10, g }; } return best; }
export const formVon = a => a.form || FORMEN[a.modell] || MESSFORMEN[a.modell] || GRUND;

/** Drehmomentkurve des Saugmotors */
export function saug(m, u) { const U = m.u, N = m.nm; if (u <= U[0]) return N[0] * Math.max(.4, u / U[0]); for (let i = 1; i < U.length; i++) if (u < U[i]) { const t = (u - U[i - 1]) / (U[i] - U[i - 1]), s = t * t * (3 - 2 * t); return N[i - 1] + (N[i] - N[i - 1]) * (t * .5 + s * .5); } return N[N.length - 1] * Math.max(0, 1 - (u - U[U.length - 1]) / 900); }
/** Motor mit Ausbaustufe als Fahrwerte */
export function motorwerte(a) { const m = motor(a.motor.id), S = STUFEN[a.motor.stufe], s = { ...S, mal: 1 + (S.mal - 1) * (m.zug ?? 1) }, lad = m.turbo ? m.turbo * (1 + (s.mal - 1) * 1.15) : 0, mal = m.turbo ? 1 + (s.mal - 1) * .42 : s.mal, f = (m.umax + s.dreh) / m.umax; return { ...m, umax: m.umax + s.dreh, u: m.u.map((u, i) => i < 2 ? u : u * f), nm: m.nm.map(n => n * mal), turbo: lad, traege: (m.traege || 0) * (1 + a.motor.stufe * .14), ab: (m.ab || 0) + a.motor.stufe * 130, kg: m.kg + a.motor.stufe * 4, stufe: a.motor.stufe }; }
export function leistung(m) { let ps = 0, nm = 0; for (let u = 1500; u <= m.umax; u += 100) { const M = saug(m, u) * (1 + (m.turbo ? m.turbo * .84 * klemme((u - 1600) / (m.ab - 1600), 0, 1) : 0)); nm = Math.max(nm, M); ps = Math.max(ps, M * u / 7024); } return { ps: Math.round(ps), nm: Math.round(nm) }; }

/** Aus der Beschreibung werden Fahrwerte für physik.js */
export function werte(a) {
  const F = formVon(a), M = a.modell === 'eigen' ? { cw: .40, gaenge: 5 } : modell(a.modell), m = motorwerte(a), an = ANTRIEB.find(q => q.id === a.antrieb), fl = FLUEGEL[a.fluegel], g = GETRIEBE.find(q => q.id === a.getriebe), re = REIFEN.find(q => q.id === a.reifen), w = a.fahrwerk, masse = a.kg + m.kg + an.kg + 75, wb = F.wb, viert = masse * 9.81 / 4;
  const hz = 1.45 + w.haerte * 1.35, feder = (hz * 6.2832) ** 2 * masse / 4, dk = 2 * Math.sqrt(feder * masse / 4) * (.30 + w.daempf * .42), spitze = m.umax / 9.549; const vmax = 34 + Math.min(26, leistung(m).ps / masse * 88), gn = M.gaenge || 5, letzte = spitze * F.r / vmax / 4, kraft = m.nm[2] * (1 + (m.turbo || 0) * .84) * .9 * 4 / F.r, halt = masse * 9.81 * (an.v === 1 ? .57 : an.v === 0 ? .56 : 1), // erster Gang nur so kurz, dass die Räder die Kraft auch auf den Boden bringen
    erste = Math.max(letzte * 2.1, Math.min(letzte * (gn === 4 ? 3.35 : 3.5) * (m.nm[2] > 350 ? .82 : 1), 1.3 * halt / kraft)), stufen = Array.from({ length: gn }, (_, i) => erste * Math.pow(letzte / erste, Math.pow(i / (gn - 1), .86)));
  return { masse, Ix: masse * 1.45, Iy: masse * (.92 + wb * .27), Iz: masse * .44, radR: F.r, spur: F.b - .065, vorn: wb / 2 - (an.v === 1 ? .10 : an.v === 0 ? -.03 : .03) + (m.kg > 90 ? -.05 : 0), hinten: -(wb / 2) - (an.v === 1 ? .10 : an.v === 0 ? -.03 : .03) + (m.kg > 90 ? -.05 : 0),
    weg: .19 + w.hoehe * .10, hoehe: .40 + (w.hoehe - .5) * .09 + (m.schwer || 0), feder, daempfEin: dk * .82, daempfAus: dk * 1.18, stabiV: 3500 + w.stabi * 9000, stabiH: 5500 + w.stabi * 14000, radI: 1.05, statisch: viert / feder,
    motor: m, gaenge: stufen.map(s => s * g.m), achse: 4, rueck: erste * 1.05, schaltzeit: g.schalt, vornAnteil: an.v, sperre: an.v === .36 ? 46 : 58, kupplung: 1, bremse: BREMSEN[a.bremse].w * (masse / 1050), bremsVorn: .60, bremsGriff: [.90, .96, 1][a.bremse] ?? .90, hand: 3400, luft: .5 * 1.2 * (M.cw + fl.cw) * (F.b * 2 * F.dachV[1] * .82), abV: fl.ab * .25 + .05, abH: fl.ab, grip: haftung(a), grip0: re.w, licht: LICHT[a.licht], halbB: F.b + .01, halbL: (F.nase[0] - F.heck[0]) / 2, mitteZ: (F.nase[0] + F.heck[0]) / 2 };
}
/** Leistungsklasse C bis S mit Punktzahl. Luftdruck und Profil zählen nicht, sonst rutschte ein Auto beim Abstimmen in eine andere Klasse */
export const GRENZEN = { C: [0, 149], B: [150, 234], A: [235, 329], S: [330, 1e9] }, klasseVon = p => p < 150 ? 'C' : p < 235 ? 'B' : p < 330 ? 'A' : 'S';
export function punkteAus({ ps, masse, grip0, antrieb, abH, bremse }) { const g = (grip0.schotter + grip0.asphalt + Math.max(grip0.matsch, grip0.sand, grip0.schnee)) / 3, an = antrieb === 'allrad' ? 1.10 : antrieb === 'heck' ? 1 : .97; return Math.round(ps / masse * 1000 * (1 + (g - .95) * 1.4) * an * (1 + abH * .07) * (1 + bremse * .015)); }
export function klasse(a) { const P = werte(a), l = leistung(P.motor), punkte = punkteAus({ ps: l.ps, masse: P.masse, grip0: P.grip0, antrieb: a.antrieb, abH: P.abH, bremse: a.bremse }); return { punkte, k: klasseVon(punkte), ps: l.ps, nm: l.nm, kg: Math.round(P.masse - 75) }; }
export const KLASSENFARBE = { C: '#8fce8f', B: '#7fc4c0', A: '#f2b84b', S: '#ff7a3c' };
