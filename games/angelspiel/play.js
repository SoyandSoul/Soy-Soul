// Angelspiel – Spielseite: Laufen, Angeln, Kühlbox, Fischbuch, Ausrüstung
import * as THREE from 'three';
import { World, PixelPass, LIGHTS, createStarterMap, decodeMap, encodeMap, normalizeLook, DEFAULT_LOOK } from './shared/world.js';
import { Player, cameraPanelHTML, bindCameraPanel } from './shared/player.js';
import { Fishing } from './shared/fishing.js';
import { FISH, FISH_BY_ID, BAITS, RODS, levelFromXp, unlocksAt, xpForCatch, drawFish } from './shared/fishdata.js';
import { GameAudio, DEFAULT_SOUND } from './shared/audio.js';

const $ = id => document.getElementById(id);
const MAP_STORE = 'angelspiel.editor.map', LOOK_STORE = 'angelspiel.look', SAVE_STORE = 'angelspiel.save', SET_STORE = 'angelspiel.settings';
const touch = matchMedia('(pointer:coarse)').matches; if (touch) document.body.classList.add('touch');

/* ---------------- Welt ---------------- */
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.BasicShadowMap; renderer.info.autoReset = false;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, 1, 0.1, 400);
const pix = new PixelPass(renderer, !touch), world = new World(scene);

let map, look = { ...DEFAULT_LOOK };
try { const s = localStorage.getItem(MAP_STORE); map = s ? decodeMap(s) : null; } catch (e) { map = null; }
if (!map) map = createStarterMap();
try { const l = localStorage.getItem(LOOK_STORE); if (l) look = normalizeLook(JSON.parse(l)); else if (map.look) look = normalizeLook(map.look); } catch (e) { }
/* Grafikstufen: Flüssig / Ausgewogen / Schön */
const QUALITY = {
  low:  { name: 'Flüssig',    shadowEvery: 2, shadow: 1024, shadowR: 13, deco: 0.5, tileCap: 2, far: 90,  hdr: false, note: 'Weniger Gras, einfachere Flächen, kurze Sichtweite.' },
  mid:  { name: 'Ausgewogen', shadow: 1024, shadowR: 18, deco: 0.8, tileCap: 3, far: 150, hdr: false, note: 'Guter Kompromiss fürs Handy.' },
  high: { name: 'Schön',      shadow: 2048, shadowR: 30, deco: 1,   tileCap: 9, far: 300, hdr: true,  note: 'Volle Details, für PC und schnelle Handys.' }
};
let qualKey = touch ? 'mid' : 'high';
try { const q = JSON.parse(localStorage.getItem('angelspiel.settings') || '{}').quality; if (QUALITY[q]) qualKey = q; } catch (e) { }
function qualitySetup(Q) { world.tileCap = Q.tileCap; world.decoDensity = look.deco * Q.deco; world.setShadowSize(Q.shadow); camera.far = Q.far; camera.updateProjectionMatrix(); }
world.tile = look.tile || 3; qualitySetup(QUALITY[qualKey]);
world.setMap(map); world.setShadowFocus(new THREE.Vector3(), QUALITY[qualKey].shadowR); world.setBands(look.bands);
pix.px = look.pixel; pix.outline = look.outline; pix.levels = look.colors;
$('ttl').textContent = map.name;

