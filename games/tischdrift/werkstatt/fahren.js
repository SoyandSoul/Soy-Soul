// Testfahrt mit Bedienung für Tastatur und Touch. Beide Editoren nutzen dieselbe.
import { Drive } from './testfahrt.js?v=0.8';
import { Klang } from './klang.js?v=0.8';
import { zahl } from '../shared/driftpunkte.js?v=0.8';

const HUD = `<button class="end" id="end">Fertig</button><button class="end tune" id="tune" hidden>Werte</button>
<div class="meter"><div><i style="--k:#8fd0ff"></i><i style="--k:#ffc04a"></i><i style="--k:#ff6a3d"></i></div><span id="deg"></span></div><div class="live" id="live" hidden></div>
<div class="pad l" id="steer"><span class="key"><svg class="i" viewBox="0 0 24 24"><path d="m15 5-7 7 7 7"/></svg></span><span class="key"><svg class="i" viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg></span></div>
<div class="pad r"><button class="stop" id="pstop">Bremse</button><button class="drift" id="pdrift">Drift</button></div><div class="hint" id="hint"></div>
<div class="uhr" id="uhr" hidden><b></b><span></span><div class="balken" hidden><i></i><i></i></div><small></small></div><div class="plus" id="plus" hidden></div><div class="gross" id="gross" hidden><b></b><span></span></div><button class="end retten" id="retten" hidden>Zurücksetzen</button><button class="end ton" id="ton" aria-label="Ton"><svg class="i" viewBox="0 0 24 24"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path class="an" d="M15.5 9a4.2 4.2 0 0 1 0 6M18.2 6.5a7.8 7.8 0 0 1 0 11"/><path class="aus" d="m16 9.5 5 5m0-5-5 5"/></svg></button>`;

export const TIPPS = { finger: 'Lenken tippen und los, Gas kommt von selbst. Drift gedrückt halten, um quer zu bleiben', tasten: 'Pfeiltasten fahren, Leertaste halten zum Driften' };

