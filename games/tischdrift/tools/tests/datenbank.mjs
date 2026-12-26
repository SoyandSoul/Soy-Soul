// Die Datenbank der Werkstatt zum Testen auf dem eigenen Rechner: echtes Postgres (PGlite) mit server/werkstatt.sql, erreichbar wie bei Supabase.
// Vorher einmal in einem Ordner außerhalb des Repos: npm i @electric-sql/pglite   Dann: PGLITE=/pfad/node_modules/@electric-sql/pglite node datenbank.mjs [Port]
import http from 'node:http'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
const lib = process.env.PGLITE || '/home/claude/pg/node_modules/@electric-sql/pglite', { PGlite } = await import(lib + '/dist/index.js'), { pgcrypto } = await import(lib + '/dist/contrib/pgcrypto.js');
export async function datenbank() {
  const db = await PGlite.create({ extensions: { pgcrypto } }); await db.exec(`create schema extensions; create extension pgcrypto schema extensions; create role anon; create role authenticated; grant usage on schema public to anon, authenticated; set search_path = public, extensions;`);
  await db.exec(fs.readFileSync(fileURLToPath(new URL('../../server/werkstatt.sql', import.meta.url)), 'utf8'));
  /** Wie der Browser: nur als „anon“ und nur Funktionen */
  const rpc = async (fn, a = {}) => { if (!/^\w+$/.test(fn)) throw new Error('Name'); const k = Object.keys(a); return db.transaction(async t => { await t.exec('set local role anon'); return (await t.query(`select public.${fn}(${k.map((n, i) => `${n.replace(/\W/g, '')} => $${i + 1}`).join(', ')}) as r`, k.map(n => a[n] !== null && typeof a[n] === 'object' ? JSON.stringify(a[n]) : a[n]))).rows[0].r; }); };
  return { db, rpc };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { rpc } = await datenbank(), port = +process.argv[2] || 8765;
  http.createServer((q, s) => { let b = ''; q.on('data', d => { b += d; }); q.on('end', async () => { try { const r = await rpc(q.url.split('/').pop(), JSON.parse(b || '{}')); s.writeHead(200, { 'content-type': 'application/json' }); s.end(JSON.stringify(r)); } catch (e) { s.writeHead(400, { 'content-type': 'application/json' }); s.end(JSON.stringify({ message: e.message })); } }); }).listen(port, '127.0.0.1', () => console.log('bereit ' + port));
}
