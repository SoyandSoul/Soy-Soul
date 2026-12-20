// Angelspiel – Map-Editor
import * as THREE from 'three';
import { OrbitControls } from '../lib/OrbitControls.js';
import { World, PixelPass, G, GROUND, DECO, OBJECTS, LIGHTS, WATER_TYPES, DOCK_Y, WATER_Y,
  createMap, createStarterMap, encodeMap, decodeMap, vnoise, hash, makeAngler,
  lookFromGrade, normalizeLook, DEFAULT_LOOK, LOOK_NAMES, TILE_NAMES } from '../shared/world.js';
import { Player, CAM_PRESETS, gameCamPos, cameraPanelHTML, bindCameraPanel } from '../shared/player.js';

const VERSION = 'v0.4';
const STORE = 'angelspiel.editor.map', LOOK_STORE = 'angelspiel.look';
const $ = id => document.getElementById(id);

/* ------------------------------------------------------------------ */
/* Grundaufbau                                                         */
/* ------------------------------------------------------------------ */
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.BasicShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 300);
const pix = new PixelPass(renderer);
const world = new World(scene);
const controls = new OrbitControls(camera, canvas);
controls.mouseButtons = { LEFT: -1, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.ROTATE };
controls.enableDamping = true; controls.dampingFactor = 0.12; controls.screenSpacePanning = false;
controls.maxPolarAngle = 1.52; controls.minDistance = 3; controls.maxDistance = 120;

let map, look = { ...DEFAULT_LOOK };
try { const l = localStorage.getItem(LOOK_STORE); if (l) look = normalizeLook(JSON.parse(l)); } catch (e) { }
const S = { tool: 'ground', brush: { ground: 'meadow', water: 'water', camp: 'tent', select: 'pick' }, size: 3, soft: true,
  ghostRot: 0, ghostScale: 1, dockLen: 4, scatter: false, scatterDens: 0.5, preview: false, testing: false, selected: null };

