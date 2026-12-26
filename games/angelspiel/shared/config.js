// Angelspiel – Spielgestaltung (Stil, Figur, Kamera): im Editor eingestellt, im Spiel benutzt.
// Reihenfolge: eigene Einstellungen in diesem Browser -> design.json (mit dem Spiel ausgeliefert) -> Standard
import { loadJson } from './live.js';
import { normalizeStyle, STYLE_DEFAULT } from './style.js';
import { normalizeChar } from './character.js';
import { normalizeCam } from './player.js';
export const KEYS = { style: 'angelspiel.style', char: 'angelspiel.char', cam: 'angelspiel.cam' };
const NORM = { style: normalizeStyle, char: normalizeChar, cam: normalizeCam };
export async function loadDesign(base = '') {
  let d = {}; try { d = await loadJson(base + 'design.json', x => x.format === 'angelspiel-design'); } catch (e) { }
  const out = { shipped: { style: normalizeStyle(d.style || STYLE_DEFAULT), char: normalizeChar(d.char), cam: normalizeCam(d.cam) } };
  for (const k in KEYS) { let v = null; try { v = JSON.parse(localStorage.getItem(KEYS[k])); } catch (e) { } out[k] = v ? NORM[k](v) : { ...out.shipped[k] }; }
  return out;
}
export function saveDesign(k, v) { try { localStorage.setItem(KEYS[k], JSON.stringify(v)); } catch (e) { } }
export function designFile(d) { return JSON.stringify({ format: 'angelspiel-design', version: 1, style: d.style, char: d.char, cam: d.cam }, null, 1); }
export function parseDesign(txt) { const d = JSON.parse(txt); if (d.format !== 'angelspiel-design') throw new Error('Keine Gestaltungs-Datei'); return { style: normalizeStyle(d.style), char: normalizeChar(d.char), cam: normalizeCam(d.cam) }; }
