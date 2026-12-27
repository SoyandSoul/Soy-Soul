// Neutrales Rallye-Coupé als Vorführwagen: zeigt Motoren im Motorraum und Anbauteile an ihren Befestigungspunkten.
// Maße in Metern, Boden y = 0, Nase nach +z, +x linke Seite. Nur Netz-Daten, kein three.js.
import { Netz, teil, ton, dreh, platte, ziffern } from './modell.js?v=0.15';
const { max, min, sqrt, abs } = Math, misch = (a, b, t) => a + (b - a) * t;
export const LACKE = {
  gelb: { lack: '#f5a81c', streifen: '#f5a81c', unten: '#f5a81c', raum: '#c47d18', rund: 1 }, orange: { lack: '#ef8a1a', streifen: '#f4f0e2', unten: '#cc3a1e', dach: '#f8f5e6', raum: '#22252a' }, trikolor: { lack: '#f4f0e2', streifen: '#2f58b8', unten: '#cf3226', raum: '#22252a' }, blau: { lack: '#1f2a63', streifen: '#e0a42a', unten: '#c5331f', raum: '#22252a' },
  creme: { lack: '#f6f0dc', streifen: '#ecb52a', unten: '#d0401f', raum: '#22252a' }, silber: { lack: '#c4c7c2', streifen: '#3f7fb5', unten: '#c4c7c2', raum: '#24262a' }, grau: { lack: '#57595b', streifen: '#7a4592', unten: '#a8312a', raum: '#22252a' }, rot: { lack: '#a81d27', streifen: '#25272b', unten: '#a81d27', raum: '#1f2125', haube: '#25272b', rund: 1 },
  weiss: { lack: '#f6f1e0', streifen: '#f0b92c', unten: '#2a2b2d', dach: '#2a2b2d', haube: '#2a2b2d', raum: '#24262a' }, gruen: { lack: '#1f5638', streifen: '#c3c7c4', unten: '#c39a4c', raum: '#173a28', haube: '#1f5638' }, sand: { lack: '#d9bd90', streifen: '#e07024', unten: '#f2f0e6', raum: '#22252a' }, nacht: { lack: '#1e304a', streifen: '#f2c12e', unten: '#c4c8cc', raum: '#22252a' },
};
/** Nullpunkt des Motorraums in Autokoordinaten: Mitte, Boden. */
export const RAUM = { p: [0, .37, 1.31], x: .62, z: .5, y: .5, dom: [.53, .42, -.16] };
const ZV = 1.28, ZH = -1.22, RB = .375, YB = .315;
const halb = z => z > 1.2 ? misch(.80, .745, (z - 1.2) / .78) : z < -1.3 ? misch(.80, .755, (-1.3 - z) / .65) : .80;
const gurt = z => z > .74 ? misch(.905, .775, (z - .74) / 1.24) : z > -1.3 ? .915 : misch(.915, .955, min(1, (-1.3 - z) / .3));
const bogen = z => { for (const a of [ZV, ZH]) { const d = abs(z - a); if (d < RB) return YB + sqrt(RB * RB - d * d); } return .235; };
const breit = z => { for (const a of [ZV, ZH]) { const d = abs(z - a); if (d < RB + .1) return .062 * min(1, (RB + .1 - d) / .07); } return 0; };

