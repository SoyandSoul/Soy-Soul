// Angelspiel – gemeinsame Welt-Engine für Map-Editor und Spiel
// Low-Poly-3D mit Toon-Licht, gerendert in niedriger Auflösung (Pixel-Look)
import * as THREE from 'three';
import { PALETTES } from './style.js';
import { groundTexture, patchTerrain } from './groundtex.js';
import { surfaceTexture, patchSurface, S } from './surface.js';
import { neverHide, part, merge, Cyl, Tube, Cone, Box, Ico, Dode, Oct, leafBlob, pineTiers, crossCards, boulder } from './geo.js';
import { classicDecoModels, classicPropGeometry, classicWaterMaterial, classicTerrain } from './classic.js';
import { classicGroundTexture, patchClassicTerrain } from './classicground.js';
import { RIM, emptyRim, fillRim, cellOf } from './rim.js';
import { Streams, streamMaterial } from './stream.js';
import { regionDeco, regionProp, REGION_OBJECTS, regionExtras, updateRegion, isDeck, deckW } from './region.js';

// Weiche Schattenkanten mit 9 statt 17 Abfragen je Bildpunkt; zum Rand der Schattenkarte hin blenden Schatten aus, statt abzureißen
{ const C = THREE.ShaderChunk, s = C.shadowmap_pars_fragment, i = s.indexOf('#if defined( SHADOWMAP_TYPE_PCF )'), j = s.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )', i);
  if (i > 0 && j > i) C.shadowmap_pars_fragment = s.slice(0, i) + `#if defined( SHADOWMAP_TYPE_PCF )
      // 3 × 3 Abfragen mit weichem Übergang (B-Spline): Kanten wandern gleitend statt in Stufen, dünne Schatten bleiben zusammenhängend
      vec2 sp = shadowCoord.xy * shadowMapSize, ts = 1.0 / shadowMapSize, sb = ( floor( sp ) + 0.5 ) * ts, sf = fract( sp ) - 0.5;
      vec2 w0 = 0.5 * ( 0.5 - sf ) * ( 0.5 - sf ), w1 = 0.75 - sf * sf, w2 = 0.5 * ( 0.5 + sf ) * ( 0.5 + sf ); vec3 wx = vec3( w0.x, w1.x, w2.x ), sr; float sz = shadowCoord.z;
      sr.x = dot( wx, vec3( texture2DCompare( shadowMap, sb - ts, sz ), texture2DCompare( shadowMap, sb + vec2( 0.0, - ts.y ), sz ), texture2DCompare( shadowMap, sb + vec2( ts.x, - ts.y ), sz ) ) );
      sr.y = dot( wx, vec3( texture2DCompare( shadowMap, sb - vec2( ts.x, 0.0 ), sz ), texture2DCompare( shadowMap, sb, sz ), texture2DCompare( shadowMap, sb + vec2( ts.x, 0.0 ), sz ) ) );
      sr.z = dot( wx, vec3( texture2DCompare( shadowMap, sb + vec2( - ts.x, ts.y ), sz ), texture2DCompare( shadowMap, sb + vec2( 0.0, ts.y ), sz ), texture2DCompare( shadowMap, sb + ts, sz ) ) );
      shadow = dot( sr, vec3( w0.y, w1.y, w2.y ) );
      vec2 so = shadowRadius < 1000.0 ? vec2( 0.0 ) : vec2( floor( shadowRadius / 1000.0 ) - 500.0, mod( shadowRadius, 1000.0 ) - 500.0 ) / 1000.0; // Lage der Figur (shadowcache.js)
      shadow = mix( shadow, 1.0, smoothstep( 0.36, 0.455, length( shadowCoord.xy - 0.5 - so ) ) );
    ` + s.slice(j); }

/* ------------------------------------------------------------------ */
/* Datenmodell                                                         */
/* ------------------------------------------------------------------ */
export const G = { LAWN: 0, MEADOW: 1, PATH: 2, SAND: 3, THICKET: 4, FOREST: 5, PINES: 6, GRAVEL: 7, BEES: 8, ROCK: 9, DUNE: 10, MOOR: 11, HEATH: 12, FIRN: 13, CHALK: 14 };
export const BLOCKING = new Set([4, 5, 6]);
export const GRASSY = new Set([0, 1, 8, 11, 12]);
export const SANDY = new Set([3, 7, 9, 10, 14]); // heller Grund unter Wasser, keine Uferböschung
export const GROUND = [
  { id: 0, key: 'lawn',    name: 'Rasen',     color: '#4d8840', walk: true },
  { id: 1, key: 'meadow',  name: 'Wiese',     color: '#6c943f', walk: true },
  { id: 2, key: 'path',    name: 'Erdweg',    color: '#9b7752', walk: true },
  { id: 3, key: 'sand',    name: 'Strand',    color: '#d8c38c', walk: true },
  { id: 4, key: 'thicket', name: 'Gestrüpp',  color: '#34602f', walk: false },
  { id: 5, key: 'forest',  name: 'Laubwald',  color: '#2f5630', walk: false },
  { id: 6, key: 'pines',   name: 'Nadelwald', color: '#2d5131', walk: false },
  { id: 7, key: 'gravel',  name: 'Kies',      color: '#a39e92', walk: true },
  { id: 8, key: 'bees',    name: 'Bienenwiese', color: '#769a41', walk: true },
  { id: 9, key: 'rock',    name: 'Fels',      color: '#8b8d8c', walk: true },
  { id: 10, key: 'dune',   name: 'Dünengras', color: '#d9c790', walk: true },
  { id: 11, key: 'moor',   name: 'Moorboden', color: '#5d5a35', walk: true },
  { id: 12, key: 'heath',  name: 'Heide',     color: '#6f6b45', walk: true },
  { id: 13, key: 'firn',   name: 'Schneefeld', color: '#b9c6d2', walk: true },
  { id: 14, key: 'chalk',  name: 'Kreide',    color: '#dedccc', walk: true }
];
// je Untergrund: trocken/hell, satt/dunkel, Flecken
const VARIANTS = [['#7f9a42', '#347a4c', '#8a8f3a'], ['#99993e', '#3f8248', '#a08f38'], ['#b08a5c', '#7d5c3e', '#8c7a4c'], ['#e6d6a4', '#c4ab74', '#d9b98a'], ['#54803a', '#2c5a3a', '#5f7a34'],
  ['#5a6a30', '#284f34', '#6a5a32'], ['#4a5a34', '#234838', '#5a4c30'], ['#b8b2a2', '#87867f', '#a5987f'], ['#96a045', '#4a8848', '#a3953e'],
  ['#a3a49e', '#6f7378', '#8a8577'], ['#ead9a6', '#c2ae78', '#cbb984'], ['#77703c', '#3e4a30', '#6a4f32'], ['#8a7050', '#54603a', '#8a5a78'], ['#d3dde6', '#9fb1c4', '#c4cfd8'], ['#efeee2', '#c3c4b8', '#d8d2b6']].map(v => v.map(c => new THREE.Color(c)));
export const DECO = { REEDS: 1, LILIES: 2, BARE: 4 }; // BARE: hier streut das Spiel nichts von selbst (Löschpinsel)
// Einzeln entfernte Pflanzen und Steine merkt sich die Map an ihrer Stelle (5 cm genau)
export const decoKey = (x, z) => Math.round(x * 20) + ',' + Math.round(z * 20);
export const DECO_NAMES = { wleaf: 'Schwimmblätter', wup: 'Schwertlilie', lily: 'Seerose', lotus: 'Seerosenblüte', reeds: 'Schilf', weed: 'Unterwasserpflanze', pebble: 'Steinchen', gravel: 'Kieselsteine', shoreRock: 'Stein', sunk: 'Versunkener Ast', shell: 'Muschel', drift: 'Treibholz', tuft: 'Grasbüschel', tall: 'Hohes Gras', flower: 'Blume', stem: 'Wiesenblume', bloom: 'Wiesenblume', clover: 'Klee', daisy: 'Gänseblümchen', leaves: 'Laub', fernD: 'Farn', twig: 'Zweig', mush: 'Pilze', dunegrass: 'Dünengras', cotton: 'Wollgras', heather: 'Heidekraut', alpine: 'Bergblume' };
export const decoName = k => DECO_NAMES[k] || (/^pine/.test(k) ? 'Nadelbaum' : /^oak/.test(k) ? 'Laubbaum' : /^bush/.test(k) ? 'Busch' : 'Pflanze');
export const MARGIN = 24;         // Randstreifen um die Karte (gleich RIM in rim.js): bemalbar, aber nicht begehbar
export const WATER_Y = 0;
export const DOCK_Y = 0.42;
/* Wasserfarben: s = flach, d = tief, k = wie stark. Ohne eigene Wahl entscheidet das Gewässer. Tageszeit und Wetter färben zusätzlich. */
export const WATER_TONES = {
  teich: { name: 'Teichgrün', s: '#5f9468', d: '#1d4a40', k: 0.5 }, see: { name: 'Seeblau', s: '#4f9fae', d: '#12486a', k: 0.45 }, fluss: { name: 'Flussgrün', s: '#7aa98c', d: '#27594f', k: 0.55 },
  alpin: { name: 'Gletschertürkis', s: '#6fdcd0', d: '#0d6f8c', k: 0.75 }, moor: { name: 'Moorbraun', s: '#a8823e', d: '#4d3818', k: 0.88 },
  nordsee: { name: 'Nordsee', s: '#9aae8c', d: '#164352', k: 0.7 }, ostsee: { name: 'Ostsee', s: '#6fd0bc', d: '#0c5068', k: 0.7 }, suedsee: { name: 'Karibik', s: '#7ff0dc', d: '#0a6fae', k: 0.85 }
};
export const waterToneOf = m => WATER_TONES[m.tone] ? m.tone : m.waterType === 'sea' ? (m.scene === 'baltic' ? 'ostsee' : 'nordsee') : m.scene === 'moor' ? 'moor' : { river: 'fluss', alpine: 'alpin', lake: 'see' }[m.waterType] || 'teich';

export const WATER_TYPES = [
  { key: 'puddle', name: 'Tümpel' }, { key: 'pond', name: 'Teich' }, { key: 'lake', name: 'See' },
  { key: 'river', name: 'Fluss' }, { key: 'sea', name: 'Meer' }, { key: 'alpine', name: 'Bergsee' }
];

/* Umgebung hinter dem Rand; fog: Faktor für den Nebel */
export const SCENES = { forest: { name: 'Wald', fog: 1 }, coast: { name: 'Küste', fog: 0.6 }, mountain: { name: 'Berge', fog: 0.62 }, moor: { name: 'Moor', fog: 1.55 }, baltic: { name: 'Ostsee', fog: 0.65 } };
export const ELEV = 0.1, ELEV_MIN = -60, ELEV_MAX = 120, STEEP = 1.02; // ab dieser Steigung (rund 45°) kommt die Figur nicht mehr hoch

export function createMap(w = 48, h = 48) {
  return {
    format: 'angelspiel-map', version: 1, id: '', name: 'Neue Map', level: 1, waterType: 'pond',
    flow: { x: 0, z: 0 }, // Strömung in m/s, nur bei waterType 'river'
    w, h, seed: (Math.random() * 1e9) | 0,
    ground: new Uint8Array(w * h).fill(G.LAWN), water: new Uint8Array(w * h), deco: new Uint8Array(w * h),
    elev: new Int8Array(w * h), // Höhe je Zelle in 10 cm: an Land hoch oder runter, im Wasser flacher oder tiefer
    gone: new Set(), // entfernte Einzelpflanzen, siehe decoKey
    scene: 'forest', // Umgebung hinter dem Kartenrand: forest | coast | mountain | moor
    streams: [], tone: '', // Bäche (stream.js) und eigene Wasserfarbe (WATER_TONES)
    rim: null, rimKind: '', // Randstreifen, siehe rim.js; rimKind: andere Landschaft im Rand als hinter der Karte
    objects: [], light: 'noon',
    camera: { yaw: 35, pitch: 46, dist: 17, fov: 35 },
    look: { ...DEFAULT_LOOK }
  };
}

/* Look: ein Hauptregler (Pixel-Grad 0–10) setzt alle Einzelwerte */
export const LOOK_STEPS = {
  pixel:   [1, 1, 2, 2, 3, 3, 4, 4, 5, 6, 7],
  colors:  [0, 48, 40, 34, 28, 24, 20, 16, 13, 10, 8],   // 0 = volle Farben
  bands:   [16, 10, 7, 5, 4, 4, 3, 3, 3, 2, 2],           // Lichtstufen, 16 = weich
  outline: [0, 0.2, 0.35, 0.45, 0.55, 0.6, 0.7, 0.75, 0.8, 0.9, 1]
};
export const LOOK_NAMES = ['Scharf', 'Sehr detailliert', 'Detailliert', 'Fein', 'Ausgewogen', 'Ausgewogen', 'Retro', 'Retro', 'Grob', 'Sehr pixelig', '8-Bit'];
export const TILE_NAMES = ['', '1 m', '50 cm', '33 cm', '25 cm', '20 cm'];
export function lookFromGrade(t, deco = 1, tile = 3) {
  t = Math.max(0, Math.min(10, Math.round(t)));
  return { grade: t, pixel: LOOK_STEPS.pixel[t], colors: LOOK_STEPS.colors[t], bands: LOOK_STEPS.bands[t], outline: LOOK_STEPS.outline[t], deco, tile };
}
export const DEFAULT_LOOK = lookFromGrade(4);
export function normalizeLook(l) {
  if (!l) return { ...DEFAULT_LOOK };
  if (typeof l.colors !== 'number') { // altes Format v0.1
    const g = Math.max(0, Math.min(10, Math.round(((l.pixel || 3) - 1) * 1.6)));
    const o = lookFromGrade(g); if (l.outline === false) o.outline = 0; if (l.posterize === false) o.colors = 0; o.pixel = l.pixel || o.pixel; o.grade = null; return o;
  }
  return { ...DEFAULT_LOOK, ...l };
}

function rle(arr) {
  const out = []; let v = arr[0], n = 0;
  for (let i = 0; i < arr.length; i++) { if (arr[i] === v) n++; else { out.push(v + 'x' + n); v = arr[i]; n = 1; } }
  out.push(v + 'x' + n); return out.join(',');
}
function unrle(str, len, T = Uint8Array) {
  const a = new T(len); let p = 0;
  for (const part of str.split(',')) { const [v, n] = part.split('x').map(Number); a.fill(v, p, p + n); p += n; }
  return a;
}
export function encodeMap(m) {
  return JSON.stringify({
    format: m.format, version: m.version, id: m.id || '', name: m.name, level: m.level, waterType: m.waterType,
    flow: { x: +(+(m.flow?.x) || 0).toFixed(3), z: +(+(m.flow?.z) || 0).toFixed(3) },
    w: m.w, h: m.h, seed: m.seed, light: m.light, camera: m.camera, look: m.look,
    ground: rle(m.ground), water: rle(m.water), deco: rle(m.deco),
    ...(m.elev && m.elev.some(v => v) ? { elev: rle(m.elev) } : {}), ...(m.scene && m.scene !== 'forest' ? { scene: m.scene } : {}), ...(m.gone && m.gone.size ? { gone: [...m.gone].join(' ') } : {}),
    ...(m.streams && m.streams.length ? { streams: m.streams } : {}), ...(m.tone ? { tone: m.tone } : {}),
    ...(m.rimKind && m.rimKind !== m.scene ? { rimKind: m.rimKind } : {}), ...(m.rim && m.rim.own ? { rim: { r: RIM, ground: rle(m.rim.ground), water: rle(m.rim.water), deco: rle(m.rim.deco), elev: rle(m.rim.elev) } } : {}),
    objects: m.objects.map(o => { const c = { ...o }; for (const k of ['x', 'z', 'r', 's']) if (typeof c[k] === 'number') c[k] = +c[k].toFixed(3); return c; })
  });
}
export function decodeMap(json) {
  const d = typeof json === 'string' ? JSON.parse(json) : json;
  if (d.format !== 'angelspiel-map') throw new Error('Keine Angelspiel-Map');
  const m = createMap(d.w, d.h);
  Object.assign(m, { id: typeof d.id === 'string' ? d.id : '', name: d.name, level: d.level || 1, waterType: d.waterType || 'pond', seed: d.seed, light: d.light || 'noon' });
  m.flow = { x: +(d.flow?.x) || 0, z: +(d.flow?.z) || 0 };
  m.camera = { ...m.camera, ...(d.camera || {}) };
  m.look = normalizeLook(d.look);
  m.ground = unrle(d.ground, d.w * d.h); m.water = unrle(d.water, d.w * d.h); m.deco = unrle(d.deco, d.w * d.h);
  if (d.elev) m.elev = unrle(d.elev, d.w * d.h, Int8Array); if (SCENES[d.scene]) m.scene = d.scene; if (typeof d.gone === 'string' && d.gone) m.gone = new Set(d.gone.split(' '));
  if (typeof d.rimKind === 'string') m.rimKind = d.rimKind;
  if (WATER_TONES[d.tone]) m.tone = d.tone;
  if (Array.isArray(d.streams)) m.streams = d.streams.filter(q => q && Array.isArray(q.p) && q.p.length > 1 && q.p.every(a => Number.isFinite(a[0]) && Number.isFinite(a[1]))).map(q => ({ p: q.p.map(a => [a[0], a[1]]), w: +q.w || 1.6, pool: Number.isFinite(q.pool) ? q.pool : 11 }));
  if (d.rim && d.rim.r === RIM) { const R = m.rim = emptyRim(m), n = R.ground.length; R.own = true; R.ground = unrle(d.rim.ground, n); R.water = unrle(d.rim.water, n); R.deco = unrle(d.rim.deco, n); R.elev = unrle(d.rim.elev, n, Int8Array); for (let i = 0; i < n; i++) if (R.ground[i] >= GROUND.length) R.ground[i] = 0; }
  for (let i = 0; i < m.ground.length; i++) if (m.ground[i] >= GROUND.length) m.ground[i] = 0; // ältere App, neuere Karte: Unbekanntes weglassen
  m.objects = (d.objects || []).filter(o => OBJECTS[o.t]).map(o => ({ ...o }));
  return m;
}

/* Start-Vorlage: Waldteich ------------------------------------------ */
export function createStarterMap() {
  const m = createMap(48, 48); m.name = 'Waldteich'; m.light = 'sunset'; m.waterType = 'pond';
  const W = m.w, H = m.h, cx = 24, cz = 25;
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
    const i = z * W + x, n = vnoise(x * 0.18, z * 0.18, m.seed) * 3.5;
    const dx = (x + 0.5 - cx) / 15, dz = (z + 0.5 - cz) / 13.5, r = Math.sqrt(dx * dx + dz * dz) * 15;
    if (r > 15.5 + n) m.ground[i] = vnoise(x * 0.1, z * 0.1, m.seed + 5) > 0.5 ? G.PINES : G.FOREST;
    else if (r > 13 + n) m.ground[i] = G.THICKET;
    else if (r > 9 + n * 0.6) m.ground[i] = G.MEADOW;
    else m.ground[i] = G.LAWN;
    const px = (x + 0.5 - 25) / 7.5, pz = (z + 0.5 - 27) / 5.5, pr = Math.sqrt(px * px + pz * pz) + (vnoise(x * 0.3, z * 0.3, m.seed + 9) - 0.5) * 0.35;
    if (pr < 1) { m.water[i] = 1; m.ground[i] = G.LAWN; }
  }
  // Schilf und Seerosen
  const dist = waterDistance(m);
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
    const i = z * W + x, h = hash(x, z, 77, m.seed);
    if (m.water[i] && dist[i] <= 2 && x < 22 && h < 0.85) m.deco[i] |= DECO.REEDS;
    if (m.water[i] && dist[i] <= 1 && z > 30 && x > 26 && h < 0.6) m.deco[i] |= DECO.REEDS;
    if (m.water[i] && dist[i] >= 2 && x > 25 && z < 27 && h < 0.45) m.deco[i] |= DECO.LILIES;
  }
  // kleiner Strand und Weg
  for (let z = 15; z < 25; z++) for (let x = 25; x < 36; x++) { const i = z * W + x, dx = (x - 30.5) / 4.6, dz = (z - 20) / 3.2; if (dx * dx + dz * dz + (vnoise(x * 0.5, z * 0.5, m.seed + 11) - 0.5) * 0.6 < 1 && (!m.water[i] || dist[i] <= 2)) m.ground[i] = G.SAND; }
  for (let t = 0; t < 1; t += 0.02) { const x = Math.round(20 + 4 * t), z = Math.round(14 + 6 * t + Math.sin(t * 5)); m.ground[z * W + x] = G.PATH; m.ground[z * W + x + 1] = G.PATH; }
  for (let z = 30; z < 40; z++) for (let x = 30; x < 40; x++) { const i = z * W + x, dx = (x - 35) / 4.5, dz = (z - 35.5) / 3.5; if (!m.water[i] && m.ground[i] <= G.MEADOW && dx * dx + dz * dz + (vnoise(x * 0.5, z * 0.5, m.seed + 13) - 0.5) * 0.7 < 1) m.ground[i] = G.BEES; }
  for (let z = 11; z < 18; z++) for (let x = 16; x < 25; x++) { const i = z * W + x, dx = (x - 20.5) / 4.2, dz = (z - 14.5) / 3.2; if (m.ground[i] !== G.PATH && dx * dx + dz * dz + (vnoise(x * 0.6, z * 0.6, m.seed + 17) - 0.5) * 0.6 < 1) m.ground[i] = G.GRAVEL; }
  m.objects.push(
    { t: 'raspberry', x: 12.6, z: 22.4, r: 0.4, s: 1 }, { t: 'raspberry', x: 13.6, z: 24.2, r: 2, s: 0.9 },
    { t: 'blueberry', x: 35.6, z: 15.2, r: 1, s: 1 }, { t: 'blueberry', x: 36.8, z: 16.4, r: 3, s: 0.85 }, { t: 'blueberry', x: 34.6, z: 16.8, r: 5, s: 0.9 },
    { t: 'mushrooms', x: 14.8, z: 18.2, r: 0.3, s: 1 }, { t: 'fern', x: 13.4, z: 19.6, r: 1.2, s: 1.1 }, { t: 'fern', x: 33.2, z: 12.6, r: 2.2, s: 1 },
    { t: 'lavender', x: 25.6, z: 12.6, r: 0, s: 1 }, { t: 'lavender', x: 26.6, z: 13.4, r: 1, s: 0.9 },
    { t: 'sunflower', x: 37.2, z: 32.4, r: 3.4, s: 1 }, { t: 'sunflower', x: 38.2, z: 33.6, r: 3.1, s: 0.9 },
    { t: 'tent', x: 19.5, z: 13.2, r: 0.25, s: 1 },
    { t: 'campfire', x: 23.5, z: 15.5, r: 0, s: 1 },
    { t: 'chair', x: 22.2, z: 16.6, r: -0.9, s: 1 },
    { t: 'cooler', x: 21.2, z: 14.2, r: 0.4, s: 1 },
    { t: 'lantern', x: 18, z: 15.6, r: 0, s: 1 },
    { t: 'woodpile', x: 16.4, z: 12.2, r: 0.6, s: 1 },
    { t: 'dock', x: 18.8, z: 34.6, r: 2.6, s: 1, len: 5 },
    { t: 'boat', x: 20.8, z: 30.4, r: 0.7, s: 1 },
    { t: 'rodstand', x: 30.4, z: 20.4, r: 0.3, s: 1 },
    { t: 'oak', x: 31.4, z: 13.4, r: 1, s: 1.15 },
    { t: 'log', x: 27.6, z: 14.8, r: 0.3, s: 1 },
    { t: 'rock', x: 33.4, z: 33.5, r: 0.5, s: 1.1 },
    { t: 'waterrock', x: 27.6, z: 30.4, r: 2, s: 0.8 }
  );
  m.camera = { yaw: 30, pitch: 44, dist: 15, fov: 35 };
  return m;
}

