// Fahrgeräusche je Untergrund: Rollen, Rutschen und Steinschlag aus echten Aufnahmen (ton/boden.mp3, gebaut mit tools/ton/boden.py, Herkunft in ton/QUELLEN.md).
// Jedes Rad bringt seinen Belag mit, so klingt es richtig, wenn nur zwei Räder im Gras laufen.
import { BODENPLAN as P } from './bodenplan.js';
const klemme = (v, a, b) => v < a ? a : v > b ? b : v;
/** Je Belag (i aus BELAG in strecke.js): Rollen, Rutschen, wie viele Steine gegen den Unterboden fliegen */
export const BODENTON = [
  /* Schotter   */ [{ kies: .95, kies2: .34, erde: .30 }, { rutsch: 1, kies2: .45 }, 1],
  /* Asphalt    */ [{ teer: .62 }, { quietsch: .42, quietsch2: .30, teer: .35 }, 0],
  /* Matsch     */ [{ matsch: .95, nass: .28, erde: .22 }, { matsch: .85, nass: .55 }, .12],
  /* Straßenrand*/ [{ kies: .75, kies2: .55, gras: .30 }, { rutsch: .9, kies2: .5 }, 1.2],
  /* Waldboden  */ [{ gras: .50, erde: .55, kies: .14 }, { gras: .65, rutsch: .28 }, .18],
  /* Wasser     */ [{ nass: 1.15, matsch: .30 }, { nass: .9 }, 0],
  /* Sand       */ [{ sand: .62, erde: .30 }, { sand: 1.05, rutsch: .12 }, .12],
  /* Rasen      */ [{ gras: .66, erde: .42 }, { gras: .95, rutsch: .12 }, .05],
  /* Schnee     */ [{ schnee: .92, eis: .14 }, { eis: .95, schnee: .40 }, .04],
  /* Tiefschnee */ [{ schnee: 1.15 }, { schnee: .95, eis: .45 }, 0],
  /* Düne       */ [{ sand: .95 }, { sand: 1.15 }, 0],
  /* Wiese      */ [{ gras: .75, erde: .42 }, { gras: .95, rutsch: .12 }, .06],
  /* Feldweg    */ [{ erde: .85, kies: .34, gras: .14 }, { rutsch: .62, erde: .45 }, .4],
];
const NAMEN = Object.keys(P).filter(k => k !== 'steine'), QUIETSCH = new Set(['quietsch', 'quietsch2']);
/** Lautstärke jeder Schleife aus Tempo und Rädern. Eigene Funktion, damit der Test sie ohne Ton prüfen kann */
export function mischung(v, raeder, nassAnteil = 0) {
  const roll = {}, rutsch = {}; let ru = 0, stein = 0; for (const k of NAMEN) roll[k] = rutsch[k] = 0; const rv = .62 * klemme(v / 24, 0, 1) ** .75;
  for (const r of raeder) { if (!r.boden) continue; const B = BODENTON[r.belag.i] || BODENTON[0], q = r.rutsch, s = klemme((q - 1.1) * .13, 0, 1) * .62, sq = klemme((q - 2.6) * .16, 0, 1) * .55; ru += q / 4; for (const k in B[0]) roll[k] += B[0][k] * rv * (1 - s * .5) / 4; for (const k in B[1]) rutsch[k] += B[1][k] * (QUIETSCH.has(k) ? sq * (1 - nassAnteil * .85) : s) / 4; if (r.belag.i === 1 && nassAnteil) roll.nass += .55 * nassAnteil * rv / 4; stein += B[2] * (v * .16 + q * .55) / 4; }
  return { roll, rutsch, ru, stein: Math.min(16, stein) };
}
export class Bodenklang {
  constructor(c, ziel) { this.c = c; this.ziel = ziel; this.S = null; this.bald = .3; }
  async lade(url) { const r = await fetch(url); if (!r.ok) throw new Error('Ton ' + r.status); this.baue(await this.c.decodeAudioData(await r.arrayBuffer())); }
  baue(buf) {
    const c = this.c; this.buf = buf; this.hell = c.createBiquadFilter(); this.hell.type = 'lowpass'; this.hell.frequency.value = 5000; this.hell.Q.value = .4; this.hell.connect(this.ziel); this.S = {};
    /* Rollen und Rutschen haben eigene Quellen, weil sie verschieden schnell laufen */ for (const art of ['roll', 'rutsch']) for (const k of NAMEN) { if (!BODENTON.some(B => B[art === 'roll' ? 0 : 1][k])) continue; const [a, l] = P[k][0], q = c.createBufferSource(), g = c.createGain(); q.buffer = buf; q.loop = true; q.loopStart = a; q.loopEnd = a + l; g.gain.value = 0; q.connect(g); g.connect(this.hell); q.start(0, a + Math.random() * l * .9); this.S[art + k] = { q, g, art, k, ph: Math.random() * 9 }; }
  }
  /** Einmal je Bild. nass: feuchte Straße 0..1 */
  takt(dt, v, raeder, innen, nass = 0) {
    if (!this.S) return; const c = this.c, t = c.currentTime, M = mischung(v, raeder, nass), f = innen ? .62 : 1; this.t = (this.t || 0) + dt;
    this.hell.frequency.setTargetAtTime(innen ? 1100 + v * 45 : 2600 + v * 330 + M.ru * 260, t, .08);
    for (const id in this.S) { const s = this.S[id], w = M[s.art][s.k] * f; s.g.gain.setTargetAtTime(w, t, w > s.w ? .035 : .07); s.w = w; if (w > .002) s.q.playbackRate.setTargetAtTime((s.art === 'roll' ? .74 + klemme(v, 0, 50) * .0125 : (QUIETSCH.has(s.k) ? .86 : .82) + klemme(M.ru, 0, 16) * .020) * (1 + .025 * Math.sin(this.t * .9 + s.ph)), t, .06); }
    // Steine unter dem Auto: zufällig verteilt, die meisten leise
    this.bald -= dt * M.stein; for (let n = 0; this.bald < 0 && n < 3; n++) { this.bald += -Math.log(1 - Math.random() * .98); this.stein((.03 + .30 * Math.random() ** 3) * klemme(v / 14 + M.ru * .05, .2, 1) * (innen ? 1.25 : 1), innen); } if (this.bald < 0) this.bald = .5;
  }
  stein(laut, innen) { const c = this.c, L = P.steine, [a, l] = L[Math.random() * L.length | 0], q = c.createBufferSource(), g = c.createGain(), t = c.currentTime + Math.random() * .02; q.buffer = this.buf; q.playbackRate.value = (innen ? .62 : .8) + Math.random() * .6; g.gain.value = laut; q.connect(g); if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.random() * 1.4 - .7; g.connect(p); p.connect(this.ziel); } else g.connect(this.ziel); q.start(t, a, l); }
}
