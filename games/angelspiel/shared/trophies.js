// Angelspiel – Trophäen: Ziele für lange Zeit. Belohnungen sind Münzen, Hüte, Rutenfarben und Sachen fürs Camp. Reine Logik, ohne DOM.
import { FISH, FISH_BY_ID } from './fishdata.js';
import { CRABS, crabsHave } from './crabs.js';
import { KINDS, VARIANTS, variantCount } from './variants.js';
import { LEGENDS, legendsCaught } from './progress.js';

export const HATS = { frog: 'Froschmütze', pirate: 'Dreispitz', viking: 'Wikingerhelm', star: 'Sternenhut', fish: 'Fischhut', crown: 'Anglerkrone' };
/* pole = Rute, band = Ringe darauf, grip = Griff, reel = Rolle, glow = leuchtet */
export const SKINS = {
  gold: { name: 'Goldrute', pole: '#e0a020', band: '#fff0a0', grip: '#7a4a12', reel: '#ffd34a' },
  albino: { name: 'Perlenrute', pole: '#f3e6dc', band: '#e39aa4', grip: '#c98a90', reel: '#ffffff' },
  mond: { name: 'Mondrute', pole: '#4a8ae0', band: '#b6f6ff', grip: '#23307e', reel: '#7fe3ff', glow: '#3a7ad8' },
  koi: { name: 'Koirute', pole: '#f6efe4', band: '#ec5e1a', grip: '#1b1f28', reel: '#ec5e1a' },
  sturm: { name: 'Sturmrute', pole: '#3c3e60', band: '#ffe45a', grip: '#14101f', reel: '#ffe45a', glow: '#4a4420' },
  rubin: { name: 'Rubinrute', pole: '#b8203a', band: '#ffb0b8', grip: '#4a0f1c', reel: '#e84a5e' },
  regen: { name: 'Regenbogenrute', pole: '#e8483a', bands: ['#f08a2e', '#ffd34a', '#5cb84a', '#3f8fe0', '#8a5ad0'], band: '#ffd34a', grip: '#5a3a8a', reel: '#ffffff' }
};
export const DECO = { karpfenfahne: 'Karpfenfahne', pokalregal: 'Pokalregal', goldfisch: 'Goldene Fischstatue' };

