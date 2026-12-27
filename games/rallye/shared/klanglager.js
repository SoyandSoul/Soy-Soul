// Welcher Motor klingt wie? Eigene Klänge aus dem Motorklang-Editor (Spielstand, mit Konto auf allen Geräten) vor veröffentlichten (ton/motoren.json) vor Werksklängen.
import { lies, schreib, stand, merkeStand } from './speicher.js';
import { MOTOREN } from './teile.js';
import { normTon, fuerSynth, mitStufe, grundTon } from './motorton.js';
import { TOENE } from './motortoene.js';
const pruefe = o => { const r = {}; if (o && typeof o === 'object') for (const m of MOTOREN) if (o[m.id] && typeof o[m.id] === 'object') r[m.id] = normTon(o[m.id]); return r; };
let fuerAlle = pruefe(lies('toene.alle', {})); export const veroeffentlicht = id => fuerAlle[id] || null;
export const werksTon = id => TOENE[id] || grundTon(MOTOREN.find(m => m.id === id)), eigenerTon = id => stand.toene[id]?.ton || null;
/** Klang, der gerade im Spiel zu hören ist */
export const tonVon = id => eigenerTon(id) || fuerAlle[id] || werksTon(id);
/** m: motorwerte() */
export const synthTon = (m, ton = tonVon(m.id)) => fuerSynth(mitStufe(ton, m.stufe || 0), m);
export function sichereTon(id, ton) { stand.toene[id] = { t: Date.now(), ton: ton ? normTon(ton) : null }; return merkeStand(); }
/** Veröffentlichte Klänge holen, ohne neue App. → true, wenn sich etwas geändert hat */
export async function holeToene() {
  const O = globalThis.Capacitor?.isNativePlatform?.() ? 'https://soyandsoul.github.io/Soy-Soul/games/rallye/ton/motoren.json' : new URL('../ton/motoren.json', import.meta.url).href;
  try { const r = await fetch(O, { cache: 'no-cache' }); if (!r.ok) return false; const n = pruefe(await r.json()); if (JSON.stringify(n) === JSON.stringify(fuerAlle)) return false; fuerAlle = n; schreib('toene.alle', n); return true; } catch { return false; }
}