/* ------------------------------------------------------------------ */
/* Werkzeuge & Pinsel                                                  */
/* ------------------------------------------------------------------ */
const sw = (c1, c2) => `<svg viewBox="0 0 34 34"><rect width="34" height="34" fill="${c1}"/>${c2 || ''}</svg>`;
const PAINT = {
  lawn:     { name: 'Rasen',     tool: 'ground', icon: sw('#5c9a45', '<path d="M8 26l2-7 2 7M20 22l2-6 2 6" stroke="#8fca6a" stroke-width="2" fill="none"/>') },
  meadow:   { name: 'Wiese',     tool: 'ground', icon: sw('#78a94a', '<path d="M6 28l2-9 2 9M14 28l2-11 2 11M23 28l2-8 2 8" stroke="#a9d77a" stroke-width="2" fill="none"/><circle cx="12" cy="12" r="2.5" fill="#e86fb0"/><circle cx="25" cy="14" r="2.5" fill="#f5d04a"/>') },
  path:     { name: 'Erdweg',    tool: 'ground', icon: sw('#5c9a45', '<path d="M4 30C12 22 20 14 30 4" stroke="#9b7752" stroke-width="9" fill="none"/>') },
  thicket:  { name: 'Gestrüpp',  tool: 'ground', icon: sw('#3e6b35', '<circle cx="11" cy="20" r="7" fill="#4f8a3f"/><circle cx="23" cy="17" r="8" fill="#5a9a46"/><circle cx="18" cy="26" r="6" fill="#447a37"/>') },
  forest:   { name: 'Laubwald',  tool: 'ground', icon: sw('#355e2f', '<rect x="15" y="20" width="4" height="9" fill="#5c3d26"/><circle cx="17" cy="14" r="9" fill="#5a973e"/>') },
  pines:    { name: 'Nadelwald', tool: 'ground', icon: sw('#2d5131', '<path d="M17 4l9 16H8z" fill="#3b7646"/><path d="M17 10l10 16H7z" fill="#2d5c39"/>') },
  bees:     { name: 'Bienenwiese', tool: 'ground', icon: sw('#84ad4c', '<circle cx="9" cy="11" r="3" fill="#e8402e"/><circle cx="20" cy="9" r="3" fill="#4f7de0"/><circle cx="26" cy="19" r="3" fill="#f5c542"/><circle cx="13" cy="22" r="3" fill="#f4f1ea"/><circle cx="22" cy="27" r="3" fill="#b680e6"/><circle cx="28" cy="8" r="1.6" fill="#ffd23f"/>') },
  gravel:   { name: 'Kies', tool: 'ground', icon: sw('#a39e92', '<circle cx="8" cy="9" r="2.5" fill="#d3cfc4"/><circle cx="20" cy="7" r="2" fill="#7f7b71"/><circle cx="26" cy="17" r="2.6" fill="#c4bfb3"/><circle cx="12" cy="20" r="2.2" fill="#8d897e"/><circle cx="21" cy="27" r="2.4" fill="#e0dcd2"/><circle cx="7" cy="28" r="1.8" fill="#77736a"/>') },
  water:    { name: 'Wasser',    tool: 'water', icon: sw('#3d8db0', '<path d="M4 14q4-3 8 0t8 0 8 0M4 22q4-3 8 0t8 0 8 0" stroke="#9fd6ee" stroke-width="2" fill="none"/>') },
  land:     { name: 'Land',      tool: 'water', icon: sw('#5c9a45', '<path d="M0 22q8-6 17 0t17 0V34H0z" fill="#3d8db0"/>') },
  sand:     { name: 'Strand',    tool: 'water', icon: sw('#d8c38c', '<path d="M0 24q8-5 17 0t17 0V34H0z" fill="#3d8db0"/>') },
  reeds:    { name: 'Schilf',    tool: 'water', icon: sw('#3d8db0', '<path d="M10 30V8M16 30V5M22 30V10" stroke="#86a44c" stroke-width="2.4"/><rect x="14.5" y="5" width="3" height="7" rx="1.5" fill="#5b3b22"/><rect x="8.5" y="8" width="3" height="6" rx="1.5" fill="#5b3b22"/>') },
  lilies:   { name: 'Seerosen',  tool: 'water', icon: sw('#3d8db0', '<path d="M17 17L28 12A11 7 0 1 1 26 22z" fill="#4c8e3d"/><circle cx="16" cy="16" r="4" fill="#e86fb0"/>') },
  cleardeco:{ name: 'Pflanzen weg', tool: 'water', icon: sw('#3d8db0', '<path d="M9 9l16 16M25 9 9 25" stroke="#fff" stroke-width="3" stroke-linecap="round"/>') }
};
const OBJ_ICON = {
  bucket: sw('#2e3440', '<path d="M10 12h14l-2 15H12z" fill="#5f86a8"/><path d="M10 12a7 6 0 0 1 14 0" stroke="#3a3a3a" stroke-width="1.5" fill="none"/>'),
  tackle: sw('#2e3440', '<rect x="7" y="15" width="20" height="11" rx="1" fill="#3f7a4a"/><rect x="7" y="13" width="20" height="4" fill="#2f5f38"/><path d="M13 13v-3h8v3" stroke="#2b2b2b" stroke-width="1.6" fill="none"/>'),
  crate: sw('#2e3440', '<rect x="8" y="11" width="18" height="16" fill="#9a7448"/><path d="M8 16h18M8 21h18" stroke="#b48a58" stroke-width="2"/><path d="M9 11v16M25 11v16" stroke="#7a5634" stroke-width="2"/>'),
  net: sw('#2e3440', '<path d="M10 29L20 12" stroke="#8a6a3a" stroke-width="2"/><circle cx="22" cy="10" r="5.5" fill="#d9d4c4" stroke="#4a4a4a" stroke-width="1.4"/>'),
  bench: sw('#2e3440', '<rect x="6" y="15" width="22" height="4" fill="#9a7046"/><rect x="8" y="19" width="5" height="8" fill="#6a472c"/><rect x="21" y="19" width="5" height="8" fill="#6a472c"/>'),
  barrel: sw('#2e3440', '<rect x="10" y="8" width="14" height="20" rx="3" fill="#8a5f36"/><path d="M10 13h14M10 23h14" stroke="#3d3a36" stroke-width="2"/>'),
  sign: sw('#2e3440', '<rect x="16" y="8" width="2.5" height="21" fill="#6a4a2a"/><path d="M10 9h15l3 3-3 3H10z" fill="#b48a58"/><path d="M8 17h13v4H8z" fill="#a27a4c"/>'),
  pot: sw('#2e3440', '<path d="M8 28l9-20 9 20" stroke="#3a3a3a" stroke-width="1.6" fill="none"/><path d="M11 17h12l-1 7H12z" fill="#4a4f55"/>'),
  oak: sw('#2e3440', '<rect x="15" y="19" width="4" height="10" fill="#5c3d26"/><circle cx="17" cy="14" r="9" fill="#5a973e"/>'),
  pine: sw('#2e3440', '<rect x="15.5" y="24" width="3" height="6" fill="#5c3d26"/><path d="M17 4l8 13H9z" fill="#3b7646"/><path d="M17 10l9 15H8z" fill="#2d5c39"/>'),
  bush: sw('#2e3440', '<circle cx="12" cy="21" r="7" fill="#4a8a3a"/><circle cx="22" cy="19" r="8" fill="#3d7633"/>'),
  rock: sw('#2e3440', '<path d="M6 26l5-10 8-3 9 7 1 6z" fill="#8d8f88"/><path d="M11 16l8-3 2 6-9 3z" fill="#a3a59d"/>'),
  stump: sw('#2e3440', '<rect x="10" y="15" width="14" height="13" fill="#6a472c"/><ellipse cx="17" cy="15" rx="7" ry="3" fill="#c49a68"/>'),
  log: sw('#2e3440', '<rect x="5" y="15" width="22" height="9" rx="2" fill="#6a472c"/><ellipse cx="27" cy="19.5" rx="3" ry="4.5" fill="#c49a68"/>'),
  dock: sw('#3d8db0', '<rect x="11" y="3" width="12" height="28" fill="#8a6440"/><path d="M11 8h12M11 13h12M11 18h12M11 23h12" stroke="#6a4a2c" stroke-width="1.4"/>'),
  boat: sw('#3d8db0', '<path d="M17 4c5 4 6 11 6 16v8H11v-8c0-5 1-12 6-16z" fill="#b8903e"/><rect x="12" y="17" width="10" height="2.5" fill="#6a4a2c"/>'),
  waterrock: sw('#3d8db0', '<path d="M7 24l5-9 8-2 8 7v4z" fill="#7d8079"/>'),
  tent: sw('#2e3440', '<path d="M4 27 17 7l13 20z" fill="#d9773b"/><path d="M17 27l-4-7h8z" fill="#3a2618"/>'),
  chair: sw('#2e3440', '<rect x="9" y="17" width="16" height="3" fill="#2e6e8e"/><rect x="10" y="7" width="14" height="10" fill="#2e6e8e"/><path d="M10 20l-2 8M24 20l2 8" stroke="#ddd" stroke-width="1.6"/>'),
  campfire: sw('#2e3440', '<path d="M17 6c4 6 7 9 7 13a7 7 0 0 1-14 0c0-4 3-7 7-13z" fill="#ffb347"/><path d="M17 14c2 3 3 4 3 6a3 3 0 0 1-6 0c0-2 1-3 3-6z" fill="#fff0a0"/><path d="M7 28h20" stroke="#5a3a22" stroke-width="3"/>'),
  lantern: sw('#2e3440', '<rect x="12" y="10" width="10" height="15" rx="2" fill="#ffe08a"/><path d="M12 10h10M12 25h10M17 5v5" stroke="#555" stroke-width="2"/>'),
  cooler: sw('#2e3440', '<rect x="7" y="13" width="20" height="13" rx="2" fill="#3b7cc2"/><rect x="6" y="10" width="22" height="4" rx="1.5" fill="#f1f1ec"/>'),
  rodstand: sw('#2e3440', '<path d="M8 29 26 5" stroke="#ddd" stroke-width="2"/><path d="M12 29l5-10 5 10" stroke="#8a6440" stroke-width="2.2" fill="none"/>'),
  raspberry: sw('#2e3440', '<circle cx="17" cy="18" r="11" fill="#3c7a33"/><circle cx="11" cy="14" r="2.4" fill="#d8344a"/><circle cx="21" cy="12" r="2.4" fill="#d8344a"/><circle cx="23" cy="21" r="2.4" fill="#d8344a"/><circle cx="14" cy="23" r="2.4" fill="#d8344a"/>'),
  blueberry: sw('#2e3440', '<ellipse cx="17" cy="21" rx="12" ry="8" fill="#4a7d3a"/><circle cx="11" cy="19" r="2.4" fill="#3b4fb0"/><circle cx="18" cy="16" r="2.4" fill="#3b4fb0"/><circle cx="23" cy="22" r="2.4" fill="#6d7fd6"/><circle cx="15" cy="25" r="2.4" fill="#3b4fb0"/>'),
  lavender: sw('#2e3440', '<path d="M10 30l3-18M17 30V8M24 30l-3-18" stroke="#6f8f5a" stroke-width="2"/><rect x="11" y="7" width="4" height="8" rx="2" fill="#9a6fd8"/><rect x="15" y="4" width="4" height="8" rx="2" fill="#b892ee"/><rect x="19" y="7" width="4" height="8" rx="2" fill="#9a6fd8"/>'),
  fern: sw('#2e3440', '<path d="M17 29C10 22 6 16 5 9M17 29C24 22 28 16 29 9M17 29V6" stroke="#5aa848" stroke-width="4" stroke-linecap="round" fill="none"/>'),
  mushrooms: sw('#2e3440', '<rect x="14" y="17" width="6" height="11" fill="#f1ead8"/><path d="M6 19a11 9 0 0 1 22 0z" fill="#d8382c"/><circle cx="12" cy="14" r="1.8" fill="#fff"/><circle cx="20" cy="12" r="1.8" fill="#fff"/><circle cx="24" cy="17" r="1.4" fill="#fff"/>'),
  sunflower: sw('#2e3440', '<path d="M17 30V16" stroke="#4f8a36" stroke-width="2.4"/><circle cx="17" cy="12" r="8" fill="#f5c21b"/><circle cx="17" cy="12" r="4" fill="#5a3a1a"/>'),
  woodpile: sw('#2e3440', '<circle cx="11" cy="24" r="4.5" fill="#c49a68"/><circle cx="21" cy="24" r="4.5" fill="#c49a68"/><circle cx="16" cy="16" r="4.5" fill="#c49a68"/>')
};
const PLANTS = ['raspberry', 'blueberry', 'lavender', 'fern', 'mushrooms', 'sunflower'];
const TOOL_OBJS = { ground: ['oak', 'pine', 'bush', 'rock', 'stump', 'log', ...PLANTS], water: ['dock', 'boat', 'waterrock'], camp: ['tent', 'chair', 'campfire', 'lantern', 'cooler', 'rodstand', 'woodpile', 'bucket', 'tackle', 'crate', 'net', 'bench', 'barrel', 'sign', 'pot'] };
const TOOL_PAINT = { ground: ['meadow', 'lawn', 'bees', 'path', 'gravel', 'thicket', 'forest', 'pines'], water: ['water', 'land', 'sand', 'reeds', 'lilies', 'cleardeco'] };
const isPaint = b => !!PAINT[b];
const isObj = b => !!OBJECTS[b];

const LIGHT_SW = {
  morning: 'linear-gradient(180deg,#f7d2b6,#e7b49d 60%,#7d8c63)', noon: 'linear-gradient(180deg,#8fc8ee,#cfe9f7 60%,#6aa04a)',
  sunset: 'linear-gradient(180deg,#f7b26b,#e7745a 55%,#4b3c55)', night: 'linear-gradient(180deg,#0b1230,#1d2c5c 60%,#0f1b14)',
  overcast: 'linear-gradient(180deg,#b9c2c7,#9aa4a9 60%,#55644a)', rain: 'repeating-linear-gradient(105deg,rgba(255,255,255,.18) 0 1px,transparent 1px 7px),linear-gradient(180deg,#76828b,#5b666e 60%,#34402f)'
};

