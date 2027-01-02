// Werkzeugkasten des Map-Editors, reines Rechnen auf den Streckendaten: Bausteine ansetzen, in die Länge ziehen, Strecke auf Wunschlänge bringen, Karte vergrößern, malen. Läuft auch in node.
import { normStrecke, LANDSCHAFT, MAXSEITE, MAXFLAECHE, MAXPUNKTE, zufall } from './strecke.js';
import { FELD, EBENEN, rasterMass, packe, entpacke } from './malen.js';
const klemme = (v, a, b) => v < a ? a : v > b ? b : v, PI = Math.PI, r1 = v => +v.toFixed(1), RAND = 45;
export const STIMMUNG_ZU = { winter: 'winter', sand: 'duene', wiese: 'mittag', kueste: 'abend', wald: 'morgen', felder: 'abend', gebirge: 'mittag', herbst: 'gold' };
/** Abstand der Straßenpunkte beim Ziehen und Würfeln */
export const SCHRITTW = 26;

// ---------- Karte vergrößern ----------
/** Alles auf der Karte verschieben. dx, dz: Vielfache von 4 m, damit Gemaltes auf seinem Raster bleibt */
export function schiebeAlles(d, dx, dz, W, H) {
  const s = (l, a = 0) => (l || []).forEach(q => { q[a] = r1(q[a] + dx); q[a + 1] = r1(q[a + 1] + dz); }); s(d.punkte); s(d.dinge, 1); s(d.kahl); s(d.berge); s(d.haus); for (const t of d.taeler || []) s(t.l); if (d.see) { d.see.x += dx; d.see.z += dz; } for (const w of d.wasser || []) for (let i = 0; i < w.length; i += 3) { w[i] += dx; w[i + 1] += dz; }
  if (d.mal) { const [a, b] = rasterMass(...d.groesse), [a2, b2] = rasterMass(W, H), u = Math.round(dx / FELD), v = Math.round(dz / FELD), m = {}; for (const e in d.mal) { const A = entpacke(d.mal[e], a * b), N = new Uint8Array(a2 * b2); for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const w = A[j * a + i], x = i + u, z = j + v; if (w && x >= 0 && z >= 0 && x < a2 && z < b2) N[z * a2 + x] = w; } const t = packe(N); if (t) m[e] = t; } d.mal = Object.keys(m).length ? m : null; }
  d.groesse = [W, H];
}
/** Karte an den Seiten verlängern, an denen (x, z) zu nah am Rand liegt. → [dx, dz], so weit ist alles gerückt, null: größer geht nicht */
export function weite(d, x, z, luft = 240) {
  let [W, H] = d.groesse, dx = 0, dz = 0; const v4 = v => Math.ceil(v / 4) * 4; if (x < RAND) dx = v4(RAND - x + luft); if (z < RAND) dz = v4(RAND - z + luft); let W2 = W + dx, H2 = H + dz; if (x > W - RAND) W2 += v4(x - W + RAND + luft); if (z > H - RAND) H2 += v4(z - H + RAND + luft); if (W2 === W && H2 === H) return [0, 0];
  const passt = () => W2 <= MAXSEITE && H2 <= MAXSEITE && W2 * H2 <= MAXFLAECHE; if (!passt()) { if (luft > 20) return weite(d, x, z, luft > 80 ? 80 : 20); return null; } schiebeAlles(d, dx, dz, W2, H2); return [dx, dz];
}
/** Kartengröße neu wählen, die Strecke rückt in die Mitte. → [dx, dz] */
export function groesseAuf(d, n, luft = RAND) { const P = d.punkte, X = P.map(p => p[0]), Z = P.map(p => p[1]), a = Math.min(...X), b = Math.max(...X), c = Math.min(...Z), e = Math.max(...Z), v = Math.max(b - a, e - c, 1); let W = Math.max(n * Math.max(.45, (b - a) / v), b - a + 2 * luft, 300), H = Math.max(n * Math.max(.45, (e - c) / v), e - c + 2 * luft, 300); W = Math.min(MAXSEITE, Math.ceil(W / 4) * 4); H = Math.min(MAXSEITE, Math.ceil(H / 4) * 4); if (W * H > MAXFLAECHE && luft > RAND) return groesseAuf(d, n, RAND); if (W * H > MAXFLAECHE) { const f = Math.sqrt(MAXFLAECHE / (W * H)); W = Math.floor(W * f / 4) * 4; H = Math.floor(H * f / 4) * 4; } const dx = Math.round((W / 2 - (a + b) / 2) / 4) * 4, dz = Math.round((H / 2 - (c + e) / 2) / 4) * 4; if (W === d.groesse[0] && H === d.groesse[1]) return [0, 0]; schiebeAlles(d, dx, dz, W, H); return [dx, dz]; }

