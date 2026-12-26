// Streckenlogik: Linie glätten, Ränder und Engstellen berechnen, Strecken vorschlagen, Fortschritt im Rennen verfolgen.
// Reine Rechnung ohne DOM. Alles in Spielzentimetern auf dem Tisch, Punkte als [x, z].
const { min, max, abs, hypot, floor, ceil, sqrt, PI } = Math;
const klemme = (v, a, b) => min(b, max(a, v));

// ---------- Geometrie ----------
export function inPoly(P, x, z) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [d, e] = P[j]; if (b > z !== e > z && x < (d - a) * (z - b) / (e - b) + a) c = !c; } return c; }
const zuStrecke = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = klemme(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1), px = a[0] + t * dx, pz = a[1] + t * dz; return [hypot(x - px, z - pz), px, pz]; };
const kanten = polys => polys.flatMap(P => P.map((p, i) => [p, P[(i + 1) % P.length]]));

/** Weiche Kurve durch die Punkte, gleichmäßig alle `schritt` cm. → { p: [{x,z,tx,tz,s,k}], laenge, rund } */
export function kurve(pts, rund, schritt = 1) {
  const n = pts.length; if (n < (rund ? 3 : 2)) return null; const roh = [], at = i => rund ? pts[(i + n) % n] : pts[klemme(i, 0, n - 1)];
  for (let i = 0; i < (rund ? n : n - 1); i++) {
    let [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; if (!rund && i === 0) a = [2 * b[0] - c[0], 2 * b[1] - c[1]]; if (!rund && i === n - 2) d = [2 * c[0] - b[0], 2 * c[1] - b[1]];
    // zentripetal, damit keine Schleifen an engen Punkten entstehen
    const t1 = sqrt(hypot(b[0] - a[0], b[1] - a[1])) || 1e-3, t2 = t1 + (sqrt(hypot(c[0] - b[0], c[1] - b[1])) || 1e-3), t3 = t2 + (sqrt(hypot(d[0] - c[0], d[1] - c[1])) || 1e-3), m = max(4, ceil(hypot(c[0] - b[0], c[1] - b[1]) / .5));
    for (let q = 0; q < m; q++) { const t = t1 + (t2 - t1) * q / m, L = (u, v, x, y) => [0, 1].map(e => ((y - t) * u[e] + (t - x) * v[e]) / (y - x)); const A1 = L(a, b, 0, t1), A2 = L(b, c, t1, t2), A3 = L(c, d, t2, t3); roh.push(L(L(A1, A2, 0, t2), L(A2, A3, t1, t3), t1, t2)); }
  }
  roh.push(rund ? roh[0] : pts[n - 1]);
  let ges = 0; const s = [0]; for (let i = 1; i < roh.length; i++) s.push(ges += hypot(roh[i][0] - roh[i - 1][0], roh[i][1] - roh[i - 1][1]));
  const N = max(rund ? 8 : 4, round(ges / schritt)), p = []; let j = 0;
  for (let i = 0; i < (rund ? N : N + 1); i++) { const z = ges * i / N; while (j < s.length - 2 && s[j + 1] < z) j++; const u = (z - s[j]) / (s[j + 1] - s[j] || 1); p.push({ x: roh[j][0] + (roh[j + 1][0] - roh[j][0]) * u, z: roh[j][1] + (roh[j + 1][1] - roh[j][1]) * u, s: z }); }
  const M = p.length, g = i => rund ? p[(i + M) % M] : p[klemme(i, 0, M - 1)];
  p.forEach((q, i) => { const a = g(i - 1), b = g(i + 1), l = hypot(b.x - a.x, b.z - a.z) || 1; q.tx = (b.x - a.x) / l; q.tz = (b.z - a.z) / l; });
  p.forEach((q, i) => { const a = g(i - 3), b = g(i + 3), d = (6 * ges / N) || 1; q.k = (a.tx * b.tz - a.tz * b.tx) / d; });
  return { p, laenge: ges, rund: !!rund };
}
const round = Math.round;

/** Platz links und rechts der Linie bis zum nächsten Hindernis oder Rand. Ergänzt q.l, q.r (höchstens weite) und q.nah (kleinster Abstand). */
export function platz(K, weite, hindernisse, flaeche) {
  const segs = kanten([...hindernisse, ...(flaeche ? [flaeche] : [])]), reich = weite;
  for (const q of K.p) {
    let l = reich, r = reich, nah = 1e9; const nx = q.tz, nz = -q.tx; // links in Fahrtrichtung
    for (const [a, b] of segs) {
      if (min(a[0], b[0]) > q.x + reich || max(a[0], b[0]) < q.x - reich || min(a[1], b[1]) > q.z + reich || max(a[1], b[1]) < q.z - reich) continue;
      nah = min(nah, zuStrecke(q.x, q.z, a, b)[0]);
      const ex = b[0] - a[0], ez = b[1] - a[1], D = nx * -ez + nz * ex; if (abs(D) < 1e-9) continue; const dx = a[0] - q.x, dz = a[1] - q.z, t = (dx * -ez + dz * ex) / D, u = (nx * dz - nz * dx) / D;
      if (u >= 0 && u <= 1) { if (t >= 0) l = min(l, t); else r = min(r, -t); }
    }
    const drin = hindernisse.some(P => inPoly(P, q.x, q.z)) || (flaeche && !inPoly(flaeche, q.x, q.z)); q.l = drin ? 0 : l; q.r = drin ? 0 : r; q.nah = drin ? 0 : nah;
  }
  return K;
}
/** Ränder der Strecke: halbe Weite, aber nie durch ein Hindernis, nie über ein Nachbarstück der eigenen Strecke und
 *  innen in engen Kurven schmaler, damit sich das Band nicht überschlägt. → { links, rechts } */
export function raender(K, weite) {
  const h = weite / 2, n = K.p.length, seite = [new Float64Array(n), new Float64Array(n)], fern = weite * 1.7;
  K.p.forEach((q, i) => {
    let l = min(h, (q.l ?? h) - .5), r = min(h, (q.r ?? h) - .5); const e = abs(q.k) > .02 ? .86 / abs(q.k) : 1e9, nx = q.tz, nz = -q.tx;
    // Innenseite der Kurve ist die, zu der sich die Richtung dreht
    const a = K.rund ? K.p[(i + 1) % n] : K.p[min(n - 1, i + 1)], innen = a.tx * nx + a.tz * nz > 0; if (innen) l = min(l, e); else r = min(r, e);
    for (let j = 0; j < n; j += 2) { const d = abs(i - j); if ((K.rund ? min(d, n - d) : d) < fern) continue; const p = K.p[j], dx = p.x - q.x, dz = p.z - q.z, w = dx * nx + dz * nz; if (abs(w) > weite || abs(dx * q.tx + dz * q.tz) > 2 || abs(q.tx * p.tz - q.tz * p.tx) > .6) continue; if (w > 0) l = min(l, w / 2 - .35); else r = min(r, -w / 2 - .35); }
    seite[0][i] = max(1.6, l); seite[1][i] = max(1.6, r);
  });
  const [L, R] = seite.map(v => { const u = 12, m = v.map((_, i) => { let m = 1e9; for (let d = -u; d <= u; d++) m = min(m, v[K.rund ? (i + d + n) % n : klemme(i + d, 0, n - 1)] + abs(d) * .45); return m; }); return m.map((_, i) => { let s = 0; for (let d = -3; d <= 3; d++) s += m[K.rund ? (i + d + n) % n : klemme(i + d, 0, n - 1)]; return min(m[i] + .4, s / 7); }); });
  return { links: K.p.map((q, i) => [q.x + q.tz * L[i], q.z - q.tx * L[i]]), rechts: K.p.map((q, i) => [q.x - q.tz * R[i], q.z + q.tx * R[i]]) };
}
/** Stellen, an denen es eng wird. art: 'zu' (Auto passt nicht), 'eng', 'knick' (Kurve enger als das Auto lenken kann) */
export function engstellen(K, auto = 3.1) {
  const out = []; const art = q => q.nah < auto / 2 + .25 || q.l + q.r < auto + 1 ? 'zu' : q.l + q.r < auto * 2.6 ? 'eng' : abs(q.k) > 1 / 6 ? 'knick' : '';
  K.p.forEach((q, i) => { const a = art(q), v = out.at(-1); if (!a) return; if (v && v.art === a && i - v.bis < 6) v.bis = i; else out.push({ art: a, von: i, bis: i }); }); return out;
}

/** Freihandlinie → wenige Stützpunkte */
export function ausStrich(pts, rund, abstand = 13) {
  if (pts.length < 2) return pts; let q = pts.slice(); if (rund && hypot(q[0][0] - q.at(-1)[0], q[0][1] - q.at(-1)[1]) < abstand) q.pop();
  for (let k = 0; k < 6; k++) q = q.map((p, i) => { const a = rund ? q[(i - 1 + q.length) % q.length] : q[max(0, i - 1)], b = rund ? q[(i + 1) % q.length] : q[min(q.length - 1, i + 1)]; return !rund && (i === 0 || i === q.length - 1) ? p : [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4]; });
  return verteile(q, rund, abstand);
}
function verteile(q, rund, abstand) { // gleichmäßig neu setzen
  const w = rund ? [...q, q[0]] : q, s = [0]; for (let i = 1; i < w.length; i++) s.push(s[i - 1] + hypot(w[i][0] - w[i - 1][0], w[i][1] - w[i - 1][1]));
  const L = s.at(-1), n = max(rund ? 4 : 2, round(L / abstand)), out = []; let j = 0; for (let i = 0; i < (rund ? n : n + 1); i++) { const z = L * i / n; while (j < s.length - 2 && s[j + 1] < z) j++; const u = (z - s[j]) / (s[j + 1] - s[j] || 1); out.push([w[j][0] + (w[j + 1][0] - w[j][0]) * u, w[j][1] + (w[j + 1][1] - w[j][1]) * u]); } return out;
}

// ---------- Freie Fläche als Raster ----------
export class Raster {
  constructor(hindernisse, flaeche, zelle = 2) {
    const xs = flaeche.map(p => p[0]), zs = flaeche.map(p => p[1]); this.c = zelle; this.x0 = min(...xs) - zelle; this.z0 = min(...zs) - zelle; this.w = ceil((max(...xs) - this.x0) / zelle) + 2; this.h = ceil((max(...zs) - this.z0) / zelle) + 2;
    const segs = kanten([...hindernisse, flaeche]); this.d = new Float32Array(this.w * this.h);
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) { const x = this.x0 + i * zelle, z = this.z0 + j * zelle; if (!inPoly(flaeche, x, z) || hindernisse.some(P => inPoly(P, x, z))) continue; let m = 1e9; for (const [a, b] of segs) { if (min(a[0], b[0]) - x > m || x - max(a[0], b[0]) > m || min(a[1], b[1]) - z > m || z - max(a[1], b[1]) > m) continue; m = min(m, zuStrecke(x, z, a, b)[0]); } this.d[j * this.w + i] = m; }
  }
  abstand(x, z) { const u = (x - this.x0) / this.c, v = (z - this.z0) / this.c, i = floor(u), j = floor(v); if (i < 0 || j < 0 || i >= this.w - 1 || j >= this.h - 1) return 0; const a = u - i, b = v - j, k = j * this.w + i, d = this.d; return (d[k] * (1 - a) + d[k + 1] * a) * (1 - b) + (d[k + this.w] * (1 - a) + d[k + this.w + 1] * a) * b; }
  hang(x, z) { const e = this.c; return [this.abstand(x + e, z) - this.abstand(x - e, z), this.abstand(x, z + e) - this.abstand(x, z - e)]; }
  frei(a, b, need) { const L = hypot(b[0] - a[0], b[1] - a[1]), n = ceil(L / this.c); for (let i = 0; i <= n; i++) if (this.abstand(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) < need) return false; return true; }
  // Schon verlegte Stücke belegen ihre Umgebung, damit der Rückweg eine eigene Spur sucht
  belege(weg, radius) { this.voll ??= new Float32Array(this.d.length); const r = ceil(radius / this.c); for (const [x, z] of verteile(weg, false, this.c * 1.5)) { const i = round((x - this.x0) / this.c), j = round((z - this.z0) / this.c); for (let q = -r; q <= r; q++) for (let p = -r; p <= r; p++) { const a = i + p, b = j + q; if (a >= 0 && b >= 0 && a < this.w && b < this.h && p * p + q * q <= r * r) this.voll[b * this.w + a] = 1; } } }
  leere() { this.voll?.fill(0); }
  offen(a, b) { if (!this.voll) return true; const L = hypot(b[0] - a[0], b[1] - a[1]), n = ceil(L / this.c); let v = 0; for (let i = 0; i <= n; i++) v += this.voll[round((a[1] + (b[1] - a[1]) * i / n - this.z0) / this.c) * this.w + round((a[0] + (b[0] - a[0]) * i / n - this.x0) / this.c)] || 0; return v * this.c < 14; }
  // Kürzester Weg mit Vorliebe für viel Platz (A*)
  weg(a, b, need) {
    if (this.frei(a, b, need + 2) && this.offen(a, b)) return [a, b]; const W = this.w, id = p => klemme(round((p[1] - this.z0) / this.c), 0, this.h - 1) * W + klemme(round((p[0] - this.x0) / this.c), 0, W - 1), S = id(a), Z = id(b); if (this.d[S] < need || this.d[Z] < need) return null;
    const zx = Z % W, zy = floor(Z / W), g = new Float32Array(W * this.h).fill(1e9), von = new Int32Array(W * this.h).fill(-1), heap = [[0, S]]; g[S] = 0;
    const push = e => { let i = heap.push(e) - 1; while (i) { const q = (i - 1) >> 1; if (heap[q][0] <= heap[i][0]) break; [heap[q], heap[i]] = [heap[i], heap[q]]; i = q; } }, pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let m = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return t; };
    while (heap.length) {
      const [, k] = pop(); if (k === Z) { const out = [b]; for (let q = von[Z]; q >= 0 && q !== S; q = von[q]) out.push([this.x0 + q % W * this.c, this.z0 + floor(q / W) * this.c]); out.push(a); return out.reverse(); } if (von[k] < -1) continue;
      const x = k % W, y = floor(k / W); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= this.h) continue; const n = ny * W + nx, d = this.d[n]; if (d < need) continue; const c = g[k] + (dx && dy ? 1.414 : 1) * (1 + 18 / (d * d) + (this.voll ? this.voll[n] * 5 : 0)); if (c < g[n] - 1e-4) { g[n] = c; von[n] = k; push([c + hypot(nx - zx, ny - zy), n]); } }
    }
    return null;
  }
}
/** Linie von Hindernissen wegschieben und glattziehen (Gummiband). */
export function entspanne(pts, rund, R, weite, runden = 120) {
  let q = verteile(kurve(pts, rund, 2)?.p.map(p => [p.x, p.z]) || pts, rund, 3); const n = q.length, will = weite / 2 + .8;
  for (let k = 0; k < runden; k++) {
    const a = q; q = a.map((p, i) => {
      if (!rund && (i === 0 || i === n - 1)) return p; const g = j => rund ? a[(i + j + n) % n] : a[klemme(i + j, 0, n - 1)], v = g(-1), h = g(1), vv = g(-2), hh = g(2);
      // Mischung aus Glätten und Krümmung erhalten, damit Runden nicht zusammenschnurren
      const lx = (v[0] + h[0]) / 2 - p[0], lz = (v[1] + h[1]) / 2 - p[1], bx = (vv[0] + hh[0] - 4 * v[0] - 4 * h[0] + 6 * p[0]) / 6, bz = (vv[1] + hh[1] - 4 * v[1] - 4 * h[1] + 6 * p[1]) / 6;
      // Umkreis der Nachbarn: engere Kurven als 11 cm werden kräftiger gerundet
      const ax = v[0] - p[0], az = v[1] - p[1], cx = h[0] - p[0], cz = h[1] - p[1], sc = 2 * abs(ax * cz - az * cx) / (hypot(ax, az) * hypot(cx, cz) * hypot(ax - cx, az - cz) || 1), eng = min(1, max(0, sc * 11 - .85) * 2.5), l1 = .1 + .3 * eng;
      let x = p[0] + l1 * lx - .28 * bx, z = p[1] + l1 * lz - .28 * bz; const d = R.abstand(x, z); if (d < will) { const [ex, ez] = R.hang(x, z), l = hypot(ex, ez); if (l > 1e-4) { const f = min(.8, (will - d) * .25); x += ex / l * f; z += ez / l * f; } } return [x, z];
    });
  }
  return stuetzen(q, rund);
}
// Stützpunkte: auf Geraden weit auseinander, in Kurven dicht, damit die Kurve ihre Form behält
function stuetzen(q, rund) {
  const n = q.length, g = i => rund ? q[(i + n) % n] : q[klemme(i, 0, n - 1)], k = q.map((p, i) => { const a = g(i - 2), b = g(i + 2), x1 = p[0] - a[0], z1 = p[1] - a[1], x2 = b[0] - p[0], z2 = b[1] - p[1]; return abs(x1 * z2 - z1 * x2) / (hypot(x1, z1) * hypot(x2, z2) || 1) / ((hypot(x1, z1) + hypot(x2, z2)) / 2 || 1); });
  const out = [q[0]]; let weg = 0; for (let i = 1; i < n; i++) { weg += hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); if (weg >= klemme(15 - k[i] * 110, 5.5, 15) - .8) { out.push(q[i]); weg = 0; } }
  if (rund) { if (weg < 4 && out.length > 5) out.pop(); } else { if (weg < 5 && out.length > 2) out.pop(); out.push(q[n - 1]); } return out;
}
/** Kommt sich die Strecke selbst zu nahe? Kleinster Abstand zwischen nicht benachbarten Stücken. */
export function selbstAbstand(K, lücke) { let m = 1e9; const p = K.p, n = p.length, st = 3; for (let i = 0; i < n; i += st) for (let j = i + lücke; j < n; j += st) { if (K.rund && n - (j - i) < lücke) continue; m = min(m, hypot(p[i].x - p[j].x, p[i].z - p[j].z)); } return m; }

