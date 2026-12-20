// Angelspiel – Spielseite: Laufen, Angeln, Kühlbox, Fischbuch, Ausrüstung
import * as THREE from 'three';
import { World, PixelPass, createStarterMap, decodeMap, normalizeLook, DEFAULT_LOOK, lookFromGrade } from './shared/world.js';
import { Player, CAM_PRESETS, cameraPanelHTML, bindCameraPanel } from './shared/player.js';
import { Fishing } from './shared/fishing.js';
import { FISH_BY_ID, BAITS, RODS, levelFromXp, xpForCatch, drawFish } from './shared/fishdata.js';
import { GameAudio, DEFAULT_SOUND } from './shared/audio.js';
import { DayClock, applyEnvironment } from './shared/daynight.js';
import { initEconomy, coolerFull, addToCooler, useBait, baitCount, renderCooler, renderShop, fishPrice } from './shared/economy.js';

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

/* ---------------- Gewässer (Maps) ---------------- */
let MAPS = [{ id: 'waldteich', name: 'Waldteich', file: 'waldteich.json', level: 1, waterType: 'pond', desc: 'Ein ruhiger Teich mitten im Wald.' }];
try { const r = await fetch('maps/index.json', { cache: 'no-cache' }); if (r.ok) MAPS = await r.json(); } catch (e) { }
try { if (localStorage.getItem(MAP_STORE)) MAPS.push({ id: 'custom', name: 'Eigene Map', level: 1, custom: true, desc: 'Deine Map aus dem Map-Editor.' }); } catch (e) { }
async function loadMapData(id) {
  const e = MAPS.find(m => m.id === id) || MAPS[0];
  try {
    if (e.custom) { const m = decodeMap(localStorage.getItem(MAP_STORE)); m.id = 'custom'; return m; }
    const r = await fetch('maps/' + e.file, { cache: 'no-cache' }); if (!r.ok) throw 0;
    const m = decodeMap(await r.json()); m.id = m.id || e.id; return m;
  } catch (err) { const m = createStarterMap(); m.id = 'waldteich'; return m; }
}
let savedMapId = 'waldteich';
try { savedMapId = JSON.parse(localStorage.getItem(SAVE_STORE) || '{}').mapId || 'waldteich'; } catch (e) { }
let map = await loadMapData(savedMapId), look = { ...DEFAULT_LOOK };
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
// Pixel-Look aus den Einstellungen (Standard „Fein“: mehr Details, Pixel-Stil bleibt)
function applyLookGrade(g) { const L = lookFromGrade(g); pix.px = L.pixel; pix.outline = L.outline; pix.levels = L.colors; world.setBands(L.bands); if (pix.setSize) pix.setSize(innerWidth, innerHeight); }
$('ttl').textContent = map.name;
const setFlow = () => { const f = map.flow || { x: 0, z: 0 }; if (world.setWaterFlow) world.setWaterFlow(f.x || 0, f.z || 0); };
setFlow();

