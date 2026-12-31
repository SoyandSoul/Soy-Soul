// Welche Karten stehen im Spiel? Mitgelieferte Strecken plus alles, was der Map-Editor veröffentlicht hat (strecken/karten.json, wird beim Start geholt, ohne neue App).
// Aufbau: karten: [{ daten, ref }] neue oder geänderte Karten (gleiche id wie eine mitgelieferte: ersetzt sie, ref: Fahrt des Vorfahrers), archiv: im Spiel versteckt, weg: aus dem Spiel gelöscht.
import { STRECKEN } from './strecken/index.js';
import { VORFAHRER } from './strecken/vorfahrer.js';
import { normStrecke } from './strecke.js';
import { lies, schreib } from './speicher.js';
export const DATEI = 'strecken/karten.json';
const id = t => typeof t === 'string' && /^[a-z0-9-]{1,32}$/.test(t);
export function pruefe(o) { const l = q => [...new Set((Array.isArray(q) ? q : []).filter(id))]; return { v: 1, karten: (Array.isArray(o?.karten) ? o.karten : []).map(e => { const d = normStrecke(e?.daten); return d && id(d.id) ? { daten: d, ref: e.ref && Number.isFinite(e.ref.ms) && typeof e.ref.geist === 'string' ? e.ref : null } : null; }).filter(Boolean), archiv: l(o?.archiv), weg: l(o?.weg) }; }
let roh = JSON.stringify(lies('karten.alle', null)), K = pruefe(JSON.parse(roh)); export const kannte = roh !== 'null';
export const veroeffentlicht = () => K;
export const mitgeliefert = i => STRECKEN.find(q => q.id === i) || null;
/** Alles, was es gibt: { d, ort: 'spiel' | 'archiv' | 'weg', art: 'fest' | 'geaendert' | 'neu' } */
export const alleKarten = () => { const M = new Map(K.karten.map(e => [e.daten.id, e.daten])), ort = i => K.weg.includes(i) ? 'weg' : K.archiv.includes(i) ? 'archiv' : 'spiel', L = STRECKEN.map(q => { const n = M.get(q.id); M.delete(q.id); return { d: n ? { ...n, pub: true, ab: q.ab } : q, ort: ort(q.id), art: n ? 'geaendert' : 'fest' }; }); for (const n of M.values()) L.push({ d: { ...n, pub: true }, ort: ort(n.id), art: 'neu' }); return L; };
let liste = null;
/** Die Karten im Spiel, in fester Reihenfolge. Nie leer */
export const spielKarten = () => { if (!liste) { liste = alleKarten().filter(e => e.ort === 'spiel').map(e => e.d); if (!liste.length) liste = [STRECKEN[0]]; } return liste; };
/** Der gerechnete Fahrer zu einer Karte, wenn er mitgeliefert ist */
export const vorfahrer = d => d.pub ? K.karten.find(e => e.daten.id === d.id && e.daten.fassung === d.fassung)?.ref || null : d.eigen || d.fremd ? null : VORFAHRER[d.id] || null;
/** Neuen Stand übernehmen → true, wenn sich etwas geändert hat */
export function nimm(o) { const n = pruefe(o), t = JSON.stringify(n); if (t === JSON.stringify(K)) return false; K = n; liste = null; schreib('karten.alle', n); return true; }
export async function holeKarten() {
  if (Date.now() - lies('karten.frisch', 0) < 24e4) return false; /* gerade selbst veröffentlicht, die Website braucht noch einen Moment */
  const app = globalThis.Capacitor?.isNativePlatform?.(), hier = new URL('../' + DATEI, import.meta.url).href, W = app ? ['https://soyandsoul.github.io/Soy-Soul/games/rallye/' + DATEI, ...(kannte ? [] : [hier])] : [hier];
  for (const u of W) try { const r = await fetch(u, { cache: 'no-cache' }); if (r.ok) return nimm(await r.json()); } catch { } return false;
}
