// Handys (SCHLICHT) zeichnen auf „Automatisch“ das leichte Bild von v0.14: kein neues Licht, keine Nachbearbeitung, keine Messung, nur die Schärfe gibt nach, wenn es eng wird.
// Am PC gilt: Wie viel Grafik schafft das Gerät? Beim ersten Start einer Version wird hinter der Blende gemessen, was ein Bild wirklich kostet (mit Warten auf die Grafikkarte), und die passende Sprosse gewählt.
// Beim Fahren wacht takt() weiter. Alles wird gemerkt, der nächste Start beginnt also gleich richtig und nicht mit Ruckeln.
import { lies, schreib } from './speicher.js';
import { VERSION } from './version.js';
/** Sprossen: Stufe der Nachbearbeitung (nachbild.js), Anteil der Bildschärfe */
const finger = () => !!globalThis.matchMedia?.('(pointer: coarse)').matches || /[?&]schlicht\b/.test(globalThis.location?.search || '');
/** Steht beim Laden der Seite fest, weil davon abhängt, was überhaupt in den Schattierern steht (bild.js). Umstellen heißt neu laden */
export const schlicht = () => { const g = lies('einstellungen', {}), w = g?.v >= 4 ? g.grafik || 'auto' : 'auto'; return w === 'niedrig' || w === 'auto' && finger(); };
export const SCHLICHT = schlicht();
export const LEITER = SCHLICHT ? [[0, 1], [0, .86], [0, .74], [0, .63], [0, .53]] : [[3, 1], [2, 1], [2, .86], [2, .74], [1, .86], [1, .72], [1, .6], [0, .72], [0, .55]];
const ZIEL = 10.5; // ms je Bild beim Messen. 16,7 wären erlaubt, der Rest ist Luft für schwere Stellen und ein warmes Handy
/** Läuft das Spiel diesmal voraussichtlich mit Nachbearbeitung? Muss vor dem Anlegen der Leinwand feststehen */
export const mitNach = () => { if (SCHLICHT) return false; const g = lies('einstellungen', {})?.grafik || 'auto', m = lies('tempo', null); return g !== 'niedrig' && !(g === 'auto' && m?.v === VERSION && LEITER[m.i]?.[0] === 0); };
export class Tempo {
  constructor() { const m = lies('tempo', null); this.gut = 0; if (SCHLICHT) { /* bei jedem Start eine Sprosse schärfer versuchen, beim Fahren geht es nur abwärts */ this.i = m?.v === VERSION && LEITER[m.i] ? Math.max(0, m.i - 1) : 0; this.boden = LEITER.length; this.ms = null; this.fertig = true; } else if (m?.v === VERSION && LEITER[m.i]) { this.i = m.i; this.boden = m.b ?? 0; this.ms = m.ms; this.fertig = !!m.f; } else { this.i = 1; this.boden = 0; this.ms = null; this.fertig = false; } }
  get stufe() { return LEITER[this.i][0]; } get skala() { return LEITER[this.i][1]; }
  merke() { schreib('tempo', { v: VERSION, i: this.i, b: this.boden, ms: this.ms, f: this.fertig }); }
  /** Grafik neu gewählt: von vorn */
  neu() { if (SCHLICHT) { this.i = 0; schreib('tempo', null); return; } this.i = 1; this.boden = 0; this.fertig = false; this.ms = null; this.gut = 0; schreib('tempo', null); }
  /** Alle Sprossen von oben probieren, bis eine schnell genug ist. stelle(): Sprosse anwenden, male(): ein Bild zeichnen, warte(): auf die Grafikkarte warten */
  async messe(stelle, male, warte) {
    const oben = globalThis.matchMedia?.('(pointer: coarse)').matches ? 1 : 0; /* Auf dem Handy nie die vierfache Glättung, sie kostet Speicherbandbreite und macht warm */ const t0 = performance.now(), L = []; let i = oben; for (; i < LEITER.length; i++) { this.i = i; stelle(); let best = 1e9; for (let k = 0; k < 7; k++) { const t = performance.now(); male(); warte(); const ms = performance.now() - t; if (k > 1) best = Math.min(best, ms); if (ms > 90 && k > 0) { best = Math.min(best, ms); break; } } L.push(+best.toFixed(1)); if (best <= ZIEL || performance.now() - t0 > 2600) break; await new Promise(f => setTimeout(f, 0)); }
    /* Zeit abgelaufen: aus der letzten Messung schätzen, wie weit es noch hinunter muss */ i = Math.min(i, LEITER.length - 1); let ms = L.at(-1); while (ms > ZIEL && i < LEITER.length - 1) { const a = LEITER[i], b = LEITER[++i]; ms *= (b[1] / a[1]) ** 1.4 * (b[0] < a[0] ? .72 : 1); } this.i = i; this.boden = Math.max(oben, i - 1); this.ms = L; this.fertig = true; this.gut = 0; this.merke(); stelle();
  }
  /** m: Mittel in ms über 45 Bilder. → true, wenn sich die Sprosse geändert hat */
  takt(m, soll = 16.7) {
    if (m > soll * 1.11 && this.i < LEITER.length - 1) { this.schlecht = (this.schlecht || 0) + 1; if (this.schlecht < 2 && m < soll * 1.5) return false; /* ein einzelner Durchhänger zählt nicht */ this.schlecht = 0; if (this.hoch && performance.now() - this.hoch < 60000) this.boden = this.i + 1; /* eben erst hochgestuft und schon zu langsam: nicht noch einmal versuchen */ this.i += m > soll * 1.6 && this.i < LEITER.length - 2 ? 2 : 1; this.gut = 0; this.merke(); return true; }
    this.schlecht = 0; if (m < soll * 1.045 && this.i > this.boden && ++this.gut > 50) { this.gut = 0; this.i--; this.hoch = performance.now(); this.merke(); return true; } return false;
  }
}
