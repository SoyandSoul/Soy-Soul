// Tischdrift: das Spiel selbst. Auto wählen, Strecke wählen, allein fahren oder einen Freund per Code einladen.
import * as THREE from '../lib/three.module.min.js';
import { buildCar, normalize, PRESETS } from '../shared/car.js?v=0.6';
import { normiere, kantenArt } from '../shared/karte.js?v=0.6';
import * as F from '../shared/foto.js?v=0.6';
import { EINGEBAUT } from '../shared/strecken/eingebaut.js?v=0.6';
import { makeStage, makeShoot } from '../werkstatt/buehne.js?v=0.6';
import { setupDrive } from '../werkstatt/fahren.js?v=0.6';
import { rechne } from '../werkstatt/fotofahrt.js?v=0.6';
import { store, konto, sync, rpc, SERVER, foto as holeFoto } from '../werkstatt/speicher.js?v=0.6';
import { ausText } from '../werkstatt/fotos.js?v=0.6';
import { setupKonto } from '../werkstatt/konto.js?v=0.6';
import { bestzeit, besteZeit } from '../werkstatt/bestzeit.js?v=0.6';
import { Duell } from './duell.js?v=0.6';
import { Raum } from './raum.js?v=0.6';
import { Leitung } from './leitung.js?v=0.6';
import { qrSvg } from './qr.js?v=0.6';

const $ = id => document.getElementById(id), stage = $('stage'), panel = $('panel'), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), TIPP = matchMedia('(pointer: coarse)').matches;
const zeit = ms => { const m = Math.floor(ms / 60000), s = (ms % 60000 / 1000).toFixed(2); return (m ? m + ':' + s.padStart(5, '0') : s).replace('.', ','); }, liste = k => { const l = store.get(k, []); return Array.isArray(l) ? l : []; };
let tt; const toast = t => { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('on'), 3600); };
const busy = t => { $('busy').hidden = !t; $('busy').children[1].style.setProperty('--p', '45%'); if (t) $('busy').children[0].textContent = t; };

// ---------- Bühne: vorn das eigene Auto auf der Matte, danach die Strecke ----------
const { renderer, env, scene, cam, orbit, resize: gross } = makeStage(stage), fahrt = new Duell(env); fahrt.scene.background = new THREE.Color('#17534a'); orbit.enableZoom = false; orbit.autoRotate = !matchMedia('(prefers-reduced-motion: reduce)').matches; orbit.autoRotateSpeed = 1.1; cam.position.set(9, 6.5, 12);
let ansicht = 'start', karte = null, welt = null, raum = null, sitz = null, zug = 0, model = null, need = true; const dirty = () => { need = true; };
const jobs = [], shoot = makeShoot({ renderer, env, stage, after: dirty }), portrait = (canvas, auto) => { jobs.push([canvas, auto]); dirty(); };

// ---------- Mein Auto ----------
const meinName = () => String(store.get('fahrer', null) || konto.name || '').slice(0, 16);
function autos() { const l = [], schon = new Set(), dazu = (a, q) => { const c = normalize(a), k = JSON.stringify(c); if (!schon.has(k)) { schon.add(k); l.push({ c, q }); } }; const e = store.get('entwurf', null); if (e) dazu(e, 'zuletzt in der Werkstatt'); liste('garage').forEach(a => dazu(a, 'aus deiner Garage')); PRESETS.forEach(a => dazu(a, 'fertiges Auto')); return l; }
let alle = autos(), nr = Math.max(0, alle.findIndex(a => JSON.stringify(a.c) === JSON.stringify(normalize(store.get('faehrt', alle[0].c)))));
const auto = () => (alle[nr] || alle[0]).c;
function nimm(i) { nr = (i + alle.length) % alle.length; store.set('faehrt', auto()); zeigeAuto(); raum?.setzeIch({ name: meinName() || (raum.host ? 'Gastgeber' : 'Gast'), auto: auto() }); if (raum?.gegner) raum.gegner.neuesAuto = true; if (welt) stelleAuf(); if (ansicht === 'raum') male(); }
function zeigeAuto() { model?.dispose(); model = buildCar(auto()); scene.add(model.group); $('aname').textContent = auto().name; $('aquelle').textContent = alle[nr].q; dirty(); }
$('vor').onclick = () => nimm(nr - 1); $('zur').onclick = () => nimm(nr + 1);
function autoWahl() {
  $('dtitel').textContent = 'Auto wählen'; $('dinhalt').innerHTML = `<div class="cars klein">${alle.map((a, i) => `<div class="carc"><button data-auto="${i}" aria-pressed="${i === nr}"><canvas></canvas><span>${esc(a.c.name)}</span></button></div>`).join('')}</div>`; $('dlg').showModal(); $('dinhalt').querySelectorAll('canvas').forEach((c, i) => portrait(c, alle[i].c));
}
$('dinhalt').addEventListener('click', e => { const b = e.target.closest('[data-auto]'); if (b) { nimm(+b.dataset.auto); $('dlg').close(); } const s = e.target.closest('[data-strecke]'); if (s) { $('dlg').close(); wechsleStrecke(s.dataset.strecke); } }); $('dclose').onclick = () => $('dlg').close(); $('kclose').onclick = () => $('kdlg').close(); for (const d of [$('dlg'), $('kdlg')]) d.addEventListener('click', e => { if (e.target === d) d.close(); });

