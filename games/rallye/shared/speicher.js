// Spielstand im Gerät. Kaputte oder fremde Daten werden stillschweigend ersetzt.
import { START, normiere } from './teile.js';
const PRE = 'rallye.'; export const lies = (k, d) => { try { return JSON.parse(localStorage.getItem(PRE + k)) ?? d; } catch { return d; } }; export const schreib = (k, v) => { try { localStorage.setItem(PRE + k, JSON.stringify(v)); return true; } catch { return false; } };
export const WAHL = { steuerung: 'pfeile', kamera: 0, ton: 1, stimme: 1, vibration: 1, grafik: 'auto', hilfe: 1, geist: 'eigener', seiten: 0, bilder: 0, abstand: 1, empfindlich: 1 };
export const einst = { ...WAHL, ...lies('einstellungen', {}) }; export const merkeEinst = () => schreib('einstellungen', einst);
const s = lies('stand', {}); export const stand = { geld: Number.isFinite(s.geld) ? s.geld : 400, auto: normiere(s.auto || START), besitz: Array.isArray(s.besitz) ? s.besitz.filter(b => typeof b === 'string') : [], schaden: s.schaden || null, technik: s.technik || null, dreck: Number.isFinite(s.dreck) ? s.dreck : 0, fahrten: s.fahrten | 0, medaillen: s.medaillen || {}, name: typeof s.name === 'string' ? s.name.slice(0, 16) : '' };
export const merkeStand = () => schreib('stand', stand);
