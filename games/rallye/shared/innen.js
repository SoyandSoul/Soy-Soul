// Oberfläche des Innenraums: dieselben flachen Flächen wie außen, eigenes gedämpftes Licht und das Blatt des Beifahrers
import * as THREE from '../lib/three.module.min.js';
import { autoMat, U } from './bild.js';
export function innenMat(aussen) {
  const m = autoMat({ side: THREE.DoubleSide }); m.uniforms.uBlatt = { value: null }; m.uniforms.uSchattenA = aussen.uSchattenA; m.uniforms.uNacht = U.uNacht; m.uniforms.uLack1.value.copy(aussen.uLack1.value); m.uniforms.uAnzug = { value: new THREE.Color('#2b4a5c') }; m.uniforms.uHaut = { value: new THREE.Color('#23262b') };
  const fs = m.fragmentShader, a = fs.indexOf('  vec3 c = uLack1; float glanz');
  m.fragmentShader = fs.slice(0, a).replace('uniform vec3 uLack1', 'uniform sampler2D uBlatt; uniform float uNacht; uniform vec3 uAnzug, uHaut; uniform vec3 uLack1') + /* glsl */`
  vec3 c = uLack1 * .8; if (art == 2) c = vec3(.035); else if (art == 5) c = vec3(.5); else if (art == 6) c = vec3(.012); else if (art == 21) c = vec3(.165, .172, .18); else if (art == 22) c = vec3(.060, .062, .070); else if (art == 23) c = vec3(.62, .10, .05); else if (art == 24) c = vec3(.86, .36, .07); else if (art == 25) c = vec3(.30, .085, .06); else if (art == 26) c = vec3(.55, .60, .58); else if (art == 27) c = uAnzug; else if (art == 28) c = uHaut; else if (art == 29) c = vec3(.78, .30, .06); else if (art == 15) { vec2 e = floor(vU + .5); float g = floor(e.x / 256.), w = floor(e.y / 256.); c = vec3(e.x - g * 256., g, e.y - w * 256.) / 255.; }
  vec3 lokal = vO; float tief = smoothstep(.25, .95, vO.y); vec3 f = c * (mix(uBodenL, uHimmel, n.y * .5 + .5) * mix(.55, .95, tief) + uLicht * max(dot(n, uSonne), 0.) * uSchattenA * vAn * .55 * tief);
  if (art == 30) f = pow(texture(uBlatt, vec2(vU.x, 1. - vU.y)).rgb, vec3(2.2)) * (uHimmel * .8 + uLicht * uSchattenA * vAn * .16); f += (art == 30 ? pow(texture(uBlatt, vec2(vU.x, 1. - vU.y)).rgb, vec3(2.2)) * .42 : c * vec3(.13, .11, .08)) * uNacht; aus = vec4(fertig(f), 1.); }`; return m;
}
