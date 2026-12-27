// Fahrt mit Anzeige, Pausenmenü und Ton. Werkstatt und Spiel nutzen dieselbe. Eingaben: steuerung.js
import { Drive } from './testfahrt.js?v=0.9';
import { Klang } from './klang.js?v=0.9';
import { Steuerung, TIPPS, optionen, setzeOptionen } from './steuerung.js?v=0.9';
import { zahl } from '../shared/driftpunkte.js?v=0.9';
export { TIPPS };

const I = d => `<svg class="i" viewBox="0 0 24 24">${d}</svg>`;
const HUD = `<div class="oben"><button class="rund" id="pause" aria-label="Pause">${I('<path d="M9 6v12M15 6v12"/>')}</button>
<div class="uhr" id="uhr" hidden><b></b><span></span><div class="balken" hidden><i></i><i></i></div><small></small></div>
<div class="rechts"><button class="end tune" id="tune" hidden>Werte</button><button class="rund" id="kamera" aria-label="Kamera wechseln" hidden>${I('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.4"/>')}</button><button class="rund" id="neu" aria-label="Neu starten">${I('<path d="M5 12a7 7 0 1 0 2.3-5.2"/><path d="M7.6 2.8v4.4H12"/>')}</button></div></div>
<div class="winkel" id="deg"></div><div class="live" id="live" hidden></div><div class="hint" id="hint"></div><div class="plus" id="plus" hidden></div><div class="gross" id="gross" hidden><b></b><span></span></div>
<div class="pausenwand" id="menue" hidden><div class="pausenkarte" role="dialog" aria-modal="true" aria-label="Pause"></div></div><div class="fertigbau" id="fertigbau" hidden><p>Zieh die Knöpfe dorthin, wo dein Daumen liegt.</p><button class="knopf hell" id="baulage">Zurücksetzen</button><button class="knopf o" id="baufertig">Fertig</button></div>`;

