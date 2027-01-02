// Angelspiel – Spielseite: Laufen, Angeln, Kühlbox, Fischbuch, Ausrüstung
import * as THREE from 'three';
import { VERSION } from './shared/version.js';
import { vibrate } from './shared/vibrate.js';
import { World, OBJECTS, PixelPass, createStarterMap, decodeMap } from './shared/world.js';
import { Player, normalizeAdj, ADJ_LIMIT } from './shared/player.js';
import { applyStyle } from './shared/style.js';
import { loadDesign, saveDesign } from './shared/config.js';
import { loadJson, FORMAT } from './shared/live.js';
import { bindCharPanel } from './shared/character.js';
import { styleOf, STYLES as FIGHT_STYLES } from './shared/fight.js';
import { Fishing } from './shared/fishing.js';
import { HEADS } from './shared/heads.js';
import { FISH, FISH_BY_ID, BAITS, levelFromXp, speciesWeights, makeFish, drawFish, drawFishProcedural } from './shared/fishdata.js';
import { GameAudio, DEFAULT_SOUND } from './shared/audio.js';
import { DayClock, applyEnvironment } from './shared/daynight.js';
import { Surprises, SHOAL_R } from './shared/shoal.js';
import { StormFx, EVENTS, STORM_BONUS, isStormy } from './shared/storm.js';
import { initEconomy, coolerFull, addToCooler, useBait, baitCount, renderCooler,  fishPrice } from './shared/economy.js';
import { GEAR, item, initGear, unlockAll, rig, has } from './shared/gear.js';
import { BIG, tierOf, starsOf, totalStars, mapStars, MAX_STARS, LEGENDS, legendOf, legendsCaught, legendReady, legendFish, legendNow, heirOf, hintCount, giveHint, rollTasks, feedTasks, taskCount } from './shared/progress.js';
import { renderShop } from './shared/shop.js';
import { icon, gearIcon, baitIcon, starRow } from './shared/icons.js';
import { Night } from './shared/night.js';
import { VARIANTS, KINDS, rareChance, variantCount, variantTotal, drawFishV } from './shared/variants.js';
import { POND, POND_STARS, initPond, pondCap, pondRoom, buildPond, toPond, takeOut, pondIncome, payPond, newWish, checkWish } from './shared/pond.js';
import { PondScene, placePond, brookDist } from './shared/pondscene.js';
import { TROPHIES, HATS, SKINS, DECO, initTrophies, checkTrophies, needOf, rewardText, hatsOf, skinsOf, decoOf } from './shared/trophies.js';
import { Tutorial } from './shared/tutorial.js';
import { ShadowCache } from './shared/shadowcache.js';
import { initSmoke, hoursOf, freshLeft, spoil, smoking, smokeDone, startSmoke, takeSmoke, sellSmoke, smokeValue, SMOKE_CAP, SMOKE_HOURS, SOON } from './shared/smoke.js';
import { BOAT, TOW, initBoats, boatFor } from './shared/boatlist.js';
import { BoatModel, Wake, findMooring } from './shared/boats.js';
import { Trawler } from './shared/trawler.js';
import { NetWork, initNets } from './shared/nets.js';
import { CRAB, potCatch, potState, potDays } from './shared/crabs.js';
import { OpenSea } from './shared/opensea.js';
import { poseBoat } from './shared/player.js';
import { Story, LETTER } from './shared/story.js';
import { Visit } from './shared/visit.js';
import { Title } from './shared/title.js';
import { Feedback, errors } from './shared/feedback.js';
import { Money, starFly } from './shared/reward.js';
import { readSave, keepCopy } from './shared/backup.js';
import { PEOPLE, ORDER, stateOf } from './shared/residents.js';
import { speciesHave } from './shared/aquadata.js';

const $ = id => document.getElementById(id);
const MAP_STORE = 'angelspiel.editor.map', DRAFT = 'angelspiel.editor.draft.', SET_STORE = 'angelspiel.settings';
/* Testmodus: nur in der eigenen Admin-App, auf dem eigenen Rechner oder auf der Website mit ?admin in der Adresse. In der normalen App gibt es ihn nicht. */
const ADMIN_APP = document.body.classList.contains('admin-build'), IN_APP = document.body.classList.contains('in-app');
const MAY_ADMIN = ADMIN_APP || (!IN_APP && (/[?&]admin\b/.test(location.search) || ['localhost', '127.0.0.1'].includes(location.hostname)));
const ADMIN = MAY_ADMIN && (() => { try { return JSON.parse(localStorage.getItem(SET_STORE) || '{}').admin ?? ADMIN_APP; } catch (e) { return ADMIN_APP; } })();
const SAVE_STORE = ADMIN ? 'angelspiel.save.admin' : 'angelspiel.save';
const touch = matchMedia('(pointer:coarse)').matches; if (touch) document.body.classList.add('touch');
const design = await loadDesign();

/* ---------------- Welt ---------------- */
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.info.autoReset = false;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, 1, 0.1, 400);
const pix = new PixelPass(renderer, !touch), world = new World(scene); world.batchProps = true;

/* ---------------- Gewässer (Maps) ---------------- */
let MAPS = [{ id: 'waldteich', name: 'Waldteich', file: 'waldteich.json', level: 1, waterType: 'pond', desc: 'Ein ruhiger Teich mitten im Wald.' }];
try { MAPS = (await loadJson('maps/index.json', x => Array.isArray(x) && x.length > 0)).filter(m => (m.needs || 1) <= FORMAT); for (const m of MAPS) if (m.species) m.species = m.species.filter(id => FISH_BY_ID[id]); } catch (e) { }
try { if (localStorage.getItem(MAP_STORE)) MAPS.push({ id: 'custom', name: 'Eigene Map', level: 1, custom: true, desc: 'Deine Map aus dem Map-Editor.' }); } catch (e) { }
const atMap = () => MAPS.find(m => m.id === map.id)?.at || 'an diesem Gewässer';
async function loadMapData(id) { const m = await loadRaw(id); m.species = MAPS.find(e => e.id === m.id)?.species; return m; }
async function loadRaw(id) {
  const e = MAPS.find(m => m.id === id) || MAPS[0];
  try {
    if (e.custom) { const m = decodeMap(localStorage.getItem(MAP_STORE)); m.id = 'custom'; return m; }
    const dr = localStorage.getItem(DRAFT + e.id); if (dr) { const m = decodeMap(dr); m.id = e.id; return m; } // im Editor bearbeitete Fassung (nur in diesem Browser)
    const m = decodeMap(await loadJson('maps/' + e.file, x => x.format === 'angelspiel-map')); m.id = m.id || e.id; return m;
  } catch (err) { const m = createStarterMap(); m.id = 'waldteich'; return m; }
}
let savedMapId = 'waldteich';
try { savedMapId = JSON.parse(localStorage.getItem(SAVE_STORE) || '{}').mapId || 'waldteich'; } catch (e) { }
let map = await loadMapData(savedMapId);
/* Grafikstufen: Flüssig / Ausgewogen / Schön */
const QUALITY = {
  low:  { name: 'Flüssig',    ao: 0, shadow: 1024, shadowR: 13, deco: 0.5, tileCap: 2, far: 90,  hdr: false, fish: 9, model: 0.6, px: 1.5, lod: 1.4, tiny: 16, note: 'Weniger Gras, einfachere Flächen, kurze Sichtweite.' },
  mid:  { name: 'Ausgewogen', ao: 0.75, shadow: 2048, shadowR: 18, deco: 0.8, tileCap: 3, far: 150, hdr: false, fish: 14, model: 0.75, px: 1, lod: 1, tiny: 26, note: 'Guter Kompromiss fürs Handy.' },
  high: { name: 'Schön',      ao: 0.85, shadow: 2048, shadowR: 24, deco: 1,   tileCap: 9, far: 300, hdr: true, fish: 18, model: 1, px: 1, lod: 0, tiny: 60,  note: 'Volle Details, für PC und schnelle Handys.' }
};
let qualKey = touch ? 'mid' : 'high';
try { const s = JSON.parse(localStorage.getItem('angelspiel.settings') || '{}'); if (QUALITY[s.quality]) qualKey = s.quality; } catch (e) { }
const curStyle = () => design.style; // ein Look für alle, eingestellt im Map-Editor
function qualitySetup(Q) { pix.pxScale = Q.px; pix.ao = Q.ao; world.setModelQuality(Q.model); world.lodBias = Q.lod; world.tinyFar = Q.tiny; world.castFar = Q.shadowR * 1.1 + 4; world.tileCap = Q.tileCap; world.decoDensity = curStyle().deco * Q.deco; world.setShadowSize(Q.shadow); camera.far = Q.far; camera.updateProjectionMatrix(); }
world.setLook(curStyle().look); world.tile = curStyle().tile; qualitySetup(QUALITY[qualKey]);
world.setMap(map); world.setShadowFocus(new THREE.Vector3(), QUALITY[qualKey].shadowR); 
function useStyle() {
  const st = curStyle(); applyStyle(st, pix, world, qualKey === 'low'); pix.setSize(innerWidth, innerHeight);
  world.setTile(st.tile); world.setDecoDensity(st.deco * QUALITY[qualKey].deco);
}
useStyle();
$('ttl').textContent = map.name;
const setFlow = () => { const f = map.flow || { x: 0, z: 0 }; if (world.setWaterFlow) world.setWaterFlow(f.x || 0, f.z || 0); };
setFlow();

/* ---------------- Klang & Einstellungen ---------------- */
let settings = { ...DEFAULT_SOUND, quality: qualKey, fps: false, water: 0, seasonMode: 'auto', view: null, camCtl: 'stick', camSpeed: 1 };
try { const s = localStorage.getItem(SET_STORE); if (s) settings = { ...settings, ...JSON.parse(s) }; } catch (e) { }
const cam = design.cam;
if (world.setWaterStyle) world.setWaterStyle(settings.water || 0);
const audio = new GameAudio(settings); audio.light = map.light;
const unlockAudio = () => audio.unlock();
addEventListener('pagehide', () => store()); addEventListener('pointerdown', unlockAudio); addEventListener('keydown', unlockAudio);
document.addEventListener('visibilitychange', () => { if (document.hidden) store(); if (!audio.ctx) return; if (document.hidden) audio.ctx.suspend(); else audio.ctx.resume(); });
const vib = (p, s) => { if (settings.vibrate) vibrate(p, s); };
function storeSettings() { try { localStorage.setItem(SET_STORE, JSON.stringify(settings)); } catch (e) { } audio.set(settings); }
function syncSettings() {
  for (const [chk, key] of [['sMusic', 'music'], ['sAmb', 'amb'], ['sSfx', 'sfx'], ['sVib', 'vibrate']]) $(chk).checked = settings[key];
  for (const [rng, key, chk] of [['vMusic', 'musicVol', 'music'], ['vAmb', 'ambVol', 'amb'], ['vSfx', 'sfxVol', 'sfx']]) { $(rng).value = Math.round(settings[key] * 100); $(rng + 'O').textContent = Math.round(settings[key] * 100) + ' %'; $(rng).closest('.cr').classList.toggle('off', !settings[chk]); }
}
function syncQual() {
  document.querySelectorAll('#qual [data-q]').forEach(b => b.classList.toggle('on', b.dataset.q === qualKey));
  document.querySelectorAll('#wstyle [data-w]').forEach(b => b.classList.toggle('on', +b.dataset.w === (settings.water || 0)));
  document.querySelectorAll('#season [data-s]').forEach(b => b.classList.toggle('on', b.dataset.s === (settings.seasonMode || 'auto')));
  $('qualNote').textContent = QUALITY[qualKey].note; $('sFps').checked = !!settings.fps; $('fps').classList.toggle('hidden', !settings.fps);
}
// Nach einem Neuaufbau der Objekte das Boot unter der Figur wiederfinden
function refreshBoat() { if (player.boat) { const g = world.propGroup.children.find(q => q.userData.prop === player.boat.o); if (g) player.boat.g = g; } }
function applyQuality(k) {
  qualKey = k; settings.quality = k; storeSettings(); const Q = QUALITY[k]; pix.pxScale = Q.px; world.lodBias = Q.lod; world.tinyFar = Q.tiny; world.castFar = Q.shadowR * 1.1 + 4; world.setModelQuality(Q.model);
  pix.setHDR(Q.hdr); pix.ao = Q.ao; world.setShadowSize(Q.shadow); world.setShadowFocus(new THREE.Vector3(), Q.shadowR); camera.far = Q.far; camera.updateProjectionMatrix();
  const tileChanged = world.tileCap !== Q.tileCap; world.tileCap = Q.tileCap; if (tileChanged) world.rebuildTerrain();
  fishing.school.count = Q.fish; useStyle(); refreshBoat(); syncQual();
}
$('qual').onclick = e => { const b = e.target.closest('[data-q]'); if (b) applyQuality(b.dataset.q); };
$('season').onclick = e => { const b = e.target.closest('[data-s]'); if (!b) return; settings.seasonMode = b.dataset.s; storeSettings(); syncQual(); };
$('wstyle').onclick = e => { const b = e.target.closest('[data-w]'); if (!b) return; settings.water = +b.dataset.w; if (world.setWaterStyle) world.setWaterStyle(settings.water); storeSettings(); syncQual(); };
syncSettings(); syncQual(); $('sCalm').checked = !!settings.calmNight;
$('pSet').addEventListener('input', e => {
  if (e.target.id === 'sFps') { settings.fps = e.target.checked; storeSettings(); syncQual(); return; }
  if (e.target.id === 'sCalm') { settings.calmNight = e.target.checked; storeSettings(); mutV = -1; return; }
  const id = e.target.id, m = { sMusic: 'music', sAmb: 'amb', sSfx: 'sfx', sVib: 'vibrate' }[id], v = { vMusic: 'musicVol', vAmb: 'ambVol', vSfx: 'sfxVol' }[id];
  if (m) settings[m] = e.target.checked; else if (v) settings[v] = +e.target.value / 100; else return;
  storeSettings(); syncSettings(); if (m === 'vibrate' && settings.vibrate) testVib();
});

/* ---------------- Spielstand ---------------- */
let save = { v: 2, xp: 0, rod: 'bamboo', bait: 'bread', fish: [], records: {}, counts: {}, board: {}, medals: {}, mapId: map.id };
const [stored, saveBroken] = readSave(SAVE_STORE); if (stored) save = { ...save, ...stored }; if (saveBroken) try { localStorage.setItem(SAVE_STORE + '.kaputt', localStorage.getItem(SAVE_STORE)); } catch (e) { }
initEconomy(save); initGear(save); if (ADMIN) unlockAll(save); save.board = save.board || {}; save.medals = save.medals || {}; save.legends = save.legends || {}; save.hints = save.hints || {}; save.streak = save.streak | 0; initTrophies(save); initPond(save);
for (const id in save.counts) if (save.medals[id] == null) save.medals[id] = 0; // ältere Fänge: mindestens ein Stern
if (!Array.isArray(save.open)) { const L = levelFromXp(save.xp).level; save.open = MAPS.filter(m => m.level <= L && save.xp > 0).map(m => m.id); } // schon erreichte Gewässer bleiben offen
if (!save.sternV) { const alt = { waldteich: 0, see: 7, fluss: 16, nebelmoor: 24, nordsee: 34, bergsee: 44, ostsee: 54 }, n = totalStars(save); save.open = [...new Set([...save.open, ...MAPS.filter(m => alt[m.id] != null && alt[m.id] <= n).map(m => m.id)])]; save.sternV = 1; } // v0.41: höhere Sternzahlen, schon offene Karten bleiben offen
const caught = () => Object.values(save.counts).reduce((a, b) => a + b, 0);
if (save.tut == null) save.tut = caught() >= 2 || ADMIN ? 99 : 0;
const clock = new DayClock(save.clock || {});
initSmoke(save, hoursOf(clock)); initBoats(save); initNets(save); if (ADMIN) save.pots.own = Math.max(save.pots.own, 6);
const WEATHER_DE = { sun: 'sonnig', cloud: 'bewölkt', rain: 'Schauer', fog: 'neblig', wind: 'windig', thunder: 'Gewitter', storm: 'Sturm', snow: 'Schneefall' };
const SEASON_DE = { spring: 'Frühling', summer: 'Sommer', autumn: 'Herbst', winter: 'Winter' };
const currentSeason = () => settings.seasonMode && settings.seasonMode !== 'auto' ? settings.seasonMode : (clock.season || 'summer');
world.setSeason(currentSeason());
const store = () => { if (save.v === 0) return; save.clock = clock.serialize(); try { localStorage.setItem(SAVE_STORE, JSON.stringify(save)); } catch (e) { } };
const stars = () => ADMIN ? 999 : totalStars(save), isOpen = m => m.custom || ADMIN || (m.stars || 0) <= totalStars(save) || save.open.includes(m.id);
const nextMap = () => MAPS.filter(m => !isOpen(m)).sort((a, b) => a.stars - b.stars)[0];
/* Solange ein Fang gezeigt wird, warten Münzen, Sterne und Aufträge oben im Bild (hold) und laufen danach sichtbar hoch */
const money = new Money(audio); let hold = 0;
function release() { const n = Math.max(0, hold - 1); hold = 0; renderHudTasks(); if (n) starFly(Math.min(3, n), updLevel); else updLevel(); }
function updLevel() { if (hold) return; const n = totalStars(save), m = nextMap(), from = Math.max(0, ...MAPS.filter(x => !x.custom && (x.stars || 0) <= n).map(x => x.stars || 0)); $('lvlT').textContent = '★ ' + n; $('lvlB').style.width = (m ? (n - from) / (m.stars - from) * 100 : 100) + '%'; money.set(save.money || 0); }
updLevel(); const pond = new PondScene(world, scene, { splash: s => audio.splash(s), eat: () => audio.jump(0.35) }); if (save.own.camp.length || decoOf(save).length || save.pond.lv) { placeCamp(map); if (save.pond.lv) world.rebuildDeco(); world.rebuildProps(); pond.set(map.objects.find(o => o.t === 'campteich') || null, save.pond.fish); }

