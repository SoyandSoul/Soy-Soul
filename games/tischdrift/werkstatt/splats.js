// Zeichnet Gaussian Splats in einer three.js-Szene, nur mit WebGL2. Jeder Splat ist ein weiches, gedrehtes Viereck, von hinten nach vorne sortiert.
// Autos sind vorher schon gezeichnet, ihre Tiefe verdeckt Splats dahinter. Dafür bekommt jede Ecke die Tiefe der Fläche, auf der der Splat liegt:
// Splats der Tischplatte liegen genau auf der Platte, flache Splats auf ihrer eigenen Ebene, runde auf ihrem Mittelpunkt. So schneidet nichts in die Räder.
import * as THREE from '../lib/three.module.min.js';
import { matrix } from '../shared/raumkarte.js?v=0.15';
import { inPoly } from '../shared/strecke.js?v=0.15';

const BREIT = 2048, half = THREE.DataUtils.toHalfFloat;
const VS = `precision highp float; precision highp int; precision highp usampler2D;
uniform usampler2D daten; uniform vec2 fenster; uniform float ebene, klar; in uint nr; in vec3 position; uniform mat4 modelViewMatrix, projectionMatrix; out vec4 farbe; out vec2 ort;
void main() {
  gl_Position = vec4(0., 0., 2., 1.); ivec2 t = ivec2(int(nr % 1024u) * 2, int(nr / 1024u)); uvec4 a = texelFetch(daten, t, 0), b = texelFetch(daten, t + ivec2(1, 0), 0);
  vec3 p = uintBitsToFloat(a.xyz), c = (modelViewMatrix * vec4(p, 1.)).xyz; float z = -c.z; if (z < .8) return; vec2 P = vec2(projectionMatrix[0][0], projectionMatrix[1][1]), m = c.xy * P / z; if (abs(m.x) > 1.35 || abs(m.y) > 1.35) return;
  vec2 u = unpackHalf2x16(b.x), v = unpackHalf2x16(b.y), w = unpackHalf2x16(b.z); mat3 V = mat3(modelViewMatrix), K = V * mat3(u.x, u.y, v.x, u.y, v.y, w.x, v.x, w.x, w.y) * transpose(V);
  vec2 f = P * fenster * .5; vec3 jx = vec3(f.x / z, 0., f.x * c.x / (z * z)), jy = vec3(0., f.y / z, f.y * c.y / (z * z)); float A = dot(jx, K * jx) + .15, D = dot(jy, K * jy) + .15, B = dot(jx, K * jy);
  float h = .5 * (A + D), r = length(vec2(.5 * (A - D), B)), l1 = h + r, l2 = max(h - r, .1); vec2 e = abs(B) > 1e-6 ? normalize(vec2(B, l1 - A)) : (A >= D ? vec2(1., 0.) : vec2(0., 1.)); float s1 = min(sqrt(l1), 700.), s2 = min(sqrt(l2), 700.);
  farbe = vec4(uvec4(b.w, b.w >> 8, b.w >> 16, b.w >> 24) & 255u) / 255.; farbe.a *= mix(1., smoothstep(1.5, 9., z), klar); if (farbe.a < .006) return;
  // Vierecke nur so groß wie nötig: Durchsichtiges braucht weniger Rand
  float q = sqrt(max(.5, 2. * log(farbe.a * 170.))); q = min(q, 2.9); ort = position.xy * q; vec2 o = m + (e * ort.x * s1 + vec2(-e.y, e.x) * ort.y * s2) * 2. / fenster;
  // Tiefe: Schnitt des Sehstrahls durch diese Ecke mit der Fläche des Splats
  float art = float(a.w >> 30); vec3 n, x = c; if (art > 1.5) { n = V * vec3(0., 1., 0.); x = (modelViewMatrix * vec4(0., ebene, 0., 1.)).xyz; } else { vec2 g = vec2(float(a.w & 32767u), float((a.w >> 15) & 32767u)) / 16383.5 - 1.; n = vec3(g, 1. - abs(g.x) - abs(g.y)); if (n.z < 0.) n.xy = (1. - abs(n.yx)) * vec2(n.x < 0. ? -1. : 1., n.y < 0. ? -1. : 1.); n = V * normalize(n); }
  float zi = 1. / z; if (art > .5) { float d = dot(n, x), g = dot(n, vec3(o / P, -1.)); if (abs(d) > 1e-4) { zi = g / d; if (art < 1.5) { float s = 2.9 * sqrt(max(max(K[0][0], K[1][1]), K[2][2])); zi = clamp(zi, 1. / (z + s), 1. / max(z - s, z * .4)); } } }
  gl_Position = vec4(o, clamp(-projectionMatrix[2][2] + projectionMatrix[3][2] * zi, -1., 1.), 1.);
}`;
const FS = `precision highp float; in vec4 farbe; in vec2 ort; out vec4 aus; void main() { float r = dot(ort, ort); if (r > 8.4) discard; float a = farbe.a * exp(-.5 * r); aus = vec4(farbe.rgb * a, a); }`;

