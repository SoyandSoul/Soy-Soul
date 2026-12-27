// Fahrt mit Anzeige, Pausenmenü und Ton. Werkstatt und Spiel nutzen dieselbe. Eingaben: steuerung.js
import { Drive } from './testfahrt.js?v=0.13';
import { Klang } from './klang.js?v=0.13';
import { Steuerung, TIPPS, optionen, setzeOptionen } from './steuerung.js?v=0.13';
import { zahl } from '../shared/driftpunkte.js?v=0.13';
import { medaillenbild } from './medaille.js?v=0.13';
import { store } from './speicher.js?v=0.13';
export { TIPPS };

const I = d => `<svg class="i" viewBox="0 0 24 24">${d}</svg>`;
const HUD = `<div class="oben"><button class="rund" id="pause" aria-label="Pause">${I('<path d="M9 6v12M15 6v12"/>')}</button>
<div class="uhr" id="uhr" hidden><b></b><span></span><div class="balken" hidden><i></i><i></i></div><small></small></div>
<div class="rechts"><button class="end tune" id="tune" hidden>Werte</button><button class="rund" id="blick" aria-label="Kamera wechseln" hidden>${I('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.4"/>')}</button><button class="rund" id="neu" aria-label="Neu starten">${I('<path d="M5 12a7 7 0 1 0 2.3-5.2"/><path d="M7.6 2.8v4.4H12"/>')}</button></div></div>
<div class="winkel" id="deg"></div><div class="live" id="live" hidden></div><div class="hint" id="hint"></div><div class="plus" id="plus" hidden></div><div class="weiser" id="weiser" hidden><i></i></div><div class="gross" id="gross" hidden><b></b><span></span></div>
<div class="fertig" id="fertig" role="dialog" aria-labelledby="fertigt" hidden></div><div class="filmband" id="filmband" hidden><b>Wiederholung</b><button class="knopf hell" id="filmaus">Überspringen</button></div><div class="pausenwand" id="menue" hidden><div class="pausenkarte" role="dialog" aria-modal="true" aria-label="Pause"></div></div><div class="fertigbau" id="fertigbau" hidden><p>Zieh die Knöpfe dorthin, wo dein Daumen liegt.</p><button class="knopf hell" id="baulage">Zurücksetzen</button><button class="knopf o" id="baufertig">Fertig</button></div>`;

