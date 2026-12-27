// Reifenqualm, Abgase und Flammen: viele weiche Wolken in einem einzigen Zeichenaufruf.
import * as THREE from '../lib/three.module.min.js';

let bild; function wolke() {
  if (bild) return bild; const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d'); let s = 9; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 26; i++) { const a = r() * 6.283, d = r() * 22, R = 13 + r() * 13, x = 48 + Math.cos(a) * d, y = 48 + Math.sin(a) * d, v = g.createRadialGradient(x, y, 0, x, y, R); v.addColorStop(0, 'rgba(255,255,255,.26)'); v.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = v; g.fillRect(0, 0, 96, 96); } return bild = new THREE.CanvasTexture(c);
}

export class Rauch {
  constructor(scene, N = 170, leuchtet = false) {
    const g = this.geo = new THREE.BufferGeometry(); this.pos = new Float32Array(N * 3); this.art = new Float32Array(N * 2); this.farbe = new Float32Array(N * 4); const attr = (n, a, k) => g.setAttribute(n, new THREE.BufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage)); attr('position', this.pos, 3); attr('art', this.art, 2); attr('farbe', this.farbe, 4);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: leuchtet ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { karte: { value: wolke() }, hoehe: { value: 800 } },
      vertexShader: 'attribute vec2 art; attribute vec4 farbe; varying vec4 vF; varying vec2 vD; uniform float hoehe; void main() { vF = farbe; vD = vec2(cos(art.y), sin(art.y)); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = farbe.a > .003 ? min(420., art.x * projectionMatrix[1][1] * hoehe * .5 / gl_Position.w) : 0.; }',
      fragmentShader: 'uniform sampler2D karte; varying vec4 vF; varying vec2 vD; void main() { vec2 p = gl_PointCoord - .5; p = vec2(p.x * vD.x - p.y * vD.y, p.x * vD.y + p.y * vD.x) + .5; float a = texture2D(karte, clamp(p, 0., 1.)).a * vF.a; if (a < .004) discard; gl_FragColor = vec4(vF.rgb, a); }' });
    const p = this.netz = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = leuchtet ? 7 : 5; const v = new THREE.Vector2(); p.onBeforeRender = r => { m.uniforms.hoehe.value = r.getDrawingBufferSize(v).y; }; scene.add(p); this.w = Array.from({ length: N }, () => ({ t: 1, lang: 1 })); this.i = 0; this.hell = 1;
  }
  /** Eine neue Wolke. kraft 0..1 */
  puff(x, y, z, vx, vz, kraft) { const r = Math.random; this.neu({ t: 0, lang: .6 + .65 * kraft + r() * .3, x: x + (r() - .5) * .5, y: y + .3, z: z + (r() - .5) * .5, vx: vx + (r() - .5) * 5, vz: vz + (r() - .5) * 5, g: .9 + r() * .5, wachs: 2.6 + 3.2 * kraft, a: .3 + .42 * kraft, dreh: r() * 6.3, dw: (r() - .5) * 1.6, ton: [1, 1, 1], steigt: 2.4 }); }
  neu(o) { Object.assign(this.w[this.i++ % this.w.length], { t: 0, vx: 0, vz: 0, dreh: Math.random() * 6.3, dw: 0, steigt: 0 }, o); }
  /** Abgas aus einem Rohr. ton: Grauwert */
  abgas(x, y, z, vx, vz, kraft, ton = .55) { const r = Math.random; this.neu({ lang: .3 + .35 * kraft + r() * .25, x, y, z, vx: vx + (r() - .5) * 3, vz: vz + (r() - .5) * 3, g: .3 + .2 * r(), wachs: .9 + 1.5 * kraft, a: .13 + .3 * kraft, dw: (r() - .5) * 2, ton: [ton, ton, ton * 1.04], steigt: 2.2 }); }
  /** Stichflamme: heller Kern und oranger Schein, nur ein Wimpernschlag */
  flamme(x, y, z, vx, vz, w) { const n = 2 + Math.round(w * 3); for (let i = 0; i < n; i++) { const f = i / n; this.neu({ lang: .05 + .06 * w + Math.random() * .03, x: x + vx * f * .02, y, z: z + vz * f * .02, vx: vx * (.7 + f), vz: vz * (.7 + f), g: (.55 + w * .95) * (1 - f * .35), wachs: .5 + w, a: .95, ton: f < .34 ? [.75, .85, 1] : f < .67 ? [1, .72, .3] : [1, .4, .1] }); } }
  leer() { for (const w of this.w) w.t = w.lang; this.takt(0); }
  takt(dt) {
    let lebt = false; this.w.forEach((w, i) => { if (w.t >= w.lang) { this.farbe[i * 4 + 3] = 0; return; } lebt = true; w.t += dt; const u = Math.min(1, w.t / w.lang), b = Math.exp(-dt * 2.6); w.vx *= b; w.vz *= b; w.x += w.vx * dt; w.z += w.vz * dt; w.y += dt * w.steigt * (1 - u * .4); w.dreh += w.dw * dt; this.pos.set([w.x, w.y, w.z], i * 3); this.art[i * 2] = w.g + w.wachs * Math.sqrt(u); this.art[i * 2 + 1] = w.dreh; const h = this.hell; this.farbe.set([w.ton[0] * h, w.ton[1] * h, w.ton[2] * h, w.a * Math.min(1, w.t / .05) * (1 - u) ** 1.3], i * 4); });
    this.netz.visible = lebt; if (lebt || this.war) for (const n of ['position', 'art', 'farbe']) this.geo.attributes[n].needsUpdate = true; this.war = lebt;
  }
}
