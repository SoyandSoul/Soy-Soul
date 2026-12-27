// Konto mit Name und Passwort. Der Spielstand wandert mit, im Gerät liegt nur eine Marke, nie das Passwort.
import { lies, schreib, vergiss, stand, uebernimm, beiStand, einst } from './speicher.js';
import { rpc } from './netz.js';
export const konto = lies('konto', null) || { marke: null, name: '' }; export const angemeldet = () => !!konto.marke; export const marke = () => konto.marke || null;
export const FEHLER = { name: 'Der Name braucht 3 bis 16 Buchstaben oder Ziffern.', pass: 'Das Passwort braucht 6 bis 72 Zeichen.', vergeben: 'Den Namen gibt es schon.', falsch: 'Name oder Passwort stimmt nicht.', gesperrt: 'Zu viele Versuche. Bitte in zehn Minuten noch einmal.', marke: 'Bitte neu anmelden.', netz: 'Der Server ist gerade nicht erreichbar. Als Gast kannst du sofort losfahren, dein Stand bleibt im Gerät.', voll: 'Dein Speicherplatz ist voll. Lösch erst etwas Altes.', data: 'Das ließ sich nicht speichern.' };
const wort = r => FEHLER[r?.err] || FEHLER.netz; const setze = (m, n) => { konto.marke = m; konto.name = n; m ? schreib('konto', { marke: m, name: n }) : vergiss('konto'); };
async function auf(fn, name, pass) { let r; try { r = await rpc(fn, { p_name: name.trim(), p_pass: pass }, 15000); } catch { return { ok: false, text: FEHLER.netz }; } if (!r.ok) return { ok: false, text: wort(r) }; setze(r.marke, r.name); const fern = r.stand; if (fern && (fern.zeit || 0) && (fern.fahrten || 0) >= (stand.fahrten || 0)) uebernimm(fern); stand.name = r.name; await sichern(true); return { ok: true }; }
export const anmelden = (n, p) => auf('ra_anmelden', n, p); export const registrieren = (n, p) => auf('ra_registrieren', n, p);
export async function abmelden() { const m = konto.marke; await sichern(true); setze(null, ''); stand.name = ''; try { await rpc('ra_abmelden', { p_marke: m }); } catch { } }
export async function kontoWeg(pass) { try { const r = await rpc('ra_konto_weg', { p_marke: konto.marke, p_pass: pass }); if (!r.ok) return { ok: false, text: wort(r) }; setze(null, ''); stand.name = ''; return { ok: true }; } catch { return { ok: false, text: FEHLER.netz }; } }
let uhr = 0, offen = false; export let letzter = 0;
/** Spielstand hochladen, gebremst auf einmal je paar Sekunden */
export async function sichern(sofort = false) { if (!konto.marke) return; clearTimeout(uhr); if (!sofort) { offen = true; uhr = setTimeout(() => sichern(true), 4000); return; } offen = false; try { const { frei, ...s } = stand, r = await rpc('ra_stand', { p_marke: konto.marke, p_stand: s }); if (r.ok) letzter = Date.now(); else if (r.err === 'marke') setze(null, ''); } catch { offen = true; } }
/** Beim Start: neueren Stand vom Server holen. → true, wenn sich etwas geändert hat */
export async function holen() { if (!konto.marke) return false; try { const r = await rpc('ra_stand', { p_marke: konto.marke }, 6000); if (!r.ok) { if (r.err === 'marke') setze(null, ''); return false; } if (r.stand && (r.stand.zeit || 0) > (stand.zeit || 0) + 1500) { uebernimm(r.stand); stand.name = r.name; return true; } sichern(); } catch { } return false; }
beiStand(() => sichern()); addEventListener('visibilitychange', () => { if (document.hidden && offen) sichern(true); });
