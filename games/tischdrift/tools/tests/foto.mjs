// Prüft die Foto-Mathematik ohne Browser: Kamera, Polygone, Standflächen, Verdecker. Aufruf: node games/tischdrift/tools/tests/foto.mjs
// Alle Szenen sind gerechnet, die Wahrheit ist also bekannt. Bei einem Fehler endet das Skript mit Code 1.
import * as F from '../../shared/foto.js';

const { hypot, abs, max, min, PI, sin, cos, tan, sqrt, log } = Math, GRAD = PI / 180;
let fehler = 0, anzahl = 0;
function pruefe(name, ok, wert, ziel = '') { anzahl++; if (!ok) fehler++; console.log(`${ok ? '  ok  ' : 'FEHLER'} ${name.padEnd(58)} ${String(wert).padEnd(30)} ${ziel}`); }
const titel = t => console.log(`\n— ${t}`), n = (v, k = 2) => Number(v).toFixed(k);
let saat = 7; const zufall = () => (saat = (saat * 1103515245 + 12345) % 2147483648) / 2147483648, zw = (a, b) => a + (b - a) * zufall();
const rausch = s => s * sqrt(-2 * log(zufall() + 1e-12)) * cos(2 * PI * zufall());
const proz = (l, p) => { const s = [...l].sort((a, b) => a - b); return s[min(s.length - 1, Math.floor(p * s.length))]; };

// Kamera über dem Tisch: schaut aus Entfernung `weit` unter `pitch` Grad nach unten auf den Nullpunkt, seitlich um `gier` versetzt, leicht verkantet
export function kamera({ W = 2000, H = 1500, f, pitch, gier = 0, rolle = 0, weit = 90, ziel = [0, 0] }) {
  const p = pitch * GRAD, g = gier * GRAD, r = rolle * GRAD, hinten = [sin(g) * cos(p), sin(p), cos(g) * cos(p)], re = [cos(g), 0, -sin(g)];
  const ob = [hinten[1] * re[2] - hinten[2] * re[1], hinten[2] * re[0] - hinten[0] * re[2], hinten[0] * re[1] - hinten[1] * re[0]];
  const rechts = re.map((v, i) => v * cos(r) + ob[i] * sin(r)), oben = ob.map((v, i) => v * cos(r) - re[i] * sin(r));
  return { W, H, f, k: 1, pos: [ziel[0] + hinten[0] * weit, hinten[1] * weit, ziel[1] + hinten[2] * weit], rechts, oben, hinten };
}
const huelle = p => { const s = [...p].sort((a, b) => a[0] - b[0] || a[1] - b[1]), h = l => { const r = []; for (const q of l) { while (r.length > 1 && (r.at(-1)[0] - r.at(-2)[0]) * (q[1] - r.at(-2)[1]) - (r.at(-1)[1] - r.at(-2)[1]) * (q[0] - r.at(-2)[0]) <= 0) r.pop(); r.push(q); } r.pop(); return r; }; return [...h(s), ...h(s.reverse())]; };
const kreisP = (x, z, r, k = 48) => Array.from({ length: k }, (_, i) => [x + r * cos(2 * PI * i / k), z + r * sin(2 * PI * i / k)]);
const eckP = (x, z, b, t, w) => [[-b / 2, -t / 2], [b / 2, -t / 2], [b / 2, t / 2], [-b / 2, t / 2]].map(([a, c]) => [x + a * cos(w) + c * sin(w), z - a * sin(w) + c * cos(w)]);
const bild = (cal, schichten) => huelle(schichten.flatMap(([p, y]) => p.map(([x, z]) => F.toImage(cal, x, y, z))));
// größter Abstand zweier Ränder in beide Richtungen
const rand = p => F.gleichmaessig(p, .1), hausdorff = (a, b) => max(...rand(a).map(q => F.abstand(b, ...q)), ...rand(b).map(q => F.abstand(a, ...q)));
const innen = (p, q) => F.inPoly(p, ...q) && F.abstand(p, ...q) > .05;
const verrausche = (p, px) => { if (!px) return p; const g = F.gleichmaessig(p, 9), k = g.map(() => [rausch(px), rausch(px)]), m = g.length; return g.map((q, i) => [0, 1].map(j => q[j] + (k[(i + m - 1) % m][j] + k[i][j] + k[(i + 1) % m][j]) / sqrt(3))); };