/* ------------------------------------------------------------------ */
/* Panel-Aufbau                                                        */
/* ------------------------------------------------------------------ */
const panel = $('panel');
function tile(key, name, icon, on) { return `<button class="tile" data-b="${key}" aria-pressed="${on}"><i>${icon}</i>${name}</button>`; }
function brushRows() {
  return `<div class="row"><label for="bsize">Pinselgröße</label><input type="range" id="bsize" min="1" max="12" step="1" value="${S.size}"><output id="bsizeO">${S.size}</output></div>
    <div class="chk"><span>Natürliche Kanten<br><small style="color:var(--mute)">Ränder werden unregelmäßig</small></span><label class="sw"><input type="checkbox" id="soft" ${S.soft ? 'checked' : ''}><span></span></label></div>`;
}
function renderPanel() {
  const t = S.tool, b = S.brush[t];
  let h = '';
  if (t === 'ground') {
    h = `<h2>Untergrund</h2><p class="lead">Mal Rasen, Wiese, Wege und Wald. Wald und Gestrüpp begrenzen den Spielbereich.</p>
      <h3>Magischer Pinsel</h3><div class="grid">${TOOL_PAINT.ground.map(k => tile(k, PAINT[k].name, PAINT[k].icon, b === k)).join('')}</div>${brushRows()}
      <h3>Bunte Pflanzen</h3><div class="grid">${PLANTS.map(k => tile(k, OBJECTS[k].name, OBJ_ICON[k], b === k)).join('')}</div>
      <h3>Bäume & Steine</h3><div class="grid">${TOOL_OBJS.ground.filter(k => !PLANTS.includes(k)).map(k => tile(k, OBJECTS[k].name, OBJ_ICON[k], b === k)).join('')}</div>
      ${OBJECTS[b]?.natural ? `<h3>Platzieren</h3><div class="btns"><button class="btn ${S.scatter ? '' : 'on'}" data-scatter="0">Einzeln</button><button class="btn ${S.scatter ? 'on' : ''}" data-scatter="1">Verstreuen</button></div>
        ${S.scatter ? `<div class="row"><label for="bsize">Pinselgröße</label><input type="range" id="bsize" min="1" max="12" step="1" value="${S.size}"><output id="bsizeO">${S.size}</output></div><div class="row"><label for="sdens">Dichte</label><input type="range" id="sdens" min="10" max="100" step="10" value="${Math.round(S.scatterDens * 100)}"><output id="sdensO">${Math.round(S.scatterDens * 100)} %</output></div><p class="note">Mit gedrückter Maustaste über die Fläche ziehen. Drehung und Größe werden zufällig gewählt.</p>` : ''}` : ''}`;
  } else if (t === 'water') {
    h = `<h2>Wasser</h2><p class="lead">Mal ein Gewässer, die Tiefe und das Ufer entstehen automatisch. Danach Schilf, Seerosen und einen Steg setzen.</p>
      <h3>Magischer Pinsel</h3><div class="grid">${TOOL_PAINT.water.map(k => tile(k, PAINT[k].name, PAINT[k].icon, b === k)).join('')}</div>${brushRows()}
      <h3>Objekte</h3><div class="grid">${TOOL_OBJS.water.map(k => tile(k, OBJECTS[k].name, OBJ_ICON[k], b === k)).join('')}</div>
      <div class="row ${b === 'dock' ? '' : 'hidden'}" id="dockRow"><label for="dlen">Steglänge</label><input type="range" id="dlen" min="2" max="12" step="1" value="${S.dockLen}"><output id="dlenO">${S.dockLen} m</output></div>
      <h3>Gewässertyp</h3><div class="row"><select class="sel" id="wtype">${WATER_TYPES.map(w => `<option value="${w.key}" ${map.waterType === w.key ? 'selected' : ''} ${w.key === 'sea' ? 'disabled' : ''}>${w.name}</option>`).join('')}</select></div>
      ${map.waterType === 'river' ? flowRows() : ''}
      <p class="note">Der Typ bestimmt, welche Fische hier beißen.${map.waterType === 'river' ? ' Beim Fluss legst du zusätzlich fest, wohin und wie schnell das Wasser fließt.' : ''} Das Meer kommt in einer späteren Version.</p>`;
  } else if (t === 'camp') {
    const hasTent = map.objects.some(o => o.t === 'tent');
    h = `<h2>Camp</h2><p class="lead">Das Zelt ist dein Home Point. Dort startet der Spieler und öffnet Inventar, Kühlbox und Upgrades.</p>
      <h3>Objekte</h3><div class="grid">${TOOL_OBJS.camp.map(k => tile(k, OBJECTS[k].name, OBJ_ICON[k], b === k)).join('')}</div>
      <p class="note">${hasTent ? '<b>Zelt gesetzt.</b> Ein neues Zelt ersetzt das alte, es gibt nur einen Home Point.' : '<b>Noch kein Zelt.</b> Ohne Zelt startet der Testlauf in der Kartenmitte.'}</p>`;
  } else if (t === 'select') {
    const o = S.selected;
    h = `<h2>Auswahl</h2><p class="lead">Objekt anklicken, dann ziehen zum Verschieben. Mit dem Radierer löschst du alle Objekte unter dem Pinsel.</p>
      <div class="btns"><button class="btn ${b === 'pick' ? 'on' : ''}" data-b="pick">Auswählen</button><button class="btn ${b === 'erase' ? 'on' : ''}" data-b="erase">Radierer</button></div>
      ${b === 'erase' ? `<div class="row"><label for="bsize">Pinselgröße</label><input type="range" id="bsize" min="1" max="12" step="1" value="${S.size}"><output id="bsizeO">${S.size}</output></div>` : ''}
      ${o ? `<h3>${OBJECTS[o.t].name}</h3>
        <div class="btns"><button class="btn" data-act="rotL">↺ Drehen</button><button class="btn" data-act="rotR">↻ Drehen</button>
        ${o.t === 'dock' ? '<button class="btn" data-act="lenM">Kürzer</button><button class="btn" data-act="lenP">Länger</button>' : '<button class="btn" data-act="scM">Kleiner</button><button class="btn" data-act="scP">Größer</button>'}
        <button class="btn danger" data-act="del">Löschen</button></div>` : (b === 'pick' ? '<p class="note">Noch nichts ausgewählt.</p>' : '')}`;
  } else if (t === 'light') {
    h = `<h2>Licht</h2><p class="lead">Die Stimmung der Map. Nachts leuchten Lagerfeuer und Laternen, abends tanzen Glühwürmchen.</p>
      <div class="lights">${Object.entries(LIGHTS).map(([k, L]) => `<button data-light="${k}" aria-pressed="${map.light === k}"><i style="background:${LIGHT_SW[k]}"></i><span>${L.name}</span></button>`).join('')}</div>`;
  } else if (t === 'camera') {
    const c = map.camera, lk = map.look;
    h = `<h2>Kamera</h2><p class="lead">Stell ein, wie das Spiel die Map zeigt. Die Kamera folgt dem Spieler mit diesem Winkel.</p>
      <h3>Voreinstellungen</h3><div class="cams">${CAM_PRESETS.map((p, i) => `<button data-cam="${i}">${p[0]}</button>`).join('')}</div>
      <h3>Feineinstellung</h3>
      <div class="row"><label for="cyaw">Drehung</label><input type="range" id="cyaw" min="0" max="359" value="${c.yaw}"><output id="cyawO">${c.yaw}°</output></div>
      <div class="row"><label for="cpitch">Neigung</label><input type="range" id="cpitch" min="8" max="88" value="${c.pitch}"><output id="cpitchO">${c.pitch}°</output></div>
      <div class="row"><label for="cdist">Abstand</label><input type="range" id="cdist" min="4" max="80" value="${c.dist}"><output id="cdistO">${c.dist} m</output></div>
      <div class="row"><label for="cfov">Sichtfeld</label><input type="range" id="cfov" min="10" max="70" value="${c.fov}"><output id="cfovO">${c.fov}°</output></div>
      <div class="btns" style="margin-top:6px"><button class="btn ${S.preview ? 'on' : ''}" data-act="preview">${S.preview ? 'Vorschau beenden' : 'Vorschau'}</button><button class="btn" data-act="takeView">Aus Editor-Ansicht übernehmen</button></div>
      <p class="note">Wie pixelig das Spiel aussieht, stellst du unter <b>Look</b> ein.</p>`;
  } else if (t === 'look') {
    const L = look, g = L.grade;
    const fine = (id, label, min, max, step, val, out) => `<div class="row"><label for="${id}">${label}</label><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}"><output id="${id}O">${out}</output></div>`;
    h = `<h2>Look</h2><p class="lead">Wie pixelig oder detailliert das Spiel aussieht. Gilt für das ganze Spiel, nicht nur für diese Map.</p>
      <div class="grade"><div class="gtop"><span>Pixel-Grad</span><b id="gradeO">${g == null ? 'Eigene Einstellung' : LOOK_NAMES[g]}</b></div>
      <input type="range" id="lgrade" min="0" max="10" step="1" value="${g == null ? 4 : g}" aria-label="Pixel-Grad">
      <div class="gends"><span>Detailliert</span><span>Sehr pixelig</span></div></div>
      <div class="chips">${[[0, 'Scharf'], [2, 'Detailliert'], [4, 'Ausgewogen'], [7, 'Retro'], [10, '8-Bit']].map(([v, n]) => `<button data-grade="${v}" aria-pressed="${g === v}">${n}</button>`).join('')}</div>
      <h3>Feinjustierung</h3>
      ${fine('ltile', 'Kachelgröße', 1, 5, 1, L.tile || 3, TILE_NAMES[L.tile || 3])}
      <p class="note" style="margin:0 0 8px">Die Kachelgröße bestimmt die Quadrate, aus denen Wiese, Wege und Ufer bestehen. Links grob, rechts fein und detailliert.</p>
      ${fine('lpix', 'Pixelgröße', 1, 8, 1, L.pixel, L.pixel)}
      ${fine('lcol', 'Farbstufen', 0, 64, 2, L.colors, L.colors ? L.colors : 'alle')}
      ${fine('lband', 'Lichtstufen', 2, 16, 1, L.bands, L.bands >= 16 ? 'weich' : L.bands)}
      ${fine('lout', 'Konturen', 0, 100, 5, Math.round(L.outline * 100), Math.round(L.outline * 100) + ' %')}
      ${fine('ldeco', 'Gras & Blumen', 30, 150, 10, Math.round(L.deco * 100), Math.round(L.deco * 100) + ' %')}
      <p class="note"><b>Tipp:</b> Für den echten Eindruck die Vorschau unter Kamera oder den Testlauf nutzen. Der Look wird mit jeder exportierten Map mitgespeichert, so kommt er ins Spiel. Weniger Gras und Blumen hilft auf schwachen Handys.</p>`;
  }
  panel.innerHTML = h;
  document.querySelectorAll('#rail button').forEach(x => x.setAttribute('aria-pressed', x.dataset.tool === t));
  updateHints(); updateGhost();
}