/* ---------------- Figur & Angeln ---------------- */
const player = new Player(world, scene, world.grad, design.char); if (save.skin) { player.skin = SKINS[save.skin]; player.setChar(player.char); } if (ADMIN && HEADS[save.head]) { player.mask = save.head; player.setChar(player.char); } player.spawn();
const sea = new OpenSea(world), wake = new Wake(scene, world); sea.build();
const shadowCache = new ShadowCache(renderer, world, () => [player.mesh, player.boat && player.boat.g, player.my && player.my.g, story.fig && story.fig.g]);
player.onStep = s => { audio.step(s); if (s === 'water' && fishing.school && !has(save, 'waders')) fishing.school.scare(player, 1.5); }; // wer ins Wasser stapft, verscheucht Fische in der Nähe
player.atPond = p => pond.near(p.x, p.z, p.rot);
player.atFolk = p => story.near(p);
player.atSmoker = p => map.objects.some(o => o.t === 'raeucherofen' && Math.hypot(o.x - p.x, o.z - p.z) < 1.45);
player.texts = {
  get folk() { const P = PEOPLE[map.id]; return touch ? P.name : `${P.name}<small><kbd>F</kbd> reden</small>`; },
  smoker: touch ? 'Räucherofen' : 'Räucherofen<small><kbd>F</kbd> Fische räuchern</small>',
  myboat: d => touch ? d.name : `${d.name}<small><kbd>F</kbd> einsteigen</small>`,
  pond: touch ? 'Dein Teich' : 'Dein Teich<small><kbd>F</kbd> ansehen, füttern, ausbauen</small>',
  tent: touch ? 'Zelt (Home Point)<small>Kühlbox, Laden, Schlafen, Reisen</small>' : 'Zelt (Home Point)<small><kbd>F</kbd> öffnen: Kühlbox, Laden, Schlafen, Reisen</small>',
  fish: touch ? 'Angelplatz' : 'Angelplatz<small><kbd>F</kbd> Angel auspacken</small>',
  ice: touch ? 'Auf dem Eis<small>Hier kannst du ein Eisloch bohren</small>' : 'Auf dem Eis<small><kbd>F</kbd> Eisloch bohren</small>',
  boat: touch ? 'Ruderboot' : 'Ruderboot<small><kbd>F</kbd> einsteigen</small>',
  land: touch ? 'Im Boot<small>Angeln oder am Ufer aussteigen</small>' : 'Im Boot<small><kbd>F</kbd> angeln · <kbd>R</kbd> aussteigen</small>',
  boatFish: touch ? 'Im Boot' : 'Im Boot<small><kbd>F</kbd> Angel auspacken</small>'
};
const fishing = new Fishing(world, scene, player, onFishEvent);
const nightMode = new Night({ world, scene, camera, player, audio, save, calm: () => settings.calmNight, vib: p => vib(p) });
const story = new Story({ save, store: () => store(), audio, vib: p => vib(p), renderer, world, scene, player, maps: MAPS, map: () => map, open: id => { const m = MAPS.find(x => x.id === id); return !!m && isOpen(m); }, stars: () => stars(), season: () => currentSeason(), toast: (a, b) => toast(a, b), updLevel: () => updLevel(), hud: () => renderHudTasks(), toAquarium: () => visit.enter(true), inside: () => visit.on, el: $('mTalk') });
const visit = new Visit({ save, store: () => store(), world, scene, player, camera, renderer, pix, grad: world.grad, audio, vib: p => vib(p), toast: (a, b) => toast(a, b), fade: (...a) => fade(...a), wait: ms => wait(ms), story, isOpen: id => story.open(id), back: () => backToCamp(), quality: () => qualKey, updateControls: re => { if (re) updLevel(); updateControls(); }, fmtL: l => fmtL(l), fmtW: g => fmtW(g), maps: MAPS, stats: travelStats });
function travelStats() { const R = Object.entries(save.records), big = R.sort((a, b) => b[1].weight - a[1].weight)[0]; return [['Spieltage', clock.day], ['Gefangene Fische', caught().toLocaleString('de-DE')], ['Arten', `${speciesHave(save)} von ${FISH.length}`], ['Sterne', `${totalStars(save)} von ${MAX_STARS}`], ...(big ? [['Schwerster Fisch', `${FISH_BY_ID[big[0]].name}, ${fmtW(big[1].weight)}`]] : []), ['Seltene Fische', variantTotal(save)], ['Trophäen', `${Object.keys(save.troph || {}).length} von ${TROPHIES.length}`]]; }
const tutorial = new Tutorial({ el: $('tut'), touch, player, fishing, world, scene, get: () => save.tut, set: v => { save.tut = v; store(); }, done: () => { save.tasks = null; newTasks(); store(); toast('<b>Viel Spaß!</b><small>Links oben stehen deine Aufträge für heute.</small>', 3600); } });
let askedDay = clock.isNight ? dayId() : -1; if (!save.tasks || !Array.isArray(save.tasks.list)) save.tasks = { day: -1, list: [] };
fishing.rod = rig(save);
fishing.bait = BAITS.find(b => b.id === save.bait) || BAITS[0];
fishing.flow = map.flow || { x: 0, z: 0 }; fishing.school.count = QUALITY[qualKey].fish;
fishing.rate = () => (fishing.easy ? 0.55 : 1) * (has(save, 'bed') && clock.time >= 5 && clock.time < 9 && save.slept === clock.day ? 0.8 : 1) * (fishing.rod.lure && ['lure', 'spinner'].includes(fishing.bait.id) ? 0.75 : 1) * surprises.rate(fishing.to.x, fishing.to.z) * sea.rate(fishing.to.x, fishing.to.z) * nets.rate(fishing.to.x, fishing.to.z);
fishing.special = ctx => { if (fishing.easy) { const c = ['roach', 'rudd', 'crucian', 'bleak', 'gudgeon'].filter(i => !ctx.species || ctx.species.includes(i)), n = c.filter(i => !save.counts[i]); if (c.length) return makeFish((n.length ? n : c)[Math.random() * (n.length || c.length) | 0]); }
  const l = legendNow(save, map.id, dayId()); return l && fishing.special !== null && legendReady(l, ctx, clock.time) && Math.random() < 0.34 ? legendFish(l) : null; };
fishing.school.rare = () => fishing.easy || save.tut < 90 ? 0 : (forceRare ? 1 : rareChance(save, caught()) * (surprises.shooting ? 2 : 1));
fishing.school.getEnv = () => ({ phase: clock.phase, season: currentSeason(), weather: clock.weather });
fishing.school.onRare = (f, k) => { audio.shimmer(); if (['off', 'ready', 'wait'].includes(fishing.state)) toast(`<b>Da schimmert etwas!</b><small>${save.dryTip ? `${FISH_BY_ID[f.data.id].name} (${VARIANTS[k].name}) ist im Wasser.` : 'Ein seltener Fisch ist im Wasser. Such das Funkeln und wirf in seine Nähe. Entwischt er, ist er weg.'}</small>`, save.dryTip ? 3400 : 5600); save.dryTip = 1; };
let forceRare = false;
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
  if (ev === 'bite') { $('biteFx').classList.remove('hidden'); const pw = Math.min(1, fishing.fish?.power || 0.3); vib(pw > 0.75 ? [170, 40, 170] : pw > 0.4 ? [130, 40, 70] : 110); audio.bite(); if (fishing.bait.id !== 'bread') { useBait(save, fishing.bait.id); store(); updateBaitChip(); } }
  if (ev === 'state' && data !== 'bite') $('biteFx').classList.add('hidden');
  if (ev === 'fightStart') { vib([60, 40, 60]); audio.splash(1.1); }
  if (ev === 'cast') audio.cast(data);
  if (ev === 'land') audio.splash(0.6);
  if (ev === 'drill') { audio.step('gravel'); setTimeout(() => audio.step('gravel'), 120); setTimeout(() => audio.splash(0.3), 300); }
  if (ev === 'nibble') { audio.nibble(); vib(30, 0.45); }
  if (ev === 'strike' && data) { bump('strike'); $('perf').classList.remove('hidden', 'go'); void $('perf').offsetWidth; $('perf').classList.add('go'); taskEvent({ perfect: true }); }
  if (ev === 'late') endStreak();
  if (ev === 'splash') audio.splash(data);
  if (ev === 'eddy' && !save.eddyTip) { save.eddyTip = 1; toast('Kehrwasser! Hier ist es ruhig, die Fische beißen schneller.', 3200); }
  if (ev === 'scared') toast('Zu nah dran! Der Fisch ist geflohen.', 1600);
  if (ev === 'run') { vib([40 + 90 * Math.min(1, fishing.fish?.power || 0.3), 30, 40]); $('fight').classList.add('hit'); setTimeout(() => $('fight').classList.remove('hit'), 260); }
  if (ev === 'lost') { audio.lost(); vib([30, 60, 30]); endStreak(); }
  if (ev === 'snapped') { bump('snap'); audio.snap(); vib([220, 60, 40]); endStreak(); const kg = data.weight / 1000; toast(`<b>Schnur gerissen!</b><small>${data.legend ? (data.gen ? heirOf(save, legendOf(data.legend)) : legendOf(data.legend)).name : FISH_BY_ID[data.id].name} mit ${fmtW(data.weight)}. Deine Schnur hält ${fishing.rod.lineKg.toLocaleString('de-DE')} kg.${kg > fishing.rod.lineKg * 1.3 ? ' Im Laden gibt es stärkere.' : ' Lass los, wenn sie rot wird.'}</small>`, 5200); }
  if (ev === 'caught') { catchInfo = landFish(data, fishing.fight && fishing.fight.perfect, fishing.perfect); fishing.show = { full: catchInfo.full, color: catchInfo.legend ? '#c9a0ff' : catchInfo.v ? VARIANTS[catchInfo.v].side : TIERS[catchInfo.tier].ray }; vib([80, 40, 80, 40, 160]); if (catchInfo.full) audio.leap(); else audio.splash(1.2); }
  if (ev === 'present') showCatch(catchInfo);
  if (ev === 'state') updateControls();
}

