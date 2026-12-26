// Mathematik zum Foto: Kamera aus einem Rechteck auf dem Tisch, Umrisse, Standflächen und Verdecker. Kein DOM, läuft auch in node.
// Bild: u rechts, v runter, in Pixeln. Welt: Tisch ist y = 0, y hoch, x im Foto nach rechts, z zum Betrachter, Längen in cm.
// Ist `cal` mit skaliere(cal, k) vergrößert, sind alle Längen rein und raus (auch Höhen) ebenfalls mit k vergrößert.

const { abs, min, max, hypot, sqrt, atan2, sin, cos, atan, exp, log, PI, round, ceil, floor } = Math;
const klemme = (v, a, b) => v < a ? a : v > b ? b : v;
const punkt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const kreuz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = hypot(...a) || 1; return a.map(v => v / l); };
const median = l => { const s = [...l].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : NaN; };

// ---------- Kamera ----------
export const F_HANDY = 0.722;                       // Brennweite / längere Bildseite einer üblichen Handy-Hauptkamera
const F_MIN = 0.5, F_MAX = 2.4;

// lineares Gleichungssystem A x = b (klein, mit Zeilentausch)
function loese(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < n; i++) {
    let p = i; for (let j = i + 1; j < n; j++) if (abs(M[j][i]) > abs(M[p][i])) p = j;
    if (abs(M[p][i]) < 1e-14) return null;
    [M[i], M[p]] = [M[p], M[i]];
    for (let j = i + 1; j < n; j++) { const f = M[j][i] / M[i][i]; if (f) for (let k = i; k <= n; k++) M[j][k] -= f * M[i][k]; }
  }
  const x = Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) { let s = M[i][n]; for (let k = i + 1; k < n; k++) s -= M[i][k] * x[k]; x[i] = s / M[i][i]; }
  return x;
}
const ECKEN = [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]];   // hinten links, hinten rechts, vorn rechts, vorn links (x, z)

// Abbildung Einheitsrechteck → Bild
function homographie(q) {
  const A = [], b = [];
  q.forEach(([u, v], i) => {
    const [x, y] = ECKEN[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
  });
  const h = loese(A, b); return h && [...h, 1];
}
// kleine Drehung (Drehvektor w) auf die Spalten von R anwenden
function drehe(R, w) {
  const a = hypot(...w); if (a < 1e-12) return R;
  const n = w.map(v => v / a), s = sin(a), c = cos(a);
  return R.map(v => { const k = kreuz(n, v), d = punkt(n, v) * (1 - c); return v.map((x, i) => x * c + k[i] * s + n[i] * d); });
}
// Startlage für feste Brennweite. R = Spalten x, z der Welt in Kamerakoordinaten (x rechts, y runter, z voraus)
function startLage(h, f, breite, tiefe) {
  const g = [0, 1, 2].map(i => [h[i] / f, h[3 + i] / f, h[6 + i]]);
  if (g[2][2] < 0) g.forEach(s => s.forEach((v, i) => { s[i] = -v; }));
  const l1 = hypot(...g[0]), l2 = hypot(...g[1]); if (!(l1 > 1e-12 && l2 > 1e-12)) return null;
  const s = breite / l1, a = norm(g[0]), b0 = norm(g[1]);
  // beide Achsen gleich viel drehen, bis sie senkrecht stehen
  const m = norm(a.map((v, i) => v + b0[i])), d = norm(a.map((v, i) => v - b0[i]));
  const x = norm(m.map((v, i) => v + d[i])), z = norm(m.map((v, i) => v - d[i]));
  return { R: [x, z], T: g[2].map(v => v * s), tiefe: tiefe || breite * l2 / l1, f };
}
function reste(L, q, breite) {
  const r = [];
  for (let i = 0; i < 4; i++) {
    const X = ECKEN[i][0] * breite, Z = ECKEN[i][1] * L.tiefe, p = [0, 1, 2].map(k => L.R[0][k] * X + L.R[1][k] * Z + L.T[k]);
    const w = p[2] > 1e-6 ? p[2] : 1e-6; r.push(L.f * p[0] / w - q[i][0], L.f * p[1] / w - q[i][1]);
  }
  return r;
}
const quadrat = r => r.reduce((s, v) => s + v * v, 0);
// Lage durch kleinste Fehlerquadrate verfeinern (Levenberg-Marquardt), die Tiefe nur, wenn sie frei ist
function verfeinere(L, q, breite, frei) {
  const n = frei ? 7 : 6, weite = hypot(...L.T);
  const schritt = (L, d) => ({ R: drehe(L.R, d.slice(0, 3)), T: L.T.map((v, i) => v + d[3 + i] * weite), tiefe: frei ? L.tiefe * exp(d[6]) : L.tiefe, f: L.f });
  let r = reste(L, q, breite), e = quadrat(r), mu = 1e-4;
  for (let runde = 0; runde < 30; runde++) {
    const J = [];
    for (let k = 0; k < n; k++) { const d = Array(7).fill(0); d[k] = 1e-6; J.push(reste(schritt(L, d), q, breite).map((v, i) => (v - r[i]) / 1e-6)); }
    const A = J.map(a => J.map(b => a.reduce((s, v, i) => s + v * b[i], 0))), g = J.map(a => -a.reduce((s, v, i) => s + v * r[i], 0));
    let besser = false;
    for (let t = 0; t < 8 && !besser; t++) {
      const d = loese(A.map((z, i) => z.map((v, j) => i === j ? v * (1 + mu) + 1e-9 : v)), g); if (!d) { mu *= 10; continue; }
      const N = schritt(L, [...d, 0]), rn = reste(N, q, breite), en = quadrat(rn);
      if (en < e) { besser = true; const klein = e - en < 1e-9 * (e + 1e-9); L = N; r = rn; e = en; mu = max(1e-9, mu / 5); if (klein) return { L, e }; } else mu *= 6;
    }
    if (!besser) break;
  }
  return { L, e };
}
// Welche Brennweiten bei Fotos üblich sind: meist die Handy-Hauptkamera, sonst breit gestreut
const vorwissen = l => log(.7 * exp(-.5 * ((l - log(F_HANDY)) / .06) ** 2) / .06 + .3 * exp(-.5 * ((l - log(.95)) / .36) ** 2) / .36);

// Kamera aus einem Rechteck auf dem Tisch. quad: hinten links, hinten rechts, vorn rechts, vorn links.
// breite und tiefe in cm (tiefe darf fehlen), f in Pixeln (darf fehlen). Ergebnis ist reines JSON oder null.
export function calibrate({ W, H, quad, breite, tiefe, f } = {}) {
  if (!(W > 0 && H > 0 && breite > 0) || !Array.isArray(quad) || quad.length !== 4 || !quad.every(p => Number.isFinite(p?.[0]) && Number.isFinite(p?.[1]))) return null;
  tiefe = tiefe > 0 ? +tiefe : 0; breite = +breite;
  const gross = max(W, H), q = quad.map(([u, v]) => [u - W / 2, v - H / 2]);
  // muss gewölbt sein und im Uhrzeigersinn laufen, sonst steht die Kamera unter dem Tisch
  let fl = 0;
  for (let i = 0; i < 4; i++) {
    const a = q[i], b = q[(i + 1) % 4], c = q[(i + 2) % 4], k = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    if (k <= 1e-3 * hypot(b[0] - a[0], b[1] - a[1]) * hypot(c[0] - b[0], c[1] - b[1])) return null;
    fl += a[0] * b[1] - a[1] * b[0];
  }
  if (fl / 2 < 1e-5 * W * H) return null;
  const h = homographie(q); if (!h) return null;
  const sigma = max(1, 3 * gross / 2000);
  const probe = lf => { const s = startLage(h, exp(lf) * gross, breite, tiefe); return s && verfeinere(s, q, breite, !tiefe); };
  let best = null, streu = 0;
  if (f > 0) { best = probe(log(f / gross)); streu = .02; }
  else {
    // Brennweite: wie gut passt jede, und wie üblich ist sie? Gewichtetes Mittel über alle.
    let a = log(F_MIN), b = log(F_MAX), mitte;
    for (const N of [30, 24]) { // zweite Runde fein um das Ergebnis der ersten
      const liste = []; for (let i = 0; i <= N; i++) { const l = a + (b - a) * i / N, p = probe(l); if (p) liste.push([l, -.5 * p.e / sigma ** 2 + vorwissen(l)]); }
      if (!liste.length) return null;
      const top = max(...liste.map(p => p[1])), raster = (b - a) / N; let s0 = 0, s1 = 0, s2 = 0;
      for (const [l, g] of liste) { const w = exp(g - top); s0 += w; s1 += w * l; s2 += w * l * l; }
      mitte = s1 / s0; streu = sqrt(max(0, s2 / s0 - mitte * mitte)); const r = 3.5 * max(streu, raster / 2); a = max(log(F_MIN), mitte - r); b = min(log(F_MAX), mitte + r);
    }
    best = probe(mitte);
  }
  if (!best || !Number.isFinite(best.e)) return null;
  const { L } = best, hoch = kreuz(L.R[1], L.R[0]), achse = i => [L.R[0][i], hoch[i], L.R[1][i]];
  const rechts = achse(0), oben = achse(1).map(v => -v), hinten = achse(2).map(v => -v);
  const pos = [-punkt(L.R[0], L.T), -punkt(hoch, L.T), -punkt(L.R[1], L.T)];
  if (!(pos[1] > 0) || oben[1] <= 0 || hypot(...pos) > 100 * breite) return null;
  if (ECKEN.some(([x, z]) => punkt(hinten, [x * breite - pos[0], -pos[1], z * L.tiefe - pos[2]]) >= 0)) return null;
  const fehler = sqrt(best.e / 4);
  const sicher = klemme(exp(-((streu / .16) ** 2)) * exp(-((max(0, fehler - 2 * sigma) / (6 * sigma)) ** 2)), 0, 1);
  return mitDrehung({ W, H, f: L.f, sicher, fehler, breite, tiefe: L.tiefe, k: 1, pos, rechts, oben, hinten });
}
// ergänzt fov, Seitenverhältnis und Quaternion zu den Achsen
function mitDrehung(c) {
  const [a, b, d] = [c.rechts, c.oben, c.hinten], s = a[0] + b[1] + d[2]; let q;
  if (s > 0) { const w = sqrt(s + 1) * 2; q = [(b[2] - d[1]) / w, (d[0] - a[2]) / w, (a[1] - b[0]) / w, w / 4]; }
  else if (a[0] > b[1] && a[0] > d[2]) { const w = sqrt(1 + a[0] - b[1] - d[2]) * 2; q = [w / 4, (b[0] + a[1]) / w, (d[0] + a[2]) / w, (b[2] - d[1]) / w]; }
  else if (b[1] > d[2]) { const w = sqrt(1 + b[1] - a[0] - d[2]) * 2; q = [(b[0] + a[1]) / w, w / 4, (d[1] + b[2]) / w, (d[0] - a[2]) / w]; }
  else { const w = sqrt(1 + d[2] - a[0] - b[1]) * 2; q = [(d[0] + a[2]) / w, (d[1] + b[2]) / w, w / 4, (a[1] - b[0]) / w]; }
  return { ...c, quat: q, fov: 2 * atan(c.H / 2 / c.f) * 180 / PI, aspect: c.W / c.H };
}
// Werte für eine THREE.PerspectiveCamera(fov, aspect), Bild genau deckungsgleich mit dem ganzen Foto
export const threeKamera = cal => ({ position: [...cal.pos], quaternion: [...cal.quat], fov: cal.fov, aspect: cal.aspect });

// neuer Weltnullpunkt bei (x, z), Achsen um `winkel` um y gedreht (wie rotation.y in three.js)
export function shift(cal, x, z, winkel = 0) {
  const c = cos(winkel), s = sin(winkel), dreh = ([a, b, d]) => [a * c - d * s, b, a * s + d * c];
  return mitDrehung({ ...cal, pos: dreh([cal.pos[0] - x, cal.pos[1], cal.pos[2] - z]), rechts: dreh(cal.rechts), oben: dreh(cal.oben), hinten: dreh(cal.hinten) });
}
export const skaliere = (cal, k) => ({ ...cal, k: (cal.k || 1) * k, pos: cal.pos.map(v => v * k), breite: cal.breite * k, tiefe: cal.tiefe * k });

// Blickrichtung durch einen Bildpunkt
const strahl = (cal, u, v) => { const a = (u - cal.W / 2) / cal.f, b = (cal.H / 2 - v) / cal.f; return [0, 1, 2].map(i => cal.rechts[i] * a + cal.oben[i] * b - cal.hinten[i]); };
export function toPlane(cal, u, v, y = 0) {
  const d = strahl(cal, u, v), t = (y - cal.pos[1]) / d[1];
  return t > 0 && Number.isFinite(t) && abs(d[1]) > 1e-6 ? [cal.pos[0] + d[0] * t, cal.pos[2] + d[2] * t] : null;
}
// null, wenn der Punkt hinter der Kamera liegt
export function toImage(cal, x, y, z) {
  const p = [x - cal.pos[0], y - cal.pos[1], z - cal.pos[2]], w = -punkt(cal.hinten, p);
  return w > 1e-9 ? [cal.W / 2 + cal.f * punkt(cal.rechts, p) / w, cal.H / 2 - cal.f * punkt(cal.oben, p) / w] : null;
}

// ---------- Polygone (allgemein, Einheit egal) ----------
const flaecheV = p => { let s = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) s += p[j][0] * p[i][1] - p[j][1] * p[i][0]; return s / 2; };
export const flaeche = poly => poly && poly.length > 2 ? abs(flaecheV(poly)) : 0;
export function inPoly(poly, u, v) {
  let drin = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > v) !== (b[1] > v) && u < (b[0] - a[0]) * (v - a[1]) / (b[1] - a[1]) + a[0]) drin = !drin;
  }
  return drin;
}
export const kasten = p => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const [x, y] of p) { a = min(a, x); b = min(b, y); c = max(c, x); d = max(d, y); } return [a, b, c, d]; };
const zurStrecke = (p, a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = x * x + y * y, t = l ? klemme(((p[0] - a[0]) * x + (p[1] - a[1]) * y) / l, 0, 1) : 0; return hypot(p[0] - a[0] - t * x, p[1] - a[1] - t * y); };
export const abstand = (poly, u, v) => { let d = Infinity; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) d = min(d, zurStrecke([u, v], poly[j], poly[i])); return d; };

