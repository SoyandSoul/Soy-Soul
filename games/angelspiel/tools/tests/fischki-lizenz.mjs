// Prüft, welche Lizenzangaben die Fisch-KI durchlässt. Aufruf: node games/angelspiel/tools/tests/fischki-lizenz.mjs
import { readFileSync } from 'node:fs';
const { isFree } = await import('data:text/javascript,' + encodeURIComponent(readFileSync(new URL('../../pixelfisch/ki/frei.js', import.meta.url), 'utf8')));
const m = (n, l, c = '', cr = 'False') => ({ LicenseShortName: { value: n }, License: { value: l }, Categories: { value: c }, Copyrighted: { value: cr } });
const T = [
  ['alte Tafel', m('Public domain', 'pd', 'Esox lucius (illustrations)|PD-old-100-expired|Author died more than 100 years ago public domain images'), true],
  ['alte Tafel, auch US-Hinweis', m('Public domain', 'pd', 'PD US expired|PD-old-70-expired'), true],
  ['gemeinfrei ohne Kategorie', m('Public domain', 'pd'), true], ['CC0', m('CC0', 'cc0', 'CC-Zero', 'True'), true], ['selbst freigegeben', m('Public domain', 'pd', 'PD-self'), true],
  ['nur in den USA frei', m('Public domain', 'pd', 'PD US expired'), false], ['US-Behörde', m('Public domain', 'pd', 'PD US Government'), false], ['US-Fischereibehörde', m('Public domain', 'pd', 'PD USFWS'), false],
  ['CC BY-SA 4.0', m('CC BY-SA 4.0', 'cc-by-sa-4.0', '', 'True'), false], ['CC BY 2.0', m('CC BY 2.0', 'cc-by-2.0', '', 'True'), false], ['GFDL', m('GFDL', 'gfdl', '', 'True'), false], ['keine bekannten Einschränkungen', m('No restrictions', ''), false],
  ['Widerspruch', m('Public domain', 'cc-by-sa-4.0'), false], ['ohne Angaben', undefined, false], ['leer', {}, false]];
let bad = 0; for (const [n, x, want] of T) { const ok = isFree(x) === want; bad += !ok; console.log(ok ? 'ok    ' : 'FEHLER', n, '→', isFree(x) ? 'frei' : 'raus'); }
process.exit(bad ? 1 : 0);
