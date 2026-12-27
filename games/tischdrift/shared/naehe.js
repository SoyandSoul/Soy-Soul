// Wie knapp fährt das Auto an etwas vorbei? Abstand der Karosserie zu Hindernissen und zur Tischkante in der Ebene. Reines Rechnen.
const { hypot, abs, min, max, cos, sin } = Math;
const PUNKTE = [[3.5, 1.5], [3.5, -1.5], [-3.5, 1.5], [-3.5, -1.5], [1.2, 1.55], [1.2, -1.55], [-1.2, 1.55], [-1.2, -1.55]];
const strecke = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = max(0, min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return hypot(x - a[0] - t * dx, z - a[1] - t * dz); };
/** Abstand eines Punkts zu einem Hindernis (Formen wie in physics.js) */
export function zu(c, x, z) {
  if (c.type === 'circle') return max(0, hypot(x - c.x, z - c.z) - c.r); if (c.type === 'box') { const co = cos(c.yaw || 0), si = sin(c.yaw || 0), dx = x - c.x, dz = z - c.z; return hypot(max(0, abs(dx * co - dz * si) - c.hx), max(0, abs(dx * si + dz * co) - c.hz)); }
  let m = 1e9; for (let i = 0, j = c.pts.length - 1; i < c.pts.length; j = i++) m = min(m, strecke(x, z, c.pts[j], c.pts[i])); return m;
}
const weit = c => c.type === 'circle' ? c.r : c.type === 'box' ? hypot(c.hx, c.hz) : c.weit ??= max(...c.pts.map(q => hypot(q[0] - c.x, q[1] - c.z)));
/** Merkt sich je Hindernis, wie nah das driftende Auto kam. takt() → { art, abstand }, sobald es heil vorbei ist, sonst null */
export class Naehe {
  constructor(colliders, kanten = [], grenze = 1.7) { this.c = colliders.filter(c => !c.mass); for (const c of this.c) if (c.type === 'poly' && c.x === undefined) { c.x = c.pts.reduce((a, p) => a + p[0], 0) / c.pts.length; c.z = c.pts.reduce((a, p) => a + p[1], 0) / c.pts.length; } this.k = kanten; this.grenze = grenze; this.nah = new Map(); this.sperre = new Map(); this.t = 0; this.n = 0; }
  leer() { this.nah.clear(); }
  takt(k, quer, dt) {
    this.t += dt; if (++this.n % 3) return null; const co = cos(k.yaw), si = sin(k.yaw), P = PUNKTE.map(([a, b]) => [k.x + a * co + b * si, k.z - a * si + b * co]); let gut = null;
    const pruefe = (o, d, art) => { const m = this.nah.get(o); if (d < this.grenze) { if (quer || m) this.nah.set(o, { d: min(d, m?.d ?? 9), quer: (m?.quer || 0) + (quer ? dt * 3 : 0) }); } else if (m && d > this.grenze + 1) { this.nah.delete(o); if (m.quer > .04 && !(this.sperre.get(o) > this.t)) { this.sperre.set(o, this.t + 2.5); gut = { art, abstand: m.d }; } } };
    for (const c of this.c) { if (abs(c.x - k.x) > weit(c) + 8 || abs(c.z - k.z) > weit(c) + 8) { if (this.nah.has(c)) pruefe(c, 9, 'ding'); continue; } let d = 9; for (const [x, z] of P) d = min(d, zu(c, x, z)); pruefe(c, d, 'ding'); }
    for (const e of this.k) { let d = 9; for (const [x, z] of P) d = min(d, strecke(x, z, ...e)); pruefe(e, d, 'kante'); } return gut;
  }
}
