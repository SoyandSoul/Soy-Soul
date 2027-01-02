// Angelspiel – Arbeit auf den Kuttern: Netze, Schwärme mit Möwen, Sonar, Fanghelfer und Krabbenkörbe auf See.
// Der Fang aus dem Netz liegt in den Kühlboxen an Bord und wird an Land zu Münzen. Sterne und neue Arten gibt es dafür nicht.
import * as THREE from 'three';
import { BOAT } from './boatlist.js';
import { Trawler, Ring, Catch, potGeo } from './trawler.js';
import { initPots, potsAboard, potState, potDays, POT_MAX } from './crabs.js';
import { part, merge, neverHide, Cyl } from './geo.js';
import { S as SURF } from './surface.js';
import { Figure } from './folk.js';
import { CHAR_DEFAULT } from './character.js';

const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, rnd = (a, b) => a + Math.random() * (b - a), fmt = n => Math.round(n).toLocaleString('de-DE'), TAU = Math.PI * 2;
/* full = Münzen für ein volles Netz, boxes = so viele Kühlboxen braucht es, fast = ab diesem Tempo leidet das Netz, mend = Flicken nach einem Riss */
export const NETS = {
  beam: { name: 'Baumkurren', full: 480, boxes: 2, slow: 0.7, fast: 2.3, cap: 3.1, mend: 90, per: 105 },
  trawl: { name: 'Schleppnetz', full: 980, boxes: 3, slow: 0.8, fast: 2.7, cap: 3.5, mend: 180, per: 125 },
  ring: { name: 'Ringnetz', full: 1150, boxes: 3 }
};
const WAGE = 0.1, SHOALS = 7;
export const netWorth = (kind, fill, off) => Math.round(NETS[kind].full * Math.min(1, fill) * (1 + Math.min(0.35, off / 1400)) * rnd(0.9, 1.12));
export function initNets(save) { initPots(save); const h = save.hold = save.hold && typeof save.hold === 'object' ? save.hold : {}; h.coins = Math.max(0, +h.coins | 0); h.boxes = Math.max(0, +h.boxes | 0); h.wage = Math.max(0, +h.wage | 0); return save; }

/* ---------------- Möwen und Schwärme ---------------- */
let _gull = null;
function gull(mat) { if (!_gull) { const P = (g, c, p, r, s) => part(g, c, p, r, s, SURF.PLAIN), w = s => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.11, 0, 0, -0.1, s * 0.34, 0.05, 0.05, 0, 0, -0.1, s * 0.34, 0.05, -0.08, s * 0.34, 0.05, 0.05, s * 0.34, 0.05, 0.05, s * 0.34, 0.05, -0.08, s * 0.72, 0, -0.1], 3)); return neverHide(merge([P(g, '#dfe5e8')])); }; const b = new THREE.SphereGeometry(0.1, 7, 5); b.scale(0.8, 0.75, 2); _gull = { b: neverHide(merge([P(b, '#f7f7f2'), P(new THREE.SphereGeometry(0.065, 6, 5), '#f7f7f2', [0, 0.04, 0.2]), P(new THREE.ConeGeometry(0.02, 0.08, 4), '#e8a52e', [0, 0.03, 0.29], [Math.PI / 2, 0, 0])])), l: w(1), r: w(-1) }; }
  const g = new THREE.Group(), m = q => { const o = new THREE.Mesh(q, mat); g.add(o); return o; }; m(_gull.b); g.userData = { l: m(_gull.l), r: m(_gull.r) }; g.scale.setScalar(1.25); return g; }