/* ---------------- Fang: Wertung, Medaille, Auftritt ---------------- */
const TIERS = [
  { key: 'bronze', name: 'Bronze', col: ['#7a4524', '#c07a45', '#e8ab74', '#ffd9b0'], ray: '#e8a060' },
  { key: 'silver', name: 'Silber', col: ['#66707c', '#a9b4c0', '#dbe3ea', '#ffffff'], ray: '#bcd4ea' },
  { key: 'gold', name: 'Gold', col: ['#9a6410', '#e8a521', '#ffcf5a', '#fff3b8'], ray: '#ffcf5a' }
];
let catchInfo = null, catchTimers = [];
function dayId() { return clock.time < 5 ? clock.day - 1 : clock.day; } // die Nacht gehört noch zum Vortag
function endStreak() { if (save.streak > 2) toast(`Serie von ${save.streak} Fischen zu Ende.`, 1800); save.streak = 0; taskEvent({ streak: 0 }); }
const bump = (k, n = 1) => { save.stats[k] = (save.stats[k] | 0) + n; };
function landFish(c, perfect = false, strike = false) {
  hold = hold || 1; const before = totalStars(save), openBefore = MAPS.filter(isOpen).length, f = FISH_BY_ID[c.id], L = !c.legend ? null : c.gen ? heirOf(save, legendOf(c.legend)) : legendOf(c.legend), first = !save.counts[c.id], rec = save.records[c.id], record = !first && !!rec && c.len > rec.len, tier = tierOf(c.size ?? 0.3), was = starsOf(save, c.id), night = clock.isNight, stormy = isStormy(clock.weather);
  save.counts[c.id] = (save.counts[c.id] || 0) + 1; save.streak++;
  const v = c.v && VARIANTS[c.v] ? c.v : null, vNew = v && !(save.variants[c.id] || {})[v]; if (v) { const A = save.variants[c.id] = save.variants[c.id] || {}; A[v] = (A[v] | 0) + 1; save.dry = 0; } else save.dry = (save.dry | 0) + 1;
  save.stats.streak = Math.max(save.stats.streak | 0, save.streak); if (night) bump('night'); if (stormy) bump('storm'); if (perfect) bump('perfect'); if (fishing.ice) bump('ice'); if (c.len < 7) bump('tiny'); if (clock.time < 1) bump('ghost'); if (surprises.shooting) bump('wish'); if (surprises.at && Math.hypot(fishing.to.x - surprises.at.x, fishing.to.z - surprises.at.z) < SHOAL_R) bump('shoal');
  if (first || record || !rec) save.records[c.id] = { len: c.len, weight: c.weight };
  if (save.medals[c.id] == null || tier > save.medals[c.id]) save.medals[c.id] = tier;
  const bonus = Math.min(0.75, Math.min(0.3, (save.streak - 1) * 0.05) + (strike ? 0.1 : 0) + (perfect ? 0.1 : 0) + (night ? 0.25 : 0) + (stormy ? STORM_BONUS : 0));
  const entry = { id: c.id, len: c.len, weight: c.weight, t: Date.now(), water: map.id, map: map.name, ...(bonus ? { bonus: Math.round(bonus * 100) / 100 } : {}), ...(night ? { night: dayId() } : {}), ...(v ? { v } : {}), h: Math.round(hoursOf(clock) * 100) / 100 };
  save.fish.unshift(entry); if (save.fish.length > 200) save.fish.length = 200;
  const b = save.board[map.id] = save.board[map.id] || []; b.push(entry); b.sort((x, y) => y.weight - x.weight); const rank = b.indexOf(entry) + 1; if (b.length > 15) b.length = 15; // Rangliste je Gewässer
  let price = fishPrice(entry), full = false, mode = 'cooler';
  if (L) { mode = 'legend'; price = L.reward; save.money += price; const old = save.legends[L.map]; if (!old || c.len > old.len) save.legends[L.map] = { len: c.len, weight: c.weight, day: clock.day, ...(L.gen ? { name: L.name } : {}) }; if (L.gen) { save.heirs[L.map] = (save.heirs[L.map] | 0) + 1; save.heirDay[L.map] = dayId(); } else if (legendsCaught(save) >= LEGENDS.length && !save.finale) { askT = 1.4; askQ.push(['<h2>Alle sieben Legenden!</h2><p>Frieda hat schon die Girlanden aufgehängt. Im Aquarium warten alle auf dich.</p>', [['Zur Eröffnungsfeier', () => visit.enter(true), 1], ['Später']]]); } }
  else if (f.protect) { mode = 'protect'; price = Math.round(f.protect * (0.7 + (c.size ?? 0.3)) * (v ? VARIANTS[v].mult : 1)); save.money += price; }
  else { full = coolerFull(save); if (!full) addToCooler(save, entry); }
  save.today = save.today && save.today.day === dayId() ? save.today : { day: dayId(), n: 0, night: 0 }; save.today.n++; if (night) save.today.night++; if (night) nightMode.mut = Math.min(100, nightMode.mut + 14);
  if (!save.pond.lv && !save.pondTip && save.money >= POND[1].price && totalStars(save) >= POND_STARS) { save.pondTip = 1; setTimeout(() => toast('<b>Zeit für einen eigenen Teich?</b><small>Im Zelt unter Kühlbox kannst du ihn anlegen.</small>', 5200), 6000); }
  queueTrophies(); const done = taskEvent({ fish: c, phase: clock.phase, streak: save.streak, tier }, true); store(); updLevel();
  const gained = totalStars(save) - before; hold += gained; const opened = ADMIN ? [] : MAPS.filter(isOpen).length > openBefore ? MAPS.filter(m => !m.custom && (m.stars || 0) > before && (m.stars || 0) <= before + gained) : [];
  return { c, entry, v, vNew, legend: L, prev: first ? null : rec || null, first, record, tier, stars: starsOf(save, c.id), gained, perfect, strike, streak: save.streak, bonus, night, stormy, rank, coolerFull: full, price, mode, newWaters: opened, done, full: first || record || gained > 0 || tier === 2 || !!L || !!v };
}
/* Medaille als Pixelbild: Band, Prägung, Fisch */
function drawMedal(cv, tier, id) {
  const T = TIERS[tier].col, S = 44, H = 56; cv.width = S; cv.height = H; const g = cv.getContext('2d'); g.clearRect(0, 0, S, H);
  const px = (x, y, c, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  for (let y = 0; y < 22; y++) { const o = Math.round(y * 0.42); px(8 + o, y, '#b8402f', 9); px(11 + o, y, '#f3e3c0', 3); px(27 - o, y, '#8f2f24', 9); px(30 - o, y, '#e0cda4', 3); }
  const cx = 21.5, cy = 36.5;
  for (let y = 16; y < H; y++) for (let x = 0; x < S; x++) {
    const dx = x - cx, dy = y - cy, a = Math.atan2(dy, dx), d = Math.hypot(dx, dy), R = 17.6 + (Math.cos(a * 12) > 0 ? 1.3 : 0); if (d > R) continue;
    const lit = (-dx - dy) / (d + 0.01); let c = d > R - 1.4 ? T[0] : d > 13.8 ? (lit > 0.3 ? T[2] : lit < -0.7 ? T[0] : T[1]) : d > 12.6 ? T[0] : lit > 0.2 && d > 9 ? T[2] : T[1]; px(x, y, c);
  }
  const f = document.createElement('canvas'); drawFishProcedural(f, id, 1); const s = document.createElement('canvas'); s.width = f.width; s.height = f.height; const q = s.getContext('2d'); q.drawImage(f, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = T[0]; q.fillRect(0, 0, s.width, s.height);
  g.imageSmoothingEnabled = false; g.drawImage(s, 10, 31, 24, 12); q.fillStyle = T[3]; q.fillRect(0, 0, s.width, s.height); g.drawImage(s, 9, 30, 24, 12);
  px(12, 27, T[3], 3); px(11, 28, T[3], 2);
  for (let i = 0; i <= tier; i++) { const x = 21 + (i - tier / 2) * 6 | 0; px(x, 45, T[3], 2, 2); px(x - 1, 46, T[3], 4); }
}
function showCatch(I) {
  catchTimers.forEach(clearTimeout); catchTimers = [];
  const c = I.c, f = FISH_BY_ID[c.id], T = I.legend ? { ...TIERS[2], ray: '#c9a0ff' } : I.v ? { ...TIERS[I.tier], ray: VARIANTS[I.v].side } : TIERS[I.tier], quick = !I.full;
  const title = I.legend ? 'Legendär!' : I.v ? `Selten: ${VARIANTS[I.v].name}!` : I.first ? 'Neue Art entdeckt!' : I.gained ? 'Neuer Stern!' : I.record ? 'Neuer Rekord!' : I.tier === 2 ? 'Prachtexemplar!' : 'Gefangen!';
  const badges = [I.vNew && 'Neu im Album', I.first && save.story && !I.legend && I.mode !== 'legend' && 'Zieht ins Aquarium', I.gained > 0 && `+${I.gained} ${I.gained > 1 ? 'Sterne' : 'Stern'}`, I.record && 'Persönlicher Rekord', I.streak > 1 && `Serie ${I.streak}`, I.strike && 'Perfekter Anschlag', I.perfect && 'Makelloser Drill', I.night && 'Nachtfang', I.stormy && 'Sturmfang', I.rank && I.rank <= 3 && !I.first && `Platz ${I.rank} ${atMap()}`].filter(Boolean), cm = k => Math.ceil(f.len[0] + (f.len[1] - f.len[0]) * k) + ' cm';
  $('ban').textContent = title; $('ban').className = 'ban' + (quick ? ' small' : ''); 
  const cd = $('card'); cd.className = 'card glass catch' + (quick ? ' quick' : '') + (I.legend ? ' leg' : ''); cd.style.setProperty('--ray', T.ray);
  cd.innerHTML = `<div class="cmed"><canvas id="cMed"></canvas></div><div class="cinfo"><h2>${I.legend ? I.legend.name : f.name}${I.v ? ` <em class="vtag var-${I.v}">${VARIANTS[I.v].name}</em>` : ''}</h2><div class="lat">${I.legend ? `Legendärer ${f.name}${I.legend.gen ? `, ${I.legend.gen}. Generation` : ''}` : f.latin}</div>
    <div class="cst">${starRow(I.legend ? 3 : I.stars)}</div></div>
    <div class="cfoot"><div class="cnum"><div><b id="nLen"></b><span>Länge</span></div><div><b id="nWgt"></b><span>Gewicht</span></div><div><b>${I.price}</b><span>${I.mode === 'cooler' ? (I.v ? `Münzen (×${VARIANTS[I.v].mult})` : I.bonus ? `Münzen, +${Math.round(I.bonus * 100)} %` : 'Münzen wert') : 'Münzen Prämie'}</span></div></div>
    ${I.legend ? `<p class="info">${I.legend.story}</p>` : `<div class="cscale"><div class="cs-h"><span>Größe für diese Art</span>${I.prev ? `<span>${I.record ? 'Vorher' : 'Dein Rekord'}: ${fmtL(I.prev.len)}</span>` : ''}</div><div class="cs-b"><i></i><i></i><i></i><u style="left:${Math.max(2, Math.min(98, (c.size ?? 0.3) * 100))}%"></u></div><div class="cs-l"><span>★</span><span>★★ ab ${cm(BIG)}</span><span>★★★</span></div></div>`}
    ${badges.length ? `<div class="badges">${badges.map((x, i) => `<span style="animation-delay:${(quick ? 0.25 : 1.75) + i * 0.12}s">${x}</span>`).join('')}</div>` : ''}
    ${I.newWaters.length ? `<p class="info"><b style="color:var(--gold)">Neue Karte offen: ${I.newWaters.map(m => m.name).join(', ')}!</b><br>Reisen kannst du im Zelt.</p>` : ''}
    ${I.mode === 'protect' ? '<p class="info">Streng geschützt. Forscher markieren ihn und zahlen dir eine Prämie, dann schwimmt er weiter.</p>' : ''}
    ${I.coolerFull ? '<p class="info"><b style="color:#ff8a6a">Die Kühlbox ist voll.</b> Verkauf im Zelt Fische, um Platz zu schaffen. Diesen Fisch lässt du wieder frei.</p>' : ''}
    ${I.mode === 'cooler' && pondRoom(save) ? '<button class="sbtn" id="cPond">In den Teich</button>' : ''}<button class="pbtn" id="cOk">${I.mode !== 'cooler' ? 'Foto machen und freilassen' : I.coolerFull ? 'Freilassen' : 'In die Kühlbox'}</button></div>`;
  drawMedal($('cMed'), I.tier, c.id); $('mCard').classList.remove('hidden'); document.body.classList.add('showing');
  if (quick) audio.catchJingle(false); else if (I.v) audio.rare(); else if (I.first && !I.legend) audio.newSpecies(); else if (I.record && !I.legend) audio.record(); else audio.fanfare(I.legend ? 2 : I.tier); if (I.gained) catchTimers.push(setTimeout(() => audio.star(Math.min(3, I.gained)), quick ? 500 : I.first || I.record ? 3300 : 1900));
  // Zahlen hochzählen, dann Medaille aufstempeln
  const t0 = performance.now(), dur = quick ? 250 : 1100, set = k => { if (!$('nLen')) return; $('nLen').textContent = fmtL(Math.round(c.len * k * 10) / 10); $('nWgt').textContent = fmtW(Math.round(c.weight * k)); }; let lastTick = 0;
  const count = now => { const k = Math.min(1, Math.max(0, (now - t0 - (quick ? 0 : 350)) / dur)), e = 1 - Math.pow(1 - k, 2.2); set(e); if (!quick && k > 0 && now - lastTick > 55 && k < 1) { lastTick = now; audio.tick(e); } if (k < 1 && !$('mCard').classList.contains('hidden')) requestAnimationFrame(count); }; set(0); requestAnimationFrame(count);
  catchTimers.push(setTimeout(() => { cd.classList.add('stamped'); if (!quick) { audio.stamp(); vib([30, 30, 120]); } }, quick ? 200 : 1550));
  const close = () => { catchTimers.forEach(clearTimeout); $('mCard').classList.add('hidden'); document.body.classList.remove('showing'); fishing.continueAfterCatch(); updateControls(); for (const t of I.done || []) taskDone(t); };
  $('cOk').onclick = close; if ($('cPond')) $('cPond').onclick = () => { let i = save.cooler.findIndex(f => f.t === I.entry.t && f.id === I.entry.id); if (i < 0) { save.cooler.unshift({ ...I.entry, water: I.entry.water }); i = 0; } putInPond(i); pondMsg = null; close(); };
}

/* ---------------- Bedienelemente ---------------- */
let nets = null;
function updateBaitChip() { const n = baitCount(save, fishing.bait.id); $('bBait').innerHTML = `${baitIcon(fishing.bait)}<span>${fishing.bait.name}</span><em>${isFinite(n) ? n : '∞'}</em>`; $('bRod').innerHTML = `${icon('rod')}<span>${item('rod', save.rod).name}</span>`; }
updateBaitChip();
const IC = p => `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" fill="currentColor">${p}</svg>`;
const ICON = {
  fish: IC('<path d="M13 1h2v2h-1v2h-1v2h-1v2h-1v1h-1v2H9v1H8v1H7v-1H6v-1h1v-1h1V9h1V7h1V5h1V3h1V2h1z"/><path d="M14 4h1v6h-1zM12 10h3v1h-3zM13 11h1v2h-1zM12 13h2v1h-2z"/><path d="M2 12h2v1H2zM1 13h4v1H1z"/>'),
  tent: IC('<path d="M7 1h2v2h1v2h1v2h1v2h1v2h1v2h1v2H9v-4H7v4H1v-2h1v-2h1V9h1V7h1V5h1V3h1z"/>'),
  pond: IC('<path d="M4 2h8v1h2v2h1v6h-1v2h-2v1H4v-1H2v-2H1V5h1V3h2zM5 6v1H3v2h2v1h3V9h2v1h1v1h2V5h-2v1h-1v1H8V6z" fill-rule="evenodd"/>'),
  boat: IC('<path d="M7 1h2v7H7zM9 2h2v1h1v2h1v2H9zM1 9h14v2h-1v2h-2v1H4v-1H2v-2H1z"/>'),
  smoke: IC('<path d="M5 1h2v1h1v2H7v1h1v1H6V5H5V3h1V2H5zM10 1h1v1h1v2h-1v1h1v1h-2V5H9V3h1zM2 7h12v2h-1v5h1v1H2v-1h1V9H2zm3 3v1h1v1h3v-1h1v1h1v-2h-1v1H9v-1H6v0z" fill-rule="evenodd"/>'),
  ice: IC('<path d="M7 1h2v2h2v1H9v2h1v1h2V5h1v2h2v2h-2v2h-1V9h-2v1H9v2h2v1H9v2H7v-2H5v-1h2v-2H6V9H4v2H3V9H1V7h2V5h1v2h2V6h1V4H5V3h2z"/>'),
  cast: IC('<path d="M2 13h2v2H2zM4 11h2v2H4zM6 9h2v2H6zM8 7h2v2H8zM10 5h2v2h-2zM8 1h7v7h-2V4h-1V3H8z"/>'),
  pull: IC('<path d="M7 1h2v7h3v1h-1v1h-1v1H9v1H7v-1H6v-1H5V9H4V8h3zM2 13h12v2H2z"/>'),
  hook: IC('<path d="M7 1h3v3H9v6h2V8h1V7h1v5h-1v1h-1v1H6v-1H5v-1H4V9h2v3h1z"/>'),
  talk: IC('<path d="M2 2h12v1h1v7h-1v1H8v1H7v1H6v1H5v-3H2v-1H1V3h1zM4 6v2h2V6zm3 0v2h2V6zm3 0v2h2V6z" fill-rule="evenodd"/>'),
  look: IC('<path d="M5 3h6v1h2v1h1v1h1v1h1v2h-1v1h-1v1h-1v1h-2v1H5v-1H3v-1H2v-1H1V9H0V7h1V6h1V5h1V4h2zM6 5v1H5v4h1v1h4v-1h1V6h-1V5zm1 2h2v2H7z" fill-rule="evenodd"/>'),
  door: IC('<path d="M2 1h8v3H8V3H4v10h4v-1h2v3H2zM10 5h2v2h2v2h-2v2h-2V9H6V7h4z"/>'),
  reel: IC('<path d="M5 2h6v1h2v2h1v6h-1v2h-2v1H5v-1H3v-2H2V5h1V3h2zM7 5v2H5v2h2v2h2V9h2V7H9V5z"/>')
};
const MAIN = { tent: ['tent', 'Zelt'], fish: ['fish', 'Angeln'], ice: ['ice', 'Eisloch'], boat: ['boat', 'Einsteigen'], pond: ['pond', 'Teich'], smoker: ['smoke', 'Räuchern'], folk: ['talk', 'Reden'], glass: ['look', 'Ansehen'], exit: ['door', 'Hinaus'] };
const FMAIN = { ready: ['cast', 'Halten'], wait: ['pull', 'Einholen'], bite: ['hook', 'Jetzt!'], fight: ['reel', 'Halten'] };
let mainKey = '';
function updateControls() {
  const st = fishing.state, on = st !== 'off', ch = player.mode === 'free', work = nets && nets.busy, m = ch ? null : work ? (nets.mode === 'tow' ? ['pull', 'Einholen'] : null) : on ? (st === 'ready' && fishing.ice ? ['fish', 'Ablassen'] : FMAIN[st]) : MAIN[player.context], b = $('big');
  document.body.classList.toggle('fishing', on); document.body.dataset.st = st;
  b.classList.toggle('hidden', !m); b.classList.toggle('alert', st === 'bite');
  const key = m ? m.join() : ''; if (key !== mainKey) { mainKey = key; if (m) { b.innerHTML = ICON[m[0]] + `<span>${m[1]}</span>`; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); } }
  $('bBait').classList.toggle('hidden', st !== 'ready'); $('bRod').classList.toggle('hidden', st !== 'ready' || save.own.rod.length < 2); // mit nur einer Rute gibt es nichts zu wählen
  $('bPack').classList.toggle('hidden', !(st === 'ready' || st === 'wait')); $('bExit').classList.toggle('hidden', on || ch || work || !player.canExit); { const A = on || ch || work || player.canExit ? null : nets?.button(), B = on || ch ? null : nets?.potButton(), T = (id, t) => { const e = $(id), q = e.querySelector('span'); e.classList.toggle('hidden', !t); if (t && q.textContent !== t) q.textContent = t; }; T('bNet', A && A[0]); T('bPot', B && B[0]); } { const t = visit.on ? 'Zum Zelt' : 'Aussteigen', q = $('bExit').querySelector('span'); if (q.textContent !== t) q.textContent = t; }
  $('keys').innerHTML = !on && !visit.on && player.boat?.def?.nets ? '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> fahren · <kbd>N</kbd> Netz · <kbd>K</kbd> Krabbenkorb · <kbd>G</kbd> Ringnetz · <kbd>F</kbd> angeln · <kbd>R</kbd> aussteigen' : visit.on ? '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> laufen · <kbd>Shift</kbd> rennen · <kbd>F</kbd> reden, Tafel lesen · <kbd>R</kbd> zurück zum Zelt' : !on ? '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> laufen · <kbd>Shift</kbd> rennen · <kbd>F</kbd> Angeln / Zelt · <kbd>Maus</kbd> ziehen: umsehen'
    : st === 'fight' ? '<kbd>Leertaste</kbd> oder Maustaste halten: Balken steigt · loslassen: Balken sinkt'
    : st === 'bite' ? '<kbd>Leertaste</kbd> jetzt anschlagen!'
    : st === 'wait' ? 'Warten, bis die Pose abtaucht · <kbd>Leertaste</kbd> einholen · <kbd>F</kbd> Angel einpacken'
    : '<kbd>A</kbd>/<kbd>D</kbd> zielen · <kbd>Leertaste</kbd> halten und loslassen: auswerfen · <kbd>B</kbd> Köder · <kbd>R</kbd> Rute · <kbd>F</kbd> Angel einpacken';
  $('stick').classList.toggle('hidden', (on && st !== 'ready') || ch); $('stick').classList.toggle('aim', st === 'ready');
  $('stickR').classList.toggle('hidden', on || ch); if (on || ch) lookEnd();
}
function packUp() { fishing.stop(); player.onDeck = false; if (player.boat?.def) player.rot = player.hull; updateControls(); }
function interact() {
  if (visit.on) return visit.interact(); if (nets.busy) { nets.press(); return; }
  if (fishing.state !== 'off') { if (fishing.state === 'ready' || fishing.state === 'wait') packUp(); return; }
  if (player.context === 'fish' || player.context === 'ice') { if (player.boat?.def && player.speed > 0.6) return toast('Halt erst das Boot an.', 1800); if (player.boat?.def?.stand) player.rot = player.hull - Math.PI / 2; fishing.start(); // auf dem Fischerboot wird über die Seite geangelt
    fishing.rod = rig(save, fishing.ice); fishing.easy = caught() < 3; updateControls(); if (save.tut >= 90 && !save.tip2) { save.tip2 = 1; store(); toast('Siehst du Schatten im Wasser? Ziel seitlich, halte den Knopf und lass los, wenn der Ring in ihrer Nähe liegt.', 5200); } }
  else if (player.context === 'folk') story.talk();
  else if (player.context === 'tent') openTent('tasks');
  else if (player.context === 'pond') { coolTab = 'pond'; openTent('cool'); }
  else if (player.context === 'smoker') { coolTab = 'smoke'; openTent('cool'); }
  else if (player.context === 'boat') { if (player.enterBoat()) { audio.splash(0.5); if (player.boat.def) { boardMsg(player.boat.def); updateControls(); } else toast('Mit dem Joystick ruderst du. Angeln kannst du überall auf dem Wasser.', 3200); } }
}
function leaveBoat() { if (visit.on) return visit.leave(); if (nets.busy) return; if (fishing.state === 'off' && player.boat && player.exitBoat()) { bhudKey = ''; $('bhud').classList.add('hidden'); audio.motor(0); store(); audio.step('wood'); updateControls(); nets.sell(); } }
// Knöpfe reagieren auf Pointer-Ereignisse, damit sie auch mit dem Daumen auf dem Joystick sofort greifen
const tap = (id, f) => $(id).addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); vib(22, 0.3); f(); });
tap('bExit', leaveBoat); tap('bNet', () => nets.press()); tap('bPot', () => nets.pot()); tap('bPack', packUp); tap('bBait', () => setTimeout(() => openPick('bait'), 30)); tap('bRod', () => setTimeout(() => openPick('rod'), 30));
// Der große Knopf handelt schon beim Berühren, nicht erst beim Loslassen. So geht kein Tippen verloren, wenn der Daumen rutscht.
const big = $('big'); let bigId = null, bigWalk = false, bigT = 0;
big.addEventListener('pointerdown', e => {
  e.preventDefault(); e.stopPropagation(); if (bigId !== null && e.timeStamp - bigT < 250) return; bigT = e.timeStamp; try { big.setPointerCapture(e.pointerId); } catch (_) { }
  bigId = e.pointerId; bigWalk = fishing.state === 'off'; if (bigWalk) { vib(22, 0.3); interact(); } else { if (fishing.state !== 'fight') vib(22, 0.25); fishing.press(); }
});
big.addEventListener('pointerup', e => { if (e.pointerId !== bigId) return; bigId = null; if (!bigWalk) fishing.release(); });
big.addEventListener('pointercancel', () => { bigId = null; if (!bigWalk) fishing.release(); });
big.addEventListener('contextmenu', e => e.preventDefault());
for (const id of ['big', 'bExit', 'bPack', 'bBait', 'bRod']) $(id).addEventListener('touchstart', e => e.preventDefault(), { passive: false }); // kein nachgeschobener Klick auf das, was unter dem Finger aufgeht

/* Köder und Rute wechseln, solange die Angel wurfbereit ist */
let pick = 'bait';
const barWord = v => ['kleiner', 'mittlerer', 'großer', 'riesiger'][Math.min(3, (v - 0.8) / 0.5 | 0)] + ' Balken';
function openPick(t) {
  if (fishing.state !== 'ready') return; pick = t || pick; document.querySelectorAll('#pickTabs button').forEach(b => b.classList.toggle('on', b.dataset.pt === pick));
  $('baitList').innerHTML = pick === 'rod' ? GEAR.rod.map(r => { const own = save.own.rod.includes(r.id), bar = fishing.ice && r.ice ? 2.3 : r.bar;
    return `<button data-rod="${r.id}" class="${r.id === save.rod ? 'on' : ''}" ${own ? '' : 'disabled'}>${gearIcon('rod', r.id)}<span><b>${r.name}</b><small>${own ? `${fishing.ice ? '' : `wirft ${r.range} m, `}${barWord(bar)}${r.lure ? ', gut mit Gummifisch und Spinner' : r.ice ? ', fürs Eis' : ''}` : r.stars > stars() ? `Im Laden ab ★ ${r.stars}` : 'Im Zelt im Laden kaufen'}</small></span></button>`; }).join('')
    : BAITS.map(b => { const n = baitCount(save, b.id), has = n > 0;
    return `<button data-bait="${b.id}" class="${b.id === fishing.bait.id ? 'on' : ''}" ${has ? '' : 'disabled'}>${baitIcon(b)}<span><b>${b.name}${isFinite(n) ? ` · ${n}×` : ''}</b><small>${has ? b.desc : 'Im Zelt im Laden kaufen'}</small></span></button>`; }).join('');
  $('mBait').classList.remove('hidden'); $('baitList').querySelector('.on')?.scrollIntoView({ block: 'nearest' });
}
$('pickTabs').onclick = e => { const b = e.target.closest('[data-pt]'); if (b) openPick(b.dataset.pt); };
$('baitList').onclick = e => { const b = e.target.closest('button'); if (!b || b.disabled) return;
  if (b.dataset.bait) { fishing.bait = BAITS.find(x => x.id === b.dataset.bait); save.bait = fishing.bait.id; } else { save.rod = b.dataset.rod; fishing.rod = rig(save, fishing.ice); audio.click(); }
  store(); updateBaitChip(); $('mBait').classList.add('hidden'); };

