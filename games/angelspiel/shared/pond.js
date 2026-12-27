// Angelspiel – der eigene Teich am Zelt: Stufen, Fische, Besucherwünsche, Einnahmen. Reine Logik, ohne DOM und 3D (Bild: pondscene.js).
// save.pond = { lv, fish: [{ id, len, weight, v, t, name }], hearts, wish, paid, fed }
import { FISH_BY_ID } from './fishdata.js';
import { VARIANTS } from './variants.js';
import { catchable } from './progress.js';

export const POND = [ // Index = Stufe; hearts = so viele erfüllte Wünsche braucht der Ausbau
  null,
  { name: 'Kleiner Teich', cap: 4, R: 1.4, price: 400, hearts: 0, text: 'Ein Steinring mit klarem Wasser, Platz für 4 Fische.' },
  { name: 'Seerosenteich', cap: 7, R: 1.75, price: 1500, hearts: 2, text: 'Größer, mit Seerosen und Schilf. Platz für 7 Fische.' },
  { name: 'Laternenteich', cap: 10, R: 2.1, price: 4500, hearts: 5, text: 'Mit Steinlaterne, die nachts leuchtet. Platz für 10 Fische.' },
  { name: 'Prachtteich', cap: 14, R: 2.45, price: 12000, hearts: 9, text: 'Mit Springbrunnen. Platz für 14 Fische.' }
];
export const POND_STARS = 4;
export function initPond(save) {
  const p = save.pond = save.pond && typeof save.pond === 'object' ? save.pond : {}; p.lv = Math.max(0, Math.min(POND.length - 1, p.lv | 0)); p.hearts = p.hearts | 0;
  p.fish = (Array.isArray(p.fish) ? p.fish : []).filter(f => f && FISH_BY_ID[f.id]); return save;
}
export const pondCap = save => POND[save.pond.lv]?.cap || 0;
export const pondRoom = save => save.pond.lv > 0 && save.pond.fish.length < pondCap(save);
export function buildPond(save, stars) {
  const p = save.pond, n = POND[p.lv + 1]; if (!n) return { ok: false, msg: 'Schöner geht es nicht.' };
  if (!p.lv && stars < POND_STARS) return { ok: false, msg: `Dafür brauchst du ${POND_STARS} Sterne.` };
  if (p.hearts < n.hearts) return { ok: false, msg: `Erfülle erst ${n.hearts - p.hearts} ${n.hearts - p.hearts === 1 ? 'weiteren Wunsch' : 'weitere Wünsche'}.` };
  if ((save.money | 0) < n.price) return { ok: false, msg: `Dir fehlen noch ${(n.price - (save.money | 0)).toLocaleString('de-DE')} Münzen.` };
  save.money -= n.price; p.lv++; return { ok: true, msg: `${n.name} ist fertig!` };
}
/* Aus der Kühlbox in den Teich und zurück */
export function toPond(save, i) { const f = save.cooler[i]; if (!f || f.smoked || !pondRoom(save)) return null; save.cooler.splice(i, 1); const e = { id: f.id, len: f.len, weight: f.weight, t: f.t, water: f.water, ...(f.bonus ? { bonus: f.bonus } : {}), ...(f.v ? { v: f.v } : {}) }; save.pond.fish.push(e); return e; }
export function takeOut(save, i) { return save.pond.fish.splice(i, 1)[0] || null; }

/* Eintritt der Besucher je Tag: seltene, große und besondere Fische ziehen mehr Leute an, Abwechslung hilft */
export const fishDraw = f => { const F = FISH_BY_ID[f.id], k = Math.max(0, Math.min(1, (f.len - F.len[0]) / Math.max(1, F.len[1] - F.len[0]))); return 2 + F.xp / 12 + k * 4 + (f.v ? VARIANTS[f.v].mult * 2 : 0); };
export function pondIncome(save, fed = false) { const L = save.pond.fish; if (!L.length) return 0; const kinds = new Set(L.map(f => f.id + (f.v || ''))).size; return Math.max(1, Math.round(L.reduce((s, f) => s + fishDraw(f), 0) * (1 + kinds * 0.05) * (fed ? 1.3 : 1))); }
/* Einmal je Morgen auszahlen */
export function payPond(save, day) { const p = save.pond; if (!p.lv || p.paid === day) return 0; const first = p.paid == null; p.paid = day; if (first) return 0; const c = pondIncome(save, p.fed === day - 1 || p.fed === day); save.money = (save.money | 0) + c; return c; }

/* ---------------- Wünsche ----------------
   Immer einer offen, ohne Frist. Tauschen kostet nichts. */
const pick = (a, r) => a[Math.floor(r() * a.length)];
export const wishDone = (save, w) => { const L = save.pond.fish; return !!w && (w.k === 'fish' ? L.some(f => f.id === w.id && f.len >= (w.len || 0)) : w.k === 'rare' ? L.some(f => f.v && !(w.had || []).includes(f.t)) : new Set(L.map(f => f.id)).size >= w.n); };
export function newWish(save, maps, stars, season, rnd = Math.random) {
  const p = save.pond, old = p.wish && p.wish.text, have = new Set(p.fish.map(f => f.id)), open = maps.filter(m => m.species && (m.stars || 0) <= stars);
  for (let q = 0; q < 30; q++) {
    const r = rnd(); let w = null, base = 60 + stars * 4;
    if (r < 0.14 && Object.keys(save.variants || {}).length) w = { k: 'rare', had: p.fish.filter(f => f.v).map(f => f.t), text: 'Die Leute möchten einen neuen schimmernden Fisch sehen', coins: base * 4 };
    else if (r < 0.28 && p.lv) { const n = Math.min(POND[p.lv].cap, have.size + 1 + (rnd() < 0.5 ? 1 : 0)); w = { k: 'kinds', n, text: `${n} verschiedene Arten im Teich`, coins: base }; }
    else { const m = pick(open, rnd); if (!m) continue; const C = catchable(save, m, stars, season), ids = Object.keys(C).filter(i => C[i] > 2 && !FISH_BY_ID[i].protect); if (!ids.length) continue; const id = pick(ids, rnd), F = FISH_BY_ID[id], big = have.has(id) || rnd() < 0.4, len = big ? Math.round(F.len[0] + (F.len[1] - F.len[0]) * (0.25 + rnd() * 0.25)) : 0;
      w = { k: 'fish', id, len, text: `Die Besucher möchten sehen: ${F.name}${len ? ` ab ${len} cm` : ''}`, where: m.name, coins: Math.round(base * (big ? 1.4 : 1) * (1 + F.xp / 80)) }; }
    if (!w || w.text === old || wishDone(save, w)) continue; w.coins = Math.round(w.coins / 5) * 5; return p.wish = w;
  }
  return p.wish = p.wish && !wishDone(save, p.wish) ? p.wish : null;
}
/* Nach jeder Änderung prüfen. Rückgabe: erfüllter Wunsch oder null */
export function checkWish(save) { const p = save.pond; if (!wishDone(save, p.wish)) return null; const w = p.wish; save.money = (save.money | 0) + w.coins; p.hearts++; p.wish = null; return w; }