function schnittpunkt(a, b, c, d) {
  const x1 = b[0] - a[0], y1 = b[1] - a[1], x2 = d[0] - c[0], y2 = d[1] - c[1], n = x1 * y2 - y1 * x2; if (abs(n) < 1e-14) return null;
  const s = ((c[0] - a[0]) * y2 - (c[1] - a[1]) * x2) / n, t = ((c[0] - a[0]) * y1 - (c[1] - a[1]) * x1) / n;
  return s >= 0 && s <= 1 && t >= 0 && t <= 1 ? [s, t] : null;
}
export function kreuztSich(p) {
  const n = p.length;
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) if (!(i === 0 && j === n - 1) && schnittpunkt(p[i], p[i + 1], p[j], p[(j + 1) % n])) return true;
  return false;
}
function linie(p, eps, aus) { // Douglas-Peucker für einen offenen Zug, ohne den letzten Punkt
  const stapel = [[0, p.length - 1]], halten = new Uint8Array(p.length); halten[0] = 1;
  while (stapel.length) {
    const [a, b] = stapel.pop(); let w = eps, k = -1;
    for (let i = a + 1; i < b; i++) { const d = zurStrecke(p[i], p[a], p[b]); if (d > w) { w = d; k = i; } }
    if (k > 0) { halten[k] = 1; stapel.push([a, k], [k, b]); }
  }
  for (let i = 0; i < p.length - 1; i++) if (halten[i]) aus.push(p[i]);
  return aus;
}
// weniger Punkte, höchstens eps Abweichung, bleibt ohne Selbstüberschneidung
export function vereinfache(poly, eps = 1) {
  const p = poly.filter((a, i) => { const b = poly[(i + 1) % poly.length]; return hypot(a[0] - b[0], a[1] - b[1]) > 1e-9; }); if (p.length < 4) return p.map(a => [...a]);
  let a = 0, b = 0, w = -1; const [x0, y0, x1, y1] = kasten(p), mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  p.forEach((q, i) => { const d = hypot(q[0] - mx, q[1] - my); if (d > w) { w = d; a = i; } }); w = -1;
  p.forEach((q, i) => { const d = hypot(q[0] - p[a][0], q[1] - p[a][1]); if (d > w) { w = d; b = i; } });
  const reihe = (i, j) => { const l = []; for (let k = i; ; k = (k + 1) % p.length) { l.push(p[k]); if (k === j) return l; } }, vorher = p.length < 400 && kreuztSich(p);
  for (let e = eps, n = 0; n < 6; n++, e /= 2) {
    const r = linie(reihe(b, a), e, linie(reihe(a, b), e, []));
    if (r.length >= 3 && (vorher || r.length > 400 || !kreuztSich(r))) return r.map(q => [...q]);
  }
  return p.map(q => [...q]);
}
export function hoechstens(poly, n, eps = .1) { let p = vereinfache(poly, eps); for (let i = 0; p.length > n && i < 40; i++) p = vereinfache(poly, eps *= 1.25); return p; }
// Punkte im gleichen Abstand entlang des Umrisses
export function gleichmaessig(poly, schritt) {
  const n = poly.length, l = poly.map((a, i) => hypot(poly[(i + 1) % n][0] - a[0], poly[(i + 1) % n][1] - a[1])), um = l.reduce((a, b) => a + b, 0), m = max(3, round(um / schritt)), r = [];
  for (let i = 0, k = 0, weg = 0; i < m; i++) {
    const s = um * i / m; while (k < n - 1 && weg + l[k] < s) weg += l[k++];
    const t = l[k] ? klemme((s - weg) / l[k], 0, 1) : 0, a = poly[k], b = poly[(k + 1) % n]; r.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return r;
}
// Zittern und Stufen glätten, echte Ecken bleiben stehen, die Fläche schrumpft nicht
export function glaette(poly, runden = 4) {
  if (poly.length < 4) return poly.map(p => [...p]);
  const [x0, y0, x1, y1] = kasten(poly), s = klemme(hypot(x1 - x0, y1 - y0) / 90, .8, 5); let p = gleichmaessig(poly, s); const n = p.length, w = 4; if (n < 12) return poly.map(q => [...q]);
  // Ecke: über mehrere Punkte hinweg deutlich geknickt
  const knick = p.map((q, i) => { const a = p[(i - w + n) % n], b = p[(i + w) % n], c = (q[0] - a[0]) * (b[0] - q[0]) + (q[1] - a[1]) * (b[1] - q[1]); return c / (hypot(q[0] - a[0], q[1] - a[1]) * hypot(b[0] - q[0], b[1] - q[1]) || 1); });
  const ecke = knick.map((c, i) => { if (c > .55) return false; for (let d = -w; d <= w; d++) if (knick[(i + d + n) % n] < c) return false; return true; });
  for (let r = 0; r < runden * 2; r++) { const f = r % 2 ? -.53 : .5; p = p.map((q, i) => { if (ecke[i]) return q; const a = p[(i - 1 + n) % n], b = p[(i + 1) % n]; return [q[0] + f * ((a[0] + b[0]) / 2 - q[0]), q[1] + f * ((a[1] + b[1]) / 2 - q[1])]; }); }
  return vereinfache(p, s * .12);
}

// Mengenrechnung: alle Kanten an den Schnittpunkten teilen, passende behalten, neu verketten
function verrechne(A, B, art) {
  const richte = p => flaecheV(p) < 0 ? [...p].reverse() : [...p], a = richte(A), g = kasten(A), s = max(g[2] - g[0], g[3] - g[1], 1e-6) * 1e-7, gb = kasten(B), mx = (gb[0] + gb[2]) / 2, my = (gb[1] + gb[3]) / 2;
  // B winzig größer und versetzt: Ecken liegen nie genau auf Kanten, und Umrisse mit gemeinsamer Kante hängen zusammen
  const b = richte(B).map(([x, y], i) => [x + (x - mx) * 3e-5 + s * sin(i * 12.9898 + 1), y + (y - my) * 3e-5 + s * cos(i * 78.233)]);
  const na = a.length, nb = b.length, ta = a.map(() => []), tb = b.map(() => []), P = [...a, ...b];
  for (let i = 0; i < na; i++) {
    const p = a[i], q = a[(i + 1) % na], x0 = min(p[0], q[0]), x1 = max(p[0], q[0]), y0 = min(p[1], q[1]), y1 = max(p[1], q[1]);
    for (let j = 0; j < nb; j++) {
      const c = b[j], d = b[(j + 1) % nb]; if (max(c[0], d[0]) < x0 || min(c[0], d[0]) > x1 || max(c[1], d[1]) < y0 || min(c[1], d[1]) > y1) continue;
      const t = schnittpunkt(p, q, c, d); if (!t) continue;
      ta[i].push([t[0], P.length]); tb[j].push([t[1], P.length]); P.push([p[0] + (q[0] - p[0]) * t[0], p[1] + (q[1] - p[1]) * t[0]]);
    }
  }
  const nach = new Map(), teile = (n, start, t, andere, drin, um) => {
    for (let i = 0; i < n; i++) {
      const k = [start + i, ...t[i].sort((x, y) => x[0] - y[0]).map(x => x[1]), start + (i + 1) % n];
      for (let j = 0; j + 1 < k.length; j++) {
        const p = P[k[j]], q = P[k[j + 1]]; if (inPoly(andere, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2) !== drin) continue;
        const [v, w] = um ? [k[j + 1], k[j]] : [k[j], k[j + 1]]; nach.has(v) ? nach.get(v).push(w) : nach.set(v, [w]);
      }
    }
  };
  teile(na, 0, ta, b, art === 'und', false); teile(nb, na, tb, a, art !== 'oder', art === 'ohne');
  const ringe = [];
  for (const v of nach.keys()) while (nach.get(v).length) {
    const r = [v]; let w = nach.get(v).pop(), n = 0;
    while (w !== v && n++ < P.length * 2) { r.push(w); const l = nach.get(w); if (!l?.length) break; w = l.pop(); }
    if (w === v && r.length > 2) ringe.push(r.map(i => P[i]));
  }
  return ringe.filter(r => flaecheV(r) > s * s * 100).sort((x, y) => flaecheV(y) - flaecheV(x)); // nur Außenränder, größter zuerst
}
const sauber = p => vereinfache(p, 1e-4 * max(1, hypot(kasten(p)[2] - kasten(p)[0], kasten(p)[3] - kasten(p)[1]) / 100));
// Außenrand beider Umrisse zusammen. Berühren sie sich nicht, verbindet sie ein schmaler Steg an der engsten Stelle.
export function vereinige(A, B) {
  if (!(flaeche(A) > 0)) return B?.map(p => [...p]) ?? []; if (!(flaeche(B) > 0)) return A.map(p => [...p]);
  let r = verrechne(A, B, 'oder'); if (!r.length) return (flaeche(A) >= flaeche(B) ? A : B).map(p => [...p]);
  if (r.length > 1 && !inPoly(A, ...B[0]) && !inPoly(B, ...A[0]) && abs(flaeche(r[0]) + flaeche(r[1]) - flaeche(A) - flaeche(B)) < 1e-3 * (flaeche(A) + flaeche(B))) {
    let best = [Infinity];
    const suche = (p, Q, tausch) => { for (const a of p) for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) { const c = Q[j], d = Q[i], x = d[0] - c[0], y = d[1] - c[1], l = x * x + y * y, t = l ? klemme(((a[0] - c[0]) * x + (a[1] - c[1]) * y) / l, 0, 1) : 0, f = [c[0] + t * x, c[1] + t * y], w = hypot(a[0] - f[0], a[1] - f[1]); if (w < best[0]) best = tausch ? [w, f, a] : [w, a, f]; } };
    suche(A, B, false); suche(B, A, true);
    const [w, a, b] = best, dick = max(1e-3, sqrt(min(flaeche(A), flaeche(B))) * .03), dx = w ? (b[0] - a[0]) / w : 1, dy = w ? (b[1] - a[1]) / w : 0, v = dick * 1.5;
    const steg = [[a[0] - dx * v - dy * dick, a[1] - dy * v + dx * dick], [b[0] + dx * v - dy * dick, b[1] + dy * v + dx * dick], [b[0] + dx * v + dy * dick, b[1] + dy * v - dx * dick], [a[0] - dx * v + dy * dick, a[1] - dy * v - dx * dick]];
    const eins = verrechne(A, steg, 'oder'); if (eins.length) r = verrechne(eins[0], B, 'oder');
  }
  return sauber(r[0]);
}
// gemeinsame Fläche beider Umrisse (größtes Stück), leer wenn sie sich nicht treffen
export function schneide(A, B) { const r = flaeche(A) > 0 && flaeche(B) > 0 ? verrechne(A, B, 'und') : []; return r.length ? sauber(r[0]) : []; }
// A ohne B (größtes Stück)
export function zieheAb(A, B) {
  if (!(flaeche(B) > 0)) return A.map(p => [...p]);
  const r = verrechne(A, B, 'ohne'); if (r.length) return sauber(r[0]); return inPoly(B, ...A[0]) ? [] : A.map(p => [...p]);
}
const kapsel = (a, b, r) => {
  const n = klemme(ceil(PI / Math.acos(1 - min(.5, .04 / r)) / 2), 6, 40), w = atan2(b[1] - a[1], b[0] - a[0]), k = [];
  for (let i = 0; i <= n; i++) k.push([b[0] + r * cos(w - PI / 2 + PI * i / n), b[1] + r * sin(w - PI / 2 + PI * i / n)]);
  for (let i = 0; i <= n; i++) k.push([a[0] + r * cos(w + PI / 2 + PI * i / n), a[1] + r * sin(w + PI / 2 + PI * i / n)]);
  return k;
};
// Umriss nach einem Strich mit rundem Pinsel: add = dazumalen, sonst wegnehmen. Striche ohne Berührung ändern nichts.
export function mitPinsel(poly, points, radius, add = true) {
  if (!points?.length || !(radius > 0)) return poly.map(p => [...p]);
  const fein = min(.15, radius * .01), zug = points.length > 2 ? [...linie(points, radius * .04, []), points[points.length - 1]] : points; let s = kapsel(zug[0], zug[zug.length > 1 ? 1 : 0], radius);
  for (let i = 1; i + 1 < zug.length; i++) { const r = verrechne(s, kapsel(zug[i], zug[i + 1], radius), 'oder'); if (r.length) s = r[0]; }
  if (!(flaeche(poly) > 0)) return add ? sauber(s) : [];
  if (!add) { const r = zieheAb(poly, s); return r.length ? vereinfache(r, fein) : []; }
  const r = verrechne(poly, s, 'oder'); return r.length === 1 || (r.length && flaeche(r[0]) > max(flaeche(poly), flaeche(s)) * (1 + 1e-9)) ? vereinfache(r[0], fein) : inPoly(s, ...poly[0]) ? sauber(s) : poly.map(p => [...p]);
}

