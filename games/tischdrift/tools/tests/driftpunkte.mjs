// Prüft die Punkte im Drift-Modus. Aufruf: node games/tischdrift/tools/tests/driftpunkte.mjs
import { DriftPunkte, ZIELE, zahl } from '../../shared/driftpunkte.js';
let gut = 0, alle = 0; const p = (n, ok, t = '') => { alle++; gut += !!ok; console.log(ok ? '  ok  ' : 'FEHLER', n, t); }, DT = 1 / 120;
const drift = (grad = 35, v = 45, mehr) => ({ slip: grad / 57.3, vx: v, vz: 0, drifting: true, air: false, ...mehr }), glatt = { slip: 0, vx: 50, vz: 0, drifting: false, air: false };
const fahre = (d, k, s, stoss = 0, raus = false) => { let f = false; for (let t = 0; t < s && !f; t += DT) f = d.takt(k, stoss, raus, DT); return f; };
let d = new DriftPunkte(5000); fahre(d, glatt, 3); p('geradeaus gibt nichts', d.stand === 0 && !d.meldung);
fahre(d, drift(), 1); const eine = d.offen; p('eine Sekunde Drift', eine > 180 && eine < 400 && d.summe === 0, Math.round(eine)); fahre(d, glatt, .5); p('kurze Pause hält die Kette', d.offen === eine); fahre(d, drift(-35), 1); p('Umlegen zählt weiter, der Faktor steigt', d.mal === 2 && d.offen > 2.2 * eine, `×${d.mal}, ${Math.round(d.offen)}`);
const offen = Math.floor(d.offen); fahre(d, glatt, .9); p('danach sind die Punkte sicher', d.summe === offen && d.offen === 0 && d.meldung.gut && d.meldung.p === offen);
fahre(d, drift(), 1); fahre(d, drift(), DT, .5); p('ein Stoß kostet nur die offenen', d.summe === offen && d.offen === 0 && d.meldung.gut === false); fahre(d, drift(), 1); fahre(d, drift(), DT, 0, true); p('neben der Strecke auch', d.summe === offen && d.offen === 0);
fahre(d, drift(), 1); const vor = d.offen; fahre(d, drift(35, 45, { air: true }), 1.5); p('in der Luft steht die Kette still', d.offen === vor); d.verliere(); fahre(d, drift(150), 1); p('Dreher zählen nicht', d.offen === 0); fahre(d, drift(35, 8), 1); p('Kriechen zählt nicht', d.offen === 0);
const je = (g, v) => { const q = new DriftPunkte(1e9); fahre(q, drift(g, v), .6); return q.offen; }; p('mehr Winkel und mehr Tempo geben mehr', je(40, 45) > je(25, 45) && je(35, 55) > je(35, 35));
for (const z of ZIELE) { const q = new DriftPunkte(z); let t = 0; while (!q.takt(drift(), 0, false, DT)) t += DT; p(`Ziel ${zahl(z)} im Dauerdrift`, q.stand === z && t > 4 && t < 30, t.toFixed(1) + ' s'); p('danach bleibt der Stand stehen', q.takt(drift(), 1, true, DT) === true && q.stand === z); }
p('Zahlen mit Punkt', zahl(999) === '999' && zahl(5000) === '5.000' && zahl(1234567) === '1.234.567'); console.log(`${gut} von ${alle} Prüfungen bestanden`); process.exit(gut < alle ? 1 : 0);
