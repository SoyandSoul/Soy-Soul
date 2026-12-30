// Fahrgefühl: alle Werte, die bestimmen, wie sich ein Auto lenkt und driftet. physik.js rechnet damit, das Fahrlabor (labor.js) verstellt sie live.
// Ohne Bild, läuft auch in node. Neue Vorlagen kommen in vorlagen.json auf der Website dazu, dafür braucht es keine neue App.
const klemme = (v, a, b) => v < a ? a : v > b ? b : v;

/** Regler: n Name, g Gruppe, a/b/s Bereich und Schritt, l/r Beschriftung, e Erklärung, w Anzeige */
const P = v => Math.round(v * 100) + ' %', GR = v => Math.round(v) + '°', X = v => (+v).toFixed(1).replace('.', ',');
export const GRUPPEN = { einlenken: 'Einlenken', drift: 'Drift', kurve: 'Tempo in der Kurve', raus: 'Auslenken und Tricks', auto: 'Auto und Boden' };
export const REGLER = {
  biss: { n: 'Einlenken', g: 'einlenken', a: 1, b: 8, s: .1, l: 'träge', r: 'sofort', w: X, e: 'Wie schnell die Nase in die Kurve dreht, wenn du lenkst.' },
  gewicht: { n: 'Schwere bei Tempo', g: 'einlenken', a: 0, b: 2, s: .05, l: 'leicht', r: 'schwer', w: P, e: 'Wie viel Zeit das Lenkrad bei hohem Tempo bis zum vollen Einschlag braucht.' },
  einschlag: { n: 'Lenkweg', g: 'einlenken', a: .5, b: 1.8, s: .05, l: 'wenig', r: 'viel', w: P, e: 'Wie weit die Vorderräder einschlagen. Mehr zieht enger, zu viel schiebt über die Vorderräder.' },
  winkel: { n: 'Driftwinkel', g: 'drift', a: 8, b: 70, s: 1, l: 'gerade', r: 'quer', w: GR, e: 'So quer steht das Auto bei vollem Einschlag und Vollgas.' },
  ab: { n: 'Drift beginnt bei', g: 'drift', a: 0, b: .8, s: .02, l: 'früh', r: 'spät', w: P, e: 'Ab diesem Ausschlag am Stick geht das Auto in den Drift. Darunter fährt es sauber.' },
  gaswinkel: { n: 'Gas macht quer', g: 'drift', a: 0, b: 1, s: .05, l: 'nur Lenkung', r: 'nur mit Gas', w: P, e: 'Wie stark das Gas den Winkel bestimmt. Hoch: Ohne Gas richtet sich das Auto auf.' },
  heck: { n: 'Heck lose', g: 'drift', a: 0, b: 1, s: .05, l: 'klebt', r: 'rutscht', w: P, e: 'Wie viel Seitenhalt die Hinterräder unter Last verlieren.' },
  gegen: { n: 'Gegenlenken von selbst', g: 'drift', a: 0, b: 1.4, s: .05, l: 'gar nicht', r: 'voll', w: P, e: 'Die Vorderräder zeigen im Drift von selbst in Fahrtrichtung.' },
  halt: { n: 'Winkel halten', g: 'drift', a: 0, b: 1.6, s: .05, l: 'lose', r: 'fest', w: P, e: 'Wie fest das Auto den gewünschten Winkel hält. Niedrig fühlt sich echter an, ist aber schwerer.' },
  grenze: { n: 'Schutz vor Drehern', g: 'drift', a: 0, b: 1.5, s: .05, l: 'aus', r: 'stark', w: P, e: 'Fängt das Auto ab, wenn es weiter ausschwenkt, als du lenkst.' },
  schub: { n: 'Tempo im Drift halten', g: 'kurve', a: 0, b: 1, s: .05, l: 'bremst', r: 'hält Tempo', w: P, e: 'Wie viel vom Querrutschen nicht gebremst wird, solange du Gas gibst.' },
  zug: { n: 'Zug in die Kurve', g: 'kurve', a: 0, b: 1.2, s: .05, l: 'weit', r: 'eng', w: P, e: 'Im Drift zieht das Auto stärker zur Kurveninnenseite. Je mehr, desto engere Bögen bei gleichem Tempo.' },
  grip: { n: 'Haftung', g: 'kurve', a: .6, b: 1.5, s: .02, l: 'glatt', r: 'griffig', w: P, e: 'Haftung aller Reifen auf allen Böden.' },
  auf: { n: 'Aufrichten', g: 'raus', a: 1, b: 8, s: .1, l: 'weich', r: 'schnell', w: X, e: 'Wie schnell das Auto wieder gerade steht, wenn du die Lenkung loslässt.' },
  pendel: { n: 'Umsetzen', g: 'raus', a: 0, b: 1, s: .05, l: 'ruhig', r: 'schwungvoll', w: P, e: 'Schwung beim Wechsel von einer Kurve in die nächste.' },
  rast: { n: 'Drift rastet ein', g: 'drift', a: 0, b: 1, s: .05, l: 'stufenlos', r: 'rastet', w: P, e: 'Das Auto fährt sauber, bis du es anstellst: Gas kurz weg, Bremse oder Handbremse beim Einlenken, oder voller Einschlag mit Vollgas. Dann bleibt es quer, bis du die Lenkung loslässt oder vom Gas gehst.' },
  gaszug: { n: 'Gas zieht enger', g: 'kurve', a: 0, b: 1, s: .05, l: 'nein', r: 'stark', w: P, e: 'Im Drift bestimmt das Gas den Bogen: Vollgas zieht das Auto enger in die Kurve, halbes Gas lässt es weiter laufen.' },
  bremse: { n: 'Bremskraft', g: 'auto', a: .6, b: 2, s: .05, l: 'sanft', r: 'bissig', w: P, e: 'Wie stark das Auto beim Bremsen langsamer wird.' },
  fest: { n: 'Drift auf Asphalt', g: 'drift', a: 0, b: 1, s: .05, l: 'weniger quer', r: 'wie auf Schotter', w: P, e: 'Auf Asphalt steht das Auto sonst nicht so quer wie auf losem Boden.' },
  flitz: { n: 'Handbremse hält Tempo', g: 'raus', a: 0, b: 1, s: .05, l: 'bremst', r: 'dreht nur', w: P, e: 'Hoch: Ein kurzer Zug an der Handbremse dreht das Auto schnell ein und kostet kaum Tempo.' },
  pivot: { n: 'Bremsen dreht ein', g: 'drift', a: 0, b: 85, s: 1, l: 'aus', r: 'ganz quer', w: GR, e: 'So weit dreht sich das Auto, wenn du beim Einlenken vom Gas gehst oder bremst. Es kommt langsam ins Drehen und dreht dann mit Schwung weiter, bis du Gas gibst oder gerade lenkst. 0 schaltet dieses Fahrverhalten ab.' },
  wucht: { n: 'Schwung der Masse', g: 'raus', a: 0, b: 1, s: .05, l: 'steht sofort', r: 'pendelt nach', w: P, e: 'Wie stark das Auto nachschwingt, wenn es aus einem großen Winkel gerade kommt. Wirkt nur zusammen mit „Bremsen dreht ein“.' },
  nase: { n: 'Gas zieht zur Nase', g: 'kurve', a: 0, b: 1.5, s: .05, l: 'schwach', r: 'stark', w: P, e: 'Wie kräftig dich das Gas dorthin zieht, wohin das Auto zeigt. Wirkt nur zusammen mit „Bremsen dreht ein“.' },
  lupfer: { n: 'Gas weg dreht ein', g: 'raus', a: 0, b: 1, s: .05, l: 'nein', r: 'stark', w: P, e: 'Kurz vom Gas und einlenken stellt das Auto an.' },
  hand: { n: 'Handbremse', g: 'raus', a: 0, b: 1.5, s: .05, l: 'sanft', r: 'heftig', w: P, e: 'Wie weit die Handbremse das Heck herumwirft.' },
  wank: { n: 'Aufbau neigt sich', g: 'auto', a: 0, b: 4, s: .1, l: 'straff', r: 'wie Gummi', w: P, e: 'Nur Optik: Neigen, Nicken und Nachwippen der Karosserie.' },
  sinken: { n: 'Einsinken', g: 'auto', a: 0, b: 2, s: .05, l: 'gar nicht', r: 'tief', w: P, e: 'Wie tief die Räder in Schnee, Sand und Matsch einsinken.' },
  bremst: { n: 'Weicher Boden bremst', g: 'auto', a: 0, b: 2, s: .05, l: 'gar nicht', r: 'stark', w: P, e: 'Wie viel Tempo Schnee, Sand und Matsch kosten.' },
};
/** Regler, die erst später dazukamen (v0.16 und v0.19.1). So gestellt ändern sie nichts, alte Vorlagen und Codes fahren wie vorher */
const AUS = { rast: 0, gaszug: 0, bremse: 1, flitz: 0, pivot: 0, wucht: 0, nase: 0, fest: 0 };
/** Vorlagen zum Vergleichen. Die erste ist das Fahrgefühl des Spiels */
export const VORLAGEN = [
  { id: 'rallye', n: 'Rallye', e: 'Das Fahrgefühl des Spiels: zügig quer, Winkel über Lenkung und Gas, verzeiht viel.', w: { biss: 3.7, gewicht: .8, einschlag: 1.05, winkel: 46, ab: .24, gaswinkel: .55, heck: .5, gegen: 1, halt: 1, grenze: .95, schub: .84, zug: .66, grip: 1.04, auf: 3, pendel: .5, lupfer: .7, hand: .9, wank: 2.1, sinken: 1, bremst: 1 } },
  { id: 'schwung', n: 'Schwung', e: 'Vor der Kurve vom Gas oder bremsen und einlenken: Das Auto dreht sich mit Schwung ein. Mit Vollgas ziehst du es wieder gerade heraus.', w: { biss: 5.4, gewicht: .65, einschlag: 1.05, winkel: 39, ab: .24, gaswinkel: .3, heck: .35, gegen: 1, halt: 1.45, grenze: .8, schub: .55, zug: .5, grip: 1.06, auf: 3, pendel: .3, lupfer: 0, hand: .8, wank: 1.9, sinken: 1, bremst: .9, bremse: 1.15, flitz: .3, pivot: 66, wucht: .5, nase: .8 } },
  { id: 'arcade', n: 'Arcade-Rallye', e: 'Kurz anstellen, dann mit dem Gas durch die Kurve ziehen: Mehr Gas heißt enger. Starke Bremse, die Handbremse dreht das Auto sofort ein.', w: { biss: 4.2, gewicht: .8, einschlag: 1.1, winkel: 44, ab: .30, gaswinkel: .45, heck: .45, gegen: 1.05, halt: 1.1, grenze: 1.1, schub: .85, zug: .35, grip: 1.08, auf: 4, pendel: .5, lupfer: .9, hand: .9, wank: 1.8, sinken: .8, bremst: .8, rast: .9, gaszug: .8, bremse: 1.5, flitz: .8 } },
  { id: 'fluss', n: 'Lange Linie', e: 'Ruhig und weich, lange Bögen mit wenig Winkel. Früh anstellen, dann mit dem Gas spielen.', w: { biss: 2.3, gewicht: 1.2, einschlag: 1.05, winkel: 33, ab: .26, gaswinkel: .6, heck: .35, gegen: .9, halt: .8, grenze: .8, schub: .6, zug: .4, grip: 1.02, auf: 2.3, pendel: .55, lupfer: .8, hand: .7, wank: 1.8, sinken: 1, bremst: 1 } },
  { id: 'power', n: 'Vollgas-Drift', e: 'Gas stehen lassen und quer durch jede Kurve. Viel Winkel, kaum Tempoverlust.', w: { biss: 4.4, gewicht: .5, einschlag: 1.1, winkel: 52, ab: .20, gaswinkel: .65, heck: .7, gegen: 1.05, halt: 1.1, grenze: 1, schub: .95, zug: .85, grip: 1.04, auf: 3.6, pendel: .55, lupfer: .6, hand: 1, wank: 2, sinken: 1, bremst: .8 } },
  { id: 'gummi', n: 'Arcade Gummi', e: 'Sofort quer, sehr direkt, der Aufbau wippt kräftig. Spielzeugauto statt Rennwagen.', w: { biss: 6.4, gewicht: .15, einschlag: 1.2, winkel: 56, ab: .12, gaswinkel: .25, heck: .6, gegen: 1.1, halt: 1.3, grenze: 1.1, schub: .9, zug: 1.05, grip: 1.12, auf: 5, pendel: .8, lupfer: .3, hand: 1.2, wank: 3.4, sinken: 1, bremst: .6 } },
  { id: 'griff', n: 'Viel Griff', e: 'Sauber und schnell, nur leicht quer. Gut für Asphalt und Bestzeiten.', w: { biss: 3.6, gewicht: .9, einschlag: 1.1, winkel: 20, ab: .40, gaswinkel: .5, heck: .2, gegen: .9, halt: 1, grenze: 1, schub: .5, zug: .35, grip: 1.16, auf: 4.2, pendel: .2, lupfer: .5, hand: .8, wank: 1.2, sinken: .8, bremst: .8 } },
  { id: 'roh', n: 'Roh', e: 'Wenig Eingriff, das Auto tut, was die Reifen hergeben. Gegenlenken musst du zum großen Teil selbst, Dreher sind möglich.', w: { biss: 2.4, gewicht: 1, einschlag: 1.1, winkel: 46, ab: .30, gaswinkel: .8, heck: .5, gegen: .55, halt: .42, grenze: .35, schub: .3, zug: .2, grip: 1, auf: 2.2, pendel: .7, lupfer: 1, hand: 1, wank: 1.4, sinken: 1.2, bremst: 1.2 } },
  { id: 'drift', n: 'Driftlenkung', e: 'Gilt von selbst, sobald eine Driftlenkung eingebaut ist: riesiger Einschlag, sehr viel Winkel auch auf Asphalt, das Gas bestimmt den Bogen, die Räder lenken selbst gegen.', w: { biss: 4.6, gewicht: .45, einschlag: 1.25, winkel: 54, ab: .10, gaswinkel: .40, heck: .8, gegen: 1.1, halt: 1.05, grenze: 1.35, schub: 1, zug: .4, grip: .96, auf: 2, pendel: .8, lupfer: .8, hand: .95, wank: 1.5, sinken: 1, bremst: 1, rast: .85, gaszug: .3, bremse: 1.3, flitz: .85, fest: 1 } },
].map(q => ({ ...q, w: { ...AUS, ...q.w } }));
export const GRUND = VORLAGEN[0].w, DRIFT = VORLAGEN.find(q => q.id === 'drift').w;
/** Was stört? Ein Tipp ändert die passenden Regler um einen kleinen Schritt. [Gruppe, Satz, { Regler: Schritt }] */
export const HELFER = [
  ['In die Kurve', 'Lenkt zu träge ein', { biss: .7, gewicht: -.15 }], ['In die Kurve', 'Zuckt, zu nervös', { biss: -.6, gewicht: .15 }], ['In die Kurve', 'Zu schwer bei Tempo', { gewicht: -.25 }], ['In die Kurve', 'Schiebt geradeaus', { zug: .1, einschlag: .08, biss: .3 }],
  ['Im Drift', 'Nicht quer genug', { winkel: 5, ab: -.04, heck: .08 }], ['Im Drift', 'Zu quer', { winkel: -5, heck: -.06 }], ['Im Drift', 'Dreht sich weg', { grenze: .15, halt: .12, gegen: .08 }], ['Im Drift', 'Wie auf Schienen', { halt: -.12, grenze: -.1, gaswinkel: .08 }], ['Im Drift', 'Verliert zu viel Tempo', { schub: .12 }], ['Im Drift', 'Wird zu schnell', { schub: -.12 }], ['Im Drift', 'Gas ändert zu wenig', { gaswinkel: .12, heck: .06 }], ['Im Drift', 'Driftet zu früh', { ab: .06 }], ['Im Drift', 'Vollgas zieht nicht enger', { gaszug: .15 }], ['Im Drift', 'Vollgas zieht zu eng', { gaszug: -.15 }], ['Im Drift', 'Bricht von selbst ab', { rast: .15 }], ['Im Drift', 'Dreht beim Bremsen zu weit', { pivot: -6 }], ['Im Drift', 'Dreht beim Bremsen zu wenig', { pivot: 6 }],
  ['Linie', 'Trägt nach außen', { zug: .12, grip: .02 }], ['Linie', 'Zieht zu eng', { zug: -.12 }], ['Linie', 'Zu wenig Haftung', { grip: .04 }], ['Linie', 'Klebt am Boden', { grip: -.04 }],
  ['Aus der Kurve', 'Kommt zu langsam gerade', { auf: .6 }], ['Aus der Kurve', 'Schnappt zu hart zurück', { auf: -.6 }], ['Aus der Kurve', 'Wechselt träge die Seite', { pendel: .12, biss: .3 }], ['Aus der Kurve', 'Pendelt zu stark', { pendel: -.12, halt: .06, wucht: -.15 }], ['Aus der Kurve', 'Gas zieht nicht heraus', { nase: .15 }],
  ['Gefühl', 'Karosserie wirkt steif', { wank: .5 }], ['Gefühl', 'Karosserie wippt zu viel', { wank: -.5 }], ['Gefühl', 'Handbremse zu schwach', { hand: .15 }], ['Gefühl', 'Handbremse zu heftig', { hand: -.15 }], ['Gefühl', 'Handbremse kostet Tempo', { flitz: .15 }], ['Gefühl', 'Bremse zu schwach', { bremse: .15 }], ['Gefühl', 'Bremse zu bissig', { bremse: -.15 }],
];
/** Fremde Werte prüfen, Fehlendes kommt aus der Grundvorlage */
export function normFG(o) { const r = {}; for (const k in REGLER) { const q = REGLER[k], v = +o?.[k]; r[k] = Number.isFinite(v) ? +klemme(v, q.a, q.b).toFixed(3) : GRUND[k]; } return r; }
export const gleich = (a, b) => Object.keys(REGLER).every(k => Math.abs(a[k] - b[k]) < 1e-3);
/** Als kurzer Text zum Verschicken: NSF1 Name; Werte in fester Reihenfolge */
export const alsText = (n, w) => `NSF1;${n.replace(/[;\n]/g, ' ').slice(0, 28)};${Object.keys(REGLER).map(k => k + '=' + +w[k].toFixed(3)).join(',')}`;
export function ausText(t) { const m = /NSF1;([^;\n]*);([a-z0-9=.,\-]+)/i.exec(t || ''); if (!m) return null; const o = {}; for (const q of m[2].split(',')) { const [k, v] = q.split('='); if (k in REGLER) o[k] = +v; } return Object.keys(o).length ? { n: m[1].trim() || 'Vorlage', w: normFG(o) } : null; }
