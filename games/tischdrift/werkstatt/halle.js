// Garage mit Drehteller für die Modelle: Fliesen, Holzwand, Licht und Kamera. Gleicher Look wie im Rallye-Spiel.
import * as THREE from '../lib/three.module.min.js';
import { OrbitControls } from '../lib/OrbitControls.js';
import { baue, alsGeometrie, ANKER } from '../shared/modell.js?v=0.15';
import { karosse, RAUM } from '../shared/karosse.js?v=0.15';

/** Mattes Material mit Eckenfarben, „licht“ leuchtet von selbst */
export function matt() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, shadowSide: THREE.DoubleSide }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float licht; varying float vLicht;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLicht = licht;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLicht;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vLicht;'); }; return m;
}
const STOFF = matt();
export const koerper = g => { const m = new THREE.Mesh(alsGeometrie(THREE, g), STOFF); m.castShadow = m.receiveShadow = true; return m; };

function fliesen() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); [['#c3b39a', 0, 0], ['#bfae94', 1, 0], ['#beac92', 0, 1], ['#c5b59c', 1, 1]].forEach(([f, x, y]) => { g.fillStyle = f; g.fillRect(x * 256, y * 256, 256, 256); }); g.fillStyle = '#2a2a28'; for (const v of [0, 256]) { g.fillRect(v - 2, 0, 4, 512); g.fillRect(0, v - 2, 512, 4); } g.fillRect(510, 0, 2, 512); g.fillRect(0, 510, 512, 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(9, 9); t.anisotropy = 12; return t;
}
function fleck() { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 8, 64, 64, 64); r.addColorStop(0, 'rgba(20,16,10,.82)'); r.addColorStop(.55, 'rgba(20,16,10,.5)'); r.addColorStop(1, 'rgba(20,16,10,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); }

export function halle(renderer) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#3a2418'); renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene.add(new THREE.HemisphereLight('#fff3df', '#8f7a63', 1.75)); const sonne = new THREE.DirectionalLight('#fff0d4', 2.5); sonne.position.set(3.4, 6.5, 3.2); sonne.castShadow = true; sonne.shadow.mapSize.set(2048, 2048); Object.assign(sonne.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 1, far: 16 }); sonne.shadow.bias = -.0004; sonne.shadow.normalBias = .012; sonne.shadow.radius = 3; scene.add(sonne, sonne.target);
  const auf = new THREE.DirectionalLight('#dfe9ff', .55); auf.position.set(-5, 3, -2); scene.add(auf);
  const boden = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), new THREE.MeshLambertMaterial({ map: fliesen() })); boden.rotation.x = -Math.PI / 2; boden.receiveShadow = true; scene.add(boden);
  { // Bretterwände, von außen unsichtbar
    const P = [], C = [], a = new THREE.Color('#9e5b2d'), b = new THREE.Color('#8b4a26'), d = new THREE.Color('#6e3b1d'), e = new THREE.Color(); for (let w = 0; w < 4; w++) for (let i = 0; i < 30; i++) { const x0 = -9 + i * .6, x1 = x0 + .57, q = [[x0, 0, -9], [x1, 0, -9], [x1, 4.4, -9], [x0, 0, -9], [x1, 4.4, -9], [x0, 4.4, -9]]; e.copy([a, b, d][(i * 7 + w * 3) % 3]).multiplyScalar(w % 2 ? .62 : 1); for (const [x, y, z] of q) { const s = Math.sin(w * Math.PI / 2), c = Math.cos(w * Math.PI / 2); P.push(x * c + z * s, y, -x * s + z * c); C.push(e.r, e.g, e.b); } }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); G.computeVertexNormals(); scene.add(new THREE.Mesh(G, new THREE.MeshLambertMaterial({ vertexColors: true })));
  }
  const teller = new THREE.Group(); scene.add(teller);
  const scheibe = new THREE.Mesh(new THREE.CylinderGeometry(2.75, 2.8, .05, 64), new THREE.MeshLambertMaterial({ color: '#8d7f68' })); scheibe.position.y = -.005; scheibe.receiveShadow = true; teller.add(scheibe);
  const gelb = new THREE.InstancedMesh(new THREE.BoxGeometry(.2, .006, .11), new THREE.MeshLambertMaterial({ color: '#f2c12e' }), 34), M = new THREE.Matrix4(); for (let i = 0; i < 34; i++) { const w = i / 34 * Math.PI * 2; gelb.setMatrixAt(i, M.makeRotationY(-w + Math.PI / 2).setPosition(Math.cos(w) * 2.55, .022, Math.sin(w) * 2.55)); } teller.add(gelb);
  const schatten = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: fleck(), transparent: true, depthWrite: false })); schatten.rotation.x = -Math.PI / 2; schatten.position.y = .026; schatten.renderOrder = 1; teller.add(schatten);
  return { scene, teller, sonne, schatten, boden };
}

