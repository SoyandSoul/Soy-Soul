// Schonstufen für schwache Rechner und was passiert, wenn der Browser die 3D-Grafik abbricht (Grafiktreiber überlastet, Speicher voll, App lange im Hintergrund).
// px: höchste Zahl gezeichneter Bildpunkte, glatt: Kantenglättung, sch: Schattenkarte, d: Pflanzendichte
import { lies, schreib, vergiss } from './speicher.js';
export const SCHON = [{ px: 4.2e6, glatt: true, sch: 4096, d: 1 }, { px: 1.5e6, glatt: false, sch: 2048, d: .7 }, { px: 5e5, glatt: false, sch: 1024, d: .35 }];
/** Grafikkarte erkennen. Reine Softwaregrafik (Firmenrechner, Fernzugriff) → 2, einfache Intel-Grafik → 1, sonst 0 */
export const einschaetzen = n => /swiftshader|basic render|llvmpipe|softpipe|warp|virgl|svga3d/i.test(n) ? 2 : /intel/i.test(n) && !/iris|\barc\b/i.test(n) ? 1 : 0;
let karte; export function grafikkarte() {
  if (karte != null) return karte; karte = ''; try { const g = document.createElement('canvas').getContext('webgl2', { powerPreference: 'default' }); if (!g) return karte; const x = g.getExtension('WEBGL_debug_renderer_info'); karte = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER) || ''); g.getExtension('WEBGL_lose_context')?.loseContext(); } catch { } return karte;
}
const gemerkt = () => Math.min(2, Math.max(0, lies('schon', 0) | 0));
export const startStufe = () => lies('einstellungen', {})?.grafik === 'hoch' ? gemerkt() : Math.max(gemerkt(), einschaetzen(grafikkarte())); // „Hoch“ gewählt: der Schätzung nicht folgen
export const schonWeg = () => vergiss('schon');
export const grafikText = s => `${(grafikkarte().match(/ANGLE \((.*)\)$/)?.[1] || grafikkarte() || 'Grafikkarte unbekannt').replace(/\s*\(0x[0-9A-F]+\)/gi, '').replace(/ Direct3D.*$/, '')} · Schonstufe ${s}`;

/** Hinweis über allem, eigene Gestaltung, damit er in Spiel und Editoren gleich aussieht */
export function schirm(titel, text, knopf) {
  document.getElementById('grafikweg')?.remove(); const e = document.createElement('div'); e.id = 'grafikweg'; e.setAttribute('role', 'alert'); e.style.cssText = 'position:fixed;inset:0;z-index:99;display:grid;place-content:center;justify-items:center;gap:14px;padding:24px;text-align:center;background:#16292b;color:#f6eedb;font:500 17px/1.45 Bricolage,system-ui,sans-serif';
  const b = document.createElement('b'), p = document.createElement('div'); b.style.cssText = 'font-size:28px;line-height:1.15;font-weight:800'; b.textContent = titel; p.style.cssText = 'max-width:34em'; for (const z of [text].flat()) { const q = document.createElement('p'); q.style.margin = '0 0 .7em'; q.textContent = z; p.append(q); } e.append(b, p);
  if (knopf) { const k = document.createElement('button'), i = document.createElement('small'); k.style.cssText = 'font:inherit;font-weight:700;min-height:52px;padding:0 28px;border:0;border-radius:26px;background:#e4663a;color:#fff8ea;cursor:pointer'; k.textContent = 'Nochmal versuchen'; k.onclick = () => location.reload(); i.style.opacity = '.65'; i.textContent = grafikText(gemerkt()); e.append(k, i); } document.body.append(e); return e;
}
const HILFE = ['Der Browser hat die 3D-Grafik angehalten. Meist hilft es, alle Fenster des Browsers zu schließen und ihn neu zu öffnen.', 'Bleibt es dabei, muss in den Browser-Einstellungen unter „System“ die Grafik- oder Hardwarebeschleunigung an sein. Auf Firmenrechnern ist sie manchmal gesperrt, dann läuft das Spiel dort nicht, auf dem Handy aber schon.'];
export const keinBild = () => schirm('Hier geht gerade kein 3D', HILFE, true);
const zuletzt = () => { try { return JSON.parse(sessionStorage.getItem('rallye.neustart') || '[]').filter(t => Date.now() - t < 180000); } catch { return []; } };
/** Überwacht das Bild. Ausfall vor den Augen: eine Stufe sparsamer neu laden. Ausfall im Hintergrund: an Ort und Stelle weiter, sobald die Grafik wieder da ist */
export function wache(bild, canvas) {
  const neu = () => {
    if (!bild.aus) return; const Z = zuletzt(); if (Z.length >= 2) return keinBild(); try { sessionStorage.setItem('rallye.neustart', JSON.stringify([...Z, Date.now()])); } catch { return keinBild(); }
    schreib('schon', Math.min(2, bild.schon + 1)); schirm('Die Grafik ist ausgefallen', 'Es geht gleich mit weniger Details weiter.'); setTimeout(() => { const o = bild.ort?.(); o ? location.replace(location.pathname + o) : location.reload(); }, 1400);
  };
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); bild.aus = true; if (!document.hidden) neu(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && bild.aus) setTimeout(neu, 2500); });
  canvas.addEventListener('webglcontextrestored', () => { if (document.getElementById('grafikweg')) return; bild.aus = false; bild.wieder?.(); });
}
