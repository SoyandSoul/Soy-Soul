// Der Beifahrer: fertig gesprochene Sätze einer Männerstimme aus ton/stimme.mp3 (Herkunft: ton/QUELLEN.md, gebaut mit tools/ton/stimme.py).
// Während er spricht, wird der Motor leiser. Lässt sich die Datei nicht laden, spricht ersatzweise die Stimme des Geräts.
import { einst } from './speicher.js';
import { sprich, still } from './klang.js';
import { text } from './anzeige.js';
import { VERSION } from './version.js';
const LAUT = { leise: .34, normal: .55, laut: .85 }, WEITEN = [[50, 'n50'], [100, 'n100'], [150, 'n150'], [200, 'n200'], [300, 'n300']];
const TEXT = { kuppe: 'Kuppe', sprung: 'Achtung, Sprung', schmal: 'Vorsicht, eng', gerade: 'Lange Gerade, Vollgas', n50: 'Fünfzig', n100: 'Hundert', n150: 'Hundertfünfzig', n200: 'Zweihundert', n300: 'Dreihundert', schotter: 'Schotter', asphalt: 'Asphalt', matsch: 'Vorsicht, Matsch', sand: 'Vorsicht, Sand', schnee: 'Vorsicht, Schnee', rasen: 'Feldweg', los: 'Los!', ziel: 'Gleich im Ziel', gut: 'Gut gemacht', rekord: 'Neue Bestzeit' };
/** Schlüssel des Satzes zu einer Notiz. art: 'zahl' (Links drei) oder 'wort' (Eng links) */
export const satz = (n, art = einst.ansage) => n.art === 'kuppe' ? n.sprung ? 'sprung' : 'kuppe' : (art === 'wort' && n.grad > 1 ? 'w' : 'z') + (n.v > 0 ? 'l' : 'r') + n.grad + (n.lang ? 'a' : '') + (n.zu ? 'z' : '');
/** Entfernung bis zur nächsten Kurve als Satz, null wenn sie gleich folgt */
export const weite = m => m > 330 ? 'gerade' : m < 45 ? null : WEITEN.reduce((a, b) => Math.abs(b[0] - m) < Math.abs(a[0] - m) ? b : a)[1];
const wortlaut = k => TEXT[k] || text({ art: 'kurve', v: k[1] === 'l' ? 1 : -1, grad: +k[2], lang: k.includes('a', 3), zu: k.includes('z', 3) });
export class Beifahrer {
  constructor(klang) { this.k = klang; this.laeuft = []; this.bis = -1; this.zuletzt = []; }
  /** Beim ersten Bedarf laden. Entpackt wird mit 22 kHz, das spart die Hälfte Speicher */
  lade() {
    return this.p ??= (async () => { const hole = async n => { const r = await fetch(new URL('../ton/' + n + '?v=' + VERSION, import.meta.url)); if (!r.ok) throw new Error(n + ' ' + r.status); return r; }; const [plan, roh] = await Promise.all([hole('stimme.json').then(r => r.json()), hole('stimme.mp3').then(r => r.arrayBuffer())]), O = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext; let b; try { b = await new O(1, 1, 22050).decodeAudioData(roh.slice(0)); } catch { b = await this.k.ctx.decodeAudioData(roh); }
      // MP3 hängt vorn und hinten etwas Stille an, je nach Browser unterschiedlich viel
      this.vor = Math.max(0, Math.min(.06, b.duration - plan.lang)) * .5; const d = b.getChannelData(0), g = .02; let i = 0; while (i < d.length && Math.abs(d[i]) < g) i++; const erst = i / b.sampleRate, soll = Object.values(plan.satz)[0][0]; this.vor = Math.max(0, Math.min(.12, erst - soll - .012)); this.plan = plan.satz; this.buf = b; return true; })().catch(() => { this.p = null; return false; });
  }
  /** Sätze nacheinander sprechen. Läuft noch etwas Langes, wird es weich abgebrochen: eine alte Ansage nützt nichts mehr */
  sag(liste) {
    liste = liste.filter(Boolean); this.zuletzt = liste; if (!liste.length || !einst.stimme || !einst.ton) return; const c = this.k.ctx; if (!this.buf || !c || c.state !== 'running') { this.lade(); if (!this.p || !c) return; if (!this.buf) sprich(liste.map(wortlaut).join(', ')); return; }
    if (!this.aus) { this.aus = c.createGain(); this.aus.connect(this.k.ausgang); } this.aus.gain.value = LAUT[einst.stimmlaut] || LAUT.normal; const t = c.currentTime; if (this.bis - t > .9) this.stopp(.05); let w = Math.max(t + .02, this.bis + .05);
    for (const k of liste) { const p = this.plan[k]; if (!p) continue; const q = c.createBufferSource(), g = c.createGain(); q.buffer = this.buf; q.connect(g); g.connect(this.aus); q.start(w, p[0] + this.vor, p[1] + .03); this.laeuft.push({ q, g }); q.onended = () => { this.laeuft = this.laeuft.filter(e => e.q !== q); }; w += p[1] + .05; } this.bis = w; this.k.leiser = w + .1;
  }
  stopp(lang = .08) { const t = this.k.ctx?.currentTime || 0; for (const { q, g } of this.laeuft) { g.gain.setTargetAtTime(0, t, lang / 3); try { q.stop(t + lang); } catch { } } this.laeuft = []; this.bis = t + lang; this.k.leiser = 0; still(); }
}