/* ---------------- Klang & Einstellungen ---------------- */
let settings = { ...DEFAULT_SOUND, quality: qualKey, fps: false };
try { const s = localStorage.getItem(SET_STORE); if (s) settings = { ...settings, ...JSON.parse(s) }; } catch (e) { }
const audio = new GameAudio(settings); audio.light = map.light;
const unlockAudio = () => audio.unlock();
addEventListener('pointerdown', unlockAudio); addEventListener('keydown', unlockAudio);
document.addEventListener('visibilitychange', () => { if (!audio.ctx) return; if (document.hidden) audio.ctx.suspend(); else audio.ctx.resume(); });
const vib = p => { if (settings.vibrate && navigator.vibrate) navigator.vibrate(p); };
function storeSettings() { try { localStorage.setItem(SET_STORE, JSON.stringify(settings)); } catch (e) { } audio.set(settings); }
function syncSettings() {
  for (const [chk, key] of [['sMusic', 'music'], ['sAmb', 'amb'], ['sSfx', 'sfx'], ['sVib', 'vibrate']]) $(chk).checked = settings[key];
  for (const [rng, key, chk] of [['vMusic', 'musicVol', 'music'], ['vAmb', 'ambVol', 'amb'], ['vSfx', 'sfxVol', 'sfx']]) { $(rng).value = Math.round(settings[key] * 100); $(rng + 'O').textContent = Math.round(settings[key] * 100) + ' %'; $(rng).closest('.cr').classList.toggle('off', !settings[chk]); }
}
function syncQual() {
  document.querySelectorAll('#qual [data-q]').forEach(b => b.classList.toggle('on', b.dataset.q === qualKey));
  $('qualNote').textContent = QUALITY[qualKey].note; $('sFps').checked = !!settings.fps; $('fps').classList.toggle('hidden', !settings.fps);
}
function applyQuality(k) {
  qualKey = k; settings.quality = k; storeSettings(); const Q = QUALITY[k];
  pix.setHDR(Q.hdr); world.setShadowSize(Q.shadow); world.setShadowFocus(new THREE.Vector3(), Q.shadowR); camera.far = Q.far; camera.updateProjectionMatrix();
  const tileChanged = world.tileCap !== Q.tileCap; world.tileCap = Q.tileCap; if (tileChanged) world.rebuildTerrain();
  world.setDecoDensity(look.deco * Q.deco); syncQual();
}
$('qual').onclick = e => { const b = e.target.closest('[data-q]'); if (b) applyQuality(b.dataset.q); };
syncSettings(); syncQual();
$('pSet').addEventListener('input', e => {
  if (e.target.id === 'sFps') { settings.fps = e.target.checked; storeSettings(); syncQual(); return; }
  const id = e.target.id, m = { sMusic: 'music', sAmb: 'amb', sSfx: 'sfx', sVib: 'vibrate' }[id], v = { vMusic: 'musicVol', vAmb: 'ambVol', vSfx: 'sfxVol' }[id];
  if (m) settings[m] = e.target.checked; else if (v) settings[v] = +e.target.value / 100; else return;
  storeSettings(); syncSettings(); if (m === 'vibrate' && settings.vibrate) vib(60);
});

/* ---------------- Spielstand ---------------- */
let save = { v: 1, xp: 0, rod: 'bamboo', bait: 'bread', fish: [], records: {}, counts: {} };
try { const s = localStorage.getItem(SAVE_STORE); if (s) save = { ...save, ...JSON.parse(s) }; } catch (e) { }
const store = () => { try { localStorage.setItem(SAVE_STORE, JSON.stringify(save)); } catch (e) { } };
const lvl = () => levelFromXp(save.xp);
function updLevel() { const L = lvl(); $('lvlT').textContent = 'Lv ' + L.level; $('lvlB').style.width = (L.next ? L.into / L.next * 100 : 100) + '%'; }
updLevel();

/* ---------------- Figur & Angeln ---------------- */
const player = new Player(world, scene, world.grad); player.spawn();
player.onStep = s => audio.step(s);
player.texts = {
  tent: touch ? 'Zelt (Home Point)<small>Kühlbox, Fischbuch und Ausrüstung</small>' : 'Zelt (Home Point)<small><kbd>F</kbd> öffnen: Kühlbox, Fischbuch, Ausrüstung</small>',
  fish: touch ? 'Angelplatz' : 'Angelplatz<small><kbd>F</kbd> Angel auspacken</small>'
};
const fishing = new Fishing(world, scene, player, onFishEvent);
fishing.rod = RODS.find(r => r.id === save.rod) || RODS[0];
fishing.bait = BAITS.find(b => b.id === save.bait) || BAITS[0];