/* ---------------- Zelt-Menü ---------------- */
let tab = 'tasks', boardMap = null, bookTab = 'fish';
const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'gerade eben' : m < 60 ? `vor ${m} Min.` : m < 1440 ? `vor ${Math.round(m / 60)} Std.` : `vor ${Math.round(m / 1440)} Tagen`; };
function openTent(t) { tab = t || tab; tutorial.tent = true; renderTent(); $('mTent').classList.remove('hidden'); }
function equip(kind, id) {
  if (kind === 'boat') { if (!player.boat) moorBoat(); } else if (kind === 'bait') { fishing.bait = BAITS.find(b => b.id === id) || fishing.bait; save.bait = fishing.bait.id; } else fishing.rod = rig(save, fishing.ice);
  audio.click(); store(); updateBaitChip(); renderTent();
}
function renderTent() {
  const n = totalStars(save), nm = nextMap(), open = MAPS.filter(m => !m.custom && (m.stars || 0) <= n), from = Math.max(0, ...open.map(m => m.stars || 0));
  $('xpBox').innerHTML = `<div class="xr"><b>Tag ${dayId()} · ${SEASON_DE[currentSeason()]}</b><span class="coins">${(save.money || 0).toLocaleString('de-DE')}<em>Münzen</em></span></div><div class="xr"><b class="gold">★ ${n} ${n === 1 ? 'Stern' : 'Sterne'}</b><span>${nm ? `${nm.name} ab ★ ${nm.stars}` : 'Alle Karten offen'}</span></div><div class="bar"><i style="width:${nm ? Math.max(3, (n - from) / (nm.stars - from) * 100) : 100}%"></i></div>`;
  document.querySelectorAll('#tabs button').forEach(b => { b.classList.toggle('on', b.dataset.tab === tab); if (b.dataset.tab === 'cool') b.classList.toggle('dot', coolerFull(save)); });
  const sb = $('sleepBtn'); sb.disabled = !clock.canSleep(); sb.title = clock.canSleep() ? 'Bis zur Morgendämmerung schlafen' : 'Schlafen geht ab 17 Uhr';
  const body = $('tentBody'); body.innerHTML = ''; body.onclick = null; if (renderTent.last !== tab) body.scrollTop = 0; renderTent.last = tab;
  const changed = () => { store(); updLevel(); updateBaitChip(); renderTent(); };
  if (tab === 'tasks') renderTasks(body);
  else if (tab === 'cool') renderCool(body, { save, onChange: () => { audio.coin(); changed(); }, drawFish: drawFishV, fmtW, fmtL, waterName: id => (MAPS.find(m => m.id === id) || {}).name || (id === 'delta' ? 'Wildes Delta' : id) });
  else if (tab === 'shop') renderShop(body, { save, stars: stars(), onChange: changed, onEquip: equip, bait: fishing.bait.id, onBuy: (k, r) => { audio.coin(); vib(30); if (k === 'boat') { initBoats(save); if (!player.boat) { moorBoat(); boatTip(r.item); } } fishing.rod = rig(save, fishing.ice); if (r.item && r.item.obj) { placeCamp(map); world.rebuildProps(); refreshBoat(); story.place(); } changed(); } });
  else if (tab === 'book') renderBook(body);
  else renderTravel(body);
}
/* Kühlbox und Teich */
let coolTab = 'box', pondMsg = null;
function renderCool(body, opts) {
  body.innerHTML = `<div class="seg seg3">${[['box', 'Kühlbox'], ['smoke', 'Räuchern'], ['pond', save.pond.lv ? `Teich ${save.pond.fish.length}/${pondCap(save)}` : 'Teich']].map(([k, n]) => `<button data-ct="${k}" class="${coolTab === k ? 'on' : ''}">${n}</button>`).join('')}</div><div id="ctBody" style="margin-top:10px"></div>`;
  body.querySelectorAll('[data-ct]').forEach(b => b.onclick = () => { coolTab = b.dataset.ct; pondMsg = null; body.scrollTop = 0; renderTent(); });
  if (coolTab === 'pond') return renderPond($('ctBody')); if (coolTab === 'smoke') return renderSmoke($('ctBody'));
  const now = hoursOf(clock); opts.fresh = f => { const l = freshLeft(f, now); return l == null ? '' : `<em class="frs ${l <= SOON ? 's' : ''}">${l < 1 ? 'verdirbt gleich' : `noch ${Math.floor(l)} Std. frisch`}</em>`; }; if (save.pond.lv) opts.pond = { room: pondRoom(save), add: i => { putInPond(i); renderTent(); } }; renderCooler($('ctBody'), opts);
}
/* Räucherofen: aussuchen, aufhängen, herausnehmen */
let smkPick = new Set(), smkMsg = null, smkT = 0;
function renderSmoke(body) {
  const C = '<i class="eco-coin" aria-hidden="true"></i>', now = hoursOf(clock), note = smkMsg ? `<p class="sh-note ${smkMsg.ok ? 'ok' : 'bad'}">${smkMsg.msg}</p>` : ''; smkMsg = null; const fN = n => n.toLocaleString('de-DE');
  if (!has(save, 'smoker')) { body.innerHTML = `<div class="bigcup">${icon('smoker')}</div><p class="sum" style="text-align:center">Mit einem Räucherofen verderben deine Fische nicht mehr und bringen 60 Prozent mehr. Es gibt ihn im Laden unter Camp für ${item('camp', 'smoker').price} Münzen ab ★ ${item('camp', 'smoker').stars}.</p>`; return; }
  const S = save.smoke, imgs = () => body.querySelectorAll('canvas[data-sf]').forEach(c => { const f = c.dataset.in ? S.fish[+c.dataset.sf] : save.cooler[+c.dataset.sf]; drawFishV(c, f.id, f.v || null, 3); });
  if (S) {
    const run = smoking(save, now), left = S.end - now, k = Math.max(0, Math.min(1, 1 - left / SMOKE_HOURS)), h = Math.floor(left), mi = Math.floor((left - h) * 6) * 10;
    body.innerHTML = `${note}<div class="tsk ${run ? '' : 'done'}"><span class="sh-ic">${icon('smoker')}</span><div><b>${run ? 'Die Fische hängen im Rauch' : 'Fertig geräuchert!'}</b>${run ? `<div class="bar"><i style="width:${Math.max(4, k * 100)}%"></i></div><small>Noch ${h ? h + ' Std. ' : ''}${mi} Min. Spielzeit. Du kannst solange weiterangeln.</small>` : '<small>Goldbraun und haltbar.</small>'}</div><em>${fN(smokeValue(save))} ${C}</em></div>
      <div class="smk-l">${S.fish.map((f, i) => `<button class="on" disabled><i>✓</i><canvas data-sf="${i}" data-in="1"></canvas><span><b>${FISH_BY_ID[f.id].name}</b><small>${fmtL(f.len)} · ${fmtW(f.weight)}</small></span><em>${fN(fishPrice({ ...f, smoked: 1 }))} ${C}</em></button>`).join('')}</div>
      ${run ? '' : `<button class="eco-btn gold eco-wide" data-sm="sell"><span class="eco-l">Gleich verkaufen (+${fN(smokeValue(save))} ${C})</span></button><button class="eco-btn eco-wide" data-sm="take" style="margin-top:8px"><span class="eco-l">In die Kühlbox legen</span></button>`}`;
  } else {
    const L = save.cooler.map((f, i) => [f, i]).filter(([f]) => !f.smoked && !CRAB[f.id]).sort((a, b) => fishPrice(b[0]) - fishPrice(a[0])); smkPick = new Set([...smkPick].filter(i => save.cooler[i] && !save.cooler[i].smoked)); const plus = [...smkPick].reduce((s, i) => s + fishPrice({ ...save.cooler[i], smoked: 1 }) - fishPrice(save.cooler[i]), 0);
    body.innerHTML = `${note}<p class="sum">Such bis zu ${SMOKE_CAP} Fische aus. Nach ${SMOKE_HOURS} Stunden Spielzeit sind sie fertig, halten sich ewig und bringen 60 Prozent mehr.</p>${L.length ? `<button class="eco-btn ${smkPick.size ? 'gold' : ''} eco-wide" data-sm="start" ${smkPick.size ? '' : 'disabled'}><span class="eco-l">${smkPick.size ? `${smkPick.size} räuchern (+${fN(plus)} ${C})` : 'Fische aussuchen'}</span></button><div class="smk-l">${L.map(([f, i]) => `<button data-sp="${i}" class="${smkPick.has(i) ? 'on' : ''}"><i>${smkPick.has(i) ? '✓' : ''}</i><canvas data-sf="${i}"></canvas><span><b>${FISH_BY_ID[f.id].name}</b><small>${fmtL(f.len)} · noch ${Math.max(0, Math.floor(freshLeft(f, now)))} Std. frisch</small></span><em><s>${fN(fishPrice(f))}</s>${fN(fishPrice({ ...f, smoked: 1 }))} ${C}</em></button>`).join('')}</div>` : '<p class="sum">In der Kühlbox liegt gerade kein frischer Fisch.</p>'}`;
  }
  imgs();
  body.onclick = e => { const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset;
    if (d.sp != null) { const i = +d.sp; if (smkPick.has(i)) smkPick.delete(i); else if (smkPick.size < SMOKE_CAP) smkPick.add(i); else smkMsg = { ok: false, msg: `Mehr als ${SMOKE_CAP} passen nicht hinein.` }; audio.click(); return renderTent(); }
    if (d.sm === 'start') { const nS = smkPick.size; smkMsg = startSmoke(save, [...smkPick], now); if (smkMsg?.ok) story.event({ smoke: nS }); smkPick.clear(); audio.step('wood'); smkTold = false; }
    if (d.sm === 'take') { const n = takeSmoke(save); smkMsg = n ? { ok: true, msg: `${n === 1 ? 'Ein geräucherter Fisch liegt' : n + ' geräucherte Fische liegen'} in der Kühlbox.${save.smoke ? ' Für den Rest fehlt der Platz.' : ''}` } : { ok: false, msg: 'Die Kühlbox ist voll.' }; }
    if (d.sm === 'sell') { const c = sellSmoke(save); audio.coin(); vib(30); smkMsg = { ok: true, msg: `Verkauft: +${fN(c)} Münzen.` }; }
    store(); updLevel(); renderTent(); };
}
/* Läuft im Hintergrund: Räuchern fertig? Fische verdorben? */
let smkTold = !save.smoke || smokeDone(save, hoursOf(clock)), freshT = 0;
function freshTick(dt) {
  if ((freshT -= dt) > 0) return; freshT = 0.5; const now = hoursOf(clock); world.smoking = smoking(save, now);
  if (save.smoke && !smkTold && smokeDone(save, now)) { smkTold = true; audio.star(1); toast('<b>Fertig geräuchert!</b><small>Hol die Fische aus dem Räucherofen.</small>', 4200); }
  const r = spoil(save, now); if (r.gone) { smkPick.clear(); store(); toast(`<b>${r.gone === 1 ? 'Ein Fisch ist' : r.gone + ' Fische sind'} verdorben</b><small>Immerhin: ${r.gone * 2} Maden als Köder. Verkaufe frischen Fisch innerhalb eines Tages oder räuchere ihn.</small>`, 5200); } else if (r.soon) toast(`<b>${r.soon === 1 ? 'Ein Fisch hält' : r.soon + ' Fische halten'} nicht mehr lange</b><small>${has(save, 'smoker') ? 'Verkaufe oder räuchere bald.' : 'Verkaufe bald, sonst verdirbt er.'.replace('er.', r.soon === 1 ? 'er.' : 'sie.')}</small>`, 4200);
  if (coolTab === 'smoke' && tab === 'cool' && save.smoke && !$('mTent').classList.contains('hidden') && (smkT = (smkT + 1) % 4) === 0) renderTent();
}
/* ---------------- Eigenes Boot ---------------- */
/* Boot an seinen Liegeplatz legen (neue Karte, neuer Tag, Kauf) */
function moorBoat() {
  const old = player.my; if (old) { scene.remove(old.g); world.fireLights = world.fireLights.filter(f => f !== old.light); player.my = null; } wake.clear(); if (player.boat?.def) { player.boat = null; player.seatP = null; } const d = boatFor(save, map); if (!d || world.frozen) { nets.moor(); return null; }
  const at = findMooring(world, d, (x, z) => player.canStand(x, z)); if (!at) return null; const model = d.big ? new Trawler(d.id, world) : new BoatModel(d.id, world.matProp); scene.add(model.g); model.g.traverse(o => { if (o.isMesh && o.material === world.matProp) o.customDepthMaterial = world.matDepth; }); player.my = { def: d, model, g: model.g, o: { t: 'myboat', ...at } }; poseBoat(player.my, world, 0); shadowCache.invalidate(); nets.moor(); return player.my;
}
const WIND_R = ['oben', 'rechts oben', 'rechts', 'rechts unten', 'unten', 'links unten', 'links', 'links oben'];
function boatTip(d) { const b = player.my, t = map.objects.find(o => o.t === 'tent'); if (!b) return toast(`<b>${d.name} gekauft!</b><small>${d.sea && map.waterType !== 'sea' ? 'Es wartet an der Nordsee und der Ostsee auf dich.' : 'Hier ist gerade kein Liegeplatz frei.'}</small>`, 5200); void WIND_R; toast(`<b>${d.name} gekauft!</b><small>Es liegt am Ufer, rund ${Math.round(Math.hypot(b.o.x - (t?.x ?? player.x), b.o.z - (t?.z ?? player.z)))} Meter vom Zelt. Der Pfeil oben zeigt dir den Weg.</small>`, 6000); save.boatWay = 1; }
function boardMsg(d) { save.boatWay = 0; const n = save.boatSeen = save.boatSeen || {}; if (n[d.id]) return; n[d.id] = 1; toast(d.oars ? '<b>Leinen los!</b><small>Mit dem Joystick ruderst du. Draußen auf dem Meer wird es schwer.</small>' : `<b>Motor läuft!</b><small>Der Joystick gibt Gas und lenkt. Behalte oben den Tank im Auge.${map.waterType === 'sea' ? ' Zwischen den Tonnen geht es hinaus aufs offene Meer.' : ''}${d.nets ? ' Das Sonar zeigt dir Schwärme als helle Flecken.' : ''}</small>`, d.nets ? 7600 : 5600); }
let limitT = 0;
player.boatEnv = {
  fuel: d => ADMIN ? d.tank : save.fuel[d.id], burn: (d, m) => { if (ADMIN) return; const v = save.fuel[d.id]; save.fuel[d.id] = Math.max(0, v - m * d.burn / 100); if (v > 0 && !save.fuel[d.id]) { audio.motor(0); toast('<b>Der Tank ist leer!</b><small>Du paddelst jetzt langsam zurück. Oder lass dich abschleppen.</small>', 5000); vib([60, 60, 60]); } else if (v > d.tank * 0.25 && save.fuel[d.id] <= d.tank * 0.25) toast('<b>Nur noch ein Viertel im Tank</b><small>Zeit, umzudrehen.</small>', 3600); },
  cap: () => nets.cap, blocked: (x, z, r) => sea.blocked(x, z, r), bump: v => { audio.step('wood'); vib(Math.min(90, 30 + v * 10)); },
  limit: d => { if (clock.day * 24 + clock.time < limitT) return; limitT = clock.day * 24 + clock.time + 0.5; toast(d.oars ? '<b>Weiter schaffst du es nicht</b><small>Die Wellen sind zu stark zum Rudern. Mit einem Motor kommst du weiter hinaus.</small>' : d.id === 'hochsee' ? '<b>Hier endet die Seekarte</b><small>Weiter draußen kennt sich nicht mal Jonte aus.</small>' : d.big ? '<b>Hier beginnt die tiefe See</b><small>So weit fährt nur der Hochseekutter.</small>' : d.stand ? '<b>Hier beginnt die hohe See</b><small>Dafür brauchst du einen richtigen Fischkutter.</small>' : '<b>Weiter draußen wird es gefährlich</b><small>Für diese Wellen brauchst du ein größeres Boot.</small>', 4200); }
};
async function towHome() { if (sleeping || !player.boat?.def) return; sleeping = true; fishing.stop(); await fade(true, 'Am Haken …', 'Ein Kutter schleppt dich in den Hafen.'); nets.reset(); nets.sell(); const c = Math.min(TOW, save.money | 0); save.money -= c; store(); updLevel(); player.spawn(); moorBoat(); sleeping = false; updateControls(); await fade(false); toast(`<b>Wieder an Land</b><small>Das Abschleppen hat ${c} Münzen gekostet. Tanken kannst du im Laden unter Boote.</small>`, 4600); }
$('bhud').onclick = e => { if (e.target.closest('[data-tow]')) ask(`<h2>Abschleppen lassen?</h2><p>Ein Kutter bringt dich und dein Boot zurück an den Liegeplatz. Das kostet ${TOW} Münzen.</p>`, [['Abschleppen', towHome, 1], ['Lieber paddeln']]); };
let bhudKey = '', spotNow = null;
/* ---------------- Netze, Sonar und Krabbenkörbe ---------------- */
/* Ein Krebs aus dem Korb: zählt wie ein Fang, mit Sternen, Rekord und Platz in der Kühlbox */
function landCrab(c) {
  const before = totalStars(save), first = !save.counts[c.id], rec = save.records[c.id], record = !first && !!rec && c.len > rec.len, tier = tierOf(c.size); save.counts[c.id] = (save.counts[c.id] | 0) + 1; if (first || record) save.records[c.id] = { len: c.len, weight: c.weight }; if (save.medals[c.id] == null || tier > save.medals[c.id]) save.medals[c.id] = tier;
  const e = { id: c.id, len: c.len, weight: c.weight, t: Date.now() + Math.random(), water: map.id, map: map.name, h: Math.round(hoursOf(clock) * 100) / 100 }; save.fish.unshift(e); if (save.fish.length > 200) save.fish.length = 200; let price = fishPrice(e); const full = coolerFull(save); if (full) { save.hold.coins += price; } else addToCooler(save, e); bump('crabs');
  return { c, first, record, price, full, gained: totalStars(save) - before };
}
function showPot(o, now) {
  const st = potState(o, now), L = potCatch(o, now).sort((a, b) => b.weight - a.weight).map(landCrab), d = potDays(o, now); store(); queueTrophies();
  if (!L.length) { ask(`<h2>Korb geholt</h2><p>${st === 'gone' ? 'Zu spät. Der Köder ist weg, und die Krebse haben sich gegenseitig vertrieben. Spätestens nach fünf Tagen musst du da sein.' : 'Noch nichts drin. Lass ihn wenigstens über Nacht liegen.'}</p>`, [['Weiter', null, 1]]); return; }
  const g = L.reduce((s, x) => s + x.gained, 0), neu = L.filter((x, i) => x.first && L.findIndex(y => y.c.id === x.c.id) === i); hold += g; if (neu.length) audio.newSpecies(); else if (L.some(x => x.record)) audio.record(); else audio.catchJingle(false);
  ask(`<h2>${neu.length ? 'Neues Krebstier!' : 'Korb geleert'}</h2><p class="sub">Lag ${d < 1.5 ? 'einen Tag' : Math.round(d) + ' Tage'} am Grund.${g ? ` <b class="gold">+${g} ${g === 1 ? 'Stern' : 'Sterne'}</b>` : ''}</p><div class="potl">${L.map(x => { const f = CRAB[x.c.id]; return `<div class="${x.first ? 'neu' : ''}"><canvas data-cb="${f.id}"></canvas><div><b>${f.name}</b>${x.first ? '<span class="vtag">Neu</span>' : x.record ? '<span class="vtag">Rekord</span>' : ''}<small>${f.mass} ${fmtL(x.c.len)} · ${fmtW(x.c.weight)}</small></div><em>${x.price}<small>Münzen</small></em></div>`; }).join('')}</div>${L.some(x => x.full) ? '<p class="sub">Deine Kühlbox ist voll. Der Rest liegt auf Eis an Bord und wird an Land verkauft.</p>' : ''}`, [[L.every(x => x.full) ? 'Auf Eis legen' : 'In die Kühlbox', () => release(), 1]], M => M.querySelectorAll('[data-cb]').forEach(c => drawFishV(c, c.dataset.cb)));
}
nets = new NetWork({ world, scene, sea, player, save, map: () => map, clock, admin: ADMIN, toast, audio, vib, store, ask, showPot, updLevel, controls: () => updateControls(), hudOK: () => fishing.state === 'off' && !title.on && !visit.on && player.mode === 'walk' });
function boatTick(dt) {
  sea.ship = player.boat?.def?.big ? { x: player.x, z: player.z, r: player.hull, W: player.boat.def.W, L: player.boat.def.L } : sea.ship ? { ...sea.ship, x: 1e5 } : null; sea.update(dt, player.x, player.z, 1 + (world.gale || 0) * 1.5); nets.update(dt); const b = player.boat, M = player.my, own = !!b?.def, H = $('bhud');
  if (M && M !== b) { poseBoat(M, world, player.t, 0, 0, dt); M.model.animate(dt, 0, 0, true); } if (own && M) { M.o.x = player.x; M.o.z = player.z; M.o.r = player.hull; }
  if (M?.def.stand) { M.light = M.light || { g: M.g, y: M.def.big ? 3.9 : 1.9, color: '#ffd9a0', range: M.def.big ? 15 : 9, decay: 1.4, base: 4.2, ph: 0 }; if (!world.fireLights.includes(M.light)) world.fireLights.push(M.light); } // Licht an Bord
  { const q = { low: 1, mid: 2, high: 2 }[qualKey] ?? 2, near = M && Math.hypot(M.o.x - player.x, M.o.z - player.z) < 40; world.setHull(near ? { x: M.g.position.x, z: M.g.position.z, r: M.g.rotation.y, def: M.def, v: own ? player.speed : 0 } : null, q); shadowCache.reach = M && near ? 5.5 + M.def.L : 5.5; }
  wake.update(dt, own ? b.def : null, player.x, player.z, player.hull || 0, own ? player.speed : 0, Math.max(0.25, world.daylight ?? 1)); const motor = own && b.def.tank && (ADMIN || save.fuel[b.def.id] > 0) && fishing.state === 'off' && !modalOpen2(); audio.motor(motor ? 0.25 + 0.75 * Math.min(1, player.speed / b.def.v) : 0, b?.def?.stand);
  if (own && b.def.oars && player.go > 0.1) { const k = Math.floor(b.model.row / Math.PI / 2); if (k !== boatTick.k) { boatTick.k = k; audio.splash(0.16); } }
  const way = !own && M && save.boatWay, off = own ? world.offshore(player.x, player.z) : 0; if (!own && !way || fishing.state !== 'off') { if (bhudKey !== '-') { bhudKey = '-'; H.classList.add('hidden'); } return; }
  let tx, tz; if (way || off > 4) { const t = way ? M.o : sea.home || M.o; tx = t.x - player.x; tz = t.z - player.z; if (own) { tx = Math.max(6, Math.min(map.w - 6, player.x)) - player.x; tz = Math.max(6, Math.min(map.h - 6, player.z)) - player.z; } } const sp = own && off > 0 ? sea.spotAt(player.x, player.z) : null; if (sp && sp !== spotNow) { toast(`<b>${sp.name}</b><small>${sp.text} Hier beißt es schneller.</small>`, 4600); audio.star(1); } spotNow = sp;
  const f = own && b.def.tank ? (ADMIN ? 1 : save.fuel[b.def.id] / b.def.tank) : null, key = [way ? 'w' : 'b', b?.def?.id, off > 4, sp?.k, f != null, f === 0].join(); if (key !== bhudKey) { bhudKey = key; H.classList.remove('hidden'); H.innerHTML = `${way || off > 4 ? '<svg class="arr" viewBox="0 0 12 12" shape-rendering="crispEdges"><path d="M5 0h2v2h1v2h1v2h1v2h1v2H9V9H8V8H4v1H3v1H1V8h1V6h1V4h1V2h1z" fill="#ffcf5a"/></svg><span class="di"></span>' : own && f == null ? `<span>${b.def.name}</span>` : ''}${sp ? `<span style="color:#a9dd78">${sp.name}</span>` : ''}${f != null ? f > 0 ? `<span class="tank">${icon('fuel')}<span class="bar"><i></i></span></span>` : '<button data-tow="1">Abschleppen</button>' : ''}`; }
  if (way || off > 4) { const a = Math.atan2(tx, tz) - (player.view.yaw * Math.PI / 180 + Math.PI); H.querySelector('.arr').style.transform = `rotate(${(-a * 180 / Math.PI).toFixed(0)}deg)`; const s = (way ? 'Dein Boot ' : 'Küste ') + Math.round(way ? Math.hypot(tx, tz) : off) + ' m'; const q = H.querySelector('.di'); if (q.textContent !== s) q.textContent = s; }
  if (f) { const T = H.querySelector('.tank'); T.classList.toggle('low', f <= 0.25); T.querySelector('i').style.width = (f * 100).toFixed(0) + '%'; }
}
function putInPond(i) { const f = toPond(save, i); if (!f) return null; pond.sync(save.pond.fish); pondChanged(`${FISH_BY_ID[f.id].name} schwimmt jetzt im Teich.`); return f; }
function pondChanged(msg) {
  const w = checkWish(save); pondMsg = { ok: true, msg }; if (w) { pondMsg.msg = `Wunsch erfüllt! +${w.coins} Münzen und ein Herz.`; audio.star(2); vib([40, 40, 80]); newWish(save, MAPS, stars(), currentSeason()); if (!$('mTent').classList.contains('hidden')) audio.coin(); else toast(`<b>Wunsch erfüllt!</b><small>+${w.coins} Münzen und ein Herz für deinen Teich</small>`, 3600); }
  queueTrophies(); store(); updLevel();
}
async function growPond() {
  const r = buildPond(save, stars()); if (!r.ok) { pondMsg = r; return renderTent(); } audio.coin(); if (!save.pond.wish) newWish(save, MAPS, stars(), currentSeason()); store(); updLevel(); $('mTent').classList.add('hidden'); fishing.stop(); updateControls();
  await fade(true, 'Du gräbst und schichtest Steine …', POND[save.pond.lv].name); audio.step('gravel'); map.objects = map.objects.filter(o => !o.camp); placeCamp(map); world.rebuildDeco(); world.rebuildProps(); refreshBoat(); const o = map.objects.find(q => q.t === 'campteich') || null; pond.set(o, save.pond.fish); story.place(); if (o) showPond(o);
  await fade(false); toast(`<b>${r.msg}</b><small>${save.pond.lv === 1 ? 'Setz Fische aus der Kühlbox hinein. Sie müssen frisch sein, nicht geräuchert.' : `Jetzt haben ${pondCap(save)} Fische Platz.`}</small>`, 5000); queueTrophies();
}
/* Figur an den Teich stellen, Blick aufs Wasser */
function showPond(o) { if (player.boat) return; const t = map.objects.find(q => q.t === 'tent') || { x: o.x, z: o.z + 5 }, a0 = Math.atan2(t.x - o.x, t.z - o.z); for (let i = 0; i < 24; i++) { const a = a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.26, d = o.R + 0.95, x = o.x + Math.sin(a) * d, z = o.z + Math.cos(a) * d; if (player.canStand(x, z)) { player.x = x; player.z = z; player.y = world.heightAt(x, z); player.rot = Math.atan2(o.x - x, o.z - z); player.vx = player.vz = 0; player.snapCam = true; return; } } }
function feedPond() { const o = map.objects.find(q => q.t === 'campteich'); if (!o) return; const d = dayId(), first = save.pond.fed !== d; save.pond.fed = d; store(); $('mTent').classList.add('hidden'); if (!pond.near(player.x, player.z, player.rot)) showPond(o); pond.feed(); audio.step('grass'); toast(first ? '<b>Guten Appetit!</b><small>Satte Fische zeigen sich: Morgen kommen mehr Besucher.</small>' : '<b>Noch ein paar Krümel</b>', 3000); }
const escN = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function renderPond(body) {
  const P = save.pond, n = POND[P.lv + 1], C = '<i class="eco-coin" aria-hidden="true"></i>', note = pondMsg ? `<p class="sh-note ${pondMsg.ok ? 'ok' : 'bad'}">${pondMsg.msg}</p>` : ''; pondMsg = null;
  const need = n && P.hearts < n.hearts, up = n ? `<div class="tsk pondup"><span class="sh-ic">${icon('pond')}</span><div><b>${n.name}</b><small>${n.text}</small>${need ? `<small class="gold">Braucht ${n.hearts} Herzen, du hast ${P.hearts}</small>` : ''}</div><em>${!P.lv && stars() < POND_STARS ? `<span class="sh-lock">★ ${POND_STARS}</span>` : `<button class="eco-btn ${!need && save.money >= n.price ? 'pri' : ''}" data-pd="build" ${need || save.money < n.price ? 'disabled' : ''}><span class="eco-l">${n.price.toLocaleString('de-DE')} ${C}</span></button>`}</em></div>` : '<p class="sum">Dein Teich ist voll ausgebaut. Mehr Pracht geht nicht!</p>';
  if (!P.lv) { body.innerHTML = `${note}<div class="bigcup">${icon('pond')}</div><p class="sum" style="text-align:center">Leg dir einen Teich am Zelt an und setz deine schönsten Fische hinein. Besucher zahlen dir jeden Morgen Eintritt, und erfüllst du ihre Wünsche, darf der Teich wachsen.</p>${up}`; }
  else {
    if (!P.wish) newWish(save, MAPS, stars(), currentSeason()); const w = P.wish;
    body.innerHTML = `${note}<div class="pondh"><div><b>${POND[P.lv].name}</b><small>${P.fish.length} von ${pondCap(save)} Plätzen</small></div><div><b>${P.fish.length ? pondIncome(save, P.fed === dayId()) : 0} ${C}</b><small>jeden Morgen</small></div><div><b>${icon('heart')} ${P.hearts}</b><small>Herzen</small></div></div>
      <button class="eco-btn eco-wide pondfeed" data-pd="feed" ${P.fish.length ? '' : 'disabled'}>Füttern<small>${P.fed === dayId() ? 'Heute schon satt, macht aber trotzdem Spaß' : 'Bringt morgen 30 % mehr Eintritt'}</small></button>
      ${w ? `<div class="tsk wish"><span class="sh-ic">${icon('heart')}</span><div><b>${w.text}</b><small>${w.where ? `Zum Beispiel: ${w.where}. ` : ''}Ohne Frist.</small></div><em><span>+${w.coins} ${C}</span><button class="sh-link" data-pd="skip">Tauschen</button></em></div>` : ''}
      <h4 class="hd">Deine Fische</h4>${P.fish.length ? P.fish.map((f, i) => `<div class="pfish"><canvas data-pf="${i}"></canvas><div><input data-pn="${i}" maxlength="14" placeholder="Name geben" value="${escN(f.name || '')}" aria-label="Name des Fisches"><small>${FISH_BY_ID[f.id].name}${f.v ? ` <em class="vtag var-${f.v}">${VARIANTS[f.v].name}</em>` : ''} · ${fmtL(f.len)}</small></div><div class="pbt"><button class="eco-btn" data-out="${i}">In die Kühlbox</button><button class="eco-btn ghost" data-free="${i}">Freilassen</button></div></div>`).join('') : '<p class="sum">Noch leer. In der Kühlbox steht bei jedem frischen Fisch „In den Teich“. Geräucherte Fische schwimmen nicht mehr.</p>'}
      <h4 class="hd">Ausbau</h4>${up}`;
    body.querySelectorAll('[data-pf]').forEach(c => { const f = P.fish[+c.dataset.pf]; drawFishV(c, f.id, f.v || null); });
  }
  const re = () => { pond.sync(P.fish); store(); updLevel(); renderTent(); };
  body.onchange = e => { const i = e.target.dataset.pn; if (i != null && P.fish[i]) { P.fish[i].name = e.target.value.trim(); store(); } };
  body.onclick = e => { const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset; if (d.pd === 'build') growPond(); if (d.pd === 'feed') feedPond(); if (d.pd === 'skip') { newWish(save, MAPS, stars(), currentSeason()); store(); renderTent(); }
    if (d.out != null) { if (coolerFull(save)) { pondMsg = { ok: false, msg: 'Die Kühlbox ist voll.' }; return renderTent(); } const f = takeOut(save, +d.out); if (f) { addToCooler(save, { ...f, h: hoursOf(clock) }); pondMsg = { ok: true, msg: `${FISH_BY_ID[f.id].name} liegt in der Kühlbox.` }; } re(); }
    if (d.free != null) { const f = P.fish[+d.free]; ask(`<h2>${escN(f.name || FISH_BY_ID[f.id].name)} freilassen?</h2><p>Er kommt nicht zurück. Im Album und Fischbuch bleibt er stehen.</p>`, [['Behalten', null, 1], ['Freilassen', () => { takeOut(save, P.fish.indexOf(f)); re(); }]]); } };
}
/* Aufträge des Tages */
let taskTab = 'day';
function renderTasks(body) {
  const nT = TROPHIES.filter(t => save.troph[t.id]).length; body.innerHTML = `<div class="seg seg3">${[['day', 'Heute'], ['sto', 'Geschichte'], ['tro', `Trophäen ${nT}/${TROPHIES.length}`]].map(([k, n]) => `<button data-tt="${k}" class="${taskTab === k ? 'on' : ''}">${n}</button>`).join('')}</div><div id="ttBody" style="margin-top:10px"></div>`;
  body.querySelectorAll('[data-tt]').forEach(b => b.onclick = () => { taskTab = b.dataset.tt; body.scrollTop = 0; renderTent(); }); if (taskTab === 'tro') renderTrophies($('ttBody')); else if (taskTab === 'sto') story.render($('ttBody')); else renderDay($('ttBody'));
}
/* Trophäen: erreichte zuerst mit Knopf für die Belohnung, dann die mit dem meisten Fortschritt, geheime am Schluss */
const CUP = ['#e0935a', '#dbe3ea', '#ffcf5a'], fmtN = n => n.toLocaleString('de-DE', { maximumFractionDigits: 1 });
function rewardIcon(r) { return r.coins ? '<i class="eco-coin" aria-hidden="true"></i>' : r.hat ? icon('hat', { frog: '#6bb23a', pirate: '#4a3f54', viking: '#9aa4ae', star: '#4a50b0', fish: '#ef7a2c', crown: '#f0b52c' }[r.hat]) : r.skin ? icon('rodx', SKINS[r.skin].pole) : icon('flag', { karpfenfahne: '#d8432c', pokalregal: '#a8713f', goldfisch: '#ffcf5a' }[r.deco]); }
const rewardOn = r => r.hat ? player.char.hat === r.hat : r.skin ? save.skin === r.skin : r.deco ? !save.decoOff.includes(r.deco) : false;
function useReward(r) {
  if (r.hat) { const on = rewardOn(r); if (!on) { save.oldHat = Object.keys(HATS).includes(player.char.hat) ? save.oldHat : player.char.hat; } player.setChar({ ...player.char, hat: on ? save.oldHat || 'bucket' : r.hat }); design.char = player.char; saveDesign('char', player.char); }
  if (r.skin) { save.skin = rewardOn(r) ? null : r.skin; player.skin = save.skin ? SKINS[save.skin] : null; player.setChar(player.char); }
  if (r.deco) { const off = rewardOn(r); save.decoOff = off ? [...save.decoOff, r.deco] : save.decoOff.filter(x => x !== r.deco); map.objects = map.objects.filter(o => !(o.camp && o.t === r.deco)); placeCamp(map); world.rebuildProps(); refreshBoat(); }
  audio.click(); store();
}
function renderTrophies(body) {
  const P = t => Math.min(1, t.have(save) / needOf(t, save, ALL_FISH)), got = TROPHIES.filter(t => save.troph[t.id]), open = TROPHIES.filter(t => !save.troph[t.id]).sort((a, b) => !!a.secret - !!b.secret || P(b) - P(a));
  body.innerHTML = `<p class="sum">Trophäen haben kein Zeitlimit. Hüte, Ruten und Deko kannst du jederzeit an- und ablegen.</p>` + [...got, ...open].map((t, i) => { const g = !!save.troph[t.id], n = needOf(t, save, ALL_FISH), h = Math.min(n, t.have(save)), hid = t.secret && !g, r = t.reward;
    return `<div class="tsk tro ${g ? 'got' : ''}"><span class="sh-ic">${icon('cup', g ? CUP[t.tier] : '#5c4a3a')}</span><div><b>${hid ? '???' : t.name}</b><small>${hid ? 'Geheime Trophäe. Probier einfach alles aus.' : t.text}</small>${g || hid ? '' : `<div class="bar"><i style="width:${h / n * 100}%"></i></div><small>${fmtN(h)} von ${fmtN(n)}${t.id === 'w10' ? ' kg' : ''}</small>`}</div>
      <em class="rw">${rewardIcon(r)}<small>${hid ? 'Überraschung' : rewardText(r)}</small>${g && !r.coins ? `<button class="eco-btn ${rewardOn(r) ? '' : 'pri'}" data-rw="${t.id}">${rewardOn(r) ? r.deco ? 'Wegräumen' : 'Ablegen' : r.hat ? 'Aufsetzen' : r.skin ? 'Benutzen' : 'Aufstellen'}</button>` : ''}</em></div>`; }).join('');
  body.querySelectorAll('[data-rw]').forEach(b => b.onclick = () => { useReward(TROPHIES.find(t => t.id === b.dataset.rw).reward); renderTent(); });
}
/* Neue Trophäen melden, sobald gerade nichts anderes offen ist */
const ALL_FISH = new Set(MAPS.flatMap(m => m.species || [])).size || FISH.length, trophyQ = []; let trophyT = 0;
function queueTrophies() { if (save.tut < 90) return; const n = checkTrophies(save, ALL_FISH); if (n.length) { trophyQ.push(...n); trophyT = Math.max(trophyT, 0.7); store(); updLevel(); } }
function showTrophies(dt) {
  if (!trophyQ.length || modalOpen() || sleeping || fishing.charging || !['off', 'ready'].includes(fishing.state) || (trophyT -= dt) > 0) return;
  const many = trophyQ.length > 3 ? trophyQ.splice(0) : [trophyQ.shift()], t = many[0], r = t.reward; trophyT = 0.6; audio.trophy(); vib([50, 50, 90]);
  if (many.length > 1) return ask(`<h2>${many.length} Trophäen!</h2><p class="sub">Das hast du alles schon geschafft.</p>${many.map(x => `<div class="tsk"><span class="sh-ic">${icon('cup', CUP[x.tier])}</span><div><b>${x.name}</b><small>${rewardText(x.reward)}</small></div></div>`).join('')}`, [['Super', null, 1]]);
  ask(`<div class="bigcup">${icon('cup', CUP[t.tier])}</div><p class="sub" style="margin:0">Trophäe</p><h2>${t.name}</h2><p>${t.text}</p><div class="rwbox">${rewardIcon(r)}<b>${rewardText(r)}</b></div>`, r.coins ? [['Weiter', null, 1]] : r.deco ? (decoNow(), [['Schön!', null, 1]]) : [[r.hat ? 'Aufsetzen' : 'Benutzen', () => { if (!rewardOn(r)) useReward(r); }, 1], ['Später']]);
}
function decoNow() { placeCamp(map); world.rebuildProps(); refreshBoat(); story.place(); }
function renderDay(body) {
  const T = save.tasks.list, all = T.every(t => t.have >= t.need), L = legendOf(map.id), m = MAPS.find(x => x.id === map.id), h = m && L ? hintCount(save, m) : 0;
  body.innerHTML = `<p class="sum">Jeden Morgen hängen neue Aufträge aus. Schaffst du alle, gibt es einen Hinweis auf einen legendären Fisch dazu.</p>
    ${T.map(t => `<div class="tsk ${t.have >= t.need ? 'done' : ''}"><span class="sh-ic">${icon(t.have >= t.need ? 'star' : 'task')}</span><div><b>${t.text}</b><div class="bar"><i style="width:${t.have / t.need * 100}%"></i></div></div><em>${t.have >= t.need ? 'Fertig' : taskCount(t)}<small>${t.coins} Münzen</small></em></div>`).join('')}
    <div class="tsk gift ${all ? 'done' : ''}"><span class="sh-ic">${icon('star')}</span><div><b>Alle Aufträge geschafft</b><small>${all ? 'Heute erledigt. Morgen früh gibt es neue.' : 'Hinweis auf eine Legende und Extra-Münzen'}</small></div></div>
    ${L ? `<h4 class="hd">Legende ${atMap()}</h4>${legendHTML(m, L, h)}` : ''}`;
  body.querySelectorAll('canvas[data-fish]').forEach(c => drawFish(c, c.dataset.fish));
}
function legendHTML(m, L, h) {
  const got = save.legends[L.map]; return `<div class="leg-c ${got ? 'got' : ''}"><canvas data-fish="${L.id}"></canvas><div><b>${got || h ? L.name : '???'}</b><small>${m.name}${got ? ` · ${fmtL(got.len)} · ${fmtW(got.weight)}` : ''}</small></div>
    ${got ? `<p>${L.story}</p>` : `<ol>${L.hints.map((t, i) => i < h ? `<li class="on">${t}</li>` : `<li>${i === h ? `Nächster Hinweis bei ★ ${[4, 9, 15][i]} auf dieser Karte oder als Tagesbonus` : 'Noch verborgen'}</li>`).join('')}</ol>`}</div>`;
}
function renderBook(body) {
  body.innerHTML = `<div class="seg bk">${[['fish', 'Fische'], ['var', 'Varianten'], ['leg', 'Legenden'], ['rec', 'Rekorde']].map(([k, n]) => `<button data-bk="${k}" class="${bookTab === k ? 'on' : ''}">${n}</button>`).join('')}</div><div id="bkBody"></div>`;
  body.querySelectorAll('[data-bk]').forEach(b => b.onclick = () => { bookTab = b.dataset.bk; renderTent(); }); const B = $('bkBody');
  if (bookTab === 'rec') return renderBoard(B);
  if (bookTab === 'var') return renderVariants(B);
  if (bookTab === 'leg') { B.innerHTML = `<p class="sum">In jedem Gewässer lebt ein Fisch, von dem man sich Geschichten erzählt. ${legendsCaught(save)} von ${LEGENDS.length} gefangen.</p>` + LEGENDS.map(L => { const m = MAPS.find(x => x.id === L.map); return m ? legendHTML(m, L, hintCount(save, m)) : ''; }).join(''); B.querySelectorAll('canvas[data-fish]').forEach(c => drawFish(c, c.dataset.fish)); return; }
  import('./shared/encyclopedia.js').then(m => m.renderEncyclopedia(B, { save, maps: MAPS, here: map.id })).catch(() => { B.innerHTML = '<p class="sum">Das Fischbuch konnte nicht geladen werden.</p>'; });
}
/* Album der seltenen Varianten */
let varTab = 'gold';
function renderVariants(body) {
  const k = varTab, V = VARIANTS[k], L = FISH.filter(f => MAPS.some(m => m.species?.includes(f.id))).sort((a, b) => !!(save.variants[b.id] || {})[k] - !!(save.variants[a.id] || {})[k]);
  body.innerHTML = `<p class="sum">Etwa jeder 40. Fisch schimmert. <b class="gold">${variantTotal(save)} von ${L.length * KINDS.length}</b> gesammelt.</p><div class="vtabs">${KINDS.map(x => `<button data-vk="${x}" class="${x === k ? 'on' : ''}"><u class="var-${x}"></u>${VARIANTS[x].name}<small>${variantCount(save, x)}</small></button>`).join('')}</div>
    <p class="sum">${V.tip}. Bringt ${V.mult}-mal so viele Münzen.</p><div class="vgrid">${L.map(f => { const n = (save.variants[f.id] || {})[k] | 0; return `<button data-vf="${f.id}" class="${n ? 'on' : ''}"><canvas data-id="${f.id}"></canvas><small>${save.counts[f.id] ? f.name : '???'}${n > 1 ? ` ${n}×` : ''}</small></button>`; }).join('')}</div>`;
  body.querySelectorAll('canvas[data-id]').forEach(c => drawFishV(c, c.dataset.id, (save.variants[c.dataset.id] || {})[k] ? k : null));
  body.querySelectorAll('[data-vk]').forEach(b => b.onclick = () => { varTab = b.dataset.vk; renderTent(); });
}
function renderBoard(body) {
  const ids = MAPS.map(m => m.id); boardMap = boardMap && ids.includes(boardMap) ? boardMap : map.id;
  const list = (save.board[boardMap] || []);
  body.innerHTML = `<div class="board-chips">${MAPS.map(m => `<button data-bm="${m.id}" class="${m.id === boardMap ? 'on' : ''}">${m.name}</button>`).join('')}</div>
    ${list.length ? '<div class="board-l">' + list.map((f, i) => `<div class="rank"><b class="n">${i + 1}</b><canvas data-fish="${f.id}" data-v="${f.v || ''}"></canvas><div><b>${FISH_BY_ID[f.id]?.name || f.id}${f.v ? ` <em class="vtag var-${f.v}">${VARIANTS[f.v]?.name}</em>` : ''}</b><br><span>${fmtL(f.len)} · ${ago(f.t)}</span></div><div class="w">${fmtW(f.weight)}</div></div>`).join('') + '</div>'
      : '<p class="sum">Hier hast du noch nichts gefangen. Die 15 schwersten Fische jedes Gewässers landen in dieser Liste.</p>'}`;
  body.querySelectorAll('canvas[data-fish]').forEach(c => drawFishV(c, c.dataset.fish, c.dataset.v || null, 3));
  body.querySelectorAll('[data-bm]').forEach(b => b.onclick = () => { boardMap = b.dataset.bm; renderTent(); });
}
function renderTravel(body) {
  const n = totalStars(save), icon2 = { pond: ['#3d8db0', 'T'], lake: ['#2f6fa8', 'S'], river: ['#3aa0a0', 'F'], sea: ['#2a6a9a', 'M'], alpine: ['#5a8ab0', 'B'], puddle: ['#4a8a6a', 'T'] };
  const aq = !save.story ? '' : `<button class="trip aqt" data-trip="aquarium"><i style="background:#2b7f9c">${icon('pond')}</i><span><b>${legendsCaught(save) >= LEGENDS.length && !save.finale ? 'Zur Eröffnungsfeier!' : 'Aquarium'}</b><small class="gold">${speciesHave(save)} von ${FISH.length} Arten · ${legendsCaught(save)} von ${LEGENDS.length} Legenden</small><small>Hier schwimmt jede Art, die du je gefangen hast. Die Uhr steht solange still.</small></span></button>`;
  body.innerHTML = `<p class="sum">Du hast <b class="gold">★ ${n}</b> von ${MAX_STARS} Sternen. Jede Art bringt bis zu drei, eine Legende drei auf einmal.</p>${aq}` + MAPS.map(m => {
    const locked = !isOpen(m), here = m.id === map.id, ic = m.id === 'nebelmoor' ? ['#5a6a3a', 'N'] : m.id === 'ostsee' ? ['#4a9ab0', 'O'] : icon2[m.waterType] || ['#6a6a6a', '★'];
    return `<button class="trip ${here ? 'on' : ''}" data-trip="${m.id}" ${locked || here ? 'disabled' : ''}><i style="background:${ic[0]}">${locked ? '🔒' : ic[1]}</i><span><b>${m.name}</b>${m.species ? `<small class="gold">★ ${mapStars(save, m)} / ${m.species.length * 3}${save.legends[m.id] ? ' · Legende gefangen' : ''}</small>` : ''}<small>${here ? 'Du bist hier. ' : locked ? `Öffnet bei ★ ${m.stars}, dir fehlen noch ${m.stars - n}. ` : ''}${m.desc || ''}</small></span></button>`;
  }).join('');
  body.querySelectorAll('[data-trip]').forEach(b => b.onclick = () => { $('mTent').classList.add('hidden'); if (b.dataset.trip === 'aquarium') return visit.enter(true); travelTo(b.dataset.trip); });
}
/* ---------------- Aufträge und Tageswechsel ---------------- */
function taskEvent(ev, later = false) { const d = save.tut >= 90 ? feedTasks(save.tasks.list, ev) : []; if (save.tut >= 90) story.event(ev); if (!later) for (const t of d) taskDone(t); renderHudTasks(); return d; }
function taskDone(t) {
  if (t.paid) return; t.paid = 1; bump('tasks'); queueTrophies(); save.money += t.coins; audio.coin(); toast(`<b>Auftrag geschafft!</b><small>${t.text} · +${t.coins} Münzen</small>`, 3200);
  if (save.tasks.list.every(x => x.paid) && !save.tasks.all) { save.tasks.all = 1; const c = Math.round(40 + totalStars(save) * 4), h = giveHint(save, MAPS, totalStars(save), map.id); save.money += c; askT = 0.9; askQ.push([`<h2>Alle Aufträge geschafft!</h2><p>+${c} Münzen extra.</p>${h ? `<div class="hint"><b>Hinweis: ${h.map.name}</b><p>${h.text}</p></div>` : ''}`, [['Weiter', null, 1]]]); }
  store(); updLevel(); renderHudTasks();
}
function newTasks() { const m = MAPS.find(x => x.id === map.id && x.species) || MAPS.find(isOpen); save.tasks = { day: dayId(), list: rollTasks(save, m, { stars: totalStars(save), season: currentSeason(), extra: has(save, 'board') }) }; renderHudTasks(); }
let tkSeen = {}, tkHtml = '';
function renderHudTasks() {
  const b = $('tk'); if (!save.tasks || hold) return; const g = story.goal(), L = save.tasks.list, now = {}; b.classList.toggle('hidden', save.tut < 90); b.classList.toggle('min', !!save.tkMin);
  // Zeile mit Balken. Ist sie gewachsen, läuft der Balken vom alten zum neuen Stand
  const row = (key, p, cls, em, text) => { now[key] = p; const o = tkSeen[key], up = o != null && p > o; return `<span class="${cls}${up ? ' up' : ''}" style="--o:${Math.round((up ? o : p) * 100)}%;--p:${Math.round(p * 100)}%"><em>${em}</em><u>${text}</u></span>`; };
  const html = L.map(t => { const ok = t.have >= t.need; return row(t.text, Math.min(1, t.have / t.need), ok ? 'ok' : '', ok ? '✓' : taskCount(t), t.text); }).join('') + (g ? row('!' + g[0], g[2] || 0, 'go', g[1] || '★', g[0]) : ''), grew = html.includes(' up"'), out = save.tkMin && !grew ? `${icon('task')}<em>${L.filter(t => t.have >= t.need).length}/${L.length}</em>` : html;
  tkSeen = now; if (out === tkHtml) return; tkHtml = out; b.innerHTML = out; if (save.tkMin && grew) { b.classList.remove('min'); clearTimeout(renderHudTasks.t); renderHudTasks.t = setTimeout(() => { tkHtml = ''; renderHudTasks(); }, 2600); } // eingeklappt: kurz aufklappen, wenn etwas vorangeht
}
const tkFlip = () => { save.tkMin = save.tkMin ? 0 : 1; renderHudTasks(); }; let tkTap = null;
$('tk').onclick = e => { if (e.detail === 0 || !touch) tkFlip(); };
/* Die Auftragsliste soll beim Wischen und Zoomen nicht im Weg sein: Finger gehen an die Spielfläche weiter, nur ein kurzer Tipp klappt sie um */
$('tk').addEventListener('pointerdown', e => { if (!touch) return; tkTap = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp }; canvas.dispatchEvent(new PointerEvent('pointerdown', e)); });
addEventListener('pointerup', e => { const T = tkTap; if (!T || T.id !== e.pointerId) return; tkTap = null; if (e.timeStamp - T.t < 320 && Math.hypot(e.clientX - T.x, e.clientY - T.y) < 12) tkFlip(); }, true);
/* Fenster nacheinander zeigen: Ist schon eins offen, wartet das nächste, bis die Figur wieder frei steht (vorher überschrieb eines das andere) */
const askQ = [];
function askLater(dt) { if (askQ.length && !modalOpen() && !sleeping && !fishing.charging && ['off', 'ready'].includes(fishing.state) && (askT -= dt) <= 0) { askT = 0.5; ask(...askQ.shift()); } }
let askT = 0.9;
function ask(html, btns, shown) { const M = $('mAsk'); if (!M.classList.contains('hidden')) { askQ.push([html, btns, shown]); return; } M.querySelector('.card').innerHTML = html + `<div class="askb">${btns.map(([t, , p], i) => `<button class="${p ? 'pbtn' : 'sbtn'}" data-i="${i}">${t}</button>`).join('')}</div>`; M.classList.remove('hidden'); M.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { M.classList.add('hidden'); audio.click(); btns[+b.dataset.i][1]?.(); }); shown && shown(M); }
function morning(slept) {
  store(); keepCopy(SAVE_STORE, save); newTasks(); const w = WEATHER_DE[clock.weather] || '', inc = payPond(save, dayId()); if (inc) updLevel(); store();
  if (save.tut < 90) return;
  ask(`<h2>Tag ${dayId()}</h2><p class="sub">${SEASON_DE[currentSeason()]}, ${w}. ${slept || 'Die Sonne geht auf.'}</p>${inc ? `<div class="rwbox">${icon('pond')}<b>+${inc} Münzen</b> Eintritt am Teich</div>` : ''}<h4 class="hd">Aufträge für heute</h4>${save.tasks.list.map(t => `<div class="tsk"><span class="sh-ic">${icon('task')}</span><div><b>${t.text}</b></div><em><small>${t.coins} Münzen</small></em></div>`).join('')}`, [['Los geht’s', null, 1]]);
}
function duskAsk() {
  const T = save.today && save.today.day === dayId() ? save.today.n : 0, calm = !!settings.calmNight;
  ask(`<h2>Es wird Nacht</h2><p class="sub">Heute ${T === 1 ? 'ein Fisch' : T + ' Fische'}, ${save.tasks.list.filter(t => t.paid).length} von ${save.tasks.list.length} Aufträgen.</p>
    <p>Du kannst schlafen gehen oder wach bleiben. Nachts beißen Aal, Wels und Quappe, und jeder Fisch ist ein Viertel mehr wert.</p><p class="warnp">${calm ? 'Ruhige Nächte sind eingeschaltet, dir passiert nichts.' : 'Aber im Dunkeln sinkt dein Mut. Ist er weg, rennst du ins Zelt und verlierst die Hälfte der Fische dieser Nacht. Am Feuer kommt er zurück.'}</p>`,
    [['Schlafen gehen', () => goSleep(), 1], ['Wach bleiben', () => { audio.owl(0.5); }]]);
}
async function flee() {
  if (sleeping) return; sleeping = true; fishing.stop(); updateControls(); const id = dayId(), mine = save.cooler.filter(f => f.night === id), n = Math.ceil(mine.length / 2), drop = new Set(mine.sort((a, b) => fishPrice(b) - fishPrice(a)).filter((_, i) => i % 2 === 0).slice(0, n)); save.cooler = save.cooler.filter(f => !drop.has(f)); save.streak = 0;
  vib([200, 80, 200, 80, 300]); audio.growl(0); $('mTent').classList.add('hidden');
  await fade(true, 'Da war etwas!', 'Du rennst ins Zelt und ziehst den Reißverschluss zu.'); await wait(1700); await wakeUp(n ? `Auf der Flucht hast du ${n === 1 ? 'einen Fisch' : n + ' Fische'} verloren.` : 'Zum Glück hattest du nichts dabei.', false);
}
/* Gekaufte Camp-Sachen rund ums Zelt aufstellen */
function placeCamp(m) {
  if (save.pond.lv && !m.objects.some(o => o.t === 'campteich')) placePond(m, world, save.pond.lv); // zuerst, er braucht am meisten Platz
  const t = m.objects.find(o => o.t === 'tent'); if (!t) return; const BL = new Set([4, 5, 6]), H = (x, z) => (m.elev ? m.elev[(z | 0) * m.w + (x | 0)] : 0) / 10, tr = t.r || 0;
  for (const c of [...GEAR.camp, ...decoOf(save).filter(d => !save.decoOff.includes(d)).map(d => ({ obj: d, deco: 1 }))]) { if (!c.deco && !has(save, c.id) || m.objects.some(o => o.t === c.obj)) continue; let best = null, bs = -1e9;
    for (let r = 2.3; r < 7; r += 0.45) for (let a = 0; a < 24; a++) { const w = a / 24 * 6.283, x = t.x + Math.sin(tr + w) * r, z = t.z + Math.cos(tr + w) * r; if (x < 2 || z < 2 || x > m.w - 2 || z > m.h - 2) continue; const pad = c.obj === 'lichterkette' ? 1.7 : 0.8; let ok = true; for (const [dx, dz] of [[0, 0], [pad, 0], [-pad, 0], [0, pad], [0, -pad]]) { const i = ((z + dz) | 0) * m.w + ((x + dx) | 0); if (m.water[i] || BL.has(m.ground[i]) || Math.abs(H(x + dx, z + dz) - H(t.x, t.z)) > 0.6 || brookDist(m, x + dx, z + dz) < 0.5) ok = false; } if (!ok) continue;
      const near = Math.min(...m.objects.filter(o => o !== t).map(o => Math.hypot(o.x - x, o.z - z) - (o.t === 'campteich' ? o.R - 0.4 : 0)), 9); if (near < (c.obj === 'lichterkette' ? 1.9 : 1.35)) continue; const front = Math.cos(w) > 0.55 && r < 5.5 ? -4 : 0, s = Math.min(near, 2.2) - r * 0.7 + front + (c.obj === 'lichterkette' ? -Math.cos(w) * 0.8 : 0); if (s > bs) { bs = s; best = { t: c.obj, x, z, r: Math.atan2(t.x + Math.sin(tr) * 2.4 - x, t.z + Math.cos(tr) * 2.4 - z), s: 1, camp: 1 }; } }
    if (best) m.objects.push(best); }
}
async function travelTo(id) {
  fishing.stop(); updateControls();
  await fade(true, 'Unterwegs …', MAPS.find(m => m.id === id)?.name || ''); visit.drop();
  map = await loadMapData(id); placeCamp(map); save.mapId = map.id; audio.setPlace(map.id); nightMode.clear(); surprises.clear(); tutorial.at = null;
  world.setMap(map); pond.set(map.objects.find(o => o.t === 'campteich') || null, save.pond.fish); fishing.school.reset(); setFlow(); fishing.flow = map.flow || { x: 0, z: 0 };
  player.spawn(); sea.build(); moorBoat(); story.place(); applyEnvironment(world, clock); $('ttl').textContent = map.name; store();
  await fade(false); toast('Willkommen ' + atMap()); if (save.tut >= 90 && save.tasks.list.every(t => !t.have)) newTasks(); else renderHudTasks(); // noch nichts geschafft: Aufträge passend zur neuen Karte
}
const wait = ms => new Promise(r => setTimeout(r, ms));
async function fade(on, title = '', sub = '') {
  const el = $('sleep');
  if (on) { $('sleepT').textContent = title; $('sleepS').textContent = sub; el.classList.remove('hidden'); await wait(20); el.classList.add('on'); await wait(850); }
  else { el.classList.remove('on'); await wait(850); el.classList.add('hidden'); }
}
async function goSleep() {
  if (!clock.canSleep() || sleeping) return;
  $('mTent').classList.add('hidden'); fishing.stop(); updateControls(); sleeping = true;
  await fade(true, 'Gute Nacht …', ''); await wakeUp('', true);
}
async function wakeUp(note, good) {
  clock.viewSeason = currentSeason(); clock.sleep(true); clock.speed = 1; nightMode.reset(); audio.setFear(0); const smoked = save.smoke && !smkTold && smokeDone(save, hoursOf(clock)) ? save.smoke.fish.length : 0; if (smoked) smkTold = true;
  if (good) save.slept = clock.day; applyEnvironment(world, clock); audio.setLight(clock.lightKey, clock.weather); player.spawn(); moorBoat(); askedDay = dayId();
  $('sleepT').textContent = 'Guten Morgen!'; $('sleepS').textContent = `Tag ${dayId()} · ${clock.timeString()} · ${WEATHER_DE[clock.weather] || ''}`;
  await wait(1300); await fade(false); sleeping = false; morning([note, smoked ? `${smoked === 1 ? 'Ein Fisch ist' : smoked + ' Fische sind'} fertig geräuchert und hängen im Ofen.`.replace('ist fertig geräuchert und hängen', 'ist fertig geräuchert und hängt') : '', good && !note && !smoked ? 'Du hast gut geschlafen.' : ''].filter(Boolean).join(' '));
}
let sleeping = false;
$('sleepBtn').onclick = goSleep;
$('tabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (!b) return; if (b.dataset.tab === 'char') { openChar(); return; } tab = b.dataset.tab; renderTent(); };
/* Figur anpassen */
function openChar() { $('mTent').classList.add('hidden'); player.mode = 'free'; player.freeSide = 1.05; player.freeYaw = 18; player.lock = true; $('pChar').classList.remove('hidden'); document.body.classList.add('charing'); bindCharPanel($('charBody'), () => player.char, c => { player.setChar(c); design.char = player.char; saveDesign('char', player.char); }, Object.fromEntries(hatsOf(save).map(h => [h, HATS[h]])), ADMIN ? { get: () => save.head, set: setHead } : null); updateControls(); }
/* Sonderkopf (Fisch, Regenwurm): nur im Testmodus, liegt in dessen eigenem Spielstand */
function setHead(k) { if (!ADMIN) return; save.head = HEADS[k] ? k : ''; player.mask = save.head || null; player.setChar(player.char); store(); }
$('charOk').onclick = () => { $('pChar').classList.add('hidden'); document.body.classList.remove('charing'); player.mode = 'walk'; player.lock = false; updateControls(); };
$('closeTent').onclick = () => $('mTent').classList.add('hidden');
$('lvl').onclick = () => { if (!visit.on) openTent('travel'); }; $('aqClose').onclick = () => $('mAqua').classList.add('hidden');
// Fenster schließen beim Tippen daneben – aber nur, wenn der Finger auch dort aufgesetzt hat (nicht der Tipp, der das Fenster gerade erst geöffnet hat)
document.querySelectorAll('.modal').forEach(m => { let own = false; m.addEventListener('pointerdown', e => { own = e.target === m; }); m.addEventListener('click', e => { if (own && e.target === m && !['mCard', 'mAsk', 'mTalk', 'mStart'].includes(m.id)) m.classList.add('hidden'); own = false; }); });

/* ---------------- Einstellungen ---------------- */
$('gFb').onclick = () => { closePanels(); feedback.open(); }; $('fbClose').onclick = () => $('mFb').classList.add('hidden');
$('gSt').onclick = () => { closePanels(); pause(); };
function closePanels() { $('pSet').classList.add('hidden'); $('bSet').classList.remove('on'); $('pAdmin').classList.add('hidden'); }
$('bSet').onclick = () => { const open = $('pSet').classList.toggle('hidden') === false; $('bSet').classList.toggle('on', open); };

/* ---------------- Testmodus ---------------- */
$('sAdmin').checked = ADMIN; $('rowAdmin').classList.toggle('hidden', !MAY_ADMIN);
/* Vibration ausprobieren: ein kräftiges Muster und ein Hinweis, falls trotzdem nichts zu spüren ist */
async function testVib() { const ok = await vibrate([180, 90, 180, 90, 320]); $('vibNote').textContent = ok ? 'Nichts gespürt? Schau in Android unter „Ton und Vibration“ nach.' : 'Dieses Gerät meldet keine Vibration.'; }
$('vibTest').onclick = testVib;
$('sAdmin').onchange = e => { store(); settings.admin = e.target.checked; storeSettings(); location.reload(); };
if (ADMIN) {
  document.body.classList.add('admin'); $('bAdmin').classList.remove('hidden');
  (await import('./shared/admin.js')).initAdmin({ clock, weather: { sun: 'Sonne', cloud: 'Wolken', rain: 'Regen', fog: 'Nebel', wind: 'Wind', thunder: 'Gewitter', storm: 'Sturm', snow: 'Schnee' }, seasons: SEASON_DE, season: () => settings.seasonMode || 'auto', setSeason: s => { settings.seasonMode = s; storeSettings(); syncQual(); }, maps: () => MAPS, mapId: () => map.id, fish: [...FISH].sort((a, b) => a.name.localeCompare(b.name, 'de')), travel: travelTo, fishing, heads: HEADS, head: () => save.head || '', setHead, box: $('pAdmin'), button: $('bAdmin'),
    actions: [['stars', 'Alle Sterne'], ['hints', 'Alle Hinweise'], ['tasks', 'Neue Aufträge'], ['mut', 'Mut fast leer'], ['shoal', 'Schwarm'], ['shoot', 'Sternschnuppen'], ['bow', 'Regenbogen'], ['rare', 'Seltener Fisch'], ['troph', 'Alle Trophäen'], ['pond', 'Teich ausbauen'], ['pondf', 'Teich füllen'], ['tut', 'Einführung zeigen'], ['money', '+10.000 Münzen'], ['fill', 'Vorräte auffüllen'], ['empty', 'Kühlbox leeren'], ['story', 'Kurz vor dem Ende'], ['party', 'Eröffnungsfeier'], ['aqua', 'Ins Aquarium'], ['reset', 'Testspielstand neu']],
    onAction: k => { if (k === 'rare') rareNow(); if (k === 'pond') { save.pond.hearts = Math.max(save.pond.hearts, 9); save.money = Math.max(save.money, 20000); if (save.pond.lv < 4) growPond(); else toast('Der Teich ist schon ganz ausgebaut.'); } if (k === 'pondf') fillPond(); if (k === 'troph') { for (const t of TROPHIES) save.troph[t.id] = 1; decoNow(); toast('Alle Trophäen sind frei. Belohnungen liegen im Zelt unter Aufträge.'); } if (k === 'stars') for (const f of FISH) { save.counts[f.id] = save.counts[f.id] || 1; save.medals[f.id] = 2; save.records[f.id] = save.records[f.id] || { len: f.len[1], weight: Math.round(f.a * f.len[1] ** f.b) }; } if (k === 'aqua') { $('bAdmin').click(); save.story = save.story || 1; visit.enter(); } if (k === 'story' || k === 'party') { save.story = 1; save.aqSeen = 1; delete save.finale; for (const f of FISH) { save.counts[f.id] = save.counts[f.id] || 3; save.records[f.id] = save.records[f.id] || { len: f.len[1], weight: Math.round(f.a * f.len[1] ** f.b) }; } for (const id of ORDER) Object.assign(stateOf(save, id), { met: 1, n: 3, on: 0 }); LEGENDS.forEach((L, i) => { if (k === 'party' || i) save.legends[L.map] = { len: L.len, weight: L.weight, day: clock.day }; else { delete save.legends[L.map]; save.hints[L.map] = 3; } }); store(); updLevel(); story.place(); if (k === 'party') { $('bAdmin').click(); visit.enter(true); } else toast('Es fehlt nur noch Moosrücken am Waldteich.'); } if (k === 'hints') for (const L of LEGENDS) save.hints[L.map] = 3; if (k === 'tasks') newTasks(); if (k === 'shoal') surprises.start(player.x, player.z); if (k === 'shoot') { clock.time = 22.5; clock.setWeather('sun', true); surprises.starsOn = true; surprises.told = false; } if (k === 'bow') { clock.time = 11; clock.setWeather('sun', true); storm.bowT = 40; } if (k === 'mut') nightMode.mut = 34; if (k === 'tut') { save.tut = 0; tutorial.shown = -1; tutorial.at = null; tutorial.tent = false; } if (k === 'money') save.money += 10000; if (k === 'fill') unlockAll(save, true); if (k === 'empty') save.cooler = []; if (k === 'reset') { try { localStorage.removeItem(SAVE_STORE); } catch (e) { } save.v = 0; location.reload(); return; } store(); updLevel(); updateBaitChip(); toast('Erledigt', 1200); } });
}

/* Testmodus: der nächste Fisch vor der Figur wird zur Variante, der Reihe nach alle fünf */
function fillPond() { const P = save.pond; if (!P.lv) return toast('Erst den Teich ausbauen.'); while (pondRoom(save)) { const f = makeFish(FISH[Math.random() * FISH.length | 0].id); P.fish.push({ id: f.id, len: f.len, weight: f.weight, t: Date.now() + P.fish.length, ...(Math.random() < 0.35 ? { v: KINDS[Math.random() * KINDS.length | 0] } : {}) }); } pond.set(pond.o, P.fish); store(); }
let rareI = 0;
function rareNow() { const S = fishing.school, d = f => Math.hypot(f.x - player.x, f.z - player.z), f = S.list.filter(f => f.state === 'wander' && !f.data.v).sort((a, b) => d(a) - d(b))[0]; if (!f) return toast('Hier schwimmt gerade kein Fisch.'); S.makeRare(f, KINDS[rareI++ % KINDS.length]); f.life = 999; }

/* ---------------- Tastatur ---------------- */
const keys = {};
const modalOpen = () => [...document.querySelectorAll('.modal')].some(m => !m.classList.contains('hidden'));
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (e.target.matches && e.target.matches('input,textarea')) return;
  if (k === 'escape') { if (!$('mCard').classList.contains('hidden')) $('cOk').click(); else if (modalOpen()) document.querySelectorAll('.modal').forEach(m => !['mCard', 'mAsk', 'mTalk', 'mStart'].includes(m.id) && m.classList.add('hidden')); else if (fishing.state !== 'off') { fishing.stop(); updateControls(); } return; }
  if (!$('mTalk').classList.contains('hidden')) { if ([' ', 'enter', 'f'].includes(k) && !e.repeat) { e.preventDefault(); story.skip(); } return; }
  if (modalOpen()) { if ((k === ' ' || k === 'enter') && !$('mCard').classList.contains('hidden')) { e.preventDefault(); $('cOk').click(); } else if (k === 'enter' && !$('mAsk').classList.contains('hidden')) $('mAsk').querySelector('.pbtn')?.click(); return; }
  if (k === ' ') { e.preventDefault(); if (!keys[' ']) fishing.press(); }
  if (k === 'f' && !e.repeat) interact();
  if ('nkg'.includes(k) && !e.repeat && fishing.state === 'off' && player.boat?.def?.sea) { if (k === 'n') nets.press(); else if (k === 'k') nets.pot(); else nets.cast('ring'); }
  if (k === 'r' && !e.repeat) { if (fishing.state === 'ready') openPick('rod'); else leaveBoat(); }
  if (k === 'b' && !e.repeat) openPick('bait');
  keys[k] = true;
});
addEventListener('keyup', e => { const k = e.key.toLowerCase(); keys[k] = false; if (k === ' ') fishing.release(); });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; fishing.release(); });

