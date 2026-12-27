// Vergleichszeit für Medaillen und ein Vorfahrer für Tandem: Ein gerechneter Fahrer mit Reaktionszeit fährt die Strecke mit einem Standardauto ab.
// Reines Rechnen, auf jedem Gerät gleich. Gegenstände, die der Spieler aufgestellt hat (Rampen und so weiter), kennt er nicht.
import * as Phys from './physics.js?v=0.12';
import * as S from './strecke.js?v=0.12';
import { neuerTorLauf, verfolgeTore } from './tore.js?v=0.12';
const { hypot, abs, max, min, sqrt, atan2, sin, cos, round } = Math, dreh = w => atan2(sin(w), cos(w));
export const MEDAILLEN = [{ id: 'meister', name: 'Meister', mal: 1 }, { id: 'gold', name: 'Gold', mal: 1.1 }, { id: 'silber', name: 'Silber', mal: 1.25 }, { id: 'bronze', name: 'Bronze', mal: 1.5 }];
const DRIFT = { meister: 210, gold: 160, silber: 110, bronze: 65 }; // Punkte je Sekunde im Drift-Modus

/** Linie, der gefolgt wird. Freie Strecken bekommen eine: von Tor zu Tor um die Gegenstände herum */
export function ideallinie(welt) {
  if (!welt.frei) return welt.kurve; const T = welt.frei.tore, n = T.length, pts = []; let R = null; for (let i = 0; i < (welt.frei.rund ? n : n - 1); i++) { const a = T[i], b = T[(i + 1) % n], A = [a.x, a.z], B = [b.x, b.z]; pts.push(A); if (!welt.zu.length) continue; R ??= new S.Raster(welt.zu, welt.flaeche); const w = R.weg(A, B, 3.4); if (w?.length > 2) { let s = 0; for (let j = 1; j < w.length - 1; j++) { s += hypot(w[j][0] - w[j - 1][0], w[j][1] - w[j - 1][1]); if (s > 11 && hypot(B[0] - w[j][0], B[1] - w[j][1]) > 8) { pts.push(w[j]); s = 0; } } } }
  if (!welt.frei.rund) pts.push([T[n - 1].x, T[n - 1].z]); return S.kurve(pts, welt.frei.rund);
}
/** Fährt die Strecke. → { zeit, spur, sauber } oder null. mut: Kurventempo, sicht: Vorausblick, drift: mit Handbremse quer, je und regel: Zugriff auf jeden Schritt für Tests */
export function fahre(welt, K, weite, { mut = 15, sicht = 1, drift = false, runden = 1, frist = 240, stats = {}, art = drift ? 'drift' : 'rennen', je, regel } = {}) {
  // Gerechnet wird in der Zeit der Fahrphysik (tempo 1), Zeiten und Spur gehen am Ende in echte Sekunden
  const p = { ...Phys.deriveParams(stats, false, art), tempo: 1 }, W = Phys.TEMPO[art] || 1, REAKTION = .16 * W, n = K.p.length, hind = welt.dinge.filter(o => o.d.art === 'fest' && o.fuss).map(o => ({ type: 'poly', pts: o.fuss, h: o.h })), F = welt.frei, g0 = K.p[K.rund ? n - 14 : 0], v0 = K.rund && !F ? 0 : F ? 9 : 5, c = Phys.createCar(g0.x - (K.rund && !F ? 0 : g0.tx * v0), g0.z - (K.rund && !F ? 0 : g0.tz * v0), atan2(-g0.tz, g0.tx)), at = i => K.rund ? K.p[((round(i) % n) + n) % n] : K.p[max(0, min(n - 1, round(i)))];
  if (F) { const t = F.tore[0]; Object.assign(c, Phys.createCar(t.x - t.tx * 9, t.z - t.tz * 9, t.a)); } const L = S.neuerLauf(K), T = F && neuerTorLauf(); if (K.rund && !F) { L.i = n - 14; L.weg = -14; } let t = 0, naechste = 0, inp = { throttle: 1, brake: 0, steer: 0, handbrake: 0 }, post = [], spur = [], stoss = 0, neben = 0, quer = 0;
  while (t < frist) {
    if (t >= naechste) {
      naechste = t + .066; const v = hypot(c.vx, c.vz) || 1, V = REAKTION + .03, px = c.x + c.vx * V, pz = c.z + c.vz * V, s0 = L.i + v * V, z = at(s0 + 7 + v * .2 * sicht), phi = atan2(-(z.z - pz), z.x - px), e = dreh(phi - (v > 12 ? atan2(-c.vz, c.vx) + c.path * V : c.yaw + c.yawRate * V)); let kr = 0, kn = 0; for (let d = 2; d < 8 + v * .45; d++) kr = max(kr, abs(at(s0 + d).k)); for (let d = 3; d < 8 + v * .12; d++) kn += at(s0 + d).k; kn = abs(kn / (5 + v * .12));
      const hand = drift && v > 24 && (inp.handbrake ? kn > .02 || abs(e) > .25 : kn > .035 && abs(e) > .1) ? 1 : 0, ziel = mut * sqrt(1 / (kr + .012)); post.push([t + REAKTION, { throttle: v < ziel ? 1 : 0, brake: v > ziel * 1.3 ? 1 : 0, handbrake: hand, phi }]);
    }
    while (post.length && post[0][0] <= t) inp = post.shift()[1]; const v = hypot(c.vx, c.vz), f = v > 12 && c.speed > -2 ? atan2(-c.vz, c.vx) : c.yaw, steer = max(-1, min(1, (dreh((inp.phi ?? f) - f) - .07 * (c.path || 0)) / .62));
    if (t / W * 20 >= spur.length) spur.push([+c.x.toFixed(2), +c.z.toFixed(2), +c.yaw.toFixed(3), 0]); const ein = { throttle: inp.throttle, brake: inp.brake, handbrake: inp.handbrake, steer }; regel?.(c, ein, t); Phys.step(c, ein, p, Phys.DT, Phys.SURFACES.holz); Phys.collide(c, hind, p); S.verfolge(L, K, c.x, c.z, Phys.DT, weite, T ? 99 : runden, c.vx, c.vz); t += Phys.DT; if (c.hit > .2) stoss++; if (c.drifting) quer++; je?.(c);
    if (!S.inPoly(welt.flaeche, c.x, c.z)) { t += 1.1 * W; const q = K.p[L.i]; Phys.resetCar(c, q.x, q.z, atan2(-q.tz, q.tx)); neben++; post = []; if (neben > 6) return null; } if (L.ab > 3) return null;
    if (T ? verfolgeTore(T, F, c.x, c.z, runden).fertig : L.fertig) return { zeit: t / W, spur, sauber: !neben && stoss < 3, quer: quer * Phys.DT / t };
  }
  return null;
}
const merk = new Map();
/** Zeit eines sehr guten Fahrers für diese Karte in Sekunden, im Drift-Modus die Zeiten je Punktzahl. k: Karte, w: Welt aus rechne() */
export function bezugszeit(k, w, schluessel) {
  if (k.drift) return null; if (merk.has(schluessel)) return merk.get(schluessel); const K = ideallinie(w), R = k.rund ? k.runden : 1; let best = 0, weite = k.frei ? 60 : k.weite;
  if (K) for (const mut of [12, 15, 18, 22]) for (const sicht of [.7, 1.2]) { const a = fahre(w, K, weite, { mut, sicht, runden: 1, frist: 90 }); if (!a) continue; let z = a.zeit; if (R > 1) { const b = fahre(w, K, weite, { mut, sicht, runden: 2, frist: 180 }); if (!b) continue; z = a.zeit + (b.zeit - a.zeit) * (R - 1); } if (!best || z < best) best = z; }
  if (!best) best = (w.frei || w.kurve).laenge * R / 36 + 1.5; best = Math.round(best * 100) / 100; merk.set(schluessel, best); return best;
}
/** Zielzeiten von Meister bis Bronze. → [{ id, name, zeit }] */
export const stufen = (k, bezug) => MEDAILLEN.map(m => ({ id: m.id, name: m.name, zeit: k.drift ? k.drift / DRIFT[m.id] : Math.ceil(bezug * m.mal * 10) / 10 }));
/** Beste erreichte Medaille oder null, dazu die nächste. Stufen mit `ab` sind Prozente (Tandem), sonst Zeiten */
export function medaille(st, zeit) { const i = zeit ? st.findIndex(s => s.ab ? zeit >= s.ab : zeit <= s.zeit) : -1; return { hat: i < 0 ? null : st[i], fehlt: i < 0 ? st.at(-1) : i ? st[i - 1] : null }; }
/** Vorfahrer für Tandem: ein driftfreudiges Auto, das quer fährt, wo es geht. → { spur, zeit } oder null */
export function vorfahrer(k, w, runden) { const K = ideallinie(w); let best = null; if (K) for (const [mut, drift] of [[17, true], [15, true], [13, true], [14, false], [11, false]]) { const e = fahre(w, K, k.frei ? 60 : k.weite, { mut, drift, art: 'drift', runden, frist: 200, stats: { drift: 8, power: 6, grip: 4 } }); if (e && (!best || e.sauber > best.sauber || e.sauber === best.sauber && e.quer > best.quer)) best = e; if (best?.sauber && best.quer > .25) break; } return best; }
