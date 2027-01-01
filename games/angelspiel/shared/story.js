// Angelspiel – Geschichte: Gespräche, Bewohner auf der Karte, Aufgaben, Ziel in der Anzeige, Reiter „Geschichte“.
import { PEOPLE, ORDER, stateOf, questOf, questHave, questReady, questCount, folkDone, feedFolk, initFolk, tipFor } from './residents.js';
import { LEGENDS, legendOf, legendsCaught, heirGen } from './progress.js';
import { Figure, portrait } from './folk.js';
import { speciesHave } from './aquadata.js';
import { FISH, BAITS } from './fishdata.js';
import { icon } from './icons.js';

const VOICE = { waldteich: 1.5, see: 0.9, fluss: 1.65, nebelmoor: 0.7, nordsee: 0.75, bergsee: 1.8, ostsee: 1.4 };
export const LETTER = `<div class="brief"><p>Hallo du,</p><p>ich habe dich am Teich gesehen. Du kannst das!</p><p>Mir gehört das alte Aquarium am Hafen. Seit zwanzig Jahren schwimmt dort kein einziger Fisch mehr. Ich will es wieder eröffnen, aber allein schaffe ich das nicht.</p><p>Komm mal bei mir vorbei. Ich stehe am Waldteich, nicht weit vom Zelt.</p><p class="sig">Deine Frieda</p></div>`;

export class Story {
  /* o: { save, store, audio, vib, renderer, world, scene, player, maps, map(), ask, toast, updLevel, toAquarium, stars, season, el } */
  constructor(o) { Object.assign(this, o); initFolk(o.save); this.fig = null; this.t = 0; }
  face(id) { return portrait(this.renderer, this.world.grad, id, PEOPLE[id].char); }

