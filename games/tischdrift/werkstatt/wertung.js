// Medaillenzeiten und Vorfahrer je Strecke: im Hintergrund gerechnet, Zeiten auf dem Gerät gemerkt
import { store } from './speicher.js?v=0.11';
import { kennung, besteZeit } from './bestzeit.js?v=0.11';
import { stufen, medaille, bezugszeit, vorfahrer } from '../shared/bezug.js?v=0.11';
import { STUFEN } from '../shared/tandem.js?v=0.11';
export { medaille };
let arbeiter = null, kaputt = false, nr = 0; const wartet = new Map(), spuren = new Map();
function rechne(was, k, w, h, runden) {
  const daten = { was, h, runden, k: { frei: k.frei, rund: k.rund, runden: k.runden, weite: k.weite, drift: 0 }, w: { zu: w.zu, flaeche: w.flaeche, kurve: w.kurve, frei: w.frei, dinge: w.dinge.map(o => ({ h: o.h, fuss: o.fuss, d: { art: o.d.art } })) } }, selbst = () => was === 'zeit' ? bezugszeit(daten.k, daten.w, h) : vorfahrer(daten.k, daten.w, runden);
  if (kaputt || typeof Worker === 'undefined') return Promise.resolve().then(selbst);
  if (!arbeiter) { try { arbeiter = new Worker(new URL('./rechner.js?v=0.11', import.meta.url), { type: 'module' }); arbeiter.onmessage = ({ data }) => { wartet.get(data.nr)?.fertig(data.r); wartet.delete(data.nr); }; arbeiter.onerror = () => { kaputt = true; for (const q of wartet.values()) q.fertig(q.selbst()); wartet.clear(); }; } catch { kaputt = true; return Promise.resolve().then(selbst); } }
  return new Promise(fertig => { const n = ++nr; wartet.set(n, { fertig, selbst }); arbeiter.postMessage({ nr: n, ...daten }); });
}
const ohne = k => ({ ...k, drift: 0, art: '' }), zeiten = () => store.get('bezug', {});
/** Medaillenstufen dieser Strecke in ihrer Spielart. → Liste oder null, wenn die Vergleichszeit noch nicht gerechnet ist */
export function stufenVon(k) { if (k.art === 'tandem') return STUFEN; if (k.art) return null; if (k.drift) return stufen(k, 0); const z = zeiten()[kennung(k)]; return z ? stufen(k, z) : null; }
/** Rechnet die Vergleichszeit, falls sie fehlt */
export async function bereite(k, w) { if (k.art || k.drift || !w?.kurve) return stufenVon(k); const h = kennung(k); if (!zeiten()[h]) { const z = await rechne('zeit', k, w, h); if (z) { const a = Object.entries(zeiten()).filter(([q]) => q !== h).slice(-60); store.set('bezug', Object.fromEntries([...a, [h, z]])); } } return stufenVon(k); }
export async function spur(k, w, runden) { const h = kennung(ohne(k)) + runden; if (!spuren.has(h)) spuren.set(h, await rechne('spur', k, w, h, runden)); return spuren.get(h); }
/** Medaille im Rennen, für die Kacheln */
export const medailleVon = k => { const o = ohne(k), z = besteZeit(o), s = z && stufenVon(o); return s ? medaille(s, z).hat : null; };
// Bestwert im Tandem, in Prozent
export const tandemBest = k => { const b = store.get('tandem', {})[k.id]; return b && b.h === kennung(ohne(k)) ? b.p : 0; };
export function merkeTandem(k, p) { if (p <= tandemBest(k)) return false; const a = Object.entries(store.get('tandem', {})).filter(([q]) => q !== k.id).slice(-40); store.set('tandem', Object.fromEntries([...a, [k.id, { h: kennung(ohne(k)), p }]])); return true; }