/* ---------------- Klang & Einstellungen ---------------- */
let settings = { ...DEFAULT_SOUND, quality: qualKey, fps: false, water: 0, camIdx: 0, cam: null, seasonMode: 'auto', lookGrade: 3 };
try { const s = localStorage.getItem(SET_STORE); if (s) settings = { ...settings, ...JSON.parse(s) }; } catch (e) { }
if (settings.camV !== 2) { settings.cam = null; settings.camIdx = 0; settings.camV = 2; } // neue Verfolger-Kamera als Standard
const cam = { ...(settings.cam || CAM_PRESETS[0][1]) };
if (world.setWaterStyle) world.setWaterStyle(settings.water || 0);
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
  document.querySelectorAll('#wstyle [data-w]').forEach(b => b.classList.toggle('on', +b.dataset.w === (settings.water || 0)));
  document.querySelectorAll('#lookSeg [data-g]').forEach(b => b.classList.toggle('on', +b.dataset.g === settings.lookGrade));
  document.querySelectorAll('#season [data-s]').forEach(b => b.classList.toggle('on', b.dataset.s === (settings.seasonMode || 'auto')));
  $('qualNote').textContent = QUALITY[qualKey].note; $('sFps').checked = !!settings.fps; $('fps').classList.toggle('hidden', !settings.fps);
}
function applyQuality(k) {
  qualKey = k; settings.quality = k; storeSettings(); const Q = QUALITY[k];
  pix.setHDR(Q.hdr); world.setShadowSize(Q.shadow); world.setShadowFocus(new THREE.Vector3(), Q.shadowR); camera.far = Q.far; camera.updateProjectionMatrix();
  const tileChanged = world.tileCap !== Q.tileCap; world.tileCap = Q.tileCap; if (tileChanged) world.rebuildTerrain();
  world.setDecoDensity(look.deco * Q.deco); syncQual();
}
$('qual').onclick = e => { const b = e.target.closest('[data-q]'); if (b) applyQuality(b.dataset.q); };
$('lookSeg').onclick = e => { const b = e.target.closest('[data-g]'); if (!b) return; settings.lookGrade = +b.dataset.g; storeSettings(); applyLookGrade(settings.lookGrade); syncQual(); };
$('season').onclick = e => { const b = e.target.closest('[data-s]'); if (!b) return; settings.seasonMode = b.dataset.s; storeSettings(); syncQual(); };
$('wstyle').onclick = e => { const b = e.target.closest('[data-w]'); if (!b) return; settings.water = +b.dataset.w; if (world.setWaterStyle) world.setWaterStyle(settings.water); storeSettings(); syncQual(); };
syncSettings(); syncQual(); applyLookGrade(settings.lookGrade ?? 3);
$('pSet').addEventListener('input', e => {
  if (e.target.id === 'sFps') { settings.fps = e.target.checked; storeSettings(); syncQual(); return; }
  const id = e.target.id, m = { sMusic: 'music', sAmb: 'amb', sSfx: 'sfx', sVib: 'vibrate' }[id], v = { vMusic: 'musicVol', vAmb: 'ambVol', vSfx: 'sfxVol' }[id];
  if (m) settings[m] = e.target.checked; else if (v) settings[v] = +e.target.value / 100; else return;
  storeSettings(); syncSettings(); if (m === 'vibrate' && settings.vibrate) vib(60);
});

/* ---------------- Spielstand ---------------- */
let save = { v: 2, xp: 0, rod: 'bamboo', bait: 'bread', fish: [], records: {}, counts: {}, board: {}, mapId: map.id };
try { const s = localStorage.getItem(SAVE_STORE); if (s) save = { ...save, ...JSON.parse(s) }; } catch (e) { }
initEconomy(save); save.board = save.board || {};
const clock = new DayClock(save.clock || {});
const SEASON_DE = { spring: 'Frühling', summer: 'Sommer', autumn: 'Herbst', winter: 'Winter' };
const currentSeason = () => settings.seasonMode && settings.seasonMode !== 'auto' ? settings.seasonMode : (clock.season || 'summer');
world.setSeason(currentSeason());
const store = () => { save.clock = clock.serialize(); try { localStorage.setItem(SAVE_STORE, JSON.stringify(save)); } catch (e) { } };
const lvl = () => levelFromXp(save.xp);
function updLevel() { const L = lvl(); $('lvlT').textContent = 'Lv ' + L.level; $('lvlB').style.width = (L.next ? L.into / L.next * 100 : 100) + '%'; $('money').textContent = (save.money || 0).toLocaleString('de-DE'); }
updLevel();

