// Prüft Streckenlogik und Vorschläge, zum Schluss fährt ein einfacher Fahrer die Vorschläge ab.
// Aufruf: node games/tischdrift/tools/tests/strecke.mjs
import * as S from '../../shared/strecke.js';
import * as P from '../../shared/physics.js';
let gut = 0, fehler = 0; const pr = (ok, was, wert = '') => { ok ? gut++ : fehler++; console.log((ok ? '  ok   ' : 'FEHLER ') + was.padEnd(46) + wert); };
const kreis = (x, z, r, n = 14) => Array.from({ length: n }, (_, i) => [x + r * Math.cos(i / n * 2 * Math.PI), z + r * Math.sin(i / n * 2 * Math.PI)]), kasten = (x, z, a, b, w = 0) => [[-a, -b], [a, -b], [a, b], [-a, b]].map(([p, q]) => [x + p * Math.cos(w) + q * Math.sin(w), z - p * Math.sin(w) + q * Math.cos(w)]);
const K = S.kurve([[-40, -20], [40, -20], [40, 20], [-40, 20]], true); pr(K.laenge > 200 && K.laenge < 260, 'Rundkurs Länge', K.laenge.toFixed(1)); pr(K.p.every((p, i) => Math.abs(Math.hypot(p.x - K.p[(i + 1) % K.p.length].x, p.z - K.p[(i + 1) % K.p.length].z) - 1) < .06), 'gleichmäßige Schritte');
const kr = S.kurve(kreis(0, 0, 20, 10), true); pr(kr.p.every(p => Math.abs(Math.abs(p.k) - .05) < .012), 'Krümmung stimmt (Radius 20)', Math.max(...kr.p.map(p => Math.abs(p.k))).toFixed(3));
S.platz(K, 16, [kasten(0, -36, 4, 3)], kasten(0, 0, 70, 50)); const mitte = K.p.reduce((a, p) => Math.hypot(p.x, p.z + 22) < Math.hypot(a.x, a.z + 22) ? p : a); pr(Math.abs(Math.min(mitte.l, mitte.r) - (mitte.z + 33)) < .3 && Math.max(mitte.l, mitte.r) === 16, 'Platz neben Hindernis', `${mitte.l.toFixed(1)}/${mitte.r.toFixed(1)}`);
const zu = S.platz(S.kurve([[-30, 0], [30, 0]], false), 16, [kasten(0, 0, 3, 3)], kasten(0, 0, 70, 50)); pr(S.engstellen(zu).some(e => e.art === 'zu'), 'Hindernis auf der Linie erkannt');
const R = new S.Raster([kasten(0, 0, 3, 3)], kasten(0, 0, 70, 50)), weg = S.platz(S.kurve(S.entspanne([[-30, .5], [0, .5], [30, .5]], false, R, 14, 300), false), 16, [kasten(0, 0, 3, 3)], kasten(0, 0, 70, 50)); pr(!S.engstellen(weg).some(e => e.art === 'zu'), 'Entspannen führt außen herum', Math.min(...weg.p.map(p => p.nah)).toFixed(1));
{ const L = S.neuerLauf(K); let t = 0; for (let i = 0; i < K.p.length * 2 + 3; i++) { const q = K.p[i % K.p.length]; S.verfolge(L, K, q.x, q.z + 1, .02, 16, 2); t++; if (L.fertig) break; } pr(L.fertig && t >= K.p.length * 2 - 3, 'zwei Runden gezählt', `${t} Schritte bei ${K.p.length} je Runde`);
  const A = S.neuerLauf(K); for (let i = 0; i < 40; i++) S.verfolge(A, K, K.p[i].x, K.p[i].z, .02, 16, 1); const w0 = A.weg; for (let i = 0; i < 200; i++) S.verfolge(A, K, K.p[0].x + 0, 20, .02, 16, 1); pr(A.weg - w0 < 30 && !A.fertig && A.ab > 1, 'Abkürzung zählt nicht', `${(A.weg - w0).toFixed(0)} cm, ${A.ab.toFixed(1)} s daneben`);
  const B = S.neuerLauf(K); for (let i = K.p.length - 1; i > 20; i--) S.verfolge(B, K, K.p[i].x, K.p[i].z, .02, 16, 1, -K.p[i].tx * 40, -K.p[i].tz * 40); pr(!B.fertig && B.weg < 1 && B.falsch > .5, 'rückwärts zählt nicht', `${B.weg} cm`); }
// Tische mit Gegenständen (Spiel-cm)
const tische = { leer: [], schreibtisch: [kasten(-30, 0, 32, 12, .05), kasten(30, 6, 4, 6), kreis(52, -4, 6), kreis(30, -30, 6), kreis(42, -26, 5), kreis(-70, -10, 5), kasten(80, -34, 6, 4, .4)], voll: Array.from({ length: 14 }, (_, i) => kreis(-90 + (i * 53) % 185, -42 + (i * 31) % 86, 4 + i % 4)) };
for (const [name, h] of Object.entries(tische)) for (const rund of [true, false]) {
  const fl = kasten(0, 0, 110, 55), t0 = performance.now(); let gefunden = 0, ms = 0, laengen = [], fertig = 0, zeiten = [];
  for (let saat = 1; saat <= 4; saat++) {
    const v = S.vorschlag({ hindernisse: h, flaeche: fl, rund, weite: 16, saat }); if (!v) continue; gefunden++; const k = S.platz(S.kurve(v.punkte, rund), v.weite, h, fl); laengen.push(k.laenge | 0); if (S.engstellen(k).some(e => e.art === 'zu')) { pr(false, name + ' Vorschlag führt durch Hindernis'); continue; }
    // Fahrer: zielt auf einen Punkt voraus, nur volle Lenkeingaben, bremst vor engen Kurven
    const par = P.deriveParams({}), c = P.createCar(k.p[0].x, k.p[0].z, Math.atan2(-k.p[0].tz, k.p[0].tx)), L = S.neuerLauf(k), col = h.map(pts => ({ type: 'poly', pts })); let t = 0; const N = k.p.length;
    while (t < 90 && !L.fertig) { const g = i => rund ? k.p[i % N] : k.p[Math.min(N - 1, i)], v0 = Math.hypot(c.vx, c.vz), ziel = g(L.i + 6 + Math.round(v0 * .12)); let w = Math.atan2(-(ziel.z - c.z), ziel.x - c.x) - c.yaw; w = Math.atan2(Math.sin(w), Math.cos(w)); let kr = 0; for (let d = 4; d < 34; d++) kr = Math.max(kr, Math.abs(g(L.i + d).k)); const soll = Math.min(75, 15 + 3.1 / (kr + .035));
      P.step(c, { throttle: v0 < soll ? 1 : 0, brake: v0 > soll + 12 ? 1 : 0, steer: Math.abs(w) < .06 ? 0 : Math.sign(w), handbrake: 0 }, par); P.collide(c, col, par); S.verfolge(L, k, c.x, c.z, P.DT, v.weite, 1, c.vx, c.vz); t += P.DT; }
    if (L.fertig) { fertig++; zeiten.push(t.toFixed(1)); }
  }
  ms = (performance.now() - t0) / 4; pr(gefunden === 4 && fertig === gefunden, `${name}, ${rund ? 'Rundkurs' : 'Start bis Ziel'}`, `${gefunden}/4 gefunden, ${fertig} abgefahren in ${zeiten.join('/')} s, ${laengen.join('/')} cm, ${ms | 0} ms`);
}
console.log(`${gut} von ${gut + fehler} Prüfungen bestanden`); process.exit(fehler ? 1 : 0);