  /* ---------- Gespräch ---------- */
  /* lines: Texte (Text, oder { html } für Belohnungen). btns: Beschriftungen am Ende. Ergebnis: Nummer des Knopfs */
  say(id, lines, btns = ['Weiter'], who) {
    const E = this.el, P = PEOPLE[id]; if (this._end) this._end(-1); E.querySelector('img').src = this.face(id); E.querySelector('.tk-n').innerHTML = `<b>${P.name}</b><small>${P.role}</small>`; const T = E.querySelector('.tk-t'), B = E.querySelector('.tk-b'); E.classList.remove('hidden'); const fig = who || this.fig;
    return new Promise(res => {
      let i = -1, n = 0, full = '', timer = 0, typing = false; const end = k => { clearInterval(timer); E.onclick = null; B.onclick = null; E.classList.add('hidden'); this._end = null; if (fig) fig.talking = 0; res(k); }; this._end = end;
      const last = () => i >= lines.length - 1, show = () => { typing = false; clearInterval(timer); T.textContent = full; if (fig) fig.talking = 0; B.innerHTML = last() ? btns.map((b, k) => `<button class="${k ? 'sbtn' : 'pbtn'}" data-k="${k}">${b}</button>`).join('') : '<i class="tk-w"></i>'; };
      const next = () => { i++; const L = lines[i]; if (L.html) { typing = false; clearInterval(timer); T.innerHTML = L.html; full = ''; if (L.fx) L.fx(); B.innerHTML = last() ? btns.map((b, k) => `<button class="${k ? 'sbtn' : 'pbtn'}" data-k="${k}">${b}</button>`).join('') : '<i class="tk-w"></i>'; return; } full = L; n = 0; typing = true; T.textContent = ''; B.innerHTML = ''; if (fig) fig.talking = 30; clearInterval(timer); timer = setInterval(() => { n += 2; T.textContent = full.slice(0, n); if (n % 6 === 0) this.audio.talk(VOICE[id]); if (n >= full.length) show(); }, 34); };
      B.onclick = e => { const b = e.target.closest('button'); if (b) { e.stopPropagation(); this.audio.click(); end(+b.dataset.k); } }; const born = performance.now(); E.onclick = () => { if (performance.now() - born < 220) return; if (typing) show(); else if (!last()) { this.audio.click(); next(); } }; this.skip = () => { if (typing) show(); else if (!last()) next(); else B.querySelector('button')?.click(); }; next();
    });
  }
  reward(id, q) {
    const S = this.save, R = []; S.money = (S.money || 0) + q.coins; R.push(`<span><i class="eco-coin"></i><b>+${q.coins.toLocaleString('de-DE')}</b> Münzen</span>`);
    for (const b in q.baits || {}) { if (Number.isFinite(S.baits[b] ?? 0)) S.baits[b] = (S.baits[b] || 0) + q.baits[b]; R.push(`<span>${icon('bait_' + b)}<b>${q.baits[b]}×</b> ${BAITS.find(x => x.id === b).name}</span>`); }
    const l = legendOf(id); if (q.hints && !S.legends[id]) { S.hints[id] = 3; R.push(`<span>${icon('star')}Alle Hinweise auf <b>${l.name}</b></span>`); }
    return { html: `<div class="tk-r">${R.join('')}</div>`, fx: () => { this.audio.trophy(); this.audio.coin(); this.vib([40, 40, 90]); this.updLevel(); } };
  }
  /* Ansprechen: begrüßen, Belohnung geben, neue Aufgabe stellen oder einen Tipp */
  async talk(id = this.map().id, fig = this.fig) {
    const P = PEOPLE[id], s = stateOf(this.save, id), m = this.maps.find(x => x.id === id), L = [], pl = this.player; if (!P || this.busy) return; this.busy = true; const first = !s.met, opt = { stars: this.stars(), season: this.season() };
    if (fig) { pl.rot = Math.atan2(fig.x - pl.x, fig.z - pl.z); fig.face = Math.atan2(pl.x - fig.x, pl.z - fig.z); } if (first) { s.met = 1; L.push(...P.hello); }
    let got = false; for (let i = 0; i < 4; i++) { const q = questOf(this.save, id); if (q && questReady(this.save, id)) { if (i) L.push('Moment, das hast du ja längst geschafft!'); L.push(q.done, this.reward(id, q)); s.n++; s.on = 0; s.have = 0; s.told = 0; delete s.seen; got = true; } else if (!q && s.n < P.q.length) { s.on = 1; s.have = 0; L.push(P.q[s.n].ask); if (!questReady(this.save, id)) break; } else break; }
    const q = questOf(this.save, id); if (!L.length && q) L.push(`${q.text}. Du bist bei ${questCount(this.save, id)}.`); if (got && !q) L.push(id === 'waldteich' ? 'Mehr kann ich dir nicht beibringen. Den Rest musst du dir erangeln.' : 'Mehr Aufgaben habe ich nicht. Aber reden können wir immer.'); if (!L.length) L.push(tipFor(this.save, m, opt)); this.store(); this.changed();
    const here = !this.inside(), ride = id === 'waldteich' && here; let k = await this.say(id, L, ride && !this.save.aqSeen ? ['Aquarium ansehen', 'Später'] : ['Tschüss', 'Hast du einen Tipp?', ...(ride ? ['Zum Aquarium'] : [])], fig);
    if (ride && !this.save.aqSeen) { this.busy = false; if (k === 0) this.toAquarium(); return; }
    while (k === 1) k = await this.say(id, [tipFor(this.save, m, opt)], ['Danke', 'Noch einen Tipp']); this.store(); this.busy = false; if (fig) fig.wave = k === 2 ? 0 : 1.2; if (k === 2) this.toAquarium(); this.changed();
  }