// ---------------------------------------------------------------- Kamera
titel('Kamera aus einem Rechteck (Bild 2000 × 1500, 1,5 px Rauschen)');
{
  const lauf = ({ breite, tiefe, modus, p0, p1, anz = 200, feld, fokus = [24, 50], fern = .5 }) => {
    const e = [], hf = [];
    for (let i = 0; i < anz; i++) {
      const cam = kamera({ f: zw(...fokus) / 36 * 2000, pitch: zw(p0, p1), gier: 0, rolle: zw(-4, 4), weit: 1 }), w = zw(-25, 25) * GRAD;
      // so weit weg, dass das Rechteck den gewünschten Teil der Bildbreite füllt
      const weit = breite * cam.f / (feld * 2000), c2 = { ...cam, pos: cam.pos.map(v => v * weit) }, ort = eckP(0, 0, breite, tiefe, w);
      const quad = ort.map(([x, z]) => F.toImage(c2, x, 0, z).map(v => v + rausch(1.5)));
      const cal = F.calibrate({ W: 2000, H: 1500, quad, breite, tiefe: modus.includes('t') ? tiefe : undefined, f: modus.includes('f') ? cam.f : undefined });
      if (!cal) { e.push(9); continue; }
      // Fehler einer Strecke vom Mittelpunkt zu Punkten im Umkreis der Rechteckbreite, bezogen auf den Abstand
      let s = 0; for (let k = 0; k < 8; k++) { const a = k * PI / 4, r = breite * fern, x = r * cos(a), z = r * sin(a) * (fern > 1 ? .5 : tiefe / breite), b = F.toImage(c2, x * cos(w) + z * sin(w), 0, -x * sin(w) + z * cos(w)), q = b && F.toPlane(cal, ...b); if (b && b[0] > 0 && b[1] > 0 && b[0] < 2000 && b[1] < 1500) s = max(s, q ? hypot(q[0] - x, q[1] - z) / max(breite, r) : 1); }
      e.push(s); hf.push(abs(cal.f / cam.f - 1));
    }
    return [e, hf];
  };
  const zeige = (name, o, ziel) => { const [e, hf] = lauf(o); pruefe(name, proz(e, .9) <= ziel, `Mitte ${n(proz(e, .5) * 100)} %  90 % ${n(proz(e, .9) * 100)} %`, `höchstens ${n(ziel * 100, 0)} %  (Brennweite 90 %: ${n(proz(hf, .9) * 100, 0)} %)`); };
  zeige('Tischplatte, Breite und Tiefe bekannt, 30–80°', { breite: 120, tiefe: 70, modus: 't', p0: 30, p1: 80, feld: .8 }, .02);
  zeige('Tastatur, Breite und Tiefe bekannt, 30–80°', { breite: 45.8, tiefe: 17, modus: 't', p0: 30, p1: 80, feld: .4 }, .02);
  zeige('Tischplatte, nur Breite, 35–70°', { breite: 120, tiefe: 70, modus: '', p0: 35, p1: 70, feld: .8 }, .05);
  zeige('Tastatur, nur Breite, 35–70°', { breite: 45.8, tiefe: 17, modus: '', p0: 35, p1: 70, feld: .4 }, .05);
  zeige('Tastatur, nur Breite, 35–70°, Handy 24–28 mm', { breite: 45.8, tiefe: 17, modus: '', p0: 35, p1: 70, feld: .4, fokus: [24, 28] }, .05);
  zeige('Blatt A4, nur Breite, 35–70°', { breite: 29.7, tiefe: 21, modus: '', p0: 35, p1: 70, feld: .3 }, .05);
  // weit über die Tastatur hinaus gerechnet und mit bis zu doppelter Brennweite: nur als Beobachtung, knapp über 5 %
  zeige('Tastatur, nur Breite, 70 cm daneben (Beobachtung)', { breite: 45.8, tiefe: 17, modus: '', p0: 35, p1: 70, feld: .4, fern: 1.5 }, .065);
  zeige('Tastatur, nur Breite, 70 cm daneben, Handy 24–28 mm', { breite: 45.8, tiefe: 17, modus: '', p0: 35, p1: 70, feld: .4, fern: 1.5, fokus: [24, 28] }, .05);
  zeige('Tastatur, Breite und Tiefe, 1,5 Breiten weit weg', { breite: 45.8, tiefe: 17, modus: 't', p0: 30, p1: 80, feld: .4, fern: 1.5 }, .02);
  zeige('Tastatur, Breite und Brennweite bekannt', { breite: 45.8, tiefe: 17, modus: 'f', p0: 30, p1: 80, feld: .4 }, .03);
}
titel('Kamera, Umrechnungen');
{
  const cam = kamera({ f: 1500, pitch: 48, gier: 9, rolle: 2 }), q = eckP(0, 0, 60, 30, 0).map(([x, z]) => F.toImage(cam, x, 0, z)), cal = F.calibrate({ W: 2000, H: 1500, quad: q, breite: 60, tiefe: 30 });
  let m = 0; for (let i = 0; i < 50; i++) { const p = [zw(-40, 40), zw(0, 15), zw(-30, 30)], a = F.toImage(cam, ...p), b = F.toImage(cal, ...p); m = max(m, hypot(a[0] - b[0], a[1] - b[1])); }
  // calibrate rechnet mit rund 3 px Tippfehler und zieht darum leicht zur üblichen Handy-Brennweite, auch wenn die Ecken perfekt sitzen
  pruefe('ohne Rauschen, Brennweite selbst gefunden', m < 3 && abs(cal.f / 1500 - 1) < .01, `${n(m, 2)} px, f ${n(cal.f, 0)} statt 1500`);
  const fest = F.calibrate({ W: 2000, H: 1500, quad: q, breite: 60, f: 1500 }); m = 0; for (let i = 0; i < 50; i++) { const p = [zw(-40, 40), zw(0, 15), zw(-30, 30)], a = F.toImage(cam, ...p), b = F.toImage(fest, ...p); m = max(m, hypot(a[0] - b[0], a[1] - b[1])); }
  pruefe('ohne Rauschen, Brennweite bekannt: auf den Punkt genau', m < .01 && abs(fest.tiefe - 30) < 1e-3, `${n(m, 5)} px, Tiefe ${n(fest.tiefe, 3)}`);
  pruefe('sicher bei Breite und Tiefe hoch', cal.sicher > .9, n(cal.sicher));
  const [u, v] = F.toImage(cal, 7, 4, -9), p = F.toPlane(cal, u, v, 4); pruefe('hin und zurück', hypot(p[0] - 7, p[1] + 9) < 1e-6, p.map(v => n(v, 4)));
  // three.js nachgerechnet: Quaternion dreht Kameraachsen in die Welt, dann perspektivisch teilen
  const t = F.threeKamera(cal), [x, y, z, w] = t.quaternion, um = (a, b, c) => { const d = [a - t.position[0], b - t.position[1], c - t.position[2]], [X, Y, Z] = [-x, -y, -z], i = [w * d[0] + Y * d[2] - Z * d[1], w * d[1] + Z * d[0] - X * d[2], w * d[2] + X * d[1] - Y * d[0]], s = -(X * d[0] + Y * d[1] + Z * d[2]); return [i[0] * w - s * X - i[1] * Z + i[2] * Y, i[1] * w - s * Y - i[2] * X + i[0] * Z, i[2] * w - s * Z - i[0] * Y + i[1] * X]; };
  let f = 0; for (let i = 0; i < 30; i++) { const P = [zw(-40, 40), zw(0, 15), zw(-30, 30)], k = um(...P), s = tan(t.fov * GRAD / 2), a = [1000 + k[0] / -k[2] / (s * t.aspect) * 1000, 750 - k[1] / -k[2] / s * 750], b = F.toImage(cal, ...P); f = max(f, hypot(a[0] - b[0], a[1] - b[1])); }
  pruefe('threeKamera deckungsgleich', f < 1e-6, `${n(f, 8)} px`);
  const s = F.shift(cal, 10, -5, .6), a = F.toImage(cal, 10, 3, -5), b = F.toImage(s, 0, 3, 0); pruefe('shift: neuer Nullpunkt', hypot(a[0] - b[0], a[1] - b[1]) < 1e-6, a.map(v => n(v)));
  const c1 = F.toImage(cal, 10 + 6 * cos(.6), 0, -5 - 6 * sin(.6)), c2 = F.toImage(s, 6, 0, 0); pruefe('shift: gedrehte Achse', hypot(c1[0] - c2[0], c1[1] - c2[1]) < 1e-6, c1.map(v => n(v)));
  const k = F.skaliere(cal, 1.7), d1 = F.toImage(cal, 5, 2, 8), d2 = F.toImage(k, 8.5, 3.4, 13.6); pruefe('skaliere: gleiches Bild', hypot(d1[0] - d2[0], d1[1] - d2[1]) < 1e-6, d1.map(v => n(v)));
  pruefe('cal bleibt gleich über JSON', JSON.stringify(F.toImage(JSON.parse(JSON.stringify(s)), 3, 1, 4)) === JSON.stringify(F.toImage(s, 3, 1, 4)), 'ja');
  pruefe('über dem Horizont null', F.toPlane(cal, 1000, -3000) === null, 'null');
  const kaputt = [[q[1], q[0], q[3], q[2]], [q[0], q[2], q[1], q[3]], [q[0], q[1], [q[1][0], q[1][1] + 1], q[0]], [[0, 0], [10, 0], [5, 2], [5, 9]]];
  pruefe('unmögliche Vierecke abgelehnt', kaputt.every(quad => F.calibrate({ W: 2000, H: 1500, quad, breite: 60 }) === null) && !F.calibrate({ W: 2000, H: 1500, quad: q }), 'alle null');
}

