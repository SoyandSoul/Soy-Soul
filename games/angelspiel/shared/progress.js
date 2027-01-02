// Angelspiel – Fortschritt: Sterne je Art, Tagesaufträge, legendäre Fische. Reine Logik.
import { FISH, FISH_BY_ID, BAITS, PHASES, speciesWeights } from './fishdata.js';
import { CRABS } from './crabs.js';
import { GEAR } from './gear.js';

/* ---------------- Sterne ----------------
   1 Stern: Art gefangen, 2 Sterne: großes Tier, 3 Sterne: kapitales Tier. Legenden zählen 3 Sterne. */
export const BIG = 0.45, HUGE = 0.8;
export const tierOf = size => size >= HUGE ? 2 : size >= BIG ? 1 : 0;
export const starsOf = (save, id) => save.counts && save.counts[id] ? 1 + (save.medals?.[id] ?? 0) : 0;
export const bigLen = f => Math.ceil(f.len[0] + (f.len[1] - f.len[0]) * BIG), hugeLen = f => Math.ceil(f.len[0] + (f.len[1] - f.len[0]) * HUGE);
export const totalStars = save => [...FISH, ...CRABS].reduce((s, f) => s + starsOf(save, f.id), 0) + legendsCaught(save) * 3;
export const mapStars = (save, m) => (m.species || []).reduce((s, id) => s + starsOf(save, id), 0);

/* ---------------- Legenden ----------------
   when: Bedingungen; der Fisch kommt dann mit etwa einem Drittel Wahrscheinlichkeit */
