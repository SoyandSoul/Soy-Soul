// Speicher der Werkstatt: liegt immer im Browser und, sobald man angemeldet ist, zusätzlich online (Supabase, td_*).
// Bei zwei Fassungen gewinnt die neuere. Ohne Anmeldung oder Netz läuft alles wie gewohnt im Browser weiter.
import { hole, legeAb, alsText, ausText } from './fotos.js?v=0.7.1';
export const SERVER = { url: 'https://vzryzaledqvpdicboaga.supabase.co', key: 'sb_publishable_3sIMzPsL9RTzKVGi5uRW9Q_GIAq47QH' };
const PRE = 'tischdrift.', LISTS = { garage: 'auto', regal: 'ding', strecken: 'strecke' }, DRAFTS = { entwurf: 'entwurf-auto', gegenstand: 'entwurf-ding' };
const SLOT = Object.fromEntries([...Object.entries(LISTS), ...Object.entries(DRAFTS)].map(([a, b]) => [b, a]));

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(PRE + k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(PRE + k, JSON.stringify(v)); return true; } catch { return false; } };
const hash = s => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return ((a ^ b >>> 15) >>> 0).toString(36) + ((b ^ a >>> 13) >>> 0).toString(36) + s.length.toString(36); };
const list = k => { const l = read(k, []); return Array.isArray(l) ? l.filter(o => o && typeof o === 'object') : []; };

// Abgleich-Zettel: je Eintrag { h Prüfsumme, t Zeit, d noch nicht online, x gelöscht }
const meta = () => read('abgleich', {}), key = (kind, name) => kind + '/' + name;
function note(slot, value, old) {
  const m = meta(), now = Date.now(), kind = LISTS[slot] || DRAFTS[slot], touch = (k, o) => { const q = m[k], h = o ? hash(JSON.stringify(o)) : ''; if (q && q.h === h && !!q.x === !o) return; m[k] = { h, t: old ? 1 : Math.max(now, (q?.t || 0) + 1), d: 1, ...(o ? {} : { x: 1 }) }; };
  if (DRAFTS[slot]) touch(key(kind, ''), value);
  else { const names = new Set(value.map(o => key(kind, o.name))); for (const o of value) touch(key(kind, o.name), o); for (const k in m) if (k.startsWith(kind + '/') && !m[k].x && !names.has(k)) touch(k, null); }
  write('abgleich', m);
}
// Bestand aus der Zeit vor dem Online-Speicher einmalig aufnehmen
for (const s in LISTS) if (list(s).length) note(s, list(s), true);
for (const s in DRAFTS) { const v = read(s, null), k = key(DRAFTS[s], ''); if (v && !meta()[k]) note(s, v, true); }

const heard = new Set(), tell = what => heard.forEach(f => f(what));
export const store = {
  get: read,
  set(k, v) { const ok = write(k, v); if (ok && (LISTS[k] || DRAFTS[k])) { note(k, v); later(); } return ok; },
  /** f(Set der von anderen Geräten geänderten Bereiche) – leerer Satz bei reiner Zustandsänderung */
  listen(f) { heard.add(f); },
};

