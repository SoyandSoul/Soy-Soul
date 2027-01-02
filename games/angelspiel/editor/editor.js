// Angelspiel – Map-Editor
import * as THREE from 'three';
import { OrbitControls } from '../lib/OrbitControls.js';
import { decoKey, decoName, WATER_TONES, waterToneOf, World, PixelPass, G, GROUND, DECO, OBJECTS, LIGHTS, WATER_TYPES, SCENES, ELEV, ELEV_MIN, ELEV_MAX, DOCK_Y, WATER_Y,
  createMap, createStarterMap, encodeMap, decodeMap, vnoise } from '../shared/world.js';
import { Player, cameraPanelHTML, bindCameraPanel, normalizeCam } from '../shared/player.js';
import { PALETTE_NAMES, normalizeStyle, applyStyle } from '../shared/style.js';
import { charPanelHTML, bindCharPanel, normalizeChar } from '../shared/character.js';
import { hasLen, REGION_OBJECTS } from '../shared/region.js';
import { loadDesign, saveDesign, designFile, parseDesign, KEYS } from '../shared/config.js';
import { RIM, RIM_KINDS, rimKind, cellOf, ownRim, fillRim } from '../shared/rim.js';
import { thin } from '../shared/stream.js';
import { publish, readFile, testKey, getKey, setKey, hash, KEY_URL, REPO_NAME } from './publish.js';

const VERSION = 'v1.4';
const STORE = 'angelspiel.editor.map', DRAFT = 'angelspiel.editor.draft.', CUR = 'angelspiel.editor.current', OWN = 'angelspiel.styles.own';
const TILE_NAMES = ['', 'grob', 'mittel', 'fein', 'feiner', 'feinst'];
const $ = id => document.getElementById(id);

/* ------------------------------------------------------------------ */
/* Grundaufbau                                                         */
/* ------------------------------------------------------------------ */
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 300);
const pix = new PixelPass(renderer); pix.ao = 0.75;
const world = new World(scene);
const controls = new OrbitControls(camera, canvas);
controls.mouseButtons = { LEFT: -1, MIDDLE: THREE.MOUSE.ROTATE, RIGHT: -1 }; // rechts löscht, die Mitte dreht (mit Shift verschieben), Alt + links dreht auch
addEventListener('pointerdown', e => { controls.mouseButtons.LEFT = e.altKey ? THREE.MOUSE.ROTATE : -1; }, true);
controls.enableDamping = true; controls.dampingFactor = 0.12; controls.screenSpacePanning = false;
controls.maxPolarAngle = 1.52; controls.minDistance = 3; controls.maxDistance = 120;

