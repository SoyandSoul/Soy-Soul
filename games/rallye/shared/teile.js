// Alles, was in der Werkstatt gewählt wird. Fahrwerte sind Tauschgeschäfte, damit die Rangliste fair bleibt. Aussehen ändert nie das Fahren.
import { BASIS } from './physik.js';
export const TECHNIK = {
  reifen: { name: 'Reifen', wahl: [
    { id: 'schotter', name: 'Schotter', preis: 0, info: 'Ausgewogen, beste Wahl im Wald.', w: { schotter: 1, asphalt: 1, matsch: 1 } },
    { id: 'misch', name: 'Mischbereifung', preis: 600, info: 'Klebt auf Asphalt, rutscht früher auf Schotter.', w: { schotter: .955, asphalt: 1.14, matsch: .92 } },
    { id: 'stollen', name: 'Stollen', preis: 600, info: 'Beißt im Matsch, schwimmt auf Asphalt.', w: { schotter: .99, asphalt: .90, matsch: 1.20 } }] },
  fahrwerk: { name: 'Fahrwerk', wahl: [
    { id: 'mittel', name: 'Mittel', preis: 0, info: 'Schluckt viel, bleibt berechenbar.' },
    { id: 'weich', name: 'Weich und hoch', preis: 500, info: 'Ruhig auf Wellen und nach Sprüngen, neigt sich mehr.', w: { feder: 31000, daempfEin: 2300, daempfAus: 3300, stabi: 6000, weg: .26, ansatz: .105 } },
    { id: 'hart', name: 'Hart und tief', preis: 500, info: 'Lenkt schneller ein, springt auf Wellen.', w: { feder: 50000, daempfEin: 3000, daempfAus: 4500, stabi: 14000, weg: .19, ansatz: .095 } }] },
  getriebe: { name: 'Übersetzung', wahl: [
    { id: 'normal', name: 'Normal', preis: 0, info: 'Passt überall.' },
    { id: 'kurz', name: 'Kurz', preis: 450, info: 'Schießt aus Kehren, weniger Spitze.', w: { achse: 4.95 } },
    { id: 'lang', name: 'Lang', preis: 450, info: 'Mehr Spitze, träger aus Kehren.', w: { achse: 3.95 } }] },
  antrieb: { name: 'Antrieb', wahl: [
    { id: 'allrad', name: 'Allrad', preis: 0, info: 'Zieht aus jeder Kurve.' },
    { id: 'hecklastig', name: 'Allrad, hecklastig', preis: 700, info: 'Dreht williger, will mehr Gefühl am Gas.', w: { vornAnteil: .2 } },
    { id: 'heck', name: 'Heckantrieb', preis: 900, info: 'Leichter, quer und schwer zu bändigen.', w: { vornAnteil: 0, masse: 1040, sperre: 60 } }] },
};
export const OPTIK = {
  muster: { name: 'Muster', wahl: [{ id: 0, name: 'Uni', preis: 0 }, { id: 1, name: 'Keil', preis: 0 }, { id: 2, name: 'Zweiton', preis: 150 }, { id: 3, name: 'Blöcke', preis: 250 }, { id: 4, name: 'Balken', preis: 300 }] },
  felge: { name: 'Felgen', wahl: [{ id: 0, name: 'Stern', preis: 0 }, { id: 1, name: 'Acht Speichen', preis: 200 }, { id: 2, name: 'Scheibe', preis: 250 }] },
  spoiler: { name: 'Heckflügel', wahl: [{ id: 0, name: 'Ohne', preis: 0 }, { id: 1, name: 'Lippe', preis: 0 }, { id: 2, name: 'Groß', preis: 350 }] },
  lampen: { name: 'Zusatzlampen', wahl: [{ id: 0, name: 'Ohne', preis: 0 }, { id: 1, name: 'Vier Runde', preis: 0 }, { id: 2, name: 'Dachbalken', preis: 300 }] },
};
export const LACKE = ['#f2ead8', '#c8452b', '#eaa23a', '#2f6f7d', '#1f3a4d', '#5f7f3a', '#8d3f63', '#d97fa0', '#24262b', '#7fb3b5', '#6a4a35', '#e8d24a'];
export const START = { technik: { reifen: 'schotter', fahrwerk: 'mittel', getriebe: 'normal', antrieb: 'allrad' }, muster: 1, felge: 0, spoiler: 2, lampen: 1, f1: 0, f2: 1, f3: 2, nr: 27 };
const drin = (l, id, d) => l.some(w => w.id === id) ? id : d, zahl = (v, a, b, d) => Number.isInteger(v) && v >= a && v <= b ? v : d;
/** Jede Autobeschreibung, auch fremde aus der Rangliste, läuft hier durch */
export function normiere(o) { o = o && typeof o === 'object' ? o : {}; const t = o.technik && typeof o.technik === 'object' ? o.technik : {}, r = { technik: {} }; for (const k in TECHNIK) r.technik[k] = drin(TECHNIK[k].wahl, t[k], START.technik[k]); for (const k in OPTIK) r[k] = drin(OPTIK[k].wahl, o[k], START[k]); for (const k of ['f1', 'f2', 'f3']) r[k] = zahl(o[k], 0, LACKE.length - 1, START[k]); r.nr = zahl(o.nr, 1, 99, START.nr); return r; }
export function werte(auto) { const P = { ...BASIS, grip: { ...BASIS.grip } }; for (const k in TECHNIK) { const w = TECHNIK[k].wahl.find(q => q.id === auto.technik[k])?.w; if (!w) continue; if (k === 'reifen') P.grip = { ...w }; else Object.assign(P, w); } return P; }