export class NetWork {
  /* o: { world, scene, sea, player, save, map(), clock, admin, toast, audio, vib, store, ask, showPot, updLevel, controls } */
  constructor(o) { Object.assign(this, o); this.q = 0; this.mode = 'off'; this.kind = null; this.fill = 0; this.strain = 0; this.shoals = []; this.gulls = []; this.t = 0; this.key = ''; this.box = document.getElementById('sonar'); this.cv = this.box.querySelector('canvas'); this.buoys = []; this.box.addEventListener('pointerdown', e => { const b = e.target.closest('[data-ring]'); if (b) { e.preventDefault(); e.stopPropagation(); this.cast('ring'); } }); }
  get boat() { const b = this.player.boat; return b?.def?.nets ? b : null; }
  get model() { return this.player.my?.model; }
  get cap() { const K = NETS[this.kind]; return this.mode === 'tow' && K.cap ? K.cap : this.mode === 'off' || this.mode === 'stow' ? 99 : this.mode === 'ring' ? 0 : 1.2; }
  get busy() { return this.mode !== 'off' && this.mode !== 'stow'; }
  get room() { const b = this.player.my; return b?.def?.hold ? b.def.hold - this.save.hold.boxes : 0; }
  say(h, t, ms = 4200) { this.toast(`<b>${h}</b><small>${t}</small>`, ms); }

