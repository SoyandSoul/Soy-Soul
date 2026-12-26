// Bestzeit und Geist je Strecke, gilt nur für dieselbe Linie, Rundenzahl und Autogröße. Liegt nur in diesem Browser.
import { store } from './speicher.js?v=0.6';
const hashe = s => { let a = 7; for (let i = 0; i < s.length; i++) a = Math.imul(a ^ s.charCodeAt(i), 2654435761) >>> 0; return a.toString(36); };
const kennung = k => hashe(JSON.stringify([k.linie, k.rund, k.runden, k.weite, k.autocm, k.props.length]));
export const besteZeit = karte => { const b = store.get('best', {})[karte.id]; return b?.h === kennung(karte) ? b.zeit : 0; };
/** Gibt der Fahrt Bestzeit und Geist mit und merkt sich einen neuen Rekord */
export function bestzeit(fahrt, karte, auto) {
  const h = kennung(karte), b = store.get('best', {})[karte.id], v = b?.h === h ? b : null; fahrt.bestzeit = v?.zeit || 0; fahrt.geist = v?.geist || null; fahrt.geistAuto = v?.auto || null;
  fahrt.onZiel = r => { if (!r.rekord) return; const all = store.get('best', {}); all[karte.id] = { zeit: r.zeit, geist: r.spur.length < 4000 ? r.spur : null, auto, h }; const k = Object.keys(all); if (k.length > 25) delete all[k[0]]; store.set('best', all); };
}
