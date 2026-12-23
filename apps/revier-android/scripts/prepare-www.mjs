// Kopiert games/revier nach www/ (ohne Admin, Server und Tests) und passt die Pfade für die App an.
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"; import { dirname, join, relative, resolve, sep } from "node:path"; import { fileURLToPath } from "node:url";
const APP = resolve(dirname(fileURLToPath(import.meta.url)), ".."), REPO = resolve(APP, "../.."), GAME = join(REPO, "games/revier"), WWW = join(APP, "www");
const fail = m => { console.error("prepare-www: " + m); process.exit(1); };
rmSync(WWW, { recursive: true, force: true }); mkdirSync(join(WWW, "fonts"), { recursive: true });
const SKIP = new Set(["admin", "server", "tests", "README.md"]);
cpSync(GAME, WWW, { recursive: true, filter: s => { const r = relative(GAME, s); return !r || !SKIP.has(r.split(sep)[0]); } });
for (const f of ["bricolage-latin.woff2", "LICENSE-bricolage-grotesque.txt"]) cpSync(join(REPO, "assets/fonts", f), join(WWW, "fonts", f));
const core = join(APP, "node_modules/@capacitor/core/dist/capacitor.js"); if (!existsSync(core)) fail("Capacitor fehlt – erst npm ci"); cpSync(core, join(WWW, "lib/capacitor.js"));
const edit = (f, pairs) => { const p = join(WWW, f); let s = readFileSync(p, "utf8"); for (const [a, b] of pairs) { if (!s.includes(a)) fail(`„${a}“ nicht in ${f} gefunden`); s = s.split(a).join(b); } writeFileSync(p, s); };
edit("shared/ui.css", [["../../../assets/fonts/", "../fonts/"]]);
edit("index.html", [["<body>", '<body class="in-app">'], ['<script src="lib/maplibre-gl.js"></script>', '<script src="lib/capacitor.js"></script>\n<script src="lib/maplibre-gl.js"></script>']]);
console.log("prepare-www: fertig");