/* ---------------- Steuerung auf der Spielfläche ----------------
   Linke Hälfte: Joystick, erscheint unter dem Daumen (ganz außen = rennen).
   Rechte Hälfte: umsehen, wahlweise mit einem zweiten Joystick (Standard) oder durch Wischen (Einstellungen → Kamera).
   Der Kamera-Stick liegt nur im Daumenbereich unten. Darüber wird gewischt und mit zwei Fingern gezoomt, damit zwei
   Daumen, die gleichzeitig aufsetzen, nie als Zoom gelten. Doppeltipp rechts: Kamera hinter die Figur. Mausrad: zoomen.
   Beim Anhieb und im Drill zählt der ganze Bildschirm als Knopf. */
const stick = $('stick'), knob = stick.querySelector('i'), joy = { id: null, x: 0, z: 0, cx: 0, cy: 0 }, looks = new Map(), presses = new Set();
const joyR = 52;
function joyMove(e) {
  joy.lx = e.clientX; joy.ly = e.clientY;
  const dx = e.clientX - joy.cx, dy = e.clientY - joy.cy; // Die Mitte bleibt, wo der Daumen aufgesetzt hat, egal wie weit er zieht
  const n = Math.hypot(dx, dy), c = Math.min(1, joyR / (n || 1)), m = Math.min(1, n / joyR), dead = 0.12, g = m < dead ? 0 : (m - dead) / (1 - dead);
  knob.style.transform = `translate(${dx * c}px,${dy * c}px)`; joy.x = n ? dx / n * g : 0; joy.z = n ? dy / n * g : 0; joy.m = n / joyR; stick.classList.toggle('run', joy.m > 1.12 && fishing.state === 'off');
}
function joyEnd() { joy.id = null; joy.x = joy.z = joy.m = 0; knob.style.transform = ''; stick.classList.remove('live', 'run'); stick.style.left = stick.style.top = ''; }
/* Kamera-Stick */
const stickR = $('stickR'), knobR = stickR.querySelector('i'), lk = { id: null, x: 0, y: 0, sx: 0, sy: 0 };
const camStick = () => touch && settings.camCtl !== 'wipe', camSpeed = () => settings.camSpeed || 1;
const thumbZone = y => y > innerHeight * (innerHeight > innerWidth ? 0.5 : 0.3);
function lookMove(e) {
  const dx = e.clientX - lk.cx, dy = e.clientY - lk.cy, n = Math.hypot(dx, dy), c = Math.min(1, joyR / (n || 1)), m = Math.min(1, n / joyR), dead = 0.12, g = m < dead ? 0 : (m - dead) / (1 - dead);
  knobR.style.transform = `translate(${dx * c}px,${dy * c}px)`; lk.far = Math.max(lk.far, n); lk.x = n ? dx / n * g : 0; lk.y = n ? dy / n * g : 0;
}
function lookEnd() { lk.id = null; lk.x = lk.y = 0; knobR.style.transform = ''; stickR.classList.remove('live'); stickR.style.left = stickR.style.top = ''; }
function lookStep(dt) { // Weiche Kurve: wenig Ausschlag dreht fein, ganz außen schnell. Hoch/runter schwächer und erst bei deutlichem Ausschlag
  const k = 1 - Math.exp(-dt / 0.06), off = modalOpen() || player.mode !== 'walk'; lk.sx += ((off ? 0 : lk.x) - lk.sx) * k; lk.sy += ((off ? 0 : lk.y) - lk.sy) * k;
  if (lk.id !== null) player.hold(); else if (Math.abs(lk.sx) + Math.abs(lk.sy) < 0.01) { lk.sx = lk.sy = 0; return; }
  const ay = Math.max(0, Math.abs(lk.sy) - 0.25) / 0.75, vx = Math.sign(lk.sx) * Math.abs(lk.sx) ** 1.7 * 190, vy = Math.sign(lk.sy) * ay ** 1.5 * 50;
  if (vx || vy) player.orbit(-vx * camSpeed() * dt, vy * camSpeed() * dt);
}
let tapT = -1e9, tapX = 0, tapY = 0;
function tapEnd(e, t0, moved) { // Doppeltipp auf der rechten Hälfte
  if (e.type !== 'pointerup' || e.pointerType === 'mouse' || fishing.state !== 'off' || moved > 14 || e.timeStamp - t0 > 260 || e.clientX < innerWidth * 0.5) return;
  if (t0 - tapT < 300 && Math.hypot(e.clientX - tapX, e.clientY - tapY) < 60) { tapT = -1e9; lk.sx = lk.sy = 0; player.recenter(); vib(22, 0.3); } else { tapT = e.timeStamp; tapX = e.clientX; tapY = e.clientY; }
}
canvas.addEventListener('pointerdown', e => {
  try { canvas.setPointerCapture(e.pointerId); } catch (_) { }
  if (!$('pSet').classList.contains('hidden')) { $('pSet').classList.add('hidden'); $('bSet').classList.remove('on'); }
  if (!$('pAdmin').classList.contains('hidden')) $('bAdmin').click();
  const st = fishing.state, mouse = e.pointerType === 'mouse';
  if (st === 'bite' || st === 'fight' || (mouse && e.button === 0 && (st === 'ready' || st === 'wait'))) { presses.add(e.pointerId); fishing.press(); return; }
  const now = e.timeStamp, near = (x, y, k = 0.62) => Math.hypot(e.clientX - x, e.clientY - y) < Math.min(innerWidth, innerHeight) * k;
  if (!mouse) { // Zwei Finger fast gleichzeitig und dicht beieinander sind eine Zoom-Geste, auch wenn einer links aufsetzt
    const thumbs = camStick() && st === 'off' && player.mode === 'walk';
    if (thumbs && lk.id === null && e.clientX >= innerWidth * 0.5 && thumbZone(e.clientY) && !looks.size) {
      lk.id = e.pointerId; lk.t0 = now; lk.far = 0; lk.cx = e.clientX; lk.cy = e.clientY; stickR.style.left = lk.cx + 'px'; stickR.style.top = lk.cy + 'px'; stickR.classList.add('live'); lookMove(e); return;
    }
    if (joy.id !== null && !(thumbs && thumbZone(joy.ly)) && near(joy.lx, joy.ly) && ((now - joy.t0 < 350 && joy.m < 0.45) || (now - joy.t0 < 900 && joy.m < 0.12 && near(joy.lx, joy.ly, 0.4)))) { const id = joy.id, x = joy.lx, y = joy.ly; joyEnd(); looks.set(id, { x, y, t: now }); looks.set(e.pointerId, { x: e.clientX, y: e.clientY, t: now }); return; }
    const o = looks.size === 1 && [...looks.values()][0];
    if (joy.id === null && e.clientX < innerWidth * 0.5 && (st === 'off' || st === 'ready') && player.mode !== 'free' && !(looks.size > 1) && !(o && now - o.t < 350 && near(o.x, o.y))) {
      joy.id = e.pointerId; joy.t0 = now; joy.cx = e.clientX; joy.cy = e.clientY; stick.style.left = joy.cx + 'px'; stick.style.top = joy.cy + 'px'; stick.classList.add('live'); joyMove(e); return;
    }
  }
  looks.set(e.pointerId, { x: e.clientX, y: e.clientY, t: now, x0: e.clientX, y0: e.clientY, tap: !looks.size });
});
let viewT;
function saveView() { clearTimeout(viewT); viewT = setTimeout(() => { settings.view = player.adj; storeSettings(); syncView(); }, 400); }
canvas.addEventListener('pointermove', e => {
  if (e.pointerId === joy.id) { joyMove(e); return; }
  if (e.pointerId === lk.id) { lookMove(e); return; }
  const l = looks.get(e.pointerId); if (!l) return; const dx = e.clientX - l.x, dy = e.clientY - l.y;
  if (looks.size > 1) { // Zoomen mit zwei Fingern
    const o = [...looks].find(([id]) => id !== e.pointerId)[1], a = Math.hypot(l.x - o.x, l.y - o.y), b = Math.hypot(e.clientX - o.x, e.clientY - o.y); l.x = e.clientX; l.y = e.clientY;
    if (a > 12 && b > 12) { player.zoomBy(a / b); saveView(); } return;
  }
  l.x = e.clientX; l.y = e.clientY;
  if (player.mode === 'free') player.freeYaw = (player.freeYaw || 0) - dx * 0.6; else { const s = camSpeed() * (touch ? 1.35 : 1); player.orbit(-dx * 0.32 * s, dy * 0.2 * s); if (dy && player.mode === 'fish') saveView(); }
});
canvas.addEventListener('wheel', e => { e.preventDefault(); player.zoomBy(Math.exp(Math.max(-120, Math.min(120, e.deltaY * (e.deltaMode ? 30 : 1))) * 0.0011)); saveView(); }, { passive: false });
const ptrEnd = e => { if (e.pointerId === joy.id) joyEnd(); if (e.pointerId === lk.id) { const t0 = lk.t0, far = lk.far; lookEnd(); tapEnd(e, t0, far); }
  const l = looks.get(e.pointerId); if (l && l.tap && looks.size === 1) tapEnd(e, l.t, Math.hypot(e.clientX - l.x0, e.clientY - l.y0));
  looks.delete(e.pointerId); if (presses.delete(e.pointerId)) fishing.release(); };
