// Sonnenstand, Nebel und Regen aus dem Map-Editor auf eine Tagesstimmung (STIMMUNG in bild.js) gelegt, dazu die fallenden Tropfen.
import * as THREE from '../lib/three.module.min.js';
const klemme = (v, a, b) => v < a ? a : v > b ? b : v, weich = (a, b, v) => { v = klemme((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, misch = (a, b, t) => a + (b - a) * t;
const hexMisch = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(misch(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), t)).toString(16).padStart(2, '0')).join('');
const mische = (a, b, t) => a === undefined ? b : b === undefined ? a : typeof a === 'string' ? hexMisch(a, b, t) : typeof a === 'number' ? misch(a, b, t) : a.map((v, i) => mische(v, b[i], t));
/** Farben je Sonnenhöhe in Grad: davor und danach wird gemischt */
const LEITER = auf => [[-10, 'nacht'], [-3, 'daemmerung'], [5, auf ? 'aufgang' : 'untergang'], [17, auf ? 'morgen' : 'abend'], [36, 'mittag'], [80, 'mittag']];
const FARBE = ['licht', 'himmel', 'boden', 'fern', 'warm', 'oben', 'mitte', 'satt', 'ton'], ZAHL = ['strahl', 'nacht', 'lampen'];
/** Höhe und Richtung der Sonne einer Stimmung in Grad */
export const sonneVon = s => { const [x, y, z] = s.sonne, l = Math.hypot(x, y, z); return { h: s.nacht === 1 ? -10 : Math.round(Math.asin(y / l) * 57.3), r: Math.round((Math.atan2(x, z) * 57.3 + 360) % 360) }; };
/** ST: STIMMUNG, w: Wetter aus den Streckendaten (malen.js). → neue Stimmung */
export function mitWetter(ST, id, w) {
  const b = ST[id] || ST.morgen, s = { ...b }; if (!w) return s; const o = sonneVon(b);
  if (w.h != null || w.r != null) {
    const h = w.h ?? o.h, r = (w.r ?? o.r) / 57.29578;
    if (w.h != null) { const L = LEITER(['morgen', 'aufgang'].includes(id)); let i = 0; while (i < L.length - 2 && h > L[i + 1][0]) i++; const t = klemme((h - L[i][0]) / (L[i + 1][0] - L[i][0]), 0, 1), A = ST[L[i][1]], B = ST[L[i + 1][1]]; for (const k of FARBE) s[k] = mische(A[k], B[k], t); for (const k of ZAHL) s[k] = misch(A[k] ?? (k === 'lampen' ? A.nacht || 0 : 0), B[k] ?? (k === 'lampen' ? B.nacht || 0 : 0), t); }
    const e = (h < 0 ? misch(24, 15, weich(-8, 0, h)) : Math.max(h, 9)) / 57.29578, c = Math.cos(e); s.sonne = [Math.sin(r) * c, Math.sin(e), Math.cos(r) * c]; // nachts steht dort der Mond, ganz flaches Licht gäbe endlose Schatten
  }
  const hell = w.hell ?? 1, n = w.nebel ?? 1, re = w.regen || 0, grau = c => { const v = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), g = v[0] * .3 + v[1] * .55 + v[2] * .15; return '#' + [g * .94, g * .99, g * 1.05].map(q => Math.round(klemme(q, 0, 255)).toString(16).padStart(2, '0')).join(''); };
  s.licht = [s.licht[0], s.licht[1] * hell]; s.himmel = [s.himmel[0], s.himmel[1] * misch(1, hell, .7)]; s.boden = [s.boden[0], s.boden[1] * misch(1, hell, .7)];
  if (n !== 1) { s.dicht = Math.min(.034, (n > 1 ? Math.max(s.dicht, .0034) : s.dicht) * n); s.tal *= klemme(n, .1, 1.6); s.fall = n > 1 ? s.fall / Math.sqrt(n) : s.fall; s.nebel = klemme((s.nebel || .1) * n, 0, 1.2); s.schwaden = klemme((s.schwaden || (n > 1.5 ? .4 : 0)) * n, 0, 1.6); s.strahl = (s.strahl || 0) * klemme(n, 0, 1) * (n > 3 ? .5 : 1); if (n > 2) s.licht = [s.licht[0], s.licht[1] * misch(1, .62, klemme((n - 2) / 4, 0, 1))]; }
  s.wolken = klemme((s.wolken || 0) * (w.wolken ?? 1) + Math.max(0, (w.wolken ?? 1) - 1) * .3, 0, 1);
  if (re) { const g = .35 + .5 * re; for (const k of ['fern', 'oben', 'mitte', 'warm']) s[k] = hexMisch(s[k], grau(s[k]), g); const f = 1 - .34 * re * (1 - (s.nacht || 0) * .5); for (const k of ['oben', 'mitte', 'fern']) s[k] = hexMisch(s[k], '#000000', 1 - f); s.licht = [hexMisch(s.licht[0], grau(s.licht[0]), g), s.licht[1] * (1 - .72 * re)]; s.himmel = [hexMisch(s.himmel[0], grau(s.himmel[0]), g * .8), s.himmel[1] * (1 + .10 * re)]; s.dicht += .0036 * re; s.satt *= 1 - .12 * re; s.strahl = 0; s.wolken *= 1 - re; s.feucht = Math.max(s.feucht || 0, .55 + .45 * re); s.lampen = Math.max(s.lampen ?? s.nacht ?? 0, .35 * re); }
  if (s.haufen) s.haufen *= 1 - re; s.regen = re; s.flocken = w.schnee ?? (re ? 0 : s.flocken ? .5 : 0); return s;
}
/** Wie viele Flocken fallen, 0 bis 1 */
export const flockenVon = s => s?.flocken === 1 ? .5 : s?.flocken || 0;
/** Fallender Regen rund um die Kamera: Striche, die sich mit der Fahrt schräg stellen */
export class Regen {
  constructor(szene, U) {
    const n = this.n = 700, P = new Float32Array(n * 12), E = new Float32Array(n * 8), I = new Uint16Array(n * 6), g = new THREE.BufferGeometry(); for (let i = 0; i < n; i++) { const a = [Math.random(), Math.random(), Math.random()], v = i * 4; P.set([...a, ...a, ...a, ...a], i * 12); E.set([0, -1, 0, 1, 1, -1, 1, 1], i * 8); I.set([v, v + 1, v + 2, v + 1, v + 3, v + 2], i * 6); } g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aE', new THREE.BufferAttribute(E, 2)); g.setIndex(new THREE.BufferAttribute(I, 1));
    this.v = { value: new THREE.Vector3() }; this.f = { value: new THREE.Vector3() }; this.alt = null; this.w = new THREE.Vector3(1.6, -13, .9);
    this.M = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uHimmel: U.uHimmel, uMitte: U.uMitte, uLampP: U.uLampP, uLampR: U.uLampR, uLampQ: U.uLampQ, uRoh: U.uRoh, uV: this.v, uF: this.f }, vertexShader: 'in vec2 aE; uniform vec3 uV, uF, uLampP, uLampR; uniform vec4 uLampQ; out float vA, vL; void main(){ const vec3 g = vec3(22., 13., 22.); vec3 p = mod(position * g + uF - cameraPosition + g * .5, g) - g * .5; float l = length(p); vec4 m = viewMatrix * vec4(p + uV * aE.x * .036 + cameraPosition, 1.); vec3 rv = mat3(viewMatrix) * uV; m.xyz += normalize(cross(rv, m.xyz) + 1e-5) * aE.y * (.0022 + l * .00085); vec3 d = p + cameraPosition - uLampP; vL = uLampQ.w * smoothstep(uLampQ.y - .05, uLampQ.z, dot(normalize(d), uLampR)) * smoothstep(26., 4., length(d)); vA = smoothstep(.8, 2.4, l) * (1. - smoothstep(7.5, 11., l)) * (1. - aE.x * .8); gl_Position = projectionMatrix * m; }', fragmentShader: 'uniform vec3 uHimmel, uMitte; uniform float uRoh; in float vA, vL; out vec4 aus; void main(){ vec3 c = uMitte * .75 + uHimmel * .45 + .08 + vL * .8; aus = vec4(mix(sqrt(c), c, uRoh), vA * (.62 + min(vL, 1.) * .3)); }' }));
    this.M.frustumCulled = false; this.M.renderOrder = 10; this.M.visible = false; szene.add(this.M);
  }
  setze(r) { this.r = r; this.M.visible = r > 0; this.M.geometry.setDrawRange(0, 6 * Math.round(this.n * (.25 + .75 * r))); }
  /** Je Bild: Tropfen fallen lassen. Schräg liegen sie um das, was die Kamera sich bewegt */
  takt(dt, cam) { if (!this.r || !(dt > 0)) return; const p = cam.position, v = this._q ??= new THREE.Vector3(); this.f.value.addScaledVector(this.w, dt); for (const k of ['x', 'y', 'z']) this.f.value[k] %= 22 * 13; if (this.alt) { v.copy(p).sub(this.alt).divideScalar(dt); if (v.length() > 90) v.set(0, 0, 0); this.kv ??= v.clone(); this.kv.lerp(v, .3); } (this.alt ??= new THREE.Vector3()).copy(p); this.v.value.copy(this.w).multiplyScalar(-1); if (this.kv) this.v.value.add(this.kv); }
}
