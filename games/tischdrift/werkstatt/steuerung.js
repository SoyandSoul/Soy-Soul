// Eingaben: linker Daumen lenkt (Pfeile, Lenkrad oder Joystick), rechter Daumen bedient Gas, Bremse und Handbremse. Dazu Tastatur und Gamepad.
import { store } from './speicher.js?v=0.15';

const B = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
export const BILD = {
  pfeile: B('<path d="M10 6 4 12l6 6M14 6l6 6-6 6"/>'), stick: B('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.6" fill="currentColor"/>'),
  rad: B('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.4"/><path d="M3.300 10.500 9.700 11.500M20.700 10.500 14.300 11.500M12 14.400V21"/>'),
  gas: B('<path d="M8 3h8l1.500 18h-11z"/><path d="M9.800 8h4.400M9.400 12h5.200M9 16h6"/>'), brems: B('<rect x="4" y="6" width="16" height="12" rx="2.500"/><path d="M9 9.500v5M12 9.500v5M15 9.500v5"/>'), hand: B('<circle cx="12" cy="12" r="6"/><path d="M12 9v3.600M12 15v.1M4.600 6a9.500 9.500 0 0 0 0 12M19.400 6a9.500 9.500 0 0 1 0 12"/>'),
};
const TASTEN = { gas: 'Gas', brems: 'Bremse', hand: 'Handbremse' }, MAP = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', Space: 's', ShiftLeft: 's' };
const klemme = (v, a, b) => v < a ? a : v > b ? b : v, dreh = w => Math.atan2(Math.sin(w), Math.cos(w)), REICH = 54, VOLL = 1.35; // so weit lässt sich der Stick ziehen (px), so weit das Lenkrad drehen (rad)
export const LENKUNG = { pfeile: ['Pfeile', 'Links und rechts antippen oder halten'], rad: ['Lenkrad', 'Drehen, für feines Lenken'], stick: ['Joystick', 'Das Auto fährt dorthin, wohin du zeigst'] };
export const GRUND = { lenkung: 'pfeile', links: false, gross: 1, platz: {}, profi: false };
/** Einstellungen des Spielers. lenkung: pfeile, rad oder stick; links: Seiten getauscht; platz: verschobene Knöpfe */
export const optionen = () => ({ ...GRUND, ...store.get('steuerung', {}) }), setzeOptionen = o => store.set('steuerung', { ...optionen(), ...o });
export const TIPPS = { rennen: { finger: 'Vor der Kurve bremsen, einlenken, früh wieder Gas', tasten: 'Pfeiltasten fahren. Vor der Kurve bremsen, früh wieder ans Gas' }, drift: { finger: 'Einlenken, Daumen kurz vom Gas hoch auf die Handbremse, dann weiter Gas geben', tasten: 'Pfeiltasten fahren, Leertaste ist die Handbremse' } };