// ---------- Maske ↔ Umriss ----------
// Deckung 0..1 je Bildpunkt für ein Polygon (vier Zeilen je Punkt), Ausschnitt ab (x0, y0), Maßstab s
export function inMaske(poly, w, h, x0 = 0, y0 = 0, s = 1) {
  const m = new Float32Array(w * h), U = 4, n = poly.length, X = poly.map(p => (p[0] - x0) * s), Y = poly.map(p => (p[1] - y0) * s), oben = klemme(floor(min(...Y)), 0, h), unten = klemme(ceil(max(...Y)), 0, h);
  for (let y = oben; y < unten; y++) for (let k = 0; k < U; k++) {
    const v = y + (k + .5) / U, x = [];
    for (let i = 0, j = n - 1; i < n; j = i++) if ((Y[i] > v) !== (Y[j] > v)) x.push(X[i] + (X[j] - X[i]) * (v - Y[i]) / (Y[j] - Y[i]));
    x.sort((a, b) => a - b);
    for (let i = 0; i + 1 < x.length; i += 2) {
      const a = klemme(x[i], 0, w), b = klemme(x[i + 1], 0, w); if (b <= a) continue; const p = floor(a), q = min(w - 1, floor(b)), z = y * w;
      if (p === q) m[z + p] += (b - a) / U; else { m[z + p] += (p + 1 - a) / U; for (let l = p + 1; l < q; l++) m[z + l] += 1 / U; m[z + q] += (b - q) / U; }
    }
  }
  return m;
}
// Außenränder einer Maske, größter zuerst. Maske: Ja/Nein (wird leicht geglättet), 0..255 oder Kommazahlen 0..1. Koordinaten: linke obere Bildecke = (0, 0).
export function ausMaske(mask, w, h, schwelle = .5) {
  let gr = 0, ganz = true; for (let i = 0; i < mask.length; i++) { const v = +mask[i]; if (v > gr) gr = v; if (ganz && v !== 0 && v !== 1) ganz = false; }
  if (!gr) return [];
  const W = w + 2, H = h + 2, f = new Float32Array(W * H), t = gr > 1.001 ? 1 / 255 : 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) f[(y + 1) * W + x + 1] = mask[y * w + x] * t;
  if (ganz) { // Stufen einer Ja/Nein-Maske glätten, der Bildrand zählt dabei wie sein Nachbar
    const g = new Float32Array(W * H);
    for (let y = 1; y <= h; y++) for (let x = 1; x <= w; x++) { const i = y * W + x; g[i] = (2 * f[i] + f[x > 1 ? i - 1 : i] + f[x < w ? i + 1 : i]) / 4; }
    for (let y = 1; y <= h; y++) for (let x = 1; x <= w; x++) { const i = y * W + x; f[i] = (2 * g[i] + g[y > 1 ? i - W : i] + g[y < h ? i + W : i]) / 4; }
  }
  // Kanten: 2 * Feld = waagrecht nach rechts, + 1 = senkrecht nach unten
  const nach = new Map(), S = schwelle, verb = (a, b) => { nach.has(a) ? nach.get(a).push(b) : nach.set(a, [b]); };
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
    const i = y * W + x, a = f[i] > S, b = f[i + 1] > S, c = f[i + W + 1] > S, d = f[i + W] > S, k = a + 2 * b + 4 * c + 8 * d; if (!k || k === 15) continue;
    const o = 2 * i, r = 2 * (i + 1) + 1, u = 2 * (i + W), l = 2 * i + 1;
    switch (k) { // innen liegt immer links der Laufrichtung
      case 1: verb(l, o); break; case 2: verb(o, r); break; case 3: verb(l, r); break; case 4: verb(r, u); break; case 6: verb(o, u); break; case 7: verb(l, u); break;
      case 8: verb(u, l); break; case 9: verb(u, o); break; case 11: verb(u, r); break; case 12: verb(r, l); break; case 13: verb(r, o); break; case 14: verb(o, l); break;
      default: { const voll = f[i] + f[i + 1] + f[i + W] + f[i + W + 1] > 4 * S; if (k === 5) voll ? (verb(l, u), verb(r, o)) : (verb(l, o), verb(r, u)); else voll ? (verb(o, l), verb(u, r)) : (verb(o, r), verb(u, l)); }
    }
  }
  const ort = e => { const i = e >> 1, x = i % W, y = (i / W) | 0, a = f[i], b = f[e & 1 ? i + W : i + 1], s = klemme((S - a) / (b - a), 0, 1); return e & 1 ? [klemme(x - .5, 0, w), klemme(y + s - .5, 0, h)] : [klemme(x + s - .5, 0, w), klemme(y - .5, 0, h)]; };
  const ringe = [];
  for (const s of nach.keys()) while (nach.get(s).length) { const r = [ort(s)]; let e = nach.get(s).pop(); while (e !== s) { r.push(ort(e)); const l = nach.get(e); if (!l?.length) break; e = l.pop(); } if (r.length > 2 && flaecheV(r) < 0) ringe.push(r.reverse()); }
  return ringe.sort((a, b) => flaecheV(b) - flaecheV(a));
}

