// Test-Server: führt server/revier.sql in einem echten PostGIS aus und bildet die Supabase-Schnittstelle nach.
// Aufruf: PGHOST=… PGPORT=… PGUSER=postgres node server.mjs   (npm i pg)
import http from "http"; import fs from "fs"; import pg from "pg"; import { fileURLToPath } from "url";
const name = "revier_test", root = new pg.Client({ database: "postgres" }); await root.connect();
for (const u of ["anon", "authenticated"]) await root.query(`do $$ begin create role ${u}; exception when others then null; end $$`);
await root.query(`drop database if exists ${name}`); await root.query(`create database ${name}`); await root.end();
const db = new pg.Client({ database: name }); await db.connect();
const r = await db.query(fs.readFileSync(fileURLToPath(new URL("../server/revier.sql", import.meta.url)), "utf8")); const c = r.at(-1).rows[0];
await db.query("reset search_path"); await db.query("set role anon"); fs.writeFileSync("/tmp/revier-codes.json", JSON.stringify(c));
const H = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Content-Type": "application/json" }; let chain = Promise.resolve();
http.createServer((q, s) => { if (q.method === "OPTIONS") { s.writeHead(200, H); return s.end(); } let b = ""; q.on("data", d => b += d).on("end", () => { chain = chain.then(async () => { const fn = q.url.split("/").pop();
  try { const a = JSON.parse(b || "{}"), k = Object.keys(a); if (!/^revier_(join|sync|claim|track|avatar|since|spot|admin)$/.test(fn)) throw Error("404"); const x = await db.query(`select public.${fn}(${k.map((v, i) => `"${v}" => $${i + 1}`).join(",")}) j`, Object.values(a).map(v => v && typeof v === "object" ? JSON.stringify(v) : v)); if (/claim|track/.test(fn)) console.log(fn === "revier_claim" ? "CLAIM" : "TRACK", JSON.stringify(x.rows[0].j)); s.writeHead(200, H); s.end(JSON.stringify(x.rows[0].j)); }
  catch (e) { console.log("FEHLER", fn, e.message); s.writeHead(400, H); s.end(JSON.stringify({ message: e.message })); } }); }); }).listen(8799, () => console.log("bereit", JSON.stringify(c)));