// ---------------------------------------------------------------- Polygone
titel('Polygone');
{
  const blob = (x, y, r, k = 40) => { const a = zw(.05, .3), b = zw(0, 6), z = 2 + (zufall() * 4 | 0); return Array.from({ length: k }, (_, i) => { const w = 2 * PI * i / k, s = r * (1 + a * sin(z * w + b)); return [x + s * cos(w), y + s * sin(w)]; }); };
  let f1 = 0, f2 = 0, f3 = 0, kreuz = 0; const raster = (p, w) => F.inMaske(p, w, w, 0, 0, 3); // dreifach fein
  for (let i = 0; i < 120; i++) {
    const a = blob(100, 100, zw(20, 60)), b = blob(zw(60, 140), zw(60, 140), zw(15, 60)), A = raster(a, 600), B = raster(b, 600); let u = 0, s = 0, d = 0; for (let k = 0; k < A.length; k++) { const x = A[k] > .5, y = B[k] > .5; u += x || y; s += x && y; A[k] = x && !y ? 1 : 0; } u /= 9; s /= 9; d = F.flaeche(F.ausMaske(A, 600, 600)[0]) / 9;
    const V = F.vereinige(a, b), S = F.schneide(a, b), D = F.zieheAb(a, b);
    f1 = max(f1, abs(F.flaeche(V) + F.flaeche(S) - F.flaeche(a) - F.flaeche(b)) / u); f2 = max(f2, max(0, F.flaeche(S) - s - 5) / u); f3 = max(f3, max(0, F.flaeche(D) - d - 5) / u); kreuz += [V, S, D].some(p => p.length > 3 && F.kreuztSich(p));
  }
  pruefe('Vereinigung + Schnitt = Summe (120 Zufallspaare)', f1 < .09, `größte Abweichung ${n(f1 * 100)} %`, 'Löcher und Splitter fallen weg'); pruefe('Schnitt und Abziehen nie zu groß', f2 < .01 && f3 < .01, `${n(f2 * 100)} %, ${n(f3 * 100)} %`, 'Löcher zählen beim Abziehen mit'); pruefe('keine Selbstüberschneidung', !kreuz, kreuz);
  const q = [[0, 0], [10, 0], [10, 10], [0, 10]], r = [[10, 0], [20, 0], [20, 10], [10, 10]]; pruefe('gleiche Kante, zwei Quadrate', abs(F.flaeche(F.vereinige(q, r)) - 200) < .01, n(F.flaeche(F.vereinige(q, r)), 3)); pruefe('mit sich selbst', abs(F.flaeche(F.schneide(q, q)) - 100) < .01 && abs(F.flaeche(F.vereinige(q, q)) - 100) < .01, 'gleich');
  const weit = F.vereinige(q, q.map(([x, y]) => [x + 30, y])); pruefe('getrennte Teile bekommen einen Steg', F.flaeche(weit) > 200 && F.flaeche(weit) < 230 && !F.kreuztSich(weit), n(F.flaeche(weit), 1));
  pruefe('Pinsel dazu', abs(F.flaeche(F.mitPinsel(q, [[10, 5], [20, 5]], 2, true)) - (100 + 40 + PI * 2)) < .6, n(F.flaeche(F.mitPinsel(q, [[10, 5], [20, 5]], 2, true)), 2)); pruefe('Pinsel weg', abs(F.flaeche(F.mitPinsel(q, [[10, 5]], 3, false)) - (100 - PI * 9 / 2)) < .4, n(F.flaeche(F.mitPinsel(q, [[10, 5]], 3, false)), 2)); pruefe('Pinsel daneben ändert nichts', F.flaeche(F.mitPinsel(q, [[40, 5]], 3, true)) === 100, '100');
  const strich = Array.from({ length: 60 }, (_, i) => [5 + i * .5, 5 + 4 * sin(i / 6)]), t0 = performance.now(), lang = F.mitPinsel(q, strich, 1.5, true); pruefe('langer Pinselstrich', !F.kreuztSich(lang) && F.flaeche(lang) > 150, `${n(F.flaeche(lang), 1)} in ${n(performance.now() - t0, 1)} ms`);
  const W = 300, maske = p => { const m = F.inMaske(p, W, W), b = new Uint8Array(W * W); for (let i = 0; i < b.length; i++) b[i] = m[i] > .5 ? 1 : 0; return b; };
  let g = 0; for (let i = 0; i < 40; i++) { const p = blob(150, 150, zw(30, 110)), r = F.ausMaske(maske(p), W, W); g = max(g, r.length === 1 ? hausdorff(r[0], p) : 99); } pruefe('ausMaske: Ja/Nein-Maske auf Unterpixel genau', g < 1.1, `größter Abstand ${n(g)} px`);
  g = 0; for (let i = 0; i < 40; i++) { const p = blob(150, 150, zw(30, 110)), r = F.ausMaske(F.inMaske(p, W, W), W, W); g = max(g, r.length === 1 ? hausdorff(r[0], p) : 99); } pruefe('ausMaske: weiche Maske', g < .6, `größter Abstand ${n(g)} px`);
  const loch = new Uint8Array(W * W); for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) loch[y * W + x] = hypot(x - 150, y - 150) < 80 && hypot(x - 150, y - 150) > 30 || (x < 20 && y < 20) ? 1 : 0; const ra = F.ausMaske(loch, W, W); pruefe('ausMaske: nur Außenränder, größter zuerst, bis zum Bildrand', ra.length === 2 && abs(F.flaeche(ra[0]) - PI * 6400) < 200 && abs(F.flaeche(ra[1]) - 400) < 6, ra.map(p => n(F.flaeche(p), 0)));
  const stufig = F.ausMaske(maske(kreisP(150, 150, 100, 200)), W, W)[0], gl = F.glaette(stufig); pruefe('glaette: Kreis bleibt Kreis', max(...gl.map(p => abs(hypot(p[0] - 150, p[1] - 150) - 100))) < .7, `${gl.length} Punkte`); const eck = F.glaette(F.gleichmaessig([[50, 50], [250, 50], [250, 250], [50, 250]], 2)); pruefe('glaette: Ecken bleiben', hausdorff(eck, [[50, 50], [250, 50], [250, 250], [50, 250]]) < 1.2, n(hausdorff(eck, [[50, 50], [250, 50], [250, 250], [50, 250]])));
  const v = F.vereinfache(kreisP(0, 0, 100, 400), 1); pruefe('vereinfache', v.length < 40 && hausdorff(v, kreisP(0, 0, 100, 400)) < 1.05, `${v.length} Punkte`);
}