/** welt(alt): eigene Fahrt statt des Testtischs. getCar(): Bauplan des Autos, getProps(): [{prop,x,z,yaw}], values: { html(), input(root, el) } für „Werte" */
export function setupDrive({ stage, renderer, env, getCar, getProps, values, onStart, onEnd, welt }) {
  const hud = document.createElement('div'); hud.className = 'hud'; hud.id = 'hud'; hud.hidden = true; hud.innerHTML = HUD; stage.append(hud);
  const $ = id => document.getElementById(id), live = $('live'), hint = $('hint'), menue = $('menue'), karte = menue.firstChild, st = new Steuerung(hud), klang = new Klang(), finger = matchMedia('(pointer: coarse)').matches;
  const self = { active: false, drive: null, inp: st.inp, steuerung: st, klang, pausiert: false, start: () => set(true), ende: () => self.active && set(false), frame, pause }; 
  const zeigeArt = () => { const a = self.drive.fahrart; st.setFahrart(a); document.body.dataset.fahrart = a; hint.textContent = finger ? TIPPS[a].finger : TIPPS[a].tasten; }, freieFahrt = d => d && !d.rennen && !d.uebt && (!d.karte || d.info); // Testfahrten: Fahrart frei wählbar
  function set(on) {
    self.active = on; document.body.classList.toggle('driving', on); hud.hidden = !on; live.hidden = true; pause(false); st.umbau(false); $('fertigbau').hidden = true;
    if (on) { document.activeElement?.blur(); self.drive = welt ? welt(self.drive) : self.drive ?? new Drive(env); self.drive.profi = !!optionen().profi; if (freieFahrt(self.drive)) self.drive.fahrart = store.get('fahrart', 'rennen') === 'drift' ? 'drift' : 'rennen'; self.drive.setCar(getCar()); if (getProps) self.drive.setProps(getProps()); self.drive.aspekt = stage.clientWidth / stage.clientHeight; onStart?.(); zeigeArt(); self.drive.start(); klang.start(); st.start(); plusZeit = zielZeit = 0; hint.hidden = false; $('tune').hidden = !values; $('neu').hidden = !!self.drive.duell; $('blick').hidden = !self.drive.kameras; hud.classList.toggle('raum', !!self.drive.kameras); } else { klang.stopp(); st.stopp(); delete document.body.dataset.fahrart; onEnd?.(); }
  }
  // ---------- Im Ziel: erst kurz Zeitlupe, dann die Karte mit Zeit und Medaille ----------
  const fertig = $('fertig'), LUPE = 1; let zielZeit = 0, karteH = ''; const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  function zeigeFertig(d) {
    const s = zielZeit > LUPE && menue.hidden ? d.schluss : null, h = !s ? '' : `<h2 id="fertigt">${s.titel}</h2><div class="fz">${s.medaille ? medaillenbild(s.medaille) : ''}<div><b>${s.wert}</b>${s.unter ? `<span>${s.unter}</span>` : ''}</div></div>${s.medaille || s.fehlt ? `<p>${s.medaille ? `<b>${s.medaille.name}</b>` : ''}${s.medaille && s.fehlt ? '. ' : ''}${s.fehlt}</p>` : ''}${s.zusatz ? `<p>${esc(s.zusatz[0].toUpperCase() + s.zusatz.slice(1))}</p>` : ''}<button class="knopf o" data-f="neu">Noch einmal</button><div class="reihe"><button class="knopf" data-f="film">Wiederholung</button><button class="knopf" data-f="ende">Fertig</button></div>`;
    if (h !== karteH) { karteH = h; fertig.innerHTML = h; } fertig.hidden = !h;
  }
  fertig.addEventListener('click', e => { const f = e.target.closest('[data-f]')?.dataset.f; if (f === 'neu') nochmal(); if (f === 'ende') set(false); if (f === 'film') film(); });
  function film() { if (self.drive.wiederhole?.()) { st.los(); klang.start(); return true; } return false; } self.film = film; $('filmaus').onclick = () => self.drive.filmSchluss();
  const nochmal = () => { if (self.drive.duell) return; pause(false); zielZeit = 0; self.drive.nochmal ? self.drive.nochmal() : self.drive.start(); klang.start(); };
  // ---------- Pause ----------
  const schalter = (id, name, an, info = '') => `<label class="schalter"><span>${name}${info ? `<small>${info}</small>` : ''}</span><input type="checkbox" role="switch" data-o="${id}" ${an ? 'checked' : ''}><i></i></label>`;
  function zeigeMenue() {
    const d = self.drive, o = optionen(), duell = !!d?.duell; karte.innerHTML = `<h2>${duell ? 'Menü' : 'Pause'}</h2><div class="reihe"><button class="knopf o" data-p="weiter">Weiter</button>${duell ? '' : '<button class="knopf hell" data-p="neu">Neu starten</button>'}</div>
<div class="reihe">${d?.rennen ? '<button class="knopf hell" data-p="retten">Zurück auf die Strecke</button>' : ''}<button class="knopf hell" id="end" data-p="ende">${duell ? 'Aufgeben' : 'Beenden'}</button></div>${freieFahrt(d) ? `<div class="zweier" role="group" aria-label="Fahrgefühl"><button data-fa="rennen" aria-pressed="${d.fahrart === 'rennen'}">Rennen</button><button data-fa="drift" aria-pressed="${d.fahrart === 'drift'}">Drift</button></div>` : ''}<hr>${schalter('ton', 'Ton', klang.an)}
<div class="zweier" role="group" aria-label="Lenkung"><button data-art="richtung" aria-pressed="${o.art === 'richtung'}">Stick zeigt die Richtung</button><button data-art="seiten" aria-pressed="${o.art !== 'richtung'}">Stick lenkt links und rechts</button></div>
${duell ? '' : schalter('profi', 'Profi-Handling', o.profi, 'Weniger Hilfe beim Gegenlenken, Gas dosieren, Dreher möglich')}${schalter('links', 'Joystick rechts', o.links)}<button class="knopf hell ganz" data-p="umbau">Knöpfe verschieben</button>`;
  }
  function pause(an) { self.pausiert = an && !self.drive?.duell; menue.hidden = !an; if (an) { zeigeMenue(); st.los(); klang.ruhe(!self.drive?.duell); } else if (self.active) klang.ruhe(false); }
  const P = { weiter: () => pause(false), neu: nochmal, retten: () => { self.drive.retten?.(); pause(false); }, ende: () => set(false), umbau: () => { menue.hidden = true; st.umbau(true); $('fertigbau').hidden = false; } };
  karte.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.p) return P[b.dataset.p](); if (b.dataset.fa) { store.set('fahrart', b.dataset.fa); self.drive.setFahrart(b.dataset.fa); zeigeArt(); return zeigeMenue(); } if (b.dataset.art) { setzeOptionen({ art: b.dataset.art }); st.lade(); zeigeMenue(); } });
  karte.addEventListener('change', e => { const k = e.target.dataset.o, an = e.target.checked; if (k === 'ton') { klang.schalte(an); if (an) klang.start(); klang.ruhe(self.pausiert); } else { setzeOptionen({ [k]: an }); st.lade(); if (k === 'profi') { self.drive.profi = an; self.drive.setStats(self.drive.spec.stats); self.neustartNoetig = true; } } });
  menue.addEventListener('click', e => { if (e.target === menue) pause(false); }); $('baufertig').onclick = () => { st.umbau(false); $('fertigbau').hidden = true; pause(true); }; $('baulage').onclick = () => { setzeOptionen({ lage: {} }); st.lade(); };
  $('pause').onclick = () => pause(true); $('neu').onclick = e => { nochmal(); e.currentTarget.blur(); }; $('blick').onclick = e => { self.drive.naechsteKamera?.(); e.currentTarget.blur(); }; 
  $('tune').onclick = () => { live.hidden = !live.hidden; if (!live.hidden) { live.innerHTML = values.html(); values.ready?.(live); } };
  live.addEventListener('input', e => values.input(live, e.target)); live.addEventListener('change', e => { values.done?.(); e.target.blur(); });
  addEventListener('keydown', e => { if (!self.active || e.ctrlKey || e.metaKey) return; if (self.drive.filmLaeuft && ['Escape', 'Enter', 'Space'].includes(e.code)) return self.drive.filmSchluss(); if (e.key === 'Escape' || e.code === 'KeyP') return pause(menue.hidden); if (!menue.hidden) return; if (e.code === 'KeyR') return nochmal(); if (e.code === 'KeyC') return self.drive.naechsteKamera?.(); if (e.code === 'KeyZ' || e.code === 'KeyY' || e.code === 'Backspace') self.drive.retten?.(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && self.active && !self.drive.duell && self.drive.phase !== 'ziel') pause(true); }); stage.addEventListener('contextmenu', e => e.preventDefault());

  // Laufende Driftpunkte am Auto, danach kurz grün (sicher) oder rot (verloren)
  let plusM = null, plusZeit = 0; const plus = $('plus'); function zeigePlus(d, o, dt) { const m = o?.m; if (m && m !== plusM) { plusM = m; plusZeit = 1.1; plus.className = 'plus ' + (m.gut ? 'gut' : 'weg'); plus.textContent = m.text || (m.gut ? `+${zahl(m.p)}` : `${zahl(m.p)} verloren`); } plusZeit -= dt; const live = o && o.p >= 20; if (live) { plusZeit = 0; plus.className = 'plus'; const s = `+${zahl(o.p)}${o.mal > 1 ? ` ×${String(o.mal).replace('.', ',')}` : ''}${o.nah ? ' ' + o.nah : ''}`; if (plus.textContent !== s) plus.textContent = s; } plus.hidden = !live && plusZeit <= 0; if (plus.hidden) return; const p = d.model.group.position, q = d.imBild(p.x, p.y + 4.4, p.z), w = stage.clientWidth, h = stage.clientHeight, b = plus.offsetWidth / 2 + 8; plus.style.transform = `translate(-50%, -100%) translate(${Math.max(b, Math.min(w - b, q.x * w))}px, ${Math.max(120, q.y * h) - Math.max(0, live ? 0 : (1.1 - plusZeit) * 26)}px)`; }
  const weiser = $('weiser'); function zeigeWeiser(d) { const w = d.wegweiser?.(); weiser.hidden = !w?.rand; if (w?.rand) { weiser.style.left = w.x * 100 + '%'; weiser.style.top = w.y * 100 + '%'; weiser.firstChild.style.rotate = w.winkel + 'rad'; } }
  const degEl = $('deg'), say = (el, v) => { if (el.textContent === v) return false; el.textContent = v; return true; };
  function frame(dt) {
    const d = self.drive; if (self.pausiert || st.bau && !d.duell) return renderer.render(d.scene, d.camera); const inp = st.lies(d), filmt = !!d.filmLaeuft; zielZeit = d.phase === 'ziel' ? zielZeit + dt : filmt ? 9 : 0; if (!d.duell && d.schluss && zielZeit < LUPE) dt *= .28; d.update(dt, inp); hud.classList.toggle('film', filmt); $('filmband').hidden = !filmt; zeigeFertig(d); klang.takt(dt, d, inp); d.zeichne ? d.zeichne(renderer) : renderer.render(d.scene, d.camera); const auf = d.anzeige?.aufgabe; if (auf !== undefined) { if (hint.textContent !== auf) hint.textContent = auf; hint.hidden = !auf; } else if (!hint.hidden && (inp.throttle || d.phase === 'ziel' || filmt)) hint.hidden = true;
    zeigeWeiser(d); const k = d.car, a = d.anzeige, u = $('uhr'), g = $('gross'); say(degEl, a && !a.winkel ? '' : d.jumpText || (k.drifting ? Math.abs(Math.round(k.slip * 57.3)) + '°' : '')); u.hidden = !a || a.still; if (!a) plus.hidden = true; g.hidden = !fertig.hidden || filmt || !a?.gross && !a?.klein;
    if (a) { if (say(u.children[0], a.zeit)) u.classList.toggle('lang', a.zeit.length > 9); say(u.children[1], a.runde); say(u.children[3], a.best); const l = u.children[2]; l.hidden = !a.balken; if (a.balken) { const [s, o, er] = a.balken; l.children[0].style.cssText = `--s:${(s * 100).toFixed(1)}%;--o:${(o * 100).toFixed(1)}%`; l.children[1].hidden = er === undefined; if (er !== undefined) l.children[1].style.cssText = `--s:${(er * 100).toFixed(1)}%;--o:0%`; } zeigePlus(d, a.offen, dt); say(g.children[0], a.gross); say(g.children[1], a.klein); g.classList.toggle('jubel', !!a.jubel); }
  }
  // Zurück-Taste der Android-App: erst Pause, dann beenden, sonst Fenster schließen oder zum Spiel. spiel.js hat eine eigene.
  self.zurueck = () => { if (!self.active) return false; if (self.drive.filmLaeuft) self.drive.filmSchluss(); else if (st.bau) $('baufertig').click(); else if (menue.hidden && !(self.drive.phase === 'ziel')) pause(true); else set(false); return true; };
  window.zurueckTaste ??= () => { if (self.zurueck()) return true; const d = document.querySelector('dialog[open]'); if (d) { d.close(); return true; } location.href = '../index.html'; return true; };
  return self;
}