let toastT;
function toast(msg, ms = 2600) { const t = $('toast'); t.innerHTML = msg; t.classList.remove('hidden'); t.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => { t.style.opacity = 0; setTimeout(() => t.classList.add('hidden'), 300); }, ms); }
const fmtW = g => g >= 1000 ? (g / 1000).toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' kg' : g + ' g';
const fmtL = l => l.toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' cm';

function onFishEvent(ev, data) {
  if (ev === 'msg') toast(data);
  if (ev === 'bite') { $('biteFx').classList.remove('hidden'); vib(120); audio.bite(); }
  if (ev === 'state' && data !== 'bite') $('biteFx').classList.add('hidden');
  if (ev === 'fightStart') { vib([60, 40, 60]); audio.splash(1.1); }
  if (ev === 'cast') audio.cast(data);
  if (ev === 'land') audio.splash(0.6);
  if (ev === 'nibble') audio.nibble();
  if (ev === 'splash') audio.splash(data);
  if (ev === 'lost') { if (data === 'snap') audio.snap(); else audio.lost(); }
  if (ev === 'caught') landFish(data);
  if (ev === 'state') updateControls();
}

function landFish(c) {
  const f = FISH_BY_ID[c.id], first = !save.counts[c.id], rec = save.records[c.id], record = !first && c.len > rec.len;
  const xp = xpForCatch(c, first, record), before = lvl().level;
  save.xp += xp; save.counts[c.id] = (save.counts[c.id] || 0) + 1;
  if (first || record) save.records[c.id] = { len: c.len, weight: c.weight };
  save.fish.unshift({ id: c.id, len: c.len, weight: c.weight, t: Date.now(), map: map.name });
  if (save.fish.length > 400) save.fish.length = 400;
  store(); updLevel();
  const after = lvl().level, ups = [];
  audio.catchJingle(after > before);
  for (let l = before + 1; l <= after; l++) ups.push(...unlocksAt(l));
  const badges = [first && 'Neu im Fischbuch', record && 'Neuer Rekord', after > before && 'Level ' + after + '!'].filter(Boolean);
  $('card').innerHTML = `<canvas id="cFish"></canvas><h2>${f.name}</h2><div class="lat">${f.latin}</div>
    <div class="stats"><div><b>${fmtL(c.len)}</b><span>Länge</span></div><div><b>${fmtW(c.weight)}</b><span>Gewicht</span></div><div><b>+${xp}</b><span>XP</span></div></div>
    ${badges.length ? `<div class="badges">${badges.map(b => `<span>${b}</span>`).join('')}</div>` : ''}
    ${ups.length ? `<p class="info"><b style="color:var(--ink)">Freigeschaltet:</b> ${ups.join(', ')}. Wechseln kannst du im Zelt unter Ausrüstung oder über den Köder-Knopf.</p>` : ''}
    <p class="info">${f.info}</p><button class="pbtn" id="cOk">In die Kühlbox</button>`;
  drawFish($('cFish'), c.id, 8);
  $('mCard').classList.remove('hidden');
  $('cOk').onclick = () => { $('mCard').classList.add('hidden'); fishing.continueAfterCatch(); };
}