const design = await loadDesign('../');
let map, style = design.style, cam = design.cam, ownStyles = [];
try { ownStyles = (JSON.parse(localStorage.getItem(OWN)) || []).map(o => ({ name: String(o.name || 'Eigener Stil'), style: normalizeStyle(o.style) })); } catch (e) { }
const S = { tool: 'ground', brush: { ground: 'meadow', water: 'water', height: 'up', camp: 'tent', region: 'strandkorb', select: 'pick' }, size: 3, esize: 3, eforest: true, force: 5, objLen: 6, regionTab: 'coast', soft: true,
  ghostRot: 0, ghostScale: 1, dockLen: 4, scatter: false, scatterDens: 0.5, brookW: 1.6, brookPool: 11, brook: -1, preview: '', testing: false, selected: null };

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
  rock:     { name: 'Fels', tool: 'ground', icon: sw('#8b8d8c', '<path d="M4 28l7-13 6 5 6-12 8 20z" fill="#a5a8a7"/><path d="M11 15l3 13M23 8l-3 20" stroke="#6b6f70" stroke-width="1.6"/>') },
  dune:     { name: 'Dünengras', tool: 'ground', icon: sw('#d9c790', '<path d="M8 28q0-10-4-14M9 28q1-11 6-16M20 29q0-9-4-13M21 29q1-11 7-15" stroke="#8a9250" stroke-width="2" fill="none"/>') },
  moor:     { name: 'Moorboden', tool: 'ground', icon: sw('#5d5a35', '<ellipse cx="12" cy="13" rx="7" ry="3.5" fill="#2f3324"/><ellipse cx="23" cy="24" rx="7" ry="3" fill="#2f3324"/><circle cx="24" cy="9" r="2.4" fill="#f1ede0"/><circle cx="8" cy="25" r="2.4" fill="#f1ede0"/>') },
  heath:    { name: 'Heide', tool: 'ground', icon: sw('#6f6b45', '<path d="M7 28v-9M13 28V14M20 28V17M27 28v-8" stroke="#5f7a3c" stroke-width="2"/><g fill="#b765a4"><circle cx="7" cy="17" r="3"/><circle cx="13" cy="12" r="3.4"/><circle cx="20" cy="15" r="3.2"/><circle cx="27" cy="18" r="3"/></g>') },
  chalk:    { name: 'Kreide', tool: 'ground', icon: sw('#e6e4d6', '<path d="M0 22l7-9 6 5 8-11 6 8 7-5v14H0z" fill="#fbfaf2"/><path d="M4 26h7M18 24h9" stroke="#bdbbaa" stroke-width="1.6"/>') },
  firn:     { name: 'Schneefeld', tool: 'ground', icon: sw('#dfe8ef', '<path d="M0 24q9-7 17-2t17-3v15H0z" fill="#fff"/><circle cx="9" cy="10" r="1.6" fill="#9fb6c8"/><circle cx="24" cy="8" r="1.6" fill="#9fb6c8"/>') },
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
  waterrock: sw('#3d8db0', '<ellipse cx="11" cy="22" rx="6" ry="3" fill="#5fa043"/><ellipse cx="23" cy="24" rx="6" ry="3" fill="#4f8f3c"/><path d="M17 23l-3-14 4 9 1-13 2 13 4-8-4 13z" fill="#7cad4c"/><circle cx="19" cy="6" r="2.4" fill="#f2cf3e"/>'),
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
const H_BRUSH = {
  up:     { name: 'Anheben', icon: sw('#5c9a45', '<path d="M0 30q9 0 17-16 8 16 17 16v4H0z" fill="#3f6f33"/><path d="M17 3v9M13 7l4-4 4 4" stroke="#fff" stroke-width="2.2" fill="none"/>') },
  down:   { name: 'Absenken', icon: sw('#5c9a45', '<path d="M0 16q9 0 17 13 8-13 17-13v18H0z" fill="#3f6f33"/><path d="M17 4v9M13 9l4 4 4-4" stroke="#fff" stroke-width="2.2" fill="none"/>') },
  smooth: { name: 'Glätten', icon: sw('#5c9a45', '<path d="M0 24q8-7 17-3t17-3v16H0z" fill="#3f6f33"/><path d="M5 11q6-5 12 0t12 0" stroke="#fff" stroke-width="2.2" fill="none"/>') },
  flat:   { name: 'Einebnen', icon: sw('#5c9a45', '<path d="M0 34V24h9l3-8h10l3 8h9v10z" fill="#3f6f33"/><path d="M9 11h16" stroke="#fff" stroke-width="2.4"/>') },
  zero:   { name: 'Zurücksetzen', icon: sw('#5c9a45', '<path d="M0 24h34v10H0z" fill="#3f6f33"/><path d="M11 8l12 10M23 8 11 18" stroke="#fff" stroke-width="2.4"/>') }
};
const RIM_ICON = {
  forest: sw('#8fb7c9', '<path d="M0 34V22l5-8 5 8 4-10 6 11 4-9 5 9 5-6v17z" fill="#2d5c39"/><path d="M0 34v-7q8-5 17-2t17-2v11z" fill="#5a973e"/>'),
  coast: sw('#9fd0e8', '<path d="M0 34V23q7-9 14-4 7 5 11-2 4-5 9-1v18z" fill="#dcc88c"/><path d="M8 19l-2-6M9 19l1-7M10 19l4-5M25 16l-1-6M26 16l3-5" stroke="#8a9250" stroke-width="1.8"/>'),
  baltic: sw('#9fd0e8', '<path d="M0 34V10h16l3 8 2 10h13v6z" fill="#f4f2e6"/><path d="M0 12V7q8-4 16 3z" fill="#5a973e"/><path d="M21 28h13v6H19z" fill="#3d8db0"/>'),
  mountain: sw('#a9c6da', '<path d="M0 34l10-22 6 9 7-14 11 27z" fill="#7b8287"/><path d="M10 12l3 6-3 2-3-2zM23 7l4 8-4 2-3-3z" fill="#fff"/>'),
  moor: sw('#9aa7a4', '<path d="M0 34V22q17-6 34 0v12z" fill="#5d5a35"/><path d="M9 25V10M9 15l-4-4M9 13l4-4" stroke="#3b3428" stroke-width="2"/><ellipse cx="23" cy="28" rx="7" ry="2.4" fill="#2f3324"/>')
};
const PLANTS = ['raspberry', 'blueberry', 'lavender', 'fern', 'mushrooms', 'sunflower'];
const TOOL_OBJS = { ground: ['oak', 'pine', 'bush', 'rock', 'stump', 'log', ...PLANTS], water: ['dock', 'boat', 'waterrock'], region: Object.keys(REGION_OBJECTS), camp: ['tent', 'chair', 'campfire', 'lantern', 'cooler', 'rodstand', 'woodpile', 'bucket', 'tackle', 'crate', 'net', 'bench', 'barrel', 'sign', 'pot'] };
const BACH = sw('#6a8f52', '<path d="M10 0q-3 8 4 12t3 11q-1 5 4 11h9q-6-7-4-13t-5-10-5-11z" fill="#4fb3c4"/><path d="M13 12h8M17 22h8" stroke="#f2fbff" stroke-width="2.6"/><path d="M13 3q-1 4 3 7M19 25q0 4 3 8" stroke="#a9e6ee" stroke-width="1.4" fill="none"/>');
const TOOL_PAINT = { ground: ['meadow', 'lawn', 'bees', 'path', 'gravel', 'rock', 'dune', 'moor', 'heath', 'firn', 'chalk', 'thicket', 'forest', 'pines'], water: ['water', 'land', 'sand', 'reeds', 'lilies', 'cleardeco'] };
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
function scatterRows() {
  return `<h3>Platzieren</h3><div class="btns"><button class="btn ${S.scatter ? '' : 'on'}" data-scatter="0">Einzeln</button><button class="btn ${S.scatter ? 'on' : ''}" data-scatter="1">Verstreuen</button></div>
        ${S.scatter ? `<div class="row"><label for="bsize">Pinselgröße</label><input type="range" id="bsize" min="1" max="12" step="1" value="${S.size}"><output id="bsizeO">${S.size}</output></div><div class="row"><label for="sdens">Dichte</label><input type="range" id="sdens" min="10" max="100" step="10" value="${Math.round(S.scatterDens * 100)}"><output id="sdensO">${Math.round(S.scatterDens * 100)} %</output></div><p class="note">Mit gedrückter Maustaste über die Fläche ziehen. Drehung und Größe werden zufällig gewählt.</p>` : ''}`;
}
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const sameStyle = (a, b) => JSON.stringify({ ...normalizeStyle(a), key: '' }) === JSON.stringify({ ...normalizeStyle(b), key: '' });
/* Oben der aktuelle Style, darunter die selbst gespeicherten zum Anklicken, Umbenennen und Löschen */
function styleCards() {
  const on = ownStyles.findIndex(o => sameStyle(o.style, style)), sws = s => `<i style="background:linear-gradient(120deg,${s.light},${s.shade})"></i>`;
  return (on < 0 ? `<div class="osc on">${sws(style)}<b>Aktueller Style<small>noch nicht gesichert</small></b></div>` : '') + ownStyles.map((o, i) => `<div class="osc ${i === on ? 'on' : ''}"><button class="pick" data-own="${i}">${sws(o.style)}<b>${esc(o.name)}<small>${i === on ? 'aktuell' : 'gesichert'}</small></b></button><button class="ic" data-ren="${i}" title="Umbenennen" aria-label="${esc(o.name)} umbenennen">✎</button><button class="ic" data-delown="${i}" title="Löschen" aria-label="${esc(o.name)} löschen">✕</button></div>`).join('');
}
/* Bach: Regler gelten für den gewählten Bach und für den nächsten, den man zieht */
const brookLen = q => Math.round(q.p.reduce((s, a, i) => i ? s + Math.hypot(a[0] - q.p[i - 1][0], a[1] - q.p[i - 1][1]) : 0, 0));
function brookRows() {
  const L = map.streams, on = L[S.brook], w = on ? on.w : S.brookW, g = on ? on.pool : S.brookPool;
  return `<p class="note">Zieh mit gedrückter Maus <b>vom Berg bis ins Wasser</b>. Der Bach sucht sich den Weg nach unten, an steilen Stellen entstehen kleine Wasserfälle. In den runden Becken kann man angeln.</p>
    <div class="row"><label for="bkw">Breite</label><input type="range" id="bkw" min="0.8" max="3.6" step="0.1" value="${w}"><output id="bkwO">${w.toFixed(1)} m</output></div>
    <div class="chk"><span>Becken zum Angeln</span><label class="sw"><input type="checkbox" id="bkp" ${g > 0 ? 'checked' : ''}><span></span></label></div>
    ${g > 0 ? `<div class="row"><label for="bkg">Abstand</label><input type="range" id="bkg" min="7" max="26" step="1" value="${g}"><output id="bkgO">${g} m</output></div>` : ''}
    ${L.length ? `<h3>Deine Bäche</h3><div class="own">${L.map((q, i) => `<div class="osc ${i === S.brook ? 'on' : ''}"><button class="pick" data-brook="${i}"><i style="background:linear-gradient(120deg,#8fe0ea,#2f8fa8)"></i><b>Bach ${i + 1}<small>${brookLen(q)} m lang</small></b></button><button class="ic" data-delbrook="${i}" title="Löschen" aria-label="Bach ${i + 1} löschen">✕</button></div>`).join('')}</div>` : ''}`;
}
let brookT; // Regler: erst zeichnen, wenn kurz Ruhe ist
function brookEdit(f) { const q = map.streams[S.brook]; if (q) { if (!brookT) pushUndo(); f(q); clearTimeout(brookT); brookT = setTimeout(() => { brookT = null; rebuildWorld(true); save(); }, 180); } }
const brookLine = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#7fe6f5', depthTest: false })); brookLine.renderOrder = 9; brookLine.frustumCulled = false; brookLine.visible = false; scene.add(brookLine);
let brooking = null;
function brookDraw() { brookLine.geometry.dispose(); brookLine.geometry = new THREE.BufferGeometry().setFromPoints(brooking.map(a => new THREE.Vector3(a[0], Math.max(world.heightAt(a[0], a[1]), WATER_Y) + 0.12, a[1]))); brookLine.visible = brooking.length > 1; }
function brookEnd() {
  const p = brooking; brooking = null; brookLine.visible = false; const q = { p: thin(p), w: S.brookW, pool: S.brookPool };
  if (brookLen(q) < 5) { toast('Zieh den Bach etwas länger, mindestens 5 Meter.'); return; }
  const h = a => world.waterAt(Math.floor(a[0]), Math.floor(a[1])) ? WATER_Y : world.heightAt(a[0], a[1]), fall = Math.abs(h(p[0]) - h(p[p.length - 1]));
  pushUndo(); map.streams.push(q); S.brook = map.streams.length - 1; rebuildWorld(true);
  const n = map.objects.length; if (world.brook) map.objects = map.objects.filter(o => !(OBJECTS[o.t].natural && world.brook.isBed(Math.floor(o.x), Math.floor(o.z)))); // Bäume und Büsche im Bachbett machen Platz
  if (map.objects.length !== n) world.rebuildProps(); save(); renderPanel();
  toast(fall < 0.6 ? 'Hier ist es fast flach, der Bach fließt ruhig. Für Wasserfälle erst mit „Höhe“ einen Hang bauen.' : 'Bach angelegt');
}
function brookDel(i) { pushUndo(); map.streams.splice(i, 1); S.brook = -1; rebuildWorld(true); save(); renderPanel(); toast('Bach gelöscht'); }
function renderPanel() {
  const t = S.tool, b = S.brush[t];
  let h = '';
  if (t === 'ground') {
    h = `<h2>Untergrund</h2><p class="lead">Mal Rasen, Wiese, Wege und Wald. Wald und Gestrüpp begrenzen den Spielbereich.</p>
      <h3>Magischer Pinsel</h3><div class="grid">${TOOL_PAINT.ground.map(k => tile(k, PAINT[k].name, PAINT[k].icon, b === k)).join('')}</div>${brushRows()}
      <h3>Bunte Pflanzen</h3><div class="grid">${PLANTS.map(k => tile(k, OBJECTS[k].name, OBJ_ICON[k], b === k)).join('')}</div>
      <h3>Bäume & Steine</h3><div class="grid">${TOOL_OBJS.ground.filter(k => !PLANTS.includes(k)).map(k => tile(k, OBJECTS[k].name, OBJ_ICON[k], b === k)).join('')}</div>
      ${OBJECTS[b]?.natural ? scatterRows() : ''}`;
  } else if (t === 'water') {
    h = `<h2>Wasser</h2><p class="lead">Mal ein Gewässer, die Tiefe und das Ufer entstehen automatisch. Danach Schilf, Seerosen und einen Steg setzen.</p>
      <h3>Magischer Pinsel</h3><div class="grid">${TOOL_PAINT.water.map(k => tile(k, PAINT[k].name, PAINT[k].icon, b === k)).join('')}${tile('bach', 'Bach', BACH, b === 'bach')}</div>${b === 'bach' ? brookRows() : brushRows()}
      <h3>Objekte</h3><div class="grid">${TOOL_OBJS.water.map(k => tile(k, OBJECTS[k].name, OBJ_ICON[k], b === k)).join('')}</div>
      <div class="row ${b === 'dock' ? '' : 'hidden'}" id="dockRow"><label for="dlen">Steglänge</label><input type="range" id="dlen" min="2" max="12" step="1" value="${S.dockLen}"><output id="dlenO">${S.dockLen} m</output></div>
      <h3>Gewässertyp</h3><div class="row"><select class="sel" id="wtype">${WATER_TYPES.map(w => `<option value="${w.key}" ${map.waterType === w.key ? 'selected' : ''}>${w.name}</option>`).join('')}</select></div>
      ${map.waterType === 'river' ? flowRows() : ''}
      <h3>Wasserfarbe</h3><div class="row"><select class="sel" id="wtone"><option value="">Automatisch: ${WATER_TONES[waterToneOf({ ...map, tone: '' })].name}</option>${Object.entries(WATER_TONES).map(([k, v]) => `<option value="${k}" ${map.tone === k ? 'selected' : ''}>${v.name}</option>`).join('')}</select></div>
      <p class="note">Der Typ bestimmt, welche Fische hier beißen.${map.waterType === 'river' ? ' Beim Fluss legst du zusätzlich fest, wohin und wie schnell das Wasser fließt.' : ''}${map.waterType === 'sea' ? ' Das Meer geht hinter dem Kartenrand bis zum Horizont weiter.' : ''}</p>`;
  } else if (t === 'height') {
    h = `<h2>Höhe</h2><p class="lead">Form Hügel, Dünen, Felswände und Mulden. Im Wasser machst du die Stelle damit tiefer oder flacher.</p>
      <h3>Pinsel</h3><div class="grid">${Object.entries(H_BRUSH).map(([k, v]) => tile(k, v.name, v.icon, b === k)).join('')}</div>
      <div class="row"><label for="bsize">Pinselgröße</label><input type="range" id="bsize" min="1" max="20" step="1" value="${S.size}"><output id="bsizeO">${S.size}</output></div>
      <div class="row"><label for="force">Stärke</label><input type="range" id="force" min="1" max="10" step="1" value="${S.force}"><output id="forceO">${S.force}</output></div>
      <p class="note">Maustaste gedrückt halten, solange es sich verändern soll. <b>Sehr steile Hänge</b> werden zu Fels, dort kommt die Figur nicht hoch. Am Ufer bleibt immer ein schmaler Rand stehen.</p>
`;
  } else if (t === 'rim') {
    const K = rimKind(map);
    h = `<h2>Kartenrand</h2><p class="lead">Rund um den Spielbereich liegen ${RIM} Meter Landschaft. Der Spieler sieht sie, kann aber nicht hinein. Die gestrichelte Linie zeigt die Grenze.</p>
      <h3>Rand neu füllen</h3><div class="grid">${Object.entries(RIM_KINDS).map(([k, n]) => tile(k, n, RIM_ICON[k], K === k)).join('')}</div>
      <p class="note">${map.rim.own ? '<b>Von dir bemalt.</b> Neu füllen ersetzt alles im Rand, Rückgängig holt es zurück.' : '<b>Automatisch gefüllt.</b> Der Rand passt sich an, wenn du deine Karte änderst. Sobald du selbst darin malst, bleibt er so, wie du ihn machst.'}</p>
      <p class="note">Selbst malen geht mit allen Werkzeugen: Untergrund, Wasser, Höhe und Objekte. Mal einfach über die Linie hinaus.</p>
      <h3>Ferne</h3><div class="row"><select class="sel" id="scene2">${Object.entries(SCENES).map(([k, v]) => `<option value="${k}" ${map.scene === k ? 'selected' : ''}>${v.name}</option>`).join('')}</select></div><p class="note">Das liegt ganz hinten im Dunst.</p>
      <div class="chk"><span>Grenze anzeigen</span><label class="sw"><input type="checkbox" id="rimLine" ${S.noLine ? '' : 'checked'}><span></span></label></div>`;
  } else if (t === 'region') {
    const tabs = { coast: 'Küste', baltic: 'Ostsee', mountain: 'Berge', moor: 'Moor' }, L = Object.keys(REGION_OBJECTS).filter(k => REGION_OBJECTS[k].group === S.regionTab), info = OBJECTS[b];
    h = `<h2>Regionen</h2><p class="lead">Objekte für Nordsee, Ostsee, Berge und Moor. Passende Böden findest du unter Untergrund.</p>
      <div class="btns">${Object.entries(tabs).map(([k, n]) => `<button class="btn ${S.regionTab === k ? 'on' : ''}" data-region="${k}">${n}</button>`).join('')}</div>
      <div class="grid" style="margin-top:10px">${L.map(k => tile(k, OBJECTS[k].name, thumb(k), b === k)).join('')}</div>
      ${info?.len ? `<div class="row"><label for="olen">${info.unit}</label><input type="range" id="olen" min="${info.len[0]}" max="${info.len[1]}" step="1" value="${Math.max(info.len[0], Math.min(info.len[1], S.objLen))}"><output id="olenO">${S.objLen} m</output></div>` : ''}
      ${info?.natural ? scatterRows() : ''}`;
  } else if (t === 'camp') {
    const hasTent = map.objects.some(o => o.t === 'tent');
    h = `<h2>Camp</h2><p class="lead">Das Zelt ist dein Home Point. Dort startet der Spieler und öffnet Inventar, Kühlbox und Upgrades.</p>
      <h3>Objekte</h3><div class="grid">${TOOL_OBJS.camp.map(k => tile(k, OBJECTS[k].name, OBJ_ICON[k], b === k)).join('')}</div>
      <p class="note">${hasTent ? '<b>Zelt gesetzt.</b> Ein neues Zelt ersetzt das alte, es gibt nur einen Home Point.' : '<b>Noch kein Zelt.</b> Ohne Zelt startet der Testlauf in der Kartenmitte.'}</p>`;
  } else if (t === 'select') {
    const o = S.selected;
    h = `<h2>Auswahl</h2><p class="lead">Klick an, was du ändern willst: Objekte, aber auch jede einzelne Pflanze, jeden Stein und jeden Baum. Objekte kannst du ziehen. Löschen geht mit <b>Entf</b> oder mit der <b>rechten Maustaste</b>.</p>
      ${o ? `<h3>${OBJECTS[o.t].name}</h3>
        <div class="btns"><button class="btn" data-act="rotL">↺ Drehen</button><button class="btn" data-act="rotR">↻ Drehen</button>
        ${hasLen(o.t) ? '<button class="btn" data-act="lenM">Kürzer</button><button class="btn" data-act="lenP">Länger</button>' : '<button class="btn" data-act="scM">Kleiner</button><button class="btn" data-act="scP">Größer</button>'}
        <button class="btn danger" data-act="del">Löschen</button></div>` : S.deco ? `<h3>${decoName(S.deco.k)}</h3><p class="note">Vom Spiel automatisch verstreut, deshalb lässt es sich nicht verschieben, nur entfernen.</p><div class="btns"><button class="btn danger" data-act="decoDel">Löschen</button>${GRASS.has(S.deco.k) ? '' : '<button class="btn danger" data-act="decoAll">Alle dieser Art auf der Karte</button>'}</div>` : (b === 'pick' ? '<p class="note">Noch nichts ausgewählt.</p>' : '')}`;
  } else if (t === 'light') {
    h = `<h2>Licht</h2><p class="lead">Die Stimmung der Map. Nachts leuchten Lagerfeuer und Laternen, abends tanzen Glühwürmchen.</p>
      <div class="lights">${Object.entries(LIGHTS).map(([k, L]) => `<button data-light="${k}" aria-pressed="${map.light === k}"><i style="background:${LIGHT_SW[k]}"></i><span>${L.name}</span></button>`).join('')}</div>`;
  } else if (t === 'camera') {
    h = `<h2>Kamera</h2><p class="lead">Eine feste Third-Person-Kamera, die der Figur folgt. Sie gilt für das ganze Spiel.</p>
      <div class="btns"><button class="btn ${S.preview === 'walk' ? 'on' : ''}" data-act="pvWalk">Lauf-Vorschau</button><button class="btn ${S.preview === 'fish' ? 'on' : ''}" data-act="pvFish">Angel-Vorschau</button>${S.preview ? '<button class="btn" data-act="pvOff">Aus</button>' : ''}</div>
      <p class="note">In der Lauf-Vorschau läuft die Figur von selbst Kurven, so siehst du die Trägheit sofort. Selbst steuern kannst du im <b>Testlauf</b>.</p>
      ${cameraPanelHTML(cam)}
      <div class="btns" style="margin-top:10px"><button class="btn" data-act="camDefault">Auf Standard zurück</button></div>`;
  } else if (t === 'char') {
    h = `<h2>Figur</h2><p class="lead">So sieht dein Angler aus. Auf der Fläche ziehen dreht die Figur.</p><div id="charBox">${charPanelHTML(player.char)}</div>`;
  } else if (t === 'look') {
    const L = style, pc = v => Math.round(v * 100) + ' %';
    const R = (k, label, min, max, step, out) => `<div class="row"><label for="s_${k}">${label}</label><input type="range" id="s_${k}" data-sk="${k}" min="${min}" max="${max}" step="${step}" value="${L[k]}"><output id="s_${k}O">${out ?? styleOut(k, L[k])}</output></div>`;
    const card = (key, name, like, sw, on, del = '') => `<button class="stc" ${key} aria-pressed="${on}"><i style="background:linear-gradient(120deg,${sw.join(',')})"></i><b>${name}</b><small>${like}</small>${del}</button>`;
    h = `<h2>Stil</h2><p class="lead">Die Grafik des ganzen Spiels. Alle Spieler sehen genau diesen Look.</p>
      <div class="btns" style="margin-bottom:10px"><button class="btn ${S.preview === 'walk' ? 'on' : ''}" data-act="${S.preview ? 'pvOff' : 'pvWalk'}">${S.preview ? 'Zur Übersicht' : 'Im Spielblick ansehen'}</button></div>
      <h3>Deine Styles</h3><div class="own">${styleCards()}</div>
      ${S.askName !== undefined ? `<form class="nm" id="nmForm"><input id="nmIn" maxlength="24" value="${esc(S.askName === 'new' ? 'Mein Style ' + (ownStyles.length + 1) : ownStyles[S.askName].name)}" aria-label="Name"><button class="btn on">OK</button><button type="button" class="btn" data-act="nmOff">Abbrechen</button></form>` : `<div class="btns" style="margin-top:8px"><button class="btn" data-act="saveOwn">Aktuellen Style sichern</button></div>`}
      <h3>Pixel</h3>${R('pixel', 'Pixelgröße', 1, 8, 0.25)}${R('colors', 'Farbstufen', 0, 64, 2)}${R('bands', 'Lichtstufen', 2, 16, 1)}${R('outline', 'Konturen', 0, 1, 0.05)}${R('dither', 'Pixelraster', 0, 1, 0.05)}
      <div class="row"><label for="s_palette">Farbpalette</label><select class="sel" id="s_palette" data-sk="palette">${Object.entries(PALETTE_NAMES).map(([k, n]) => `<option value="${k}" ${L.palette === k ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
      <h3>Farbe</h3>${R('sat', 'Sättigung', 0, 2, 0.02)}${R('contrast', 'Kontrast', 0.5, 1.6, 0.02)}${R('bright', 'Helligkeit', 0.6, 1.4, 0.02)}${R('warm', 'Wärme', -0.5, 0.5, 0.02)}${R('tint', 'Farbstimmung', 0, 1, 0.02)}
      <div class="row"><label for="s_shade">Schatten</label><input type="color" id="s_shade" data-sk="shade" value="${L.shade}"><label for="s_light" style="width:auto">Lichter</label><input type="color" id="s_light" data-sk="light" value="${L.light}"></div>
      <h3>Atmosphäre</h3>${R('bloom', 'Leuchten', 0, 1, 0.05)}${R('blur', 'Tiefenunschärfe', 0, 1, 0.05)}${R('vignette', 'Dunkle Ränder', 0, 1, 0.05)}${R('fog', 'Nebel', 0, 3, 0.1)}${R('paint', 'Pinselstrich', 0, 1, 0.05)}
      <h3>Boden & Pflanzen</h3>${R('detail', 'Bodendetails', 0, 1.5, 0.05)}${R('tile', 'Bodenpixel', 1, 5, 1)}${R('deco', 'Gras & Blumen', 0.3, 1.5, 0.1)}
      <div class="chk"><span>Weiche Texturen<br><small style="color:var(--mute)">gemalt statt gepixelt</small></span><label class="sw"><input type="checkbox" id="s_soft" ${L.soft ? 'checked' : ''}><span></span></label></div>
      <h3>Gestaltung sichern</h3><p class="note" style="margin:0 0 8px">Stil, Figur und Kamera werden automatisch gespeichert und gelten sofort im Browser-Spiel. Mit „Ins Spiel“ gelten sie für alle.</p>
      <div class="btns"><button class="btn" data-act="dExport">Exportieren</button><button class="btn" data-act="dImport">Importieren</button><button class="btn" data-act="dReset">Zurücksetzen</button></div>`;
  }
  panel.innerHTML = h; if (t === 'char') bindCharPanel($('charBox'), () => player.char, c => { player.setChar(c); design.char = player.char; saveDesign('char', player.char); });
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
  const rg = e.target.closest('[data-region]');
  if (rg) { S.regionTab = rg.dataset.region; S.brush.region = Object.keys(REGION_OBJECTS).find(k => REGION_OBJECTS[k].group === S.regionTab); renderPanel(); return; }
  const tb = e.target.closest('[data-b]');
  if (tb && S.tool === 'rim') { pushUndo(); map.rimKind = tb.dataset.b; fillRim(map); rebuildWorld(true); world.rebuildProps(); save(); renderPanel(); toast('Rand gefüllt: ' + RIM_KINDS[tb.dataset.b]); return; }
  if (tb) { S.brush[S.tool] = tb.dataset.b; S.ghostRot = 0; S.ghostScale = 1; if (OBJECTS[tb.dataset.b]?.natural) randomizeGhost(); renderPanel(); return; }
  const bk = e.target.closest('[data-brook]'); if (bk) { S.brook = +bk.dataset.brook === S.brook ? -1 : +bk.dataset.brook; renderPanel(); return; }
  const bd = e.target.closest('[data-delbrook]'); if (bd) { brookDel(+bd.dataset.delbrook); return; }
  const lb = e.target.closest('[data-light]');
  if (lb) { pushUndo(); world.applyLight(lb.dataset.light); world._fliesPlaced = false; changed(); renderPanel(); return; }
  const dl = e.target.closest('[data-delown]'); if (dl) { const [o] = ownStyles.splice(+dl.dataset.delown, 1); S.askName = undefined; saveOwn(); renderPanel(); toast(`„${o.name}“ gelöscht`); return; }
  const rn = e.target.closest('[data-ren]'); if (rn) { S.askName = +rn.dataset.ren; renderPanel(); $('nmIn').select(); return; }
  const ob = e.target.closest('[data-own]'); if (ob) { S.askName = undefined; setStyle({ ...ownStyles[+ob.dataset.own].style, key: 'eigen' }); renderPanel(); return; }
  const ab = e.target.closest('[data-act]');
  if (ab) {
    const a = ab.dataset.act; if (a === 'decoDel' || a === 'decoAll') { decoAction(a === 'decoAll' ? 'delAll' : 'del'); return; }
    if (a === 'pvWalk' || a === 'pvFish') { const m = a === 'pvWalk' ? 'walk' : 'fish'; setPreview(S.preview === m ? '' : m); renderPanel(); }
    else if (a === 'pvOff') { setPreview(''); renderPanel(); }
    else if (a === 'camDefault') { Object.assign(cam, normalizeCam(null)); saveDesign('cam', cam); renderPanel(); }
    else if (a === 'saveOwn') { S.askName = 'new'; renderPanel(); $('nmIn').select(); }
    else if (a === 'nmOff') { S.askName = undefined; renderPanel(); }
    else if (a === 'dExport') { download(designFile({ style, char: player.char, cam }), 'angelspiel-gestaltung.json'); toast('Gestaltung exportiert'); }
    else if (a === 'dImport') $('fileDesign').click();
    else if (a === 'dReset') { for (const k in KEYS) localStorage.removeItem(KEYS[k]); useDesign(design.shipped); toast('Stil, Figur und Kamera zurückgesetzt'); }
    else selAction(a);
  }
});
panel.addEventListener('submit', e => {
  e.preventDefault(); if (e.target.id !== 'nmForm') return; const n = $('nmIn').value.trim() || 'Mein Style';
  if (S.askName === 'new') { ownStyles.push({ name: n, style: { ...style, key: 'eigen' } }); toast(`„${n}“ gesichert`); } else { ownStyles[S.askName].name = n; toast('Umbenannt'); }
  S.askName = undefined; saveOwn(); renderPanel();
});
panel.addEventListener('input', e => {
  const id = e.target.id, v = +e.target.value;
  if (id === 'bsize') { S.size = v; $('bsizeO').textContent = v; }
  if (id === 'soft') S.soft = e.target.checked;
  if (id === 'bkw') { S.brookW = v; $('bkwO').textContent = v.toFixed(1) + ' m'; brookEdit(q => { q.w = v; }); }
  if (id === 'bkg') { S.brookPool = v; $('bkgO').textContent = v + ' m'; brookEdit(q => { q.pool = v; }); }
  if (id === 'bkp') { S.brookPool = e.target.checked ? 11 : 0; brookEdit(q => { q.pool = S.brookPool; }); renderPanel(); }
  if (id === 'force') { S.force = v; $('forceO').textContent = v; }
  if (id === 'olen') { S.objLen = v; $('olenO').textContent = v + ' m'; updateGhost(); }
  if (id === 'scene2') setScene(e.target.value);
  if (id === 'rimLine') S.noLine = !e.target.checked;
  if (id === 'sdens') { S.scatterDens = v / 100; $('sdensO').textContent = v + ' %'; }
  if (id === 'dlen') { S.dockLen = v; $('dlenO').textContent = v + ' m'; updateGhost(); }
  if (id === 'wtone') { pushUndo(); map.tone = e.target.value; rebuildWorld(true); save(); }
  if (id === 'wtype') {
    pushUndo(); map.waterType = e.target.value;
    if (map.waterType === 'river' && !(Math.hypot(map.flow?.x || 0, map.flow?.z || 0) > 1e-4)) setFlow(flowState().dir, 0.6); // Startwert: 0,6 m/s
    rebuildWorld(true); changed(); renderPanel();
  }
  if (id === 'fdir' || id === 'fspd') {
    const dir = +$('fdir').value, sp = +$('fspd').value; setFlow(dir, sp);
    $('fdirO').textContent = dir + '° ' + compass(dir); $('fdirA').innerHTML = flowArrow(dir); $('fspdO').textContent = fmtSpeed(sp); changedSoft();
  }
  const sk = e.target.dataset.sk;
  if (sk) { const val = e.target.type === 'range' ? v : e.target.value; setStyle({ ...style, [sk]: val, key: 'eigen' }); const o = $('s_' + sk + 'O'); if (o) o.textContent = styleOut(sk, val); const ow = panel.querySelector('.own'); if (ow) ow.innerHTML = styleCards(); }
  if (id === 's_soft') setStyle({ ...style, soft: e.target.checked, key: 'eigen' });
});
/* Löschpinsel (rechte Maustaste) und Zurück: immer sichtbar */
$('esize').oninput = e => { S.esize = +e.target.value; $('esizeO').textContent = S.esize; };
$('eforest').onchange = e => { S.eforest = e.target.checked; }; $('egrass').onchange = e => { S.egrass = e.target.checked; };
$('undo2').onclick = () => $('undo').click();
function setScene(k) { if (!SCENES[k] || map.scene === k) return; pushUndo(); map.scene = k; $('mapScene').value = k; rebuildWorld(true); world.rebuildProps(); save(); renderPanel(); }
$('mapScene').innerHTML = Object.entries(SCENES).map(([k, v]) => `<option value="${k}">${v.name}</option>`).join(''); $('mapScene').onchange = e => { setScene(e.target.value); e.target.blur(); };

$('rail').addEventListener('click', e => { const b = e.target.closest('[data-tool]'); if (b) setTool(b.dataset.tool); });
function setTool(t) { S.askName = undefined; if (t === 'char') setPreview('char'); else if (S.preview && (S.preview === 'char' || (t !== 'camera' && t !== 'look'))) setPreview(''); if (t === 'rim' && S.tool !== 'rim') frameCamera(1.5); S.tool = t; if (t !== 'select') select(null); renderPanel(); }

function updateHints() {
  const b = S.brush[S.tool]; let h = '';
  if (S.preview === 'char') h = '<b>Figur anpassen</b> · auf der Fläche ziehen dreht die Figur';
  else if (S.preview) h = '<b>Vorschau im Spielblick</b> · <kbd>Mausrad</kbd> näher oder weiter weg · ziehen neigt und dreht · <kbd>Esc</kbd> beenden';
  else if (S.tool === 'light') h = '<b>Licht wählen</b> · <kbd>Mittlere Maus</kbd> drehen · <kbd>Mausrad</kbd> zoomen';
  else if (S.tool === 'camera') h = '<b>Spielkamera einstellen</b> · Vorschau starten, dann <kbd>Mausrad</kbd> für näher oder weiter weg';
  else if (S.tool === 'look') h = '<b>Stil einstellen</b> · Regler ziehen, bis es dir gefällt · <kbd>Mittlere Maus</kbd> drehen · <kbd>Mausrad</kbd> zoomen';
  else if (S.brush[S.tool] === 'bach') h = '<b>Bach</b> · Linke Maus gedrückt halten und vom Berg ins Wasser ziehen · <kbd>Rechte Maus</kbd> auf den Bach löscht ihn';
  else if (S.tool === 'rim') h = '<b>Kartenrand</b> · links eine Landschaft wählen oder mit den anderen Werkzeugen über die Linie malen';
  else if (S.tool === 'height') h = `<b>${H_BRUSH[b].name}</b> · gedrückt halten · <kbd>[</kbd> <kbd>]</kbd> Pinselgröße · <kbd>Mittlere Maus</kbd> drehen <span id="hAt"></span>`;
  else if (S.tool === 'select') h = '<b>Klicken</b> auswählen, auch Pflanzen und Steine · ziehen verschieben · <kbd>Q</kbd>/<kbd>E</kbd> drehen · <kbd>Entf</kbd> löschen';
  else if (isPaint(b)) h = `<b>${PAINT[b].name}</b> · Linke Maus malen · <kbd>[</kbd> <kbd>]</kbd> Pinselgröße · <kbd>Mittlere Maus</kbd> drehen · <kbd>Mausrad</kbd> zoomen`;
  else if (isObj(b) && S.scatter && OBJECTS[b].natural) h = `<b>${OBJECTS[b].name} verstreuen</b> · Linke Maus ziehen · <kbd>[</kbd> <kbd>]</kbd> Pinselgröße`;
  else if (isObj(b)) h = `<b>${OBJECTS[b].name}</b> · Klicken platzieren · <kbd>Q</kbd>/<kbd>E</kbd> drehen` + (hasLen(b) ? ' · <kbd>+</kbd>/<kbd>−</kbd> ' + (OBJECTS[b].unit || 'Länge') : ' · <kbd>+</kbd>/<kbd>−</kbd> Größe');
  $('hints').innerHTML = h + (S.preview || ['light', 'camera', 'look', 'char', 'rim'].includes(S.tool) || b === 'bach' ? '' : ' · <kbd>Rechte Maus</kbd> löschen');
}
let toastT;
function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.remove('hidden'); t.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => { t.style.opacity = 0; setTimeout(() => t.classList.add('hidden'), 300); }, 1800); }

/* ------------------------------------------------------------------ */
/* Map laden, speichern, Undo                                          */
/* ------------------------------------------------------------------ */
const undoStack = [], redoStack = [];
function pushUndo() { undoStack.push(encodeMap(map)); if (undoStack.length > 60) undoStack.shift(); redoStack.length = 0; updUndo(); }
function updUndo() { $('undo').disabled = !undoStack.length; $('redo').disabled = !redoStack.length; $('undo2').disabled = !undoStack.length; }
function restore(str) { const keepTool = S.tool; loadMap(decodeMap(str), false); S.tool = keepTool; renderPanel(); }
$('undo').onclick = () => { if (!undoStack.length) return; redoStack.push(encodeMap(map)); restore(undoStack.pop()); updUndo(); save(); };
$('redo').onclick = () => { if (!redoStack.length) return; undoStack.push(encodeMap(map)); restore(redoStack.pop()); updUndo(); save(); };

let saveT;
function saveNow() { clearTimeout(saveT); saveT = null; try { if (cur !== 'custom' && !hasDraft(cur) && ORIG[cur]) localStorage.setItem(BASE + cur, hash(ORIG[cur])); localStorage.setItem(cur === 'custom' ? STORE : DRAFT + cur, encodeMap(map)); } catch (e) { } renderWorlds(); }
function save() { clearTimeout(saveT); saveT = setTimeout(saveNow, 400); }
function changed() { save(); }
function changedSoft() { save(); }

/* ---------- Stil, Figur, Kamera ---------- */
const styleOut = (k, v) => k === 'pixel' || k === 'bands' ? (k === 'bands' && v >= 16 ? 'weich' : (+v).toLocaleString('de-DE')) : k === 'colors' ? (+v ? v : 'alle') : k === 'tile' ? TILE_NAMES[v] : Math.round(v * 100) + ' %';
let ghostLook = '';
function useStyle() { applyStyle(style, pix, world); if (ghostLook !== style.look) { ghostLook = style.look; if (map) updateGhost(); } if (map) { world.setTile(style.tile); world.setDecoDensity(style.deco); } else { world.tile = style.tile; world.decoDensity = style.deco; } resize(); }
let styleT;
function setStyle(s) { style = design.style = normalizeStyle(s); useStyle(); clearTimeout(styleT); styleT = setTimeout(() => saveDesign('style', style), 250); }
function saveOwn() { try { localStorage.setItem(OWN, JSON.stringify(ownStyles)); } catch (e) { } }
function useDesign(d) { Object.assign(cam, d.cam); player.setChar(d.char); design.char = player.char; setStyle({ ...d.style }); renderPanel(); }
function download(txt, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'application/json' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
$('fileDesign').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const d = parseDesign(await f.text()); useDesign(d); saveDesign('char', player.char); saveDesign('cam', cam); toast('Gestaltung geladen'); } catch (err) { toast('Das ist keine Gestaltungs-Datei'); } };

/* ---------- Welten: mit einem Klick wechseln, jede hat ihren eigenen Entwurf ---------- */
let WORLDS = [], cur = 'custom'; const ORIG = {}, BASE = 'angelspiel.editor.base.', PUB = 'angelspiel.editor.pub.'; // BASE: Stand, auf dem der Entwurf aufbaut; PUB: zuletzt ins Spiel übernommen
const hasDraft = id => { try { return !!localStorage.getItem(DRAFT + id); } catch (e) { return false; } };
function renderWorlds() {
  $('worlds').innerHTML = WORLDS.map(w => `<button data-world="${w.id}" aria-pressed="${w.id === cur}" title="${w.id === 'custom' ? 'Deine eigene Map' : hasDraft(w.id) ? (isPub(w.id) ? 'Ins Spiel übernommen' : 'Von dir bearbeitet, noch nicht im Spiel') : 'Original aus dem Spiel'}">${w.name}${w.stars ? `<small>★ ${w.stars}</small>` : ''}${w.id !== 'custom' && hasDraft(w.id) && !isPub(w.id) ? '<u></u>' : ''}</button>`).join('') + (cur !== 'custom' && hasDraft(cur) ? '<button class="orig" data-orig title="Deine Änderungen verwerfen und das Original laden">↺ Original</button>' : '');
  pubCount();
}
async function worldData(w, orig = false) {
  if (w.id === 'custom') { const s = localStorage.getItem(STORE); return s ? decodeMap(s) : createStarterMap(); }
  const d = !orig && localStorage.getItem(DRAFT + w.id); if (d) return decodeMap(d);
  const m = decodeMap(ORIG[w.id] = await (await fetch('../maps/' + w.file, { cache: 'no-cache' })).text()); m.id = w.id; return m;
}
async function goWorld(id) {
  const w = WORLDS.find(x => x.id === id); if (!w || id === cur) return;
  if (saveT) saveNow();
  try { const m = await worldData(w), live = S.preview; setPreview(''); cur = id; undoStack.length = redoStack.length = 0; updUndo(); loadMap(m); try { localStorage.setItem(CUR, id); } catch (e) { } renderWorlds(); if (live) setPreview(live); renderPanel(); toast(w.name); }
  catch (e) { toast('Die Welt konnte nicht geladen werden'); }
}
$('worlds').onclick = async e => {
  if (e.target.closest('[data-orig]')) { const w = WORLDS.find(x => x.id === cur); clearTimeout(saveT); saveT = null; const m = await worldData(w, true); pushUndo(); loadMap(m, false); for (const k of [DRAFT, BASE, PUB]) localStorage.removeItem(k + cur); renderWorlds(); renderPanel(); toast('Original geladen. Mit Rückgängig holst du deine Fassung zurück.'); return; }
  const b = e.target.closest('[data-world]'); if (b) goWorld(b.dataset.world);
};
/* ---------- Ins Spiel übernehmen ---------- */
const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, isPub = id => { const p = get(PUB + id); return !!p && p === hash(get(DRAFT + id) || ''); };
// Die eigene Figur ist erst einmal nur deine; zur Startfigur für alle wird sie nur mit Haken
const ownDesign = (fig = false) => designFile({ style, char: fig ? player.char : design.shipped.char, cam }), figChanged = () => JSON.stringify(player.char) !== JSON.stringify(design.shipped.char);
const designChanged = () => { const own = ownDesign(); return own !== designFile(design.shipped) && hash(own) !== get(PUB + 'design'); };
const openMaps = () => WORLDS.filter(w => w.file && hasDraft(w.id) && !isPub(w.id));
function pubCount() { const n = openMaps().length + (designChanged() ? 1 : 0); $('pubN').textContent = n || ''; }
/* Schon auf der Website angekommen? Dann braucht es den Entwurf nicht mehr. */
async function cleanDrafts() {
  for (const w of WORLDS) if (w.file && hasDraft(w.id)) { try { const live = await (await fetch('../maps/' + w.file, { cache: 'no-cache' })).text(); if (live === get(DRAFT + w.id)) { for (const k of [DRAFT, BASE, PUB]) localStorage.removeItem(k + w.id); ORIG[w.id] = live; } } catch (e) { } }
  if (ownDesign() === designFile(design.shipped)) localStorage.removeItem(PUB + 'design');
  renderWorlds();
}
const pubBox = $('pubBox'), closePub = '<button class="btn" data-close>Schließen</button>';
$('btnPub').onclick = () => { if (saveT) saveNow(); $('modalPub').classList.remove('hidden'); getKey() ? pubList() : pubKey(); };
function pubKey(err = '') {
  pubBox.innerHTML = `<h2>Einmal verbinden</h2><p>Damit der Editor in dein Spiel schreiben darf, braucht er einen Schlüssel von GitHub. Er gilt 90 Tage, danach legst du einen neuen an.</p>
    <ol><li><a href="${KEY_URL}" target="_blank" rel="noopener">Schlüssel bei GitHub anlegen</a> (Name und Rechte sind schon ausgefüllt)</li><li>Bei „Repository access“ wählst du <b>Only select repositories</b> und dann <b>${REPO_NAME}</b></li><li>Ganz unten auf <b>Generate token</b>, dann den Schlüssel kopieren und hier einfügen</li></ol>
    <form id="keyForm"><input class="key" id="keyIn" type="password" autocomplete="off" placeholder="github_pat_…" aria-label="Schlüssel"><label class="keep"><input type="checkbox" id="keyKeep" checked>Auf diesem PC merken. Nur an deinem eigenen PC einschalten.</label>${err ? `<p class="err">${err}</p>` : ''}<div class="acts">${closePub}<button class="btn on" id="keyGo">Verbinden</button></div></form>`;
  $('keyForm').onsubmit = async e => { e.preventDefault(); const k = $('keyIn').value.trim(), keep = $('keyKeep').checked; if (!k) return; $('keyGo').disabled = true; $('keyGo').textContent = 'Prüfe …'; try { await testKey(k); setKey(k, keep); pubList(); } catch (x) { pubKey(x.message); } };
}
function pubList(err = '') {
  const L = openMaps(), d = designChanged(), fig = figChanged();
  if (!L.length && !d) { pubBox.innerHTML = `<h2>Alles übernommen</h2><p>Das Spiel hat schon alle deine Änderungen.</p><div class="acts"><button class="lnk" id="pubOff">Verbindung trennen</button>${closePub}</div>`; bindOff(); return; }
  const noTent = w => { try { return !JSON.parse(get(DRAFT + w.id)).objects.some(o => o.t === 'tent'); } catch (e) { return false; } };
  pubBox.innerHTML = `<h2>Ins Spiel übernehmen</h2><p>Danach haben alle diese Fassung, auch in der App.</p>${L.map(w => `<label class="li"><input type="checkbox" value="${w.id}" checked><span><b>${w.name}</b>${noTent(w) ? '<small class="w">Hier fehlt noch das Zelt.</small>' : '<small>Karte von dir bearbeitet</small>'}</span></label>`).join('')}${d ? '<label class="li"><input type="checkbox" value="design" checked><span><b>Stil und Kamera</b><small>So sieht das Spiel für alle aus</small></span></label>' : ''}${fig ? '<label class="li"><input type="checkbox" value="char"><span><b>Deine Figur als Startfigur</b><small>Ohne Haken bleibt sie nur bei dir</small></span></label>' : ''}
    ${err ? `<p class="err">${err}</p>` : ''}<div class="acts"><button class="lnk" id="pubOff">Verbindung trennen</button>${closePub}<button class="btn on" id="pubGo">Übernehmen</button></div>`;
  bindOff(); $('pubGo').onclick = () => pubRun([...pubBox.querySelectorAll('.li input:checked')].map(i => i.value));
}
const bindOff = () => { $('pubOff').onclick = () => { setKey('', false); pubKey(); }; };
async function pubRun(ids, force = false) {
  if (!ids.length) return; const go = $('pubGo'); if (go) { go.disabled = true; go.textContent = 'Übernehme …'; }
  const maps = WORLDS.filter(w => ids.includes(w.id)), txt = Object.fromEntries(maps.map(w => [w.id, get(DRAFT + w.id)])), own = ids.includes('design') || ids.includes('char') ? ownDesign(ids.includes('char')) : null; let clash = [];
  try {
    await publish(async sha => {
      const files = []; clash = []; let idx = maps.length ? await readFile('maps/index.json', sha) : ''; const I = idx ? JSON.parse(idx) : [];
      for (const w of maps) {
        const old = await readFile('maps/' + w.file, sha), base = get(BASE + w.id); if (old === txt[w.id]) continue;
        if (base && base !== hash(old)) clash.push(w.name); files.push({ path: 'maps/' + w.file, text: txt[w.id] });
        const m = JSON.parse(txt[w.id]), e = I.find(x => x.id === w.id); if (e && m.name) e.name = m.name; if (e && m.waterType) e.waterType = m.waterType;
      }
      const neu = JSON.stringify(I, null, 1); if (maps.length && neu !== idx.trim()) files.push({ path: 'maps/index.json', text: neu });
      if (own) files.push({ path: 'design.json', text: own });
      if (clash.length && !force) { const x = new Error('clash'); x.code = 'clash'; throw x; }
      return files;
    }, 'Map-Editor: ' + [...maps.map(w => w.name), ...(own ? ['Gestaltung'] : [])].join(', '));
  } catch (e) {
    if (e.code === 'clash') { pubBox.innerHTML = `<h2>Kurz nachgefragt</h2><p><b>${clash.join(', ')}</b>: Diese Karte wurde im Spiel geändert, seit du mit deiner Fassung angefangen hast. Deine Fassung ersetzt die andere komplett.</p><div class="acts"><button class="btn" id="pubBack">Zurück</button><button class="btn on" id="pubForce">Meine Fassung nehmen</button></div>`; $('pubBack').onclick = () => pubList(); $('pubForce').onclick = () => { $('pubForce').disabled = true; $('pubForce').textContent = 'Übernehme …'; pubRun(ids, true); }; return; }
    if (!e.code) console.error(e); const t = e.code ? e.message : 'Das hat nicht geklappt. Deine Änderungen sind weiter hier im Editor gespeichert.'; e.code === 'key' || e.code === 'rights' ? (setKey('', false), pubKey(t)) : pubList(t); return;
  }
  for (const w of maps) { localStorage.setItem(PUB + w.id, hash(txt[w.id])); localStorage.setItem(BASE + w.id, hash(txt[w.id])); } if (own) localStorage.setItem(PUB + 'design', hash(ownDesign())); renderWorlds();
  pubBox.innerHTML = `<h2>Übernommen</h2><p id="pubSt">Die Website braucht jetzt etwa ein bis zwei Minuten. Du kannst ruhig weiterbauen.</p><p>Die App holt sich die neue Fassung beim nächsten Start von selbst.</p><div class="acts">${closePub}</div>`;
  const probe = maps[0]; for (let i = 0; probe && i < 30; i++) { await new Promise(r => setTimeout(r, 10000)); try { if (await (await fetch('../maps/' + probe.file + '?t=' + Date.now(), { cache: 'no-store' })).text() === txt[probe.id]) { const p = $('pubSt'); if (p) { p.textContent = 'Ist auf der Website angekommen.'; p.className = 'ok'; } toast('Deine Karten sind jetzt im Spiel'); break; } } catch (e) { } }
}
const stepWorld = d => { const i = WORLDS.findIndex(w => w.id === cur); goWorld(WORLDS[(i + d + WORLDS.length) % WORLDS.length].id); };

function loadMap(m, frame = true) {
  map = m; S.brook = -1; world.setWaves(0.034, 0.06); select(null); world.setLook(style.look); world.decoDensity = style.deco; world.tile = style.tile; world.setMap(map); drawBorder(); useStyle();
  $('mapName').value = map.name; $('mapScene').value = map.scene;
  if (frame) frameCamera();
}
function frameCamera(k = 1) {
  controls.target.set(map.w / 2, 0, map.h / 2);
  const d = Math.max(map.w, map.h) * 0.95 * k;
  camera.position.set(map.w / 2 + d * 0.35, d * 0.75, map.h / 2 + d * 0.65);
  camera.fov = 40; camera.updateProjectionMatrix(); controls.update();
}

$('mapName').addEventListener('input', e => { map.name = e.target.value || 'Ohne Namen'; save(); });
$('btnSave').onclick = () => {
  download(encodeMap(map), (map.name || 'map').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.json'); toast('Map exportiert');
};
// Öffnen: Datei vom PC in die gerade gewählte Welt laden
$('btnOpen').onclick = () => $('file').click();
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
  if (!p || (p.y < WATER_Y && world.waterAt(Math.floor(p.x), Math.floor(p.z)))) { if (ray.ray.intersectPlane(plane, tmp)) p = tmp.clone(); }
  return p;
}

// Pinselring, der sich an das Gelände anlegt
const RN = 56, cursor = new THREE.LineLoop(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(RN * 3), 3)), new THREE.LineBasicMaterial({ color: '#ffffff', depthTest: false, transparent: true, opacity: 0.95 }));
cursor.renderOrder = 10; cursor.visible = false; cursor.frustumCulled = false; scene.add(cursor);
const cursor2 = new THREE.LineLoop(cursor.geometry, new THREE.LineBasicMaterial({ color: '#10131a', depthTest: false, transparent: true, opacity: 0.6 })); cursor2.position.y = -0.035; cursor2.renderOrder = 9; cursor2.frustumCulled = false; cursor.add(cursor2);
function placeRing(p, R, col) { const a = cursor.geometry.attributes.position; for (let i = 0; i < RN; i++) { const w = i / RN * 6.2832, x = p.x + Math.cos(w) * R, z = p.z + Math.sin(w) * R; a.setXYZ(i, x, Math.max(world.heightAt(x, z), world.waterAt(Math.floor(x), Math.floor(z)) ? WATER_Y : -9) + 0.07, z); } a.needsUpdate = true; cursor.material.color.set(col); }
const border = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#ffe08a', depthTest: false, transparent: true, opacity: 0.85 })); border.renderOrder = 8; border.frustumCulled = false; scene.add(border);
function drawBorder() { // gestrichelt, legt sich an das Gelände an
  const p = [], seg = (x0, z0, x1, z1) => { const n = Math.hypot(x1 - x0, z1 - z0); for (let i = 0; i + 0.6 <= n; i++) for (const k of [i, i + 0.6]) { const x = x0 + (x1 - x0) * k / n, z = z0 + (z1 - z0) * k / n; p.push(x, Math.max(world.heightAt(x, z), WATER_Y) + 0.1, z); } }; const { w, h } = map;
  seg(0, 0, w, 0); seg(w, 0, w, h); seg(w, h, 0, h); seg(0, h, 0, 0); border.geometry.dispose(); border.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
}
const ghostMat = new THREE.MeshToonMaterial({ vertexColors: true, transparent: true, opacity: 0.62, gradientMap: world.grad, depthWrite: false });
let ghost = null;
const selBox = new THREE.BoxHelper(undefined, '#ffd166'); selBox.visible = false; scene.add(selBox);

function brushRadius() { return S.size * 0.5 + 0.25; }
function randomizeGhost() { S.ghostRot = Math.random() * Math.PI * 2; S.ghostScale = 0.85 + Math.random() * 0.35; }

function updateGhost() {
  if (ghost) { scene.remove(ghost); ghost = null; }
  const b = S.brush[S.tool];
  if (!isObj(b) || S.testing || S.preview || !(S.tool in TOOL_OBJS)) return;
  ghost = world.makeProp({ t: b, x: 0, z: 0, r: S.ghostRot, s: S.ghostScale, len: ghostLen(b) }, ghostMat);
  ghost.visible = false; scene.add(ghost);
}
const ghostLen = t => t === 'dock' ? S.dockLen : OBJECTS[t]?.len ? Math.max(OBJECTS[t].len[0], Math.min(OBJECTS[t].len[1], S.objLen)) : undefined;
function objValid(t, x, z) {
  const c = cellOf(map, Math.floor(x), Math.floor(z)); if (!c || c.rim && OBJECTS[t].unique) return false;
  const wet = world.waterAt(Math.floor(x), Math.floor(z)), info = OBJECTS[t];
  if (info.onWater === 'any') return true;
  if (info.onWater) return wet;
  if (wet) return false;
  return true;
}

function paintAt(p) {
  const b = S.brush[S.tool], R = brushRadius(), cx = p.x, cz = p.z;
  const x0 = Math.floor(cx - R), x1 = Math.floor(cx + R), z0 = Math.floor(cz - R), z1 = Math.floor(cz + R);
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
    const d = Math.hypot(x + 0.5 - cx, z + 0.5 - cz);
    if (d > R) continue;
    if (S.soft && S.size > 1 && d > R * 0.55) { const k = 1 - (d - R * 0.55) / (R * 0.45); if (vnoise(x * 0.45, z * 0.45, strokeSeed) > k * 0.9 + 0.05) continue; }
    paintCell(x, z, b);
  }
  dirty = true;
}
function nearLand(x, z, r) { for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) { const nx = x + dx, nz = z + dz; const c = cellOf(map, nx, nz); if (!c || !c.A.water[c.i]) return true; } return false; }
function paintCell(x, z, b) {
  const c = cellOf(map, x, z); if (!c) return; if (c.rim) ownRim(map); const { A, i } = c; A.deco[i] &= ~DECO.BARE; // neu gemalt: hier darf wieder etwas wachsen
  if (map.gone.size) for (const k of map.gone) { const c = k.indexOf(','), X = k.slice(0, c) / 20, Z = k.slice(c + 1) / 20; if (X >= x && X < x + 1 && Z >= z && Z < z + 1) map.gone.delete(k); }
  switch (b) {
    case 'lawn': case 'meadow': case 'path': case 'thicket': case 'forest': case 'pines': case 'bees': case 'gravel': case 'rock': case 'dune': case 'moor': case 'heath': case 'firn': case 'chalk':
      if (A.water[i]) return; A.ground[i] = G[{ lawn: 'LAWN', meadow: 'MEADOW', path: 'PATH', thicket: 'THICKET', forest: 'FOREST', pines: 'PINES', bees: 'BEES', gravel: 'GRAVEL', rock: 'ROCK', dune: 'DUNE', moor: 'MOOR', heath: 'HEATH', firn: 'FIRN', chalk: 'CHALK' }[b]];
      if (b === 'path' || b === 'gravel') A.deco[i] &= ~DECO.REEDS; break;
    case 'water': A.water[i] = 1; if (A.ground[i] !== G.LAWN && A.ground[i] !== G.SAND && A.ground[i] !== G.MEADOW && A.ground[i] !== G.ROCK && A.ground[i] !== G.CHALK && A.ground[i] !== G.MOOR) A.ground[i] = A.ground[i] === G.DUNE ? G.SAND : G.LAWN; if (A.elev[i] > 0) A.elev[i] = 0; break;
    case 'land': A.water[i] = 0; A.deco[i] &= ~DECO.LILIES; break;
    case 'sand': A.ground[i] = G.SAND; A.deco[i] &= ~DECO.REEDS; break;
    case 'reeds': if (A.water[i] ? nearLand(x, z, 2) : world.nearWaterCell(x, z)) A.deco[i] |= DECO.REEDS; break;
    case 'lilies': if (A.water[i]) A.deco[i] |= DECO.LILIES; break;
    case 'cleardeco': A.deco[i] = A.water[i] ? DECO.BARE : 0; break;
  }
}
/* Löschpinsel: Objekte und alle Pflanzen im Wasser, auf Wunsch auch gemalten Wald, Gras und Blumen */
let erasing = null;
function eraseAt(p, R = S.esize * 0.5 + 0.25) {
  if (world.outside(p.x, p.z) > 0 || world.outside(p.x + R + 1, p.z + R + 1) || world.outside(p.x - R - 1, p.z - R - 1)) { if (map.rim.objects.some(o => Math.hypot(o.x - p.x, o.z - p.z) <= R + 0.9)) ownRim(map); }
  const gone = new Set(map.objects.filter(o => Math.hypot(o.x - p.x, o.z - p.z) <= R + Math.min(0.9, (OBJECTS[o.t].radius || 0.2) * 0.5)));
  if (gone.size) { map.objects = map.objects.filter(o => !gone.has(o)); if (gone.has(S.selected)) select(null); for (const g of [...world.propGroup.children]) if (gone.has(g.userData.prop)) world.propGroup.remove(g); if (erasing) erasing.n += gone.size; }
  for (let z = Math.floor(p.z - R); z <= Math.floor(p.z + R); z++) for (let x = Math.floor(p.x - R); x <= Math.floor(p.x + R); x++) {
    if (Math.hypot(x + 0.5 - p.x, z + 0.5 - p.z) > R) continue; const c = cellOf(map, x, z); if (!c) continue; if (c.rim) ownRim(map); const { A, i } = c, g = A.ground[i];
    const keep = A.water[i] || S.egrass ? DECO.BARE : A.deco[i] & DECO.BARE; // im Wasser auch das von selbst Gewachsene, an Land nur mit Schalter
    if (A.deco[i] !== keep) { A.deco[i] = keep; dirty = true; if (erasing) erasing.n++; }
    if (S.eforest && (g === G.THICKET || g === G.FOREST || g === G.PINES)) { A.ground[i] = G.MEADOW; dirty = true; if (erasing) erasing.n++; }
  }
}
function eraseTo(p) { const L = erasing.last, d = Math.hypot(p.x - L.x, p.z - L.z), st = Math.max(0.4, S.esize * 0.3); for (let s = st; s < d; s += st) eraseAt({ x: L.x + (p.x - L.x) * s / d, z: L.z + (p.z - L.z) * s / d }); eraseAt(p); erasing.last = p; }

/* Höhen: arbeitet mit Kommazahlen, gespeichert wird in 10-cm-Stufen */
let sculpt = null;
function sculptStart(p) { sculpt = { f: new Map([[map, Float32Array.from(map.elev)], [map.rim, Float32Array.from(map.rim.elev)]]), p, target: 0 }; const c = cellOf(map, Math.floor(p.x), Math.floor(p.z)); sculpt.target = c ? c.A.elev[c.i] : 0; sculptStep(0.05); }
function sculptStep(dt) {
  const b = S.brush.height, { f, p } = sculpt, R = Math.max(0.9, S.size * 0.5 + 0.4), k = S.force * dt * 5.5, at = (x, z) => { const c = cellOf(map, x, z); return c && f.get(c.A)[c.i]; }, set = [];
  for (let z = Math.floor(p.z - R); z <= Math.floor(p.z + R); z++) for (let x = Math.floor(p.x - R); x <= Math.floor(p.x + R); x++) {
    const d = Math.hypot(x + 0.5 - p.x, z + 0.5 - p.z) / R; if (d >= 1) continue; const c = cellOf(map, x, z); if (!c) continue; const e = 1 - d * d, q = e * e; let v = f.get(c.A)[c.i];
    if (b === 'up') v += k * q; else if (b === 'down') v -= k * q;
    else if (b === 'flat') v += (sculpt.target - v) * Math.min(1, k * 0.35 * Math.min(1, e * 1.6)); else if (b === 'zero') v += -v * Math.min(1, k * 0.5 * Math.min(1, e * 1.6));
    else { let s = 0, n = 0; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const w = at(x + dx, z + dz); if (w === null) continue; s += w; n++; } v += (s / n - v) * Math.min(1, k * 0.5 * q); }
    set.push([c, Math.max(ELEV_MIN, Math.min(ELEV_MAX, v))]);
  }
  for (const [c, v] of set) { if (c.rim) ownRim(map); f.get(c.A)[c.i] = v; c.A.elev[c.i] = Math.round(v); }
  dirty = true;
}

/* Vorschaubilder der Regionen-Objekte: einmal aus dem echten Modell gerendert */
const thumbs = {}; let thumbEnv = null;
function thumb(t) {
  if (thumbs[t]) return thumbs[t];
  try {
    const N = 96, E = thumbEnv || (thumbEnv = { s: new THREE.Scene(), c: new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100), rt: new THREE.WebGLRenderTarget(N, N) });
    if (!E.s.children.length) { E.s.add(new THREE.HemisphereLight('#ffffff', '#99a488', 3)); const l = new THREE.DirectionalLight('#fff4dc', 3.6); l.position.set(3, 6, 5); E.s.add(l); }
    const g = world.makeProp({ t, x: 0, z: 0, r: 0, s: 1, len: OBJECTS[t].len ? Math.round((OBJECTS[t].len[0] + 6) / 2) : undefined }); g.position.set(0, 0, 0); g.rotation.y = -0.5; for (const c of [...g.children]) if (!c.isMesh || c.material.blending === THREE.AdditiveBlending) g.remove(c); E.s.add(g);
    const box = new THREE.Box3().setFromObject(g), c = box.getCenter(new THREE.Vector3()), R = box.getSize(new THREE.Vector3()).length() * 0.385; E.c.left = E.c.bottom = -R; E.c.right = E.c.top = R; E.c.updateProjectionMatrix(); E.c.position.set(c.x + 6, c.y + 7, c.z + 16); E.c.lookAt(c);
    const old = renderer.getRenderTarget(), cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha(), sh = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; world.uOcc.value = 0; renderer.setRenderTarget(E.rt); renderer.setClearColor('#000', 0); renderer.clear(); renderer.render(E.s, E.c);
    const d = new Uint8Array(N * N * 4); renderer.readRenderTargetPixels(E.rt, 0, 0, N, N, d); renderer.setRenderTarget(old); renderer.setClearColor(cc, ca); renderer.shadowMap.autoUpdate = sh; E.s.remove(g);
    const cv = document.createElement('canvas'); cv.width = cv.height = N; const x = cv.getContext('2d'), I = x.createImageData(N, N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = ((N - 1 - j) * N + i) * 4, o = (j * N + i) * 4; for (let k = 0; k < 3; k++) I.data[o + k] = Math.min(255, 255 * Math.pow(d[a + k] / 255, 1 / 2.2)); I.data[o + 3] = d[a + 3] ? 255 : 0; } x.putImageData(I, 0, 0);
    return thumbs[t] = `<img alt="" src="${cv.toDataURL()}" style="width:100%;height:100%;display:block;background:#2e3440">`;
  } catch (e) { return thumbs[t] = sw('#2e3440'); }
}

let rebuildCost = 20;
function rebuildWorld(final) {
  const t0 = performance.now();
  const auto = !map.rim?.own; world.rebuildTerrain(); if (final && auto) world.rebuildProps(); if (final || !sculpt) world.rebuildDeco(); // beim Formen erst am Ende neu bepflanzen
  for (const g of world.propGroup.children) world.placeProp(g, g.userData.prop);
  if (final) { world._fliesPlaced = false; world._beesPlaced = false; }
  drawBorder(); lastRebuild = performance.now(); rebuildCost = lastRebuild - t0; dirty = false;
}

canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerdown', e => {
  if (S.testing || S.preview || e.altKey) return;
  if (e.button === 2) { const p = pick(e); if (!p || painting || dragging || scattering || sculpt || brooking) return;
    if (S.tool === 'water' && world.brook && world.brook.isBed(Math.floor(p.x), Math.floor(p.z))) { let bi = -1, bd = 1e9; world.brook.runs.forEach(q => q.P.forEach(a => { const d = Math.hypot(a[0] - p.x, a[1] - p.z); if (d < bd) { bd = d; bi = q.n; } })); if (bi >= 0) { brookDel(bi); return; } }
    pushUndo(); erasing = { last: p, n: 0 }; hit = p; eraseAt(p); canvas.setPointerCapture(e.pointerId); return; }
  if (e.button !== 0 || erasing) return;
  const p = pick(e); if (!p) return;
  if (S.tool === 'height') { pushUndo(); sculptStart(p); canvas.setPointerCapture(e.pointerId); return; }
  const b = S.brush[S.tool];
  if (S.tool === 'select') {
    const T = ray.intersectObject(world.terrainPick, false)[0]; let o = pickObject(e); const c = pickDeco(o ? S.pickD - 0.4 : (T ? T.distance : 400) + (world.waterAt(Math.floor(p.x), Math.floor(p.z)) ? 6 : 0.6));
    if (c && !(o && GRASS.has(c.k))) o = null; select(o); selectDeco(o ? null : c);
    if (o && map.rim.objects.includes(o)) { pushUndo(); ownRim(map); undoStack.pop(); }
    if (o) { pushUndo(); dragging = { dx: o.x - p.x, dz: o.z - p.z, moved: false }; canvas.setPointerCapture(e.pointerId); }
    renderPanel(); return;
  }
  if (!(S.tool in TOOL_OBJS)) return;
  if (b === 'bach') { brooking = [[p.x, p.z]]; canvas.setPointerCapture(e.pointerId); return; }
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
  if (erasing) { if (hit) eraseTo(hit); return; }
  if (brooking) { if (hit) { const l = brooking[brooking.length - 1]; if (Math.hypot(hit.x - l[0], hit.z - l[1]) > 0.35) { brooking.push([hit.x, hit.z]); brookDraw(); } } return; }
  if (sculpt) { if (hit) sculpt.p = hit; return; }
  if (scattering && hit) { if (Math.hypot(hit.x - scattering.last.x, hit.z - scattering.last.z) > brushRadius() * 0.9) { scatterAt(S.brush[S.tool], hit); scattering.last = hit; } }
  if (painting && hit) {
    const d = Math.hypot(hit.x - lastCell.x, hit.z - lastCell.z), step = Math.max(0.4, brushRadius() * 0.5);
    for (let s = step; s < d; s += step) { const t = s / d; paintAt({ x: lastCell.x + (hit.x - lastCell.x) * t, z: lastCell.z + (hit.z - lastCell.z) * t }); }
    paintAt(hit); lastCell = hit;
  }
  if (dragging && hit && S.selected) {
    const o = S.selected; const q = OBJECTS[o.t].unique ? 0 : RIM; o.x = Math.min(map.w + q - 0.2, Math.max(0.2 - q, hit.x + dragging.dx)); o.z = Math.min(map.h + q - 0.2, Math.max(0.2 - q, hit.z + dragging.dz)); dragging.moved = true;
    const g = world.propGroup.children.find(c => c.userData.prop === o); if (g) { world.placeProp(g, o); selBox.setFromObject(g); }
  }
});
const endStroke = () => {
  if (erasing) { const n = erasing.n; erasing = null; if (!n) { undoStack.pop(); updUndo(); } else { if (dirty) rebuildWorld(true); world.rebuildProps(); save(); if (S.tool === 'camp') renderPanel(); } }
  if (brooking) brookEnd();
  if (sculpt) { sculpt = null; rebuildWorld(true); save(); }
  if (scattering) { scattering = null; save(); }
  if (painting) { painting = false; rebuildWorld(true); save(); }
  if (dragging) { if (!dragging.moved) undoStack.pop(), updUndo(); dragging = null; save(); }
};
canvas.addEventListener('pointerup', endStroke);
canvas.addEventListener('pointercancel', endStroke);
canvas.addEventListener('pointerleave', () => { hit = null; });

function placeObject(t, p) {
  if (!objValid(t, p.x, p.z)) { toast(OBJECTS[t].unique && world.outside(p.x, p.z) > 0 ? 'Das Zelt muss im Spielbereich stehen' : OBJECTS[t].onWater ? 'Das gehört aufs Wasser' : 'Hier ist Wasser – bitte an Land setzen'); return; }
  pushUndo();
  if (OBJECTS[t].unique) map.objects = map.objects.filter(o => o.t !== t);
  const o = { t, x: p.x, z: p.z, r: S.ghostRot, s: S.ghostScale };
  if (hasLen(t)) o.len = ghostLen(t);
  map.objects.push(o); world.rebuildProps(); save();
  if (OBJECTS[t].natural) { randomizeGhost(); updateGhost(); }
  if (t === 'tent') renderPanel();
}

/* Automatisch gestreute Pflanzen und Steine anfassen: das vorderste getroffene Stück, Gras nur, wenn sonst nichts da ist */
const GRASS = new Set(['tuft', 'tall', 'dunegrass', 'gravel', 'heather', 'foam']);
function pickDeco(max) {
  let best = null; for (const h of ray.intersectObjects(Object.values(world.inst).filter(im => im.visible && im.userData.model !== 'foam'), false)) {
    if (h.distance > max) break; const k = h.object.userData.model, it = h.object.userData.items?.[h.instanceId]; if (!it) continue; const c = { k, it, im: h.object, i: h.instanceId, d: h.distance }; if (!GRASS.has(k)) return c; best = best || c;
  } return best;
}
const pickMesh = new THREE.Mesh(), pickM = new THREE.Matrix4(); pickMesh.matrixAutoUpdate = false;
function selectDeco(c) {
  S.deco = c; if (!c) return; S.selected = null; c.im.getMatrixAt(c.i, pickM); pickMesh.geometry = c.im.geometry; pickMesh.matrix.copy(pickM); pickMesh.matrixWorld.copy(pickM); if (!c.im.geometry.boundingBox) c.im.geometry.computeBoundingBox();
  selBox.setFromObject(pickMesh); selBox.visible = true;
}
function decoAction(a) {
  const c = S.deco; if (!c) return; pushUndo(); let n = 1;
  if (a === 'delAll') { n = 0; for (const im of Object.values(world.inst)) if (im.userData.model === c.k) for (const it of im.userData.items || []) { map.gone.add(decoKey(it[0], it[2])); n++; } } else map.gone.add(decoKey(c.it[0], c.it[2]));
  S.deco = null; selBox.visible = false; world.rebuildDeco(); save(); renderPanel(); toast(a === 'delAll' ? `${n}-mal ${decoName(c.k)} entfernt` : `${decoName(c.k)} entfernt`);
}
function pickObject(e) {
  const hs = ray.intersectObjects(world.propGroup.children, true);
  for (const h of hs) { let o = h.object; while (o && !o.userData.prop) o = o.parent; if (o) { S.pickD = h.distance; return o.userData.prop; } }
  return null;
}
function select(o) {
  S.selected = o; S.deco = null;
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
  const LL = OBJECTS[o.t].len || [2, 12];
  if (a === 'lenP') o.len = Math.min(LL[1], (o.len || 4) + 1);
  if (a === 'lenM') o.len = Math.max(LL[0], (o.len || 4) - 1);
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
  if (k === 'escape') { if (S.preview) { if (S.tool === 'char') setTool('ground'); else { setPreview(''); renderPanel(); } } else { select(null); renderPanel(); } document.querySelectorAll('.modal').forEach(m => m.classList.add('hidden')); }
  if ('1234567890'.includes(k) && k.length === 1) setTool(['ground', 'water', 'height', 'region', 'camp', 'select', 'light', 'camera', 'look', 'char'][(+k + 9) % 10]);
  if (k === 'pagedown' || k === 'pageup') { e.preventDefault(); stepWorld(k === 'pagedown' ? 1 : -1); }
  if (k === 't') startTest(); if (k === 'r') setTool('rim');
  if (k === '[' || k === ']') { S.size = Math.max(1, Math.min(S.tool === 'height' ? 20 : 12, S.size + (k === ']' ? 1 : -1))); const r = $('bsize'); if (r) { r.value = S.size; $('bsizeO').textContent = S.size; } }
  const b = S.brush[S.tool];
  if (k === 'q' || k === 'e') {
    const d = (k === 'q' ? 1 : -1) * Math.PI / 12;
    if (S.tool === 'select' && S.selected) selAction(k === 'q' ? 'rotL' : 'rotR');
    else if (isObj(b)) { S.ghostRot += d; updateGhost(); }
  }
  if (k === '+' || k === '=' || k === '-' || k === '_') {
    const up = k === '+' || k === '=';
    if (S.tool === 'select' && S.selected) selAction(hasLen(S.selected.t) ? (up ? 'lenP' : 'lenM') : (up ? 'scP' : 'scM'));
    else if (b === 'dock') { S.dockLen = Math.max(2, Math.min(12, S.dockLen + (up ? 1 : -1))); const r = $('dlen'); if (r) { r.value = S.dockLen; $('dlenO').textContent = S.dockLen + ' m'; } updateGhost(); }
    else if (OBJECTS[b]?.len) { S.objLen = Math.max(OBJECTS[b].len[0], Math.min(OBJECTS[b].len[1], S.objLen + (up ? 1 : -1))); renderPanel(); }
    else if (isObj(b)) { S.ghostScale = Math.max(0.4, Math.min(2.5, S.ghostScale * (up ? 1.1 : 1 / 1.1))); updateGhost(); }
  }
  if (k === 'delete' || k === 'backspace') { if (S.selected) selAction('del'); else if (S.deco) decoAction('del'); }
});
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

/* ------------------------------------------------------------------ */
/* Spielkamera                                                         */
/* ------------------------------------------------------------------ */
const saved = { pos: new THREE.Vector3(), target: new THREE.Vector3(), fov: 40 }, _foc = new THREE.Vector3(), pvFocus = new THREE.Vector3();
let pvT = 0, pvStuck = 0, pvTurn = 0;
function shoreSpot() { // bester Angelplatz: viel Wasser voraus
  let best = null;
  for (let z = 1; z < map.h - 1; z++) for (let x = 1; x < map.w - 1; x++) { if (!player.canStand(x + 0.5, z + 0.5)) continue; for (const [a, c] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) { let n = 0; for (let d = 1; d < 9; d++) if (world.isWaterPoint(x + 0.5 + a * d, z + 0.5 + c * d)) n++; if (!best || n > best[0]) best = [n, x + 0.5, z + 0.5, Math.atan2(a, c)]; } }
  return best && best[0] > 1 ? best : null;
}
/* Live-Vorschau: 'walk' (Figur läuft von selbst), 'fish' (Angel-Ansicht), 'char' (Figur von vorn) */
function setPreview(mode) {
  if (mode === S.preview) return; const was = S.preview; S.preview = mode;
  if (mode) {
    if (!was) { saved.pos.copy(camera.position); saved.target.copy(controls.target); saved.fov = camera.fov; }
    controls.enabled = false; cursor.visible = false; if (ghost) ghost.visible = false; selBox.visible = false;
    player.spawn(); player.pose = null; player.camFocus = null; player.lock = mode !== 'walk'; player.mode = mode === 'char' ? 'free' : mode === 'fish' ? 'fish' : 'walk'; player.freeSide = -0.55; player.freeYaw = 20; pvT = pvStuck = 0;
    if (mode === 'fish') { const s = shoreSpot(); if (s) { [, player.x, player.z, player.rot] = s; } let d = 1; while (d < 6 && world.isWaterPoint(player.x + Math.sin(player.rot) * (d + 1), player.z + Math.cos(player.rot) * (d + 1))) d++; pvFocus.set(player.x + Math.sin(player.rot) * d, WATER_Y, player.z + Math.cos(player.rot) * d); player.camFocus = pvFocus; player.pose = { arm: -0.95, elbow: -0.35, rod: 2.25, lean: 0.05 }; }
  } else {
    player.hide(); player.lock = false; player.mode = 'walk'; player.pose = null; player.camFocus = null;
    camera.position.copy(saved.pos); controls.target.copy(saved.target); camera.fov = saved.fov; camera.updateProjectionMatrix(); controls.enabled = true; controls.update();
  }
  updateGhost(); updateHints();
}
function updatePreview(dt) {
  pvT += dt; const I = player.input; I.x = I.z = 0; I.run = false;
  if (S.preview === 'walk') { // Kurven laufen, an Hindernissen wenden, ab und zu stehen und rennen
    const px = player.x, pz = player.z, ph = pvT % 14;
    if (pvTurn > 0) { pvTurn -= dt; I.x = 1; I.z = 0.15; } else if (ph < 11.5) { I.z = -1; I.x = Math.sin(pvT * 0.8) * 0.75; I.run = ph > 6 && ph < 9; }
    player.update(dt, camera, cam); const mv = Math.hypot(player.x - px, player.z - pz); if ((I.z || I.x) && mv < player.speed * dt * 0.35) pvStuck += dt; else pvStuck = Math.max(0, pvStuck - dt); if (pvStuck > 0.25) { pvStuck = 0; pvTurn = 0.9 + Math.random() * 0.8; }
  } else player.update(dt, camera, cam);
}

/* ------------------------------------------------------------------ */
/* Testlauf                                                            */
/* ------------------------------------------------------------------ */
const player = new Player(world, scene, world.grad, design.char);
let camAtStart = null, lastPrompt = '', testDrag = null, shN = 0;
const syncCamPanel = bindCameraPanel($('camPanel'), () => cam, () => saveDesign('cam', cam)), syncPanelCam = bindCameraPanel(panel, () => cam, () => { saveDesign('cam', cam); if (!S.preview && !S.testing) { setPreview('walk'); renderPanel(); } });
function startTest() {
  if (S.testing) return;
  if (S.tool === 'char') setTool('ground'); setPreview('');
  S.testing = true; document.body.classList.add('testing'); $('test').classList.remove('hidden');
  saved.pos.copy(camera.position); saved.target.copy(controls.target); saved.fov = camera.fov;
  controls.enabled = false; cursor.visible = false; selBox.visible = false; if (ghost) ghost.visible = false;
  camAtStart = { ...cam }; $('camPanel').innerHTML = cameraPanelHTML(cam); player.mode = 'walk'; player.lock = false;
  player.spawn();
  $('testInfo').textContent = `${map.name} · ${LIGHTS[map.light].name}`;
}
function stopTest() {
  S.testing = false; document.body.classList.remove('testing'); $('test').classList.add('hidden'); $('prompt').classList.add('hidden'); lastPrompt = '';
  player.hide(); camera.position.copy(saved.pos); controls.target.copy(saved.target); camera.fov = saved.fov; camera.updateProjectionMatrix();
  controls.enabled = true; controls.update(); select(S.selected); updateGhost();
  if (camAtStart && JSON.stringify(camAtStart) !== JSON.stringify(cam)) toast('Neue Spielkamera gespeichert');
  if (S.tool === 'camera') renderPanel();
}
$('btnTest').onclick = startTest; $('btnExit').onclick = stopTest;
$('camReset').onclick = () => { if (camAtStart) { Object.assign(cam, camAtStart); syncCamPanel(); saveDesign('cam', cam); } };
// Im Spielblick (Testlauf und Vorschau): ziehen dreht und neigt, Mausrad holt die Kamera näher oder schiebt sie weg. Alles landet direkt in den Reglern.
const inGameView = () => S.testing || !!S.preview, camLim = (k, v) => normalizeCam({ ...cam, [k]: v })[k];
let camT = 0; function camEdited() { syncCamPanel(); syncPanelCam(); clearTimeout(camT); camT = setTimeout(() => saveDesign('cam', cam), 250); }
canvas.addEventListener('pointerdown', e => { if (inGameView()) { testDrag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); } });
canvas.addEventListener('pointermove', e => {
  if (!testDrag) return; const dx = e.clientX - testDrag.x, dy = e.clientY - testDrag.y; testDrag = { x: e.clientX, y: e.clientY };
  if (S.preview === 'char') { player.freeYaw = (player.freeYaw || 0) - dx * 0.6; return; }
  const fish = player.mode === 'fish', pk = fish ? 'fishPitch' : 'pitch'; const p0 = cam[pk]; cam[pk] = camLim(pk, p0 + dy * 0.2); player.view.pitch += cam[pk] - p0;
  if (fish) { const a0 = cam.fishAngle; cam.fishAngle = camLim('fishAngle', a0 - dx * 0.3); player.view.yaw += cam.fishAngle - a0; } else player.look -= dx * 0.4;
  if (dy || fish) camEdited();
});
canvas.addEventListener('pointerup', () => { testDrag = null; }); canvas.addEventListener('pointercancel', () => { testDrag = null; });
canvas.addEventListener('wheel', e => {
  if (!inGameView() || S.preview === 'char') return; e.preventDefault(); const k = player.mode === 'fish' ? 'fishDist' : 'dist', d0 = cam[k];
  cam[k] = camLim(k, d0 * Math.exp(Math.max(-120, Math.min(120, e.deltaY * (e.deltaMode ? 30 : 1))) * 0.0011)); player.view.dist *= cam[k] / d0; camEdited();
}, { passive: false });
function updateTest(dt) {
  let ix = 0, iz = 0;
  if (keys.w || keys.arrowup) iz -= 1; if (keys.s || keys.arrowdown) iz += 1;
  if (keys.a || keys.arrowleft) ix -= 1; if (keys.d || keys.arrowright) ix += 1;
  if (keys.q || keys.e) player.look += (keys.q ? 1 : -1) * 90 * dt;
  player.input.x = ix; player.input.z = iz; player.input.run = !!keys.shift;
  const msg = player.update(dt, camera, cam);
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
  if (sculpt) sculptStep(dt);
  if (dirty && now - lastRebuild > Math.max(60, rebuildCost * 2)) rebuildWorld(false);
  if (S.testing) updateTest(dt);
  else if (S.preview) {
    updatePreview(dt);
  } else {
    // WASD-Kamerafahrt
    let mx = 0, mz = 0;
    if (keys.w) mz -= 1; if (keys.s) mz += 1; if (keys.a) mx -= 1; if (keys.d) mx += 1;
    if (mx || mz) {
      const off = new THREE.Vector3().subVectors(camera.position, controls.target), yaw = Math.atan2(off.x, off.z), sp = off.length() * 0.9 * dt;
      const vx = (mx * Math.cos(yaw) + mz * Math.sin(yaw)) * sp, vz = (-mx * Math.sin(yaw) + mz * Math.cos(yaw)) * sp;
      camera.position.x += vx; camera.position.z += vz; controls.target.x += vx; controls.target.z += vz;
    }
    const ar = (keys.arrowleft ? 1 : 0) - (keys.arrowright ? 1 : 0), at = (keys.arrowdown ? 1 : 0) - (keys.arrowup ? 1 : 0);
    if (ar || at) { const sp = new THREE.Spherical().setFromVector3(new THREE.Vector3().subVectors(camera.position, controls.target)); sp.theta += ar * dt * 1.6; sp.phi = Math.max(0.08, Math.min(1.5, sp.phi + at * dt)); camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(sp)); }
    controls.update();
    // Cursor & Geist
    const b = S.brush[S.tool];
    const showRing = hit && (erasing || (S.tool in TOOL_OBJS && isPaint(b)) || S.tool === 'height' || (S.scatter && OBJECTS[b]?.natural));
    cursor.visible = !!showRing;
    if (showRing) placeRing(hit, erasing ? S.esize * 0.5 + 0.25 : S.tool === 'height' ? Math.max(0.9, S.size * 0.5 + 0.4) : brushRadius(), erasing ? '#ff5d4d' : S.tool === 'height' ? '#ffd166' : '#ffffff');
    if (S.tool === 'height' && hit && $('hAt')) { const y = world.heightAt(hit.x, hit.z); $('hAt').textContent = ' · ' + (y < -0.1 && world.waterAt(Math.floor(hit.x), Math.floor(hit.z)) ? 'Tiefe ' : 'Höhe ') + Math.abs(y).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' m'; }
    if (ghost) {
      ghost.visible = !!hit && !erasing && !(S.scatter && OBJECTS[b]?.natural);
      if (hit) {
        const o = { t: b, x: hit.x, z: hit.z, r: S.ghostRot, s: S.ghostScale }; world.placeProp(ghost, o);
        const ok = objValid(b, hit.x, hit.z); ghostMat.color.set(ok ? '#ffffff' : '#ff5d5d');
      }
    }
  }
  const live = S.testing || S.preview; border.visible = !live && !S.noLine;
  if (live) world.setFocus(true, _foc.set(player.x, player.y + 0.95, player.z), camera.position, S.preview === 'char'); else world.setFocus(false);
  pix.focusD = camera.position.distanceTo(live ? _foc : controls.target);
  world.update(dt, live ? player.camT : controls.target, camera);
  renderer.shadowMap.autoUpdate = false; if ((shN = (shN + 1) % 3) === 0) renderer.shadowMap.needsUpdate = true; pix.render(scene, camera);
}

/* ------------------------------------------------------------------ */
/* Start                                                               */
/* ------------------------------------------------------------------ */
$('ver').textContent = VERSION;
if (matchMedia('(pointer:coarse)').matches && innerWidth < 600) $('mobile').classList.add('show');
try { WORLDS = await (await fetch('../maps/index.json', { cache: 'no-cache' })).json(); } catch (e) { }
WORLDS.push({ id: 'custom', name: 'Eigene Map' });
let fresh = false;
try { cur = localStorage.getItem(CUR) || (localStorage.getItem(STORE) ? 'custom' : WORLDS[0].id); fresh = !localStorage.getItem(CUR) && !localStorage.getItem(STORE); } catch (e) { }
if (!WORLDS.some(w => w.id === cur)) cur = 'custom';
let startMap; try { startMap = await worldData(WORLDS.find(w => w.id === cur)); } catch (e) { cur = 'custom'; startMap = createStarterMap(); }
loadMap(startMap);
resize(); renderWorlds(); renderPanel(); updUndo(); cleanDrafts();
if (fresh) setTimeout(() => toast('Willkommen! Oben wechselst du zwischen den Welten.'), 400);
requestAnimationFrame(loop);
window.__editor = { S, player, world, get map() { return map; }, camera, controls, startTest, stopTest, setPreview, renderPanel, pix, goWorld, setTool, get cam() { return cam; }, get style() { return style; } };
