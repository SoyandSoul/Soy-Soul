// Angelspiel – Aquarium: Säle, Arten und Besatz. Reine Daten und Logik, ohne three.
import { FISH, FISH_BY_ID } from './fishdata.js';
import { LEGENDS } from './progress.js';
import { KINDS } from './variants.js';
/* Jede Art lebt in genau einem Saal. side: -1 links, 1 rechts vom Gang, bay: Platz am Gang von vorn nach hinten */
export const HALLS = [
  { id: 'waldteich', name: 'Teichsaal', side: -1, bay: 0, species: ['roach', 'rudd', 'crucian', 'gudgeon', 'stickleback', 'gibel', 'bream', 'carp'], water: '#2f7f73', deep: '#123f3c', wall: '#5f7a4a', trim: '#4a3320', sand: '#8a7a4e', rock: '#6d6f5c', plant: ['#5f9a3a', '#86b94a', '#3e7434'], bulb: '#ffe2a0' },
  { id: 'see', name: 'Seesaal', side: 1, bay: 0, species: ['perch', 'pike', 'zander', 'silverbream', 'bleak', 'ide', 'ruffe', 'whitefish', 'smelt'], water: '#2f78a8', deep: '#123a5c', wall: '#4a6f8f', trim: '#3b2a1e', sand: '#a08f68', rock: '#6a7480', plant: ['#4f8a46', '#7aa84e', '#356a4a'], bulb: '#ffe9b8' },
  { id: 'fluss', name: 'Flusssaal', side: -1, bay: 1, species: ['chub', 'dace', 'nase', 'barbel', 'asp', 'vimba', 'loach', 'grayling'], water: '#3a938e', deep: '#16494c', wall: '#8a7350', trim: '#43301f', sand: '#9c9684', rock: '#84837a', plant: ['#5a9450', '#8cc060', '#39705a'], bulb: '#ffe2a0' },
  { id: 'nebelmoor', name: 'Nachthaus', side: 1, bay: 1, species: ['eel', 'burbot', 'wels', 'tench'], water: '#1f4a52', deep: '#0a1c26', wall: '#2c3548', trim: '#1c1a22', sand: '#4a4434', rock: '#3f4440', plant: ['#3f6a4a', '#58806a', '#2c4a44'], bulb: '#8fd0ff', dark: 1 },
  { id: 'nordsee', name: 'Nordseesaal', side: -1, bay: 2, species: ['cod', 'herring', 'mackerel', 'whiting', 'plaice', 'seabass', 'saithe', 'sturgeon'], water: '#2a6c86', deep: '#0e2f46', wall: '#a8482e', trim: '#3a241a', sand: '#b8a67c', rock: '#5f6668', plant: ['#7a5a2a', '#9a7434', '#5c4426'], bulb: '#ffdca0', sea: 1 },
  { id: 'bergsee', name: 'Bergsaal', side: 1, bay: 2, species: ['brooktrout', 'char', 'browntrout', 'rainbowtrout'], water: '#55b4cc', deep: '#1d5f86', wall: '#8b98a6', trim: '#4a3a2c', sand: '#b6bab6', rock: '#98a2aa', plant: ['#5d9a72', '#86bf8c', '#437a62'], bulb: '#fff2d8' },
  { id: 'ostsee', name: 'Ostseesaal', side: -1, bay: 3, species: ['garfish', 'flounder', 'turbot', 'seatrout', 'salmon'], water: '#4aa79e', deep: '#1a5a64', wall: '#4f8a8a', trim: '#4a3626', sand: '#d4c8a4', rock: '#dfe3dc', plant: ['#4f8f4a', '#76b45a', '#356f48'], bulb: '#ffeec0', sea: 1 },
  { id: 'schatz', name: 'Schatzkammer', side: 1, bay: 3, species: [], water: '#4a4f9e', deep: '#1b1a4a', wall: '#54387a', trim: '#3a2410', sand: '#c8a860', rock: '#6a5a9a', plant: ['#8a6ad0', '#c08ae0', '#5a8ad0'], bulb: '#ffd87a', rare: 1 }
];
export const hallOf = id => HALLS.find(h => h.species.includes(id));
export const hallById = id => HALLS.find(h => h.id === id);
export const hallHave = (save, h) => h.species.filter(id => (save.counts || {})[id]).length;
export const speciesHave = save => FISH.filter(f => (save.counts || {})[f.id]).length;
export const rareList = save => { const L = []; for (const id in save.variants || {}) for (const k of KINDS) if (save.variants[id][k] && FISH_BY_ID[id]) L.push([id, k]); return L; };
/* Schwarmfische kommen zu mehreren, sobald man genug davon gefangen hat */
const SHOAL = { stickleback: 6, bleak: 6, smelt: 6, herring: 6, mackerel: 4, roach: 4, rudd: 3, dace: 4, gudgeon: 3, whitefish: 3, whiting: 3, silverbream: 3, perch: 3, grayling: 2, vimba: 2 };
export const shoalOf = (save, id) => Math.min(SHOAL[id] || 1, 1 + Math.floor(((save.counts || {})[id] || 0) / 2));
export const BOTTOM = new Set(['gudgeon', 'loach', 'burbot', 'eel', 'wels', 'ruffe', 'barbel', 'sturgeon', 'flounder', 'plaice', 'turbot', 'tench', 'cod', 'stickleback']), TOP = new Set(['bleak', 'garfish', 'rudd', 'mackerel', 'asp', 'chub', 'herring']);
export const recLen = (save, id) => (save.records || {})[id]?.len || FISH_BY_ID[id].len[0];
/* Besatz als Liste für die Becken */
export function stockOf(save, h) {
  if (h.rare) return rareList(save).slice(-26).map(([id, v]) => ({ id, v, len: Math.min(95, recLen(save, id)) }));
  return h.species.filter(id => (save.counts || {})[id]).flatMap(id => Array.from({ length: shoalOf(save, id) }, (_, i) => ({ id, len: recLen(save, id) * (i ? 0.78 + (i * 37 % 17) / 100 : 1), lead: i === 0, n: i })));
}
export const LEGEND_TINT = { waldteich: [0.72, 1.02, 0.62], see: [1.05, 1.0, 0.72], fluss: [0.82, 0.92, 1.1], nebelmoor: [0.5, 0.52, 0.72], nordsee: [0.85, 0.95, 1.05], bergsee: [1.7, 1.75, 1.95], ostsee: [1.35, 1.38, 1.42] };
export const legendStock = save => LEGENDS.filter(l => (save.legends || {})[l.map]).map(l => ({ id: l.id, map: l.map, name: (save.legends[l.map].name || l.name), len: save.legends[l.map].len || l.len, tint: LEGEND_TINT[l.map] }));
