// Das sichtbare Auto: Karosserie aus Flächenrastern (dadurch verbeulbar), abfallende Teile, Räder, Innenraum mit Armen und Beifahrer.
// Maße in Metern, Achsen wie in physik.js: x links, y hoch (0 = Straße), z vorn.
import * as THREE from '../lib/three.module.min.js';
import { U, autoMat } from './bild.js';
import { LACKE, normiere } from './teile.js';
const klemme = (v, a, b) => v < a ? a : v > b ? b : v, misch = (a, b, t) => a + (b - a) * t, weich = (a, b, v) => { const t = klemme((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const HOEHE = .376; // Schwerpunkt über der Straße im Stand
const ZV = 1.27, ZH = -1.23, R = .32, BOGEN = .415;

/** Formensammler mit Material je Ecke: Art, u, v */
class Blech {
  constructor() { this.p = []; this.m = []; this.i = []; }
  ecke(p, a, u = 0, v = 0) { this.p.push(p[0], p[1], p[2]); this.m.push(a, u, v); return this.p.length / 3 - 1; }
  /** Raster nu×nv. f(u, v) → [x, y, z], um: Drehsinn umkehren */
  feld(nu, nv, art, f, um = false) { const b = this.p.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) this.ecke(f(i / nu, j / nv), art, i / nu, j / nv); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i, c = a + 1, d = a + nu + 1, e = d + 1; um ? this.i.push(a, d, c, c, d, e) : this.i.push(a, c, d, c, e, d); } return this; }
  /** Linke Seite bauen, rechte spiegeln */
  paar(nu, nv, art, f, um = false) { this.feld(nu, nv, art, f, um); return this.feld(nu, nv, art, (u, v) => { const p = f(u, v); return [-p[0], p[1], p[2]]; }, !um); }
  quader(x, y, z, a, b, c, art, rx = 0, ry = 0, rz = 0) { const M = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1)), q = new THREE.Vector3(), s = (o, e1, e2) => this.feld(1, 1, art, (u, v) => { q.set(...o).addScaledVector(e1, u - .5).addScaledVector(e2, v - .5).applyMatrix4(M); return [q.x, q.y, q.z]; }), X = new THREE.Vector3(a, 0, 0), Y = new THREE.Vector3(0, b, 0), Z = new THREE.Vector3(0, 0, c), n = v => v.clone().negate(); s([0, 0, c / 2], X, Y); s([0, 0, -c / 2], n(X), Y); s([a / 2, 0, 0], n(Z), Y); s([-a / 2, 0, 0], Z, Y); s([0, b / 2, 0], X, n(Z)); return s([0, -b / 2, 0], X, Z); }
  rohr(a, b, r1, r2, n, art, deckel = art) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A).normalize(), u = (Math.abs(d.y) < .9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).cross(d).normalize(), w = d.clone().cross(u), P = (o, r, t) => { const k = o.clone().addScaledVector(u, Math.cos(t) * r).addScaledVector(w, Math.sin(t) * r); return [k.x, k.y, k.z]; }; this.feld(n, 1, art, (s, v) => P(v ? B : A, v ? r2 : r1, s * 6.28319)); if (deckel !== null) { this.feld(n, 1, deckel, (s, v) => P(B, r2 * (1 - v), s * 6.28319)); this.feld(n, 1, art, (s, v) => P(A, r1 * v, s * 6.28319)); } return this; }
  geo() { const g = new THREE.BufferGeometry(), p = new Float32Array(this.p); for (let i = 1; i < p.length; i += 3) p[i] -= HOEHE; g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aO', new THREE.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('aM', new THREE.BufferAttribute(new Float32Array(this.m), 3)); g.setIndex(this.i); g.computeBoundingSphere(); return g; }
}

// ---------- Linien der Karosserie ----------
const breite = z => .835 - .085 * weich(1.35, 2.02, z) - .05 * weich(-1.45, -1.93, z), gurt = z => z > .72 ? misch(.915, .755, weich(.72, 1.96, z) * .85 + .15 * (z - .72) / 1.24) : misch(.925, .915, weich(-1.9, .7, z));
const back = z => Math.max(1 - weich(.40, .58, Math.abs(z - ZV)), 1 - weich(.42, .62, Math.abs(z - ZH))); // Verbreiterung über den Rädern
const unten = z => { let y = .245 + .05 * weich(1.6, 2.0, z) + .06 * weich(-1.55, -1.93, z); for (const c of [ZV, ZH]) { const d = z - c; if (Math.abs(d) < BOGEN) y = Math.max(y, R + Math.sqrt(BOGEN * BOGEN - d * d)); } return y; };
const seite = (z, y) => { const b = breite(z), g = gurt(z), t = (y - .25) / (g - .25); return b - .045 * weich(.42, .22, y) - .055 * weich(.62, 1, t) + back(z) * .085 * (1 - weich(.66, .90, y)); };
const NASE = 2.0, HECK = -1.93, SPALTEN = (() => { const s = new Set([HECK, NASE, .72]); for (let z = HECK; z < NASE; z += .125) s.add(+z.toFixed(3)); for (const c of [ZV, ZH]) for (let k = 0; k <= 14; k++) s.add(+(c - BOGEN * Math.cos(k / 14 * Math.PI)).toFixed(4)); const a = [...s].sort((x, y) => x - y), o = [a[0]]; for (const z of a) if (z - o[o.length - 1] > .02) o.push(z); return o; })();

