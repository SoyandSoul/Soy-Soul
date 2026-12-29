// Fahrgeräusch: ein ruhiges, leises Rollen für jeden Untergrund, nur vom Tempo und ein wenig vom Rutschen abhängig.
// Bewusst ohne Aufnahmen, Steinschlag und Unterschiede je Belag: Noah wollte es schlicht und leise (v0.15.2).
const klemme = (x, a, b) => Math.min(b, Math.max(a, x));
/** Lautstärke und Helligkeit aus Tempo und Rädern */
export function rollen(v, raeder, innen) {
  let am = 0, ru = 0; for (const r of raeder) if (r.boden) { am += .25; ru += klemme((r.rutsch - 1.5) / 10, 0, 1) / 4; }
  return { laut: am * klemme(v / 32, 0, 1) ** .8 * (1 + .35 * ru) * .22 * (innen ? .7 : 1), hell: (420 + klemme(v, 0, 45) * 14 + ru * 350) * (innen ? .55 : 1) };
}
export class Bodenklang {
  constructor(c, ziel, rausch) {
    this.c = c; this.g = c.createGain(); this.g.gain.value = 0; this.g.connect(ziel);
    this.f = c.createBiquadFilter(); this.f.type = 'lowpass'; this.f.Q.value = -3; this.f.frequency.value = 420; this.f.connect(this.g); try { this.f.frequency.automationRate = 'k-rate'; } catch { }
    const h = c.createBiquadFilter(); h.type = 'highpass'; h.Q.value = -3; h.frequency.value = 110; h.connect(this.f);
    const q = c.createBufferSource(); q.buffer = rausch; q.loop = true; q.connect(h); q.start(0, Math.random() * rausch.duration);
  }
  /** Einmal je Bild. Träge geregelt, damit nichts pumpt oder blubbert */
  takt(v, raeder, innen) { const t = this.c.currentTime, w = rollen(v, raeder, innen); this.g.gain.setTargetAtTime(w.laut, t, .14); this.f.frequency.setTargetAtTime(w.hell, t, .2); }
}
