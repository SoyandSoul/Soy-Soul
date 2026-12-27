// Kopie aus games/tischdrift, dort ändern und tools/nach-rallye.mjs laufen lassen.
// Modell-Baukasten: aus einer Liste von Bausteinen (reines JSON) wird ein kantiges Low-Poly-Netz mit Farben je Ecke.
// Ohne DOM und ohne three.js, läuft auch in node und in anderen Spielen (Rallye). Beschreibung für Gemini: werkstatt/gemini/modelle.txt
// Maße in Metern, Winkel in Grad. +z = zur Fahrzeugnase, +y = oben, +x = linke Autoseite.
const { sin, cos, PI, abs, max, min, hypot, sqrt, round, floor } = Math, TAU = PI * 2, RAD = PI / 180;

// ---------- Farben ----------
const lin = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, cache = new Map();
const rgb = h => { let c = cache.get(h); if (!c) { const n = parseInt(h.slice(1), 16); c = [lin((n >> 16 & 255) / 255), lin((n >> 8 & 255) / 255), lin((n & 255) / 255)]; cache.set(h, c); } return c; };
/** Farbe heller (k > 1) oder dunkler (k < 1) */
export const ton = (h, k) => { const n = parseInt(h.slice(1), 16), f = v => max(0, min(255, round(k > 1 ? v + (255 - v) * (k - 1) : v * k))); return '#' + ((f(n >> 16 & 255) << 16 | f(n >> 8 & 255) << 8 | f(n & 255)) + 0x1000000).toString(16).slice(1); };
const ALU = '#c9cbc8', STAHL = '#8d9091', GUMMI = '#25272a', DUNKEL = '#1b1c1f', SCHRAUBE = '#8f9294';

// ---------- Kleine Vektorhilfen ----------
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mal = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const kreuz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], punkt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = a => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, misch = (a, b, t) => a + (b - a) * t, mischV = (a, b, t) => [misch(a[0], b[0], t), misch(a[1], b[1], t), misch(a[2], b[2], t)];
const dreh3 = (r = [0, 0, 0]) => { const [x, y, z] = r.map(v => v * RAD), a = cos(x), b = sin(x), c = cos(y), d = sin(y), e = cos(z), f = sin(z); return [c * e, -c * f, d, a * f + b * e * d, a * e - b * f * d, -b * c, b * f - a * e * d, b * e + a * f * d, a * c]; }; // Reihenfolge XYZ wie three.js
const mv = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];

/** Sammelt Dreiecke. Lage und Spiegelung liegen auf einem Stapel. */
export class Netz {
  constructor() { this.pos = []; this.col = []; this.licht = []; this.stapel = [{ m: dreh3(), p: [0, 0, 0], s: 1, x: 1 }]; this.glueht = 0; }
  get n() { return this.pos.length / 9; }
  /** Unterbau in eigener Lage: p Ort, r Drehung in Grad, s Größe, x -1 = an der Mittelebene gespiegelt */
  in(p, r, s, f) { const o = this.stapel.at(-1), m = dreh3(r || undefined), M = [0, 1, 2].flatMap(i => [0, 1, 2].map(k => o.m[i * 3] * m[k] + o.m[i * 3 + 1] * m[3 + k] + o.m[i * 3 + 2] * m[6 + k])); this.stapel.push({ m: M, p: add(o.p, mv(o.m, mal(p || [0, 0, 0], o.s))), s: o.s * (s || 1), x: o.x }); f(this); this.stapel.pop(); return this; }
  gespiegelt(f) { this.stapel.push({ ...this.stapel.at(-1), x: -this.stapel.at(-1).x }); f(this); this.stapel.pop(); return this; }
  tri(a, b, c, farbe) {
    const o = this.stapel.at(-1), k = rgb(farbe), P = [a, b, c].map(v => { const w = add(o.p, mv(o.m, mal(v, o.s))); return o.x < 0 ? [-w[0], w[1], w[2]] : w; }); if (o.x < 0) P.reverse();
    const n = kreuz(sub(P[1], P[0]), sub(P[2], P[0])); if (punkt(n, n) < 1e-16) return; for (const v of P) { this.pos.push(...v); this.col.push(...k); this.licht.push(this.glueht); }
  }
  quad(a, b, c, d, f) { this.tri(a, b, c, f); this.tri(a, c, d, f); }
  faecher(l, f) { for (let i = 1; i + 1 < l.length; i++) this.tri(l[0], l[i], l[i + 1], f); }
  /** Ringe gleicher Punktzahl verbinden. farbe: Text oder (ring, seite) => Text */
  ringe(R, farbe, zu = true) { const F = typeof farbe === 'function' ? farbe : () => farbe; for (let i = 0; i + 1 < R.length; i++) { const A = R[i], B = R[i + 1], n = A.length; for (let k = 0; k < (zu ? n : n - 1); k++) { const q = (k + 1) % n; this.quad(A[k], A[q], B[q], B[k], F(i, k)); } } }
  /** fertige Zahlenfelder: Ort, Normale (kantig), Farbe (linear), Leuchten */
  fertig() {
    const pos = new Float32Array(this.pos), nor = new Float32Array(pos.length); for (let i = 0; i < pos.length; i += 9) { const n = norm(kreuz([pos[i + 3] - pos[i], pos[i + 4] - pos[i + 1], pos[i + 5] - pos[i + 2]], [pos[i + 6] - pos[i], pos[i + 7] - pos[i + 1], pos[i + 8] - pos[i + 2]])); for (let k = 0; k < 9; k += 3) nor.set(n, i + k); }
    return { pos, nor, col: new Float32Array(this.col), licht: new Float32Array(this.licht), dreiecke: pos.length / 9 };
  }
}

// ---------- Grundformen (Mitte im Nullpunkt) ----------
/** Quader mit Fase. oben [x, z] verjüngt die Oberseite, deckel färbt sie anders */
export function quader(N, [w, h, l], c, fase = .06, oben = [1, 1], deckel) {
  const f = min(fase <= .5 ? fase * min(w, h, l) : fase, min(w, h, l) * .49), X = w / 2, Y = h / 2, Z = l / 2, T = (x, y, z) => { const t = (y + Y) / h; return [x * misch(1, oben[0], t), y, z * misch(1, oben[1], t)]; }, d = deckel || c;
  const e = []; for (const [sy, y0, y1] of [[-1, -Y, -Y + f], [1, Y, Y - f]]) { // je Ebene: Fläche und Kantenring
    const innen = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => T(a * (X - f), y0, b * (Z - f)));
    const ring = [[-X + f, -Z], [X - f, -Z], [X, -Z + f], [X, Z - f], [X - f, Z], [-X + f, Z], [-X, Z - f], [-X, -Z + f]].map(([a, b]) => T(a, y1, b)); e.push({ innen, ring, sy });
  }
  const [u, o] = e; N.quad(u.innen[0], u.innen[1], u.innen[2], u.innen[3], c); N.quad(o.innen[3], o.innen[2], o.innen[1], o.innen[0], d);
  for (let k = 0; k < 8; k++) { const q = (k + 1) % 8; N.quad(u.ring[q], u.ring[k], o.ring[k], o.ring[q], c); } // Seiten und senkrechte Fasen
  const kante = (E, um, F) => { const I = E.innen, R = E.ring, z = [[0, 0, 1, 1], [1, 2, 3, 2], [2, 4, 5, 3], [3, 6, 7, 0]]; for (const [a, r, r2, b] of z) um ? N.quad(R[r], R[r2], I[b], I[a], F) : N.quad(I[a], I[b], R[r2], R[r], F); for (const [i, r, r2] of [[1, 1, 2], [2, 3, 4], [3, 5, 6], [0, 7, 0]]) um ? N.tri(R[r], R[r2], I[i], F) : N.tri(I[i], R[r2], R[r], F); };
  kante(u, true, c); kante(o, false, d);
}
// Achse drehen: die Grundform liegt längs y
const laengs = (N, achse, f) => N.in(0, achse === 'x' ? [0, 0, -90] : achse === 'z' ? [90, 0, 0] : [0, 0, 0], 1, f);
/** Drehkörper um y. pts [[Radius, Höhe, Farbe?] …] von unten nach oben */
export function dreh(N, pts, c, n = 12, off = 0) {
  const K = pts.map(([r, y]) => Array.from({ length: n }, (_, i) => { const a = -(i + off) / n * TAU; return [r * cos(a), y, r * sin(a)]; }));
  N.ringe(K, i => pts[i + 1][2] || c); const a = pts[0], b = pts.at(-1); if (a[0] > 1e-4) N.faecher(K[0].slice().reverse(), a[2] || c); if (b[0] > 1e-4) N.faecher(K.at(-1), b[2] || c);
}
/** Zylinder mit Fase an beiden Enden */
export function zyl(N, r, l, c, { r2 = r, n = 12, fase = .12, achse = 'y', kappe } = {}) { const f = min(r, r2) * fase, h = l / 2; laengs(N, achse, () => dreh(N, [[r - f, -h], [r, -h + f], [r2, h - f], [r2 - f, h, kappe || c]].map((p, i) => i === 3 ? p : [...p, c]), c, n, .5)); if (kappe) laengs(N, achse, () => dreh(N, [[r2 - f, h], [0, h + 1e-4]], kappe, n, .5)); }
export function kugel(N, r, c, { n = 10, ringe = 6, s = [1, 1, 1], von = 0, bis = 1 } = {}) { const R = []; for (let i = 0; i <= ringe; i++) { const a = PI * (1 - misch(von, bis, i / ringe)); R.push(Array.from({ length: n }, (_, k) => { const b = -k / n * TAU; return [r * s[0] * sin(a) * cos(b), r * s[1] * cos(a), r * s[2] * sin(a) * sin(b)]; })); } N.ringe(R, c); if (von > .01) N.faecher(R[0].slice().reverse(), c); if (bis < .99) N.faecher(R.at(-1), c); }
/** Reif um y */
export function reif(N, r, d, c, { n = 16, m = 6, achse = 'y', bogen = 1 } = {}) { laengs(N, achse, () => { const zu = bogen >= 1, R = Array.from({ length: zu ? n : n + 1 }, (_, i) => { const a = i / n * TAU * bogen; return Array.from({ length: m }, (_, k) => { const b = (k + .5) / m * TAU, q = r + d * cos(b); return [q * cos(a), d * sin(b), q * sin(a)]; }); }); if (zu) R.push(R[0]); N.ringe(R, c); if (!zu) { N.faecher(R[0].slice().reverse(), c); N.faecher(R.at(-1), c); } }); }

