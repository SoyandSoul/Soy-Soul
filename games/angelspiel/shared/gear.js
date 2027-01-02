// Angelspiel – Ausrüstung: Rute, Rolle, Schnur, Werkzeuge, Camp. Reine Daten und Logik, ohne DOM.
import { BOATS } from './boatlist.js';
import { BAITS, RODS } from './fishdata.js';
const num = (v, d) => Number.isFinite(+v) ? +v : d;

// stars: ab so vielen Sternen im Laden
export const GEAR = {
  rod: [
    { id: 'bamboo', name: 'Bambusrute', price: 0, stars: 0, range: 9, bar: 1.0, desc: 'Leicht und ehrlich. Für den Anfang genau richtig.' },
    { id: 'tele', name: 'Teleskoprute', price: 140, stars: 3, range: 14, bar: 1.35, desc: 'Wirft weiter, der Balken im Drill wird größer.' },
    { id: 'ice', name: 'Eisangel', price: 260, stars: 5, range: 3, bar: 1.3, ice: true, desc: 'Kurz und handlich. Unter dem Eis der größte Balken.' },
    { id: 'feeder', name: 'Feederrute', price: 520, stars: 12, range: 20, bar: 1.6, desc: 'Weiter Wurf, ruhig in der Strömung.' },
    { id: 'spin', name: 'Spinnrute', price: 950, stars: 20, range: 18, bar: 1.9, lure: true, desc: 'Mit Gummifisch und Spinner beißen Räuber öfter.' },
    { id: 'carp', name: 'Karpfenrute', price: 2200, stars: 32, range: 23, bar: 2.3, desc: 'Bändigt auch kapitale Fische.' },
    { id: 'surf', name: 'Brandungsrute', price: 3600, stars: 45, range: 30, bar: 2.5, desc: 'Weiter wirft keine. Gemacht für die Küste.' }
  ],
  reel: [
    { id: 'r1', name: 'Alte Rolle', price: 0, stars: 0, reel: 1, desc: 'Quietscht, aber dreht sich.' },
    { id: 'r2', name: 'Kugellager-Rolle', price: 180, stars: 4, reel: 1.18, desc: 'Der Fisch ist schneller am Ufer.' },
    { id: 'r3', name: 'Salzwasser-Rolle', price: 780, stars: 18, reel: 1.36, desc: 'Schnell und unempfindlich.' },
    { id: 'r4', name: 'Meisterrolle', price: 2600, stars: 38, reel: 1.6, desc: 'Läuft wie Butter.' }
  ],
  line: [
    { id: 'l1', name: 'Dünne Schnur', price: 0, stars: 0, kg: 2.5, desc: 'Reicht für kleine Fische.' },
    { id: 'l2', name: 'Kräftige Schnur', price: 110, stars: 3, kg: 6, desc: 'Für Schleie, Barbe und die ersten Hechte.' },
    { id: 'l3', name: 'Geflochtene Schnur', price: 480, stars: 12, kg: 15, desc: 'Für Karpfen, Zander und große Hechte.' },
    { id: 'l4', name: 'Hochsee-Schnur', price: 1500, stars: 28, kg: 40, desc: 'Hält Köhler und Lachse.' },
    { id: 'l5', name: 'Stahlgeflecht', price: 4200, stars: 48, kg: 140, desc: 'Für Wels, Stör und alles, was sonst alles zerreißt.' }
  ],
  tool: [
    { id: 'net', name: 'Kescher', price: 160, stars: 2, desc: 'Der Drill ist früher gewonnen: Bei 85 Prozent holst du den Fisch mit dem Netz.' },
    { id: 'lamp', name: 'Stirnlampe', price: 190, stars: 4, desc: 'Macht dir nachts Licht. Dein Mut sinkt nur noch halb so schnell.' },
    { id: 'thermos', name: 'Thermoskanne', price: 240, stars: 7, desc: 'Heißer Tee gegen die Angst: gibt dir einmal pro Nacht neuen Mut.' },
    { id: 'waders', name: 'Wathose', price: 360, stars: 9, desc: 'Im Wasser stehst du leiser. Fische in der Nähe fliehen nicht mehr.' },
    { id: 'finder', name: 'Fischfinder', price: 720, stars: 15, desc: 'Zeigt dir, welche Fische hier gerade auf deinen Köder beißen.' }
  ],
  camp: [
    { id: 'bed', name: 'Feldbett', price: 220, stars: 3, obj: 'feldbett', desc: 'Ausgeschlafen angeln: Bis 9 Uhr beißen die Fische ein Viertel schneller.' },
    { id: 'lights', name: 'Lichterkette', price: 320, stars: 8, obj: 'lichterkette', desc: 'Rund ums Zelt ist es nachts hell. Dort kommt dein Mut doppelt so schnell zurück.' },
    { id: 'smoker', name: 'Räucherofen', price: 320, stars: 5, obj: 'raeucherofen', desc: 'Häng bis zu sechs Fische in den Rauch. Sie verderben nicht mehr und bringen 60 Prozent mehr.' },
    { id: 'board', name: 'Auftragstafel', price: 900, stars: 22, obj: 'auftragstafel', desc: 'Jeden Morgen gibt es einen vierten Auftrag mit doppelter Belohnung.' }
  ],
  cooler: [
    { cap: 12, price: 0, name: 'Kleine Kühlbox' }, { cap: 20, price: 100, name: 'Mittlere Kühlbox' }, { cap: 35, price: 450, name: 'Große Kühlbox' }, { cap: 60, price: 1500, name: 'Kühltruhe' }
  ],
  bait: {
    bread: { pack: 0, price: 0, stars: 0 }, corn: { pack: 20, price: 15, stars: 0 }, maggot: { pack: 20, price: 18, stars: 0 }, worm: { pack: 20, price: 25, stars: 2 }, dough: { pack: 20, price: 30, stars: 5 },
    lure: { pack: 15, price: 60, stars: 8 }, spinner: { pack: 15, price: 80, stars: 12 }, deadbait: { pack: 10, price: 80, stars: 15 }, boilie: { pack: 10, price: 70, stars: 18 }, lugworm: { pack: 20, price: 55, stars: 20 }, feather: { pack: 15, price: 65, stars: 20 }
  }
};
GEAR.boat = BOATS;
export const KINDS = { rod: 'Rute', reel: 'Rolle', line: 'Schnur', tool: 'Werkzeug', camp: 'Camp', boat: 'Boot' };
const START = { rod: 'bamboo', reel: 'r1', line: 'l1' };
export const item = (kind, id) => (GEAR[kind] || []).find(x => x.id === id) || null;

