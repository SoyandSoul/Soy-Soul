// Gemeinsame Bühne der Werkstatt: Schneidematte, Licht, Kamera.
import * as THREE from '../lib/three.module.min.js';
import { OrbitControls } from '../lib/OrbitControls.js';

/** Zeichenfläche und Umgebungslicht */
export function makeRenderer(stage) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch (e) {
    stage.insertAdjacentHTML('beforeend', '<p class="no3d">Dieser Browser zeigt gerade kein 3D an. Schalte in den Browser-Einstellungen die Grafik- oder Hardwarebeschleunigung ein und lade die Seite neu.</p>'); throw e;
  }
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.setClearColor(0, 0);
  stage.prepend(renderer.domElement);
  const env = (() => {
    const s = new THREE.Scene(); s.background = new THREE.Color('#454c4b');
    const p = (x, y, z, w, h, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(i, i, i), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    p(0, 8, 0, 9, 4, 3.6); p(9, 4, 5, 5, 4, 2.2); p(-9, 3, -5, 6, 3, 1.6); p(-4, 4, 9, 6, 1.2, 2.6);
    const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, .025).texture; g.dispose(); return t;
  })();
  return { renderer, env };
}
/** Vorschaubilder über dieselbe Zeichenfläche: shoot(canvas, gruppe, box) */
export function makeShoot({ renderer, env, stage, after }) {
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 10 / 7, .1, 600); sc.environment = env; const l = new THREE.DirectionalLight('#fff', 1.8); l.position.set(-6, 14, 9); sc.add(l);
  return (canvas, group, b) => {
    const c = b.getCenter(new THREE.Vector3()), r = Math.max(2.5, b.getSize(new THREE.Vector3()).length()) * 2.15; sc.add(group); cam.position.set(c.x - r * .5, c.y + r * .42, c.z + r * .74); cam.lookAt(c);
    const pr = renderer.getPixelRatio(), W = Math.min(150, stage.clientWidth), H = W * .7; canvas.width = W * pr | 0; canvas.height = H * pr | 0; renderer.shadowMap.enabled = false; renderer.setViewport(0, 0, W, H); renderer.setScissor(0, 0, W, H); renderer.setScissorTest(true); renderer.clear(); renderer.render(sc, cam);
    canvas.getContext('2d').drawImage(renderer.domElement, 0, renderer.domElement.height - canvas.height, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height); renderer.setScissorTest(false); renderer.setViewport(0, 0, stage.clientWidth, stage.clientHeight); renderer.shadowMap.enabled = true; group.removeFromParent(); after?.();
  };
}

export function makeStage(stage) {
  const { renderer, env } = makeRenderer(stage);
  const scene = new THREE.Scene(); scene.environment = env; scene.background = new THREE.Color('#17534a'); scene.fog = new THREE.Fog('#17534a', 30, 62);
  const sun = new THREE.DirectionalLight('#fff6e8', 1.9); sun.position.set(5, 13, 7); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 2, far: 30 }); sun.shadow.radius = 5; sun.shadow.bias = -.0006; sun.shadow.normalBias = .02; scene.add(sun);
  { // Schneidematte mit Zentimeterraster
    const c = document.createElement('canvas'); c.width = c.height = 1000; const g = c.getContext('2d'); g.fillStyle = '#226f62'; g.fillRect(0, 0, 1000, 1000);
    for (let i = 0; i < 10; i++) { const w = i === 0 ? 5 : i === 5 ? 3 : 1.6; g.fillStyle = `rgba(226,244,214,${i === 0 ? .62 : i === 5 ? .4 : .2})`; g.fillRect(i * 100 - w / 2, 0, w, 1000); g.fillRect(0, i * 100 - w / 2, 1000, w); }
    g.fillRect(997.5, 0, 2.5, 1000); g.fillRect(0, 997.5, 1000, 2.5);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(16, 16); t.anisotropy = 12;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), new THREE.MeshStandardMaterial({ map: t, roughness: .88, envMapIntensity: .55 })); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; scene.add(m);
  }
  const cam = new THREE.PerspectiveCamera(30, 1, .1, 200), orbit = new OrbitControls(cam, renderer.domElement);
  orbit.enableDamping = true; orbit.dampingFactor = .1; orbit.enablePan = false; orbit.minDistance = 7; orbit.maxDistance = 34; orbit.maxPolarAngle = 1.5; orbit.target.set(0, .85, 0);
  const resize = drive => {
    const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, drive ? 1.75 : 2)); renderer.setSize(w, h); cam.aspect = w / h; cam.fov = w / h < 1.1 ? 37 : 30; cam.updateProjectionMatrix();
    if (drive) { drive.camera.aspect = w / h; drive.camera.fov = w < h ? 50 : 38; drive.camera.updateProjectionMatrix(); }
  };
  return { renderer, env, scene, sun, cam, orbit, resize };
}