// Sortiert neben der Hauptrechnung: Entfernung in 65536 Fächer, vorne fein, hinten grob
const SORT = `let P, n = 0, K, Z; onmessage = e => { const d = e.data; if (d.pos) { P = d.pos; n = P.length / 3; K = new Uint16Array(n); Z = new Uint32Array(65537); return; }
const [a, b, c, o] = d.v, R = d.puffer ? new Uint32Array(d.puffer) : new Uint32Array(n), N = 2.5; Z.fill(0); let m = 0; for (let i = 0, j = 0; i < n; i++, j += 3) { const z = a * P[j] + b * P[j + 1] + c * P[j + 2] + o; if (z < N) { K[i] = 0; continue; } const k = 1 + (N / z * 65534 | 0); K[i] = k; Z[k]++; m++; }
let s = 0; for (let k = 1; k < 65537; k++) { const q = Z[k]; Z[k] = s; s += q; } for (let i = 0; i < n; i++) if (K[i]) R[Z[K[i]]++] = i; postMessage({ r: R.buffer, m }, [R.buffer]); };`;

export class SplatBild {
  /** flaeche: Tischfläche in denselben Einheiten wie die Splats, oder null */
  constructor(S, flaeche = null) {
    const n = this.n = S.n, H = Math.max(1, Math.ceil(n / 1024)), d = new Uint32Array(BREIT * H * 4), f = new Float32Array(d.buffer), dv = new Float32Array(1), G = flaeche && raster(flaeche);
    for (let i = 0; i < n; i++) {
      const o = i * 8, [w, x, y, z] = [S.dreh[4 * i], S.dreh[4 * i + 1], S.dreh[4 * i + 2], S.dreh[4 * i + 3]], R = matrix(w, x, y, z), s = [0, 1, 2].map(k => Math.min(200, S.skal[3 * i + k])), q = s.map(v => v * v), c = (a, b) => R[3 * a] * R[3 * b] * q[0] + R[3 * a + 1] * R[3 * b + 1] * q[1] + R[3 * a + 2] * R[3 * b + 2] * q[2];
      f[o] = S.pos[3 * i]; f[o + 1] = S.pos[3 * i + 1]; f[o + 2] = S.pos[3 * i + 2]; d[o + 4] = half(c(0, 0)) | half(c(0, 1)) << 16; d[o + 5] = half(c(0, 2)) | half(c(1, 1)) << 16; d[o + 6] = half(c(1, 2)) | half(c(2, 2)) << 16; d[o + 7] = (S.farbe[4 * i] | S.farbe[4 * i + 1] << 8 | S.farbe[4 * i + 2] << 16 | S.farbe[4 * i + 3] << 24) >>> 0;
      // Art 2: Tischplatte, 1: flach mit eigener Ebene, 0: rund. Normale als Achtflächner in 2 × 15 Bit
      let k = 0; if (s[1] < s[k]) k = 1; if (s[2] < s[k]) k = 2; const mitte = Math.min(s[(k + 1) % 3], s[(k + 2) % 3]); let a = [R[k], R[3 + k], R[6 + k]]; const l = Math.abs(a[0]) + Math.abs(a[1]) + Math.abs(a[2]) || 1; a = a.map(v => v / l); if (a[2] < 0) a = [(1 - Math.abs(a[1])) * (a[0] < 0 ? -1 : 1), (1 - Math.abs(a[0])) * (a[1] < 0 ? -1 : 1), a[2]];
      const art = G && S.pos[3 * i + 1] < .6 && S.pos[3 * i + 1] > -2.2 && G(S.pos[3 * i], S.pos[3 * i + 2]) ? 2 : s[k] < mitte * .6 ? 1 : 0; d[o + 3] = (art << 30 | Math.round((a[1] + 1) * 16383.5) << 15 | Math.round((a[0] + 1) * 16383.5)) >>> 0;
    }
    const t = this.tex = new THREE.DataTexture(d, BREIT, H, THREE.RGBAIntegerFormat, THREE.UnsignedIntType); t.internalFormat = 'RGBA32UI'; t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.unpackAlignment = 4; t.needsUpdate = true;
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.nr = new THREE.InstancedBufferAttribute(new Uint32Array(n), 1).setUsage(THREE.DynamicDrawUsage); this.nr.gpuType = THREE.IntType; g.setAttribute('nr', this.nr); g.instanceCount = 0;
    const m = this.mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: FS, uniforms: { daten: { value: t }, fenster: { value: new THREE.Vector2(1, 1) }, ebene: { value: -.07 }, klar: { value: 0 } }, transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide, toneMapped: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
    this.netz = new THREE.Mesh(g, m); this.netz.frustumCulled = false; this.netz.renderOrder = -5; this.netz.matrixAutoUpdate = true; this.netz.onBeforeRender = (r, _, k) => { r.getDrawingBufferSize(m.uniforms.fenster.value); if (r.getRenderTarget()) m.uniforms.fenster.value.set(r.getRenderTarget().width, r.getRenderTarget().height); this.sortiere(k); };
    this.w = new Worker(this.url = URL.createObjectURL(new Blob([SORT], { type: 'text/javascript' }))); const pos = S.pos.slice(); this.w.postMessage({ pos }, [pos.buffer]); this.frei = true; this.alt = null; this.fertig = false; this.puffer = null; this.v = new THREE.Vector4(); this.mm = new THREE.Matrix4();
    this.w.onmessage = e => { const a = new Uint32Array(e.data.r); this.puffer = this.nr.array.buffer; this.nr.array = a; this.nr.clearUpdateRanges(); this.nr.addUpdateRange(0, e.data.m); this.nr.needsUpdate = true; g.instanceCount = e.data.m; this.frei = true; this.fertig = true; this.nachSort?.(); };
  }
  sortiere(cam) {
    if (!this.frei) return; const e = this.mm.multiplyMatrices(cam.matrixWorldInverse, this.netz.matrixWorld).elements, l = Math.hypot(e[2], e[6], e[10]) || 1, v = [-e[2] / l, -e[6] / l, -e[10] / l, -e[14] / l], a = this.alt; if (a && Math.abs(a[3] - v[3]) < .12 && a[0] * v[0] + a[1] * v[1] + a[2] * v[2] > .99996) return;
    this.alt = v; this.frei = false; const p = this.puffer; this.puffer = null; this.w.postMessage({ v, puffer: p }, p ? [p] : []);
  }
  dispose() { this.w.terminate(); URL.revokeObjectURL(this.url); this.geo.dispose(); this.mat.dispose(); this.tex.dispose(); this.netz.removeFromParent(); }
}
// Schneller Test „über dem Tisch“, mit einem Zentimeter Rand
function raster(P) { const xs = P.map(p => p[0]), zs = P.map(p => p[1]), x0 = Math.min(...xs) - 2, z0 = Math.min(...zs) - 2, W = Math.max(...xs) + 2 - x0, Z = Math.max(...zs) + 2 - z0, n = 240, B = new Uint8Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = x0 + (i + .5) / n * W, z = z0 + (j + .5) / n * Z; B[j * n + i] = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => inPoly(P, x + a, z + b)) ? 1 : 0; } return (x, z) => { const i = Math.floor((x - x0) / W * n), j = Math.floor((z - z0) / Z * n); return i >= 0 && j >= 0 && i < n && j < n && B[j * n + i] === 1; }; }