  /* ---------- Bewohner auf der Karte ---------- */
  spot() { // freie, ebene Stelle in Sichtweite des Zelts, nicht im Weg
    const m = this.map(), w = this.world, t = m.objects.find(o => o.t === 'tent') || { x: m.w / 2, z: m.h / 2, r: 0 }, O = m.objects.filter(o => o !== t), tr = t.r || 0; let b = null, bs = 1e9;
    for (let r = 3.6; r < 11; r += 0.5) for (let i = 0; i < 28; i++) { const a = tr + i / 28 * 6.283, x = t.x + Math.sin(a) * r, z = t.z + Math.cos(a) * r; if (x < 3 || z < 3 || x > m.w - 3 || z > m.h - 3 || !this.player.canStand(x, z) || w.wadeDepth(x, z) > 0.01 || w.onDock(x, z)) continue; const d = Math.abs(Math.atan2(Math.sin(a - tr), Math.cos(a - tr))), near = O.reduce((q, o) => Math.min(q, Math.hypot(o.x - x, o.z - z) - (o.R || 0)), 9); if (near < 1.25) continue; if (r < 5 && d < 0.35) continue; const h = Math.abs(w.heightAt(x, z) - w.heightAt(t.x, t.z)), s = Math.abs(r - 5.6) * 0.8 + Math.abs(d - 0.75) * 2.4 + h * 3 - Math.min(near, 2.2); if (s < bs) { bs = s; b = { x, z, r: Math.atan2(t.x + Math.sin(tr) * 2.4 - x, t.z + Math.cos(tr) * 2.4 - z) }; } }
    return b;
  }
  place() { // nach Kartenwechsel oder wenn am Camp gebaut wurde
    const id = this.map().id; if (this.fig) { this.fig.dispose(); this.fig = null; } this.world.solids = []; if (!PEOPLE[id] || this.save.tut < 90 || !this.save.story) return; const s = this.spot(); if (!s) return;
    const f = this.fig = new Figure(this.world.grad, PEOPLE[id].char); f.home = s.r; f.at(s.x, s.z, s.r, this.world.heightAt(s.x, s.z)); this.scene.add(f.g); this.world.solids = [{ x: s.x, z: s.z, R: 0.5 }]; f.update(0.016); this.hi = false; this.changed();
  }
  near(p) { const f = this.fig; if (!f || this.busy) return false; const dx = f.x - p.x, dz = f.z - p.z, d = Math.hypot(dx, dz); return d < 1.9 && (d < 1.1 || (Math.sin(p.rot) * dx + Math.cos(p.rot) * dz) / d > -0.1); }
  changed() { const id = this.map().id; if (this.fig) { const q = questOf(this.save, id), s = this.save.folk[id]; this.fig.mark(q && questReady(this.save, id) || !s?.met ? '!' : q ? '?' : null, q && !questReady(this.save, id) ? '#c8ccd2' : '#ffcf3a'); } this.hud(); }
  update(dt) {
    const f = this.fig, p = this.player; if (!f) return; const d = Math.hypot(f.x - p.x, f.z - p.z); f.g.visible = d < 46; if (!f.g.visible) return; if (d < 7 && !this.hi) { this.hi = true; f.wave = 1.8; } if (d > 14) this.hi = false; if (!this.busy) f.face = d < 3.2 ? Math.atan2(p.x - f.x, p.z - f.z) : f.home; f.update(dt, d < 7 ? { x: p.x, z: p.z } : null);
  }
  /* Fang, Räuchern, Anschlag … */
  event(ev) { const done = feedFolk(this.save, ev); for (const id of done) setTimeout(() => { this.audio.star(2); const m = this.maps.find(x => x.id === id); this.toast(`<b>${PEOPLE[id].name} wartet auf dich!</b><small>Aufgabe geschafft. Die Belohnung gibt es ${this.map().id === id ? 'beim Zelt' : m.at || m.name}.</small>`, 4600); }, 900); this.changed(); return done; }

