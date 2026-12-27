// Strecke auf einer 3D-Map: Tore aus der Beschreibung der Map (cm) in Karte und Welt umrechnen, wie sie die Rennen im Foto kennen. Reines Rechnen.
import * as S from './strecke.js?v=0.15';
import { baueTore, enden } from './tore.js?v=0.15';
export const TORCM = 20;
/** → { karte, welt }. welt.frei fehlt, solange es keine zwei Tore gibt */
export function raumStrecke(info) {
  const k = 7 / info.autocm, mal = P => P.map(([x, z]) => [x * k, z * k]), flaeche = mal(info.flaeche), dinge = info.hindernisse.map(o => ({ d: { art: 'fest' }, h: o.h * k, fuss: mal(o.pts) })), zu = dinge.map(o => o.fuss), T = info.tore, rund = info.rund && T.length > 2;
  const karte = { id: 'raum-' + info.id, name: info.name, frei: true, rund, runden: info.runden, weite: 20, band: '#ff6a3d', autocm: info.autocm, quad: [], mass: { b: 0, t: 0 }, flaeche: info.flaeche, linie: T.map(t => [t[0], t[1]]), tore: T.map(t => [t[2], Math.round(t[3] * k * 10) / 10]), kanten: info.flaeche.map(() => info.wand ? 'wand' : 'kante'), dinge: info.hindernisse.map(o => ({ poly: o.pts, hoehe: o.h, art: 'fest' })), props: [], drift: 0, art: '' };
  const welt = { k, flaeche, dinge, zu, linie: mal(karte.linie), kurve: null, frei: null, raender: null, engen: [] };
  if (T.length > 1) { welt.frei = baueTore(welt.linie, karte.tore, rund); welt.kurve = S.kurve(welt.linie, rund); welt.frei.tore.forEach((t, i) => { if (!torFrei(t, zu, flaeche)) welt.engen.push({ art: 'zu', tor: i }); }); } return { karte, welt };
}
/** Steht die Mitte des Tors auf dem freien Tisch, mit Platz für ein Auto? */
export const torFrei = (t, zu, flaeche) => [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]].every(([a, b]) => S.inPoly(flaeche, t.x + a, t.z + b) && !zu.some(p => S.inPoly(p, t.x + a, t.z + b)));
export { enden };