/* Strömung (nur Fluss): Richtung 0° = Norden (nach hinten), 90° = Osten, gespeichert als map.flow { x, z } in m/s */
const COMPASS = ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'];
const compass = d => COMPASS[Math.round(d / 45) % 8];
const fmtSpeed = v => v.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' m/s';
function flowState() {
  const f = map.flow || { x: 0, z: 0 }, v = Math.hypot(f.x, f.z);
  if (v > 1e-4) S.flowDir = Math.round(((Math.atan2(f.x, -f.z) * 180 / Math.PI) + 360) % 360) % 360;
  return { dir: S.flowDir ?? 90, speed: Math.round(v * 20) / 20 };
}
function setFlow(dir, speed) {
  S.flowDir = dir; const a = dir * Math.PI / 180;
  map.flow = { x: +(Math.sin(a) * speed).toFixed(3), z: +(-Math.cos(a) * speed).toFixed(3) };
}
const flowArrow = d => `<svg viewBox="0 0 24 24" width="16" height="16" style="transform:rotate(${d}deg)" aria-hidden="true"><path d="M12 3l6 8h-4v10h-4V11H6z" fill="currentColor"/></svg>`;
function flowRows() {
  const f = flowState();
  return `<h3 style="display:flex;align-items:center;gap:6px">Strömung <span id="fdirA" style="color:var(--acc2);display:flex" title="Fließrichtung (oben = Norden)">${flowArrow(f.dir)}</span></h3>
    <div class="row"><label for="fdir">Richtung</label><input type="range" id="fdir" min="0" max="359" step="1" value="${f.dir}"><output id="fdirO" style="width:62px;white-space:nowrap">${f.dir}° ${compass(f.dir)}</output></div>
    <div class="row"><label for="fspd">Tempo</label><input type="range" id="fspd" min="0" max="1.5" step="0.05" value="${f.speed}"><output id="fspdO" style="width:62px;white-space:nowrap">${fmtSpeed(f.speed)}</output></div>`;
}

panel.addEventListener('click', e => {
  const sc = e.target.closest('[data-scatter]');
  if (sc) { S.scatter = sc.dataset.scatter === '1'; renderPanel(); return; }
  const tb = e.target.closest('[data-b]');
  if (tb) { S.brush[S.tool] = tb.dataset.b; S.ghostRot = 0; S.ghostScale = 1; if (OBJECTS[tb.dataset.b]?.natural) randomizeGhost(); renderPanel(); return; }
  const lb = e.target.closest('[data-light]');
  if (lb) { pushUndo(); world.applyLight(lb.dataset.light); world._fliesPlaced = false; changed(); renderPanel(); return; }
  const gb = e.target.closest('[data-grade]');
  if (gb) { setLook(lookFromGrade(+gb.dataset.grade, look.deco, look.tile)); renderPanel(); return; }
  const cb = e.target.closest('[data-cam]');
  if (cb) { map.camera = { ...CAM_PRESETS[+cb.dataset.cam][1] }; changed(); renderPanel(); if (!S.preview) setPreview(true); return; }
  const ab = e.target.closest('[data-act]');
  if (ab) {
    const a = ab.dataset.act;
    if (a === 'preview') { setPreview(!S.preview); renderPanel(); }
    else if (a === 'takeView') { takeViewFromEditor(); renderPanel(); toast('Ansicht als Spielkamera übernommen'); }
    else selAction(a);
  }
});
panel.addEventListener('input', e => {
  const id = e.target.id, v = +e.target.value;
  if (id === 'bsize') { S.size = v; $('bsizeO').textContent = v; }
  if (id === 'soft') S.soft = e.target.checked;
  if (id === 'sdens') { S.scatterDens = v / 100; $('sdensO').textContent = v + ' %'; }
  if (id === 'dlen') { S.dockLen = v; $('dlenO').textContent = v + ' m'; updateGhost(); }
  if (id === 'wtype') {
    map.waterType = e.target.value;
    if (map.waterType === 'river' && !(Math.hypot(map.flow?.x || 0, map.flow?.z || 0) > 1e-4)) setFlow(flowState().dir, 0.6); // Startwert: 0,6 m/s
    changed(); renderPanel();
  }
  if (id === 'fdir' || id === 'fspd') {
    const dir = +$('fdir').value, sp = +$('fspd').value; setFlow(dir, sp);
    $('fdirO').textContent = dir + '° ' + compass(dir); $('fdirA').innerHTML = flowArrow(dir); $('fspdO').textContent = fmtSpeed(sp); changedSoft();
  }
  const cam = { cyaw: 'yaw', cpitch: 'pitch', cdist: 'dist', cfov: 'fov' }[id];
  if (cam) { map.camera[cam] = v; $(id + 'O').textContent = v + (cam === 'dist' ? ' m' : '°'); changedSoft(); }
  if (id === 'lgrade') { setLook(lookFromGrade(v, look.deco, look.tile)); syncLookPanel(); }
  if (id === 'ltile') { setLook({ ...look, tile: v }); $('ltileO').textContent = TILE_NAMES[v]; }
  const fk = { lpix: 'pixel', lcol: 'colors', lband: 'bands', lout: 'outline', ldeco: 'deco' }[id];
  if (fk) { const nl = { ...look, grade: null }; nl[fk] = fk === 'outline' || fk === 'deco' ? v / 100 : v; setLook(nl); syncLookPanel(); }
});
$('rail').addEventListener('click', e => { const b = e.target.closest('[data-tool]'); if (b) setTool(b.dataset.tool); });
function setTool(t) { if (S.preview && t !== 'camera' && t !== 'look') setPreview(false); S.tool = t; if (t !== 'select') select(null); renderPanel(); }