/* ---------------- Bedienelemente ---------------- */
function updateBaitChip() { const c = $('baitChip'); c.querySelector('i').style.background = fishing.bait.color; c.querySelector('span').textContent = 'Köder: ' + fishing.bait.name; $('rodChip').textContent = fishing.rod.name; }
updateBaitChip();
function updateControls() {
  const st = fishing.state, on = st !== 'off';
  $('fhud').classList.toggle('hidden', !on);
  document.body.classList.toggle('fishing', on);
  $('big').classList.toggle('hidden', !on || st === 'landed' || st === 'casting' || st === 'retrieve' || st === 'snapped');
  $('big').classList.toggle('alert', st === 'bite');
  $('big').innerHTML = { ready: 'Halten:<br>Auswerfen', wait: 'Einholen', bite: 'Anschlagen!', fight: 'Kurbeln<br><small style="font-weight:600">halten</small>' }[st] || '';
  $('baitChip').disabled = st !== 'ready';
  $('keys').innerHTML = !on ? '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> laufen · <kbd>Shift</kbd> rennen · <kbd>F</kbd> Angeln / Zelt · <kbd>Q</kbd>/<kbd>E</kbd> Kamera · <kbd>Mausrad</kbd> Abstand'
    : st === 'fight' ? '<kbd>Leertaste</kbd> halten: kurbeln · <kbd>A</kbd>/<kbd>D</kbd> gegen den Zug lenken'
    : st === 'bite' ? '<kbd>Leertaste</kbd> jetzt anschlagen!'
    : st === 'wait' ? 'Warten, bis die Pose abtaucht · <kbd>Leertaste</kbd> einholen · <kbd>F</kbd> Angel einpacken'
    : '<kbd>Leertaste</kbd> halten und loslassen: auswerfen · <kbd>B</kbd> Köder · <kbd>F</kbd> Angel einpacken';
  $('act').classList.toggle('hidden', on || !player.context);
  $('stick').style.opacity = on && st !== 'fight' ? 0.35 : '';
}
function interact() {
  if (fishing.state !== 'off') { if (fishing.state === 'ready' || fishing.state === 'wait') fishing.stop(); updateControls(); return; }
  if (player.context === 'fish') { fishing.start(); updateControls(); if (!save.fish.length && !save.tip) { save.tip = 1; store(); toast('Halte den Knopf gedrückt und lass los, wenn der Balken die richtige Weite zeigt.', 4200); } }
  else if (player.context === 'tent') openTent('cool');
}
$('act').onclick = interact;
$('exitFish').onclick = () => { fishing.stop(); updateControls(); };
const big = $('big');
big.addEventListener('pointerdown', e => { e.preventDefault(); try { big.setPointerCapture(e.pointerId); } catch (_) { } fishing.press(); });
big.addEventListener('pointerup', () => fishing.release());
big.addEventListener('pointercancel', () => fishing.release());

/* Köderwahl */
function openBait() {
  if (fishing.state !== 'ready') return;
  const L = lvl().level;
  $('baitList').innerHTML = BAITS.map(b => `<button data-bait="${b.id}" class="${b.id === fishing.bait.id ? 'on' : ''}" ${b.lvl > L ? 'disabled' : ''}><i style="background:${b.color}"></i><span><b>${b.name}</b><small>${b.lvl > L ? 'Ab Level ' + b.lvl : b.desc}</small></span></button>`).join('');
  $('mBait').classList.remove('hidden');
}
$('baitChip').onclick = openBait;
$('baitList').onclick = e => { const b = e.target.closest('[data-bait]'); if (!b || b.disabled) return; fishing.bait = BAITS.find(x => x.id === b.dataset.bait); save.bait = fishing.bait.id; store(); updateBaitChip(); $('mBait').classList.add('hidden'); };

