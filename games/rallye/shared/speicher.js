// Spielstand im Gerät. Kaputte oder fremde Daten werden stillschweigend ersetzt, der Stand aus v0.1 wird übernommen.
import { MODELLE, LASTER, MOTOREN, ALTLADER, neuesAuto, normiere } from './teile.js';
import { normTon } from './motorton.js';
/** Wechsel zwischen installierter App und neuester Version auf der Website: Der Testmodus reist in der Adresse mit. Fremde Links könnten hier alles schicken, deshalb kommen nur einfache Werte durch */
const sauber = (o, tief = 0) => { if (typeof o === 'number') return Number.isFinite(o) ? o : 0; if (typeof o === 'boolean' || o === null) return o; if (typeof o === 'string') return /^[\p{L}\p{N} _.,:+#\-*!?()]{0,80}$/u.test(o) ? o : ''; if (tief > 9 || typeof o !== 'object') return null; if (Array.isArray(o)) return o.slice(0, 600).map(q => sauber(q, tief + 1)); const r = {}; for (const k of Object.keys(o).slice(0, 400)) if (/^[\w.:\-]{1,48}$/.test(k) && k !== '__proto__') r[k] = sauber(o[k], tief + 1); return r; };
let mitgebracht = null; if (globalThis.location?.hash?.startsWith('#ng=')) { try { mitgebracht = sauber(JSON.parse(decodeURIComponent(location.hash.slice(4)))); } catch { } history.replaceState(null, '', location.pathname + location.search); if (mitgebracht?.heim) try { sessionStorage.setItem('rallye.heim', 'app'); } catch { } }
const PRE = 'rallye.'; export const lies = (k, d) => { try { return JSON.parse(localStorage.getItem(PRE + k)) ?? d; } catch { return d; } }; export const schreib = (k, v) => { try { localStorage.setItem(PRE + k, JSON.stringify(v)); return true; } catch { return false; } }; export const vergiss = k => { try { localStorage.removeItem(PRE + k); } catch { } };
export const zufallsId = (n = 12) => [...crypto.getRandomValues(new Uint8Array(n))].map(b => 'abcdefghijkmnpqrstuvwxyz23456789'[b & 31]).join('');
/** Kamera hinter dem Auto: Abstand in m, Höhe als Winkel in Grad, Sichtfeld in Grad, Folge 0 träge bis 1 direkt, Blick: wie weit sie in den Drift schaut */
export const KAMERAS = { nah: { weit: 6.6, winkel: 24, feld: 50, folge: .5, blick: .6 }, normal: { weit: 8.6, winkel: 28, feld: 46, folge: .45, blick: .6 }, hoch: { weit: 14, winkel: 38, feld: 42, folge: .4, blick: .5 }, sender: { weit: 21, winkel: 50, feld: 34, folge: .3, blick: .3 } };
export const WAHL = { steuerung: 'stick', kamera: 0, cam: { ...KAMERAS.normal }, ton: 1, stimme: 1, stimmlaut: 'normal', ansage: 'zahl', vibration: 1, grafik: 'auto', motorton: 'neu', hilfe: 1, drifthilfe: 1, traktion: 1, gasauto: 0, zeit: 'eigen', geist: 'eigener', seiten: 0, anordnung: {}, staub: 1, wischer: 1, schwere: 1, fest: {}, bilder: 0, empfindlich: 1, v: 4 };
if (mitgebracht?.labor) schreib('labor', mitgebracht.labor); if (mitgebracht?.einst) { const n = { ...lies('einstellungen', {}) }; for (const k in WAHL) if (typeof mitgebracht.einst[k] === typeof WAHL[k]) n[k] = mitgebracht.einst[k]; for (const k in KAMERAS.normal) if (!Number.isFinite(n.cam?.[k])) (n.cam ??= {})[k] = KAMERAS.normal[k]; schreib('einstellungen', n); } if (mitgebracht?.strecke) schreib('strecke', mitgebracht.strecke);
const alt = lies('einstellungen', {}); export const einst = { ...WAHL, ...alt }; if (!(alt.v >= 2)) einst.steuerung = 'stick';
// v3: automatisches Gas ist ein eigener Schalter. Wer die Lenkhilfe schon auf „Wenig“ hatte, wollte selbst lenken und bekommt jetzt wirklich keine mehr
if (!(alt.v >= 3)) { if (einst.steuerung === 'auto') { einst.steuerung = 'stick'; einst.gasauto = 1; } if (!einst.hilfe && Object.keys(alt).length) einst.drifthilfe = 0; } if (!(alt.v >= 4)) { /* v0.19: alle zurück auf „Automatisch“, das ist auf dem Handy jetzt das leichte Bild */ if (einst.grafik !== 'niedrig') einst.grafik = 'auto'; einst.v = 4; } delete einst.stickfest; if (!['stick', 'pfeile', 'regler', 'neigen'].includes(einst.steuerung)) einst.steuerung = 'stick';
einst.cam = { ...KAMERAS.normal, ...(alt.cam && typeof alt.cam === 'object' ? alt.cam : {}) }; if (!einst.fest || typeof einst.fest !== 'object') einst.fest = {}; if (einst.kamera === 3) einst.kamera = 1; /* der Blick von hinten ins Cockpit ist seit v0.20 weg */ if (!(einst.kamera >= 0 && einst.kamera <= 2)) einst.kamera = 0; export const merkeEinst = () => schreib('einstellungen', einst);

const zahl = (v, d = 0) => Number.isFinite(v) ? v : d;
/** Ein Auto in der Garage */
const inGarage = a => ({ id: typeof a?.id === 'string' ? a.id.slice(0, 24) : zufallsId(8), spec: normiere(a?.spec), schaden: a?.schaden || null, technik: a?.technik || null, dreck: Math.min(1, Math.max(0, zahl(a?.dreck))) });
/** Eigene Motorklänge: { Motor: { t: Zeitpunkt, ton oder null für „wieder Werksklang“ } } */
const normToene = o => { const r = {}; if (o && typeof o === 'object') for (const { id } of MOTOREN) { const e = o[id]; if (e && Number.isFinite(e.t)) r[id] = { t: e.t, ton: e.ton ? normTon(e.ton) : null }; } return r; };
/** v0.24 und v0.25: Alle Autos haben eine neue Form. Wer sie noch im Werkslack fährt, bekommt den neuen dazu, eigene Lackierungen bleiben. [Muster, Felge] vorher */
const ALTLOOK = { jungfuchs: [15, 1], schotterstern: [11, 4], boxerfeile: [12, 0], keilblitz: [13, 3], eisblitz: [14, 0], blitz: [10, 1], nachtfalke: [7, 1], wuestenluchs: [9, 3], nordlicht: [8, 2], hakenschlag: [2, 1], seitenwind: [7, 0], querkopf: [12, 3], kreisel: [6, 4] }, neuLook = a => { const s = a?.spec, alt = s && !s.form && Object.hasOwn(ALTLOOK, s.modell) && ALTLOOK[s.modell], M = alt && MODELLE.find(q => q.id === s.modell); if (!alt || s.muster !== alt[0] || s.felge !== alt[1]) return a; return { ...a, spec: { ...s, muster: M.muster, felge: M.felge, felgenfarbe: M.felgenfarbe ?? s.felgenfarbe, bau: { ...s.bau, zahl: M.bau?.zahl ?? 0 } } }; };
export function normStand(s) {
  s = s && typeof s === 'object' ? s : {}; const r = { v: 2, look: 2, geld: Math.max(0, Math.round(zahl(s.geld, 0))), besitz: Array.isArray(s.besitz) && s.v === 2 ? [...new Set(s.besitz.filter(b => typeof b === 'string'))].slice(0, 200) : [], garage: [], aktiv: 0, medaillen: s.medaillen && typeof s.medaillen === 'object' ? { ...s.medaillen } : {}, fahrten: zahl(s.fahrten) | 0, name: typeof s.name === 'string' ? s.name.slice(0, 16) : '', zeit: zahl(s.zeit), frei: s.frei === true, toene: normToene(s.toene) };
  /* v0.20: Der Turbo war früher Teil des Motors. Wer so einen besitzt, hat ihn jetzt als Lader im Regal */ for (const a of Array.isArray(s.garage) ? s.garage : []) { const l = a?.spec?.v === 2 && ALTLADER[a.spec.motor?.id]; if (l && !r.besitz.includes('lader:' + l)) r.besitz.push('lader:' + l); }
  if (s.v === 2 && Array.isArray(s.garage)) r.garage = s.garage.slice(0, 24).map(a => inGarage(s.look >= 2 ? a : neuLook(a))); if (!r.garage.length) r.garage = [inGarage({ spec: neuesAuto(MODELLE[0].id) })]; r.aktiv = Math.min(r.garage.length - 1, Math.max(0, zahl(s.aktiv) | 0)); if (s.v !== 2 && Number.isFinite(s.geld)) r.medaillen = {}; return r;
}
export const stand = normStand(lies('stand', {})); let leih = null; /** Leihwagen auf dem Testgelände, null: wieder das eigene Auto */ export const setzeLeih = a => { leih = a; }; export const wagenJetzt = () => leih || stand.garage[stand.aktiv];
const hoerer = new Set(); export const beiStand = f => hoerer.add(f);
export const merkeStand = () => { stand.zeit = Date.now(); const ok = schreib('stand', stand); for (const f of hoerer) f(); return ok; };
/** Von zwei Ständen gewinnt je Motor der neuere Klang */
const mischToene = (a, b) => { const r = { ...b }; for (const id in a) if (a[id].t > (r[id]?.t || 0)) r[id] = a[id]; return r; };
const ersetze = n => { for (const k in stand) delete stand[k]; Object.assign(stand, n); schreib('stand', stand); };
/** Im Testmodus steht jedes Modell in der Garage, auch die, die später dazukommen */
function alleDa(n) { for (const m of [...MODELLE, ...LASTER]) if (n.garage.length < 24 && !n.garage.some(a => a.spec.modell === m.id)) n.garage.push(inGarage({ spec: neuesAuto(m.id) })); }
/** Testmodus: alles frei, mit eigenem Spielstand. Der echte liegt solange daneben und kommt beim Ausschalten zurück. Nur Motorklänge gelten in beiden */
export function testmodus(an) {
  if (an === stand.frei) return; if (an) { schreib('stand.echt', stand); const t = lies('stand.test', null), n = normStand(t || stand); n.frei = true; n.name = stand.name; n.toene = mischToene(stand.toene, n.toene); n.geld = 999999; alleDa(n); ersetze(n); }
  else { schreib('stand.test', stand); const e = lies('stand.echt', null), n = normStand(e || stand); n.frei = false; n.toene = mischToene(stand.toene, n.toene); ersetze(n); vergiss('stand.echt'); }
}
if (stand.frei) alleDa(stand);
// Der frühere Testmodus hatte keinen eigenen Stand: Den vorhandenen als echten behalten
if (stand.frei && !lies('stand.echt', null)) schreib('stand.echt', { ...stand, frei: false });
if (mitgebracht?.test) { if (!stand.frei) testmodus(true); const n = normStand(mitgebracht.test); n.frei = true; n.toene = mischToene(stand.toene, n.toene); ersetze(n); }
/** Der echte Stand im Hintergrund, solange der Testmodus läuft, mit den neuesten Motorklängen */
export const echterStand = neu => { const e = normStand(neu || lies('stand.echt', {})); e.frei = false; e.toene = mischToene(stand.toene, e.toene); if (neu) { stand.toene = e.toene; schreib('stand.echt', e); schreib('stand', stand); } return e; };
/** Stand aus dem Konto übernehmen. Motorklänge einzeln: der neuere gewinnt, damit ein Gerät mit altem Stand keinen löscht */
export const uebernimm = s => { const n = normStand(s); let mehr = false; for (const id in stand.toene) if (stand.toene[id].t > (n.toene[id]?.t || 0)) { n.toene[id] = stand.toene[id]; mehr = true; } if (mehr) setTimeout(merkeStand, 0); for (const k in stand) delete stand[k]; Object.assign(stand, n); schreib('stand', stand); };
export const neuInGarage = spec => { stand.garage.push(inGarage({ spec })); stand.aktiv = stand.garage.length - 1; };