// Linie mit runden Ecken
export function rund(pts, bogen = .06, k = 4) { if (pts.length < 3) return pts.slice(); const o = [pts[0]]; for (let i = 1; i + 1 < pts.length; i++) { const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]], u = sub(a, b), v = sub(c, b), r = min(bogen, hypot(...u) * .48, hypot(...v) * .48), p = add(b, mal(norm(u), r)), q = add(b, mal(norm(v), r)); for (let j = 0; j <= k; j++) { const t = j / k; o.push(add(add(mal(p, (1 - t) ** 2), mal(b, 2 * t * (1 - t))), mal(q, t * t))); } } o.push(pts.at(-1)); return o.filter((p, i) => !i || hypot(...sub(p, o[i - 1])) > 1e-4); }
/** Rohr entlang einer Linie. r Zahl oder (t) => Zahl, farbe Text oder (t) => Text (t 0 bis 1 nach Länge) */
export function rohr(N, linie, r, c, { n = 8, zu = true, platt = 1 } = {}) {
  if (linie.length < 2) return; const L = [0]; for (let i = 1; i < linie.length; i++) L.push(L[i - 1] + hypot(...sub(linie[i], linie[i - 1]))); const ges = L.at(-1), R = typeof r === 'function' ? r : () => r, F = typeof c === 'function' ? c : () => c;
  let t0 = norm(sub(linie[1], linie[0])), u = norm(kreuz(abs(t0[1]) < .9 ? [0, 1, 0] : [1, 0, 0], t0)); const K = [];
  linie.forEach((p, i) => { const t = norm(sub(linie[min(i + 1, linie.length - 1)], linie[max(i - 1, 0)])); u = norm(sub(u, mal(t, punkt(u, t)))); const v = kreuz(t, u), q = R(L[i] / ges); K.push(Array.from({ length: n }, (_, k) => { const a = (k + .5) / n * TAU; return add(p, add(mal(u, cos(a) * q), mal(v, sin(a) * q * platt))); })); });
  N.ringe(K, i => F((L[i] + L[i + 1]) / 2 / ges)); if (zu) { N.faecher(K[0].slice().reverse(), F(0)); N.faecher(K.at(-1), F(1)); }
}
// Stück einer Linie zwischen den Anteilen a und b
function stueck(linie, a, b) { const L = [0]; for (let i = 1; i < linie.length; i++) L.push(L[i - 1] + hypot(...sub(linie[i], linie[i - 1]))); const g = L.at(-1), at = d => { let i = 1; while (i < L.length - 1 && L[i] < d) i++; return mischV(linie[i - 1], linie[i], (d - L[i - 1]) / (L[i] - L[i - 1] || 1)); }, o = [at(a * g)]; linie.forEach((p, i) => { if (L[i] > a * g + 1e-4 && L[i] < b * g - 1e-4) o.push(p); }); o.push(at(b * g)); return o; }
const laenge = l => { let s = 0; for (let i = 1; i < l.length; i++) s += hypot(...sub(l[i], l[i - 1])); return s; };

// Vieleck in der Ebene x, y zu einer Platte der Dicke d längs z (Ohrenschnitt für einspringende Ecken)
export function platte(N, pts, d, c, rand = c) {
  let P = pts.map(p => [p[0], p[1]]), A = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; A += p[0] * q[1] - q[0] * p[1]; }); if (A < 0) P.reverse(); const h = d / 2, I = P.map((_, i) => i), T = [], kr = (a, b, q) => (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]);
  for (let w = 0; I.length > 3 && w < 400; w++) { const n = I.length; let hit = false; for (let i = 0; i < n; i++) { const [a, b, q] = [I[(i + n - 1) % n], I[i], I[(i + 1) % n]].map(k => P[k]); if (kr(a, b, q) <= 1e-12) continue; if (I.some(k => ![a, b, q].includes(P[k]) && kr(a, b, P[k]) >= 0 && kr(b, q, P[k]) >= 0 && kr(q, a, P[k]) >= 0)) continue; T.push([a, b, q]); I.splice(i, 1); hit = true; break; } if (!hit) break; } if (I.length >= 3) for (let i = 1; i + 1 < I.length; i++) T.push([P[I[0]], P[I[i]], P[I[i + 1]]]);
  for (const [a, b, q] of T) { N.tri([...a, h], [...b, h], [...q, h], c); N.tri([...q, -h], [...b, -h], [...a, -h], c); } P.forEach((p, i) => { const q = P[(i + 1) % P.length]; N.quad([...p, -h], [...q, -h], [...q, h], [...p, h], rand); });
}
const huelle = P => { P = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const f = L => { const o = []; for (const p of L) { while (o.length > 1 && (o.at(-1)[0] - o.at(-2)[0]) * (p[1] - o.at(-2)[1]) - (o.at(-1)[1] - o.at(-2)[1]) * (p[0] - o.at(-2)[0]) <= 0) o.pop(); o.push(p); } o.pop(); return o; }; return [...f(P), ...f(P.slice().reverse())]; };

