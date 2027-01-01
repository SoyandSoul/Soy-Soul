// Startseite des Map-Editors: alle Karten auf einen Blick (im Spiel, Entwürfe, Archiv), neue Karte anlegen, und der Weg ins Spiel mit einem Commit (insspiel.js).
import { alleKarten, veroeffentlicht, mitgeliefert, pruefe, nimm, holeKarten, DATEI } from './karten.js';
import { eigene, entferne, neueKennung, sichere, hole, ausCode } from './inhalte.js';
import { Strecke, LANDSCHAFT, normStrecke, MODI } from './strecke.js';
import { insSpiel } from './insspiel.js';
import { PHYSIK } from './rangliste.js';
import { KLASSENFARBE } from './teile.js';
import { lies, schreib } from './speicher.js';
import { karte, sicher } from './anzeige.js';
import { pikto } from './pikto.js';
import { VERSION } from './version.js';
const $ = id => document.getElementById(id), LANDBILD = { wald: 'wald', winter: 'winter', gebirge: 'gebirge', kueste: 'kueste', felder: 'felder', wiese: 'felder', sand: 'duenen', herbst: 'herbst' };
const kern = d => { const { id, name, fassung, fuer, ab, pub, eigen, vorn, ...r } = normStrecke(d); return JSON.stringify(r); };
/** Länge in km, grob aus den Punkten */
const laenge = d => { let l = 0; for (let i = 1; i < d.punkte.length; i++) l += Math.hypot(d.punkte[i][0] - d.punkte[i - 1][0], d.punkte[i][1] - d.punkte[i - 1][1]); return l * 1.02; }, km = d => (laenge(d) / 1000).toFixed(1).replace('.', ',') + ' km';
/** Zu welcher Karte im Spiel gehört der Entwurf? */
export const zielVon = e => e.daten.fuer || e.k;
export const vormerk = () => lies('karten.vormerk', {}) || {};
const merkVor = (id, w) => { const v = vormerk(), e = alleKarten().find(q => q.d.id === id); if (e && (w === e.ort || w === null)) delete v[id]; else v[id] = w; schreib('karten.vormerk', v); };
/** Vorgemerktes auf den Stand aus dem Repo anwenden */
export function wende(o, V) { const K = pruefe(o); for (const [id, w] of Object.entries(V)) { const fest = !!mitgeliefert(id), ohne = l => l.filter(q => q !== id); K.archiv = ohne(K.archiv); K.weg = ohne(K.weg); if (w === 'archiv') K.archiv.push(id); if (w === 'weg' || w === 'original') K.karten = K.karten.filter(e => e.daten.id !== id); if (w === 'weg' && fest) K.weg.push(id); } return K; }
const lade = async hol => { try { return JSON.parse(await hol(DATEI)); } catch (e) { if (e.art && e.art !== 'key') throw e; return { v: 1, karten: [], archiv: [], weg: [] }; } };
const texte = { archiv: 'archivieren', weg: 'löschen', spiel: 'zurück ins Spiel', original: 'Original wiederherstellen' };
/** Alles Vorgemerkte und auf Wunsch eine Karte ins Spiel bringen. karte: { daten, ref } */
export function bringeInsSpiel(neu, danach) {
  const V = vormerk(), name = id => alleKarten().find(q => q.d.id === id)?.d.name || id, punkte = [...(neu ? [{ name: 'Karte ' + neu.daten.name }] : []), ...Object.entries(V).filter(([id]) => id !== neu?.daten.id).map(([id, w]) => ({ name: name(id) + ': ' + texte[w] }))]; let stand = null;
  insSpiel({ punkte, ordner: 'games/rallye/', wer: 'Map-Editor', async bau(hol) { stand = wende(await lade(hol), V); if (neu) { const id = neu.daten.id, i = stand.karten.findIndex(e => e.daten.id === id), da = i >= 0 ? stand.karten[i].daten.fassung : mitgeliefert(id)?.fassung || 0, e = { daten: { ...neu.daten, fassung: Math.max(neu.daten.fassung, da + 1) }, ref: neu.ref }; if (i >= 0) stand.karten[i] = e; else stand.karten.push(e); stand.archiv = stand.archiv.filter(q => q !== id); stand.weg = stand.weg.filter(q => q !== id); } return [{ pfad: DATEI, text: '{"v":1,"karten":[' + stand.karten.map(e => '\n' + JSON.stringify(e)).join(',') + '],\n"archiv":' + JSON.stringify(stand.archiv) + ',"weg":' + JSON.stringify(stand.weg) + '}\n' }]; },
    fertig() { schreib('karten.vormerk', {}); nimm(stand); schreib('karten.frisch', Date.now()); danach?.(stand); } });
}
/** Karte fertig machen: ein gerechneter Fahrer fährt sie ab, an ihm messen sich die Medaillen. → { daten, ref } */
export async function packeEin(E) {
  const id = E.d.fuer || E.k, d = normStrecke({ ...E.d, name: E.n, id, fuer: null, fassung: (alleKarten().find(q => q.d.id === id)?.d.fassung || 0) + 1 }); let ref = null; if (d.modus !== 'drift') { const { messe } = await import('./medaillen.js'), m = messe(new Strecke(d)); if (m) ref = { ms: m.ms, tore: m.tore, geist: m.geist, auto: m.auto, p: PHYSIK }; } return { daten: d, ref, fahrbar: d.modus === 'drift' || !!ref };
}