// ---------- Strecken ----------
const eingebaut = id => { const e = EINGEBAUT.find(q => q.karte.id === id); return e && { ...normiere(e.karte), eingebaut: id }; }, meine = () => liste('strecken').map(normiere).filter(k => k.linie.length > 2 && k.foto.id), finde = id => eingebaut(id) || meine().find(k => k.id === id);
const leinwand = async blob => { const b = await createImageBitmap(blob), c = document.createElement('canvas'); c.width = b.width; c.height = b.height; c.getContext('2d').drawImage(b, 0, 0); b.close?.(); return c; }, bilder = new Map();
async function bildZu(k) {
  const id = k.eingebaut ? 'fest-' + k.eingebaut : k.foto.id; if (bilder.has(id)) return bilder.get(id); let blob;
  if (k.eingebaut) { const r = await fetch(new URL('../shared/strecken/' + EINGEBAUT.find(q => q.karte.id === k.eingebaut).bild, import.meta.url)); if (!r.ok) throw new Error('bild'); blob = await r.blob(); }
  else { blob = raum?.rolle === 'gast' || sitz?.rolle === 'gast' ? null : await holeFoto(k.foto.id); if (!blob && sitz) { const r = await rpc('td_raum_foto', { p_code: sitz.code, p_sitz: sitz.sitz }, false, 60000); if (r.ok) blob = ausText(r.data); } if (!blob) throw new Error('bild'); }
  const c = await leinwand(blob); if (bilder.size > 3) bilder.delete(bilder.keys().next().value); bilder.set(id, c); return c;
}
async function lade(k) {
  const mein = ++zug; busy('Strecke wird geladen'); try {
    const b = await bildZu(k); if (mein !== zug) return false; karte = { ...k, kanten: kantenArt(k) }; welt = rechne(karte); if (!welt?.kurve) throw new Error('strecke'); fahrt.setCar(auto()); fahrt.setFoto(b); fahrt.setKarte(karte, welt); stelleAuf(); return true;
  } catch (e) { console.error(e); if (mein === zug) toast(e.message === 'bild' ? 'Das Foto zu dieser Strecke ist gerade nicht erreichbar.' : 'Diese Strecke lässt sich nicht laden.'); return false; } finally { if (mein === zug) busy(''); }
}
// Fahren beide dasselbe Auto in derselben Farbe, wird das andere hier umlackiert, sonst verwechselt man sie
const farbig = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), nah = (a, b) => farbig(a).reduce((s, v, i) => s + Math.abs(v - farbig(b)[i]), 0) < 110;
function erkennbar(a) { const c = normalize(a), m = auto(); if (['front', 'mid', 'rear'].every(k => c.parts[k].id === m.parts[k].id) && nah(c.color.body, m.color.body)) c.color.body = ['#1f4fa3', '#f2b705', '#2e7d5b'].find(f => !nah(f, m.color.body)); return c; }
// Vor dem Rennen: ganze Strecke im Bild, beide Autos auf ihren Plätzen
function stelleAuf() {
  if (!welt || run.active) return; fahrt.setCar(auto()); const g = raum?.gegner?.da && raum.gegner.auto ? raum.gegner : null; if (g?.neuesAuto || !g !== !fahrt.anderer) { fahrt.setGegner(g && { name: g.name, auto: erkennbar(g.auto) }); if (g) g.neuesAuto = false; } if (g && fahrt.anderer) fahrt.anderer.name = g.name;
  const platz = raum && !raum.host ? 1 : 0, stell = (m, [x, z, y]) => { m.group.visible = true; m.group.rotation.set(0, y, 0, 'YXZ'); m.group.position.set(x, 0, z); }, A = raum ? fahrt.startplatz(platz).pose : fahrt.startPose(); stell(fahrt.model, A); if (fahrt.anderer) stell(fahrt.anderer.modell, fahrt.startplatz(1 - platz).pose); fahrt.sonne(A[0], A[1]); totale();
}
function totale() { if (!welt || run.active) return; const l = welt.kurve.p.map(p => F.toImage(welt.cal, p.x, 0, p.z)), us = l.map(p => p[0]), vs = l.map(p => p[1]), a = Math.min(...us), b = Math.max(...us), c = Math.min(...vs), d = Math.max(...vs), asp = stage.clientWidth / Math.max(1, stage.clientHeight); let w = (b - a) * 1.16, h = (d - c) * 1.24; if (w / h < asp) w = h * asp; else h = w / asp; const v = { x: (a + b) / 2 - w / 2, y: (c + d) / 2 - h / 2, w, h }, { W, H } = karte.foto; if (w <= W && h <= H) Object.assign(v, fahrt.imFoto(v)); else { v.x = w > W ? (W - w) / 2 : Math.max(0, Math.min(W - w, v.x)); v.y = h > H ? (H - h) / 2 : Math.max(0, Math.min(H - h, v.y)); } fahrt.setSicht(v); dirty(); }