canvas.addEventListener('pointerup', ptrEnd); canvas.addEventListener('pointercancel', ptrEnd);
/* Dasselbe als Regler in den Einstellungen */
player.adj = normalizeAdj(settings.view);
function syncView() { const A = player.adj.walk; $('vZoom').value = Math.round(Math.log2(A.zoom) * 100); $('vZoomO').textContent = Math.round(A.zoom * 100) + ' %'; $('vTilt').value = Math.round(A.pitch); $('vTiltO').textContent = (A.pitch > 0.5 ? '+' : '') + Math.round(A.pitch) + '°'; }
$('vZoom').min = Math.ceil(Math.log2(ADJ_LIMIT.zoom[0]) * 100); $('vZoom').max = Math.floor(Math.log2(ADJ_LIMIT.zoom[1]) * 100);
$('vZoom').oninput = e => { player.adj.walk.zoom = player.adj.fish.zoom = 2 ** (e.target.value / 100); syncView(); saveView(); };
$('vTilt').oninput = e => { player.adj.walk.pitch = +e.target.value; syncView(); saveView(); };
$('vReset').onclick = () => { player.adj = normalizeAdj(null); player.tilt = 0; settings.camSpeed = 1; syncView(); syncCam(); saveView(); };
function syncCam() {
  const s = settings.camCtl !== 'wipe'; document.body.classList.toggle('camstick', camStick()); if (!s) lookEnd();
  document.querySelectorAll('#camSeg [data-c]').forEach(b => b.classList.toggle('on', (b.dataset.c === 'stick') === s)); $('vSpd').value = Math.round(camSpeed() * 100); $('vSpdO').textContent = Math.round(camSpeed() * 100) + ' %';
  $('camNote').textContent = !touch ? 'Maus ziehen dreht die Kamera, das Mausrad zoomt.' : (s ? 'Rechter Daumen: Joystick für die Kamera. Zoomen mit zwei Fingern in der oberen Bildhälfte.' : 'Rechts wischen dreht die Kamera, zwei Finger zoomen.') + ' Doppeltipp rechts: Kamera hinter die Figur.';
}
$('camSeg').onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; settings.camCtl = b.dataset.c; storeSettings(); syncCam(); };
$('vSpd').oninput = e => { settings.camSpeed = e.target.value / 100; storeSettings(); syncCam(); };
syncView(); syncCam(); $('ver').textContent = 'Angelspiel Version ' + VERSION;
addEventListener('blur', () => { joyEnd(); lookEnd(); });

