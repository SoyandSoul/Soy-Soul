// Anzeige unten in der Mitte: runder Drehzahlmesser mit Zahlen und rotem Bereich, Tempo, Gang und der Ladedruck in bar.
// Die Skala wird je Motor einmal gebaut, im Fahren ändern sich nur Zeiger, Band und Zahlen.
const klemme = (v, a, b) => v < a ? a : v > b ? b : v, X = 110, Y = 104, W0 = -196, W1 = 212, SEG = 10;
const punkt = (t, r) => { const a = (W0 + W1 * t) * Math.PI / 180; return [X + Math.cos(a) * r, Y + Math.sin(a) * r]; }, f1 = v => v.toFixed(1), bogen = (a, b, r) => { const p = punkt(a, r), q = punkt(b, r); return `M${f1(p[0])} ${f1(p[1])}A${r} ${r} 0 ${(b - a) * W1 > 180 ? 1 : 0} 1 ${f1(q[0])} ${f1(q[1])}`; };
export class Tacho {
  constructor(el) { this.el = el; this.id = ''; this.alt = {}; }
  /** m: Motorwerte aus teile.js */
  bau(m) {
    const id = [m.id, m.umax, m.turbo || 0].join(); if (id === this.id) return; this.id = id; this.alt = {}; this.umax = m.umax; this.max = Math.ceil((m.umax + 150) / 1000) * 1000; this.rot = m.umax * .935; this.turbo = m.turbo || 0; let s = '';
    for (let u = 0; u <= this.max; u += 250) { const t = u / this.max, voll = u % 1000 === 0, halb = u % 500 === 0; if (!halb && this.max > 8000) continue; const p = punkt(t, 93), q = punkt(t, voll ? 80 : halb ? 85 : 89), heiss = u >= this.rot; s += `<path d="M${f1(p[0])} ${f1(p[1])}L${f1(q[0])} ${f1(q[1])}" class="${voll ? 'gr' : 'kl'}${heiss ? ' ro' : ''}"/>`; if (voll) { const z = punkt(t, 69); s += `<text x="${f1(z[0])}" y="${f1(z[1])}" class="za${heiss ? ' ro' : ''}">${u / 1000}</text>`; } }
    this.el.innerHTML = `<svg viewBox="4 0 212 150" aria-hidden="true"><circle class="flaeche" cx="${X}" cy="${Y}" r="101"/><path class="grund" d="${bogen(0, 1, 98)}"/><path class="rotb" d="${bogen(this.rot / this.max, 1, 98)}"/><path class="band" pathLength="1000" d="${bogen(0, 1, 98)}"/>${s}<g class="nadel"><path d="M${X + 58} ${Y}L${X + 97} ${Y}"/></g><text class="gang" id="gang" x="${X}" y="62">1</text><text class="tempo" id="tempo" x="${X}" y="97">0</text><text class="einh" x="${X}" y="118">km/h</text><text class="upm" x="${X}" y="137">0 U/min</text></svg><div class="turbo ${this.turbo ? '' : 'ohne'}" id="lader"><svg viewBox="0 0 24 24" class="schnecke"><path d="M12 8.6a3.6 3.6 0 1 0 3.6 3.6M12 4.4a7.8 7.8 0 1 0 7.8 7.8V3h-7.8"/></svg><div>${'<i></i>'.repeat(SEG)}</div><b>0,0 bar</b></div>`;
    const q = c => this.el.querySelector(c); this.band = q('.band'); this.nadel = q('.nadel'); this.upm = q('.upm'); this.seg = [...this.el.querySelectorAll('.turbo i')]; this.bar = q('.turbo b'); this.tur = q('.turbo'); this.gangT = q('.gang'); this.tempoT = q('.tempo'); this.u = 0; this.zeit = 9;
  }
  _s(k, v, f) { if (this.alt[k] !== v) { this.alt[k] = v; f(v); } }
  /** w: { u, v in km/h, gang, druck 0..1 } */
  stelle(w, dt) {
    if (!this.id) return; this.u += (w.u - this.u) * Math.min(1, dt * 28); const t = klemme(this.u / this.max, 0, 1.015); this._s('t', t.toFixed(3), v => { this.nadel.setAttribute('transform', `rotate(${(W0 + W1 * v).toFixed(1)} ${X} ${Y})`); this.band.setAttribute('stroke-dasharray', `${(v * 1000).toFixed(0)} 1100`); });
    this._s('h', this.u > this.rot ? 2 : this.u > this.umax * .8 ? 1 : 0, v => { this.el.dataset.h = v; }); this._s('g', String(w.gang), v => { this.gangT.textContent = v; }); this._s('v', String(Math.round(w.v)), v => { this.tempoT.textContent = v; });
    if ((this.zeit += dt) > .09) { this.zeit = 0; this._s('u', Math.round(this.u / 50) * 50, v => { this.upm.textContent = v.toLocaleString('de-DE') + ' U/min'; }); if (this.turbo) this._s('b', (w.druck * this.turbo).toFixed(1), v => { this.bar.textContent = v.replace('.', ',') + ' bar'; }); }
    if (this.turbo) this._s('n', Math.round(klemme(w.druck, 0, 1) * SEG), n => { this.seg.forEach((e, i) => { e.className = i < n ? 'an' : ''; }); this.tur.classList.toggle('voll', n >= SEG - 1); });
  }
}