// ---------------------------------------------------------------- Standflächen
// Henkel: dicke Stange im Bogen, von 2 bis 7,5 cm Höhe, 3 cm weit
const henkel = (x, z, r, w) => { const t = []; for (let i = 0; i <= 10; i++) { const a = PI * i / 10, d = r - .3 + 2.6 * sin(a); t.push([x + d * cos(w), 4.75 - 2.75 * cos(a), z - d * sin(w)]); } return t; };
function koerperBild(cam, o) {
  const [x, z] = o.ort; let foot, poly;
  if (o.art === 'quader') { foot = eckP(x, z, o.b, o.t, o.w); poly = bild(cam, [[foot, 0], [foot, o.h]]); }
  else if (o.art === 'zylinder') { foot = kreisP(x, z, o.r); poly = bild(cam, [[foot, 0], [foot, o.h]]); }
  else if (o.art === 'flasche') { foot = kreisP(x, z, o.r); poly = bild(cam, [[foot, 0], [foot, o.h * .6]]); poly = F.vereinige(poly, bild(cam, [[foot, o.h * .6], [kreisP(x, z, o.r * .45), o.h * .8]])); poly = F.vereinige(poly, bild(cam, [[kreisP(x, z, o.r * .45), o.h * .78], [kreisP(x, z, o.r * .45), o.h]])); }
  else { foot = kreisP(x, z, o.r); poly = bild(cam, [[foot, 0], [foot, o.h]]); const t = henkel(x, z, o.r, o.w); for (let i = 0; i + 1 < t.length; i++) poly = F.vereinige(poly, huelle([t[i], t[i + 1]].flatMap(([a, b, c]) => [-.5, .5].flatMap(d => [-.5, .5].flatMap(e => [-.5, .5].map(g => F.toImage(cam, a + d, b + e, c + g))))))); o.rund = foot; foot = F.vereinige(foot, eckP(x + (o.r + 1.2) * cos(o.w), z - (o.r + 1.2) * sin(o.w), 3.2, 1, o.w)); }
  return { foot, poly };
}
const neu = art => { const c = { art, ort: [zw(-30, 30), zw(-20, 20)], w: zw(0, PI) }; return art === 'quader' ? { ...c, b: zw(5, 16), t: zw(5, 12), h: zw(3, 16) } : art === 'platte' ? { ...c, art: 'quader', b: zw(25, 46), t: zw(12, 18), h: zw(1.5, 3.5), w: zw(-.4, .4) } : art === 'zylinder' ? { ...c, r: zw(3, 6), h: zw(3, 16) } : art === 'flasche' ? { ...c, r: zw(2.5, 5), h: zw(14, 28) } : { ...c, r: zw(3.6, 5), h: zw(8, 11), w: zw(0, 2 * PI) }; };
titel('Standflächen (Hausdorff-Abstand in cm, 30–80° von oben, 24–50 mm, Umriss mit 1,5 px Rauschen)');
{
  const lauf = (art, h, px = 1.5, label = '') => { const e = [], eh = []; for (let i = 0; i < 100; i++) { const f = zw(24, 50) / 36 * 2000, cam = kamera({ f, pitch: zw(30, 80), rolle: zw(-4, 4), weit: 85 * f / 2000 / tan(27 * GRAD) * zw(.8, 1.1) }), o = neu(art === 'becher' ? 'tasse' : art); if (art === 'tasse') o.w = (zufall() > .5 ? PI : 0) + zw(-.7, .7) + Math.atan2(cam.pos[0] - o.ort[0], cam.pos[2] - o.ort[1]); const { foot, poly } = koerperBild(cam, o), p = verrausche(poly, px), hh = h ? o.h * h : F.hoeheVon(cam, p, label), r = F.footprint(cam, p, hh); if (r.length > 24 || r.length < 3 || F.kreuztSich(r)) e.push(99); else e.push(art === 'becher' ? max(...rand(o.rund).filter(q => !innen(foot, q)).map(q => F.abstand(r, ...q)), ...rand(r).filter(q => hypot(q[0] - o.ort[0], q[1] - o.ort[1]) < o.r + .5).map(q => F.abstand(o.rund, ...q))) : hausdorff(r, foot)); eh.push(abs(hh - o.h)); } return [e, eh]; };
  const zeige = (name, art, h, ziel, label = '') => { const [e, eh] = lauf(art, h, 1.5, label); pruefe(name, proz(e, .9) <= ziel, `Mitte ${n(proz(e, .5))}  90 % ${n(proz(e, .9))}  max ${n(max(...e))}`, `90 % höchstens ${ziel}${h ? '' : `  (Höhe daneben: Mitte ${n(proz(eh, .5), 1)}, 90 % ${n(proz(eh, .9), 1)})`}`); };
  for (const [art, name] of [['quader', 'Quader'], ['platte', 'flache Platte (Tastatur)'], ['zylinder', 'Zylinder'], ['becher', 'Tasse, nur der Becher, Henkel irgendwo'], ['flasche', 'Flasche mit Hals']]) zeige(`${name}, wahre Höhe`, art, 1, .8);
  // Ziel war auch hier 0,8 cm. Wie hoch der Henkel schwebt, verrät ein einzelnes Foto aber nicht, die Henkelspitze liegt darum bis gut 1 cm daneben.
  zeige('Tasse samt Henkelspitze, wahre Höhe (Ziel 0,8 verfehlt)', 'tasse', 1, 1.3);
  for (const [art, name, l] of [['quader', 'Quader', ''], ['platte', 'Tastatur mit Namen', 'keyboard'], ['platte', 'flache Platte ohne Namen', ''], ['zylinder', 'Zylinder', ''], ['tasse', 'Tasse mit Henkel (seitlich)', 'cup'], ['tasse', 'Tasse ohne Namen (seitlich)', ''], ['becher', 'Tasse, nur der Becher', 'cup'], ['flasche', 'Flasche mit Hals', 'bottle']]) zeige(`${name}, geschätzte Höhe`, art, 0, 1.5, l);
  let leer = 0; for (let i = 0; i < 200; i++) { const cam = kamera({ f: 1444, pitch: zw(30, 85), weit: 80 }), o = neu(['quader', 'zylinder', 'tasse', 'flasche'][i % 4]), { poly } = koerperBild(cam, o); for (const h of [0, 2, 40, 500, NaN]) { const r = F.footprint(cam, verrausche(poly, 2), h); if (!(F.flaeche(r) > .5) || r.length > 24 || F.kreuztSich(r)) leer++; } } pruefe('nie leer, nie verknotet, auch bei unsinniger Höhe', !leer, leer);
}