/* ---------------- Anzeige für Wurf und Drill ---------------- */
let meterMode = '';
const fishIcon = '<svg viewBox="0 0 16 12" shape-rendering="crispEdges"><path d="M5 2h6v1h2v1h1v1h1v2h-1v1h-1v1h-2v1H5V9H4V8H3v1H2v1H0V8h1V4H0V2h2v1h1v1h1V3h1z" fill="#1c120a"/><path d="M5 3h6v1h2v1h1v2h-1v1h-2v1H5V8H4V7H3v1H1V7h1V5H1V4h2v1h1V4h1z" fill="#ffe9c2"/><path d="M5 3h6v1h2v1H4V4h1z" fill="#8fc4dc"/><path d="M11 5h1v1h-1z" fill="#1c120a"/></svg>';
function renderMeter(h) {
  const m = $('meter'), F = $('fight');
  const mode = h && h.state === 'ready' && h.power != null ? 'power' : h && h.state === 'fight' && h.fight ? 'fight' : '';
  if (mode !== meterMode) {
    meterMode = mode; m.classList.toggle('hidden', mode !== 'power'); F.classList.toggle('hidden', mode !== 'fight');
    if (mode === 'power') m.innerHTML = '<div class="lab"><span>Wurfweite</span><b id="mPw"></b></div><div class="bar pow"><i id="mPb"></i></div>';
    if (mode === 'fight') { $('fFish').innerHTML = fishIcon; const S = FIGHT_STYLES[h.fight.style]; $('fTag').innerHTML = `<b>${S.name}</b><span>${S.hint}</span>`; $('fTag').classList.remove('go'); void $('fTag').offsetWidth; $('fTag').classList.add('go'); if (h.fight.load > 0.7 && !save.tip4) { save.tip4 = 1; toast('<b>Schwerer Fisch!</b><small>Wird die Schnur links rot, lass kurz los, sonst reißt sie.</small>', 4200); } }
  }
  if (mode === 'power') { $('mPb').style.width = h.power * 100 + '%'; $('mPw').textContent = Math.round(2 + h.power * (h.range - 2)) + ' m'; big.style.setProperty('--pw', h.power); }
  if (mode === 'fight') {
    const f = h.fight, H = $('fTrack').clientHeight, b = $('fBar');
    b.style.height = f.len * H + 'px'; b.style.transform = `translateY(${(1 - f.bar - f.len) * H}px)`; b.classList.toggle('in', f.inside); b.classList.toggle('hold', fishing.input.hold);
    const wob = f.warn > 0 ? Math.sin(f.t * 60) * 3 : 0; $('fFish').style.transform = `translate(${wob}px,${(1 - f.fish) * H - 15}px) rotate(${Math.max(-40, Math.min(40, -f.fishV * 46))}deg)`; $('fFish').className = f.warn > 0 ? 'warn' : f.run > 0 ? 'run' : '';
    const p = $('fProg'); p.style.height = f.progress * 100 + '%'; p.style.background = `hsl(${Math.round(f.progress * 105)} 72% 52%)`; F.classList.toggle('low', f.progress < 0.16); F.classList.toggle('lead', f.progress > f.need - 0.15); const lw = $('fLine'); lw.classList.toggle('hidden', !(f.load > 0.7)); if (f.load > 0.7) { lw.querySelector('i').style.height = f.strain * 100 + '%'; lw.classList.toggle('hot', f.strain > 0.55); }
  }
}