/* ---------------- Zelt-Menü ---------------- */
let tab = 'cool';
function ago(t) { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'gerade eben' : m < 60 ? `vor ${m} Min.` : m < 1440 ? `vor ${Math.round(m / 60)} Std.` : `vor ${Math.round(m / 1440)} Tagen`; }
function openTent(t) { tab = t || tab; renderTent(); $('mTent').classList.remove('hidden'); }
function renderTent() {
  const L = lvl();
  $('xpBox').innerHTML = `<b style="color:var(--ink)">Level ${L.level}</b> · ${L.next ? `${L.into} / ${L.next} XP bis Level ${L.level + 1}` : 'Höchstes Level erreicht'}<div class="bar"><i style="width:${L.next ? L.into / L.next * 100 : 100}%"></i></div>`;
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  const body = $('tentBody'); let h = '';
  if (tab === 'cool') {
    const tot = save.fish.reduce((s, f) => s + f.weight, 0);
    h = save.fish.length ? `<p class="sum">${save.fish.length} Fische · zusammen ${fmtW(tot)}</p><div class="grid2">${save.fish.slice(0, 80).map(f => `<div class="fc"><canvas data-fish="${f.id}"></canvas><b>${FISH_BY_ID[f.id].name}</b><span>${fmtL(f.len)} · ${fmtW(f.weight)}<br>${ago(f.t)}</span></div>`).join('')}</div>`
      : '<p class="sum">Die Kühlbox ist noch leer. Geh ans Ufer und wirf die Angel aus!</p>';
  } else if (tab === 'book') {
    const n = FISH.filter(f => save.counts[f.id]).length;
    h = `<p class="sum">${n} von ${FISH.length} Arten entdeckt</p><div class="grid2">${FISH.map(f => { const c = save.counts[f.id], r = save.records[f.id];
      return `<div class="fc ${c ? '' : 'unk'}"><canvas data-fish="${f.id}"></canvas><b>${c ? f.name : '???'}</b><span>${c ? `${c}× gefangen<br>Rekord: ${fmtL(r.len)}, ${fmtW(r.weight)}<br>Beißt auf: ${Object.keys(f.bait).map(k => BAITS.find(b => b.id === k).name).join(', ')}` : 'Noch nicht gefangen'}</span></div>`; }).join('')}</div>`;
  } else {
    h = `<div class="eq"><h4>Ruten</h4>${RODS.map(r => `<button data-rod="${r.id}" class="${r.id === fishing.rod.id ? 'on' : ''}" ${r.lvl > L.level ? 'disabled' : ''}><span><b>${r.name}</b><small>${r.lvl > L.level ? 'Ab Level ' + r.lvl : `${r.desc} Wurfweite ${r.range} m.`}</small></span></button>`).join('')}
      <h4>Köder</h4>${BAITS.map(b => `<button data-bait2="${b.id}" class="${b.id === fishing.bait.id ? 'on' : ''}" ${b.lvl > L.level ? 'disabled' : ''}><i style="background:${b.color}"></i><span><b>${b.name}</b><small>${b.lvl > L.level ? 'Ab Level ' + b.lvl : b.desc}</small></span></button>`).join('')}
      <p class="sum" style="margin-top:12px">Das nächste Gewässer, der große Teich, kommt in einer späteren Version.</p></div>`;
  }
  body.innerHTML = h;
  body.querySelectorAll('canvas[data-fish]').forEach(c => drawFish(c, c.dataset.fish, 4));
}
$('tabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) { tab = b.dataset.tab; renderTent(); } };
$('tentBody').onclick = e => {
  const r = e.target.closest('[data-rod]'), b = e.target.closest('[data-bait2]');
  if (r && !r.disabled) { fishing.rod = RODS.find(x => x.id === r.dataset.rod); save.rod = fishing.rod.id; }
  else if (b && !b.disabled) { fishing.bait = BAITS.find(x => x.id === b.dataset.bait2); save.bait = fishing.bait.id; }
  else return;
  store(); updateBaitChip(); renderTent();
};
$('closeTent').onclick = () => $('mTent').classList.add('hidden');
$('lvl').onclick = () => openTent('cool');
document.querySelectorAll('.modal').forEach(m => m.addEventListener('click', e => { if (e.target === m && m.id !== 'mCard') m.classList.add('hidden'); }));

/* ---------------- Kamera & Licht ---------------- */
let saveT;
function saveCam() { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(MAP_STORE, encodeMap(map)); } catch (e) { } }, 400); }
$('camPanel').innerHTML = cameraPanelHTML(map.camera);
const syncCam = bindCameraPanel($('camPanel'), () => map.camera, saveCam);
$('lights').innerHTML = Object.entries(LIGHTS).map(([k, L]) => `<button data-l="${k}" class="${map.light === k ? 'on' : ''}">${L.name}</button>`).join('');
$('lights').onclick = e => { const b = e.target.closest('[data-l]'); if (!b) return; world.applyLight(b.dataset.l); audio.setLight(b.dataset.l); world._fliesPlaced = false; document.querySelectorAll('[data-l]').forEach(x => x.classList.toggle('on', x === b)); };
const toggle = (btn, pan, other) => { $(btn).onclick = () => { const open = $(pan).classList.toggle('hidden') === false; $(btn).classList.toggle('on', open); $(other.p).classList.add('hidden'); $(other.b).classList.remove('on'); }; };
toggle('bCam', 'pCam', { p: 'pSet', b: 'bSet' }); toggle('bSet', 'pSet', { p: 'pCam', b: 'bCam' });