/** opt: farben (aus LACKE), haube 'auf' | 'zu' | 'ohne', nummer */
export function karosse({ farben = LACKE.trikolor, haube = 'auf', nummer = '27', ohne = [] } = {}) {
  const N = new Netz(), F = farben, G = '#2b383d', S = '#17181b', weg = new Set(ohne);
  const zs = [...new Set([-1.93, -1.8, -1.3, .74, .4, 0, -.4, 1.93, 1.8, ...[ZV, ZH].flatMap(a => [-1.28, -1.24, -1.001, -.999, -.92, -.75, -.5, -.25, 0, .25, .5, .75, .92, .999, 1.001, 1.24, 1.28].map(k => +(a + k * RB).toFixed(4)))])].filter(z => z >= -1.93 && z <= 1.93).sort((a, b) => a - b);
  const H = [0, .30, .47, .56, .64, 9], X = [-.03, .0, .018, .026, .02, -.045], C = [F.unten, F.unten, F.streifen, F.lack, F.lack];
  for (const s of [1, -1]) (s > 0 ? f => f() : f => N.gespiegelt(f))(() => { // Flanken
    const sp = zs.map(z => { const b = bogen(z), g = gurt(z), w = halb(z), k = breit(z); return H.map((h, i) => { const y = i === 5 ? g : max(b, i ? h : 0); return [w + X[i] + k * (i === 5 ? .25 : i === 4 ? .8 : 1), y, z]; }); });
    for (let i = 0; i + 1 < sp.length; i++) for (let k = 0; k < 5; k++) N.quad(sp[i + 1][k], sp[i][k], sp[i][k + 1], sp[i + 1][k + 1], C[k]);
    for (let i = 0; i + 1 < sp.length; i++) if (zs[i + 1] <= .75) { const a = sp[i][5], b = sp[i + 1][5]; N.quad(b, a, [.56, a[1] + .004, a[2]], [.56, b[1] + .004, b[2]], F.lack); } // Schulter bis unter die Kabine
    for (const a of [ZV, ZH]) { const n = 10, B = Array.from({ length: n + 1 }, (_, i) => { const w = Math.PI * i / n; return [a - Math.cos(w) * RB, YB + Math.sin(w) * RB]; }); for (let i = 0; i < n; i++) { const [z0, y0] = B[i], [z1, y1] = B[i + 1]; N.quad([.86, y0, z0], [.5, y0, z0], [.5, y1, z1], [.86, y1, z1], S); } const M = B.map(([z, y]) => [.5, y, z]); N.faecher([[.5, .2, a], ...M], S); }
    if (!weg.has('raeder')) for (const a of [ZV, ZH]) teil(N, { f: 'rad', p: [.735, .315, a], r: .315, b: .2, speichen: 6, stollen: 1, felge: '#f2ecdc' });
    if (!weg.has('mudflaps')) for (const a of [ZV, ZH]) teil(N, { f: 'quader', p: [.76, .27, a - .455], s: [.2, .25, .015], c: '#d9281f', fase: .1 });
    // Türfugen, Griff, Nummernfeld
    for (const z of [.6, -.46]) teil(N, { f: 'quader', p: [.823, .6, z], s: [.012, .56, .008], c: S, fase: 0 }); teil(N, { f: 'quader', p: [.818, .80, -.33], s: [.02, .03, .1], c: F.lack === '#f6f1e0' ? S : ton(F.lack, .7) });
    if (nummer) N.in([.834, .655, .12], [0, 90, 0], 1, () => { platte(N, [[-.17, -.19], [.17, -.19], [.18, .12], [.1, .2], [-.18, .18]], .006, '#f6f1e2'); ziffern(N, nummer, .2, s < 0); });
    if (!weg.has('mirrors')) { teil(N, { f: 'quader', p: [.86, .985, .5], s: [.15, .1, .08], c: F.dach || F.lack, fase: .2 }); teil(N, { f: 'quader', p: [.78, .945, .5], s: [.08, .03, .04], c: S }); }
    // Kabine
    const A = [.735, .905, .72], B0 = [.565, 1.355, .14], C0 = [.565, 1.345, -.86], D = [.735, .925, -1.42], P = F.dach || F.lack, ab = (a, b, t) => a.map((v, i) => misch(v, b[i], t)), aus = p => [p[0] + .006, p[1] + .003, p[2]]; N.quad(A, D, C0, B0, P);
    const o = z => { const t = (z - .14) / (-.86 - .14); return ab(B0, C0, t); }, u = z => ab(A, D, (z - .72) / (-1.42 - .72)); for (const [a, b, c, d] of [[.56, -.38, -.36, .12], [-.45, -1.13, -.84, -.43]]) { const U = [u(a), u(b)], O = [o(c), o(d)]; N.quad(aus(ab(U[0], O[1], .1)), aus(ab(U[1], O[0], .1)), aus(ab(U[1], O[0], .88)), aus(ab(U[0], O[1], .88)), G); }
  });
  const P = F.dach || F.lack, q = (x, y, z) => [x, y, z];
  N.quad(q(-.565, 1.355, .14), q(.565, 1.355, .14), q(.565, 1.345, -.86), q(-.565, 1.345, -.86), P); if (F.streifen !== F.lack) for (const x of [-.13, .13]) N.quad(q(x - .06, 1.359, .13), q(x + .06, 1.359, .13), q(x + .06, 1.349, -.85), q(x - .06, 1.349, -.85), F.streifen);
  const scheibe = (a, b, c, d, w, col) => { N.quad(q(-a[0], a[1], a[2]), q(a[0], a[1], a[2]), q(b[0], b[1], b[2]), q(-b[0], b[1], b[2]), P); const m = (p, r, t) => p.map((v, i) => misch(v, r[i], t)), U = m(a, b, c), O = m(a, b, d); N.quad(q(-U[0] * w, U[1], U[2] + col), q(U[0] * w, U[1], U[2] + col), q(O[0] * w, O[1], O[2] + col), q(-O[0] * w, O[1], O[2] + col), G); };
  scheibe([.735, .905, .72], [.565, 1.355, .14], .07, .92, .93, .012); N.in(0, [0, 180, 0], 1, () => scheibe([.735, .925, 1.42], [.565, 1.345, .86], .1, .9, .9, .012));
  // Heck: Deckel, Rückwand, Lichter, Stoßstange
  { const y = gurt(-1.9), w = .70; N.quad(q(-.74, .925, -1.42), q(.74, .925, -1.42), q(.72, y, -1.93), q(-.72, y, -1.93), F.lack); N.quad(q(.72, y, -1.93), q(.755, .5, -1.95), q(-.755, .5, -1.95), q(-.72, y, -1.93), F.lack); for (const s of [1, -1]) { N.quad(q(s * .80, y, -1.93), q(s * .72, y, -1.93), q(s * .755, .5, -1.95), q(s * .80, .5, -1.93), F.lack); teil(N, { f: 'quader', p: [s * .56, .78, -1.945], s: [.3, .13, .03], c: '#c8251e' }); teil(N, { f: 'quader', p: [s * .74, .78, -1.94], s: [.08, .13, .04], c: '#f08a1e' }); } teil(N, { f: 'quader', p: [0, .78, -1.945], s: [.66, .15, .02], c: S }); teil(N, { f: 'quader', p: [0, .5, -1.97], s: [1.6, .13, .12], c: '#2a2c30', fase: .2 }); N.quad(q(-.76, .44, -1.94), q(-.72, .25, -1.88), q(.72, .25, -1.88), q(.76, .44, -1.94), F.unten); teil(N, { f: 'rohr', pts: [[.42, .27, -1.7], [.42, .27, -2.0]], r: .035, c: '#4a4c50' }); }
  // Bug: Kühlergrill, Leuchten, Stoßstange
  if (!weg.has('bug')) {
    const y = .775, z = 1.93; N.quad(q(-.745, .48, z + .035), q(.745, .48, z + .035), q(.71, y, z), q(-.71, y, z), F.lack); teil(N, { f: 'quader', p: [0, .655, z + .012], s: [.94, .17, .03], c: S }); for (let i = 0; i < 6; i++) teil(N, { f: 'quader', p: [0, .59 + i * .026, z + .026], s: [.92, .009, .014], c: '#3a3835', fase: 0 });
    if (F.rund) for (const s of [1, -1]) { teil(N, { f: 'lampe', p: [s * .58, .655, z + .05], r: .1, tief: .07, c: '#d8d4c6', licht: .35 }); } else for (const s of [1, -1]) teil(N, { f: 'quader', p: [s * .585, .655, z + .03], s: [.25, .16, .06], c: '#fff6df', fase: .06 });
    for (const s of [1, -1]) teil(N, { f: 'quader', p: [s * .745, .655, z - .02], s: [.07, .16, .12], c: F.rund ? F.lack : '#f08a1e' }); teil(N, { f: 'quader', p: [0, .475, z + .055], s: [1.56, .13, .14], c: F.rund ? '#c9c5b8' : '#26282c', fase: .2 }); for (const s of [1, -1]) teil(N, { f: 'quader', p: [s * .56, .475, z + .128], s: [.2, .05, .02], c: '#f28a1c' });
    N.quad(q(-.76, .41, z + .08), q(-.72, .24, z + .02), q(.72, .24, z + .02), q(.76, .41, z + .08), F.unten); for (const s of [1, -1]) N.quad(...(s > 0 ? [q(.76, .41, z + .08), q(.72, .24, z + .02), q(.77, .24, z - .1), q(.80, .41, z - .1)] : [q(-.80, .41, z - .1), q(-.77, .24, z - .1), q(-.72, .24, z + .02), q(-.76, .41, z + .08)]), F.unten);
    if (!weg.has('lampen') && !F.rund) for (const x of [-.345, -.115, .115, .345]) teil(N, { f: 'lampe', p: [x, .6, z + .16], r: .095, tief: .09, c: S, licht: .35 });
  }
  // Boden
  teil(N, { f: 'quader', p: [0, .26, 0], s: [1.36, .06, 3.7], c: S }); for (const s of [1, -1]) N.quad(...(s > 0 ? [q(.77, .235, .9), q(.66, .235, .9), q(.66, .235, -.84), q(.77, .235, -.84)] : [q(-.77, .235, -.84), q(-.66, .235, -.84), q(-.66, .235, .9), q(-.77, .235, .9)]), S);
  // Motorraum: Kotflügelkante, Wände, Spritzwand, Dome, Schlossträger
  const R = F.raum, R2 = ton(R, .72), zi = [.78, 1.0, 1.3, 1.6, 1.86], in_ = z => misch(.665, .625, (z - .78) / 1.08);
  for (const s of [1, -1]) (s > 0 ? f => f() : f => N.gespiegelt(f))(() => { const K = zs.filter(z => z >= .74); for (let i = 0; i + 1 < K.length; i++) { const [a, b] = [K[i], K[i + 1]]; N.quad([halb(b) - .045 + breit(b) * .25, gurt(b), b], [halb(a) - .045 + breit(a) * .25, gurt(a), a], [in_(a), gurt(a) + .012, a], [in_(b), gurt(b) + .012, b], F.lack); N.quad([in_(b), gurt(b) + .012, b], [in_(a), gurt(a) + .012, a], [in_(a) - .02, gurt(a) - .06, a], [in_(b) - .02, gurt(b) - .06, b], R); N.quad([in_(b) - .02, gurt(b) - .06, b], [in_(a) - .02, gurt(a) - .06, a], [in_(a) - .05, .36, a], [in_(b) - .05, .36, b], R2); }
    N.in([RAUM.dom[0], 0, RAUM.p[2] + RAUM.dom[2]], 0, 1, () => { dreh(N, [[.165, .4], [.135, .7], [.115, .755], [.09, .765]], R, 10); dreh(N, [[.07, .765], [.07, .775], [.035, .78], [.03, .8]], ton(R, 1.18), 10); }); });
  N.quad(q(-.66, .36, .775), q(.66, .36, .775), q(.665, .905, .775), q(-.665, .905, .775), R); teil(N, { f: 'quader', p: [0, .9, .745], s: [1.34, .03, .08], c: F.lack }); N.quad(q(-.7, .905, .72), q(-.7, .906, .76), q(.7, .906, .76), q(.7, .905, .72), F.lack); N.quad(q(-.62, .36, .77), q(-.6, .36, 1.88), q(.6, .36, 1.88), q(.62, .36, .77), ton(R2, .7)); N.quad(q(.6, .36, 1.87), q(-.6, .36, 1.87), q(-.62, .77, 1.87), q(.62, .77, 1.87), R2);
  N.quad(q(-.71, .776, 1.86), q(-.71, .776, 1.935), q(.71, .776, 1.935), q(.71, .776, 1.86), F.lack); if (haube !== 'zu') teil(N, { f: 'quader', p: [0, .79, 1.845], s: [1.18, .035, .055], c: '#a5a5a0', fase: .15 });
  // Haube um das Scharnier an der Scheibe
  if (haube !== 'ohne') N.in([0, .926, .752], haube === 'auf' ? [-52, 0, 0] : 0, 1, () => {
    const L = 1.185, n = 4, xs = [-1, -.52, -.45, 0, .45, .52, 1], P0 = (u, v) => [u * misch(.675, .655, v), -misch(0, .135, v ** 1.15) + (abs(u) < .5 ? .022 : 0) * Math.sin(Math.PI * min(1, .15 + v * .85)), v * L], h = F.haube || F.lack;
    for (let i = 0; i < n; i++) for (let k = 0; k < 6; k++) { const v0 = i / n, v1 = (i + 1) / n, a = P0(xs[k], v0), b = P0(xs[k + 1], v0), c = P0(xs[k + 1], v1), d = P0(xs[k], v1); N.quad(d, c, b, a, F.streifen !== F.lack && (k === 2 || k === 3) && !F.rund ? h : h); const t = p => [p[0], p[1] - .024, p[2]]; N.quad(t(a), t(b), t(c), t(d), ton(R, .82)); if (k === 5) N.quad(b, c, t(c), t(b), h); if (k === 0) N.quad(d, a, t(a), t(d), h); if (i === n - 1) N.quad(c, d, t(d), t(c), h); }
    for (const x of [-.36, .36]) teil(N, { f: 'quader', p: [x, -.105, .62], s: [.05, .02, 1.0], c: ton(R, 1.05), rot: [6, x > 0 ? -7 : 7, 0] }); teil(N, { f: 'quader', p: [0, -.095, .52], s: [.7, .02, .05], c: ton(R, 1.05), rot: [6, 0, 0] });
  });
  return N;
}