// ---------- Körper aus einem Umriss ----------
// Senkrechte Kanten laufen im Foto auf den Punkt unter der Kamera zu. Darum wird der Umriss in Spalten a (Richtung seitlich)
// und Höhe b (Blick hoch/runter) gelegt, beides je 1 cm Weg nach vorn. Geraden bleiben dabei Geraden.
function blick(cal, poly) {
  const d = poly.map(([u, v]) => strahl(cal, u, v)); let vx = 0, vz = 0;
  for (const r of d) { const l = hypot(r[0], r[2]) || 1; vx += r[0] / l; vz += r[2] / l; }
  const l = hypot(vx, vz); if (l < .2 * d.length) return null; vx /= l; vz /= l;
  const ab = d.map(r => { const w = r[0] * vx + r[2] * vz; return w > .08 * hypot(...r) ? [(-r[0] * vz + r[2] * vx) / w, r[1] / w] : null; });
  if (ab.some(p => !p)) return null; // steht (fast) unter der Kamera
  return { ab, H: cal.pos[1], welt: (w, a) => [cal.pos[0] + w * (vx - a * vz), cal.pos[2] + w * (vz + a * vx)], spalte: (x, z) => { x -= cal.pos[0]; z -= cal.pos[2]; const w = x * vx + z * vz; return [(-x * vz + z * vx) / w, 1 / w]; } };
}
// unterster und oberster Rand je Spalte. Die Seiten eines Körpers stehen senkrecht, dort entscheidet sonst das Zittern des Umrisses
// über vorn und hinten: die äußersten Bildpunkte (Breite `zone`) werden darum aus ihren Nachbarn geradlinig fortgesetzt.
function spalten(ab, N, zone) {
  const al = ab.map(p => p[0]); let a0 = min(...al), a1 = max(...al); const w = a1 - a0; zone = min(zone, w * .09);
  const bei = a => { let u = Infinity, o = -Infinity; for (let k = 0, j = ab.length - 1; k < ab.length; j = k++) { const p = ab[k], q = ab[j]; if ((p[0] > a) === (q[0] > a)) continue; const b = p[1] + (q[1] - p[1]) * (a - p[0]) / (q[0] - p[0]); if (b < u) u = b; if (b > o) o = b; } return o >= u ? { a, u, o } : null; };
  const seite = (a, s) => { const r = bei(a + s * 2.5 * zone), m = r ? (r.o - r.u) / 2 : 0; for (let i = 1; i < 25; i++) { const c = bei(a + s * zone * i / 10); if (c && c.o - c.u >= m) return a + s * zone * i / 10; } return a + s * zone; };
  a0 = seite(a0, 1); a1 = seite(a1, -1); const s = []; for (let i = 0; i <= N; i++) { const c = bei(a0 + (a1 - a0) * klemme(i / N, .001, .999)); if (c) s.push(c); }
  for (const [rand, d] of [[a0, 1], [a1, -1]]) {
    const l = []; for (let i = 0; i <= 8; i++) { const c = bei(rand + d * zone * (1 + i * .2)); if (c) l.push(c); } if (l.length < 5) continue;
    for (const k of ['u', 'o']) {
      const ma = l.reduce((t, c) => t + c.a, 0) / l.length, mb = l.reduce((t, c) => t + c[k], 0) / l.length, st = l.reduce((t, c) => t + (c.a - ma) * (c[k] - mb), 0) / l.reduce((t, c) => t + (c.a - ma) ** 2, 0);
      for (const c of s) if ((c.a - rand) * d < zone) c[k] = mb + st * (c.a - ma);
    }
  }
  return s.filter(c => c.o >= c.u);
}
// Einfache Körper an den Umriss anpassen: stehender Zylinder, Becher, Quader oder Flasche, deren Schattenriss im Foto am besten passt.
// Kleinste Fehlerquadrate mit gedämpften Ausreißern (Henkel, Kabel, runde Ecken). Werte p, zum Schluss die Höhe (Logarithmus):
// rund [x, z, ln r], kegel [x, z, ln r, ln oben/unten], eckig [x, z, ln b, ln t, Drehung], hals [x, z, ln r, ln Hals/r, Schulterhöhe, Halshöhe (Anteile von h)]
const RUND = Array.from({ length: 28 }, (_, i) => [cos(2 * PI * i / 28) * 1.003, sin(2 * PI * i / 28) * 1.003]);
const grundform = (art, p) => {
  if (art !== 'eckig') { const r = exp(p[2]); return RUND.map(([c, s]) => [p[0] + r * c, p[1] + r * s]); }
  const b = exp(p[2]) / 2, t = exp(p[3]) / 2, c = cos(p[4]), s = sin(p[4]); return [[-b, -t], [b, -t], [b, t], [-b, t]].map(([x, z]) => [p[0] + x * c + z * s, p[1] - x * s + z * c]);
};
const enger = (g, p, f) => g.map(([x, z]) => [p[0] + (x - p[0]) * f, p[1] + (z - p[1]) * f]);
// gewölbte Teile des Körpers: [untere Fläche, Höhe, obere Fläche, Höhe]
function teile(art, p, h) {
  const g = grundform(art, p); if (art === 'kegel') return [[g, 0, enger(g, p, exp(p[3])), h]]; if (art !== 'hals') return [[g, 0, g, h]];
  const o = enger(g, p, exp(p[3])), s = klemme(p[4], .05, .97), t = klemme(p[5], s, 1); return [[g, 0, g, s * h], [g, s * h, o, t * h], [o, t * h, o, h]];
}
function huelle(p) {
  p.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const halb = l => { const r = []; for (const q of l) { while (r.length > 1) { const a = r[r.length - 2], b = r[r.length - 1]; if ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]) > 0) break; r.pop(); } r.push(q); } r.pop(); return r; };
  const u = halb(p); return u.concat(halb(p.reverse()));
}
function passeAn(cal, Q, art, start, hoehe, h0 = 5, runden = 25) {
  const frei = !(hoehe >= 0), H = cal.pos[1], teil = start.length, C = 2.5 * max(1, cal.W / 2200);
  const mass = p => {
    const h = frei ? exp(p[teil]) : hoehe, r = new Float64Array(Q.length).fill(Infinity); if (h > H * .96) return null;
    for (const [unten, y0, oben, y1] of teile(art, p, h)) {
      const l = []; for (const [f, y] of [[unten, y0], [oben, y1]]) for (const [x, z] of f) { const a = toImage(cal, x, y, z); if (!a) return null; l.push(a); }
      const k = huelle(l), n = k.length;
      for (let i = 0; i < Q.length; i++) { // Abstand zum Schattenriss, außen positiv
        const [u, v] = Q[i]; let d = Infinity, aussen = false;
        for (let j = 0; j < n; j++) { const a = k[j], b = k[j + 1 === n ? 0 : j + 1], x = b[0] - a[0], y = b[1] - a[1], s = u - a[0], t = v - a[1], o = klemme((s * x + t * y) / (x * x + y * y || 1), 0, 1), e = (s - o * x) ** 2 + (t - o * y) ** 2; if (e < d) d = e; if (x * t - y * s < 0) aussen = true; }
        r[i] = min(r[i], aussen ? sqrt(d) : -sqrt(d));
      }
    }
    return r;
  };
  const wert = r => { let s = 0; for (const v of r) s += log(1 + (v / C) ** 2); return s; };
  let p = frei ? [...start, log(max(.3 * (cal.k || 1), h0))] : [...start], r = mass(p), e = r ? wert(r) : Infinity, mu = 1e-2, A = null; const n = p.length; if (!r) return null;
  const weit = hypot(p[0] - cal.pos[0], H, p[1] - cal.pos[2]), sch = p.map((_, i) => i < 2 ? 1e-4 * weit : 1e-4);
  for (let runde = 0; runde < runden; runde++) {
    const J = p.map((_, k) => { const q = [...p]; q[k] += sch[k]; const s = mass(q); return s && s.map((v, i) => (v - r[i]) / sch[k]); }); if (J.some(j => !j)) break;
    const w = Array.from(r, v => 1 / (1 + (v / C) ** 2)); A = J.map(a => J.map(b => { let s = 0; for (let i = 0; i < w.length; i++) s += a[i] * b[i] * w[i]; return s; })); const g = J.map(a => { let s = 0; for (let i = 0; i < w.length; i++) s -= a[i] * r[i] * w[i]; return s; });
    let gut = false, klein = false;
    for (let t = 0; t < 7 && !gut; t++) {
      const d = loese(A.map((z, i) => z.map((v, j) => i === j ? v * (1 + mu) + 1e-9 : v)), g); if (!d) { mu *= 10; continue; }
      const q = p.map((v, i) => v + (i < 2 ? klemme(d[i], -.1 * weit, .1 * weit) : klemme(d[i], -.5, .5))), s = mass(q), f = s ? wert(s) : Infinity;
      if (f < e) { gut = true; klein = e - f < 1e-4 * e; p = q; r = s; e = f; mu = max(1e-6, mu / 6); } else mu *= 8;
    }
    if (!gut || klein) break;
  }
  const gut = Array.from(r).filter(v => abs(v) < 2.5 * C), rms = sqrt(gut.reduce((s, v) => s + v * v, 0) / (gut.length || 1)); let streu = 9;
  if (frei && A) { const x = loese(A.map((z, i) => z.map((v, j) => i === j ? v + 1e-9 : v)), p.map((_, i) => i === teil ? 1 : 0)); if (x) streu = sqrt(max(1e-8, x[teil])) * max(1, rms) * 2.5; } // Nachbarpunkte irren gemeinsam, darum der Aufschlag
  return { art, p, h: frei ? exp(p[teil]) : hoehe, rms, e: e / Q.length, anteil: gut.length / r.length, streu };
}
// probiert Zylinder, Becher, Quader und Flasche in mehreren Startlagen und nimmt den besten, oder null wenn keiner passt
function form(cal, poly, K, hoehe, nurEckig) {
  const Q = gleichmaessig(poly, 1e-9 + um(poly) / 96).filter(([u, v]) => u > 2 && v > 2 && u < cal.W - 2 && v < cal.H - 2); if (Q.length < 40) return null; // am Bildrand abgeschnitten
  const { sp } = K, n = sp.length, li = sp[0], re = sp[n - 1], mi = sp[n >> 1], breit = (re.a - li.a) * mi.w0, H = K.H, k = cal.k || 1, tief = mi.o < 0 ? -H / mi.o - mi.w0 : breit * 3, los = [];
  const start = (w, d) => K.welt(w + d, (li.a + re.a) / 2), blickW = atan2(K.welt(2, 0)[0] - K.welt(1, 0)[0], K.welt(2, 0)[1] - K.welt(1, 0)[1]);
  const hoch = d => klemme(H + (mi.o < 0 ? mi.o : -.01) * (mi.w0 + d), .4 * k, H * .8), grobQ = Q.filter((_, i) => i % 3 === 0);
  // erst grob mit wenigen Punkten, die besten Lagen dann genau
  const setze = (art, p, h) => { const f = passeAn(cal, grobQ, art, p, hoehe, h, 9); if (f) los.push(f); }, genau = (art, z) => los.filter(f => f.art === art).sort((a, b) => a.e - b.e).slice(0, z).map(f => passeAn(cal, Q, art, f.p.slice(0, f.p.length - (hoehe >= 0 ? 0 : 1)), hoehe, f.h)).filter(Boolean);
  if (!nurEckig) { const r = breit / 2 / sqrt(max(.2, 1 - (breit / 2 / (mi.w0 + breit / 2)) ** 2)), [x, z] = start(mi.w0, r); setze('rund', [x, z, log(r)], hoch(2 * r)); }
  for (const d of [0, .4, .8, 1.2]) for (const q of tief > breit * 1.1 && d ? [1] : [1, .55]) {
    const t = klemme(min(tief * .85, breit * q), .2 * breit, 2 * breit), s = abs(cos(d)) + abs(sin(d)), b = breit / s, [x, z] = start(min(...sp.map(s => s.w0)), (b * abs(sin(d)) + t * abs(cos(d))) / 2);
    setze('eckig', [x, z, log(b), log(t / (d ? s : 1)), blickW + PI + d], hoch(t));
  }
  // Je mehr Größen ein Körper hat, desto deutlicher muss er besser passen. Becher und Flasche nur, wenn sie auch hoch genug sind.
  const note = f => (f.e + .03) * ({ rund: 1, kegel: 1.12, eckig: 1.25, hals: 1.4 })[f.art], wahl = [...genau('rund', 1), ...genau('eckig', 2)], rund = los.find(f => f.art === 'rund');
  if (rund && min(...wahl.map(note)) > .09) { for (const e of [.8, 1.25]) setze('kegel', [...rund.p.slice(0, 2), log(breit / 2 * min(1, 1 / e)), log(e)], hoch(breit)); wahl.push(...genau('kegel', 1)); }
  if (rund && min(...wahl.map(note)) > .3) for (const [e, s, t] of [[.5, .6, .8], [.8, .75, .9], [.45, .35, .7]]) setze('hals', [...rund.p.slice(0, 2), log(breit / 2), log(e), s, t], hoch(breit));
  wahl.push(...genau('hals', 1)); const gr = sqrt(flaeche(poly)), taugt = wahl.filter(f => (f.art === 'kegel' ? f.h > 1.1 * exp(f.p[2]) && abs(f.p[3]) < .45 : f.art !== 'hals' || f.h > 2 * exp(f.p[2])) && f.anteil > .66 && f.rms < max(2.4, .019 * gr) * max(1, cal.W / 2200));
  return taugt.sort((a, b) => note(a) - note(b))[0] || null;
}
const um = p => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + hypot(a[0] - b[0], a[1] - b[1]); }, 0);
const fernPoly = (p, a) => { let u = Infinity, o = -Infinity; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const s = p[i][1] - a * p[i][0], t = p[j][1] - a * p[j][0]; if ((s > 0) === (t > 0)) continue; const w = p[i][0] + (p[j][0] - p[i][0]) * s / (s - t); u = min(u, w); o = max(o, w); } return o >= u ? [u, o] : null; };
function koerper(cal, poly, N = 72) {
  const B = blick(cal, poly); if (!B) return null;
  const b0 = median(B.ab.map(p => p[1]).filter(b => b < 0)); if (!(b0 < 0)) return null;
  const sp = spalten(B.ab, N, 3 * hypot(1, b0) / cal.f).filter(s => s.u < -1e-6); if (sp.length < 3) return null;
  for (const s of sp) s.w0 = -B.H / s.u;
  const mitte = median(sp.map(s => s.w0)), px = mitte * hypot(1, B.H / mitte) / cal.f; // so viel cm ist dort ein Bildpunkt
  return { ...B, sp, px };
}

