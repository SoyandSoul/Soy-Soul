// Was man im Map-Editor mit dem Pinsel aufträgt: Boden, Bäume und Bodenwuchs auf einem Raster aus 4-m-Feldern, dazu gemaltes Wasser und das Wetter.
// Reines Rechnen, läuft auch in node. Gespeichert wird als kurzer Text aus Paaren „Wert.Anzahl“ zur Basis 36.
export const FELD = 4, EBENEN = ['boden', 'baum', 'gruen'];
const klemme = (v, a, b) => v < a ? a : v > b ? b : v, zahl = (v, a, b, d) => Number.isFinite(+v) && v !== null && v !== '' ? klemme(+v, a, b) : d;
/** Bodenarten zum Malen, Stelle in der Liste ist der Wert im Raster. 0: wie die Landschaft */
export const MALBODEN = ['', 'rasen', 'feldweg', 'schotter', 'sand', 'schnee', 'asphalt', 'matsch'];
/** Bäume und Bodenwuchs: Wert 1 heißt leer, danach je Art drei Dichten. je: Zahl je Feld bei wenig, mittel, viel */
export const MALBAUM = [['fichte', 'Fichten'], ['kiefer', 'Kiefern'], ['birke', 'Birken'], ['eiche', 'Eichen'], ['fichteS', 'Verschneite Fichten'], ['birkeK', 'Kahle Birken'], ['misch', 'Mischwald'], ['ahorn', 'Herbstbäume']];
export const MALGRUEN = [['gras', 'Gras', [5, 11, 18]], ['blume', 'Blumen', [2, 5, 9]], ['busch', 'Büsche', [.25, .6, 1.1]], ['farn', 'Farn', [1, 3, 5]], ['heide', 'Heide', [.4, .9, 1.6]], ['schilf', 'Schilf', [2, 5, 8]], ['weizen', 'Korn', [6, 12, 20]], ['strandgras', 'Strandgras', [3, 7, 12]], ['stein', 'Steine', [.12, .35, .8]], ['goldgras', 'Trockenes Gras', [4, 9, 15]], ['buschH', 'Herbstbüsche', [.25, .6, 1.1]]];
export const BAUMDICHTE = [.22, .55, .95], DICHTEN = ['wenig', 'mittel', 'dicht'];
export const malwert = (art, dichte) => 2 + art * 3 + dichte, ausWert = v => v < 2 ? null : [(v - 2) / 3 | 0, (v - 2) % 3];
const HOCH = { boden: MALBODEN.length - 1, baum: 1 + MALBAUM.length * 3, gruen: 1 + MALGRUEN.length * 3 };
export const rasterMass = (W, H) => [Math.ceil(W / FELD), Math.ceil(H / FELD)];
export function packe(A) { let s = '', i = 0; const n = A.length; while (i < n) { let j = i; while (j < n && A[j] === A[i]) j++; if (j === n && !A[i]) break; s += (s ? ',' : '') + A[i].toString(36) + '.' + (j - i).toString(36); i = j; } return s; }
export function entpacke(s, n, hoch = 255) { const A = new Uint8Array(n); if (typeof s !== 'string' || !s) return A; let i = 0; for (const p of s.split(',')) { const [v, m] = p.split('.'), w = parseInt(v, 36), k = parseInt(m, 36); if (!(k > 0) || !(w >= 0)) continue; const e = Math.min(n, i + k); if (w && w <= hoch) A.fill(w, i, e); i = e; if (i >= n) break; } return A; }
/** Gemaltes prüfen. null, wenn nichts gemalt ist */
export function normMal(m, W, H) { if (!m || typeof m !== 'object') return null; const [a, b] = rasterMass(W, H), o = {}; for (const e of EBENEN) { if (typeof m[e] !== 'string' || !/^[0-9a-z.,]{3,160000}$/.test(m[e])) continue; const t = packe(entpacke(m[e], a * b, HOCH[e])); if (t) o[e] = t; } return Object.keys(o).length ? o : null; }
/** Gemaltes Wasser: jede Fläche ist eine Reihe von Kreisen [x, z, r, x, z, r, …] mit einem gemeinsamen Wasserstand */
export const normWasser = (l, W, H) => (Array.isArray(l) ? l : []).slice(0, 24).map(k => { if (!Array.isArray(k)) return null; const o = []; for (let i = 0; i + 2 < k.length && o.length < 540; i += 3) if ([k[i], k[i + 1], k[i + 2]].every(v => Number.isFinite(+v))) o.push(Math.round(klemme(+k[i], -300, W + 300)), Math.round(klemme(+k[i + 1], -300, H + 300)), Math.round(klemme(+k[i + 2], 3, 420))); return o.length ? o : null; }).filter(Boolean);
/** Wetter und Sonnenstand über der Tagesstimmung. h: Sonnenhöhe in Grad (unter 0 Nacht), r: Himmelsrichtung, hell, nebel und wolken: 1 ist wie vorgesehen, regen und schnee 0 bis 1 */
export const WETTER = { h: null, r: null, hell: 1, nebel: 1, wolken: 1, regen: 0, schnee: null };
export function normWetter(w) { if (!w || typeof w !== 'object') return null; const o = { h: zahl(w.h, -12, 80, null), r: zahl(w.r, 0, 360, null), hell: zahl(w.hell, .4, 1.6, 1), nebel: zahl(w.nebel, 0, 6, 1), wolken: zahl(w.wolken, 0, 2, 1), regen: zahl(w.regen, 0, 1, 0), schnee: zahl(w.schnee, 0, 1, null) }; return Object.keys(WETTER).every(k => o[k] === WETTER[k]) ? null : o; }
/** Belag bei Regen: weniger Halt, kein Staub. Schnee, Eis und Wasser bleiben, wie sie sind */
export const nass = (b, r) => [5, 8, 9].includes(b.i) ? b : { ...b, mu: b.mu * (1 - r * ({ asphalt: .22, matsch: .10, sand: .02 }[b.g] ?? .12)), staub: b.staub * (1 - r) ** 2, roll: b.roll * (1 + r * .15) };