/* ------------------------------------------------------------------ */
/* Zufall & Rauschen (deterministisch)                                 */
/* ------------------------------------------------------------------ */
export function hash(x, y, k, seed) {
  let h = (x * 374761393 + y * 668265263 + k * 2147483647 + (seed | 0) * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
export function vnoise(x, y, seed) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const s = t => t * t * (3 - 2 * t), u = s(xf), v = s(yf);
  const a = hash(xi, yi, 1, seed), b = hash(xi + 1, yi, 1, seed), c = hash(xi, yi + 1, 1, seed), d = hash(xi + 1, yi + 1, 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/* Abstand jeder Wasserzelle zum Ufer (1 = direkt am Ufer) */
export function waterDistance(m) {
  const { w, h } = m, d = new Float32Array(w * h), q = [];
  for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) {
    const i = z * w + x; if (!m.water[i]) continue;
    let edge = false;
    for (let dz = -1; dz <= 1 && !edge; dz++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, nz = z + dz, out = nx < 0 || nz < 0 || nx >= w || nz >= h;
      if (out ? m.waterType !== 'sea' : !m.water[nz * w + nx]) { edge = true; break; }
    }
    if (edge) { d[i] = 1; q.push(i); } else d[i] = 0;
  }
  for (let qi = 0; qi < q.length; qi++) {
    const i = q[qi], x = i % w, z = (i / w) | 0;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, nz = z + dz; if (nx < 0 || nz < 0 || nx >= w || nz >= h) continue;
      const j = nz * w + nx; if (m.water[j] && d[j] === 0) { d[j] = d[i] + 1; q.push(j); }
    }
  }
  return d;
}

/* ------------------------------------------------------------------ */
/* Licht-Stimmungen                                                    */
/* ------------------------------------------------------------------ */
export const LIGHTS = {
  morning:  { name: 'Morgen',          sky: '#f0c7ad', fog: '#e6c9b5', fogD: 0.026, sun: '#ffd0a6', sunI: 2.6, el: 16, az: 95,  hemi: '#ffd8c4', hemiG: '#4b5a3c', hemiI: 1.25, water: '#4787a0', fire: 0.2, flies: 0,   rain: 0 },
  noon:     { name: 'Mittag',          sky: '#9fd0f0', fog: '#bfe0f0', fogD: 0.010, sun: '#fff4dc', sunI: 3.4, el: 62, az: 150, hemi: '#cfe7ff', hemiG: '#566b3a', hemiI: 1.25, water: '#2f84a8', fire: 0.06, flies: 0,   rain: 0 },
  sunset:   { name: 'Sonnenuntergang', sky: '#f0a070', fog: '#d9937e', fogD: 0.016, sun: '#ffab66', sunI: 3.3, el: 13, az: 255, hemi: '#b4a3d6', hemiG: '#3a3550', hemiI: 1.15, water: '#56679e', fire: 1.0,  flies: 0.5, rain: 0 },
  night:    { name: 'Nacht',           sky: '#0c1430', fog: '#0e1934', fogD: 0.034, sun: '#86a6ff', sunI: 0.9, el: 42, az: 215, hemi: '#2c3c78', hemiG: '#0a0f1c', hemiI: 0.75, water: '#1b3766', fire: 1.6,  flies: 1,   rain: 0 },
  overcast: { name: 'Bewölkt',         sky: '#a8b2b7', fog: '#a2acb1', fogD: 0.028, sun: '#e8eef0', sunI: 1.2, el: 55, az: 160, hemi: '#d6dde0', hemiG: '#4d5a45', hemiI: 1.7,  water: '#5b8490', fire: 0.45, flies: 0,   rain: 0 },
  rain:     { name: 'Regen',           sky: '#6b7780', fog: '#65717a', fogD: 0.042, sun: '#c7d2d8', sunI: 0.8, el: 60, az: 160, hemi: '#8b979e', hemiG: '#34402f', hemiI: 1.45, water: '#3d6370', fire: 0.5,  flies: 0,   rain: 1 }
};

/* ------------------------------------------------------------------ */
/* Geometrie-Helfer                                                    */
/* ------------------------------------------------------------------ */
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();

const _cSpring = new THREE.Color('#86c860'), _cAutGrass = new THREE.Color('#a8964a'), _cAutFloor = new THREE.Color('#7a5530'), _cSnow = new THREE.Color('#eaf0f4'), _cIceDeep = new THREE.Color('#7fb0c8'), _tmpC = new THREE.Color();
const AUT_LEAVES = ['#e07a2a', '#c0432c', '#e2b43a', '#9a6a32', '#d9962e'], PETALS = ['#f6c6d8', '#ffffff', '#f3a6c4'];
/* Deko-Modelle (instanziert) */
// Partikel werden mit der Entfernung kleiner (mindestens 1 Pixel)
const uPtFix = { value: 0 }; // Klassisch: feste Punktgröße
const nearPts = m => { m.onBeforeCompile = sh => { sh.uniforms.uPtFix = uPtFix; sh.vertexShader = 'uniform float uPtFix;\n' + sh.vertexShader.replace('gl_PointSize = size;', 'gl_PointSize = mix(clamp(size * 8.0 / -mvPosition.z, 1.0, size * 1.2), size, uPtFix);'); }; return m; };
/* Wasserpflanzen: Schwimmblätter in Gruppen, dazu Schwertlilien, die aus dem Wasser ragen */
function floatLeaves(out, n, spread, seed) {
  const cols = ['#4f8f3c', '#63a544', '#3f7f46', '#7aae48'];
  for (let i = 0; i < n; i++) { const a = i * 2.4 + seed, d = spread * Math.sqrt((i + 0.5) / n) * (0.9 + hash(i, seed, 4, 5) * 0.25), r = 0.08 + hash(i, seed, 1, 5) * 0.055, x = Math.cos(a) * d, z = Math.sin(a) * d, ro = hash(i, seed, 2, 5) * 6.28;
    out.push(part(new THREE.CircleGeometry(r * 1.12, 9), '#2c5a34', [x, 0.018 + i * 0.0006, z], [-Math.PI / 2, 0, ro], [1.08, 0.92, 1], S.PLAIN), part(new THREE.CircleGeometry(r, 9), cols[i % 4], [x, 0.026 + i * 0.0006, z], [-Math.PI / 2, 0, ro], [1.08, 0.92, 1], S.PLAIN), part(Box(r * 1.1, 0.004, 0.012), '#86b858', [x + Math.cos(ro) * r * 0.4, 0.028 + i * 0.0006, z - Math.sin(ro) * r * 0.4], [0, ro, 0], undefined, S.PLAIN)); }
}
function irisBlades(out, n, h, spread, seed, flowers = 2) {
  const cols = ['#4e8a3a', '#659f42', '#3d7440', '#7cad4c'];
  for (let i = 0; i < n; i++) { const a = i * 2.4 + seed, d = spread * Math.sqrt((i + 0.3) / n), hh = h * (0.65 + hash(i, seed, 3, 5) * 0.5), l = 0.1 + d * 0.5, x = Math.cos(a) * d, z = Math.sin(a) * d;
    out.push(part(new THREE.ConeGeometry(0.05, hh, 4, 1, true), cols[i % 4], [x + Math.cos(a) * l * hh * 0.5, hh * 0.47 - 0.05, z + Math.sin(a) * l * hh * 0.5], [Math.sin(a) * l, 0, -Math.cos(a) * l], [1, 1, 0.35], S.PLAIN)); }
  for (let i = 0; i < flowers; i++) { const a = i * 3.3 + seed * 1.7, x = Math.cos(a) * spread * 0.45, z = Math.sin(a) * spread * 0.45, y = h * (0.85 + i * 0.12);
    out.push(part(Tube(0.012, 0.014, y, 4), '#5f9440', [x, y / 2 - 0.03, z], undefined, undefined, S.PLAIN)); for (let k = 0; k < 3; k++) { const b = k * 2.09 + a; out.push(part(Oct(0.05), '#f2cf3e', [x + Math.cos(b) * 0.05, y - 0.01, z + Math.sin(b) * 0.05], [0, b, 0.5], [1, 0.45, 0.8], S.PLAIN)); } out.push(part(Oct(0.034), '#fbe98a', [x, y + 0.03, z], undefined, [1, 1.4, 1], S.PLAIN)); }
}
export function waterPlants(seed = 1, s = 1, big = false) {
  const out = []; if (!big) { floatLeaves(out, 8, 0.52 * s, seed); return out; }
  floatLeaves(out, 16, 0.85 * s, seed); const up = []; irisBlades(up, 13, 0.62, 0.26, seed, 3); for (const g of up) out.push(g.translate(0.15, 0, -0.1)); return out;
}
let _wp = null; // Modelle für beide Looks
const waterPlantModels = () => _wp || (_wp = { wleaf: merge(waterPlants(5)), wup: (() => { const o = []; irisBlades(o, 9, 0.58, 0.17, 2, 1); return merge(o); })() });
function buildDecoModels(q = 1) { // q < 1: weniger, dafür größere Blattkarten
  const M = {}, cq = n => Math.max(5, Math.round(n * q)), sz = 1 / Math.sqrt(q);
  const near = q > 0.8, trunk = (c, r0, r1, h) => part(Tube(r0, r1, h, near ? 7 : 4), c, [0, h / 2, 0], undefined, undefined, S.BARK), roots = c => (near ? [0, 1.5, 2.9, 4.4] : []).map((a, i) => part(Cone(0.07, 0.42, 4), c, [Math.cos(a) * 0.22, 0.08, Math.sin(a) * 0.22], [Math.sin(a) * 1.15, 0, -Math.cos(a) * 1.15], undefined, S.BARK));
  const far = q < 0.3; // ganz einfache Fernmodelle
  const TIERS = far ? [[1.1, 0.95, 1.6, 5], [2.0, 0.66, 1.4, 4], [2.95, 0.34, 1.0, 3]] : [[1.0, 1.0, 1.15, 9], [1.62, 0.84, 1.05, 8], [2.2, 0.66, 0.95, 7], [2.74, 0.46, 0.85, 6], [3.2, 0.26, 0.7, 5]];
  if (q < 1 && !far) for (const T of TIERS) T[3] = Math.max(4, Math.round(T[3] * (0.35 + q * 0.65)));
  M.pine = merge(pineTiers([trunk('#5a3a24', 0.12, 0.18, 1.1), ...roots('#5a3a24')], '#2f6b42', TIERS));
  M.pineSnow = merge(pineTiers([trunk('#5a3a24', 0.12, 0.18, 1.1)], '#2c5a40', TIERS, true));
  // Laubbaum: Krone aus vielen Blattballen; cols = Farben der Ballen
  const oak = (cols, tr = '#5c3d26') => { const out = [trunk(tr, 0.13, 0.22, 1.5), ...roots(tr)]; if (near) out.push(part(Tube(0.05, 0.09, 0.8, 5), tr, [0.28, 1.45, 0.1], [0.2, 0, -0.7], undefined, S.BARK), part(Tube(0.05, 0.08, 0.7, 5), tr, [-0.25, 1.5, -0.08], [-0.2, 0, 0.7], undefined, S.BARK));
    (far ? [[0, 2.15, 0, 0.98, 34], [0.55, 1.8, 0.2, 0.6, 14], [-0.55, 1.8, -0.1, 0.6, 14]] : [[0, 2.1, 0, 0.9, 24], [0.62, 1.72, 0.3, 0.58, 13], [-0.6, 1.8, 0.22, 0.56, 13], [0.1, 1.75, -0.66, 0.56, 12], [-0.18, 2.72, -0.05, 0.55, 12]]).forEach(([x, y, z, rr, n], i) => leafBlob(out, cols[i % cols.length], [x, y, z], rr, { n: cq(n), core: far ? 0.55 : 0.68, size: far ? 1.25 : 0.95 * sz, seed: i + 3 })); return merge(out); };
  M.oak = oak(['#4f8f38', '#5c9d3e', '#468534', '#437d34', '#6aab44']);
  M.oakA = oak(['#ffffff', '#f2f2f2', '#e6e6e6', '#dcdcdc', '#ffffff'], '#8a6a52'); // Laub hell, wird pro Baum eingefärbt (Herbst)
  M.oakAut = oak(['#d9822b', '#c4502c', '#e0b13a', '#b8482a', '#e8973a']);
  M.oakBare = merge([
    trunk('#5c4430', 0.11, 0.2, 2.2), ...roots('#5c4430'),
    part(Tube(0.03, 0.07, 1.1, 4), '#5c4430', [0.35, 1.9, 0], [0, 0, -0.8], undefined, S.BARK), part(Tube(0.03, 0.07, 1.0, 4), '#5c4430', [-0.32, 2.0, 0.1], [0.2, 0, 0.75], undefined, S.BARK),
    part(Tube(0.03, 0.06, 0.9, 4), '#5c4430', [0.05, 2.1, 0.32], [0.8, 0, 0], undefined, S.BARK), part(Tube(0.02, 0.05, 0.8, 4), '#5c4430', [-0.05, 1.7, -0.3], [-0.85, 0, 0], undefined, S.BARK),
    part(Ico(0.16), '#eef3f6', [0.55, 2.25, 0], [0, 0, 0], [1.6, 0.5, 1]), part(Ico(0.14), '#eef3f6', [-0.5, 2.35, 0.1], [0, 0, 0], [1.6, 0.5, 1])
  ]);
  const bush = cols => { const out = []; [[0, 0.36, 0, 0.52, 15], [0.4, 0.28, 0.16, 0.36, 9], [-0.36, 0.26, -0.18, 0.35, 9]].forEach(([x, y, z, rr, n], i) => leafBlob(out, cols[i], [x, y, z], rr, { n: cq(n), seed: i + 11, layer: S.LEAF2, sq: 0.8, low: -0.25, size: far ? 1.45 : 1.15 * sz })); return merge(out); };
  M.bush = bush(['#458a38', '#559a40', '#3c7a33']); M.bushA = bush(['#ffffff', '#f0f0f0', '#e4e4e4']); M.bushAut = bush(['#b8562c', '#d98a2e', '#9a5a2a']); M.bushSnow = bush(['#dfe8ec', '#d5dfe4', '#e8eef2']);
  M.tuft = merge([crossCards('#ffffff', S.GRASS, 2, 0.5, 0.36)]);          // Farbe kommt vom Boden darunter
  M.tall = merge([crossCards('#ffffff', S.GRASS, 3, 0.56, 0.66, { tilt: 0.2 })]);
  const petals = (y, r, n, c, tilt = 0.35) => Array.from({ length: n }, (_, i) => { const a = i / n * 6.283; return part(Box(r, r * 0.22, r * 0.62), c, [Math.cos(a) * r * 0.62, y, Math.sin(a) * r * 0.62], [0, -a, tilt], undefined, S.PLAIN); });
  M.flower = merge([part(Tube(0.012, 0.012, 0.3, 3), '#4a7a3a', [0, 0.15, 0]), ...petals(0.31, 0.085, 5, '#ffffff'), part(Oct(0.035), '#ffe08a', [0, 0.335, 0])]);
  M.reeds = merge([crossCards('#7f9e48', S.GRASS, 3, 0.62, 1.25, { tilt: 0.1, off: 0.04 }),
    ...[[0, 0.02, 1.12, 0], [-0.14, 0.12, 1.2, 0.08], [0.16, -0.05, 0.95, -0.1]].flatMap(([x, z, h, l]) => [part(Tube(0.014, 0.018, h, 3), '#7a8f42', [x, h / 2, z], [0, 0, l]), part(Tube(0.042, 0.05, 0.27, 5), '#6b3f24', [x - l * h * 0.95, h, z], [0, 0, l]), part(Cone(0.043, 0.05, 5), '#94603a', [x - l * h * 1.05, h + 0.155, z], [0, 0, l]), part(Cone(0.012, 0.14, 3), '#c9b06a', [x - l * h * 1.08, h + 0.22, z], [0, 0, l])])]);
  M.lily = merge([part(new THREE.CircleGeometry(0.37, 12, 0.45, 5.4), '#2f6a3a', [0, 0.022, 0], [-Math.PI / 2, 0, 0]), part(new THREE.CircleGeometry(0.33, 12, 0.5, 5.3), '#5fa043', [0.004, 0.03, 0], [-Math.PI / 2, 0, 0]), part(new THREE.CircleGeometry(0.2, 9, 0.7, 4.6), '#7dbb50', [-0.03, 0.036, -0.03], [-Math.PI / 2, 0, 0])]);
  M.lotus = merge([...petals(0.09, 0.17, 8, '#ffffff', 0.45), ...petals(0.13, 0.12, 6, '#fff0f6', 0.9), part(Cyl(0.04, 0.04, 0.06, 6), '#f5d04a', [0, 0.17, 0])]);
  M.pebble = merge([boulder(0.2, '#92938a', [0, 0.05, 0], [1, 0.6, 0.85], 2, 0, 0)]);
  M.gravel = merge([part(Oct(0.1), '#ffffff', [0, 0.02, 0], [0.3, 0.2, 0], [1, 0.5, 0.85]), part(Oct(0.08), '#e8e8e8', [0.16, 0.02, 0.1], [0.8, 1, 0], [1, 0.5, 1]), part(Oct(0.07), '#f4f4f4', [-0.12, 0.02, 0.14], [0.1, 0.4, 0.6], [1, 0.6, 1])]);
  M.stem = merge([part(Cyl(0.014, 0.014, 0.52, 3), '#5f9a42', [0, 0.26, 0]), part(Cone(0.04, 0.16, 3), '#6aa548', [0.05, 0.12, 0], [0, 0, -0.7])]);
  M.bloom = merge([...petals(0.54, 0.15, 6, '#ffffff', 0.3), part(Cyl(0.055, 0.055, 0.07, 6), '#ffe08a', [0, 0.57, 0])]);
  // Details (werden automatisch verstreut)
  M.mush = merge([
    part(Cyl(0.025, 0.03, 0.1, 5), '#efe6d2', [0, 0.05, 0]), part(Cone(0.075, 0.06, 6), '#c9412e', [0, 0.12, 0]), part(Cyl(0.075, 0.075, 0.012, 6), '#f3e9d8', [0, 0.09, 0]),
    part(Cyl(0.018, 0.022, 0.07, 5), '#efe6d2', [0.09, 0.035, 0.05]), part(Cone(0.05, 0.045, 6), '#b8392a', [0.09, 0.085, 0.05]),
    part(Cyl(0.018, 0.022, 0.06, 5), '#e8dcc4', [-0.07, 0.03, 0.08]), part(Cone(0.045, 0.04, 6), '#a2703f', [-0.07, 0.075, 0.08])
  ]);
  M.twig = merge([part(Cyl(0.025, 0.035, 0.9, 4), '#6b4a2e', [0, 0.03, 0], [0, 0, Math.PI / 2]), part(Cyl(0.015, 0.02, 0.35, 4), '#6b4a2e', [0.15, 0.04, 0.12], [Math.PI / 2, 0, 0.9]), part(Cyl(0.012, 0.016, 0.25, 4), '#5d3f26', [-0.25, 0.04, -0.08], [Math.PI / 2, 0, -0.7])]);
  { const ps = [], LC = ['#9a6a32', '#7d5a2c', '#b07a36', '#6e7a34', '#8a5a2a'];
    for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.12 + (i % 4) * 0.11; ps.push(part(new THREE.CircleGeometry(0.075, 5), LC[i % LC.length], [Math.cos(a) * r, 0.012 + i * 0.001, Math.sin(a) * r], [-Math.PI / 2, 0, a], [1, 0.6, 1])); }
    M.leaves = merge(ps); }
  M.fernD = merge([crossCards('#5a9a44', S.FROND, 7, 0.42, 0.72, { tilt: 1.3, full: true, off: 0.04 })]);
  M.clover = merge([part(Ico(0.07), '#4f9a3e', [0, 0.03, 0], [0, 0, 0], [1, 0.35, 1]), part(Ico(0.06), '#5aa648', [0.09, 0.025, 0.04], [0, 0, 0], [1, 0.35, 1]), part(Ico(0.06), '#4a9038', [-0.04, 0.025, 0.09], [0, 0, 0], [1, 0.35, 1]),
    part(Oct(0.025), '#ffffff', [0.02, 0.07, 0.02]), part(Cyl(0.006, 0.006, 0.06, 3), '#6aa548', [0.02, 0.04, 0.02])]);
  M.daisy = merge([part(Cyl(0.008, 0.008, 0.14, 3), '#6aa548', [0, 0.07, 0]), part(Cyl(0.045, 0.045, 0.012, 6), '#ffffff', [0, 0.145, 0]), part(Cyl(0.018, 0.018, 0.02, 5), '#f5d04a', [0, 0.152, 0]),
    part(Cyl(0.008, 0.008, 0.11, 3), '#6aa548', [0.08, 0.055, 0.05]), part(Cyl(0.035, 0.035, 0.012, 6), '#ffffff', [0.08, 0.11, 0.05]), part(Cyl(0.014, 0.014, 0.02, 5), '#f5d04a', [0.08, 0.117, 0.05])]);
  M.shoreRock = merge([boulder(0.3, '#8c8f88', [0, 0.05, 0], [1.15, 0.75, 0.95], 3, 0.35, near ? 1 : 0), boulder(0.17, '#9a9c94', [0.34, 0.02, 0.12], [1, 0.7, 1], 5, 0, 0), boulder(0.11, '#7f827b', [-0.27, 0.01, 0.2], [1, 0.7, 1], 7, 0, 0)]);
  M.foam = merge([part(new THREE.RingGeometry(0.44, 0.52, 14, 1), '#ffffff', [0, 0, 0], [-Math.PI / 2, 0, 0], undefined, S.PLAIN)]); // Schaumring um Dinge im Wasser
  M.drift = merge([part(Cyl(0.08, 0.1, 1.2, 6), '#a89a86', [0, 0.06, 0], [0, 0, Math.PI / 2]), part(Cyl(0.03, 0.045, 0.4, 4), '#9c8e7a', [0.3, 0.08, 0.15], [Math.PI / 2, 0, 0.7])]);
  M.weed = merge([crossCards('#57a552', S.GRASS, 3, 0.42, 0.95, { tilt: 0.15 })]);
  M.sunk = merge([part(Cyl(0.09, 0.13, 1.5, 6), '#5d4a34', [0, 0.05, 0], [0, 0, Math.PI / 2]), part(Cyl(0.03, 0.05, 0.55, 4), '#54422e', [0.3, 0.22, 0.1], [0.5, 0, 0.5]), part(Cyl(0.025, 0.04, 0.45, 4), '#66523a', [-0.35, 0.16, -0.12], [-0.7, 0, -0.4]), part(Ico(0.12), '#5a8a44', [0.1, 0.13, 0.03], [0, 0, 0], [1.4, 0.4, 1])]);
  M.shell = merge([part(Ico(0.055), '#efe2cf', [0, 0.02, 0], [0, 0, 0], [1.2, 0.5, 0.9]), part(Ico(0.045), '#d9a58e', [0.1, 0.015, 0.05], [0, 0.8, 0], [1.1, 0.5, 0.9])]);
  return M;
}

/* Objekt-Modelle (einzeln platziert) */
export const OBJECTS = {
  // Untergrund-Objekte
  oak:      { name: 'Laubbaum',      group: 'ground', radius: 0.45, natural: true },
  pine:     { name: 'Nadelbaum',     group: 'ground', radius: 0.42, natural: true },
  bush:     { name: 'Busch',         group: 'ground', radius: 0.6,  natural: true },
  rock:     { name: 'Felsen',        group: 'ground', radius: 0.55, natural: true },
  stump:    { name: 'Baumstumpf',    group: 'ground', radius: 0.35, natural: true },
  log:      { name: 'Baumstamm',     group: 'ground', radius: 0.55, natural: true },
  raspberry:{ name: 'Himbeerstrauch', group: 'plants', radius: 0.5, natural: true },
  blueberry:{ name: 'Blaubeerbusch', group: 'plants', radius: 0.4, natural: true },
  lavender: { name: 'Lavendel',      group: 'plants', radius: 0.3, natural: true },
  fern:     { name: 'Farn',          group: 'plants', radius: 0,   natural: true },
  mushrooms:{ name: 'Pilze',         group: 'plants', radius: 0,   natural: true },
  sunflower:{ name: 'Sonnenblume',   group: 'plants', radius: 0.2, natural: true },
  // Wasser-Objekte
  dock:     { name: 'Steg',          group: 'water', radius: 0, onWater: 'any' },
  boat:     { name: 'Ruderboot',     group: 'water', radius: 0, onWater: true },
  waterrock:{ name: 'Wasserpflanzen', group: 'water', radius: 0, onWater: true, natural: true },
  // Camp
  tent:     { name: 'Zelt (Home Point)', group: 'camp', radius: 1.35, unique: true },
  chair:    { name: 'Campingstuhl',  group: 'camp', radius: 0.35 },
  campfire: { name: 'Lagerfeuer',    group: 'camp', radius: 0.6 },
  lantern:  { name: 'Laterne',       group: 'camp', radius: 0.2 },
  cooler:   { name: 'Kühlbox',       group: 'camp', radius: 0.38 },
  rodstand: { name: 'Rutenhalter',   group: 'camp', radius: 0.2 },
  woodpile: { name: 'Holzstapel',    group: 'camp', radius: 0.6 },
  bucket:   { name: 'Eimer',         group: 'camp', radius: 0.2 },
  tackle:   { name: 'Angelkoffer',   group: 'camp', radius: 0.3 },
  crate:    { name: 'Holzkiste',     group: 'camp', radius: 0.4 },
  net:      { name: 'Kescher',       group: 'camp', radius: 0.2 },
  bench:    { name: 'Holzbank',      group: 'camp', radius: 0.7 },
  barrel:   { name: 'Fass',          group: 'camp', radius: 0.35 },
  sign:     { name: 'Wegweiser',     group: 'camp', radius: 0.2 },
  pot:      { name: 'Kochtopf',      group: 'camp', radius: 0.25 },
  ...REGION_OBJECTS
};

