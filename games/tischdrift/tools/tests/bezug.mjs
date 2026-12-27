// Prüft Medaillenzeiten, Vorfahrer und den Bonus fürs knappe Vorbeidriften. Aufruf: node games/tischdrift/tools/tests/bezug.mjs
import { EINGEBAUT } from '../../shared/strecken/eingebaut.js';
import { normiere } from '../../shared/karte.js';
import { rechne } from '../../werkstatt/fotofahrt.js';
import { ausduennen } from '../../shared/tore.js';
import * as F from '../../shared/foto.js';
import * as B from '../../shared/bezug.js';
import { Naehe, zu } from '../../shared/naehe.js';
import { DriftPunkte } from '../../shared/driftpunkte.js';
import * as Phys from '../../shared/physics.js';
let gut = 0, alle = 0; const p = (n, ok, t = '') => { alle++; gut += !!ok; console.log(ok ? '  ok  ' : 'FEHLER', n, t); }, uhr = f => { const t = performance.now(), r = f(); return [r, performance.now() - t]; };
for (const e of EINGEBAUT) {
  const k = normiere(e.karte), w = rechne(k); const [b, ms] = uhr(() => B.bezugszeit(k, w, k.name)); p(`${k.name}: Bezugszeit`, b > 6 * k.runden && b < 12 * k.runden, `${b} s in ${ms.toFixed(0)} ms`); p('gleiches Ergebnis noch einmal', B.bezugszeit(k, w, k.name + '2') === b);
  const v = B.vorfahrer(k, w, 2); p('Vorfahrer driftet sauber durch', v?.sauber && v.quer > .25, v && `${v.zeit.toFixed(1)} s, ${(v.quer * 100).toFixed(0)} % quer`);
  // So viele Punkte je Sekunde sind im Drift-Modus machbar
  const D = new DriftPunkte(1e9), N = new Naehe(w.zu.map(pts => ({ type: 'poly', pts })), []); let nah = 0, zeit = 0; B.fahre(w, w.kurve, k.weite, { mut: 17, drift: true, runden: 3, stats: { drift: 8, power: 6, grip: 4 }, je: c => { zeit += Phys.DT; if (c.hit > .05) N.leer(); const n = N.takt(c, c.drifting, Phys.DT); if (n) { D.knapp(n); nah++; } D.takt(c, c.hit, false, Phys.DT); } }); D.sichere(); p('Punkte je Sekunde im Drift-Modus', D.summe / zeit > 40, `${(D.summe / zeit).toFixed(0)}, knapp vorbei ${nah}`);
  for (const rund of [true, false]) { const o = normiere({ ...e.karte, frei: true, rund, runden: 1, linie: ausduennen(w.kurve.p.map(q => [q.x, q.z]), rund).map(q => F.toImage(w.cal, q[0], 0, q[1])) }), wo = rechne(o), z = B.bezugszeit(o, wo, k.name + rund); p(`frei, ${rund ? 'rund' : 'Start bis Ziel'}: ${wo.frei.tore.length} Tore`, z > 4 && z < 14, z + ' s'); }
}
{ const k = { drift: 0 }, s = B.stufen(k, 20); p('Stufen', s.map(q => q.zeit).join() === '20,22,25,30'); p('Medaille', B.medaille(s, 21).hat.id === 'gold' && B.medaille(s, 21).fehlt.id === 'meister' && B.medaille(s, 19).hat.id === 'meister' && !B.medaille(s, 19).fehlt && !B.medaille(s, 40).hat && B.medaille(s, 0).fehlt.id === 'bronze'); p('Stufen im Drift-Modus', B.stufen({ drift: 3000 }, 0).every((q, i, a) => !i || q.zeit > a[i - 1].zeit)); }
{ const kreis = { type: 'circle', x: 0, z: 0, r: 3 }, N = new Naehe([kreis], []); const vorbei = (z, quer) => { let r = null; for (let x = -20; x < 20; x += .3) { const e = N.takt({ x, z, yaw: 0 }, quer, 1 / 120); r ??= e; } N.t += 9; return r; }; p('Knapp vorbei gibt Bonus', vorbei(5.5, true)?.art === 'ding'); p('Weit weg nicht', !vorbei(9, true)); p('Ohne Drift nicht', !vorbei(5.5, false)); p('Abstand zu Formen', Math.abs(zu({ type: 'box', x: 0, z: 0, hx: 2, hz: 1, yaw: Math.PI / 2 }, 3, 0) - 2) < 1e-6 && Math.abs(zu({ type: 'poly', pts: [[0, 0], [2, 0], [2, 2], [0, 2]], x: 1, z: 1 }, 4, 1) - 2) < 1e-6);
  const d = new DriftPunkte(1e6), q = { slip: .6, drifting: true, vx: 40, vz: 0 }; d.knapp({ art: 'ding', abstand: 0 }); p('Ohne Kette kein Bonus', d.offen === 0); for (let i = 0; i < 60; i++) d.takt(q, 0, false, 1 / 120); const vor = d.offen; d.knapp({ art: 'ding', abstand: .2 }); p('Bonus kommt auf die offenen Punkte', d.offen > vor + 200 && d.nah.text === 'Haarscharf', Math.round(d.offen - vor)); d.verliere(); p('und ist beim Anstoßen weg', d.offen === 0 && !d.nah); }
console.log(`${gut} von ${alle} Prüfungen bestanden`); process.exit(gut < alle ? 1 : 0);
