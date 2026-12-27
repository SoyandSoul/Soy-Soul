// Freie Strecken: nur Start, Ziel und dazwischen beliebig viele Tore in fester Reihenfolge. Wie man von Tor zu Tor kommt, ist jedem selbst überlassen.
// Reines Rechnen. Ein Tor: { x, z, a (Blickrichtung wie yaw), b (Breite), tx, tz (Fahrtrichtung) }
const { hypot, atan2, cos, sin, PI, max, min } = Math;
export const TORBREITE = 22;

/** pts: Mitten der Tore in der Spielwelt, form: [[Drehung in Grad, Breite], …] */
export function baueTore(pts, form = [], rund = true) {
  const n = pts.length; if (n < 2) return null;
  const T = pts.map(([x, z], i) => {
    const v = rund || i ? pts[(i - 1 + n) % n] : null, h = rund || i < n - 1 ? pts[(i + 1) % n] : null; let tx = 0, tz = 0; for (const [p, q] of [[v, [x, z]], [[x, z], h]]) if (p && q) { const l = hypot(q[0] - p[0], q[1] - p[1]) || 1; tx += (q[0] - p[0]) / l; tz += (q[1] - p[1]) / l; }
    if (hypot(tx, tz) < .05) { const q = h || v; tx = q[0] - x; tz = q[1] - z; } const [d = 0, b = TORBREITE] = form[i] || [], a = atan2(-tz, tx) + d * PI / 180; return { x, z, a, b, tx: cos(a), tz: -sin(a) };
  });
  const s = T.map((t, i) => { const q = T[(i + 1) % n]; return hypot(q.x - t.x, q.z - t.z); }); if (!rund) s[n - 1] = 0; return { tore: T, s, laenge: s.reduce((a, b) => a + b, 0), rund: !!rund };
}
export const enden = t => [[t.x + t.tz * t.b / 2, t.z - t.tx * t.b / 2], [t.x - t.tz * t.b / 2, t.z + t.tx * t.b / 2]];
export const neuerTorLauf = () => ({ i: 0, naechstes: 1, runde: 0, weg: 0, anteil: 0, dist: 0, ab: 0, falsch: 0, fertig: false, x: NaN, z: NaN, durch: 0 });
/** Schneidet der Weg von (x0, z0) nach (x, z) das Tor? Ein halbes Auto daneben zählt noch. */
export function durchfahren(t, x0, z0, x, z) {
  const u0 = (x0 - t.x) * t.tx + (z0 - t.z) * t.tz, u = (x - t.x) * t.tx + (z - t.z) * t.tz; if (u0 * u > 0 || u0 === u) return false; const f = u0 / (u0 - u), qx = x0 + (x - x0) * f - t.x, qz = z0 + (z - z0) * f - t.z; return Math.abs(qx * t.tz - qz * t.tx) <= t.b / 2 + 1.5;
}
/** Ein Rechenschritt. i: zuletzt durchfahrenes Tor, naechstes: das jetzt dran ist */
export function verfolgeTore(L, W, x, z, runden = 1) {
  const n = W.tore.length; if (L.fertig) return L; if (L.x === L.x && durchfahren(W.tore[L.naechstes], L.x, L.z, x, z)) {
    L.i = L.naechstes; L.durch++; if (W.rund) { if (L.i === 0 && ++L.runde >= runden) L.fertig = true; L.naechstes = (L.i + 1) % n; } else if (L.i === n - 1) { L.fertig = true; L.runde = 1; } else L.naechstes++;
  }
  L.x = x; L.z = z; const T = W.tore[L.naechstes], bis = W.s.slice(0, L.i).reduce((a, b) => a + b, 0) + L.runde * (W.rund ? W.laenge : 0); L.weg = L.fertig ? W.laenge * (W.rund ? runden : 1) : bis + max(0, min(W.s[L.i], W.s[L.i] - hypot(T.x - x, T.z - z))); L.anteil = L.weg / (W.laenge * (W.rund ? runden : 1)); return L;
}
/** Aus einer dichten Linie wenige Tore machen */
export function ausduennen(pts, rund, abstand = 48) { const o = [pts[0]]; let s = 0; for (let i = 1; i < pts.length; i++) { s += hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (s >= abstand) { o.push(pts[i]); s = 0; } } if (!rund && s > 0) { if (s < abstand * .5 && o.length > 1) o.pop(); o.push(pts.at(-1)); } else if (rund && o.length > 2 && hypot(o.at(-1)[0] - o[0][0], o.at(-1)[1] - o[0][1]) < abstand * .5) o.pop(); return o.slice(0, 20); }