// ---------- Anzeige rechts oder unten ----------
const kachel = (k, w = 'strecke') => { const z = besteZeit(k); return `<button data-${w}="${esc(k.id)}">${k.bild ? `<img alt="" src="${k.bild}">` : ''}<span>${esc(k.name)}<small>${z ? 'Bestzeit ' + zeit(z * 1000) : `${k.runden} ${k.runden === 1 ? 'Runde' : 'Runden'}`}</small></span></button>`; }, kacheln = () => { const m = meine(); return `<div class="strecken">${m.map(k => kachel(k)).join('')}${EINGEBAUT.map(e => kachel(eingebaut(e.karte.id))).join('')}</div>`; };
const zurueck = t => `<div><button class="chip" data-a="start">‹ ${t}</button></div>`, rundenwahl = () => karte.rund ? `<div class="runden"><button data-a="weniger" aria-label="Eine Runde weniger">−</button><b>${karte.runden} ${karte.runden === 1 ? 'Runde' : 'Runden'}</b><button data-a="mehr" aria-label="Eine Runde mehr">+</button></div>` : '';
function male() {
  $('wahl').hidden = ansicht !== 'start'; const fokus = document.activeElement?.id, y = panel.firstElementChild?.scrollTop || 0, merk = { code: $('code')?.value, name: $('fname')?.value }, war = panel.dataset.s; let h = '';
  if (ansicht === 'start') h = `<div class="spalte"><div class="stapel"><h2>Mit Code mitfahren</h2><form class="zeile" id="rein"><input class="feld codefeld" id="code" maxlength="7" placeholder="ABC234" aria-label="Code vom Freund" autocomplete="off" autocapitalize="characters" spellcheck="false"><button class="knopf p fest">Beitreten</button></form></div><div><h2>Strecke wählen</h2><p class="zart" style="margin:3px 0 12px">Allein üben oder einen Freund einladen.</p>${kacheln()}</div><div class="stapel"><a class="knopf" href="./werkstatt/strecken.html">Eigenen Schreibtisch fotografieren</a>${konto.name ? '' : '<button class="link" data-a="konto" style="justify-self:start">Anmelden, um deine Autos und Strecken zu laden</button>'}</div></div>`;
  if (ansicht === 'strecke' && karte) { const z = besteZeit(karte); h = `<div class="spalte">${zurueck('Alle Strecken')}<div><h2>${esc(karte.name)}</h2><p class="zart">${Math.round(welt.kurve.laenge / welt.k)} cm${karte.rund ? ' je Runde' : ' bis zum Ziel'}${z ? `, deine Bestzeit ${zeit(z * 1000)} s` : ''}</p></div>${rundenwahl()}<div class="stapel"><button class="knopf o" data-a="einladen">Freund einladen</button><button class="knopf" data-a="allein">Allein fahren</button></div><p class="zart">Jeder fährt auf seinem eigenen Gerät. Dein Freund braucht nur den Link oder den Code, kein Konto.</p></div>`; }
  if (ansicht === 'raum' && raum) h = raumAnsicht();
  panel.dataset.s = ansicht; panel.innerHTML = h; if (war === ansicht) { if (panel.firstElementChild) panel.firstElementChild.scrollTop = y; for (const [id, v] of [['code', merk.code], ['fname', merk.name]]) if ($(id) && v !== undefined) $(id).value = v; if (fokus) $(fokus)?.focus(); }
  if (ansicht === 'raum' && raum) { const c = panel.querySelectorAll('.fahrer canvas'); if (c[0]) portrait(c[0], auto()); if (c[1] && raum.gegner?.auto) portrait(c[1], erkennbar(raum.gegner.auto)); }
}
function raumAnsicht() {
  const g = raum.gegner, c = raum.code, geladen = raum.geladen === raum.v, gl = g?.da && g.v === raum.v, bereit = raum.startklar;
  const einladen = raum.host && !g ? `<div class="einladen"><p class="zart">Schick deinem Freund den Link oder sag ihm den Code.</p><div class="code6"><span>${c.slice(0, 3)}</span><span>${c.slice(3)}</span></div><div class="zeile"><button class="knopf p" data-a="teilen">Link teilen</button><button class="knopf" data-a="kopieren">Kopieren</button></div><details><summary class="zart" style="cursor:pointer">QR-Code zum Abfotografieren</summary><div class="qr" style="margin-top:10px">${qrSvg(link())}</div></details></div>` : '';
  const ich = `<div class="fahrer"><canvas></canvas><div><input id="fname" maxlength="16" aria-label="Dein Name" placeholder="Dein Name" value="${esc(meinName())}" autocomplete="off" spellcheck="false"><button class="link" data-a="auto">Auto wechseln</button></div><div class="p">${raum.stand[raum.host ? 0 : 1]}</div></div>`;
  const er = g ? `<div class="fahrer"><canvas></canvas><div><div class="n">${esc(g.name)}</div><div class="z">${!g.da ? 'gerade nicht verbunden' : !gl ? 'lädt die Strecke …' : `bereit${raum.rtt ? `, Leitung ${raum.rtt} ms` : ''}`}</div>${raum.host && !g.da ? '<button class="link" data-a="frei">Platz freigeben</button>' : ''}</div><div class="p">${raum.stand[raum.host ? 1 : 0]}</div></div>` : `<div class="fahrer offen">${raum.host ? 'Warte auf deinen Freund …' : 'Gastgeber ist gerade nicht da.'}</div>`;
  return `<div class="spalte">${einladen}<div class="stapel">${ich}${er}</div>${raum.steht ? '' : '<p class="warn" style="margin:0">Keine Verbindung. Ich versuche es weiter.</p>'}${karte ? `<div class="karte"><img alt="" src="${karte.bild || ''}"><div><b>${esc(karte.name)}</b>${raum.host ? '' : `<p class="zart">${karte.rund ? `${karte.runden} ${karte.runden === 1 ? 'Runde' : 'Runden'}` : 'Start bis Ziel'}</p>`}${raum.host ? '<div><button class="link" data-a="andere" style="padding:0;height:32px">Andere Strecke</button></div>' : ''}</div></div>${raum.host ? rundenwahl() : ''}` : ''}<div class="stapel">${raum.host ? `<button class="knopf o" data-a="los" ${bereit ? '' : 'disabled'}>${bereit ? 'Rennen starten' : !geladen ? 'Strecke lädt …' : !g ? 'Noch niemand da' : !g.da ? `${esc(g.name)} ist weg` : 'Gleich bereit …'}</button>` : `<p class="zart">${!geladen ? 'Die Strecke lädt …' : g?.da ? `${esc(g.name)} startet das Rennen.` : ''}</p>`}<button class="knopf" data-a="raus">${raum.host ? 'Raum schließen' : 'Raum verlassen'}</button></div></div>`;
}