// ---------- Bauteile ----------
// Jeder Eintrag: (Netz, Angaben) => void. Vorgaben stehen in VORGABE und werden vorher eingesetzt.
const B = {
  // --- Grundformen ---
  quader: (N, t) => quader(N, t.s, t.c, t.fase, t.oben, t.c2),
  zyl: (N, t) => zyl(N, t.r, t.l, t.c, { r2: t.r2 ?? t.r, n: t.n, achse: t.achse, kappe: t.c2 }),
  kugel: (N, t) => kugel(N, t.r, t.c, { n: t.n, s: t.s }),
  ring: (N, t) => reif(N, t.r, t.dick, t.c, { achse: t.achse, n: t.n, bogen: t.bogen }),
  dreh: (N, t) => laengs(N, t.achse, () => dreh(N, t.pts, t.c, t.n)),
  platte: (N, t) => platte(N, t.pts, t.dick, t.c, t.c2 || t.c),
  /** Leitung mit runden Ecken, muffe = farbige Schlauchstücke an den Enden (und bei muffen an weiteren Stellen) */
  rohr(N, t) { const l = rund(t.pts, t.bogen, 3), g = laenge(l); rohr(N, l, t.r, t.c, { n: t.n }); if (t.muffe) for (const m of t.muffen || [t.r * 1.6 / g, 1 - t.r * 1.6 / g]) { const h = min(.45, t.r * 1.25 / g), a = max(0, m - h), b = min(1, m + h), s = stueck(l, a, b); rohr(N, s, t.r * 1.17, t.muffe, { n: t.n }); for (const e of [.12, .8]) rohr(N, stueck(s, e, e + .1), t.r * 1.25, SCHRAUBE, { n: t.n }); } },
  /** Bündel dünner Kabel */
  kabel(N, t) { const l = rund(t.pts, .05, 3); t.farben.forEach((f, i) => { const a = i / t.farben.length * TAU, o = t.farben.length > 1 ? t.r * 1.25 : 0; rohr(N, l.map((p, k) => add(p, [cos(a + k * .25) * o, sin(a + k * .25) * o, sin(a) * o * .5])), t.r, f, { n: 5 }); }); },

  // --- Motorkern (Kurbelwelle längs z) ---
  /** Motorblock: s [Breite, Höhe, Länge], Kopf heller obenauf, Rippen an den Seiten, dunkle Ölwanne unten */
  block(N, t) {
    const [w, h, l] = t.s, k = h * .3, u = h * .22; quader(N, [w, h - k - u, l], t.c, .05); N.in([0, 0, 0], 0, 1, () => {
      N.in([0, (h - k - u) / 2 + k / 2, 0], 0, 1, () => quader(N, [w * 1.04, k, l * .985], t.kopf, .08)); N.in([0, -(h - k - u) / 2 - u / 2, 0], 0, 1, () => quader(N, [w * .84, u, l * .9], t.wanne, .1, [1.12, 1.05]));
      for (const s of [1, -1]) for (let i = 0; i < t.zylinder; i++) { const z = (i - (t.zylinder - 1) / 2) * l * .86 / t.zylinder; N.in([s * w * .5, -h * .02, z], 0, 1, () => quader(N, [w * .06, (h - k - u) * .72, l * .5 / t.zylinder], ton(t.c, .88), .2)); }
      N.in([0, (h - k - u) / 2, 0], 0, 1, () => quader(N, [w * 1.07, h * .035, l * 1.01], ton(t.c, .55), .2)); // Kopfdichtung
      N.in([0, h * .1, l * .5], 0, 1, () => quader(N, [w * .86, h * .8, l * .035], ton(t.kopf, .86), .2)); // Stirndeckel
      for (const [x, y] of [[-.36, .4], [.36, .4], [-.38, 0], [.38, 0], [-.3, -.22], [.3, -.22]]) N.in([x * w, y * h, l * .522], 0, 1, () => zyl(N, w * .025, .008, SCHRAUBE, { n: 6, achse: 'z' }));
    });
  },
  /** Ventildeckel längs z: Rippen, Schrauben, Öldeckel, Zündspulen oder Kabel, Streifen */
  deckel(N, t) {
    const [w, h, l] = t.s, X = w / 2, Z = l / 2, pr = [[-X, -h / 2], [X, -h / 2], [X, -h * .28], [X * .93, -h * .12], [X * .78, h * .34], [X * .66, h / 2], [-X * .66, h / 2], [-X * .78, h * .34], [-X * .93, -h * .12], [-X, -h * .28]];
    const sch = (z, k, dy = 0) => pr.map(([x, y]) => [x * k, y * (y > 0 ? misch(1, k, .5) : 1) + dy, z]); const R = [sch(-Z, .94), sch(-Z + l * .02, 1), sch(Z - l * .02, 1), sch(Z, .94)]; N.ringe(R.map(r => r.slice()), (i, k) => k === 1 || k === 9 ? ton(t.c, .82) : t.c); N.faecher(R[0].slice().reverse(), t.c); N.faecher(R.at(-1), t.c);
    N.in([0, -h * .42, 0], 0, 1, () => quader(N, [w * 1.05, h * .16, l * 1.015], ton(t.c, .72), .2)); // Dichtflansch
    const n = t.rippen; if (n) for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * w * 1.16 / max(3, n); N.in([x, h * .5, 0], 0, 1, () => quader(N, [w * .5 / max(3, n), h * .16, l * .92], t.c2 || ton(t.c, 1.16), .2)); }
    t.streifen.forEach((f, i) => N.in([(i - (t.streifen.length - 1) / 2) * w * .13 + w * t.streifenx, h * .52, 0], 0, 1, () => quader(N, [w * .1, h * .06, l * .94], f, .1)));
    const m = max(3, round(l / .075)); for (const s of [1, -1]) for (let i = 0; i < m; i++) N.in([s * w * .47, -h * .26, (i - (m - 1) / 2) * l * .92 / (m - 1)], 0, 1, () => { zyl(N, w * .035, h * .24, ton(t.c, .9), { n: 6 }); N.in([0, h * .15, 0], 0, 1, () => zyl(N, w * .022, h * .08, SCHRAUBE, { n: 6 })); });
    for (let i = 0; i < t.spulen; i++) N.in([w * t.spulenx, h * .5, (i - (t.spulen - 1) / 2) * l * .86 / t.spulen], 0, 1, () => B.spule(N, { c: t.spule, g: w * .2 }));
    for (let i = 0; i < t.kerzen; i++) N.in([w * t.spulenx, h * .5, (i - (t.kerzen - 1) / 2) * l * .86 / t.kerzen], 0, 1, () => { zyl(N, w * .07, h * .34, GUMMI, { n: 8 }); N.in([0, h * .3, 0], 0, 1, () => kugel(N, w * .06, t.kabel || GUMMI, { n: 6, ringe: 4 })); });
    if (t.oeldeckel) N.in([w * .02 - w * t.spulenx * .9, h * .56, l * .34], 0, 1, () => { zyl(N, w * .13, h * .2, t.oeldeckel, { n: 8 }); N.in([0, h * .14, 0], 0, 1, () => quader(N, [w * .2, h * .12, w * .05], t.oeldeckel, .2)); });
  },
  /** einzelne Zündspule, Größe g */
  spule(N, t) { const g = t.g; N.in([0, g * .2, 0], 0, 1, () => quader(N, [g, g * .55, g * .8], t.c, .14)); N.in([0, g * .62, 0], 0, 1, () => quader(N, [g * .62, g * .42, g * .6], ton(t.c, 1.12), .16)); N.in([g * .6, g * .28, 0], 0, 1, () => quader(N, [g * .5, g * .34, g * .44], ton(t.c, .7), .12)); N.in([-g * .3, g * .52, g * .22], 0, 1, () => zyl(N, g * .09, g * .12, SCHRAUBE, { n: 6 })); },
  /** Turbolader: Achse längs z, Ansaugöffnung nach +z. r = Radius der Verdichterschnecke */
  turbo(N, t) {
    const r = t.r, schnecke = (z, R, c, sinn, dick) => { const n = 14, m = 7, K = []; for (let i = 0; i <= n; i++) { const a = i / n * TAU * sinn, q = R * misch(.22, dick, i / n), o = R * .74; K.push(Array.from({ length: m }, (_, k) => { const b = (k + .5) / m * TAU * sinn; return [cos(a) * (o + q * cos(b)), sin(a) * (o + q * cos(b)), z + q * .92 * sin(b)]; })); } N.ringe(K, c); const e = K.at(-1), mi = mal(e.reduce(add), 1 / m), ri = [-sin(TAU) * sinn, sinn, 0]; const aus = [mi, add(mi, mal(ri, R * .72)), add(mi, mal(ri, R * .95))]; rohr(N, aus, u => R * misch(dick, dick * .92, u), c, { n: 7 }); rohr(N, [add(mi, mal(ri, R * .82)), add(mi, mal(ri, R * .96))], R * dick * 1.12, ton(c, .85), { n: 7 }); };
    schnecke(r * .36, r, t.kalt, 1, .37); schnecke(-r * .62, r * .86, t.heiss, -1, .38); // Verdichter und Turbine
    laengs(N, 'z', () => { dreh(N, [[r * .74, r * .1], [r * .78, r * .3], [r * .62, r * .66], [r * .5, r * .82], [r * .5, r * 1.06], [r * .54, r * 1.1], [r * .54, r * 1.2], [r * .43, r * 1.2, ton(t.kalt, 1.12)], [r * .4, r * .95, DUNKEL], [r * .12, r * .86, DUNKEL]], t.kalt, 14); dreh(N, [[r * .09, r * .8], [r * .13, r * .98], [r * .05, r * 1.08]], ALU, 6); for (let i = 0; i < 7; i++) N.in([0, r * .92, 0], [0, i / 7 * 360, 0], 1, () => N.in([r * .25, 0, 0], [28, 0, 0], 1, () => quader(N, [r * .26, r * .02, r * .15], ton(t.kalt, .8), .1)));
      dreh(N, [[r * .34, -r * .5], [r * .4, -r * .4], [r * .3, -r * .18], [r * .3, -r * .02], [r * .42, r * .08]], ton(t.kalt, .7), 10); dreh(N, [[r * .44, -r * 1.36], [r * .5, -r * 1.34], [r * .5, -r * 1.24], [r * .4, -r * 1.2], [r * .42, -r * .95], [r * .62, -r * .75]], t.heiss, 12); });
    if (t.dose) N.in([r * .95, -r * .35, r * .1], 0, 1, () => { zyl(N, r * .3, r * .34, t.dose, { n: 10, achse: 'z' }); rohr(N, [[0, 0, -r * .1], [-r * .1, 0, -r * .7]], r * .04, SCHRAUBE, { n: 5 }); });
    rohr(N, rund([[0, r * .3, -r * .12], [0, r * .8, -r * .12], [r * .1, r * .95, -r * .3]], r * .2, 2), r * .07, STAHL, { n: 6 }); // Ölleitung
  },
  /** Fächerkrümmer: Rohre von den Auslässen (von) gebündelt in einen Sammler (nach) */
  kruemmer(N, t) {
    const n = t.von.length; t.von.forEach((p, i) => { const a = norm(t.aus), h = add(p, mal(a, t.weit)), w = i / max(1, n - 1) - .5, z = add(t.nach, [0, 0, 0]), q = [t.nach[0] + (i % 2 ? .35 : -.35) * t.r * 2, t.nach[1], t.nach[2] + (i < n / 2 ? -.5 : .5) * t.r * 1.8], v = [misch(h[0], q[0], .55) + a[0] * t.weit * .3, misch(h[1], q[1], .5), misch(h[2], q[2], .35 + abs(w) * .2)]; rohr(N, rund([p, h, v, add(q, [0, t.r * 2.4, 0]), z[1] < p[1] ? q : q], t.weit * .8, 3), t.r, i % 2 ? ton(t.c, .9) : t.c, { n: 7 }); N.in(p, [0, abs(a[0]) > .5 ? 90 : 0, 0], 1, () => quader(N, [t.r * 3.2, t.r * 2.8, t.r * .7], ton(t.c, .6), .16)); });
    N.in(t.nach, 0, 1, () => { dreh(N, [[t.r * 1.5, -t.r * 5], [t.r * 1.5, -t.r * 2.4], [t.r * 2.3, -t.r * .4], [t.r * 2.3, t.r * .5]], ton(t.c, .84), 9); });
  },
  /** Ansaugtrichter, Öffnung nach +y */
  trichter(N, t) { const r = t.r, l = t.l; dreh(N, [[r * .74, -l / 2], [r * .7, l * .02], [r * .78, l * .24], [r * .98, l * .42], [r * 1.06, l * .5], [r * .98, l * .53], [r * .74, l * .4, ton(t.c, .92)], [r * .58, l * .18, ton(t.c, .7)], [r * .54, -l * .12, DUNKEL], [0, -l * .13, DUNKEL]], t.c, t.n || 12); dreh(N, [[r * .84, -l * .5], [r * .88, -l * .47], [r * .88, -l * .36], [r * .84, -l * .33]], t.sockel || ton(t.c, .75), t.n || 12); },
  /** Ansaugbrücke: Sammler längs z und Rohre zum Kopf (nach = Versatz vom Sammler zum Einlass) */
  sammler(N, t) {
    const [w, h, l] = t.s; quader(N, [w, h, l], t.c, .24); if (t.rippen) for (let i = 0; i < t.rippen; i++) N.in([0, 0, (i - (t.rippen - 1) / 2) * l * .9 / t.rippen], 0, 1, () => quader(N, [w * 1.05, h * 1.06, l * .32 / t.rippen], ton(t.c, 1.12), .24));
    for (let i = 0; i < t.rohre; i++) { const z = (i - (t.rohre - 1) / 2) * (t.teilung || l * .88 / t.rohre), a = [0, 0, z], b = [t.nach[0], t.nach[1], z + t.nach[2]], m = t.bauch ? [misch(a[0], b[0], .5), max(a[1], b[1]) + t.bauch, z] : mischV(a, b, .5), L = rund([a, m, b], .12, 3); rohr(N, L, t.r, t.rohrfarbe || t.c, { n: 8 }); if (t.muffe) { rohr(N, stueck(L, .36, .66), t.r * 1.18, t.muffe, { n: 8 }); rohr(N, stueck(L, .38, .43), t.r * 1.27, SCHRAUBE, { n: 8 }); rohr(N, stueck(L, .59, .64), t.r * 1.27, SCHRAUBE, { n: 8 }); } }
    if (t.klappe) N.in([0, 0, l * .5 * t.klappe], 0, 1, () => { zyl(N, h * .4, h * .5, ton(t.c, .86), { n: 10, achse: 'z' }); N.in([h * .44, 0, 0], 0, 1, () => quader(N, [h * .22, h * .4, h * .3], GUMMI, .16)); });
  },
  /** Lichtmaschine, Riemenscheibe nach +z */
  lima(N, t) { const r = t.r; laengs(N, 'z', () => { dreh(N, [[r * .72, -r * .62], [r * .94, -r * .5], [r, -r * .3], [r, r * .3], [r * .92, r * .5], [r * .6, r * .62]], t.c, 14); dreh(N, [[r * 1.02, -r * .07], [r * 1.02, r * .07]], ton(t.c, .55), 14); }); for (let i = 0; i < 10; i++) N.in([cos(i / 10 * TAU) * r * .74, sin(i / 10 * TAU) * r * .74, r * .56], [0, 0, i * 36], 1, () => quader(N, [r * .3, r * .1, r * .06], DUNKEL, .1)); N.in([0, 0, r * .84], 0, 1, () => B.scheibe(N, { r: r * .5, b: r * .3, c: '#3a3c40' })); N.in([0, r * 1.08, 0], 0, 1, () => quader(N, [r * .4, r * .34, r * .5], ton(t.c, .9), .16)); N.in([r * .3, 0, -r * .72], 0, 1, () => quader(N, [r * .6, r * .5, r * .24], GUMMI, .16)); },
  /** Riemenscheibe, Achse z */
  scheibe(N, t) { const r = t.r, b = t.b; laengs(N, 'z', () => { dreh(N, [[r * .9, -b / 2], [r, -b * .42], [r, -b * .28], [r * .88, -b * .18], [r * .88, b * .18], [r, b * .28], [r, b * .42], [r * .9, b / 2], [r * .74, b * .5, ton(t.c, .8)], [r * .7, b * .3, ton(t.c, .7)], [r * .34, b * .3, ton(t.c, .9)], [r * .3, b * .56, STAHL], [r * .14, b * .6, STAHL]], t.c, 14); }); if (r > .03) for (let i = 0; i < 5; i++) N.in([cos(i / 5 * TAU) * r * .52, sin(i / 5 * TAU) * r * .52, b * .31], 0, 1, () => zyl(N, r * .12, b * .04, DUNKEL, { n: 6, achse: 'z' })); },
  /** Keilriemen um mehrere Scheiben: um [[x, y, r] …] */
  riemen(N, t) { const P = huelle(t.um.flatMap(([x, y, r]) => Array.from({ length: 14 }, (_, i) => [x + cos(i / 14 * TAU) * (r + .002), y + sin(i / 14 * TAU) * (r + .002)]))), m = mal(P.reduce((a, p) => [a[0] + p[0], a[1] + p[1], 0], [0, 0, 0]), 1 / P.length), A = P.map((p, i) => { const a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length], d = norm([b[1] - a[1], a[0] - b[0], 0]); return [p[0] + d[0] * .007, p[1] + d[1] * .007]; }), h = t.b / 2; P.forEach((p, i) => { const k = (i + 1) % P.length, [a, b, c, d] = [p, P[k], A[k], A[i]]; N.quad([...c, h], [...b, h], [...a, h], [...d, h], t.c); N.quad([...d, -h], [...a, -h], [...b, -h], [...c, -h], t.c); N.quad([...c, -h], [...c, h], [...d, h], [...d, -h], t.c); N.quad([...b, h], [...b, -h], [...a, -h], [...a, h], t.c); }); },
  /** Lüfterrad, Achse z */
  luefter(N, t) { const r = t.r; for (let i = 0; i < t.blaetter; i++) N.in(0, [0, 0, i / t.blaetter * 360], 1, () => N.in([r * .56, 0, 0], [28, 0, 0], 1, () => quader(N, [r * .82, r * .36, r * .04], t.c, .1))); zyl(N, r * .26, r * .3, ton(t.c, .8), { n: 8, achse: 'z' }); if (t.ring) reif(N, r, r * .05, ton(t.c, .7), { achse: 'z', n: 18, m: 5 }); },
  /** Kühler oder Ladeluftkühler: s [Breite, Höhe, Tiefe], Lamellen quer, Endkästen links und rechts */
  kuehler(N, t) {
    const [w, h, d] = t.s, k = min(w * .12, .07); quader(N, [w - k * 1.6, h * .96, d * .72], ton(t.c, .62), .06); const n = t.lamellen; for (let i = 0; i < n; i++) N.in([0, (i - (n - 1) / 2) * h * .94 / n, 0], 0, 1, () => quader(N, [w - k * 1.7, h * .56 / n, d * .94], i % 2 ? t.c : ton(t.c, 1.12), .2));
    for (const s of [1, -1]) N.in([s * (w / 2 - k / 2), 0, 0], 0, 1, () => { quader(N, [k, h * 1.04, d * 1.12], t.kasten || ton(t.c, 1.08), .2); N.in([0, h * .5, 0], 0, 1, () => quader(N, [k * .7, h * .05, d * .8], ton(t.c, .8), .2)); });
    if (t.stutzen) for (const s of [1, -1]) N.in([s * (w / 2 - k * .4), h * t.stutzen, -d * .5], 0, 1, () => zyl(N, d * .34, d * .7, t.c, { n: 8, achse: 'z' })); if (t.deckel) N.in([w / 2 - k / 2, h * .56, 0], 0, 1, () => { zyl(N, k * .34, h * .06, ton(t.c, .7), { n: 8 }); N.in([0, h * .05, 0], 0, 1, () => zyl(N, k * .46, h * .05, t.deckel, { n: 8 })); });
    for (let i = 0; i < t.luefter; i++) N.in([(i - (t.luefter - 1) / 2) * (w - k * 2) / t.luefter, 0, -d * .72], 0, 1, () => { const r = min(h * .46, (w - k * 2) / t.luefter * .46); B.luefter(N, { r, blaetter: 6, c: '#33363a', ring: 1 }); for (let a = 0; a < 4; a++) N.in([0, 0, -r * .16], [0, 0, a * 45], 1, () => quader(N, [r * 2, r * .05, r * .05], '#2a2c30', .1)); });
  },

  // --- Umfeld im Motorraum ---
  /** offener Kegelfilter, Spitze nach +z */
  filter(N, t) { const r = t.r, l = t.l, n = 24, R = [[1, 0], [.98, .08], [.66, .88]].map(([k, z]) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, q = r * k * (i % 2 ? .86 : 1); return [cos(a) * q, sin(a) * q, l * (z - .5)]; })); N.ringe(R, (i, k) => k % 2 ? t.c : ton(t.c, .72)); laengs(N, 'z', () => { dreh(N, [[r * .6, -l * .78], [r * .62, -l * .56], [r * 1.05, -l * .54], [r * 1.05, -l * .42], [r * .9, -l * .4]], t.kappe, 14); dreh(N, [[r * .72, l * .34], [r * .72, l * .44], [r * .56, l * .5], [r * .2, l * .5]], t.kappe, 14); }); },
  batterie(N, t) { const [w, h, l] = t.s; quader(N, [w, h * .8, l], t.c, .07); N.in([0, h * .46, 0], 0, 1, () => quader(N, [w * 1.02, h * .16, l * 1.02], ton(t.c, 1.2), .14)); for (const s of [1, -1]) N.in([s * w * .34, h * .6, l * .3], 0, 1, () => { zyl(N, w * .06, h * .16, STAHL, { n: 8 }); quader(N, [w * .17, h * .1, l * .24], s > 0 ? t.pol : ton(t.c, 1.4), .2); }); for (let i = 0; i < 4; i++) N.in([(i - 1.5) * w * .19, h * .56, -l * .22], 0, 1, () => zyl(N, w * .05, h * .05, ton(t.c, 1.35), { n: 6 })); },
  /** Flüssigkeitsbehälter mit Deckel, fluessig färbt den unteren Teil */
  behaelter(N, t) { const [w, h, l] = t.s, u = t.fluessig ? t.stand : 0; if (u) N.in([0, -h / 2 + h * u / 2, 0], 0, 1, () => quader(N, [w, h * u, l], t.fluessig, .05)); N.in([0, h * u / 2, 0], 0, 1, () => quader(N, [w, h * (1 - u), l], t.c, .1, [.94, .94])); N.in([w * t.halsx, h * .55, 0], 0, 1, () => { const r = min(w, l) * .24; zyl(N, r * .8, h * .14, t.c, { n: 8 }); N.in([0, h * .13, 0], 0, 1, () => { zyl(N, r, h * .15, t.deckel, { n: 8 }); quader(N, [r * 1.3, h * .2, r * .3], ton(t.deckel, 1.15), .2); }); }); },
  /** Ölabscheider, Trockensumpftank und andere Dosen */
  dose(N, t) { const { r, l } = t; dreh(N, [[r * .9, -l / 2], [r, -l * .46], [r, l * .4], [r * .9, l * .46], [r * .5, l * .5], [r * .5, l * .56], [r * .62, l * .57, t.deckel], [r * .62, l * .66, t.deckel], [r * .5, l * .69, t.deckel]], t.c, 12); for (const y of [-.24, .2]) N.in([0, l * y, 0], 0, 1, () => dreh(N, [[r * 1.03, -l * .025], [r * 1.05, 0], [r * 1.03, l * .025]], ton(t.c, .76), 12)); for (const a of [.3, 1.5]) N.in([cos(a) * r, l * .32, sin(a) * r], [0, -a / RAD, 0], 1, () => zyl(N, r * .16, r * .5, t.anschluss || STAHL, { n: 6, achse: 'x' })); },
  /** Bremskraftverstärker mit Hauptbremszylinder, ragt nach +z aus der Spritzwand */
  bkv(N, t) { const r = t.r; laengs(N, 'z', () => { dreh(N, [[r * .8, -r * .5], [r * .97, -r * .3], [r, -r * .06], [r * 1.06, 0], [r, r * .06], [r * .9, r * .28], [r * .5, r * .5], [r * .3, r * .55]], t.c, 16); dreh(N, [[r * .22, r * .5], [r * .22, r * 1.5], [r * .15, r * 1.6]], ALU, 8); }); for (let i = 0; i < t.toepfe; i++) N.in([0, r * .42, r * (.78 + i * .5)], 0, 1, () => { zyl(N, r * .1, r * .3, ALU, { n: 6 }); N.in([0, r * .26, 0], 0, 1, () => B.behaelter(N, { s: [r * .46, r * .4, r * .44], c: t.topf, deckel: t.deckel, halsx: 0, fluessig: null, stand: 0 })); }); rohr(N, rund([[r * .2, 0, r * 1.1], [r * .6, -.02, r * 1.1], [r * .7, -r * .9, r * .9]], r * .3, 2), r * .045, STAHL, { n: 5 }); },
  /** Sicherungskasten; mit farben offen und mit bunten Sicherungen */
  sicherung(N, t) { const [w, h, l] = t.s; quader(N, [w, h, l], t.c, .1); if (t.farben) { const n = t.farben.length, z = n > 5 ? 2 : 1, m = Math.ceil(n / z); t.farben.forEach((f, i) => N.in([((i % m) - (m - 1) / 2) * w * .84 / m, h * .56, (floor(i / m) - (z - 1) / 2) * l * .42], 0, 1, () => quader(N, [w * .52 / m, h * .3, l * .28], f, .16))); } else { N.in([0, h * .52, 0], 0, 1, () => quader(N, [w * .94, h * .16, l * .92], ton(t.c, 1.25), .2)); for (let i = 0; i < 3; i++) N.in([(i - 1) * w * .27, h * .62, 0], 0, 1, () => quader(N, [w * .16, h * .1, l * .74], ton(t.c, 1.5), .2)); } },
  /** Zündverteiler mit Kabelanschlüssen */
  verteiler(N, t) { const r = t.r; dreh(N, [[r * .7, -r * 1.4], [r * .7, -r * .6, ALU], [r, -r * .55], [r, r * .3], [r * .7, r * .6]], t.c, 10); for (let i = 0; i <= t.n; i++) { const a = i / t.n * TAU; N.in(i === t.n ? [0, r * .7, 0] : [cos(a) * r * .6, r * .68, sin(a) * r * .6], 0, 1, () => zyl(N, r * .17, r * .4, ton(t.c, 1.3), { n: 6 })); } },
  /** Domstrebe: Rohre zwischen Punkten, runde Teller an den Domen */
  domstrebe(N, t) { for (const [a, b] of t.rohre) { rohr(N, [a, mischV(a, b, .05), mischV(a, b, .1), mischV(a, b, .9), mischV(a, b, .95), b], u => u < .04 || u > .96 ? t.r * .75 : t.r, t.c, { n: 8, platt: .8 }); } for (const p of t.dome) N.in(p, 0, 1, () => { dreh(N, [[t.teller, -t.r * 1.5], [t.teller * 1.04, -t.r * .9], [t.teller, -t.r * .5], [t.teller * .5, -t.r * .4, ton(t.c, .8)], [t.teller * .45, t.r * .2, STAHL], [t.teller * .3, t.r * .4, STAHL]], t.c, 12); for (let i = 0; i < 3; i++) N.in([cos(i / 3 * TAU + .5) * t.teller * .74, -t.r * .3, sin(i / 3 * TAU + .5) * t.teller * .74], 0, 1, () => zyl(N, t.teller * .11, t.r * .7, SCHRAUBE, { n: 6 })); N.in([0, t.r * .6, 0], 0, 1, () => quader(N, [t.r * 2.4, t.r * 1.5, t.r * 2.4], ton(t.c, .92), .2)); }); },

  // --- Karosserie und Cockpit ---
  /** runder Zusatzscheinwerfer, leuchtet nach +z */
  lampe(N, t) { const r = t.r; laengs(N, 'z', () => { dreh(N, [[r * .5, -t.tief], [r * .86, -t.tief * .72], [r, -t.tief * .1], [r, 0], [r * .92, .004, t.rand || t.c]], t.c, 12); const g = N.glueht; N.glueht = t.licht; dreh(N, [[r * .9, .002], [r * .86, r * .1], [r * .5, r * .17]], t.glas, 12); N.glueht = g; }); },
  /** Rad mit Reifen, Achse x, Außenseite +x */
  rad(N, t) { const { r, b } = t, n = 18, A = [[.62, -.5], [.9, -.5], [1, -.34], [1, .34], [.9, .5], [.64, .5], [.6, .42], [.5, -.1], [0, -.12]].map(([q, x]) => [r * q, b * x]); laengs(N, 'x', () => { dreh(N, A, t.reifen, n); dreh(N, [[r * .64, b * .47], [r * .6, b * .5], [r * .56, b * .4], [r * .52, b * .1, ton(t.felge, .7)], [r * .16, b * .12, ton(t.felge, .7)]], t.felge, n); }); if (t.stollen) for (let i = 0; i < n; i++) for (const s of [1, -1]) N.in(0, [(i + (s > 0 ? .5 : 0)) / n * 360, 0, 0], 1, () => N.in([s * b * .24, r * 1.005, 0], 0, 1, () => quader(N, [b * .34, r * .06, r * .17], ton(t.reifen, 1.1), .1))); for (let i = 0; i < t.speichen; i++) N.in([b * .3, 0, 0], [i / t.speichen * 360, 0, 0], 1, () => N.in([0, r * .35, 0], 0, 1, () => quader(N, [b * .16, r * .5, r * .15], t.felge, .16, [1, .8]))); N.in([b * .36, 0, 0], 0, 1, () => zyl(N, r * .15, b * .2, ton(t.felge, .85), { n: 8, achse: 'x' })); },
  /** Flügelprofil quer (x): s [Breite, Dicke, Tiefe], Vorderkante zeigt nach +z */
  fluegel(N, t) { const [w, h, l] = t.s, pr = [[.5, 0], [.4, .36], [.1, .5], [-.3, .28], [-.5, .06], [-.5, -.06], [-.2, -.06], [.2, -.28], [.42, -.3]].map(([z, y]) => [y * h, z * l]), R = [-w / 2, w / 2].map(x => pr.map(([y, z]) => [x, y, z])); N.ringe([R[1], R[0]], t.c); N.faecher(R[1], t.c); N.faecher(R[0].slice().reverse(), t.c); },
  /** Lenkrad, Achse zum Fahrer -z: Kranz, Speichen, Nabe, Knöpfe */
  lenkrad(N, t) { const { r } = t; if (t.eckig) { const w = r, L = [[-.62, -.72], [.62, -.72], [.96, -.3], [1, .25], [.72, .72], [-.72, .72], [-1, .25], [-.96, -.3]].map(([x, y]) => [x * w, y * w, 0]); rohr(N, rund([[0, -.72 * w, 0], ...L.slice(1), L[0], [0, -.72 * w, 0]], r * .22, 2), r * .1, t.c, { n: 7 }); } else reif(N, r, r * .085, t.c, { achse: 'z', n: 22, m: 7 }); for (const a of t.eckig ? [0, 180] : [0, 180, 270]) N.in(0, [0, 0, a], 1, () => N.in([r * .5, 0, .012], [0, 14, 0], 1, () => quader(N, [r * .96, r * .17, r * .05], t.speiche, .2))); zyl(N, r * .26, r * .2, ton(t.speiche, .7), { n: 10, achse: 'z' }); N.in([0, 0, r * .5], 0, 1, () => zyl(N, r * .1, r * .9, STAHL, { n: 8, achse: 'z' })); if (t.streifen) N.in([0, r * (t.eckig ? .72 : 1), 0], 0, 1, () => quader(N, [r * .16, r * .24, r * .24], t.streifen, .2)); t.knoepfe.forEach((f, i) => { const s = i % 2 ? -1 : 1, k = floor(i / 2); N.in([s * r * (.34 + k * .17), r * (.02 + (k % 2 ? .1 : -.04)), -r * .1], 0, 1, () => zyl(N, r * .055, r * .06, f, { n: 8, achse: 'z' })); }); },
  /** Schalensitz: Sitzfläche unten im Nullpunkt, Lehne bei -z, Blick nach +z */
  sitz(N, t) { const [w, h, l] = t.s, q = (p, r, s, c, o) => N.in(p, r, 1, () => quader(N, s, c, .14, o)); q([0, h * .1, 0], [-6, 0, 0], [w * .72, h * .13, l * .9], t.polster); q([0, h * .06, 0], 0, [w * .9, h * .08, l * .94], t.c); q([0, h * .52, -l * .4], [-12, 0, 0], [w * .86, h * .86, l * .16], t.c, [.72, 1]); q([0, h * .5, -l * .33], [-12, 0, 0], [w * .56, h * .7, l * .1], t.polster, [.8, 1]); q([0, h * .93, -l * .5], [-12, 0, 0], [w * .5, h * .2, l * .14], t.c, [.8, 1]); for (const s of [1, -1]) { q([s * w * .42, h * .15, l * .04], 0, [w * .12, h * .2, l * .8], t.c); q([s * w * .4, h * .55, -l * .31], [-12, 0, 0], [w * .1, h * .5, l * .3], t.c, [.8, .7]); if (t.fluegel) q([s * w * .28, h * .94, -l * .4], [-12, 0, 0], [w * .07, h * .2, l * .32], t.c); if (t.gurt) { q([s * w * .13, h * .56, -l * .265], [-12, 0, 0], [w * .09, h * .66, l * .03], t.gurt); q([s * w * .14, h * .185, -l * .02], [-6, 0, s * 20], [w * .2, h * .03, l * .1], t.gurt); } } },
  /** Rundinstrument, Blickseite -z (zum Fahrer) */
  instrument(N, t) { const r = t.r; N.in(0, [0, 180, 0], 1, () => { laengs(N, 'z', () => dreh(N, [[r * .9, -r * .5], [r, -r * .4], [r, r * .1], [r * .88, r * .12], [r * .84, .001, t.blatt], [0, .002, t.blatt]], t.c, 14)); const g = N.glueht; N.glueht = t.licht; for (let i = 0; i < 9; i++) { const a = (225 - i * 33.75) * RAD; N.in([cos(a) * r * .68, sin(a) * r * .68, .003], [0, 0, a / RAD], 1, () => quader(N, [r * .16, r * .05, .002], i > 6 ? '#e0362f' : t.skala, .1)); } const z = (225 - t.wert * 270) * RAD; N.in([cos(z) * r * .28, sin(z) * r * .28, .006], [0, 0, z / RAD], 1, () => quader(N, [r * .66, r * .07, .003], t.nadel, .1)); N.glueht = g; zyl(N, r * .1, .012, DUNKEL, { n: 8, achse: 'z' }); }); },
  /** leuchtender Bildschirm mit Balken, Blickseite -z */
  bildschirm(N, t) { const [w, h, d] = t.s; quader(N, [w, h, d], t.c, .1); const g = N.glueht; N.glueht = t.licht; N.in([0, 0, -d * .52], 0, 1, () => quader(N, [w * .88, h * .8, d * .06], t.grund, .1)); t.farben.forEach((f, i) => { const n = t.farben.length; N.in([(i - (n - 1) / 2) * w * .8 / n, h * (.04 * (i % 3) - .04), -d * .58], 0, 1, () => quader(N, [w * .56 / n, h * (.24 + .28 * ((i * 7 % 5) / 5)), d * .05], f, .1)); }); N.glueht = g; },
};