/** welt(alt): eigene Fahrt statt des Testtischs. getCar(): Bauplan des Autos, getProps(): [{prop,x,z,yaw}], values: { html(), input(root, el) } für „Werte" */
export function setupDrive({ stage, renderer, env, getCar, getProps, values, onStart, onEnd, welt }) {
  const hud = document.createElement('div'); hud.className = 'hud'; hud.id = 'hud'; hud.hidden = true; hud.innerHTML = HUD; stage.append(hud);
  const $ = id => document.getElementById(id), live = $('live'), hint = $('hint'), menue = $('menue'), karte = menue.firstChild, st = new Steuerung(hud), klang = new Klang(), finger = matchMedia('(pointer: coarse)').matches;
  const self = { active: false, drive: null, inp: st.inp, steuerung: st, klang, pausiert: false, start: () => set(true), ende: () => self.active && set(false), frame, pause }; hint.textContent = finger ? TIPPS.finger : TIPPS.tasten + ', R startet neu';
  function set(on) {
    self.active = on; document.body.classList.toggle('driving', on); hud.hidden = !on; live.hidden = true; pause(false); st.umbau(false); $('fertigbau').hidden = true;
    if (on) { document.activeElement?.blur(); self.drive = welt ? welt(self.drive) : self.drive ?? new Drive(env); self.drive.profi = !!optionen().profi; self.drive.setCar(getCar()); if (getProps) self.drive.setProps(getProps()); self.drive.aspekt = stage.clientWidth / stage.clientHeight; onStart?.(); self.drive.start(); klang.start(); st.start(); plusZeit = 0; hint.hidden = false; $('tune').hidden = !values; $('neu').hidden = !!self.drive.duell; $('kamera').hidden = !self.drive.kameras; } else { klang.stopp(); st.stopp(); onEnd?.(); }
  }
  const nochmal = () => { if (self.drive.duell) return; pause(false); self.drive.nochmal ? self.drive.nochmal() : self.drive.start(); klang.start(); };
  // ---------- Pause ----------
  const schalter = (id, name, an, info = '') => `<label class="schalter"><span>${name}${info ? `<small>${info}</small>` : ''}</span><input type="checkbox" role="switch" data-o="${id}" ${an ? 'checked' : ''}><i></i></label>`;
  function zeigeMenue() {
    const d = self.drive, o = optionen(), duell = !!d?.duell; karte.innerHTML = `<h2>${duell ? 'Menü' : 'Pause'}</h2><div class="reihe"><button class="knopf o" data-p="weiter">Weiter</button>${duell ? '' : '<button class="knopf hell" data-p="neu">Neu starten</button>'}</div>
<div class="reihe">${d?.rennen ? '<button class="knopf hell" data-p="retten">Zurück auf die Strecke</button>' : ''}<button class="knopf hell" id="end" data-p="ende">${duell ? 'Aufgeben' : 'Beenden'}</button></div><hr>${schalter('ton', 'Ton', klang.an)}
<div class="zweier" role="group" aria-label="Lenkung"><button data-art="richtung" aria-pressed="${o.art === 'richtung'}">Stick zeigt die Richtung</button><button data-art="seiten" aria-pressed="${o.art !== 'richtung'}">Stick lenkt links und rechts</button></div>
${duell ? '' : schalter('profi', 'Profi-Handling', o.profi, 'Weniger Hilfe beim Gegenlenken, Gas dosieren, Dreher möglich')}${schalter('links', 'Joystick rechts', o.links)}<button class="knopf hell ganz" data-p="umbau">Knöpfe verschieben</button>`;
  }
  function pause(an) { self.pausiert = an && !self.drive?.duell; menue.hidden = !an; if (an) { zeigeMenue(); st.los(); klang.ruhe(!self.drive?.duell); } else if (self.active) klang.ruhe(false); }
  const P = { weiter: () => pause(false), neu: nochmal, retten: () => { self.drive.retten?.(); pause(false); }, ende: () => set(false), umbau: () => { menue.hidden = true; st.umbau(true); $('fertigbau').hidden = false; } };
  karte.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.p) return P[b.dataset.p](); if (b.dataset.art) { setzeOptionen({ art: b.dataset.art }); st.lade(); zeigeMenue(); } });
  karte.addEventListener('change', e => { const k = e.target.dataset.o, an = e.target.checked; if (k === 'ton') { klang.schalte(an); if (an) klang.start(); klang.ruhe(self.pausiert); } else { setzeOptionen({ [k]: an }); st.lade(); if (k === 'profi') { self.drive.profi = an; self.drive.setStats(self.drive.spec.stats); self.neustartNoetig = true; } } });
  menue.addEventListener('click', e => { if (e.target === menue) pause(false); }); $('baufertig').onclick = () => { st.umbau(false); $('fertigbau').hidden = true; pause(true); }; $('baulage').onclick = () => { setzeOptionen({ lage: {} }); st.lade(); };
  $('pause').onclick = () => pause(true); $('neu').onclick = e => { nochmal(); e.currentTarget.blur(); }; $('kamera').onclick = e => { self.drive.naechsteKamera?.(); e.currentTarget.blur(); }; $('gross').onclick = () => self.drive.phase === 'ziel' && nochmal();
  $('tune').onclick = () => { live.hidden = !live.hidden; if (!live.hidden) { live.innerHTML = values.html(); values.ready?.(live); } };
  live.addEventListener('input', e => values.input(live, e.target)); live.addEventListener('change', e => { values.done?.(); e.target.blur(); });
  addEventListener('keydown', e => { if (!self.active || e.ctrlKey || e.metaKey) return; if (e.key === 'Escape' || e.code === 'KeyP') return pause(menue.hidden); if (!menue.hidden) return; if (e.code === 'KeyR') return nochmal(); if (e.code === 'KeyC') return self.drive.naechsteKamera?.(); if (e.code === 'KeyZ' || e.code === 'KeyY' || e.code === 'Backspace') self.drive.retten?.(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && self.active && !self.drive.duell && self.drive.phase !== 'ziel') pause(true); }); stage.addEventListener('contextmenu', e => e.preventDefault());

  // Laufende Driftpunkte am Auto, danach kurz grün (sicher) oder rot (verloren)
  let plusM = null, plusZeit = 0; const plus = $('plus'); function zeigePlus(d, o, dt) { const m = o?.m; if (m && m !== plusM) { plusM = m; plusZeit = 1.1; plus.className = 'plus ' + (m.gut ? 'gut' : 'weg'); plus.textContent = m.text || (m.gut ? `+${zahl(m.p)}` : `${zahl(m.p)} verloren`); } plusZeit -= dt; const live = o && o.p >= 20; if (live) { plusZeit = 0; plus.className = 'plus'; const s = `+${zahl(o.p)}${o.mal > 1 ? ` ×${String(o.mal).replace('.', ',')}` : ''}${o.nah ? ' ' + o.nah : ''}`; if (plus.textContent !== s) plus.textContent = s; } plus.hidden = !live && plusZeit <= 0; if (plus.hidden) return; const p = d.model.group.position, q = d.imBild(p.x, p.y + 4.4, p.z), w = stage.clientWidth, h = stage.clientHeight, b = plus.offsetWidth / 2 + 8; plus.style.transform = `translate(-50%, -100%) translate(${Math.max(b, Math.min(w - b, q.x * w))}px, ${Math.max(120, q.y * h) - Math.max(0, live ? 0 : (1.1 - plusZeit) * 26)}px)`; }
  const degEl = $('deg'), say = (el, v) => { if (el.textContent !== v) el.textContent = v; };
  function frame(dt) {
    const d = self.drive; if (self.pausiert || st.bau && !d.duell) return renderer.render(d.scene, d.camera); const inp = st.lies(d); d.update(dt, inp); klang.takt(dt, d, inp); d.zeichne ? d.zeichne(renderer) : renderer.render(d.scene, d.camera); if (inp.throttle && !hint.hidden) hint.hidden = true;
    const k = d.car, a = d.anzeige, u = $('uhr'), g = $('gross'); say(degEl, a && !a.winkel ? '' : d.jumpText || (k.drifting ? Math.abs(Math.round(k.slip * 57.3)) + '°' : '')); u.hidden = !a || a.still; if (!a) plus.hidden = true; g.hidden = !a?.gross && !a?.klein;
    if (a) { say(u.children[0], a.zeit); say(u.children[1], a.runde); say(u.children[3], a.best); const l = u.children[2]; l.hidden = !a.balken; if (a.balken) { const [s, o, er] = a.balken; l.children[0].style.cssText = `--s:${(s * 100).toFixed(1)}%;--o:${(o * 100).toFixed(1)}%`; l.children[1].hidden = er === undefined; if (er !== undefined) l.children[1].style.cssText = `--s:${(er * 100).toFixed(1)}%;--o:0%`; } zeigePlus(d, a.offen, dt); say(g.children[0], a.gross); say(g.children[1], a.klein); g.classList.toggle('jubel', !!a.jubel); }
  }
  // Zurück-Taste der Android-App: erst Pause, dann beenden, sonst Fenster schließen oder zum Spiel. spiel.js hat eine eigene.
  self.zurueck = () => { if (!self.active) return false; if (st.bau) $('baufertig').click(); else if (menue.hidden && !(self.drive.phase === 'ziel')) pause(true); else set(false); return true; };
  window.zurueckTaste ??= () => { if (self.zurueck()) return true; const d = document.querySelector('dialog[open]'); if (d) { d.close(); return true; } location.href = '../index.html'; return true; };
  return self;
}