function updateHints() {
  const b = S.brush[S.tool]; let h = '';
  if (S.preview) h = '<b>Vorschau der Spielkamera</b> · Regler im Panel ändern · <kbd>Esc</kbd> beenden';
  else if (S.tool === 'light') h = '<b>Licht wählen</b> · <kbd>Rechte Maus</kbd> drehen · <kbd>Mausrad</kbd> zoomen';
  else if (S.tool === 'camera') h = '<b>Spielkamera einstellen</b> · Vorschau zeigt den Blick im Spiel';
  else if (S.tool === 'look') h = '<b>Look einstellen</b> · Regler ziehen, bis es dir gefällt · <kbd>Rechte Maus</kbd> drehen · <kbd>Mausrad</kbd> zoomen';
  else if (S.tool === 'select') h = b === 'erase' ? '<b>Radierer</b> · Linke Maus löscht Objekte · <kbd>[</kbd> <kbd>]</kbd> Größe' : '<b>Klicken</b> auswählen · ziehen verschieben · <kbd>Q</kbd>/<kbd>E</kbd> drehen · <kbd>Entf</kbd> löschen';
  else if (isPaint(b)) h = `<b>${PAINT[b].name}</b> · Linke Maus malen · <kbd>[</kbd> <kbd>]</kbd> Pinselgröße · <kbd>Rechte Maus</kbd> drehen · <kbd>Mausrad</kbd> zoomen`;
  else if (isObj(b) && S.scatter && OBJECTS[b].natural) h = `<b>${OBJECTS[b].name} verstreuen</b> · Linke Maus ziehen · <kbd>[</kbd> <kbd>]</kbd> Pinselgröße`;
  else if (isObj(b)) h = `<b>${OBJECTS[b].name}</b> · Klicken platzieren · <kbd>Q</kbd>/<kbd>E</kbd> drehen` + (b === 'dock' ? ' · <kbd>+</kbd>/<kbd>−</kbd> Länge' : ' · <kbd>+</kbd>/<kbd>−</kbd> Größe');
  $('hints').innerHTML = h;
}
let toastT;
function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.remove('hidden'); t.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => { t.style.opacity = 0; setTimeout(() => t.classList.add('hidden'), 300); }, 1800); }

/* ------------------------------------------------------------------ */
/* Map laden, speichern, Undo                                          */
/* ------------------------------------------------------------------ */
const undoStack = [], redoStack = [];
function pushUndo() { undoStack.push(encodeMap(map)); if (undoStack.length > 60) undoStack.shift(); redoStack.length = 0; updUndo(); }
function updUndo() { $('undo').disabled = !undoStack.length; $('redo').disabled = !redoStack.length; }
function restore(str) { const keepTool = S.tool; loadMap(decodeMap(str), false); S.tool = keepTool; renderPanel(); }
$('undo').onclick = () => { if (!undoStack.length) return; redoStack.push(encodeMap(map)); restore(undoStack.pop()); updUndo(); save(); };
$('redo').onclick = () => { if (!redoStack.length) return; undoStack.push(encodeMap(map)); restore(redoStack.pop()); updUndo(); save(); };

let saveT;
function save() { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(STORE, encodeMap(map)); } catch (e) { } }, 400); }
function changed() { save(); }
function changedSoft() { save(); }

function applyLook() {
  pix.px = look.pixel; pix.outline = look.outline; pix.levels = look.colors; world.setBands(look.bands);
  if (map) world.setTile(look.tile || 3); else world.tile = look.tile || 3;
  if (map) world.setDecoDensity(look.deco); else world.decoDensity = look.deco;
  resize();
}
let lookSaveT;
function setLook(l) {
  look = l; applyLook();
  clearTimeout(lookSaveT); lookSaveT = setTimeout(() => { try { localStorage.setItem(LOOK_STORE, JSON.stringify(look)); } catch (e) { } }, 300);
}
function syncLookPanel() {
  const set = (id, val, out) => { const el = $(id); if (el) { el.value = val; $(id + 'O').textContent = out; } };
  set('lpix', look.pixel, look.pixel); set('lcol', look.colors, look.colors ? look.colors : 'alle');
  set('lband', look.bands, look.bands >= 16 ? 'weich' : look.bands); set('lout', Math.round(look.outline * 100), Math.round(look.outline * 100) + ' %');
  set('ldeco', Math.round(look.deco * 100), Math.round(look.deco * 100) + ' %');
  if ($('gradeO')) $('gradeO').textContent = look.grade == null ? 'Eigene Einstellung' : LOOK_NAMES[look.grade];
  if ($('lgrade') && look.grade != null) $('lgrade').value = look.grade;
  document.querySelectorAll('[data-grade]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.grade === look.grade));
}

function loadMap(m, frame = true) {
  map = m; select(null); world.decoDensity = look.deco; world.tile = look.tile || 3; world.setMap(map); world._fliesPlaced = false; applyLook();
  $('mapName').value = map.name; $('mapLevel').value = map.level;
  if (frame) frameCamera();
}
function frameCamera() {
  controls.target.set(map.w / 2, 0, map.h / 2);
  const d = Math.max(map.w, map.h) * 0.95;
  camera.position.set(map.w / 2 + d * 0.35, d * 0.75, map.h / 2 + d * 0.65);
  camera.fov = 40; camera.updateProjectionMatrix(); controls.update();
}

$('mapName').addEventListener('input', e => { map.name = e.target.value || 'Ohne Namen'; save(); });
$('mapLevel').innerHTML = [1, 2, 3, 4, 5, 6, 7, 8].map(n => `<option value="${n}">Level ${n}</option>`).join('');
$('mapLevel').addEventListener('change', e => { map.level = +e.target.value; save(); });

$('btnSave').onclick = () => {
  map.look = { ...look };
  const blob = new Blob([encodeMap(map)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = (map.name || 'map').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.json';
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); toast('Map exportiert');
};
// Öffnen: Spiel-Maps (maps/index.json) oder eine Datei vom PC
let gameMaps = null;
$('btnOpen').onclick = async () => {
  $('modalOpen').classList.remove('hidden');
  if (!gameMaps) try { gameMaps = await (await fetch('../maps/index.json', { cache: 'no-cache' })).json(); } catch (e) { gameMaps = []; }
  const WN = { pond: 'Teich', lake: 'See', river: 'Fluss', puddle: 'Tümpel' };
  $('openOpts').innerHTML = gameMaps.length ? gameMaps.map(m => `<button data-gm="${m.file}"><b>${m.name}</b><span>${WN[m.waterType] || ''}${m.level ? ` · im Spiel ab Level ${m.level}` : ''}${m.desc ? ' · ' + m.desc : ''}</span></button>`).join('')
    : '<p style="color:var(--mute)">Die Spiel-Maps konnten nicht geladen werden.</p>';
};
$('openOpts').onclick = async e => {
  const b = e.target.closest('[data-gm]'); if (!b) return;
  try { const m = decodeMap(await (await fetch('../maps/' + b.dataset.gm, { cache: 'no-cache' })).text()); pushUndo(); loadMap(m); save(); renderPanel(); $('modalOpen').classList.add('hidden'); toast('„' + m.name + '“ geladen'); }
  catch (err) { toast('Map konnte nicht geladen werden'); }
};
$('openFile').onclick = () => { $('modalOpen').classList.add('hidden'); $('file').click(); };
$('file').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try { const m = decodeMap(await f.text()); pushUndo(); loadMap(m); save(); renderPanel(); toast('„' + m.name + '“ geladen'); }
  catch (err) { toast('Das ist keine gültige Map-Datei'); }
  e.target.value = '';
};

/* Neue Map */
let newTpl = 'clearing', newSize = 48;
$('btnNew').onclick = () => $('modalNew').classList.remove('hidden');
$('tplOpts').onclick = e => { const b = e.target.closest('[data-tpl]'); if (!b) return; newTpl = b.dataset.tpl; $('tplOpts').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); $('sizeOpts').style.opacity = newTpl === 'starter' ? .4 : 1; };
$('sizeOpts').onclick = e => { const b = e.target.closest('[data-s]'); if (!b) return; newSize = +b.dataset.s; $('sizeOpts').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); };
$('createMap').onclick = () => {
  pushUndo(); let m;
  if (newTpl === 'starter') m = createStarterMap();
  else {
    m = createMap(newSize, newSize); m.name = newTpl === 'clearing' ? 'Waldlichtung' : 'Neue Map';
    if (newTpl === 'clearing') for (let z = 0; z < m.h; z++) for (let x = 0; x < m.w; x++) {
      const dx = (x + 0.5 - m.w / 2) / (m.w / 2), dz = (z + 0.5 - m.h / 2) / (m.h / 2), r = Math.sqrt(dx * dx + dz * dz) + (vnoise(x * 0.2, z * 0.2, m.seed) - 0.5) * 0.18;
      m.ground[z * m.w + x] = r > 0.78 ? (vnoise(x * 0.1, z * 0.1, m.seed + 3) > 0.5 ? G.PINES : G.FOREST) : r > 0.66 ? G.THICKET : r > 0.5 ? G.MEADOW : G.LAWN;
    }
  }
  loadMap(m); save(); $('modalNew').classList.add('hidden'); renderPanel(); toast('Neue Map erstellt');
};
document.querySelectorAll('.modal').forEach(md => md.addEventListener('click', e => { if (e.target === md || e.target.closest('[data-close]')) md.classList.add('hidden'); }));
$('btnHelp').onclick = () => $('modalHelp').classList.remove('hidden');