// Startnummer aus flachen Balken, h = Höhe
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
export function ziffern(N, t, h, hinten, c = '#1d1e20') { const w = h * .5, d = h * .15, S = { a: [0, h / 2, w, d], d: [0, -h / 2, w, d], g: [0, 0, w * .9, d], b: [w / 2, h / 4, d, h / 2 + d], c: [w / 2, -h / 4, d, h / 2 + d], f: [-w / 2, h / 4, d, h / 2 + d], e: [-w / 2, -h / 4, d, h / 2 + d] }; [...t].forEach((q, i) => { const x = (i - (t.length - 1) / 2) * w * 1.5; for (const k of SEG[q] || '') { const [a, b, u, v] = S[k]; N.in([(x + a) * (hinten ? -1 : 1), b, .006], 0, 1, () => quader(N, [u, v, .006], c, 0)); } }); }

// ---------- Ganzer Wagen aus wenigen Maßen ----------
const mischH = (P, z) => { if (z >= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (z >= P[i][0]) return misch(P[i][1], P[i - 1][1], (z - P[i][0]) / (P[i - 1][0] - P[i][0])); return P.at(-1)[1]; }; // Höhenverlauf, z fallend
function wagen(N, t) {
  const L = t.laenge, W = t.breite / 2 - t.ausstellung, zn = L / 2, zh = -L / 2, zv = zn - t.vorn, zr = zv - t.radstand, R = t.rad, RB = R * 1.17, [ka, kb, kc, kd] = t.kabine.map(k => zn - k * L), S = '#17181b', P = t.dach || t.c, un = t.unten || t.c, st = t.streifen || t.c, H = t.haube || t.c;
  const oben = z => mischH([[zn, t.nase], [ka, t.gurt], [kd, t.gurt + .01], [min(kd - .02, zh + .02), t.heck], [zh, t.heck]], z), halb = z => W - t.spitz * max(0, (z - zv) / t.vorn) ** 1.6 - t.spitz * .6 * max(0, (zr - z) / (zr - zh || 1)) ** 1.6;
  const bogen = z => { for (const a of [zv, zr]) { const d = abs(z - a); if (d < RB) return R + sqrt(RB * RB - d * d); } return t.boden; }, breit = z => { for (const a of [zv, zr]) { const d = abs(z - a); if (d < RB * 1.3) return t.ausstellung * min(1, (RB * 1.3 - d) / (RB * .22)); } return 0; };
  const zs = [...new Set([zn, zh, ka, kb, kc, kd, 0, ...[zv, zr].flatMap(a => [-1.3, -1.08, -1.001, -.999, -.92, -.74, -.5, -.25, 0, .25, .5, .74, .92, .999, 1.001, 1.08, 1.3].map(k => a + k * RB))].map(z => +max(zh, min(zn, z)).toFixed(4)))].sort((a, b) => a - b);
  const g0 = t.gurt, Y = [0, .32, .5, .6, .7].map((k, i) => i ? t.boden + (g0 - t.boden) * (k - .02) : 0), X = [-.03, 0, .016, .024, .018, -.045], C = [un, un, st, t.c, t.c];
  for (const s of [1, -1]) (s > 0 ? f => f() : f => N.gespiegelt(f))(() => {
    const sp = zs.map(z => { const b = bogen(z), g = oben(z), w = halb(z), k = breit(z); return [...Y.map((y, i) => [w + X[i] + k * (i === 4 ? .85 : 1), min(g - .02, max(b, i ? y : 0)), z]), [w + X[5] + k * .3, g, z]]; });
    for (let i = 0; i + 1 < sp.length; i++) { const z = (zs[i] + zs[i + 1]) / 2; for (let k = 0; k < 5; k++) N.quad(sp[i + 1][k], sp[i][k], sp[i][k + 1], sp[i + 1][k + 1], C[k]); const a = sp[i][5], b = sp[i + 1][5], c = z > ka ? H : t.c, w = z > ka || z < kd ? 0 : W * t.dachb, hub = z > ka ? .022 : 0; N.quad([w, b[1] + hub, b[2]], b, a, [w, a[1] + hub, a[2]], c); }
    for (const [m, i] of [[1, sp.length - 1], [-1, 0]]) { const E = sp[i], k = m > 0 ? t.nase : t.heck; for (let j = 0; j < 5; j++) { const a = E[j], b = E[j + 1], q = [[0, a[1], a[2]], a, b, [0, b[1] + (j === 4 && m > 0 ? .022 : 0), b[2]]]; m > 0 ? N.quad(...q, C[j]) : N.quad(...q.reverse(), C[j]); } }
    for (const a of [zv, zr]) { const n = 10, B0 = Array.from({ length: n + 1 }, (_, i) => { const w = PI * i / n; return [a - cos(w) * RB, R + sin(w) * RB]; }), xi = W - t.reifenb - .12; for (let i = 0; i < n; i++) { const [p, q] = [B0[i], B0[i + 1]]; N.quad([halb(a) + t.ausstellung, p[1], p[0]], [xi, p[1], p[0]], [xi, q[1], q[0]], [halb(a) + t.ausstellung, q[1], q[0]], S); } N.faecher([[xi, .15, a], ...B0.map(([z, y]) => [xi, y, z])], S); setze(N, { f: 'rad', p: [halb(a) + t.ausstellung - t.reifenb / 2 - .005, R, a], r: R, b: t.reifenb, felge: a === zr && t.felge2 ? t.felge2 : t.felge, speichen: t.speichen }, null); if (t.lappen) setze(N, { f: 'quader', p: [halb(a) + t.ausstellung - .1, R * .86, a - RB - .03], s: [.2, R * .85, .015], c: t.lappen }, null); }
    // Kabine: Säulen und Scheiben
    const wu = W - .045, wo = W * t.dachb, hd = t.hoehe, A = [wu - .02, oben(ka), ka], B1 = [wo, hd - .01, kb], C1 = [wo, hd - .02, kc], D = [wu - .03, oben(kd), kd]; N.quad(A, D, C1, B1, P); const u = z => mischV(A, D, (z - ka) / (kd - ka)), o = z => mischV(B1, C1, (z - kb) / (kc - kb)), aus = p => [p[0] + .006, p[1] + .003, p[2]], n = t.fenster;
    for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, f = .035, uz = k => misch(ka, kd, misch(.045, .955, k)), oz = k => misch(kb, kc, misch(.04, .96, k)), m = (q, k) => mischV(u(uz(k)), o(oz(k)), q), l = a + (i ? f : 0), r = b - (i < n - 1 ? f : 0); N.quad(aus(m(.09, l)), aus(m(.09, r)), aus(m(.88, r)), aus(m(.88, l)), t.glas); }
    for (const z of t.tueren > 1 ? [ka - .1, misch(ka, kd, .5), misch(ka, kd, .86)] : t.tueren ? [ka - .1, misch(ka, kd, .62)] : []) if (abs(z - zr) > RB && abs(z - zv) > RB) setze(N, { f: 'quader', p: [halb(z) + .021, misch(t.boden, g0, .55), z], s: [.012, (g0 - t.boden) * .8, .008], c: S, fase: 0 }, null);
    if (t.nummer) N.in([W + .034, misch(t.boden, g0, .6), misch(ka, kd, .36)], [0, 90, 0], 1, () => { const h = (g0 - t.boden) * .52, w = h * (.42 + .4 * t.nummer.length); platte(N, [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], .008, '#f6f1e2'); ziffern(N, t.nummer, h * .62, s < 0); });
    if (t.spiegel_c !== null) { setze(N, { f: 'quader', p: [W + .08, t.gurt + .07, ka - .12], s: [.15, .1, .08], c: t.spiegel_c, fase: .2 }, null); setze(N, { f: 'quader', p: [W - .01, t.gurt + .03, ka - .12], s: [.08, .03, .04], c: S }, null); }
    const ly = t.licht_y, lx = W * .72; if (t.licht === 'rund') setze(N, { f: 'lampe', p: [lx, ly, zn + .03], r: t.licht_g / 2, tief: .1, c: t.c, licht: .35 }, null); else if (t.licht === 'schmal') { setze(N, { f: 'quader', p: [lx - .02, ly, zn + .005], s: [t.licht_g * 1.5, t.licht_g * .4, .05], rot: [0, 12, 14], c: '#fff6df', fase: .2 }, null); setze(N, { f: 'quader', p: [lx - .02, ly - t.licht_g * .3, zn + .005], s: [t.licht_g * 1.4, .02, .05], rot: [0, 12, 14], c: S }, null); } else if (t.licht === 'eckig') setze(N, { f: 'quader', p: [lx - .02, ly, zn + .01], s: [t.licht_g * 1.5, t.licht_g, .05], c: '#fff6df', fase: .08 }, null);
    setze(N, { f: 'quader', p: [W * .74, misch(t.boden, t.heck, .72), zh - .01], s: [W * .38, (t.heck - t.boden) * .17, .035], c: '#c8251e' }, null); setze(N, { f: 'quader', p: [W * .5, misch(t.boden, t.heck, .72), zh - .01], s: [W * .1, (t.heck - t.boden) * .17, .034], c: '#f08a1e' }, null);
  });
  const wo = W * t.dachb, hd = t.hoehe, wu = W - .065; N.quad([-wo, hd - .01, kb], [wo, hd - .01, kb], [0, hd + .015, kb - .02], [0, hd + .015, kb - .02], P); N.quad([0, hd + .012, kb], [wo, hd - .01, kb], [wo, hd - .02, kc], [0, hd + .002, kc], P); N.quad([-wo, hd - .01, kb], [0, hd + .012, kb], [0, hd + .002, kc], [-wo, hd - .02, kc], P);
  const scheibe = (a, b, vorne) => { const [y0, z0, w0] = a, [y1, z1, w1] = b, d = vorne ? .012 : -.012, Q = [[-w0, y0, z0], [w0, y0, z0], [w1, y1, z1], [-w1, y1, z1]], m = k => [misch(w0, w1, k) * .92, misch(y0, y1, k) + .004, misch(z0, z1, k) + d], [e, f] = [m(.07), m(.91)], G = [[-e[0], e[1], e[2]], e, f, [-f[0], f[1], f[2]]]; N.quad(...(vorne ? Q : Q.reverse()), P); N.quad(...(vorne ? G : G.reverse()), t.glas); }; scheibe([oben(ka), ka, wu], [hd, kb, wo], true); scheibe([oben(kd), kd, wu - .01], [hd - .01, kc, wo], false);
  const [gw, gh, gy] = t.grill; if (gw > .01) { setze(N, { f: 'quader', p: [0, gy, zn + .004], s: [gw, gh, .03], c: S }, null); const n = max(2, round(gh / .035)); for (let i = 0; i < n; i++) setze(N, { f: 'quader', p: [0, gy + (i - (n - 1) / 2) * gh * .9 / n, zn + .018], s: [gw * .97, gh * .3 / n, .014], c: '#3a3c3f', fase: 0 }, null); }
  if (t.stoss) for (const [z, y] of [[zn + .02, .36], [zh - .02, .36]]) setze(N, { f: 'quader', p: [0, misch(t.boden, t.gurt, y), z], s: [W * 1.9, (t.gurt - t.boden) * .17, .12], c: t.stoss, fase: .2 }, null);
  setze(N, { f: 'quader', p: [0, t.boden + .02, 0], s: [W * 1.62, .05, L * .94], c: S }, null);
}
B.wagen = wagen; B.ziffern = (N, t) => ziffern(N, t.text, t.h, false, t.c);

