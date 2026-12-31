// Macht aus dem fertigen Android-Projekt die Admin-App: eigene Kennung (läuft neben der normalen App), eigener Name, blaues Symbol.
// Aufruf nach dem Bau der normalen App:  node scripts/prepare-www.mjs --admin && node scripts/make-admin.mjs && npx cap sync android
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const APP = join(resolve(dirname(fileURLToPath(import.meta.url)), '..'), 'android/app');
const edit = (p, re, to, what) => { const s = readFileSync(p, 'utf8'); if (!re.test(s)) { console.error(`make-admin: ${what} nicht gefunden in ${p}`); process.exit(1); } writeFileSync(p, s.replace(re, to)); };
edit(join(APP, 'build.gradle'), /applicationId "de\.soyandsoul\.angelspiel(\.admin)?"/, 'applicationId "de.soyandsoul.angelspiel.admin"', 'applicationId');
const S = join(APP, 'src/main/res/values/strings.xml');
edit(S, /(<string name="app_name">)[^<]*/, '$1Angelspiel Admin', 'app_name'); edit(S, /(<string name="title_activity_main">)[^<]*/, '$1Angelspiel Admin', 'title_activity_main');
const V = join(APP, 'src/main/res/values'); let n = 0;
for (const f of readdirSync(V)) { const p = join(V, f), s = readFileSync(p, 'utf8'), t = s.replace(/(<color name="ic_launcher_background">)[^<]*/, '$1#2F6FDB'); if (t !== s) { writeFileSync(p, t); n++; } }
console.log(`make-admin: Kennung, Name und Symbolfarbe gesetzt (${n} Farbdatei${n === 1 ? '' : 'en'})`);