// übliche Höhen in cm: [Höhe, Streuung in Prozent]. Maus und Tastatur: Mittelwert, vorn sind sie flacher als hinten
export const HOEHEN = {
  keyboard: [2, 20], mouse: [2.2, 12], cup: [9.5, 22], bottle: [20, 40], 'wine glass': [18, 25], 'cell phone': [.9, 25], book: [2.2, 60], remote: [2, 30], laptop: [20, 40], tv: [45, 30],
  bowl: [7, 30], vase: [22, 40], 'potted plant': [22, 50], clock: [9, 50], scissors: [1, 40], fork: [1, 40], knife: [1, 40], spoon: [1.2, 40], apple: [7.5, 12], orange: [7.5, 12], banana: [3.8, 15],
  sandwich: [5, 35], donut: [3.5, 25], cake: [8, 40], pizza: [2.5, 40], carrot: [2.5, 40], broccoli: [8, 40], 'hot dog': [4, 30], toothbrush: [1.5, 40], 'teddy bear': [20, 50], handbag: [22, 40], backpack: [35, 40], suitcase: [40, 40], 'hair drier': [8, 35], 'sports ball': [9, 60], toaster: [19, 20], microwave: [28, 20], umbrella: [5, 50], tie: [1, 50], frisbee: [2.5, 40],
};
// Höhe schätzen: aus der Form (Zylinder oder Quader, dessen Schattenriss passt, sonst etwa quadratische Grundfläche) und aus üblichen Höhen
export function hoeheVon(cal, poly, label = '') {
  const m = cal.k || 1, B = koerper(cal, poly), t = HOEHEN[label]; if (!B) return (t ? t[0] : 3) * m;
  const { sp, H } = B, n = sp.length, innen = sp.filter((s, i) => i > n * .2 && i < n * .8), breit = sp[n - 1].a * sp[n - 1].w0 - sp[0].a * sp[0].w0, F = form(cal, poly, B);
  // Höhe, bei der der oberste Rand o genau über dem Punkt w liegt
  const hoch = (o, w) => H + o * w, l = []; let w0 = median(innen.map(s => s.w0)), o = median(innen.map(s => s.o)), grob; const tief = o < 0 ? -H / o - w0 : Infinity;
  // breiter als tief: eher flach (Tastatur, Buch, Schachtel), je breiter, desto sicherer
  if (tief > breit * 1.15) grob = hoch(o, w0 + breit); else { const b = breit / m; grob = min(hoch(o, w0 + tief * .55), m * min(.45 * b, 2 + 12 / b)); }
  // Maus, Apfel: kein Zylinder oder Quader, passt aber zufällig doch einer mit ganz anderer Höhe, zählt der Name. Tastaturen sind Quader.
  if (F && t && t[1] <= 20 && !(label === 'keyboard' && F.art === 'eckig' && F.h < 5 * m) && abs(log(F.h / m / t[0])) > .3 + t[1] / 100) return t[0] * m;
  const tauglich = F && !(t && t[1] <= 25 && log(F.h / m / t[0]) < -.55); // eine 4 cm hohe Tasse ist eher ein schlechter Umriss
  l.push([max(.2 * m, grob), tief > breit * 2.5 ? .2 : tief > breit * 1.15 ? .6 : .45]); // deutlich höher als breit wiegt mehr als der Name
  if (tauglich) l.push(F.h < m ? [max(F.h, .7 * m), .15] : [F.h, max(.05, F.streu)]); // fast flach: der Fehler zählt in cm, nicht in Prozent
  if (t) l.push([t[0] * m, t[1] / 100]);
  let a = 0, b = 0; for (const [h, st] of l) { a += log(h) / st ** 2; b += 1 / st ** 2; }
  return klemme(exp(a / b), .1 * m, H * .97);
}

