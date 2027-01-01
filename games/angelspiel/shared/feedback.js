// Angelspiel – Rückmeldung der Tester: Text schreiben, Bild und technische Angaben anhängen, über das Teilen-Fenster verschicken.
import { share, copy } from './backup.js';
const LOG = []; // letzte Fehler, damit sie in der Rückmeldung stehen
const note = t => { t = String(t || '').slice(0, 220); if (!t || LOG.some(x => x.t === t)) return; LOG.push({ t, at: new Date().toLocaleTimeString('de-DE') }); if (LOG.length > 5) LOG.shift(); };
addEventListener('error', e => note((e.error && e.error.stack || e.message || '').split('\n').slice(0, 2).join(' ')));
addEventListener('unhandledrejection', e => note('Promise: ' + (e.reason && (e.reason.stack || e.reason.message) || e.reason || '').toString().split('\n').slice(0, 2).join(' ')));
export const errors = () => LOG.slice();
const KIND = { bug: 'Fehler', idea: 'Idee', good: 'Gefällt mir' };
/* el: Fenster, info(): [[Name, Wert], …], picture(): Promise<Blob|null>, toast(text, ms) */
export class Feedback {
  constructor(o) { Object.assign(this, o); this.kind = 'bug'; this.pic = true; this.text = ''; }
  async open() {
    this.blob = null; try { this.blob = await this.picture(); } catch (e) { } const E = this.el, I = this.info(), esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    if (this.url) URL.revokeObjectURL(this.url); this.url = this.blob ? URL.createObjectURL(this.blob) : ''; E.querySelector('.fb').innerHTML = `<h2>Rückmeldung</h2><div class="seg seg3" id="fbK">${Object.entries(KIND).map(([k, n]) => `<button data-k="${k}" class="${k === this.kind ? 'on' : ''}">${n}</button>`).join('')}</div>
      <textarea id="fbT" rows="5" maxlength="1500" placeholder="Was ist passiert? Was hast du gerade gemacht?"></textarea>
      ${this.url ? `<label class="fb-p"><img src="${this.url}" alt=""><span>Bild vom Spiel mitschicken</span><input type="checkbox" id="fbP" ${this.pic ? 'checked' : ''}></label>` : ''}
      <details><summary>Diese Angaben gehen mit</summary><dl>${I.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl></details>
      <button class="pbtn" id="fbS">Abschicken</button><p class="n">Es öffnet sich das Teilen-Fenster. Schick die Nachricht an die Person, von der du das Spiel hast.</p>`;
    E.classList.remove('hidden'); const T = E.querySelector('#fbT'); T.value = this.text; T.oninput = () => { this.text = T.value; T.classList.remove('bad'); }; E.querySelector('#fbK').onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; this.kind = b.dataset.k; E.querySelectorAll('[data-k]').forEach(x => x.classList.toggle('on', x === b)); T.placeholder = { bug: 'Was ist passiert? Was hast du gerade gemacht?', idea: 'Was würdest du dir wünschen?', good: 'Was macht dir Spaß?' }[this.kind]; };
    const P = E.querySelector('#fbP'); if (P) P.onchange = () => { this.pic = P.checked; }; E.querySelector('#fbS').onclick = () => this.send(I);
  }
  message(I) { return `Angelspiel, ${KIND[this.kind]}\n\n${this.text.trim()}\n\n---\n${I.map(([a, b]) => `${a}: ${b}`).join('\n')}`; }
  async send(I) {
    if (!this.text.trim()) { const T = this.el.querySelector('#fbT'); T.classList.add('bad'); T.focus(); return; }
    const r = await share({ title: 'Angelspiel Rückmeldung', text: this.message(I), file: this.pic && this.blob ? { name: 'Angelspiel.jpg', blob: this.blob } : null });
    if (r === 'cancel') return; if (r === 'fail') return this.toast('<b>Teilen geht hier nicht</b><small>Mach bitte ein Bildschirmfoto von deinem Text.</small>', 4600);
    this.text = ''; this.el.classList.add('hidden'); this.toast(r === 'copy' ? '<b>Text kopiert</b><small>Füg ihn in eine Nachricht ein und schick sie ab.</small>' : '<b>Danke!</b><small>Jede Rückmeldung macht das Spiel besser.</small>', 4200);
  }
}
void copy;
