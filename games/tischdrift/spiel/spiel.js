// Tischdrift: das Spiel selbst. Auto wählen, Strecke wählen, allein fahren oder einen Freund per Code einladen.
import * as THREE from '../lib/three.module.min.js';
import { buildCar, normalize, PRESETS } from '../shared/car.js?v=0.8';
import { normiere, kantenArt } from '../shared/karte.js?v=0.8';
import * as F from '../shared/foto.js?v=0.8';
import { EINGEBAUT } from '../shared/strecken/eingebaut.js?v=0.8';
import { makeStage, makeShoot } from '../werkstatt/buehne.js?v=0.8';
import { setupDrive, TIPPS } from '../werkstatt/fahren.js?v=0.8';
import { ZIELE, zahl } from '../shared/driftpunkte.js?v=0.8';
import { rechne } from '../werkstatt/fotofahrt.js?v=0.8';
import { store, konto, sync, rpc, SERVER, foto as holeFoto } from '../werkstatt/speicher.js?v=0.8';
import { ausText, hole } from '../werkstatt/fotos.js?v=0.8';
import { setupKonto } from '../werkstatt/konto.js?v=0.8';
import { bestzeit, besteZeit, kennung } from '../werkstatt/bestzeit.js?v=0.8';
import { Duell } from './duell.js?v=0.8';
import { Raum } from './raum.js?v=0.8';
import { Leitung } from './leitung.js?v=0.8';
import { qrSvg } from './qr.js?v=0.8';
import { inApp, ANDROID, APK, VERSION, teile, kopiere, adresse, neuere, appLink } from './app.js?v=0.8';
import * as R from './rangliste.js?v=0.8';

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

// ---------- Spielart: Rennen über Runden oder Drift-Modus bis zu einer Punktzahl (0 = Rennen) ----------
const modus = () => { const m = store.get('modus', null); return m?.an && ZIELE.includes(m.ziel) ? m.ziel : 0; }, driftziel = () => { const z = store.get('modus', null)?.ziel; return ZIELE.includes(z) ? z : ZIELE[1]; };