export const LEGENDS = [
  { map: 'waldteich', id: 'carp', name: 'Moosrücken', len: 104, weight: 21400, reward: 400, when: { phase: ['dawn'], bait: ['corn', 'dough', 'boilie'], deep: 3 },
    story: 'Auf seinem Rücken wächst Moos, so alt ist er. Die Leute im Dorf sagen, er war schon da, bevor der Steg gebaut wurde.', hints: ['Ein uralter Karpfen, der nur früh am Morgen frisst.', 'Er mag es süß: Mais, Teig oder Boilie.', 'Er bleibt in der tiefen Mitte. Wirf weit hinaus, solange die Uhr noch vor 7:30 steht.'] },
  { map: 'see', id: 'pike', name: 'Graf Hecht', len: 134, weight: 21800, reward: 600, when: { phase: ['dusk'], bait: ['lure', 'deadbait', 'spinner'], reeds: true },
    story: 'Er duldet keinen anderen Hecht in seinem Schilf. Enten machen einen Bogen um ihn.', hints: ['Ein Räuber mit schlechter Laune, der am Abend jagt.', 'Kunstköder oder Köderfisch, alles andere beachtet er nicht.', 'Er lauert direkt am Schilf. Dein Köder muss nah daran liegen.'] },
  { map: 'fluss', id: 'barbel', name: 'Der Eiserne', len: 98, weight: 10900, reward: 700, when: { phase: ['dusk', 'dawn'], bait: ['worm', 'maggot', 'boilie'], weather: ['cloud', 'rain', 'wind'] },
    story: 'Eine Barbe wie aus Metall. Drei Ruten hat sie schon zerbrochen, sagen die Fischer.', hints: ['Eine Barbe, die gutes Wetter nicht leiden kann.', 'Morgens oder abends, wenn Wolken, Regen oder Wind da sind.', 'Wurm, Made oder Boilie, mitten in die Strömung.'] },
  { map: 'nebelmoor', id: 'eel', name: 'Nachtschatten', len: 131, weight: 6200, reward: 900, when: { hours: [23, 4], bait: ['worm', 'deadbait'] },
    story: 'So lang wie ein Kind groß ist und schwarz wie das Wasser. Wer ihn sieht, hört kurz auf zu atmen.', hints: ['Ein Aal, der erst kommt, wenn du eigentlich längst schlafen solltest.', 'Zwischen elf Uhr nachts und vier Uhr früh.', 'Wurm oder Köderfisch. Und genug Mut.'] },
  { map: 'nordsee', id: 'sturgeon', name: 'Störtebeker', len: 318, weight: 172000, reward: 1500, when: { phase: ['dusk', 'night'], bait: ['lugworm', 'worm'], deep: 4 },
    story: 'Benannt nach dem Piraten. Er zieht seit vielen Jahrzehnten die Küste entlang und trägt noch einen alten Haken im Maul.', hints: ['Der größte Fisch der Küste. Er kommt, wenn die Badegäste weg sind.', 'Wattwurm oder Wurm, am Abend oder in der Nacht.', 'Nur im Tiefen, also von den Buhnen aus. Ohne sehr starke Schnur brauchst du es nicht zu versuchen.'] },
  { map: 'bergsee', id: 'char', name: 'Firngeist', len: 76, weight: 5100, reward: 2000, when: { phase: ['dawn'], bait: ['spinner', 'maggot'], deep: 4, weather: ['sun', 'fog'] },
    story: 'Fast weiß und beinahe durchsichtig. Er lebt so tief, dass ihn kaum jemand je gesehen hat.', hints: ['Ein heller Saibling, der zum Sonnenaufgang aufsteigt.', 'Klarer Himmel oder Nebel, Spinner oder Made.', 'Ganz weit draußen, wo der See am tiefsten ist.'] },
  { map: 'ostsee', id: 'seatrout', name: 'Die Kreidekönigin', len: 118, weight: 17200, reward: 2400, when: { phase: ['dawn', 'dusk'], bait: ['spinner', 'lure'], weather: ['wind', 'cloud', 'rain'], shallow: 3 },
    story: 'Eine Meerforelle, so hell wie die Felsen. Tausend Würfe reichen für sie nicht, sagt man auf der Seebrücke.', hints: ['Eine silberne Wanderin, die unter den Kreidefelsen jagt.', 'Sie mag es ungemütlich: Wind, Wolken oder Regen, morgens oder abends.', 'Spinner oder Gummifisch, aber nicht ins Tiefe. Sie zieht dicht am Ufer entlang.'] }
];
export const MAX_STARS = (FISH.length + CRABS.length) * 3 + LEGENDS.length * 3;
export const legendsCaught = save => LEGENDS.filter(l => (save.legends || {})[l.map]).length;
export const legendOf = map => LEGENDS.find(l => l.map === map);
export function legendReady(l, ctx, time) {
  const w = l.when, sky = { thunder: 'rain', storm: 'wind', snow: 'cloud' }[ctx.weather] || ctx.weather; if (w.phase && !w.phase.includes(ctx.phase)) return false; if (w.bait && !w.bait.includes(ctx.bait)) return false; if (w.weather && !w.weather.includes(sky)) return false;
  if (w.deep && ctx.depth < w.deep) return false; if (w.shallow && ctx.depth > w.shallow) return false; if (w.reeds && !ctx.nearReeds) return false; if (w.hours && !(time >= w.hours[0] || time < w.hours[1])) return false; return true;
}
export const legendFish = l => ({ id: l.id, len: l.len, weight: l.weight, size: 1, power: Math.min(1.7, FISH_BY_ID[l.id].fight * 1.25), legend: l.map, ...(l.gen ? { gen: l.gen } : {}) });
/* Nach der Eröffnungsfeier kehren die Legenden als Nachfahren zurück, jede Generation etwas länger und wertvoller, höchstens eine je Spieltag und Karte */
const ROM = ['', '', 'II.', 'III.', 'IV.', 'V.', 'VI.', 'VII.', 'VIII.', 'IX.', 'X.'];
export const heirGen = (save, l) => ((save.heirs || {})[l.map] | 0) + 2;
export function heirOf(save, l) { const g = heirGen(save, l), k = 1 + 0.015 * Math.min(6, g - 1); return { ...l, name: `${l.name} ${ROM[g] || g + '.'}`, gen: g, len: Math.round(l.len * k), weight: Math.round(l.weight * k ** 3), reward: Math.round(l.reward * (1 + 0.15 * Math.min(10, g - 1)) / 10) * 10, story: `Aus der ${g}. Generation. Größer als alle davor, und genauso stur.` }; }
/* Welche Legende könnte heute anbeißen? null, wenn keine */
export function legendNow(save, map, day) { const l = legendOf(map); if (!l) return null; if (!(save.legends || {})[map]) return l; return save.finale && (save.heirDay || {})[map] !== day ? heirOf(save, l) : null; }
/* Hinweise: durch Sterne auf der Karte (4, 9, 15) oder als Tagesbonus */
export function hintCount(save, m) { const s = mapStars(save, m); return Math.min(3, Math.max((save.hints || {})[m.id] | 0, s >= 15 ? 3 : s >= 9 ? 2 : s >= 4 ? 1 : 0)); }
export function giveHint(save, maps, stars, here) {
  const open = maps.filter(m => legendOf(m.id) && !(save.legends || {})[m.id] && (m.stars || 0) <= stars && hintCount(save, m) < 3).sort((a, b) => (b.id === here) - (a.id === here)); if (!open.length) return null;
  const m = open[0], n = hintCount(save, m) + 1; (save.hints = save.hints || {})[m.id] = n; return { map: m, text: legendOf(m.id).hints[n - 1] };
}