// Stichwege abschneiden: Wo die Linie sich selbst fast wieder trifft, fällt das kürzere Stück weg
function ohneStiche(lauf, rund, R, W, need) {
  let q = verteile(lauf, rund, 3);
  for (let k = 0; k < 12; k++) { const n = q.length; let gut = null; for (let i = 0; i < n; i++) for (let d = 4; d < n * .46; d++) { const j = i + d; if (!rund && j >= n) break; const a = q[i], b = q[j % n]; if (hypot(a[0] - b[0], a[1] - b[1]) < W * 1.05 && (!gut || d > gut[1]) && R.frei(a, b, need - .5)) gut = [i, d]; } if (!gut) break; const [i, d] = gut; q = i + d < n ? [...q.slice(0, i + 1), ...q.slice(i + d)] : q.slice((i + d) % n, i + 1); if (q.length < 12) return null; q = verteile(q, rund, 3); }
  return q;
}
/** Schlägt eine fahrbare Strecke um die Gegenstände herum vor. → Stützpunkte oder null */
export function vorschlag({ hindernisse, flaeche, rund = true, weite = 16, saat = 1, versuche = 150 }) {
  let s = (saat * 7919 + 13) % 2147483647; const zufall = () => (s = s * 16807 % 2147483647) / 2147483647, R = new Raster(hindernisse, flaeche); let best = null; const mitten = hindernisse.map(P => [P.reduce((a, p) => a + p[0], 0) / P.length, P.reduce((a, p) => a + p[1], 0) / P.length]);
  for (const eng of [1, .75, .55]) {
    const W = weite * eng, need = max(3.2, W * .42), zellen = []; for (let k = 0; k < R.d.length; k++) if (R.d[k] >= need + 1) zellen.push([R.x0 + k % R.w * R.c, R.z0 + floor(k / R.w) * R.c]); if (zellen.length < 20) continue;
    const mx = zellen.reduce((a, p) => a + p[0], 0) / zellen.length, mz = zellen.reduce((a, p) => a + p[1], 0) / zellen.length, spann = hypot(R.w, R.h) * R.c;
    const pruefe = lauf => {
      const roh = ohneStiche(lauf, rund, R, W, need); if (!roh) return;
      const q = entspanne(ausStrich(roh, rund, 5), rund, R, W, 130), K = kurve(q, rund, 1); if (!K || K.laenge < min(rund ? 125 : 90, spann * .6)) return;
      let nah = 1e9, knick = 0, kurven = 0; for (const p of K.p) { nah = min(nah, R.abstand(p.x, p.z)); knick = max(knick, abs(p.k)); kurven += abs(p.k); } if (nah < need - .6 || knick > 1 / 6.9) return; if (selbstAbstand(K, round(W * 1.6)) < W * 1.02) return;
      // Lange, kurvige Strecken mit Luft, die um etwas herumführen, sind besser als ein kleiner Kreis; schmaler nur, wenn es sich lohnt
      const note = min(4.5, 2.6 * K.laenge / spann) + .55 * min(4, max(0, kurven - (rund ? 6.28 : 0))) + .6 * min(1, nah / (weite / 2)) + (knick < 1 / 11 ? .3 : 0) - (1 - eng) * 1 + (rund && mitten.some(m => inPoly(K.p.map(p => [p.x, p.z]), ...m)) ? .6 : 0) + zufall() * .5; if (!best || note > best.note) best = { note, q, weite: W };
    };
    // Zweite Art Rundkurs: ein gewundener Weg, auf der einen Seite hin und auf der anderen zurück
    const spur = max(9.6, W * .64), dneed = spur + W * .42, weitZ = rund ? zellen.filter(p => R.abstand(p[0], p[1]) >= dneed + .5) : [];
    for (let v = 0; v < versuche; v++) {
      if (weitZ.length > 12 && v % 2) {
        R.leere(); const m = 2 + floor(zufall() * 2), pt = []; for (let t = 0; t < 50 && pt.length < m; t++) { const p = weitZ[floor(zufall() * weitZ.length)]; if (pt.every(q => hypot(p[0] - q[0], p[1] - q[1]) > max(18, spann * .14))) pt.push(p); } if (pt.length < 2) continue;
        const l = []; let ok = true; for (let i = 0; i < pt.length - 1 && ok; i++) { const w = R.weg(pt[i], pt[i + 1], dneed); if (!w) ok = false; else { l.push(...w.slice(0, -1)); R.belege(w, spur * 2); } } if (!ok) continue; l.push(pt.at(-1)); const g = kurve(ausStrich(l, false, 9), false, 3); if (!g || g.laenge < 24) continue;
        const seite = f => g.p.map(p => [p.x + p.tz * spur * f, p.z - p.tx * spur * f]), a = g.p[0], b = g.p.at(-1), bogen = (q, f) => [1, 2, 3, 4, 5].map(i => { const w = PI * i / 6, c = Math.cos(w) * f, d = Math.sin(w) * f; return [q.x + (q.tz * c + q.tx * d) * spur, q.z + (-q.tx * c + q.tz * d) * spur]; }), ring = [...seite(1), ...bogen(b, 1), ...seite(-1).reverse(), ...bogen(a, -1)]; pruefe(zufall() < .5 ? ring.reverse() : ring); continue;
      }
      const n = rund ? 4 + floor(zufall() * 5) : 3 + floor(zufall() * 3), pts = []; for (let t = 0; t < 60 && pts.length < n; t++) { const p = zellen[floor(zufall() * zellen.length)]; if (pts.every(q => hypot(p[0] - q[0], p[1] - q[1]) > max(22, spann * .16))) pts.push(p); } if (pts.length < (rund ? 3 : 2)) continue;
      if (rund) { // Mitte der Runde: oft ein Gegenstand, damit die Strecke um ihn herumführt
        const o = hindernisse.length && zufall() < .55 ? hindernisse[floor(zufall() * hindernisse.length)] : null, cx = o ? o.reduce((a, p) => a + p[0], 0) / o.length : mx + (zufall() - .5) * spann * .35, cz = o ? o.reduce((a, p) => a + p[1], 0) / o.length : mz + (zufall() - .5) * spann * .25; pts.sort((a, b) => Math.atan2(a[1] - cz, a[0] - cx) - Math.atan2(b[1] - cz, b[0] - cx)); if (zufall() < .5) pts.reverse(); }
      const lauf = []; let ok = true; R.leere(); for (let i = 0; i < (rund ? pts.length : pts.length - 1) && ok; i++) { const w = R.weg(pts[i], pts[(i + 1) % pts.length], need); if (!w) ok = false; else { lauf.push(...w.slice(0, -1)); R.belege(w, W * 1.15); } } if (!ok) continue; if (!rund) lauf.push(pts.at(-1));
      pruefe(lauf);
    }
  }
  return best && { punkte: best.q, weite: round(best.weite * 2) / 2 }; // weite: so breit ist sicher überall Platz
}

