// Spielstand im Gerät. Kaputte oder fremde Daten werden stillschweigend ersetzt, der Stand aus v0.1 wird übernommen.
import { MODELLE, MOTOREN, neuesAuto, normiere } from './teile.js';
import { normTon } from './motorton.js';
const PRE = 'rallye.'; export const lies = (k, d) => { try { return JSON.parse(localStorage.getItem(PRE + k)) ?? d; } catch { return d; } }; export const schreib = (k, v) => { try { localStorage.setItem(PRE + k, JSON.stringify(v)); return true; } catch { return false; } }; export const vergiss = k => { try { localStorage.removeItem(PRE + k); } catch { } };
export const zufallsId = (n = 12) => [...crypto.getRandomValues(new Uint8Array(n))].map(b => 'abcdefghijkmnpqrstuvwxyz23456789'[b & 31]).join('');
/** Kamera hinter dem Auto: Abstand in m, Höhe als Winkel in Grad, Sichtfeld in Grad, Folge 0 träge bis 1 direkt, Blick: wie weit sie in den Drift schaut */
export const KAMERAS = { nah: { weit: 6.6, winkel: 24, feld: 50, folge: .5, blick: .6 }, normal: { weit: 8.6, winkel: 28, feld: 46, folge: .45, blick: .6 }, hoch: { weit: 14, winkel: 38, feld: 42, folge: .4, blick: .5 }, sender: { weit: 21, winkel: 50, feld: 34, folge: .3, blick: .3 } };
export const WAHL = { steuerung: 'stick', kamera: 0, cam: { ...KAMERAS.normal }, ton: 1, stimme: 1, vibration: 1, grafik: 'auto', motorton: 'neu', hilfe: 1, geist: 'eigener', seiten: 0, bilder: 0, empfindlich: 1, stickfest: 0, v: 2 };
const alt = lies('einstellungen', {}); export const einst = { ...WAHL, ...alt }; if (alt.v !== 2) { einst.steuerung = 'stick'; einst.v = 2; } einst.cam = { ...KAMERAS.normal, ...(alt.cam && typeof alt.cam === 'object' ? alt.cam : {}) }; if (!(einst.kamera >= 0 && einst.kamera <= 3)) einst.kamera = 0; export const merkeEinst = () => schreib('einstellungen', einst);

const zahl = (v, d = 0) => Number.isFinite(v) ? v : d;
/** Ein Auto in der Garage */
const inGarage = a => ({ id: typeof a?.id === 'string' ? a.id.slice(0, 24) : zufallsId(8), spec: normiere(a?.spec), schaden: a?.schaden || null, technik: a?.technik || null, dreck: Math.min(1, Math.max(0, zahl(a?.dreck))) });
/** Eigene Motorklänge: { Motor: { t: Zeitpunkt, ton oder null für „wieder Werksklang“ } } */
const normToene = o => { const r = {}; if (o && typeof o === 'object') for (const { id } of MOTOREN) { const e = o[id]; if (e && Number.isFinite(e.t)) r[id] = { t: e.t, ton: e.ton ? normTon(e.ton) : null }; } return r; };
export function normStand(s) {
  s = s && typeof s === 'object' ? s : {}; const r = { v: 2, geld: Math.max(0, Math.round(zahl(s.geld, 0))), besitz: Array.isArray(s.besitz) && s.v === 2 ? [...new Set(s.besitz.filter(b => typeof b === 'string'))].slice(0, 200) : [], garage: [], aktiv: 0, medaillen: s.medaillen && typeof s.medaillen === 'object' ? { ...s.medaillen } : {}, fahrten: zahl(s.fahrten) | 0, name: typeof s.name === 'string' ? s.name.slice(0, 16) : '', zeit: zahl(s.zeit), frei: s.frei === true, toene: normToene(s.toene) };
  if (s.v === 2 && Array.isArray(s.garage)) r.garage = s.garage.slice(0, 24).map(inGarage); if (!r.garage.length) r.garage = [inGarage({ spec: neuesAuto(MODELLE[0].id) })]; r.aktiv = Math.min(r.garage.length - 1, Math.max(0, zahl(s.aktiv) | 0)); if (s.v !== 2 && Number.isFinite(s.geld)) r.medaillen = {}; return r;
}
export const stand = normStand(lies('stand', {})); export const wagenJetzt = () => stand.garage[stand.aktiv];
const hoerer = new Set(); export const beiStand = f => hoerer.add(f);
export const merkeStand = () => { stand.zeit = Date.now(); const ok = schreib('stand', stand); for (const f of hoerer) f(); return ok; };
/** Stand aus dem Konto übernehmen. Motorklänge einzeln: der neuere gewinnt, damit ein Gerät mit altem Stand keinen löscht */
export const uebernimm = s => { const n = normStand(s); let mehr = false; for (const id in stand.toene) if (stand.toene[id].t > (n.toene[id]?.t || 0)) { n.toene[id] = stand.toene[id]; mehr = true; } if (mehr) setTimeout(merkeStand, 0); for (const k in stand) delete stand[k]; Object.assign(stand, n); schreib('stand', stand); };
export const neuInGarage = spec => { stand.garage.push(inGarage({ spec })); stand.aktiv = stand.garage.length - 1; };