/* ------------------------------------------------------------------ */
/* Zeiger, Raycast, Malen                                              */
/* ------------------------------------------------------------------ */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -WATER_Y), tmp = new THREE.Vector3();
let hit = null, painting = false, lastCell = null, strokeSeed = 1, dirty = false, lastRebuild = 0, dragging = null;

function pick(e) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hs = ray.intersectObject(world.terrainPick, false);
  let p = hs.length ? hs[0].point.clone() : null;
  if (!p || p.y < WATER_Y) { if (ray.ray.intersectPlane(plane, tmp)) p = tmp.clone(); }
  return p;
}

const cursor = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 40), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, depthTest: false }));
cursor.rotation.x = -Math.PI / 2; cursor.renderOrder = 10; cursor.visible = false; scene.add(cursor);
const ghostMat = new THREE.MeshToonMaterial({ vertexColors: true, transparent: true, opacity: 0.62, gradientMap: world.grad, depthWrite: false });
let ghost = null;
const selBox = new THREE.BoxHelper(undefined, '#ffd166'); selBox.visible = false; scene.add(selBox);

function brushRadius() { return S.size * 0.5 + 0.25; }
function randomizeGhost() { S.ghostRot = Math.random() * Math.PI * 2; S.ghostScale = 0.85 + Math.random() * 0.35; }

function updateGhost() {
  if (ghost) { scene.remove(ghost); ghost = null; }
  const b = S.brush[S.tool];
  if (!isObj(b) || S.testing || S.preview || !(S.tool in TOOL_OBJS)) return;
  ghost = world.makeProp({ t: b, x: 0, z: 0, r: S.ghostRot, s: S.ghostScale, len: S.dockLen }, ghostMat);
  ghost.visible = false; scene.add(ghost);
}
function objValid(t, x, z) {
  if (x < 0 || z < 0 || x >= map.w || z >= map.h) return false;
  const wet = world.waterAt(Math.floor(x), Math.floor(z)), info = OBJECTS[t];
  if (info.onWater === 'any') return true;
  if (info.onWater) return wet;
  if (wet) return false;
  return true;
}

function paintAt(p) {
  const b = S.brush[S.tool], R = brushRadius(), cx = p.x, cz = p.z;
  const x0 = Math.max(0, Math.floor(cx - R)), x1 = Math.min(map.w - 1, Math.floor(cx + R)), z0 = Math.max(0, Math.floor(cz - R)), z1 = Math.min(map.h - 1, Math.floor(cz + R));
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
    const d = Math.hypot(x + 0.5 - cx, z + 0.5 - cz);
    if (d > R) continue;
    if (S.soft && S.size > 1 && d > R * 0.55) { const k = 1 - (d - R * 0.55) / (R * 0.45); if (vnoise(x * 0.45, z * 0.45, strokeSeed) > k * 0.9 + 0.05) continue; }
    paintCell(x, z, b);
  }
  dirty = true;
}
function nearLand(x, z, r) { for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) { const nx = x + dx, nz = z + dz; if (nx < 0 || nz < 0 || nx >= map.w || nz >= map.h || !map.water[nz * map.w + nx]) return true; } return false; }
function paintCell(x, z, b) {
  const i = z * map.w + x;
  switch (b) {
    case 'lawn': case 'meadow': case 'path': case 'thicket': case 'forest': case 'pines': case 'bees': case 'gravel':
      if (map.water[i]) return; map.ground[i] = G[{ lawn: 'LAWN', meadow: 'MEADOW', path: 'PATH', thicket: 'THICKET', forest: 'FOREST', pines: 'PINES', bees: 'BEES', gravel: 'GRAVEL' }[b]];
      if (b === 'path' || b === 'gravel') map.deco[i] &= ~DECO.REEDS; break;
    case 'water': map.water[i] = 1; if (map.ground[i] !== G.LAWN && map.ground[i] !== G.SAND && map.ground[i] !== G.MEADOW) map.ground[i] = G.LAWN; break;
    case 'land': map.water[i] = 0; map.deco[i] &= ~DECO.LILIES; break;
    case 'sand': map.ground[i] = G.SAND; map.deco[i] &= ~DECO.REEDS; break;
    case 'reeds': if (map.water[i] ? nearLand(x, z, 2) : world.nearWaterCell(x, z)) map.deco[i] |= DECO.REEDS; break;
    case 'lilies': if (map.water[i]) map.deco[i] |= DECO.LILIES; break;
    case 'cleardeco': map.deco[i] = 0; break;
  }
}
function eraseObjectsAt(p) {
  const R = brushRadius(), n = map.objects.length;
  map.objects = map.objects.filter(o => Math.hypot(o.x - p.x, o.z - p.z) > R);
  if (map.objects.length !== n) { world.rebuildProps(); }
}

let rebuildCost = 20;
function rebuildWorld(final) {
  const t0 = performance.now();
  world.rebuildTerrain(); world.rebuildDeco();
  for (const g of world.propGroup.children) world.placeProp(g, g.userData.prop);
  if (final) { world._fliesPlaced = false; world._beesPlaced = false; }
  lastRebuild = performance.now(); rebuildCost = lastRebuild - t0; dirty = false;
}

canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerdown', e => {
  if (e.button !== 0 || S.testing || S.preview) return;
  const p = pick(e); if (!p) return;
  const b = S.brush[S.tool];
  if (S.tool === 'select') {
    if (b === 'erase') { pushUndo(); painting = true; eraseObjectsAt(p); canvas.setPointerCapture(e.pointerId); return; }
    const o = pickObject(e);
    select(o); if (o) { pushUndo(); dragging = { dx: o.x - p.x, dz: o.z - p.z, moved: false }; canvas.setPointerCapture(e.pointerId); }
    renderPanel(); return;
  }
  if (!(S.tool in TOOL_OBJS)) return;
  if (isPaint(b)) { pushUndo(); painting = true; strokeSeed = (Math.random() * 1e6) | 0; lastCell = p; paintAt(p); canvas.setPointerCapture(e.pointerId); }
  else if (isObj(b) && S.scatter && OBJECTS[b].natural) { pushUndo(); scattering = { last: p }; scatterAt(b, p); canvas.setPointerCapture(e.pointerId); }
  else if (isObj(b)) placeObject(b, p);
});
let scattering = null;
function scatterAt(t, p) {
  const R = brushRadius(), n = Math.max(1, Math.round(R * R * Math.PI * 0.35 * S.scatterDens));
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * R, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
    if (!objValid(t, x, z)) continue;
    const s = 0.75 + Math.random() * 0.5, minD = 0.55 * s + (t === 'sunflower' || t === 'mushrooms' ? 0 : 0.25);
    if (map.objects.some(o => (o.x - x) ** 2 + (o.z - z) ** 2 < minD * minD)) continue;
    const o = { t, x, z, r: Math.random() * 6.283, s }; map.objects.push(o); world.propGroup.add(world.makeProp(o));
  }
}
canvas.addEventListener('pointermove', e => {
  if (S.testing) return;
  hit = pick(e);
  if (scattering && hit) { if (Math.hypot(hit.x - scattering.last.x, hit.z - scattering.last.z) > brushRadius() * 0.9) { scatterAt(S.brush[S.tool], hit); scattering.last = hit; } }
  if (painting && hit) {
    if (S.tool === 'select') { eraseObjectsAt(hit); return; }
    const d = Math.hypot(hit.x - lastCell.x, hit.z - lastCell.z), step = Math.max(0.4, brushRadius() * 0.5);
    for (let s = step; s < d; s += step) { const t = s / d; paintAt({ x: lastCell.x + (hit.x - lastCell.x) * t, z: lastCell.z + (hit.z - lastCell.z) * t }); }
    paintAt(hit); lastCell = hit;
  }
  if (dragging && hit && S.selected) {
    const o = S.selected; o.x = Math.min(map.w - 0.2, Math.max(0.2, hit.x + dragging.dx)); o.z = Math.min(map.h - 0.2, Math.max(0.2, hit.z + dragging.dz)); dragging.moved = true;
    const g = world.propGroup.children.find(c => c.userData.prop === o); if (g) { world.placeProp(g, o); selBox.setFromObject(g); }
  }
});
const endStroke = () => {
  if (scattering) { scattering = null; save(); }
  if (painting) { painting = false; if (S.tool !== 'select') rebuildWorld(true); save(); }
  if (dragging) { if (!dragging.moved) undoStack.pop(), updUndo(); dragging = null; save(); }
};
canvas.addEventListener('pointerup', endStroke);
canvas.addEventListener('pointercancel', endStroke);
canvas.addEventListener('pointerleave', () => { hit = null; });

function placeObject(t, p) {
  if (!objValid(t, p.x, p.z)) { toast(OBJECTS[t].onWater ? 'Das gehört aufs Wasser' : 'Hier ist Wasser – bitte an Land setzen'); return; }
  pushUndo();
  if (OBJECTS[t].unique) map.objects = map.objects.filter(o => o.t !== t);
  const o = { t, x: p.x, z: p.z, r: S.ghostRot, s: S.ghostScale };
  if (t === 'dock') o.len = S.dockLen;
  map.objects.push(o); world.rebuildProps(); save();
  if (OBJECTS[t].natural) { randomizeGhost(); updateGhost(); }
  if (t === 'tent') renderPanel();
}

function pickObject(e) {
  const hs = ray.intersectObjects(world.propGroup.children, true);
  for (const h of hs) { let o = h.object; while (o && !o.userData.prop) o = o.parent; if (o) return o.userData.prop; }
  return null;
}
function select(o) {
  S.selected = o;
  const g = o && world.propGroup.children.find(c => c.userData.prop === o);
  if (g) { selBox.setFromObject(g); selBox.visible = true; } else selBox.visible = false;
}
function selAction(a) {
  const o = S.selected; if (!o) return;
  pushUndo();
  if (a === 'del') { map.objects = map.objects.filter(x => x !== o); select(null); world.rebuildProps(); save(); renderPanel(); return; }
  if (a === 'rotL') o.r = (o.r || 0) + Math.PI / 12;
  if (a === 'rotR') o.r = (o.r || 0) - Math.PI / 12;
  if (a === 'scP') o.s = Math.min(2.5, (o.s || 1) * 1.1);
  if (a === 'scM') o.s = Math.max(0.4, (o.s || 1) / 1.1);
  if (a === 'lenP') o.len = Math.min(12, (o.len || 4) + 1);
  if (a === 'lenM') o.len = Math.max(2, (o.len || 4) - 1);
  if (a === 'lenP' || a === 'lenM') world.rebuildProps();
  else { const g = world.propGroup.children.find(c => c.userData.prop === o); if (g) world.placeProp(g, o); }
  select(o); save();
}

/* ------------------------------------------------------------------ */
/* Tastatur                                                            */
/* ------------------------------------------------------------------ */
const keys = {};
addEventListener('keydown', e => {
  if (e.target.matches('input,select')) return;
  const k = e.key.toLowerCase(); keys[k] = true;
  if (S.testing) { if (k === 'escape') stopTest(); return; }
  if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); (e.shiftKey ? $('redo') : $('undo')).click(); return; }
  if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); $('redo').click(); return; }
  if (e.ctrlKey || e.metaKey) return;
  if (k === 'escape') { if (S.preview) { setPreview(false); renderPanel(); } else { select(null); renderPanel(); } document.querySelectorAll('.modal').forEach(m => m.classList.add('hidden')); }
  if ('1234567'.includes(k) && k.length === 1) setTool(['ground', 'water', 'camp', 'select', 'light', 'camera', 'look'][+k - 1]);
  if (k === 't') startTest();
  if (k === '[' || k === ']') { S.size = Math.max(1, Math.min(12, S.size + (k === ']' ? 1 : -1))); const r = $('bsize'); if (r) { r.value = S.size; $('bsizeO').textContent = S.size; } }
  const b = S.brush[S.tool];
  if (k === 'q' || k === 'e') {
    const d = (k === 'q' ? 1 : -1) * Math.PI / 12;
    if (S.tool === 'select' && S.selected) selAction(k === 'q' ? 'rotL' : 'rotR');
    else if (isObj(b)) { S.ghostRot += d; updateGhost(); }
  }
  if (k === '+' || k === '=' || k === '-' || k === '_') {
    const up = k === '+' || k === '=';
    if (S.tool === 'select' && S.selected) selAction(S.selected.t === 'dock' ? (up ? 'lenP' : 'lenM') : (up ? 'scP' : 'scM'));
    else if (b === 'dock') { S.dockLen = Math.max(2, Math.min(12, S.dockLen + (up ? 1 : -1))); const r = $('dlen'); if (r) { r.value = S.dockLen; $('dlenO').textContent = S.dockLen + ' m'; } updateGhost(); }
    else if (isObj(b)) { S.ghostScale = Math.max(0.4, Math.min(2.5, S.ghostScale * (up ? 1.1 : 1 / 1.1))); updateGhost(); }
  }
  if ((k === 'delete' || k === 'backspace') && S.selected) selAction('del');
});
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