// ---------- Prüfen und Vorgaben ----------
// Je Feld: Vorgabe und Art. zahl [von, bis], farbe, maß (Liste aus Zahlen), punkt, punkte, farben
const z = (d, a, b, ganz) => ({ a: 'zahl', d, von: a, bis: b, ganz }), f = d => ({ a: 'farbe', d }), leer = { a: 'farbe', d: null }, m = (...d) => ({ a: 'mass', d }), wahl = (d, ...l) => ({ a: 'wahl', d, l }), pkt = (...d) => ({ a: 'punkt', d }), pkte = (dim, min = 2) => ({ a: 'punkte', dim, min }), fl = (d, n = 12) => ({ a: 'farben', d, n }), an = d => ({ a: 'an', d });
const text = (d, n) => ({ a: 'text', d, n }), ACHSE = wahl('y', 'x', 'y', 'z');
export const FELDER = {
  quader: { s: m(.1, .1, .1), c: f(ALU), c2: leer, fase: z(.08, 0, .5), oben: { a: 'paar', d: [1, 1], von: .02, bis: 2 } }, zyl: { r: z(.05, .001, 3), r2: { ...z(null, 0, 3), frei: 1 }, l: z(.1, .001, 6), n: z(12, 3, 32, 1), achse: ACHSE, c: f(ALU), c2: leer },
  kugel: { r: z(.05, .001, 3), s: m(1, 1, 1), n: z(10, 4, 24, 1), c: f(ALU) }, ring: { r: z(.05, .002, 3), dick: z(.01, .0005, 1), n: z(16, 5, 40, 1), bogen: z(1, .05, 1), achse: ACHSE, c: f(ALU) }, dreh: { pts: pkte(2), n: z(12, 3, 32, 1), achse: ACHSE, c: f(ALU) },
  platte: { pts: pkte(2, 3), dick: z(.01, .0005, 2), c: f(ALU), c2: leer }, rohr: { pts: pkte(3), r: z(.02, .0008, 1), bogen: z(.06, 0, 2), n: z(8, 3, 16, 1), c: f(ALU), muffe: leer, muffen: { a: 'liste', n: 6 } }, kabel: { pts: pkte(3), r: z(.0045, .0008, .1), farben: fl([GUMMI]) },
  block: { s: m(.2, .3, .4), c: f('#9b9d9a'), kopf: f('#bfc1bd'), wanne: f('#2b2d30'), zylinder: z(4, 1, 8, 1) }, deckel: { s: m(.17, .07, .42), c: f('#1e56c5'), c2: leer, rippen: z(0, 0, 12, 1), spulen: z(0, 0, 8, 1), kerzen: z(0, 0, 8, 1), spule: f('#33363a'), kabel: leer, spulenx: z(0, -.5, .5), oeldeckel: { a: 'farbe', d: '#26282b' }, streifen: fl([], 6), streifenx: z(.2, -.5, .5) },
  spule: { g: z(.035, .005, .3), c: f('#33363a') }, turbo: { r: z(.08, .01, .5), kalt: f(ALU), heiss: f('#9c7a58'), dose: { a: 'farbe', d: '#c9a24a' } }, kruemmer: { von: pkte(3, 1), nach: pkt(.2, -.1, 0), aus: pkt(1, 0, 0), weit: z(.07, .005, .6), r: z(.02, .003, .2), c: f('#a8693f') },
  trichter: { r: z(.034, .004, .4), l: z(.11, .01, 1), n: z(12, 5, 24, 1), c: f('#d6d7d2'), sockel: leer }, sammler: { s: m(.09, .08, .4), c: f(ALU), r: z(.02, .003, .2), rohre: z(4, 0, 8, 1), teilung: { ...z(null, .01, 1), frei: 1 }, nach: pkt(.12, -.04, 0), bauch: z(0, 0, .5), rippen: z(0, 0, 10, 1), rohrfarbe: leer, muffe: leer, klappe: z(0, -1, 1, 1) },
  lima: { r: z(.06, .01, .4), c: f('#b9bbb8') }, scheibe: { r: z(.05, .005, .5), b: z(.03, .004, .3), c: f('#3a3c40') }, riemen: { um: pkte(3, 1), b: z(.022, .003, .2), c: f('#1d1e21') }, luefter: { r: z(.13, .01, 1), blaetter: z(5, 2, 12, 1), c: f('#33363a'), ring: an(0) },
  kuehler: { s: m(.9, .34, .06), c: f('#b7babb'), kasten: leer, lamellen: z(9, 2, 24, 1), luefter: z(0, 0, 3, 1), stutzen: z(0, -.5, .5), deckel: leer }, filter: { r: z(.06, .01, .4), l: z(.14, .02, .8), c: f('#b23a35'), kappe: f('#2b2d30') }, batterie: { s: m(.19, .17, .15), c: f('#26282b'), pol: f('#d6322b') },
  behaelter: { s: m(.12, .14, .1), c: f('#efeccb'), deckel: f('#1f2124'), fluessig: leer, stand: z(.35, .05, .9), halsx: z(0, -.35, .35) }, dose: { r: z(.04, .005, .4), l: z(.16, .02, 1), c: f(ALU), deckel: f('#3a3c40'), anschluss: leer }, bkv: { r: z(.11, .02, .4), c: f('#2b2d30'), toepfe: z(1, 0, 3, 1), topf: f('#efeccb'), deckel: f('#1f2124') },
  sicherung: { s: m(.13, .06, .1), c: f('#2a2c30'), farben: { a: 'farben', d: null, n: 12 } }, verteiler: { r: z(.034, .005, .2), n: z(4, 2, 12, 1), c: f('#2b2d30') }, domstrebe: { rohre: { a: 'strecken' }, dome: { ...pkte(3, 0), leer: 1 }, r: z(.013, .002, .1), teller: z(.062, .005, .4), c: f('#d93829') },
  lampe: { r: z(.09, .01, .5), tief: z(.08, .005, .6), c: f('#26282b'), rand: leer, glas: f('#fff3d6'), licht: z(.5, 0, 1) }, rad: { r: z(.31, .02, 1), b: z(.2, .01, .8), reifen: f('#1e1f21'), felge: f('#f2f0e6'), speichen: z(6, 0, 12, 1), stollen: an(1) }, fluegel: { s: m(1.4, .05, .24), c: f('#f5f3ec') },
  wagen: { laenge: z(4.1, 2, 9), breite: z(1.78, 1, 3), hoehe: z(1.36, .8, 4), radstand: z(2.5, 1.2, 6), vorn: z(.8, .3, 2), rad: z(.32, .15, .8), reifenb: z(.21, .08, .6), boden: z(.2, .08, 1), gurt: z(.92, .5, 2.6), nase: z(.76, .3, 2.6), heck: z(.95, .3, 2.6), kabine: { a: 'kabine', d: [.31, .46, .72, .87] }, dachb: z(.72, .4, 1), spitz: z(.06, 0, .3), ausstellung: z(.06, 0, .2),
    c: f('#1c6fd1'), unten: leer, streifen: leer, dach: leer, haube: leer, glas: f('#2b383d'), felge: f('#e8eaed'), felge2: leer, speichen: z(6, 0, 12, 1), lappen: leer, spiegel_c: leer, stoss: leer, fenster: z(2, 1, 4, 1), tueren: z(1, 0, 2, 1), nummer: text('', 3), licht: wahl('eckig', 'eckig', 'rund', 'schmal', 'kein'), licht_g: z(.17, .04, .5), licht_y: z(.64, .2, 2.4), grill: { a: 'mass0', d: [.8, .16, .62] } }, ziffern: { text: text('27', 3), h: z(.2, .01, 1), c: f('#1d1e20') },
  lenkrad: { r: z(.18, .03, .6), c: f('#2a2b2d'), speiche: f('#3e4044'), eckig: an(0), streifen: leer, knoepfe: fl([], 12) }, sitz: { s: m(.5, .8, .5), c: f('#2b2d2f'), polster: f('#b8302a'), gurt: leer, fluegel: an(0) }, instrument: { r: z(.045, .005, .4), c: f('#26282a'), blatt: f('#15171a'), skala: f('#f2dec0'), nadel: f('#ff9838'), wert: z(.4, 0, 1), licht: z(.6, 0, 1) }, bildschirm: { s: m(.2, .12, .02), c: f('#25272a'), grund: f('#0f2a30'), farben: fl(['#4ce0f5', '#4ce0f5', '#f2c12e', '#e63932']), licht: z(.8, 0, 1) },
};
export const FORMEN = Object.keys(FELDER);
const zahl = v => typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? +v : NaN, farbeOk = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v.trim()) ? v.trim().toLowerCase() : typeof v === 'string' && /^#[0-9a-f]{3}$/i.test(v.trim()) ? '#' + v.trim().slice(1).split('').map(c => c + c).join('').toLowerCase() : null;
const WEIT = 6, ort = (v, n = 3) => Array.isArray(v) && v.length >= n && v.slice(0, n).every(q => Number.isFinite(zahl(q))) ? v.slice(0, n).map(q => max(-WEIT, min(WEIT, zahl(q)))) : null;
export const GRENZE = { bausteine: 400, tiefe: 4, dreiecke: 60000 };