// ---------- Online ----------
export const konto = { get name() { return read('konto', null)?.name || null; }, state: read('konto', null) ? 'lädt' : 'aus', at: 0 };
const token = () => read('konto', null)?.token;
export async function rpc(fn, body, keepalive = false, frist = 20000) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), frist);
  try { const r = await fetch(`${SERVER.url}/rest/v1/rpc/${fn}`, { method: 'POST', keepalive, signal: ac.signal, headers: { apikey: SERVER.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); if (!r.ok) throw new Error(fn + ' ' + r.status); return await r.json(); } finally { clearTimeout(t); }
}
const state = s => { konto.state = s; tell(new Set()); };
function dirtyItems() {
  const m = meta(), out = []; for (const k in m) if (m[k].d) { const i = k.indexOf('/'), kind = k.slice(0, i), n = k.slice(i + 1), slot = SLOT[kind], o = m[k].x ? null : LISTS[slot] ? list(slot).find(q => q.name === n) : read(slot, null); if (o || m[k].x) out.push({ k: kind, n, t: m[k].t, ...(o ? { d: JSON.stringify(o) } : { x: true }) }); else { delete m[k]; write('abgleich', m); } }
  return out;
}
// Fassung vom Server übernehmen. first: Gerät gerade erst angemeldet, gleichnamige Sachen bleiben beide erhalten.
function merge(items, first) {
  const m = meta(), changed = new Set(), lists = Object.fromEntries(Object.keys(LISTS).map(k => [k, list(k)]));
  const free = (slot, n) => { for (let i = 2; ; i++) { const c = n.slice(0, 20) + ' ' + i; if (!lists[slot].some(o => o.name === c) && !items.some(r => r.k === LISTS[slot] && r.n === c && !r.x)) return c; } };
  const keep = (slot, o, now) => { const c = { ...o, name: free(slot, o.name) }; lists[slot].unshift(c); m[key(LISTS[slot], c.name)] = { h: hash(JSON.stringify(c)), t: now, d: 1 }; changed.add(slot); };
  for (const r of items) {
    const slot = SLOT[r.k]; if (!slot) continue; const k = key(r.k, r.n), q = m[k], h = r.x ? '' : hash(r.d), isList = !!LISTS[slot];
    if (q && q.h === h && !!q.x === !!r.x) { m[k] = { h, t: r.t, ...(r.x ? { x: 1 } : {}) }; continue; }
    if (q?.d && !first && q.t > r.t) continue;
    let o = null; if (!r.x) { try { o = JSON.parse(r.d); } catch { continue; } }
    const mine = isList ? lists[slot].find(c => c.name === r.n) : read(slot, null);
    if (first && q?.d && mine) { if (r.x) continue; if (isList) keep(slot, mine, Date.now()); else if (!(slot === 'entwurf' ? lists.garage : lists.regal).some(c => JSON.stringify(c) === JSON.stringify(mine))) keep(slot === 'entwurf' ? 'garage' : 'regal', mine, Date.now()); }
    if (isList) { const i = lists[slot].findIndex(c => c.name === r.n && c === mine); if (r.x) { if (i >= 0) lists[slot].splice(i, 1); } else if (i >= 0) lists[slot][i] = o; else lists[slot].push(o); }
    else if (o) write(slot, o);
    m[k] = { h, t: r.t, ...(r.x ? { x: 1 } : {}) }; changed.add(slot);
  }
  for (const s in LISTS) if (changed.has(s)) write(s, lists[s]);
  write('abgleich', m); return changed;
}
let busy = false, again = false, timer = 0;
export function later(ms = 1500) { if (!token()) return; if (konto.state === 'da') state('offen'); clearTimeout(timer); timer = setTimeout(() => sync(), ms); }
export async function sync(first = false) {
  const tk = token(); if (!tk) return; if (busy) { again = true; return; } busy = true; clearTimeout(timer);
  try {
    const take = r => { if (r.err === 'auth') { localStorage.removeItem(PRE + 'konto'); throw new Error('auth'); } if (!r.ok) throw new Error(r.err); return r.items; };
    const hol = async (items, seit) => { const r = await rpc('td_abgleich', { p_token: tk, p_items: items, p_seit: seit }); const i = take(r); if (token() === tk) write('seit', r.jetzt); fehlt = r.fehlt || []; return i; }; let fehlt = [];
    let changed = new Set(); if (first) changed = merge(await hol([], 0), true);
    let send = dirtyItems(); do {
      const part = []; let gross = 0; while (send.length && part.length < 100 && (!part.length || gross + (send[0].d?.length || 0) < 700000)) { gross += send[0].d?.length || 0; part.push(send.shift()); }
      for (const i of part) if (i.k === 'strecke' && i.d) await fotoHoch(tk, JSON.parse(i.d).foto?.id); // erst das Foto, dann die Strecke
      if (token() !== tk) return; merge(await hol(part, first ? 0 : read('seit', 0)), false).forEach(c => changed.add(c));
    } while (send.length);
    for (const id of fehlt) { oben.delete(id); write('oben', read('oben', []).filter(q => q !== id)); await fotoHoch(tk, id); if (token() !== tk) return; }
    konto.at = Date.now(); konto.state = dirtyItems().length ? 'offen' : 'da'; tell(changed); if (konto.state === 'offen') again = true;
  } catch (e) { state(e.message === 'auth' ? 'abgelaufen' : e.message === 'data' || /td_(abgleich|foto) 4/.test(e.message) ? 'fehler' : 'offline'); if (konto.state !== 'abgelaufen') { clearTimeout(timer); timer = setTimeout(() => sync(), 30000); } }
  finally { busy = false; if (again) { again = false; later(400); } }
}
const oben = new Set();
async function fotoHoch(tk, id) { if (!id || oben.has(id) || read('oben', []).includes(id)) return; const b = await hole(id); if (!b) return; const r = await rpc('td_foto', { p_token: tk, p_id: id, p_data: await alsText(b) }, false, 60000); if (!r.ok) throw new Error(r.err === 'auth' ? 'auth' : 'data'); oben.add(id); write('oben', [...read('oben', []), id].slice(-80)); }
/** Foto einer Strecke: aus dem Browser, sonst von online. → Blob oder null */
export async function foto(id) { const b = await hole(id); if (b) return b; if (!token()) return null; try { const r = await rpc('td_foto', { p_token: token(), p_id: id }, false, 60000); if (!r.ok) return null; const n = ausText(r.data); await legeAb(id, n); return n; } catch { return null; } }
const TEXT = { name: 'Der Name braucht 2 bis 20 Zeichen.', pin: 'Die PIN braucht 4 bis 8 Ziffern.', wrong: 'Name und PIN passen nicht zusammen.', locked: 'Zu viele Versuche. Warte bitte 10 Minuten.', taken: 'Dieses Konto gibt es schon. Klick auf „Anmelden“.', full: 'Gerade sind keine neuen Konten möglich.' };
/** → { ok } | { unknown: true } | { text } */
export async function anmelden(name, pin, create) {
  try { const r = await rpc('td_join', { p_name: name, p_pin: pin, p_create: !!create }); if (r.err === 'unknown') return { unknown: true }; if (!r.ok) return { text: create && r.err === 'wrong' ? 'Diesen Namen gibt es schon, und die PIN passt nicht dazu. Nimm einen anderen Namen.' : TEXT[r.err] || 'Das hat nicht geklappt.' }; write('konto', { name: r.name, token: r.token }); write('seit', 0); write('oben', []); state('lädt'); await sync(true); return { ok: true }; } catch { return { text: 'Der Speicher ist gerade nicht erreichbar. Versuch es gleich noch einmal.' }; }
}
export async function abmelden(wipe) {
  const tk = token(); if (wipe && dirtyItems().length) { await sync(); if (dirtyItems().length) return false; }
  localStorage.removeItem(PRE + 'konto'); if (tk) rpc('td_logout', { p_token: tk }, true).catch(() => {});
  if (wipe) for (const k of ['garage', 'regal', 'strecken', 'entwurf', 'gegenstand', 'strecke', 'abgleich', 'seit', 'oben']) localStorage.removeItem(PRE + k);
  else { const m = meta(); for (const k in m) if (m[k].x) delete m[k]; else m[k].d = 1; write('abgleich', m); }
  konto.state = 'aus'; tell(new Set(wipe ? Object.keys(LISTS) : [])); return true;
}
addEventListener('storage', e => { const k = e.key?.startsWith(PRE) ? e.key.slice(PRE.length) : ''; if (LISTS[k]) tell(new Set([k])); if (k === 'konto') state(token() ? 'lädt' : 'aus'), token() && sync(); });
document.addEventListener('visibilitychange', () => { if (!token()) return; if (document.visibilityState === 'visible') sync(); else flush(); }); addEventListener('online', () => sync());
function flush() { const i = dirtyItems().filter(q => q.k !== 'strecke'); if (i.length && token() && JSON.stringify(i).length < 60000) rpc('td_abgleich', { p_token: token(), p_items: i, p_seit: Date.now() + 1e6 }, true).catch(() => {}); }
addEventListener('pagehide', flush);
