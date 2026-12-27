// Bestzeit und Geist je Strecke und Spielart, gilt nur für dieselbe Linie, Rundenzahl, Autogröße und Fahrphysik. Liegt nur in diesem Browser.
import { store } from './speicher.js?v=0.14';
const PHYSIK = 5; // hochzählen, wenn sich die Fahrphysik so ändert, dass alte Zeiten nicht mehr vergleichbar sind. Damit beginnt auch jede Rangliste neu.
const hashe = s => { let a = 7; for (let i = 0; i < s.length; i++) a = Math.imul(a ^ s.charCodeAt(i), 2654435761) >>> 0; return a.toString(36); };
/** Kennung der Rangliste: ändert sich mit allem, was die Fahrzeit beeinflusst. Auf jedem Gerät gleich, gilt für normiere()-te Karten. k.drift: Zielpunktzahl im Drift-Modus, dann zählen Runden nicht */
export const kennung = k => hashe(JSON.stringify([PHYSIK, k.linie, k.rund, k.drift ? 'drift2.' + k.drift : k.runden, k.weite, k.autocm, k.quad, k.mass.b, k.mass.t, k.flaeche, k.dinge.map(d => [d.poly, d.hoehe, d.art]), k.props.map(p => [p.u, p.v, p.yaw, p.p]), ...(k.art === 'abhaengen' ? ['abh'] : []), ...(k.frei ? ['frei', k.tore] : [])]));
const fach = k => k.drift ? `${k.id}~${k.drift}` : k.id;
export const mein = karte => { const b = store.get('best', {})[fach(karte)]; return b && b.h === kennung(karte) ? b : null; };
export const besteZeit = karte => mein(karte)?.zeit || 0;
/** Gibt der Fahrt Bestzeit und Geist mit und merkt sich einen neuen Rekord */
export function bestzeit(fahrt, karte, auto) {
  const h = kennung(karte), v = mein(karte), id = fach(karte); fahrt.bestzeit = v?.zeit || 0; fahrt.geist = v?.geist || null; fahrt.geistAuto = v?.auto || null;
  fahrt.onZiel = r => { if (!r.rekord) return; const all = store.get('best', {}); delete all[id]; all[id] = { zeit: r.zeit, geist: r.spur.length < 4000 ? r.spur : null, auto, h }; const k = Object.keys(all); if (k.length > 25) delete all[k[0]]; store.set('best', all); };
}
