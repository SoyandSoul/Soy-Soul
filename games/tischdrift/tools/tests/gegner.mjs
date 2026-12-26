// Wie genau zeigt das eigene Gerät das Auto des anderen? Zwei Geräte fahren gleichzeitig, Meldungen laufen über eine künstliche Leitung.
// Aufruf: node tools/tests/gegner.mjs
import * as Phys from '../../shared/physics.js'; import * as S from '../../shared/strecke.js'; import { Gegner, packe, eingabe } from '../../spiel/gegner.js';
let gut = 0, schlecht = 0; const p = (n, ok, t = '') => { ok ? gut++ : schlecht++; console.log(ok ? '  ok  ' : 'FEHLER', n.padEnd(52), t); }, q = (l, f) => [...l].sort((a, b) => a - b)[Math.floor((l.length - 1) * f)];
const K = S.kurve([[-60, -25], [-10, -34], [45, -30], [66, -4], [40, 14], [10, 8], [-6, 26], [-44, 32], [-70, 6]], true), wand = [{ type: 'poly', pts: [[-20, -8], [8, -12], [10, -2], [-18, 2]], h: 4 }], N = K.p.length;
const zufall = s => () => (s = s * 16807 % 2147483647) / 2147483647;
// Fahrer: folgt der Linie mit Tasten, driftet manchmal, macht kleine Fehler
function fahrer(r, tempo) { let i = 0, naechste = 0, inp = { throttle: 0, brake: 0, steer: 0, handbrake: 0 }; return (c, t) => { for (let k = 0; k < 40; k++) { const a = K.p[i], b = K.p[(i + 1) % N]; if ((c.x - a.x) ** 2 + (c.z - a.z) ** 2 > (c.x - b.x) ** 2 + (c.z - b.z) ** 2) i = (i + 1) % N; else break; }
  if (t < naechste) return inp; naechste = t + .05 + r() * .09; const v = Math.hypot(c.vx, c.vz), z = K.p[(i + 6 + Math.round(v * .12)) % N]; let w = Math.atan2(-(z.z - c.z), z.x - c.x) - c.yaw; w = Math.atan2(Math.sin(w), Math.cos(w)); let kr = 0; for (let d = 4; d < 34; d++) kr = Math.max(kr, Math.abs(K.p[(i + d) % N].k)); const s = Math.min(tempo, 15 + 3.4 / (kr + .035)); return inp = { throttle: v < s ? 1 : 0, brake: v > s + 14 ? 1 : 0, steer: Math.abs(w) < .07 ? 0 : Math.sign(w), handbrake: Math.abs(w) > .55 && v > 40 && r() < .7 ? 1 : 0 }; }; }