function rumpf(sp) {
  const B = new Blech(), n = SPALTEN.length - 1, Z = u => SPALTEN[Math.round(u * n)];
  B.paar(n, 7, 0, (u, v) => { const z = Z(u), a = unten(z), y = misch(a, gurt(z), v); return [seite(z, y), y, z]; }, true); // Seiten
  for (const c of [ZV, ZH]) B.paar(16, 1, 6, (u, v) => { const a = u * Math.PI, z = c - Math.cos(a) * BOGEN, y = R + Math.sin(a) * BOGEN; return [seite(z, y) - v * .42, y, z]; }); // Radhäuser
  for (const c of [ZV, ZH]) for (const um of [true, false]) B.paar(1, 1, 6, (u, v) => [.50, misch(.27, .86, v), c + (u - .5) * 2 * (BOGEN + .02)], um); // Innenwand, damit man nicht hindurchsieht
  for (const c of [ZV, ZH]) B.paar(16, 1, 6, (u, v) => { const a = u * Math.PI, z = c - Math.cos(a) * BOGEN, y = R + Math.sin(a) * BOGEN; return [seite(z, y) - v * .42, y, z]; }, true);
  B.feld(10, 6, 10, (u, v) => { const y = misch(unten(NASE), gurt(NASE), v), x = (u - .5) * 2 * seite(NASE, y), w = 1 - Math.abs(u - .5) * 2; return [x, y, NASE + .045 * weich(0, .35, w) - .03 * v]; }); // Bug
  B.feld(10, 6, 11, (u, v) => { const y = misch(unten(HECK), gurt(HECK), v), x = (.5 - u) * 2 * seite(HECK, y); return [x, y, HECK - .02 * weich(0, .3, 1 - Math.abs(u - .5) * 2)]; });
  // Kabine: Fuß auf der Gürtellinie, Dach schmaler
  const DV = .10, DH = -.98, SV = .70, SH = -1.60, dy = x => 1.352 - .035 * (x / .58) ** 2, fuss = z => seite(z, gurt(z));
  B.paar(16, 5, 8, (u, v) => { const zu = misch(misch(SV, SH, u), misch(DV, DH, u), v), g = gurt(misch(SV, SH, u)) - .004; return [misch(fuss(misch(SV, SH, u)) - .025, .575, Math.pow(v, 1.12)), misch(g, dy(.575), v), zu]; });
  B.feld(10, 6, 9, (u, v) => { const x0 = (u - .5) * 2, z = misch(SV + .055 * (1 - x0 * x0), DV + .03 * (1 - x0 * x0), v), x = x0 * misch(fuss(SV) - .025, .575, Math.pow(v, 1.12)); return [x, misch(gurt(SV) + .012 * (1 - x0 * x0), dy(x), v), z]; }); // Frontscheibe
  B.feld(10, 6, 9, (u, v) => { const x0 = (.5 - u) * 2, x = x0 * misch(fuss(SH) - .025, .575, Math.pow(v, 1.12)); return [x, misch(gurt(SH), dy(x), v), misch(SH, DH, v)]; }); // Heckscheibe
  B.feld(10, 9, 0, (u, v) => { const x = (u - .5) * 1.15; return [x, dy(x), misch(DV + .03 * (1 - (x / .575) ** 2), DH, v)]; }); // Dach
  B.feld(10, 4, 0, (u, v) => { const z = misch(SH, HECK, v), x = (u - .5) * 2 * fuss(z); return [x, gurt(z) + .01 * (1 - v), z]; }); // Heckdeckel
  B.paar(12, 1, 0, (u, v) => { const z = misch(SV, SH, u), f = fuss(z); return [misch(f, f - .03, v), gurt(z) + .001, z]; });
  // Motorraum unter der Haube, Unterboden
  B.feld(6, 6, 6, (u, v) => { const z = misch(.74, 1.93, v), x = (u - .5) * 2 * (fuss(z) - .05); return [x, gurt(z) - .15, z]; }, true); B.quader(.12, .68, 1.24, .52, .16, .5, 5).quader(-.34, .66, 1.3, .24, .2, .28, 14).quader(.42, .63, 1.45, .2, .16, .26, 2); B.quader(0, .27, 0, 1.36, .08, 3.6, 6);
  B.paar(1, 1, 0, (u, v) => { const z = misch(.70, .78, u); return [fuss(z) - v * .05, gurt(z), z]; });
  // Kleinteile: Dachlufthutze, Regenrinnen, Türgriffe, Auspuff, Schmutzfänger, Überrollbügel hinter den Scheiben
  B.quader(0, 1.40, -.12, .30, .085, .30, 0).quader(0, 1.402, .035, .25, .055, .012, 6); B.rohr([.46, .30, -1.75], [.46, .30, -2.02], .045, .045, 8, 5, 6); B.paar(1, 1, 2, (u, v) => { const z = misch(.60, -.52 - .28, u); return [seite(z, .29) + .012, misch(.235, .315, v), z]; }, true);
  for (const s of [1, -1]) { B.quader(s * .80, .22, ZV - .47, .20, .22, .02, 14).quader(s * .80, .22, ZH - .47, .20, .24, .02, 14); }
  if (sp.lampen === 2) { B.quader(0, 1.43, .02, .98, .035, .05, 2); for (const x of [-.39, -.13, .13, .39]) { B.rohr([x, 1.50, -.02], [x, 1.50, .06], .075, .085, 10, 2, 3); } }
  return B;
}
const haube = () => new Blech().feld(12, 11, 0, (u, v) => { const z = misch(.70, 1.985, v), f = seite(z, gurt(z)), x = (u - .5) * 2 * f, k = 1 - Math.pow(Math.abs(u - .5) * 2, 3); return [x, gurt(z) + .022 * k * Math.sin(Math.min(1, v * 1.15) * 3.14) + .002, z]; }, true).quader(.0, .925, 1.05, .34, .04, .28, 0, -.1).quader(0, .925, 1.196, .28, .026, .012, 6, -.1);
const stossV = lampen => { const B = new Blech(); B.feld(12, 2, 2, (u, v) => { const x = (u - .5) * 2, w = 1 - Math.abs(x); return [x * .80, misch(.33, .50, v), NASE - .16 + .25 * weich(0, .22, w)]; }).feld(12, 1, 2, (u, v) => { const x = (u - .5) * 2, w = 1 - Math.abs(x); return [x * .80, .50, NASE - .16 + .25 * weich(0, .22, w) - v * .12]; }).feld(12, 1, 0, (u, v) => { const x = (u - .5) * 2, w = 1 - Math.abs(x); return [x * .78, misch(.23, .33, v), NASE - .16 + .23 * weich(0, .22, w)]; }); for (const s of [1, -1]) { B.quader(s * .60, .645, NASE + .02, .24, .15, .05, 3).quader(s * .775, .645, NASE - .03, .09, .14, .1, 7).quader(s * .50, .415, NASE + .09, .16, .07, .03, 7); } if (lampen === 1) for (const [x, r] of [[-.36, .095], [-.125, .105], [.125, .105], [.36, .095]]) { B.rohr([x, .565, NASE + .03], [x, .565, NASE + .15], r * .8, r, 12, 2, 3); B.quader(x, .46, NASE + .08, .03, .12, .03, 5); } return B; };
const stossH = () => { const B = new Blech(); B.feld(12, 2, 2, (u, v) => { const x = (.5 - u) * 2, w = 1 - Math.abs(x); return [x * .80, misch(.36, .53, v), HECK + .15 - .21 * weich(0, .22, w)]; }).feld(12, 1, 2, (u, v) => { const x = (.5 - u) * 2, w = 1 - Math.abs(x); return [x * .80, .53, HECK + .15 - .21 * weich(0, .22, w) + v * .12]; }); return B; };
const fluegel = a => a === 1 ? new Blech().feld(8, 2, 0, (u, v) => { const x = (.5 - u) * 1.30; return [x, .925 + .085 * v + .0, HECK + .17 - .20 * v]; }, true).feld(8, 2, 2, (u, v) => { const x = (.5 - u) * 1.30; return [x, .922 + .085 * v, HECK + .16 - .20 * v]; }) : new Blech().feld(10, 2, 0, (u, v) => [(u - .5) * 1.42, 1.215 + .06 * v, misch(-1.55, -1.93, v)], false).feld(10, 2, 2, (u, v) => [(u - .5) * 1.42, 1.195 + .06 * v, misch(-1.55, -1.93, v)], true).quader(.70, 1.17, -1.74, .025, .24, .44, 0).quader(-.70, 1.17, -1.74, .025, .24, .44, 0).quader(.40, 1.06, -1.70, .03, .30, .20, 2, -.12).quader(-.40, 1.06, -1.70, .03, .30, .20, 2, -.12);
const spiegel = s => new Blech().quader(s * .88, .985, .50, .15, .105, .08, 0, 0, s * .12).quader(s * .885, .985, .456, .125, .08, .008, 5, 0, s * .12).quader(s * .81, .95, .50, .06, .03, .04, 2);
function rad(felge) {
  const B = new Blech(), b = .105, n = 18, P = [[R - .035, -b], [R, -b * .7], [R, b * .7], [R - .035, b], [.215, b * .96]]; for (let k = 0; k < 4; k++) B.feld(n, 1, 13, (u, v) => { const [r, x] = P[k + v], a = u * 6.28319; return [x, Math.cos(a) * r, Math.sin(a) * r]; }); B.feld(n, 1, 6, (u, v) => { const a = u * 6.28319; return [-b, Math.cos(a) * (R - .035) * v, Math.sin(a) * (R - .035) * v]; }); const s = (a, r, x) => [x, Math.cos(a) * r, Math.sin(a) * r];
  B.feld(n, 1, 12, (u, v) => s(u * 6.28319, misch(.222, .19, v), misch(b * .9, .03, v))); B.feld(n, 1, 6, (u, v) => s(u * 6.28319, misch(.19, 0, v), .02)); const Z = felge === 0 ? 5 : felge === 1 ? 8 : 0, w = felge === 0 ? .30 : .13; for (let i = 0; i < Z; i++) { const a = i / Z * 6.28319; B.feld(1, 2, 12, (u, v) => { const r = misch(.03, .20, v), q = (u - .5) * 2 * misch(w * 1.9, w, v) * misch(1, .72, v); return s(a + q, r, .085 - .03 * v); }, true); } if (felge === 2) B.feld(n, 2, 12, (u, v) => s(u * 6.28319, misch(.205, .04, v), .055 + .03 * v)); B.feld(8, 1, 5, (u, v) => s(u * 6.28319, .045 * (1 - v), .092)); const g = B.geo(), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + HOEHE); return g;
}