  /* ---------- Ziel und Übersicht ---------- */
  goal() {
    const S = this.save, id = this.map().id, P = PEOPLE[id]; if (S.tut < 90 || !S.story) return null; if (!S.folk.waldteich?.met) return ['Sprich mit Frieda am Waldteich']; if (P && questReady(S, id)) return [`${P.name} wartet auf dich`]; if (!S.aqSeen) return ['Schau dir das Aquarium an (Zelt, Reisen)']; if (legendsCaught(S) >= LEGENDS.length && !S.finale) return ['Alle Legenden da! Ab zur Eröffnungsfeier im Aquarium'];
    if (P) { const q = questOf(S, id); if (!S.folk[id]?.met) return [`Lern ${P.name} kennen`]; if (q) return questReady(S, id) ? [`${P.name} wartet auf dich`] : [`${P.name}: ${q.text}`, questCount(S, id), questHave(S, id) / q.need]; if (!S.legends[id]) return [`Fang ${legendOf(id).name}`]; }
    const o = ORDER.find(k => this.open(k) && !folkDone(S, k)); if (o) return [`Hilf ${PEOPLE[o].name} (${this.maps.find(m => m.id === o).name})`]; const l = LEGENDS.find(x => !S.legends[x.map] && this.open(x.map)); if (l) return [`Fang ${l.name} (${this.maps.find(m => m.id === l.map).name})`]; return S.finale ? null : ['Sammle Sterne für die nächste Karte'];
  }
  render(body) {
    const S = this.save, n = legendsCaught(S), g = this.goal(), sp = speciesHave(S); if (!S.story) { body.innerHTML = '<p class="sum">Noch ist nichts passiert. Angel erst mal eine Weile.</p>'; return; }
    body.innerHTML = `<p class="sum">${S.finale ? 'Das Aquarium ist wieder offen. Seitdem erzählt man sich, dass die Legenden Nachfahren haben. Auf jeder Karte kann einmal am Tag einer anbeißen, zur selben Zeit und mit denselben Ködern wie damals.' : 'Hilf Frieda, das alte Aquarium wieder zu füllen. Von jeder Art, die du fängst, zieht einer ein. Sind alle sieben Legenden im großen Becken, wird Eröffnung gefeiert.'}</p>
      ${g ? `<div class="tsk now"><span class="sh-ic">${icon('star')}</span><div><b>${g[0]}</b><small>Dein nächstes Ziel</small></div><em>${g[1] || ''}</em></div>` : ''}
      <div class="tsk"><span class="sh-ic">${icon('pond')}</span><div><b>Aquarium</b><div class="bar"><i style="width:${sp / FISH.length * 100}%"></i></div><small>${sp} von ${FISH.length} Arten · ${n} von ${LEGENDS.length} Legenden</small></div><em><button class="eco-btn pri" data-aq="1">Hinreisen</button></em></div>
      <h4 class="hd">Bewohner</h4>${ORDER.map(id => { const P = PEOPLE[id], s = S.folk[id], m = this.maps.find(x => x.id === id); if (!m) return ''; const q = questOf(S, id), l = legendOf(id), got = S.legends[id], know = s?.met; return `<div class="tsk flk ${folkDone(S, id) && got ? 'done' : ''}">${know ? `<img src="${this.face(id)}" alt="">` : '<span class="sh-ic qm">?</span>'}<div><b>${know ? P.name : this.open(id) ? 'Jemand Neues' : 'Noch verschlossen'}</b><small>${m.name}${know ? ` · ${P.role}` : ''}</small>${q ? `<small class="gold">${questReady(S, id) ? 'Wartet auf dich' : `${q.text} (${questCount(S, id)})`}</small>` : ''}<small>${got ? `${l.name}${S.finale && S.heirs?.[id] ? ` · ${heirGen(S, l) - 2} ${heirGen(S, l) === 3 ? 'Nachfahre' : 'Nachfahren'} gefangen` : ' im großen Becken'}` : 'Legende fehlt noch'}</small></div><em class="dots">${[0, 1, 2].map(i => `<i class="${(s?.n || 0) > i ? 'on' : ''}"></i>`).join('')}</em></div>`; }).join('')}`;
    body.querySelector('[data-aq]').onclick = () => this.toAquarium();
  }
}