function lauf({ laufzeit, streu, verlust = 0, luecke = 0, stoss = false, sek = 40, saat = 3 }) {
  const r = zufall(saat), pa = [Phys.deriveParams({ power: 5, grip: 5, steer: 5, weight: 5, drift: 5 }), Phys.deriveParams({ power: 7, grip: 3, steer: 5, weight: 3, drift: 7 })], tun = (k, i, q) => { Phys.step(k, i, q, Phys.DT, Phys.SURFACES.holz); Phys.collide(k, wand, q); };
  const G = [0, 1].map(n => { const a = K.p[(N - 14) % N], y = Math.atan2(-a.tz, a.tx), s = n ? -2.8 : 2.8, k = Phys.createCar(a.x + a.tz * s, a.z - a.tx * s, y), g = new Gegner(pa[1 - n], tun); g.setze(a.x - a.tz * s, a.z + a.tx * s, y); return { k, g, f: fahrer(r, n ? 70 : 74), post: [], letzt: -9, alt: -1, spaet: 0, vor: null }; }), fehler = [], winkel = [], ruck = []; let naehe = 0, meldungen = 0;
  for (let b = 0; b < sek * 60; b++) { const t = b / 60;
    G.forEach((m, n) => { const o = G[1 - n]; m.inp = m.f(m.k, t); while (m.post.length && m.post[0][0] <= t) { const [, z, ts] = m.post.shift(); m.g.empfange(z, ts, t, 0); }
      for (let h = 0; h < 2; h++) { Phys.step(m.k, m.inp, pa[n], Phys.DT, Phys.SURFACES.holz); Phys.step(m.g.k, m.g.eingabe, pa[1 - n], Phys.DT, Phys.SURFACES.holz); if (stoss && m.g.da) Phys.collideCars(m.k, m.g.k, pa[n], pa[1 - n]); Phys.collide(m.k, wand, pa[n]); Phys.collide(m.g.k, wand, pa[1 - n]); }
      const e = eingabe(m.inp), d = t - m.letzt; if (d >= .1 - 1e-9 && (d >= .16 || e !== m.alt || m.k.hit)) { m.letzt = t; m.alt = e; meldungen++; const an = Math.max(m.spaet, t + laufzeit + r() * streu + (luecke && t % 10 > 8 ? luecke * Math.max(0, 1 - (t % 10 - 8) / luecke) : 0)); m.spaet = an; if (r() >= verlust) o.post.push([an, packe(m.k, m.inp, 0), t + 1 / 60]); } });
    G.forEach((m, n) => { const o = G[1 - n], z = m.g.zeichne(1 / 60), f = Math.hypot(z.x - o.k.x, z.z - o.k.z); if (t > 1) { fehler.push(f); winkel.push(Math.abs(Math.atan2(Math.sin(z.yaw - o.k.yaw), Math.cos(z.yaw - o.k.yaw))) * 57.3); if (m.vor) ruck.push(Math.abs(Math.hypot(z.x - m.vor.x, z.z - m.vor.z) * 60 - Math.hypot(o.k.vx, o.k.vz))); if (Math.hypot(m.k.x - o.k.x, m.k.z - o.k.z) < 12) naehe++; } m.vor = z; }); }
  return { f50: q(fehler, .5), f90: q(fehler, .9), f99: q(fehler, .99), w90: q(winkel, .9), ruck90: q(ruck, .9), ruck99: q(ruck, .99), naehe: naehe / fehler.length, rate: meldungen / sek / 2 };
}
const zeig = e => `Platz Mitte ${e.f50.toFixed(2)}, 90 % ${e.f90.toFixed(2)}, 99 % ${e.f99.toFixed(2)} cm · Winkel 90 % ${e.w90.toFixed(1)}° · Tempo daneben 90 % ${e.ruck90.toFixed(0)} cm/s · ${e.rate.toFixed(1)} Meldungen/s`;
{ const e = lauf({ laufzeit: .045, streu: .02 }); p('Gutes WLAN (45 bis 65 ms)', e.f90 < 1.5 && e.f99 < 4, zeig(e)); }
{ const e = lauf({ laufzeit: .09, streu: .06 }); p('Mobilfunk (90 bis 150 ms)', e.f90 < 4 && e.f99 < 9, zeig(e)); }
{ const e = lauf({ laufzeit: .18, streu: .12 }); p('Schlechtes Netz (180 bis 300 ms)', e.f90 < 11, zeig(e)); }
{ const e = lauf({ laufzeit: .06, streu: .03, verlust: .15 }); p('15 % der Meldungen gehen verloren', e.f90 < 4, zeig(e)); }
{ const e = lauf({ laufzeit: .06, streu: .03, luecke: .9 }); p('Alle 10 s hängt die Leitung 0,9 s', e.f50 < 1.2, zeig(e)); }
{ const e = lauf({ laufzeit: .05, streu: .03, stoss: true }); p('Mit Rempeln', e.f90 < 3, zeig(e) + ` · ${(e.naehe * 100).toFixed(0)} % dicht beieinander`); }
{ const e = lauf({ laufzeit: .05, streu: .03 }); p('Höchstens 10 Meldungen je Sekunde', e.rate <= 10.01, e.rate.toFixed(1)); }
{ const g = new Gegner(Phys.deriveParams({}), () => {}); g.setze(0, 0, 0); const z = packe(Phys.createCar(5, 5, 1), { throttle: 1 }, 0); p('Kaputte Meldungen werden verworfen', !g.empfange(null, 1, 1) && !g.empfange([1, 2], 1, 1) && !g.empfange(z.map(() => 'x'), 1, 1) && !g.empfange([...z.slice(1), NaN], 1, 1) && g.empfange(z, 1, 1) && !g.empfange(z, .9, 1)); g.zeichne(2); p('Ohne Meldung gilt er nach 1,6 s als weg', !g.da); }
console.log(`${gut} von ${gut + schlecht} Prüfungen bestanden`); process.exit(schlecht ? 1 : 0);
