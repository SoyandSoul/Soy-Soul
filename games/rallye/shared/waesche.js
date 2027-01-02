// Putzen von Hand: ein grobes Raumgitter um das Auto merkt sich, wo schon gewischt wurde und wo gerade Schaum steht. Der Lack fragt es je Bildpunkt ab,
// dadurch wird genau dort sauber, wo die Bürste war. Dazu die Bürste selbst.
import * as THREE from '../lib/three.module.min.js';
import { Netz } from './formen.js';
import { dingMat, PUTZ } from './bild.js';
import { HOEHE } from './physik.js';
const [NX, NY, NZ] = PUTZ.zahl, [X0, Y0, Z0] = PUTZ.von, Z = PUTZ.zelle, klemme = (v, a, b) => v < a ? a : v > b ? b : v;
export class Waesche {
  constructor() { this.d = new Uint8Array(NX * NY * NZ * 2); this.v = new Float32Array(NX * NY * NZ); const t = this.t = new THREE.Data3DTexture(this.d, NX, NY, NZ); t.format = THREE.RGFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; this.haut = []; this.wagen = null; }
  /** Welche Zellen berührt die Außenhaut? Nur die zählen für „sauber“. Der Unterboden zählt nicht */
  fuer(wagen) {
    this.M = wagen.u.uPutzS.value; if (this.wagen !== wagen) { this.wagen = wagen; wagen.u.uPutz.value = this.t; } const H = new Map(); for (const k of ['rumpf', 'haube', 'stossV', 'stossH']) { const T = wagen.teile[k]; if (!T || T.ab) continue; const o = T.geometry.attributes.aO.array; for (let i = 0; i < o.length; i += 9) { const y = (o[i + 1] + o[i + 4] + o[i + 7]) / 3, x = (o[i] + o[i + 3] + o[i + 6]) / 3, z = (o[i + 2] + o[i + 5] + o[i + 8]) / 3, ax = o[i + 3] - o[i], ay = o[i + 4] - o[i + 1], az = o[i + 5] - o[i + 2], bx = o[i + 6] - o[i], by = o[i + 7] - o[i + 1], bz = o[i + 8] - o[i + 2], nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, fl = Math.hypot(nx, ny, nz); if (y < .34 || ny < -.4 * fl || nx * x + ny * (y - .7) + nz * z * .4 < 0) continue; const c = this.zelle(x, y, z); if (c >= 0) H.set(c, (H.get(c) || 0) + fl); } } this.rad = new Set(); for (let i = 0; i < 4; i++) { const h = wagen.raeder[i].position, r = wagen.form.r, s = i & 1 ? -1 : 1; for (let q = 0; q < 40; q++) { const w = q * 2.4, e = Math.sqrt((q + .5) / 40) * r * .92, c = this.zelle(h.x + s * wagen.form.rb * .8, h.y + HOEHE + Math.cos(w) * e, h.z - wagen.versatz + Math.sin(w) * e); if (c >= 0) this.rad.add(c); } }
    const g = [...H.values()].sort((a, b) => a - b), s = g[Math.floor(g.length * .25)] || 0; this.haut = [...H].filter(([, f]) => f >= s).map(([c]) => c); this.rad = [...this.rad]; this.leer();
  }
  zelle(x, y, z) { const M = this.M; if (M) { x *= M.x; y *= M.y; z *= M.z; } const i = Math.floor((x - X0) / Z), j = Math.floor((y - Y0) / Z), k = Math.floor((z - Z0) / Z); return i < 0 || j < 0 || k < 0 || i >= NX || j >= NY || k >= NZ ? -1 : i + NX * (j + NY * k); }
  leer() { this.d.fill(0); this.v.fill(0); this.t.needsUpdate = true; this.schaum = 0; }
  /** An der Stelle p (Autokoordinaten, Höhe ab Straße) putzen. stark: wie viel weggeht, schaum: 0..1, spült: nimmt Schaum weg */
  reibe(p, r, stark, schaum, spuelt) { const M = this.M; if (M) p = [p[0] * M.x, p[1] * M.y, p[2] * M.z]; const a = (v, o) => Math.max(0, Math.floor((v - r - o) / Z)), b = (v, o, n) => Math.min(n - 1, Math.floor((v + r - o) / Z)); for (let k = a(p[2], Z0); k <= b(p[2], Z0, NZ); k++) for (let j = a(p[1], Y0); j <= b(p[1], Y0, NY); j++) for (let i = a(p[0], X0); i <= b(p[0], X0, NX); i++) { const f = 1 - Math.hypot(X0 + (i + .5) * Z - p[0], Y0 + (j + .5) * Z - p[1], Z0 + (k + .5) * Z - p[2]) / r; if (f <= 0) continue; const c = i + NX * (j + NY * k); this.v[c] = Math.min(1, this.v[c] + stark * f * 1.6); this.d[c * 2] = this.v[c] * 255; const s = this.d[c * 2 + 1]; this.d[c * 2 + 1] = spuelt ? s * .35 : Math.max(s, Math.min(255, 330 * schaum * f)); } if (schaum) this.schaum = 1; this.t.needsUpdate = true; }
  /** Schaum läuft langsam ab */
  takt(dt) { if (!this.schaum) return; let m = 0; const q = Math.exp(-dt * .55), d = this.d; for (let i = 1; i < d.length; i += 2) { d[i] = Math.max(0, d[i] * q - dt * 12); if (d[i] > m) m = d[i]; } if (m < 2) this.schaum = 0; this.t.needsUpdate = true; }
  /** Wie viel ist geputzt, 0..1. Die Räder machen ein Siebtel aus */
  get anteil() { const q = L => { let s = 0; for (const c of L) s += klemme(this.v[c] * 1.6, 0, 1); return L.length ? s / L.length : 0; }; return q(this.haut) * .86 + q(this.rad) * .14; }
}
/** Waschbürste: Holzgriff, helle Borsten nach unten (−y) */
export function buerste() {
  const N = new Netz().werte(0, 0); N.farbe('#a8673a').quader(0, .085, 0, .15, .045, .30); N.farbe('#8f552e').quader(0, .112, 0, .11, .018, .26); N.farbe('#a8673a').rohr([0, .10, -.12], [0, .19, -.44], .026, .021, 8); N.farbe('#c8452b').rohr([0, .185, -.42], [0, .20, -.475], .024, .024, 8); N.farbe('#f3ead6').werte(0, .06); for (let i = -3; i <= 3; i++) for (let k = -7; k <= 7; k++) N.quader(i * .021 + (k & 1 ? .006 : -.006), .032, k * .0195, .013, .072, .013, 0, k * .035, -i * .06); N.werte(0, 0);
  const M = new THREE.Mesh(N.geo(), dingMat()); M.frustumCulled = false; M.renderOrder = 3; return M;
}