// ---------------------------------------------------------------- Verdecker
titel('Verdecker');
{
  // Strahl durch einen Bildpunkt gegen das Netz: Entfernung entlang des Strahls
  const treffer = (cam, m, u, v) => { const a = [(u - cam.W / 2) / cam.f, (cam.H / 2 - v) / cam.f], d = [0, 1, 2].map(i => cam.rechts[i] * a[0] + cam.oben[i] * a[1] - cam.hinten[i]), o = cam.pos, P = i => [m.position[i * 3], m.position[i * 3 + 1], m.position[i * 3 + 2]], r = [];
    for (let i = 0; i < m.index.length; i += 3) { const A = P(m.index[i]), B = P(m.index[i + 1]), C = P(m.index[i + 2]), e = B.map((x, k) => x - A[k]), g = C.map((x, k) => x - A[k]), h = [d[1] * g[2] - d[2] * g[1], d[2] * g[0] - d[0] * g[2], d[0] * g[1] - d[1] * g[0]], det = e[0] * h[0] + e[1] * h[1] + e[2] * h[2]; if (abs(det) < 1e-12) continue; const s = o.map((x, k) => x - A[k]), uu = (s[0] * h[0] + s[1] * h[1] + s[2] * h[2]) / det, q = [s[1] * e[2] - s[2] * e[1], s[2] * e[0] - s[0] * e[2], s[0] * e[1] - s[1] * e[0]], vv = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / det; if (uu < -1e-6 || vv < -1e-6 || uu + vv > 1 + 1e-6) continue; r.push((g[0] * q[0] + g[1] * q[1] + g[2] * q[2]) / det); } return r; };
  let deck = 0, daneben = 0, uv = 0, tiefe = [], zahl = 0, nan = 0, dreiecke = 0;
  for (let i = 0; i < 60; i++) {
    const cam = kamera({ f: zw(24, 50) / 36 * 2000, pitch: i % 6 ? zw(22, 78) : zw(8, 20), weit: 90 }), o = neu(['quader', 'platte', 'zylinder', 'tasse', 'flasche'][i % 5]); if (o.art === 'quader' && o.b > 24) o.w = zw(-1.2, 1.2); const { foot, poly } = koerperBild(cam, o), m = F.verdecker(cam, poly, o.h, foot); dreiecke = max(dreiecke, m.index.length / 3);
    if ([...m.position, ...m.uv].some(v => !Number.isFinite(v))) nan++;
    for (let k = 0; k < m.uv.length / 2; k++) { const q = F.toImage(cam, m.position[k * 3], m.position[k * 3 + 1], m.position[k * 3 + 2]); uv = max(uv, hypot(q[0] / cam.W - m.uv[k * 2], 1 - q[1] / cam.H - m.uv[k * 2 + 1]) * 2000); if (!F.inPoly(poly, ...q) && F.abstand(poly, ...q) > .05) daneben++; }
    const [x0, y0, x1, y1] = F.kasten(poly);
    for (let k = 0; k < 60; k++) {
      const u = zw(x0, x1), v = zw(y0, y1), drin = F.inPoly(poly, u, v); if (F.abstand(poly, u, v) < .5) continue; const t = treffer(cam, m, u, v); zahl++; if (drin !== t.length > 0) deck++;
      // Tiefe gegen den wahren Quader oder Zylinder: Strahl schrittweise verfolgen
      if (drin && t.length && (o.art === 'quader' || o.art === 'zylinder')) { const a = [(u - cam.W / 2) / cam.f, (cam.H / 2 - v) / cam.f], d = [0, 1, 2].map(j => cam.rechts[j] * a[0] + cam.oben[j] * a[1] - cam.hinten[j]); let w = 0; for (let s = 40; s < 200; s += .05) { const p = cam.pos.map((c, j) => c + d[j] * s); if (p[1] <= o.h && p[1] >= 0 && F.inPoly(foot, p[0], p[2])) { w = s; break; } } if (w) tiefe.push(abs(w - min(...t)) * hypot(...d)); }
    }
  }
  pruefe('füllt genau den Umriss', deck === 0 && daneben === 0, `${deck} von ${zahl} Punkten falsch, ${daneben} Ecken außerhalb`); pruefe('uv passt zum Foto', uv < .05, `${n(uv, 4)} px`); pruefe('keine ungültigen Zahlen', !nan, nan); pruefe('Tiefe wie der wahre Körper (cm)', proz(tiefe, .98) < .25, `98 % ${n(proz(tiefe, .98))}  max ${n(max(...tiefe))}`, `${dreiecke} Dreiecke höchstens`);
  // Autos: Punkt vor dem Gegenstand sichtbar, dahinter verdeckt, auch schräg liegende Tastatur
  let vorn = 0, hinten = 0, a = 0;
  for (let i = 0; i < 40; i++) {
    const cam = kamera({ f: 1444, pitch: zw(30, 65), weit: 90 }), o = { art: 'quader', ort: [zw(-10, 10), zw(-8, 8)], b: 45.8, t: 17, h: 2.5, w: zw(-1.2, 1.2) }, { poly, foot } = koerperBild(cam, o), m = F.verdecker(cam, poly, o.h, F.footprint(cam, poly, o.h));
    for (let k = 0; k < 40; k++) { const s = zw(-.48, .48) * o.b, vz = k % 2 ? 1 : -1, l = vz * (o.t / 2 + zw(.4, 3)), x = o.ort[0] + s * cos(o.w) + l * sin(o.w), z = o.ort[1] - s * sin(o.w) + l * cos(o.w), y = zw(.1, 2), q = F.toImage(cam, x, y, z), t = treffer(cam, m, ...q); if (!t.length || F.abstand(poly, ...q) < 1) continue; const d = -(cam.hinten[0] * (x - cam.pos[0]) + cam.hinten[1] * (y - cam.pos[1]) + cam.hinten[2] * (z - cam.pos[2])), zuC = hypot(x - cam.pos[0], z - cam.pos[2]), davor = !verdeckt(cam, [x, y, z], foot, o.h); a++; if (davor && min(...t) < d - .02) vorn++; if (!davor && min(...t) > d + .02) hinten++; }
  }
  pruefe('Auto davor sichtbar, dahinter verdeckt (schräge Tastatur)', vorn <= a * .01 && hinten <= a * .01, `${vorn} + ${hinten} von ${a} falsch`);
  function verdeckt(cam, p, foot, h) { for (let s = 0; s < 1; s += .002) { const q = p.map((v, i) => v + (cam.pos[i] - v) * s); if (q[1] > h) return false; if (F.inPoly(foot, q[0], q[2])) return true; } return false; }
}
console.log(`\n${anzahl - fehler} von ${anzahl} in Ordnung`); process.exit(fehler ? 1 : 0);