/* ---------------- Tastatur ---------------- */
const keys = {};
const modalOpen = () => [...document.querySelectorAll('.modal')].some(m => !m.classList.contains('hidden'));
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (e.target.matches && e.target.matches('input')) return;
  if (k === 'escape') { if (!$('mCard').classList.contains('hidden')) $('cOk').click(); else if (modalOpen()) document.querySelectorAll('.modal').forEach(m => m.id !== 'mCard' && m.classList.add('hidden')); else if (fishing.state !== 'off') { fishing.stop(); updateControls(); } return; }
  if (modalOpen()) { if ((k === ' ' || k === 'enter') && !$('mCard').classList.contains('hidden')) { e.preventDefault(); $('cOk').click(); } return; }
  if (k === ' ') { e.preventDefault(); if (!keys[' ']) fishing.press(); }
  if (k === 'f' && !e.repeat) interact();
  if (k === 'b' && !e.repeat) openBait();
  keys[k] = true;
});
addEventListener('keyup', e => { const k = e.key.toLowerCase(); keys[k] = false; if (k === ' ') fishing.release(); });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; fishing.release(); });
canvas.addEventListener('wheel', e => { e.preventDefault(); const c = map.camera; c.dist = Math.max(4, Math.min(140, c.dist * (e.deltaY > 0 ? 1.1 : 1 / 1.1))); syncCam(); saveCam(); }, { passive: false });

/* ---------------- Touch-Joystick ---------------- */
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

/* ---------------- Anzeige für Wurf und Drill ---------------- */
let meterMode = '';
function renderMeter(h) {
  const m = $('meter');
  const mode = h && h.state === 'ready' && h.power != null ? 'power' : h && h.state === 'fight' ? 'fight' : '';
  if (mode !== meterMode) {
    meterMode = mode; m.classList.toggle('hidden', !mode); m.classList.remove('danger');
    if (mode === 'power') m.innerHTML = '<div class="lab"><span>Wurfweite</span><b id="mPw"></b></div><div class="bar pow"><i id="mPb"></i></div>';
    if (mode === 'fight') m.innerHTML = '<div class="lab"><span>Spannung</span><b id="mDi"></b></div><div class="bar ten"><i id="mTb"></i></div><div class="lab" style="margin-top:8px"><span>Kraft des Fischs</span></div><div class="bar sta"><i id="mSb"></i></div><div class="pull"><span id="mL">◀</span><em id="mPt" style="font-style:normal"></em><span id="mR">▶</span></div>';
  }
  if (mode === 'power') { $('mPb').style.width = h.power * 100 + '%'; $('mPw').textContent = Math.round(2 + h.power * (h.range - 2)) + ' m'; }
  if (mode === 'fight') {
    $('mTb').style.width = Math.min(100, h.tension * 100) + '%'; $('mSb').style.width = h.stamina * 100 + '%'; $('mDi').textContent = h.dist.toFixed(1) + ' m';
    const side = steerSide(); // +1 = auf dem Bildschirm nach rechts lenken
    $('mL').classList.toggle('on', side < 0); $('mR').classList.toggle('on', side > 0);
    $('mPt').textContent = side ? (touch ? 'Joystick zur gelben Seite!' : (side < 0 ? 'A' : 'D') + ' drücken: gegenlenken!') : 'Der Fisch ruht, jetzt kurbeln';
    m.classList.toggle('danger', !!h.danger);
  }
}
// Gegenlenken: steer = -pull. Welche Bildschirmseite ist das?
let screenSign = 1;
function steerSide() { const f = fishing.fight; return f && f.pull ? -f.pull * screenSign : 0; }