/* ---------------- Schleife ---------------- */
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); pix.setSize(w, h); }
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 250)); resize();
let last = performance.now(), lastPrompt = '', lastCtx = null, fpsN = 0, fpsT = 0, lastClock = '', lastLight = '', saveTimer = 0, lastSky = clock.weather;
const storm = new StormFx(world, near => audio.thunder(near));
const surprises = new Surprises(world, { splash: (p, s) => fishing.splash(p, s), near: k => audio.jump(k), toast: t => toast(t, 4600) });
const modalOpen2 = () => [...document.querySelectorAll('.modal')].some(m => !m.classList.contains('hidden'));
function updClock() {
  const t = clock.timeString(10); if (t === lastClock) return; lastClock = t; $('clockT').textContent = t;
  const w = clock.weather, night = clock.phase === 'night' && (w === 'sun' || w === 'cloud'); $('clockW').className = night ? 'moon' : w; $('clock').title = WEATHER_DE[w];
}
applyEnvironment(world, clock); audio.setLight(clock.lightKey, clock.weather); updClock(); audio.setPlace(map.id); renderHudTasks();
if (save.tasks.day < dayId()) newTasks();
/* Handy vibriert im Drill, je nach Kraft des Fischs; bei fast gerissener Schnur schneller */
let vibT = 0;
function fightVib(dt) {
  if (fishing.state !== 'fight' || !fishing.fight) { vibT = 0.35; return; } const f = fishing.fight, P = Math.min(1, f.D / 1.3); vibT -= dt; if (vibT > 0) return;
  if (f.strain > 0.55) { vib([45, 35, 45]); vibT = 0.2; } else if (f.run > 0) { vib(Math.round(45 + 85 * P), 0.55 + 0.45 * P); vibT = 0.17; } else { vib(Math.round(24 + 24 * P), 0.3 + 0.4 * P); vibT = 0.95 - 0.5 * P; }
}
/* Wie nah ist das Wasser? Danach richten sich Plätschern und Glucksen */
let nearT = 0;
function waterNear(dt) {
  nearT -= dt; if (nearT > 0) return; nearT = 0.4; const m = world.map, X = Math.floor(player.x), Z = Math.floor(player.z), R = 11; let b = R;
  if (player.boat) b = 0; else for (let z = -R; z <= R; z++) for (let x = -R; x <= R; x++) { const a = X + x, c = Z + z; if (a >= 0 && c >= 0 && a < m.w && c < m.h && m.water[c * m.w + a]) b = Math.min(b, Math.hypot(x, z)); }
  audio.setWater(1 - Math.max(0, b - 1.5) / (R - 1.5), !!world.frozen); audio.setBrook(world.brook ? world.brook.noise(player.x, player.z) : 0);
}
/* Fischfinder: was beißt hier mit diesem Köder? */
let finT = 0;
function finder(dt) {
  const el = $('finder'), on = fishing.state === 'ready' && has(save, 'finder') && !fishing.ice; if (!on) { if (finT >= 0) { el.classList.add('hidden'); finT = -1; } return; } finT -= dt; if (finT > 0) return; finT = 0.5;
  const p = player, d = 2 + (fishing.charging ? fishing.power : 0.6) * (fishing.rod.range - 2); fishing.to.set(p.x + fishing.dir.x * d, 0, p.z + fishing.dir.z * d); if (!world.castWater(fishing.to.x, fishing.to.z)) { el.classList.add('hidden'); return; }
  const w = speciesWeights(fishing.context()).sort((a, b) => b[1] - a[1]), sum = w.reduce((q, x) => q + x[1], 0); el.classList.remove('hidden');
  el.innerHTML = `${icon('finder')}<div>${w.length ? w.slice(0, 4).map(([f, k]) => `<span>${save.counts[f.id] ? f.name : `<i>${f.name}</i>`}<em>${Math.max(1, Math.round(k / sum * 100))} %</em></span>`).join('') : '<span>Hier beißt mit diesem Köder nichts.</span>'}</div>`;
}
let mutV = -1;
function renderMut() {
  const on = clock.isNight && save.tut >= 90, v = Math.round(nightMode.mut), key = on ? v + (nightMode.inLight ? 'l' : '') : -1; if (key === mutV) return; mutV = key; const b = $('mut'); b.classList.toggle('hidden', !on); if (on) { b.querySelector('i').style.width = v + '%'; b.classList.toggle('low', v < 32); b.classList.toggle('up', nightMode.inLight && v < 100); }
  $('dark').style.opacity = on && !settings.calmNight ? Math.min(0.92, (100 - v) / 100 * 0.95) : 0; $('dark').classList.toggle('beat', on && v < 32 && !settings.calmNight);
}
/* Was die Figur sichtbar trägt */
const gearNow = () => ({ rod: save.rod, reel: save.reel, bait: fishing.bait.id, lamp: has(save, 'lamp'), lantern: true, net: has(save, 'net'), thermos: has(save, 'thermos'), waders: has(save, 'waders') });
const foc = new THREE.Vector3();
/* ---------------- Startbildschirm und Rückmeldung ---------------- */
let frameAvg = 0;
const feedback = new Feedback({ el: $('mFb'), toast, picture: () => new Promise(r => { if (visit.on) pix.render(visit.aq.scene, camera); else pix.render(scene, camera); const c = renderer.domElement, k = Math.min(1, 1280 / Math.max(c.width, c.height)), t = document.createElement('canvas'); t.width = c.width * k; t.height = c.height * k; t.getContext('2d').drawImage(c, 0, 0, t.width, t.height); t.toBlob(r, 'image/jpeg', 0.82); }), info: () => [['Version', VERSION + (ADMIN ? ' (Testmodus)' : '') + (IN_APP ? ', App' : ', Browser')], ['Gerät', (navigator.userAgent.match(/\(([^)]*)\)/) || [, 'unbekannt'])[1].replace(/; wv$/, '')], ['Bildschirm', `${innerWidth} × ${innerHeight}, Faktor ${Math.round(devicePixelRatio * 100) / 100}`], ['Grafik', `${QUALITY[qualKey].name}${autoStep ? `, gröbere Pixel (Stufe ${autoStep})` : ''}, rund ${Math.round(1 / (frameAvg || 1))} Bilder je Sekunde`], ['Ort', visit.on ? `Aquarium (${player.x.toFixed(0)}, ${player.z.toFixed(0)})` : `${map.name} (${player.x.toFixed(0)}, ${player.z.toFixed(0)})${player.boat ? ', im Boot' : ''}`], ['Zeit', `Tag ${clock.day}, ${clock.timeString()}, ${SEASON_DE[currentSeason()]}, ${WEATHER_DE[clock.weather] || ''}`], ['Fortschritt', `${totalStars(save)} Sterne, ${speciesHave(save)} Arten, ${legendsCaught(save)} Legenden, ${save.money || 0} Münzen, ${caught()} Fische`], ['Ausrüstung', `${save.rod}, ${save.reel}, ${save.line}, Köder ${fishing.bait.name}`], ...errors().map((e, i) => [`Fehler ${i + 1}`, `${e.at} ${e.t}`])] });
const title = new Title({ el: $('mStart'), save, key: SAVE_STORE, version: VERSION, broken: saveBroken, mapName: id => MAPS.find(m => m.id === id)?.name, store: () => store(), toast, click: () => audio.click(), settings: () => $('bSet').onclick(), feedback: () => feedback.open(), onStart: () => { closePanels(); titleT = 0; camFrom = { p: camera.position.clone(), q: camera.quaternion.clone(), f: camera.fov, t: 0 }; player.snapCam = true; updateControls(); } });
$('mStart').addEventListener('pointerdown', () => closePanels());
/* Spielpause: Startbildschirm über dem laufenden Spiel. Im Aquarium gibt es ihn nicht */
function pause() { if (visit.on || visit.going || sleeping || title.on || modalOpen()) return false; if (fishing.state !== 'off') { if (!['ready', 'wait'].includes(fishing.state)) return false; fishing.stop(); } titleView(); store(); title.open(); updateControls(); return true; }
/* Blick für den Startbildschirm: langsam um die Figur, freie Sicht, möglichst viel Wasser dahinter */
let titleT = 0, titleYaw = 0, camFrom = null; const tv = new THREE.Vector3(), tl = new THREE.Vector3();
function titleView() {
  const p = player, R = camera.aspect < 1 ? 10.5 : 8.6; let best = -1e9; titleT = 0;
  for (let i = 0; i < 36; i++) { const a = i / 36 * 6.283, s = Math.sin(a), c = Math.cos(a); let v = 0; for (let d = 4; d < 30; d += 2) for (const o of [-0.35, 0, 0.35]) { const x = p.x - Math.sin(a + o) * d, z = p.z - Math.cos(a + o) * d; if (x > 1 && z > 1 && x < map.w - 1 && z < map.h - 1 && world.waterAt(x, z)) v += 1; }
    for (const o of map.objects) { const dx = o.x - p.x, dz = o.z - p.z, k = dx * s + dz * c, q = Math.abs(dx * c - dz * s), r = (o.R || OBJECTS[o.t]?.radius || 0.4) * (o.s || 1); if (k > 0.6 && k < R + 1 && q < r + 1.1) v -= 9; else if (k < 0 && k > -9 && q < r + 1) v -= 1.5; }
    const cx = p.x + s * R, cz = p.z + c * R, h = world.heightAt(Math.max(1, Math.min(map.w - 1, cx)), Math.max(1, Math.min(map.h - 1, cz))) - p.y; if (h > 1.4) v -= (h - 1.4) * 14; if (cx < -6 || cz < -6 || cx > map.w + 6 || cz > map.h + 6) v -= 12; if (v > best) { best = v; titleYaw = a; } }
}
function titleCam(dt) {
  if (title.on) { titleT += dt; const tall = camera.aspect < 1, R = tall ? 10.5 : 8.6, a = titleYaw + Math.sin(titleT * 0.11) * 0.2; if (Math.abs(camera.fov - (tall ? 54 : 42)) > 0.1) { camera.fov = tall ? 54 : 42; camera.updateProjectionMatrix(); } tl.set(player.x, player.y + (tall ? 0.55 : 1.95), player.z); const side = tall ? 0 : 1.9; tl.x -= Math.cos(a) * side; tl.z += Math.sin(a) * side; camera.position.set(tl.x + Math.sin(a) * R, player.y + 3.3 + Math.sin(titleT * 0.17) * 0.25, tl.z + Math.cos(a) * R); const g = world.heightAt(camera.position.x, camera.position.z) + 1.1; if (camera.position.y < g) camera.position.y = g; camera.lookAt(tl); }
  else if (camFrom) { const F = camFrom; F.t += dt / 1.1; if (F.t >= 1) { camFrom = null; return; } const k = F.t * F.t * (3 - 2 * F.t); camera.position.lerpVectors(F.p, tv.copy(camera.position), k); camera.quaternion.slerpQuaternions(F.q, camera.quaternion.clone(), k); }
}
/* Zurück-Taste von Android: schließt, was offen ist, sonst Spielpause. false = App in den Hintergrund */
window.__back = () => {
  const shut = id => { const e = $(id); if (e.classList.contains('hidden')) return false; e.classList.add('hidden'); return true; }; if (!$('pSet').classList.contains('hidden') || !$('pAdmin').classList.contains('hidden')) { closePanels(); return true; } if (shut('mFb')) return true; if (title.on) return title.back();
  if (!$('mCard').classList.contains('hidden')) { $('cOk').click(); return true; } if (!$('pChar').classList.contains('hidden')) { $('charOk').click(); return true; } if (['mAqua', 'mBait', 'mTent'].some(shut)) return true; if (modalOpen() || sleeping || visit.going || visit.fly) return true; if (visit.on) { visit.leave(); return true; }
  if (fishing.state !== 'off') { if (['ready', 'wait'].includes(fishing.state)) { fishing.stop(); updateControls(); } return true; } pause(); return true;
};
/* Im Aquarium: eigene Szene, die Spieluhr steht */
function aquaLoop(dt, ix, iz) {
  const msg = visit.frame(dt, ix, iz, !!keys.shift || joy.m > 1.12); if (msg !== lastPrompt) { lastPrompt = msg; $('prompt').innerHTML = msg; $('prompt').classList.toggle('hidden', !msg || touch); } if (player.context + player.canExit !== lastCtx) { lastCtx = player.context + player.canExit; updateControls(); }
  audio.setDuck(0); audio.update(); showFps(dt);
}
function backToCamp() { player.spawn(); player.pose = null; moorBoat(); audio.setPlace(map.id); applyEnvironment(world, clock); audio.setLight(clock.lightKey, clock.weather); lastLight = ''; shadowCache.invalidate(); lastCtx = null; lastPrompt = null; updLevel(); renderHudTasks(); updateControls(); if (!story.fig) story.place(); else story.changed(); }
moorBoat(); if (save.hold.coins) nets.sell(); story.place(); if (Title.wanted() && !map.custom) { titleView(); title.open(); } updateControls(); if (save.tut >= 90) queueTrophies();
function loop(now) {
  requestAnimationFrame(loop);
  autoPixels((now - last) / 1000); { const r = (now - last) / 1000; if (r > 0.002 && r < 1) frameAvg += (r - frameAvg) * (frameAvg ? 0.03 : 1); } const dt = Math.min(0.05, (now - last) / 1000); last = now; renderer.info.reset();
  let ix = joy.x, iz = joy.z; if (modalOpen()) ix = iz = 0;
  if (keys.w || keys.arrowup) iz -= 1; if (keys.s || keys.arrowdown) iz += 1; if (keys.a || keys.arrowleft) ix -= 1; if (keys.d || keys.arrowright) ix += 1;
  if (fishing.state === 'off' && (keys.q || keys.e)) player.look += (keys.q ? 1 : -1) * 90 * dt;
  if (fishing.state === 'ready') { const a = joy.id !== null ? joy.x : ix; fishing.turn(-a * Math.abs(a) * dt * 1.15); }
  if (title.on) ix = iz = 0; if (hold && fishing.state !== 'landed' && !document.body.classList.contains('showing')) release();
  lookStep(dt); if (!visit.fly && !visit.party && !story.busy) { askLater(dt); showTrophies(dt); }
  if (visit.on) return aquaLoop(dt, ix, iz);
  if (nets.mode === 'tow' && joy.id === null && !keys.shift) { ix *= 0.62; iz *= 0.62; } // mit Tasten: gemütliches Schlepptempo, Shift gibt Vollgas
  player.input.x = ix; player.input.z = iz; player.input.run = !!keys.shift || joy.m > 1.12;
  if (['off', 'ready'].includes(fishing.state)) player.setKit(gearNow());
  const msg = player.update(dt, camera, cam); if (title.on || camFrom) titleCam(dt);
  if (msg !== lastPrompt) { lastPrompt = msg; $('prompt').innerHTML = msg; $('prompt').classList.toggle('hidden', !msg || touch); }
  if (player.context + player.canExit !== lastCtx) { lastCtx = player.context + player.canExit; updateControls(); }
  // Tageszeit: läuft weiter, außer im Menü und beim Schlafen
  const play = !sleeping && !modalOpen2(); clock.speed = clock.isNight ? 0.6 : 1; // nachts läuft die Uhr langsamer, damit sich das Wachbleiben lohnt
  if (play && save.tut >= 90) clock.update(dt); tutorial.update(dt, modalOpen2() || sleeping);
  const nv = nightMode.update(dt, { time: clock.time, on: clock.isNight, play, fishing: fishing.state, day: dayId() }); renderMut();
  if (nv === 'tea') { toast('<b>Heißer Tee</b><small>Die Thermoskanne gibt dir neuen Mut.</small>', 3000); } if (nv === 'flee') flee();
  if (play && save.tut >= 90) {
    const calmState = ['off', 'ready', 'wait'].includes(fishing.state);
    if (clock.isNight && askedDay !== dayId() && calmState) { askedDay = dayId(); duskAsk(); }
    if (save.tasks.day !== dayId() && !clock.isNight && calmState) { const up = save.today && save.today.day === save.tasks.day && save.today.night > 0 ? 40 + totalStars(save) * 4 : 0; if (up) { save.money += up; updLevel(); } morning(up ? `Du hast die ganze Nacht durchgehalten! +${up} Münzen.` : 'Du hast die Nacht durchgemacht.'); }
  }
  applyEnvironment(world, clock); storm.update(dt, clock, camera); surprises.update(dt, clock, camera, player, play && save.tut >= 90 && fishing.state !== 'landed', dayId()); updClock();
  if (clock.weather !== lastSky) { lastSky = clock.weather; const e = EVENTS[lastSky]; if (e && play && fishing.state !== 'landed') toast(`<b>${e[0]}</b>${e[1] ? `<small>${e[1]}</small>` : ''}`, 5200); }
  clock.viewSeason = currentSeason();
  if (currentSeason() !== world.season) {
    world.setSeason(currentSeason()); setFlow();
    if (player.boat?.def && world.frozen || !player.boat && !world.tileOK(player.x, player.z)) player.spawn(); if (!player.boat) moorBoat();
    if (world.season === 'winter') toast(world.frozen ? 'Winter! Das Wasser ist zugefroren – geh aufs Eis und bohr ein Loch.' : 'Winter! Am Fluss friert es nicht zu.', 4200);
    else toast(SEASON_DE[world.season] + ' beginnt.', 2400);
  }
  if (clock.lightKey + clock.weather !== lastLight) { lastLight = clock.lightKey + clock.weather; audio.setLight(clock.lightKey, clock.weather); }
  if ((saveTimer += dt) > 6) { saveTimer = 0; store(); }
  const hud = fishing.update(['mAsk', 'mTent', 'mBait', 'mStart', 'mTalk', 'mFb'].some(i => !$(i).classList.contains('hidden')) ? 0 : dt); renderMeter(hud); // Angeln steht still, solange ein Fenster offen ist, sonst beißt dahinter ein Fisch und ist weg
  story.update(dt); if (title.on) { if (story.fig?.m) story.fig.m.visible = false; tutorial.arrow.visible = false; } else if (story.fig?.m) story.fig.m.visible = true; if (play && !save.story && save.tut >= 90 && ['off', 'ready'].includes(fishing.state) && !askQ.length) { save.story = 1; store(); ask(LETTER, [['Ich komme vorbei', () => { story.place(); toast('<b>Frieda</b><small>Sie steht beim Zelt am Waldteich. Achte auf das Ausrufezeichen.</small>', 4200); }, 1]]); }
  fightVib(dt); finder(dt); boatTick(dt); if (!sleeping) freshTick(dt);
  const fighting = fishing.state === 'fight';
  audio.reel(dt, (fighting && fishing.input.hold) || fishing.state === 'retrieve', fighting && !fishing.fight.inside ? fishing.fight.tension : 0);
  audio.setDuck(fighting ? 1 : 0); waterNear(dt); audio.update();
  pond.update(dt, player.x, player.z);
  world.setFocus(true, foc.set(player.x, player.y + 0.95, player.z), camera.position, player.mode === 'show' || player.mode === 'free');
  pix.focusD = camera.position.distanceTo(foc); world.update(dt, player.camT, camera);
  pix.render(scene, camera);
  showFps(dt);
}
function showFps(dt) {
  if (settings.fps) { fpsN++; fpsT += dt; if (fpsT >= 0.5) { $('fps').textContent = Math.round(fpsN / fpsT) + ' FPS · ' + renderer.info.render.calls + ' Draws · ' + Math.round(renderer.info.render.triangles / 1000) + 'k Dreiecke'; fpsN = 0; fpsT = 0; } }
}
/* Ruckelt es auf dem Handy länger, werden die Bildpixel stufenweise etwas größer (bei Stufenwechsel wieder zurückgesetzt) */
let autoStep = 0, autoN = 0, autoT = 0, autoKey = '';
function autoPixels(raw) {
  if (!touch || pix.classic || document.hidden || raw > 0.4) { autoN = autoT = 0; return; }
  if (autoKey !== qualKey) { autoKey = qualKey; autoStep = 0; autoN = 0; autoT = -4; } // Ladezeit nicht mitzählen
  autoT += raw; if (autoT > 0) autoN++;
  if (autoT < 5) return;
  const fps = autoN / autoT; autoN = autoT = 0;
  if (fps < 34 && autoStep < 2) { autoStep++; pix.pxScale = QUALITY[qualKey].px * [1, 1.28, 1.6][autoStep]; world.lodBias = QUALITY[qualKey].lod + autoStep * 0.35; pix.setSize(pix.w, pix.h); autoT = -1; }
}
requestAnimationFrame(loop);
window.__play = { nets, title, feedback, pause, money, updLevel, story, visit, sea, moorBoat, towHome, freshTick, leaveBoat, interact, renderTent, world, storm, surprises, player, get map() { return map; }, camera, fishing, save, audio, renderer, applyQuality, clock, travelTo, openTent, goSleep, nightMode, tutorial, ask, flee, newTasks, duskAsk, placeCamp, rareNow, trophyQ, pond, growPond, fillPond, feedPond, settings, cam, pix, design, openChar, showCatch: (c, p) => { catchInfo = landFish(c, p); showCatch(catchInfo); } };
