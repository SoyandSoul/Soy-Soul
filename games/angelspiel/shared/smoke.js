// Angelspiel – Frische und Räuchern. Zeit immer in Spielstunden seit Tag 0 (Tag × 24 + Uhrzeit).
// Frischer Fisch hält 24 Stunden in der Kühlbox. Geräucherter hält ewig und bringt mehr.
import { FISH_BY_ID } from './fishdata.js';
import { addToCooler, coolerCap, fishPrice } from './economy.js';
export const FRESH = 24, SOON = 6, SMOKE_CAP = 6, SMOKE_HOURS = 3, SMOKE_MULT = 1.6;
export const hoursOf = clock => clock.day * 24 + clock.time;

export function initSmoke(save, now) {
  const s = save.smoke; save.smoke = s && Array.isArray(s.fish) && s.fish.length ? { fish: s.fish.filter(f => f && FISH_BY_ID[f.id]), end: Number.isFinite(+s.end) ? Math.min(+s.end, now + SMOKE_HOURS) : now } : null; if (save.smoke && !save.smoke.fish.length) save.smoke = null;
  for (const f of save.cooler) if (!f.smoked && !(f.h <= now)) f.h = now; // ältere Fänge ohne Uhrzeit gelten als eben gefangen
}
/* Wie viele Stunden ist der Fisch noch gut? null = verdirbt nicht */
export const freshLeft = (f, now) => f.smoked ? null : FRESH - (now - (f.h ?? now));
/* Verdorbenes aussortieren. Aus jedem Fisch werden zwei Maden. Liefert { gone, soon } */
export function spoil(save, now) {
  const gone = save.cooler.filter(f => { const l = freshLeft(f, now); return l != null && l <= 0; }); let soon = 0;
  if (gone.length) { const G = new Set(gone); save.cooler = save.cooler.filter(f => !G.has(f)); save.baits.maggot = (save.baits.maggot | 0) + gone.length * 2; }
  for (const f of save.cooler) { const l = freshLeft(f, now); if (l != null && l <= SOON && !f.w) { f.w = 1; soon++; } } return { gone: gone.length, soon };
}
export const smoking = (save, now) => !!save.smoke && save.smoke.end > now;
export const smokeDone = (save, now) => !!save.smoke && save.smoke.end <= now;
export function startSmoke(save, picks, now) {
  if (save.smoke) return { ok: false, msg: 'Im Ofen hängen schon Fische.' }; const L = picks.map(i => save.cooler[i]).filter(f => f && !f.smoked).slice(0, SMOKE_CAP); if (!L.length) return { ok: false, msg: 'Such erst Fische aus.' };
  const S = new Set(L); save.cooler = save.cooler.filter(f => !S.has(f)); save.smoke = { fish: L, end: now + SMOKE_HOURS, n: L.length }; return { ok: true, msg: `${L.length === 1 ? 'Ein Fisch hängt' : L.length + ' Fische hängen'} im Rauch.` };
}
/* Fertige Fische herausnehmen: in die Kühlbox, soweit Platz ist */
export function takeSmoke(save) {
  if (!save.smoke) return 0; let n = 0; while (save.smoke.fish.length && save.cooler.length < coolerCap(save)) { addToCooler(save, { ...save.smoke.fish.shift(), smoked: 1 }); n++; } if (!save.smoke.fish.length) save.smoke = null; return n;
}
export const smokeValue = save => save.smoke ? save.smoke.fish.reduce((s, f) => s + fishPrice({ ...f, smoked: 1 }), 0) : 0;
export function sellSmoke(save) { const c = smokeValue(save); save.money += c; save.smoke = null; return c; }
