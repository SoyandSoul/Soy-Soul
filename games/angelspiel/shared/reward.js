// Angelspiel – Münzflug, hochzählendes Geld und kleine Medaillen
const TAP = { x: 0, y: 0, t: -1e9 }; addEventListener('pointerdown', e => { TAP.x = e.clientX; TAP.y = e.clientY; TAP.t = performance.now(); }, true);
const fmt = n => Math.round(n).toLocaleString('de-DE'), seen = e => { if (!e) return null; const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 ? r : null; };
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function fly(cls, from, to, n, each, html) { // n Teile von from nach to, in weichem Bogen
  for (let i = 0; i < n; i++) {
    const e = document.createElement('i'); e.className = 'flyer ' + cls; if (html) e.innerHTML = html; document.body.appendChild(e); const a = Math.random() * 6.28, r = 22 + Math.random() * 46, mx = from.x + Math.cos(a) * r, my = from.y + Math.sin(a) * r * 0.8 - 18, bx = (mx + to.x) / 2 + (Math.random() - 0.5) * 70, by = Math.min(my, to.y) * 0.5 + (my + to.y) * 0.25, T = (x, y, s) => `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${s})`;
    const an = e.animate([{ transform: T(from.x, from.y, 0.3), opacity: 0 }, { transform: T(mx, my, 1.1), opacity: 1, offset: 0.28, easing: 'ease-in' }, { transform: T(bx, by, 1), opacity: 1, offset: 0.68, easing: 'ease-in' }, { transform: T(to.x, to.y, 0.7), opacity: 1 }], { duration: 620 + i * 45, easing: 'ease-out', fill: 'both' }); an.onfinish = () => { e.remove(); each && each(i); }; an.oncancel = () => e.remove();
  }
}
export class Money {
  constructor(audio) { this.audio = audio; this.v = null; this.run = 0; }
  target() { const M = document.getElementById('mTent'); return !M.classList.contains('hidden') ? document.querySelector('#xpBox .coins') : document.getElementById('money'); }
  put(v) { const s = fmt(v), a = document.getElementById('money'), b = document.querySelector('#xpBox .coins'); if (a.textContent !== s) a.textContent = s; if (b && b.firstChild && b.firstChild.nodeType === 3) b.firstChild.nodeValue = s; }
  /* Neuer Kontostand. Steigt er, fliegen Münzen von der Stelle des letzten Tipps ins Konto und die Zahl läuft hoch */
  set(now) {
    const old = this.v; this.v = now; if (old == null || now <= old || document.hidden || calm()) { this.run++; this.put(now); return; } const id = ++this.run;
    requestAnimationFrame(() => {
      if (id !== this.run) return; const t = seen(this.target()); if (!t) { this.put(now); return; } const D = now - old, n = Math.max(3, Math.min(14, Math.round(2 + Math.log2(D + 1)))), toast = document.getElementById('toast'), tr = !toast.classList.contains('hidden') && seen(toast), fresh = performance.now() - TAP.t < 900, from = fresh ? { x: TAP.x, y: TAP.y } : tr ? { x: tr.left + tr.width / 2, y: tr.top + tr.height / 2 } : { x: innerWidth / 2, y: innerHeight * 0.55 };
      this.put(old); let k = 0; fly('coin', from, { x: t.left + Math.min(t.width, 60) / 2, y: t.top + t.height / 2 }, n, i => { if (i < 10) this.audio.coinUp(i); k++; if (id !== this.run) return; const el = this.target(); el && el.animate([{ transform: 'scale(1.16)' }, { transform: 'scale(1)' }], { duration: 130 }); this.put(k >= n ? now : old + D * k / n); }); setTimeout(() => { if (id === this.run) this.put(now); }, 1700);
    });
  }
}
/* Sterne fliegen nach dem Fang in die Anzeige oben */
export function starFly(n, done) { const t = seen(document.getElementById('lvlT')); if (!t || calm() || document.hidden) return done && done(); let k = 0; fly('star', { x: innerWidth / 2, y: innerHeight * 0.45 }, { x: t.left + t.width / 2, y: t.top + t.height / 2 }, n, () => { if (++k === n) { document.getElementById('lvl').animate([{ transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' }); done && done(); } }, '★'); }