/* ---------------- Schleife ---------------- */
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); pix.setSize(w, h); }
addEventListener('resize', resize); resize();
let last = performance.now(), lastPrompt = '', lastCtx = null, fpsN = 0, fpsT = 0, frameNo = 0;
const foc = new THREE.Vector3();
updateControls();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000); last = now; renderer.info.reset();
  const se = QUALITY[qualKey].shadowEvery || 1; renderer.shadowMap.autoUpdate = se === 1; if (se > 1 && (frameNo++ % se === 0)) renderer.shadowMap.needsUpdate = true;
  let ix = joy.x, iz = joy.z;
  if (keys.w || keys.arrowup) iz -= 1; if (keys.s || keys.arrowdown) iz += 1; if (keys.a || keys.arrowleft) ix -= 1; if (keys.d || keys.arrowright) ix += 1;
  if (fishing.state === 'off' && (keys.q || keys.e)) { const c = map.camera; c.yaw = ((c.yaw + (keys.q ? 1 : -1) * 70 * dt) % 360 + 360) % 360; syncCam(); saveCam(); }
  if (fishing.state !== 'off') {
    // Bildschirm-rechts als Weltvektor; positives "steer" dreht die Schnur nach links von der Wurfrichtung
    const yaw = map.camera.yaw * Math.PI / 180, d = fishing.dir, rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const leftOfCast = { x: d.z, z: -d.x }; // f.angle > 0 dreht dorthin
    screenSign = Math.sign(rx * leftOfCast.x + rz * leftOfCast.z) || 1;
    fishing.input.steer = Math.max(-1, Math.min(1, ix * screenSign));
  }
  player.input.x = ix; player.input.z = iz; player.input.run = runOn || !!keys.shift;
  const msg = player.update(dt, camera, map.camera);
  if (msg !== lastPrompt) { lastPrompt = msg; $('prompt').innerHTML = msg; $('prompt').classList.toggle('hidden', !msg); }
  if (player.context !== lastCtx) { lastCtx = player.context; $('act').textContent = player.context === 'tent' ? 'Zelt öffnen' : 'Angeln'; updateControls(); }
  const hud = fishing.update(dt); renderMeter(hud);
  const fighting = fishing.state === 'fight';
  audio.reel(dt, (fighting && fishing.input.hold) || fishing.state === 'retrieve', fighting && fishing.fight.pull ? fishing.fight.tension : 0);
  audio.setDuck(fighting ? 1 : 0); audio.update();
  world.setFocus(true, foc.set(player.x, player.y + 0.95, player.z), camera.position);
  world.update(dt, player.camT, camera);
  pix.render(scene, camera);
  if (settings.fps) { fpsN++; fpsT += dt; if (fpsT >= 0.5) { $('fps').textContent = Math.round(fpsN / fpsT) + ' FPS · ' + renderer.info.render.calls + ' Draws · ' + Math.round(renderer.info.render.triangles / 1000) + 'k Dreiecke'; fpsN = 0; fpsT = 0; } }
}
requestAnimationFrame(loop);
window.__play = { world, player, map, camera, fishing, save, landFish, audio, renderer, applyQuality };