// ---------- Innenraum ----------
function innen() {
  const B = new Blech(), G = 21, D = 22; // 21 grauer Kunststoff, 22 dunkler Stoff (Farben im Innenraum-Material)
  B.feld(10, 1, G, (u, v) => { const x = (u - .5) * 1.46, k = 1 - Math.abs(u - .5) * 2; return [x, .90 - .02 * v, misch(.71 + .05 * weich(0, .5, k), .42, v)]; }, false).feld(10, 1, G, (u, v) => [(.5 - u) * 1.46, misch(.88, .84, v), misch(.42, .40, v)], false).feld(10, 1, D, (u, v) => [(.5 - u) * 1.46, misch(.84, .62, v), misch(.40, .47, v)], false).feld(8, 1, D, (u, v) => [(.5 - u) * 1.4, misch(.62, .30, v), .5]);
  B.quader(.36, .905, .47, .40, .075, .16, G, .12).quader(.36, .89, .385, .33, .085, .012, 6, .25); // Instrumente
  for (let i = 0; i < 5; i++) B.quader(-.12 - i * .0, .812 - i * .022, .405 + i * .006, .24, .007, .01, 6); B.quader(-.44, .79, .41, .3, .012, .012, 23).quader(-.02, .70, .43, .20, .10, .03, G, -.2); for (const x of [-.08, -.03, .02]) B.rohr([x, .72, .42], [x, .725, .40], .014, .012, 6, 23); B.quader(-.44, .735, .428, .32, .07, .02, 6, -.2);
  B.quader(0, .34, -.1, .20, .16, .9, D).rohr([0, .40, .12], [0, .60, .06], .013, .011, 5, 5).rohr([0, .60, .06], [0, .65, .05], .03, .026, 7, 24).rohr([.12, .40, .02], [.13, .66, .14], .014, .014, 5, 24); // Mitteltunnel, Schalthebel, Handbremse
  for (const s of [1, -1]) { // Türen mit Zierleiste, Griff und Gurt
    B.feld(6, 1, 0, (u, v) => { const z = misch(.62, -.7, u); return [s * misch(.745, .725, v), misch(.90, .845, v), z]; }, s > 0).feld(6, 1, G, (u, v) => { const z = misch(.62, -.7, u); return [s * misch(.725, .70, v), misch(.845, .32, v), z]; }, s > 0).quader(s * .69, .70, .02, .04, .035, .34, 23).quader(s * .685, .60, .18, .035, .16, .46, D);
    B.rohr([s * .70, .30, -.42], [s * .60, 1.25, -.42], .022, .022, 6, 24).rohr([s * .60, 1.25, -.42], [s * .56, 1.27, .08], .022, .022, 6, 24).rohr([s * .56, 1.27, .08], [s * .70, .88, .62], .022, .022, 6, 24); // Käfig
    B.feld(1, 4, 0, (u, v) => { const y = misch(.905, 1.33, v), z = misch(.71, .11, v), x = misch(.79, .575, Math.pow(v, 1.12)); return [s * (x - u * .055), y, z - u * .055]; }, s < 0).feld(1, 4, 0, (u, v) => { const y = misch(.90, 1.33, v), z = misch(-.42, -.40, v), x = misch(.785, .575, Math.pow(v, 1.12)); return [s * x, y, z - u * .12]; }, s > 0).feld(4, 1, 0, (u, v) => { const z = misch(.11, -.98, u); return [s * misch(.575, .53, v), misch(1.33, 1.315, v), z]; }, s > 0);
    B.quader(s * .36, .36, -.42, .44, .12, .46, 25, .08).quader(s * .36, .74, -.68, .44, .70, .12, 25, -.18).quader(s * .36, 1.08, -.76, .30, .20, .10, 25, -.18); } // Sitze
  B.feld(6, 4, D, (u, v) => { const x = (u - .5) * 1.12; return [x, 1.325 - .02 * (x / .56) ** 2, misch(.12, -.98, v)]; }, true).feld(8, 1, D, (u, v) => { const x = (u - .5) * 1.12; return [x, misch(1.33, 1.265, v), misch(.12, .15, v)]; }, true); // Himmel, Blendstreifen
  B.quader(0, 1.225, .10, .26, .07, .025, 2, -.2).quader(0, 1.225, .085, .235, .052, .01, 26, -.2).rohr([.10, .915, .70], [.42, .935, .665], .007, .006, 4, 2).rohr([-.45, .915, .69], [-.10, .935, .67], .007, .006, 4, 2);
  // Beifahrer: Beine
  for (const x of [-.27, -.45]) B.rohr([x, .47, -.32], [x + .01, .56, .10], .085, .07, 7, 27).rohr([x + .01, .56, .10], [x + .02, .30, .38], .068, .05, 6, 27).quader(x + .02, .27, .43, .09, .08, .2, 2); for (const x of [.27, .47]) B.rohr([x, .47, -.32], [x - .005, .55, .10], .085, .07, 7, 27).rohr([x - .005, .55, .10], [x - .01, .30, .36], .068, .05, 6, 27);
  return B;
}
const lenkrad = () => { const B = new Blech(), n = 18, m = 6, r = .165; B.feld(n, m, 2, (u, v) => { const a = u * 6.28319, b = v * 6.28319, q = r + Math.cos(b) * .0155; return [Math.sin(a) * q, Math.cos(a) * q + HOEHE, Math.sin(b) * .0155]; }); for (const a of [1.571, 3.1416, 4.712]) B.quader(Math.sin(a) * .085, Math.cos(a) * .085 + HOEHE, .006, .036, .14, .012, 5, 0, 0, -a); B.rohr([0, HOEHE, .03], [0, HOEHE, -.02], .05, .042, 8, 2, 24); B.quader(0, r + HOEHE, -.004, .022, .034, .034, 24); return B.geo(); };
const hand = () => { const B = new Blech(); B.quader(0, HOEHE, 0, .062, .085, .052, 28, .1).quader(.006, .034 + HOEHE, -.03, .05, .022, .05, 28).quader(.006, .008 + HOEHE, -.034, .05, .022, .052, 28).quader(.006, -.018 + HOEHE, -.03, .05, .022, .05, 28).quader(-.02, .03 + HOEHE, .022, .022, .06, .026, 28, 0, 0, .4); return B.geo(); };
const arm = () => { const B = new Blech(); B.rohr([0, HOEHE, 0], [0, HOEHE, .55], .038, .052, 7, 27, null).rohr([0, HOEHE, -.02], [0, HOEHE, .05], .041, .044, 7, 24, null).rohr([0, HOEHE, .55], [0, HOEHE, 1], .056, .072, 7, 27, null); return B.geo(); };
const mappe = () => { const B = new Blech(); B.quader(0, HOEHE, 0, .25, .33, .012, 29).quader(0, .162 + HOEHE, -.008, .09, .03, .02, 5); B.feld(1, 1, 30, (u, v) => [(.5 - u) * .225, (v - .5) * .285 - .008 + HOEHE, -.0075]); return B.geo(); };

