// Autowerkstatt: Baukasten-Editor mit Garage und Testfahrt.
import * as THREE from '../lib/three.module.min.js';
import { OrbitControls } from '../lib/OrbitControls.js';
import { TransformControls } from '../lib/TransformControls.js';
import { buildCar, normalize, encode, decode, randomCar, catOf, isBody, CATEGORIES, STATS, BUDGET, PRESETS, LIMITS } from '../shared/car.js';
import { deriveParams } from '../shared/physics.js';
import { Drive } from './testfahrt.js';

const $ = id => document.getElementById(id), stage = $('stage'), pane = $('pane');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('tischdrift.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('tischdrift.' + k, JSON.stringify(v)); return true; } catch { return false; } } };
const clone = o => JSON.parse(JSON.stringify(o));

// ---------- Zustand ----------
let car = normalize(store.get('entwurf', PRESETS[0])), past = [], future = [], tab = 'teile', cat = 'front', axle = 'both', tool = 'move', open = false, driving = false;
const saved = () => JSON.stringify(car);
let mark = saved();
// Änderung abschließen: für Rückgängig merken und als Entwurf sichern
function commit() { const now = saved(); if (now === mark) return; past.push(mark); if (past.length > 80) past.shift(); future = []; mark = now; store.set('entwurf', car); btns(); thumbs(); }
function btns() { $('undo').disabled = !past.length; $('redo').disabled = !future.length; }
function jump(from, to) { if (!from.length) return; to.push(mark); mark = from.pop(); car = normalize(JSON.parse(mark)); store.set('entwurf', car); btns(); refresh(); }
const keys = () => cat === 'wheel' ? (axle === 'both' ? ['wheelF', 'wheelR'] : [axle]) : [cat];
const part = () => car.parts[keys()[0]];

// ---------- 3D ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.setClearColor(0, 0);
stage.prepend(renderer.domElement);
const env = (() => {
  const s = new THREE.Scene(); s.background = new THREE.Color('#454c4b');
  const p = (x, y, z, w, h, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(i, i, i), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  p(0, 8, 0, 9, 4, 3.6); p(9, 4, 5, 5, 4, 2.2); p(-9, 3, -5, 6, 3, 1.6); p(-4, 4, 9, 6, 1.2, 2.6);
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, .025).texture; g.dispose(); return t;
})();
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
let need = true; const dirty = () => { need = true; }; orbit.addEventListener('change', dirty);

let model;
function rebuild() { model?.dispose(); model = buildCar(car); scene.add(model.group); dirty(); if (open && !gizmo.dragging) placeGizmo(); }
let queued = false; const rebuildSoon = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; rebuild(); }); };