/* ------------------------------------------------------------------ */
/* Spielkamera                                                         */
/* ------------------------------------------------------------------ */
const saved = { pos: new THREE.Vector3(), target: new THREE.Vector3(), fov: 40 }, _foc = new THREE.Vector3();
const previewTarget = new THREE.Vector3();
function spawnPoint() {
  const tent = map.objects.find(o => o.t === 'tent');
  let sx = map.w / 2, sz = map.h / 2;
  if (tent) { sx = tent.x + Math.sin(tent.r || 0) * 2.3; sz = tent.z + Math.cos(tent.r || 0) * 2.3; }
  if (world.walkable(sx, sz)) return [sx, sz];
  for (let r = 1; r < Math.max(map.w, map.h); r++) for (let a = 0; a < 16; a++) { const x = sx + Math.cos(a / 16 * 6.283) * r, z = sz + Math.sin(a / 16 * 6.283) * r; if (world.walkable(x, z)) return [x, z]; }
  return [sx, sz];
}
function setPreview(on) {
  if (on === S.preview) return;
  S.preview = on;
  if (on) {
    saved.pos.copy(camera.position); saved.target.copy(controls.target); saved.fov = camera.fov;
    const [x, z] = spawnPoint(); previewTarget.set(x, world.heightAt(x, z) + 0.8, z);
    controls.enabled = false; cursor.visible = false; if (ghost) ghost.visible = false;
  } else {
    camera.position.copy(saved.pos); controls.target.copy(saved.target); camera.fov = saved.fov; camera.updateProjectionMatrix(); controls.enabled = true; controls.update();
  }
  updateGhost(); updateHints();
}
function takeViewFromEditor() {
  const off = new THREE.Vector3().subVectors(S.preview ? saved.pos : camera.position, S.preview ? saved.target : controls.target), d = off.length();
  map.camera = { yaw: Math.round(((Math.atan2(off.x, off.z) * 180 / Math.PI) + 360) % 360), pitch: Math.round(Math.max(8, Math.min(88, Math.asin(off.y / d) * 180 / Math.PI))), dist: Math.round(Math.max(4, Math.min(80, d))), fov: Math.round(S.preview ? saved.fov : camera.fov) };
  save();
}

/* ------------------------------------------------------------------ */
/* Testlauf                                                            */
/* ------------------------------------------------------------------ */
const player = new Player(world, scene, world.grad);
let camAtStart = null, lastPrompt = '', testDrag = null;
const syncCamPanel = bindCameraPanel($('camPanel'), () => map.camera, () => save());
function startTest() {
  if (S.testing) return;
  if (S.preview) setPreview(false);
  S.testing = true; document.body.classList.add('testing'); $('test').classList.remove('hidden');
  saved.pos.copy(camera.position); saved.target.copy(controls.target); saved.fov = camera.fov;
  controls.enabled = false; cursor.visible = false; selBox.visible = false; if (ghost) ghost.visible = false;
  camAtStart = { ...map.camera }; $('camPanel').innerHTML = cameraPanelHTML(map.camera);
  player.spawn();
  $('testInfo').textContent = `${map.name} · ${LIGHTS[map.light].name}`;
}
function stopTest() {
  S.testing = false; document.body.classList.remove('testing'); $('test').classList.add('hidden'); $('prompt').classList.add('hidden'); lastPrompt = '';
  player.hide(); camera.position.copy(saved.pos); controls.target.copy(saved.target); camera.fov = saved.fov; camera.updateProjectionMatrix();
  controls.enabled = true; controls.update(); select(S.selected); updateGhost();
  if (camAtStart && JSON.stringify(camAtStart) !== JSON.stringify(map.camera)) toast('Neue Spielkamera gespeichert');
  if (S.tool === 'camera') renderPanel();
}
$('btnTest').onclick = startTest; $('btnExit').onclick = stopTest;
$('camReset').onclick = () => { if (camAtStart) { Object.assign(map.camera, camAtStart); syncCamPanel(); save(); } };
// Kamera im Testlauf: rechte Maus ziehen dreht/neigt, Mausrad zoomt
canvas.addEventListener('pointerdown', e => { if (S.testing && (e.button === 2 || e.button === 1)) { testDrag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); } });
canvas.addEventListener('pointermove', e => {
  if (!S.testing || !testDrag) return;
  const c = map.camera; c.yaw = ((c.yaw - (e.clientX - testDrag.x) * 0.4) % 360 + 360) % 360; c.pitch = Math.max(8, Math.min(88, c.pitch + (e.clientY - testDrag.y) * 0.3));
  testDrag = { x: e.clientX, y: e.clientY }; syncCamPanel();
});
canvas.addEventListener('pointerup', () => { if (testDrag) { testDrag = null; save(); } });
canvas.addEventListener('wheel', e => { if (!S.testing) return; e.preventDefault(); const c = map.camera; c.dist = Math.max(4, Math.min(140, c.dist * (e.deltaY > 0 ? 1.1 : 1 / 1.1))); syncCamPanel(); save(); }, { passive: false });
function updateTest(dt) {
  let ix = 0, iz = 0;
  if (keys.w || keys.arrowup) iz -= 1; if (keys.s || keys.arrowdown) iz += 1;
  if (keys.a || keys.arrowleft) ix -= 1; if (keys.d || keys.arrowright) ix += 1;
  if (keys.q || keys.e) { const c = map.camera; c.yaw = ((c.yaw + (keys.q ? 1 : -1) * 70 * dt) % 360 + 360) % 360; syncCamPanel(); }
  player.input.x = ix; player.input.z = iz; player.input.run = !!keys.shift;
  const msg = player.update(dt, camera, map.camera);
  if (msg !== lastPrompt) { lastPrompt = msg; const el = $('prompt'); el.innerHTML = msg; el.classList.toggle('hidden', !msg); }
}

/* ------------------------------------------------------------------ */
/* Schleife                                                            */
/* ------------------------------------------------------------------ */
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); pix.setSize(w, h);
}
addEventListener('resize', resize);

let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (dirty && now - lastRebuild > Math.max(60, rebuildCost * 2)) rebuildWorld(false);
  if (S.testing) updateTest(dt);
  else if (S.preview) {
    const c = map.camera; gameCamPos(previewTarget, c, camera.position); camera.lookAt(previewTarget);
    if (camera.fov !== c.fov) { camera.fov = c.fov; camera.updateProjectionMatrix(); }
  } else {
    // WASD-Kamerafahrt
    let mx = 0, mz = 0;
    if (keys.w) mz -= 1; if (keys.s) mz += 1; if (keys.a) mx -= 1; if (keys.d) mx += 1;
    if (mx || mz) {
      const off = new THREE.Vector3().subVectors(camera.position, controls.target), yaw = Math.atan2(off.x, off.z), sp = off.length() * 0.9 * dt;
      const vx = (mx * Math.cos(yaw) + mz * Math.sin(yaw)) * sp, vz = (-mx * Math.sin(yaw) + mz * Math.cos(yaw)) * sp;
      camera.position.x += vx; camera.position.z += vz; controls.target.x += vx; controls.target.z += vz;
    }
    controls.update();
    // Cursor & Geist
    const b = S.brush[S.tool];
    const showRing = hit && ((S.tool in TOOL_OBJS && isPaint(b)) || (S.tool === 'select' && b === 'erase') || (S.scatter && OBJECTS[b]?.natural));
    cursor.visible = !!showRing;
    if (showRing) { const R = brushRadius(); cursor.scale.set(R, R, R); cursor.position.set(hit.x, Math.max(world.heightAt(hit.x, hit.z), WATER_Y) + 0.06, hit.z); }
    if (ghost) {
      ghost.visible = !!hit && !(S.scatter && OBJECTS[b]?.natural);
      if (hit) {
        const o = { t: b, x: hit.x, z: hit.z, r: S.ghostRot, s: S.ghostScale }; world.placeProp(ghost, o);
        const ok = objValid(b, hit.x, hit.z); ghostMat.color.set(ok ? '#ffffff' : '#ff5d5d');
      }
    }
  }
  if (S.testing) world.setFocus(true, _foc.set(player.x, player.y + 0.95, player.z), camera.position);
  else if (S.preview) world.setFocus(true, previewTarget, camera.position);
  else world.setFocus(false);
  world.update(dt, S.testing ? player.camT : S.preview ? previewTarget : controls.target, camera);
  pix.render(scene, camera);
}

/* ------------------------------------------------------------------ */
/* Start                                                               */
/* ------------------------------------------------------------------ */
$('ver').textContent = VERSION;
if (matchMedia('(pointer:coarse)').matches && innerWidth < 600) $('mobile').classList.add('show');
let startMap = null;
try { const s = localStorage.getItem(STORE); if (s) startMap = decodeMap(s); } catch (e) { }
loadMap(startMap || createStarterMap());
resize(); renderPanel(); updUndo();
if (!startMap) setTimeout(() => toast('Willkommen! Die Vorlage „Waldteich“ ist geladen.'), 400);
requestAnimationFrame(loop);
window.__editor = { S, player, world, get map() { return map; }, camera, controls, startTest, stopTest, setPreview, renderPanel, pix };
