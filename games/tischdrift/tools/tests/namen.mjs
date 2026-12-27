// Jeder id-Name darf auf einer Seite nur einmal vorkommen, auch zusammen mit der Anzeige aus fahren.js und steuerung.js. Aufruf: node games/tischdrift/tools/tests/namen.mjs
import { readFileSync, existsSync } from 'node:fs';
const W = new URL('../../', import.meta.url), lies = f => [...readFileSync(new URL(f, W), 'utf8').matchAll(/\bid="([\w-]+)"/g)].map(m => m[1]), hud = [...lies('werkstatt/fahren.js'), ...lies('werkstatt/steuerung.js')]; let schlecht = 0;
for (const f of ['index.html', 'werkstatt/index.html', 'werkstatt/strecken.html', 'werkstatt/gegenstaende.html', 'werkstatt/karte3d.html']) { if (!existsSync(new URL(f, W))) continue; const l = [...lies(f), ...hud], d = l.filter((n, i) => l.indexOf(n) !== i); schlecht += d.length; console.log(d.length ? 'FEHLER' : '  ok  ', f, d.join(' ')); }
process.exit(schlecht ? 1 : 0);
