// Eingabe: Joystick und Pedale (Standard), Lenkpfeile, automatisches Gas, Neigen, dazu Tastatur und Gamepad.
// Jeder Finger wird einzeln verfolgt und darf von Knopf zu Knopf rutschen, wie man es von Rennspielen am Handy kennt.
import { einst } from './speicher.js';
const klemme = (v, a, b) => v < a ? a : v > b ? b : v;
export class Steuerung {
  constructor(feld) {
    this.f = feld; this.ein = { gas: 0, bremse: 0, hand: 0, lenk: 0 }; this.finger = new Map(); this.tasten = new Set(); this.K = {}; for (const id of ['links', 'rechts', 'gas', 'bremse', 'hand', 'stick']) this.K[id] = feld.querySelector('[data-k=' + id + ']'); this.neig = 0;
    const an = e => { if (e.target.closest?.('[data-frei]')) return; e.preventDefault(); this.finger.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, k: null }); this.lies(); }, zu = e => { const p = this.finger.get(e.pointerId); if (p) { p.x = e.clientX; p.y = e.clientY; this.lies(); } }, ab = e => { if (this.finger.delete(e.pointerId)) this.lies(); };
    feld.addEventListener('pointerdown', an); addEventListener('pointermove', zu); addEventListener('pointerup', ab); addEventListener('pointercancel', ab); feld.addEventListener('contextmenu', e => e.preventDefault()); addEventListener('blur', () => this.los()); addEventListener('resize', () => this.maße());
    addEventListener('keydown', e => { if (e.target.matches?.('input')) return; this.tasten.add(e.code); if (this.aktiv && /Arrow|Space/.test(e.code)) e.preventDefault(); }); addEventListener('keyup', e => this.tasten.delete(e.code));
    addEventListener('devicemotion', e => { const g = e.accelerationIncludingGravity; if (!g || g.x == null) return; const w = (screen.orientation?.angle ?? window.orientation ?? 0), a = w * Math.PI / 180, x = g.x * Math.cos(a) + g.y * Math.sin(a), n = Math.hypot(g.x, g.y, g.z) || 9.8; this.neig += (x / n - this.neig) * .35; }); this.maße();
  }
  los() { this.finger.clear(); this.tasten.clear(); this.lies(); }
  maße() { this.R = {}; for (const k in this.K) { const r = this.K[k]?.getBoundingClientRect(); this.R[k] = r && r.width ? r : null; } }
  drin(p, r, z) { return r && p.x > r.left - z && p.x < r.right + z && p.y > r.top - z && p.y < r.bottom + z; }
  lies() {
    const T = this.T = { l: 0, r: 0, gas: 0, bremse: 0, hand: 0, stick: null }, R = this.R, a = einst.steuerung; for (const p of this.finger.values()) {
      const links = this.K.links && (einst.seiten ? p.x > innerWidth / 2 : p.x < innerWidth / 2); if (this.drin(p, R.hand, 6)) { T.hand = 1; if (a !== 'auto' && this.drin(p, R.gas, 14)) T.gas = 1; continue; }
      if ((a === 'stick' || a === 'auto') && links) { const r = 58 / einst.empfindlich, d = p.x - p.x0; if (Math.abs(d) > r * 1.35) p.x0 = p.x - Math.sign(d) * r * 1.35; T.stick = klemme((p.x - p.x0) / r, -1, 1); T.sx = p.x0; T.sy = p.y0; T.hoch = klemme((p.y - p.y0) / 58, -1, 1); continue; } if (links && R.links) { const m = (R.links.right + R.rechts.left) / 2; if (p.y > R.links.top - 90) p.x < m ? T.l = 1 : T.r = 1; continue; }
      if (this.drin(p, R.bremse, 12)) T.bremse = 1; else if (this.drin(p, R.gas, 26)) T.gas = 1; }
    const m = (k, v) => this.K[k]?.classList.toggle('an', !!v); m('links', T.l); m('rechts', T.r); m('gas', T.gas); m('bremse', T.bremse); m('hand', T.hand); const s = this.K.stick; if (s) { s.classList.toggle('an', T.stick != null); if (T.stick != null) { s.style.left = T.sx + 'px'; s.style.top = T.sy + 'px'; s.firstElementChild.style.transform = `translate(${T.stick * 44}px, ${(T.hoch || 0) * 26}px)`; } else s.firstElementChild.style.transform = ''; }
  }
  /** Einmal je Bild. tempo in m/s, frei: Auto darf fahren (für automatisches Gas) */
  takt(dt, tempo, frei) {
    const T = this.T || (this.lies(), this.T), e = this.ein, t = k => this.tasten.has(k), a = einst.steuerung; let lenk = T.l - T.r, gas = T.gas, br = T.bremse, hand = T.hand;
    if (T.stick != null) lenk = Math.abs(T.stick) < .04 ? 0 : -Math.sign(T.stick) * Math.abs(T.stick) ** 1.25; if (a === 'neigen') { const n = klemme(this.neig * 2.7 * einst.empfindlich, -1, 1); lenk = Math.abs(n) < .05 ? 0 : Math.sign(n) * ((Math.abs(n) - .05) / .95) ** 1.15; } if (a === 'auto' && frei && !br) gas = hand ? .4 : 1;
    if (t('ArrowLeft') || t('KeyA')) lenk = 1; if (t('ArrowRight') || t('KeyD')) lenk = -1; if (t('ArrowUp') || t('KeyW')) gas = 1; if (t('ArrowDown') || t('KeyS')) br = 1; if (t('Space')) hand = 1;
    const g = this.pad(); if (g) { const x = g.axes[0] || 0; if (Math.abs(x) > .1) lenk = -Math.sign(x) * ((Math.abs(x) - .1) / .9) ** 1.3; gas = Math.max(gas, g.buttons[7]?.value || 0); br = Math.max(br, g.buttons[6]?.value || 0); if (g.buttons[0]?.pressed) hand = 1; }
    e.lenk = lenk; e.gas += klemme(gas - e.gas, -dt * 9, dt * 7); e.bremse += klemme(br - e.bremse, -dt * 12, dt * 8); e.hand = hand; return e;
  }
  pad() { const l = navigator.getGamepads?.(); if (l) for (const g of l) if (g?.connected && g.axes.length > 1) return g; return null; }
}
