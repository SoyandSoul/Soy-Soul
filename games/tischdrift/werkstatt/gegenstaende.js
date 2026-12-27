// Gegenstände-Editor: Rampen, Banden, Boostfelder und mehr aus Bausteinen bauen und sofort überfahren.
import * as THREE from '../lib/three.module.min.js';
import { TransformControls } from '../lib/TransformControls.js';
import { buildCar, normalize, PRESETS } from '../shared/car.js?v=0.15';
import { SHAPES, PATTERNS, FINISHES, ACTS, PROPS, LIMIT, block, normalizeProp, encodeProp, decodeProp, buildProp, bounds, steepest } from '../shared/props.js?v=0.15';
import { makeStage } from './buehne.js?v=0.15';
import { setupDrive } from './fahren.js?v=0.15';
import { store } from './speicher.js?v=0.15';
import { setupKonto } from './konto.js?v=0.15';
import { geminiDialog } from './gemini.js?v=0.15';
import { pruefePaket } from '../shared/paketpruefung.js?v=0.15';
import { VERSION } from '../shared/version.js?v=0.15';

const $ = id => document.getElementById(id), stage = $('stage'), pane = $('pane');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), clone = o => JSON.parse(JSON.stringify(o));

// ---------- Zustand ----------
let prop = normalizeProp(store.get('gegenstand', PROPS[0])), sel = 0, tab = 'bau', tool = 'move', snap = true, ghost = true, past = [], future = [], mark = JSON.stringify(prop);
const cur = () => prop.blocks[sel];
function commit() { const now = JSON.stringify(prop); if (now === mark) return; past.push(mark); if (past.length > 80) past.shift(); future = []; mark = now; store.set('gegenstand', prop); btns(); }
function btns() { $('undo').disabled = !past.length; $('redo').disabled = !future.length; }
function jump(a, b) { if (!a.length) return; b.push(mark); mark = a.pop(); prop = normalizeProp(JSON.parse(mark)); sel = Math.min(sel, prop.blocks.length - 1); store.set('gegenstand', prop); btns(); refresh(); }

// ---------- 3D ----------
const { renderer, env, scene, sun, cam, orbit, resize: fit } = makeStage(stage);
orbit.enablePan = true; orbit.maxDistance = 90; orbit.maxPolarAngle = 1.52; scene.fog.near = 70; scene.fog.far = 150; Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, far: 80 }); sun.position.set(14, 36, 18); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = .05;
let need = true; const dirty = () => { need = true; }; orbit.addEventListener('change', dirty);
let run, model, car; const frameBox = new THREE.Box3Helper(new THREE.Box3(), '#ffffff'); frameBox.material.transparent = true; frameBox.material.opacity = .75; frameBox.material.depthTest = false; scene.add(frameBox);
function rebuild() { model?.dispose(); model = buildProp(prop); scene.add(model.group); mark3d(); placeCar(); dirty(); }
function mark3d() { const m = model.meshes[sel]; frameBox.visible = !!m && !run.active; if (m) { m.updateMatrixWorld(true); frameBox.box.setFromObject(m).expandByScalar(.06); } dirty(); }
function placeCar() {
  if (!car) { car = buildCar(normalize(store.get('entwurf', PRESETS[0]))); scene.add(car.group); }
  const b = bounds(prop.blocks); car.group.visible = ghost && !run?.active; car.group.position.set(Math.min(-1, b.min.x) - 6, 0, 0);
}
const proxy = new THREE.Object3D(); proxy.rotation.order = 'YXZ'; const gizmo = new TransformControls(cam, renderer.domElement); scene.add(proxy, gizmo.getHelper()); gizmo.setSize(.85); gizmo.addEventListener('change', dirty);
function placeGizmo() {
  const b = cur(); if (!b || run.active) { gizmo.detach(); return dirty(); }
  proxy.position.fromArray(b.p); proxy.rotation.set(...b.r); proxy.scale.set(1, 1, 1); gizmo.attach(proxy); gizmo.setMode({ move: 'translate', turn: 'rotate', size: 'scale' }[tool]); gizmo.setSpace(tool === 'move' ? 'world' : 'local');
  gizmo.setTranslationSnap(snap ? .25 : null); gizmo.setRotationSnap(snap ? Math.PI / 12 : null); dirty();
}
let s0 = null; const grid = v => snap ? Math.round(v * 4) / 4 : v;
gizmo.addEventListener('dragging-changed', e => { orbit.enabled = !e.value; if (e.value) s0 = cur().s.slice(); else { s0 = null; prop.blocks[sel] = block(cur()); rebuild(); placeGizmo(); fields(); info(); commit(); } });
gizmo.addEventListener('objectChange', () => {
  const b = cur(); if (!s0 || !b) return;
  if (tool === 'move') b.p = proxy.position.toArray(); else if (tool === 'turn') b.r = [proxy.rotation.x, proxy.rotation.y, proxy.rotation.z]; else b.s = s0.map((v, i) => { const k = proxy.scale.getComponent(i); return Math.abs(k - 1) < 1e-4 ? v : Math.max(snap ? .25 : .1, grid(v * Math.abs(k))); });
  prop.blocks[sel] = block(b); if (tool === 'size') rebuild(); else { const m = model.meshes[sel]; m.position.fromArray(cur().p); m.rotation.set(...cur().r); mark3d(); } fields();
});
const ray = new THREE.Raycaster(); let down = null;
renderer.domElement.addEventListener('pointerdown', e => { down = run.active || gizmo.axis || e.button ? null : [e.clientX, e.clientY]; });
renderer.domElement.addEventListener('pointerup', e => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 7) return; const r = renderer.domElement.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), cam);
  const h = ray.intersectObjects(model.meshes, false)[0]; if (h) { sel = h.object.userData.i; tab = 'teil'; render(); }
});
function view() { const b = bounds(prop.blocks), c = b.getCenter(new THREE.Vector3()), r = Math.max(9, b.getSize(new THREE.Vector3()).length() + 8) * (cam.aspect < 1.1 ? 1.75 : 1.5); orbit.target.set(c.x - 2.5, Math.max(.6, c.y), c.z); cam.position.set(c.x - 2.5 - Math.sin(.6) * r * .82, c.y + r * .5, c.z + Math.cos(.6) * r * .82); orbit.update(); dirty(); }

