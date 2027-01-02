// Gerechneter Fahrer: fährt die Linie mit Vorausblick und Bremspunkten. Liefert den Geist „Vorfahrer“, die Medaillenzeiten und prüft, ob Strecke und Auto zusammenpassen.
import { DT, Auto } from './physik.js';
import { BELAG } from './strecke.js';
import { Aufnahme } from './geist.js';
const klemme = (v, a, b) => v < a ? a : v > b ? b : v, LISTE = Object.values(BELAG);
export class Fahrer {
  constructor(S, { mut = .8, grip = null, bremsen = 6, kuppe = 1.15 /* wie sehr er vor Kuppen vom Gas geht, 0: gar nicht */ } = {}) {
    this.S = S; this.ein = { gas: 0, bremse: 0, hand: 0, lenk: 0 }; const N = S.n, V = this.V = new Float32Array(N), MU = i => { const b = (S.liste || LISTE)[S.bel[i]]; return b.mu * (grip?.[b.g] ?? 1); };
    for (let i = 0; i < N; i++) { let kk = Math.max(1e-3, Math.abs(S.kr[i])), c = 0; for (let q = -2; q <= 3; q++) kk = Math.max(kk, Math.abs(S.kr[klemme(i + q, 0, N - 1)]) * .92); for (let q = -3; q <= 3; q++) { const j = klemme(i + q, 3, N - 4); c = Math.max(c, -(S.y[j + 3] + S.y[j - 3] - 2 * S.y[j]) / 36); } const mu = Math.min(MU(i), MU(Math.min(N - 1, i + 4))); V[i] = Math.min(60, Math.sqrt(mu * 9.81 * mut / (kk + mu * c * kuppe))); }
    for (let i = N - 2; i >= 0; i--) V[i] = Math.min(V[i], Math.sqrt(V[i + 1] ** 2 + 2 * bremsen * mut * 2 * MU(i))); this.p = {};
  }
  denke(a) {
    const S = this.S, e = this.ein, s = a.lage.s, v = Math.max(0, a.tempo), q = S.punkt(s + 5 + v * .5, 0, this.p), innen = klemme(q.k * 26, -1, 1) * (q.b - 2.1), zx = q.x + q.tz * innen, zz = q.z - q.tx * innen, w = Math.atan2(zx - a.p[0], zz - a.p[2]); let kurs = v < 3 ? a.yaw : Math.atan2(a.v[0], a.v[2]) * 1, d = w - kurs; while (d > Math.PI) d -= 6.28319; while (d < -Math.PI) d += 6.28319; e.lenk = klemme(d * 3.2, -1, 1);
    const ziel = this.V[klemme(s / 2 + v * .06 | 0, 0, S.n - 1)]; e.gas = v < ziel - .4 ? 1 : v < ziel + .6 ? .45 : .3; if (v > ziel + 1.2) e.gas = 0; e.bremse = v > ziel + 1.2 ? klemme((v - ziel) * .3, .1, 1) : 0; if (Math.abs(d) > .5 && v > 12) e.gas *= .5; return e;
  }
}
/** Fährt die Strecke mehrmals mit steigendem Mut und liefert die schnellste saubere Fahrt oder null */
export function bestfahrt(S, werte, muts = [.55, .65, .75, .85, .92]) {
  let best = null; for (const mut of muts) { for (const h of S.hindernisse) h.um = false; const P = { ...werte }, a = new Auto(S, P), f = new Fahrer(S, { mut, grip: P.grip }), r = new Aufnahme(), tore = []; a.setze(S.start - 3); let t = 0, ok = true; while (a.lage.s < S.ziel) { r.takt(t, a); a.takt(f.denke(a)); t += DT; if (tore.length < S.tore.length && a.lage.s >= S.tore[tore.length]) tore.push(Math.round(t * 1000)); if (t > Math.max(420, S.laenge / 9) || a.kopfZeit > 1 || a.treffer.some(q => q.wucht > .6)) { ok = false; break; } } if (ok && (!best || t < best.t)) { r.takt(t + .1, a); best = { t, ms: Math.round(t * 1000), tore, geist: r.text(), mut }; } } for (const h of S.hindernisse) h.um = false; if (best) delete best.t; return best;
}