/** Einen Baustein säubern. melde(text) sammelt, was nicht stimmte. Unbrauchbares wird zu null. */
function saeubere(t, melde, tiefe, wo) {
  if (!t || typeof t !== 'object') return null; const o = {}; const name = String(t.f ?? t.form ?? t.typ ?? '').toLowerCase().trim();
  o.p = ort(t.p) || [0, 0, 0]; if (t.p !== undefined && !ort(t.p)) melde(`${wo}: Ort „p“ ist unlesbar, 0 genommen`);
  if (t.r !== undefined && Array.isArray(t.r)) { const r = ort([...t.r].map(v => zahl(v) / 100)); if (r) o.rot = r.map(v => round(v * 1e4) / 100); } // Drehung darf auch in r stehen
  const d = t.rot ?? t.dreh; if (Array.isArray(d)) { const r = d.slice(0, 3).map(zahl); if (r.length === 3 && r.every(Number.isFinite)) o.rot = r.map(v => max(-360, min(360, v))); else melde(`${wo}: Drehung „rot“ ist unlesbar`); }
  const g = zahl(t.gross); if (Number.isFinite(g)) o.gross = max(.02, min(20, g)); if (t.spiegel) o.spiegel = 1; if (t.umfeld) o.umfeld = 1; if (t.name) o.name = String(t.name).slice(0, 40);
  if (t.reihe && typeof t.reihe === 'object') { const n = round(zahl(t.reihe.n)), w = ort(t.reihe.d); if (n > 1 && w) o.reihe = { n: min(40, n), d: w }; }
  if (t.kreis && typeof t.kreis === 'object') { const n = round(zahl(t.kreis.n)), r = zahl(t.kreis.r); if (n > 1) o.kreis = { n: min(40, n), r: Number.isFinite(r) ? max(0, min(WEIT, r)) : 0, achse: ['x', 'y', 'z'].includes(t.kreis.achse) ? t.kreis.achse : 'y' }; }
  if (name === 'gruppe' || Array.isArray(t.teile)) { if (tiefe >= GRENZE.tiefe) { melde(`${wo}: zu tief verschachtelt`); return null; } o.f = 'gruppe'; o.teile = (t.teile || []).map((q, i) => saeubere(q, melde, tiefe + 1, `${wo}.${i + 1}`)).filter(Boolean); return o.teile.length ? o : null; }
  const S = FELDER[name]; if (!S) { melde(`${wo}: Form „${name.slice(0, 20) || '?'}“ gibt es nicht`); return null; } o.f = name;
  for (const k in S) {
    const q = S[k], v = t[k]; if (v === undefined || v === null || k === 'r' && Array.isArray(v)) { if (q.a === 'punkte' || q.a === 'strecken') { melde(`${wo} (${name}): „${k}“ fehlt`); return null; } continue; }
    if (q.a === 'zahl') { let n = zahl(v); if (!Number.isFinite(n)) { melde(`${wo} (${name}): „${k}“ ist keine Zahl`); continue; } if (q.ganz) n = round(n); if (n < q.von || n > q.bis) melde(`${wo} (${name}): „${k}“ ${n} liegt außerhalb von ${q.von} bis ${q.bis}`); o[k] = max(q.von, min(q.bis, n)); }
    else if (q.a === 'farbe') { const c = farbeOk(v); if (c) o[k] = c; else melde(`${wo} (${name}): Farbe „${k}“ ist ungültig`); }
    else if (q.a === 'mass') { const n = ort(v); if (n) o[k] = n.map(w => max(.0005, abs(w))); else melde(`${wo} (${name}): „${k}“ braucht drei Zahlen`); }
    else if (q.a === 'mass0') { const n = ort(v); if (n) o[k] = n; }
    else if (q.a === 'text') o[k] = String(v).replace(/[^0-9]/g, '').slice(0, q.n);
    else if (q.a === 'kabine') { const n = ort(v, 4); if (n && n[0] < n[1] && n[1] < n[2] && n[2] < n[3]) o[k] = n.map(w => max(.02, min(.99, w))); else melde(`${wo} (wagen): „kabine“ braucht vier steigende Anteile`); }
    else if (q.a === 'paar') { const n = ort(v, 2); if (n) o[k] = n.map(w => max(q.von, min(q.bis, w))); }
    else if (q.a === 'punkt') { const n = ort(v); if (n) o[k] = n; }
    else if (q.a === 'punkte') { const n = Array.isArray(v) ? v.slice(0, 60).map(w => { const e = ort(w, q.dim); return e && name === 'dreh' ? [max(0, e[0]), e[1], ...(farbeOk(w[2]) ? [farbeOk(w[2])] : [])] : e; }).filter(Boolean) : []; if (n.length < q.min) { melde(`${wo} (${name}): „${k}“ braucht mindestens ${q.min} Punkte`); return null; } o[k] = n; }
    else if (q.a === 'strecken') { const n = Array.isArray(v) ? v.slice(0, 12).map(w => Array.isArray(w) ? [ort(w[0]), ort(w[1])] : []).filter(w => w[0] && w[1]) : []; if (!n.length) { melde(`${wo} (${name}): „${k}“ braucht Paare aus zwei Punkten`); return null; } o[k] = n; }
    else if (q.a === 'farben') { if (Array.isArray(v)) o[k] = v.slice(0, q.n).map(farbeOk).filter(Boolean); }
    else if (q.a === 'liste') { if (Array.isArray(v)) o[k] = v.slice(0, q.n).map(zahl).filter(w => w >= 0 && w <= 1); }
    else if (q.a === 'wahl') { if (q.l.includes(v)) o[k] = v; else melde(`${wo} (${name}): „${k}“ muss ${q.l.join(', ')} sein`); }
    else if (q.a === 'an') o[k] = v ? 1 : 0;
  }
  return o;
}
export const ARTEN = [{ id: 'motor', name: 'Motor' }, { id: 'anbau', name: 'Anbauteil' }, { id: 'fahrzeug', name: 'Fahrzeug' }, { id: 'cockpit', name: 'Cockpit' }, { id: 'frei', name: 'Freies Modell' }];
const slug = s => String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 48);
/** Fremdes JSON in ein sauberes Modell verwandeln. Liefert { modell, hinweise } oder modell null. */
export function normalisiere(o) {
  const hinweise = [], melde = t => { if (hinweise.length < 40) hinweise.push(t); }; if (!o || typeof o !== 'object' || !Array.isArray(o.teile)) return { modell: null, hinweise: ['Die Liste „teile“ fehlt.'] };
  if (o.teile.length > GRENZE.bausteine) melde(`Nur die ersten ${GRENZE.bausteine} von ${o.teile.length} Bausteinen genommen`);
  const teile = o.teile.slice(0, GRENZE.bausteine).map((t, i) => saeubere(t, melde, 0, 'Teil ' + (i + 1))).filter(Boolean); if (!teile.length) return { modell: null, hinweise: [...hinweise, 'Kein einziger Baustein war brauchbar.'] };
  const name = String(o.name || 'Neues Modell').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 48) || 'Neues Modell', art = ARTEN.some(a => a.id === o.art) ? o.art : 'frei';
  return { modell: { format: 'soy-modell', v: 1, id: slug(o.id) || slug(name) || 'modell', name, art, ...(o.anker && ANKER[o.anker] ? { anker: o.anker } : {}), ...(o.slot ? { slot: slug(o.slot) } : {}), ...(o.info ? { info: String(o.info).slice(0, 400) } : {}), teile }, hinweise };
}
// Wo ein Anbauteil am Auto sitzt (siehe karosse.js): Nullpunkt des Teils in Autokoordinaten
export const ANKER = {
  front_bumper_bottom: [0, .24, 1.96], front_bumper_replace: [0, .42, 1.96], front_bumper_corners: [0, .42, 1.90], front_chassis_frame: [0, .46, 2.0], hood_replace: [0, .86, 1.32], hood_front_edge: [0, .80, 1.86], wheel_arches_4x: [0, 0, 0], rocker_panels_lr: [0, .25, 0], roof_front_center: [0, 1.375, .02], roof_full: [0, 1.385, -.35], a_pillar_right_fender: [-.70, .92, .78],
  trunk_rear_edge: [0, .99, -1.88], trunk_top: [0, .98, -1.66], trunk_top_tall: [0, .98, -1.66], rear_windshield_frame: [0, 1.17, -1.14], rear_bumper_underbody: [0, .24, -1.92], door_mirror_mounts_lr: [0, .97, .52], wheel_well_rear_4x: [0, 0, 0], bumper_tow_point: [.42, .36, 2.02],
};