const caught = s => Object.values(s.counts || {}).reduce((a, b) => a + b, 0), kinds = s => FISH.filter(f => (s.counts || {})[f.id]).length, big = s => FISH.filter(f => (s.counts || {})[f.id] && (s.medals || {})[f.id] === 2).length, st = k => s => (s.stats || {})[k] | 0;
const heavy = s => Math.max(0, ...Object.values(s.records || {}).map(r => r.weight || 0)) / 1000;
/* need = Ziel, have = Fortschritt, reward: { coins } | { hat } | { skin } | { deco }; secret: Bedingung bleibt bis dahin verborgen */
export const TROPHIES = [
  { id: 'c10', name: 'Frisch am Haken', text: '10 Fische fangen', need: 10, have: caught, reward: { coins: 60 }, tier: 0 },
  { id: 'c100', name: 'Stammgast', text: '100 Fische fangen', need: 100, have: caught, reward: { hat: 'frog' }, tier: 1 },
  { id: 'c500', name: 'Alter Hase', text: '500 Fische fangen', need: 500, have: caught, reward: { skin: 'rubin' }, tier: 2 },
  { id: 'c2000', name: 'Eine Legende am Wasser', text: '2.000 Fische fangen', need: 2000, have: caught, reward: { coins: 5000 }, tier: 2 },
  { id: 'k15', name: 'Artenkenner', text: '15 verschiedene Arten fangen', need: 15, have: kinds, reward: { deco: 'karpfenfahne' }, tier: 0 },
  { id: 'k30', name: 'Wandelndes Fischbuch', text: '30 verschiedene Arten fangen', need: 30, have: kinds, reward: { hat: 'fish' }, tier: 1 },
  { id: 'krebs', name: 'Scherenparade', text: 'Alle fünf Krebstiere aus den Körben holen', need: CRABS.length, have: crabsHave, reward: { coins: 1500 }, tier: 1 },
  { id: 'netz', name: 'Kutterkapitän', text: '40-mal ein Netz einholen', need: 40, have: st('nets'), reward: { coins: 4000 }, tier: 2 },
  { id: 'kall', name: 'Alle beisammen', text: 'Jede Art mindestens einmal fangen', need: (s, all) => all, have: kinds, reward: { deco: 'goldfisch' }, tier: 2 },
  { id: 'b5', name: 'Fünf Prachtkerle', text: 'Bei 5 Arten drei Sterne holen', need: 5, have: big, reward: { coins: 400 }, tier: 0 },
  { id: 'b20', name: 'Riesenjäger', text: 'Bei 20 Arten drei Sterne holen', need: 20, have: big, reward: { coins: 3000 }, tier: 2 },
  { id: 'w10', name: 'Schwer zu tragen', text: 'Einen Fisch ab 10 kg fangen', need: 10, have: s => Math.floor(heavy(s) * 10) / 10, reward: { coins: 300 }, tier: 1 },
  { id: 'hit', name: 'Auf Draht', text: '25-mal perfekt anschlagen', need: 25, have: st('strike'), reward: { coins: 250 }, tier: 0 },
  { id: 'clean', name: 'Makellos', text: '15 Drills ohne einen einzigen Fehler', need: 15, have: st('perfect'), reward: { hat: 'pirate' }, tier: 1 },
  { id: 'row', name: 'Glückssträhne', text: '12 Fische hintereinander, ohne einen zu verlieren', need: 12, have: st('streak'), reward: { coins: 400 }, tier: 1 },
  { id: 'jobs', name: 'Verlass auf dich', text: '30 Aufträge erledigen', need: 30, have: st('tasks'), reward: { deco: 'pokalregal' }, tier: 1 },
  { id: 'night', name: 'Nachteule', text: '25 Fische in der Nacht fangen', need: 25, have: st('night'), reward: { hat: 'star' }, tier: 1 },
  { id: 'storm', name: 'Sturmerprobt', text: '10 Fische bei Gewitter oder Sturm fangen', need: 10, have: st('storm'), reward: { hat: 'viking' }, tier: 1 },
  { id: 'l3', name: 'Legendenjäger', text: '3 Legenden fangen', need: 3, have: legendsCaught, reward: { coins: 1000 }, tier: 1 },
  { id: 'lall', name: 'König der Angler', text: 'Alle Legenden fangen', need: LEGENDS.length, have: legendsCaught, reward: { hat: 'crown' }, tier: 2 },
  { id: 'v1', name: 'Was schimmert da?', text: 'Eine seltene Variante fangen', need: 1, have: s => KINDS.some(k => variantCount(s, k)) ? 1 : 0, reward: { coins: 200 }, tier: 0 },
  ...['albino', 'koi', 'mond', 'sturm', 'gold'].map(k => ({ id: 'v_' + k, name: { albino: 'Weiß wie Schnee', koi: 'Bunte Truppe', mond: 'Mondsüchtig', sturm: 'Unter Strom', gold: 'Goldrausch' }[k], text: `3 Arten als ${VARIANTS[k].name} fangen`, need: 3, have: s => variantCount(s, k), reward: { skin: k }, tier: k === 'gold' ? 2 : 1 })),
  { id: 'v5', name: 'Alle Farben', text: 'Jede der fünf Varianten einmal fangen', need: 5, have: s => KINDS.filter(k => variantCount(s, k)).length, reward: { skin: 'regen' }, tier: 2 },
  { id: 'pond', name: 'Teichbesitzer', text: 'Einen eigenen Teich am Zelt anlegen', need: 1, have: s => s.pond?.lv ? 1 : 0, reward: { coins: 150 }, tier: 0 },
  { id: 'wish10', name: 'Publikumsliebling', text: '10 Wünsche der Teichbesucher erfüllen', need: 10, have: s => s.pond?.hearts | 0, reward: { coins: 1000 }, tier: 1 },
  { id: 'pondv', name: 'Schimmernder Teich', text: '3 seltene Varianten gleichzeitig im Teich', need: 3, have: s => (s.pond?.fish || []).filter(f => f.v).length, reward: { coins: 1200 }, tier: 1 },
  { id: 'pond4', name: 'Prachtstück', text: 'Den Teich ganz ausbauen', need: 4, have: s => s.pond?.lv | 0, reward: { coins: 3000 }, tier: 2 },
  { id: 'x_mid', secret: true, name: 'Geisterstunde', text: 'Zwischen Mitternacht und ein Uhr einen Fisch fangen', need: 1, have: st('ghost'), reward: { coins: 300 }, tier: 1 },
  { id: 'x_star', secret: true, name: 'Wünsch dir was', text: 'In einer Sternschnuppennacht einen Fisch fangen', need: 1, have: st('wish'), reward: { coins: 300 }, tier: 1 },
  { id: 'x_shoal', secret: true, name: 'Mittendrin', text: '3 Fische aus einem springenden Schwarm fangen', need: 3, have: st('shoal'), reward: { coins: 350 }, tier: 1 },
  { id: 'x_ice', secret: true, name: 'Eiskalt', text: '5 Fische durchs Eisloch fangen', need: 5, have: st('ice'), reward: { coins: 300 }, tier: 1 },
  { id: 'x_snap', secret: true, name: 'Es war so ein Riese!', text: '5-mal ist dir die Schnur gerissen', need: 5, have: st('snap'), reward: { coins: 200 }, tier: 0 },
  { id: 'x_tiny', secret: true, name: 'Ist das der Köder?', text: 'Einen Fisch unter 7 cm fangen', need: 1, have: st('tiny'), reward: { coins: 150 }, tier: 0 }
];
export const needOf = (t, save, all) => typeof t.need === 'function' ? t.need(save, all) : t.need;
export const rewardText = r => r.coins ? `${r.coins.toLocaleString('de-DE')} Münzen` : r.hat ? HATS[r.hat] : r.skin ? SKINS[r.skin].name : DECO[r.deco];
export function initTrophies(save) {
  save.stats = save.stats && typeof save.stats === 'object' ? save.stats : {}; save.variants = save.variants && typeof save.variants === 'object' ? save.variants : {}; save.troph = save.troph && typeof save.troph === 'object' ? save.troph : {};
  save.stats.streak = Math.max(save.stats.streak | 0, save.streak | 0); save.decoOff = Array.isArray(save.decoOff) ? save.decoOff : []; if (save.skin && !SKINS[save.skin]) save.skin = null; return save;
}
/* Neu erreichte Trophäen verbuchen, Münzen gleich gutschreiben. all = Zahl der Arten, die es auf den Karten gibt */
export function checkTrophies(save, all) { const n = []; for (const t of TROPHIES) if (!save.troph[t.id] && t.have(save) >= needOf(t, save, all)) { save.troph[t.id] = 1; if (t.reward.coins) save.money = (save.money | 0) + t.reward.coins; n.push(t); } return n; }
const won = (save, k) => TROPHIES.filter(t => save.troph[t.id] && t.reward[k]).map(t => t.reward[k]);
export const hatsOf = save => won(save, 'hat'), skinsOf = save => won(save, 'skin'), decoOf = save => won(save, 'deco');