  /* ---------- Netz ---------- */
  button() { // Beschriftung des Netzknopfs, null = kein Knopf
    const b = this.boat; if (!b) return null; if (this.mode === 'tow') return ['Einholen', 1]; if (this.mode !== 'off') return null; return this.world.offshore(this.player.x, this.player.z) > 3 ? [b.def.nets[0] === 'beam' ? 'Netze aus' : 'Netz aus', 0] : null;
  }
  press() { if (this.mode === 'tow') return this.haul(); if (this.mode === 'off' && this.boat) this.cast(this.boat.def.nets[0]); }
  cast(kind) {
    const b = this.boat; if (!b || this.mode !== 'off') return; if (this.room < 1) return this.say('Die Kühlboxen sind voll', 'Fahr an Land, dort wird der Fang verkauft.');
    if (this.player.speed > (kind === 'ring' ? 0.8 : 3)) return this.toast(kind === 'ring' ? 'Halt erst an.' : 'Fahr etwas langsamer.', 1800);
    const sh = this.shoalAt(this.player.x, this.player.z); if (kind === 'ring') { if (!sh) return; this.sh = sh; this.mode = 'ring'; this.ringT = 0; this.fill = cl(sh.n * (1.15 - 0.6 * Math.hypot(sh.x - this.player.x, sh.z - this.player.z) / (sh.r + 4)), 0.15, 1); } else { this.mode = 'out'; this.fill = 0; }
    this.kind = kind; this.strain = 0; this.paid = false; const m = this.model; m.dry = false; m.reel = 0; m.fill = 0; this.audio.winch(); this.vib(40); this.controls();
    if (!this.save.netTip) { this.save.netTip = 1; if (kind !== 'ring') this.say('Langsam fahren!', 'Solange der Zeiger im grünen Bereich liegt, füllt sich das Netz. Fährst du zu schnell oder wird es zu voll, reißt es.', 7000); }
  }
  haul() { if (this.mode !== 'tow') return; this.mode = 'haul'; this.audio.winch(); this.vib(40); this.controls(); }
  tear() { const K = NETS[this.kind], c = Math.min(K.mend, this.save.money | 0); this.save.money -= c; this.fill = 0; this.mode = 'haul'; this.torn = true; this.audio.snap(); this.vib([200, 60, 60]); this.say('Das Netz ist gerissen!', `Der Fang ist weg. Das Flicken kostet ${c} Münzen.`, 5200); this.updLevel(); this.store(); this.controls(); }
  _land() { // Fang ist an Deck
    if (this.paid) return; this.paid = true; const h = this.save.hold, off = this.world.offshore(this.player.x, this.player.z); if (this.torn || this.fill < 0.06) { if (!this.torn) this.toast('Das Netz war fast leer.', 2200); this.torn = false; return; }
    const v = netWorth(this.kind, this.fill, off), n = Math.min(this.room, Math.max(1, Math.round(NETS[this.kind].boxes * Math.min(1, this.fill)))); h.coins += v; h.boxes += n; this.save.stats.nets = (this.save.stats.nets | 0) + 1; this.audio.star(1); this.vib([40, 40, 90]);
    const word = this.kind === 'beam' ? ['Garnelen und Plattfische', 'Garnelen, Strandkrabben und eine Scholle', 'Garnelen, so weit man schaut'] : this.kind === 'ring' ? ['Heringe', 'Makrelen', 'Heringe und Sprotten'] : ['Dorsche und Wittlinge', 'Seelachse und Dorsche', 'Dorsche, Köhler und ein paar Plattfische']; this.say(this.fill > 0.9 ? 'Volles Netz!' : 'Netz an Bord', `${word[Math.random() * 3 | 0]}, Wert ${fmt(v)} Münzen. Verkauft wird an Land.`, 4600); this.store();
  }
  /* An Land: Kühlboxen leeren. Jonte bekommt zehn Prozent */
  sell() { const h = this.save.hold; if (!h.coins) return 0; const w = Math.round(h.wage * 1), c = h.coins - w; this.save.money = (this.save.money | 0) + c; this.save.stats.netCoins = (this.save.stats.netCoins | 0) + c; this.save.hold = { coins: 0, boxes: 0, wage: 0 }; this.say(`Fang verkauft: ${fmt(c)} Münzen`, w ? `Jonte hat seinen Anteil von ${fmt(w)} Münzen schon abgezogen.` : 'Der Fischhändler hat schon am Ufer gewartet.', 5200); this.store(); this.updLevel(); this.cargo(); return c; }
  /* Alles einpacken, z. B. beim Abschleppen oder Kartenwechsel */
  reset() { this.mode = 'off'; this.q = 0; this.fill = 0; this.strain = 0; this.torn = false; this.player.onDeck = false; if (this.ring) { this.ring.g.visible = false; this.ringJ = null; } const m = this.model; if (m instanceof Trawler) { m.stage = 0; m.fill = 0; m.dry = false; m.reel = 0; } }
  cargo() { const m = this.model; if (m instanceof Trawler) m.setCargo(this.save.hold.boxes, potsAboard(this.save)); }
  _net(dt) {
    const m = this.model, b = this.boat, p = this.player; if (!(m instanceof Trawler)) return; const K = NETS[this.kind], go = (to, v) => { const d = to - this.q; this.q += Math.sign(d) * Math.min(Math.abs(d), v * dt); return Math.abs(to - this.q) < 1e-3; }, beam = this.kind === 'beam', click = () => { this.wT = (this.wT || 0) - dt; if (this.wT < 0) { this.wT = 0.62; this.audio.winch(); } };
    if (!b && this.mode !== 'off' && this.mode !== 'stow') { this.reset(); }
    if (this.mode === 'out') { click(); if (go(2, this.q < 1 ? 0.42 : 0.7)) { this.mode = 'tow'; this.controls(); } }
    else if (this.mode === 'tow') {
      const v = p.speed, off = this.world.offshore(p.x, p.z), sh = this.shoalAt(p.x, p.z), good = cl((v - 0.25) / (K.slow - 0.25)), rate = off > 2 ? 0.55 + (sh ? 2.3 * sh.n : 0) : 0.15; const d = v * good * rate * dt / K.per; this.fill += d; if (sh) sh.n = Math.max(0, sh.n - d * 0.42);
      const over = Math.max(0, v - K.fast) * 0.55 + Math.max(0, this.fill - 1) * 2.6; this.strain = cl(this.strain + (over > 0 ? over : -0.3) * dt); if (this.strain > 0.5 && !this.warn) { this.warn = true; this.vib([60, 60, 60]); this.toast(this.fill > 1 ? '<b>Das Netz ist übervoll!</b><small>Hol es ein, bevor es reißt.</small>' : '<b>Zu schnell!</b><small>Das Netz hält das nicht lange aus.</small>', 2600); } if (this.strain < 0.2) this.warn = false; if (this.fill >= 1 && !this.fullSaid) { this.fullSaid = true; this.audio.star(1); this.toast('<b>Das Netz ist voll!</b><small>Jetzt einholen.</small>', 2800); } if (this.strain >= 1) this.tear();
      if (off < 1.5 && this.mode === 'tow') { this.toast('Zu flach für das Netz. Es wird eingeholt.', 2600); this.haul(); }
    }
    else if (this.mode === 'haul') { if (this.q < 3) click(); m.fill = Math.min(1, this.fill); if (go(3, 0.42)) { this.mode = 'empty'; this.wait = 0.5; p.onDeck = true; } }
    else if (this.mode === 'empty') { if ((this.wait -= dt) > 0) return; const end = beam ? 5 : 4; if (go(end, 0.5)) { this._land(); this.after = (this.after || 0) + dt; if (this.after > 1.1) { this.after = 0; p.onDeck = false; this.mode = 'stow'; m.dry = true; this.fullSaid = false; this.controls(); } } }
    else if (this.mode === 'stow') { m.fill = Math.max(0, m.fill - dt * 0.8); if (beam) { if (go(0, this.q > 3 ? 1.5 : 0.8)) this._done(m); } else { m.reel = Math.min(1, m.reel + dt * 0.7); if (m.reel >= 1) { this.q = 0; this._done(m); } } }
    else if (this.mode === 'ring') this._ringStep(dt, m, p);
    m.stage = this.q; if (this.boat?.def.helper || this.q > 0) this.cargo();
  }
  _done(m) { m.dry = false; m.reel = 0; m.fill = 0; m.stage = this.q = 0; this.mode = 'off'; this.cargo(); this.controls(); }
  /* Ringnetz: Der Kreis läuft neben dem Kutter zu, dann kommt der Fang über die Seite an Deck */
  _ringStep(dt, m, p) {
    if (!this.ring) { this.ring = new Ring(this.world); this.scene.add(this.ring.g); } const T = this.ringT += dt, R = this.ring, h = p.hull, s = Math.sin(h), c = Math.cos(h); if (!this.ringJ) this.ringJ = 1; if (T < 8.5) { const k = cl(T / 7.5), e = k * k * (3 - 2 * k), r = 7.5 - 5.9 * e, side = 3.1 + r, x = p.x + c * side - s * 0.6, z = p.z - s * side - c * 0.6; R.g.visible = true; R.update(dt, x, z, r, 0.5 + e * 0.9); this.wT = (this.wT || 0) - dt; if (this.wT < 0) { this.wT = 0.75; this.audio.winch(); if (Math.random() < 0.7) this.audio.splash(0.35 + e * 0.5); } this.sh.x += (x - this.sh.x) * dt * 0.4; this.sh.z += (z - this.sh.z) * dt * 0.4; }
    else { if (R.g.visible) { R.g.visible = false; this.audio.splash(1.4); p.onDeck = true; this.sh.n = 0; this._land(); } m.pileM.m.visible = true; m.ringPile = cl((T - 8.5) / 0.7) * (1 - cl((T - 11) / 0.9)) * Math.min(1, this.fill); if (T > 12) { m.ringPile = 0; p.onDeck = false; this.mode = 'off'; this.ringJ = null; this.cargo(); this.controls(); } }
  }