/* ---------------- Figur & Angeln ---------------- */
const player = new Player(world, scene, world.grad); player.spawn();
player.onStep = s => audio.step(s);
player.texts = {
  tent: touch ? 'Zelt (Home Point)<small>Kühlbox, Laden, Schlafen, Reisen</small>' : 'Zelt (Home Point)<small><kbd>F</kbd> öffnen: Kühlbox, Laden, Schlafen, Reisen</small>',
  fish: touch ? 'Angelplatz' : 'Angelplatz<small><kbd>F</kbd> Angel auspacken</small>',
  ice: touch ? 'Auf dem Eis<small>Hier kannst du ein Eisloch bohren</small>' : 'Auf dem Eis<small><kbd>F</kbd> Eisloch bohren</small>',
  boat: touch ? 'Ruderboot' : 'Ruderboot<small><kbd>F</kbd> einsteigen</small>',
  land: touch ? 'Im Boot<small>Angeln oder am Ufer aussteigen</small>' : 'Im Boot<small><kbd>F</kbd> angeln · <kbd>R</kbd> aussteigen</small>',
  boatFish: touch ? 'Im Boot' : 'Im Boot<small><kbd>F</kbd> Angel auspacken</small>'
};
const fishing = new Fishing(world, scene, player, onFishEvent);
fishing.rod = RODS.find(r => r.id === save.rod) || RODS[0];
fishing.bait = BAITS.find(b => b.id === save.bait) || BAITS[0];
if (!(save.rodsOwned || ['bamboo']).includes(fishing.rod.id)) fishing.rod = RODS[0];
fishing.flow = map.flow || { x: 0, z: 0 };
fishing.getEnv = () => ({ phase: clock.phase, season: currentSeason(), weather: clock.weather, light: clock.lightKey });
fishing.canCast = () => {
  if (baitCount(save, fishing.bait.id) > 0) return true;
  toast('Keine ' + fishing.bait.name + ' mehr. Nachschub gibt es im Zelt im Laden.'); return false;
};

let toastT;
function toast(msg, ms = 2600) { const t = $('toast'); t.innerHTML = msg; t.classList.remove('hidden'); t.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => { t.style.opacity = 0; setTimeout(() => t.classList.add('hidden'), 300); }, ms); }
const fmtW = g => g >= 1000 ? (g / 1000).toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' kg' : g + ' g';
const fmtL = l => l.toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' cm';

function onFishEvent(ev, data) {
  if (ev === 'msg') toast(data);
  if (ev === 'bite') { $('biteFx').classList.remove('hidden'); vib(120); audio.bite(); if (fishing.bait.id !== 'bread') { useBait(save, fishing.bait.id); store(); updateBaitChip(); } }
  if (ev === 'state' && data !== 'bite') $('biteFx').classList.add('hidden');
  if (ev === 'fightStart') { vib([60, 40, 60]); audio.splash(1.1); }
  if (ev === 'cast') audio.cast(data);
  if (ev === 'land') audio.splash(0.6);
  if (ev === 'drill') { audio.step('gravel'); setTimeout(() => audio.step('gravel'), 120); setTimeout(() => audio.splash(0.3), 300); }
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
  const entry = { id: c.id, len: c.len, weight: c.weight, t: Date.now(), water: map.id, map: map.name };
  save.fish.unshift(entry); if (save.fish.length > 200) save.fish.length = 200;
  // Rangliste je Gewässer
  const b = save.board[map.id] = save.board[map.id] || [];
  b.push(entry); b.sort((x, y) => y.weight - x.weight); const rank = b.indexOf(entry) + 1; if (b.length > 15) b.length = 15;
  const full = coolerFull(save), price = fishPrice(entry);
  if (!full) addToCooler(save, entry);
  store(); updLevel();
  const after = lvl().level, newWaters = MAPS.filter(m => !m.custom && m.level > before && m.level <= after);
  audio.catchJingle(after > before);
  const badges = [first && 'Neu im Fischbuch', record && 'Neuer Rekord', rank && rank <= 3 && `Platz ${rank} am ${map.name}`, after > before && 'Level ' + after + '!'].filter(Boolean);
  $('card').innerHTML = `<canvas id="cFish"></canvas><h2>${f.name}</h2><div class="lat">${f.latin}</div>
    <div class="stats"><div><b>${fmtL(c.len)}</b><span>Länge</span></div><div><b>${fmtW(c.weight)}</b><span>Gewicht</span></div><div><b>${price}</b><span>Münzen wert</span></div><div><b>+${xp}</b><span>XP</span></div></div>
    ${badges.length ? `<div class="badges">${badges.map(x => `<span>${x}</span>`).join('')}</div>` : ''}
    ${newWaters.length ? `<p class="info"><b style="color:var(--ink)">Neues Gewässer:</b> ${newWaters.map(m => m.name).join(', ')}. Reisen kannst du im Zelt.</p>` : ''}
    ${full ? '<p class="info"><b style="color:#ff8a6a">Die Kühlbox ist voll.</b> Verkauf im Zelt Fische, um Platz zu schaffen. Diesen Fisch lässt du wieder frei.</p>' : ''}
    <p class="info">${f.info || (f.enc && f.enc.text) || ''}</p><button class="pbtn" id="cOk">${full ? 'Freilassen' : 'In die Kühlbox'}</button>`;
  drawFish($('cFish'), c.id, 8);
  $('mCard').classList.remove('hidden');
  $('cOk').onclick = () => { $('mCard').classList.add('hidden'); fishing.continueAfterCatch(); };
}