/** welt(alt): eigene Fahrt statt des Testtischs. getCar(): Bauplan des Autos, getProps(): [{prop,x,z,yaw}], values: { html(), input(root, el) } für „Werte" */
export function setupDrive({ stage, renderer, env, getCar, getProps, values, onStart, onEnd, welt }) {
  const hud = document.createElement('div'); hud.className = 'hud'; hud.id = 'hud'; hud.hidden = true; hud.innerHTML = HUD; stage.append(hud);
  const $ = id => document.getElementById(id), inp = { throttle: 0, brake: 0, steer: 0, handbrake: 0 }, K = {}, touch = { steer: 0, stop: 0, drift: 0 }, live = $('live'), hint = $('hint');
  const self = { active: false, drive: null, inp, start: () => set(true), ende: () => self.active && set(false), frame };
  let auto = false; hint.textContent = matchMedia('(pointer: coarse)').matches ? TIPPS.finger : TIPPS.tasten + ', R neu starten';
  const klang = self.klang = new Klang(), ton = $('ton'), zeigeTon = () => { ton.setAttribute('aria-pressed', klang.an); ton.title = klang.an ? 'Ton aus' : 'Ton an'; }; zeigeTon(); ton.onclick = () => { klang.schalte(!klang.an); if (klang.an) klang.start(); zeigeTon(); ton.blur(); };
  const sp = $('steer'), [kl, kr] = sp.children, setSt = v => { touch.steer = v; kl.classList.toggle('on', v > 0); kr.classList.toggle('on', v < 0); };
  function set(on) {
    self.active = on; document.body.classList.toggle('driving', on); hud.hidden = !on; live.hidden = true; for (const k in K) K[k] = 0; setSt(0); touch.stop = touch.drift = 0;
    if (on) { document.activeElement?.blur(); self.drive = welt ? welt(self.drive) : self.drive ?? new Drive(env); self.drive.setCar(getCar()); if (getProps) self.drive.setProps(getProps()); self.drive.aspekt = stage.clientWidth / stage.clientHeight; onStart?.(); self.drive.start(); klang.start(); plusZeit = 0; $('retten').hidden = !self.drive.rennen; auto = false; hint.hidden = false; $('tune').hidden = !values; } else { klang.stopp(); onEnd?.(); }
  }
  $('end').onclick = () => set(false); $('retten').onclick = e => { self.drive.retten?.(); e.currentTarget.blur(); }; const nochmal = () => self.drive.nochmal ? self.drive.nochmal() : self.drive.start(); $('gross').onclick = () => self.drive.phase === 'ziel' && nochmal();
  $('tune').onclick = () => { live.hidden = !live.hidden; if (!live.hidden) { live.innerHTML = values.html(); values.ready?.(live); } };
  live.addEventListener('input', e => values.input(live, e.target)); live.addEventListener('change', e => { values.done?.(); e.target.blur(); });
  const MAP = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', Space: 's', ShiftLeft: 's' };
  addEventListener('keydown', e => { if (!self.active) return; if (e.key === 'Escape') return set(false); if (e.code === 'KeyR' && !e.ctrlKey && !e.metaKey) return nochmal(); if (e.code === 'KeyZ' || e.code === 'KeyY' || e.code === 'Backspace') { if (!e.ctrlKey && !e.metaKey) self.drive.retten?.(); return; } const k = MAP[e.code]; if (k) { K[k] = 1; auto = false; e.preventDefault(); } });
  addEventListener('keyup', e => { const k = MAP[e.code]; if (k) K[k] = 0; }); addEventListener('blur', () => { for (const k in K) K[k] = 0; });
  let sid = null; const stm = e => { const r = sp.getBoundingClientRect(); const w = (r.left + r.width / 2 - e.clientX) / (r.width / 2); setSt(Math.sign(w || 1) * Math.min(1, .4 + Math.abs(w) * 1.1)); }; // nah an der Mitte sacht, ab der Hälfte des Feldes voll
  sp.addEventListener('pointerdown', e => { sid = e.pointerId; sp.setPointerCapture(sid); auto = true; stm(e); e.preventDefault(); }); sp.addEventListener('pointermove', e => e.pointerId === sid && stm(e)); for (const t of ['pointerup', 'pointercancel']) sp.addEventListener(t, e => { if (e.pointerId === sid) { sid = null; setSt(0); } });
  for (const [id, k] of [['pstop', 'stop'], ['pdrift', 'drift']]) { const b = $(id); b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); touch[k] = 1; auto = true; b.classList.add('on'); e.preventDefault(); }); for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, () => { touch[k] = 0; b.classList.remove('on'); }); }
  stage.addEventListener('contextmenu', e => e.preventDefault());
  // Laufende Driftpunkte am Auto, danach kurz grün (sicher) oder rot (verloren)
  let plusM = null, plusZeit = 0; const plus = $('plus'); function zeigePlus(d, o, dt) { const m = o?.m; if (m && m !== plusM) { plusM = m; plusZeit = 1.1; plus.className = 'plus ' + (m.gut ? 'gut' : 'weg'); plus.textContent = m.gut ? `+${zahl(m.p)}` : `${zahl(m.p)} verloren`; } plusZeit -= dt; const live = o && o.p >= 20; if (live) { plusZeit = 0; plus.className = 'plus'; const s = `+${zahl(o.p)}${o.mal > 1 ? ` ×${String(o.mal).replace('.', ',')}` : ''}`; if (plus.textContent !== s) plus.textContent = s; } plus.hidden = !live && plusZeit <= 0; if (plus.hidden) return; const p = d.model.group.position, q = d.imBild(p.x, p.y + 4.4, p.z), w = stage.clientWidth, h = stage.clientHeight, b = plus.offsetWidth / 2 + 8; plus.style.transform = `translate(-50%, -100%) translate(${Math.max(b, Math.min(w - b, q.x * w))}px, ${Math.max(60, q.y * h) - Math.max(0, live ? 0 : (1.1 - plusZeit) * 26)}px)`; }
  const bars = hud.querySelectorAll('.meter i'), degEl = $('deg');
  function frame(dt) {
    inp.steer = (K.l ? 1 : 0) - (K.r ? 1 : 0) || touch.steer; inp.brake = K.d || touch.stop ? 1 : 0; inp.throttle = inp.brake ? 0 : K.u || auto ? 1 : 0; inp.handbrake = K.s || touch.drift ? 1 : 0;
    const d = self.drive; d.update(dt, inp); klang.takt(dt, d, inp); renderer.render(d.scene, d.camera); if (inp.throttle && !hint.hidden) hint.hidden = true;
    const k = d.car, t = k.drifting ? k.driftTime : 0, P = d.params.stages; bars.forEach((b, i) => b.style.setProperty('--p', Math.max(0, Math.min(1, (t - (P[i - 1] || 0)) / (P[i] - (P[i - 1] || 0)))).toFixed(2)));
    const s = d.jumpText || (k.boost > .05 ? 'Boost!' : k.drifting ? Math.abs(Math.round(k.slip * 57.3)) + '°' : ''); if (degEl.textContent !== s) degEl.textContent = s;
    const a = d.anzeige, u = $('uhr'), g = $('gross'); u.hidden = !a; if (!a) plus.hidden = true; g.hidden = !a?.gross && !a?.klein; if (a) { const say = (el, v) => { if (el.textContent !== v) el.textContent = v; }; say(u.children[0], a.zeit); say(u.children[1], a.runde); say(u.children[3], a.best); const l = u.children[2]; l.hidden = !a.balken; if (a.balken) { const [s, o, er] = a.balken; l.children[0].style.cssText = `--s:${(s * 100).toFixed(1)}%;--o:${(o * 100).toFixed(1)}%`; l.children[1].hidden = er === undefined; if (er !== undefined) l.children[1].style.cssText = `--s:${(er * 100).toFixed(1)}%;--o:0%`; } zeigePlus(d, a.offen, dt); say(g.children[0], a.gross); say(g.children[1], a.klein); }
  }
  // Zurück-Taste der Android-App: Fahrt beenden, Fenster schließen, sonst zum Spiel. spiel.js hat eine eigene.
  window.zurueckTaste ??= () => { if (self.active) { set(false); return true; } const d = document.querySelector('dialog[open]'); if (d) { d.close(); return true; } location.href = '../index.html'; return true; };
  return self;
}
