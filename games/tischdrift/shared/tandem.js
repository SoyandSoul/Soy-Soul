// Spielart „Tandem“: dicht am Vorfahrer bleiben und im gleichen Winkel driften. Ergebnis in Prozent. Reines Rechnen.
const { hypot, atan2, sin, cos, abs, min, max, PI } = Math, GRAD = PI / 180;
export const STUFEN = [{ id: 'meister', name: 'Meister', ab: 84 }, { id: 'gold', name: 'Gold', ab: 74 }, { id: 'silber', name: 'Silber', ab: 58 }, { id: 'bronze', name: 'Bronze', ab: 40 }];
/** Lage aus einer Geisterspur (20 Punkte je Sekunde) zur Zeit t, samt Tempo und Driftwinkel. → null nach dem Ende */
export function lage(spur, t) {
  const i = max(0, t) * 20, n = Math.floor(i), a = spur[n], b = spur[n + 1]; if (!b) return null; const f = i - n, dy = atan2(sin(b[2] - a[2]), cos(b[2] - a[2])), vx = (b[0] - a[0]) * 20, vz = (b[1] - a[1]) * 20, v = hypot(vx, vz), yaw = a[2] + dy * f, r = atan2(-vz, vx), slip = v > 10 ? atan2(sin(yaw - r), cos(yaw - r)) : 0;
  return { x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, y: a[3] + (b[3] - a[3]) * f, yaw, vx: t < 0 ? 0 : vx, vz: t < 0 ? 0 : vz, v, slip };
}
export class Tandem {
  constructor() { this.summe = 0; this.zeit = 0; this.jetzt = 0; this.quer = 0; this.abstand = 0; }
  /** Prozent bis jetzt */
  get stand() { return this.zeit > .2 ? Math.round(this.summe / this.zeit * 100) : 0; }
  /** k: eigenes Auto, g: Lage des Vorfahrers oder null, wenn er schon durch ist */
  takt(k, g, dt, zaehlt = true) {
    let p = 0; if (g) {
      const d = this.abstand = hypot(k.x - g.x, k.z - g.z), nah = d < 4 ? .75 : d <= 17 ? 1 : max(0, 1 - (d - 17) / 45), ks = atan2(sin(k.yaw - atan2(-k.vz, k.vx)), cos(k.yaw - atan2(-k.vz, k.vx))), ich = hypot(k.vx, k.vz) > 10 ? ks : 0;
      const w = abs(g.slip) > 12 * GRAD ? max(0, 1 - max(0, abs(ich - g.slip) - 8 * GRAD) / (40 * GRAD)) : 1; p = nah * (.5 + .5 * w); if (abs(g.slip) > 12 * GRAD && w > .5) this.quer += dt;
    }
    this.jetzt += (p - this.jetzt) * min(1, dt * 5); if (zaehlt) { this.summe += p * dt; this.zeit += dt; } return p;
  }
}
