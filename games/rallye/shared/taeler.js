// Täler quer durch die Karte: Schluchten mit Brücke und Bäche mit Furt (seit v0.27). Reines Rechnen ohne Bild, läuft auch in node. Brücken und Wasser zeichnet talbild.js.
// Ein Tal ist eine Linie `l` aus Punkten. `art` bruecke: Die Straße bleibt oben, furt: sie fährt hinunter und durchs Wasser.
// tief Höhe über dem Talboden, breit halbe Breite des Bodens, hang Breite einer Wand, bach halbe Breite des Wassers (0 = trocken). Alles in m
const klemme = (v, a, b) => v < a ? a : v > b ? b : v, misch = (a, b, t) => a + (b - a) * t, weich = (a, b, v) => { const t = klemme((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const BAUART = ['holz', 'stein', 'stahl'], MAXTAELER = 8, STAND = .12 /* so weit liegt das Wasser unter dem Talboden */, NASS = .14 /* so hoch steht es auf der Straße */;
const AB = 6, ZELLE = 8, RAND = 140;
/** Fremde Daten prüfen */
export const normTaeler = (l, W, H) => (Array.isArray(l) ? l : []).slice(0, MAXTAELER).map(t => {
  if (!t || !Array.isArray(t.l)) return null; const z = (v, a, b, d) => Number.isFinite(+v) && v !== null ? klemme(+v, a, b) : d, p = t.l.slice(0, 40).filter(q => Array.isArray(q) && Number.isFinite(+q[0]) && Number.isFinite(+q[1])).map(q => [Math.round(klemme(+q[0], -RAND, W + RAND)), Math.round(klemme(+q[1], -RAND, H + RAND))]); if (p.length < 2) return null;
  return { art: t.art === 'furt' ? 'furt' : 'bruecke', bau: BAUART.includes(t.bau) ? t.bau : 'holz', tief: z(t.tief, 1, 40, 6), breit: z(t.breit, 1, 24, 4), hang: z(t.hang, 3, 60, 12), bach: z(t.bach, 0, 7, 2), l: p };
}).filter(Boolean);

export class Tal {
  constructor(t, S) {
    Object.assign(this, t); this.furt = t.art === 'furt'; const P = t.l, n = P.length, R = [], g = i => P[klemme(i, 0, n - 1)];
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < 16; k++) { const u = k / 16, a = g(i - 1), b = g(i), c = g(i + 1), e = g(i + 2), f = j => .5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - e[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + e[j]) * u * u * u); R.push([f(0), f(1)]); } R.push(P[n - 1]);
    const X = this.X = [], Z = this.Z = []; let rest = 0; for (let i = 0; i < R.length - 1; i++) { const dx = R[i + 1][0] - R[i][0], dz = R[i + 1][1] - R[i][1], l = Math.hypot(dx, dz); while (rest < l) { X.push(R[i][0] + dx * rest / l); Z.push(R[i][1] + dz * rest / l); rest += AB; } rest -= l; } const N = this.n = X.length;
    // Talboden: unter dem Gelände, vom höheren zum tieferen Ende immer bergab
    let y = X.map((x, i) => S.natur(x, Z[i]) - t.tief); for (let q = 0; q < 2; q++) y = y.map((_, i) => { let m = 0, w = 0; for (let k = -6; k <= 6; k++) { const j = klemme(i + k, 0, N - 1), g2 = 7 - Math.abs(k); m += y[j] * g2; w += g2; } return m / w; }); const k = Math.min(8, N >> 2), mit = a => a.reduce((s, v) => s + v, 0) / a.length; this.ab = mit(y.slice(0, k)) >= mit(y.slice(-k)) ? 1 : -1; if (this.ab > 0) for (let i = 1; i < N; i++) y[i] = Math.min(y[i], y[i - 1] - .02); else for (let i = N - 2; i >= 0; i--) y[i] = Math.min(y[i], y[i + 1] - .02); this.Y = Float32Array.from(y);
    // Raster: nächste Stelle des Bachs je 8-m-Feld, damit die Landschaft schnell nachsehen kann
    const r = this.reich = t.breit + t.hang * 2.4 + 12, gw = this.gw = Math.ceil((S.W + 2 * RAND) / ZELLE) + 1, gh = this.gh = Math.ceil((S.H + 2 * RAND) / ZELLE) + 1, D = new Float32Array(gw * gh).fill(1e9), I = this.I = new Int16Array(gw * gh).fill(-1), q = Math.ceil((r + 8) / ZELLE);
    for (let i = 0; i < N; i++) { const a = Math.round((X[i] + RAND) / ZELLE), b = Math.round((Z[i] + RAND) / ZELLE); for (let v = Math.max(0, b - q); v <= Math.min(gh - 1, b + q); v++) for (let u = Math.max(0, a - q); u <= Math.min(gw - 1, a + q); u++) { const d = (u * ZELLE - RAND - X[i]) ** 2 + (v * ZELLE - RAND - Z[i]) ** 2, o = v * gw + u; if (d < D[o]) { D[o] = d; I[o] = i; } } } this.o = { r: 1e9, t: 0 };
  }
  /** Abstand r zur Mitte des Bachs und Stelle t. null, wenn weit weg */
  nah(x, z) {
    const a = Math.round((x + RAND) / ZELLE), b = Math.round((z + RAND) / ZELLE); if (a < 0 || b < 0 || a >= this.gw || b >= this.gh) return null; const i = this.I[b * this.gw + a]; if (i < 0) return null; const { X, Z, n, o } = this; let m = 1e9; for (let k = Math.max(0, i - 2); k <= Math.min(n - 2, i + 1); k++) { const ex = X[k + 1] - X[k], ez = Z[k + 1] - Z[k], t = klemme(((x - X[k]) * ex + (z - Z[k]) * ez) / (ex * ex + ez * ez || 1), 0, 1), d = (x - X[k] - ex * t) ** 2 + (z - Z[k] - ez * t) ** 2; if (d < m) { m = d; o.t = k + t; } } o.r = Math.sqrt(m); return o.r > this.reich ? null : o;
  }
  boden(t) { const i = klemme(t | 0, 0, this.n - 2); return misch(this.Y[i], this.Y[i + 1], klemme(t - i, 0, 1)); }
  /** Gräbt das Tal in eine Geländehöhe y */
  grabe(y, x, z, rausch) {
    const o = this.nah(x, z); if (!o) return y; const f = this.boden(o.t), H = this.hang + .5 * Math.max(0, y - f - this.tief), r = o.r + rausch(x / 12, z / 12, 611) * Math.min(3, this.hang * .2) * klemme((o.r - this.breit) / 3, 0, 1); if (r >= this.breit + H) return y;
    const grund = f + rausch(x / 7, z / 7, 612) * .18 - (this.bach ? .55 * (1 - weich(this.bach * .5, this.bach + .9, o.r)) : 0), u = klemme((r - this.breit) / H, 0, 1); return Math.min(y, misch(grund, y, this.furt ? u * u * (3 - 2 * u) : u * u * (3 - 2 * u) * .7 + .3 * Math.sqrt(u)));
  }
  /** Wasserstand hier oder −1000 */
  wasser(x, z, rand = 1.6) { if (!this.bach) return -1e3; const o = this.nah(x, z); return !o || o.r > this.bach + rand ? -1e3 : this.boden(o.t) - STAND; }
  /** Talboden an einer Stelle auf eine Höhe ziehen, flussauf und flussab weich auslaufend */
  ziehe(t, ziel) { const d = ziel - this.boden(t); for (let i = 0; i < this.n; i++) { const e = (i - t) * AB; this.Y[i] += d * (Math.abs(e) < 9 ? 1 : Math.exp(-(((Math.abs(e) - 9) / 38) ** 2))); } }
}

/** Stellen, an denen die Straße ein Tal kreuzt: [{ i, tal, t }] */
export function kreuzungen(S) {
  const L = []; for (const tal of S.tal) { let best = null; for (let i = 0; i < S.n; i++) { const o = tal.nah(S.x[i], S.z[i]); if (o && o.r < Math.max(4, tal.bach + 1)) { if (!best || o.r < best.r) best = { r: o.r, i, tal, t: o.t }; } else if (best) { L.push(best); best = null; } } if (best) L.push(best); } return L.sort((a, b) => a.i - b.i);
}

/** Höhen der Straße mit Kuppen, Senken, Furten und Brücken. Rechnet S.y neu und legt S.bruecken, S.spanne, S.furten an */
export function reliefProfil(S, rausch) {
  const N = S.n, furt = S.tal.filter(t => t.furt), STEIL = S.d.steil ?? .2, nat = (x, z) => furt.reduce((y, t) => t.grabe(y, x, z, rausch), S.natur(x, z)); let y = Float32Array.from({ length: N }, (_, i) => nat(S.x[i], S.z[i]));
  const glatt = r => { const o = new Float32Array(N); for (let i = 0; i < N; i++) { let m = 0, w = 0; for (let k = -r; k <= r; k++) { const g = r + 1 - Math.abs(k); m += y[klemme(i + k, 0, N - 1)] * g; w += g; } o[i] = m / w; } y = o; };
  // Steigung begrenzen: Mittel aus der höchsten Straße darunter und der tiefsten darüber
  const eng = Float32Array.from({ length: N }, (_, i) => { let k = 0; for (let j = -4; j <= 4; j++) k = Math.max(k, Math.abs(S.kr[klemme(i + j, 0, N - 1)])); return 1 - .5 * weich(1 / 45, 1 / 14, k); }) /* in engen Kurven flacher, sonst setzt das Auto innen auf */, flach = s => { const a = y.slice(), b = y.slice(), e = i => s * 2 * eng[i]; for (let i = 1; i < N; i++) { a[i] = Math.min(a[i], a[i - 1] + e(i)); b[i] = Math.max(b[i], b[i - 1] - e(i)); } for (let i = N - 2; i >= 0; i--) { a[i] = Math.min(a[i], a[i + 1] + e(i + 1)); b[i] = Math.max(b[i], b[i + 1] - e(i + 1)); } for (let i = 0; i < N; i++) y[i] = (a[i] + b[i]) / 2; };
  glatt(6); glatt(5); flach(STEIL); glatt(5); const K = kreuzungen(S), F = S.furten = K.filter(k => k.tal.furt), B = K.filter(k => !k.tal.furt);
  for (const k of F) { const y0 = y[k.i], br = k.tal.bach + 3; for (let i = 0; i < N; i++) { const e = Math.abs(i - k.i) * 2; if (e < br + 20) y[i] = misch(y0, y[i], weich(br, br + 20, e)); } } if (F.length) { flach(STEIL); glatt(4); }
  // Kuppen und Sprünge, in der Ebene wie bisher
  for (const [a, h, w] of S.d.kuppen || []) for (let i = 0; i < N; i++) { const e = (i - a * N) * 2 / (i > a * N ? w * 1.35 : w); /* hinten flacher, damit man weich landet */ y[i] += h * Math.exp(-e * e / 2); }
  for (const k of F) k.tal.ziehe(k.t, y[k.i] + STAND + (S.d.landschaft === 'winter' ? .02 : NASS));
  // Brücken: so lang, wie das Tal unter der Fahrbahn wirklich wegbricht
  S.spanne = new Uint8Array(N); S.spNah = new Float32Array(N); S.bruecken = []; for (const k of B) {
    k.tal.ziehe(k.t, y[k.i] - k.tal.tief); const offen = i => { const b = S.b[i] + 1.4; for (const d of [-b, 0, b]) if (k.tal.grabe(y[i], S.x[i] + S.tz[i] * d, S.z[i] - S.tx[i] * d, rausch) < y[i] - .3) return true; return false; }; let a = k.i, e = k.i; while (a > 2 && offen(a - 1)) a--; while (e < N - 3 && offen(e + 1)) e++; a = Math.max(1, a - 2); e = Math.min(N - 2, e + 2); const ya = y[a], ye = y[e]; for (let i = a; i <= e; i++) y[i] = misch(ya, ye, (i - a) / (e - a)); for (let q = 0; q < 2; q++) { const o = y.slice(); for (let i = Math.max(3, a - 7); i <= Math.min(N - 4, e + 7); i++) y[i] = (o[i - 2] + o[i - 1] + o[i] + o[i + 1] + o[i + 2]) / 5; }
    S.bruecken.push({ a, e, tal: k.tal, t: k.t, bau: k.tal.bau }); const nr = S.bruecken.length; for (let i = a; i <= e; i++) S.spanne[i] = nr; for (let i = Math.max(0, a - 6); i <= Math.min(N - 1, e + 6); i++) S.spNah[i] = Math.max(S.spNah[i], 1 - Math.max(0, a - i, i - e) / 6);
  }
  S.y.set(y);
}