// ---------- Bedienung ----------
const AKTION = {
  start() { ansicht = 'start'; karte = welt = null; zug++; busy(''); male(); groesse(); }, konto: () => $('kdlg').showModal(), auto: autoWahl, allein() { fahrt.plane(null); run.start(); }, einladen, los() { raum?.starte(); }, raus: verlasse,
  teilen: async () => { const d = { title: 'Tischdrift', text: `Fahr ein Rennen gegen mich! Code: ${raum.code}`, url: link() }; if (navigator.share && TIPP) { try { await navigator.share(d); } catch { /* abgebrochen */ } } else kopiere(); }, kopieren: () => kopiere(),
  andere() { $('dtitel').textContent = 'Andere Strecke'; $('dinhalt').innerHTML = `<div style="padding:4px 16px 20px">${kacheln()}</div>`; $('dlg').showModal(); }, mehr: () => runden(1), weniger: () => runden(-1), frei() { rpc('td_raum_raus', { p_code: raum.code, p_sitz: sitz.sitz, p_gast: true }).catch(() => {}); raum.gegner = null; stelleAuf(); male(); },
};
async function kopiere() { try { await navigator.clipboard.writeText(link()); toast('Link kopiert'); } catch { toast('Kopieren geht hier nicht. Sag den Code einfach an.'); } }
const link = () => `${location.origin}${location.pathname}?r=${raum.code}`;
panel.addEventListener('click', async e => { const b = e.target.closest('button'), d = b?.dataset; if (!d || b.disabled) return; if (d.a) return AKTION[d.a]?.(); if (d.strecke) { const k = finde(d.strecke); if (k && await lade(k)) { ansicht = 'strecke'; male(); groesse(); } } });
panel.addEventListener('submit', e => { e.preventDefault(); const c = $('code').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length !== 6) return toast('Der Code hat 6 Zeichen.'); beitreten(c); });
panel.addEventListener('change', e => { if (e.target.id === 'fname') { store.set('fahrer', e.target.value.trim().slice(0, 16)); raum?.setzeIch({ name: meinName() || (raum.host ? 'Gastgeber' : 'Gast'), auto: auto() }); } });
panel.addEventListener('keydown', e => { if (e.target.id === 'fname' && e.key === 'Enter') e.target.blur(); });
let rt; async function runden(d) { karte.runden = Math.max(1, Math.min(9, karte.runden + d)); fahrt.karte.runden = karte.runden; male(); if (raum?.host) { clearTimeout(rt); raum.geladen = 0; rt = setTimeout(async () => { const r = await rpc('td_raum_karte', { p_code: raum.code, p_sitz: sitz.sitz, p_karte: paket(karte) }).catch(() => null); if (!r?.ok) return toast('Das hat nicht geklappt. Prüf deine Verbindung.'); raum.geladen = r.v; raum.neueStrecke(r.v); raum.meldeMich(); }, 700); } }
async function wechsleStrecke(id) { const k = finde(id); if (!k || !raum?.host) return; busy('Strecke wird gewechselt'); const r = await hochladen(k, p => rpc('td_raum_karte', { p_code: raum.code, p_sitz: sitz.sitz, p_karte: p })); if (!r) return busy(''); raum.geladen = 0; raum.neueStrecke(r.v); if (await lade(k)) raum.setzeGeladen(r.v); male(); }

