// Spuren im weichen Boden: ein Höhenbild von 51 m Kantenlänge wandert mit dem Auto mit. Jedes Rad drückt darin seine Rille, der Boden liest sie in bodenMat() (bild.js).
// R Tiefe 0..1, G aufgeworfener Rand 0..1, B Stollenmuster. Die Karte ist ein Ring: Weltort geteilt durch die Kantenlänge, Nachkommateil. Neue Streifen werden beim Weiterfahren geleert.
import * as THREE from '../lib/three.module.min.js';
import { U } from './bild.js';
const M = 51.2, N = 1024, FELD = 16, FM = M / FELD, MAX = 96;
export class Spurkarte {
  constructor(r) {
    this.r = r; const t = this.t = new THREE.WebGLRenderTarget(N, N, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }); this.zahl = 0; this.weg = 0;
    const g = this.g = new THREE.BufferGeometry(), I = []; for (let i = 0; i < MAX; i++) I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2); g.setIndex(I); this.p = new THREE.BufferAttribute(new Float32Array(MAX * 12), 3).setUsage(THREE.DynamicDrawUsage); this.a = new THREE.BufferAttribute(new Float32Array(MAX * 16), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.p); g.setAttribute('aA', this.a);
    const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, vertexShader: 'in vec4 aA; out vec4 vA; void main(){ vA = aA; gl_Position = vec4(position.xy * 2. - 1., 0., 1.); }', fragmentShader: /* glsl */`in vec4 vA; out vec4 aus; void main(){ float x = abs(vA.x), t = vA.y * smoothstep(vA.w, vA.w - .16, x), r = vA.y * exp(-pow((x - vA.w - .13) / .10, 2.)) * (.75 + .25 * sin(vA.z * 9. + vA.x * 3.)); float st = step(.42, fract(vA.z * 7.5 + abs(vA.x) * .55)) * smoothstep(vA.w, vA.w - .22, x) * vA.y; aus = vec4(t, r, st, 1.); }` });
    this.netz = new THREE.Mesh(g, m); this.netz.frustumCulled = false; this.S = new THREE.Scene(); this.S.add(this.netz); this.C = new THREE.Camera(); this.alt = [0, 1, 2, 3].map(() => ({ x: 0, z: 0, k: 0 })); this.leer(); U.uSpurT.value = t.texture; r.compile(this.S, this.C); /* sonst stockt es beim ersten weichen Boden mitten in der Fahrt */
  }
  leer() { this.voll = true; this.zahl = 0; this.fx = this.fz = null; for (const q of this.alt) q.k = 0; }
  /** Rillenstück von Rad i bis (x, z). k: Tiefe 0..1, breit: halbe Breite in m */
  druecke(i, x, z, k, breit) {
    const q = this.alt[i], d = Math.hypot(x - q.x, z - q.z); if (d > 3) { q.x = x; q.z = z; q.k = k; return; } if (d < .07) return; if ((q.k > .02 || k > .02) && this.zahl < MAX - 4) {
      const rand = breit + .17, nx = (z - q.z) / d * rand, nz = -(x - q.x) / d * rand, u = breit / rand, W0 = this.weg, W1 = (this.weg + d) % 1000, P = [[q.x + nx, q.z + nz, 1, q.k, W0], [q.x - nx, q.z - nz, -1, q.k, W0], [x + nx, z + nz, 1, k, W1], [x - nx, z - nz, -1, k, W1]], ox = Math.floor(x / M), oz = Math.floor(z / M); this.weg = W1; const setz = (sx, sz) => { const j = this.zahl++; for (let e = 0; e < 4; e++) { const p = P[e]; this.p.array.set([p[0] / M - ox + sx, p[1] / M - oz + sz, 0], (j * 4 + e) * 3); this.a.array.set([p[2], p[3], p[4], u], (j * 4 + e) * 4); } }; const fx = x / M - ox, fz = z / M - oz, e = 1.2 / M, ax = fx < e ? 1 : fx > 1 - e ? -1 : 0, az = fz < e ? 1 : fz > 1 - e ? -1 : 0; setz(0, 0); if (ax) setz(ax, 0); if (az) setz(0, az); if (ax && az) setz(ax, az);
    } q.x = x; q.z = z; q.k = k;
  }
  /** Vor dem Zeichnen des Bildes: neue Streifen leeren, Rillen eindrucken. (x, z): Mitte der Karte */
  drucke(x, z) {
    const r = this.r, t = this.t, a = r.autoClear, cx = Math.floor(x / FM), cz = Math.floor(z / FM); U.uSpurM.value.set((cx + .5) * FM, (cz + .5) * FM, 1 / M, 1); if (!this.voll && this.fx === cx && this.fz === cz && !this.zahl) return; const alt = r.getRenderTarget(), farbe = r.getClearColor(new THREE.Color()), al = r.getClearAlpha(); r.setClearColor(0, 1); r.autoClear = false;
    const leere = (i, j, w, h) => { t.scissorTest = true; t.scissor.set(i * N / FELD, j * N / FELD, w * N / FELD, h * N / FELD); r.setRenderTarget(t); r.clear(true, false, false); }, m = v => (v % FELD + FELD) % FELD;
    /* Das Fenster reicht von Feld c - 8 bis c + 7. Was beim Weiterfahren dazukommt, enthält noch alte Spuren vom anderen Ende */ const neu = (c, s) => m(s > 0 ? c + FELD / 2 - 1 : c - FELD / 2);
    if (this.voll || this.fx == null || Math.abs(cx - this.fx) >= FELD || Math.abs(cz - this.fz) >= FELD) leere(0, 0, FELD, FELD); else { const s = Math.sign(cx - this.fx), u = Math.sign(cz - this.fz); for (let i = this.fx; i !== cx;) leere(neu(i += s, s), 0, 1, FELD); for (let j = this.fz; j !== cz;) leere(0, neu(j += u, u), FELD, 1); }
    this.voll = false; this.fx = cx; this.fz = cz; t.scissorTest = false; r.setRenderTarget(t); if (this.zahl) { this.g.setDrawRange(0, this.zahl * 6); this.p.needsUpdate = this.a.needsUpdate = true; r.render(this.S, this.C); this.zahl = 0; } r.setRenderTarget(alt); r.autoClear = a; r.setClearColor(farbe, al);
  }
  weg_() { this.t.dispose(); this.g.dispose(); }
}