/* ---------------- Tagesaufträge ---------------- */
const NAMES_AT = { dawn: 'am Morgen', day: 'am Tag', dusk: 'am Abend', night: 'in der Nacht' };
const pick = (a, r) => a[Math.floor(r() * a.length)];
export function catchable(save, m, stars, season) { // Arten, die mit kaufbaren Ködern hier wirklich beißen
  const out = {}; for (const b of BAITS) { if ((GEAR.bait[b.id]?.stars || 0) > stars && !(save.baits[b.id] > 0)) continue;
    for (const phase of ['dawn', 'day', 'dusk']) for (const [f, w] of speciesWeights({ species: m.species, waterType: m.waterType, bait: b.id, phase, season, weather: 'sun', depth: 3, current: m.waterType === 'river', nearReeds: false })) out[f.id] = Math.max(out[f.id] || 0, w); } return out;
}
export function rollTasks(save, m, { stars = 0, season = 'summer', rnd = Math.random, extra = false } = {}) {
  const w = catchable(save, m, stars, season), ids = Object.keys(w).sort((a, b) => w[b] - w[a]), common = ids.slice(0, 5), mid = ids.slice(3, 10), scale = 1 + stars / 14, coins = k => Math.max(15, Math.round(k * scale / 5) * 5), fresh = ids.filter(i => !save.counts[i] && w[i] > 2.2);
  const nm = i => FISH_BY_ID[i].name, T = [];
  const kinds = {
    species: () => { const id = pick(common.length ? common : ids, r), n = w[id] > 14 ? 3 : 2; return { k: 'species', id, need: n, text: `Fang ${n}-mal ${nm(id)}`, coins: coins(28) }; },
    fresh: () => fresh.length ? (id => ({ k: 'species', id, need: 1, text: `Fang zum ersten Mal: ${nm(id)}`, coins: coins(45) }))(pick(fresh.slice(0, 4), r)) : null,
    big: () => { const id = pick(common.length ? common : ids, r), f = FISH_BY_ID[id], l = Math.round(f.len[0] + (f.len[1] - f.len[0]) * (0.3 + r() * 0.15)); return { k: 'big', id, len: l, need: 1, text: `${nm(id)} ab ${l} cm`, coins: coins(40) }; },
    phase: () => { const p = pick(['dawn', 'dusk'], r); return { k: 'phase', phase: p, need: 3, text: `3 Fische ${NAMES_AT[p]} (${p === 'dawn' ? 'bis 7:30' : 'ab 17:30'})`, coins: coins(30) }; },
    kinds: () => ({ k: 'kinds', need: Math.min(4, Math.max(2, common.length)), seen: [], text: `${Math.min(4, Math.max(2, common.length))} verschiedene Arten`, coins: coins(35) }),
    perfect: () => ({ k: 'perfect', need: 2, text: '2-mal perfekt anschlagen', coins: coins(35) }),
    streak: () => ({ k: 'streak', need: 4, text: '4 Fische hintereinander, ohne einen zu verlieren', coins: coins(40) }),
    kilo: () => { const kg = Math.max(1, Math.round(1 + stars / 6)); return { k: 'kilo', need: kg, text: `Zusammen ${kg} kg Fisch fangen`, coins: coins(35) }; },
    night: () => ({ k: 'phase', phase: 'night', need: 2, text: '2 Fische in der Nacht', coins: coins(75) }),
    rare: () => { const id = pick(mid.length ? mid : ids, r); return { k: 'species', id, need: 1, text: `Fang: ${nm(id)}`, coins: coins(50) }; }
  }; const r = rnd;
  const pools = [['species', 'kinds', 'phase'], ['big', 'perfect', 'streak', 'kilo'], ['fresh', 'rare', stars >= 6 ? 'night' : 'rare']]; if (extra) pools.push(['night', 'rare', 'big']);
  for (const [i, p] of pools.entries()) { let t = null; for (let q = 0; q < 12 && !t; q++) { t = kinds[pick(p, r)](); if (t && T.some(o => o.text === t.text || (o.id && o.id === t.id))) t = null; } t = t || kinds.kinds(); t.have = 0; if (i === 3) t.coins *= 2; T.push(t); }
  return T;
}
/* Fang oder Ereignis verbuchen. Rückgabe: Liste fertig gewordener Aufträge */
export function feedTasks(tasks, ev) {
  const done = [];
  for (const t of tasks || []) { if (t.have >= t.need) continue; const c = ev.fish; let n = 0;
    if (ev.perfect && t.k === 'perfect') n = 1;
    if (t.k === 'streak' && ev.streak != null) t.have = Math.min(t.need, ev.streak);
    if (c) { if (t.k === 'species' && c.id === t.id) n = 1; if (t.k === 'big' && c.id === t.id && c.len >= t.len) n = 1; if (t.k === 'phase' && ev.phase === t.phase) n = 1; if (t.k === 'kinds' && !t.seen.includes(c.id)) { t.seen.push(c.id); n = 1; } if (t.k === 'kilo') n = Math.round(c.weight / 10) / 100; }
    t.have = Math.min(t.need, Math.round((t.have + n) * 100) / 100); if (t.have >= t.need) done.push(t); }
  return done;
}
export const taskCount = t => t.k === 'kilo' ? `${t.have.toLocaleString('de-DE', { maximumFractionDigits: 1 })} / ${t.need} kg` : `${t.have} / ${t.need}`;
export { PHASES };
