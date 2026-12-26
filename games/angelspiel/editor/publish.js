// Map-Editor: Änderungen mit einem Klick ins Spiel übernehmen (ein Commit im Repo, Website und App ziehen nach).
// Der Zugang ist ein GitHub-Schlüssel, der nur für dieses eine Repo gilt. Er bleibt in diesem Browser und geht nur an api.github.com.
const REPO = 'SoyandSoul/Soy-Soul', BRANCH = 'main', DIR = 'games/angelspiel/', API = 'https://api.github.com/repos/' + REPO + '/', KEY = 'angelspiel.editor.zugang';
export const KEY_URL = 'https://github.com/settings/personal-access-tokens/new?' + new URLSearchParams({ name: 'Angelspiel Map-Editor', description: 'Karten aus dem Map-Editor ins Spiel übernehmen', target_name: REPO.split('/')[0], expires_in: '90', contents: 'write' });
export const REPO_NAME = REPO.split('/')[1];
let mem = '';
export const getKey = () => { try { return mem || localStorage.getItem(KEY) || ''; } catch (e) { return mem; } };
export function setKey(k, keep) { mem = k; try { if (k && keep) localStorage.setItem(KEY, k); else localStorage.removeItem(KEY); } catch (e) { } }

export class PubError extends Error { constructor(code, msg) { super(msg); this.code = code; } }
async function call(path, { method = 'GET', body, raw, key = getKey() } = {}) {
  let r; try { r = await fetch(API + path, { method, cache: 'no-store', headers: { Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', Authorization: 'Bearer ' + key, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined }); } catch (e) { throw new PubError('net', 'Keine Verbindung zu GitHub. Prüf dein Internet und versuch es noch einmal.'); }
  if (r.status === 401) throw new PubError('key', 'Der Schlüssel ist ungültig oder abgelaufen. Leg bitte einen neuen an.');
  if (r.status === 403 && r.headers.get('x-ratelimit-remaining') === '0') throw new PubError('limit', 'GitHub macht gerade Pause. Versuch es in ein paar Minuten noch einmal.');
  if (r.status === 403 || r.status === 404) throw new PubError('rights', `Der Schlüssel darf hier nicht schreiben. Wähl beim Anlegen das Repo „${REPO_NAME}“ aus und bei „Contents“ die Stufe „Read and write“.`);
  if (r.status === 409 || r.status === 422) throw new PubError('conflict', 'Im Repo hat sich gerade etwas geändert.');
  if (!r.ok) throw new PubError('http', 'GitHub meldet einen Fehler (' + r.status + '). Versuch es gleich noch einmal.');
  return raw ? r.text() : r.json();
}
/* Prüft Lesen und Schreiben. Ein loser Blob ändert nichts am Repo. */
export async function testKey(key) { await call('git/blobs', { method: 'POST', key, body: { content: 'ok', encoding: 'utf-8' } }); return true; }
export const readFile = (path, sha) => call('contents/' + DIR + path + '?ref=' + sha, { raw: true });
export const head = async () => (await call('git/ref/heads/' + BRANCH)).object.sha;
/* build(sha) liefert die Dateien passend zum aktuellen Stand; kommt etwas dazwischen, wird mit dem neuen Stand noch einmal gebaut */
export async function publish(build, message) {
  for (let n = 0; ; n++) {
    const sha = await head(), files = await build(sha); if (!files.length) return { sha, n: 0 };
    try {
      const base = (await call('git/commits/' + sha)).tree.sha;
      const tree = await call('git/trees', { method: 'POST', body: { base_tree: base, tree: files.map(f => ({ path: DIR + f.path, mode: '100644', type: 'blob', content: f.text })) } });
      const c = await call('git/commits', { method: 'POST', body: { message, tree: tree.sha, parents: [sha] } });
      await call('git/refs/heads/' + BRANCH, { method: 'PATCH', body: { sha: c.sha, force: false } });
      return { sha: c.sha, n: files.length };
    } catch (e) { if (e.code !== 'conflict' || n >= 3) throw e; await new Promise(r => setTimeout(r, 700 * (n + 1))); }
  }
}
export const hash = s => { let a = 0x811c9dc5, b = 5381; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = (b * 33 + c) | 0; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