/* ---------------- Bedienelemente ---------------- */
function updateBaitChip() { const c = $('baitChip'), n = baitCount(save, fishing.bait.id); c.querySelector('i').style.background = fishing.bait.color; c.querySelector('span').textContent = fishing.bait.name + (isFinite(n) ? ` (${n})` : ''); $('rodChip').textContent = fishing.rod.name; }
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
  $('act2').classList.toggle('hidden', on || !player.canExit);
  $('stick').style.opacity = on && st !== 'fight' ? 0.35 : '';
}
function interact() {
  if (fishing.state !== 'off') { if (fishing.state === 'ready' || fishing.state === 'wait') fishing.stop(); updateControls(); return; }
  if (player.context === 'fish' || player.context === 'ice') { fishing.start(); updateControls(); if (!save.fish.length && !save.tip) { save.tip = 1; store(); toast('Halte den Knopf gedrückt und lass los, wenn der Balken die richtige Weite zeigt.', 4200); } }
  else if (player.context === 'tent') openTent('cool');
  else if (player.context === 'boat') { if (player.enterBoat()) { audio.splash(0.5); toast('Mit dem Joystick ruderst du. Angeln kannst du überall auf dem Wasser.', 3200); } }
}
function leaveBoat() { if (fishing.state === 'off' && player.boat && player.exitBoat()) { audio.step('wood'); updateControls(); } }
$('act2').onclick = leaveBoat;
$('act').onclick = interact;
$('exitFish').onclick = () => { fishing.stop(); updateControls(); };
const big = $('big');
big.addEventListener('pointerdown', e => { e.preventDefault(); try { big.setPointerCapture(e.pointerId); } catch (_) { } fishing.press(); });
big.addEventListener('pointerup', () => fishing.release());
big.addEventListener('pointercancel', () => fishing.release());

/* Köderwahl */
function openBait() {
  if (fishing.state !== 'ready') return;
  $('baitList').innerHTML = BAITS.map(b => { const n = baitCount(save, b.id), has = n > 0;
    return `<button data-bait="${b.id}" class="${b.id === fishing.bait.id ? 'on' : ''}" ${has ? '' : 'disabled'}><i style="background:${b.color}"></i><span><b>${b.name}${isFinite(n) ? ` · ${n}×` : ''}</b><small>${has ? b.desc : 'Im Zelt im Laden kaufen'}</small></span></button>`; }).join('');
  $('mBait').classList.remove('hidden');
}
$('baitChip').onclick = openBait;
$('baitList').onclick = e => { const b = e.target.closest('[data-bait]'); if (!b || b.disabled) return; fishing.bait = BAITS.find(x => x.id === b.dataset.bait); save.bait = fishing.bait.id; store(); updateBaitChip(); $('mBait').classList.add('hidden'); };