// ---------- Strecken ----------
const eingebaut = id => { const e = EINGEBAUT.find(q => q.karte.id === id); return e && { ...normiere(e.karte), eingebaut: id }; }, meine = () => liste('strecken').map(normiere).filter(k => k.linie.length > 2 && k.foto.id), schluessel = k => k.von ? 'f-' + k.geteilt : k.id, finde = id => !id ? null : id.startsWith('f-') ? R.freunde().find(k => schluessel(k) === id) : eingebaut(id) || meine().find(k => k.id === id);
const leinwand = async blob => { const b = await createImageBitmap(blob), c = document.createElement('canvas'); c.width = b.width; c.height = b.height; c.getContext('2d').drawImage(b, 0, 0); b.close?.(); return c; }, bilder = new Map();
async function bildZu(k) {
  const id = k.eingebaut ? 'fest-' + k.eingebaut : k.foto.id; if (bilder.has(id)) return bilder.get(id); let blob;
  if (k.eingebaut) { const r = await fetch(new URL('../shared/strecken/' + EINGEBAUT.find(q => q.karte.id === k.eingebaut).bild, import.meta.url)); if (!r.ok) throw new Error('bild'); blob = await r.blob(); }
  else if (k.geteilt) { blob = await hole(k.foto.id); if (!blob) { const n = await R.holeStrecke(k.geteilt); blob = n && await hole(n.foto.id); } if (!blob) throw new Error('bild'); }
  else { blob = raum?.rolle === 'gast' || sitz?.rolle === 'gast' ? null : await holeFoto(k.foto.id); if (!blob && sitz) { const r = await rpc('td_raum_foto', { p_code: sitz.code, p_sitz: sitz.sitz }, false, 60000); if (r.ok) blob = ausText(r.data); } if (!blob) throw new Error('bild'); }
  const c = await leinwand(blob); if (bilder.size > 3) bilder.delete(bilder.keys().next().value); bilder.set(id, c); return c;
}
async function lade(k) {
  const mein = ++zug; busy('Strecke wird geladen'); try {
    const b = await bildZu(k); if (mein !== zug) return false; karte = { ...k, kanten: kantenArt(k), drift: !k.rund ? 0 : raum || sitz ? k.drift || 0 : modus() }; k.drift = karte.drift; welt = rechne(karte); if (!welt?.kurve) throw new Error('strecke'); fahrt.setCar(auto()); fahrt.setFoto(b); fahrt.setKarte(karte, welt); stelleAuf(); return true;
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
const kachel = (k, w = 'strecke') => { const z = besteZeit(k); return `<button data-${w}="${esc(schluessel(k))}">${k.bild ? `<img alt="" src="${k.bild}">` : ''}<span>${esc(k.name)}<small>${k.von ? `von ${esc(k.von)}${z ? ', ' : ''}` : ''}${z ? (k.von ? zeit(z * 1000) + ' s' : 'Bestzeit ' + zeit(z * 1000)) : k.von ? '' : `${k.runden} ${k.runden === 1 ? 'Runde' : 'Runden'}`}</small></span></button>`; }, kacheln = () => { const m = meine(); return `<div class="strecken">${m.map(k => kachel(k)).join('')}${R.freunde().map(k => kachel(k)).join('')}${EINGEBAUT.map(e => kachel(eingebaut(e.karte.id))).join('')}</div>`; };
const zurueck = t => `<div><button class="chip" data-a="start">‹ ${t}</button></div>`, spielart = () => karte.rund ? `<div class="stapel"><div class="spielart" role="group" aria-label="Spielart"><button data-a="rennen" aria-pressed="${!karte.drift}">Rennen</button><button data-a="driften" aria-pressed="${!!karte.drift}">Drift-Modus</button></div>${rundenwahl()}${karte.drift ? `<p class="zart">Wer zuerst ${zahl(karte.drift)} Driftpunkte hat, gewinnt. Lange Drifts zählen mehrfach, ein Stoß kostet die laufenden Punkte.</p>` : ''}</div>` : '',
  rundenwahl = () => karte.drift ? `<div class="runden breit"><button data-a="weniger" aria-label="Weniger Punkte" ${karte.drift === ZIELE[0] ? 'disabled' : ''}>−</button><b>${zahl(karte.drift)} Punkte</b><button data-a="mehr" aria-label="Mehr Punkte" ${karte.drift === ZIELE.at(-1) ? 'disabled' : ''}>+</button></div>` : karte.rund ? `<div class="runden"><button data-a="weniger" aria-label="Eine Runde weniger">−</button><b>${karte.runden} ${karte.runden === 1 ? 'Runde' : 'Runden'}</b><button data-a="mehr" aria-label="Eine Runde mehr">+</button></div>` : '';
// ---------- Rangliste ----------
let rang = null, jagd = null, neu = ''; neuere().then(v => { neu = v; if (v && ansicht === 'start') male(); });
async function ladeRang() { const k = karte, b = k && R.brett(k); if (!b) { rang = null; return; } if (rang?.b !== b) rang = { b }; rang.laedt = true; try { const d = await R.rangliste(k, meinName()); if (rang?.b === b) Object.assign(rang, { d, fehler: false }); } catch { if (rang?.b === b) rang.fehler = true; } if (rang?.b === b) { rang.laedt = false; if (ansicht === 'strecke' && !run.active) male(); } }
function rangHtml() {
  const r = rang; if (!karte.eingebaut && !R.codeZu(karte)) return `<div class="rang"><h3>Rangliste</h3><p class="zart">Teile diese Strecke, dann fahren deine Freunde sie auf Zeit und ihr steht zusammen in der Rangliste.</p><button class="knopf" data-a="strecketeilen">Strecke teilen</button></div>`;
  const l = r?.d?.liste || [], frage = !meinName() ? '<form class="zeile" id="name-rein"><input class="feld" id="fname" maxlength="16" placeholder="Dein Name" aria-label="Dein Name für die Rangliste" autocomplete="off" spellcheck="false"><button class="knopf p fest">Eintragen</button></form>' : '';
  return `<div class="rang"><h3>Rangliste</h3>${karte.drift ? `<p class="zart">Zeit bis ${zahl(karte.drift)} Driftpunkte</p>` : ''}${frage}${l.length ? `<ol>${l.map((z, i) => `<li class="${z.ich ? 'ich' : ''}"><button data-geist="${z.nr}" ${z.g ? '' : 'disabled'}><b>${i + 1}</b><span>${esc(z.n)}</span><i>${zeit(z.ms)}</i></button></li>`).join('')}${r.d.ich && r.d.ich.platz > l.length ? `<li class="ich"><button disabled><b>${r.d.ich.platz}</b><span>${esc(meinName())}</span><i>${zeit(r.d.ich.ms)}</i></button></li>` : ''}</ol><p class="zart">${l.some(z => z.g) ? 'Tipp auf einen Namen, um gegen seinen Geist zu fahren.' : ''}</p>` : `<p class="zart">${r?.fehler ? 'Die Rangliste ist gerade nicht erreichbar. Deine Bestzeit wird später nachgetragen.' : r?.d ? 'Noch keine Zeit. Fahr die erste!' : 'Lädt …'}</p>`}</div>`;
}
async function jage(nr) { busy('Geist wird geholt'); try { const g = await R.holeGeist(nr); busy(''); if (!g) return toast('Dieser Geist ist nicht mehr da.'); jagd = { ...g, auto: g.auto ? normalize(g.auto) : null }; fahrt.plane(null); run.start(); } catch { busy(''); toast('Der Geist ließ sich nicht laden.'); } }
async function eintragen() { const k = karte; if (!meinName()) { fahrt.zusatz = 'für die Rangliste fehlt dein Name'; return; } if (!R.brett(k)) return; try { const d = await R.eintragen(k, meinName()); if (d) { rang = { b: R.brett(k), d }; if (d.ich) fahrt.zusatz = `Platz ${d.ich.platz} von ${d.zahl}`; } } catch { fahrt.zusatz = 'die Rangliste ist gerade nicht erreichbar'; } }
async function teileStrecke() {
  let code = R.codeZu(karte); if (!karte.von) { busy('Strecke wird geteilt'); try { const r = await R.teileStrecke(finde(karte.id) || karte); busy(''); if (!r.ok) { toast(FEHLER[r.err] || 'Das hat nicht geklappt.'); if (r.err === 'auth') $('kdlg').showModal(); return; } code = r.code; } catch { busy(''); return toast('Der Server ist gerade nicht erreichbar. Prüf deine Verbindung.'); } male(); ladeRang(); }
  const w = await teile({ text: `Fahr meine Strecke „${karte.name}“ auf Zeit! Code: ${code}`, url: `${adresse()}?t=${code}` }); if (w === 'kopiert') toast('Link kopiert');
}
async function nimmStrecke(code) { busy('Strecke wird geholt'); try { const k = await R.holeStrecke(code); busy(''); if (!k) return false; const eigen = Object.entries(store.get('geteilt', {})).find(([, c]) => c === k.geteilt), e = eigen && finde(eigen[0]); if (!e) R.merke(k); await oeffne(e || k); return true; } catch (x) { console.error(x); busy(''); toast('Der Server ist gerade nicht erreichbar. Prüf deine Verbindung.'); return true; } }
async function oeffne(k) {
  if (k.geteilt && k.von) { const n = await Promise.race([R.holeStrecke(k.geteilt).catch(() => undefined), new Promise(f => setTimeout(f, 2500))]); if (n === null) toast('Diese Strecke wird nicht mehr geteilt.'); else if (n && kennung(n) !== kennung(k)) { R.merke(n); k = n; } } // neueste Fassung, ohne Netz die gemerkte
  if (await lade(k)) { ansicht = 'strecke'; male(); groesse(); ladeRang(); }
}
function male() {
  $('wahl').hidden = ansicht !== 'start'; const fokus = document.activeElement?.id, y = panel.firstElementChild?.scrollTop || 0, merk = { code: $('code')?.value, name: $('fname')?.value }, war = panel.dataset.s; let h = '';
  if (ansicht === 'start') h = `<div class="spalte"><div class="stapel"><h2>Code vom Freund</h2><form class="zeile" id="rein"><input class="feld codefeld" id="code" maxlength="7" placeholder="ABC234" aria-label="Code vom Freund" autocomplete="off" autocapitalize="characters" spellcheck="false"><button class="knopf p fest">Los</button></form></div><div><h2>Strecke wählen</h2><p class="zart" style="margin:3px 0 12px">Auf Zeit für die Rangliste oder live gegen einen Freund.</p>${kacheln()}</div><div class="stapel"><a class="knopf" href="./werkstatt/strecken.html">Eigenen Schreibtisch fotografieren</a>${konto.name ? '' : '<button class="link" data-a="konto" style="justify-self:start">Anmelden, um deine Autos und Strecken zu laden</button>'}</div><div class="stapel">${neu ? `<a class="knopf p" href="${APK}" target="_blank" rel="noopener">Neue Fassung ${neu} laden</a>` : ''}<button class="knopf" data-a="weitersagen">${inApp ? 'App an Freunde schicken' : ANDROID ? 'Android-App laden' : 'Android-App weitergeben'}</button><p class="zart">Version ${VERSION}</p></div></div>`;
  if (ansicht === 'strecke' && karte) { const z = besteZeit(karte), code = R.codeZu(karte); h = `<div class="spalte">${zurueck('Alle Strecken')}<div><h2>${esc(karte.name)}</h2><p class="zart">${karte.von ? `von ${esc(karte.von)}, ` : ''}${Math.round(welt.kurve.laenge / welt.k)} cm${karte.rund ? ' je Runde' : ' bis zum Ziel'}${z ? `, deine Bestzeit ${zeit(z * 1000)} s${karte.drift ? ` bis ${zahl(karte.drift)} Punkte` : ''}` : ''}</p></div>${spielart()}<div class="stapel"><button class="knopf o" data-a="allein">${karte.drift ? 'Allein driften' : 'Auf Zeit fahren'}</button><button class="knopf" data-a="einladen">Live gegen einen Freund</button></div>${rangHtml()}${karte.eingebaut ? '' : `<div class="stapel">${code ? `<div class="einladen"><p class="zart">Mit diesem Code fährt jeder diese Strecke und steht mit in der Rangliste.</p><div class="code6 klein"><span>${code.slice(0, 3)}</span><span>${code.slice(3)}</span></div><button class="knopf p" data-a="strecketeilen">Link teilen</button></div>` : ''}${karte.von ? '<button class="link" data-a="vergessen" style="justify-self:start">Strecke aus meiner Liste entfernen</button>' : ''}</div>`}</div>`; }
  if (ansicht === 'raum' && raum) h = raumAnsicht();
  panel.dataset.s = ansicht; panel.innerHTML = h; if (war === ansicht) { if (panel.firstElementChild) panel.firstElementChild.scrollTop = y; for (const [id, v] of [['code', merk.code], ['fname', merk.name]]) if ($(id) && v !== undefined) $(id).value = v; if (fokus) $(fokus)?.focus(); }
  if (ansicht === 'raum' && raum) { const c = panel.querySelectorAll('.fahrer canvas'); if (c[0]) portrait(c[0], auto()); if (c[1] && raum.gegner?.auto) portrait(c[1], erkennbar(raum.gegner.auto)); }
}
function raumAnsicht() {
  const g = raum.gegner, c = raum.code, geladen = raum.geladen === raum.v, gl = g?.da && g.v === raum.v, bereit = raum.startklar;
  const einladen = raum.host && !g ? `<div class="einladen"><p class="zart">Schick deinem Freund den Link oder sag ihm den Code.</p><div class="code6"><span>${c.slice(0, 3)}</span><span>${c.slice(3)}</span></div><div class="zeile"><button class="knopf p" data-a="teilen">Link teilen</button><button class="knopf" data-a="kopieren">Kopieren</button></div><details><summary class="zart" style="cursor:pointer">QR-Code zum Abfotografieren</summary><div class="qr" style="margin-top:10px">${qrSvg(link())}</div></details></div>` : '';
  const ich = `<div class="fahrer"><canvas></canvas><div><input id="fname" maxlength="16" aria-label="Dein Name" placeholder="Dein Name" value="${esc(meinName())}" autocomplete="off" spellcheck="false"><button class="link" data-a="auto">Auto wechseln</button></div><div class="p">${raum.stand[raum.host ? 0 : 1]}</div></div>`;
  const er = g ? `<div class="fahrer"><canvas></canvas><div><div class="n">${esc(g.name)}</div><div class="z">${!g.da ? 'gerade nicht verbunden' : g.fremd ? 'hat eine andere Fassung des Spiels' : !gl ? 'lädt die Strecke …' : `bereit${raum.rtt ? `, Leitung ${raum.rtt} ms` : ''}`}</div>${raum.host && !g.da ? '<button class="link" data-a="frei">Platz freigeben</button>' : ''}</div><div class="p">${raum.stand[raum.host ? 1 : 0]}</div></div>` : `<div class="fahrer offen">${raum.host ? 'Warte auf deinen Freund …' : 'Gastgeber ist gerade nicht da.'}</div>`;
  return `<div class="spalte">${einladen}<div class="stapel">${ich}${er}</div>${raum.steht ? '' : '<p class="warn" style="margin:0">Keine Verbindung. Ich versuche es weiter.</p>'}${g?.da && g.fremd ? '<p class="warn" style="margin:0">Ihr habt verschiedene Fassungen des Spiels. Holt euch beide die neueste App oder ladet die Seite neu.</p>' : ''}${karte ? `<div class="karte"><img alt="" src="${karte.bild || ''}"><div><b>${esc(karte.name)}</b>${raum.host ? '' : `<p class="zart">${karte.drift ? `Drift-Modus: Wer zuerst ${zahl(karte.drift)} Punkte hat, gewinnt` : karte.rund ? `${karte.runden} ${karte.runden === 1 ? 'Runde' : 'Runden'}` : 'Start bis Ziel'}</p>`}${raum.host ? '<div><button class="link" data-a="andere" style="padding:0;height:32px">Andere Strecke</button></div>' : ''}</div></div>${raum.host ? spielart() : ''}` : ''}<div class="stapel">${raum.host ? `<button class="knopf o" data-a="los" ${bereit ? '' : 'disabled'}>${bereit ? 'Rennen starten' : !geladen ? 'Strecke lädt …' : !g ? 'Noch niemand da' : !g.da ? `${esc(g.name)} ist weg` : g.fremd ? 'Verschiedene Fassungen' : 'Gleich bereit …'}</button>` : `<p class="zart">${!geladen ? 'Die Strecke lädt …' : g?.da ? `${esc(g.name)} startet das Rennen.` : ''}</p>`}<button class="knopf" data-a="raus">${raum.host ? 'Raum schließen' : 'Raum verlassen'}</button></div></div>`;
}

// ---------- Bedienung ----------
const AKTION = {
  start() { ansicht = 'start'; karte = welt = null; zug++; busy(''); male(); groesse(); }, konto: () => $('kdlg').showModal(), auto: autoWahl, allein() { jagd = null; fahrt.plane(null); run.start(); }, strecketeilen: teileStrecke, vergessen() { R.vergiss(karte.geteilt); AKTION.start(); },
  async weitersagen() { if (!inApp && ANDROID) { location.href = APK; return; } const w = await teile({ text: 'Tischdrift: Driftrennen auf deinem eigenen Schreibtisch, als Android-App:', url: APK }); if (w === 'kopiert') toast('Link zur App kopiert'); }, einladen, los() { raum?.starte(); }, raus: verlasse,
  async teilen() { const w = await teile({ text: `Fahr ein Rennen gegen mich! Code: ${raum.code}`, url: link() }); if (w === 'kopiert') toast('Link kopiert'); }, async kopieren() { toast(await kopiere(link()) ? 'Link kopiert' : 'Kopieren geht hier nicht. Sag den Code einfach an.'); },
  rennen: () => stelleModus(0), driften: () => stelleModus(driftziel()), andere() { $('dtitel').textContent = 'Andere Strecke'; $('dinhalt').innerHTML = `<div style="padding:4px 16px 20px">${kacheln()}</div>`; $('dlg').showModal(); }, mehr: () => runden(1), weniger: () => runden(-1), frei() { rpc('td_raum_raus', { p_code: raum.code, p_sitz: sitz.sitz, p_gast: true }).catch(() => {}); raum.gegner = null; stelleAuf(); male(); },
};
const link = () => `${adresse()}?r=${raum.code}`;
panel.addEventListener('click', async e => { const b = e.target.closest('button'), d = b?.dataset; if (!d || b.disabled) return; if (d.a) return AKTION[d.a]?.(); if (d.geist) return jage(+d.geist); if (d.strecke) { const k = finde(d.strecke); if (k) oeffne(k); } });
panel.addEventListener('submit', e => { e.preventDefault(); if (e.target.id === 'name-rein') { const n = $('fname').value.trim().slice(0, 16); if (!n) return $('fname').focus(); store.set('fahrer', n); male(); ladeRang(); return; } const c = $('code').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length !== 6) return toast('Der Code hat 6 Zeichen.'); beitreten(c); });
panel.addEventListener('change', e => { if (e.target.id === 'fname' && raum) { store.set('fahrer', e.target.value.trim().slice(0, 16)); raum?.setzeIch({ name: meinName() || (raum.host ? 'Gastgeber' : 'Gast'), auto: auto() }); } });
panel.addEventListener('keydown', e => { if (e.target.id === 'fname' && e.key === 'Enter') e.target.blur(); });
let rt; function stelleModus(ziel) { if (!karte?.rund || karte.drift === ziel) return; store.set('modus', { an: !!ziel, ziel: ziel || driftziel() }); karte.drift = ziel; geaendert(); }
function runden(d) { if (karte.drift) return stelleModus(ZIELE[Math.max(0, Math.min(ZIELE.length - 1, ZIELE.indexOf(karte.drift) + d))]); karte.runden = Math.max(1, Math.min(9, karte.runden + d)); fahrt.karte.runden = karte.runden; geaendert(); }
// Andere Spielart oder Rundenzahl: neue Rangliste holen oder dem Gast Bescheid geben
function geaendert() { if (!raum) rang = null; male(); if (!raum) { clearTimeout(rt); rt = setTimeout(ladeRang, 500); } if (raum?.host) { clearTimeout(rt); raum.geladen = 0; rt = setTimeout(async () => { const r = await rpc('td_raum_karte', { p_code: raum.code, p_sitz: sitz.sitz, p_karte: paket(karte) }).catch(() => null); if (!r?.ok) return toast('Das hat nicht geklappt. Prüf deine Verbindung.'); raum.setzeGeladen(r.v, kennung(karte)); raum.neueStrecke(r.v); raum.meldeMich(); }, 700); } }
async function wechsleStrecke(id) { const k = finde(id); if (!k || !raum?.host) return; k.drift = k.rund ? karte?.drift || 0 : 0; busy('Strecke wird gewechselt'); const r = await hochladen(k, p => rpc('td_raum_karte', { p_code: raum.code, p_sitz: sitz.sitz, p_karte: p })); if (!r) return busy(''); raum.geladen = 0; raum.neueStrecke(r.v); if (await lade(k)) raum.setzeGeladen(r.v, kennung(k)); male(); }

// ---------- Raum ----------
const paket = k => { const d = k.drift ? { drift: k.drift } : {}; return JSON.stringify(k.eingebaut ? { eingebaut: k.eingebaut, runden: k.runden, ...d } : k.von ? { geteilt: k.geteilt, runden: k.runden, ...d } : { ...k, drift: undefined, ...d }); };
async function auspacken(t) { const o = JSON.parse(t), k = o.eingebaut ? eingebaut(o.eingebaut) : o.geteilt ? await R.holeStrecke(o.geteilt) : normiere(o); if (k && (o.eingebaut || o.geteilt) && o.runden) k.runden = Math.max(1, Math.min(9, o.runden | 0)); if (k) k.drift = k.rund && ZIELE.includes(o.drift) ? o.drift : 0; return k; }
const token = () => store.get('konto', null)?.token || null, FEHLER = { auth: 'Dafür brauchst du ein Konto, damit dein Foto online liegen kann.', weg: 'Diesen Code gibt es nicht oder nicht mehr. Prüf ihn noch einmal.', voll: 'In diesem Raum sind schon zwei Fahrer.', foto: 'Das Foto dieser Strecke ist noch nicht online. Speichere sie in der Werkstatt noch einmal.' };
// Eigene Strecke: erst muss ihr Foto online sein, dann der Raum
async function hochladen(k, ruf) {
  try {
    if (!k.eingebaut && !k.von && !token()) { toast(FEHLER.auth); $('kdlg').showModal(); return null; } let r = await ruf(paket(k)); if (r.err === 'foto') { await sync(); r = await ruf(paket(k)); }
    if (r.ok) return r; if (r.err === 'auth') $('kdlg').showModal(); toast(FEHLER[r.err] || 'Das hat nicht geklappt. Versuch es gleich noch einmal.'); return null;
  } catch (e) { toast(/ 404$/.test(e.message) ? 'Das Rennen zu zweit wird gerade freigeschaltet. Versuch es später noch einmal.' : 'Der Server ist gerade nicht erreichbar. Prüf deine Verbindung.'); return null; }
}
async function einladen() { const k = karte; busy('Raum wird geöffnet'); const r = await hochladen(k, p => rpc('td_raum_neu', { p_token: k.eingebaut || k.von ? null : token(), p_karte: p })); busy(''); if (r) betrete({ ...r, rolle: 'host' }, k); }
async function beitreten(code) {
  if (raum) return; const alt = store.get('sitze', {})[code]; busy('Raum wird gesucht'); try { const r = await rpc('td_raum_rein', { p_code: code, p_sitz: alt || null }); busy(''); if (!r.ok) { history.replaceState(null, '', location.pathname); if (r.err === 'weg' && await nimmStrecke(code)) return; toast(FEHLER[r.err] || 'Das hat nicht geklappt.'); return; } const k = await auspacken(r.karte); if (!k) return toast(inApp ? 'Diese Strecke kennt deine App noch nicht. Lade die neue Fassung.' : 'Diese Strecke kennt deine Seite noch nicht. Lade sie neu.'); betrete(r, k); }
  catch (e) { console.error(e); busy(''); toast('Der Server ist gerade nicht erreichbar. Prüf deine Verbindung.'); }
}
async function betrete(r, k) {
  sitz = { code: r.code, sitz: r.sitz, rolle: r.rolle }; const alt = store.get('sitze', {}), l = Object.entries({ ...alt, [r.code]: r.sitz }).slice(-6); store.set('sitze', Object.fromEntries(l)); history.replaceState(null, '', '?r=' + r.code);
  raum = new Raum({ daten: { code: r.code, rolle: r.rolle, v: r.v }, ich: { name: meinName() || (r.rolle === 'host' ? 'Gastgeber' : 'Gast'), auto: auto() }, leitung: (auf, zustand) => new Leitung({ url: SERVER.url, key: SERVER.key, kanal: r.kanal, auf, zustand }), melde: vomRaum }); ansicht = 'raum'; karte = welt = null; male(); groesse(); await holeStrecke(k, r.v);
}
async function holeStrecke(k, v) { if (await lade(k) && raum && raum.v === v) { raum.setzeGeladen(v, kennung(k)); male(); } }
let malt = false, nachgeladen = ''; function vomRaum(was, x) {
  if (was === 'meldung') return void fahrt.empfange(x);
  if (was === 'neu') { if (run.active) { ergebnis(); return; } if (!malt) { malt = true; setTimeout(() => { malt = false; if (!raum || run.active) return; if (!raum.host && raum.steht && raum.gegner && !raum.gegner.da) nochOffen(); if (!raum.host && raum.geladen === raum.v && !raum.gleich && nachgeladen !== raum.gegner.h) { nachgeladen = raum.gegner.h; neueStrecke(); } if (welt && (raum.gegner?.neuesAuto || !(raum.gegner?.da && raum.gegner.auto) !== !fahrt.anderer)) stelleAuf(); male(); }, 60); } return; }
  if (was === 'start') { $('dlg').close(); const g = raum.gegner; if (g?.auto && (g.neuesAuto || !fahrt.anderer)) { fahrt.setGegner({ name: g.name, auto: erkennbar(g.auto) }); g.neuesAuto = false; } if (fahrt.anderer) fahrt.anderer.name = g.name; const rm = raum; rm.sofort = !!karte.drift; fahrt.plane({ platz: x.platz, uhr: () => rm.rennzeit, sende: d => rm.meldung(d) }); $('ergebnis').hidden = true; if (run.active) { fahrt.px0 = null; fahrt.start(); } else run.start(); return; }
  if (was === 'entschieden') { if (fahrt.duell && fahrt.phase === 'los') fahrt.phase = 'ziel'; return; } // im Drift-Modus ist Schluss, sobald einer die Punkte hat
  if (was === 'stopp') { run.ende(); toast('Dein Freund hat nicht geantwortet. Versuch es noch einmal.'); return; }
  if (was === 'strecke') { run.ende(); neueStrecke(); return; }
  if (was === 'gastweg') { rpc('td_raum_raus', { p_code: raum.code, p_sitz: sitz.sitz, p_gast: true }).catch(() => {}); toast('Dein Freund hat den Raum verlassen.'); if (!run.active) { stelleAuf(); male(); } return; }
  if (was === 'zu') { toast('Der Gastgeber hat den Raum geschlossen.'); aufraeumen(); }
}
async function neueStrecke() { try { const r = await rpc('td_raum_rein', { p_code: sitz.code, p_sitz: sitz.sitz }); if (!r.ok) return toast(FEHLER[r.err] || 'Die neue Strecke kam nicht an.'); const k = await auspacken(r.karte); if (k && raum) { raum.v = r.v; await holeStrecke(k, r.v); } } catch { toast('Die neue Strecke kam nicht an.'); } }
// Gastgeber weg: gibt es den Raum überhaupt noch?
let gefragt = 0; async function nochOffen() { if (Date.now() - gefragt < 20000) return; gefragt = Date.now(); const m = raum; try { const r = await rpc('td_raum_rein', { p_code: sitz.code, p_sitz: sitz.sitz }); if (raum === m && r.err === 'weg') { toast('Den Raum gibt es nicht mehr.'); m.schliesse(false); aufraeumen(); } } catch { /* später wieder */ } }
function verlasse() { if (!raum) return; rpc('td_raum_raus', { p_code: raum.code, p_sitz: sitz.sitz }, true).catch(() => {}); raum.schliesse(); const s = store.get('sitze', {}); delete s[raum.code]; store.set('sitze', s); aufraeumen(); }
function aufraeumen() { run.ende(); raum = sitz = null; fahrt.setGegner(null); fahrt.plane(null); history.replaceState(null, '', location.pathname); AKTION.start(); }
addEventListener('pagehide', () => raum?.kurzWeg()); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && raum) { raum.leitung.netz(); raum.meldeMich(true); raum.sende('wer'); } });

