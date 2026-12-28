// Kopie aus games/angelspiel/shared, erzeugt von tools/figur.mjs. Nicht hier ändern.
import * as THREE from '../../lib/three.module.min.js';
function fillGradient(data, n) {
  for (let i = 0; i < 16; i++) {
    const x = (i + 0.5) / 16, st = n >= 16 ? x : Math.min(1, Math.floor(x * n) / (n - 1));
    data[i] = Math.round((0.27 + 0.73 * st) * 255);
  }
}
export function toonGradient(n = 4) {
  const d = new Uint8Array(16); fillGradient(d, n);
  const t = new THREE.DataTexture(d, 16, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t;
}

