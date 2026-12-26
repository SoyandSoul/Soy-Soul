// Angelspiel – kurze Einführung beim ersten Fisch, etwa eine Minute. Jeder Schritt wartet, bis man ihn gemacht hat.
import * as THREE from 'three';
export class Tutorial {
  constructor({ el, touch, player, fishing, world, scene, get, set, done }) {
    Object.assign(this, { el, player, fishing, world, get, set, done, shown: -1, t: 0 });
    const b = t => `<b>${t}</b>`, key = (a, k) => touch ? b(a) : `<kbd>${k}</kbd>`;
    this.steps = [
      [`Willkommen! Lauf ${touch ? 'mit dem linken Daumen' : `mit ${key('', 'W A S D')}`} zum gelben Pfeil am Wasser.${touch ? ' Mit dem rechten drehst du die Kamera.' : ''}`, () => player.context === 'fish'],
      [`Hier ist ein guter Platz. ${touch ? 'Tippe auf ' : 'Drück '}${key('Angeln', 'F')}.`, () => fishing.state === 'ready'],
      [`Halte ${key('den großen Knopf', 'Leertaste')} gedrückt und lass los. Je länger du hältst, desto weiter fliegt der Köder.`, () => fishing.state === 'wait'],
      [`Jetzt Geduld. Kleine Zupfer sind nur Knabbern. Erst wenn die Pose ${b('ganz abtaucht')}, schlägst du an: ${touch ? 'tippen!' : 'Leertaste!'}`, () => fishing.state === 'fight', () => fishing.state === 'ready' ? 2 : null],
      ['Halten hebt den grünen Balken, Loslassen senkt ihn. Bleib am Fisch, bis die Leiste rechts voll ist.', () => fishing.state === 'landed', () => fishing.state === 'ready' ? 2 : null],
      [`Dein erster Stern! Sterne öffnen neue Karten. Geh jetzt ins ${b('Zelt')}, dort verkaufst du deinen Fang.`, () => this.tent],
      null
    ];
    const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: '#ffcf3a', fog: false }), c = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.42, 4), m), s = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.42, 0.16), m); c.rotation.x = Math.PI; s.position.y = 0.4; g.add(c, s); g.visible = false; scene.add(g); this.arrow = g;
  }
  get on() { return this.get() < 90; }
  place() { // nächste Stelle am Ufer
    const w = this.world, m = w.map, p = this.player; let best = null, bd = 1e9;
    for (let z = 1; z < m.h - 1; z++) for (let x = 1; x < m.w - 1; x++) { if (!w.waterAt(x, z) || w.dist[z * m.w + x] > 1.5) continue; const d = Math.hypot(x + 0.5 - p.x, z + 0.5 - p.z); if (d > 3 && d < bd && w.tileOK(x + 0.5, z + 1.5)) { bd = d; best = [x + 0.5, z + 1.2]; } }
    this.at = best;
  }
  skip() { this.set(99); this.el.classList.add('hidden'); document.body.classList.remove('tutor'); this.arrow.visible = false; this.done(); }
  update(dt, busy) {
    const n = this.get(); if (n >= 90) return; this.t += dt; const S = this.steps[n]; if (!S) return this.skip();
    if (this.shown !== n) { this.shown = n; this.t = 0; this.el.innerHTML = `<p>${S[0]}</p><button>Überspringen</button>`; this.el.querySelector('button').onclick = () => this.skip(); this.el.classList.remove('pop'); void this.el.offsetWidth; this.el.classList.add('pop'); }
    this.el.classList.toggle('hidden', !!busy); document.body.classList.toggle('tutor', !busy);
    if (n === 0 && !this.at) this.place(); const a = this.arrow; a.visible = n === 0 && !!this.at; if (a.visible) { a.position.set(this.at[0], this.world.heightAt(...this.at) + 1.5 + Math.sin(this.t * 4) * 0.18, this.at[1]); a.rotation.y = this.t * 1.6; }
    const back = S[2] && this.t > 0.5 ? S[2]() : null; if (back != null) return this.set(back); if (S[1]()) this.set(n + 1);
  }
}