// ---------- Rennen ----------
let wach = null; const wachbleiben = async an => { try { if (an) wach = await navigator.wakeLock?.request('screen'); else { await wach?.release(); wach = null; } } catch { /* egal */ } };
const run = setupDrive({ stage, renderer, env, getCar: auto, welt: () => fahrt,
  onStart() { jobs.length = 0; const D = fahrt.duell; if (D) { fahrt.jagd = null; fahrt.onZiel = r => { raum?.ziel(r.zeit); ergebnis(); }; $('hint').textContent = TIPP ? TIPPS.finger : TIPPS.tasten + ', Z zurück auf die Strecke'; } else { bestzeit(fahrt, karte, auto()); fahrt.jagd = jagd; const merk = fahrt.onZiel; fahrt.onZiel = r => { merk(r); if (r.rekord) eintragen(); }; $('hint').textContent = TIPP ? TIPPS.finger : TIPPS.tasten + ', R neu starten'; } $('end').textContent = D ? 'Aufgeben' : 'Fertig'; $('retten').style.left = D ? '124px' : ''; fahrt.px0 = null; fahrt.setModus(true, karte.drift); fahrt.setSicht(fahrt.sicht); groesse(); wachbleiben(true); },
  onEnd() { if (fahrt.duell) raum?.aufgeben(); fahrt.geistModell?.dispose(); fahrt.geistModell = null; fahrt.setModus(false); fahrt.phase = 'frei'; fahrt.plane(null); fahrt.model.body.rotation.set(0, 0, 0); $('ergebnis').hidden = true; $('schild').hidden = true; wachbleiben(false); if (welt) { fahrt.setKarte(karte, welt); setTimeout(() => { stelleAuf(); male(); groesse(); if (!raum) ladeRang(); }); } } });
