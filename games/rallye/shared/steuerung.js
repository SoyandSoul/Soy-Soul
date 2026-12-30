// Eingabe: Lenken mit Joystick, zwei Knöpfen, waagerechtem Regler oder Neigen, Gas von Hand oder automatisch, dazu Tastatur und Gamepad.
// Jeder Finger wird einzeln verfolgt und darf von Knopf zu Knopf rutschen, wie man es von Rennspielen am Handy kennt.
import { einst } from './speicher.js';
const klemme = (v, a, b) => v < a ? a : v > b ? b : v;
/** Wie weit ein Finger neben einer Taste liegen darf, in Bildpunkten */
const ZONE = { hand: 8, bremse: 14, gas: 28, links: 80, rechts: 80 };
export class Steuerung {
  constructor(feld) {
    this.f = feld; this.ein = { gas: 0, bremse: 0, hand: 0, lenk: 0 }; this.finger = new Map(); this.tasten = new Set(); this.K = {}; for (const id of ['links', 'rechts', 'gas', 'bremse', 'hand', 'stick', 'regler']) this.K[id] = feld.querySelector('[data-k=' + id + ']'); this.neig = 0; this.sanft = 0; this.um = { yaw: 0, nick: 0, an: false, ruhe: 9 }; // umsehen: Finger in der Bildmitte dreht die Kamera ums Auto
    const an = e => { if (e.target.closest?.('[data-frei]')) return; e.preventDefault(); const p = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, k: null }; if (this.mitte(p)) p.k = 'um'; this.finger.set(e.pointerId, p); this.lies(); }, zu = e => { const p = this.finger.get(e.pointerId); if (p) { if (p.k === 'um') { const U = this.um, w = Math.min(innerWidth, innerHeight); U.yaw = klemme(U.yaw - (e.clientX - p.x) / w * 3.4, -Math.PI, Math.PI); U.nick = klemme(U.nick + (e.clientY - p.y) / w * 1.7, -.45, .85); } p.x = e.clientX; p.y = e.clientY; this.lies(); } }, ab = e => { if (this.finger.delete(e.pointerId)) this.lies(); };
    feld.addEventListener('pointerdown', an); addEventListener('pointermove', zu); addEventListener('pointerup', ab); addEventListener('pointercancel', ab); feld.addEventListener('contextmenu', e => e.preventDefault()); addEventListener('blur', () => this.los()); addEventListener('resize', () => this.maße());
    addEventListener('keydown', e => { if (e.target.matches?.('input')) return; this.tasten.add(e.code); if (this.aktiv && /Arrow|Space/.test(e.code)) e.preventDefault(); }); addEventListener('keyup', e => this.tasten.delete(e.code));
    addEventListener('devicemotion', e => { const g = e.accelerationIncludingGravity; if (!g || g.x == null) return; const w = (screen.orientation?.angle ?? window.orientation ?? 0), a = w * Math.PI / 180, x = g.x * Math.cos(a) + g.y * Math.sin(a), n = Math.hypot(g.x, g.y, g.z) || 9.8; this.neig += (x / n - this.neig) * .35; }); this.maße();
  }
  los() { this.um.yaw = this.um.nick = 0; this.finger.clear(); this.tasten.clear(); this.sanft = 0; this.lies(); }
  maße() { const alt = this.R?.stick; this.R = {}; for (const k in this.K) { const r = this.K[k]?.getBoundingClientRect(); this.R[k] = r && r.width ? r : null; } if (this.K.stick?.classList.contains('an') && alt) this.R.stick = alt; }
  /** Beginnt der Finger in der Mitte und auf keiner Taste? Dann schaut er sich um, statt zu lenken */
  mitte(p) { const b = innerWidth, h = innerHeight, x = p.x / b, y = p.y / h, pc = document.body.classList.contains('pc'), hk = h > b; if (!pc && (x < .34 || x > .66 || y < .13 || hk && y > .60)) return false; for (const k in ZONE) if (this.R[k] && this.weit(p, this.R[k]) < 6) return false; const g = einst.steuerung === 'regler' && this.R.regler; return !(g && this.weit(p, g) < 24); }
  /** Je Bild: loslassen, dann dreht die Kamera nach kurzer Zeit von selbst zurück */
  schau(dt) { const U = this.um; U.an = [...this.finger.values()].some(p => p.k === 'um'); U.ruhe = U.an ? 0 : U.ruhe + dt; if (U.ruhe > .7) { const f = Math.exp(-dt * 3.4); U.yaw *= f; U.nick *= f; if (Math.abs(U.yaw) < .002) U.yaw = 0; if (Math.abs(U.nick) < .002) U.nick = 0; } return U; }
  /** Abstand eines Fingers zu einer Taste, 0 = darauf */
  weit(p, r) { return Math.hypot(Math.max(r.left - p.x, 0, p.x - r.right), Math.max(r.top - p.y, 0, p.y - r.bottom)); }
  lies() {
    const T = this.T = { l: 0, r: 0, gas: 0, bremse: 0, hand: 0, stick: null, regler: null }, R = this.R, a = einst.steuerung, G = this.stickG || 1, heim = a === 'stick' && R.stick || a === 'regler' && R.regler, seite = heim ? (heim.left + heim.right) / 2 > innerWidth / 2 : false; for (const p of this.finger.values()) { if (p.k === 'um') continue;
      const lenkt = p.k === a; // Joystick und Regler halten ihren Finger fest, auch wenn er weit zur Mitte wandert
      if (!lenkt) { // die Taste mit dem kleinsten Abstand gewinnt, jede hat einen unsichtbaren Rand
        let k = null, m = 1e9; for (const n in ZONE) if (R[n]) { const d = this.weit(p, R[n]), z = heim && (p.x > innerWidth / 2) === seite && a === 'stick' ? 8 : ZONE[n]; const mitte = Math.hypot(p.x - (R[n].left + R[n].right) / 2, p.y - (R[n].top + R[n].bottom) / 2) * 1e-3; if (d <= z && d + mitte < m) { m = d + mitte; k = n; } }
        if (k) { if (k === 'links') T.l = 1; else if (k === 'rechts') T.r = 1; else T[k] = 1; /* zwischen Gas und Handbremse gilt beides, so geht Handbremse mit Gas an einem Daumen */ const neben = (n, z) => { if (!R[n]) return false; const d = this.weit(p, R[n]); return d > 0 && d < z; }; if (k === 'hand' && neben('gas', 14) || k === 'gas' && neben('hand', 6)) T.gas = T.hand = 1; continue; } }
      if (a === 'stick' && (lenkt || heim && (p.x > innerWidth / 2) === seite)) { p.k = a; const r = 58 * G / einst.empfindlich, d = p.x - p.x0; if (Math.abs(d) > r * 1.35) p.x0 = p.x - Math.sign(d) * r * 1.35; T.stick = klemme((p.x - p.x0) / r, -1, 1); T.sx = p.x0; T.sy = p.y0; T.hoch = klemme((p.y - p.y0) / 58 / G, -1, 1); continue; }
      if (a === 'regler' && heim && (lenkt || p.x > heim.left - 40 && p.x < heim.right + 40 && p.y > heim.top - 110 && p.y < heim.bottom + 40)) { p.k = a; const w = (heim.width - heim.height) / 2; T.regler = klemme((p.x - (heim.left + heim.right) / 2) / (w / Math.max(1, einst.empfindlich)), -1, 1); } }
    const m = (k, v) => this.K[k]?.classList.toggle('an', !!v); m('links', T.l); m('rechts', T.r); m('gas', T.gas); m('bremse', T.bremse); m('hand', T.hand); m('regler', T.regler != null); const s = this.K.stick; if (s) { const an = T.stick != null, war = s.classList.contains('an'); s.classList.toggle('an', an); if (an) { Object.assign(s.style, { left: T.sx + 'px', top: T.sy + 'px', right: 'auto', bottom: 'auto', transformOrigin: '50% 50%', transform: `translate(-50%, -50%) scale(${G})` }); s.firstElementChild.style.transform = `translate(${T.stick * 44}px, ${(T.hoch || 0) * 26}px)`; } else if (war) { s.firstElementChild.style.transform = ''; this.heim?.(); } }
    const q = this.K.regler; if (q && R.regler) q.firstElementChild.style.transform = T.regler != null ? `translateX(${T.regler * 82}px)` : '';
  }
  /** Einmal je Bild. tempo in m/s, frei: Auto darf fahren (für automatisches Gas) */
  takt(dt, tempo, frei) {
    const T = this.T || (this.lies(), this.T), e = this.ein, t = k => this.tasten.has(k), a = einst.steuerung; let lenk = T.l - T.r, gas = T.gas, br = T.bremse, hand = T.hand, knopf = a === 'pfeile';
    if (T.stick != null) lenk = Math.abs(T.stick) < .05 ? 0 : -Math.sign(T.stick) * Math.abs(T.stick) ** 1.4; if (T.regler != null) lenk = Math.abs(T.regler) < .03 ? 0 : -Math.sign(T.regler) * Math.abs(T.regler) ** (einst.empfindlich < 1 ? 1.6 : 1.35); if (a === 'neigen') { const n = klemme(this.neig * 2.7 * einst.empfindlich, -1, 1); lenk = Math.abs(n) < .05 ? 0 : Math.sign(n) * ((Math.abs(n) - .05) / .95) ** 1.3; } if (einst.gasauto && frei && !br) gas = hand ? .4 : 1;
    if (t('ArrowLeft') || t('KeyA')) { lenk = 1; knopf = true; } if (t('ArrowRight') || t('KeyD')) { lenk = -1; knopf = true; } if (t('ArrowUp') || t('KeyW')) gas = 1; if (t('ArrowDown') || t('KeyS')) br = 1; if (t('Space')) hand = 1;
    // Knöpfe und Tasten kennen nur ganz oder gar nicht. Ohne Lenkhilfe schlägt das Rad deshalb nicht schlagartig ein, kurzes Antippen lenkt wenig
    if (!knopf && (T.stick != null || T.regler != null)) this.sanft = 0; else if (knopf || this.sanft) { const v = einst.hilfe >= 1 ? 40 : (lenk * this.sanft < 0 || !lenk ? 9 : 3.4) * einst.empfindlich; this.sanft += klemme(lenk - this.sanft, -dt * v, dt * v); lenk = this.sanft; }
    const g = this.pad(); if (g) { const x = g.axes[0] || 0; if (Math.abs(x) > .1) lenk = -Math.sign(x) * ((Math.abs(x) - .1) / .9) ** 1.3; gas = Math.max(gas, g.buttons[7]?.value || 0); br = Math.max(br, g.buttons[6]?.value || 0); if (g.buttons[0]?.pressed) hand = 1; }
    e.lenk = lenk; e.gas += klemme(gas - e.gas, -dt * 9, dt * 7); e.bremse += klemme(br - e.bremse, -dt * 12, dt * 8); e.hand = hand; return e;
  }
  pad() { const l = navigator.getGamepads?.(); if (l) for (const g of l) if (g?.connected && g.axes.length > 1) return g; return null; }
}
