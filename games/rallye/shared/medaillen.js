// Medaillen, Preisgeld und Freischaltung. Die Zeiten kommen vom gerechneten Fahrer mit einem Auto der passenden Klasse.
import { normiere, werte, klasse } from './teile.js';
import { bestfahrt } from './fahrer.js';
export const MED = [{ name: 'Gold', mal: 1.04, farbe: '#f2c14b', punkte: 3 }, { name: 'Silber', mal: 1.13, farbe: '#cfd4d6', punkte: 2 }, { name: 'Bronze', mal: 1.27, farbe: '#d08a55', punkte: 1 }];
/** Preisgeld je Klasse der Strecke: Gold, Silber, Bronze, nur angekommen */
export const PREIS = { C: [700, 420, 240, 90], B: [1150, 700, 400, 130], A: [1800, 1100, 620, 180], S: [2600, 1600, 900, 240] };
const GRIP = { schotter: 'schotter1', asphalt: 'asphalt1', sand: 'stollen', rasen: 'schotter1', schnee: 'winter', matsch: 'stollen' };
/** Das Auto, an dem eine Strecke gemessen wird */
export const MASSAUTO = d => normiere({ C: { modell: 'mess_c' }, B: { modell: 'mess_b' }, A: { modell: 'mess_a', reifen: GRIP[d.grund] || 'schotter1', motor: { id: 'r4t', stufe: 2 } }, S: { modell: 'mess_s', reifen: GRIP[d.grund] || 'schotter1', motor: { id: 'r5t', stufe: 1 } } }[d.klasse || 'C']);
/** Gerechnet wird mit den Maßautos, zu sehen ist als Geist ein Auto aus dem Spiel */
export const SICHTBAR = { mess_c: 'jungfuchs', mess_b: 'wuestenluchs', mess_a: 'schotterstern', mess_s: 'nordlicht' };
export const messe = S => { const a = MASSAUTO(S.d), b = bestfahrt(S, werte(a)) || (S.d.wuchs === 2 ? bestfahrt(S, werte(a), [.32, .4, .48]) : null); /* auf langen eigenen Strecken notfalls vorsichtiger */ return b && { ...b, auto: normiere({ modell: SICHTBAR[a.modell], reifen: a.reifen, motor: a.motor }) }; };
export const medaille = (ref, ms) => MED.findIndex(m => ms <= ref * m.mal); export const punkte = st => Object.entries(st.medaillen).reduce((s, [, m]) => s + (MED[m]?.punkte || 0), 0);
/** Lohn für eine Fahrt. Beim ersten Mal je Medaille voll, danach ein gutes Drittel. Wer mit einem Auto über der Klasse der Strecke antritt, bekommt weniger, eigene Strecken zahlen ein Drittel, damit sich niemand eine Geldmaschine baut */
export function lohn({ d, m, vorher, eigen, sauber, rekord, klasse: kl = 'C' }) { const drueber = Math.max(0, 'CBAS'.indexOf(kl) - 'CBAS'.indexOf(d.klasse || 'C')), P = PREIS[d.klasse || 'C'].map(v => v * [1, .8, .6, .5][drueber]), voll = m >= 0 ? P[m] : P[3], neu = m >= 0 && (vorher == null || m < vorher); let g = eigen ? voll * .3 : neu ? voll : voll * .38; const p = [[m >= 0 ? MED[m].name + (neu && !eigen ? '' : ', wiederholt') : 'Angekommen', Math.round(g / 10) * 10]]; if (sauber && !eigen) p.push(['Saubere Fahrt', Math.round(P[3] * .5 / 10) * 10]); if (rekord && !eigen) p.push(['Neue Bestzeit', Math.round(P[3] * .7 / 10) * 10]); return { summe: p.reduce((s, q) => s + q[1], 0), posten: p }; }
export const klasseVon = klasse;
// ---------- Drift: Punkte statt Zeit ----------
/** Punkte werden wie eine Zeit gespeichert: je mehr Punkte, desto kleiner die Zahl. So gilt überall „weniger ist besser“ */
export const PMAX = 5e6; export const alsWert = p => PMAX - Math.round(p), alsPunkte = w => PMAX - w;
/** Punkte für Gold, Silber, Bronze: je mehr Kurven, desto mehr ist zu holen */
export function driftziel(S) { const N = S.n; let quer = 0, l = 0; for (let i = Math.floor(S.start / 2); i < S.ziel / 2 && i < N; i++) { l++; let k = 0; for (let j = -5; j <= 5; j++) k = Math.max(k, Math.abs(S.kr?.[i + j] ?? 0)); if (k > 1 / 95) quer++; } const q = quer / Math.max(1, l), G = 2 * l * (3 + 17 * q); return [1, .55, .25].map(f => Math.max(200, Math.round(G * f / 100) * 100)); }
