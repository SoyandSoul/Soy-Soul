// Katalog: Autos, Motoren, Reifen, Flügel, Licht, Fahrwerk, Aussehen. Dazu die Umrechnung einer Autobeschreibung in Fahrwerte und Leistungsklasse.
import { normForm, FORMEN, MESSFORMEN, GRUND } from './form.js';
import { normalisiere } from './modell.js';
const klemme = (v, a, b) => v < a ? a : v > b ? b : v, zahl = (v, a, b, d) => Number.isFinite(+v) && v !== null && v !== '' ? klemme(+v, a, b) : d, ganz = (v, a, b, d) => Math.round(zahl(v, a, b, d));

/** Motoren, ab Werk alle ohne Lader. nm: Drehmoment des Saugmotors an den Stützstellen u (1/min), T: was ein Sport-Turbo an ihm bringt [Ladedruck in bar, Trägheit in s, volle Ladung ab Drehzahl], die anderen Lader rechnen davon aus. ton: Klangbank in ton/klang.wav, zug: wie stark Tuning wirkt (große Motoren weniger), bild: Modell in motorbilder.js (sonst zeichnet motor3d.js) */
export const MOTOREN = [
  { id: 'r4a', name: '1.3 Vergaser', bau: 'R4', zyl: 4, preis: 0, kg: 0, umax: 6300, leer: 850, im: .11, reib: 34, u: [1000, 2500, 3800, 5000, 6300], nm: [82, 104, 112, 103, 76], T: [.60, .40, 2900], ton: 'alt', info: 'Der Anfang. Hängt brav am Gas und verzeiht viel.' },
  { id: 'r4b', name: '1.6 Doppelnocker', bau: 'R4', zyl: 4, preis: 1400, kg: 12, umax: 8000, leer: 950, im: .095, reib: 38, u: [1000, 3000, 5000, 6500, 8000], nm: [98, 132, 152, 158, 128], T: [.70, .50, 3900], ton: 'r4h', bild: 'eng_i4_na_itb', info: 'Drehfreudiger Sauger. Kommt sofort, will aber Drehzahl.' },
  { id: 'r3t', name: '1.2 Dreizylinder', bau: 'R3', zyl: 3, preis: 600, kg: 2, umax: 6800, leer: 950, im: .09, reib: 30, u: [1000, 2500, 4000, 5300, 6800], nm: [95, 121, 116, 102, 73], T: [.85, .34, 3000], ton: 'r4', bild: 'eng_i3_turbo', info: 'Winzig und leicht. Mit einem kleinen Turbo wird er richtig munter.' },
  { id: 'r4t', name: '2.0 Vierzylinder', bau: 'R4', zyl: 4, preis: 1900, kg: 38, umax: 7200, leer: 950, im: .14, reib: 46, u: [1000, 2500, 4000, 5500, 7200], nm: [120, 152, 170, 168, 130], T: [.85, .55, 3400], ton: 'r4', bild: 'eng_i4_turbo', info: 'Der klassische Rallyemotor. Robuster Block, wie gemacht für einen Turbo.' },
  { id: 'b4t', name: '2.0 Boxer', bau: 'B4', zyl: 4, preis: 2400, kg: 30, umax: 7000, leer: 800, im: .13, reib: 46, u: [1000, 2500, 4000, 5500, 7000], nm: [126, 160, 174, 166, 128], T: [.85, .62, 3200], ton: 'b4', schwer: -.02, bild: 'eng_b4_turbo', info: 'Liegt flach und tief, ruhigeres Auto in der Kurve. Typisches Blubbern.' },
  { id: 'v6', name: '3.0 V6', bau: 'V6', zyl: 6, preis: 5200, kg: 62, umax: 7300, leer: 850, im: .17, reib: 60, u: [1000, 2500, 4000, 5500, 7300], nm: [205, 255, 288, 292, 232], T: [.70, .60, 3300], ton: 'r6', info: 'Gleichmäßiger Druck in jeder Lage. Etwas schwer auf der Vorderachse.' },
  { id: 'r5t', name: '2.1 Fünfzylinder', bau: 'R5', zyl: 5, preis: 4600, kg: 56, umax: 7600, leer: 950, im: .16, reib: 54, u: [1000, 2500, 4000, 5500, 7600], nm: [132, 172, 198, 206, 172], T: [1.15, .95, 4100], ton: 'r6', bild: 'eng_i5_turbo', info: 'Heiserer Klang, verträgt sehr viel Ladedruck. Mit Turbo eine Legende.' },
  { id: 'v8', name: '4.9 V8', bau: 'V8', zyl: 8, preis: 8600, kg: 118, umax: 6600, leer: 700, im: .27, reib: 86, u: [1000, 2500, 4000, 5200, 6600], nm: [390, 455, 482, 452, 345], T: [.55, .60, 2800], ton: 'v8', bild: 'eng_v8_na_itb', info: 'Drehmoment in jeder Lage. Reifen, bitte festhalten.' },
  { id: 'r6s', name: '3.2 Reihensechser', bau: 'R6', zyl: 6, preis: 9800, kg: 82, umax: 8400, leer: 950, im: .19, reib: 62, u: [1000, 2500, 4000, 6600, 8400], nm: [195, 286, 346, 341, 282], T: [.80, .75, 3700], ton: 'r6', bild: 'eng_i6_na_itb', zug: .5, info: 'Sechs offene Trichter. Seidig unten, eine Säge oben, am liebsten auf Asphalt.' },
  { id: 'v6t', name: '3.0 V6 Vierventiler', bau: 'V6', zyl: 6, preis: 8200, kg: 90, umax: 7600, leer: 950, im: .18, reib: 62, u: [1000, 2500, 4000, 5900, 7600], nm: [225, 291, 270, 254, 199], T: [1.2, .60, 3400], ton: 'r6', bild: 'eng_v6_tt', zug: .6, info: 'Kompakter Rennblock. Gebaut, um zwei Lader zu tragen.' },
  { id: 'v10', name: '5.2 V10', bau: 'V10', zyl: 10, preis: 27000, kg: 132, umax: 9000, leer: 1150, im: .26, reib: 84, u: [1000, 2500, 4000, 7000, 9000], nm: [310, 450, 520, 576, 495], T: [.50, .70, 4300], ton: 'r6', bild: 'eng_v10_na', zug: .46, info: 'Dreht bis 9.000 und hängt messerscharf am Gas. Für lange Asphaltstücke.' },
  { id: 'v12', name: '6.0 V12', bau: 'V12', zyl: 12, preis: 39000, kg: 162, umax: 9300, leer: 1200, im: .31, reib: 96, u: [1000, 2500, 4000, 7300, 9300], nm: [355, 510, 595, 659, 572], T: [.45, .70, 4300], ton: 'r6', bild: 'eng_v12_na_itb', zug: .4, info: 'Das Ende der Liste. Schwer auf der Vorderachse, gewaltig überall sonst.' },
];
/** Ausbaustufen, gelten für jeden Motor */
export const STUFEN = [
  { name: 'Serie', mal: 1, dreh: 0, preis: 0, info: 'Wie vom Band.' },
  { name: 'Stufe 1', mal: 1.13, dreh: 150, preis: .35, info: 'Offener Luftfilter, Fächerkrümmer, roter Ventildeckel.' },
  { name: 'Stufe 2', mal: 1.29, dreh: 350, preis: .7, info: 'Scharfe Nockenwelle, Einzeldrosseln, größere Ventile.' },
  { name: 'Stufe 3', mal: 1.5, dreh: 600, preis: 1.3, info: 'Rennmotor: geschmiedet, offene Trichter, Domstrebe.' },
];
/** Lader für jeden Motor. bar, traege: mal den Werten des Motors (T), ab: Zuschlag zur Drehzahl. riemen: hängt am Motor, kein Turboloch, kostet dafür immer etwas Kraft */
export const LADER = [
  { id: 'ohne', name: 'Ohne Lader', preis: 0, bar: 0, traege: 0, ab: 0, kg: 0, info: 'Wie ab Werk: hängt sofort am Gas.' },
  { id: 'klein', name: 'Kleiner Turbo', preis: 1100, bar: .60, traege: .55, ab: -700, kg: 8, info: 'Früh da, kaum Turboloch, oben geht ihm die Luft aus.' },
  { id: 'kompressor', name: 'Kompressor', preis: 2100, bar: .62, traege: 0, ab: 0, kg: 18, riemen: .05, info: 'Vom Motor angetrieben. Druck ab Leerlauf, ganz ohne Turboloch.' },
  { id: 'sport', name: 'Sport-Turbo', preis: 2700, bar: 1, traege: 1, ab: 0, kg: 12, info: 'Der Allrounder. Kurz warten, dann schiebt er kräftig.' },
  { id: 'gross', name: 'Großer Turbo', preis: 5600, bar: 1.4, traege: 1.5, ab: 750, kg: 17, info: 'Langes Turboloch, dann kommt alles auf einmal.' },
  { id: 'bi', name: 'Biturbo', preis: 7400, bar: 1.28, traege: .62, ab: -100, kg: 24, info: 'Zwei Lader teilen sich die Arbeit: viel Druck, wenig Loch.' },
];
export const AUSPUFF = [
  { id: 'serie', name: 'Serie', preis: 0, mal: 1, traege: 1, kg: 0, info: 'Leise und schwer.' }, { id: 'sport', name: 'Sportauspuff', preis: 650, mal: 1.03, traege: .92, kg: -5, info: 'Freier Durchgang, etwas mehr Leistung.' },
  { id: 'renn', name: 'Rennanlage', preis: 1900, mal: 1.06, traege: .84, kg: -11, info: 'Offen bis hinten, leicht.' }, { id: 'antilag', name: 'Rallye mit Anti-Lag', preis: 3400, mal: 1.05, traege: .45, halt: 1, kg: -8, info: 'Zündet im Auspuff nach und hält den Turbo auf Drehzahl. Nur mit Turbo sinnvoll.' },
];
export const SCHWUNG = [
  { id: 'schwer', name: 'Schweres Schwungrad', preis: 300, im: 1.45, dreh: 0, kg: 4, info: 'Der Motor dreht ruhig hoch und hält im Drift seine Drehzahl.' }, { id: 'serie', name: 'Serie', preis: 0, im: 1, dreh: 0, kg: 0, info: 'Ausgewogen.' }, { id: 'leicht', name: 'Leichtes Schwungrad', preis: 900, im: .66, dreh: 150, kg: -4, info: 'Giftig am Gas, 150 Umdrehungen mehr.' },
];
/** Fahrwerke. hub: Höhe gegenüber Serie in m, weg: Federweg dazu, hz: Härte dazu, dk: Dämpfung dazu, stab: Stabilisatoren mal, rad: Radgröße mal, w: Haftung mal je Belag, bild: so sieht das Federbein aus */
export const FEDERN = [
  { id: 'renn', name: 'Rennfahrwerk', preis: 2600, hub: -.070, weg: -.055, hz: 1.05, dk: .20, stab: 1.6, rad: 1, kg: -4, w: { asphalt: 1.05, schotter: .94, matsch: .88, sand: .90, rasen: .90, schnee: .94 }, info: 'Ganz tief und bretthart. Nur für glatten Asphalt.' },
  { id: 'strasse', name: 'Sportfahrwerk', preis: 800, hub: -.038, weg: -.025, hz: .5, dk: .10, stab: 1.25, rad: 1, kg: 0, w: { asphalt: 1.025, schotter: .98, matsch: .95, sand: .96, rasen: .96, schnee: .98 }, info: 'Tiefer und straffer, noch alltagstauglich.' },
  { id: 'drift', name: 'Driftfahrwerk', preis: 1700, hub: -.050, weg: -.035, hz: .7, dk: .12, stab: 1.4, rad: 1, kg: 0, w: { asphalt: 1.0, schotter: .97, matsch: .92, sand: .94, rasen: .94, schnee: .97 }, info: 'Tief, vorn weich, hinten straff. Kippt sauber von einer Seite auf die andere.' },
  { id: 'serie', name: 'Serienfahrwerk', preis: 0, hub: 0, weg: 0, hz: 0, dk: 0, stab: 1, rad: 1, kg: 0, w: {}, info: 'Kann alles ein bisschen.' },
  { id: 'rallye', name: 'Rallyefahrwerk', preis: 2200, hub: .035, weg: .055, hz: .10, dk: .17, stab: .9, rad: 1, kg: 6, w: { schotter: 1.03, asphalt: .99, matsch: 1.02, sand: 1.02, rasen: 1.03, schnee: 1.02 }, info: 'Langer Federweg mit Ausgleichsbehälter. Schluckt Kuppen und Löcher.' },
  { id: 'offroad', name: 'Offroad-Fahrwerk', preis: 2000, hub: .105, weg: .10, hz: -.12, dk: .10, stab: .6, rad: 1.07, kg: 24, w: { schotter: 1.0, asphalt: .94, matsch: 1.10, sand: 1.10, rasen: 1.07, schnee: 1.05 }, info: 'Zehn Zentimeter höher, größere Räder, weiche Federn.' },
  { id: 'raid', name: 'Extrem-Offroad', preis: 4600, hub: .20, weg: .16, hz: -.20, dk: .16, stab: .4, rad: 1.16, kg: 52, w: { schotter: .98, asphalt: .87, matsch: 1.18, sand: 1.18, rasen: 1.12, schnee: 1.09 }, info: 'Zwanzig Zentimeter höher, Doppeldämpfer an jedem Rad, riesige Räder. Klettert über alles.' },
];
/** Lenkungen. max: größter Einschlag im Bogenmaß, tempo: wie schnell das Lenkrad läuft */
export const LENKUNGEN = [
  { id: 'serie', name: 'Serienlenkung', preis: 0, max: .72, tempo: 1, info: 'Ruhig und verzeihend, das Auto läuft gut geradeaus.' }, { id: 'direkt', name: 'Direkte Lenkung', preis: 700, max: .76, tempo: 1.28, info: 'Weniger Weg am Lenkrad, reagiert schneller.' },
  { id: 'drift', name: 'Driftlenkung', preis: 1600, max: 1.0, tempo: 1.45, info: 'Fast 60 Grad Einschlag. Schaltet die eigene Driftphysik ein: sehr viel Winkel, auch auf Asphalt, und das Gas bestimmt den Bogen.' },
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
export const TECHNIK = { lader: ['Lader', LADER], auspuff: ['Auspuff', AUSPUFF], schwung: ['Schwungrad', SCHWUNG], feder: ['Fahrwerk', FEDERN], lenkung: ['Lenkung', LENKUNGEN], reifen: ['Reifen', REIFEN], bremse: ['Bremsen', BREMSEN], getriebe: ['Getriebe', GETRIEBE], antrieb: ['Antrieb', ANTRIEB], fluegel: ['Heckflügel', FLUEGEL], licht: ['Licht', LICHT] };
export const OPTIK = {
  muster: ['Muster', [[0, 'Uni'], [1, 'Keil'], [2, 'Zweiton'], [3, 'Blöcke'], [4, 'Balken'], [5, 'Rennstreifen'], [6, 'Welle'], [7, 'Doppelstreifen'], [8, 'Schrägband'], [9, 'Safari'], [10, 'Pfeil'], [11, 'Schwung'], [12, 'Splitter'], [13, 'Stufen'], [14, 'Eisband'], [15, 'Kante'], [16, 'Blitz'], [17, 'Schrägen'], [18, 'Fuchs'], [19, 'Scherben'], [20, 'Steinschlag'], [21, 'Kristall'], [22, 'Schwinge'], [23, 'Krallen'], [24, 'Polarlicht'], [25, 'Haken'], [26, 'Windfahnen'], [27, 'Blöcke quer'], [28, 'Ringe']]],
  felge: ['Felgen', [[0, 'Stern'], [1, 'Acht Speichen'], [2, 'Scheibe'], [3, 'Langloch'], [4, 'Gitter'], [5, 'Rallye'], [6, 'Lochscheibe']]],
};
/** Anbauteile, nur fürs Aussehen und ohne Preis. Reihenfolge der Werte nicht ändern, sie stehen in den Spielständen */
export const BAU = {
  vorbau: ['Front', ['Ohne', 'Splitter', 'Rammschutz', 'Splitter und Flügelchen']], backen: ['Kotflügel', ['Glatt', 'Genietet', 'Genietet, schwarz', 'Extra breit']], leisten: ['Schweller', ['Ohne', 'Seitenleisten', 'Trittrohr']],
  einlass: ['Luftschächte', ['Ohne', 'Mit']], lamellen: ['Heckscheibe', ['Frei', 'Lamellen']], diffusor: ['Diffusor', ['Ohne', 'Mit']], traeger: ['Dachträger', ['Ohne', 'Mit Ersatzrad']], schnorchel: ['Schnorchel', ['Ohne', 'Mit']],
  fluegelfarbe: ['Farbe des Flügels', ['Lack', 'Schwarz']], spiegel: ['Spiegel', ['Lack', 'Schwarz']], lappen: ['Schmutzfänger', ['Ohne', 'Rot', 'Gelb', 'Schwarz']], oese: ['Abschleppösen', ['Ohne', 'Rot', 'Schwarz', 'Gelb']], zahl: ['Startnummer', ['Auf hellem Feld', 'Direkt auf dem Lack']],
  rohr: ['Endrohre', ['Serie', 'Doppelrohr in der Mitte', 'Seitlich vor dem Hinterrad', 'Ein dickes Rohr']], winde: ['Seilwinde', ['Ohne', 'Mit']], bleche: ['Sandbleche', ['Ohne', 'An den Seiten']], kanister: ['Am Heck', ['Frei', 'Kanister', 'Ersatzrad und Kanister']],
};
/** Umbau-Pakete: ein Tipp macht aus jedem Auto etwas anderes. s: Technik, bau: Anbauteile, alles nicht Genannte aus GRUNDBAU */
const GRUNDBAU = { vorbau: 0, backen: 0, leisten: 0, einlass: 0, lamellen: 0, diffusor: 0, traeger: 0, schnorchel: 0, lappen: 0, rohr: 0, winde: 0, bleche: 0, kanister: 0 };
export const PAKETE = [
  { id: 'offroad', name: 'Offroader', info: 'Zwanzig Zentimeter höher, große Stollenreifen, Allrad, Winde, Rammschutz und Sandbleche.', s: { feder: 'raid', reifen: 'stollen', antrieb: 'allrad', getriebe: 'kurz', licht: 2, fluegel: 0, lenkung: 'serie' }, fw: { haerte: .35, daempf: .5, hoehe: .8, stabi: .3 }, bau: { vorbau: 2, backen: 2, leisten: 2, traeger: 1, schnorchel: 1, lappen: 3, winde: 1, bleche: 1, kanister: 2 } },
  { id: 'rallye', name: 'Rallyeauto', info: 'Langer Federweg, Schotterreifen, direkte Lenkung, Zusatzlampen und Schmutzfänger.', s: { feder: 'rallye', reifen: 'schotter2', getriebe: 'normal', bremse: 1, licht: 1, fluegel: 2, lenkung: 'direkt' }, fw: { haerte: .4, daempf: .55, hoehe: .55, stabi: .5 }, bau: { vorbau: 1, backen: 1, leisten: 1, lappen: 1, rohr: 3 } },
  { id: 'strasse', name: 'Rennwagen', info: 'Tief und bretthart, Slicks, Rennbremse, Splitter, Diffusor und großer Flügel.', s: { feder: 'renn', reifen: 'asphalt2', bremse: 2, licht: 0, fluegel: 3, getriebe: 'normal', lenkung: 'direkt' }, fw: { haerte: .75, daempf: .7, hoehe: .2, stabi: .8 }, bau: { vorbau: 3, backen: 3, leisten: 1, diffusor: 1, rohr: 1 } },
  { id: 'drift', name: 'Driftauto', info: 'Heckantrieb, Driftlenkung mit eigener Driftphysik, tiefes Fahrwerk und breite Kotflügel.', s: { feder: 'drift', lenkung: 'drift', antrieb: 'heck', reifen: 'asphalt1', bremse: 1, licht: 0, fluegel: 2 }, fw: { haerte: .5, daempf: .55, hoehe: .4, stabi: .6 }, bau: { vorbau: 1, backen: 3, leisten: 1, diffusor: 1, rohr: 3 } },
];
/** Beschreibung eines Autos mit angewandtem Paket */
export const mitPaket = (s, id) => { const P = PAKETE.find(q => q.id === id); return normiere({ ...structuredClone(s), ...P.s, fahrwerk: { ...P.fw }, bau: { ...s.bau, ...GRUNDBAU, ...P.bau } }); };
export const LACKE = ['#f2ead8', '#c8452b', '#eaa23a', '#2f6f7d', '#1f3a4d', '#5f7f3a', '#8d3f63', '#d97fa0', '#24262b', '#7fb3b5', '#6a4a35', '#e8d24a', '#3c5fa8', '#d9d9d6', '#7a1f24', '#b7c77a'];

/** Käufliche Autos nach Geminis Bildern und Fahrzeugdatei. Das erste ist der Einstieg. bau: Anbauteile ab Werk */
export const MODELLE = [
  { id: 'jungfuchs', name: 'Jungfuchs', preis: 0, kg: 930, motor: 'r3t', antrieb: 'front', bremse: 0, licht: 0, fluegel: 1, cw: .34, gaenge: 5, farben: ['#eef0f2', '#23262b', '#e8662e'], muster: 18, felge: 5, felgenfarbe: '#eceff1', bau: { backen: 2, lappen: 3, spiegel: 1, oese: 1, zahl: 1 }, cockpit: 0, info: 'Fünf Türen, Vorderradantrieb, gutmütig. Verzeiht fast alles.' },
  { id: 'nachtfalke', name: 'Nachtfalke', preis: 2600, kg: 940, motor: 'r4b', antrieb: 'heck', bremse: 0, licht: 1, fluegel: 1, cw: .38, gaenge: 5, farben: ['#1b2a3d', '#f0b429', '#b9b8ae'], muster: 22, felge: 0, felgenfarbe: '#e8e6de', bau: { backen: 1, lamellen: 1, diffusor: 1, lappen: 2, oese: 3, zahl: 1 }, cockpit: 4, info: 'Coupé mit willigem Heck und vier großen Lampen. Der Lehrer für lange Drifts.' },
  { id: 'wuestenluchs', name: 'Wüstenluchs', preis: 4600, kg: 1150, motor: 'r4t', antrieb: 'allrad', bremse: 1, licht: 2, fluegel: 1, cw: .42, gaenge: 5, farben: ['#cfb088', '#ee7420', '#f6ecd6'], muster: 23, felge: 6, felgenfarbe: '#efe6d2', reifen: 'stollen', feder: 'offroad', hoehe: .55, bau: { vorbau: 2, backen: 2, leisten: 2, traeger: 1, schnorchel: 1, spiegel: 1, lappen: 1, zahl: 1 }, cockpit: 1, info: 'Hochgelegt, mit Rammschutz, Schnorchel und Ersatzrad. Unbeirrbar in Sand und Matsch.' },
  { id: 'schotterstern', name: 'Schotterstern', preis: 6400, kg: 1130, motor: 'b4t', antrieb: 'allrad', bremse: 1, licht: 0, fluegel: 2, cw: .37, gaenge: 5, farben: ['#1c56b5', '#22252a', '#e9d132'], muster: 20, felge: 5, felgenfarbe: '#bfa043', bau: { vorbau: 1, leisten: 1, lappen: 3, oese: 1, zahl: 1 }, cockpit: 2, info: 'Tiefer Boxer, Allrad, Stufenheck. Ruhig auf Schotter und Schnee.' },
  { id: 'boxerfeile', name: 'Boxerfeile Safari', preis: 12800, kg: 1090, motor: 'r6s', antrieb: 'heck', bremse: 1, licht: 1, fluegel: 1, cw: .35, gaenge: 5, farben: ['#eceef1', '#d62d27', '#2d78bc'], muster: 19, felge: 0, felgenfarbe: '#e9ecef', feder: 'rallye', bau: { backen: 1, lappen: 3, oese: 1 }, cockpit: 0, info: 'Hochgelegt, kurz, viel Druck auf der Hinterachse. Lastwechsel verzeiht es nicht.' },
  { id: 'keilblitz', name: 'Keilblitz', preis: 11800, kg: 880, motor: 'r5t', antrieb: 'heck', bremse: 2, licht: 1, fluegel: 2, cw: .36, gaenge: 5, farben: ['#e9ecef', '#1d3254', '#d6342f'], muster: 17, felge: 6, felgenfarbe: '#8a8d92', bau: { einlass: 1, lamellen: 1, lappen: 3, oese: 1, spiegel: 1, zahl: 1 }, cockpit: 1, info: 'Flacher Keil unter 900 Kilo. Auf Asphalt eine Waffe, im Regen eine Prüfung.' },
  { id: 'nordlicht', name: 'Nordlicht', preis: 13400, kg: 960, motor: 'r5t', antrieb: 'allrad', bremse: 2, licht: 0, fluegel: 3, cw: .40, gaenge: 5, farben: ['#f3ead6', '#d8302a', '#2c5aa8'], muster: 24, felge: 2, felgenfarbe: '#efe7d6', bau: { vorbau: 3, leisten: 1, einlass: 1, lappen: 1, oese: 1, zahl: 1 }, cockpit: 1, info: 'Kurz, breit, brutal. Der Gipfel der alten Zeit.' },
  { id: 'eisblitz', name: 'Eisblitz', preis: 15800, kg: 1040, motor: 'r5t', antrieb: 'allrad', bremse: 2, licht: 0, fluegel: 3, cw: .40, gaenge: 5, farben: ['#a8c1da', '#1e3160', '#df3f38'], muster: 21, felge: 5, felgenfarbe: '#d92626', bau: { vorbau: 3, leisten: 1, diffusor: 1, fluegelfarbe: 1, lappen: 3, oese: 1, spiegel: 1, zahl: 1 }, cockpit: 3, info: 'Breite Backen, viel Flügel, beißt sich in jede Kurve.' },
  { id: 'hakenschlag', name: 'Hakenschlag', preis: 3900, kg: 920, motor: 'r4b', antrieb: 'heck', bremse: 0, licht: 0, fluegel: 1, cw: .37, gaenge: 5, farben: ['#f1efe8', '#1f2226', '#d9372c'], muster: 25, felge: 1, felgenfarbe: '#e9e6dc', reifen: 'asphalt1', feder: 'drift', lenkung: 'drift', bau: { diffusor: 0, spiegel: 1, oese: 1, zahl: 1, rohr: 3 }, cockpit: 1, drift: 1, info: 'Leichtes Coupé der Achtziger mit Heckantrieb. Wenig Leistung, viel Winkel: die Fahrschule für Driften.' },
  { id: 'seitenwind', name: 'Seitenwind', preis: 8800, kg: 1090, motor: 'r5t', antrieb: 'heck', bremse: 1, licht: 0, fluegel: 2, cw: .35, gaenge: 5, farben: ['#5b3fa3', '#17181c', '#f0c23a'], muster: 26, felge: 0, felgenfarbe: '#d9b04a', reifen: 'asphalt1', feder: 'drift', lenkung: 'drift', bau: { backen: 1, vorbau: 1, leisten: 1, diffusor: 1, spiegel: 1, oese: 1, zahl: 1, rohr: 3 }, cockpit: 2, drift: 1, info: 'Schlankes Coupé der Neunziger, perfekt ausgewogen. Lässt sich aus jedem Winkel wieder einfangen.' },
  { id: 'querkopf', name: 'Querkopf', preis: 13900, kg: 1270, motor: 'r6s', antrieb: 'heck', bremse: 1, licht: 0, fluegel: 1, cw: .35, gaenge: 5, farben: ['#e8ebee', '#23262b', '#c9372c'], muster: 27, felge: 3, felgenfarbe: '#2b2e33', reifen: 'asphalt1', feder: 'drift', lenkung: 'drift', bau: { backen: 3, vorbau: 1, leisten: 1, diffusor: 1, spiegel: 1, oese: 1, zahl: 1, rohr: 1 }, cockpit: 0, drift: 1, info: 'Große Limousine mit langem Radstand. Schwenkt ruhig aus und zieht endlose Bögen.' },
  { id: 'kreisel', name: 'Kreisel V8', preis: 18600, kg: 1230, motor: 'v8', antrieb: 'heck', bremse: 2, licht: 0, fluegel: 3, cw: .37, gaenge: 5, farben: ['#e6641f', '#1b1c20', '#f3ead6'], muster: 28, felge: 4, felgenfarbe: '#33363b', reifen: 'asphalt1', feder: 'drift', lenkung: 'drift', bau: { backen: 3, vorbau: 3, leisten: 1, diffusor: 1, fluegelfarbe: 1, spiegel: 1, oese: 1, zahl: 0, rohr: 2 }, cockpit: 3, drift: 1, info: 'Lange Haube, kurzes Heck, Drehmoment ohne Ende. Qualmt in jedem Gang.' },
  { id: 'blitz', name: 'Blitz Rally1', preis: 21500, kg: 1040, motor: 'v6t', antrieb: 'allrad', bremse: 2, licht: 0, fluegel: 3, cw: .39, gaenge: 5, farben: ['#1c6fd1', '#f2c529', '#d92626'], muster: 16, felge: 5, felgenfarbe: '#eceef0', bau: { vorbau: 3, leisten: 1, einlass: 1, diffusor: 1, fluegelfarbe: 1, lappen: 3, oese: 1, zahl: 1 }, cockpit: 3, info: 'Das Neueste, was der Wald gesehen hat. Klebt auf jedem Belag.' },
];
/** Unsichtbar: Mit diesen Wagen sind die Medaillenzeiten gerechnet. Nicht ändern, sonst müssen alle Zeiten neu */
export const MESSWAGEN = [
  { id: 'mess_c', name: 'Messwagen C', kg: 830, motor: 'r4a', antrieb: 'heck', bremse: 0, licht: 0, fluegel: 0, cw: .40, gaenge: 4 }, { id: 'mess_b', name: 'Messwagen B', kg: 1190, motor: 'r4t', lader: 'sport', antrieb: 'allrad', bremse: 1, licht: 0, fluegel: 0, cw: .39, gaenge: 5 }, { id: 'mess_a', name: 'Messwagen A', kg: 1080, motor: 'r4t', lader: 'sport', antrieb: 'allrad', bremse: 1, licht: 1, fluegel: 2, cw: .37, gaenge: 5 }, { id: 'mess_s', name: 'Messwagen S', kg: 960, motor: 'r5t', lader: 'sport', antrieb: 'allrad', bremse: 2, licht: 1, fluegel: 3, cw: .40, gaenge: 5 },
].map(m => ({ preis: 0, farben: ['#7fb3b5', '#f2ead8', '#1f3a4d'], muster: 2, felge: 0, info: '', ...m }));
/** Autos aus v0.1 bis v0.3 → ihr Nachfolger. Wer eins besaß, fährt mit dem neuen weiter */
export const NACHFOLGER = { kiesel: 'jungfuchs', falke: 'nachtfalke', dachs: 'wuestenluchs', varg: 'schotterstern', bison: 'boxerfeile', komet: 'nordlicht' }, ALTMOTOR = { kiesel: 'r4a', falke: 'r4b', dachs: 'r4t', varg: 'r4t', bison: 'v8', komet: 'r5t' };
/** Motoren, die bis v0.19 einen festen Turbo hatten → welcher Lader ihm entspricht */
export const ALTLADER = { r3t: 'sport', r4t: 'sport', b4t: 'sport', r5t: 'sport', v6t: 'bi' };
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
  const M = modell(o.modell), eigen = o.modell === 'eigen', r = { v: 3, modell: eigen ? 'eigen' : M.id, name: String(o.name || (eigen ? 'Eigenbau' : M.name)).replace(/[<>&"]/g, '').slice(0, 24) }; r.form = eigen ? normForm(o.form) : null; r.kg = eigen ? ganz(o.kg, 760, 1350, 950) : M.kg; const an = eigen && normAnbau(o.anbau); if (an) r.anbau = an;
  const m = o.motor && typeof o.motor === 'object' ? o.motor : {}; r.motor = { id: drin(MOTOREN, m.id, M.motor), stufe: ganz(m.stufe, 0, 3, 0) }; /* Vor v0.20 steckte der Turbo im Motor. Wer so ein Auto hat, behält ihn als eingebauten Lader */ r.lader = drin(LADER, o.lader, o.v === 2 && m.id !== undefined ? ALTLADER[r.motor.id] || 'ohne' : M.lader || 'ohne'); r.auspuff = drin(AUSPUFF, o.auspuff, 'serie'); r.schwung = drin(SCHWUNG, o.schwung, 'serie'); r.feder = drin(FEDERN, o.feder, eigen ? 'serie' : M.feder || 'serie'); r.lenkung = drin(LENKUNGEN, o.lenkung, eigen ? 'serie' : M.lenkung || 'serie'); r.reifen = drin(REIFEN, o.reifen, M.reifen || 'serie'); r.luft = zahl(o.luft, 0, 1, .5); r.profil = zahl(o.profil, 0, 1, .5); r.bremse = drin(BREMSEN, o.bremse, M.bremse); r.getriebe = drin(GETRIEBE, o.getriebe, 'normal'); r.antrieb = drin(ANTRIEB, o.antrieb, M.antrieb); r.fluegel = drin(FLUEGEL, o.fluegel, M.fluegel); r.licht = drin(LICHT, o.licht, M.licht);
  const f = o.fahrwerk && typeof o.fahrwerk === 'object' ? o.fahrwerk : {}; r.fahrwerk = { haerte: zahl(f.haerte, 0, 1, .4), daempf: zahl(f.daempf, 0, 1, .5), hoehe: zahl(f.hoehe, 0, 1, M.hoehe ?? .55), stabi: zahl(f.stabi, 0, 1, .5) };
  const l = Array.isArray(o.farben) ? o.farben : []; r.farben = [0, 1, 2].map(i => hex(l[i], M.farben[i])); r.muster = ganz(o.muster, 0, 28, M.muster); r.felge = ganz(o.felge, 0, 6, M.felge); r.felgenfarbe = hex(o.felgenfarbe, M.felgenfarbe || '#e8e2d2'); r.nr = ganz(o.nr, 1, 99, 27);
  const b = o.bau && typeof o.bau === 'object' ? o.bau : {}, Mb = eigen ? { lappen: 1 } : M.bau || {}; r.bau = {}; for (const k in BAU) { const n = ganz(b[k], 0, BAU[k][1].length - 1, Mb[k] || 0); r.bau[k] = n; } r.cockpit = ganz(o.cockpit, 0, 4, eigen ? 1 : M.cockpit || 0); return r;
}
/** Haftung je Untergrund: Reifensorte mal Einstellung. luft 0 weich bis 1 hart, profil 0 fein bis 1 grob. Beide auf .5 lassen den Reifen, wie er ist, jede andere Einstellung hilft hier und kostet dort */
const LUFT = { schotter: -.012, asphalt: .045, matsch: -.05, sand: -.08, rasen: -.03, schnee: -.05 }, PROFIL = { schotter: .035, asphalt: -.07, matsch: .09, sand: .04, rasen: .06, schnee: .07 };
export function haftung(a, sorte = a.reifen, luft = a.luft ?? .5, profil = a.profil ?? .5) { const w = REIFEN.find(q => q.id === sorte).w, fw = FEDERN.find(q => q.id === a.feder)?.w || {}, d = luft * 2 - 1, p = profil * 2 - 1, r = {}; for (const k in w) r[k] = w[k] * (fw[k] || 1) * (1 + LUFT[k] * d + PROFIL[k] * p - .014 * d * d - .014 * p * p); return r; }
/** Haftung auf einer Strecke. anteile: { schotter: .6, … } aus Strecke.anteile() */
export const haftungAuf = (h, anteile) => Object.entries(anteile).reduce((s, [k, v]) => s + h[k] * v, 0);
/** Beste Einstellung für eine Strecke, sorten: Liste der erlaubten Reifen */
export function passend(a, anteile, sorten) { let best = null; for (const id of sorten) for (let l = 0; l <= 10; l++) for (let p = 0; p <= 10; p++) { const g = haftungAuf(haftung(a, id, l / 10, p / 10), anteile); if (!best || g > best.g + 1e-9) best = { id, luft: l / 10, profil: p / 10, g }; } return best; }
export const formVon = a => a.form || FORMEN[a.modell] || MESSFORMEN[a.modell] || GRUND;

/** Drehmomentkurve des Saugmotors */
export function saug(m, u) { const U = m.u, N = m.nm; if (u <= U[0]) return N[0] * Math.max(.4, u / U[0]); for (let i = 1; i < U.length; i++) if (u < U[i]) { const t = (u - U[i - 1]) / (U[i] - U[i - 1]), s = t * t * (3 - 2 * t); return N[i - 1] + (N[i] - N[i - 1]) * (t * .5 + s * .5); } return N[N.length - 1] * Math.max(0, 1 - (u - U[U.length - 1]) / 900); }
/** Motor mit Ausbaustufe als Fahrwerte */
export function motorwerte(a) { const m = motor(a.motor.id), S = STUFEN[a.motor.stufe], s = { ...S, mal: 1 + (S.mal - 1) * (m.zug ?? 1) }, LA = LADER.find(q => q.id === a.lader) || LADER[0], AU = AUSPUFF.find(q => q.id === a.auspuff) || AUSPUFF[0], SW = SCHWUNG.find(q => q.id === a.schwung) || SCHWUNG[1], T = m.T || [.7, .6, 3300], lad = LA.bar ? T[0] * LA.bar * (1 + (s.mal - 1) * 1.15) : 0, mal = (lad ? 1 + (s.mal - 1) * .42 : s.mal) * AU.mal * (1 - (LA.riemen || 0)), dreh = s.dreh + SW.dreh, f = (m.umax + dreh) / m.umax; return { ...m, umax: m.umax + dreh, im: m.im * SW.im, lader: LA.id, auspuff: AU.id, halt: lad && AU.halt && !LA.riemen ? 1 : 0, u: m.u.map((u, i) => i < 2 ? u : u * f), nm: m.nm.map(n => n * mal), turbo: lad, traege: LA.riemen ? .05 : T[1] * LA.traege * AU.traege * (1 + a.motor.stufe * .14), ab: LA.riemen ? 1900 : T[2] + LA.ab + a.motor.stufe * 130, kg: m.kg + a.motor.stufe * 4 + LA.kg + AU.kg + SW.kg, stufe: a.motor.stufe }; }
export function leistung(m) { let ps = 0, nm = 0; for (let u = 1500; u <= m.umax; u += 100) { const M = saug(m, u) * (1 + (m.turbo ? m.turbo * .84 * klemme((u - 1600) / (m.ab - 1600), 0, 1) : 0)); nm = Math.max(nm, M); ps = Math.max(ps, M * u / 7024); } return { ps: Math.round(ps), nm: Math.round(nm) }; }

/** Aus der Beschreibung werden Fahrwerte für physik.js */
export function werte(a) {
  const F = formVon(a), M = a.modell === 'eigen' ? { cw: .40, gaenge: 5 } : modell(a.modell), m = motorwerte(a), an = ANTRIEB.find(q => q.id === a.antrieb), fl = FLUEGEL[a.fluegel], K = FEDERN.find(q => q.id === a.feder) || FEDERN[3], LE = LENKUNGEN.find(q => q.id === a.lenkung) || LENKUNGEN[0], radR = F.r * K.rad, g = GETRIEBE.find(q => q.id === a.getriebe), re = REIFEN.find(q => q.id === a.reifen), w = a.fahrwerk, masse = a.kg + m.kg + an.kg + K.kg + 75, wb = F.wb, viert = masse * 9.81 / 4;
  const hz = 1.45 + w.haerte * 1.35 + K.hz, feder = (hz * 6.2832) ** 2 * masse / 4, dk = 2 * Math.sqrt(feder * masse / 4) * (.30 + w.daempf * .42 + K.dk), spitze = m.umax / 9.549; const vmax = 34 + Math.min(26, leistung(m).ps / masse * 88), gn = M.gaenge || 5, letzte = spitze * radR / vmax / 4, kraft = m.nm[2] * (1 + (m.turbo || 0) * .84) * .9 * 4 / radR, halt = masse * 9.81 * (an.v === 1 ? .57 : an.v === 0 ? .56 : 1), // erster Gang nur so kurz, dass die Räder die Kraft auch auf den Boden bringen
    erste = Math.max(letzte * 2.1, Math.min(letzte * (gn === 4 ? 2.75 : 2.9) * (m.nm[2] > 350 ? .82 : 1), 1.3 * halt / kraft)), stufen = Array.from({ length: gn }, (_, i) => erste * Math.pow(letzte / erste, Math.pow(i / (gn - 1), .86)));
  return { masse, Ix: masse * 1.45, Iy: masse * (.92 + wb * .27), Iz: masse * .44, radR, spur: F.b - .065, vorn: wb / 2 - (an.v === 1 ? .10 : an.v === 0 ? -.03 : .03) + (m.kg > 90 ? -.05 : 0), hinten: -(wb / 2) - (an.v === 1 ? .10 : an.v === 0 ? -.03 : .03) + (m.kg > 90 ? -.05 : 0),
    weg: .19 + w.hoehe * .10 + K.weg, hoehe: .40 + (w.hoehe - .5) * .09 + (m.schwer || 0) + K.hub, hub: K.hub, feder, daempfEin: dk * .82, daempfAus: dk * 1.18, stabiV: (3500 + w.stabi * 9000) * K.stab, stabiH: (5500 + w.stabi * 14000) * K.stab, radI: 1.05, statisch: viert / feder,
    motor: m, gaenge: stufen.map(s => s * g.m), achse: 4, rueck: erste * 1.05, schaltzeit: g.schalt, vornAnteil: an.v, lenkmax: LE.max, lenktempo: LE.tempo, lenkung: LE.id, sperre: an.v === .36 ? 46 : 58, kupplung: 1, bremse: BREMSEN[a.bremse].w * (masse / 1050), bremsVorn: .60, bremsGriff: [.90, .96, 1][a.bremse] ?? .90, hand: 3400, luft: .5 * 1.2 * (M.cw + fl.cw) * (F.b * 2 * F.dachV[1] * .82), abV: fl.ab * .25 + .05, abH: fl.ab, grip: haftung(a), grip0: re.w, licht: LICHT[a.licht], halbB: F.b + .01, halbL: (F.nase[0] - F.heck[0]) / 2, mitteZ: (F.nase[0] + F.heck[0]) / 2 };
}
/** Leistungsklasse C bis S mit Punktzahl. Luftdruck und Profil zählen nicht, sonst rutschte ein Auto beim Abstimmen in eine andere Klasse */
export const GRENZEN = { C: [0, 149], B: [150, 234], A: [235, 329], S: [330, 1e9] }, klasseVon = p => p < 150 ? 'C' : p < 235 ? 'B' : p < 330 ? 'A' : 'S';
export function punkteAus({ ps, masse, grip0, antrieb, abH, bremse }) { const g = (grip0.schotter + grip0.asphalt + Math.max(grip0.matsch, grip0.sand, grip0.schnee)) / 3, an = antrieb === 'allrad' ? 1.10 : antrieb === 'heck' ? 1 : .97; return Math.round(ps / masse * 1000 * (1 + (g - .95) * 1.4) * an * (1 + abH * .07) * (1 + bremse * .015)); }
export function klasse(a) { const P = werte(a), l = leistung(P.motor), punkte = punkteAus({ ps: l.ps, masse: P.masse, grip0: P.grip0, antrieb: a.antrieb, abH: P.abH, bremse: a.bremse }); return { punkte, k: klasseVon(punkte), ps: l.ps, nm: l.nm, kg: Math.round(P.masse - 75) }; }
export const KLASSENFARBE = { C: '#8fce8f', B: '#7fc4c0', A: '#f2b84b', S: '#ff7a3c' };
