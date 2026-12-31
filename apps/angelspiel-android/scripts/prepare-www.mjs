// Baut den Web-Teil der Android-App: kopiert das Angelspiel nach www/
// und passt die Pfade an, die auf der Website aus dem Spielordner herauszeigen.
//
// Aufruf (im Ordner apps/angelspiel-android):  node scripts/prepare-www.mjs [--admin]
// Ohne --admin fehlt der Testmodus ganz (admin.js ist dann nicht enthalten); mit --admin ist er da und eingeschaltet.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const REPO = resolve(APP, '../..');
const GAME = join(REPO, 'games/angelspiel');
const FONTS = join(REPO, 'assets/fonts');
const WWW = join(APP, 'www');

// Ordner im Spiel, die nicht in die App gehören (Map-Editor ist fürs PC, tools/ sind Hilfsskripte)
const SKIP_DIRS = new Set(['editor', 'tools', 'pixelfisch']);
const ADMIN = process.argv.includes('--admin');
const SKIP_FILES = new Set(['README.md', 'UEBERGABE.md', '.DS_Store', ...(ADMIN ? [] : ['admin.js'])]);
// Schrift, die index.html über ../../assets/fonts/ lädt, plus Lizenz
const FONT_FILES = ['bricolage-latin.woff2', 'LICENSE-bricolage-grotesque.txt'];

const fail = msg => { console.error(`prepare-www: ${msg}`); process.exit(1); };

if (!existsSync(join(GAME, 'index.html'))) fail(`Spiel nicht gefunden: ${GAME}`);

rmSync(WWW, { recursive: true, force: true });
mkdirSync(WWW, { recursive: true });

// 1) Spielordner kopieren (ohne editor/ und tools/)
cpSync(GAME, WWW, {
  recursive: true,
  filter: src => {
    const rel = relative(GAME, src);
    if (!rel) return true;
    const parts = rel.split(sep);
    if (parts.length === 1 && SKIP_DIRS.has(parts[0]) && statSync(src).isDirectory()) return false;
    if (SKIP_FILES.has(parts[parts.length - 1])) return false;
    return true;
  }
});

// 2) Schrift nach www/assets/fonts/
mkdirSync(join(WWW, 'assets/fonts'), { recursive: true });
for (const f of FONT_FILES) {
  const src = join(FONTS, f);
  if (!existsSync(src)) fail(`Schriftdatei fehlt: ${src}`);
  cpSync(src, join(WWW, 'assets/fonts', f));
}

// 3) index.html anpassen
const indexPath = join(WWW, 'index.html');
let html = readFileSync(indexPath, 'utf8');
const replaceAll = (from, to, required) => {
  if (!html.includes(from)) {
    if (required) fail(`"${from}" nicht in index.html gefunden – hat sich das Spiel geändert?`);
    return 0;
  }
  const n = html.split(from).length - 1;
  html = html.split(from).join(to);
  return n;
};
const nFont = replaceAll('../../assets/fonts/', 'assets/fonts/', true);
// Link zurück zur Website: in der App gibt es keine Website drumherum
const nHome = replaceAll('href="../../#games"', 'href="#"', false);
// Map-Editor ist nicht in der App enthalten
const nEdit = replaceAll('href="editor/"', 'href="#"', false) + replaceAll('href="pixelfisch/"', 'href="#"', false);

// Klasse "in-app" an <body>, damit das Spiel App-spezifisches Verhalten/CSS haben kann
const bodyRe = /<body(\s[^>]*)?>/i;
const m = html.match(bodyRe);
if (!m) fail('<body> nicht gefunden');
const attrs = m[1] || '';
let newBody;
const classRe = /\sclass\s*=\s*(["'])(.*?)\1/i;
const cm = attrs.match(classRe);
if (cm) {
  const classes = cm[2].split(/\s+/).filter(Boolean);
  if (!classes.includes('in-app')) classes.push('in-app');
  newBody = `<body${attrs.replace(classRe, ` class=${cm[1]}${classes.join(' ')}${cm[1]}`)}>`;
} else {
  newBody = `<body class="in-app"${attrs}>`;
}
if (ADMIN) newBody = newBody.replace('in-app', 'in-app admin-build');
html = html.replace(bodyRe, newBody);
writeFileSync(indexPath, html);

// 4) Prüfen: nichts im www/ darf mehr aus dem Ordner herauszeigen
const offenders = [];
const walk = dir => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) { walk(p); continue; }
    if (!/\.(html|js|mjs|css|json)$/.test(e.name) || e.name.endsWith('.min.js')) continue;
    const txt = readFileSync(p, 'utf8');
    if (/["'(]\.\.\/\.\.\//.test(txt)) offenders.push(relative(WWW, p));
  }
};
walk(WWW);
if (offenders.length) fail(`Pfade mit ../../ übrig in: ${offenders.join(', ')}`);

console.log(`prepare-www: www/ fertig (Schrift-Pfade: ${nFont}, Startseiten-Link: ${nHome}, Editor-Link: ${nEdit}, body.in-app gesetzt${ADMIN ? ', MIT Testmodus' : ', ohne Testmodus'})`);
