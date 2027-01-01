// Angelspiel – Startbildschirm über der lebenden Karte: Weiterspielen, neues Spiel, Spielstand sichern und laden
import { drawFish, FISH } from './fishdata.js';
import { totalStars, legendsCaught, LEGENDS } from './progress.js';
import { pack, unpack, saveFile, pickFile, copies, keepCopy, fileName } from './backup.js';

const SKIP = 'angelspiel.start'; // nach „Neues Spiel“ direkt hinein
const day = s => { const c = s.clock || {}; return Math.max(1, (c.day | 0) - ((c.time ?? 12) < 5 ? 1 : 0)); }, kinds = s => FISH.filter(f => (s.counts || {})[f.id]).length, old = s => !!s && (Object.keys(s.counts || {}).length > 0 || (s.tut | 0) > 0);
export class Title {
  /* o: { el, save, key, version, mapName(id), store(), onStart(), settings(), feedback(), click(), toast, broken } */
  constructor(o) { Object.assign(this, o); this.on = false; }
  static wanted() { if (window.__noStart) return false; try { if (sessionStorage.getItem(SKIP)) { sessionStorage.removeItem(SKIP); return false; } } catch (e) { } return true; }
  open() {
    this.on = true; this.first = !old(this.save); this.el.classList.remove('hidden'); document.body.classList.add('title'); this.main();
    const cv = this.el.querySelector('.st-fish'), L = FISH.filter(f => (this.save.counts || {})[f.id]); drawFish(cv, (L[Math.random() * L.length | 0] || { id: 'carp' }).id);
  }
  close() { this.on = false; this.el.classList.add('hidden'); document.body.classList.remove('title'); this.onStart(); }
  back() { if (this.el.querySelector('[data-a=go]')) return false; this.main(); return true; }
  card(s, extra = '') { return `<div class="st-card"><b>Tag ${day(s)}</b><span class="gold">★ ${totalStars(s)}</span><small>${this.mapName(s.mapId) || 'Waldteich'} · ${kinds(s)} von ${FISH.length} Arten · ${legendsCaught(s)} von ${LEGENDS.length} Legenden</small>${extra}</div>`; }
  pane(html, on) { const P = this.el.querySelector('.st-pane'); P.innerHTML = html; P.onclick = e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; this.click(); on[b.dataset.a]?.(b); }; }
  main() {
    const S = this.save; this.pane(`${this.first ? '' : this.card(S)}<button class="pbtn" data-a="go">${this.first ? 'Spiel starten' : 'Weiterspielen'}</button><div class="st-row">${this.first ? '<button class="sbtn" data-a="load">Spielstand laden</button>' : '<button class="sbtn" data-a="new">Neues Spiel</button><button class="sbtn" data-a="data">Spielstand</button>'}</div><div class="st-row"><button class="sbtn" data-a="set">Einstellungen</button><button class="sbtn" data-a="fb">Rückmeldung</button></div>${this.broken ? '<p class="st-n bad">Der letzte Spielstand war beschädigt. Geladen ist die Kopie vom letzten Morgen.</p>' : ''}<p class="st-n">Alpha ${this.version} · Ein Spiel von Soy &amp; Soul</p>`,
      { go: () => this.close(), new: () => this.fresh(), data: () => this.data(), load: () => this.data(), set: () => this.settings(), fb: () => this.feedback() });
  }
  fresh() { this.pane(`<h2>Neues Spiel?</h2><p>Du fängst wieder ganz vorn an, mit Bambusrute und Brot.</p>${this.card(this.save)}<p class="st-n">Dein jetziger Spielstand bleibt als Kopie auf diesem Gerät, bis du das nächste Mal neu anfängst oder etwas lädst.</p><button class="pbtn" data-a="yes">Neu anfangen</button><button class="sbtn" data-a="no">Zurück</button>`, { yes: () => { keepCopy(this.key, this.save, 'vorher'); this.replace(null); }, no: () => this.main() }); }
  data() {
    const L = copies(this.key), when = z => z ? new Date(z).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' }) : ''; this.pane(`<h2>Spielstand</h2>${this.first ? '' : `${this.card(this.save)}<button class="pbtn" data-a="save">Als Datei sichern</button>`}<button class="${this.first ? 'pbtn' : 'sbtn'}" data-a="file">Datei laden</button>${L.length ? `<h4>Kopien auf diesem Gerät</h4>${L.map((c, i) => `<button class="st-copy" data-a="copy" data-i="${i}"><b>${c.name}</b><small>Tag ${day(c.save)} · ★ ${totalStars(c.save)} · ${when(c.zeit)}</small></button>`).join('')}` : ''}<p class="st-n">Mit der Datei spielst du auf einem anderen Gerät weiter. Sie hilft auch, wenn du die App löschst.</p><button class="sbtn" data-a="no">Zurück</button>`,
      { save: () => this.backup(), file: () => this.file(), copy: b => this.confirm(L[+b.dataset.i].save, L[+b.dataset.i].name), no: () => this.main() });
  }
  async backup() { this.store(); const r = await saveFile(fileName(day(this.save)), pack(this.save, this.version)); if (r === 'ok') { this.toast('<b>Gesichert</b><small>Heb die Datei gut auf.</small>', 3600); } else if (r === 'fail') this.toast('<b>Sichern hat nicht geklappt</b><small>Versuch es bitte noch einmal.</small>', 3600); }
  async file() { const t = await pickFile(); if (t == null) return; const s = unpack(t); if (!s) return this.toast('<b>Das ist kein Spielstand</b><small>Die Datei endet auf .json und heißt „Angelspiel Tag …“.</small>', 4600); this.confirm(s, 'Datei'); }
  confirm(s, name) { this.pane(`<h2>${name} laden?</h2>${this.card(s)}${this.first ? '' : `<p>Das ersetzt deinen jetzigen Spielstand (Tag ${day(this.save)}, ★ ${totalStars(this.save)}). Er bleibt als Kopie auf diesem Gerät.</p>`}<button class="pbtn" data-a="yes">Laden</button><button class="sbtn" data-a="no">Zurück</button>`, { yes: () => { if (!this.first) keepCopy(this.key, this.save, 'vorher'); this.replace(s); }, no: () => this.data() }); }
  /* Stand austauschen und neu laden. save.v = 0 verhindert, dass der alte beim Verlassen noch einmal gespeichert wird */
  replace(s) { this.save.v = 0; try { if (s) localStorage.setItem(this.key, JSON.stringify(s)); else { localStorage.removeItem(this.key); sessionStorage.setItem(SKIP, '1'); } } catch (e) { } location.reload(); }
}