  /* ---------- Schwärme ---------- */
  shoalAt(x, z) { return this.shoals.find(s => s.n > 0.12 && Math.hypot(s.x - x, s.z - z) < s.r + 1.5) || null; }
  rate(x, z) { return this.shoalAt(x, z) ? 0.7 : 1; }
  _place(s, near) { const p = this.player, max = Math.max(150, this.player.my?.def.range || 150); for (let i = 0; i < 40; i++) { const a = Math.random() * TAU, d = near ? rnd(28, 150) : rnd(70, 190), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, off = this.world.offshore(x, z); if (off < 22 || off > max - 8 || !this.world.seaWater(x, z) || this.sea.blocked(x, z, 8) || this.shoals.some(q => q !== s && Math.hypot(q.x - x, q.z - z) < 34)) continue; s.x = x; s.z = z; s.r = rnd(7, 11); s.n = rnd(0.45, 1); s.a = Math.random() * TAU; return true; } s.n = 0; s.x = 1e5; return false; }
  _school(dt) {
    const on = this.sea.on && !this.world.frozen, p = this.player; if (!on) { this.shoals.length = 0; for (const g of this.gulls) g.visible = false; if (this.boil) this.boil.visible = false; return; }
    const out = this.world.offshore(p.x, p.z) > 8; if (!out && !this.shoals.length) return; while (this.shoals.length < SHOALS) { const s = { x: 1e5, z: 0, r: 9, n: 0 }; this.shoals.push(s); this._place(s, true); }
    for (const s of this.shoals) { s.a += (Math.random() - 0.5) * dt; if (s !== this.sh || this.mode !== 'ring') { s.x += Math.cos(s.a) * 0.22 * dt; s.z += Math.sin(s.a) * 0.22 * dt; } if (s.n < 0.12 || Math.hypot(s.x - p.x, s.z - p.z) > 240 || this.world.offshore(s.x, s.z) < 16) { if ((s.w = (s.w ?? 6) - dt) < 0) { s.w = null; this._place(s); } } }
    const near = this.shoals.filter(s => s.n >= 0.12).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)), t = this.t, day = (this.world.daylight ?? 1) > 0.25;
    for (let i = 0; i < 6; i++) { const s = near[i / 3 | 0], g = this.gulls[i] || (this.gulls[i] = gull(this.world.matProp)); if (!g.parent) this.scene.add(g); g.visible = !!s && day && Math.hypot(s.x - p.x, s.z - p.z) < 110; if (!g.visible) continue; const k = i % 3, w = t * (0.5 + k * 0.09) + k * 2.1 + i, r = 2.2 + k * 1.3, dive = Math.max(0, Math.sin(t * 0.55 + i * 1.9) - 0.82) * 13; g.position.set(s.x + Math.cos(w) * r, 4.6 + k * 0.9 - dive + Math.sin(t * 1.3 + i) * 0.3, s.z + Math.sin(w) * r); g.rotation.set(0, -w, 0.28); const f = Math.sin(t * 7 + i) * (dive > 0.3 ? 0.2 : 0.55) * (Math.sin(t * 0.8 + i * 2) > 0 ? 1 : 0.25) + 0.1; g.userData.l.rotation.z = f; g.userData.r.rotation.z = -f; }
    const s = near[0]; if (!this.boil) { const C = new Catch(this.world.grad, 16); this.boilC = C; this.boil = C.m; C.m.castShadow = false; this.scene.add(C.m); } this.boil.visible = !!s && Math.hypot(s.x - p.x, s.z - p.z) < 60 && !(this.mode === 'ring' && s === this.sh); // kleine Fische springen über dem nächsten Schwarm
    if (this.boil.visible) { const o = this.o3 || (this.o3 = new THREE.Object3D()); for (let i = 0; i < 16; i++) { const [a, b, c] = this.boilC.r[i], n = Math.floor(t * 0.42 + a * 9), h1 = Math.abs(Math.sin(n * 12.9 + i * 78.2) * 43758.5) % 1, h2 = Math.abs(Math.sin(n * 39.3 + i * 11.1) * 24634.6) % 1, q = (t * 0.42 + a * 9) % 1 * 2.4, w = h1 * TAU, d = Math.sqrt(h2) * s.r * 0.75, X = s.x + Math.cos(w) * d + q * 0.5, Z = s.z + Math.sin(w) * d, up = q < 1 ? Math.sin(q * Math.PI) * (0.35 + c * 0.4) : -1; o.position.set(X, this.world.waveAt(X, Z) - 0.3 + up, Z); o.rotation.set(0, 0, (0.5 - q) * 2); o.scale.setScalar(q < 1 && i < 16 * s.n + 3 ? 0.42 : 0); o.updateMatrix(); this.boil.setMatrixAt(i, o.matrix); } this.boil.instanceMatrix.needsUpdate = true; }
  }

  /* ---------- Fanghelfer Jonte ---------- */
  _helper(dt) {
    const b = this.boat, m = this.model, on = !!b && b.def.helper; if (this.jon && (!on || this.jonM !== m)) { this.jon.dispose(); this.jon = null; } if (!on) return;
    if (!this.jon) { const f = this.jon = new Figure(this.world.grad, { ...CHAR_DEFAULT, hat: 'beanie', hatC: '#e8743b', hair: 'short', hairC: '#5a3a22', beard: 'stubble', top: 'rain', topC: '#e2b52e', over: 'overall', overC: '#c9a03a', pantsC: '#8a7a5a', bootC: '#2f4a34', bag: 'none', head: 1.26 }); this.jonM = m; m.g.add(f.g); this.jonT = rnd(14, 24); f.at(0.1, -1.95, Math.PI, 0.5); }
    const f = this.jon, work = this.mode === 'empty' || this.mode === 'ring' && this.ringT > 8.5, angle = !this.busy && this.player.speed < 1.4 && this.room > 0; const spot = this.busy ? [-0.95, -2.6, 2.4] : angle ? [1.72, -2.0, Math.PI / 2] : [0.1, -1.95, 0]; if (Math.hypot(f.x - spot[0], f.z - spot[1]) > 0.25) { if (!f.path?.length) f.go([[spot[0], spot[1]]], 1.3); f.face = null; } else f.face = spot[2];
    f.u.rod.visible = angle && !f.path?.length; f.cheer = work && this.fill > 0.85 ? 0.5 : 0; f.update(dt); if (!angle || f.path?.length) return;
    if ((this.jonT -= dt) < 0) { this.jonT = rnd(26, 44); const v = Math.round(rnd(28, 62) * (this.shoalAt(this.player.x, this.player.z) ? 1.6 : 1)), h = this.save.hold; h.coins += v; h.wage += Math.round(v * WAGE); this.jonN = (this.jonN | 0) + 1; if (this.jonN % 8 === 0) h.boxes = Math.min(b.def.hold, h.boxes + 1); this.audio.splash(0.5); this.toast(`Jonte hat ${['einen Dorsch', 'einen Wittling', 'eine Makrele', 'einen Köhler', 'eine Scholle'][Math.random() * 5 | 0]} gefangen: ${v} Münzen.`, 2400); this.hudKey = ''; }
  }

  /* ---------- Krabbenkörbe ---------- */
  get now() { return this.clock.day * 24 + this.clock.time; }
  potButton() { const b = this.player.boat; if (!b?.def?.sea || !this.save.pots.own || this.busy) return null; const near = this.potNear(); if (near) return ['Korb holen', near]; return potsAboard(this.save) > 0 && this.world.offshore(this.player.x, this.player.z) > 12 ? [`Korb setzen`, null] : null; }
  potNear() { const p = this.player, L = p.boat?.def?.L || 3, m = this.map().id; let best = null, d0 = L * 0.5 + 3.2; for (const o of this.save.pots.out) if (o.map === m && Math.abs(this.now - o.h) > 1) { const d = Math.hypot(o.x - p.x, o.z - p.z); if (d < d0) { d0 = d; best = o; } } return best; }
  pot() {
    const B = this.potButton(); if (!B) return; if (this.player.speed > 1.2) return this.toast('Halt erst das Boot an.', 1800); const P = this.save.pots, p = this.player;
    if (B[1]) { P.out = P.out.filter(o => o !== B[1]); this.audio.winch(); this.audio.splash(0.8); this.vib([30, 40, 60]); this.store(); this._buoys(); this.cargo(); this.controls(); return this.showPot(B[1], this.now); }
    const s = Math.sin(p.hull), c = Math.cos(p.hull), W = p.boat.def.W * 0.5 + 1, x = p.x + c * W, z = p.z - s * W; if (!this.world.seaWater(x, z) || P.out.some(o => o.map === this.map().id && Math.hypot(o.x - x, o.z - z) < 7)) return this.toast('Hier liegt schon ein Korb. Fahr ein Stück weiter.', 2400);
    P.out.push({ map: this.map().id, x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, h: Math.round(this.now * 10) / 10 }); this.audio.splash(1); this.vib(50); this.store(); this._buoys(); this.cargo(); this.controls(); this.say('Korb ist unten', this.save.potTip ? `Noch ${potsAboard(this.save)} an Bord.` : 'Die Boje zeigt dir die Stelle. Hol ihn nach ein bis drei Tagen. Nach fünf Tagen ist er leer gefressen.', this.save.potTip ? 2600 : 6500); this.save.potTip = 1;
  }
  _buoys() { for (const b of this.buoys) this.scene.remove(b.g); this.buoys = []; if (!this.sea.on) return; const P = (g, c, p, r) => part(g, c, p, r, undefined, SURF.PLAIN), G = this.bG || (this.bG = neverHide(merge([P(new THREE.SphereGeometry(0.26, 10, 8), '#e8743b', [0, 0.05, 0]), P(new THREE.CylinderGeometry(0.262, 0.262, 0.08, 12), '#f4f1e8', [0, 0.08, 0]), P(Cyl(0.02, 0.02, 1.5, 5), '#3a3f44', [0, 0.8, 0]), P(new THREE.BoxGeometry(0.42, 0.26, 0.02), '#d2443a', [0.22, 1.42, 0]), P(new THREE.BoxGeometry(0.42, 0.06, 0.024), '#f4f1e8', [0.22, 1.42, 0])])));
    for (const o of this.save.pots.out) if (o.map === this.map().id) { const g = new THREE.Mesh(G, this.world.matProp); g.castShadow = true; g.position.set(o.x, 0, o.z); this.scene.add(g); this.buoys.push({ o, g }); } }
  moor() { this.reset(); this.shoals.length = 0; this._buoys(); this.cargo(); } // neues Boot, neue Karte, neuer Tag

  /* ---------- Jedes Bild ---------- */
  update(dt) {
    this.t += dt; this._school(dt); this._net(dt); this._helper(dt); for (const { o, g } of this.buoys) { const d = Math.hypot(o.x - this.player.x, o.z - this.player.z); g.visible = d < 170; if (d < 90) { g.position.y = this.world.waveAt(o.x, o.z); g.rotation.z = Math.sin(this.t * 1.3 + o.x) * 0.14; g.rotation.x = Math.cos(this.t + o.z) * 0.1; } }
    this._hud(dt); const k = [this.button()?.join(), !!this.potButton(), !!this.potNear()].join('|'); if (k !== this.bKey) { this.bKey = k; this.controls(); }
  }
  /* Sonar: Norden ist da, wohin die Kamera schaut. Grün = Schwarm, orange = Boje, weiß = Küste und Angelplätze */
  _hud(dt) {
    const b = this.boat, show = !!b && this.hudOK(); this.box.classList.toggle('hidden', !show); if (!show) { this.hudKey = ''; return; } this.sT = (this.sT || 0) - dt; const p = this.player, h = this.save.hold, K = NETS[this.kind], tow = this.mode === 'tow', sh = this.shoalAt(p.x, p.z), ring = b.def.nets.includes('ring') && this.mode === 'off' && sh && this.room > 0;
    const key = [tow, h.boxes, h.coins, ring, this.mode].join(); if (key !== this.hudKey) { this.hudKey = key; this.box.querySelector('.sn-i').innerHTML = `<span>Kühlboxen <b>${h.boxes}/${b.def.hold}</b></span>${h.coins ? `<span>Wert <b class="gold">${fmt(h.coins)}</b></span>` : ''}${tow ? '<span class="sn-l">Netz <b class="sn-p"></b></span><div class="bar sn-f"><i></i></div><span class="sn-l">Tempo <b class="sn-w"></b></span><div class="sn-v"><i></i><u></u></div>' : ring ? '<button data-ring="1">Ringnetz auslegen</button>' : this.mode === 'ring' ? '<span>Der Ring zieht sich zu …</span>' : ''}`; }
    if (tow) { const $ = q => this.box.querySelector(q), T = (e, t) => { if (e.textContent !== t) e.textContent = t; }, v = p.speed, V = $('.sn-v'); T($('.sn-p'), Math.round(this.fill * 100) + ' %'); $('.sn-f i').style.width = Math.min(100, this.fill * 100) + '%'; $('.sn-f').classList.toggle('full', this.fill >= 1); T($('.sn-w'), v < K.slow ? 'zu langsam' : v > K.fast ? 'zu schnell!' : 'gut'); V.classList.toggle('bad', v > K.fast); $('.sn-v i').style.cssText = `left:${K.slow / K.cap * 100}%;width:${(K.fast - K.slow) / K.cap * 100}%`; $('.sn-v u').style.left = Math.min(98, v / K.cap * 100) + '%'; this.box.classList.toggle('alarm', this.strain > 0.45); } else this.box.classList.remove('alarm');
    if (this.sT > 0) return; this.sT = 0.1; const c = this.cv, N = 64, g = c.getContext('2d'), R = 74, yaw = p.view.yaw * Math.PI / 180 + Math.PI, cs = Math.cos(yaw), sn = Math.sin(yaw), px = (x, z) => { const dx = x - p.x, dz = z - p.z; return [N / 2 + (-dx * cs + dz * sn) / R * 30, N / 2 - (dx * sn + dz * cs) / R * 30]; }, dot = (x, y, r, col) => { g.fillStyle = col; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r + 0.6 && Math.hypot(x + i - N / 2, y + j - N / 2) < 30) g.fillRect(Math.round(x + i), Math.round(y + j), 1, 1); };
    g.clearRect(0, 0, N, N); const sw = (this.t * 1.6) % TAU, m = this.map(); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const dx = x - N / 2 + 0.5, dy = y - N / 2 + 0.5, d = Math.hypot(dx, dy); if (d > 31) continue; const a = (sw - Math.atan2(dy, dx) + TAU * 2) % TAU, gl = Math.max(0, 1 - a / 1.3) * 0.3, rr = d > 29.6 ? 1 : Math.abs(d - 10) < 0.5 || Math.abs(d - 20) < 0.5 ? 0.18 : 0; const wx = p.x - dx / 30 * R * cs - dy / 30 * R * sn, wz = p.z + dx / 30 * R * sn - dy / 30 * R * cs, land = (x + y) % 2 === 0 && d < 29.6 && this.world.offshore(wx, wz) === 0 && !this.world.seaWater(wx, wz); g.fillStyle = d > 29.6 ? '#2a1a10' : land ? '#a89468' : `rgb(${10 + gl * 60 | 0},${40 + gl * 190 + rr * 90 | 0},${46 + gl * 110 + rr * 70 | 0})`; g.fillRect(x, y, 1, 1); }
    void m; for (const s of this.shoals) if (s.n >= 0.12) { const [x, y] = px(s.x, s.z), r = Math.max(1, Math.round(s.r / R * 30 * (0.55 + 0.45 * s.n))); dot(x, y, r, '#2f9a5a'); dot(x, y, Math.max(0, r - 1), s.n > 0.6 ? '#b6f27a' : '#6fd87a'); } for (const q of this.sea.list) if (q.r) { const [x, y] = px(q.x, q.z); dot(x, y, 1, '#f4f1e8'); } for (const { o } of this.buoys) { const [x, y] = px(o.x, o.z); dot(x, y, 1, potState(o, this.now) === 'wait' ? '#c9762f' : '#ffb04a'); }
    { const a = -(p.hull - yaw); g.fillStyle = '#ffffff'; for (let i = -3; i <= 4; i++) { const w = i < 1 ? 1 : 0, X = N / 2 - Math.sin(p.hull - yaw) * i, Y = N / 2 - Math.cos(p.hull - yaw) * i; for (let j = -w; j <= w; j++) g.fillRect(Math.round(X + Math.cos(a) * j * 0.9 - 0.5), Math.round(Y + Math.sin(a) * j * 0.9 - 0.5), 1, 1); } }
  }
}
export { potState, potDays, POT_MAX, BOAT, potGeo };
