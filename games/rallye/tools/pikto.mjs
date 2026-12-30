// Baut shared/pikto.js aus den Material Design Icons von Pictogrammers (Apache 2.0, frei auch für Verkauftes).
// Nur die Zeichen aus tools/piktogramme.json kommen ins Spiel: links unser Name, rechts der Name in der Sammlung oder eine eigene Zeichnung als Pfad (Feld 24 mal 24) (pictogrammers.com/library/mdi).
//   npm pack @mdi/svg && tar xzf mdi-svg-*.tgz && node tools/pikto.mjs package/svg
import fs from 'node:fs'; const N = JSON.parse(fs.readFileSync(new URL('./piktogramme.json', import.meta.url))), von = process.argv[2], aus = {};
for (const [k, v] of Object.entries(N)) aus[k] = /^M\d/.test(v) ? v : / d="([^"]+)"/.exec(fs.readFileSync(`${von}/${v}.svg`, 'utf8'))[1];
fs.writeFileSync(new URL('../shared/pikto.js', import.meta.url), `// Piktogramme: Material Design Icons von Pictogrammers (pictogrammers.com), Lizenz Apache 2.0. Erzeugt mit tools/pikto.mjs, nicht von Hand ändern.
const Z = {\n${Object.entries(aus).map(([k, d]) => `  ${k}: '${d}',`).join('\n')}\n};
/** Zeichen als HTML. k: Name aus der Liste, art: zusätzliche Klasse */
export const pikto = (k, art = '') => Z[k] ? \`<svg class="pk \${art}" viewBox="0 0 24 24" aria-hidden="true"><path d="\${Z[k]}"/></svg>\` : '';
/** Leere Plätze <i data-pk="name"> in einer fertigen Seite füllen */
export const fuelle = (wo = document) => { for (const e of wo.querySelectorAll('[data-pk]')) { e.outerHTML = pikto(e.dataset.pk, e.className); } };
`); console.log(Object.keys(aus).length, 'Zeichen');