function ergebnis() {
  const r = raum?.rennen, e = $('ergebnis'); if (!r || !run.active || !fahrt.duell) return; if (fahrt.anderer) fahrt.anderer.fertig = r.seine; const drift = !!karte?.drift; if (!r.meine && !(drift && !r.laeuft)) { e.hidden = true; return; } const g = raum.gegner, er = g?.name || fahrt.anderer?.name || 'Der andere', offen = r.laeuft, ich = meinName() || 'Du', s = r.sieger, vorn = offen ? r.erster || !r.seine : s !== 'er';
  const zeilen = [{ n: ich, t: r.meine, p: fahrt.punkte?.stand, ich: true }, { n: er, t: r.seine, p: fahrt.anderer?.punkte }].sort((a, b) => (a.t || 1e12) - (b.t || 1e12)), titel = offen ? r.erster ? 'Erster!' : 'Im Ziel' : s === 'beide' ? 'Unentschieden' : s === 'ich' ? 'Gewonnen!' : s === 'keiner' ? 'Kein Sieger' : drift ? `${esc(er)} war schneller` : 'Zweiter Platz';
  const html = `<h2 id="etitel">${titel}</h2><ol>${zeilen.map((z, i) => `<li><b>${i + 1}</b><span>${esc(z.n)}</span><i>${drift ? `${zahl(z.t ? karte.drift : z.p || 0)} Punkte${z.t ? `<small>in ${zeit(z.t)} s</small>` : ''}` : z.t ? zeit(z.t) + ' s' : offen ? 'fährt noch …' : 'nicht im Ziel'}${!drift && i && z.t ? `<small>+${zeit(z.t - zeilen[0].t)}</small>` : ''}</i></li>`).join('')}</ol>${offen ? '' : `<p class="stand">Spielstand ${esc(ich)} ${raum.stand[raum.host ? 0 : 1]} : ${raum.stand[raum.host ? 1 : 0]} ${esc(er)}</p><div class="zeile"><button class="knopf p" data-e="noch" ${raum.bereit || !g?.da ? 'disabled' : ''}>${raum.bereit ? `Warte auf ${esc(er)} …` : 'Revanche'}</button><button class="knopf" data-e="raum">Zum Raum</button></div>${g?.bereit && !raum.bereit ? `<p class="zart">${esc(er)} will eine Revanche.</p>` : !g?.da ? `<p class="zart">${esc(er)} ist gerade nicht verbunden.</p>` : ''}`}`;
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
zeigeAuto(); male(); groesse(); requestAnimationFrame(takt); const frage = new URLSearchParams(location.search), rein = (frage.get('r') || frage.get('t') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6), los = () => frage.get('t') ? (history.replaceState(null, '', location.pathname), nimmStrecke(rein).then(ok => ok || toast(FEHLER.weg))) : beitreten(rein);
if (rein && ANDROID && !store.get('sitze', {})[rein]) appFrage(rein, frage.get('t') ? 'strecke' : 'raum', los); else if (rein) los();
else { const s = finde(new URLSearchParams(location.search).get('s')); if (s) { history.replaceState(null, '', location.pathname); oeffne(s); } } // aus der Werkstatt hierher
window.spiel = { fahrt, run, renderer, get raum() { return raum; }, get karte() { return karte; }, get welt() { return welt; }, get ansicht() { return ansicht; } };
// Auf Android-Handys im Browser: erst fragen, ob es in der App weitergehen soll
function appFrage(code, art, los) { $('dtitel').textContent = art === 'raum' ? 'Rennen gegen deinen Freund' : 'Strecke von deinem Freund'; $('dinhalt').innerHTML = `<div class="stapel" style="padding:4px 18px 20px"><a class="knopf o" href="${appLink(art, code)}">In der App öffnen</a><button class="knopf" id="im-browser">Hier im Browser fahren</button><p class="zart">Hast du die App noch nicht, wird sie heruntergeladen. Der Code ist ${code}.</p></div>`; $('dlg').showModal(); $('im-browser').onclick = () => { $('dlg').close(); los(); }; }
// Zurück-Taste der App. → true, wenn hier etwas zu schließen war
let zweimal = 0; window.zurueckTaste = () => {
  for (const d of [$('kdlg'), $('dlg')]) if (d.open) { d.close(); return true; } if (run.active) { if (fahrt.duell && fahrt.phase !== 'ziel' && Date.now() - zweimal > 2500) { zweimal = Date.now(); toast('Noch einmal zurück, um aufzugeben'); return true; } run.ende(); return true; }
  if (raum) { if (Date.now() - zweimal > 2500) { zweimal = Date.now(); toast('Noch einmal zurück, um den Raum zu verlassen'); return true; } verlasse(); return true; } if (ansicht !== 'start') { AKTION.start(); return true; } return false;
};
