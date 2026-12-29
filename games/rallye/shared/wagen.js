// Das sichtbare Auto: Karosserie aus Flächenrastern nach den Zahlen in form.js (dadurch verbeulbar und im Editor ziehbar), Anbauteile, Räder, Motor, Innenraum mit Armen und Beifahrer.
// Maße in Metern, Achsen wie in physik.js: x links, y hoch (0 = Straße), z vorn.
import * as THREE from '../lib/three.module.min.js';
import { autoMat, scheibeMat, scheinMat } from './bild.js';
import { normiere, formVon, werte, motorwerte } from './teile.js';
import { HOEHE } from './physik.js';
import { Blech, ausNetz } from './blech.js';
import { motorTeile, motorraum } from './motor3d.js';
import { bildDa, bildTeile, schlichterRaum } from './motorbild.js';
import { Netz as Modellnetz, baue as baueModell } from './modell.js';
import { innenMat } from './innen.js';
import { STILE, raum, fahrer, lenkrad, hand, unterarm, oberarm, mappe, zeichneInstrumente } from './cockpit.js';
import { linien, rumpf, haube, stossV, stossH, fluegel, spiegel, rad, sattel, frontscheibe } from './karosserie.js';
import { lackbild, nummer } from './lack.js';
export { HOEHE, linien };
const klemme = (v, a, b) => v < a ? a : v > b ? b : v, misch = (a, b, t) => a + (b - a) * t, weich = (a, b, v) => { const t = klemme((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---------- Fertiges Auto ----------
const sauber = new Map(), einmal = (k, f) => { if (!sauber.has(k)) { if (sauber.size > 90) { const alt = sauber.keys().next().value; sauber.get(alt).dispose?.(); sauber.delete(alt); } sauber.set(k, f()); } else { const g = sauber.get(k); sauber.delete(k); sauber.set(k, g); } return sauber.get(k); };
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpC = new THREE.Vector3(), tmpD = new THREE.Vector3(), WERK = { stossV: 1, stossH: 1, haube: 1, spoiler: 1, spiegelL: 1, spiegelR: 1 };

export class Wagen {
  /** o.geist: nur durchsichtige Hülle. o.innen: mit Cockpit. o.motor: Motorraum bauen */
  constructor(spec, o = {}) {
    this.o = o; this.spec = normiere(spec); this.g = new THREE.Group(); this.k = new THREE.Group(); this.k.rotation.order = 'YXZ'; this.g.add(this.k); this.mat = autoMat({ geist: o.geist }); this.u = this.mat.uniforms; this.teile = {}; this.treffer = []; this.offen = 0; this.klapp = 0; this.wm = 0; this.baue();
  }
  baue() {
    const s = this.spec, m = this.mat, geist = this.o.geist, F = this.form = formVon(s), L = this.L = linien(F), fk = JSON.stringify(F), P = this.P = werte(s); for (const k in this.teile) { this.teile[k].removeFromParent(); if (!geist) this.teile[k].geometry.dispose(); } this.raeder?.forEach(r => r.removeFromParent()); this.teile = {}; this.versatz = P.vorn - F.wb / 2; this.k.position.z = this.versatz;
    const neu = (k, key, f) => { const g0 = einmal(key + fk, () => f().geo()); let g = g0; if (!geist) { g = g0.clone(); g.attributes.aO = g0.attributes.aO; g.attributes.aM = g0.attributes.aM; } const M = new THREE.Mesh(g, m); M.heil = g0.attributes.position.array; this.k.add(M); this.teile[k] = M; };
    const b = s.bau, kb = `${s.licht}|${Object.values(b).join()}`; neu('rumpf', 'rumpf' + kb, () => rumpf(L, s)); neu('haube', 'haube' + s.licht + b.vorbau, () => haube(L, s)); neu('stossV', `stossV${b.vorbau}${b.oese}`, () => stossV(L, s)); neu('stossH', `stossH${b.diffusor}${b.oese}`, () => stossH(L, s)); if (s.fluegel) neu('spoiler', `spoiler${s.fluegel}${b.fluegelfarbe}`, () => fluegel(L, s)); neu('spiegelL', 'spiegelL' + b.spiegel, () => spiegel(L, 1, s)); neu('spiegelR', 'spiegelR' + b.spiegel, () => spiegel(L, -1, s));
    const q4 = v => Math.round(v * 4) / 4, ro = { reifen: s.reifen, profil: q4(s.profil), luft: q4(s.luft), bremse: s.bremse }, rg = einmal(`rad${s.felge}|${F.r}|${F.rb}|${Object.values(ro)}`, () => rad(s.felge, F.r, F.rb, ro)), sg = geist ? null : einmal(`sattel${F.r}|${F.rb}|${s.bremse}`, () => sattel(F.r, F.rb, s.bremse)); this.raeder = [0, 1, 2, 3].map(i => { const h = new THREE.Group(), M = new THREE.Mesh(rg, m); if (i & 1) M.scale.x = -1; h.add(M); if (sg) { const Q = new THREE.Mesh(sg, m); if (i & 1) Q.scale.x = -1; if (i > 1) Q.scale.z = -1; h.add(Q); } h.rad = M; h.rotation.order = 'YXZ'; h.position.set((i & 1 ? -1 : 1) * P.spur, F.r - HOEHE, i < 2 ? P.vorn : P.hinten); this.g.add(h); return h; });
    if (geist) return; this.scheinBau(); const u = this.u, Lg = L.N0 - L.K0; u.uForm.value.set(.915 / F.haube[1], (L.N0 + L.K0) / 2, 3.93 / Lg, F.b * .84); const us = z => (L.SV - z) / (L.SV - L.SH); u.uTuer.value.set(L.T0, L.T1, L.T2, F.haube[1] - .215); u.uFenster.value.set(...(F.tueren === 4 ? [us(L.T1), us(L.T2) - .02, L.steil ? .93 : .82, 0] : [us(L.T2) - .02, 9, L.steil ? .92 : .81, 0])); u.uNrP.value.set((L.T0 + (F.tueren === 4 ? L.T1 : L.T2)) / 2, (L.sch + F.haube[1]) / 2 + .02); this.farbe(); if (this.o.motor !== false) this.motorBau(); this.anbauen(); if (this.o.innen) this.cockpit(); for (const t of this.treffer) this._beule(t);
  }
  farbe() { const s = this.spec, u = this.u; u.uLack1.value.set(s.farben[0]); u.uLack2.value.set(s.farben[1]); u.uLack3.value.set(s.farben[2]); u.uFelge.value.set(s.felgenfarbe); u.uMuster.value = s.muster; const hell = parseInt(s.farben[0].slice(1, 3), 16) * .3 + parseInt(s.farben[0].slice(3, 5), 16) * .59 + parseInt(s.farben[0].slice(5, 7), 16) * .11 < 125; u.uNummer.value = nummer(s.nr, s.bau.zahl, hell); u.uBildL.value = lackbild(s.muster, s.farben); u.uRahmen.value = this.form.rahmen || 0; if (this.innenU) this.innenU.uLack1.value.copy(u.uLack1.value); }
  /** Neue Beschreibung anwenden. Baut nur neu, wenn sich etwas an der Form ändert */
  aendere(spec) { const alt = this.spec, n = this.spec = normiere(spec), a = q => JSON.stringify([q.modell, q.form, q.felge, q.fluegel, q.licht, q.motor, q.antrieb, q.anbau, q.bau, q.cockpit, q.reifen, q.bremse, Math.round(q.profil * 4), Math.round(q.luft * 4), q.getriebe]); if (a(alt) !== a(n)) this.baue(); else this.farbe(); this.P = werte(n); }

  /** Anbauten aus dem Auto-Editor, zum Beispiel von Gemini gebaut */
  anbauen() { this.anbau?.removeFromParent(); this.anbau = null; const l = this.spec.anbau; if (!l) return; const g = einmal('anbau' + JSON.stringify(l), () => ausNetz(baueModell({ art: 'frei', teile: l }, { netz: new Modellnetz() }), HOEHE)); this.anbau = new THREE.Mesh(g, this.mat); this.k.add(this.anbau); }

  // ---------- Motor ----------
  /** Motor nach Geminis Bildern: füllt den ganzen Motorraum, nur der Motor selbst zittert */
  motorAusBild(m) {
    const L = this.L, G = this.motor, za = L.SV + .05, zb = L.N0 - .07, zc = (za + zb) / 2, l = zb - za, b = L.fuss(misch(L.SV, L.N0, .7)) - .05, rand = Math.min(L.gurt(zc) - .015, L.gurt(zb - .06) + .05), h = rand - .30, T = einmal(`bild${m.bild}|${m.stufe}|${bildDa.fassung}`, () => { const t = bildTeile(m); return { motor: ausNetz(t.motor), umfeld: ausNetz(t.umfeld), dreh: t.dreh.map(d => ({ ...d, g: ausNetz(d.netz) })), dispose() { } }; }), su = Math.min(l / 1.0, b / .64, h / .47), sx = Math.min(b / .64, su * 1.14), sz = Math.min(l / 1.0, su * 1.14), sy = Math.min(h / .47, su * 1.08), y0 = rand - .47 * sy;
    const M = this.motorM = new THREE.Group(), S = new THREE.Group(); M.add(new THREE.Mesh(T.motor, this.mat)); S.add(M, new THREE.Mesh(T.umfeld, this.mat)); S.position.set(0, y0 - HOEHE, zc); S.scale.set(sx, sy, sz); this.dreht = T.dreh.map(d => { const o = new THREE.Group(), q = new THREE.Mesh(d.g, this.mat); o.matrixAutoUpdate = false; o.matrix.set(d.m[0] * d.s, d.m[1] * d.s, d.m[2] * d.s, d.p[0], d.m[3] * d.s, d.m[4] * d.s, d.m[5] * d.s, d.p[1], d.m[6] * d.s, d.m[7] * d.s, d.m[8] * d.s, d.p[2], 0, 0, 0, 1); q.mal = .06 / d.r; o.add(q); M.add(o); return q; }); G.add(S);
    const R = new THREE.Mesh(einmal(`braum${JSON.stringify(this.form)}|${m.bild}`, () => schlichterRaum({ b, l: l + .06, h: L.gurt(zc) - y0, dx: .53 * sx, dy: .42 * sy, dz: -.16 * sz }).geo(0)), this.mat); R.position.set(0, y0 - HOEHE, zc); G.add(R); G.visible = false; this.k.add(G); this.motorOrt = [y0, zc, su];
  }
  motorBau() {
    this.motor?.removeFromParent(); const mw = motorwerte(this.spec); if (bildDa(mw)) { this.motor = new THREE.Group(); return this.motorAusBild(mw); } const m = motorwerte(this.spec), L = this.L, G = this.motor = new THREE.Group(), T = einmal(`motor${m.id}|${m.stufe}`, () => { const t = motorTeile(m); return { L: t.L, fest: t.fest.geo(0), dreh: t.dreh.map(d => ({ g: d.blech.geo(0), ort: d.ort, mal: d.mal, turbo: d.turbo })), dispose() { } }; }), za = L.SV + .07, zb = L.N0 - .09, vor = T.L / 2 + (m.turbo ? .345 : .15), hin = T.L / 2 + .02, s = Math.min(1.24, (zb - za) / (vor + hin)) * (1 - .02 * (3 - m.stufe)), zc = za + hin * s, y0 = L.gurt(zc) - .045 - .52 * s;
    const M = this.motorM = new THREE.Group(); M.add(new THREE.Mesh(T.fest, this.mat)); M.position.set(0, y0 - HOEHE, zc); M.scale.setScalar(s); this.dreht = T.dreh.map(d => { const q = new THREE.Mesh(d.g, this.mat); q.position.set(...d.ort); q.mal = d.mal; q.turbo = d.turbo; M.add(q); return q; }); G.add(M); const l = zb - za + .08, h = L.gurt(zc) - .28; const R = new THREE.Mesh(einmal(`raum${JSON.stringify(this.form)}|${m.stufe}`, () => motorraum({ b: L.fuss(misch(L.SV, L.N0, .7)) - .05, l, h }, m.stufe).geo(0)), this.mat); R.position.set(0, .27 - HOEHE, (za + zb) / 2); G.add(R); G.visible = false; this.k.add(G); this.motorOrt = [y0, zc, s];
  }
  /** Motor drehen und zittern lassen. u: Drehzahl, last 0..1 */
  motorTakt(dt, u, last = 0, druck = 0) { if (!this.motor?.visible) return; const w = Math.min(46, u / 60 * 6.283 * .16); for (const q of this.dreht) q.rotation.z -= q.turbo ? (9 + druck * 30) * dt : w * q.mal * dt; this.mz = (this.mz || 0) + dt * Math.min(75, 24 + u * .008); const a = u > 100 ? .0011 + .0022 * Math.exp(-u / 1200) + .0007 * last : 0; this.motorM.position.x = Math.sin(this.mz) * a; this.kipp = (this.kipp || 0) + (last * .030 - (this.kipp || 0)) * Math.min(1, dt * 9); this.motorM.rotation.z = -this.kipp + Math.sin(this.mz * 1.3) * a * 1.4; }

  // ---------- Schaden ----------
  /** t: { x, y, z, nx, ny, nz, wucht }, Punkt vom Schwerpunkt aus. → Name des abgefallenen Teils oder null */
  schlag(t) {
    if (t.wucht < .9) return null; const q = { x: +t.x.toFixed(2), y: +t.y.toFixed(2), z: +(t.z - this.versatz).toFixed(2), nx: +t.nx.toFixed(2), ny: +t.ny.toFixed(2), nz: +t.nz.toFixed(2), w: +Math.min(t.wucht, 14).toFixed(1), s: (t.wucht * 977 | 0) % 97 }; this.treffer.push(q); if (this.treffer.length > 48) this.treffer.splice(0, this.treffer.length - 48); this._beule(q); return this._ab(q);
  }
  _beule(t) {
    const tief = Math.min(.30, .018 + t.w * .024), rad = .30 + Math.min(.55, t.w * .055), h = i => { const v = Math.sin((i + t.s) * 12.9898) * 43758.5453; return v - Math.floor(v); };
    for (const k in this.teile) { const M = this.teile[k]; if (M.ab) continue; const P = M.geometry.attributes.position, O = M.geometry.attributes.aO, p = P.array, o = O.array; let an = false; for (let i = 0; i < P.count; i++) { const j = i * 3, dx = o[j] - t.x, dy = (o[j + 1] - HOEHE - t.y) * .8, dz = o[j + 2] - t.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d > rad) continue; const f = 1 - d / rad, key = Math.round(o[j] * 11) * 7 + Math.round(o[j + 1] * 11) * 131 + Math.round(o[j + 2] * 11) * 17, r = .55 + .9 * h(key), z = tief * f * f * (3 - 2 * f) * r; let ex = p[j] + t.nx * z, ey = p[j + 1] + t.ny * z + (Math.abs(t.nz) > .5 ? (h(key + 3) - .35) * z * .7 : 0), ez = p[j + 2] + t.nz * z; const qx = ex - o[j], qy = ey - o[j + 1] + HOEHE, qz = ez - o[j + 2], l = Math.hypot(qx, qy, qz), m = .42; if (l > m) { ex = o[j] + qx * m / l; ey = o[j + 1] - HOEHE + qy * m / l; ez = o[j + 2] + qz * m / l; } p[j] = ex; p[j + 1] = ey; p[j + 2] = ez; an = true; } if (an) P.needsUpdate = true; }
    if (t.z > this.form.wb / 2 && !this.teile.haube.ab) this.auf = Math.min(.42, (this.auf || 0) + t.w * .018); if (this.u.uRiss && (t.z > .9 || t.ny) && t.w > 3) this.u.uRiss.value = Math.min(1, this.u.uRiss.value + t.w * .05);
  }
  /** Lebenspunkte je Anbauteil */
  _ab(t) { this.halt ??= { stossV: 7, stossH: 7, haube: 18, spoiler: 11, spiegelL: 2.2, spiegelR: 2.2 }; const L = this.L, sz = L.SV - .2, nah = { stossV: t.z > L.N0 - .5, stossH: t.z < L.K0 + .45, haube: t.z > L.zv - .2, spoiler: t.z < L.K0 + .6, spiegelL: t.x > .6 && Math.abs(t.z - sz) < .9, spiegelR: t.x < -.6 && Math.abs(t.z - sz) < .9 }; for (const k in this.halt) if (nah[k] && this.teile[k] && !this.teile[k].ab) { this.halt[k] -= t.w; if (this.halt[k] <= 0) { this.loese(k); return k; } } return null; }
  loese(k) { const M = this.teile[k]; if (!M || M.ab || !WERK[k]) return; M.ab = true; M.visible = false; }
  heil() { this.treffer = []; this.halt = null; this.auf = 0; this.u.uRiss.value = 0; for (const k in this.teile) { const M = this.teile[k]; M.ab = false; M.visible = true; M.geometry.attributes.position.copyArray(M.heil); M.geometry.attributes.position.needsUpdate = true; } }
  zustand() { return { treffer: this.treffer, halt: this.halt || null, ab: Object.keys(this.teile).filter(k => this.teile[k].ab) }; }
  setzeZustand(z) { this.heil(); if (!z) return; for (const t of (z.treffer || []).slice(-48)) { this.treffer.push(t); this._beule(t); } this.halt = z.halt || null; for (const k of z.ab || []) this.loese(k); }
  /** Wie kaputt ist das Blech, 0..1 */
  get blech() { let s = 0; for (const t of this.treffer) s += t.w; return Math.min(1, s / 70 + Object.values(this.teile).filter(t => t.ab).length * .07); }

  // ---------- Bewegen ----------
  /** Aus der Physik: a = Auto, dt für Federn der Anbauteile. Karosserie neigt sich sichtbar stärker als gerechnet, die Räder bleiben am Boden */
/** Auch im Spiegelbild der Pfützen zu sehen */
  spiegelbar() { if (this.spTeile === this.g.children.length) return; this.spTeile = this.g.children.length; this.g.traverse(o => o.layers.enable(2)); this.schein?.layers.enable(2); }
  folge(a, dt = 0) {
    this.g.position.set(a.p[0], a.p[1], a.p[2]); this.g.quaternion.set(a.q[0], a.q[1], a.q[2], a.q[3]); const P = a.P; for (let i = 0; i < 4; i++) { const r = a.raeder[i], h = this.raeder[i], l = r.t ?? P.weg; h.position.y += (P.ansatz - l - h.position.y) * (dt ? Math.min(1, dt * 60) : 1); h.rotation.y = i < 2 ? a.lenk : 0; h.rad.rotation.x = r.dreh; h.rotation.z = (i & 1 ? 1 : -1) * a.schaden.federung[i] * .16; }
    /* Aufbau auf weichen Federn: neigt sich mit etwas Überschwingen. fg.wank stellt Weg und Nachwippen */ const f = a.fg?.wank ?? 1.6, gz = .055 + .036 * f, gx = .04 + .022 * f, w = klemme((a.wank || 0) / P.spur * .72 * f, -gz, gz), n = klemme((a.nick || 0) / 2.4 * .82 * f, -gx, gx); if (dt) { const k = 150 - 14 * f, c = 2 * Math.sqrt(k) * klemme(.92 - .15 * f, .3, 1), m = Math.max(1, Math.ceil(dt * 120)), h = Math.min(dt, .1) / m; for (let i = 0; i < m; i++) { this.vz = (this.vz || 0) + ((w - (this.wz || 0)) * k - (this.vz || 0) * c) * h; this.wz = (this.wz || 0) + this.vz * h; this.vx = (this.vx || 0) + ((n - (this.wx || 0)) * k - (this.vx || 0) * c) * h; this.wx = (this.wx || 0) + this.vx * h; } } else { this.wz = w; this.wx = n; this.vz = this.vx = 0; } this.k.rotation.z = -this.wz; this.k.rotation.x = this.wx; this.haubeTakt(dt, Math.hypot(a.v[0], a.v[1], a.v[2]));
  }
  haubeTakt(dt, v = 0) {
    const H = this.teile.haube, ziel = this.offen ? 1.12 : this.auf ? Math.min(1.1, this.auf * (.25 + v * .028) + Math.sin((this.tz = (this.tz || 0) + dt) * 31) * .02 * Math.min(1, v / 15) * this.auf * 3) : 0; this.klapp += (ziel - this.klapp) * (dt ? Math.min(1, dt * (this.offen ? 4 : 9)) : 1); if (!this.offen && !this.auf && this.klapp < .004) this.klapp = 0;
    const w = this.klapp, y0 = this.L.SY - HOEHE, z0 = this.L.SV; H.rotation.x = -w; H.position.set(0, y0 - (y0 * Math.cos(w) + z0 * Math.sin(w)), z0 - (z0 * Math.cos(w) - y0 * Math.sin(w))); if (this.motor) this.motor.visible = H.ab || w > .05; if (this.anbau) this.anbau.visible = !this.offen || w < .05;
  }
  /** Steht auf ebenem Boden der Höhe y, mit der Bodenfreiheit aus dem Fahrwerk */
  steh(y = 0, lenk = 0, hub = 0) { const P = this.P, h = HOEHE + P.hoehe - .40 + hub; this.g.position.y = y + h; this.k.rotation.set(0, 0, 0); this.raeder.forEach((r, i) => { r.position.y = this.form.r - h; r.rotation.set(0, i < 2 ? lenk : 0, 0); }); }
  /** Scheinwerfer als Lichtkegel für die ganze Welt. s: Stärke, 0 aus */
  /** Wo die Lampen sitzen, steht in der Karosserie selbst: Flächen mit Lampenglas (3, 19) und Rücklicht (4) suchen, je Seite mitteln */
  lampen() {
    const N0 = this.L.N0, K0 = this.L.K0, S = { vl: [], vr: [], dach: [], hl: [], hr: [] }; for (const k of ['rumpf', 'haube', 'stossV', 'stossH']) { const T = this.teile[k]; if (!T) continue; const p = T.heil, m = T.geometry.attributes.aM.array; for (let i = 0; i < p.length; i += 9) { const art = Math.round(m[i]), x = (p[i] + p[i + 3] + p[i + 6]) / 3, y = (p[i + 1] + p[i + 4] + p[i + 7]) / 3, z = (p[i + 2] + p[i + 5] + p[i + 8]) / 3; if (art === 3 || art === 19) S[z < N0 - .9 ? 'dach' : x > 0 ? 'vl' : 'vr'].push([x, y, z]); else if (art === 4 && z < K0 + .6) S[x > 0 ? 'hl' : 'hr'].push([x, y, z]); } }
    const M = (l, e) => l.length ? [0, 1, 2].map(i => l.reduce((a, q) => a + q[i], 0) / l.length) : e, h = .62 - HOEHE; return { vl: M(S.vl, [.55, h, N0]), vr: M(S.vr, [-.55, h, N0]), dach: S.dach.length ? M(S.dach) : null, hl: M(S.hl, [.6, h + .1, K0]), hr: M(S.hr, [-.6, h + .1, K0]) };
  }
  scheinBau() {
    const l = this.lamp = this.lampen(), a = [], b = [], neu = (p, gr, art) => { a.push(...p, gr); b.push(art, 0); }; neu(l.vl, 1.5, 0); neu(l.vr, 1.5, 0); if (l.dach) for (const x of [-.32, .32]) neu([x, l.dach[1], l.dach[2]], 1.3, 0); neu(l.hl, 1.25, 1); neu(l.hr, 1.25, 1); neu(l.vl, 13, 2); neu(l.vr, 13, 2);
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, -.5, 0, .5, .5, 0, -.5, .5, 0]), 3)); g.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(a), 4)); g.setAttribute('iQ', new THREE.InstancedBufferAttribute(new Float32Array(b), 2)); g.instanceCount = a.length / 4;
    if (this.schein) { this.schein.geometry.dispose(); this.schein.geometry = g; } else { const M = this.schein = new THREE.Mesh(g, scheinMat()); M.frustumCulled = false; M.renderOrder = 12; M.matrixAutoUpdate = false; M.behalten = true; M.matrixWorldAutoUpdate = false; }
  }
  /** Licht des Autos für alle Oberflächen setzen. s: Scheinwerfer 0..1, brems 0..1. Der Schein gehört neben das Auto in die Szene, sonst würfe er Schatten */
  leuchte(U, s, brems = 0) {
    const l = this.P.licht, Q = U.uLampQ.value, p = this.lamp, m = this.k.matrixWorld, S = this.schein; Q.w = s * l.hell; tmpA.set(0, (p.vl[1] + p.vr[1]) / 2 + (p.dach ? .25 : 0), Math.min(p.vl[2], p.vr[2]) - .1).applyMatrix4(m); U.uLampP.value.copy(tmpA); tmpB.set(0, -.028, 1).normalize().transformDirection(m); U.uLampR.value.copy(tmpB); tmpB.set(1, 0, 0).transformDirection(m); U.uLampS.value.copy(tmpB); Q.x = l.weit; Q.y = l.breit; Q.z = Math.min(.985, l.breit + .135);
    tmpA.set(0, (p.hl[1] + p.hr[1]) / 2, Math.min(p.hl[2], p.hr[2]) - .06).applyMatrix4(m); U.uRueckP.value.copy(tmpA); U.uRueckQ.value.set(.50, s * .40 + brems * (.6 + 1.7 * s)); S.matrixWorld.copy(m); S.visible = this.g.visible && (s > .01 || brems > .02); S.material.uniforms.uS.value.set(s * .85 * Math.min(1.25, l.hell), Math.min(1.1, s * .32 + brems * (.45 + .4 * s)), s * s * .30 * l.hell);
  }

  cockpit() {
    this.innenraum?.removeFromParent(); const F = this.form, L = this.L, S = this.stil = STILE[this.spec.cockpit] || STILE[1], C = this.innenraum = new THREE.Group(); if (!this.innenM) { this.innenM = innenMat(this.u); this.innenU = this.innenM.uniforms; } const m = this.innenM, k = S.id, netz = (n, f) => new THREE.Mesh(einmal(`${n}|${k}`, () => f(S)), m); const seq = this.spec.getriebe === 'renn'; C.visible = false; this.k.add(C); C.position.set(0, F.haube[1] - .915, F.haube[0] - .70); C.scale.x = F.b / .835; const fk = JSON.stringify(F), ky = (F.dachV[1] - F.haube[1]) / .437, dz = F.dachV[0] - .10 - (F.haube[0] - .70); m.uniforms.uAnzug.value.set(S.anzug); m.uniforms.uHaut.value.set(S.haut);
    C.add(new THREE.Mesh(einmal(`innen${k}${fk}${seq}`, () => raum(L, { ...S, seq }).geo()), m)); this.fahrerN = new THREE.Mesh(einmal(`fahrer${k}${fk}`, () => fahrer(L, S).geo()), m); C.add(this.fahrerN); this.auge = new THREE.Vector3(.355 * C.scale.x, .9 + .23 * ky + C.position.y - HOEHE, -.43 + C.position.z + this.versatz + Math.min(0, dz * .4)); this.augeH = new THREE.Vector3(0, L.gurt(L.SV) + .14 - HOEHE, L.SV + .22 + this.versatz); this.augeR = new THREE.Vector3(0, .9 + .29 * ky + C.position.y - HOEHE, -.83 + C.position.z + this.versatz + Math.min(0, dz * .5));
    this.saeule = new THREE.Group(); this.saeule.position.set(.36, .80 - HOEHE, .215); this.saeule.rotation.x = .38; this.rad = netz('lenkrad', lenkrad); this.saeule.add(this.rad); C.add(this.saeule); this.mappe = netz('mappe', mappe); this.mappe.position.set(-.30, .74 - HOEHE, .03); this.mappe.rotation.set(.92, .10, 0, 'YXZ'); C.add(this.mappe);
    this.haende = [1, -1].flatMap(s => [false, true].map(beifahrer => { const h = netz('hand', hand), a = netz('unterarm', unterarm), o = netz('oberarm', oberarm); h.scale.x = s; C.add(h, a, o); return { h, a, o, s, schulter: new THREE.Vector3((beifahrer ? -.40 : .40) + s * .19, .875 - HOEHE, -.45), beifahrer }; }));
    if (!this.blatt) { const cv = this.blatt = document.createElement('canvas'); cv.width = 256; cv.height = 324; this.blattT = new THREE.CanvasTexture(cv); m.uniforms.uBlatt.value = this.blattT; const ci = this.instr = document.createElement('canvas'); ci.width = 512; ci.height = 256; this.instrT = new THREE.CanvasTexture(ci); this.instrT.flipY = false; this.instrT.generateMipmaps = false; this.instrT.minFilter = THREE.LinearFilter; m.uniforms.uInstr.value = this.instrT; } this.instrZeit = 0; this.instrumente({ u: 900, umax: 7000, v: 0, gang: 0, druck: 0, fort: 0 }, 1);
    // Frontscheibe von innen: Schmutz und Wischer
    this.scheibeU ??= (this.scheibeM = scheibeMat(this.u)).uniforms; const sg = einmal('scheibe' + fk, () => { const B = new Blech(), f = frontscheibe(L); B.feld(12, 8, 0, (u, v) => { const p = f(u, v); return [p[0] * .985, p[1] - .004, p[2] - .012]; }); return B.geo(); }); this.scheibe = new THREE.Mesh(sg, this.scheibeM); this.scheibe.renderOrder = 20; this.scheibe.visible = false; this.k.add(this.scheibe); C.scheibe = this.scheibe; this.scheibeU.uMassS.value.set(L.fuss(L.SV) * 1.95, Math.hypot(F.dachV[1] - F.haube[1], F.dachV[0] - F.haube[0]), F.dachb * 1.96); this.alteScheibe?.removeFromParent(); this.alteScheibe = this.scheibe; this.lenkAnz = 0; this.stelle(0, 0);
  }
  /** Instrumente neu zeichnen, höchstens 15 mal je Sekunde */
  instrumente(w, dt = 0) { if (!this.instr || (this.instrZeit -= dt) > 0) return; this.instrZeit = .066; zeichneInstrumente(this.instr, this.stil, w); this.instrT.needsUpdate = true; }
  /** Innenraum an- oder ausschalten */
  sicht(innen, hinten = false) { if (!this.innenraum) return; this.innenraum.visible = this.scheibe.visible = innen; this.fahrerN.visible = hinten; this.u.uSchnitt.value = innen && hinten ? this.innenraum.position.z - .30 : -99; }
  /** Schmutz auf der Scheibe. Ab einem gewissen Grad wischt der Wischer von selbst. → true, wenn er gerade anläuft */
  scheibeTakt(dt, dazu, ab = .24) {
    const U = this.scheibeU, S = this.sch ??= { rand: 0, feld: 0, t: -1, alt: 0, n: 0 }; if (!U) return false; S.rand = Math.min(1, S.rand + dazu * dt * .45); S.feld = Math.min(1, S.feld + dazu * dt); let los = false; S.pause = (S.pause ?? 9) + dt; if (S.t < 0 && S.feld >= ab && S.pause > .5) { S.t = 0; S.n = S.feld > .34 ? 2 : 1; S.alt = S.feld; los = S.n; } let w = 0, hin = 1; if (S.t >= 0) { S.t += dt / .52; const q = S.t % 2; hin = q < 1 ? 1 : 0; const e = q < 1 ? q : 2 - q; w = .5 - .5 * Math.cos(e * Math.PI); if (q >= 1 && S.vor < 1) { S.feld *= .16; S.alt = S.feld; } S.vor = q; if (S.t >= S.n * 2) { S.t = -1; w = 0; S.pause = 0; } } U.uWisch.value.set(S.rand, S.feld, w, hin); return los;
  }
  putze() { this.sch = { rand: 0, feld: 0, t: -1, alt: 0, n: 0 }; this.scheibeU?.uWisch.value.set(0, 0, 0, 1); }
  /** Lenkrad und Arme. lenk = Radwinkel, positiv = links. Gedreht wird um die Achse nach vorn, von hinten gesehen also andersherum: deshalb das Minus */
  stelle(lenk, dt, ruettel = 0) {
    if (!this.innenraum) return; this.lenkAnz += (lenk * -4.4 - this.lenkAnz) * (dt ? Math.min(1, dt * 18) : 1); this.rad.rotation.z = this.lenkAnz; this.mappe.position.y = .74 - HOEHE + ruettel * .012; this.saeule.updateMatrix(); this.mappe.updateMatrix(); const dreh = klemme(this.lenkAnz, -1.15, 1.15);
    for (const q of this.haende) { const w = q.s * 1.30 - dreh, greif = q.beifahrer ? tmpA.set(q.s * .118, -.05, -.012).applyMatrix4(this.mappe.matrix) : tmpA.set(Math.sin(w) * .170, Math.cos(w) * .170, 0).applyMatrix4(this.saeule.matrix); q.h.position.copy(greif); q.h.rotation.set(q.beifahrer ? .92 : .38, 0, q.beifahrer ? 0 : dreh * .8 - q.s * .12, 'YXZ');
      const sch = q.schulter, eb = tmpD.copy(greif).lerp(sch, .52); eb.y -= .085; eb.x += q.s * .075; const glied = (o, von, nach) => { tmpB.copy(nach).sub(von); const l = tmpB.length(); o.position.copy(von); o.quaternion.setFromUnitVectors(tmpC.set(0, 0, 1), tmpB.normalize()); o.scale.set(1, 1, l); }; greif.z -= .030; greif.y -= .018; glied(q.a, greif, eb); glied(q.o, eb, sch); }
  }
}