const _propGeoCache = {};
function propGeometry(t, o) {
  const key = t === 'dock' ? 'dock' + (o.len || 4) : t;
  if (_propGeoCache[key]) return _propGeoCache[key];
  let g;
  switch (t) {
    case 'oak': case 'pine': case 'bush': g = null; break; // nutzt Deko-Geometrie
    case 'rock': g = merge([boulder(0.62, '#8b8e87', [0, 0.2, 0], [1, 0.78, 0.9], 11, 0.4), boulder(0.34, '#9a9c94', [0.52, 0.1, 0.24], [1, 0.75, 1], 13, 0.2), boulder(0.2, '#7f827b', [-0.5, 0.04, 0.34], [1, 0.7, 1], 17)]); break;
    case 'waterrock': g = merge(waterPlants(3, 1.15, true)); break; // Kennung aus alten Maps, war früher ein Stein
    case 'raspberry': {
      const ps = []; leafBlob(ps, '#3f8036', [0, 0.45, 0], 0.5, { n: 18, layer: S.LEAF2, seed: 21, sq: 0.9, low: -0.4 }); leafBlob(ps, '#4b8f3c', [0.32, 0.35, 0.18], 0.36, { n: 10, layer: S.LEAF2, seed: 22 }); leafBlob(ps, '#36702e', [-0.3, 0.32, -0.16], 0.34, { n: 10, layer: S.LEAF2, seed: 23 });
      for (let i = 0; i < 16; i++) { const a = hash(i, 1, 2, 9) * 6.28, e = 0.2 + hash(i, 2, 2, 9) * 1.1, r = 0.56; ps.push(part(Oct(0.055), i % 5 ? '#d8344a' : '#f06a7a', [Math.cos(a) * Math.cos(e) * r, 0.42 + Math.sin(e) * r * 0.85, Math.sin(a) * Math.cos(e) * r])); }
      g = merge(ps); break;
    }
    case 'blueberry': {
      const ps = []; leafBlob(ps, '#4d833c', [0, 0.24, 0], 0.38, { n: 14, layer: S.LEAF2, seed: 24, sq: 0.7, low: -0.2, size: 1.05 }); leafBlob(ps, '#5a863e', [0.28, 0.2, 0.1], 0.26, { n: 8, layer: S.LEAF2, seed: 25, sq: 0.7, low: -0.2 }); leafBlob(ps, '#427434', [-0.24, 0.18, -0.12], 0.25, { n: 8, layer: S.LEAF2, seed: 26, sq: 0.7, low: -0.2 });
      for (let i = 0; i < 14; i++) { const a = hash(i, 3, 2, 9) * 6.28, e = 0.15 + hash(i, 4, 2, 9) * 1.0, r = 0.44; ps.push(part(Dode(0.045), i % 4 ? '#3b4fb0' : '#6d7fd6', [Math.cos(a) * Math.cos(e) * r * 1.1, 0.2 + Math.sin(e) * r * 0.6, Math.sin(a) * Math.cos(e) * r])); }
      g = merge(ps); break;
    }
    case 'lavender': {
      const ps = [];
      for (let i = 0; i < 11; i++) { const a = i / 11 * 6.28 + hash(i, 5, 2, 9), d = 0.05 + hash(i, 6, 2, 9) * 0.18, tl = (hash(i, 7, 2, 9) - 0.5) * 0.5, h = 0.45 + hash(i, 8, 2, 9) * 0.2;
        const x = Math.cos(a) * d, z = Math.sin(a) * d;
        ps.push(part(Cyl(0.012, 0.012, h, 3), '#6f8f5a', [x, h / 2, z], [Math.sin(a) * 0.25, 0, Math.cos(a) * 0.25 + tl]));
        ps.push(part(Cyl(0.035, 0.03, 0.16, 4), i % 3 ? '#9a6fd8' : '#b892ee', [x + Math.cos(a) * h * 0.24, h + 0.04, z + Math.sin(a) * h * 0.24])); }
      ps.push(part(Ico(0.18), '#6d8f5e', [0, 0.08, 0], [0, 0, 0], [1.3, 0.5, 1.3]));
      g = merge(ps); break;
    }
    case 'fern': g = merge([crossCards('#58a044', S.FROND, 9, 0.5, 0.95, { tilt: 1.15, full: true, off: 0.05 }), crossCards('#6cb250', S.FROND, 5, 0.4, 0.75, { tilt: 0.5, full: true, off: 0.03 })]); break;
    case 'mushrooms': {
      const ps = [];
      [[0, 0, 1], [0.22, 0.12, 0.7], [-0.16, 0.18, 0.55]].forEach(([x, z, k], i) => {
        ps.push(part(Cyl(0.035 * k, 0.045 * k, 0.2 * k, 5), '#f1ead8', [x, 0.1 * k, z]));
        ps.push(part(new THREE.SphereGeometry(0.13 * k, 7, 3, 0, 6.29, 0, 1.4), '#d8382c', [x, 0.18 * k, z]));
        for (let j = 0; j < 4; j++) { const a = j * 1.7 + i; ps.push(part(Box(0.035 * k, 0.02 * k, 0.035 * k), '#ffffff', [x + Math.cos(a) * 0.08 * k, 0.27 * k + (j === 0 ? 0.02 * k : 0), z + Math.sin(a) * 0.08 * k])); }
      });
      g = merge(ps); break;
    }
    case 'sunflower': {
      const ps = [part(Cyl(0.03, 0.04, 1.5, 5), '#4f8a36', [0, 0.75, 0]), part(Cone(0.12, 0.35, 3), '#5a9a40', [0.12, 0.6, 0], [0, 0, -1.0], [1, 1, 0.3]), part(Cone(0.12, 0.35, 3), '#5a9a40', [-0.12, 0.9, 0], [0, 0, 1.0], [1, 1, 0.3])];
      for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; ps.push(part(Box(0.16, 0.02, 0.09), i % 2 ? '#f5c21b' : '#e8a51a', [Math.cos(a) * 0.2, 1.55 + Math.sin(a) * 0.19, 0.06 - Math.sin(a) * 0.07], [Math.PI / 2 - 0.35, 0, a], undefined, S.PLAIN)); }
      ps.push(part(Cyl(0.13, 0.13, 0.06, 8), '#5a3a1a', [0, 1.56, 0.09], [Math.PI / 2 - 0.35, 0, 0]));
      g = merge(ps); break;
    }
    case 'stump': g = merge([part(Cyl(0.26, 0.32, 0.38, 7), '#6a472c', [0, 0.19, 0]), part(Cyl(0.24, 0.24, 0.02, 7), '#c49a68', [0, 0.39, 0])]); break;
    case 'log': g = merge([part(Cyl(0.19, 0.19, 1.7, 7), '#6a472c', [0, 0.19, 0], [0, 0, Math.PI / 2]), part(Cyl(0.17, 0.17, 0.02, 7), '#c49a68', [0.86, 0.19, 0], [0, 0, Math.PI / 2]), part(Cyl(0.17, 0.17, 0.02, 7), '#c49a68', [-0.86, 0.19, 0], [0, 0, Math.PI / 2])]); break;
    case 'dock': {
      const len = o.len || 4, ps = [];
      for (let i = 0; i < len * 2; i++) { const v = hash(i, len, 3, 1), w = hash(i, len, 4, 1); ps.push(part(Box(1.34 + v * 0.14, 0.09, 0.45), ['#8f6641', '#7d5836', '#9a7048', '#86603c'][(w * 4) | 0], [(v - 0.5) * 0.08, DOCK_Y + (w - 0.5) * 0.018, i * 0.5 + 0.25], [(v - 0.5) * 0.02, (v - 0.5) * 0.07, 0])); }
      ps.push(part(Box(0.12, 0.12, len), '#5e4129', [0.55, DOCK_Y - 0.1, len / 2]), part(Box(0.12, 0.12, len), '#5e4129', [-0.55, DOCK_Y - 0.1, len / 2]));
      for (let z = 0.2; z <= len; z += 1.6) for (const x of [-0.72, 0.72]) { const zz = Math.min(z, len - 0.15), h = 0.28 + hash(z * 10 | 0, x > 0 ? 1 : 2, 5, len) * 0.14; ps.push(part(Cyl(0.1, 0.11, 2.2 + h, 7), '#5c3d26', [x, DOCK_Y - 1.1 + h / 2, zz]), part(Cyl(0.085, 0.085, 0.02, 7), '#b98f60', [x, DOCK_Y + h + 0.01, zz])); }
      g = merge(ps); break;
    }
    case 'boat': {
      const hull = Box(0.95, 0.36, 2.3), p = hull.attributes.position;
      for (let i = 0; i < p.count; i++) { const z = p.getZ(i), y = p.getY(i); let k = 1; if (z > 0) k = 0.18; if (y < 0) k *= 0.7; p.setX(i, p.getX(i) * k); if (z > 0 && y > 0) p.setY(i, y + 0.08); }
      g = merge([part(hull, '#b8903e', [0, 0.1, 0]), part(Box(0.68, 0.06, 1.5), '#5c3d22', [0, 0.2, -0.25]), part(Box(0.78, 0.06, 0.22), '#8a6230', [0, 0.3, 0.05]), part(Box(0.6, 0.06, 0.2), '#8a6230', [0, 0.3, -0.75]),
        part(Cyl(0.025, 0.025, 1.6, 4), '#6a4a2a', [0.42, 0.33, -0.2], [1.35, 0, 0.25]), part(Box(0.12, 0.02, 0.32), '#6a4a2a', [0.5, 0.26, 0.55], [0, 0.25, 0])]); break;
    }
    case 'tent': {
      const sh = new THREE.Shape(); sh.moveTo(-1.05, 0); sh.lineTo(1.05, 0); sh.lineTo(0, 1.35); sh.lineTo(-1.05, 0);
      const ex = new THREE.ExtrudeGeometry(sh, { depth: 2.3, bevelEnabled: false });
      const door = new THREE.Shape(); door.moveTo(-0.45, 0); door.lineTo(0.45, 0); door.lineTo(0, 0.95); door.lineTo(-0.45, 0);
      g = merge([part(ex, '#d9773b', [0, 0, -1.15]), part(new THREE.ShapeGeometry(door), '#3a2618', [0, 0.01, 1.16]),
        part(Box(0.04, 0.04, 2.5), '#e9d9b5', [0, 1.36, 0]), part(Box(2.6, 0.03, 2.9), '#6c6a4f', [0, 0.015, 0.1]),
        part(Cyl(0.02, 0.02, 0.5, 3), '#d8d0bb', [1.25, 0.2, 1.1], [0, 0, 0.5]), part(Cyl(0.02, 0.02, 0.5, 3), '#d8d0bb', [-1.25, 0.2, 1.1], [0, 0, -0.5])]); break;
    }
    case 'chair': g = merge([part(Box(0.52, 0.06, 0.46), '#2e6e8e', [0, 0.4, 0]), part(Box(0.52, 0.5, 0.05), '#2e6e8e', [0, 0.68, -0.24], [-0.25, 0, 0]),
      part(Box(0.04, 0.42, 0.04), '#2b2b2b', [0.24, 0.2, 0.2], [0.3, 0, 0]), part(Box(0.04, 0.42, 0.04), '#2b2b2b', [-0.24, 0.2, 0.2], [0.3, 0, 0]),
      part(Box(0.04, 0.42, 0.04), '#2b2b2b', [0.24, 0.2, -0.2], [-0.3, 0, 0]), part(Box(0.04, 0.42, 0.04), '#2b2b2b', [-0.24, 0.2, -0.2], [-0.3, 0, 0]),
      part(Box(0.04, 0.04, 0.4), '#2b2b2b', [0.28, 0.55, 0]), part(Box(0.04, 0.04, 0.4), '#2b2b2b', [-0.28, 0.55, 0])]); break;
    case 'campfire': {
      const ps = [];
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; ps.push(boulder(0.15, i % 2 ? '#7f807a' : '#94958d', [Math.cos(a) * 0.46, 0.07, Math.sin(a) * 0.46], [1, 0.8, 1], 30 + i)); }
      for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; ps.push(part(Cyl(0.06, 0.07, 0.7, 5), '#5a3a22', [Math.cos(a) * 0.12, 0.16, Math.sin(a) * 0.12], [0.5 * Math.cos(a + 1.57), a, 1.2])); }
      ps.push(part(Cyl(0.32, 0.32, 0.02, 8), '#2a2420', [0, 0.01, 0]));
      g = merge(ps); break;
    }
    case 'lantern': g = merge([part(Box(0.2, 0.04, 0.2), '#2c2a28', [0, 0.02, 0]), part(Box(0.2, 0.04, 0.2), '#2c2a28', [0, 0.3, 0]), part(Cone(0.12, 0.1, 4), '#2c2a28', [0, 0.37, 0], [0, Math.PI / 4, 0]),
      part(Box(0.03, 0.28, 0.03), '#2c2a28', [0.085, 0.16, 0.085]), part(Box(0.03, 0.28, 0.03), '#2c2a28', [-0.085, 0.16, 0.085]), part(Box(0.03, 0.28, 0.03), '#2c2a28', [0.085, 0.16, -0.085]), part(Box(0.03, 0.28, 0.03), '#2c2a28', [-0.085, 0.16, -0.085]),
      part(new THREE.TorusGeometry(0.05, 0.01, 3, 6), '#2c2a28', [0, 0.45, 0])]); break;
    case 'cooler': g = merge([part(Box(0.62, 0.36, 0.4), '#3b7cc2', [0, 0.18, 0]), part(Box(0.66, 0.08, 0.44), '#f1f1ec', [0, 0.4, 0]), part(Box(0.34, 0.04, 0.06), '#d6d6cf', [0, 0.46, 0])]); break;
    case 'rodstand': g = merge([part(Cyl(0.025, 0.03, 0.7, 4), '#6a4a2a', [0.06, 0.3, 0], [0, 0, 0.25]), part(Cyl(0.025, 0.03, 0.7, 4), '#6a4a2a', [-0.06, 0.3, 0], [0, 0, -0.25]),
      part(Cyl(0.015, 0.02, 2.6, 4), '#2b2b2b', [0, 0.95, 0.75], [1.05, 0, 0]), part(Cyl(0.06, 0.06, 0.08, 6), '#9a9a9a', [0, 0.5, -0.05], [0, 0, Math.PI / 2])]); break;
    case 'woodpile': {
      const ps = []; let k = 0;
      for (let r = 0; r < 3; r++) for (let i = 0; i < 3 - r; i++) ps.push(part(Cyl(0.13, 0.13, 1.0, 6), k++ % 2 ? '#6a472c' : '#7a5232', [(i - (2 - r) / 2) * 0.27, 0.13 + r * 0.23, 0], [Math.PI / 2, 0, 0]));
      g = merge(ps); break;
    }
    case 'bucket': g = merge([part(Cyl(0.17, 0.13, 0.3, 8), '#5f86a8', [0, 0.15, 0]), part(Cyl(0.15, 0.15, 0.01, 8), '#3d5a73', [0, 0.29, 0]), part(new THREE.TorusGeometry(0.17, 0.008, 3, 10, Math.PI), '#3a3a3a', [0, 0.3, 0])]); break;
    case 'tackle': g = merge([part(Box(0.5, 0.2, 0.28), '#3f7a4a', [0, 0.1, 0]), part(Box(0.52, 0.05, 0.3), '#2f5f38', [0, 0.22, 0]), part(Box(0.04, 0.02, 0.06), '#c9c9c0', [0, 0.18, 0.15]),
      part(Box(0.22, 0.04, 0.04), '#2b2b2b', [0, 0.27, 0]), part(Box(0.03, 0.05, 0.03), '#2b2b2b', [0.1, 0.25, 0]), part(Box(0.03, 0.05, 0.03), '#2b2b2b', [-0.1, 0.25, 0])]); break;
    case 'crate': { const ps = [part(Box(0.62, 0.46, 0.5), '#9a7448', [0, 0.23, 0])];
      for (const y of [0.08, 0.23, 0.38]) { ps.push(part(Box(0.64, 0.07, 0.02), '#b48a58', [0, y, 0.255]), part(Box(0.64, 0.07, 0.02), '#b48a58', [0, y, -0.255])); }
      ps.push(part(Box(0.05, 0.46, 0.52), '#7a5634', [0.3, 0.23, 0]), part(Box(0.05, 0.46, 0.52), '#7a5634', [-0.3, 0.23, 0]));
      g = merge(ps); break; }
    case 'net': g = merge([part(Cyl(0.018, 0.018, 1.7, 4), '#8a6a3a', [0, 0.8, -0.15], [-0.18, 0, 0]), part(new THREE.TorusGeometry(0.22, 0.015, 3, 10), '#4a4a4a', [0, 1.72, 0.02], [0.2, 0, 0]),
      part(Cone(0.21, 0.4, 8), '#d9d4c4', [0, 1.5, 0.06], [Math.PI + 0.2, 0, 0])]); break;
    case 'bench': g = merge([part(Cyl(0.16, 0.18, 0.36, 7), '#6a472c', [0.55, 0.18, 0]), part(Cyl(0.16, 0.18, 0.36, 7), '#6a472c', [-0.55, 0.18, 0]),
      part(Box(1.6, 0.09, 0.36), '#9a7046', [0, 0.41, 0]), part(Box(1.6, 0.02, 0.36), '#b48a58', [0, 0.46, 0])]); break;
    case 'barrel': g = merge([part(Cyl(0.27, 0.27, 0.72, 10), '#8a5f36', [0, 0.36, 0]), part(Cyl(0.29, 0.29, 0.05, 10), '#3d3a36', [0, 0.14, 0]), part(Cyl(0.29, 0.29, 0.05, 10), '#3d3a36', [0, 0.58, 0]), part(Cyl(0.24, 0.24, 0.02, 10), '#6e4a2a', [0, 0.72, 0])]); break;
    case 'sign': g = merge([part(Box(0.09, 1.3, 0.09), '#6a4a2a', [0, 0.65, 0]), part(Box(0.7, 0.2, 0.04), '#b48a58', [0.22, 1.08, 0.05], [0, 0, 0.06]), part(Cone(0.1, 0.16, 3), '#b48a58', [0.62, 1.1, 0.05], [0, 0, -Math.PI / 2], [1, 1, 0.3]),
      part(Box(0.6, 0.18, 0.04), '#a27a4c', [-0.18, 0.82, 0.05], [0, 0, -0.05]), part(Box(0.5, 0.03, 0.01), '#5a3a22', [0.2, 1.08, 0.075]), part(Box(0.4, 0.03, 0.01), '#5a3a22', [-0.2, 0.82, 0.075])]); break;
    case 'pot': g = merge([part(Cyl(0.035, 0.035, 0.9, 4), '#3a3a3a', [0.35, 0.45, 0], [0, 0, 0.35]), part(Cyl(0.035, 0.035, 0.9, 4), '#3a3a3a', [-0.35, 0.45, 0], [0, 0, -0.35]),
      part(Cyl(0.02, 0.02, 0.6, 4), '#3a3a3a', [0, 0.86, 0], [0, 0, Math.PI / 2]), part(Cyl(0.16, 0.13, 0.2, 8), '#4a4f55', [0, 0.6, 0]), part(Cyl(0.005, 0.005, 0.2, 3), '#3a3a3a', [0, 0.76, 0])]); break;
  }
  if (t === 'dock' || t === 'boat') neverHide(g);
  _propGeoCache[key] = g; return g;
}