/* ---------------- Zelt-Menü ---------------- */
let tab = 'cool', boardMap = null;
const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'gerade eben' : m < 60 ? `vor ${m} Min.` : m < 1440 ? `vor ${Math.round(m / 60)} Std.` : `vor ${Math.round(m / 1440)} Tagen`; };
function openTent(t) { tab = t || tab; renderTent(); $('mTent').classList.remove('hidden'); }
function equip(kind, id) {
  if (kind === 'rod') { fishing.rod = RODS.find(r => r.id === id) || fishing.rod; save.rod = fishing.rod.id; }
  else { fishing.bait = BAITS.find(b => b.id === id) || fishing.bait; save.bait = fishing.bait.id; }
  store(); updateBaitChip(); renderTent();
}
function renderTent() {
  const L = lvl();
  $('xpBox').innerHTML = `<b style="color:var(--ink)">Tag ${clock.day} · ${SEASON_DE[currentSeason()]}</b> · <b style="color:var(--ink)">Level ${L.level}</b> · ${L.next ? `${L.into} / ${L.next} XP bis Level ${L.level + 1}` : 'Höchstes Level'} · <span class="coins">${(save.money || 0).toLocaleString('de-DE')} Münzen</span><div class="bar"><i style="width:${L.next ? L.into / L.next * 100 : 100}%"></i></div>`;
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  const sb = $('sleepBtn'); sb.disabled = !clock.canSleep(); sb.title = clock.canSleep() ? 'Bis zur Morgendämmerung schlafen' : 'Schlafen geht ab 17 Uhr';
  const body = $('tentBody'); body.innerHTML = ''; body.scrollTop = 0;
  const changed = () => { store(); updLevel(); updateBaitChip(); renderTent(); };
  if (tab === 'cool') renderCooler(body, { save, onChange: changed, drawFish, fmtW, fmtL, waterName: id => (MAPS.find(m => m.id === id) || {}).name || id });
  else if (tab === 'shop') renderShop(body, { save, onChange: changed, onEquip: equip, equipped: { rod: fishing.rod.id, bait: fishing.bait.id } });
  else if (tab === 'book') import('./shared/encyclopedia.js').then(m => m.renderEncyclopedia(body, { save })).catch(() => { body.innerHTML = '<p class="sum">Die Enzyklopädie konnte nicht geladen werden.</p>'; });
  else if (tab === 'board') renderBoard(body);
  else renderTravel(body);
}
function renderBoard(body) {
  const ids = MAPS.map(m => m.id); boardMap = boardMap && ids.includes(boardMap) ? boardMap : map.id;
  const list = (save.board[boardMap] || []);
  body.innerHTML = `<div class="board-chips">${MAPS.map(m => `<button data-bm="${m.id}" class="${m.id === boardMap ? 'on' : ''}">${m.name}</button>`).join('')}</div>
    ${list.length ? list.map((f, i) => `<div class="rank"><b class="n">${i + 1}</b><canvas data-fish="${f.id}"></canvas><div><b>${FISH_BY_ID[f.id]?.name || f.id}</b><br><span>${fmtL(f.len)} · ${ago(f.t)}</span></div><div class="w">${fmtW(f.weight)}</div></div>`).join('')
      : '<p class="sum">Hier hast du noch nichts gefangen. Die 15 schwersten Fische jedes Gewässers landen in dieser Liste.</p>'}`;
  body.querySelectorAll('canvas[data-fish]').forEach(c => drawFish(c, c.dataset.fish, 3));
  body.querySelectorAll('[data-bm]').forEach(b => b.onclick = () => { boardMap = b.dataset.bm; renderTent(); });
}
function renderTravel(body) {
  const L = lvl().level, icon = { pond: ['#3d8db0', 'T'], lake: ['#2f6fa8', 'S'], river: ['#3aa0a0', 'F'], puddle: ['#4a8a6a', 'T'] };
  body.innerHTML = '<p class="sum">Mit höherem Level schaltest du neue Gewässer frei. Deine Fische und dein Geld nimmst du mit.</p>' + MAPS.map(m => {
    const locked = m.level > L, here = m.id === map.id, ic = icon[m.waterType] || ['#6a6a6a', '★'];
    return `<button class="trip ${here ? 'on' : ''}" data-trip="${m.id}" ${locked || here ? 'disabled' : ''}><i style="background:${ic[0]}">${ic[1]}</i><span><b>${m.name}</b><small>${here ? 'Du bist hier. ' : locked ? `Ab Level ${m.level}. ` : ''}${m.desc || ''}</small></span></button>`;
  }).join('');
  body.querySelectorAll('[data-trip]').forEach(b => b.onclick = () => { $('mTent').classList.add('hidden'); travelTo(b.dataset.trip); });
}
async function travelTo(id) {
  fishing.stop(); updateControls();
  await fade(true, 'Unterwegs …', MAPS.find(m => m.id === id)?.name || '');
  map = await loadMapData(id); save.mapId = map.id;
  world.setMap(map); world._fliesPlaced = false; world._beesPlaced = false; setFlow(); fishing.flow = map.flow || { x: 0, z: 0 };
  player.spawn(); applyEnvironment(world, clock); $('ttl').textContent = map.name; store();
  await fade(false); toast('Willkommen am ' + map.name);
}
const wait = ms => new Promise(r => setTimeout(r, ms));
async function fade(on, title = '', sub = '') {
  const el = $('sleep');
  if (on) { $('sleepT').textContent = title; $('sleepS').textContent = sub; el.classList.remove('hidden'); await wait(20); el.classList.add('on'); await wait(850); }
  else { el.classList.remove('on'); await wait(850); el.classList.add('hidden'); }
}
const WEATHER_DE = { sun: 'sonnig', cloud: 'bewölkt', rain: 'Regen' };
async function goSleep() {
  if (!clock.canSleep()) return;
  $('mTent').classList.add('hidden'); fishing.stop(); updateControls(); sleeping = true;
  await fade(true, 'Gute Nacht …', '');
  clock.sleep(); applyEnvironment(world, clock); audio.setLight(clock.lightKey); player.spawn(); store();
  $('sleepT').textContent = 'Guten Morgen!'; $('sleepS').textContent = `Tag ${clock.day} · ${clock.timeString()} · ${WEATHER_DE[clock.weather] || ''}`;
  await wait(1300); sleeping = false; await fade(false);
}
let sleeping = false;
$('sleepBtn').onclick = goSleep;
$('tabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) { tab = b.dataset.tab; renderTent(); } };
$('closeTent').onclick = () => $('mTent').classList.add('hidden');
$('lvl').onclick = () => openTent('cool');
document.querySelectorAll('.modal').forEach(m => m.addEventListener('click', e => { if (e.target === m && m.id !== 'mCard') m.classList.add('hidden'); }));

/* ---------------- Kamera ---------------- */
let camSaveT;
function saveCam() { clearTimeout(camSaveT); camSaveT = setTimeout(() => { settings.cam = { ...cam }; storeSettings(); }, 400); }
$('camPanel').innerHTML = cameraPanelHTML(cam);
const syncCam = bindCameraPanel($('camPanel'), () => cam, saveCam);
$('bCam').onclick = () => {
  settings.camIdx = ((settings.camIdx || 0) + 1) % CAM_PRESETS.length;
  const [name, c] = CAM_PRESETS[settings.camIdx]; Object.assign(cam, c); syncCam(); saveCam(); toast('Kamera: ' + name, 1200);
};
$('bSet').onclick = () => { const open = $('pSet').classList.toggle('hidden') === false; $('bSet').classList.toggle('on', open); };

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
  if (k === 'r' && !e.repeat) leaveBoat();
  if (k === 'b' && !e.repeat) openBait();
  keys[k] = true;
});
addEventListener('keyup', e => { const k = e.key.toLowerCase(); keys[k] = false; if (k === ' ') fishing.release(); });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; fishing.release(); });
canvas.addEventListener('wheel', e => { e.preventDefault(); const c = cam; c.dist = Math.max(4, Math.min(140, c.dist * (e.deltaY > 0 ? 1.1 : 1 / 1.1))); syncCam(); saveCam(); }, { passive: false });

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
// Rennen: auf pointerdown, damit es auch geht, während ein Finger den Joystick hält (click feuert dann oft nicht)
let runOn = false; $('run').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); runOn = !runOn; $('run').classList.toggle('on', runOn); vib(15); });
const tp = new Map();
canvas.addEventListener('pointerdown', e => { tp.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
canvas.addEventListener('pointermove', e => {
  const p = tp.get(e.pointerId); if (!p) return;
  if (tp.size === 1 && !touch && e.buttons) { player.manualCam = 1.5; const c = cam; c.yaw = ((c.yaw - (e.clientX - p.x) * 0.4) % 360 + 360) % 360; c.pitch = Math.max(8, Math.min(88, c.pitch + (e.clientY - p.y) * 0.3)); syncCam(); }
  if (tp.size === 2) { player.manualCam = 1.5; const c = cam; c.yaw = ((c.yaw - (e.clientX - p.x) * 0.2) % 360 + 360) % 360; c.pitch = Math.max(8, Math.min(88, c.pitch + (e.clientY - p.y) * 0.15)); syncCam(); }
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
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 250)); resize();
let last = performance.now(), lastPrompt = '', lastCtx = null, fpsN = 0, fpsT = 0, frameNo = 0, lastClock = '', lastLight = '', nightHint = -1, saveTimer = 0;
const modalOpen2 = () => [...document.querySelectorAll('.modal')].some(m => !m.classList.contains('hidden'));
function updClock() {
  const t = clock.timeString(10); if (t === lastClock) return; lastClock = t; $('clockT').textContent = t;
  $('clockW').className = clock.phase === 'night' ? 'moon' : clock.weather;
}
applyEnvironment(world, clock); audio.setLight(clock.lightKey); updClock();
const foc = new THREE.Vector3();
updateControls();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000); last = now; renderer.info.reset();
  const se = QUALITY[qualKey].shadowEvery || 1; renderer.shadowMap.autoUpdate = se === 1; if (se > 1 && (frameNo++ % se === 0)) renderer.shadowMap.needsUpdate = true;
  let ix = joy.x, iz = joy.z;
  if (keys.w || keys.arrowup) iz -= 1; if (keys.s || keys.arrowdown) iz += 1; if (keys.a || keys.arrowleft) ix -= 1; if (keys.d || keys.arrowright) ix += 1;
  if (fishing.state === 'off' && (keys.q || keys.e)) { player.manualCam = 1.2; const c = cam; c.yaw = ((c.yaw + (keys.q ? 1 : -1) * 70 * dt) % 360 + 360) % 360; syncCam(); saveCam(); }
  if (fishing.state !== 'off') {
    // Bildschirm-rechts als Weltvektor; positives "steer" dreht die Schnur nach links von der Wurfrichtung
    const yaw = cam.yaw * Math.PI / 180, d = fishing.dir, rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const leftOfCast = { x: d.z, z: -d.x }; // f.angle > 0 dreht dorthin
    screenSign = Math.sign(rx * leftOfCast.x + rz * leftOfCast.z) || 1;
    fishing.input.steer = Math.max(-1, Math.min(1, ix * screenSign));
  }
  player.input.x = ix; player.input.z = iz; player.input.run = runOn || !!keys.shift || Math.hypot(joy.x, joy.z) > 0.97;
  const msg = player.update(dt, camera, cam);
  if (msg !== lastPrompt) { lastPrompt = msg; $('prompt').innerHTML = msg; $('prompt').classList.toggle('hidden', !msg); }
  if (player.context + player.canExit !== lastCtx) { lastCtx = player.context + player.canExit; $('act').textContent = { tent: 'Zelt öffnen', ice: 'Eisloch bohren', boat: 'Einsteigen', land: 'Aussteigen' }[player.context] || 'Angeln'; updateControls(); }
  // Tageszeit: läuft weiter, außer im Menü und beim Schlafen
  if (!sleeping && !modalOpen2()) clock.update(dt);
  applyEnvironment(world, clock); updClock();
  if (currentSeason() !== world.season) {
    world.setSeason(currentSeason()); setFlow();
    if (!player.canStand(player.x, player.z)) player.spawn();
    if (world.season === 'winter') toast(world.frozen ? 'Winter! Das Wasser ist zugefroren – geh aufs Eis und bohr ein Loch.' : 'Winter! Am Fluss friert es nicht zu.', 4200);
    else toast(SEASON_DE[world.season] + ' beginnt.', 2400);
  }
  if (clock.lightKey !== lastLight) { lastLight = clock.lightKey; audio.setLight(lastLight); }
  if (clock.phase === 'night' && nightHint !== clock.day && clock.time > 21) { nightHint = clock.day; toast('Es wird Nacht. Im Zelt kannst du bis zum Morgen schlafen – oder du versuchst dein Glück bei Aal und Wels.', 4200); }
  if ((saveTimer += dt) > 6) { saveTimer = 0; store(); }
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
window.__play = { world, player, get map() { return map; }, camera, fishing, save, landFish, audio, renderer, applyQuality, clock, travelTo, openTent, goSleep, cam };
