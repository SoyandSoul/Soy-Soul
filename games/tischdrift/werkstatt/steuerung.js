// Eingaben: links ein Joystick, der unter dem Daumen erscheint, rechts Gas, Handbremse und Bremse. Dazu Tastatur und Gamepad.
import { store } from './speicher.js?v=0.12';

const TASTEN = { gas: 'Gas', hand: 'Hand&shy;bremse', brems: 'Bremse' }, MAP = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', Space: 's', ShiftLeft: 's' };
const klemme = (v, a, b) => v < a ? a : v > b ? b : v, dreh = w => Math.atan2(Math.sin(w), Math.cos(w)), REICH = 54; // so weit lässt sich der Stick ziehen (px)
export const GRUND = { art: 'richtung', links: false, gross: 1, lage: {}, profi: false };
/** Einstellungen des Spielers. art: richtung = das Auto fährt dorthin, wohin der Stick zeigt, seiten = links und rechts */
export const optionen = () => ({ ...GRUND, ...store.get('steuerung', {}) }), setzeOptionen = o => store.set('steuerung', { ...optionen(), ...o });
export const TIPPS = { rennen: { finger: 'Vor der Kurve bremsen, sauber einlenken, früh wieder ans Gas', tasten: 'Pfeiltasten fahren. Vor der Kurve bremsen, früh wieder ans Gas' }, drift: { finger: 'Einlenken, Handbremse kurz ziehen, dann den Winkel mit Gas halten', tasten: 'Pfeiltasten fahren, Leertaste ist die Handbremse' } };

export class Steuerung {
  constructor(hud) {
    this.inp = { throttle: 0, brake: 0, steer: 0, handbrake: 0 }; this.K = {}; this.stick = null; this.zeiger = new Map(); this.an = false; this.bau = false;
    const el = this.el = document.createElement('div'); el.className = 'steuer'; el.innerHTML = `<div class="griffzone stickfeld" id="stickfeld"></div><div class="stick" id="stick"><i></i></div><div class="griffzone tastenfeld" id="tastenfeld">${Object.entries(TASTEN).map(([id, n]) => `<div class="tk ${id}" id="t-${id}" data-t="${id}" role="button" aria-label="${n.replace('&shy;', '')}"><b></b><span>${n}</span></div>`).join('')}</div>`; hud.append(el);
    this.kreis = el.querySelector('.stick'); this.sf = el.querySelector('.stickfeld'); this.tf = el.querySelector('.tastenfeld'); this.tk = [...el.querySelectorAll('.tk')]; this.lade();
    const sf = this.sf; sf.addEventListener('pointerdown', e => { if (this.stick || this.bau) return; const r = el.getBoundingClientRect(); sf.setPointerCapture?.(e.pointerId); this.stick = { id: e.pointerId, x0: e.clientX - r.left, y0: e.clientY - r.top, dx: 0, dy: 0 }; this.zeigeStick(); e.preventDefault(); });
    sf.addEventListener('pointermove', e => { const s = this.stick; if (!s || e.pointerId !== s.id) return; const r = el.getBoundingClientRect(); let dx = e.clientX - r.left - s.x0, dy = e.clientY - r.top - s.y0; const l = Math.hypot(dx, dy); if (l > REICH * 1.5) { const f = 1 - REICH * 1.5 / l; s.x0 += dx * f; s.y0 += dy * f; dx -= dx * f; dy -= dy * f; } s.dx = dx; s.dy = dy; this.zeigeStick(); }); // der Stick läuft dem Daumen nach
    for (const t of ['pointerup', 'pointercancel']) sf.addEventListener(t, e => { if (this.stick?.id === e.pointerId) { this.stick = null; this.zeigeStick(); } });
    // Rechts zählt, wo der Finger gerade ist: Man kann vom Gas auf die Handbremse rutschen und dazwischen beide drücken
    const tf = this.tf; tf.addEventListener('pointerdown', e => { e.preventDefault(); if (this.bau) return this.greife(e); tf.setPointerCapture?.(e.pointerId); this.zeiger.set(e.pointerId, [e.clientX, e.clientY]); this.tasten(); }); tf.addEventListener('pointermove', e => { if (this.zug) return this.ziehe(e); if (this.zeiger.has(e.pointerId)) { this.zeiger.set(e.pointerId, [e.clientX, e.clientY]); this.tasten(); } }); for (const t of ['pointerup', 'pointercancel']) tf.addEventListener(t, e => { this.zug = null; if (this.zeiger.delete(e.pointerId)) this.tasten(); });
    addEventListener('keydown', e => { const k = MAP[e.code]; if (this.an && k && !e.ctrlKey && !e.metaKey) { this.K[k] = 1; e.preventDefault(); } }); addEventListener('keyup', e => { const k = MAP[e.code]; if (k) this.K[k] = 0; }); addEventListener('blur', () => this.los());
  }
  lade() { const o = this.o = optionen(); this.el.classList.toggle('links', !!o.links); this.el.style.setProperty('--g', klemme(+o.gross || 1, .8, 1.3)); for (const t of this.tk) { const [x, y] = o.lage?.[t.dataset.t] || [0, 0]; t.style.translate = `${klemme(+x || 0, -400, 400)}px ${klemme(+y || 0, -500, 200)}px`; } }
  /** Im Rennen gibt es nur Gas und Bremse, im Drift dazu die Handbremse */
  setFahrart(a) { this.ohneHand = a === 'rennen'; this.el.classList.toggle('nurfuss', this.ohneHand); }
  start() { this.an = true; this.los(); this.lade(); }
  stopp() { this.an = false; this.los(); }
  los() { for (const k in this.K) this.K[k] = 0; this.stick = null; this.zeiger.clear(); this.druck = {}; this.tasten(); this.zeigeStick(); }
  zeigeStick() { const s = this.stick, k = this.kreis; k.classList.toggle('an', !!s); if (!s) { k.style.transform = ''; k.firstChild.style.transform = ''; return; } k.style.transform = `translate(${s.x0}px, ${s.y0}px)`; const l = Math.hypot(s.dx, s.dy) || 1, f = Math.min(1, REICH / l); k.firstChild.style.transform = `translate(${s.dx * f}px, ${s.dy * f}px)`; }
  tasten() {
    const d = this.druck = { gas: 0, hand: 0, brems: 0 }; for (const [x, y] of this.zeiger.values()) for (const t of this.tk) { const r = t.getBoundingClientRect(), rx = r.width / 2 + 18, ry = r.height / 2 + 18, a = (x - r.left - r.width / 2) / rx, b = (y - r.top - r.height / 2) / ry; if (Math.max(Math.abs(a), Math.abs(b)) > 1 || a * a + b * b > 1.35) continue; const id = t.dataset.t; d[id] = Math.max(d[id], id === 'gas' ? klemme(.45 + (r.bottom - r.height * .12 - y) / (r.height * .55) * .55, .45, 1) : 1); }
    for (const t of this.tk) { const v = d[t.dataset.t]; t.classList.toggle('on', v > 0); t.firstChild.style.transform = `scaleY(${v})`; }
  }
  // ---------- Knöpfe verschieben ----------
  greife(e) { const t = e.target.closest('.tk'); if (!t) return; this.tf.setPointerCapture?.(e.pointerId); const [x, y] = this.o.lage?.[t.dataset.t] || [0, 0]; this.zug = { t, x: e.clientX - x, y: e.clientY - y }; }
  ziehe(e) { const { t, x, y } = this.zug, id = t.dataset.t, r0 = this.el.getBoundingClientRect(), alt = this.o.lage?.[id] || [0, 0], r = t.getBoundingClientRect(); let nx = e.clientX - x, ny = e.clientY - y; nx = klemme(nx, alt[0] + r0.left + 6 - r.left, alt[0] + r0.right - 6 - r.right); ny = klemme(ny, alt[1] + r0.top + r0.height * .35 - r.top, alt[1] + r0.bottom - 6 - r.bottom); setzeOptionen({ lage: { ...this.o.lage, [id]: [Math.round(nx), Math.round(ny)] } }); this.lade(); }
  umbau(an) { this.bau = an; this.zug = null; this.el.classList.toggle('bau', an); this.los(); }

