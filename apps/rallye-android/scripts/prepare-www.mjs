// Baut den Web-Teil der Android-App: kopiert Nordschotter (games/rallye) nach www/. Das Spiel liegt dort ganz oben, die Schrift unter assets/fonts/
// (spiel.css verweist auf ../../assets/fonts/, das endet im Browser der App genau dort).
//
// Aufruf (im Ordner apps/rallye-android):  node scripts/prepare-www.mjs
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = resolve(dirname(fileURLToPath(import.meta.url)), '..'), REPO = resolve(APP, '../..'), GAME = join(REPO, 'games/rallye'), WWW = join(APP, 'www');
const OHNE = new Set(['tools', 'server', 'UEBERGABE.md', 'README.md']);
const OHNEDATEI = /^(strecken-editor\.(html|js)|shared[\\/](bau3d|kartenbau|kartenwahl)\.js)$/; // Strecken baut man am PC auf der Website
const fail = m => { console.error('prepare-www: ' + m); process.exit(1); };
if (!existsSync(join(GAME, 'index.html'))) fail(`Spiel nicht gefunden: ${GAME}`);
rmSync(WWW, { recursive: true, force: true }); mkdirSync(join(WWW, 'assets/fonts'), { recursive: true });
cpSync(GAME, WWW, { recursive: true, filter: s => { const r = relative(GAME, s); return !r || !OHNE.has(r.split(sep)[0]) && !OHNEDATEI.test(r); } });
for (const f of ['bricolage-latin.woff2']) { const s = join(REPO, 'assets/fonts', f); if (!existsSync(s)) fail('Schriftdatei fehlt: ' + s); cpSync(s, join(WWW, 'assets/fonts', f)); }
for (const f of readdirSync(join(REPO, 'assets/fonts'))) if (/LICENSE/i.test(f)) cpSync(join(REPO, 'assets/fonts', f), join(WWW, 'assets/fonts', f));

// Die App kennt keine Ordner-Adressen: Jeder Link muss auf eine Datei zeigen, die es gibt
const fehler = [], gehe = d => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) { gehe(p); continue; } if (!e.name.endsWith('.html')) continue; for (const m of readFileSync(p, 'utf8').matchAll(/(?:href|src)="(\.[^"#?]*)/g)) { if (m[1] === '../../') continue; const z = join(dirname(p), m[1]); if (!existsSync(z) || statSync(z).isDirectory()) fehler.push(`${relative(WWW, p)}: ${m[1]}`); } } };
gehe(WWW); if (fehler.length) fail('Links ins Leere: ' + fehler.join(', '));
console.log('prepare-www: www/ fertig');