// Höhe allein aus der Form, mit Streuung (Anteil der Höhe), oder null wenn kein einfacher Körper passt. Fast 0 heißt: liegt flach.
export function gemessen(cal, poly) { const B = koerper(cal, poly), f = B && form(cal, poly, B); return f && { h: f.h, streu: f.streu, art: f.art }; }

// Vier Ecken [x, z] der Grundfläche, wenn ein Quader dieser Höhe zum Umriss passt (Tastatur, Buch), sonst null
export function rechteck(cal, poly, h) { const B = koerper(cal, poly), f = B && form(cal, poly, B, h, true); return f ? grundform('eckig', f.p) : null; }

// Standfläche auf dem Tisch für einen Umriss im Foto und eine Höhe: [[x, z], ...], höchstens 24 Punkte, nie leer.
// Passt ein Zylinder oder Quader, gilt dessen Grundfläche. Sonst liegt je Spalte der vordere Rand fest,
// der hintere ist der oberste Umrissrand, um die Höhe zurückgerechnet.
export function footprint(cal, poly, h) {
  const m = cal.k || 1; h = max(0, h || 0); const B = koerper(cal, poly); if (!B) return vonOben(cal, poly, h);
  const { sp, H, px } = B, n = sp.length, t = min(h, H * .95), schmal = max(.3 * m, 2 * px), hinten = s => s.o < 0 ? (H - t) / -s.o : Infinity;
  // mit der angegebenen Höhe anpassen, passt sie gar nicht zum Bild, dann mit freier Höhe
  const nah = f => f && abs(log(max(f.h, .1 * m) / max(t, .1 * m))) < .45 ? f : null, F = form(cal, poly, B, t) || nah(form(cal, poly, B)), grund = F && grundform(F.art, F.p), f = grund && sp.map(s => { const l = grund.map(([x, z]) => { const [a, q] = B.spalte(x, z); return [1 / q, a / q]; }); return fernPoly(l, s.a); });
  // Punktspiegelung des vorderen Randes: so tief ist die Grundfläche mindestens, auch wenn der Körper oben schmaler wird
  const a = [sp[0].w0, sp[0].a * sp[0].w0], b = [sp[n - 1].w0, sp[n - 1].a * sp[n - 1].w0], spiegel = [...sp.map(s => [s.w0, s.a * s.w0]), ...sp.map(s => [a[0] + b[0] - s.w0, a[1] + b[1] - s.a * s.w0])];
  const breit = b[1] - a[1], hoechst = median(sp.map(s => s.w0)) + max(breit * 6, 5 * schmal), luft = max(.7 * m, 6 * px), seiten = F ? teile(F.art, F.p, F.h).flatMap(([u, , o]) => [...u, ...o].map(([x, z]) => B.spalte(x, z)[0])) : [0], al = min(...seiten), ar = max(...seiten); let mehr = 0;
  const r = sp.map((s, i) => {
    let v = s.w0, w = min(hinten(s), hoechst); const g = f?.[i];
    if (g) { if (t < 14 * m && v < g[0] - luft * 1.4) { mehr++; return [s.a, v, v, 2]; } return [s.a, ...g, 0]; }
    if (!f) { const q = fernPoly(spiegel, s.a); if (q) w = max(w, min(q[1], v + breit)); }
    if (f) { if (s.a > al - .02 * (ar - al) && s.a < ar + .02 * (ar - al)) return [s.a, v, w, 0]; mehr++; return [s.a, v, w, 1]; } // oben breiter als unten ist kein Henkel
    if (w < v) { const c = (v + w) / 2; v = c - schmal / 2; w = c + schmal / 2; } else w = max(w, v + schmal); // Überhang: mittlere Lage
    return [s.a, v, w];
  });
  if (f) {
    let p = mehr < n * .04 ? grund : mitHenkel(B, r, F, grund, m, t); const am = F.art === 'eckig' && poly.map(([u, v]) => toPlane(cal, u, v));
    if (am && am.every(Boolean)) { const q = schneide(p, am), a = flaeche(p); if (flaeche(q) > .7 * a && flaeche(q) < .985 * a) p = q; } // runde Ecken: auf dem Tisch reicht nichts über den Umriss hinaus
    return hoechstens(p, 24, .02 * m);
  }
  // Ausreißer einzelner Spalten dämpfen
  for (const k of [1, 2]) for (let runde = 0; runde < 3; runde++) { const c = r.map(x => x[k]); for (let i = 1; i < n - 1; i++) r[i][k] = median([c[i - 1], c[i], c[i + 1]]); }
  return hoechstens([...r.map(([a, v]) => [a, v]), ...r.reverse().map(([a, , w]) => [a, w])].map(([a, w]) => B.welt(w, a)), 24, .04 * m);
}
// Was neben oder vor der Grundform übersteht (Henkel, Griff), schwebt meist auf halber Höhe: ein 1,2 cm breiter Steg von der Mitte dorthin
function mitHenkel(B, r, F, grund, m, h) {
  const c = B.spalte(F.p[0], F.p[1]), mw = 1 / c[1], ml = c[0] / c[1], n = r.length; let aus = grund;
  for (let i = 0; i < n; i++) if (r[i][3]) {
    const art = r[i][3]; let j = i; while (j + 1 < n && r[j + 1][3] === art) j++;
    const l = r.slice(i, j + 1).map(([a, v, w]) => { const e = art === 2 ? v * (1 - .2 * h / B.H) : (v + w) / 2; return [e, a * e]; }), quer = abs(l[l.length - 1][1] - l[0][1]), zaehlt = quer > .45 * m; i = j; if (!zaehlt) continue;
    let dw, dl, lang; const mitte = l.reduce((s, q) => [s[0] + q[0] / l.length, s[1] + q[1] / l.length], [0, 0]);
    if (art === 2) { const e = l.reduce((a, b) => b[0] < a[0] ? b : a); dw = e[0] - mw; dl = mitte[1] - ml; lang = hypot(dw, dl); dw /= lang; dl /= lang; }
    else { // so lang, dass die äußerste Ecke genau in der äußersten Spalte liegt
      dw = mitte[0] - mw; dl = mitte[1] - ml; const q = hypot(dw, dl) || 1; dw /= q; dl /= q; const a = r[mitte[1] > ml ? j : j - l.length + 1][0], nenner = dl - a * dw, e = s => (a * mw - ml + s * .6 * m * (a * dl + dw)) / nenner; if (abs(nenner) < .3) continue; lang = min(e(1), e(-1)); if (!(lang > 0 && lang < 4 * q)) continue;
    }
    const steg = [[0, -.6], [lang, -.6], [lang, .6], [0, .6]].map(([u, q]) => { q *= m; const w = mw + dw * u - dl * q, s = ml + dl * u + dw * q; return B.welt(w, s / w); });
    aus = vereinige(aus, steg);
  }
  return aus;
}
// Kamera (fast) genau darüber: Umriss auf dem Tisch zur Kamera hin verkleinern
function vonOben(cal, poly, h) {
  const m = poly.map(([u, v]) => toPlane(cal, u, v)).filter(Boolean), [cx, , cz] = cal.pos, s = 1 - min(h / cal.pos[1], .6); if (m.length < 3) return m;
  const k = m.map(([x, z]) => [cx + (x - cx) * s, cz + (z - cz) * s]); if (inPoly(m, cx, cz)) return hoechstens(k, 24, .04 * (cal.k || 1));
  const r = schneide(m, k); return hoechstens(flaeche(r) > .3 * flaeche(k) ? r : k, 24, .04 * (cal.k || 1));
}