const VOR = Object.fromEntries(FORMEN.map(k => [k, Object.fromEntries(Object.entries(FELDER[k]).filter(([, q]) => 'd' in q).map(([n, q]) => [n, q.d]))]));
function setze(N, t, was) {
  if (was && !was(t)) return; const bau = () => t.f === 'gruppe' ? t.teile.forEach(q => setze(N, q, null)) : B[t.f](N, { ...VOR[t.f], ...t });
  if (N.drehteile && (t.f === 'scheibe' || t.f === 'luefter') && !t.reihe && !t.kreis && !t.spiegel) { N.in(t.p, t.rot, t.gross, () => { const o = N.stapel.at(-1), K = new Netz(); B[t.f](K, { ...VOR[t.f], ...t }); N.drehteile.push({ netz: K, m: o.m, p: o.p, s: o.s, r: t.r || VOR[t.f].r }); }); return; } // drehen sich im Spiel mit dem Motor
  const einmal = d => N.in(add(t.p, d), t.rot, t.gross, bau), alle = () => { const n = t.reihe?.n || 1, w = t.reihe?.d || [0, 0, 0]; for (let i = 0; i < n; i++) { if (!t.kreis) { einmal(mal(w, i)); continue; } const { n: k, r, achse } = t.kreis; for (let j = 0; j < k; j++) { const a = j / k * 360, R = achse === 'x' ? [a, 0, 0] : achse === 'z' ? [0, 0, a] : [0, a, 0], v = achse === 'x' ? [0, r, 0] : [r, 0, 0]; N.in(add(t.p, mal(w, i)), R, 1, () => N.in(v, t.rot, t.gross, bau)); } } };
  alle(); if (t.spiegel) N.gespiegelt(alle);
}
/** Einzelnen Baustein mit Vorgaben in ein Netz setzen (für feste Szenen wie karosse.js) */
export const teil = (N, t) => setze(N, { p: [0, 0, 0], ...t }, null);
/** Modell bauen. opt.ohneUmfeld lässt Batterie, Behälter usw. weg, opt.tief dunkelt nach unten ab (Motorraum). */
export function baue(modell, opt = {}) {
  const N = opt.netz || new Netz(), was = opt.nur || (opt.ohneUmfeld ? t => !t.umfeld : null); for (const t of modell.teile) { setze(N, t, was); if (N.n > GRENZE.dreiecke) break; }
  if (opt.netz) return N; const g = N.fertig(); if (opt.tief ?? modell.art === 'motor') for (let i = 0; i < g.pos.length; i += 3) { const k = misch(.42, 1, max(0, min(1, (g.pos[i + 1] + .02) / .36)) ** .9); g.col[i] *= k; g.col[i + 1] *= k; g.col[i + 2] *= k; }
  return g;
}
export function kasten(pos) { const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let i = 0; i < pos.length; i++) { const k = i % 3; a[k] = min(a[k], pos[i]); b[k] = max(b[k], pos[i]); } return { min: a, max: b, mass: sub(b, a) }; }
/** fertige three.js-Geometrie: alsGeometrie(THREE, baue(modell)) */
export function alsGeometrie(THREE, g) { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(g.pos, 3)); G.setAttribute('normal', new THREE.BufferAttribute(g.nor, 3)); G.setAttribute('color', new THREE.BufferAttribute(g.col, 3)); G.setAttribute('licht', new THREE.BufferAttribute(g.licht, 1)); return G; }
/** Alle Formen mit Angaben, Vorgaben und Grenzen als Text für die Gemini-Anleitung (immer passend zum Programm) */
export function feldliste() {
  const w = q => q.a === 'zahl' ? `${q.d ?? 'frei'} (${q.von} bis ${q.bis}${q.ganz ? ', ganze Zahl' : ''})` : q.a === 'farbe' ? `Farbe ${q.d ?? 'freiwillig'}` : q.a === 'wahl' ? q.l.join(' | ') : q.a === 'an' ? '0 oder 1' : q.a === 'punkte' ? `Liste aus [${q.dim === 3 ? 'x, y, z' : 'a, b'}]` : q.a === 'strecken' ? 'Liste aus [Punkt, Punkt]' : q.a === 'farben' ? `Liste aus Farben, höchstens ${q.n}` : q.a === 'liste' ? 'Liste aus Zahlen 0 bis 1' : q.a === 'text' ? 'Ziffern' : `[${(q.d || []).join(', ')}]`;
  return FORMEN.map(k => `- ${k}: ${Object.entries(FELDER[k]).map(([n, q]) => `${n} ${w(q)}`).join('; ')}`).join('\n');
}