// ---------- Raum ----------
const paket = k => k.eingebaut ? JSON.stringify({ eingebaut: k.eingebaut, runden: k.runden }) : JSON.stringify(k), auspacken = t => { const o = JSON.parse(t); if (o.eingebaut) { const k = eingebaut(o.eingebaut); if (k && o.runden) k.runden = Math.max(1, Math.min(9, o.runden | 0)); return k; } return normiere(o); };
const token = () => store.get('konto', null)?.token || null, FEHLER = { auth: 'Melde dich an, um auf deine eigene Strecke einzuladen.', weg: 'Diesen Raum gibt es nicht oder nicht mehr. Prüf den Code.', voll: 'In diesem Raum sind schon zwei Fahrer.', foto: 'Das Foto dieser Strecke ist noch nicht online. Speichere sie in der Werkstatt noch einmal.' };
// Eigene Strecke: erst muss ihr Foto online sein, dann der Raum
async function hochladen(k, ruf) {
  try {
    if (!k.eingebaut && !token()) { toast(FEHLER.auth); $('kdlg').showModal(); return null; } let r = await ruf(paket(k)); if (r.err === 'foto') { await sync(); r = await ruf(paket(k)); }
    if (r.ok) return r; if (r.err === 'auth') $('kdlg').showModal(); toast(FEHLER[r.err] || 'Das hat nicht geklappt. Versuch es gleich noch einmal.'); return null;
  } catch (e) { toast(/ 404$/.test(e.message) ? 'Das Rennen zu zweit wird gerade freigeschaltet. Versuch es später noch einmal.' : 'Der Server ist gerade nicht erreichbar. Prüf deine Verbindung.'); return null; }
}
async function einladen() { const k = karte; busy('Raum wird geöffnet'); const r = await hochladen(k, p => rpc('td_raum_neu', { p_token: k.eingebaut ? null : token(), p_karte: p })); busy(''); if (r) betrete({ ...r, rolle: 'host' }, k); }
async function beitreten(code) {
  if (raum) return; const alt = store.get('sitze', {})[code]; busy('Raum wird gesucht'); try { const r = await rpc('td_raum_rein', { p_code: code, p_sitz: alt || null }); busy(''); if (!r.ok) { toast(FEHLER[r.err] || 'Das hat nicht geklappt.'); history.replaceState(null, '', location.pathname); return; } const k = auspacken(r.karte); if (!k) return toast('Diese Strecke kennt deine Seite noch nicht. Lade sie neu.'); betrete(r, k); }
  catch (e) { console.error(e); busy(''); toast('Der Server ist gerade nicht erreichbar. Prüf deine Verbindung.'); }
}
async function betrete(r, k) {
  sitz = { code: r.code, sitz: r.sitz, rolle: r.rolle }; const alt = store.get('sitze', {}), l = Object.entries({ ...alt, [r.code]: r.sitz }).slice(-6); store.set('sitze', Object.fromEntries(l)); history.replaceState(null, '', '?r=' + r.code);
  raum = new Raum({ daten: { code: r.code, rolle: r.rolle, v: r.v }, ich: { name: meinName() || (r.rolle === 'host' ? 'Gastgeber' : 'Gast'), auto: auto() }, leitung: (auf, zustand) => new Leitung({ url: SERVER.url, key: SERVER.key, kanal: r.kanal, auf, zustand }), melde: vomRaum }); ansicht = 'raum'; karte = welt = null; male(); groesse(); await holeStrecke(k, r.v);
}
async function holeStrecke(k, v) { if (await lade(k) && raum && raum.v === v) { raum.setzeGeladen(v); male(); } }
let malt = false; function vomRaum(was, x) {
  if (was === 'meldung') return void fahrt.empfange(x);
  if (was === 'neu') { if (run.active) { ergebnis(); return; } if (!malt) { malt = true; setTimeout(() => { malt = false; if (!raum || run.active) return; if (!raum.host && raum.steht && raum.gegner && !raum.gegner.da) nochOffen(); if (welt && (raum.gegner?.neuesAuto || !(raum.gegner?.da && raum.gegner.auto) !== !fahrt.anderer)) stelleAuf(); male(); }, 60); } return; }
  if (was === 'start') { $('dlg').close(); const g = raum.gegner; if (g?.auto && (g.neuesAuto || !fahrt.anderer)) { fahrt.setGegner({ name: g.name, auto: erkennbar(g.auto) }); g.neuesAuto = false; } if (fahrt.anderer) fahrt.anderer.name = g.name; const rm = raum; fahrt.plane({ platz: x.platz, uhr: () => rm.rennzeit, sende: d => rm.meldung(d) }); $('ergebnis').hidden = true; if (run.active) { fahrt.px0 = null; fahrt.start(); } else run.start(); return; }
  if (was === 'stopp') { run.ende(); toast('Dein Freund hat nicht geantwortet. Versuch es noch einmal.'); return; }
  if (was === 'strecke') { run.ende(); neueStrecke(); return; }
  if (was === 'gastweg') { rpc('td_raum_raus', { p_code: raum.code, p_sitz: sitz.sitz, p_gast: true }).catch(() => {}); toast('Dein Freund hat den Raum verlassen.'); if (!run.active) { stelleAuf(); male(); } return; }
  if (was === 'zu') { toast('Der Gastgeber hat den Raum geschlossen.'); aufraeumen(); }
}
async function neueStrecke() { try { const r = await rpc('td_raum_rein', { p_code: sitz.code, p_sitz: sitz.sitz }); if (!r.ok) return toast(FEHLER[r.err] || 'Die neue Strecke kam nicht an.'); const k = auspacken(r.karte); if (k && raum) { raum.v = r.v; await holeStrecke(k, r.v); } } catch { toast('Die neue Strecke kam nicht an.'); } }
// Gastgeber weg: gibt es den Raum überhaupt noch?
let gefragt = 0; async function nochOffen() { if (Date.now() - gefragt < 20000) return; gefragt = Date.now(); const m = raum; try { const r = await rpc('td_raum_rein', { p_code: sitz.code, p_sitz: sitz.sitz }); if (raum === m && r.err === 'weg') { toast('Den Raum gibt es nicht mehr.'); m.schliesse(false); aufraeumen(); } } catch { /* später wieder */ } }
function verlasse() { if (!raum) return; rpc('td_raum_raus', { p_code: raum.code, p_sitz: sitz.sitz }, true).catch(() => {}); raum.schliesse(); const s = store.get('sitze', {}); delete s[raum.code]; store.set('sitze', s); aufraeumen(); }
function aufraeumen() { run.ende(); raum = sitz = null; fahrt.setGegner(null); fahrt.plane(null); history.replaceState(null, '', location.pathname); AKTION.start(); }
addEventListener('pagehide', () => raum?.kurzWeg()); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && raum) { raum.leitung.netz(); raum.meldeMich(true); raum.sende('wer'); } });

