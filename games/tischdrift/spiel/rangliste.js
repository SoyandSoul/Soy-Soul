// Ranglisten und geteilte Strecken: was online liegt und was hier gemerkt wird. Ohne Bedienung.
import { store, rpc, sync } from '../werkstatt/speicher.js?v=0.7.1';
import { legeAb, hole, ausText } from '../werkstatt/fotos.js?v=0.7.1';
import { normiere } from '../shared/karte.js?v=0.7.1';
import { kennung, mein } from '../werkstatt/bestzeit.js?v=0.7.1';

const token = () => store.get('konto', null)?.token || null, liste = k => { const l = store.get(k, []); return Array.isArray(l) ? l : []; };
/** Zufällige Kennung dieses Geräts, damit man auch ohne Konto derselbe Fahrer bleibt */
const geraet = () => { let g = store.get('geraet', null); if (typeof g !== 'string' || g.length < 20) { g = [...crypto.getRandomValues(new Uint8Array(20))].map(b => b.toString(16).padStart(2, '0')).join(''); store.set('geraet', g); } return g; };

/** Zu welcher Rangliste gehört diese Karte? '' solange eine eigene Strecke nicht geteilt ist */
export const brett = k => { const code = k.geteilt || store.get('geteilt', {})[k.id]; return k.eingebaut ? `e:${k.eingebaut}:${kennung(k)}` : code ? `t:${code}:${kennung(k)}` : ''; };
export const codeZu = k => k.geteilt || store.get('geteilt', {})[k.id] || '';

/** → { zahl, liste: [{ nr, n, ms, ich, g }], ich: { platz, ms } } und trägt vorher die eigene Bestzeit nach, falls sie noch fehlt */
export async function rangliste(k, name) {
  const b = brett(k); if (!b) return null; const r = await rpc('td_rangliste', { p_brett: b, p_token: token(), p_geraet: geraet() }); if (!r.ok) throw new Error(r.err); const m = mein(k);
  return m && name && (!r.ich || Math.round(m.zeit * 1000) < r.ich.ms) ? await eintragen(k, name) || r : r;
}
/** Eigene Bestzeit samt Geist eintragen. → neue Rangliste oder null */
export async function eintragen(k, name) {
  const b = brett(k), m = mein(k); if (!b || !m || !name) return null; const ms = Math.round(m.zeit * 1000); let geist = m.geist ? JSON.stringify(m.geist) : null; if (geist && (geist.length > 59000 || Math.abs(m.geist.length - ms / 50) > 38)) geist = null;
  const r = await rpc('td_zeit', { p_brett: b, p_token: token(), p_geraet: geraet(), p_name: name, p_ms: ms, p_auto: m.auto ? JSON.stringify(m.auto) : null, p_geist: geist }, false, 30000); return r.ok ? r : null;
}
export async function holeGeist(nr) { const r = await rpc('td_geist', { p_nr: nr }); if (!r.ok) return null; const g = JSON.parse(r.geist); return Array.isArray(g) && g.length > 5 && g.every(p => Array.isArray(p) && p.length === 4 && p.every(Number.isFinite)) ? { name: r.n, zeit: r.ms / 1000, geist: g, auto: r.auto ? JSON.parse(r.auto) : null } : null; }
export const loescheZeit = nr => rpc('td_zeit_weg', { p_nr: nr, p_token: token(), p_geraet: geraet() });

/** Eigene, gespeicherte Strecke teilen. → { ok, code } | { err } */
export async function teileStrecke(k) {
  if (!token()) return { err: 'auth' }; const ruf = () => rpc('td_strecke_teilen', { p_token: token(), p_strecke: k.id }); let r = await ruf(); if (r.err === 'foto') { await sync(); r = await ruf(); } if (r.ok) store.set('geteilt', { ...store.get('geteilt', {}), [k.id]: r.code }); return r;
}

// ---------- Strecken von Freunden ----------
const alsKarte = f => ({ ...normiere(f.karte), geteilt: f.code, von: f.von });
export const freunde = () => liste('freunde').filter(f => f?.code && f.karte).map(alsKarte);
/** Holt eine geteilte Strecke, legt sie samt Foto hier ab. → Karte oder null, wenn es sie nicht (mehr) gibt */
export async function holeStrecke(code) {
  const r = await rpc('td_strecke_hol', { p_code: code }, false, 30000); if (!r.ok) return null; const k = normiere(JSON.parse(r.karte)), f = { code: r.code, von: String(r.von).slice(0, 20), karte: k };
  if (!await hole(k.foto.id)) { const q = await rpc('td_strecke_hol', { p_code: code, p_foto: true }, false, 90000); if (!q.ok || !q.foto) return null; await legeAb(k.foto.id, ausText(q.foto)); }
  return alsKarte(f);
}
export function merke(k) { const { geteilt, von, ...karte } = k; store.set('freunde', [{ code: geteilt, von, karte }, ...liste('freunde').filter(f => f.code !== geteilt)].slice(0, 40)); }
export const vergiss = code => store.set('freunde', liste('freunde').filter(f => f.code !== code));