// ---------- Verdecker ----------
// Netz, das im Foto genau den Umriss füllt und so weit weg liegt wie der Körper: vordere Wand über dem vorderen Rand
// der Standfläche, dann die Deckfläche, dahinter die Rückwand. Autos davor bleiben sichtbar, Autos dahinter verschwinden.
export function verdecker(cal, poly, h, foot, n = 24) {
  const V = [], T = [], I = [], schon = new Map(), aus = () => ({ position: new Float32Array(V), uv: new Float32Array(T), index: new Uint32Array(I) });
  if (!poly || poly.length < 3) return aus();
  foot = foot?.length > 2 ? foot : footprint(cal, poly, h);
  const eckpunkt = (schluessel, p) => {
    let i = schon.get(schluessel); if (i !== undefined) return i; const q = toImage(cal, ...p) || [0, 0];
    i = V.length / 3; V.push(...p); T.push(q[0] / cal.W, 1 - q[1] / cal.H); schon.set(schluessel, i); return i;
  };
  const B = blick(cal, poly), H = cal.pos[1], fs = B && foot.map(([x, z]) => B.spalte(x, z));
  if (!B || fs.some(p => !(p[1] > 0) || !Number.isFinite(p[0]))) return deckel(cal, poly, min(h, H * .97), foot, n);
  const a0 = min(...B.ab.map(p => p[0])), a1 = max(...B.ab.map(p => p[0])), f0 = min(...fs.map(p => p[0])), f1 = max(...fs.map(p => p[0])), eps = (a1 - a0) * 1e-7;
  // Kehrwert der Entfernung am vorderen und hinteren Rand der Standfläche, je Streifen eine Gerade
  const rand = a => { a = klemme(a, f0 + (f1 - f0) * 1e-6, f1 - (f1 - f0) * 1e-6); let nah = -Infinity, fern = Infinity; for (let i = 0, j = fs.length - 1; i < fs.length; j = i++) { const p = fs[i], q = fs[j]; if ((p[0] > a) === (q[0] > a)) continue; const k = p[1] + (q[1] - p[1]) * (a - p[0]) / (q[0] - p[0]); nah = max(nah, k); fern = min(fern, k); } return [nah, fern]; };
  let A = [...B.ab.map(p => p[0]), ...fs.map(p => p[0]).filter(a => a > a0 && a < a1)]; for (let i = 1; i < n; i++) A.push(a0 + (a1 - a0) * i / n);
  A = A.sort((x, y) => x - y).filter((a, i, l) => !i || a - l[i - 1] > eps);
  const zeilen = klemme(ceil(log(max(1, rand((a0 + a1) / 2)[0] / rand((a0 + a1) / 2)[1])) / .05), 1, 8), flach = h < H;
  const ort = (a, b, art, nah, fern) => { const q = art === 0 ? -b / H : art === 1 ? nah : art === 2 ? b / (h - H) : fern, w = 1 / max(q, 1e-9), [x, z] = B.welt(w, a); return [x, H + b * w, z]; };
  const streifen = [], schnitt = A.map(() => new Set());
  for (let i = 0; i + 1 < A.length; i++) {
    const l = A[i], r = A[i + 1], c = (l + r) / 2, k = [];
    for (let e = 0, j = B.ab.length - 1; e < B.ab.length; j = e++) { const p = B.ab[e], q = B.ab[j]; if ((p[0] > c) === (q[0] > c)) continue; const g = a => p[1] + (q[1] - p[1]) * klemme((a - p[0]) / (q[0] - p[0]), 0, 1); k.push([g(c), g(l), g(r)]); }
    k.sort((x, y) => x[0] - y[0]);
    const d = (r - l) * 1e-3, x = rand(l + d), y = rand(r - d), linear = j => { const s = (y[j] - x[j]) / (r - l - 2 * d); return [max(1e-9, x[j] - s * d), max(1e-9, y[j] + s * d)]; }, nah = linear(0), fern = linear(1), g = [[-H * nah[0], -H * nah[1]]], arten = [0, 1];
    if (flach) for (let z = 0; z <= zeilen; z++) { g.push([0, 1].map(s => (h - H) * (nah[s] + (fern[s] - nah[s]) * z / zeilen))); arten.push(z < zeilen ? 2 : 3); }
    for (let j = 0; j + 1 < k.length; j += 2) {
      let rest = [[l, k[j][1]], [r, k[j][2]], [r, k[j + 1][2]], [l, k[j + 1][1]]];
      for (let z = 0; z <= g.length && rest.length > 2; z++) { // Band für Band abschneiden
        let teil = rest; if (z < g.length) { const [u, o] = g[z], s = p => p[1] - (u + (o - u) * (p[0] - l) / (r - l)); teil = kappe(rest, p => -s(p)); rest = kappe(rest, s); }
        if (teil.length > 2) { streifen.push({ i, teil, art: arten[z], l, r, nah, fern }); for (const p of teil) { if (p[0] === l) schnitt[i].add(p[1]); if (p[0] === r) schnitt[i + 1].add(p[1]); } }
      }
    }
  }
  const feld = (a1 - a0) * 1e-6;
  for (const { i, teil, art, l, r, nah, fern } of streifen) {
    // Punkte der Nachbarstreifen auf den Seiten übernehmen, sonst entstehen Haarrisse
    const p = []; teil.forEach((v, j) => { p.push(v); const w = teil[(j + 1) % teil.length]; if (v[0] === w[0] && (v[0] === l || v[0] === r)) { const lo = min(v[1], w[1]) + feld, hi = max(v[1], w[1]) - feld, z = [...schnitt[v[0] === l ? i : i + 1]].filter(b => b > lo && b < hi).sort((x, y) => v[1] < w[1] ? x - y : y - x); for (const b of z) p.push([v[0], b]); } });
    const mach = ([a, b]) => { const s = (a - l) / (r - l), q = ort(a, b, art, nah[0] + (nah[1] - nah[0]) * s, fern[0] + (fern[1] - fern[0]) * s); return eckpunkt(q.map(v => round(v * 2e4)).join(), q); };
    const id = p.map(mach).filter((v, j, l) => v !== l[(j + 1) % l.length]); if (id.length < 3) continue;
    if (id.length > teil.length) { const m = mach([p.reduce((s, v) => s + v[0], 0) / p.length, p.reduce((s, v) => s + v[1], 0) / p.length]); id.forEach((v, j) => I.push(m, v, id[(j + 1) % id.length])); }
    else for (let j = 1; j + 1 < id.length; j++) I.push(id[0], id[j], id[j + 1]);
  }
  return aus();
}
// Teil eines gewölbten Vielecks mit s(p) >= 0
function kappe(p, s) {
  const r = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], x = s(a), y = s(b); if (x >= 0) r.push(a); if ((x > 0 && y < 0) || (x < 0 && y > 0)) { const t = x / (x - y); r.push([a[0] === b[0] ? a[0] : a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }
  return r;
}
// Kamera fast senkrecht darüber: nur die Deckfläche, in waagrechten Bildstreifen
function deckel(cal, poly, h, foot, n) {
  const V = [], T = [], I = [], v0 = kasten(poly), Y = [...new Set([...poly.map(p => p[1]), ...Array.from({ length: n + 1 }, (_, i) => v0[1] + (v0[3] - v0[1]) * i / n)])].sort((a, b) => a - b);
  const ecke = (u, v) => { const p = toPlane(cal, u, v, h) || toPlane(cal, u, v) || foot[0]; V.push(p[0], h, p[1]); T.push(u / cal.W, 1 - v / cal.H); return V.length / 3 - 1; };
  for (let i = 0; i + 1 < Y.length; i++) {
    const c = (Y[i] + Y[i + 1]) / 2, k = []; if (Y[i + 1] - Y[i] < 1e-7) continue;
    for (let e = 0, j = poly.length - 1; e < poly.length; j = e++) { const p = poly[e], q = poly[j]; if ((p[1] > c) === (q[1] > c)) continue; const g = y => p[0] + (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1]); k.push([g(c), g(Y[i]), g(Y[i + 1])]); }
    k.sort((x, y) => x[0] - y[0]);
    for (let j = 0; j + 1 < k.length; j += 2) { const a = ecke(k[j][1], Y[i]), b = ecke(k[j + 1][1], Y[i]), d = ecke(k[j + 1][2], Y[i + 1]), e = ecke(k[j][2], Y[i + 1]); I.push(a, d, b, a, e, d); }
  }
  return { position: new Float32Array(V), uv: new Float32Array(T), index: new Uint32Array(I) };
}
