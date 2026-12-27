// Motoren nach Geminis Bildern: Bausteine aus motorbilder.js, je Ausbaustufe angepasst. Neue Fassungen aus der Autowerkstatt („Modelle“, „Ins Spiel“) kommen übers Netz dazu.
import { Netz, baue, normalisiere } from './modell.js';
import { Blech } from './blech.js';
import { BILDER } from './motorbilder.js';
export const bildDa = m => !!(m.bild && BILDER[m.bild]); bildDa.fassung = 0;
const GRAU = '#8d9194', SCHW = '#232528', KALT = ['#8f9396', '#b9bcbd', null, null];
/** Stufe 0: grauer Guss, schwarze Schläuche, kleiner Lader, keine Strebe. Stufe 3: alles wie auf dem Bild, Lader und Trichter größer, Schläuche leuchten. */
function stufe(l, st) {
  return l.flatMap(t => {
    if (t.f === 'gruppe') return [{ ...t, teile: stufe(t.teile, st) }]; if (t.f === 'domstrebe') return st > 1 ? [t] : []; const o = { ...t };
    if (st < 1) { if (t.f === 'deckel') Object.assign(o, { c: GRAU, c2: undefined, streifen: [], kabel: SCHW }); if (t.f === 'filter') o.c = '#5c5f61'; } if (st < 2) { if (t.muffe) o.muffe = SCHW; if (t.f === 'kruemmer') o.c = st ? '#8f8378' : '#6b4a3a'; }
    if (t.f === 'turbo') { o.r = t.r * [.84, .92, 1, 1.1][st]; if (KALT[st]) o.kalt = KALT[st]; if (st > 2) o.kalt = '#d8a938'; } if (t.f === 'trichter' && st < 2) o.l = t.l * [.72, .86][st]; if (t.f === 'trichter' && st > 2) o.c = '#e1b23c'; for (const k in o) if (o[k] === undefined) delete o[k]; return [o];
  });
}
/** → { motor, umfeld: Netz, dreh: [{ netz, m, p, s, r }] }. Kühler, Strebe und alles mit umfeld bleiben stehen, wenn der Motor zittert */
export function bildTeile(m) { const M = { art: 'motor', teile: stufe(BILDER[m.bild], m.stufe) }, steht = t => t.umfeld || t.f === 'domstrebe' || t.f === 'kuehler', motor = new Netz(), umfeld = new Netz(); motor.drehteile = []; baue(M, { netz: motor, nur: t => !steht(t) }); baue(M, { netz: umfeld, nur: steht }); for (const N of [motor, umfeld]) tief(N); return { motor, umfeld, dreh: motor.drehteile }; }
/** nach unten dunkler, wie in einem echten Motorraum */
function tief(N) { for (let i = 0; i < N.pos.length; i += 3) { const k = .55 + .45 * Math.min(1, Math.max(0, (N.pos[i + 1] + .02) / .36)); for (let q = 0; q < 3; q++) N.col[i + q] *= k; } }
/** Boden, Wände und Dome ohne Kleinteile, die bringt das Bild mit */
export function schlichterRaum({ b, l, h, dx, dy, dz }) { const B = new Blech(); B.farbe('#1a1c1f', 1).quader(0, -.02, 0, b * 2, .02, l).quader(0, h * .46, -l * .5, b * 2, h * .94, .02); for (const s of [1, -1]) { B.farbe('#26292d', 1).quader(s * (b + .01), h * .44, 0, .03, h * .88, l); B.farbe('#30343a', 2).rohr([s * dx, 0, dz], [s * dx, dy - .02, dz], .135, .095, 12); } B.farbe('#17191b', 1).quader(0, h * .32, l * .5, b * 1.8, h * .62, .02); B.farbe('#9a9b97', 4).quader(0, h * .66, l * .5 - .02, b * 1.62, .03, .05); return B; }
/** Veröffentlichte Fassungen holen, ohne neue App. → true, wenn sich etwas geändert hat */
export async function holeBilder() {
  const O = globalThis.Capacitor?.isNativePlatform?.() ? 'https://soyandsoul.github.io/Soy-Soul/games/tischdrift/shared/modelle/eigene.json' : new URL('../../tischdrift/shared/modelle/eigene.json', import.meta.url).href;
  try { const r = await fetch(O, { cache: 'no-cache' }); if (!r.ok) return false; let n = 0; for (const o of await r.json()) if (BILDER[o.id]) { const m = normalisiere(o).modell; if (m?.art === 'motor') { BILDER[o.id] = m.teile; n++; } } if (n) bildDa.fassung++; return n > 0; } catch { return false; }
}