// ---------- Was an der Strecke hängt, bleibt an seiner Stelle ----------
/** Kuppen, Beläge, Checkpoints liegen als Anteil der Länge in den Daten. Hier werden sie an Straßenpunkte gebunden, bevor sich die Straße ändert. wo: Lage der Punkte (Strecke.wo) */
export function verankere(d, wo) {
  const u = q => { const s = q * wo.at(-1); let i = 0; while (i < wo.length - 2 && wo[i + 1] <= s) i++; return i + klemme((s - wo[i]) / (wo[i + 1] - wo[i] || 1), 0, 1); }; const A = []; const nimm = (l, k) => (l || []).forEach((q, i) => A.push([l, i, k, u(k < 0 ? q : q[k])]));
  nimm(d.kuppen, 0); for (const l of ['belag', 'uneben', 'hecke', 'zaun']) { nimm(d[l], 0); nimm(d[l], 1); } nimm(d.tore, -1); return A;
}
/** Nach dem Einfügen (n = 1) oder Entfernen (n = −1) von Punkt j die Bindung nachziehen. t: wo im Abschnitt davor der neue Punkt liegt */
export function rueckeAnker(A, j, n, t = .5) { for (const a of A) { const u = a[3]; if (n > 0) { if (j === 0) a[3] = u + n; else if (u >= j) a[3] = u + 1; else if (u > j - 1) { const f = u - (j - 1); a[3] = f < t ? j - 1 + f / t : j + (f - t) / (1 - t); } } else if (u > j) a[3] = Math.max(0, u - (u >= j + 1 ? 1 : (u - j) * .5)); else if (u > j - 1) a[3] = j - 1 + (u - (j - 1)) * .5; } }
/** Anteile aus der Bindung neu ausrechnen */
export function setzeAnker(A, wo) { const L = wo.at(-1); for (const [l, i, k, u] of A) { const j = klemme(Math.floor(u), 0, wo.length - 2), q = klemme((wo[j] + (wo[j + 1] - wo[j]) * klemme(u - j, 0, 1)) / L, 0, 1); if (k < 0) l[i] = q; else l[i][k] = q; } }

