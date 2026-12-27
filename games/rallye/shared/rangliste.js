// Bestzeiten im Gerät und online (Supabase, server/rallye.sql). Ohne Netz läuft alles andere weiter, offene Zeiten werden beim nächsten Mal nachgereicht.
import { lies, schreib, stand } from './speicher.js';
/** Erhöhen, sobald sich Fahrphysik oder Reifenwerte ändern: Bestzeiten und Ranglisten beginnen dann neu */
export const PHYSIK = 1;
const SERVER = { url: 'https://vzryzaledqvpdicboaga.supabase.co', key: 'sb_publishable_3sIMzPsL9RTzKVGi5uRW9Q_GIAq47QH' };
export const brett = d => `${d.id}:${d.fassung}:${PHYSIK}`;
const geraet = () => { let g = lies('geraet', null); if (typeof g !== 'string' || g.length < 20) { g = [...crypto.getRandomValues(new Uint8Array(20))].map(b => b.toString(16).padStart(2, '0')).join(''); schreib('geraet', g); } return g; };
async function rpc(fn, body, frist = 12000) { const ac = new AbortController(), t = setTimeout(() => ac.abort(), frist), S = globalThis.RALLYE_SERVER || SERVER; try { const r = await fetch(`${S.url}/rest/v1/rpc/${fn}`, { method: 'POST', signal: ac.signal, headers: { apikey: S.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); if (!r.ok) throw new Error(fn + ' ' + r.status); return await r.json(); } finally { clearTimeout(t); } }
export const beste = d => { const b = lies('best.' + brett(d), null); return b && Number.isFinite(b.ms) && typeof b.geist === 'string' ? b : null; };
/** Neue eigene Zeit merken. → true, wenn sie die beste ist */
export function merkeZeit(d, z) { const b = beste(d); if (b && b.ms <= z.ms) return false; schreib('best.' + brett(d), { ...z, online: false }); return true; }
export async function liste(d) { await reiche(d); const r = await rpc('ra_rangliste', { p_brett: brett(d), p_geraet: geraet() }); if (!r.ok) throw new Error(r.err); return r; }
/** Eigene Bestzeit hochladen, falls noch nicht geschehen */
export async function reiche(d) { const b = beste(d); if (!b || b.online || !stand.name) return null; const r = await rpc('ra_zeit', { p_brett: brett(d), p_geraet: geraet(), p_name: stand.name, p_ms: b.ms, p_tore: b.tore, p_auto: b.auto, p_geist: b.geist }, 20000); if (!r.ok) return r; schreib('best.' + brett(d), { ...b, online: true }); return r; }
export async function holeGeist(nr) { const r = await rpc('ra_geist', { p_nr: nr }, 20000); return r.ok ? { name: String(r.n).slice(0, 16), ms: r.ms, tore: Array.isArray(r.tore) ? r.tore : [], auto: r.auto, geist: r.geist } : null; }
export const loesche = nr => rpc('ra_zeit_weg', { p_nr: nr, p_geraet: geraet() });