/* Spielstand ergänzen. Alte Spielstände behalten Ruten, Kühlbox und Geld */
export function initGear(save) {
  const old = !save.own; save.own = save.own && typeof save.own === 'object' ? save.own : {};
  for (const k of Object.keys(KINDS)) if (!Array.isArray(save.own[k])) save.own[k] = START[k] ? [START[k]] : [];
  if (old && Array.isArray(save.rodsOwned)) for (const r of save.rodsOwned) if (item('rod', r) && !save.own.rod.includes(r)) save.own.rod.push(r);
  if (old) { const best = Math.max(0, ...save.own.rod.map(r => item('rod', r).bar)); if (best >= 1.35) { save.own.line.push('l2'); save.line = 'l2'; } if (best >= 1.9) { save.own.line.push('l3'); save.line = 'l3'; } }
  for (const k of ['rod', 'reel', 'line']) if (!save.own[k].includes(save[k])) save[k] = START[k];
  return save;
}
export const has = (save, id) => !!save.own && (save.own.tool.includes(id) || save.own.camp.includes(id));
export const owned = (save, kind, id) => kind === 'cooler' ? (save.coolerLevel | 0) >= id : (save.own[kind] || []).includes(id);

/* Alles zusammengesteckt: das bekommt der Drill */
export function rig(save, iced = false) {
  const r = item('rod', save.rod) || GEAR.rod[0], l = item('line', save.line) || GEAR.line[0], q = item('reel', save.reel) || GEAR.reel[0], b = RODS.find(x => x.id === r.id) || {};
  return { ...b, id: r.id, name: r.name, range: r.range, strength: iced && r.ice ? 2.3 : r.bar, reel: q.reel, lineKg: l.kg, lineName: l.name, lure: !!r.lure, net: has(save, 'net') };
}
export function priceOfGear(kind, id, save) {
  if (kind === 'cooler') return GEAR.cooler[(save.coolerLevel | 0) + 1]?.price;
  if (kind === 'bait') return GEAR.bait[id]?.price; return item(kind, id)?.price;
}
export function buyGear(save, kind, id, stars = 999) {
  const it = kind === 'cooler' ? GEAR.cooler[(save.coolerLevel | 0) + 1] : kind === 'bait' ? GEAR.bait[id] : item(kind, id); if (!it) return { ok: false, msg: 'Das gibt es im Laden nicht.' };
  if (kind !== 'cooler' && kind !== 'bait' && owned(save, kind, id)) return { ok: false, msg: 'Das hast du schon.' };
  if ((it.stars || 0) > stars) return { ok: false, msg: `Dafür brauchst du ${it.stars} Sterne.` };
  if ((save.money | 0) < it.price) return { ok: false, msg: `Dir fehlen noch ${(it.price - (save.money | 0)).toLocaleString('de-DE')} Münzen.` };
  save.money = (save.money | 0) - it.price;
  if (kind === 'cooler') { save.coolerLevel = (save.coolerLevel | 0) + 1; return { ok: true, msg: `${it.name} mit ${it.cap} Plätzen!` }; }
  if (kind === 'bait') { save.baits[id] = Math.max(0, num(save.baits[id], 0)) + it.pack; return { ok: true, msg: `+${it.pack} ${BAITS.find(b => b.id === id).name}` }; }
  if (kind === 'boat') save.fuel = { ...(save.fuel || {}), ...(it.tank ? { [id]: it.tank } : {}) };
  save.own[kind].push(id); if (START[kind] || kind === 'boat') save[kind] = id; if (kind === 'rod' && !save.rodsOwned.includes(id)) save.rodsOwned.push(id);
  return { ok: true, msg: `${it.name} gekauft!`, item: it };
}
/* Testmodus: alles im Besitz, volle Vorräte */
export function unlockAll(save, force = false) {
  initGear(save); for (const k of Object.keys(KINDS)) save.own[k] = GEAR[k].map(x => x.id);
  if (!save.adminSet) { save.adminSet = 1; save.rod = 'carp'; save.reel = 'r3'; save.line = 'l5'; } save.rodsOwned = GEAR.rod.map(x => x.id); save.coolerLevel = GEAR.cooler.length - 1;
  if (force || !(save.money > 0)) save.money = Math.max(save.money || 0, 99999); for (const k in GEAR.bait) if (k !== 'bread' && (force || !(save.baits[k] > 0))) save.baits[k] = 99; return save;
}