// Drei-Achsen-Griffe: arbeiten an einem Stellvertreter, der Bauplan wird daraus berechnet
const proxy = new THREE.Object3D(), gizmo = new TransformControls(cam, renderer.domElement); scene.add(proxy, gizmo.getHelper()); gizmo.setSize(matchMedia('(pointer: coarse)').matches ? 1.15 : .9);
gizmo.addEventListener('change', dirty);
gizmo.setColors?.('#ff5a4d', '#5fe08a', '#5aa9ff', '#ffe15a');
let g0 = null;
function placeGizmo() {
  const show = open && tab === 'teile' && !driving, key = keys()[0], o = model.parts[key]?.obj; if (!show || !o) { gizmo.detach(); return dirty(); }
  const q = car.parts[key]; model.group.updateMatrixWorld(true);
  if (isBody(key)) { const b = new THREE.Box3().setFromObject(o); b.getCenter(proxy.position); proxy.position.z = 0; proxy.position.y = b.max.y + .1; } else o.getWorldPosition(proxy.position);
  proxy.rotation.set(...q.r); proxy.scale.fromArray(q.s); gizmo.attach(proxy);
  gizmo.setMode(isBody(key) ? 'scale' : { move: 'translate', turn: 'rotate', size: 'scale' }[tool]); gizmo.setSpace(tool === 'size' ? 'local' : 'world'); dirty();
}
gizmo.addEventListener('dragging-changed', e => { orbit.enabled = !e.value; if (e.value) g0 = { pos: proxy.position.clone(), p: keys().map(k => car.parts[k].p.slice()) }; else { g0 = null; car = normalize(car); rebuild(); sliders(); commit(); } });
gizmo.addEventListener('objectChange', () => {
  if (!g0) return; const d = proxy.position.clone().sub(g0.pos).toArray(), ks = keys(), mode = gizmo.getMode();
  ks.forEach((k, n) => { const q = car.parts[k]; if (mode === 'translate') q.p = g0.p[n].map((v, i) => k === 'wheelR' && ks.length > 1 && i === 0 ? v - d[i] : v + d[i]); if (mode === 'rotate') q.r = [proxy.rotation.x, proxy.rotation.y, proxy.rotation.z]; if (mode === 'scale') { q.s = proxy.scale.toArray(); if (cat === 'wheel') q.s[1] = q.s[0] = Math.abs(q.s[0] - q.s[1]) > .001 ? (Math.abs(q.s[0] - 1) > Math.abs(q.s[1] - 1) ? q.s[0] : q.s[1]) : q.s[0]; } });
  car = normalize(car); live(); sliders();
});
// Anbauteile direkt bewegen, bei Karosserie und Rädern neu bauen
function live() {
  if (isBody(cat) || cat === 'wheel') return rebuildSoon();
  const q = car.parts[cat]; for (const a of model.parts[cat]?.adjs || []) { a.position.fromArray(q.p); a.rotation.set(...q.r); a.scale.fromArray(q.s); } dirty();
}

// Teil im Bild antippen
const ray = new THREE.Raycaster(); let down = null;
renderer.domElement.addEventListener('pointerdown', e => { down = driving || gizmo.axis ? null : [e.clientX, e.clientY, performance.now()]; });
renderer.domElement.addEventListener('pointerup', e => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 9 || performance.now() - down[2] > 500) return;
  const r = renderer.domElement.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), cam);
  const h = ray.intersectObject(model.group, true).find(x => x.object.userData.part); if (!h) return;
  const k = h.object.userData.part; tab = 'teile'; cat = catOf(k); if (cat === 'wheel' && axle !== 'both') axle = k; flash(k); render();
});
let glow = null;
function flash(k) { const ms = new Set(); model.group.traverse(o => { if (o.isMesh && catOf(o.userData.part || '') === catOf(k)) for (const m of [o.material].flat()) if (m.emissive) ms.add(m); }); const list = [...ms].map(m => [m, m.emissive.clone(), m.emissiveIntensity]); glow?.(); let t = performance.now(); const end = () => { for (const [m, c, i] of list) { m.emissive.copy(c); m.emissiveIntensity = i; } glow = null; dirty(); }; glow = end; for (const [m] of list) { m.emissive.set('#ff6a3d'); m.emissiveIntensity = .55; } dirty(); setTimeout(() => glow === end && end(), 260); }