export class Steuerung {
  constructor(hud) {
    this.inp = { throttle: 0, brake: 0, steer: 0, handbrake: 0 }; this.K = {}; this.stick = this.rad = null; this.zeiger = new Map(); this.lenker = new Map(); this.an = false; this.bau = false;
    const el = this.el = document.createElement('div'); el.className = 'steuer'; el.innerHTML = `<div class="griffzone lenkfeld" id="lenkfeld"></div><div class="stick" id="stick"><i></i></div><div class="lk pfeile" data-t="pfeile"><i id="t-links">${B('<path d="M15 5 8 12l7 7"/>')}</i><i id="t-rechts">${B('<path d="m9 5 7 7-7 7"/>')}</i></div><div class="lk rad" id="lenkrad" data-t="rad">${BILD.rad}</div><div class="griffzone tastenfeld" id="tastenfeld">${Object.entries(TASTEN).map(([id, n]) => `<div class="tk ${id}" id="t-${id}" data-t="${id}" role="button" aria-label="${n}"><b></b>${BILD[id]}<span>${n}</span></div>`).join('')}</div>`; hud.append(el);
    const $ = q => el.querySelector(q); this.kreis = $('.stick'); this.lf = $('.lenkfeld'); this.tf = $('.tastenfeld'); this.tk = [...el.querySelectorAll('.tk')]; this.pf = $('.pfeile'); this.lr = $('.rad'); this.lade();
    // ---------- Links: lenken. Die ganze linke Bildhälfte zählt, der Daumen muss nichts genau treffen ----------
    const lf = this.lf; lf.addEventListener('pointerdown', e => { e.preventDefault(); if (this.bau) return this.greife(e); lf.setPointerCapture?.(e.pointerId); const a = this.o.lenkung, r = el.getBoundingClientRect();
      if (a === 'pfeile') { this.lenker.set(e.pointerId, e.clientX); this.pfeile(); } else if (a === 'rad') { if (!this.rad) this.rad = { id: e.pointerId, p: this.umNabe(e), w: 0 }; } else if (!this.stick) { this.stick = { id: e.pointerId, x0: e.clientX - r.left, y0: e.clientY - r.top, dx: 0, dy: 0 }; this.zeigeStick(); } });
    lf.addEventListener('pointermove', e => {
      if (this.zug) return this.ziehe(e); if (this.lenker.has(e.pointerId)) { this.lenker.delete(e.pointerId); this.lenker.set(e.pointerId, e.clientX); this.pfeile(); }
      if (this.rad?.id === e.pointerId) { const R = this.rad, [ax, ay] = R.p, b = R.p = this.umNabe(e), m = this.lr.offsetWidth * .28, l = Math.max(m, Math.hypot(ax, ay)) * Math.max(m, Math.hypot(...b)); R.w = klemme(R.w + (ax * b[1] - ay * b[0]) / l, -VOLL * 1.12, VOLL * 1.12); this.zeigeRad(); }
      const s = this.stick; if (s?.id === e.pointerId) { const r = el.getBoundingClientRect(); let dx = e.clientX - r.left - s.x0, dy = e.clientY - r.top - s.y0; const l = Math.hypot(dx, dy); if (l > REICH * 1.5) { const f = 1 - REICH * 1.5 / l; s.x0 += dx * f; s.y0 += dy * f; dx -= dx * f; dy -= dy * f; } s.dx = dx; s.dy = dy; this.zeigeStick(); } // der Stick läuft dem Daumen nach
    });
    for (const t of ['pointerup', 'pointercancel']) lf.addEventListener(t, e => { this.zug = null; if (this.lenker.delete(e.pointerId)) this.pfeile(); if (this.rad?.id === e.pointerId) { this.rad = null; this.zeigeRad(); } if (this.stick?.id === e.pointerId) { this.stick = null; this.zeigeStick(); } });
    // ---------- Rechts: Pedale. Es zählt, wo der Finger gerade ist, man kann also von einem Pedal aufs andere rutschen ----------
    const tf = this.tf; tf.addEventListener('pointerdown', e => { e.preventDefault(); if (this.bau) return this.greife(e); tf.setPointerCapture?.(e.pointerId); this.zeiger.set(e.pointerId, [e.clientX, e.clientY]); this.tasten(); }); tf.addEventListener('pointermove', e => { if (this.zug) return this.ziehe(e); const z = this.zeiger.get(e.pointerId); if (z) { z[0] = e.clientX; z[1] = e.clientY; this.tasten(); } }); for (const t of ['pointerup', 'pointercancel']) tf.addEventListener(t, e => { this.zug = null; if (this.zeiger.delete(e.pointerId)) this.tasten(); });
    addEventListener('keydown', e => { const k = MAP[e.code]; if (this.an && k && !e.ctrlKey && !e.metaKey) { this.K[k] = 1; e.preventDefault(); } }); addEventListener('keyup', e => { const k = MAP[e.code]; if (k) this.K[k] = 0; }); addEventListener('blur', () => this.los());
  }
  lade() { const o = this.o = optionen(); if (!LENKUNG[o.lenkung]) o.lenkung = 'pfeile'; const el = this.el; el.classList.toggle('links', !!o.links); el.dataset.lenkung = o.lenkung; el.style.setProperty('--g', klemme(+o.gross || 1, .8, 1.3)); for (const t of [...this.tk, this.pf, this.lr]) { const [x, y] = o.platz?.[t.dataset.t] || [0, 0]; t.style.translate = `${klemme(+x || 0, -500, 500)}px ${klemme(+y || 0, -400, 200)}px`; } }
  /** Im Rennen gibt es nur Gas und Bremse, im Drift dazu die Handbremse */
  setFahrart(a) { this.ohneHand = a === 'rennen'; this.el.classList.toggle('nurfuss', this.ohneHand); }
  start() { this.an = true; this.los(); this.lade(); }
  stopp() { this.an = false; this.los(); }
  los() { for (const k in this.K) this.K[k] = 0; this.stick = this.rad = null; this.zeiger.clear(); this.lenker.clear(); this.tasten(); this.pfeile(); this.zeigeRad(); this.zeigeStick(); }
  // ---------- Pfeile: Die Mitte zwischen beiden ist die Grenze, so geht das Umlenken ohne Absetzen ----------
  pfeile() { let s = 0; if (this.lenker.size) { const r = this.pf.getBoundingClientRect(), x = [...this.lenker.values()].at(-1); s = x < r.left + r.width / 2 ? 1 : -1; } this.seite = s; this.pf.children[0].classList.toggle('on', s > 0); this.pf.children[1].classList.toggle('on', s < 0); }
  umNabe(e) { const r = this.lr.getBoundingClientRect(); return [e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2]; }
  zeigeRad() { const w = this.rad?.w || 0; this.lr.classList.toggle('on', !!this.rad); this.lr.firstChild.style.transform = `rotate(${w}rad)`; }
  zeigeStick() { const s = this.stick, k = this.kreis; k.classList.toggle('an', !!s); if (!s) { k.style.transform = ''; k.firstChild.style.transform = ''; return; } k.style.transform = `translate(${s.x0}px, ${s.y0}px)`; const l = Math.hypot(s.dx, s.dy) || 1, f = Math.min(1, REICH / l); k.firstChild.style.transform = `translate(${s.dx * f}px, ${s.dy * f}px)`; }
  /** Gas ist ganz oder gar nicht, nur mit Profi-Handling zählt die Höhe des Daumens. Wer vom Gas auf die Handbremse rutscht, bleibt auf dem Gas */
  tasten() {
    const d = this.druck = { gas: 0, hand: 0, brems: 0 };
    for (const z of this.zeiger.values()) {
      const [x, y] = z, da = {}; for (const t of this.tk) { const r = t.getBoundingClientRect(); if (!r.width) continue; const rx = r.width / 2 + 18, ry = r.height / 2 + 18, a = (x - r.left - r.width / 2) / rx, b = (y - r.top - r.height / 2) / ry; if (Math.max(Math.abs(a), Math.abs(b)) > 1 || a * a + b * b > 1.35) continue; const id = t.dataset.t; da[id] = id === 'gas' && this.o.profi ? klemme(.45 + (r.bottom - r.height * .12 - y) / (r.height * .55) * .55, .45, 1) : 1; }
      if (da.gas) z[2] = da.gas; else if (da.hand) da.gas = z[2] || 0; else z[2] = 0; for (const k in da) d[k] = Math.max(d[k], da[k]);
    }
    for (const t of this.tk) { const v = d[t.dataset.t]; t.classList.toggle('on', v > 0); t.firstChild.style.transform = `scaleY(${v})`; }
  }
  // ---------- Knöpfe verschieben ----------
  greife(e) { const t = [...this.tk, this.pf, this.lr].find(t => { const r = t.getBoundingClientRect(); return r.width && e.clientX > r.left - 8 && e.clientX < r.right + 8 && e.clientY > r.top - 8 && e.clientY < r.bottom + 8; }); if (!t) return; e.currentTarget.setPointerCapture?.(e.pointerId); const [x, y] = this.o.platz?.[t.dataset.t] || [0, 0]; this.zug = { t, x: e.clientX - x, y: e.clientY - y }; }
  ziehe(e) { const { t, x, y } = this.zug, id = t.dataset.t, r0 = this.el.getBoundingClientRect(), alt = this.o.platz?.[id] || [0, 0], r = t.getBoundingClientRect(); let nx = e.clientX - x, ny = e.clientY - y; nx = klemme(nx, alt[0] + r0.left + 6 - r.left, alt[0] + r0.right - 6 - r.right); ny = klemme(ny, alt[1] + r0.top + r0.height * .2 - r.top, alt[1] + r0.bottom - 6 - r.bottom); setzeOptionen({ platz: { ...this.o.platz, [id]: [Math.round(nx), Math.round(ny)] } }); this.lade(); }
  umbau(an) { this.bau = an; this.zug = null; this.el.classList.toggle('bau', an); this.los(); }