  /** Eingabe dieses Augenblicks. fahrt: für die Umrechnung vom Bildschirm auf den Tisch */
  lies(fahrt) {
    const i = this.inp, K = this.K, D = this.druck || {}, pad = navigator.getGamepads?.()[0] || [...(navigator.getGamepads?.() || [])].find(Boolean); let steer = (K.l ? 1 : 0) - (K.r ? 1 : 0), gas = Math.max(K.u ? 1 : 0, D.gas || 0), brems = Math.max(K.d ? 1 : 0, D.brems || 0), hand = K.s || D.hand ? 1 : 0;
    let sx = 0, sy = 0; if (this.stick) { sx = this.stick.dx / REICH; sy = this.stick.dy / REICH; }
    if (pad?.connected) { const b = n => pad.buttons[n]?.value || 0, [ax, ay] = pad.axes; if (Math.hypot(ax, ay) > .14) { sx = ax; sy = ay; } gas = Math.max(gas, b(7)); brems = Math.max(brems, b(6)); if (b(0) > .5 || b(5) > .5) hand = 1; if (gas + brems + hand) this.gepadt = true; }
    if (!steer && (sx || sy)) steer = this.o.art === 'richtung' && !fahrt.hinterher ? this.richtung(fahrt, sx, sy) : -Math.sign(sx) * Math.min(1, Math.max(0, Math.abs(sx) - .08) / .86) ** 1.25;
    i.steer = klemme(steer, -1, 1); i.throttle = gas; i.brake = brems; i.handbrake = this.ohneHand ? 0 : hand; return i;
  }
  // Das Auto soll dorthin fahren, wohin der Stick auf dem Bildschirm zeigt
  richtung(fahrt, sx, sy) {
    const m = Math.hypot(sx, sy); if (m < .16) return 0; const k = fahrt.car, e = fahrt.camera.matrixWorld.elements; let rx = e[0], rz = e[2], ux = -e[8] + e[4], uz = -e[10] + e[6]; const a = Math.hypot(rx, rz) || 1, b = Math.hypot(ux, uz) || 1; rx /= a; rz /= a; ux /= b; uz /= b;
    const wx = rx * sx - ux * sy, wz = rz * sx - uz * sy, ziel = Math.atan2(-wz, wx), v = Math.hypot(k.vx, k.vz), rueck = k.speed < -2, fahrtrichtung = v > 12 && !rueck ? Math.atan2(-k.vz, k.vx) : k.yaw, d = dreh(ziel - fahrtrichtung) - (rueck ? 0 : .07 / (fahrt.params?.tempo || 1) * (k.path || 0)); // etwas vorhalten, sonst schlingert es
    return klemme((rueck ? -d : d) / .62, -1, 1) * Math.min(1, m * 1.5);
  }
}