// ---------- Vorschaubilder ----------
const tScene = new THREE.Scene(); tScene.environment = env; const tSun = new THREE.DirectionalLight('#fff', 1.7); tSun.position.set(5, 12, 7); tScene.add(tSun);
const tCam = new THREE.PerspectiveCamera(26, 10 / 7, .1, 100);
// Blickwinkel je Teil: [Drehung, Höhe, Abstand, Ziel(auto)]
const VIEW = { front: [.95, .3, 14, d => [d.front - 1.6, .8, 0]], mid: [.62, .36, 17, () => [0, 1.1, 0]], rear: [-1.0, .34, 14.5, d => [d.back + 1.7, .95, 0]], head: [1.12, .16, 8.5, d => [d.front - .7, .95, .3]], tail: [-1.12, .2, 8.5, d => [d.back + .6, .95, .3]], fender: [.35, .2, 10, d => [d.front - 1.6, .75, .8]], wheel: [.18, .1, 7.5, d => [d.front - 1.5, .62, 1]], exhaust: [-.9, .16, 11, d => [d.back + 1.4, .8, .3]], spoiler: [-.85, .42, 13, d => [d.back + 1.2, 1.4, 0]], all: [.72, .36, 18.5, () => [0, .85, 0]] };
const jobs = []; let jobId = 0;
function shoot(canvas, spec, view) {
  const m = buildCar(spec, { shadows: false }), [a, e, r0, at] = VIEW[view], r = r0 * (view === 'all' || view === 'mid' ? .92 : .74), t = at(m.dims); tScene.add(m.group);
  tCam.position.set(t[0] + Math.sin(a) * Math.cos(e) * r, t[1] + Math.sin(e) * r, t[2] + Math.cos(a) * Math.cos(e) * r); tCam.lookAt(...t);
  const pr = renderer.getPixelRatio(), W = Math.min(150, stage.clientWidth), H = W * .7, sh = renderer.shadowMap.enabled; canvas.width = W * pr | 0; canvas.height = H * pr | 0;
  renderer.shadowMap.enabled = false; renderer.setViewport(0, 0, W, H); renderer.setScissor(0, 0, W, H); renderer.setScissorTest(true); renderer.clear(); renderer.render(tScene, tCam);
  canvas.getContext('2d').drawImage(renderer.domElement, 0, renderer.domElement.height - canvas.height, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
  renderer.setScissorTest(false); renderer.setViewport(0, 0, stage.clientWidth, stage.clientHeight); renderer.shadowMap.enabled = sh; m.dispose(); dirty();
}
function thumbs() {
  jobs.length = 0; if (tab !== 'teile' || open) return;
  pane.querySelectorAll('.var').forEach(b => { const s = clone(car); for (const k of cat === 'wheel' ? keys() : [cat]) s.parts[k] = { ...s.parts[k], id: b.dataset.id }; jobs.push([b.firstChild, s, cat]); });
}

// ---------- Bedienfeld ----------
const COLORS = ['#e8432b', '#f0793a', '#f2b705', '#8fbf3f', '#2e7d5b', '#1a9c8c', '#7fd0d6', '#1f4fa3', '#6b4fb3', '#d64f86', '#f4f2ec', '#9aa1a8', '#22262b'];
const AX = ['#e2483b', '#2f9e55', '#2f7fe0'], pct = v => Math.round(v * 100) + ' %', cm = v => (v > 0 ? '+' : '') + v.toFixed(2).replace('.', ',').replace('-', '−'), deg = v => Math.round(v * 57.2958) + '°';
const swatches = (cur, attr, none) => `<div class="row colors">${none ? `<button class="sw none" data-${attr}="" aria-pressed="${!cur}">Wie Auto</button>` : ''}${COLORS.map(c => `<button class="sw" style="--k:${c}" data-${attr}="${c}" aria-label="Farbe ${c}" aria-pressed="${c === cur}"></button>`).join('')}<label class="sw any" aria-label="Eigene Farbe"><input type="color" data-${attr}pick value="${cur || car.color.body}"></label></div>`;
const chips = (list, cur, attr) => `<div class="row">${list.map(([id, n]) => `<button class="chip" data-${attr}="${id}" aria-pressed="${id === cur}">${n}</button>`).join('')}</div>`;
const fill = i => i.style.setProperty('--f', (i.value - i.min) / (i.max - i.min) * 100 + '%');
const slider = (id, name, v, a, b, step, ax) => `<label class="sl" ${ax ? `style="--ax:${ax}"` : ''}><b>${ax ? '<i></i>' : ''}${name}</b><input type="range" data-sl="${id}" min="${a}" max="${b}" step="${step}" value="${v}"><output></output></label>`;

function axes() {
  const q = part(), w = cat === 'wheel', b = isBody(cat), L = LIMITS;
  if (b) return [0, 1, 2].map(i => slider('s' + i, ['Länge', 'Höhe', 'Breite'][i], q.s[i], ...L.bodyS, .01, AX[i])).join('');
  if (w && tool === 'size') return slider('s0', 'Größe', q.s[0], ...L.wheelS, .01, AX[0]) + slider('s2', 'Breite', q.s[2], ...L.wheelW, .01, AX[2]) + slider('ride', 'Fahrhöhe', car.ride, ...L.ride, .01, AX[1]);
  if (tool === 'move') { const m = w ? L.wheelP : L.p; return ['Vor, zurück', 'Hoch, tief', 'Außen, innen'].map((n, i) => slider('p' + i, ['Längs', 'Hoch', 'Seitlich'][i], q.p[i], -m, m, .01, AX[i])).join(''); }
  if (tool === 'turn') return [0, 1, 2].map(i => slider('r' + i, ['Rollen', 'Drehen', 'Neigen'][i], q.r[i], -L.r, L.r, .01, AX[i])).join('');
  return [0, 1, 2].map(i => slider('s' + i, ['Länge', 'Höhe', 'Breite'][i], q.s[i], ...L.s, .01, AX[i])).join('');
}
function sliders() {
  pane.querySelectorAll('[data-sl]').forEach(i => { const id = i.dataset.sl, k = id[0], n = +id[1], v = id === 'ride' ? car.ride : part()[k][n]; if (document.activeElement !== i || gizmo.dragging) i.value = v; fill(i); i.nextElementSibling.textContent = id === 'ride' || k === 'p' ? cm(v) : k === 'r' ? deg(v) : pct(v); });
}
function statsHTML() {
  const left = BUDGET - STATS.filter(s => s.budget).reduce((a, s) => a + car.stats[s.key], 0);
  return `<div class="budget"><span>${left === 1 ? '1 Punkt' : left + ' Punkte'} frei</span><span class="pips">${Array.from({ length: BUDGET }, (_, i) => `<i class="${i < BUDGET - left ? 'on' : ''}"></i>`).join('')}</span></div>` +
    STATS.map(s => `<div class="stat"><label class="sl"><b>${s.name}</b><input type="range" data-stat="${s.key}" min="${s.budget ? 1 : 0}" max="10" step="1" value="${car.stats[s.key]}"><output>${car.stats[s.key]}</output></label><div class="ends"><span>${s.lo}</span><span>${s.hi}</span></div></div>`).join('');
}
function factsHTML() { const p = deriveParams(car.stats); return `<div>${Math.round(p.topSpeed)} cm/s<small>Spitze</small></div><div>${p.accel.toFixed(1).replace('.', ',')} s<small>bis 80 % Tempo</small></div><div>${model.dims.length.toFixed(1).replace('.', ',')} cm<small>Länge</small></div>`; }
function statInput(root, i) {
  const k = i.dataset.stat, s = STATS.find(x => x.key === k); let v = +i.value;
  if (s.budget) { const m = BUDGET - STATS.filter(x => x.budget && x.key !== k).reduce((a, x) => a + car.stats[x.key], 0); if (v > m) { v = m; toast('Keine Punkte mehr frei. Nimm erst woanders welche weg.'); } }
  car.stats[k] = v; i.value = v; i.nextElementSibling.textContent = v; fill(i);
  const left = BUDGET - STATS.filter(x => x.budget).reduce((a, x) => a + car.stats[x.key], 0); root.querySelector('.budget span').textContent = (left === 1 ? '1 Punkt' : left + ' Punkte') + ' frei'; root.querySelectorAll('.pips i').forEach((p, n) => p.classList.toggle('on', n < BUDGET - left));
  const f = pane.querySelector('.facts'); if (f) f.innerHTML = factsHTML(); if (driving) drive.setStats(car.stats);
}

function render() {
  document.querySelectorAll('.tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === tab));
  const keep = pane.querySelector('.cats')?.scrollLeft || 0; let h = '';
  if (tab === 'teile') {
    const C = CATEGORIES.find(c => c.key === cat), id = part().id;
    h = `<div class="row cats">${CATEGORIES.map(c => `<button class="chip" data-cat="${c.key}" aria-pressed="${c.key === cat}">${c.name}</button>`).join('')}</div>`;
    if (!open) h += `<div class="row vars scrollx">${C.list.map(v => `<button class="var" data-id="${v.id}" aria-pressed="${v.id === id}"><canvas></canvas>${v.name}</button>`).join('')}</div><div class="adj"><div class="bar"><button class="chip" data-open="1">${C.name} anpassen</button></div></div>`;
    else {
      const none = id === 'kein' || id === 'glatt', tools = cat === 'wheel' ? [['move', 'Verschieben'], ['size', 'Größe']] : [['move', 'Verschieben'], ['turn', 'Drehen'], ['size', 'Größe']]; if (cat === 'wheel' && tool === 'turn') tool = 'move';
      h += `<div class="adj"><div class="bar"><button class="chip" data-open="0">Zurück zur Auswahl</button><button class="link" data-reset>Zurücksetzen</button></div>${cat === 'wheel' ? `<div class="seg">${[['both', 'Alle Räder'], ['wheelF', 'Vorn'], ['wheelR', 'Hinten']].map(([k, n]) => `<button data-axle="${k}" aria-pressed="${k === axle}">${n}</button>`).join('')}</div>` : ''}${none ? '<p class="note">Hier gibt es nichts anzupassen. Wähle zuerst ein Teil aus.</p>' : `${isBody(cat) ? '<p class="note">Front, Mittelteil und Heck bleiben verbunden. Darum ändern die Griffe hier Länge, Höhe und Breite.</p>' : `<div class="seg">${tools.map(([k, n]) => `<button data-tool="${k}" aria-pressed="${k === tool}">${n}</button>`).join('')}</div>`}<div>${axes()}</div>`}</div>`;
      if (!none && !['head', 'tail', 'exhaust'].includes(cat)) h += `<p class="lab">Eigene Farbe für dieses Teil</p>${swatches(part().c, 'pc', true)}`;
    }
  } else if (tab === 'farbe') {
    h = `<p class="lab">Lack</p>${swatches(car.color.body, 'body')}<p class="lab">Oberfläche</p>${chips([['glanz', 'Glanz'], ['metallic', 'Metallic'], ['matt', 'Matt']], car.finish, 'finish')}<p class="lab">Streifen und Dach</p>${chips([['kein', 'Ohne'], ['mitte', 'Mitte'], ['doppel', 'Doppelt'], ['seite', 'Versetzt'], ['dach', 'Dach']], car.stripe, 'stripe')}<p class="lab">Zweitfarbe</p>${swatches(car.color.second, 'second')}<p class="lab">Startnummer</p><div class="row"><input class="num" id="number" maxlength="2" value="${esc(car.number)}" placeholder="–" aria-label="Startnummer" autocomplete="off"></div><p class="lab">Felgen</p>${swatches(car.color.rim, 'rim')}<p class="lab">Scheiben</p>${swatches(car.color.glass, 'glass')}`;
  } else h = statsHTML() + `<div class="facts">${factsHTML()}</div>`;
  pane.innerHTML = h; const cs = pane.querySelector('.cats'); if (cs) { cs.scrollLeft = keep; const on = cs.querySelector('[aria-pressed=true]'); if (on.offsetLeft < cs.scrollLeft || on.offsetLeft + on.offsetWidth > cs.scrollLeft + cs.clientWidth) cs.scrollLeft = on.offsetLeft - 14; const v = pane.querySelector('.var[aria-pressed=true]'); if (v) v.parentNode.scrollLeft = v.offsetLeft - 14; }
  pane.querySelectorAll('input[type=range]').forEach(fill); if (tab === 'teile' && open) sliders();
  placeGizmo(); thumbs();
}
function refresh() { $('name').value = car.name; rebuild(); render(); }

pane.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.cat) { cat = d.cat; if (d.cat !== 'wheel') axle = 'both'; render(); flash(cat === 'wheel' ? 'wheelF' : cat); }
  else if (d.id) { for (const k of keys()) car.parts[k].id = d.id; car = normalize(car); rebuild(); pane.querySelectorAll('.var').forEach(v => v.setAttribute('aria-pressed', v === b)); commit(); }
  else if (d.open) { open = d.open === '1'; pane.scrollTop = 0; render(); }
  else if (d.tool) { tool = d.tool; render(); }
  else if (d.axle) { axle = d.axle; render(); }
  else if ('reset' in d) { for (const k of keys()) { const q = car.parts[k]; q.p = [0, 0, 0]; q.r = [0, 0, 0]; q.s = [1, 1, 1]; delete q.c; } if (cat === 'wheel') car.ride = 0; rebuild(); render(); commit(); }
  else if ('pc' in d) { for (const k of keys()) d.pc ? car.parts[k].c = d.pc : delete car.parts[k].c; again(b); }
  else for (const k of ['body', 'second', 'rim', 'glass']) if (d[k]) { car.color[k] = d[k]; again(b); }
  if (d.finish) { car.finish = d.finish; again(b); } if (d.stripe) { car.stripe = d.stripe; again(b); }
});
const again = b => { rebuild(); b?.parentNode.querySelectorAll('[aria-pressed]').forEach(x => x.setAttribute('aria-pressed', x === b)); commit(); };
pane.addEventListener('input', e => {
  const i = e.target, d = i.dataset;
  if (d.sl) { const v = +i.value; if (d.sl === 'ride') car.ride = v; else for (const k of keys()) car.parts[k][d.sl[0]][+d.sl[1]] = cat === 'wheel' && k === 'wheelR' && axle === 'both' && d.sl === 'p0' ? -v : v; if (cat === 'wheel') for (const k of keys()) car.parts[k].s[1] = car.parts[k].s[0]; sliders(); live(); if (!isBody(cat)) placeGizmo(); }
  else if (d.stat) statInput(pane, i);
  else if (i.id === 'number') { i.value = i.value.replace(/[^0-9a-z]/gi, '').toUpperCase(); car.number = i.value; rebuildSoon(); }
  else if (i.type === 'color') { for (const k of ['body', 'second', 'rim', 'glass']) if (k + 'pick' in d) car.color[k] = i.value; if ('pcpick' in d) for (const k of keys()) car.parts[k].c = i.value; rebuildSoon(); }
});
pane.addEventListener('change', () => { car = normalize(car); commit(); });
document.querySelector('.tabs').addEventListener('click', e => { const t = e.target.dataset.tab; if (t) { tab = t; pane.scrollTop = 0; render(); } });
$('undo').onclick = () => jump(past, future); $('redo').onclick = () => jump(future, past);
addEventListener('keydown', e => { if (driving || /INPUT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range') return; if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); $(e.shiftKey ? 'redo' : 'undo').click(); } if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); $('redo').click(); } });
$('name').oninput = e => { car.name = e.target.value; }; $('name').onchange = e => { car = normalize(car); e.target.value = car.name; commit(); }; $('name').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
$('dice').onclick = () => { const s = car.stats; car = randomCar(); car.stats = s; refresh(); commit(); };
let tt; const toast = t => { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('on'), 2400); };

// ---------- Garage ----------
let mine = store.get('garage', []); if (!Array.isArray(mine)) mine = [];
const X = '<svg class="i" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>';
function garage() {
  $('mine').innerHTML = `<p class="dh2">Meine Autos</p><div class="cars">${mine.map((c, i) => `<div class="carc"><button data-mine="${i}"><canvas></canvas><span>${esc(c.name)}</span></button><button class="del" data-del="${i}" aria-label="${esc(c.name)} löschen">${X}</button></div>`).join('')}</div><div class="code" style="padding-top:4px"><div><button class="p" data-save>„${esc(car.name)}“ speichern</button></div></div>`;
  $('pre').innerHTML = PRESETS.map((c, i) => `<div class="carc"><button data-pre="${i}"><canvas></canvas><span>${esc(c.name)}</span></button></div>`).join(''); $('code').value = encode(car);
  jobs.length = 0; $('mine').querySelectorAll('canvas').forEach((c, i) => jobs.push([c, mine[i], 'all'])); $('pre').querySelectorAll('canvas').forEach((c, i) => jobs.push([c, PRESETS[i], 'all']));
}
const load = c => { car = normalize(c); refresh(); commit(); $('dlg').close(); };
$('garage').onclick = () => { garage(); $('dlg').showModal(); $('dlg').scrollTop = 0; }; $('dclose').onclick = () => $('dlg').close(); $('dlg').addEventListener('close', thumbs);
$('dlg').addEventListener('click', e => {
  if (e.target === $('dlg')) return $('dlg').close(); const b = e.target.closest('button'), d = b?.dataset; if (!d) return;
  if (d.mine) load(mine[d.mine]); if (d.pre) load(PRESETS[d.pre]);
  if (d.del) { const [gone] = mine.splice(+d.del, 1); store.set('garage', mine); garage(); toast(`„${gone.name}“ gelöscht`); }
  if ('save' in d) { const i = mine.findIndex(c => c.name === car.name); i < 0 ? mine.unshift(clone(car)) : mine[i] = clone(car); const ok = store.set('garage', mine); garage(); toast(ok ? `„${car.name}“ gespeichert` : 'Speichern geht in diesem Browser nicht. Nimm den Autocode.'); }
});
$('copy').onclick = async () => { const t = $('code'); t.value = encode(car); try { await navigator.clipboard.writeText(t.value); toast('Autocode kopiert'); } catch { t.focus(); t.select(); toast('Code ist markiert, bitte kopieren'); } };
$('paste').onclick = () => { const c = decode($('code').value); c ? (load(c), toast(`„${c.name}“ geladen`)) : toast('Das ist kein gültiger Autocode'); };

// ---------- Testfahrt ----------
let drive; const inp = { throttle: 0, brake: 0, steer: 0, handbrake: 0 }, K = {}, touch = { steer: 0, stop: 0, drift: 0 }; let auto = false;
const coarse = matchMedia('(pointer: coarse)').matches; $('hint').textContent = coarse ? 'Lenken tippen und los, Gas kommt von selbst' : 'Pfeiltasten fahren, Leertaste driften';
function setDriving(on) {
  driving = on; document.body.classList.toggle('driving', on); $('hud').hidden = !on; $('live').hidden = true; orbit.enabled = !on; jobs.length = 0; for (const k in K) K[k] = 0; setSt(0); touch.stop = touch.drift = 0;
  if (on) { drive ??= new Drive(env); drive.setCar(car); drive.start(); gizmo.detach(); auto = false; $('hint').hidden = false; } else { commit(); render(); } resize(); dirty();
}
$('drive').onclick = () => { document.activeElement?.blur(); setDriving(true); }; $('end').onclick = () => setDriving(false);
$('tune').onclick = () => { const l = $('live'); l.hidden = !l.hidden; if (!l.hidden) { l.innerHTML = statsHTML(); l.querySelectorAll('input').forEach(fill); } }; $('live').addEventListener('input', e => e.target.dataset.stat && statInput($('live'), e.target)); $('live').addEventListener('change', e => { commit(); e.target.blur(); });
const MAP = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', Space: 's', ShiftLeft: 's' };
addEventListener('keydown', e => { if (!driving) return; if (e.key === 'Escape') return setDriving(false); const k = MAP[e.code]; if (k) { K[k] = 1; auto = false; e.preventDefault(); } }); addEventListener('keyup', e => { const k = MAP[e.code]; if (k) K[k] = 0; }); addEventListener('blur', () => { for (const k in K) K[k] = 0; });
const sp = $('steer'), [kl, kr] = sp.children, setSt = v => { touch.steer = v; kl.classList.toggle('on', v > 0); kr.classList.toggle('on', v < 0); }; let sid = null;
const stm = e => { const r = sp.getBoundingClientRect(); setSt(e.clientX < r.left + r.width / 2 ? 1 : -1); };
sp.addEventListener('pointerdown', e => { sid = e.pointerId; sp.setPointerCapture(sid); auto = true; stm(e); e.preventDefault(); }); sp.addEventListener('pointermove', e => e.pointerId === sid && stm(e)); for (const t of ['pointerup', 'pointercancel']) sp.addEventListener(t, e => { if (e.pointerId === sid) { sid = null; setSt(0); } });
for (const [id, k] of [['pstop', 'stop'], ['pdrift', 'drift']]) { const b = $(id); b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); touch[k] = 1; auto = true; b.classList.add('on'); e.preventDefault(); }); for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, () => { touch[k] = 0; b.classList.remove('on'); }); }
stage.addEventListener('contextmenu', e => e.preventDefault());
const bars = document.querySelectorAll('.meter i'), degEl = $('deg');
function hud() {
  if (inp.throttle && !$('hint').hidden) $('hint').hidden = true;
  const k = drive.car, t = k.drifting ? k.driftTime : 0, P = drive.params.stages; bars.forEach((b, i) => b.style.setProperty('--p', Math.max(0, Math.min(1, (t - (P[i - 1] || 0)) / (P[i] - (P[i - 1] || 0)))).toFixed(2)));
  const s = k.boost > .05 ? 'Boost!' : k.drifting ? Math.abs(Math.round(k.slip * 57.3)) + '°' : ''; if (degEl.textContent !== s) degEl.textContent = s;
}