// ---------- Straße bauen ----------
/** Bausteine: Folge aus [Länge in m, Drehung in Grad], links ist positiv */
export const TEILE = {
  gerade: ['Gerade', [[78, 0]]], lang: ['Lange Gerade', [[182, 0]]], bogenL: ['Bogen links', [[88, 42]]], bogenR: ['Bogen rechts', [[88, -42]]], kurveL: ['Kurve links', [[62, 88]]], kurveR: ['Kurve rechts', [[62, -88]]],
  kehreL: ['Kehre links', [[62, 178]]], kehreR: ['Kehre rechts', [[62, -178]]], eses: ['S-Kurve', [[46, 62], [92, -124], [46, 62]]], schikane: ['Schikane', [[26, 48], [52, -96], [26, 48], [26, 0]]],
};
const richtung = P => { const b = P.at(-1); let a = P.at(-2), i = P.length - 2; while (i > 0 && Math.hypot(b[0] - a[0], b[1] - a[1]) < 6) a = P[--i]; const w = Math.atan2(b[0] - a[0], b[1] - a[1]); /* die Straße ist am Ende so weit eingedreht wie im letzten Stück */ return w; };
/** Punkte eines Bausteins ab dem Ende der Straße. klein: Abstand der Punkte */
export function teilPunkte(d, art, b = d.punkte.at(-1)[2]) { const P = d.punkte; let w = richtung(P), [x, z] = P.at(-1); const L = []; for (const [l, g] of TEILE[art][1]) { const n = Math.max(1, Math.round(l / (Math.abs(g) > 100 ? 15.5 : Math.abs(g) > 0 ? 20 : SCHRITTW))), s = l / n, dw = g / 180 * PI / n; for (let i = 0; i < n; i++) { w += dw / 2; x += Math.sin(w) * s; z += Math.cos(w) * s; w += dw / 2; L.push([r1(x), r1(z), b]); } } return L; }
/** Liegt der Ort zu nah an einem anderen Straßenstück? */
const besetzt = (P, x, z, ab = 34, letzte = 3) => { for (let i = 0; i < P.length - letzte; i++) if (Math.hypot(P[i][0] - x, P[i][1] - z) < ab) return true; return false; };
/** Punkte ans Ende hängen, die Karte wächst mit. → { dx, dz, n }: so weit ist alles gerückt, so viele passten */
export function haengeAn(d, L) { let sx = 0, sz = 0, n = 0; for (const p of L) { if (d.punkte.length >= MAXPUNKTE) break; const q = [p[0] + sx, p[1] + sz, p[2]], w = weite(d, q[0], q[1]); if (!w) break; sx += w[0]; sz += w[1]; d.punkte.push([r1(q[0] + w[0]), r1(q[1] + w[1]), q[2]]); n++; } return { dx: sx, dz: sz, n }; }
/** Fahrstil beim Würfeln: wie oft und wie eng es sich dreht */
const STIL = { rallye: { kurve: [35, 95], gerade: [1, 4], eng: 34 }, berg: { kurve: [60, 175], gerade: [2, 6], eng: 44 }, drift: { kurve: [80, 180], gerade: [0, 2], eng: 40 } };
/** Straße am Ende weiterwürfeln, bis sie m Meter hat. Weicht sich selbst aus und dreht notfalls um. → { dx, dz } */
export function wachse(d, m, laenge, saat = Math.random() * 1e5 | 0) {
  const R = zufall(saat), st = STIL[d.modus] || STIL.rallye; let sx = 0, sz = 0, l = laenge, tot = 0, v = R() < .5 ? 1 : -1; const start = d.punkte.length, breit = d.punkte.at(-1)[2]; let best = null; /* der längste Stand, falls es am Ende in einer Sackgasse steckt */ const merk = () => { if (!best || l > best.l) best = { l, sx, sz, P: d.punkte.map(p => [...p]) }; }; merk();
  while (l < m && d.punkte.length < MAXPUNKTE && tot < 1500) {
    const P = d.punkte, w0 = richtung(P), g = [], n0 = st.gerade[0] + R() * (st.gerade[1] - st.gerade[0] + 1) | 0; v = R() < .72 ? -v : v; const grad = st.kurve[0] + R() * (st.kurve[1] - st.kurve[0]), n = Math.max(2, Math.round(grad / st.eng)); let w = w0, [x, z] = P.at(-1), gut = true, S = SCHRITTW * (grad > 120 ? .72 : 1);
    for (let i = 0; i < n + n0 && gut; i++) { const dw = i < n ? v * grad / 180 * PI / n : 0, s = i < n ? S : SCHRITTW; w += dw / 2; x += Math.sin(w) * s; z += Math.cos(w) * s; w += dw / 2; if (besetzt([...P, ...g], x, z, 36, 4)) gut = false; else { const [W, H] = d.groesse, out = x < RAND || z < RAND || x > W - RAND || z > H - RAND; if (out && !weite({ groesse: [...d.groesse], punkte: [], dinge: [], kahl: [], berge: [] }, x, z)) gut = false; g.push([r1(x), r1(z), +klemme(breit * (.94 + R() * .12), 3.2, 8).toFixed(2), s]); } }
    if (!gut || !g.length) { tot++; /* festgefahren: ein Stück zurück, notfalls auch ein paar Punkte vor dem alten Ende */ const u = Math.max(4, start - (tot / 40 | 0)); if (tot % 12 === 0 && d.punkte.length > u) { const k = Math.min(6 + (tot / 24 | 0), d.punkte.length - u); for (let i = 0; i < k; i++) { const a = d.punkte.pop(), b = d.punkte.at(-1); l -= Math.hypot(a[0] - b[0], a[1] - b[1]); } } continue; }
    const Q = []; for (const q of g) { if (l >= m) break; l += q[3]; Q.push(q.slice(0, 3)); } const e = haengeAn(d, Q); sx += e.dx; sz += e.dz; merk(); if (e.n < Q.length) break;
  } if (best.l > l + 1) d.punkte = best.P.map(p => [r1(p[0] + sx - best.sx), r1(p[1] + sz - best.sz), p[2]]);
  return { dx: sx, dz: sz, n: d.punkte.length - start };
}
/** Von hinten Punkte wegnehmen, bis die Straße nur noch m Meter hat. wo: Lage der Punkte */
export function kuerze(d, m, wo) { const P = d.punkte; let i = P.length - 1; while (i > 3 && wo[i - 1] >= m) { P.pop(); i--; } const a = P[i - 1], b = P[i], t = klemme((m - wo[i - 1]) / (wo[i] - wo[i - 1] || 1), .15, 1); if (t < 1) { b[0] = r1(a[0] + (b[0] - a[0]) * t); b[1] = r1(a[1] + (b[1] - a[1]) * t); } }
/** Ganz neue Karte: Rennart, Landschaft, Länge in m, Belag. leer: nur ein kurzes Stück zum Weiterbauen */
export function neueKarte({ modus = 'rallye', landschaft = 'wald', laenge = 1500, grund = null, leer = false, saat = Math.random() * 99998 + 1 | 0 } = {}) {
  const b = modus === 'drift' ? 6.6 : modus === 'berg' ? 4.8 : 5.4, d = normStrecke({ punkte: [[300, 200, b], [300, 226, b], [300, 252, b], [300, 278, b], [300, 304, b]], groesse: [600, 600], saat, landschaft, stimmung: STIMMUNG_ZU[landschaft], grund: grund || (modus === 'rallye' ? LANDSCHAFT[landschaft].grund : 'asphalt'), modus, huegel: modus === 'drift' ? .5 : 1, schmuck: 1, wuchs: 2, regel: 'frei' });
  if (!leer) { wachse(d, laenge, 104, saat); groesseAuf(d, 0, 130); if (modus !== 'drift') { const R = zufall(saat + 3), n = Math.min(40, Math.round(laenge / 380 + R() * 2)); d.kuppen = Array.from({ length: n }, (_, i) => [(i + .3 + R() * .5) / n * .92 + .03, .7 + R() * 1.4, 9 + R() * 4]); } } return d;
}

