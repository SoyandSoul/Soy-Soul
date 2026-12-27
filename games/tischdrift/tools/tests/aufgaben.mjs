// Prüft, dass jede Übung mit der echten Fahrphysik zu schaffen ist. Aufruf: node games/tischdrift/tools/tests/aufgaben.mjs
import { AUFGABEN, Uebungslauf } from '../../shared/aufgaben.js';
import * as Phys from '../../shared/physics.js';
let gut = 0, alle = 0; const p = (n, ok, t = '') => { alle++; gut += !!ok; console.log(ok ? '  ok  ' : 'FEHLER', n, t); }, { DT } = Phys, dreh = w => Math.atan2(Math.sin(w), Math.cos(w)), v = k => Math.hypot(k.vx, k.vz);
const hin = (k, x, z) => Math.max(-1, Math.min(1, dreh(Math.atan2(-(z - k.z), x - k.x) - (v(k) > 12 ? Math.atan2(-k.vz, k.vx) : k.yaw)) / .5));
const HIND = [{ type: 'circle', x: -22, z: -10, r: 4.1 }, ...[[-30, 12], [-20, 15], [-10, 12]].map(([x, z]) => ({ type: 'circle', x, z, r: 1.15 }))];
const FAHRER = {
  fahren: (k, t, z, a) => { const r = a.ringe[z.n || 0] || [0, 0]; return { throttle: v(k) < 35 ? 1 : 0, steer: hin(k, ...r) }; },
  bremsen: (k, t, z) => { const d = 36 - k.x; return { throttle: d > 32 ? 1 : 0, brake: d < 32 && v(k) > 1 && d < 2 + v(k) ** 2 / 110 ? 1 : 0, steer: hin(k, k.x + 20, 34) }; },
  hand: (k, t) => ({ throttle: t < 1 ? 1 : .6, steer: t > 1 ? 1 : 0, handbrake: t > 1 && t < 1.35 ? 1 : 0 }),
  halten: (k, t) => ({ throttle: 1, steer: t > 1 ? .75 : 0, handbrake: t > 1 && t < 1.3 ? 1 : 0 }),
  umlegen: (k, t) => ({ throttle: t > 1.75 && t < 1.95 ? 0 : 1, steer: t < 1 ? 0 : t < 1.75 ? 1 : -1, handbrake: t > 1 && t < 1.3 || t > 1.9 && t < 2.15 ? 1 : 0 }),
  // Handbremse, dann hält die Lenkung den Abstand zum Kegel
  kreis: (k, t, z, a) => { const [x, y] = a.mitte, d = Math.hypot(k.x - x, k.z - y); return { throttle: k.drifting ? .8 : 1, steer: t < z.T ? 0 : Math.max(.15, Math.min(1, .5 + (d - 17) * .05)), handbrake: t > z.T && t < z.T + .3 ? 1 : 0 }; },
};
AUFGABEN.forEach((a, n) => {
  const versuch = extra => { const L = new Uebungslauf(n), k = Phys.createCar(...a.start), par = Phys.deriveParams({}, false, 'drift'); let t = 0; while (t < 40 && !L.jubel) { const i = { throttle: 0, brake: 0, steer: 0, handbrake: 0, ...FAHRER[a.id](k, t * par.tempo, Object.assign(L.z, extra), a) }; Phys.step(k, i, par, DT, Phys.SURFACES.holz); Phys.collide(k, HIND, par); if (Math.abs(k.x) > 90 || Math.abs(k.z) > 55) return null; L.takt(k, DT, false); t += DT; } return L.jubel ? t : null; };
  const l = a.id === 'kreis' ? [.7, .8, .9, 1, 1.1, 1.2].map(T => ({ T })) : [{}]; let t = null; for (const e of l) { t = versuch(e); if (t) break; } p(`${a.titel} ist zu schaffen`, t, t ? t.toFixed(1) + ' s' : ''); p('Text für Finger und Tasten', a.finger && a.tasten && a.finger.length < 130);
});
{ const L = new Uebungslauf(0), k = Phys.createCar(-22, 33, 0); L.takt(k, DT); p('Ring zählt', L.stand > .3); L.takt(k, DT, true); p('Sturz beginnt die Übung neu', L.stand === 0); L.stelle(99); p('Nach der letzten Übung ist Schluss', !L.aufgabe && !L.takt(k, DT)); }
console.log(`${gut} von ${alle} Prüfungen bestanden`); process.exit(gut < alle ? 1 : 0);