// ---------- Bild ----------
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, driving ? 1.75 : 2)); renderer.setSize(w, h); cam.aspect = w / h; cam.fov = w / h < 1.1 ? 37 : 30; cam.updateProjectionMatrix(); if (drive) { drive.camera.aspect = w / h; drive.camera.fov = w < h ? 50 : 38; drive.camera.updateProjectionMatrix(); } dirty();
}
new ResizeObserver(resize).observe(stage);
let lt = 0;
function frame(t) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (t - lt) / 1000 || 0); lt = t;
  if (driving) { inp.steer = (K.l ? 1 : 0) - (K.r ? 1 : 0) || touch.steer; inp.brake = K.d || touch.stop ? 1 : 0; inp.throttle = inp.brake ? 0 : K.u || auto ? 1 : 0; inp.handbrake = K.s || touch.drift ? 1 : 0; drive.update(dt, inp); renderer.render(drive.scene, drive.camera); hud(); return; }
  if (jobs.length && !glow && !gizmo.dragging) { const [c, s, v] = jobs.shift(); if (c.isConnected) shoot(c, s, v); }
  orbit.update(); if (need) { need = false; renderer.render(scene, cam); }
}
resize(); { const f = stage.clientWidth / stage.clientHeight < 1.1 ? 15.5 : 16.5; cam.position.set(Math.sin(.78) * Math.cos(.4) * f, Math.sin(.4) * f + .8, Math.cos(.78) * Math.cos(.4) * f); }
btns(); refresh(); requestAnimationFrame(frame);
document.fonts?.load('800 40px Bricolage').then(() => car.number && rebuild()).catch(() => {});
window.werkstatt = { get car() { return car; }, get model() { return model; }, get drive() { return drive; }, inp, gizmo, cam };
