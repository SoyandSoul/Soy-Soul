// Angelspiel – spielbare Vorschau (Laufen, Kamera, Licht)
import * as THREE from 'three';
import { World, PixelPass, LIGHTS, createStarterMap, decodeMap, encodeMap, normalizeLook, DEFAULT_LOOK } from './shared/world.js';
import { Player, cameraPanelHTML, bindCameraPanel } from './shared/player.js';

const $ = id => document.getElementById(id);
const MAP_STORE = 'angelspiel.editor.map', LOOK_STORE = 'angelspiel.look';
const touch = matchMedia('(pointer:coarse)').matches; if (touch) document.body.classList.add('touch');

const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.BasicShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, 1, 0.1, 400);
const pix = new PixelPass(renderer), world = new World(scene);

let map, look = { ...DEFAULT_LOOK };
try { const s = localStorage.getItem(MAP_STORE); map = s ? decodeMap(s) : null; } catch (e) { map = null; }
if (!map) map = createStarterMap();
try { const l = localStorage.getItem(LOOK_STORE); if (l) look = normalizeLook(JSON.parse(l)); else if (map.look) look = normalizeLook(map.look); } catch (e) { }
world.tile = look.tile || 3; world.decoDensity = look.deco;
world.setMap(map); world.setBands(look.bands);
pix.px = look.pixel; pix.outline = look.outline; pix.levels = look.colors;
$('ttl').textContent = map.name;

const player = new Player(world, scene, world.grad); player.spawn();

let saveT;
function saveCam() { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(MAP_STORE, encodeMap(map)); } catch (e) { } }, 400); }
$('camPanel').innerHTML = cameraPanelHTML(map.camera);
const syncCam = bindCameraPanel($('camPanel'), () => map.camera, saveCam);

$('lights').innerHTML = Object.entries(LIGHTS).map(([k, L]) => `<button data-l="${k}" class="${map.light === k ? 'on' : ''}">${L.name}</button>`).join('');
$('lights').onclick = e => { const b = e.target.closest('[data-l]'); if (!b) return; world.applyLight(b.dataset.l); world._fliesPlaced = false; document.querySelectorAll('[data-l]').forEach(x => x.classList.toggle('on', x === b)); };
const toggle = (btn, pan, other) => { $(btn).onclick = () => { const open = $(pan).classList.toggle('hidden') === false; $(btn).classList.toggle('on', open); $(other.p).classList.add('hidden'); $(other.b).classList.remove('on'); }; };
toggle('bCam', 'pCam', { p: 'pLight', b: 'bLight' }); toggle('bLight', 'pLight', { p: 'pCam', b: 'bCam' });

/* Eingabe: Tastatur */
const keys = {};
addEventListener('keydown', e => { keys[e.key.toLowerCase()] = true; });
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
canvas.addEventListener('wheel', e => { e.preventDefault(); const c = map.camera; c.dist = Math.max(4, Math.min(140, c.dist * (e.deltaY > 0 ? 1.1 : 1 / 1.1))); syncCam(); saveCam(); }, { passive: false });

/* Eingabe: Touch-Joystick */
const stick = $('stick'), knob = stick.querySelector('i'), joy = { id: null, x: 0, z: 0 };
function stickMove(e) {
  const r = stick.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, max = r.width / 2 - 10;
  let dx = e.clientX - cx, dy = e.clientY - cy; const l = Math.hypot(dx, dy); if (l > max) { dx *= max / l; dy *= max / l; }
  knob.style.transform = `translate(${dx}px,${dy}px)`; joy.x = dx / max; joy.z = dy / max;
}
stick.addEventListener('pointerdown', e => { joy.id = e.pointerId; try { stick.setPointerCapture(e.pointerId); } catch (_) { } stickMove(e); });
stick.addEventListener('pointermove', e => { if (e.pointerId === joy.id) stickMove(e); });
const stickEnd = e => { if (e.pointerId !== joy.id) return; joy.id = null; joy.x = joy.z = 0; knob.style.transform = ''; };
stick.addEventListener('pointerup', stickEnd); stick.addEventListener('pointercancel', stickEnd);
let runOn = false; $('run').onclick = () => { runOn = !runOn; $('run').classList.toggle('on', runOn); };
// Zwei-Finger-Wischen auf der Szene dreht die Kamera
const tp = new Map();
canvas.addEventListener('pointerdown', e => { tp.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
canvas.addEventListener('pointermove', e => {
  const p = tp.get(e.pointerId); if (!p) return;
  if (tp.size === 1 && !touch && e.buttons) { const c = map.camera; c.yaw = ((c.yaw - (e.clientX - p.x) * 0.4) % 360 + 360) % 360; c.pitch = Math.max(8, Math.min(88, c.pitch + (e.clientY - p.y) * 0.3)); syncCam(); }
  if (tp.size === 2) { const c = map.camera; c.yaw = ((c.yaw - (e.clientX - p.x) * 0.2) % 360 + 360) % 360; c.pitch = Math.max(8, Math.min(88, c.pitch + (e.clientY - p.y) * 0.15)); syncCam(); }
  p.x = e.clientX; p.y = e.clientY;
});
const tEnd = e => { if (tp.delete(e.pointerId)) saveCam(); };
canvas.addEventListener('pointerup', tEnd); canvas.addEventListener('pointercancel', tEnd);

/* Schleife */
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); pix.setSize(w, h); }
addEventListener('resize', resize); resize();
let last = performance.now(), lastPrompt = '';
const foc = new THREE.Vector3();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  let ix = joy.x, iz = joy.z;
  if (keys.w || keys.arrowup) iz -= 1; if (keys.s || keys.arrowdown) iz += 1; if (keys.a || keys.arrowleft) ix -= 1; if (keys.d || keys.arrowright) ix += 1;
  if (keys.q || keys.e) { const c = map.camera; c.yaw = ((c.yaw + (keys.q ? 1 : -1) * 70 * dt) % 360 + 360) % 360; syncCam(); saveCam(); }
  player.input.x = ix; player.input.z = iz; player.input.run = runOn || !!keys.shift || Math.hypot(joy.x, joy.z) > 0.95 && runOn;
  const msg = player.update(dt, camera, map.camera);
  if (msg !== lastPrompt) { lastPrompt = msg; $('prompt').innerHTML = msg; $('prompt').classList.toggle('hidden', !msg); }
  world.setFocus(true, foc.set(player.x, player.y + 0.95, player.z), camera.position);
  world.update(dt, player.camT, camera);
  pix.render(scene, camera);
}
requestAnimationFrame(loop);
window.__play = { world, player, map, camera };