// ---------- Rennen ----------
let wach = null; const wachbleiben = async an => { try { if (an) wach = await navigator.wakeLock?.request('screen'); else { await wach?.release(); wach = null; } } catch { /* egal */ } };
const run = setupDrive({ stage, renderer, env, getCar: auto, welt: () => fahrt,
  onStart() { jobs.length = 0; const D = fahrt.duell; if (D) { fahrt.onZiel = r => { raum?.ziel(r.zeit); ergebnis(); }; $('hint').textContent = TIPP ? 'Lenken tippen und los, Gas kommt von selbst' : 'Pfeiltasten fahren, Leertaste driften, Z zurück auf die Strecke'; } else { bestzeit(fahrt, karte, auto()); $('hint').textContent = TIPP ? 'Lenken tippen und los, Gas kommt von selbst' : 'Pfeiltasten fahren, Leertaste driften, R neu starten'; } $('end').textContent = D ? 'Aufgeben' : 'Fertig'; $('retten').style.left = D ? '124px' : ''; fahrt.px0 = null; fahrt.setModus(true); fahrt.setSicht(fahrt.sicht); groesse(); wachbleiben(true); },
  onEnd() { if (fahrt.duell) raum?.aufgeben(); fahrt.geistModell?.dispose(); fahrt.geistModell = null; fahrt.setModus(false); fahrt.phase = 'frei'; fahrt.plane(null); fahrt.model.body.rotation.set(0, 0, 0); $('ergebnis').hidden = true; $('schild').hidden = true; wachbleiben(false); if (welt) { fahrt.setKarte(karte, welt); setTimeout(() => { stelleAuf(); male(); groesse(); }); } } });
