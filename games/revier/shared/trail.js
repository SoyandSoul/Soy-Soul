// Rundenerkennung: aus einzelnen GPS-Punkten werden geschlossene Flächen.
// Dieselbe Logik läuft in der Android-App als LoopEngine.java – Änderungen immer in beiden Dateien,
// tests/engine-parity prüft, dass beide genau gleich rechnen.
//
// Regel: Sobald die Spur sich selbst kreuzt oder näher als closeR an eine ältere Stelle der eigenen Spur
// kommt, ist die Runde zu. Hin und zurück auf derselben Straße ergibt keine Fläche (minWidth).
export const DEFAULTS = {
  maxAcc: 35,        // m – ungenauere GPS-Punkte werden ignoriert
  minStep: 8,        // m – kleinere Bewegungen gelten als Stillstand
  closeR: 25,        // m – so nah muss man an die eigene Spur zurückkommen
  leaveR: 45,        // m – ab hier gilt die alte Spur als verlassen
  minLoop: 150,      // m – kürzeste Runde
  minArea: 500,      // m² – kleinste Fläche
  minWidth: 9,       // m – mittlere Breite, filtert Hin-und-zurück-Wege
  maxKmh: 300,       // schneller zählt nicht (Flugzeug, GPS-Sprünge)
  maxGapM: 3000,     // m – größere Lücke (z. B. Handy aus) beendet die Spur
  glitchMs: 180000,  // springt das GPS kürzer als das woandershin und zurück, geht die alte Spur weiter
  maxAgeMs: 86400000 // so lange kann eine Runde offen bleiben
};
const M = 111320;

export class LoopEngine {
  constructor(opts = {}) { this.o = { ...DEFAULTS, ...opts }; this.reset(); }
  reset() { this.stash = null; this._clear(); }
  _clear() { this.pts = []; this.claimIdx = 0; this.contact = false; this.bad = 0; this.kx = 0; }

  _push(lat, lon, t) {
    if (!this.pts.length) this.kx = M * Math.cos(lat * Math.PI / 180);
    const p = { lat, lon, t, x: lon * this.kx, y: lat * M, s: 0, c: 0 };
    const q = this.pts[this.pts.length - 1];
    if (q) {
      p.s = q.s + Math.hypot(p.x - q.x, p.y - q.y);
      const o = this.pts[0];                       // Kreuzprodukt relativ zum ersten Punkt (genauer)
      p.c = q.c + (q.x - o.x) * (p.y - o.y) - (p.x - o.x) * (q.y - o.y);
    }
    this.pts.push(p);
    return p;
  }

  // → { s: "ok"|"weak"|"still"|"jump"|"break", loop: [[lon,lat],…] | null }
  add(lat, lon, acc, t) {
    const o = this.o, pts = this.pts;
    if (acc > o.maxAcc) return { s: "weak", loop: null };
    if (!pts.length) { this._push(lat, lon, t); return { s: "ok", loop: null }; }
    const q = pts[pts.length - 1];
    const d = Math.hypot(lon * this.kx - q.x, lat * M - q.y);
    if (d < Math.max(o.minStep, Math.min(acc, 30) * 0.6)) return { s: "still", loop: null };
    const kmh = d / Math.max((t - q.t) / 1000, 0.5) * 3.6;
    if (kmh > o.maxKmh || d > o.maxGapM) {
      if (this._resume(lat, lon, t)) { const r = this.add(lat, lon, acc, t); return { s: "back", loop: r.loop }; }
      if (kmh > o.maxKmh && ++this.bad < 4) return { s: "jump", loop: null };
      if (!this.stash || pts.length >= 5) this.stash = { pts, claimIdx: this.claimIdx, contact: this.contact, kx: this.kx };
      this._clear(); this._push(lat, lon, t); return { s: "break", loop: null };
    }
    this.bad = 0;
    this._expire(t);
    if (!this.pts.length) { this.reset(); this._push(lat, lon, t); return { s: "break", loop: null }; }
    this._push(lat, lon, t);
    return { s: "ok", loop: this._detect() };
  }