// ---------- Malen ----------
/** Raster einer Ebene zum Bearbeiten, entpackt */
export const raster = (d, e) => { const [a, b] = rasterMass(...d.groesse); return entpacke(d.mal?.[e] || '', a * b); };
/** Kreis malen. → true, wenn sich etwas geändert hat */
export function maleKreis(A, W, H, x, z, r, v) { const [a, b] = rasterMass(W, H); let neu = false; const f = (i, j) => { const k = j * a + i; if (i >= 0 && j >= 0 && i < a && j < b && A[k] !== v) { A[k] = v; neu = true; } }; if (r < FELD * .8) { f(x / FELD | 0, z / FELD | 0); return neu; } for (let j = Math.floor((z - r) / FELD); j <= (z + r) / FELD; j++) for (let i = Math.floor((x - r) / FELD); i <= (x + r) / FELD; i++) if (Math.hypot((i + .5) * FELD - x, (j + .5) * FELD - z) <= r) f(i, j); return neu; }
export function legeAb(d, e, A) { const t = packe(A), m = { ...d.mal }; if (t) m[e] = t; else delete m[e]; d.mal = Object.keys(m).length ? m : null; }
/** Gemaltes Wasser unter dem Radierer entfernen */
export function radiereWasser(d, x, z, r) { let neu = false; const L = []; for (const w of d.wasser || []) { const o = []; for (let i = 0; i < w.length; i += 3) if (Math.hypot(w[i] - x, w[i + 1] - z) < r + w[i + 2] * .4) neu = true; else o.push(w[i], w[i + 1], w[i + 2]); if (o.length) L.push(o); } if (neu) d.wasser = L; return neu; }
export { EBENEN };
