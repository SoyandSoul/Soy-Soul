// Lassen sich die Strecken nur mit „ganz links, ganz rechts, loslassen“ gut fahren? Vergleicht den Rechenfahrer mit feinem Lenken und mit Pfeilen.
// Die Pfeile ändern sich höchstens alle 90 ms, so schnell tippt ein Daumen. Aufruf: node games/tischdrift/tools/tests/pfeile.mjs
import { EINGEBAUT } from '../../shared/strecken/eingebaut.js';
import { normiere } from '../../shared/karte.js';
import { rechne } from '../../werkstatt/fotofahrt.js';
import * as B from '../../shared/bezug.js';
let gut = 0, alle = 0; const p = (n, ok, t = '') => { alle++; gut += !!ok; console.log(ok ? '  ok  ' : 'FEHLER', n, t); };
const pfeile = (vollgas = false) => { let an = 0, bis = 0; return (c, ein, t) => { if (t >= bis) { const s = ein.steer, n = Math.abs(s) > (an ? .16 : .3) ? Math.sign(s) : 0; if (n !== an) { an = n; bis = t + .09 * .62; } } ein.steer = an; if (vollgas && ein.throttle) ein.throttle = 1; }; };
for (const e of EINGEBAUT) {
  const k = normiere(e.karte), w = rechne(k), best = (o, regel) => { let b = null; for (const mut of [12, 14, 16, 18, 21]) { const r = B.fahre(w, w.kurve, k.weite, { ...o, mut, runden: 2, regel: regel?.() }); if (r?.sauber && (!b || (o.drift ? r.quer > b.quer : r.zeit < b.zeit))) b = r; } return b; };
  const a = best({}), b = best({}, pfeile); p(`${k.name}: Rennen mit Pfeilen`, b && b.zeit < a.zeit * 1.12, `${a?.zeit.toFixed(1)} s fein, ${b?.zeit.toFixed(1)} s mit Pfeilen`);
  const c = best({ drift: true }), d = best({ drift: true }, () => pfeile(true)); p(`${k.name}: Drift mit Pfeilen`, d && d.quer > (c?.quer || 0) * .7, `quer ${((c?.quer || 0) * 100).toFixed(0)} % fein, ${((d?.quer || 0) * 100).toFixed(0)} % mit Pfeilen`);
}
console.log(`${gut} von ${alle} Prüfungen bestanden`); process.exit(gut < alle ? 1 : 0);