export class Kartenwahl {
  /** oeffne(entwurf): Karte im Editor öffnen, neu(): Fenster für eine neue Karte */
  constructor({ oeffne, neu, hinweis }) { this.oeffne = oeffne; this.neu = neu; this.hinweis = hinweis; this.tab = 'spiel'; this.e = $('wahl'); this.e.addEventListener('click', e => { const b = e.target.closest('[data-kw]'); if (b && !b.disabled) this.tu(b.dataset.kw, b.dataset.id, b); }); }
  get offen() { return !this.e.classList.contains('weg'); }
  zeige() { this.e.classList.remove('weg'); this.male(); if (!this.geholt) { this.geholt = true; holeKarten().then(n => n && this.offen && this.male()); hole('strecke').then(() => this.offen && this.male()); } }
  zu() { this.e.classList.add('weg'); }
  liste() {
    const V = vormerk(), own = eigene('strecke'), K = alleKarten().map(q => { const w = V[q.d.id], entw = own.find(e => zielVon(e) === q.d.id), orig = w === 'original'; return { ...q, id: q.d.id, d: orig ? mitgeliefert(q.d.id) : q.d, art: orig ? 'fest' : q.art, ort: !w || orig ? q.ort : w, vor: w, entw, offen: entw && kern(entw.daten) !== kern(q.d) }; }), da = new Set(K.map(k => k.id));
    return { K, E: own.filter(e => !da.has(zielVon(e))).map(e => ({ id: e.k, d: e.daten, ort: 'entwurf', art: 'entwurf', entw: e })), V };
  }
  karte(k) {
    const { d } = k, kl = d.regel === 'frei' ? ['frei', '#5d7a80'] : [d.klasse || 'C', KLASSENFARBE[d.klasse || 'C']], zeichen = [k.vor && 'noch nicht übernommen', k.offen && 'Entwurf mit Änderungen', !k.vor && k.art === 'geaendert' && 'umgebaut', !k.vor && k.art === 'neu' && 'selbst gebaut'].filter(Boolean), knopf = (t, n, p, x = '') => `<button data-kw="${t}" data-id="${k.id}" ${x}>${pikto(p)}${n}</button>`;
    return `<article class="kw" data-karte="${k.id}"><button class="kwb" data-kw="${k.ort === 'weg' ? 'spiel' : 'oeffne'}" data-id="${k.id}" aria-label="${sicher(d.name)} ${k.ort === 'weg' ? 'zurückholen' : 'bearbeiten'}" style="background-image:linear-gradient(rgba(16,32,34,.12), rgba(16,32,34,.5)),url(./bilder/${LANDBILD[d.landschaft]}-k.webp?v=${VERSION})">${karte(d)}<span class="kl" style="--k:${kl[1]}">${kl[0]}</span></button><b>${sicher(d.name)}</b><small>${MODI[d.modus] || 'Rallye'}, ${LANDSCHAFT[d.landschaft].name}, ${km(d)}</small>${zeichen.length ? `<em>${zeichen.join(' · ')}</em>` : ''}<div class="kwk">${k.ort === 'weg' ? knopf('spiel', 'Zurückholen', 'zurueck') : knopf('oeffne', 'Bearbeiten', 'eigen', 'class="haupt"') + knopf('kopie', 'Kopie', 'kopie') + (k.ort === 'entwurf' ? '' : k.ort === 'archiv' ? knopf('spiel', 'Ins Spiel', 'zurueck') : knopf('archiv', 'Archivieren', 'speichern')) + (k.art === 'geaendert' ? knopf('original', 'Original', 'zurueckspul', 'title="Umbau verwerfen, die mitgelieferte Strecke kommt zurück"') : '') + (k.offen ? knopf('entwurfweg', 'Entwurf verwerfen', 'loeschen') : '') + knopf('loesche', 'Löschen', 'loeschen')}</div></article>`;
  }
  male() {
    const { K, E, V } = this.liste(), n = Object.keys(V).length, T = [['spiel', 'Im Spiel', K.filter(k => k.ort === 'spiel').length], ['entwurf', 'Entwürfe', E.length], ['archiv', 'Archiv', K.filter(k => k.ort !== 'spiel').length]], reihe = (t, L) => L.length ? `<h3>${t}</h3><div class="kwl">${L.map(k => this.karte(k)).join('')}</div>` : '';
    const inhalt = this.tab === 'spiel' ? Object.entries(MODI).map(([m, t]) => reihe({ rallye: 'Rallye', berg: 'Bergrennen', drift: 'Drift' }[m] || t, K.filter(k => k.ort === 'spiel' && (k.d.modus || 'rallye') === m))).join('') : this.tab === 'entwurf' ? reihe('Noch nicht im Spiel, nur bei dir', E) || '<p class="leer">Keine Entwürfe. Leg eine neue Karte an oder bearbeite eine aus dem Spiel.</p>' : (reihe('Archiviert, im Spiel nicht zu sehen', K.filter(k => k.ort === 'archiv')) + reihe('Gelöscht', K.filter(k => k.ort === 'weg'))) || '<p class="leer">Das Archiv ist leer. Archivierte Karten verschwinden aus dem Spiel und lassen sich jederzeit zurückholen.</p>';
    const y = this.e.querySelector('.kwi')?.scrollTop || 0, alt = this.e.dataset.tab; this.e.dataset.tab = this.tab; this.e.innerHTML = `<header><h1>Map-Editor</h1><span class="ansichten">${T.map(([i, t, z]) => `<button data-kw="tab" data-id="${i}" class="${this.tab === i ? 'an' : ''}">${t} <i>${z}</i></button>`).join('')}</span><span class="platz"></span><button data-kw="code">Code einfügen</button><button data-kw="raus">${pikto('zurueck')}Zum Spiel</button><button class="gross" data-kw="neu">${pikto('mehr')}Neue Karte</button></header><div class="kwi">${inhalt}</div>${n ? `<footer><span><b>${n === 1 ? 'Eine Änderung ist' : n + ' Änderungen sind'} noch nicht im Spiel.</b> Bis dahin siehst nur du sie hier.</span><button data-kw="verwerfen">Verwerfen</button><button class="gross" data-kw="uebernehmen">Ins Spiel übernehmen</button></footer>` : ''}`; if (alt === this.tab) this.e.querySelector('.kwi').scrollTop = y;
  }
  /** Entwurf zu einer Karte: der vorhandene oder ein frischer */
  entwurf(k) { if (k.entw) return k.entw; const eigen = k.art === 'neu' && /^[a-z0-9]{6,24}$/.test(k.id); return { k: eigen ? k.id : neueKennung(), n: k.d.name, offen: false, daten: { ...structuredClone(k.d), fuer: eigen ? null : k.id }, frisch: true }; }
  async tu(t, id, b) {
    if (t === 'tab') { this.tab = id; return this.male(); } if (t === 'neu') return this.neu(); if (t === 'raus') { location.href = 'index.html'; return; } if (t === 'uebernehmen') return bringeInsSpiel(null, () => this.male()); if (t === 'verwerfen') { schreib('karten.vormerk', {}); return this.male(); } if (t === 'code') return this.codeein();
    const { K, E } = this.liste(), k = [...K, ...E].find(q => q.id === id); if (!k) return; const frage = () => { if (b.dataset.sicher) return true; b.dataset.sicher = 1; b.lastChild.textContent = 'Wirklich?'; setTimeout(() => { if (b.isConnected) this.male(); }, 3500); return false; };
    if (t === 'oeffne') return this.oeffne(this.entwurf(k)); if (t === 'kopie') { const { id: _, fuer, ab, pub, ...d } = structuredClone(k.entw?.daten || k.d); return this.oeffne({ k: neueKennung(), n: (k.d.name + ' Kopie').slice(0, 28), offen: false, daten: d, frisch: true }); }
    if (t === 'loesche') { if (!frage()) return; if (k.ort === 'entwurf') { await entferne('strecke', k.entw.k); this.hinweis('Entwurf gelöscht'); } else { merkVor(id, 'weg'); if (k.entw) await entferne('strecke', k.entw.k); } } else if (t === 'entwurfweg') { if (!frage()) return; await entferne('strecke', k.entw.k); } else merkVor(id, t); this.male();
  }
  codeein() { const t = prompt('Strecken-Code einfügen:'); if (t) ausCode(t).then(e => e?.art === 'strecke' ? this.oeffne({ k: neueKennung(), n: e.n, offen: false, daten: { ...e.daten, fuer: null }, frisch: true }) : this.hinweis('Das ist kein Code für eine Strecke')); }
}