// ---------- Vorschaubilder ----------
const tScene = new THREE.Scene(), tCam = new THREE.PerspectiveCamera(26, 10 / 7, .1, 400); tScene.environment = env; { const l = new THREE.DirectionalLight('#fff', 1.8); l.position.set(-6, 14, 9); tScene.add(l); }
const jobs = [];
function shoot(canvas, p, breite = 150) {
  const m = buildProp(p, { shadows: false }), b = bounds(p.blocks), c = b.getCenter(new THREE.Vector3()), r = Math.max(2.5, b.getSize(new THREE.Vector3()).length()) * 2.15; tScene.add(m.group);
  tCam.position.set(c.x - r * .5, c.y + r * .42, c.z + r * .74); tCam.lookAt(c); const pr = renderer.getPixelRatio(), W = Math.min(breite, stage.clientWidth, stage.clientHeight / .7), H = W * .7; canvas.width = W * pr | 0; canvas.height = H * pr | 0;
  renderer.shadowMap.enabled = false; renderer.setViewport(0, 0, W, H); renderer.setScissor(0, 0, W, H); renderer.setScissorTest(true); renderer.clear(); renderer.render(tScene, tCam);
  canvas.getContext('2d').drawImage(renderer.domElement, 0, renderer.domElement.height - canvas.height, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
  renderer.setScissorTest(false); renderer.setViewport(0, 0, stage.clientWidth, stage.clientHeight); renderer.shadowMap.enabled = true; m.dispose(); dirty();
}

// ---------- Bedienfeld ----------
const COLORS = ['#e8432b', '#f0793a', '#f2b705', '#8fbf3f', '#2e7d5b', '#1a9c8c', '#7fd0d6', '#1f4fa3', '#6b4fb3', '#d64f86', '#f7f3ea', '#c9a26b', '#9aa1a8', '#22262b'], AX = ['#e2483b', '#2f9e55', '#2f7fe0'];
const swatches = (v, a) => `<div class="row colors">${COLORS.map(c => `<button class="sw" style="--k:${c}" data-${a}="${c}" aria-label="Farbe ${c}" aria-pressed="${c === v}"></button>`).join('')}<label class="sw any" aria-label="Eigene Farbe"><input type="color" data-pick="${a}" value="${v}"></label></div>`;
const chips = (list, v, a) => `<div class="row">${list.map(([id, n]) => `<button class="chip" data-${a}="${id}" aria-pressed="${id === v}">${n}</button>`).join('')}</div>`;
const F = { p: [['Längs', 'Höhe', 'Quer'], -15, 15], r: [['Rollen', 'Drehen', 'Neigen'], -180, 180], s: [['Länge', 'Höhe', 'Breite'], .1, 24] };
const val = (k, i) => k === 'r' ? cur()[k][i] * 180 / Math.PI : cur()[k][i], KEY = { move: 'p', turn: 'r', size: 's' };
const rows = k => F[k][0].map((n, i) => { const a = k === 'p' && i === 1 ? 0 : F[k][1], st = k === 'r' ? (snap ? 15 : 1) : snap ? .25 : .05; return `<div class="sl n" style="--ax:${AX[i]}"><b><i></i>${n}</b><input type="range" aria-label="${n}" data-f="${k}${i}" min="${a === .1 ? st : a}" max="${F[k][2]}" step="${st}"><input type="number" aria-label="${n} als Zahl" data-f="${k}${i}" step="${st}"></div>`; }).join('');
const fill = i => i.style.setProperty('--f', (i.value - i.min) / (i.max - i.min) * 100 + '%');
function fields() { if (cur()) pane.querySelectorAll('[data-f]').forEach(i => { if (document.activeElement === i && !gizmo.dragging) return i.type === 'range' && fill(i); i.value = +val(i.dataset.f[0], +i.dataset.f[1]).toFixed(i.dataset.f[0] === 'r' ? 0 : 2); if (i.type === 'range') fill(i); }); }
function info() {
  const f = pane.querySelector('.facts'); if (!f) return; const b = bounds(prop.blocks), s = b.getSize(new THREE.Vector3()), n = v => v.toFixed(1).replace('.', ','), st = steepest(prop), ramp = prop.act === 'rampe';
  f.innerHTML = `<div>${n(s.x)} × ${n(s.z)}<small>cm Länge × Breite</small></div><div>${n(s.y)}<small>cm Höhe</small></div>${ramp && st ? `<div>${Math.round(st)}°<small>steilste Stelle</small></div>` : ''}`;
  const w = pane.querySelector('.warn'), t = ramp && st > 32 ? 'Die Rampe ist sehr steil. Langsame Autos kommen da nicht hoch.' : ramp && prop.blocks.some(b => b.t !== 'zylinder' && (Math.abs(b.r[0]) > .01 || Math.abs(b.r[2]) > .01)) ? 'Gekippte Bausteine zählen als festes Hindernis. Nimm zum Hochfahren den Baustein Rampe.' : ['boost', 'oel', 'klebe'].includes(prop.act) && !prop.blocks.some(b => b.p[1] < .6 && b.s[1] <= .8) ? 'Damit Autos darüberfahren, muss mindestens ein Baustein flach auf dem Tisch liegen (höchstens 0,8 cm hoch).' : ''; w.hidden = !t; w.textContent = t;
}
function render() {
  document.querySelectorAll('.tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === tab)); const b = cur(); let h = '';
  if (tab === 'bau') h = `<div class="gzeile"><button class="gstern" data-gemini>Mit Gemini bauen</button></div><p class="lab">Baustein hinzufügen</p><div class="grid3">${SHAPES.map(s => `<button class="add" data-add="${s.id}"><canvas></canvas>${s.name}</button>`).join('')}</div>` + (prop.blocks.length ? `<p class="lab">In diesem Gegenstand</p><div class="row">${prop.blocks.map((q, i) => `<button class="chip" data-sel="${i}" aria-pressed="${i === sel}">${i + 1} ${SHAPES.find(s => s.id === q.t).name}</button>`).join('')}</div>` : '') + `<div class="adj"><div class="bar"><button class="chip" data-tpl>Vorlagen öffnen</button><button class="link" data-empty>Alles leeren</button></div></div>`;
  else if (tab === 'teil') h = !b ? '<div class="adj"><p class="note">Füge zuerst einen Baustein hinzu.</p></div>' : `<div class="adj"><div class="seg">${[['move', 'Verschieben'], ['turn', 'Drehen'], ['size', 'Größe']].map(([k, n]) => `<button data-tool="${k}" aria-pressed="${k === tool}">${n}</button>`).join('')}</div><div>${rows(KEY[tool])}</div><div class="bar" style="flex-wrap:wrap"><button class="chip" data-dup>Duplizieren</button><button class="chip" data-ground>Auf den Tisch</button><button class="link" data-del>Löschen</button></div></div><p class="lab">Farbe</p>${swatches(b.c, 'c')}<p class="lab">Muster</p>${chips(PATTERNS, b.pat, 'pat')}${b.pat === 'uni' ? '' : `<p class="lab">Farbe des Musters</p>${swatches(b.c2, 'c2')}`}<p class="lab">Oberfläche</p>${chips(FINISHES, b.fin, 'fin')}`;
  else h = `<div class="acts">${ACTS.map(a => `<button class="act" data-act="${a.id}" aria-pressed="${a.id === prop.act}"><b>${a.name}</b>${a.info}</button>`).join('')}</div>${prop.act === 'schieb' ? `<div class="adj"><div class="sl n"><b>Gewicht</b><input type="range" aria-label="Gewicht" data-mass min=".1" max="5" step=".1" value="${prop.mass}"><output>${prop.mass.toFixed(1).replace('.', ',')}</output></div></div>` : ''}<p class="warn" hidden></p><div class="facts"></div>`;
  pane.innerHTML = h; fields(); info(); pane.querySelectorAll('[data-mass]').forEach(fill); mark3d(); placeGizmo();
  if (tab === 'bau') { jobs.length = 0; pane.querySelectorAll('.add').forEach(a => jobs.push([a.firstChild, normalizeProp({ blocks: [{ t: a.dataset.add, c: '#f2b705' }] })])); }
}
function refresh() { $('name').value = prop.name; rebuild(); render(); }
const change = () => { prop = normalizeProp(prop); rebuild(); render(); commit(); };
const act = {
  add(t) { const b = bounds(prop.blocks), n = block({ t }); n.p[0] = prop.blocks.length ? grid(b.max.x + n.s[0] / 2) : 0; const l = cur(); if (l) { n.c = l.c; n.c2 = l.c2; n.pat = l.pat; n.fin = l.fin; } prop.blocks.push(n); sel = prop.blocks.length - 1; tab = 'teil'; tool = 'move'; change(); view(); },
  dup() { const b = cur(); if (!b) return; const n = clone(b); n.p[2] += grid(Math.max(.5, n.s[2])); prop.blocks.push(n); sel = prop.blocks.length - 1; change(); },
  del() { if (!cur()) return; prop.blocks.splice(sel, 1); sel = Math.max(0, Math.min(sel, prop.blocks.length - 1)); if (!prop.blocks.length) tab = 'bau'; change(); },
  ground() { const b = cur(); if (!b) return; b.p[1] -= bounds([b]).min.y; change(); },
};
pane.addEventListener('click', e => {
  const b = e.target.closest('button'), d = b?.dataset; if (!d) return;
  if ('gemini' in d) mitGemini(); else if (d.add) act.add(d.add); else if (d.sel) { sel = +d.sel; tab = 'teil'; render(); } else if ('tpl' in d) $('garage').click(); else if ('empty' in d) { prop.blocks = []; sel = 0; change(); toast('Geleert. Mit Rückgängig kommt alles zurück.'); }
  else if (d.tool) { tool = d.tool; render(); } else if ('dup' in d) act.dup(); else if ('ground' in d) act.ground(); else if ('del' in d) act.del();
  else if (d.act) { prop.act = d.act; render(); commit(); } else for (const k of ['c', 'c2', 'pat', 'fin']) if (d[k]) { cur()[k] = d[k]; const y = pane.scrollTop; change(); pane.scrollTop = y; }
});
pane.addEventListener('input', e => {
  const i = e.target, d = i.dataset;
  if (d.f) { if (i.value === '' || !Number.isFinite(+i.value)) return; const k = d.f[0], n = +d.f[1]; cur()[k][n] = k === 'r' ? +i.value * Math.PI / 180 : +i.value; prop.blocks[sel] = block(cur()); rebuild(); placeGizmo(); fields(); }
  else if ('mass' in d) { prop.mass = +i.value; i.nextElementSibling.textContent = prop.mass.toFixed(1).replace('.', ','); fill(i); } else if (d.pick) { cur()[d.pick] = i.value; rebuild(); }
});
pane.addEventListener('change', () => { prop = normalizeProp(prop); document.activeElement?.type === 'number' || fields(); commit(); });
document.querySelector('.tabs').addEventListener('click', e => { const t = e.target.dataset.tab; if (t) { tab = t; pane.scrollTop = 0; render(); } });
$('undo').onclick = () => jump(past, future); $('redo').onclick = () => jump(future, past);
$('snap').onclick = e => { snap = !snap; e.target.setAttribute('aria-pressed', snap); render(); }; $('ghost').onclick = e => { ghost = !ghost; e.target.setAttribute('aria-pressed', ghost); placeCar(); dirty(); };
$('name').oninput = e => { prop.name = e.target.value; }; $('name').onchange = e => { prop = normalizeProp(prop); e.target.value = prop.name; commit(); }; $('name').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
addEventListener('keydown', e => {
  if (run.active || $('dlg').open || (/INPUT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range')) return; const k = e.key.toLowerCase(), c = e.ctrlKey || e.metaKey;
  if (c && k === 'z') $(e.shiftKey ? 'redo' : 'undo').click(); else if (c && k === 'y') $('redo').click(); else if (c && k === 'd') act.dup(); else if (!c && (k === 'delete' || k === 'backspace')) act.del(); else return; e.preventDefault();
});
let tt; const toast = t => { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('on'), 2600); };

// ---------- Mit Gemini bauen ----------
let anleitungText; const mitGemini = () => geminiDialog({ titel: 'Mit Gemini bauen', art: 'ding', arten: [{ id: 'ding', name: 'Gegenstand', tipp: 'Zum Beispiel: Sprungrampe aus drei gestapelten Büchern' }],
  anleitung: async () => anleitungText ||= await (await fetch(new URL('./gemini/teile.txt', import.meta.url) + '?v=' + VERSION)).text(), auftrag: (a, w) => `Genau 1 Gegenstand in der Liste „gegenstaende“ (Abschnitt 8), keine Autoteile und keine Autos.\n\nWunsch: ${w || 'Bau die Vorlage auf dem Bild nach.'}`,
  pruefe(j) { const { paket, hinweise } = pruefePaket(j), g = paket?.gegenstaende?.[0]; if (!g) return { ergebnis: null, hinweise: ['Es ist kein Gegenstand dabei.'] }; const st = steepest(g); if (g.act === 'rampe' && st > 32) hinweise.push(`Die Rampe ist mit ${Math.round(st)}° zu steil`); buildProp(g, { shadows: false }).dispose(); return { ergebnis: g, hinweise }; },
  zeige(g, c) { shoot(c, g, 900); const f = document.createElement('canvas'); f.width = c.width; f.height = c.height; const x = f.getContext('2d'); x.fillStyle = '#1f6a5e'; x.fillRect(0, 0, f.width, f.height); x.drawImage(c, 0, 0); c.getContext('2d').drawImage(f, 0, 0); }, nimm(g) { load(g); tab = 'bau'; render(); toast('Übernommen. Speichern kannst du ihn im Regal.'); } });

// ---------- Regal ----------
const stock = () => { const l = store.get('regal', []); return Array.isArray(l) ? l : []; }; let mine = stock();
const X = '<svg class="i" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>';
function shelf() {
  mine = stock();
  $('mine').innerHTML = `<p class="dh2">Meine Gegenstände</p><div class="cars">${mine.map((c, i) => `<div class="carc"><button data-mine="${i}"><canvas></canvas><span>${esc(c.name)}</span></button><button class="del" data-del="${i}" aria-label="${esc(c.name)} löschen">${X}</button></div>`).join('')}</div><div class="code" style="padding-top:4px"><div><button class="p" data-save>„${esc(prop.name)}“ speichern</button></div></div>`;
  $('pre').innerHTML = PROPS.map((c, i) => `<div class="carc"><button data-pre="${i}"><canvas></canvas><span>${esc(c.name)}</span></button></div>`).join(''); $('code').value = encodeProp(prop);
  jobs.length = 0; $('mine').querySelectorAll('canvas').forEach((c, i) => jobs.push([c, normalizeProp(mine[i])])); $('pre').querySelectorAll('canvas').forEach((c, i) => jobs.push([c, PROPS[i]]));
}
const load = p => { prop = normalizeProp(p); sel = 0; tab = 'teil'; refresh(); view(); commit(); $('dlg').close(); };
$('garage').onclick = () => { shelf(); $('dlg').showModal(); $('dlg').scrollTop = 0; }; $('dclose').onclick = () => $('dlg').close(); $('dlg').addEventListener('close', () => { if (tab === 'bau') render(); });
$('dlg').addEventListener('click', e => {
  if (e.target === $('dlg')) return $('dlg').close(); const d = e.target.closest('button')?.dataset; if (!d) return; if (d.mine) load(mine[d.mine]); if (d.pre) load(PROPS[d.pre]);
  if (d.del) { const g = mine[+d.del]; mine = stock().filter(c => c.name !== g.name); store.set('regal', mine); shelf(); toast(`„${g.name}“ gelöscht`); }
  if ('save' in d) { mine = stock(); const i = mine.findIndex(c => c.name === prop.name); i < 0 ? mine.unshift(clone(prop)) : mine[i] = clone(prop); const ok = store.set('regal', mine); shelf(); toast(ok ? `„${prop.name}“ gespeichert` : 'Speichern geht in diesem Browser nicht. Nimm den Code.'); }
});
$('copy').onclick = async () => { const t = $('code'); t.value = encodeProp(prop); try { await navigator.clipboard.writeText(t.value); toast('Code kopiert'); } catch { t.focus(); t.select(); toast('Code ist markiert, bitte kopieren'); } };
$('paste').onclick = () => { const p = decodeProp($('code').value); p ? (load(p), toast(`„${p.name}“ geladen`)) : toast('Das ist kein gültiger Gegenstandscode'); };

// ---------- Testfahrt: Gegenstand steht viermal auf dem Tisch ----------
run = setupDrive({ stage, renderer, env, getCar: () => normalize(store.get('entwurf', PRESETS[0])),
  getProps: () => [[-10, 32, 0], [20, -43, Math.PI], [68, 0, Math.PI / 2], [-68, -4, -Math.PI / 2]].map(([x, z, yaw]) => ({ prop, x, z, yaw })),
  onStart: () => { orbit.enabled = false; jobs.length = 0; gizmo.detach(); frameBox.visible = false; resize(); }, onEnd: () => { orbit.enabled = true; placeCar(); render(); resize(); } });
$('drive').onclick = () => { if (!prop.blocks.length) return toast('Füge zuerst einen Baustein hinzu.'); commit(); run.start(); };

// ---------- Bild ----------
function resize() { fit(run.active && run.drive); dirty(); }
new ResizeObserver(resize).observe(stage); let lt = 0;
function frame(t) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (t - lt) / 1000 || 0); lt = t; if (run.active) return run.frame(dt);
  if (jobs.length && !gizmo.dragging) { const [c, p] = jobs.shift(); if (c.isConnected) shoot(c, p); }
  orbit.update(); if (need) { need = false; renderer.render(scene, cam); }
}
resize(); btns(); refresh(); view(); requestAnimationFrame(frame);
// ---------- Online-Speicher ----------
store.listen(what => {
  if (what.has('regal')) { mine = stock(); if ($('dlg').open) shelf(); }
  if (what.has('gegenstand') && !run.active && !gizmo.dragging) { const n = normalizeProp(store.get('gegenstand', prop)); if (JSON.stringify(n) !== mark) { past.push(mark); prop = n; mark = JSON.stringify(prop); btns(); refresh(); view(); } }
  if (what.has('entwurf') && car) { car.dispose(); car = null; placeCar(); dirty(); }
});
setupKonto({ toast, open: () => $('garage').click() });
window.werkstatt = { get prop() { return prop; }, get model() { return model; }, get drive() { return run.drive; }, inp: run.inp, gizmo, cam };