// ---------- Fertiges Auto ----------
let nummern = new Map(); function nummer(nr) { if (nummern.has(nr)) return nummern.get(nr); const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#f6efde'; x.beginPath(); x.roundRect(4, 4, 120, 120, 16); x.fill(); x.fillStyle = '#1b2429'; x.font = '800 84px Bricolage, "Bricolage Grotesque", system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(nr, 64, 70); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.flipY = true; nummern.set(nr, t); return t; }
const sauber = new Map(); const einmal = (k, f) => { if (!sauber.has(k)) sauber.set(k, f()); return sauber.get(k); };
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpC = new THREE.Vector3(), hoch = new THREE.Vector3(0, 1, 0);

export class Wagen {
  /** o.geist: nur durchsichtige Hülle. o.innen: mit Cockpit */
  constructor(spec, o = {}) {
    this.o = o; this.spec = normiere(spec); this.g = new THREE.Group(); this.k = new THREE.Group(); this.g.add(this.k); this.mat = autoMat({ geist: o.geist }); this.u = this.mat.uniforms; this.teile = {}; this.treffer = []; this.baue(); if (o.innen) this.cockpit();
  }
  baue() {
    const s = this.spec, m = this.mat, geist = this.o.geist; for (const k in this.teile) { this.teile[k].removeFromParent(); if (!geist) this.teile[k].geometry.dispose(); } this.raeder?.forEach(r => r.removeFromParent()); this.teile = {};
    const neu = (k, key, f) => { let g = einmal(key, () => f().geo()); if (!geist) { const q = g.clone(); q.attributes.aO = g.attributes.aO; q.attributes.aM = g.attributes.aM; g = q; } const M = new THREE.Mesh(g, m); M.quelle = key; this.k.add(M); this.teile[k] = M; };
    neu('rumpf', 'rumpf' + s.lampen, () => rumpf(s)); neu('haube', 'haube', haube); neu('stossV', 'stossV' + s.lampen, () => stossV(s.lampen)); neu('stossH', 'stossH', stossH); if (s.spoiler) neu('spoiler', 'spoiler' + s.spoiler, () => fluegel(s.spoiler)); neu('spiegelL', 'spiegelL', () => spiegel(1)); neu('spiegelR', 'spiegelR', () => spiegel(-1));
    const rg = einmal('rad' + s.felge, () => rad(s.felge)); this.raeder = [0, 1, 2, 3].map(i => { const h = new THREE.Group(), M = new THREE.Mesh(rg, m); if (i & 1) M.scale.x = -1; h.add(M); h.rad = M; h.rotation.order = 'YXZ'; h.position.set((i & 1 ? -1 : 1) * .77, R - HOEHE, i < 2 ? ZV : ZH); this.k.add(h); return h; });
    if (geist) return; this.u.uLack1.value.set(LACKE[s.f1]); this.u.uLack2.value.set(LACKE[s.f2]); this.u.uLack3.value.set(LACKE[s.f3]); this.u.uMuster.value = s.muster; this.u.uNummer.value = nummer(s.nr); for (const t of this.treffer) this._beule(t);
  }
  aendere(spec) { const alt = this.spec; this.spec = normiere(spec); const form = ['felge', 'spoiler', 'lampen'].some(k => alt[k] !== this.spec[k]); if (form) this.baue(); else { const s = this.spec; this.u.uLack1.value.set(LACKE[s.f1]); this.u.uLack2.value.set(LACKE[s.f2]); this.u.uLack3.value.set(LACKE[s.f3]); this.u.uMuster.value = s.muster; this.u.uNummer.value = nummer(s.nr); } if (this.innenU) this.innenU.uLack1.value.copy(this.u.uLack1.value); }

  // ---------- Schaden ----------
  /** t: { x, y, z, nx, ny, nz, wucht }, Punkt vom Schwerpunkt aus. → Name des abgefallenen Teils oder null */
  schlag(t) {
    if (t.wucht < .9) return null; const q = { x: +t.x.toFixed(2), y: +t.y.toFixed(2), z: +t.z.toFixed(2), nx: +t.nx.toFixed(2), ny: +t.ny.toFixed(2), nz: +t.nz.toFixed(2), w: +Math.min(t.wucht, 14).toFixed(1), s: (t.wucht * 977 | 0) % 97 }; this.treffer.push(q); if (this.treffer.length > 48) this.treffer.splice(0, this.treffer.length - 48); this._beule(q); return this._ab(q);
  }
  _beule(t) {
    const tief = Math.min(.30, .018 + t.w * .024), rad = .30 + Math.min(.55, t.w * .055), h = i => { const v = Math.sin((i + t.s) * 12.9898) * 43758.5453; return v - Math.floor(v); };
    for (const k in this.teile) { const M = this.teile[k]; if (M.ab) continue; const P = M.geometry.attributes.position, O = M.geometry.attributes.aO, p = P.array, o = O.array; let an = false; for (let i = 0; i < P.count; i++) { const j = i * 3, dx = o[j] - t.x, dy = (o[j + 1] - HOEHE - t.y) * .8, dz = o[j + 2] - t.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d > rad) continue; const f = 1 - d / rad, key = Math.round(o[j] * 40) * 7 + Math.round(o[j + 1] * 40) * 131 + Math.round(o[j + 2] * 40) * 17, r = .55 + .9 * h(key), z = tief * f * f * (3 - 2 * f) * r; let ex = p[j] + t.nx * z, ey = p[j + 1] + t.ny * z + (Math.abs(t.nz) > .5 ? (h(key + 3) - .35) * z * .7 : 0), ez = p[j + 2] + t.nz * z; const qx = ex - o[j], qy = ey - o[j + 1] + HOEHE, qz = ez - o[j + 2], l = Math.hypot(qx, qy, qz), m = .42; if (l > m) { ex = o[j] + qx * m / l; ey = o[j + 1] - HOEHE + qy * m / l; ez = o[j + 2] + qz * m / l; } p[j] = ex; p[j + 1] = ey; p[j + 2] = ez; an = true; } if (an) P.needsUpdate = true; }
    if (t.z > 1.2 && !this.teile.haube.ab) this.auf = Math.min(.42, (this.auf || 0) + t.w * .018); if (this.u.uRiss && (t.z > .9 || t.ny) && t.w > 3) this.u.uRiss.value = Math.min(1, this.u.uRiss.value + t.w * .05);
  }
  /** Lebenspunkte je Anbauteil */
  _ab(t) { this.halt ??= { stossV: 7, stossH: 7, haube: 18, spoiler: 11, spiegelL: 2.2, spiegelR: 2.2 }; const nah = { stossV: t.z > 1.5, stossH: t.z < -1.5, haube: t.z > 1.1, spoiler: t.z < -1.3, spiegelL: t.x > .6 && Math.abs(t.z - .5) < .9, spiegelR: t.x < -.6 && Math.abs(t.z - .5) < .9 }; for (const k in this.halt) if (nah[k] && this.teile[k] && !this.teile[k].ab) { this.halt[k] -= t.w; if (this.halt[k] <= 0) { this.loese(k); return k; } } return null; }
  loese(k) { const M = this.teile[k]; if (!M || M.ab) return; M.ab = true; M.visible = false; }
  heil() { this.treffer = []; this.halt = null; this.auf = 0; this.u.uRiss.value = 0; for (const k in this.teile) { const M = this.teile[k]; M.ab = false; M.visible = true; M.geometry.attributes.position.copyArray(einmal(M.quelle, () => null).attributes.position.array); M.geometry.attributes.position.needsUpdate = true; } }
  zustand() { return { treffer: this.treffer, halt: this.halt || null, ab: Object.keys(this.teile).filter(k => this.teile[k].ab) }; }
  setzeZustand(z) { this.heil(); if (!z) return; for (const t of (z.treffer || []).slice(-48)) { this.treffer.push(t); this._beule(t); } this.halt = z.halt || null; for (const k of z.ab || []) this.loese(k); }
  /** Wie kaputt ist das Blech, 0..1 */
  get blech() { let s = 0; for (const t of this.treffer) s += t.w; return Math.min(1, s / 70 + Object.values(this.teile).filter(t => t.ab).length * .07); }

  // ---------- Bewegen ----------
  /** Aus der Physik: a = Auto, zeichnet zwischen zwei Takten nicht extra, dt für Federn der Anbauteile */
  folge(a, dt = 0) {
    this.g.position.set(a.p[0], a.p[1], a.p[2]); this.g.quaternion.set(a.q[0], a.q[1], a.q[2], a.q[3]); const P = a.P; for (let i = 0; i < 4; i++) { const r = a.raeder[i], h = this.raeder[i], l = r.t ?? P.weg; h.position.y += (P.ansatz - l - h.position.y) * (dt ? Math.min(1, dt * 60) : 1); h.rotation.y = i < 2 ? a.lenk : 0; h.rad.rotation.x = r.dreh; h.rotation.z = (i & 1 ? 1 : -1) * a.schaden.federung[i] * .16; }
    if (this.auf && !this.teile.haube.ab) { const H = this.teile.haube, v = Math.hypot(a.v[0], a.v[1], a.v[2]); this.klapp = (this.klapp || 0) + (Math.min(1.1, this.auf * (.25 + v * .028) + Math.sin((this.tz = (this.tz || 0) + dt) * 31) * .02 * Math.min(1, v / 15) * this.auf * 3) - (this.klapp || 0)) * Math.min(1, dt * 9); const w = this.klapp, y0 = .915 - HOEHE, z0 = .70; H.rotation.x = -w; H.position.set(0, y0 - (y0 * Math.cos(w) + z0 * Math.sin(w)), z0 - (z0 * Math.cos(w) - y0 * Math.sin(w))); } else { this.teile.haube.rotation.x = 0; this.teile.haube.position.set(0, 0, 0); }
  }

  cockpit() {
    const C = this.innenraum = new THREE.Group(), m = innenMat(this.u); this.innenU = m.uniforms; C.visible = false; this.k.add(C); C.add(new THREE.Mesh(einmal('innen', () => innen().geo()), m));
    this.saeule = new THREE.Group(); this.saeule.position.set(.36, .80 - HOEHE, .235); this.saeule.rotation.x = .38; this.rad = new THREE.Mesh(einmal('lenkrad', lenkrad), m); this.saeule.add(this.rad); C.add(this.saeule);
    this.haende = [1, -1].map(s => { const h = new THREE.Mesh(einmal('hand', hand), m), a = new THREE.Mesh(einmal('arm', arm), m); h.scale.x = s; C.add(h, a); return { h, a, s, schulter: new THREE.Vector3(.36 + s * .25, .90 - HOEHE, -.50), beifahrer: false }; });
    const cv = this.blatt = document.createElement('canvas'); cv.width = 256; cv.height = 324; this.blattT = new THREE.CanvasTexture(cv); m.uniforms.uBlatt.value = this.blattT; this.mappe = new THREE.Mesh(einmal('mappe', mappe), m); this.mappe.position.set(-.175, .80 - HOEHE, .19); this.mappe.rotation.set(.80, .32, 0, 'YXZ'); C.add(this.mappe);
    for (const s of [1, -1]) { const h = new THREE.Mesh(einmal('hand', hand), m), a = new THREE.Mesh(einmal('arm', arm), m); h.scale.x = s; C.add(h, a); this.haende.push({ h, a, s, schulter: new THREE.Vector3(-.36 + s * .21, .90 - HOEHE, -.52), beifahrer: true }); }
    this.nadeln = [.445, .275].map(x => { const B = new Blech(); B.quader(0, .022 + HOEHE, 0, .006, .05, .004, 24); const n = new THREE.Mesh(B.geo(), m); n.position.set(x, .885 - HOEHE, .374); n.rotation.order = 'XYZ'; n.rotation.x = .25; C.add(n); return n; }); this.lenkAnz = 0; this.stelle(0, 0);
  }
  /** Innenraum an- oder ausschalten */
  sicht(innen) { if (!this.innenraum) return; this.innenraum.visible = innen; }
  /** Lenkrad, Arme, Nadeln. lenk = Radwinkel, dreh 0..1, tempo 0..1 */
  stelle(lenk, dt, u = .1, v = 0, ruettel = 0) {
    if (!this.innenraum) return; this.lenkAnz += (lenk * 4.4 - this.lenkAnz) * (dt ? Math.min(1, dt * 18) : 1); this.rad.rotation.z = this.lenkAnz; this.nadeln[0].rotation.z = 2.1 - u * 4.2; this.nadeln[1].rotation.z = 2.1 - v * 4.2; this.mappe.position.y = .80 - HOEHE + ruettel * .012; this.saeule.updateMatrix(); this.mappe.updateMatrix();
    for (const q of this.haende) { const greif = q.beifahrer ? tmpA.set(q.s * .135, -.03, .004).applyMatrix4(this.mappe.matrix) : tmpA.set(Math.sin(q.s * 1.35 - klemme(this.lenkAnz, -1.15, 1.15)) * .165, Math.cos(q.s * 1.35 - klemme(this.lenkAnz, -1.15, 1.15)) * .165, 0).applyMatrix4(this.saeule.matrix); q.h.position.copy(greif); q.h.rotation.set(q.beifahrer ? .8 : .38, 0, q.beifahrer ? 0 : -(klemme(this.lenkAnz, -1.15, 1.15) * -1) * .8, 'YXZ'); tmpB.copy(q.schulter).sub(greif); const l = tmpB.length(); q.a.position.copy(greif).addScaledVector(tmpB, .035 / l); q.a.quaternion.setFromUnitVectors(tmpC.set(0, 0, 1), tmpB.normalize()); q.a.scale.set(1, 1, l); }
  }
}

import { innenMat } from './innen.js';
