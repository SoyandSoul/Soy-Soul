// Autowerkstatt: Baukasten-Editor mit Garage und Testfahrt.
import * as THREE from '../lib/three.module.min.js';
import { TransformControls } from '../lib/TransformControls.js';
import { buildCar, normalize, encode, decode, randomCar, catOf, isBody, CATEGORIES, STATS, BUDGET, PRESETS, LIMITS, TINTS, REGLER, reglerFuer, hatDach } from '../shared/car.js?v=0.15';
import { deriveParams } from '../shared/physics.js?v=0.15';
import { PROPS } from '../shared/props.js?v=0.15';
import { makeStage } from './buehne.js?v=0.15';
import { setupDrive } from './fahren.js?v=0.15';
import { store } from './speicher.js?v=0.15';
import { MOTOREN, motorId } from '../shared/motor.js?v=0.15';
import { setupKonto } from './konto.js?v=0.15';
import { geminiDialog } from './gemini.js?v=0.15';
import { insSpiel } from './insspiel.js?v=0.15';
import { offeneTeile, schreibeTeile, teileFertig, probiere, raeume, speichere, loesche } from './eigeneteile.js?v=0.15';
import { pruefePaket } from '../shared/paketpruefung.js?v=0.15';
import { VERSION } from '../shared/version.js?v=0.15';

const $ = id => document.getElementById(id), stage = $('stage'), pane = $('pane');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const clone = o => JSON.parse(JSON.stringify(o));

// ---------- Zustand ----------
let car = normalize(store.get('entwurf', PRESETS[0])), past = [], future = [], tab = 'teile', cat = 'front', axle = 'both', tool = 'move', open = false;
const saved = () => JSON.stringify(car);
let mark = saved();
// Änderung abschließen: für Rückgängig merken und als Entwurf sichern
function commit() { const now = saved(); if (now === mark) return; past.push(mark); if (past.length > 80) past.shift(); future = []; mark = now; store.set('entwurf', car); btns(); thumbs(); }
function btns() { $('undo').disabled = !past.length; $('redo').disabled = !future.length; }
function jump(from, to) { if (!from.length) return; to.push(mark); mark = from.pop(); car = normalize(JSON.parse(mark)); store.set('entwurf', car); btns(); refresh(); }
const keys = () => cat === 'wheel' ? (axle === 'both' ? ['wheelF', 'wheelR'] : [axle]) : [cat];
const part = () => car.parts[keys()[0]];