// Wie eine Art gezeigt wird. Liefert { gruppe, ziel, abstand, blick } – Kamera schaut auf ziel
const weg = g => g.traverse(o => o.isMesh && o.geometry.dispose());
export function aufbau(modell, farben, { offen = true } = {}) {
  const gruppe = new THREE.Group(); let ziel, abstand, blick = [-.72, .62], mesh = koerper(baue(modell)), fuss = [2.3, 4.6];
  if (modell.art === 'motor' && offen) { gruppe.add(koerper(karosse({ farben }).fertig())); mesh.position.set(...RAUM.p); ziel = [0, .62, 1.22]; abstand = 3.15; }
  else if (modell.art === 'motor') { mesh.position.y = .35; ziel = [0, .58, 0]; abstand = 2.3; fuss = [1.6, 1.4]; }
  else if (modell.art === 'anbau') { const a = ANKER[modell.anker] || [0, 0, 0], k = karosse({ farben, haube: modell.slot === 'hood' ? 'ohne' : 'zu', ohne: modell.slot === 'mirrors' ? ['mirrors'] : modell.slot === 'mudflaps' ? ['mudflaps'] : ['front_bumper', 'front_protection', 'light_pod', 'front_splitter'].includes(modell.slot) ? ['lampen'] : [] }); gruppe.add(koerper(k.fertig())); mesh.position.set(...a); const hinten = a[2] < -.8, mitte = !a[2]; ziel = [0, .62, hinten ? -.9 : mitte ? 0 : .9]; abstand = mitte ? 6.4 : 5.2; blick = [hinten ? -2.45 : -.72, .36]; }
  else if (modell.art === 'fahrzeug') { mesh.geometry.computeBoundingBox(); const s = mesh.geometry.boundingBox.getSize(new THREE.Vector3()); mesh.position.y = .02; ziel = [0, s.y * .42, 0]; abstand = Math.hypot(s.x, s.y, s.z) * 1.55; blick = [-.72, .34]; fuss = [s.x * 1.35, s.z * 1.15]; }
  else { mesh.geometry.computeBoundingBox(); const b = mesh.geometry.boundingBox, s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), r = Math.max(.12, s.length()), cp = modell.art === 'cockpit'; mesh.position.set(cp ? 0 : -c.x, cp ? .03 : -b.min.y + .03, cp ? 0 : -c.z); ziel = cp ? [0, c.y + .1, c.z] : [0, s.y / 2, 0]; abstand = r * (cp ? 1.5 : 1.9); blick = cp ? [Math.PI + .5, .42] : [-.72, .5]; fuss = [s.x * 1.5 + .2, s.z * 1.5 + .2]; }
  gruppe.add(mesh); return { gruppe, mesh, ziel: new THREE.Vector3(...ziel), abstand, blick, fuss, frei: () => weg(gruppe) };
}
export function stelle(cam, A, breit = 1, weiter = 1) { const [a, h] = A.blick, r = A.abstand * weiter * (breit < 1 ? 1 / Math.max(.55, breit) * .92 : 1); cam.position.set(A.ziel.x + Math.sin(a) * Math.cos(h) * r, A.ziel.y + Math.sin(h) * r, A.ziel.z + Math.cos(a) * Math.cos(h) * r); cam.lookAt(A.ziel); }
/** Ein Bild (oder mehrere Ansichten nebeneinander) ohne sichtbare Bühne rechnen, z. B. Vorschau oder Prüfbild für Gemini */
export function fotograf(renderer) {
  const H = halle(renderer), cam = new THREE.PerspectiveCamera(32, 1, .05, 60); H.scene.remove(H.boden); H.scene.background = new THREE.Color('#b7a68c');
  return (canvas, modell, farben, { ansichten = [[0, 0]], w = 300, h = 210, offen, weiter = 1 } = {}) => {
    const A = aufbau(modell, farben, { offen }), alt = renderer.getRenderTarget(), pr = renderer.getPixelRatio(), gr = renderer.getSize(new THREE.Vector2()); H.teller.add(A.gruppe); H.schatten.scale.set(...A.fuss, 1); canvas.width = w * ansichten.length; canvas.height = h; const g = canvas.getContext('2d');
    const ziel = new THREE.WebGLRenderTarget(w, h, { samples: 4, colorSpace: THREE.SRGBColorSpace }), px = new Uint8Array(w * h * 4); renderer.shadowMap.needsUpdate = true; cam.aspect = w / h; cam.updateProjectionMatrix();
    ansichten.forEach(([da, dh], i) => { stelle(cam, { ...A, blick: [A.blick[0] + da, Math.max(.05, Math.min(1.5, A.blick[1] + dh))] }, w / h, weiter); renderer.setRenderTarget(ziel); renderer.clear(); renderer.render(H.scene, cam); renderer.readRenderTargetPixels(ziel, 0, 0, w, h, px); const D = g.createImageData(w, h); for (let y = 0; y < h; y++) D.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); g.putImageData(D, i * w, 0); });
    renderer.setRenderTarget(alt); renderer.setPixelRatio(pr); renderer.setSize(gr.x, gr.y, false); ziel.dispose(); A.gruppe.removeFromParent(); A.frei(); return canvas;
  };
}
export { OrbitControls };