// ---------- Fortschritt im Rennen ----------
/** Zustand eines Laufs (reines JSON). i: Stelle auf der Linie, weg: gefahrene Strecke in cm, ab: s neben der Strecke */
export const neuerLauf = K => ({ i: 0, weg: 0, runde: 0, ab: 0, falsch: 0, fertig: false });
/** Sucht das Auto nur in der Nähe der letzten Stelle, Abkürzungen zählen deshalb nicht. */
export function verfolge(L, K, x, z, dt, weite, runden = 1, vx = 0, vz = 0) {
  const n = K.p.length, vor = 26, zur = 14; let best = 1e9, bi = L.i, off = 0;
  for (let d = -zur; d <= vor; d++) { let j = L.i + d; if (K.rund) j = (j + n) % n; else if (j < 0 || j >= n) continue; const q = K.p[j], e = hypot(q.x - x, q.z - z); if (e < best - 1e-9) { best = e; bi = j; off = d; } }
  const q = K.p[bi], drauf = best < weite / 2 + 4; L.dist = best; L.falsch = vx * q.tx + vz * q.tz < -12 ? L.falsch + dt : 0;
  if (drauf) { L.i = bi; L.weg += off; L.ab = 0; } else L.ab += dt;
  const laenge = K.rund ? n : n - 1; if (K.rund) { L.runde = max(L.runde, floor((L.weg + .5) / laenge)); if (L.weg >= laenge * runden) L.fertig = true; } else if (L.i >= n - 2) L.fertig = true;
  L.anteil = klemme(L.weg / (laenge * (K.rund ? runden : 1)), 0, 1); return L;
}