  // Passt der Punkt wieder ans Ende der Spur von vor dem Sprung? Dann dort weitermachen.
  _resume(lat, lon, t) {
    const z = this.stash; if (!z) return false;
    const q = z.pts[z.pts.length - 1], d = Math.hypot(lon * z.kx - q.x, lat * M - q.y);
    if (t - q.t > this.o.glitchMs || d > this.o.maxGapM || d / Math.max((t - q.t) / 1000, 0.5) * 3.6 > this.o.maxKmh) return false;
    this.pts = z.pts; this.claimIdx = z.claimIdx; this.contact = z.contact; this.kx = z.kx; this.bad = 0; this.stash = null; return true;
  }

  _expire(t) {
    const min = t - this.o.maxAgeMs, pts = this.pts;
    if (pts[0].t >= min) return;
    let k = 0; while (k < pts.length && pts[k].t < min) k++;
    const old = pts; const rest = old.slice(k);
    const claim = Math.max(0, this.claimIdx - k), contact = this.contact;
    this.pts = [];
    for (const p of rest) this._push(p.lat, p.lon, p.t);
    this.claimIdx = claim; this.contact = contact;
  }

  _detect() {
    const o = this.o, pts = this.pts, n = pts.length - 1, P = pts[n], Q = pts[n - 1], O = pts[0];
    let minD = Infinity, hit = -1;
    for (let i = n - 2; i >= 0; i--) {
      const B = pts[i + 1];
      if (P.s - B.s < o.minLoop) continue;
      const A = pts[i];
      const d = crosses(Q, P, A, B) ? 0 : segDist(P, A, B);
      if (d < minD) minD = d;
      if (hit < 0 && d <= o.closeR && (!this.contact || i >= this.claimIdx)) {
        const area = Math.abs(P.c - B.c + (P.x - O.x) * (B.y - O.y) - (B.x - O.x) * (P.y - O.y)) / 2;
        const per = P.s - B.s + Math.hypot(P.x - B.x, P.y - B.y);
        if (area >= o.minArea && 2 * area / per >= o.minWidth) hit = i + 1;
      }
      if (hit >= 0) break;
    }
    if (hit >= 0) {
      const ring = simplify(pts, hit, n, 2.5);
      this.claimIdx = n; this.contact = true;
      return ring;
    }
    if (minD <= o.closeR) this.contact = true;
    else if (minD > o.leaveR) this.contact = false;
    return null;
  }

  // Spur seit der letzten geschlossenen Runde
  open() { return this.pts.slice(this.claimIdx).map(p => [p.lon, p.lat]); }
  openLength() { const a = this.pts; return a.length ? a[a.length - 1].s - a[this.claimIdx].s : 0; }
}

function segDist(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy;
  let t = l === 0 ? 0 : ((p.x - a.x) * dx + (p.y - a.y) * dy) / l;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}
function side(a, b, c) { return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x); }
function crosses(a, b, c, d) {
  const s1 = side(a, b, c), s2 = side(a, b, d), s3 = side(c, d, a), s4 = side(c, d, b);
  return ((s1 > 0) !== (s2 > 0)) && ((s3 > 0) !== (s4 > 0));
}
// Douglas-Peucker ohne Rekursion
function simplify(p, from, to, eps) {
  const keep = new Uint8Array(to - from + 1); keep[0] = keep[to - from] = 1;
  const st = [[from, to]];
  while (st.length) {
    const [a, b] = st.pop(); let best = 0, bi = -1;
    for (let i = a + 1; i < b; i++) { const d = segDist(p[i], p[a], p[b]); if (d > best) { best = d; bi = i; } }
    if (best > eps) { keep[bi - from] = 1; st.push([a, bi], [bi, b]); }
  }
  const out = [];
  for (let i = from; i <= to; i++) if (keep[i - from]) out.push([+p[i].lon.toFixed(6), +p[i].lat.toFixed(6)]);
  return out;
}