function ergebnis() {
  const r = raum?.rennen, e = $('ergebnis'); if (!r || !run.active || !fahrt.duell) return; if (fahrt.anderer) fahrt.anderer.fertig = r.seine; if (!r.meine) { e.hidden = true; return; } const g = raum.gegner, er = g?.name || fahrt.anderer?.name || 'Der andere', offen = r.laeuft, ich = meinName() || 'Du', s = r.sieger, vorn = offen ? r.erster || !r.seine : s !== 'er';
  const zeilen = [{ n: ich, t: r.meine, ich: true }, { n: er, t: r.seine }].sort((a, b) => (a.t || 1e12) - (b.t || 1e12)), titel = offen ? r.erster ? 'Erster!' : 'Im Ziel' : s === 'beide' ? 'Unentschieden' : s === 'ich' ? 'Gewonnen!' : 'Zweiter Platz';
  const html = `<h2 id="etitel">${titel}</h2><ol>${zeilen.map((z, i) => `<li><b>${i + 1}</b><span>${esc(z.n)}</span><i>${z.t ? zeit(z.t) + ' s' : offen ? 'fährt noch …' : 'nicht im Ziel'}${i && z.t ? `<small>+${zeit(z.t - zeilen[0].t)}</small>` : ''}</i></li>`).join('')}</ol>${offen ? '' : `<p class="stand">Spielstand ${esc(ich)} ${raum.stand[raum.host ? 0 : 1]} : ${raum.stand[raum.host ? 1 : 0]} ${esc(er)}</p><div class="zeile"><button class="knopf p" data-e="noch" ${raum.bereit || !g?.da ? 'disabled' : ''}>${raum.bereit ? `Warte auf ${esc(er)} …` : 'Revanche'}</button><button class="knopf" data-e="raum">Zum Raum</button></div>${g?.bereit && !raum.bereit ? `<p class="zart">${esc(er)} will eine Revanche.</p>` : !g?.da ? `<p class="zart">${esc(er)} ist gerade nicht verbunden.</p>` : ''}`}`;
  if (e.dataset.h !== html) { e.dataset.h = html; e.innerHTML = html; } if (e.hidden) { e.hidden = false; } void vorn;
}
$('ergebnis').addEventListener('click', e => { const w = e.target.closest('[data-e]')?.dataset.e; if (w === 'noch') { raum?.revanche(); ergebnis(); } if (w === 'raum') run.ende(); });
function beschilder() { const s = fahrt.duell && fahrt.phase !== 'bereit' ? fahrt.schild() : null, el = $('schild'); el.hidden = !s || !$('ergebnis').hidden; if (el.hidden) return; const n = fahrt.anderer.name; if (el.firstChild.textContent !== n) el.firstChild.textContent = n; el.classList.toggle('rand', s.rand); el.style.setProperty('--w', s.winkel + 'rad'); const w = stage.clientWidth, h = stage.clientHeight, rand = s.rand ? el.firstChild.offsetWidth / 2 + 8 : 0; el.style.transform = `translate(${Math.max(rand, Math.min(w - rand, s.x * w))}px, ${Math.min(h - (s.rand && TIPP ? 140 : 0), s.y * h)}px)`; }