  /** Eingabe dieses Augenblicks. fahrt: für die Umrechnung vom Bildschirm auf den Tisch */
  lies(fahrt) {
    const i = this.inp, K = this.K, D = this.druck || {}, pad = navigator.getGamepads?.()[0] || [...(navigator.getGamepads?.() || [])].find(Boolean); let steer = (K.l ? 1 : 0) - (K.r ? 1 : 0), gas = Math.max(K.u ? 1 : 0, D.gas || 0), brems = Math.max(K.d ? 1 : 0, D.brems || 0), hand = K.s || D.hand ? 1 : 0;
    let sx = 0, sy = 0, zeigt = false; if (this.stick) { sx = this.stick.dx / REICH; sy = this.stick.dy / REICH; zeigt = true; }
    if (pad?.connected) { const b = n => pad.buttons[n]?.value || 0, [ax, ay] = pad.axes; if (Math.hypot(ax, ay) > .14) { sx = ax; sy = ay; zeigt = this.o.lenkung === 'stick'; } gas = Math.max(gas, b(7)); brems = Math.max(brems, b(6)); if (b(0) > .5 || b(5) > .5) hand = 1; if (gas + brems + hand) this.gepadt = true; }
    if (!steer) steer = this.seite || (this.rad ? -Math.sign(this.rad.w) * Math.min(1, Math.max(0, Math.abs(this.rad.w) - .03) / (VOLL - .03)) : 0);
    if (!steer && (sx || sy)) steer = zeigt && !fahrt.hinterher ? this.richtung(fahrt, sx, sy) : -Math.sign(sx) * Math.min(1, Math.max(0, Math.abs(sx) - .08) / .86) ** 1.25;
    const v = fahrt.car?.speed || 0, r = fahrt.phase !== 'bereit' && (this.rueck ? v < 6 : v < 1.5); if (r !== this.rueck) { this.rueck = r; this.tk.find(t => t.dataset.t === 'brems').lastChild.textContent = r ? 'Rückwärts' : 'Bremse'; } // im Stand ist die Bremse der Rückwärtsgang
    i.steer = klemme(steer, -1, 1); i.throttle = gas; i.brake = brems; i.handbrake = this.ohneHand ? 0 : hand; return i;
  }
  // Joystick bei fester Kamera: Das Auto soll dorthin fahren, wohin der Stick auf dem Bildschirm zeigt
  richtung(fahrt, sx, sy) {
    const m = Math.hypot(sx, sy); if (m < .16) return 0; const k = fahrt.car, e = fahrt.camera.matrixWorld.elements; let rx = e[0], rz = e[2], ux = -e[8] + e[4], uz = -e[10] + e[6]; const a = Math.hypot(rx, rz) || 1, b = Math.hypot(ux, uz) || 1; rx /= a; rz /= a; ux /= b; uz /= b;
    const wx = rx * sx - ux * sy, wz = rz * sx - uz * sy, ziel = Math.atan2(-wz, wx), v = Math.hypot(k.vx, k.vz), rueck = k.speed < -2, fahrtrichtung = v > 12 && !rueck ? Math.atan2(-k.vz, k.vx) : k.yaw, d = dreh(ziel - fahrtrichtung) - (rueck ? 0 : .07 / (fahrt.params?.tempo || 1) * (k.path || 0)); // etwas vorhalten, sonst schlingert es
    return klemme((rueck ? -d : d) / .62, -1, 1) * Math.min(1, m * 1.5);
  }
}