// ---------- 3D ----------
const { renderer, env, scene, cam, orbit, resize: fit } = makeStage(stage);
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
  const show = open && tab === 'teile' && !run.active, key = keys()[0], o = model.parts[key]?.obj; if (!show || !o) { gizmo.detach(); return dirty(); }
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
renderer.domElement.addEventListener('pointerdown', e => { down = run.active || gizmo.axis ? null : [e.clientX, e.clientY, performance.now()]; });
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
const VIEW = { front: [.95, .3, 14, d => [d.front - 1.6, .8, 0]], mid: [.62, .36, 17, () => [0, 1.1, 0]], rear: [-1.0, .34, 14.5, d => [d.back + 1.7, .95, 0]], head: [1.12, .16, 8.5, d => [d.front - .7, .95, .3]], tail: [-1.12, .2, 8.5, d => [d.back + .6, .95, .3]], fender: [.35, .2, 10, d => [d.front - 1.6, .75, .8]], wheel: [.18, .1, 7.5, d => [d.front - 1.5, .62, 1]], exhaust: [-.9, .16, 11, d => [d.back + 1.4, .8, .3]], spoiler: [-.85, .42, 13, d => [d.back + 1.2, 1.4, 0]], roof: [.7, .5, 14, d => [0, d.height - .5, 0]], all: [.72, .36, 18.5, () => [0, .85, 0]] };
const jobs = []; let jobId = 0;
function shoot(canvas, spec, view, breite = 150) {
  const m = buildCar(spec, { shadows: false }), [a, e, r0, at] = VIEW[view], r = r0 * (view === 'all' || view === 'mid' ? .92 : .74), t = at(m.dims); tScene.add(m.group);
  tCam.position.set(t[0] + Math.sin(a) * Math.cos(e) * r, t[1] + Math.sin(e) * r, t[2] + Math.cos(a) * Math.cos(e) * r); tCam.lookAt(...t);
  const pr = renderer.getPixelRatio(), W = Math.min(breite, stage.clientWidth, stage.clientHeight / .7), H = W * .7, sh = renderer.shadowMap.enabled; canvas.width = W * pr | 0; canvas.height = H * pr | 0;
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
const AX = ['#e2483b', '#2f9e55', '#2f7fe0'], pct = v => Math.round(v * 100) + ' %', cm = v => (v > 0 ? '+' : '') + v.toFixed(2).replace('.', ',').replace('-', '−'), deg = v => Math.round(v * 57.2958) + '°', stellung = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.round(Math.abs(v) * 100);
const swatches = (cur, attr, none) => `<div class="row colors">${none ? `<button class="sw none" data-${attr}="" aria-pressed="${!cur}">Wie Auto</button>` : ''}${COLORS.map(c => `<button class="sw" style="--k:${c}" data-${attr}="${c}" aria-label="Farbe ${c}" aria-pressed="${c === cur}"></button>`).join('')}<label class="sw any" aria-label="Eigene Farbe"><input type="color" data-${attr}pick value="${cur || car.color.body}"></label></div>`;
const chips = (list, cur, attr) => `<div class="row">${list.map(([id, n]) => `<button class="chip" data-${attr}="${id}" aria-pressed="${id === cur}">${n}</button>`).join('')}</div>`;
const fill = i => i.style.setProperty('--f', (i.value - i.min) / (i.max - i.min) * 100 + '%');
const slider = (id, name, v, a, b, step, ax) => `<label class="sl" ${ax ? `style="--ax:${ax}"` : ''}><b>${ax ? '<i></i>' : ''}${name}</b><input type="range" data-sl="${id}" min="${a}" max="${b}" step="${step}" value="${v}"><output></output></label>`;

function axes() {
  const q = part(), w = cat === 'wheel', b = isBody(cat), L = LIMITS;
  if (b) { // erst die Form, dann die Maße
    const f = reglerFuer(cat, q.id).map(i => { const [n, lo, hi] = REGLER[cat][i]; return `<div class="form">${slider('f' + i, n, q.f?.[i] || 0, -1, 1, .01)}<div class="ends"><span>${lo}</span><span>${hi}</span></div></div>`; }).join('');
    return f + '<div class="masse">' + [0, 1, 2].map(i => slider('s' + i, ['Länge', cat === 'mid' ? 'Dachhöhe' : 'Höhe', 'Breite'][i], q.s[i], ...(cat === 'mid' && i === 1 ? L.midH : L.bodyS), .01, AX[i])).join('') + '</div>';
  }
  if (w && tool === 'size') return slider('s0', 'Größe', q.s[0], ...L.wheelS, .01, AX[0]) + slider('s2', 'Breite', q.s[2], ...L.wheelW, .01, AX[2]) + slider('ride', 'Fahrhöhe', car.ride, ...L.ride, .01, AX[1]);
  if (tool === 'move') { const m = w ? L.wheelP : L.p; return ['Vor, zurück', 'Hoch, tief', 'Außen, innen'].map((n, i) => slider('p' + i, ['Längs', 'Hoch', 'Seitlich'][i], q.p[i], -m, m, .01, AX[i])).join(''); }
  if (tool === 'turn') return [0, 1, 2].map(i => slider('r' + i, ['Rollen', 'Drehen', 'Neigen'][i], q.r[i], -L.r, L.r, .01, AX[i])).join('');
  return [0, 1, 2].map(i => slider('s' + i, ['Länge', 'Höhe', 'Breite'][i], q.s[i], ...L.s, .01, AX[i])).join('');
}
function sliders() {
  pane.querySelectorAll('[data-sl]').forEach(i => { const id = i.dataset.sl, k = id[0], n = +id[1], v = id === 'ride' ? car.ride : part()[k]?.[n] ?? 0; if (document.activeElement !== i || gizmo.dragging) i.value = v; fill(i); i.nextElementSibling.textContent = id === 'ride' || k === 'p' ? cm(v) : k === 'r' ? deg(v) : k === 'f' ? stellung(v) : pct(v); });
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
  const f = pane.querySelector('.facts'); if (f) f.innerHTML = factsHTML(); if (run.active) run.drive.setStats(car.stats);
}

function render() {
  document.querySelectorAll('.tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === tab));
  const keep = pane.querySelector('.cats')?.scrollLeft || 0; let h = '';
  if (tab === 'teile') {
    const C = CATEGORIES.find(c => c.key === cat), id = part().id;
    h = `<div class="row cats">${CATEGORIES.map(c => `<button class="chip" data-cat="${c.key}" aria-pressed="${c.key === cat}">${c.name}</button>`).join('')}</div>`;
    if (cat === 'roof' && !hatDach(car.parts.mid.id)) h += '<p class="note ohne">Dieses Auto ist oben offen. Dachteile erscheinen, sobald es ein Dach hat.</p>';
    if (!open) h += `<div class="row vars scrollx">${C.list.map(v => `<button class="var" data-id="${v.id}" aria-pressed="${v.id === id}"><canvas></canvas>${v.name}</button>`).join('')}</div><div class="adj"><div class="bar"><button class="chip" data-open="1">${C.name} anpassen</button><button class="gstern" data-gemini>Mit Gemini bauen</button></div></div>`;
    else {
      const none = id === 'kein' || id === 'glatt', tools = cat === 'wheel' ? [['move', 'Verschieben'], ['size', 'Größe']] : [['move', 'Verschieben'], ['turn', 'Drehen'], ['size', 'Größe']]; if (cat === 'wheel' && tool === 'turn') tool = 'move';
      h += `<div class="adj"><div class="bar"><button class="chip" data-open="0">Zurück zur Auswahl</button><button class="link" data-reset>Zurücksetzen</button></div>${cat === 'wheel' ? `<div class="seg">${[['both', 'Alle Räder'], ['wheelF', 'Vorn'], ['wheelR', 'Hinten']].map(([k, n]) => `<button data-axle="${k}" aria-pressed="${k === axle}">${n}</button>`).join('')}</div>` : ''}${none ? '<p class="note">Hier gibt es nichts anzupassen. Wähle zuerst ein Teil aus.</p>' : `${isBody(cat) ? '' : `<div class="seg">${tools.map(([k, n]) => `<button data-tool="${k}" aria-pressed="${k === tool}">${n}</button>`).join('')}</div>`}<div>${axes()}</div>`}</div>`;
      if (!none && !['head', 'tail', 'exhaust'].includes(cat)) h += `<p class="lab">Eigene Farbe für dieses Teil</p>${swatches(part().c, 'pc', true)}`;
    }
  } else if (tab === 'farbe') {
    h = `<p class="lab">Lack</p>${swatches(car.color.body, 'body')}<p class="lab">Oberfläche</p>${chips([['glanz', 'Glanz'], ['metallic', 'Metallic'], ['matt', 'Matt']], car.finish, 'finish')}<p class="lab">Streifen und Dach</p>${chips([['kein', 'Ohne'], ['mitte', 'Mitte'], ['doppel', 'Doppelt'], ['seite', 'Versetzt'], ['dach', 'Dach']], car.stripe, 'stripe')}<p class="lab">Zweitfarbe</p>${swatches(car.color.second, 'second')}<p class="lab">Startnummer</p><div class="row"><input class="num" id="number" maxlength="2" value="${esc(car.number)}" placeholder="–" aria-label="Startnummer" autocomplete="off"></div><p class="lab">Felgen</p>${swatches(car.color.rim, 'rim')}<p class="lab">Scheiben</p>${chips(TINTS.map(t => [t.id, t.name]), car.glas || 'dunkel', 'tint')}<p class="lab">Scheibenfarbe</p>${swatches(car.color.glass, 'glass')}`;
  } else h = `<h3 class="lab">Motor</h3><div class="motoren">${MOTOREN.map(m => `<button data-motor="${m.id}" aria-pressed="${m.id === motorId(car)}"><b>${m.name}</b><span>${m.info}</span></button>`).join('')}</div>` + statsHTML() + `<div class="facts">${factsHTML()}</div>`;
  pane.innerHTML = h; const cs = pane.querySelector('.cats'); if (cs) { cs.scrollLeft = keep; const on = cs.querySelector('[aria-pressed=true]'); if (on.offsetLeft < cs.scrollLeft || on.offsetLeft + on.offsetWidth > cs.scrollLeft + cs.clientWidth) cs.scrollLeft = on.offsetLeft - 14; const v = pane.querySelector('.var[aria-pressed=true]'); if (v) v.parentNode.scrollLeft = v.offsetLeft - 14; }
  pane.querySelectorAll('input[type=range]').forEach(fill); if (tab === 'teile' && open) sliders();
  placeGizmo(); thumbs();
}
function refresh() { $('name').value = car.name; rebuild(); render(); }

pane.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if ('gemini' in d) return mitGemini();
  if (d.cat) { cat = d.cat; if (d.cat !== 'wheel') axle = 'both'; render(); flash(cat === 'wheel' ? 'wheelF' : cat); }
  else if (d.id) { for (const k of keys()) car.parts[k].id = d.id; car = normalize(car); rebuild(); pane.querySelectorAll('.var').forEach(v => v.setAttribute('aria-pressed', v === b)); commit(); }
  else if (d.open) { open = d.open === '1'; pane.scrollTop = 0; render(); }
  else if (d.motor) { car.motor = d.motor; pane.querySelectorAll('[data-motor]').forEach(v => v.setAttribute('aria-pressed', v === b)); commit(); run.klang.probe(d.motor, car.stats.power); }
  else if (d.tool) { tool = d.tool; render(); }
  else if (d.axle) { axle = d.axle; render(); }
  else if ('reset' in d) { for (const k of keys()) { const q = car.parts[k]; q.p = [0, 0, 0]; q.r = [0, 0, 0]; q.s = [1, 1, 1]; delete q.c; delete q.f; } if (cat === 'wheel') car.ride = 0; rebuild(); render(); commit(); }
  else if ('pc' in d) { for (const k of keys()) d.pc ? car.parts[k].c = d.pc : delete car.parts[k].c; again(b); }
  else for (const k of ['body', 'second', 'rim', 'glass']) if (d[k]) { car.color[k] = d[k]; again(b); }
  if (d.tint) { car.glas = d.tint; car = normalize(car); again(b); }
  if (d.finish) { car.finish = d.finish; again(b); } if (d.stripe) { car.stripe = d.stripe; again(b); }
});
const again = b => { rebuild(); b?.parentNode.querySelectorAll('[aria-pressed]').forEach(x => x.setAttribute('aria-pressed', x === b)); commit(); };
pane.addEventListener('input', e => {
  const i = e.target, d = i.dataset;
  if (d.sl) { let v = +i.value; if (d.sl === 'ride') car.ride = v; else if (d.sl[0] === 'f') { if (Math.abs(v) < .04) v = 0; const q = part(); (q.f ??= REGLER[cat].map(() => 0))[+d.sl[1]] = v; } else for (const k of keys()) car.parts[k][d.sl[0]][+d.sl[1]] = cat === 'wheel' && k === 'wheelR' && axle === 'both' && d.sl === 'p0' ? -v : v; if (cat === 'wheel') for (const k of keys()) car.parts[k].s[1] = car.parts[k].s[0]; sliders(); live(); if (!isBody(cat)) placeGizmo(); }
  else if (d.stat) statInput(pane, i);
  else if (i.id === 'number') { i.value = i.value.replace(/[^0-9a-z]/gi, '').toUpperCase(); car.number = i.value; rebuildSoon(); }
  else if (i.type === 'color') { for (const k of ['body', 'second', 'rim', 'glass']) if (k + 'pick' in d) car.color[k] = i.value; if ('pcpick' in d) for (const k of keys()) car.parts[k].c = i.value; rebuildSoon(); }
});
pane.addEventListener('change', () => { car = normalize(car); commit(); });
document.querySelector('.tabs').addEventListener('click', e => { const t = e.target.dataset.tab; if (t) { tab = t; pane.scrollTop = 0; render(); } });
$('undo').onclick = () => jump(past, future); $('redo').onclick = () => jump(future, past);
addEventListener('keydown', e => { if (run.active || /INPUT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range') return; if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); $(e.shiftKey ? 'redo' : 'undo').click(); } if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); $('redo').click(); } });
$('name').oninput = e => { car.name = e.target.value; }; $('name').onchange = e => { car = normalize(car); e.target.value = car.name; commit(); }; $('name').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
$('dice').onclick = () => { const s = car.stats; car = randomCar(); car.stats = s; refresh(); commit(); };

function eigenHTML() { const L = offeneTeile(); return L.length ? `<p class="dh2">Meine Gemini-Teile</p><div class="eigen">${L.map(t => `<span>${esc(t.name)}<button data-ew="${esc(t.art)}" data-eid="${esc(t.id)}" aria-label="${esc(t.name)} löschen">${X}</button></span>`).join('')}</div><p class="note enote">Sie liegen nur auf diesem Gerät. Bei Rennen gegen andere fehlen sie dort, bis du sie ins Spiel übernimmst.</p><div class="code"><div><button class="p" data-spiel>Ins Spiel übernehmen</button></div></div>` : ''; }
$('dlg').addEventListener('click', e => {
  const d = e.target.closest('button')?.dataset; if (!d) return; if ('gauto' in d) { $('dlg').close(); return mitGemini(true); }
  if (d.ew) { loesche(d.ew, d.eid); car = normalize(car); refresh(); commit(); $('garage').click(); return toast('Gelöscht'); }
  if ('spiel' in d) { $('dlg').close(); insSpiel({ punkte: offeneTeile(), bau: async lies => [{ pfad: 'shared/eigene.js', text: schreibeTeile(await lies('shared/eigene.js')) }], fertig: teileFertig }); }
});
// ---------- Mit Gemini bauen ----------
let anleitungText; const TIPP = { front: 'breite, flache Schnauze mit vier runden Lampenlöchern', mid: 'kantige Kabine mit steiler Frontscheibe und drei Seitenfenstern', rear: 'kurzes, steiles Heck mit breitem Diffusor', head: 'zwei schmale Leuchtstreifen übereinander', tail: 'drei runde Rückleuchten nebeneinander', fender: 'eckige Kastenbacken', wheel: 'sechs breite Speichen mit Schrauben', exhaust: 'zwei dicke Rohre links und rechts', spoiler: 'hoher Flügel auf schrägen Stützen', roof: 'Lampenbügel mit vier Lampen' };
function mitGemini(alsAuto = false) {
  const C = CATEGORIES.find(c => c.key === cat), basisAuto = clone(car); geminiDialog({ titel: 'Mit Gemini bauen', art: alsAuto ? 'auto' : cat, arten: [{ id: cat, name: C.name, tipp: 'Zum Beispiel: ' + TIPP[cat] }, { id: 'auto', name: 'Ganzes Auto', tipp: 'Zum Beispiel: Flacher Keil in Mint mit orangen Felgen und großem Heckflügel' }], nimmText: 'In die Werkstatt übernehmen',
    anleitung: async () => anleitungText ||= await (await fetch(new URL('./gemini/teile.txt', import.meta.url) + '?v=' + VERSION)).text(),
    auftrag: (art, w) => (art === 'auto' ? 'Ein ganzes Auto in der Liste „autos“. Entwirf dafür mindestens Front, Mittelteil und Heck neu und dazu passende Anbauteile, alles in demselben Paket.' : `Nur Teile der Art „${art}“ (${C.name}), 1 Entwurf, außer der Wunsch nennt eine andere Zahl. Keine Autos, keine Gegenstände.`) + `\nVergebene ids: ${CATEGORIES.map(c => c.key + ': ' + c.list.map(x => x.id).join(' ')).join('; ')}\n\nWunsch: ${w || 'Bau die Vorlage auf dem Bild nach.'}`,
    pruefe(j, art) { const { paket, hinweise } = pruefePaket(j); if (!paket || art === 'auto' && !paket.autos || art !== 'auto' && !Object.values({ ...paket.karosserie, ...paket.anbauteile }).length) return { ergebnis: null, hinweise: hinweise.length ? hinweise : [art === 'auto' ? 'Es ist kein Auto dabei.' : 'Es ist kein passendes Teil dabei.'] }; delete paket.gegenstaende; if (art !== 'auto') delete paket.autos; raeume(); const autos = probiere(paket, basisAuto); return { ergebnis: paket, hinweise, autos }; },
    zeige(p, canvas) { const L = probiere(p, basisAuto), zeig = p.autos ? L.slice(-p.autos.length) : L, art = Object.keys({ ...p.karosserie, ...p.anbauteile })[0], sicht = p.autos ? ['all', 'front', 'rear'] : zeig.length > 2 ? [art] : [art, 'all'], A = zeig.slice(0, 4).flatMap(c => sicht.map(v => [c, v])), sp = Math.min(2, A.length), w = 520, h = 364; canvas.width = w * sp; canvas.height = h * Math.ceil(A.length / sp); const g = canvas.getContext('2d'), k = document.createElement('canvas'); g.fillStyle = '#1f6a5e'; g.fillRect(0, 0, canvas.width, canvas.height); A.forEach(([c, v], i) => { shoot(k, c, v, w); g.drawImage(k, i % sp * w, Math.floor(i / sp) * h, w, h); }); },
    nimm(p) { probiere(p, basisAuto); if (!speichere(p)) return 'Speichern geht in diesem Browser nicht.'; raeume(); if (p.autos) car = normalize(p.autos[0]); else for (const [k, L] of Object.entries({ ...p.karosserie, ...p.anbauteile })) { for (const w of k === 'wheel' ? ['wheelF', 'wheelR'] : [k]) car.parts[w].id = L[0].id; cat = k; } car = normalize(car); refresh(); commit(); toast('Übernommen. Mit „Ins Spiel“ in der Garage bekommen es alle.'); } });
  document.querySelector('dialog.gem').addEventListener('close', () => { raeume(); render(); }, { once: true });
}

let tt; const toast = t => { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('on'), 2400); };

// ---------- Garage ----------
const stock = () => { const l = store.get('garage', []); return Array.isArray(l) ? l : []; }; let mine = stock();
const X = '<svg class="i" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>';
function garage() {
  mine = stock();
  $('mine').innerHTML = `<p class="dh2">Meine Autos</p><div class="cars">${mine.map((c, i) => `<div class="carc"><button data-mine="${i}"><canvas></canvas><span>${esc(c.name)}</span></button><button class="del" data-del="${i}" aria-label="${esc(c.name)} löschen">${X}</button></div>`).join('')}</div><div class="code" style="padding-top:4px"><div><button class="p" data-save>„${esc(car.name)}“ speichern</button><button data-gauto>Auto von Gemini bauen lassen</button></div></div>${eigenHTML()}`;
  $('pre').innerHTML = PRESETS.map((c, i) => `<div class="carc"><button data-pre="${i}"><canvas></canvas><span>${esc(c.name)}</span></button></div>`).join(''); $('code').value = encode(car);
  jobs.length = 0; $('mine').querySelectorAll('canvas').forEach((c, i) => jobs.push([c, mine[i], 'all'])); $('pre').querySelectorAll('canvas').forEach((c, i) => jobs.push([c, PRESETS[i], 'all']));
}
const load = c => { car = normalize(c); refresh(); commit(); $('dlg').close(); };
$('garage').onclick = () => { garage(); $('dlg').showModal(); $('dlg').scrollTop = 0; }; $('dclose').onclick = () => $('dlg').close(); $('dlg').addEventListener('close', thumbs);
$('dlg').addEventListener('click', e => {
  if (e.target === $('dlg')) return $('dlg').close(); const b = e.target.closest('button'), d = b?.dataset; if (!d) return;
  if (d.mine) load(mine[d.mine]); if (d.pre) load(PRESETS[d.pre]);
  if (d.del) { const gone = mine[+d.del]; mine = stock().filter(c => c.name !== gone.name); store.set('garage', mine); garage(); toast(`„${gone.name}“ gelöscht`); }
  if ('save' in d) { mine = stock(); const i = mine.findIndex(c => c.name === car.name); i < 0 ? mine.unshift(clone(car)) : mine[i] = clone(car); const ok = store.set('garage', mine); garage(); toast(ok ? `„${car.name}“ gespeichert` : 'Speichern geht in diesem Browser nicht. Nimm den Autocode.'); }
});
$('copy').onclick = async () => { const t = $('code'); t.value = encode(car); try { await navigator.clipboard.writeText(t.value); toast('Autocode kopiert'); } catch { t.focus(); t.select(); toast('Code ist markiert, bitte kopieren'); } };
$('paste').onclick = () => { const c = decode($('code').value); c ? (load(c), toast(`„${c.name}“ geladen`)) : toast('Das ist kein gültiger Autocode'); };

// ---------- Testfahrt ----------
const parked = name => PROPS.find(p => p.name === name);
const run = setupDrive({ stage, renderer, env, getCar: () => car,
  getProps: () => [['Boostfeld', -38, 32, 0], ['Sprungschanze', -8, 32, 0], ['Bücherbrücke', 14, -42, Math.PI], ['Schwungschanze', 66, -2, Math.PI / 2], ['Tintenfleck', -66, -8, 0], ['Pylone', 30, 33, 0], ['Pylone', 34, 29, 0], ['Pylone', 34, 37, 0]].map(([n, x, z, yaw]) => ({ prop: parked(n), x, z, yaw })),
  values: { html: statsHTML, ready: r => r.querySelectorAll('input').forEach(fill), input: (r, el) => el.dataset.stat && statInput(r, el), done: () => commit() },
  onStart: () => { orbit.enabled = false; jobs.length = 0; gizmo.detach(); resize(); }, onEnd: () => { orbit.enabled = true; commit(); render(); resize(); } });
$('drive').onclick = run.start;

// ---------- Bild ----------
function resize() { fit(run.active && run.drive); dirty(); }
new ResizeObserver(resize).observe(stage);
let lt = 0;
function frame(t) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (t - lt) / 1000 || 0); lt = t;
  if (run.active) return run.frame(dt);
  if (jobs.length && !glow && !gizmo.dragging) { const [c, s, v] = jobs.shift(); if (c.isConnected) shoot(c, s, v); }
  orbit.update(); if (need) { need = false; renderer.render(scene, cam); }
}
resize(); { const f = stage.clientWidth / stage.clientHeight < 1.1 ? 15.5 : 16.5; cam.position.set(Math.sin(.78) * Math.cos(.4) * f, Math.sin(.4) * f + .8, Math.cos(.78) * Math.cos(.4) * f); }
btns(); refresh(); requestAnimationFrame(frame);
document.fonts?.load('800 40px Bricolage').then(() => car.number && rebuild()).catch(() => {});
// ---------- Online-Speicher ----------
store.listen(what => {
  if (what.has('garage')) { mine = stock(); if ($('dlg').open) garage(); }
  if (what.has('entwurf') && !run.active && !gizmo.dragging) { const n = normalize(store.get('entwurf', car)); if (JSON.stringify(n) !== mark) { past.push(mark); car = n; mark = JSON.stringify(car); btns(); refresh(); } }
});
setupKonto({ toast, open: () => $('garage').click() });
window.werkstatt = { get car() { return car; }, klang: run.klang, get model() { return model; }, get drive() { return run.drive; }, inp: run.inp, gizmo, cam };
