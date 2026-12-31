// Bestzeiten im Gerät und online, getrennt nach Strecke und Leistungsklasse. Ohne Netz läuft alles andere weiter, offene Zeiten werden beim nächsten Mal nachgereicht.
import { lies, schreib, stand } from './speicher.js';
import { rpc, geraet } from './netz.js';
import { marke } from './konto.js';
/** Erhöhen, sobald sich Fahrphysik oder Reifenwerte ändern: Bestzeiten und Ranglisten beginnen dann neu */
export const PHYSIK = 9;
/** Bestzeiten und Geister aus älteren Fassungen der Fahrphysik zeigt das Spiel nirgends mehr, sie belegen nur Platz */
try { for (const k of Object.keys(localStorage)) { const m = /^rallye\.(?:best|test|letzte|letzteT)\.[a-z0-9-]+:\d+:(\d+):[CBAS]$/.exec(k); if (m && +m[1] < PHYSIK) localStorage.removeItem(k); } } catch { }
export const brett = (d, k) => `${d.id}:${d.fassung}:${PHYSIK}:${k}`;
/** Zeiten aus dem Testmodus liegen getrennt und gehen nie in die Rangliste */
const ort = (d, k) => (stand.frei ? 'test.' : 'best.') + brett(d, k);
export const beste = (d, k) => { const b = lies(ort(d, k), null); return b && Number.isFinite(b.ms) && typeof b.geist === 'string' ? b : null; };
/** Beste eigene Zeit über alle Klassen */
export const besteAlle = d => ['C', 'B', 'A', 'S'].map(k => ({ k, b: beste(d, k) })).filter(q => q.b).sort((a, b) => a.b.ms - b.b.ms)[0] || null;
/** Neue eigene Zeit merken. → true, wenn sie die beste in ihrer Klasse ist */
export function merkeZeit(d, k, z) { const b = beste(d, k); if (b && b.ms <= z.ms) return false; schreib(ort(d, k), { ...z, online: false }); return true; }
export async function liste(d, k) { await reiche(d, k); const r = await rpc('ra_rangliste', { p_brett: brett(d, k), p_geraet: geraet(), p_marke: marke() }); if (!r.ok) throw new Error(r.err); return r; }
/** Eigene Bestzeit hochladen, falls noch nicht geschehen */
export async function reiche(d, k) { if (d.modus === 'drift') return null; /* Punkte bleiben im Gerät */ const b = beste(d, k); if (!b || b.online || !stand.name || stand.frei) return null; const r = await rpc('ra_zeit', { p_brett: brett(d, k), p_geraet: geraet(), p_marke: marke(), p_name: stand.name, p_ms: b.ms, p_tore: b.tore, p_auto: b.auto, p_geist: b.geist }, 20000); if (!r.ok) return r; schreib('best.' + brett(d, k), { ...b, online: true }); return r; }
export async function holeGeist(nr) { const r = await rpc('ra_geist', { p_nr: nr }, 20000); return r.ok ? { name: String(r.n).slice(0, 16), ms: r.ms, tore: Array.isArray(r.tore) ? r.tore : [], auto: r.auto, geist: r.geist } : null; }
export const loesche = nr => rpc('ra_zeit_weg', { p_nr: nr, p_geraet: geraet(), p_marke: marke() });
