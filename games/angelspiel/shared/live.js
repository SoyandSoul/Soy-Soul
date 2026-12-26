// Angelspiel – die App holt sich beim Start die neuesten Karten und die Gestaltung von der Website.
// Ohne Netz gilt die zuletzt geholte Fassung, sonst die mitgelieferte. Im Browser wird ganz normal geladen.
const LIVE = 'https://soyandsoul.github.io/Soy-Soul/games/angelspiel/', STORE = 'angelspiel.live.';
export const FORMAT = 1; // steigt, wenn Karten etwas brauchen, das ältere Apps nicht kennen (Feld "needs" in maps/index.json)
const inApp = typeof document !== 'undefined' && document.body && document.body.classList.contains('in-app');
let offline = false;
const hash = s => { let a = 5381; for (let i = 0; i < s.length; i++) a = (a * 33 + s.charCodeAt(i)) | 0; return a; };
async function local(path) { const r = await fetch(path, { cache: 'no-cache' }); if (!r.ok) throw new Error(path); return r.text(); }
async function remote(path) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 3500);
  try { const r = await fetch(LIVE + path + '?t=' + Date.now(), { cache: 'no-store', signal: c.signal }); if (!r.ok) return null; const s = await r.text(); JSON.parse(s); return s; } catch (e) { offline = true; return null; } finally { clearTimeout(t); }
}
export async function loadJson(path, ok = () => true) {
  let bundled = null; try { bundled = await local(path); } catch (e) { if (!inApp) throw e; }
  if (!inApp) return JSON.parse(bundled);
  const h = bundled ? hash(bundled) : 0; let s = offline ? null : await remote(path);
  if (s && ok(JSON.parse(s))) { try { localStorage.setItem(STORE + path, JSON.stringify({ h, s })); } catch (e) { } return JSON.parse(s); }
  try { const c = JSON.parse(localStorage.getItem(STORE + path)); if (c && c.h === h && ok(JSON.parse(c.s))) return JSON.parse(c.s); } catch (e) { } // h: nach einem App-Update zählt wieder das Mitgelieferte
  if (!bundled) throw new Error(path); return JSON.parse(bundled);
}