/* ------------------------------------------------------------------ */
/* Materialien & Shader                                                */
/* ------------------------------------------------------------------ */
function fillGradient(data, n) {
  for (let i = 0; i < 16; i++) {
    const x = (i + 0.5) / 16, st = n >= 16 ? x : Math.min(1, Math.floor(x * n) / (n - 1));
    data[i] = Math.round((0.27 + 0.73 * st) * 255);
  }
}
export function toonGradient(n = 4) {
  const d = new Uint8Array(16); fillGradient(d, n);
  const t = new THREE.DataTexture(d, 16, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t;
}

/* Wasser: ruhige, weiche Wellen statt Pixel-Glitzer.
   uWData (aus rebuildTerrain): R = Uferabstand (0 Ufer … 1 tief), G = Wassermaske, B = Wassertiefe (Ufer-Linie genau bei 0).
   uStyle: 0 Ruhig, 1 Glitzer, 2 Klassisch · uFlow: Strömung (m/s, Welt-xz) · uSunDir: Richtung zur Sonne */
export const WATER_STYLES = ['Ruhig', 'Glitzer', 'Klassisch'];
function makeWaterMaterial() {
  const blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); blank.needsUpdate = true;
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uTime: { value: 0 }, uColor: { value: new THREE.Color('#3d8db0') }, uLight: { value: new THREE.Color(1, 1, 1) },
    uSky: { value: new THREE.Color('#9fd0f0') }, uSpark: { value: new THREE.Color(1, 1, 1) }, uRain: { value: 0 }, uAlpha: { value: 0.66 },
    uSunDir: { value: new THREE.Vector3(0.3, 0.8, 0.5).normalize() }, uFlow: { value: new THREE.Vector2() }, uFlowOff: { value: new THREE.Vector2() },
    uStyle: { value: 0 }, uWSize: { value: new THREE.Vector2(1, 1) },
    uTS: { value: new THREE.Color() }, uTD: { value: new THREE.Color() }, uTK: { value: 0 }, uSea: { value: 0 }, uWave: { value: new THREE.Vector2() },
    uSMs: { value: 2048 }, uSK: { value: 0 }, uSr: { value: 0 }, uHq: { value: 0 }, uH: { value: new THREE.Vector4() }, uH2: { value: new THREE.Vector4(1, 1, 0.5, 0) }, uH3: { value: new THREE.Vector4(0, 0, 0, 0) }, uHb: { value: new THREE.Vector2(0, 0) },
    uHc: { value: [new THREE.Color(), new THREE.Color(), new THREE.Color(), new THREE.Color()] }
  }]);
  uniforms.uSM = { value: blank }; uniforms.uSMx = { value: new THREE.Matrix4() };
  uniforms.uWData = { value: blank }; uniforms.uWAmp = { value: blank };
  return new THREE.ShaderMaterial({
    transparent: true, fog: true, uniforms,
    vertexShader: `
      varying vec3 vW; varying vec4 vWv; uniform float uSea, uTime; uniform vec2 uWave, uWSize; uniform sampler2D uWAmp;
      #include <fog_pars_vertex>
      void main(){ vec4 w = modelMatrix*vec4(position,1.0); vWv = vec4(0.0, 0.0, 1.0, 0.0);
      if (uSea > 0.5) { // gleiche Rechnung wie World.waveAt
        vec4 A = texture2D(uWAmp, (w.xz + ${MARGIN}.5) / uWSize); float ds = A.b * 24.0;
        vec2 hs = (uWSize - ${2 * MARGIN + 1}.0) * 0.5, oq = max(abs(w.xz - hs) - hs, 0.0), nq = abs(position.xz); float od = length(oq), nk = (1.0 - smoothstep(27.0, 39.0, max(nq.x, nq.y))) * (1.0 + 0.9 * smoothstep(20.0, 130.0, od));
        float p1 = w.x * 0.62 + w.z * 0.34 - uTime * 1.1, p2 = -w.x * 0.5 + w.z * 1.15 - uTime * 1.7 + 1.3, sw = 0.62 * sin(p1) + 0.38 * sin(p2), b = max(0.0, sin(ds * 0.85 + uTime * 1.25 + 0.8 * sin(w.x * 0.11 + w.z * 0.13)));
        b *= b; b *= b; vWv = vec4(sw * uWave.x * A.r * 2.5 + b * uWave.y * A.g, b * A.g, A.b, (0.41 * cos(p1) + 0.17 * cos(p2)) * uWave.x * A.r * 2.5); vWv *= vec4(nk, min(nk, 1.0), 1.0, nk); w.y += vWv.x; } // w: Neigung zum Licht, färbt Wellenberge hell und Täler dunkel
      vW = w.xyz; vec4 mvPosition = viewMatrix*w; gl_Position = projectionMatrix*mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform vec3 uColor, uLight, uSky, uSpark, uSunDir; uniform float uTime, uRain, uAlpha, uStyle;
      uniform vec2 uFlow, uFlowOff, uWSize, uWave; uniform sampler2D uWData; varying vec3 vW; varying vec4 vWv; uniform vec3 uTS, uTD; uniform float uTK, uSea;
      uniform sampler2D uSM; uniform mat4 uSMx; uniform float uSMs, uSK, uSr, uHq; uniform vec4 uH, uH2, uH3; uniform vec2 uHb; uniform vec3 uHc[4];
      #include <packing>
      #include <fog_pars_fragment>
      // Schatten von Booten, Stegen, Bäumen und Figuren auf der Wasserfläche: 1 = voll im Schatten
      float smp(vec2 u, float z){ return step(unpackRGBAToDepth(texture2D(uSM, u)), z); }
      float wshade(vec3 p){ vec4 c = uSMx * vec4(p, 1.0); vec3 q = c.xyz / c.w; if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0 || q.z > 1.0) return 0.0;
        float e = 1.3 / uSMs, z = q.z - 0.0009, s = (smp(q.xy, z) * 2.0 + smp(q.xy + vec2(e, 0.0), z) + smp(q.xy - vec2(e, 0.0), z) + smp(q.xy + vec2(0.0, e), z) + smp(q.xy - vec2(0.0, e), z)) / 6.0;
        vec2 so = uSr < 1000.0 ? vec2(0.0) : vec2(floor(uSr / 1000.0) - 500.0, mod(uSr, 1000.0) - 500.0) / 1000.0; return s * (1.0 - smoothstep(0.36, 0.455, length(q.xy - 0.5 - so))); }
      // Umriss des Boots: halbe Breite an der Stelle t (-1 Heck, 1 Bug)
      float hw(float t){ float a = uHb.x < 0.5 ? pow(max(0.0, 1.0 - pow(abs(t), 2.3)), 0.56) : t < 0.05 ? 1.0 - 0.1 * t * t : pow(max(0.0, 1.0 - pow((t - 0.05) / 0.95, 2.1)), 0.92); return a * uH2.y; }
      float h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
      float vn(vec2 x){ vec2 i = floor(x), f = fract(x), u = f*f*(3.0-2.0*f);
        return mix(mix(h12(i), h12(i+vec2(1.0,0.0)), u.x), mix(h12(i+vec2(0.0,1.0)), h12(i+vec2(1.0,1.0)), u.x), u.y); }
      // Wertrauschen mit Ableitung (quintisch, damit die Normalen keine Kanten haben): x = Wert, yz = Gradient
      vec3 vnd(vec2 x){ vec2 i = floor(x), f = fract(x);
        vec2 u = f*f*f*(f*(f*6.0-15.0)+10.0), du = 30.0*f*f*(f*(f-2.0)+1.0);
        float a = h12(i), b = h12(i+vec2(1.0,0.0)), c = h12(i+vec2(0.0,1.0)), d = h12(i+vec2(1.0,1.0)), k = a-b-c+d;
        return vec3(a + (b-a)*u.x + (c-a)*u.y + k*u.x*u.y, du*(vec2(b-a, c-a) + k*u.yx)); }
      // drei langsame Wellenlagen: x = Höhe (0..1), yz = Gradient in Weltmetern; big = nur die großen Lagen
      vec3 waves(vec2 p, float t, out vec3 big){
        // große Lagen leicht gestreckt (Wind) -> lesen sich als weiche Wellenbänder statt Flecken
        const mat2 R0 = mat2(0.88, 0.47, -0.47, 0.88), R1 = mat2(0.97, 0.26, -0.26, 0.97), R2 = mat2(0.28, -0.96, 0.96, 0.28);
        const vec2 S0 = vec2(0.14, 0.27), S1 = vec2(0.3, 0.78);
        vec3 n = vnd((R0*p)*S0 + t*vec2(0.008, 0.024)); vec3 acc = vec3(n.x, (n.yz*S0)*R0) * 0.52;
        n = vnd((R1*p)*S1 + t*vec2(-0.012, 0.05) + 7.3); acc += vec3(n.x, (n.yz*S1)*R1) * 0.32;
        big = acc / 0.84;
        n = vnd(R2*p*1.25 + t*vec2(0.06, 0.045)); acc += vec3(n.x, (n.yz*R2)*1.25) * 0.16;
        return acc;
      }
      void main(){
        float t = uTime;
        vec4 wd = texture2D(uWData, (vW.xz + ${MARGIN}.5) / uWSize);
        float shore = wd.r, mask = wd.g, depth = wd.b * 4.0 - 0.5 + vWv.x; if (mask < 0.004) discard;
        float dc = mix(depth, min(depth, vWv.z * 24.0 * 0.115), uSea); // Farbe: Am Meer wird es über gut 20 m langsam dunkler
        float sG = 1.0 - step(0.5, abs(uStyle - 1.0)), sK = step(1.5, uStyle);
        float fl = length(uFlow), flowK = clamp(fl * 1.5, 0.0, 1.0);
        vec2 p = vW.xz - uFlowOff;   // Muster treibt mit der Strömung
        vec3 big, wv = waves(p, t, big);
        vec3 N = normalize(vec3(-wv.y * 0.5, 1.0, -wv.z * 0.5)), N1 = normalize(vec3(-big.y * 0.5, 1.0, -big.z * 0.5));
        vec3 V = normalize(cameraPosition - vW), L = normalize(uSunDir);

        // Farbe nach Tiefe: flach heller/türkis, tief dunkler blau
        float deepK = smoothstep(0.08, 0.8, shore), shalK = 1.0 - smoothstep(0.0, 0.8, dc); deepK = mix(deepK, smoothstep(0.1, 0.95, vWv.z), uSea);
        float lum = dot(uColor, vec3(0.3, 0.59, 0.11));
        vec3 shal = mix(uColor, vec3(lum) * vec3(0.5, 1.5, 1.05), 0.6) * 1.22;
        vec3 teal = vec3(lum) * vec3(0.22, 1.42, 1.22), base0 = mix(uColor, teal, 0.72);
        vec3 col = mix(mix(base0, shal, 0.4), base0 * vec3(0.5, 0.72, 0.84), deepK);
        col = mix(col, shal * 1.1, shalK * 0.75);
        col = mix(col, mix(uTS, uTD, max(deepK * 0.85, smoothstep(0.2, 2.5, dc))) * lum / 0.188, uTK); // Farbe des Gewässers
        col = mix(col, uSky, 0.1 * sK) * uLight;

        col *= mix(1.0, 0.68, smoothstep(0.35, 1.5, dc)); // nach unten hin verschluckt das Wasser das Licht
        if (uSea > 0.5) { vec2 hs = (uWSize - ${2 * MARGIN + 1}.0) * 0.5; float od = length(max(abs(vW.xz - hs) - hs, 0.0)); col *= mix(vec3(1.0), vec3(0.52, 0.7, 0.9), smoothstep(8.0, 130.0, od)); } // offenes Meer: dunkles Blau
        // sanfte, großflächige Farbbewegung + weiche helle Wellenbänder
        float hgt = wv.x;
        // gemalte Tiefenstufen mit unruhigem Rand + geschwungene helle Wellenstriche (im Pixelraster der Welt)
        vec2 pg = (floor(p * 26.0) + 0.5) / 26.0;
        float kd = clamp(dc / 2.6, 0.0, 1.0) + (vn(pg * 1.3 + t * 0.03) - 0.5) * 0.22 + (h12(floor(p * 13.0)) - 0.5) * 0.035, st4 = floor(kd * 4.0) / 3.0;
        col *= mix(vec3(1.24, 1.26, 1.12), vec3(0.72, 0.8, 0.9), clamp(st4, 0.0, 1.0));
        vec2 lw = pg * vec2(0.55, 0.95) + vec2(vn(pg * 0.7 + t * 0.05), vn(pg * 0.7 + 31.0 - t * 0.04)) * 1.5 + vec2(t * 0.02, t * 0.045);
        float ridge = abs(vn(lw * 1.6) - 0.5), lmask = smoothstep(0.52, 0.6, vn(pg * 0.8 + vec2(-t * 0.03, 9.0)));
        float wline = step(ridge, 0.017) * lmask, wsh = step(ridge, 0.045) * (1.0 - step(ridge, 0.017)) * lmask;
        float vd = length(cameraPosition - vW), lfade = 1.0 - smoothstep(14.0, 34.0, vd);
        col *= 0.9 + 0.2 * smoothstep(0.2, 0.8, big.x);
        col *= 0.96 + 0.08 * clamp(dot(N, L), 0.0, 1.0); col *= 1.0 + (clamp(vWv.x * 0.8, -0.25, 0.35) - clamp(vWv.w * 2.6, -0.42, 0.42)) * uSea;
        float crest = smoothstep(0.56, 0.64, hgt) * (1.0 - smoothstep(0.66, 0.8, hgt)) * (1.0 - sK);
        col += (uSpark * 0.6 + uSky * uLight * 0.4) * crest * (0.045 + 0.02 * sG);

        // Schatten: im Pixelraster der Welt, von den Wellen leicht verzogen
        float shd = uSK > 0.01 ? wshade(vec3((floor(vW.x * 26.0) + 0.5) / 26.0 + big.y * 0.16, vW.y, (floor(vW.z * 26.0) + 0.5) / 26.0 + big.z * 0.16)) * uSK : 0.0;
        col *= mix(vec3(1.0), vec3(0.2, 0.3, 0.45), shd); wline *= 1.0 - shd * 0.55;

        // Himmelsspiegelung bei flachem Blickwinkel (Fresnel)
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float fr = clamp(0.02 + 0.8 * pow(1.0 - ndv, 3.4), 0.0, 0.6);
        col = mix(col, mix(uSky, uSky * mix(vec3(0.42, 0.92, 0.95), uTS / max(dot(uTS, vec3(0.3, 0.59, 0.11)), 0.02) * 0.75, uTK * 0.75), 0.8) * (0.66 + 0.2 * uLight), fr * 0.52);

        // Boot im Wasser: dunkle Kante am Rumpf, Spiegelbild, Schaumsaum
        float hFoam = 0.0, hA = 0.0;
        if (uHq > 0.5) {
          vec2 hr = vW.xz - uH.xy, q = vec2(hr.x * uH.w - hr.y * uH.z, hr.x * uH.z + hr.y * uH.w); float hl = uH2.x;
          if (abs(q.x) < uH2.y + 9.0 && abs(q.y) < hl + 9.0) {
            float ht = q.y / hl, w = hw(clamp(ht, -1.0, 1.0)), hd = abs(ht) < 1.0 ? (abs(q.x) - w) * (ht > 0.5 ? 0.75 : 1.0) : length(vec2(max(abs(q.x) - w, 0.0), (abs(ht) - 1.0) * hl)), fast = clamp(uH2.w / 5.0, 0.0, 1.0);
            if (hd < -0.06) discard; // im Boot ist es trocken, auch wenn eine Welle höher steht als die Planken
            float dk = exp(-max(hd, 0.0) * 2.6); col *= 1.0 - 0.5 * dk; hA = dk;
            if (uHq > 1.5) { // Spiegelbild: vom Wasserpunkt schräg nach oben zum Rumpf
              vec3 cv = vW - cameraPosition; float ch = length(cv.xz), tanE = max(0.06, -cv.y / ch); vec2 dw = cv.xz / ch, u = vec2(dw.x * uH.w - dw.y * uH.z, dw.x * uH.z + dw.y * uH.w); float mx = min(max(uH2.z, uH3.w) / tanE, 9.0), st = mx / 11.0, row = (vn(vec2(dot(pg, vec2(-dw.y, dw.x)) * 1.2, dot(pg, dw) * 6.0) + t * 0.35) - 0.5), hit = 0.0; vec3 rc = vec3(0.0);
              vec2 sd = vec2(-u.y, u.x); float s0 = 0.0; bool inH = false;
              if (hd < mx) for (int i = 0; i < 11; i++) { float s = (float(i) + 0.55) * st, h = s * tanE; vec2 b = q + u * s + sd * row * (0.12 + s * 0.16); float bt = b.y / hl;
                if (!inH && abs(bt) < 1.0 && abs(b.x) < hw(bt)) { // Rumpf getroffen: Stelle genau einkreisen, damit die Farbbänder glatt bleiben
                  inH = true; float lo = s0, hi = s; for (int k = 0; k < 5; k++) { float m = (lo + hi) * 0.5; vec2 e = q + u * m + sd * row * (0.12 + m * 0.16); if (abs(e.y) < hl && abs(e.x) < hw(e.y / hl)) hi = m; else lo = m; }
                  float hh = hi * tanE, tp = uH2.z + uHb.y * pow(max(bt, 0.0), 2.0); if (hh < tp) { rc = hh < tp * 0.1 ? uHc[0] : hh > tp * 0.86 ? uHc[2] : uHc[1]; hit = 1.0 - 0.45 * hh / max(uH3.w, tp); break; } }
                if (h < uH3.w && b.y > uH3.x && b.y < uH3.y && abs(b.x) < uH3.z) { rc = uHc[3]; hit = 1.0 - 0.45 * h / uH3.w; break; } s0 = s; }
              col = mix(col, rc * uLight * 0.62 * (1.0 - 0.45 * shd), hit * (0.44 + 0.3 * fr) * (0.82 + 0.36 * row)); hA = max(hA, hit * 0.5);
            }
            float fz = vn(pg * 3.4 + vec2(t * 0.5, -t * 0.35)), bow = smoothstep(0.1, 0.85, ht) * fast; // Saum am Rumpf, am Bug mit der Fahrt breiter
            hFoam = step(hd, 0.035 + 0.05 * fz * fz + bow * (0.1 + 0.34 * fz) + fast * 0.05 * fz) * step(-0.13, hd) * max(step(0.3, bow), step(0.5 - 0.2 * fast, vn(pg * vec2(1.7, 1.7) + t * 0.22))) * (0.55 + 0.45 * fast);
          }
        }

        col = mix(col, mix(shal * 1.5, uSky, 0.35) * uLight, wline * 0.7 * lfade); col *= 1.0 - wsh * 0.14 * lfade;

        // Sonnenglanz: weiche, zum Betrachter gestreckte Bahn, darin sanfte Querstriche (quer zur Sonnenrichtung, fest in der Welt)
        vec3 Rl = reflect(-V, N1);
        vec2 lz = L.xz / max(length(L.xz), 1e-3), rz = Rl.xz / max(length(Rl.xz), 1e-3), vp = vec2(-lz.y, lz.x);
        float dAz = (lz.x * rz.y - lz.y * rz.x) + (1.0 - step(0.0, dot(lz, rz))) * 3.0, dEl = Rl.y - L.y;
        float env = exp(-dAz * dAz / 0.016 - dEl * dEl / 0.12) * step(0.0, L.y);
        float dash = smoothstep(0.52, 0.78, vn(vec2(dot(p, vp) * 0.55, dot(p, lz) * 4.2) + vec2(t * 0.1, t * 0.3)));
        float sd = max(dot(reflect(-V, N), L), 0.0);
        float gl = env * (0.01 + 0.13 * step(0.5, dash) + 0.3 * smoothstep(0.97, 0.995, sd));
        gl *= 1.0 - min(1.0, shd * 1.25); col += uSpark * gl;

        // Glitzer: feine, einzelne Funken, die weich auf- und abblenden
        float spark = 0.0;
        if (sG > 0.5) {
          vec2 sp = p * 2.6 + vec2(t * 0.05, 0.0), ci = floor(sp), cf = fract(sp);
          float r = h12(ci + 17.0);
          vec2 c = vec2(h12(ci + 3.1), h12(ci + 9.7)) * 0.6 + 0.2;
          float d = length(cf - c), aa = max(fwidth(sp.x), 0.02);
          float tw = pow(max(sin(t * 1.7 + r * 40.0), 0.0), 8.0);
          spark = (1.0 - smoothstep(0.05, 0.05 + aa * 1.2, d)) * tw * step(0.5, r);
          spark *= 0.45 + 0.55 * smoothstep(0.0, 0.6, env + crest);
          col += uSpark * spark * 0.42;
        }
        // Klassisch: die alten Wellenbänder, aber weich statt Pixelblöcke
        float band = 0.0;
        if (sK > 0.5) {
          vec2 q = p; float tk = t * 0.75;
          float w = sin(q.x*1.6 + tk*1.1 + sin(q.y*0.8 + tk*0.5)*1.6) * sin(q.y*2.1 - tk*0.8 + q.x*0.3);
          band = smoothstep(0.78, 0.94, w + (vn(q * 1.7 - t * 0.2) - 0.5) * 0.22) * smoothstep(0.3, 0.7, vn(q * 0.8 + vec2(t * 0.25, -t * 0.18)));
          col += uSpark * band * 0.22;
        }

        // Strömung: feine Schlieren entlang der Fließrichtung
        float streak = 0.0;
        if (fl > 0.001) {
          vec2 fd = uFlow / fl, fp = vec2(dot(p, fd), dot(p, vec2(-fd.y, fd.x)));
          float s = vn(vec2(fp.x * 0.32, fp.y * 2.6)) * 0.65 + vn(vec2(fp.x * 0.7 + 13.0, fp.y * 5.0)) * 0.35;
          streak = smoothstep(0.6, 0.8, s) * flowK * (1.0 - shalK * 0.5);
          col = mix(col, col * 1.1 + uSky * 0.04 + uSpark * uLight * 0.025, streak);
        }

        // Regen: dünne, weiche Ringe
        float rings = 0.0;
        if (uRain > 0.0) {
          for (int k = 0; k < 2; k++) {
            vec2 g = p / 1.3 + float(k) * vec2(0.43, 0.71), cell = floor(g);
            float ph = h12(cell + float(k) * 7.3), tt = fract(t * 0.75 + ph);
            vec2 c0 = vec2(0.3) + 0.4 * vec2(h12(cell + 3.1), h12(cell + 7.7));
            float d = length(fract(g) - c0) * 1.3, rr = 0.03 + tt * 0.42, wdt = max(0.03, fwidth(d) * 0.9);
            rings += (1.0 - smoothstep(0.0, wdt, abs(d - rr))) * (1.0 - tt) * (1.0 - tt);
          }
          col += uRain * rings * (uSpark * 0.16 + uSky * 0.18);
        }

        // Uferschaum: schmales, weiches, sanft pulsierendes Band an der Uferlinie + leise auslaufende Welle
        float fn = vn(p * 1.1 + vec2(t * 0.08, -t * 0.05));
        float pulse = 0.5 + 0.5 * sin(t * 0.8 + fn * 5.0);
        float fj = (h12(floor(p * 13.0)) - 0.5) * 0.016 + (vn(pg * 3.1 + t * 0.1) - 0.5) * 0.034, fw = 0.014 + 0.014 * pulse;
        float foam = 1.0 - step(fw + fj, depth);                                    // helle Kante direkt am Ufer
        float lp = fract(t * 0.09 + fn * 0.35), d2 = 0.1 + lp * 0.24;
        float lap = (1.0 - step(0.018, abs(depth + fj * 0.8 - d2))) * step(0.28, vn(pg * 2.2 + 5.0)) * (1.0 - lp) * 0.75; // auslaufende Welle
        foam = max(foam, lap) * smoothstep(0.0, 0.2, mask);
        if (uSea > 0.5) { // Brecher vor dem Strand, bei Wind auch Schaumkronen draußen
          float nz = vn(pg * 2.6 + vec2(t * 0.25, -t * 0.2)) * 0.6 + vn(pg * 6.5) * 0.4; foam = max(foam, step(1.02 - 0.5 * smoothstep(0.02, 0.16, uWave.y), vWv.y * 0.62 + nz * 0.55) * 0.95);
          foam = max(foam, step(0.66, vn(pg * vec2(0.8, 1.7) + vec2(-t * 0.35, t * 0.2)) * 0.62 + clamp(vWv.x / max(uWave.x, 0.02) * 0.2, 0.0, 0.42) * smoothstep(0.07, 0.2, uWave.x) + (h12(floor(p * 13.0)) - 0.5) * 0.06) * smoothstep(0.07, 0.14, uWave.x) * 0.8); }
        foam = max(foam, hFoam); vec3 foamCol = mix(vec3(0.9, 0.95, 1.0), uSky, 0.15) * uLight * (1.0 - 0.45 * shd);
        col = mix(col, foamCol, foam * 0.85);

        // Transparenz: flach durchsichtiger, tief satter
        float a = mix(0.3, 0.985, smoothstep(0.0, mix(0.95, 1.5, uSea), dc)) * min(1.0, uAlpha / 0.66);
        a += (wline * 0.35 + wsh * 0.06) * lfade;
        a = mix(a, 0.95, fr * 0.5 + foam * 0.55);
        a = mix(a, max(a, 0.62), shd * 0.55); a = mix(a, max(a, 0.9), hA); a += gl * 0.5 + spark * 0.3 + band * 0.12 + rings * uRain * 0.1 + streak * 0.05;
        gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
        #include <fog_fragment>
      }`
  });
}

/* Pixel-Pass: Szene in niedriger Auflösung + Konturen über Tiefe + Stil (Farbe, Leuchten, Tiefenunschärfe, Palette) */
const _shR = new THREE.Vector3(), _shU = new THREE.Vector3(), _shT = new THREE.Vector3();
export class PixelPass {
  constructor(renderer, hdr = true) {
    this.r = renderer; this.px = 3; this.outline = 0.55; this.levels = 28; this.hdr = hdr; this.focusD = 8;
    this._makeRT();
    const C = () => new THREE.Color(1, 1, 1);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { tC: { value: this.rt.texture }, tD: { value: this.rt.depthTexture }, res: { value: new THREE.Vector2() }, near: { value: 0.1 }, far: { value: 300 }, uOut: { value: 0.55 }, uLevels: { value: 28 },
        uSat: { value: 1 }, uCon: { value: 1 }, uBri: { value: 1 }, uWarm: { value: 0 }, uShade: { value: C() }, uLite: { value: C() }, uTint: { value: 0 }, uBloom: { value: 0 }, uBlur: { value: 0 }, uFocD: { value: 8 },
        uVig: { value: 0 }, uDith: { value: 0 }, uPaint: { value: 0 }, uK: { value: 1 }, uPal: { value: Array.from({ length: 14 }, () => new THREE.Vector3()) }, uPalN: { value: 0 }, uClassic: { value: 0 }, uFogD: { value: 0 }, uAO: { value: 0 }, uFoc: { value: 400 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.0,1.0); }',
      fragmentShader: `
        uniform sampler2D tC, tD; uniform vec2 res; uniform float near, far, uOut, uLevels, uClassic, uFogD, uAO, uFoc; varying vec2 vUv;
        uniform float uSat, uCon, uBri, uWarm, uTint, uBloom, uBlur, uFocD, uVig, uDith, uPaint, uK; uniform vec3 uShade, uLite, uPal[14]; uniform int uPalN;
        float lin(vec2 uv){ float z = texture2D(tD, uv).r*2.0-1.0; return (2.0*near*far)/(far+near - z*(far-near)); }
        float h2(vec2 p){ vec3 q = fract(vec3(p.xyx)*0.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
        float vn(vec2 x){ vec2 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }
        float bayer(vec2 p){ ivec2 q = ivec2(mod(p, 4.0)); int i = q.x + q.y*4;
          float m[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); return (m[i]+0.5)/16.0 - 0.5; }
        void main(){
          vec2 px = 1.0/res, uv = vUv;
          // Pinselstrich: Bild in kleinen, gerichteten Tupfen verschieben
          if (uPaint > 0.01) { vec2 g = gl_FragCoord.xy / uK; float a = vn(g*0.035)*12.57; vec2 dir = vec2(cos(a), sin(a));
            float s = vn(vec2(dot(g,dir)*0.16, dot(g,vec2(-dir.y,dir.x))*0.5)) - 0.5; uv = clamp(uv + (dir*s*5.0 + (vec2(vn(g*0.4), vn(g*0.4+40.0))-0.5)*3.0) * px * uK * uPaint, px, 1.0-px); }
          vec3 c = texture2D(tC, uv).rgb; float d = lin(uv);
          // Tiefenunschärfe rund um die Figur
          if (uBlur > 0.01) {
            float coc = smoothstep(0.25, 1.9, abs(d - uFocD) / uFocD) * uBlur;
            if (coc > 0.04) { vec3 s = c; float w = 1.0; for (int i = 0; i < 10; i++) { float a = float(i)*2.399, rr = sqrt((float(i)+0.6)/10.0)*3.6*coc*uK; vec2 o = uv + vec2(cos(a), sin(a))*rr*px; float dd = lin(o); float k = dd > uFocD*0.75 || d < uFocD ? 1.0 : 0.15; s += texture2D(tC, o).rgb*k; w += k; } c = s/w; }
          }
          // Kontaktschatten: dunkel wird es, wo beidseits eines Punkts etwas näher an der Kamera liegt (Fugen, Füße, Kanten am Boden)
          if (uAO > 0.01 && d < 42.0) { float ao = 0.0, bj = bayer(gl_FragCoord.xy); for (int i = 0; i < 6; i++) { float a = (float(i) + bj) * 0.5236 + 0.26, R = (i % 2 == 0 ? 0.3 : 0.58) * (1.0 + 0.5 * bj); vec2 o = vec2(cos(a), sin(a)) * clamp(R * uFoc / d, 1.5, 46.0) * px; float A = d - lin(uv + o), B = d - lin(uv - o), m = R * 1.15; if (A > m * 1.7 || B > m * 1.7) continue; ao += clamp((clamp(A, -m, m) + clamp(B, -m, m)) / R - 0.05, 0.0, 1.0); }
            ao = min(1.0, ao / 6.0 * 2.3) * uAO * (1.0 - smoothstep(26.0, 42.0, d)); c *= mix(vec3(1.0), vec3(0.34, 0.32, 0.44), ao); }
          float fv = exp(-uFogD*uFogD*d*d), ou = uOut * smoothstep(0.0, 0.75, fv); // im Nebel verschwinden auch die Konturen
          if (ou > 0.01) {
            float dl = lin(uv-vec2(px.x,0.0)), dr = lin(uv+vec2(px.x,0.0)), du = lin(uv+vec2(0.0,px.y)), dd = lin(uv-vec2(0.0,px.y)), m = max(max(dl, dr), max(du, dd)); if (min(min(dl, dr), min(du, dd)) - d > 0.05 * d) m = d; // einzelne Punkte (Überblendung) bekommen keine schwarze Kontur
            float fo = 1.0 - smoothstep(22.0, 55.0, d);
            if (uClassic > 0.5) { if ((m - d) / d > 0.09 && d < far*0.6) c *= 1.0 - 0.6*ou; }
            else if ((m - d) / d > 0.055 && d < far*0.6) { float lc = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(c, mix(vec3(lc), c, 1.25) * vec3(0.24, 0.21, 0.3), ou * mix(0.45, 1.0, fo)); } // Kontur: dunkler, satter, leicht violett
            else { float cv = (max(dl + dr, du + dd) - 2.0*d) / d, cc = (min(dl + dr, du + dd) - 2.0*d) / d; // Kanten: erhabene heller, Fugen dunkler
              if (cv > 0.006 && cv < 0.05 && cc > -0.004) c *= 1.0 + 0.42 * ou * fo * vec3(1.05, 1.0, 0.85); else if (cc < -0.008 && cc > -0.06) c *= 1.0 - 0.3 * ou * fo; }
          }
          // Leuchten: helle Stellen strahlen ab
          if (uBloom > 0.01) { vec3 s = vec3(0.0); for (int i = 0; i < 10; i++) { float a = float(i)*2.399, rr = sqrt((float(i)+0.5)/10.0)*7.0*uK; vec3 q = texture2D(tC, uv + vec2(cos(a), sin(a))*rr*px).rgb; s += q * smoothstep(0.5, 1.1, max(q.r, max(q.g, q.b))); } c += s/10.0 * uBloom * 0.75; }
          // Farbe
          vec3 g = pow(max(c, 0.0), vec3(1.0/2.2)) * uBri;
          g = (g - 0.5) * uCon + 0.5; g += vec3(0.09, 0.02, -0.1) * uWarm;
          float l = dot(g, vec3(0.3, 0.59, 0.11)); g = mix(vec3(l), g, uSat);
          if (uTint > 0.01) { vec3 t = mix(uShade, uLite, smoothstep(0.12, 0.85, l)); vec3 soft = mix(2.0*g*t, 1.0 - 2.0*(1.0-g)*(1.0-t), step(0.5, g)); g = mix(g, mix(soft, t*(0.35 + l*0.9), 0.35), uTint*0.8); }
          if (uVig > 0.01) { vec2 q = vUv - 0.5; g *= 1.0 - uVig * smoothstep(0.18, 0.62, dot(q, q)*1.5); }
          g = clamp(g, 0.0, 1.0);
          float by = uDith > 0.01 ? bayer(gl_FragCoord.xy) * uDith : 0.0;
          if (uPalN > 0) { g += by * 0.16; float best = 9.0; vec3 bc = g; for (int i = 0; i < 14; i++) { if (i >= uPalN) break; vec3 e = g - uPal[i]; float dd = dot(e*e, vec3(0.9, 1.6, 0.6)); if (dd < best) { best = dd; bc = uPal[i]; } } g = bc; }
          else if (uLevels > 0.5) g = floor((g + by/uLevels)*uLevels + 0.5)/uLevels;
          gl_FragColor = vec4(pow(g, vec3(2.2)), 1.0);
          #include <colorspace_fragment>
        }`,
      depthTest: false, depthWrite: false
    });
    this.scene = new THREE.Scene(); this.cam = new THREE.Camera();
    this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat));
  }
  setStyle(s, lite = false) {
    const u = this.mat.uniforms, g = (c, h) => { c.set(h); c.convertLinearToSRGB(); };
    u.uSat.value = s.sat; u.uCon.value = s.contrast; u.uBri.value = s.bright; u.uWarm.value = s.warm; g(u.uShade.value, s.shade); g(u.uLite.value, s.light); u.uTint.value = s.tint;
    u.uBloom.value = lite ? 0 : s.bloom; u.uBlur.value = lite ? 0 : s.blur; u.uPaint.value = lite ? 0 : s.paint; u.uVig.value = s.vignette; u.uDith.value = s.dither;
    const P = PALETTES[s.palette] || []; u.uPalN.value = P.length; const c = new THREE.Color(); P.forEach((h, i) => { g(c, h); u.uPal.value[i].set(c.r, c.g, c.b); });
  }
  _makeRT() {
    if (this.rt) { this.rt.depthTexture.dispose(); this.rt.dispose(); }
    this.rt = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, type: this.hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, depthBuffer: true });
    this.rt.depthTexture = new THREE.DepthTexture(4, 4); this.rt.depthTexture.type = THREE.UnsignedIntType;
    if (this.mat) { this.mat.uniforms.tC.value = this.rt.texture; this.mat.uniforms.tD.value = this.rt.depthTexture; if (this.w) this.setSize(this.w, this.h); }
  }
  setHDR(on) { if (on === this.hdr) return; this.hdr = on; this._makeRT(); }
  setSize(w, h) {
    this.w = w; this.h = h;
    // Ein Bildpixel ist immer eine ganze Zahl Gerätepixel, sonst wirken die Pixel ungleich groß. px <= 1: bis zu 1,5-fache Dichte
    const dpr = devicePixelRatio || 1, px = this.px * (this.classic ? 1 : this.pxScale || 1), k = px <= 1 ? Math.min(dpr, 1.5) : dpr / Math.max(1, Math.round(px * dpr));
    const rw = Math.max(1, Math.round(w * k)), rh = Math.max(1, Math.round(h * k));
    this.rt.setSize(rw, rh); this.mat.uniforms.res.value.set(rw, rh); this.mat.uniforms.uK.value = Math.max(0.4, Math.min(w, h) / 1.0 * k / 330);
    this.r.setPixelRatio(1); this.r.setSize(rw, rh, false);
  }
  render(scene, camera) {
    const u = this.mat.uniforms; u.near.value = camera.near; u.far.value = camera.far; u.uOut.value = this.outline; u.uLevels.value = this.levels; u.uFocD.value = this.focusD; u.uClassic.value = this.classic ? 1 : 0;
    u.uFogD.value = scene.fog ? scene.fog.density : 0; u.uAO.value = this.classic ? 0 : this.ao || 0; u.uFoc.value = u.res.value.y / (2 * Math.tan(camera.fov * Math.PI / 360));
    this.r.setRenderTarget(this.rt); this.r.render(scene, camera);
    this.r.setRenderTarget(null); this.r.render(this.scene, this.cam);
  }
}

