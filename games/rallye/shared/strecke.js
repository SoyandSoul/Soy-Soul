// Aus wenigen Punkten wird die ganze Landschaft: Fahrlinie, Höhenkarte, Beläge, Ansagen, Bäume und Hindernisse.
// Reines Rechnen ohne Bild, läuft auch in node. Gleiche Saat ergibt immer dieselbe Welt.
export const BELAG = { // mu Haftung, k/a Schlupf bzw. Schräglauf mit dem besten Halt, ab Verlust beim Rutschen, roll Rollwiderstand, rau Unebenheit in m
  schotter: { i: 0, mu: .93, k: .17, a: .23, ab: .10, roll: .020, rau: .013, staub: 1, kies: 1 },
  asphalt: { i: 1, mu: 1.12, k: .11, a: .15, ab: .24, roll: .012, rau: .003, staub: .05, kies: 0 },
  matsch: { i: 2, mu: .66, k: .24, a: .30, ab: .05, roll: .045, rau: .020, staub: 0, kies: .7 },
  rand: { i: 3, mu: .80, k: .20, a: .27, ab: .07, roll: .032, rau: .024, staub: .9, kies: 1 },
  wald: { i: 4, mu: .60, k: .24, a: .30, ab: .06, roll: .075, rau: .048, staub: .35, kies: .35 },
  wasser: { i: 5, mu: .35, k: .3, a: .35, ab: .02, roll: .5, rau: .02, staub: 0, kies: 0 },
};
const klemme = (v, a, b) => v < a ? a : v > b ? b : v, misch = (a, b, t) => a + (b - a) * t, weich = (a, b, v) => { const t = klemme((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const zufall = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hash = (x, z, s) => { let h = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(s, 1442695041) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export function rausch(x, z, s) { const a = Math.floor(x), b = Math.floor(z); let u = x - a, v = z - b; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return misch(misch(hash(a, b, s), hash(a + 1, b, s), u), misch(hash(a, b + 1, s), hash(a + 1, b + 1, s), u), v) * 2 - 1; }

const SCHRITT = 2; // Abstand der Stützstellen auf der Linie
export class Strecke {
  constructor(d) { this.d = d; this.id = d.id; this.name = d.name;[this.W, this.H] = d.groesse; this.linie(); this.landschaft(); this.ansagen(); this.bewuchs(); }

  // ---------- Fahrlinie ----------
  linie() {
    const P = this.d.punkte, n = P.length, roh = []; const g = i => P[klemme(i, 0, n - 1)];
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < 24; k++) { const t = k / 24, a = g(i - 1), b = g(i), c = g(i + 1), e = g(i + 2), f = j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - e[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + e[j]) * t * t * t); roh.push([f(0), f(1), misch(b[2], c[2], t)]); }
    roh.push([...P[n - 1]]); let L = 0; const s = [0]; for (let i = 1; i < roh.length; i++) s.push(L += Math.hypot(roh[i][0] - roh[i - 1][0], roh[i][1] - roh[i - 1][1]));
    const N = this.n = Math.floor(L / SCHRITT) + 1; this.laenge = (N - 1) * SCHRITT; const F = () => new Float32Array(N); this.x = F(); this.z = F(); this.b = F(); this.y = F(); this.tx = F(); this.tz = F(); this.kr = F(); this.quer = F(); this.bel = new Uint8Array(N);
    for (let i = 0, j = 0; i < N; i++) { const q = i * SCHRITT; while (j < s.length - 2 && s[j + 1] < q) j++; const t = (q - s[j]) / (s[j + 1] - s[j] || 1); this.x[i] = misch(roh[j][0], roh[j + 1][0], t); this.z[i] = misch(roh[j][1], roh[j + 1][1], t); this.b[i] = misch(roh[j][2], roh[j + 1][2], t); }
    for (let i = 0; i < N; i++) { const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1), dx = this.x[b] - this.x[a], dz = this.z[b] - this.z[a], l = Math.hypot(dx, dz) || 1; this.tx[i] = dx / l; this.tz[i] = dz / l; }
    // Krümmung: positiv = Linkskurve (dreht zur +x-Seite des Autos)
    const roh2 = F(); for (let i = 1; i < N - 1; i++) { const a = Math.atan2(this.tx[i - 1], this.tz[i - 1]), b = Math.atan2(this.tx[i + 1], this.tz[i + 1]); let e = b - a; while (e > Math.PI) e -= 2 * Math.PI; while (e < -Math.PI) e += 2 * Math.PI; roh2[i] = e / (2 * SCHRITT); }
    for (let i = 0; i < N; i++) { let m = 0, w = 0; for (let k = -3; k <= 3; k++) { const j = klemme(i + k, 0, N - 1), g2 = 4 - Math.abs(k); m += roh2[j] * g2; w += g2; } this.kr[i] = m / w; }
    for (const [a, b, art] of this.d.belag) for (let i = Math.round(a * N); i < Math.min(N, Math.round(b * N)); i++) this.bel[i] = BELAG[art].i;
    this.tore = this.d.tore.map(t => t * this.laenge); this.start = 12; this.ziel = this.laenge - 34;
  }

  // ---------- Höhen ----------
  natur(x, z) { const s = this.d.saat; return rausch(x / 170, z / 170, s) * 13 + rausch(x / 62, z / 62, s + 1) * 4.2 + rausch(x / 21, z / 21, s + 2) * .9; }
  landschaft() {
    const { W, H, n: N } = this, see = this.d.see, seeD = see ? (x, z) => { const a = Math.atan2(z - see.z, x - see.x); return Math.hypot(x - see.x, z - see.z) - see.r * (1 + .16 * Math.sin(a * 2 + 1) + .09 * Math.sin(a * 5)); } : () => 1e3; this.seeAbstand = seeD;
    // Höhe der Fahrbahn: Gelände stark geglättet, dazu Kuppen
    let y = Float32Array.from({ length: N }, (_, i) => this.natur(this.x[i], this.z[i])); const glatt = r => { const o = new Float32Array(N); for (let i = 0; i < N; i++) { let m = 0, w = 0; for (let k = -r; k <= r; k++) { const j = klemme(i + k, 0, N - 1), g = r + 1 - Math.abs(k); m += y[j] * g; w += g; } o[i] = m / w; } y = o; }; glatt(18); glatt(12); glatt(8);
    if (see) { let tief = 1e9; for (let i = 0; i < N; i++) if (seeD(this.x[i], this.z[i]) < 40) tief = Math.min(tief, y[i]); this.wasser = tief - 1.5; } else this.wasser = -1e3;
    for (const [a, h, w] of this.d.kuppen) for (let i = 0; i < N; i++) { const e = (i - a * N) * SCHRITT / w; y[i] += h * Math.exp(-e * e / 2); } this.y.set(y);
    for (let i = 0; i < N; i++) this.quer[i] = klemme(this.kr[i] * 1.5, -.055, .055); // Kurven leicht überhöht
    // Nächste Stelle der Strecke je 1-m-Punkt
    const gw = this.gw = W + 1, gh = this.gh = H + 1, naeh = new Float32Array(gw * gh).fill(1e9), idx = this.idx = new Int16Array(gw * gh).fill(-1), R = 34;
    for (let i = 0; i < N; i++) { const cx = this.x[i], cz = this.z[i], x0 = Math.max(0, Math.ceil(cx - R)), x1 = Math.min(W, Math.floor(cx + R)), z0 = Math.max(0, Math.ceil(cz - R)), z1 = Math.min(H, Math.floor(cz + R)); for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const q = (x - cx) ** 2 + (z - cz) ** 2, k = z * gw + x; if (q < naeh[k] && q < R * R) { naeh[k] = q; idx[k] = i; } } }
    const h = this.h = new Float32Array(gw * gh), D = this.dd = new Float32Array(gw * gh).fill(60), o = {};
    for (let z = 0; z <= H; z++) for (let x = 0; x <= W; x++) {
      const k = z * gw + x; let nat = this.natur(x, z); const sd = seeD(x, z); if (sd < 26) nat = misch(this.wasser - 2.6 + weich(-14, 3, sd) * 3.1, nat, weich(2, 26, sd));
      if (idx[k] < 0) { h[k] = nat; continue; } this.fein(x, z, idx[k], o); const d = Math.abs(o.d), b = o.b, i = o.s / SCHRITT, a = Math.min(N - 2, i | 0), t = i - a, y0 = misch(this.y[a], this.y[a + 1], t), q = misch(this.quer[a], this.quer[a + 1], t); D[k] = o.d;
      const bahn = y0 - .035 * Math.min(1, (d / b) ** 2) * b / 3 + -q * klemme(o.d, -b - 1.5, b + 1.5); // leicht gewölbt, in Kurven geneigt (links innen tiefer)
      const graben = -.32 * Math.exp(-(((d - b - 2) / .8) ** 2)); h[k] = misch(bahn, nat, weich(b + 1.4, b + 13, d)) + graben;
    }
  }
  /** Genaue Lage zur Strecke ausgehend von einer Stützstelle: s Meter ab Start, d seitlicher Abstand (links positiv), b halbe Breite */
  fein(x, z, i, o) {
    let best = 1e9; const N = this.n; for (let k = Math.max(0, i - 2); k <= Math.min(N - 2, i + 1); k++) { const ax = this.x[k], az = this.z[k], ex = this.x[k + 1] - ax, ez = this.z[k + 1] - az, t = klemme(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez), 0, 1), px = x - ax - ex * t, pz = z - az - ez * t, q = px * px + pz * pz; if (q < best) { best = q; const l = Math.hypot(ex, ez); o.d = (px * ez - pz * ex) / l; if (Math.abs(o.d) < Math.sqrt(q) - .01) o.d = Math.sqrt(q) * (o.d < 0 ? -1 : 1); o.s = (k + t) * SCHRITT; o.i = k; o.b = misch(this.b[k], this.b[k + 1], t); } } return o;
  }
  lage(x, z, o = {}) { const i = this.idx[klemme(Math.round(z), 0, this.H) * this.gw + klemme(Math.round(x), 0, this.W)]; if (i < 0) { o.i = -1; o.d = 99; o.b = 3; o.s = -1; return o; } return this.fein(x, z, i, o); }
  hoehe(x, z) { x = klemme(x, 0, this.W - .001); z = klemme(z, 0, this.H - .001); const a = x | 0, b = z | 0, u = x - a, v = z - b, k = b * this.gw + a, h = this.h; return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + this.gw] * (1 - u) + h[k + this.gw + 1] * u) * v; }
  normale(x, z, o) { const e = .9, a = this.hoehe(x - e, z) - this.hoehe(x + e, z), b = this.hoehe(x, z - e) - this.hoehe(x, z + e), l = 1 / Math.hypot(a, 2 * e, b); o[0] = a * l; o[1] = 2 * e * l; o[2] = b * l; return o; }
  /** Belag unter einem Punkt */
  belag(x, z) { const o = this.lage(x, z, this._o ??= {}); if (o.i < 0) return this.wasserHier(x, z) ? BELAG.wasser : BELAG.wald; const d = Math.abs(o.d); if (d < o.b - .3) return LISTE[this.bel[o.i]]; if (d < o.b + .9) return this.bel[o.i] === 2 ? BELAG.matsch : BELAG.rand; return this.wasserHier(x, z) ? BELAG.wasser : BELAG.wald; }
  wasserHier(x, z) { return this.seeAbstand(x, z) < 12 && this.wasser > this.hoehe(x, z); }
  punkt(s, d = 0, o = {}) { const i = klemme(s / SCHRITT, 0, this.n - 1.001), a = i | 0, t = i - a; o.tx = misch(this.tx[a], this.tx[a + 1], t); o.tz = misch(this.tz[a], this.tz[a + 1], t); const l = Math.hypot(o.tx, o.tz); o.tx /= l; o.tz /= l; o.x = misch(this.x[a], this.x[a + 1], t) + o.tz * d; o.z = misch(this.z[a], this.z[a + 1], t) - o.tx * d; o.b = misch(this.b[a], this.b[a + 1], t); o.k = misch(this.kr[a], this.kr[a + 1], t); o.y = this.hoehe(o.x, o.z); return o; }

  // ---------- Ansagen des Beifahrers ----------
  ansagen() {
    const N = this.n, K = this.kr, L = []; let i = 0;
    while (i < N) {
      if (Math.abs(K[i]) < 1 / 130) { i++; continue; } const v = Math.sign(K[i]), a = i; let e = i, max = 0, wo = i, luecke = 0;
      while (i < N && luecke < 5) { if (Math.sign(K[i]) === v && Math.abs(K[i]) >= 1 / 130) { e = i; luecke = 0; if (Math.abs(K[i]) > max) { max = Math.abs(K[i]); wo = i; } } else { if (Math.sign(K[i]) !== v && Math.abs(K[i]) > 1 / 130) break; luecke++; } i++; }
      let w = 0; for (let k = a; k <= e; k++) w += Math.abs(K[k]) * SCHRITT; if (w < .16) continue; const r = 1 / max, grad = r < 17 && w > 1.7 ? 1 : r < 25 ? 2 : r < 36 ? 3 : r < 52 ? 4 : r < 78 ? 5 : 6; // 1 = Kehre
      L.push({ art: 'kurve', s: a * SCHRITT, e: e * SCHRITT, v, grad, lang: (e - a) * SCHRITT > 62, zu: (wo - a) / (e - a || 1) > .68 && grad < 5, winkel: w });
    }
    for (const [a] of this.d.kuppen) L.push({ art: 'kuppe', s: a * this.laenge - 8, e: a * this.laenge + 6 }); L.sort((a, b) => a.s - b.s); this.notizen = L;
  }

  // ---------- Bäume, Steine, Gras ----------
  bewuchs() {
    const R = zufall(this.d.saat), F = this.pflanzen = {}, hart = this.hindernisse = [], o = {}, s = this.d.saat, neu = (art, x, z, gr, ton = R()) => { (F[art] ??= []).push(x, this.hoehe(x, z), z, gr, R() * 6.283, ton, R(), 0); };
    const haeuser = this.d.haus.map(h => ({ x: h[0], z: h[1] })), frei = (x, z, d) => haeuser.every(h => Math.hypot(h.x - x, h.z - z) > d);
    // Wald auf versetztem Raster. Dichte aus Rauschen: Lichtungen lassen Licht auf die Straße
    const T = 4.4; for (let gz = 0; gz * T < this.H; gz++) for (let gx = 0; gx * T < this.W; gx++) {
      const x = (gx + .15 + R() * .7) * T, z = (gz + .15 + R() * .7) * T, r1 = R(), r2 = R(), r3 = R(); if (x >= this.W || z >= this.H) continue; this.lage(x, z, o); const d = Math.abs(o.d), sd = this.seeAbstand(x, z); if (sd < 3.5 || !frei(x, z, 11)) continue;
      const licht = rausch(x / 34, z / 34, s + 7), birke = rausch(x / 58, z / 58, s + 9) + rausch(x / 13, z / 13, s + 10) * .35, rand = o.b + 3.4 + r3 * 2.2; if (d < rand) continue;
      const dicht = klemme(.74 + licht * .85, .1, 1) * (d < rand + 7 ? .62 : 1) * (sd < 34 ? .10 + .25 * weich(20, 34, sd) : 1); if (r1 > dicht) continue;
      if (birke > .42) { const g = .8 + r2 * .5; neu('birke', x, z, g); if (d < 32) hart.push({ x, z, r: .17 * g, h: 6, art: 'baum' }); }
      else { const g = (.62 + r2 * r2 * .75) * (d < rand + 4 ? .85 : 1); neu(r3 > .5 ? 'fichte' : 'fichte2', x, z, g); if (d < 32) hart.push({ x, z, r: .24 * g, h: 9, art: 'baum' }); }
    }
    for (let i = 0; i < 520; i++) { const q = this.punkt(R() * this.laenge, (R() < .5 ? -1 : 1) * (0)), v = R() < .5 ? -1 : 1, d = q.b + 2.4 + R() * R() * 22, p = this.punkt(q.x, 0), x = q.x + q.tz * d * v, z = q.z - q.tx * d * v; if (x < 2 || z < 2 || x > this.W - 2 || z > this.H - 2) continue; this.lage(x, z, o); if (Math.abs(o.d) < o.b + 2.1 || !frei(x, z, 7)) continue; const g = .35 + R() ** 3 * 1.9; if (g > 1 && Math.abs(o.d) < o.b + 2.8 + g) continue; neu('stein', x, z, g); if (g > .62) hart.push({ x, z, r: .62 * g, h: .8 * g, art: 'stein' }); }
    // Bodenwuchs entlang der Strecke
    for (let i = 0; i < this.n; i++) for (let v = -1; v <= 1; v += 2) {
      const dichte = .5 + .5 * rausch(this.x[i] / 19, this.z[i] / 19, s + 21 + v), viele = (a, n, von, tief, gr, art) => { for (let k = 0; k < n; k++) if (R() < a) { const d = this.b[i] + von + R() ** 1.6 * tief, l = (R() - .5) * SCHRITT, x = this.x[i] + this.tz[i] * d * v + this.tx[i] * l, z = this.z[i] - this.tx[i] * d * v + this.tz[i] * l; if (x < 1 || z < 1 || x > this.W - 1 || z > this.H - 1) continue; this.lage(x, z, o); if (Math.abs(o.d) < o.b + von * .8 || this.seeAbstand(x, z) < .5 || !frei(x, z, 5.5)) continue; neu(art, x, z, gr * (.7 + R() * .6), dichte); } };
      viele(.6 + .4 * dichte, 15, .3, 6, 1, 'gras'); viele(.6, 8, 4, 16, 1.1, 'gras'); viele(.42, 2, 2.2, 15, 1, 'farn'); viele(.3, 2, 2.6, 17, 1, 'busch'); if (rausch(this.x[i] / 26, this.z[i] / 26, s + 30 + v) > .2) viele(.6, 3, .9, 5, 1, 'blume');
    }
    // Stämme zum Liegenlassen, Schilf am See
    for (let i = 0; i < 46; i++) { const q = this.punkt(R() * this.laenge), v = R() < .5 ? -1 : 1, d = q.b + 6.5 + R() * 12, x = q.x + q.tz * d * v, z = q.z - q.tx * d * v; if (x < 4 || z < 4 || x > this.W - 4 || z > this.H - 4) continue; this.lage(x, z, o); if (Math.abs(o.d) > o.b + 6 && this.seeAbstand(x, z) > 3 && frei(x, z, 9)) neu('stamm', x, z, .8 + R() * .5); }
    if (this.d.see) for (let i = 0; i < 700; i++) { const a = R() * 6.283, r = this.d.see.r * (.7 + R() * .5), x = this.d.see.x + Math.cos(a) * r, z = this.d.see.z + Math.sin(a) * r, q = this.seeAbstand(x, z); if (q > -3.6 && q < 1.4 && rausch(x / 9, z / 9, s + 40) > -.25) { neu('schilf', x, z, .8 + R() * .7); F.schilf[F.schilf.length - 7] = Math.max(this.wasser - .1, this.hoehe(x, z)); } }
    for (const [x, z, w] of this.d.haus) { const c = Math.cos(w), t = Math.sin(w); for (let a = -2.5; a <= 2.5; a += 1.25) for (let b = -1.8; b <= 1.8; b += 1.8) hart.push({ x: x + a * t + b * c, z: z + a * c - b * t, r: .9, h: 3, art: 'haus' }); }
    // Kurvenschilder und Torstangen, die umfallen dürfen
    this.schilder = []; for (const k of this.notizen) if (k.art === 'kurve' && k.grad <= 3) for (let q = k.s + 6; q < k.e - 2; q += 8) { const p = this.punkt(q, 0), d = -k.v * (p.b + 1.5), P = this.punkt(q, d); this.schilder.push({ x: P.x, z: P.z, y: this.hoehe(P.x, P.z), w: Math.atan2(p.tx, p.tz), v: k.v }); hart.push({ x: P.x, z: P.z, r: .12, h: 1.2, art: 'schild', nr: this.schilder.length - 1, weich: 1 }); }
    this.torStangen = [this.start, ...this.tore, this.ziel].map((q, i, a) => { const p = this.punkt(q); return { s: q, p, art: i === 0 ? 'start' : i === a.length - 1 ? 'ziel' : 'tor' }; });
    for (const t of this.torStangen) for (const v of [-1, 1]) { const p = this.punkt(t.s, v * (t.p.b + (t.art === 'tor' ? .9 : 1.5))); hart.push({ x: p.x, z: p.z, r: t.art === 'tor' ? .1 : .3, h: 3, art: t.art === 'tor' ? 'fahne' : 'bogen', weich: t.art === 'tor' ? 1 : 0, tor: t, seite: v }); }
    const G = this.gitter = new Map(); hart.forEach((h, i) => { h.id = i; h.y = this.hoehe(h.x, h.z); const k = (h.x >> 3) * 4096 + (h.z >> 3); (G.get(k) || G.set(k, []).get(k)).push(h); });
  }
  nahe(x, z, f) { const a = x >> 3, b = z >> 3; for (let i = a - 1; i <= a + 1; i++) for (let k = b - 1; k <= b + 1; k++) { const l = this.gitter.get(i * 4096 + k); if (l) for (let q = 0; q < l.length; q++) f(l[q]); } }
}
const LISTE = Object.values(BELAG);