// ---------- Takt ----------
function groesse() { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; gross(); renderer.setPixelRatio(Math.min(devicePixelRatio || 1, run.active ? 1.75 : 2)); fahrt.aspekt = w / h; if (!run.active && welt) totale(); bild(); }
const bild = () => { need = false; if (run.active) return; if (ansicht === 'start' || !welt) renderer.render(scene, cam); else renderer.render(fahrt.scene, fahrt.camera); };
new ResizeObserver(groesse).observe(stage); orbit.addEventListener('change', dirty); let lt = 0;
function takt(t) {
  requestAnimationFrame(takt); const dt = Math.min(.05, (t - lt) / 1000 || 0); lt = t; if (run.active) { run.frame(dt); beschilder(); return; }
  if (jobs.length) { const [c, a] = jobs.shift(); if (c.isConnected) { const m = buildCar(a, { shadows: false }); shoot(c, m.group, new THREE.Box3().setFromObject(m.group)); m.dispose(); } } if (ansicht === 'start') orbit.update(); if (need) bild();
}
store.listen(w => { if (w.has('garage') || w.has('entwurf')) { const j = JSON.stringify(auto()); alle = autos(); nr = Math.max(0, alle.findIndex(a => JSON.stringify(a.c) === j)); if (!run.active) zeigeAuto(); } if (!run.active && (ansicht === 'start' || w.size)) male(); });
setupKonto({ toast, open: () => $('kdlg').showModal(), vor: $('konto-auf'), platz: $('mine'), knopf: $('konto-auf'), dlg: $('kdlg') }); $('konto-auf').addEventListener('click', () => { if (!$('kdlg').open) $('kdlg').showModal(); });
zeigeAuto(); male(); groesse(); requestAnimationFrame(takt); const rein = new URLSearchParams(location.search).get('r'); if (rein) beitreten(rein.toUpperCase());
else { const s = finde(new URLSearchParams(location.search).get('s')); if (s) { history.replaceState(null, '', location.pathname); lade(s).then(ok => { if (ok) { ansicht = 'strecke'; male(); groesse(); } }); } } // aus der Werkstatt hierher
window.spiel = { fahrt, run, renderer, get raum() { return raum; }, get karte() { return karte; }, get welt() { return welt; }, get ansicht() { return ansicht; } };