/* ------------------------------------------------------------------ */
/* Welt                                                                */
/* ------------------------------------------------------------------ */
const DEPTHS = [0.46, 0.92, 1.6, 2.2, 2.7, 3.0]; // Wassertiefe je Kachel Abstand zum Ufer: erst flach, dann steil
const smooth01 = v => { v = v < 0 ? 0 : v > 1 ? 1 : v; return v * v * (3 - 2 * v); };
const clampN = (v, a, b) => v < a ? a : v > b ? b : v;
export const WADE = 0.6; // so tief darf die Figur hinein (Hüfthöhe)
const MAX_FIRE = 4, BATCH = new Set(['strandhafer', 'treibholz', 'findling', 'steinmann', 'latsche', 'enzian', 'toterbaum', 'birke', 'wollgras', 'wurzel', 'lavender', 'mushrooms', 'fern', 'bush', 'rock', 'waterrock', 'pine', 'oak', 'stump', 'log', 'sunflower', 'raspberry', 'blueberry']);
export class World {
  constructor(scene) {
    this.scene = scene; this.time = 0; this.uTime = { value: 0 }; this.uWind = { value: 1 };
    this.grad = toonGradient(); this.decoDensity = 1; this.tile = 3;
    const blankTex = () => { const x = new THREE.DataTexture(new Uint8Array([0, 128, 128, 255]), 1, 1); x.needsUpdate = true; return x; }, cols = n => Array.from({ length: n }, () => new THREE.Color());
    this.matTerrain = new THREE.MeshToonMaterial({ gradientMap: this.grad });
    this.uGround = { uGT: { value: groundTexture() }, uDet: { value: 0.8 }, uTime: this.uTime, uCaus: { value: 0.8 }, uTx: { value: 32 }, uDap: { value: 0.5 }, uGid: { value: blankTex() }, uTone: { value: blankTex() }, uGSize: { value: new THREE.Vector3(1, 1, MARGIN) },
      uBase: { value: cols(GROUND.length) }, uVarA: { value: cols(GROUND.length) }, uVarB: { value: cols(GROUND.length) }, uVarC: { value: cols(GROUND.length) }, uSnow: { value: 0 }, uCliff: { value: G.ROCK }, uShoreC: { value: new THREE.Color('#6e4c30') } };
    patchTerrain(this.matTerrain, this.uGround); this.fogMul = 1;
    this.uSurface = { uST: { value: surfaceTexture() }, uSurf: { value: 0.85 } };
    this.matProp = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: this.grad, side: THREE.DoubleSide, shadowSide: THREE.BackSide });
    this.matSway = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: this.grad, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide });
    this.matDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); this.matDepth.onBeforeCompile = sh => patchSurface(sh, this.uSurface, true); // Schatten mit Blattlücken
    this.uOcc = { value: 0 }; this.uOccLow = { value: 0.25 }; this.uFocus = { value: new THREE.Vector3() }; this.uCam = { value: new THREE.Vector3() };
    this.matProp.onBeforeCompile = sh => { patchSurface(sh, this.uSurface); this._occlusion(sh); };
    this.matSway.onBeforeCompile = sh => {
      patchSurface(sh, this.uSurface); this._occlusion(sh);
      sh.uniforms.uTime = this.uTime; sh.uniforms.uWind = this.uWind;
      sh.vertexShader = 'uniform float uTime; uniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 shBase = transformed;
        #ifdef USE_INSTANCING
          vec3 ip = vec3(instanceMatrix[3]);
          float sw = sin(uTime*0.95 + ip.x*0.35 + ip.z*0.28) + 0.35*sin(uTime*1.7 + ip.x*0.9);
          float hh = max(position.y - 0.4, 0.0);
          float bend = hh / (1.0 + hh * 0.35); // große Bäume wiegen sich nur leicht
          transformed.x += sw * 0.028 * uWind * bend; transformed.z += sw * 0.016 * uWind * bend;
        #endif`).replace('#include <worldpos_vertex>', THREE.ShaderChunk.worldpos_vertex.replace('vec4( transformed, 1.0 )', 'vec4( shBase, 1.0 )')).replace('#include <begin_vertex>\n vT', '#include <begin_vertex>\n vT');
      if (!/shBase, 1/.test(sh.vertexShader)) console.warn('Schatten-Anker fehlt');
    };
    this.matFoam = new THREE.MeshBasicMaterial({ color: '#dff4f2', transparent: true, opacity: 0.8, depthWrite: false });
    this.matFlame = new THREE.MeshBasicMaterial({ color: '#ffb347' });
    this.matFlame2 = new THREE.MeshBasicMaterial({ color: '#fff0a0' });
    this.matGlow = new THREE.MeshBasicMaterial({ color: '#ffe08a' });
    this._models(1); this.modelQ = 1;
    this.inst = {};
    this.group = new THREE.Group(); scene.add(this.group);
    this.propGroup = new THREE.Group(); scene.add(this.propGroup);
    this.firePool = []; this.flames = []; this.fireLights = []; this.smokeSrc = [];

    // Licht
    this.hemi = new THREE.HemisphereLight('#ffffff', '#445533', 1); scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight('#ffffff', 2); this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0008; this.sun.shadow.normalBias = 0.045; this.sun.shadow.radius = 1.6;
    scene.add(this.sun, this.sun.target);
    scene.fog = new THREE.FogExp2('#bfe0f0', 0.01);
    scene.background = new THREE.Color('#9fd0f0');

    this.water = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), makeWaterMaterial());
    this.water.rotation.x = -Math.PI / 2; this.water.renderOrder = 2; scene.add(this.water);
    // pro Bild: Strömungs-Versatz aufsummieren (weich bei Änderungen) und Sonnenrichtung aus applyLight übernehmen
    const wu = this.water.material.uniforms; let wT = 0;
    this.water.onBeforeRender = () => {
      const t = wu.uTime.value, dt = Math.min(0.1, Math.max(0, t - wT)); wT = t;
      if (dt) wu.uFlowOff.value.addScaledVector(wu.uFlow.value, dt);
      if (this.sunDir && this.sunDir !== this._waterSun) { this._waterSun = this.sunDir; wu.uSunDir.value.copy(this.sunDir).normalize(); }
    };

    this._initRain(); this._initFlies(); this._initBees(); this._initSeasonFx(); this._initLife(); this.season = 'summer'; this.frozen = false;
  }

  /* ---------- Verdeckung: Objekte zwischen Kamera und Spieler werden gerastert ausgeblendet ---------- */
  // Entschieden wird je Objekt, nicht je Bildpunkt: Ein Baum im Weg verschwindet ganz (schmaler Übergang, beim Laufen nur ein paar Bilder lang), statt als Punktraster stehen zu bleiben.
  _occlusion(sh) {
    sh.uniforms.uOcc = this.uOcc; sh.uniforms.uOccLow = this.uOccLow; sh.uniforms.uFocus = this.uFocus; sh.uniforms.uCam = this.uCam;
    sh.vertexShader = 'attribute vec2 aH; uniform float uOcc, uOccLow; uniform vec3 uFocus, uCam; varying float vOccK;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vOccK = 0.0;
      if (uOcc > 0.5) {
        mat4 om = modelMatrix;
        #ifdef USE_INSTANCING
          om = modelMatrix * instanceMatrix;
        #endif
        vec3 oc = om[3].xyz, sg = uCam - uFocus; float os = length(om[0].xyz), oh = aH.x * os, or = aH.y * os, gl2 = max(dot(sg.xz, sg.xz), 0.01), gl = sqrt(gl2);
        float tr = dot(oc.xz - uFocus.xz, sg.xz) / gl2, tc = clamp(tr, 0.0, 1.0), od = length(oc.xz - (uFocus.xz + sg.xz * tc));
        float need = mix(0.35, 1.3, tc) + or * 0.8, ly = uFocus.y - 0.5 + (sg.y + 0.5) * clamp(tr - or / gl, 0.0, 1.0); // Sichtlinie zur Hüfte: auch der Körper bleibt frei
        float khigh = uOccLow > 1.0 ? smoothstep(0.42, 0.5, oc.y + oh - uFocus.y + 0.95) : smoothstep(0.0, 0.12, oc.y + oh - ly);
        vOccK = (1.0 - smoothstep(need - 0.16, need, od)) * khigh * smoothstep(0.2, 0.34, tr * gl) * (1.0 - smoothstep(0.6, 0.8, (tr - 1.0) * gl - or));
      }`);
    sh.fragmentShader = 'varying float vOccK;\n' +
      `float occBayer(vec2 p){ int x = int(mod(p.x, 4.0)), y = int(mod(p.y, 4.0)); int i = x + y * 4;
        float m[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); return (m[i] + 0.5) / 16.0; }\n` +
      sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        if (vOccK > 0.02 && vOccK > occBayer(gl_FragCoord.xy)) discard;`);
  }
  // full: auch niedrige Dinge vor der Figur ausblenden (Fang zeigen, Figur anpassen)
  setFocus(on, focus, cam, full = false) { this.uOcc.value = on ? 1 : 0; this.uOccLow.value = full ? 3 : 0.25; if (on) { this.uFocus.value.copy(focus); this.uCam.value.copy(cam); } }

  /* ---------- Look ---------- */
  // 'fein' = detaillierte Pixel-Welt, 'klassisch' = glatte Low-Poly-Welt (classic.js). Wechselt ohne Neuladen.
  setLook(look) {
    const k = look === 'klassisch'; if (k === !!this.classic) return false;
    this.classic = k; uPtFix.value = k ? 1 : 0; this.waterFine = this.waterFine || this.water.material;
    if (k && !this.matTerrainC) {
      this.uGroundC = { uGT: { value: classicGroundTexture() }, uDet: this.uGround.uDet, uTime: this.uTime, uCaus: this.uGround.uCaus };
      this.matTerrainC = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: this.grad }); patchClassicTerrain(this.matTerrainC, this.uGroundC);
      this.waterC = classicWaterMaterial(this.waterFine.uniforms); for (const p of ['side', 'depthWrite', 'polygonOffset', 'polygonOffsetFactor', 'polygonOffsetUnits']) this.waterC[p] = this.waterFine[p];
    }
    this.water.material = k ? this.waterC : this.waterFine; this._models(this.modelQ); this._clearInst();
    if (this.map) this.rebuildAll();
    return true;
  }
  _clearInst() { for (const k of Object.keys(this.inst)) { this.group.remove(this.inst[k]); this.inst[k].dispose(); delete this.inst[k]; } }
  setBands(n) { fillGradient(this.grad.image.data, n); this.grad.needsUpdate = true; }
  setGroundDetail(v, soft = false) { this.uGround.uDet.value = v; this.uSurface.uSurf.value = this.classic ? 0 : Math.min(1, v); const f = soft ? THREE.LinearFilter : THREE.NearestFilter; for (const t of [this.uGround.uGT.value, this.uSurface.uST.value, ...(this.uGroundC ? [this.uGroundC.uGT.value] : [])]) if (t.magFilter !== f) { t.magFilter = f; t.needsUpdate = true; } }
  setShadowFocus(v, r) {
    this.shadowFocus = v ? v.clone() : null;
    if (v && r !== this.shadowR) { this.shadowR = r; const sc = this.sun.shadow.camera; sc.left = -r; sc.right = r; sc.top = r; sc.bottom = -r; sc.updateProjectionMatrix(); }
  }
  setShadowSize(n) { if (this.sun.shadow.mapSize.x === n) return; this.sun.shadow.mapSize.set(n, n); if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; } }
  // Entfernungsstufen: ferne Blöcke bekommen einfachere Modelle, Kleinkram verschwindet
  _updateLod(cx, cz) {
    const bias = this.lodBias || 0, near = 15 - bias * 6, mid = 30 - bias * 9, tiny = (this.tinyFar || 60) * (this.classic ? 2 : 1);
    for (const key in this.inst) {
      const im = this.inst[key], bs = im.boundingSphere; if (!bs) continue; const d = Math.max(0, Math.hypot(bs.center.x - cx, bs.center.z - cz) - bs.radius + 3), k = im.userData.model;
      const o = im.userData.lod ?? 9, l = d < near + (o <= 0 ? 1.5 : 0) ? 0 : d < mid + (o <= 1 ? 2.5 : 0) ? 1 : 2, g = (l ? this.decoLod[l - 1] : this.decoModels)[k]; im.userData.lod = l; if (im.geometry !== g) im.geometry = g;
      if (im.userData.cast) im.castShadow = d < (this.castFar || 40) + (im.castShadow ? 2 : 0);
      if (im.userData.tiny) im.visible = d < tiny + (im.visible ? 2 : 0);
    }
  }
  setModelQuality(q) { if (q === this.modelQ) return; this.modelQ = q; if (this.classic) return; this._models(q); this._clearInst(); if (this.map) { this.rebuildDeco(); this.rebuildProps(); } }
  _models(q) { if (this.classic) { this.decoModels = this._classicModels = this._classicModels || Object.assign(classicDecoModels(), waterPlantModels(), regionDeco()); this.decoLod = [this.decoModels, this.decoModels]; return; } [this.decoModels, ...this.decoLod] = [q, Math.min(0.55, q * 0.8), 0.24].map(v => Object.assign(buildDecoModels(v), waterPlantModels(), regionDeco())); }
  setShadows(on) { this.sun.castShadow = on; }
  setTile(n) { const ch = n !== this.tile; this.tile = n; if (this.classic && ch && this.map) this.rebuildTerrain(); this.uGround.uTx.value = [0, 16, 24, 32, 40, 48][n] || 32; return true; } // Feinheit der Bodentextur in Pixeln pro Meter
  setDecoDensity(d) { if (d === this.decoDensity) return false; this.decoDensity = d; if (this.map) this.rebuildDeco(); return true; }

  /* ---------- Map laden & bauen ---------- */
  setMap(m) { this.map = m; this.rebuildAll(); }
  rebuildAll() { this._beesPlaced = this._fliesPlaced = this._lifePlaced = false; this.rebuildTerrain(); this.rebuildDeco(); this.rebuildProps(); this._buildIce(); this.applyLight(this.map.light); }

  _in(x, z) { const m = this.map; return x >= 0 && z >= 0 && x < m.w && z < m.h; }
  _clamp(x, z) { const m = this.map; return Math.max(0, Math.min(m.h - 1, z)) * m.w + Math.max(0, Math.min(m.w - 1, x)); }
  groundAt(x, z) {
    const m = this.map; if (this.brook && this.brook.isBed(x, z)) return G.GRAVEL;
    return this._in(x, z) ? m.ground[z * m.w + x] : m.rim ? m.rim.ground[this._ext(x, z)] : m.ground[this._clamp(x, z)];
  }
  // Karte samt Randstreifen (rim.js): Index in dessen Feldern, außerhalb zählt die äußerste Zelle
  _ext(x, z) { const m = this.map, M = MARGIN; return Math.max(0, Math.min(m.h + 2 * M - 1, z + M)) * (m.w + 2 * M) + Math.max(0, Math.min(m.w + 2 * M - 1, x + M)); }
  // Meter außerhalb der Karte, 0 = im Spielbereich
  outside(x, z) { const m = this.map; return Math.max(0, -x, x - m.w + 1, -z, z - m.h + 1); }
  // Entfernung vom Kartenrand in Metern (rund um die Ecken), 0 = auf der Karte
  offshore(x, z) { const m = this.map; return Math.hypot(Math.max(0, -x, x - m.w), Math.max(0, -z, z - m.h)); }
  /* Darf ein seetüchtiges Boot hierhin? Auf der Karte überall im Wasser, am Meer auch darüber hinaus */
  seaWater(x, z) { const cx = Math.floor(x), cz = Math.floor(z); return this._in(cx, cz) ? this.isWaterPoint(x, z) : !this.frozen && this.map.waterType === 'sea' && this.waterAt(cx, cz) && !this.onDock(x, z); }
  // Das Meer geht auch hinter dem Randstreifen weiter, andere Gewässer enden dort
  waterAt(x, z) { const m = this.map; if (this.brook && this.brook.level.has(this._ext(x, z))) return true; return this._in(x, z) ? m.water[z * m.w + x] === 1 : !!m.rim && (m.waterType === 'sea' || this.outside(x, z) <= MARGIN) && m.rim.water[this._ext(x, z)] === 1; }
  decoAt(x, z) { const c = cellOf(this.map, x, z); return c ? c.A.deco[c.i] : 0; }
  nearWaterCell(x, z) { for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (this.waterAt(x + dx, z + dz)) return true; return false; }

  cellHeight(x, z) {
    const m = this.map, s = m.seed, c = cellOf(m, x, z), e = (c ? c.A.elev[c.i] : 0) * ELEV;
    if (this.waterAt(x, z)) { const d = this.distE[this._ext(x, z)], k = Math.max(0, Math.min(DEPTHS.length - 1.001, d - 1)), i = Math.floor(k); return Math.max(-9, Math.min(-0.16, -(DEPTHS[i] + (DEPTHS[i + 1] - DEPTHS[i]) * (k - i)) + e)); }
    const g = this.groundAt(x, z);
    let h = 0.2 + vnoise(x * 0.17, z * 0.17, s + 2) * 0.16;
    if (g === G.SAND) h = 0.1 + vnoise(x * 0.3, z * 0.3, s) * 0.05;
    if (g === G.PATH) h -= 0.04;
    if (g === G.GRAVEL) h -= 0.03;
    if (g === G.DUNE) h = 0.14 + vnoise(x * 0.35, z * 0.35, s + 6) * 0.3;
    if (g === G.ROCK) h += (vnoise(x * 0.55, z * 0.55, s + 7) - 0.4) * 0.35;
    if (g === G.CHALK) h += (vnoise(x * 0.7, z * 0.7, s + 9) - 0.45) * 0.22;
    if (g === G.MOOR) h = 0.12 + vnoise(x * 0.5, z * 0.5, s + 8) * 0.22;
    if (BLOCKING.has(g)) h += 0.1 + vnoise(x * 0.25, z * 0.25, s + 4) * 0.25;
    if (!e) return h;
    return e > 0 ? h + e : this.nearWaterCell(x, z) ? Math.max(0.1, h + e) : Math.max(-4, h + e); // Mulden bleiben trocken, am Ufer bleibt ein Rand
  }

  rebuildTerrain() {
    const m = this.map, M = MARGIN, W = m.w + 2 * M, H = m.h + 2 * M, sd = m.seed;
    this.brook = null; if (!m.rim || !m.rim.own) fillRim(m);
    // Uferabstand über Karte und Rand (distE), dist ist der Ausschnitt der Karte
    const wetE = Uint8Array.from(m.rim.water); for (let z = 0; z < m.h; z++) wetE.set(m.water.subarray(z * m.w, (z + 1) * m.w), (z + M) * W + M);
    this.distE = waterDistance({ w: W, h: H, water: wetE, waterType: m.waterType }); this.dist = new Float32Array(m.w * m.h); for (let z = 0; z < m.h; z++) this.dist.set(this.distE.subarray((z + M) * W + M, (z + M) * W + M + m.w), z * m.w);
    // Eckhöhen im 1-m-Raster
    const cw = W + 1, ch = new Float32Array(cw * (H + 1)), cells = new Float32Array(W * H);
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) cells[z * W + x] = this.cellHeight(x - M, z - M);
    const cell = (x, z) => cells[Math.min(H - 1, Math.max(0, z)) * W + Math.min(W - 1, Math.max(0, x))];
    for (let z = 0; z <= H; z++) for (let x = 0; x <= W; x++) ch[z * cw + x] = (cell(x - 1, z - 1) + cell(x, z - 1) + cell(x - 1, z) + cell(x, z)) / 4;
    this.corner = ch; this.cornerW = cw;
    if (m.streams && m.streams.length) { const b = new Streams(m, (x, z) => this.heightAt(x, z), (x, z) => this.waterAt(Math.floor(x), Math.floor(z))); if (!b.empty) this.brook = b; }

    // grobes, unsichtbares Netz zum Anklicken im Editor
    const pp = new Float32Array(W * H * 18); let q = 0;
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
      const a = ch[z * cw + x], b = ch[z * cw + x + 1], c = ch[(z + 1) * cw + x], d = ch[(z + 1) * cw + x + 1], X = x - M, Z = z - M;
      pp.set([X, a, Z, X, c, Z + 1, X + 1, d, Z + 1, X, a, Z, X + 1, d, Z + 1, X + 1, b, Z], q); q += 18;
    }

    // sichtbares Netz: im Spielbereich und 6 m darum fein mit weichen Übergängen, der übrige Rand in 1-m-Zellen
    const F = this.classic ? M : 6, FW = m.w + 2 * F, FH = m.h + 2 * F, SUB = Math.max(1, Math.min(this.classic ? this.tile || 3 : 3, this.tileCap || (this.classic ? 9 : 3), Math.floor(Math.sqrt(170000 / (FW * FH))))), st = 1 / SUB, GW = FW * SUB, GH = FH * SUB, vw = GW + 1;
    const vh = new Float32Array(vw * (GH + 1)), lerpX = (x, z) => { const a = Math.floor(x), k = x - a, p = this.heightAt(a, z); return k ? p + (this.heightAt(a + 1, z) - p) * k : p; }, lerpZ = (x, z) => { const a = Math.floor(z), k = z - a, p = this.heightAt(x, a); return k ? p + (this.heightAt(x, a + 1) - p) * k : p; };
    for (let gz = 0; gz <= GH; gz++) for (let gx = 0; gx <= GW; gx++) { const x = gx * st - F, z = gz * st - F; vh[gz * vw + gx] = gz === 0 || gz === GH ? lerpX(x, z) : gx === 0 || gx === GW ? lerpZ(x, z) : this.heightAt(x, z); } // Naht zum groben Netz ohne Lücken
    let geos;
    if (this.classic) geos = classicTerrain(this, { SUB, st, GW, GH, vw, vh, sd, M: F });
    else {
      geos = this._meshChunks(GW, GH, st, F, (x, z) => vh[Math.min(GH, Math.max(0, z)) * vw + Math.min(GW, Math.max(0, x))], 16 * SUB, null);
      const o0 = M - F, o1x = M + m.w + F, o1z = M + m.h + F, rh = new Float32Array(cw * (H + 1)); for (let z = 0; z <= H; z++) for (let x = 0; x <= W; x++) rh[z * cw + x] = this.heightAt(x - M, z - M);
      geos.push(...this._meshChunks(W, H, 1, M, (x, z) => rh[Math.min(H, Math.max(0, z)) * cw + Math.min(W, Math.max(0, x))], 24, (x, z) => (x < o0 || z < o0 || x >= o1x || z >= o1z) && !(this.brook && this.brook.cells.has(z * W + x))));
      if (this.brook) { // Bachbett im Randstreifen fein, die Kanten passen sich dem groben Netz an
        const B = this.brook.cells, S3 = 3, out = (x, z) => x < o0 || z < o0 || x >= o1x || z >= o1z, on = (x, z) => out(x, z) && B.has(z * W + x);
        const hv = (gx, gz) => { const X = gx / S3, Z = gz / S3, ix = Math.floor(X), iz = Math.floor(Z), ex = gx % S3 === 0, ez = gz % S3 === 0, x = X - M, z = Z - M; if (ex && !ez && !(on(ix, iz) && on(ix - 1, iz))) return lerpZ(x, z); if (ez && !ex && !(on(ix, iz) && on(ix, iz - 1))) return lerpX(x, z); return this.heightAt(x, z); };
        geos.push(...this._meshChunks(W * S3, H * S3, 1 / S3, M, hv, 48, (x, z) => on(Math.floor(x / S3), Math.floor(z / S3))));
      }
    }
    this._updateGroundData();
    if (!this.terrain) {
      this.terrain = new THREE.Group(); this.group.add(this.terrain);
      this.terrainPick = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial());
      this.terrainPick.visible = false; this.group.add(this.terrainPick);
      this.outer = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: this.grad, side: THREE.DoubleSide })); this.outer.frustumCulled = false; this.group.add(this.outer);
    }
    for (const ch of [...this.terrain.children]) { ch.geometry.dispose(); this.terrain.remove(ch); }
    for (const geo of geos) { const mesh = new THREE.Mesh(geo, this.classic ? this.matTerrainC : this.matTerrain); mesh.receiveShadow = true; this.terrain.add(mesh); }
    const pg = this.terrainPick.geometry; pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.computeBoundingSphere(); pg.computeBoundingBox();
    // Wasser & Außenflächen
    this._buildWater(W, H); this._buildBrook();
    this._buildOuter(W, H, cw, ch);
    const sc = this.sun.shadow.camera, r = (Math.max(m.w, m.h) + 18) * 0.75;
    sc.left = -r; sc.right = r; sc.top = r; sc.bottom = -r; sc.near = 1; sc.far = 200; sc.updateProjectionMatrix();
    this._updateWaterData();
  }

  // Meer: 1-m-Netz für echte Wellen, außen herum glatte Flächen bis zum Horizont. Andere Gewässer: eine glatte Fläche
  _buildWater(W, H) {
    const m = this.map, w = this.water, sea = m.waterType === 'sea' && !this.classic;
    if (!sea) { const far = m.waterType === 'sea' ? 440 : 0; if (this._seaKey) { w.geometry.dispose(); w.geometry = new THREE.PlaneGeometry(1, 1); w.rotation.x = -Math.PI / 2; w.frustumCulled = true; } w.scale.set(W + far, H + far, 1); w.position.set(m.w / 2, WATER_Y, m.h / 2); this._seaKey = ''; }
    else if (this._seaKey !== 'sea') {
      // 1-m-Netz rund um den Betrachter, nach außen immer gröber bis zum Horizont. Es rückt in ganzen Metern nach (seaFollow), die Wellen stehen fest in der Welt.
      const ax = []; for (let i = 0; i <= 40; i++) ax.push(i); for (let d = 41.5, st = 2; d < 520; st *= 1.45, d += st) ax.push(d); const A = [...ax.slice(1).reverse().map(v => -v), ...ax], n = A.length, pos = new Float32Array(n * n * 3), idx = []; let p = 0;
      for (const z of A) for (const x of A) { pos[p++] = x; pos[p++] = 0; pos[p++] = z; } for (let z = 0; z < n - 1; z++) for (let x = 0; x < n - 1; x++) { const a = z * n + x, c = a + n; idx.push(a, c, a + 1, a + 1, c, c + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); w.geometry.dispose(); w.geometry = g; w.rotation.x = 0; w.scale.set(1, 1, 1); w.frustumCulled = false; this._seaKey = 'sea';
    }
    if (sea) w.position.set(Math.round(m.w / 2), WATER_Y, Math.round(m.h / 2));
    this._water(u => { const T = WATER_TONES[waterToneOf(m)]; u.uSea.value = sea ? 1 : 0; u.uTS.value.set(T.s); u.uTD.value.set(T.d); u.uTK.value = T.k; });
  }
  seaFollow(x, z) { if (this._seaKey === 'sea') { this.water.position.x = Math.round(x); this.water.position.z = Math.round(z); } }
  _water(f) { f((this.waterFine || this.water.material).uniforms); }
  /* Boot im Wasser: o = { x, z, r, def, v }, q = 0 aus, 1 Saum und Kante, 2 dazu Spiegelbild */
  setHull(o, q) { this._water(u => { if (!u.uHq) return; u.uHq.value = o ? q : 0; if (!o) return; const d = o.def, M = d.mirror; u.uH.value.set(o.x, o.z, Math.sin(o.r), Math.cos(o.r)); u.uH2.value.set(d.L * (M.round ? 0.46 : 0.478), d.W * (M.k || 0.48), M.top, o.v || 0); u.uHb.value.set(M.round ? 0 : 1, M.rise || 0); u.uH3.value.set(...(M.cab || [0, 0, 0, 0])); if (this._hullOf !== d.id) { this._hullOf = d.id; M.col.forEach((c, i) => u.uHc.value[i].set(c)); } }); }
  setWaves(swell, surf) { this._water(u => u.uWave.value.set(swell, surf)); }
  // Wellenhöhe des Meeres, gleiche Rechnung wie im Vertex-Shader
  waveAt(x, z) {
    const u = (this.waterFine || this.water.material).uniforms; if (!u.uSea.value || !this._ampTex) return 0; const { data, width: w, height: h } = this._ampTex.image, gx = clampN(x + MARGIN, 0, w - 1.001), gz = clampN(z + MARGIN, 0, h - 1.001), ix = Math.floor(gx), iz = Math.floor(gz), fx = gx - ix, fz = gz - iz, t = this.time;
    const s = k => { const a = (iz * w + ix) * 4 + k, b = a + w * 4; return ((data[a] * (1 - fx) + data[a + 4] * fx) * (1 - fz) + (data[b] * (1 - fx) + data[b + 4] * fx) * fz) / 255; }, W = u.uWave.value;
    const sw = 0.62 * Math.sin(x * 0.62 + z * 0.34 - t * 1.1) + 0.38 * Math.sin(-x * 0.5 + z * 1.15 - t * 1.7 + 1.3), b = Math.max(0, Math.sin(s(2) * 24 * 0.85 + t * 1.25 + 0.8 * Math.sin(x * 0.11 + z * 0.13)));
    const P = this.water.position, near = 1 - smooth01((Math.max(Math.abs(x - P.x), Math.abs(z - P.z)) - 27) / 12), nk = near * (1 + 0.9 * smooth01((this.offshore(x, z) - 20) / 110));
    return (sw * W.x * s(0) * 2.5 + b ** 4 * W.y * s(1)) * nk;
  }
  /* Höhe der Wasseroberfläche: Becken im Bach liegen höher, auf dem Meer kommen die Wellen dazu */
  surfaceAt(x, z) { const p = this.brook && this.brook.poolAt(x, z); return p ? p.y : WATER_Y + this.waveAt(x, z); }
  _buildBrook() {
    if (this.brookMesh) { this.scene.remove(this.brookMesh); this.brookMesh.geometry.dispose(); this.brookMesh = null; } if (!this.brook) return;
    this.matBrook = this.matBrook || streamMaterial((this.waterFine || this.water.material).uniforms); this.brookMesh = new THREE.Mesh(this.brook.geometry(), this.matBrook); this.scene.add(this.brookMesh);
  }

  // Gelände in Blöcken: hv(x, z) Höhe am Rasterpunkt, use(x, z) welche Zellen gezeichnet werden
  _meshChunks(GW, GH, st, off, hv, CH, use) {
    const out = [];
    for (let cz0 = 0; cz0 < GH; cz0 += CH) for (let cx0 = 0; cx0 < GW; cx0 += CH) {
      const cw = Math.min(CH, GW - cx0), chh = Math.min(CH, GH - cz0), n = (cw + 1) * (chh + 1), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), idx = []; let p = 0;
      for (let z = 0; z <= chh; z++) for (let x = 0; x <= cw; x++) {
        const gx = cx0 + x, gz = cz0 + z, nx = (hv(gx - 1, gz) - hv(gx + 1, gz)) / (2 * st), nz = (hv(gx, gz - 1) - hv(gx, gz + 1)) / (2 * st), l = 1 / Math.hypot(nx, 1, nz);
        pos[p] = gx * st - off; pos[p + 1] = hv(gx, gz); pos[p + 2] = gz * st - off; nor[p] = nx * l; nor[p + 1] = l; nor[p + 2] = nz * l; p += 3;
        if (x < cw && z < chh && (!use || use(gx, gz))) { const a = z * (cw + 1) + x, d = a + cw + 1; idx.push(a, d, a + 1, a + 1, d, d + 1); }
      }
      if (!idx.length) continue; const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setIndex(idx); geo.computeBoundingSphere(); out.push(geo);
    }
    return out;
  }

  /* Umland: Ringe rund um die Karte, die ihre Randhöhe übernehmen. In den Bergen wachsen dort Gipfel, am Meer geht der Grund weiter. */
  _buildOuter(W, H, cw, ch) {
    const m = this.map, M = MARGIN, sc = m.scene || 'forest', P = [], pos = [], col = [], idx = [], c = new THREE.Color();
    const add = (ix, iz, dx, dz) => { const x = ix - M, z = iz - M, cx = Math.min(m.w + M - 1, Math.max(-M, x)), cz = Math.min(m.h + M - 1, Math.max(-M, z)); P.push([x, z, ch[iz * cw + ix], dx, dz, this.waterAt(cx, cz), this.groundAt(cx, cz)]); };
    const fan = (ix, iz, a0) => { for (let i = 0; i <= 6; i++) { const a = a0 + i / 6 * Math.PI / 2; add(ix, iz, Math.cos(a), Math.sin(a)); } };
    fan(0, 0, Math.PI); for (let x = 0; x <= W; x += 2) add(Math.min(W, x), 0, 0, -1); fan(W, 0, -Math.PI / 2); for (let z = 0; z <= H; z += 2) add(W, Math.min(H, z), 1, 0);
    fan(W, H, 0); for (let x = W; x >= 0; x -= 2) add(Math.max(0, x), H, 0, 1); fan(0, H, Math.PI / 2); for (let z = H; z >= 0; z -= 2) add(0, Math.max(0, z), -1, 0);
    const R = [0, 9, 22, 42, 75, 230], up = { mountain: [0, 2.5, 9, 24, 38, 26], coast: [0, 0.7, 1, 0.7, 0.4, 0.4], baltic: [0, 0.8, 2.4, 3.6, 3, 2] }[sc] || [0, 0, 0, 0, 0, 0], n = P.length;
    for (let k = 0; k < R.length; k++) for (const [x, z, h, dx, dz, wet, g] of P) {
      const X = x + dx * R[k], Z = z + dz * R[k], q = vnoise(X * 0.045, Z * 0.045, m.seed + 90), q2 = vnoise(X * 0.13, Z * 0.13, m.seed + 91), f = 1 - k / (R.length - 1);
      const y = wet ? Math.min(h, -2.2) : k ? h * f + 0.3 * (1 - f) + up[k] * (0.35 + q * 1.05 + (q2 - 0.5) * 0.5) : h; pos.push(X, y, Z);
      if (sc === 'forest') c.set('#2b4a2c'); else if (wet) c.set('#2c4a48'); else {
        c.set(sc === 'mountain' ? (q2 > 0.55 ? '#4c7038' : '#3f6434') : sc === 'moor' ? '#4a4a30' : g === G.SAND || g === G.DUNE ? '#b9a873' : sc === 'baltic' ? (q2 > 0.55 ? '#3f6d38' : '#355c33') : '#5f7a3c').multiplyScalar(k ? 0.85 + q2 * 0.25 : 0.9);
        if (sc === 'mountain' && k > 1) c.lerp(_tmpC.set(y > 27 + q2 * 10 ? '#dfe7ee' : q2 > 0.5 ? '#6f7478' : '#5b6266'), k === 2 ? 0.45 + q2 * 0.3 : 0.95);
      }
      if (this.season === 'winter' && !wet) c.lerp(_tmpC.set('#c3ced8'), sc === 'coast' ? 0.4 : sc === 'baltic' ? 0.55 : 0.7);
      col.push(c.r, c.g, c.b);
    }
    for (let k = 0; k < R.length - 1; k++) for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + (i + 1) % n; idx.push(a, a + n, b, b, a + n, b + n); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); const flat = geo.toNonIndexed(); flat.computeVertexNormals(); geo.dispose();
    this.outer.geometry.dispose(); this.outer.geometry = flat;
  }

  /* ---------- Boden: Datentexturen für den Shader ----------
     uGid: Untergrund je Zelle (scharf), uTone: großflächige Farbnuancen je Eckpunkt (weich) */
  _updateGroundData() {
    const m = this.map, M = MARGIN, W = m.w + 2 * M, H = m.h + 2 * M, sd = m.seed, U = this.uGround, id = new Uint8Array(W * H * 4), tn = this._tone = new Uint8Array(W * H * 4);
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) { const o = (z * W + x) * 4, wx = x - M, wz = z - M; id[o] = this.groundAt(wx, wz); id[o + 1] = this.nearWaterCell(wx, wz) ? 255 : 0; id[o + 3] = 255; tn[o] = vnoise(wx * 0.13, wz * 0.13, sd + 61) * 255; tn[o + 1] = vnoise(wx * 0.31 + 9, wz * 0.31, sd + 62) * 255; tn[o + 3] = 255; }
    const mk = (old, d, f) => { if (old && old.image.width === W && old.image.height === H) { old.image.data.set(d); old.needsUpdate = true; return old; } if (old) old.dispose(); const t = new THREE.DataTexture(d, W, H); t.magFilter = t.minFilter = f; t.needsUpdate = true; return t; };
    U.uGid.value = mk(U.uGid.value, id, THREE.NearestFilter); U.uTone.value = mk(U.uTone.value, tn, THREE.LinearFilter); U.uGSize.value.set(W, H, M);
    U.uSnow.value = this.season === 'winter' ? 1 : 0; U.uCliff.value = m.scene === 'baltic' ? G.CHALK : G.ROCK; // Steilküste der Ostsee: Kreide statt Fels
    for (const g of GROUND) { const set = (u, c) => { u.value[g.id].copy(c); this._seasonTint(u.value[g.id], g.id, 1); }; set(U.uBase, _tmpC.set(g.color)); set(U.uVarA, VARIANTS[g.id][0]); set(U.uVarB, VARIANTS[g.id][1]); set(U.uVarC, VARIANTS[g.id][2]); }
  }
  // Bodenfarbe wie im Shader, damit Grasbüschel genau dazu passen
  groundColor(x, z, g, out) {
    const m = this.map, W = m.w + 2 * MARGIN, H = m.h + 2 * MARGIN, o = (Math.max(0, Math.min(H - 1, Math.floor(z) + MARGIN)) * W + Math.max(0, Math.min(W - 1, Math.floor(x) + MARGIN))) * 4, n1 = this._tone[o] / 255, n2 = this._tone[o + 1] / 255, U = this.uGround;
    out.copy(U.uBase.value[g]); if (n1 > 0.52) out.lerp(U.uVarA.value[g], Math.min(1, (n1 - 0.52) * 3.4) * 0.62); else if (n1 < 0.44) out.lerp(U.uVarB.value[g], Math.min(1, (0.44 - n1) * 3.4) * 0.62);
    if (n2 > 0.66) out.lerp(U.uVarC.value[g], Math.min(1, (n2 - 0.66) * 4) * 0.5); return out;
  }

  /* ---------- Wasser: Datentextur, Strömung, Stil ---------- */
  // Textur über das Eckenraster der Map (Texel = Weltpunkt x,z): R = Uferabstand (world.dist, 1 = Uferzelle, satt bei ~6),
  // G = Wassermaske, B = Wassertiefe aus dem Gelände (gleiche Interpolation wie heightAt -> Schaum sitzt genau an der Uferlinie)
  _updateWaterData() {
    const m = this.map, M = MARGIN, cw = this.cornerW, W = m.w + 2 * M, H = m.h + 2 * M, tw = W + 1, th = H + 1, dist = this.distE, sea = m.waterType === 'sea', u = this.water.material.uniforms;
    let tex = this._waterTex;
    if (!tex || tex.image.width !== tw || tex.image.height !== th) {
      if (tex) tex.dispose();
      tex = this._waterTex = new THREE.DataTexture(new Uint8Array(tw * th * 4), tw, th);
      tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.generateMipmaps = false;
      u.uWData.value = tex; u.uWSize.value.set(tw, th);
    }
    const a = tex.image.data;
    for (let z = 0; z < th; z++) for (let x = 0; x < tw; x++) {
      let sd = 0, wn = 0;
      for (let k = 0; k < 4; k++) {
        const cx = x - 1 + (k & 1), cz = z - 1 + (k >> 1);
        if (!sea && (cx < 0 || cz < 0 || cx >= W || cz >= H)) continue;
        const i = Math.max(0, Math.min(H - 1, cz)) * W + Math.max(0, Math.min(W - 1, cx)); if (dist[i] > 0) { wn++; sd += dist[i]; }
      }
      const h = this.corner[z * cw + x], o = (z * tw + x) * 4;
      a[o] = Math.round(Math.min(1, sd / 4 / 6) * 255);
      a[o + 1] = Math.round(wn / 4 * 255);
      a[o + 2] = Math.round(Math.min(1, Math.max(0, (0.5 - h) / 4)) * 255);
      a[o + 3] = 255;
    }
    tex.needsUpdate = true;
    // Wellen: R = Dünung (draußen stärker, an Stegen und Buhnen gedämpft), G = Brecher vor dem Ufer, B = Uferabstand bis 24 m
    let at = this._ampTex; if (!at || at.image.width !== tw || at.image.height !== th) { if (at) at.dispose(); at = this._ampTex = new THREE.DataTexture(new Uint8Array(tw * th * 4), tw, th); at.minFilter = at.magFilter = THREE.LinearFilter; at.generateMipmaps = false; } u.uWAmp.value = at;
    if (sea) { const A = at.image.data, sm = (p, q, v) => { v = clampN((v - p) / (q - p), 0, 1); return v * v * (3 - 2 * v); }, decks = m.objects.filter(o => isDeck(o.t) || o.t === 'buhne');
      for (let z = 0; z < th; z++) for (let x = 0; x < tw; x++) {
        let d = 0; for (let k = 0; k < 4; k++) d += dist[Math.max(0, Math.min(H - 1, z - 1 + (k >> 1))) * W + Math.max(0, Math.min(W - 1, x - 1 + (k & 1)))]; d /= 4; const wx = x - M, wz = z - M, o = (z * tw + x) * 4; let near = 99;
        for (const q of decks) { const l = q.len || 5, sx = Math.sin(q.r || 0), cz = Math.cos(q.r || 0), t = clampN((wx - q.x) * sx + (wz - q.z) * cz, 0, l); near = Math.min(near, Math.hypot(wx - q.x - sx * t, wz - q.z - cz * t)); }
        const calm = 0.32 + 0.68 * sm(1.5, 8, near);
        A[o] = 255 * sm(0.2, 5, d) * (0.32 + 0.68 * sm(5, 16, d)) * calm; A[o + 1] = 255 * sm(0.1, 2, d) * (1 - sm(5, 11, d)) * calm; A[o + 2] = Math.min(255, d / 24 * 255); A[o + 3] = 255;
      } } at.needsUpdate = true;
  }
  // Strömung in m/s (Welt-x/z), z. B. für Flüsse; 0,0 = stehendes Wasser
  setWaterFlow(x = 0, z = 0) { this.water.material.uniforms.uFlow.value.set(x, z); this._buildEddies(); }
  /* Kehrwasser: Hinter Wasserpflanzen bricht die Strömung, dort ist es ruhig. Zwei Schaumspuren zeigen die Stelle. */
  _buildEddies() {
    const f = this.water.material.uniforms.uFlow.value, sp = f.length(); this.eddies = [];
    if (this.eddyMesh) { this.scene.remove(this.eddyMesh); this.eddyMesh.geometry.dispose(); this.eddyMesh = null; }
    if (sp < 0.05 || !this.map) return;
    const fx = f.x / sp, fz = f.y / sp; this.eddyDir = [fx, fz];
    const pos = [], uv = [], SEG = 7;
    for (const o of this.map.objects) {
      if (o.t !== 'waterrock') continue; const s = o.s || 1, e = { x: o.x, z: o.z, len: 2.9 * s, w: 0.62 * s }; this.eddies.push(e);
      for (const side of [-1, 1]) for (let i = 0; i < SEG; i++) {
        const q = (k, d) => { const a = k * e.len, b = side * (e.w * (0.8 + 0.55 * k) + d * 0.07); return [o.x + fx * a - fz * b, WATER_Y + 0.016, o.z + fz * a + fx * b]; };
        const k0 = i / SEG, k1 = (i + 1) / SEG, m = (k0 + k1) / 2; if (!this.waterAt(Math.floor(q(m, 0)[0]), Math.floor(q(m, 0)[2]))) break; // endet am Ufer
        const A = q(k0, -1), B = q(k0, 1), C = q(k1, -1), D = q(k1, 1), ph = o.x * 1.7 + o.z + side;
        pos.push(...A, ...B, ...C, ...B, ...D, ...C); for (const k of [k0, k0, k1, k0, k1, k1]) uv.push(k, k * e.len + ph);
      }
    }
    if (!pos.length) return;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(uv, 2));
    this.matEddy = this.matEddy || new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: this.uTime, uSp: { value: 0.5 }, uL: this.water.material.uniforms.uLight, uFg: { value: 0 } },
      vertexShader: 'attribute vec2 aK; varying vec2 vK; varying float vD; void main(){ vK = aK; vec4 mv = modelViewMatrix * vec4(position, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }',
      fragmentShader: `varying vec2 vK; varying float vD; uniform float uT, uSp, uFg; uniform vec3 uL;
        float h(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
        void main(){ float a = vK.y * 2.6 - uT * uSp * 2.6, c = floor(a), on = step(fract(a), 0.35 + 0.4 * h(c)); // Schaumstriche, die mit der Strömung wandern
          float al = on * (1.0 - vK.x) * smoothstep(0.0, 0.12, vK.x) * 0.7 * exp(-uFg * uFg * vD * vD) * (1.0 - smoothstep(24.0, 40.0, vD));
          if (al < 0.03) discard; gl_FragColor = vec4(vec3(0.74, 0.9, 0.89) * uL, al);
          #include <colorspace_fragment>
        }` });
    this.matEddy.uniforms.uSp.value = sp;
    this.eddyMesh = new THREE.Mesh(g, this.matEddy); this.eddyMesh.renderOrder = 3; this.scene.add(this.eddyMesh);
  }
  // Wie ruhig ist das Wasser hier? 0 = volle Strömung, 1 = mitten im Kehrwasser
  eddyAt(x, z) {
    let best = 0; if (!this.eddies || !this.eddies.length) return 0; const [fx, fz] = this.eddyDir;
    for (const e of this.eddies) {
      const dx = x - e.x, dz = z - e.z, a = dx * fx + dz * fz; if (a < -0.3 || a > e.len) continue;
      const b = Math.abs(-dx * fz + dz * fx), w = e.w * (0.95 + 0.55 * Math.max(0, a) / e.len); if (b > w) continue;
      best = Math.max(best, Math.min(1, (1 - a / e.len) * 1.8) * Math.min(1, (1 - b / w) * 2.5));
    }
    return best;
  }
  // 0 Ruhig (Standard), 1 Glitzer, 2 Klassisch – nur ein Uniform, kein Neu-Kompilieren
  setWaterStyle(n = 0) { const s = Math.max(0, Math.min(WATER_STYLES.length - 1, Math.round(+n) || 0)); this.waterStyle = s; this.water.material.uniforms.uStyle.value = s; return s; }

  _ensureInst(key, n, mat = this.matSway, shadow = false, model = key) {
    let im = this.inst[key];
    if (!im || im.instanceMatrix.count < n) {
      if (im) { this.group.remove(im); im.dispose(); }
      im = new THREE.InstancedMesh(this.decoModels[model], mat, Math.max(8, Math.ceil(n * 1.3)));
      im.frustumCulled = true; im.castShadow = shadow; im.receiveShadow = true; im.customDepthMaterial = this.matDepth; im.userData.model = model; im.userData.cast = shadow; im.userData.tiny = ['tuft', 'flower', 'stem', 'bloom', 'gravel', 'pebble', 'clover', 'daisy', 'mush', 'twig', 'leaves', 'shell', 'weed', 'fernD', 'cotton', 'alpine'].includes(model);
      im.setColorAt(0, new THREE.Color(1, 1, 1));
      this.inst[key] = im; this.group.add(im);
    }
    im.count = n; return im;
  }

  rebuildDeco() {
    const m = this.map, M = MARGIN, s = m.seed, lists = { pine: [], oak: [], bush: [], tuft: [], flower: [], reeds: [], lily: [], lotus: [], pebble: [], gravel: [], stem: [], bloom: [] };
    const SE = this.season || 'summer', AUT = ['#e07a2a', '#c0432c', '#e2b43a', '#9a6a32', '#d9962e', '#a8a03a'];
    const tent = m.objects.find(o => o.t === 'tent');
    const K = !!this.classic;
    const gone = m.gone && m.gone.size ? m.gone : null;
    const add = (k, x, z, y, rot, sc, col) => {
      if (K && k === 'foam') return; if (gone && gone.has(decoKey(x, z))) return;
      if (tent && (k === 'gravel' || k === 'pebble' || k === 'tuft' || k === 'tall') && Math.hypot(x - tent.x, z - tent.z) < 1.3 * (tent.s || 1)) return; // Zeltboden bleibt frei
      if (k === 'foam') for (let i = 0; i < 6; i++) { const a = i * 1.047; if (this.heightAt(x + Math.cos(a) * sc, z + Math.sin(a) * sc) > -0.03) return; } // Ringe nur in offenem Wasser
      if (SE === 'winter') {
        if (k === 'flower' || k === 'wleaf' || k === 'wup' || k === 'bloom' || k === 'stem' || k === 'lily' || k === 'lotus' || k === 'mush' || k === 'fernD' || k === 'clover' || k === 'daisy' || k === 'leaves' || k === 'cotton' || k === 'alpine') return;
        if (k === 'oak') k = 'oakBare'; else if (k === 'bush') { k = 'bushSnow'; col = null; } else if (k === 'pine') k = 'pineSnow';
        else if (k === 'tuft' || k === 'tall') { if (hash(Math.floor(x * 7), Math.floor(z * 7), 3, s) < 0.75) return; col = K ? [1.1, 0.9, 0.62] : [0.42, 0.33, 0.17]; }
        else if (k === 'reeds') col = [1.2, 0.95, 0.65];
      } else if (SE === 'autumn') {
        if ((k === 'flower' || k === 'bloom' || k === 'stem') && hash(Math.floor(x * 7), Math.floor(z * 7), 4, s) < 0.7) return;
        if (k === 'oak') { k = 'oakA'; col = AUT[(hash(Math.floor(x * 3), Math.floor(z * 3), 5, s) * AUT.length) | 0]; }
        else if (k === 'bush') { k = 'bushA'; col = AUT[(hash(Math.floor(x * 3), Math.floor(z * 3), 6, s) * AUT.length) | 0]; }
        else if (K && k === 'tuft') col = [1.35, 1.08, 0.55]; else if (k === 'reeds') col = [1.25, 1.0, 0.55]; else if (k === 'lily') col = [1.25, 1.1, 0.6];
        else if (k === 'fernD') col = [1.5, 1.05, 0.45]; else if (k === 'clover' || k === 'daisy') { if (hash(Math.floor(x * 7), Math.floor(z * 7), 8, s) < 0.6) return; }
      } else if (SE === 'spring') {
        if (K && k === 'tuft') col = [0.95, 1.12, 0.9];
        if (k === 'oak' || k === 'bush') col = null;
      }
      (lists[k] = lists[k] || []).push([x, y, z, rot, sc, col]);
    };
    if (SE === 'spring') this._springExtra = true;
    const FL = ['#e86fb0', '#b680e6', '#f4f1ea', '#f5d04a', '#ff8f62'];
    const BEE = ['#e8402e', '#e8402e', '#4f7de0', '#f4f1ea', '#f4f1ea', '#f5c542', '#b680e6', '#ff8f62', '#e86fb0'];
    for (let cz = -M; cz < m.h + M; cz++) for (let cx = -M; cx < m.w + M; cx++) {
      const g = this.groundAt(cx, cz), wet = this.waterAt(cx, cz), dc = this.decoAt(cx, cz);
      if (dc & DECO.BARE || this.brook && this.brook.isBed(cx, cz)) continue;
      const far = this.outside(cx, cz) > 7; // im hinteren Rand nur, was man von Weitem sieht
      const r = k => hash(cx, cz, k, s);
      const hy = (x, z) => this.heightAt(x, z);
      if (wet) {
        if (dc & DECO.LILIES) {
          const n = 1 + (r(1) < 0.55 ? 1 : 0);
          for (let i = 0; i < n; i++) { const x = cx + 0.2 + r(10 + i) * 0.6, z = cz + 0.2 + r(20 + i) * 0.6; add('lily', x, z, WATER_Y, r(30 + i) * 6.28, 0.75 + r(40 + i) * 0.6); if (i === 0 && r(5) < 0.33) add('lotus', x, z, WATER_Y, r(6) * 6.28, 1, FL[r(7) < 0.75 ? 0 : 2]); }
        }
        if (dc & DECO.REEDS) for (let i = 0; i < 3; i++) { const x = cx + 0.1 + r(50 + i) * 0.8, z = cz + 0.1 + r(60 + i) * 0.8; if (this.onDock(x, z)) continue; add('reeds', x, z, Math.max(hy(x, z), -0.35), r(70 + i) * 6.28, 0.9 + r(80 + i) * 0.6); if (hy(x, z) < -0.08) add('foam', x, z, 0.014, r(75 + i) * 6.28, 0.42 + r(85 + i) * 0.16); }
        // Gewässergrund: Wasserpflanzen in Feldern, Steine, versunkene Äste, Muscheln
        if (!far && !(SE === 'winter' && m.waterType !== 'river' && m.waterType !== 'sea')) {
          const d = this.distE[this._ext(cx, cz)], D = this.decoDensity, sandy = SANDY.has(g), bed = vnoise(cx * 0.22, cz * 0.22, s + 71);
          if (!sandy && bed > 0.5 && d <= 5) { const n = Math.floor((bed - 0.5) * 9 * D + r(500)); for (let i = 0; i < Math.min(3, n); i++) { const x = cx + r(501 + i), z = cz + r(511 + i), y = hy(x, z); add('weed', x, z, y, r(531 + i) * 6.28, Math.min(1.25, Math.max(0.35, -y * 0.8)) * (0.75 + r(541 + i) * 0.4), r(521 + i) < 0.6 ? null : [1.7, 0.8, 0.8]); } }
          if (d <= 2.5 && !(dc & DECO.REEDS) && m.waterType !== 'sea') { // im Meer wachsen keine Schwimmblätter
            // Flachwasser: Schwimmblätter und Schwertlilien statt Steinen
            const pl = (i, k, sc) => { const x = cx + r(i), z = cz + r(i + 1); if (hy(x, z) < -0.1 && !this.onDock(x, z) && !this.onDock(x + 0.5, z) && !this.onDock(x - 0.5, z)) add(k, x, z, WATER_Y, r(i + 2) * 6.28, sc); };
            if (r(550) < (bed > 0.45 ? 0.24 : 0.07)) pl(551, 'wleaf', 0.8 + r(554) * 0.6);
            if (r(555) < (bed > 0.52 ? 0.15 : 0.035) && d <= 1.5) pl(556, 'wup', 0.8 + r(559) * 0.5);
          }
          if (r(560) < 0.3 * D) { const x = cx + r(561), z = cz + r(562); add('pebble', x, z, hy(x, z), r(563) * 6.28, 0.7 + r(564) * 0.8); }
          if (r(570) < 0.014) { const x = cx + r(571), z = cz + r(572); add('sunk', x, z, hy(x, z) + 0.03, r(573) * 6.28, 0.9 + r(574) * 0.8); }
          if (r(580) < (sandy ? 0.16 : 0.05)) { const x = cx + r(581), z = cz + r(582); add('shell', x, z, hy(x, z), r(583) * 6.28, 0.8 + r(584) * 0.6); }
        }
        continue;
      }
      if (dc & DECO.REEDS) for (let i = 0; i < 3; i++) { const x = cx + 0.1 + r(50 + i) * 0.8, z = cz + 0.1 + r(60 + i) * 0.8; add('reeds', x, z, hy(x, z), r(70 + i) * 6.28, 0.9 + r(80 + i) * 0.6); }
      if (this.brook && BLOCKING.has(g) && r(95) < 0.55 && this.brook.cells.has(this._ext(cx, cz))) continue; // am Bach etwas lichter
      if (far) { this._farDeco(cx, cz, g, r, hy, add); continue; }
      const jx = () => cx + 0.5 + (r(91) - 0.5) * 0.7, jz = () => cz + 0.5 + (r(92) - 0.5) * 0.7;
      const D = this.decoDensity, dn = (n, k) => { const v = n * D, f = Math.floor(v); return f + (r(k) < v - f ? 1 : 0); };
      const tufts = (n, k0, tall = 0) => { n = dn(n, k0 + 99); for (let i = 0; i < n; i++) { const x = cx + r(k0 + i) , z = cz + r(k0 + 10 + i); if (K) { add('tuft', x, z, hy(x, z), r(k0 + 20 + i) * 6.28, 0.8 + r(k0 + 30 + i) * 0.8); continue; } const v = 1.02 + r(k0 + 40 + i) * 0.22; this.groundColor(x, z, g, _tmpC); add(tall && r(k0 + 50 + i) < tall ? 'tall' : 'tuft', x, z, hy(x, z) - 0.01, r(k0 + 20 + i) * 6.28, 0.8 + r(k0 + 30 + i) * 0.7, [_tmpC.r * v, _tmpC.g * v, _tmpC.b * v]); } };
      // Details: Ufersteine, Ufergras, Treibholz, Waldboden
      if (r(400) < 0.9 && !(dc & DECO.REEDS)) {
        let shore = false; for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (this.waterAt(cx + ox, cz + oz)) { shore = true; break; }
        if (shore) {
          if (g !== G.PATH && r(401) < (g === G.SAND || g === G.DUNE ? 0.05 : 0.32) * D) { const x = cx + r(402), z = cz + r(403); if (hy(x, z) > 0.07) add('shoreRock', x, z, hy(x, z) - 0.03, r(404) * 6.28, 0.6 + r(405) * 0.7); }
          if (GRASSY.has(g) || g === G.THICKET) tufts(K ? 2 : 3, 410, 0.3);
          if ((g === G.SAND || g === G.GRAVEL || g === G.DUNE) && r(406) < 0.06) { const x = cx + r(407), z = cz + r(408); add('drift', x, z, hy(x, z), r(409) * 6.28, 0.7 + r(411) * 0.5); }
        }
      }
      if (g === G.FOREST || g === G.PINES || g === G.THICKET) {
        if (g === G.FOREST && r(420) < (SE === 'autumn' ? 0.8 : 0.4) * D) { const x = cx + r(421), z = cz + r(422); add('leaves', x, z, hy(x, z), r(423) * 6.28, 0.8 + r(424) * 0.6); }
        if (r(425) < (g === G.PINES ? 0.12 : 0.28) * D) { const x = cx + r(426), z = cz + r(427); add('fernD', x, z, hy(x, z), r(428) * 6.28, 0.7 + r(429) * 0.6); }
        if (r(430) < 0.07 * D) { const x = cx + r(431), z = cz + r(432); add('twig', x, z, hy(x, z), r(433) * 6.28, 0.7 + r(434) * 0.5); }
        if (r(435) < (SE === 'autumn' ? 0.12 : 0.05) * D) { const x = cx + r(436), z = cz + r(437); add('mush', x, z, hy(x, z), r(438) * 6.28, 0.8 + r(439) * 0.6); }
      }
      if (g === G.LAWN || g === G.MEADOW) {
        if (r(440) < 0.12 * D) { const x = cx + r(441), z = cz + r(442); add('clover', x, z, hy(x, z), r(443) * 6.28, 0.8 + r(444) * 0.6); }
        if (r(445) < (SE === 'spring' ? 0.2 : 0.08) * D) { const x = cx + r(446), z = cz + r(447); add('daisy', x, z, hy(x, z), r(448) * 6.28, 0.8 + r(449) * 0.5); }
      }
      if (g === G.PATH && r(450) < 0.12) { const x = cx + r(451), z = cz + r(452); add('pebble', x, z, hy(x, z), r(453) * 6, 0.4 + r(454) * 0.5); }
      if (g === G.PATH && SE === 'autumn' && r(455) < 0.3) { const x = cx + r(456), z = cz + r(457); add('leaves', x, z, hy(x, z), r(458) * 6.28, 0.7 + r(459) * 0.5); }
      switch (g) {
        case G.LAWN: if (!K || r(1) < 0.35) tufts(K ? 1 : 1.2, 100); if (r(2) < (SE === 'spring' ? 0.14 : 0.05) * D) { const x = cx + r(3), z = cz + r(4); add('flower', x, z, hy(x, z), 0, 1, FL[(r(5) * 5) | 0]); } break;
        case G.MEADOW: tufts(K ? 4 : 4.5, 100, 0.35); { const n = r(2) < (SE === 'spring' ? 0.6 : 0.35) * D ? 1 + (r(6) < 0.4 * D ? 1 : 0) : 0; for (let i = 0; i < n; i++) { const x = cx + r(3 + i), z = cz + r(8 + i); add('flower', x, z, hy(x, z), 0, 0.9 + r(9) * 0.4, FL[(r(5 + i) * 5) | 0]); } } break;
        case G.PATH: if (r(1) < 0.08) { const x = cx + r(2), z = cz + r(3); add('pebble', x, z, hy(x, z), r(4) * 6, 0.8 + r(5)); } break;
        case G.GRAVEL: { const n = dn(5, 200); for (let i = 0; i < n; i++) { const x = cx + r(210 + i), z = cz + r(220 + i), v = K ? 0.42 + r(230 + i) * 0.38 : 0.3 + r(230 + i) * 0.3; add('gravel', x, z, hy(x, z), r(240 + i) * 6.28, 0.5 + r(250 + i) * 0.6, K ? [v, v * 0.97, v * 0.9] : [v * 0.62, v * 0.6, v * 0.55]); } if (r(1) < 0.1) { const x = cx + r(2), z = cz + r(3); add('pebble', x, z, hy(x, z), r(4) * 6, 0.7 + r(5) * 0.6); } break; }
        case G.BEES: { tufts(K ? 3 : 3.5, 100, 0.25); const n = dn(7, 300); for (let i = 0; i < n; i++) { const x = cx + r(310 + i), z = cz + r(320 + i), y = hy(x, z), sc = 0.85 + r(330 + i) * 0.65, rot = r(340 + i) * 6.28; add('stem', x, z, y, rot, sc); add('bloom', x, z, y, rot, sc, BEE[(r(350 + i) * BEE.length) | 0]); } break; }
        case G.DUNE: { const n = K ? 3 : 4; for (let i = 0; i < dn(n, 260); i++) { const x = cx + r(261 + i), z = cz + r(271 + i), v = 0.85 + r(291 + i) * 0.3; add('dunegrass', x, z, hy(x, z) - 0.03, r(281 + i) * 6.28, 0.75 + r(296 + i) * 0.6, [v, v, v]); } if (r(1) < 0.05) { const x = cx + r(2), z = cz + r(3); add('shell', x, z, hy(x, z), r(4) * 6, 0.8); } break; }
        case G.MOOR: tufts(K ? 2 : 2.6, 100, 0.5); if (r(1) < 0.22 * D) { const x = cx + r(2), z = cz + r(3); add('cotton', x, z, hy(x, z), r(4) * 6.28, 0.8 + r(5) * 0.5); } if (r(6) < 0.05) { const x = cx + r(7), z = cz + r(9); add('twig', x, z, hy(x, z), r(10) * 6.28, 0.8); } break;
        case G.HEATH: { tufts(1.6, 100, 0.2); const n = dn(2.2, 260); for (let i = 0; i < n; i++) { const x = cx + r(261 + i), z = cz + r(271 + i); add('heather', x, z, hy(x, z) - 0.02, r(281 + i) * 6.28, 0.7 + r(291 + i) * 0.6); } break; }
        case G.ROCK: if (r(1) < 0.16) { const x = cx + r(2), z = cz + r(3); add('shoreRock', x, z, hy(x, z) - 0.04, r(4) * 6.28, 0.5 + r(5) * 0.9); } if (r(6) < 0.12 * D) { const x = cx + r(7), z = cz + r(9); add('alpine', x, z, hy(x, z), r(10) * 6.28, 0.8 + r(11) * 0.4); } break;
        case G.CHALK: if (r(1) < 0.1) { const x = cx + r(2), z = cz + r(3); add('shoreRock', x, z, hy(x, z) - 0.05, r(4) * 6.28, 0.4 + r(5) * 0.6); } if (r(6) < 0.1 * D) { const x = cx + r(7), z = cz + r(8); add('dunegrass', x, z, hy(x, z), r(9) * 6.28, 0.5 + r(10) * 0.4); } break;
        case G.FIRN: break;
        case G.SAND: if (r(1) < 0.05) { const x = cx + r(2), z = cz + r(3); add('pebble', x, z, hy(x, z), r(4) * 6, 0.6 + r(5) * 0.6); } break;
        case G.THICKET: {
          const n = 1 + (r(1) < 0.5 ? 1 : 0);
          for (let i = 0; i < n; i++) { const x = cx + 0.2 + r(10 + i) * 0.6, z = cz + 0.2 + r(20 + i) * 0.6; add('bush', x, z, hy(x, z) - 0.05, r(30 + i) * 6.28, 0.8 + r(40 + i) * 0.7); }
          if (r(2) < 0.18) { const x = jx(), z = jz(); add('oak', x, z, hy(x, z), r(3) * 6.28, 0.6 + r(4) * 0.4); }
          tufts(2, 100); break;
        }
        case G.FOREST: case G.PINES: {
          const pineShare = g === G.PINES ? 0.85 : 0.2;
          if (r(1) < 0.62) { const x = jx(), z = jz(); add(r(2) < pineShare ? 'pine' : 'oak', x, z, hy(x, z) - 0.05, r(3) * 6.28, 0.8 + r(4) * 0.6); }
          else if (r(5) < 0.6) { const x = jx(), z = jz(); add('bush', x, z, hy(x, z) - 0.05, r(6) * 6.28, 0.8 + r(7) * 0.6); }
          if (r(8) < 0.5) tufts(1, 100);
          break;
        }
      }
    }
    if (this.brook) for (const [k, x, z, sc] of this.brook.stones()) add(k, x, z, this.heightAt(x, z) - 0.05, x * 7 + z * 3, sc);
    if (!(SE === 'winter' && m.waterType !== 'river' && m.waterType !== 'sea')) for (const o of m.objects) { // Schaumringe an Pfosten und Felsen
      const c = Math.cos(o.r || 0), q = Math.sin(o.r || 0), ring = (lx, lz, sc) => { const x = o.x + lx * c + lz * q, z = o.z - lx * q + lz * c; if (this.waterAt(Math.floor(x), Math.floor(z))) add('foam', x, z, 0.014, x * 7 + z, sc); };
      if (o.t === 'dock') { const len = o.len || 4; for (let z = 0.2; z <= len; z += 1.6) for (const x of [-0.72, 0.72]) ring(x, Math.min(z, len - 0.15), 0.36); }
    }
    const col = new THREE.Color(), tint = new THREE.Color(), CH = 16, used = new Set();
    for (const k of Object.keys(lists)) {
      const tree = /^(pine|oak|bush)/.test(k), shadow = tree || k === 'shoreRock' || k === 'drift';
      const byChunk = new Map();
      for (const it of lists[k]) { const ck = Math.floor((it[0] + M) / CH) + ',' + Math.floor((it[2] + M) / CH); if (!byChunk.has(ck)) byChunk.set(ck, []); byChunk.get(ck).push(it); }
      for (const [ck, L] of byChunk) {
      const key = k + '@' + ck; used.add(key);
      const im = this._ensureInst(key, L.length, ['lily', 'pebble', 'lotus', 'gravel', 'mush', 'twig', 'leaves', 'shoreRock', 'drift', 'clover', 'sunk', 'shell', 'wleaf'].includes(k) ? this.matProp : k === 'foam' ? this.matFoam : this.matSway, shadow, k); im.receiveShadow = !tree && k !== 'foam'; if (k === 'foam') im.renderOrder = 3; // Kronen tragen ihren Schatten fest in der Farbe
      for (let i = 0; i < L.length; i++) {
        const [x, y, z, rot, sc, cc] = L[i];
        _q.setFromAxisAngle(_v.set(0, 1, 0), rot); _m.compose(_v.set(x, y, z), _q, _s.set(sc, sc, sc)); im.setMatrixAt(i, _m);
        if (Array.isArray(cc)) col.setRGB(cc[0], cc[1], cc[2]); else if (cc) col.set(cc); else { const v = 0.9 + hash(i, L.length, 9, s) * 0.2; col.setRGB(v, v, v); if (k === 'oak' || k === 'bush' || (k === 'oakA' && false)) col.multiply(tint.setHSL(0.25 + hash(i, 3, 4, s) * 0.06, 0.5, 0.5).lerp(new THREE.Color(1, 1, 1), 0.8)); }
        if (tree) col.multiplyScalar(0.86); // Kronen fangen keinen Schatten mehr, dafür von Haus aus etwas satter
        im.setColorAt(i, col);
      }
      im.userData.items = L; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere(); if (im.boundingSphere) im.boundingSphere.radius += 3;
      }
    }
    for (const key of Object.keys(this.inst)) if (!used.has(key)) { const im = this.inst[key]; this.group.remove(im); im.dispose(); delete this.inst[key]; }
  }

  // Hinterer Randstreifen: weniger, dafür größere Bäume, Büsche und Grasbüschel, kein Kleinkram
  _farDeco(cx, cz, g, r, hy, add) {
    const x = cx + 0.5 + (r(91) - 0.5) * 0.8, z = cz + 0.5 + (r(92) - 0.5) * 0.8, y = hy(x, z) - 0.05, rot = r(3) * 6.28, q = r(1) * (this.decoDensity < 0.7 ? 1.5 : 1); // „Flüssig“: ein Drittel weniger
    if (g === G.FOREST || g === G.PINES) { if (q < 0.36) add(r(2) < (g === G.PINES ? 0.85 : 0.2) ? 'pine' : 'oak', x, z, y, rot, 1 + r(4) * 0.65); else if (q < 0.5) add('bush', x, z, y, rot, 1 + r(7) * 0.7); }
    else if (g === G.THICKET) { if (q < 0.6) add('bush', x, z, y, rot, 1 + r(7) * 0.7); else if (q < 0.7) add('oak', x, z, y, rot, 0.7 + r(4) * 0.4); }
    else if (g === G.DUNE) { const n = this.classic ? 1 : 2; for (let i = 0; i < n; i++) { const a = cx + r(261 + i), b = cz + r(271 + i), v = 0.85 + r(291 + i) * 0.3; add('dunegrass', a, b, hy(a, b) - 0.03, r(281 + i) * 6.28, 1 + r(296 + i) * 0.7, [v, v, v]); } }
    else if (g === G.HEATH) { if (q < 0.7) add('heather', x, z, y, rot, 1 + r(4) * 0.6); }
    else if (g === G.ROCK || g === G.CHALK || g === G.FIRN) { if (q < 0.07) add('shoreRock', x, z, y, rot, 1.2 + r(4) * 1.6); }
    else if (g === G.MEADOW || g === G.MOOR || g === G.LAWN || g === G.BEES) { if (q < 0.4) { this.groundColor(x, z, g, _tmpC); add(this.classic ? 'tuft' : 'tall', x, z, y, rot, 1 + r(4) * 0.7, [_tmpC.r * 1.1, _tmpC.g * 1.1, _tmpC.b * 1.1]); } }
  }

  propGeo(o) {
    const geo = regionProp(o.t, o) || (this.classic ? classicPropGeometry : propGeometry)(o.t, o); if (geo) return geo;
    const SE = this.season, sk = o.t === 'oak' ? ({ autumn: 'oakAut', winter: 'oakBare' }[SE] || 'oak') : o.t === 'bush' ? ({ autumn: 'bushAut', winter: 'bushSnow' }[SE] || 'bush') : o.t === 'pine' && SE === 'winter' ? 'pineSnow' : o.t;
    return this.decoModels[sk];
  }
  makeProp(o, ghostMat = null) {
    const g = new THREE.Group(), mesh = new THREE.Mesh(this.propGeo(o), ghostMat || this.matProp);
    mesh.castShadow = !ghostMat; mesh.receiveShadow = !ghostMat; mesh.customDepthMaterial = this.matDepth; g.add(mesh);
    if (ghostMat) { if (o.t === 'campfire') { const f = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.62, 5), ghostMat); f.position.y = 0.38; g.add(f); } this.placeProp(g, o); return g; }
    if (o.t === 'campfire') {
      const f1 = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.62, 5), this.matFlame); f1.position.y = 0.38;
      const f2 = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.4, 5), this.matFlame2); f2.position.y = 0.3;
      g.add(f1, f2); this.flames.push(f1, f2); (this.smokeSrc = this.smokeSrc || []).push(g);
      this.fireLights.push({ g, y: 0.9, color: '#ff9a4a', range: 11, decay: 1.4, base: 6, ph: o.x * 3 });
    }
    if (o.t === 'lantern') {
      const gl = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.2, 0.13), this.matGlow); gl.position.y = 0.16; g.add(gl);
      this.fireLights.push({ g, y: 0.4, color: '#ffd27a', range: 6, decay: 1.5, base: 2.5, ph: o.x * 3 });
    }
    regionExtras(o, g, this);
    this.placeProp(g, o);
    g.userData.prop = o; return g;
  }
  placeProp(g, o) {
    const y = isDeck(o.t) || o.t === 'buhne' ? 0 : o.t === 'wasserfall' ? Math.max(WATER_Y - 0.1, this.heightAt(o.x, o.z) - 0.1) : (o.t === 'boat' || o.t === 'waterrock' || o.t === 'boje') ? WATER_Y : this.heightAt(o.x, o.z) - 0.02;
    g.position.set(o.x, o.t === 'boat' ? WATER_Y - 0.08 : y, o.z); g.rotation.y = o.r || 0;
    const s = o.s || 1; g.scale.set(s, s, s);
  }
  rebuildProps() {
    for (const c of [...this.propGroup.children]) { this.propGroup.remove(c); if (c.isInstancedMesh) c.dispose(); }
    this.flames = []; this.fireLights = []; this.smokeSrc = []; this.falls = []; this.beams = [];
    // Im Spiel werden gleiche Pflanzen und Steine blockweise gebündelt (ein Zeichenaufruf je Sorte und Block). Der Editor braucht sie einzeln zum Anfassen.
    const packs = new Map();
    for (const o of [...this.map.objects, ...(this.map.rim ? this.map.rim.objects : [])]) {
      if (!this.batchProps || !BATCH.has(o.t)) { this.propGroup.add(this.makeProp(o)); continue; }
      const k = o.t + '@' + Math.floor(o.x / 16) + ',' + Math.floor(o.z / 16); if (!packs.has(k)) packs.set(k, []); packs.get(k).push(o);
    }
    for (const L of packs.values()) {
      const im = new THREE.InstancedMesh(this.propGeo(L[0]), this.matProp, L.length), d = new THREE.Object3D();
      L.forEach((o, i) => { this.placeProp(d, o); d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
      im.castShadow = im.receiveShadow = true; im.customDepthMaterial = this.matDepth; im.computeBoundingSphere(); im.boundingSphere.radius += 1; this.propGroup.add(im);
    }
    if (this.light) this._applyFire();
  }

  /* ---------- Abfragen ---------- */
  heightAt(x, z) {
    if (!this.corner) return 0;
    const M = MARGIN, cw = this.cornerW, gx = x + M, gz = z + M;
    const ix = Math.max(0, Math.min(cw - 2, Math.floor(gx))), iz = Math.max(0, Math.min(this.corner.length / cw - 2, Math.floor(gz)));
    const fx = Math.min(1, Math.max(0, gx - ix)), fz = Math.min(1, Math.max(0, gz - iz)), c = this.corner;
    const a = c[iz * cw + ix], b = c[iz * cw + ix + 1], d = c[(iz + 1) * cw + ix], e = c[(iz + 1) * cw + ix + 1];
    const h = (a * (1 - fx) + b * fx) * (1 - fz) + (d * (1 - fx) + e * fx) * fz;
    const n = h > 0.05 ? h + (vnoise(x * 1.7, z * 1.7, this.map.seed + 40) - 0.5) * 0.06 * Math.min(1, (h - 0.05) * 10) : h; return this.brook ? this.brook.carve(x, z, n) : n;
  }
  // Steigung an dieser Stelle (1 = 45 Grad)
  slopeAt(x, z) { const e = 0.45; return Math.hypot(this.heightAt(x + e, z) - this.heightAt(x - e, z), this.heightAt(x, z + e) - this.heightAt(x, z - e)) / (2 * e); }
  onDock(x, z) {
    for (const o of this.map.objects) if (isDeck(o.t)) {
      const dx = x - o.x, dz = z - o.z, c = Math.cos(o.r || 0), s = Math.sin(o.r || 0);
      const lx = dx * c - dz * s, lz = dx * s + dz * c;
      if (Math.abs(lx) <= deckW(o.t) && lz >= -0.3 && lz <= (o.len || 4)) return true;
    }
    return false;
  }
  // Tiefe des Wassers an dieser Stelle in Metern, 0 an Land, auf dem Steg und auf Eis
  wadeDepth(x, z) { const p = this.brook && this.brook.poolAt(x, z); return p ? Math.max(0, p.y - this.heightAt(x, z)) : this.isWaterPoint(x, z) ? Math.max(0, WATER_Y - this.heightAt(x, z)) : 0; }
  // Nur der Untergrund, ohne Gegenstände (die Figur läuft um sie herum)
  tileOK(x, z) {
    if (this.onDock(x, z)) return true;
    const cx = Math.floor(x), cz = Math.floor(z), m = this.map; if (cx < 0 || cz < 0 || cx >= m.w || cz >= m.h) return false;
    const pool = this.brook && this.brook.poolAt(x, z); if (pool) return this.heightAt(x, z) > pool.y - WADE; if (m.water[cz * m.w + cx] && !this.frozen) return this.heightAt(x, z) > -WADE;
    return GROUND[this.groundAt(cx, cz)].walk && this.slopeAt(x, z) < STEEP;
  }
  walkable(x, z) {
    if (this.onDock(x, z)) return true;
    const cx = Math.floor(x), cz = Math.floor(z), m = this.map;
    if (cx < 0 || cz < 0 || cx >= m.w || cz >= m.h) return false;
    const pool = this.brook && this.brook.poolAt(x, z); if (pool) return this.heightAt(x, z) > pool.y - WADE; if (m.water[cz * m.w + cx] && !this.frozen) return this.heightAt(x, z) > -WADE;
    if (!GROUND[this.groundAt(cx, cz)].walk || this.slopeAt(x, z) >= STEEP) return false;
    for (const o of m.objects) { const r = OBJECTS[o.t].radius * (o.s || 1); if (r && (x - o.x) ** 2 + (z - o.z) ** 2 < r * r) return false; }
    return true;
  }
  isWaterPoint(x, z) { if (this.brook) { if (this.brook.poolAt(x, z)) return !this.frozen; if (this.brook.isBed(Math.floor(x), Math.floor(z)) && !this.map.water[Math.floor(z) * this.map.w + Math.floor(x)]) return false; } const cx = Math.floor(x), cz = Math.floor(z); return !this.frozen && this._in(cx, cz) && this.waterAt(cx, cz) && !this.onDock(x, z); }
  // Auswerfen darf man auch über den Kartenrand hinaus, wo das Wasser weitergeht (Seebrücke, Buhnen, Fluss)
  castWater(x, z) { const cx = Math.floor(x), cz = Math.floor(z); return this._in(cx, cz) ? this.isWaterPoint(x, z) : this.waterAt(cx, cz); }
  isIcePoint(x, z) { return this.frozen && !(this.brook && this.brook.poolAt(x, z)) && this.waterAt(Math.floor(x), Math.floor(z)) && !this.onDock(x, z); }

  /* ---------- Licht ---------- */
  applyLight(key) {
    const L = LIGHTS[key] || LIGHTS.noon; this.light = L; this.map.light = key;
    const m = this.map, cx = m.w / 2, cz = m.h / 2;
    const el = L.el * Math.PI / 180, az = L.az * Math.PI / 180;
    this.sun.position.set(cx + Math.cos(az) * Math.cos(el) * 80, Math.sin(el) * 80, cz + Math.sin(az) * Math.cos(el) * 80);
    this.sun.target.position.set(cx, 0, cz); this.sun.target.updateMatrixWorld();
    this.sunDir = new THREE.Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
    this.sun.color.set(L.sun); this.sun.intensity = L.sunI;
    this.hemi.color.set(L.hemi); this.hemi.groundColor.set(L.hemiG); this.hemi.intensity = L.hemiI;
    this.scene.fog.color.set(L.fog); this.scene.fog.density = L.fogD; this.scene.background.set(L.sky);
    const u = this.water.material.uniforms;
    u.uColor.value.set(L.water); u.uSky.value.set(L.sky); u.uRain.value = L.rain;
    const lt = new THREE.Color(L.hemi).multiplyScalar(L.hemiI * 0.55).add(new THREE.Color(L.sun).multiplyScalar(L.sunI * Math.sin(el) * 0.2 + 0.08));
    u.uLight.value.setRGB(Math.min(lt.r, 1.25), Math.min(lt.g, 1.25), Math.min(lt.b, 1.25));
    this.matFoam.color.set('#dff4f2').multiply(u.uLight.value); u.uSpark.value.set(L.sun).multiplyScalar(key === 'night' ? 0.6 : 1);
    this.uWind.value = L.rain ? 2.2 : key === 'overcast' ? 1.4 : 1;
    this.rain.visible = L.rain > 0; this.flies.visible = L.flies > 0; this.beeLight = !L.rain && key !== 'night';
    this._applyFire();
  }
  _applyFire() { this._updateFire(this._fireAt); }
  /* Feuer und Laternen: Jede Lichtquelle leuchtet, aber nur die nächsten vier rechnen echtes Licht. Jede weitere würde jeden Bildpunkt verteuern.
     Das Licht der vierten blendet weich aus, sobald eine fünfte näher kommt. */
  _updateFire(at) {
    const src = this.fireLights = this.fireLights.filter(f => !f.g.userData.prop || f.g.parent), n = Math.min(MAX_FIRE, src.length), t = this.time; this._fireAt = at;
    while (this.firePool.length < n) { const l = new THREE.PointLight(); this.scene.add(l); this.firePool.push(l); }
    while (this.firePool.length > n) this.scene.remove(this.firePool.pop());
    for (const f of src) f.d = at ? Math.hypot(f.g.position.x - at.x, f.g.position.z - at.z) : 0;
    const near = src.length > n ? [...src].sort((a, b) => a.d - b.d) : src, next = near[n] ? near[n].d : Infinity;
    for (let i = 0; i < n; i++) {
      const f = near[i], l = this.firePool[i]; l.color.set(f.color); l.distance = f.range; l.decay = f.decay; l.position.copy(f.g.position); l.position.y += f.y * f.g.scale.y;
      l.intensity = f.base * this.light.fire * Math.min(1, (next - f.d) / 2) * (0.85 + Math.sin(t * 11 + f.ph) * 0.08 + Math.sin(t * 17.3 + f.ph) * 0.07);
    }
  }

  _initRain() {
    const N = 1600, pos = new Float32Array(N * 6); this.rainN = N;
    for (let i = 0; i < N; i++) { const x = Math.random() * 40 - 20, y = Math.random() * 16, z = Math.random() * 40 - 20; pos.set([x, y, z, x + 0.06, y + 0.45, z + 0.03], i * 6); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#cfe0f0', transparent: true, opacity: 0.55, fog: false }));
    this.rain.frustumCulled = false; this.rain.visible = false; this.scene.add(this.rain);
  }
  _initFlies() {
    const N = 70, pos = new Float32Array(N * 3), col = new Float32Array(N * 3); this.flyData = [];
    for (let i = 0; i < N; i++) this.flyData.push({ x: 0, z: 0, ph: Math.random() * 100, sp: 0.4 + Math.random() * 0.6 });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.flies = new THREE.Points(g, nearPts(new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })));
    this.flies.frustumCulled = false; this.flies.visible = false; this.scene.add(this.flies);
    this._fliesPlaced = false;
  }
  _initBees() {
    const N = 40, pos = new Float32Array(N * 3), col = new Float32Array(N * 3); this.beeData = [];
    for (let i = 0; i < N; i++) { this.beeData.push({ x: 0, z: 0, ph: Math.random() * 100, sp: 1.5 + Math.random() }); col[i * 3] = 1; col[i * 3 + 1] = 0.82; col[i * 3 + 2] = 0.2; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.bees = new THREE.Points(g, nearPts(new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: true, fog: false })));
    this.bees.frustumCulled = false; this.bees.visible = false; this.scene.add(this.bees);
  }
  /* ---------- Leben: Schmetterlinge, Libellen, springende Fische, Rauch ---------- */
  _initLife() {
    const pts = (N, size, blend) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
      const p = new THREE.Points(g, nearPts(new THREE.PointsMaterial({ size, sizeAttenuation: false, vertexColors: true, fog: true, transparent: !!blend, opacity: blend ? 0.55 : 1, depthWrite: !blend })));
      p.frustumCulled = false; p.visible = false; this.scene.add(p); return p; };
    const BF = ['#f6f1e4', '#f5c542', '#ff8f3a', '#7ab8ff', '#f19ad0'];
    this.butterflies = pts(22, 3); this.bfData = [];
    for (let i = 0; i < 22; i++) { this.bfData.push({ x: 0, z: 0, ph: Math.random() * 100, sp: 0.5 + Math.random() * 0.5 }); const c = _tmpC.set(BF[i % BF.length]); this.butterflies.geometry.attributes.color.array.set([c.r, c.g, c.b], i * 3); }
    this.dragons = pts(10, 3); this.dfData = [];
    for (let i = 0; i < 10; i++) { this.dfData.push({ x: 0, z: 0, ph: Math.random() * 100, sp: 0.7 + Math.random() * 0.6 }); const c = _tmpC.set(i % 3 ? '#2fb4d8' : '#3a6fe0'); this.dragons.geometry.attributes.color.array.set([c.r, c.g, c.b], i * 3); }
    this.smoke = pts(40, 4, true); this.smData = [];
    for (let i = 0; i < 40; i++) { this.smData.push({ src: 0, t: Math.random() * 4, ox: 0, oz: 0 }); const v = 0.72 + Math.random() * 0.12; this.smoke.geometry.attributes.color.array.set([v, v, v * 1.02], i * 3); }
    this.rings = []; this.ringT = 2;
    const rg = new THREE.RingGeometry(0.82, 1, 20); rg.rotateX(-Math.PI / 2);
    for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: '#eaf6fb', transparent: true, opacity: 0, depthWrite: false })); m.visible = false; m.renderOrder = 2; this.scene.add(m); this.rings.push({ m, t: 9 }); }
    this._lifePlaced = false;
  }
  _placeLife() {
    const m = this.map, fl = [], sh = [];
    for (let z = 0; z < m.h; z++) for (let x = 0; x < m.w; x++) {
      const i = z * m.w + x, g = m.ground[i];
      if (m.water[i]) continue;
      if (g === G.MEADOW || g === G.BEES || (g === G.LAWN && hash(x, z, 77, m.seed) < 0.15)) fl.push([x, z]);
      if ((m.deco[i] & DECO.REEDS) || this.waterAt(x + 1, z) || this.waterAt(x - 1, z) || this.waterAt(x, z + 1) || this.waterAt(x, z - 1)) sh.push([x, z]);
    }
    for (const b of this.bfData) { const s = fl[(Math.random() * fl.length) | 0] || [m.w / 2, m.h / 2]; b.x = s[0] + Math.random(); b.z = s[1] + Math.random(); }
    for (const b of this.dfData) { const s = sh[(Math.random() * sh.length) | 0] || [m.w / 2, m.h / 2]; b.x = s[0] + Math.random(); b.z = s[1] + Math.random(); }
    this._flSpots = fl.length; this._shSpots = sh.length; this._lifePlaced = true;
  }
  _updateLife(dt, target) {
    if (!this.map) return;
    if (!this._lifePlaced) this._placeLife();
    const t = this.time, SE = this.season, day = this.beeLight;
    // Schmetterlinge: tagsüber, nicht im Winter
    const bfOn = day && SE !== 'winter' && this._flSpots > 0; this.butterflies.visible = bfOn;
    if (bfOn) { const p = this.butterflies.geometry.attributes.position.array;
      for (let i = 0; i < this.bfData.length; i++) { const b = this.bfData[i], ph = b.ph + t * b.sp;
        p[i * 3] = b.x + Math.sin(ph * 0.6) * 1.4 + Math.sin(ph * 3.1) * 0.12; p[i * 3 + 1] = this.heightAt(b.x, b.z) + 0.5 + Math.abs(Math.sin(ph * 4.3)) * 0.18 + Math.sin(ph * 0.8) * 0.2; p[i * 3 + 2] = b.z + Math.cos(ph * 0.45) * 1.4; }
      this.butterflies.geometry.attributes.position.needsUpdate = true; }
    // Libellen: am Ufer, Frühling/Sommer
    const dfOn = day && (SE === 'summer' || SE === 'spring') && this._shSpots > 0; this.dragons.visible = dfOn;
    if (dfOn) { const p = this.dragons.geometry.attributes.position.array;
      for (let i = 0; i < this.dfData.length; i++) { const b = this.dfData[i], ph = b.ph + t * b.sp, dart = Math.floor(ph * 0.5), k = ph * 0.5 - dart, e = k < 0.15 ? k / 0.15 : 1;
        const ax = Math.sin(dart * 2.7) * 1.6, az = Math.cos(dart * 1.9) * 1.6, bx = Math.sin((dart - 1) * 2.7) * 1.6, bz = Math.cos((dart - 1) * 1.9) * 1.6;
        p[i * 3] = b.x + bx + (ax - bx) * e; p[i * 3 + 1] = Math.max(WATER_Y, this.heightAt(b.x, b.z)) + 0.45 + Math.sin(ph * 6) * 0.04; p[i * 3 + 2] = b.z + bz + (az - bz) * e; }
      this.dragons.geometry.attributes.position.needsUpdate = true; }
    // Springende Fische: Ringe auf dem Wasser
    if (!this.frozen && this.water.visible) {
      this.ringT -= dt;
      if (this.ringT <= 0) { this.ringT = 2 + Math.random() * 5; const r = this.rings.find(x => x.t > 1.8);
        if (r) for (let k = 0; k < 12; k++) { const x = target.x + (Math.random() - 0.5) * 36, z = target.z + (Math.random() - 0.5) * 36;
          if (this.waterAt(Math.floor(x), Math.floor(z)) && (this.dist ? (this.dist[Math.floor(z) * this.map.w + Math.floor(x)] || 0) >= 2 : true)) { r.t = 0; r.m.position.set(x, WATER_Y + 0.02, z); r.m.visible = true; break; } } }
    }
    for (const r of this.rings) { if (r.t > 1.8) { r.m.visible = false; continue; } r.t += dt; const k = r.t / 1.8; r.m.scale.setScalar(0.15 + k * 0.9); r.m.material.opacity = (1 - k) * 0.7; r.m.visible = !this.frozen; }
    // Rauch über dem Lagerfeuer
    const src = (this.smokeSrc || []).filter(g => this.smoking !== false || g.userData.prop?.t !== 'raeucherofen'); this.smoke.visible = src.length > 0;
    if (src.length) { const p = this.smoke.geometry.attributes.position.array, wind = this.uWind ? this.uWind.value : 1;
      for (let i = 0; i < this.smData.length; i++) { const d = this.smData[i]; d.t += dt * 0.55;
        if (d.t > 4) { d.t = 0; d.src = i % src.length; d.ox = (Math.random() - 0.5) * 0.15; d.oz = (Math.random() - 0.5) * 0.15; }
        const g = src[d.src] || src[0], y = d.t * 0.75;
        p[i * 3] = g.position.x + d.ox + y * 0.25 * wind + Math.sin(t * 0.9 + i) * 0.08 * y; p[i * 3 + 1] = g.position.y + 0.7 + y; p[i * 3 + 2] = g.position.z + d.oz + Math.cos(t * 0.7 + i) * 0.08 * y; }
      this.smoke.geometry.attributes.position.needsUpdate = true; }
  }
  /* ---------- Jahreszeiten ---------- */
  setSeason(se) {
    if (se === this.season) return false;
    this.season = se; this._springExtra = false;
    if (this.map) { this.rebuildTerrain(); this.rebuildDeco(); this.rebuildProps(); this._buildIce(); }
    return true;
  }
  _seasonTint(c, g, hm) {
    const SE = this.season;
    if (SE === 'summer' || !SE) return;
    if (SE === 'spring') { if (GRASSY.has(g)) c.lerp(_cSpring, 0.18); return; }
    if (SE === 'autumn') { if (GRASSY.has(g)) c.lerp(_cAutGrass, 0.38); else if (BLOCKING.has(g)) c.lerp(_cAutFloor, 0.45); return; }
    if (SE === 'winter') { const k = g === G.PATH ? 0.55 : g === G.GRAVEL ? 0.5 : g === G.SAND ? 0.65 : 0.86; c.lerp(_cSnow, k); if (k > 0.8) { if (this.classic) { c.r *= 0.8; c.g *= 0.85; c.b *= 0.92; } else { c.r *= 0.6; c.g *= 0.66; c.b *= 0.76; } } }
  }
  _buildIce() {
    const m = this.map, freeze = this.season === 'winter' && m.waterType !== 'river' && m.waterType !== 'sea';
    this.frozen = freeze;
    if (this.ice) { this.ice.geometry.dispose(); this.scene.remove(this.ice); this.ice = null; }
    this.water.visible = !freeze;
    if (!freeze) return;
    // Eisfläche als glattes Gitter (deckt auch die flachen Uferränder ab), Farben weich verlaufend
    const M = MARGIN, W = m.w + 2 * M, H = m.h + 2 * M, D = this.distE, pos = [], col = [], idx = [], c = new THREE.Color(), y = 0.035;
    const dAt = (x, z) => { let best = 0; for (let dz = -1; dz <= 0; dz++) for (let dx = -1; dx <= 0; dx++) { const cx = x + dx, cz = z + dz; if (cx >= 0 && cz >= 0 && cx < W && cz < H) best = Math.max(best, D[cz * W + cx]); } return best; };
    for (let z = 0; z <= H; z++) for (let x = 0; x <= W; x++) {
      const d = dAt(x, z), snow = vnoise(x * 0.3, z * 0.3, m.seed + 50), v = 0.97 + hash(x, z, 31, m.seed) * 0.06;
      c.set('#c4dfea').lerp(_cIceDeep, Math.min(1, Math.max(0, d - 1) / 5) * 0.55).lerp(_cSnow, Math.max(snow > 0.55 ? (snow - 0.55) * 2.2 : 0, d <= 1 ? 0.55 : 0)); c.r *= 0.82; c.g *= 0.88; c.b *= 0.94;
      pos.push(x - M, y, z - M); col.push(c.r * v, c.g * v, c.b * v);
    }
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) { if (!D[z * W + x] && !dAt(x, z) && !dAt(x + 1, z + 1) && !dAt(x + 1, z) && !dAt(x, z + 1)) continue; const a = z * (W + 1) + x, b = a + 1, d = a + W + 1, e = d + 1; idx.push(a, d, b, b, d, e); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
    g.computeVertexNormals(); g.computeBoundingSphere();
    this.ice = new THREE.Mesh(g, this.matIce || (this.matIce = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: this.grad })));
    this.ice.receiveShadow = true; this.scene.add(this.ice);
  }
  _initSeasonFx() {
    const N = 700, pos = new Float32Array(N * 3), col = new Float32Array(N * 3); this.fxN = N; this.fxData = [];
    for (let i = 0; i < N; i++) this.fxData.push({ x: Math.random() * 36 - 18, y: Math.random() * 9, z: Math.random() * 36 - 18, ph: Math.random() * 6.28, sp: 0.6 + Math.random() * 0.8 });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.fx = new THREE.Points(g, nearPts(new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: true, fog: true })));
    this.fx.frustumCulled = false; this.fx.visible = false; this.scene.add(this.fx); this._fxMode = '';
  }
  _updateSeasonFx(dt, target) {
    const SE = this.season, mode = SE === 'autumn' ? 'leaves' : SE === 'winter' ? 'snow' : SE === 'spring' ? 'petals' : (this.windy || 0) > 0.25 ? 'green' : '';
    if (!mode) { this.fx.visible = false; return; }
    const g = this.fx.geometry, p = g.attributes.position.array, c = g.attributes.color.array;
    const n = mode === 'snow' ? Math.round(this.fxN * (0.3 + 0.7 * (this.snowK ?? 1))) : mode === 'leaves' ? 160 : mode === 'green' ? 70 : 60;
    if (mode !== this._fxMode) {
      this._fxMode = mode; this.fx.material.size = mode === 'snow' ? 2 : 3;
      const pal = mode === 'leaves' ? AUT_LEAVES : mode === 'petals' ? PETALS : mode === 'green' ? ['#7fae4a', '#a8c65a', '#5f9440'] : null;
      for (let i = 0; i < this.fxN; i++) { const col = pal ? _tmpC.set(pal[i % pal.length]) : _tmpC.setRGB(0.95, 0.97, 1); c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
      g.attributes.color.needsUpdate = true; g.setDrawRange(0, n);
    }
    this.fx.visible = true; if (mode === 'snow') g.setDrawRange(0, n);
    const wind = this.uWind ? this.uWind.value : 1, fall = mode === 'snow' ? 1.1 : mode === 'leaves' || mode === 'green' ? 0.8 : 0.35, t = this.time, gale = (this.windy || 0) * 3.2;
    for (let i = 0; i < n; i++) {
      const d = this.fxData[i];
      d.y -= dt * fall * d.sp; d.x += dt * (0.35 * wind + gale * (0.6 + 0.4 * Math.sin(t * 0.7)) + Math.sin(t * 1.3 + d.ph) * (mode === 'snow' ? 0.25 : 0.9)); d.z += dt * Math.cos(t * 0.9 + d.ph) * 0.3;
      if (d.y < 0 || Math.abs(d.x) > 18 || Math.abs(d.z) > 18) { d.y = 5 + Math.random() * 5; d.x = Math.random() * 36 - 18; d.z = Math.random() * 36 - 18; }
      p[i * 3] = target.x + d.x; p[i * 3 + 1] = Math.max(0, this.heightAt(target.x + d.x, target.z + d.z)) + d.y; p[i * 3 + 2] = target.z + d.z;
    }
    g.attributes.position.needsUpdate = true;
  }
  placeBees() {
    const m = this.map, spots = [];
    for (let z = 0; z < m.h; z++) for (let x = 0; x < m.w; x++) if (!m.water[z * m.w + x] && m.ground[z * m.w + x] === G.BEES) spots.push([x, z]);
    this.beeSpots = spots.length;
    for (const b of this.beeData) { const s = spots[(Math.random() * spots.length) | 0] || [0, 0]; b.x = s[0] + Math.random(); b.z = s[1] + Math.random(); }
    this._beesPlaced = true;
  }
  placeFlies() {
    const m = this.map, spots = [];
    for (let z = 0; z < m.h; z++) for (let x = 0; x < m.w; x++) { const g = m.ground[z * m.w + x]; if (!m.water[z * m.w + x] && (g === G.MEADOW || g === G.BEES || g === G.THICKET || (m.deco[z * m.w + x] & DECO.REEDS))) spots.push([x, z]); }
    if (!spots.length) for (let z = 0; z < m.h; z++) for (let x = 0; x < m.w; x++) if (!m.water[z * m.w + x]) spots.push([x, z]);
    for (const f of this.flyData) { const s = spots[(Math.random() * spots.length) | 0] || [m.w / 2, m.h / 2]; f.x = s[0] + Math.random(); f.z = s[1] + Math.random(); }
    this._fliesPlaced = true;
  }

  /* ---------- Animation ---------- */
  update(dt, camTarget, camera) {
    this.seaFollow(camTarget.x, camTarget.z); this.time += dt; const t = this.time; this.uTime.value = t;
    this._water(u => { if (!u.uSM) return; const L = this.sun, m = L.castShadow && L.shadow.map; u.uSK.value = m && !this.classic ? Math.min(0.92, L.intensity * 0.36) : 0; if (m) { u.uSM.value = m.texture; u.uSMx.value = L.shadow.matrix; u.uSMs.value = L.shadow.mapSize.x; u.uSr.value = L.shadow.radius; } });
    if (this.shadowCache && this.shadowFocus) this.shadowCache.follow(dt, camTarget);
    else if (this.shadowFocus && this.sunDir) {
      // Schattenkarte folgt der Figur nur in ganzen Bildpunkten der Karte, sonst flimmern alle Schattenkanten beim Laufen
      const D = this.sunDir, ax = Math.round(camTarget.x / 24) * 24, az = Math.round(camTarget.z / 24) * 24, tx = 2 * this.shadowR / this.sun.shadow.mapSize.x;
      _shR.set(D.z, 0, -D.x).normalize(); _shU.crossVectors(D, _shR).normalize(); _shT.set(camTarget.x - ax, camTarget.y, camTarget.z - az);
      const a = Math.round(_shT.dot(_shR) / tx) * tx, b = Math.round(_shT.dot(_shU) / tx) * tx, c = Math.round(_shT.dot(D)); _shT.set(ax, 0, az).addScaledVector(_shR, a).addScaledVector(_shU, b).addScaledVector(D, c);
      this.sun.target.position.copy(_shT); this.sun.target.updateMatrixWorld(); this.sun.position.copy(_shT).addScaledVector(D, 80);
    }
    if (camera && this.light) { const d = camera.position.distanceTo(camTarget); this.uGround.uCaus.value = Math.max(0.08, this.daylight ?? 0.85) * 0.75; this.scene.fog.density = Math.min(0.055, this.light.fogD * this.fogMul * (SCENES[this.map.scene] || SCENES.forest).fog) * Math.max(0.12, Math.min(1, 16 / d)); }
    if (this.matEddy) this.matEddy.uniforms.uFg.value = this.scene.fog.density;
    if (this.brookMesh) { const u = this.matBrook.uniforms; u.uTime.value = t; u.uFg.value = this.scene.fog.density; u.uFogC.value.copy(this.scene.fog.color); }
    this.water.material.uniforms.uTime.value = t; this.matFoam.color.set('#dff4f2').multiply(this.water.material.uniforms.uLight.value);
    for (let i = 0; i < this.flames.length; i++) { const f = this.flames[i], k = 0.8 + Math.sin(t * 13 + i * 2) * 0.12 + Math.sin(t * 7.3 + i) * 0.1; f.scale.set(1, k, 1); f.rotation.y = t * 2 + i; }
    if (this.light) this._updateFire(camTarget);
    if (this.rain.visible) {
      const gale = this.gale || 0, p = this.rain.geometry.attributes.position, a = p.array, cx = camTarget.x, cz = camTarget.z;
      for (let i = 0; i < this.rainN; i++) {
        const o = i * 6, by = Math.max(0, camTarget.y - 1.3); let y = a[o + 1] - dt * 18;
        let x = a[o] + dt * 9 * gale, z = a[o + 2];
        if (y < by - 1.2 || y > by + 18 || Math.abs(x - cx) > 20 || Math.abs(z - cz) > 20) { y = by + 10 + Math.random() * 6; x = cx + Math.random() * 40 - 20; z = cz + Math.random() * 40 - 20; }
        a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = x - 0.22 * gale + 0.06; a[o + 4] = y + 0.45; a[o + 5] = z + 0.03;
      }
      p.needsUpdate = true;
    }
    this._lodT = (this._lodT || 0) - dt; if (camera && this._lodT <= 0) { this._lodT = 0.3; this._updateLod(camera.position.x, camera.position.z); }
    if (this.water.material.uniforms.uSea?.value) for (const g of this.propGroup.children) { const o = g.userData.prop; if (o && (o.t === 'boat' || o.t === 'boje')) { const h = this.waveAt(o.x, o.z); g.position.y = h - (o.t === 'boat' ? 0.08 : 0); g.rotation.z = Math.sin(t * 1.2 + o.x) * (0.03 + 0.08 * (this.gale || 0)); } }
    this._updateSeasonFx(dt, camTarget); updateRegion(this, dt);
    this._updateLife(dt, camTarget);
    if (this.beeLight && this.season !== 'winter') {
      if (!this._beesPlaced) this.placeBees();
      this.bees.visible = this.beeSpots > 0;
      if (this.bees.visible) {
        const p = this.bees.geometry.attributes.position.array;
        for (let i = 0; i < this.beeData.length; i++) { const b = this.beeData[i], ph = b.ph + t * b.sp;
          p[i * 3] = b.x + Math.sin(ph * 1.3) * 0.7 + Math.sin(ph * 4.1) * 0.08; p[i * 3 + 1] = this.heightAt(b.x, b.z) + 0.55 + Math.sin(ph * 2.7) * 0.15; p[i * 3 + 2] = b.z + Math.cos(ph * 0.9) * 0.7 + Math.cos(ph * 5.3) * 0.08; }
        this.bees.geometry.attributes.position.needsUpdate = true;
      }
    } else this.bees.visible = false;
    if (this.flies.visible) {
      if (!this._fliesPlaced) this.placeFlies();
      const p = this.flies.geometry.attributes.position.array, c = this.flies.geometry.attributes.color.array, k = this.light.flies;
      for (let i = 0; i < this.flyData.length; i++) {
        const f = this.flyData[i], ph = f.ph + t * f.sp;
        p[i * 3] = f.x + Math.sin(ph * 0.7) * 0.8; p[i * 3 + 1] = this.heightAt(f.x, f.z) + 0.6 + Math.sin(ph * 1.3) * 0.35; p[i * 3 + 2] = f.z + Math.cos(ph * 0.5) * 0.8;
        const b = Math.max(0, Math.sin(ph * 2.2)) * k; c[i * 3] = 0.85 * b; c[i * 3 + 1] = 1.0 * b; c[i * 3 + 2] = 0.45 * b;
      }
      this.flies.geometry.attributes.position.needsUpdate = true; this.flies.geometry.attributes.color.needsUpdate = true;
    }
  }
}

