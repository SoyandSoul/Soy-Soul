// Motor, Reifen, Stöße und kleine Töne, alles hier berechnet, keine Tondateien. Läuft erst nach dem ersten Tippen, vorher erlaubt es der Browser nicht.
import { store } from './speicher.js?v=0.15';
import { Motor } from '../shared/motor.js?v=0.15';

const klemme = (v, a, b) => v < a ? a : v > b ? b : v, REF = 100; // Zündungen je Sekunde in der Motorschleife

// Schleifen mit je 16 Zündungen. last = 1 unter Gas: harte, laute Schläge, 0 im Schiebebetrieb: weich. Jeder Motor hat eine eigene Zündfolge und Stimme
const STIMME = { sauger: { zyl: [1, .8, .94, .74], versatz: [0, .03, -.02, .02], f: [128, 262, 560], ab: 200, rau: 1 }, turbo: { zyl: [1, .92, .97, .9], versatz: [0, 0, .02, 0], f: [104, 205, 470], ab: 215, rau: .8 }, v8: { zyl: [1, .62, .95, 1.08, .58, .9, .66, 1.1], versatz: [0, .2, -.06, .12, .22, -.1, .16, -.04], f: [74, 152, 330], ab: 130, rau: 1.25 } };
function motorschleife(ctx, last, id) {
  const r = ctx.sampleRate, takt = Math.round(r / REF), n = takt * 16, b = ctx.createBuffer(1, n, r), d = b.getChannelData(0);
  if (id === 'elektro') { for (let i = 0; i < n; i++) { const w = 6.28318 * i / n; d[i] = .5 * Math.sin(w * 16) + .28 * Math.sin(w * 48 + .4) + .2 * Math.sin(w * 93 + 1) + (last ? .16 : .05) * Math.sin(w * 155); } return b; }
  const S = STIMME[id] || STIMME.sauger; let s = last ? 11 : 29; const w = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let z = 0; z < 16; z++) {
    const c = z % S.zyl.length, kraft = S.zyl[c] * (.92 + .16 * w()), ab = z * takt + Math.round((S.versatz[c] + (w() - .5) * .05) * takt), lang = Math.round(takt * 3); let roh = 0;
    for (let i = 0; i < lang; i++) { const t = i / r, an = Math.min(1, t / .0004), h = Math.exp(-t * S.ab * (last ? 1 : 1.4)); roh += (w() * 2 - 1 - roh) * (last ? .5 : .25); const v = an * h * (Math.sin(6.2832 * S.f[0] * t) + .62 * Math.sin(6.2832 * S.f[1] * t + .6) + (last ? .5 : .22) * Math.sin(6.2832 * S.f[2] * t + 1.1) * Math.exp(-t * 260) + (last ? .55 : .2) * S.rau * roh * Math.exp(-t * 420)); d[(ab + i + n) % n] += v * kraft; }
  }
  let m = 0, g = 0; for (const v of d) g += v / n; for (let i = 0; i < n; i++) { d[i] = Math.tanh((d[i] - g) * (last ? 1.9 : 1.2)); m = Math.max(m, Math.abs(d[i])); } for (let i = 0; i < n; i++) d[i] /= m; return b;
}
function rauschen(ctx) { const n = ctx.sampleRate * 2, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); let s = 77; for (let i = 0; i < n; i++) d[i] = (s = s * 16807 % 2147483647) / 1073741823 - 1; return b; }

// Motor und Reifen eines Autos
class Wagen {
  constructor(ctx, ziel, klang, motor, laut) {
    const bufs = { ...klang.stimme(motor.id), rausch: klang.bufs.rausch }; this.m = motor; this.E = motor.id === 'elektro';
    const g = (v = 0) => { const q = ctx.createGain(); q.gain.value = v; return q; }, schleife = (b, wohin) => { const q = ctx.createBufferSource(); q.buffer = b; q.loop = true; q.connect(wohin); q.start(0, Math.random() * b.duration); return q; }, filter = (type, f, Q, wohin) => { const q = ctx.createBiquadFilter(); q.type = type; q.frequency.value = f; q.Q.value = Q; q.connect(wohin); return q; };
    this.ctx = ctx; this.laut = laut; this.aus = g(1); this.pan = ctx.createStereoPanner?.() || g(1); this.aus.connect(this.pan); this.pan.connect(ziel); this.motor = g(0); this.motor.connect(this.aus); this.tief = filter('lowpass', 900, .7, this.motor); const mitten = filter('peaking', 1150, .8, this.tief), topf = filter('peaking', 360, 1.1, mitten); mitten.gain.value = 9; topf.gain.value = 3; // Handylautsprecher geben unter 300 Hz kaum etwas wieder
    this.gLast = g(0); this.gSchub = g(1); this.gLast.connect(topf); this.gSchub.connect(topf); this.q = [schleife(bufs.last, this.gLast), schleife(bufs.schub, this.gSchub)];
    // Reifen: ein rauer Ton und Rauschen durch zwei schmale Filter
    this.reifen = g(0); this.reifen.connect(this.aus); this.f1 = filter('bandpass', 980, 7, this.reifen); this.f2 = filter('bandpass', 1900, 5, this.reifen); const laerm = schleife(bufs.rausch, this.f1); laerm.connect(this.f2); this.ton = ctx.createOscillator(); this.ton.type = 'sawtooth'; this.ton.frequency.value = 900; const wackel = g(130); laerm.connect(wackel); wackel.connect(this.ton.frequency); const tg = g(.17); this.ton.connect(tg); tg.connect(this.f1); this.ton.start(); this.q.push(laerm, this.ton);
    this.sk = 0; this.zit = 0;
    if (motor.id === 'turbo') { this.pfeif = ctx.createOscillator(); this.pfeif.type = 'sine'; this.pg = g(0); const pr = filter('bandpass', 3000, 9, this.pg); this.pfeif.connect(this.pg); laerm.connect(pr); this.pr = pr; this.pg.connect(this.aus); this.pfeif.start(); this.q.push(this.pfeif); }
  }
  /** motor.js hat schon gerechnet. rutsch 0..1, v: Tempo als Anteil des Höchsttempos, seite -1..1, nah 0..1 */
  takt(dt, { v, rutsch, seite = 0, nah = 1 }) {
    const t = this.ctx.currentTime, M = this.m, u = M.u, rate = M.hz / REF, set = (p, w, k = .02) => p.setTargetAtTime(w, t, k), E = this.E;
    this.sk += (klemme((rutsch - .22) / .6, 0, 1) - this.sk) * (1 - Math.exp(-dt / (rutsch > this.sk ? .05 : .09)));
    set(this.q[0].playbackRate, rate); set(this.q[1].playbackRate, rate); set(this.gLast.gain, M.gas); set(this.gSchub.gain, M.cut > 0 ? .25 : 1 - M.gas * .75); set(this.tief.frequency, E ? 5000 : 600 + u * 2100 + M.gas * 2300 + M.limit * 900); set(this.motor.gain, (E ? .03 + .09 * M.gas + .07 * u : .2 + .17 * M.gas + .16 * u) * (M.id === 'v8' ? 1.12 : 1) * this.laut * nah, M.cut > 0 ? .006 : .02);
    if (this.pfeif) { set(this.pfeif.frequency, 2200 + M.druck * 4600 + u * 900); set(this.pr.frequency, 2600 + M.druck * 3200); set(this.pg.gain, M.druck * M.druck * .035 * this.laut * nah); }
    this.zit += ((Math.random() - .5) * 2 - this.zit) * Math.min(1, dt * 14); const h = 800 + 260 * Math.min(1, v) + 170 * this.zit * this.sk; set(this.f1.frequency, h); set(this.f2.frequency, h * 1.93); set(this.ton.frequency, h * .98); set(this.reifen.gain, this.sk * this.sk * (v > .04 ? 1 : .55) * 1.5 * this.laut * nah); if (this.pan.pan) set(this.pan.pan, klemme(seite, -1, 1) * .7, .05);
  }
  ende() { const t = this.ctx.currentTime; this.aus.gain.setTargetAtTime(0, t, .05); for (const q of this.q) q.stop(t + .4); setTimeout(() => this.pan.disconnect(), 600); }
}

export class Klang {
  constructor() { this.an = store.get('ton', true) !== false; this.wecker = () => this.wecke(); for (const e of ['pointerup', 'keydown', 'touchend']) addEventListener(e, this.wecker, { capture: true, passive: true }); document.addEventListener('visibilitychange', () => { if (document.hidden) this.ctx?.suspend(); else if (this.ich) this.ctx?.resume(); }); }
  /** Nur aus einer Berührung oder Taste heraus erlaubt */
  wecke() {
    if (!this.an) return; const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!A) return;
    if (!this.ctx) { try { this.setze(new A({ latencyHint: 'interactive' })); } catch { this.an = false; return; } } if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume().catch(() => {});
  }
  setze(ctx) { this.ctx = ctx; const k = ctx.createDynamicsCompressor(); k.threshold.value = -14; k.ratio.value = 5; k.attack.value = .004; k.release.value = .16; this.haupt = ctx.createGain(); this.haupt.gain.value = .7; this.haupt.connect(k); k.connect(ctx.destination); this.bufs = { rausch: rauschen(ctx) }; this.stimmen = {}; }
  stimme(id) { return this.stimmen[id] ??= { last: motorschleife(this.ctx, 1, id), schub: motorschleife(this.ctx, 0, id) }; }
  schalte(an) { this.an = an; store.set('ton', an); if (an) this.wecke(); else { this.stopp(); this.ctx?.suspend(); } }
  start() { this.stopp(); this.laeuft = true; this.wecke(); this.alt = {}; }
  /** Motor zum Anhören: hochdrehen, Begrenzer, Gas weg */
  probe(id, kraft = 5) {
    clearInterval(this.probelauf); this.start(); const f = { car: { vx: 0, vz: 0, x: 0, z: 0, skidR: 0 }, motor: new Motor(id, kraft), params: { topSpeed: 60 }, phase: 'frei' }; let t = 0, vor = performance.now();
    this.probelauf = setInterval(() => { const n = performance.now(), dt = Math.min(.05, (n - vor) / 1000); vor = n; t += dt; if (!this.laeuft || this.ich && this.ich.m !== f.motor || t > 3.1) { clearInterval(this.probelauf); if (!this.ich || this.ich.m === f.motor) this.stopp(); return; } const gas = t > .15 && t < .5 || t > .85 && t < 2 ? 1 : 0; f.motor.takt(dt, { v: 0, gas }); this.takt(dt, f, { throttle: gas }); }, 16);
  }
  /** Pause: alles leise */
  ruhe(an) { if (this.haupt) this.haupt.gain.setTargetAtTime(an ? 0 : .7, this.ctx.currentTime, .04); }
  stopp() { this.laeuft = false; this.ich?.ende(); this.er?.ende(); this.ich = this.er = null; }

  // ---------- einzelne Töne ----------
  piep(f, lang = .12, laut = .2, art = 'triangle', ab = 0) { const c = this.ctx; if (!c) return; const t = c.currentTime + ab, o = c.createOscillator(), g = c.createGain(); o.type = art; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(laut, t + .006); g.gain.setValueAtTime(laut, t + lang * .55); g.gain.exponentialRampToValueAtTime(.0008, t + lang); o.connect(g); g.connect(this.haupt); o.start(t); o.stop(t + lang + .02); }
  zisch(von, bis, lang, laut, Q = 1, type = 'lowpass') { const c = this.ctx; if (!c) return; const t = c.currentTime, q = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); q.buffer = this.bufs.rausch; f.type = type; f.Q.value = Q; f.frequency.setValueAtTime(von, t); f.frequency.exponentialRampToValueAtTime(bis, t + lang); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(laut, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + lang); q.connect(f); f.connect(g); g.connect(this.haupt); q.start(t, Math.random()); q.stop(t + lang + .02); }
  /** Knall aus dem Auspuff */
  knall(w, nah = 1) { this.zisch(1500 + 2600 * w, 160, .045 + .05 * w, (.22 + .5 * w) * nah, 1.2); this.piep(150 - 50 * w, .05 + .04 * w, .26 * w * nah, 'square'); }
  stoss(w) { this.zisch(900 + 1800 * w, 90, .13 + .12 * w, .3 + .6 * w); this.piep(95, .1, .3 * w, 'sine'); }

  /** Einmal je Bild. fahrt: die laufende Fahrt, inp: Eingabe */
  takt(dt, fahrt, inp) {
    if (!this.an || !this.laeuft || !this.ctx || this.ctx.state !== 'running') return; const A = this.alt, k = fahrt.car; const v = Math.hypot(k.vx, k.vz), ph = fahrt.phase, weg = !!fahrt.fall; if (this.ich?.m !== fahrt.motor) { this.ich?.ende(); this.ich = new Wagen(this.ctx, this.haupt, this, fahrt.motor, 1); }
    this.ich.takt(dt, { v: v / fahrt.params.topSpeed, rutsch: k.air || weg ? 0 : k.skidR || 0 }); const toene = (M, nah) => { for (const w of M.knaller) this.knall(w, nah); if (M.zisch) this.zisch(5200, 1500, .16 + .12 * M.zisch, .3 * M.zisch * nah, 1.6, 'bandpass'); }; toene(fahrt.motor, 1);
    const g = fahrt.anderer; if (g?.motor && fahrt.duell && g.g.da) { if (this.er?.m !== g.motor) { this.er?.ende(); this.er = new Wagen(this.ctx, this.haupt, this, g.motor, .62); } const q = g.g.k, d = Math.hypot(q.x - k.x, q.z - k.z), s = fahrt.schild?.(), nah = 1 / (1 + (d / 45) ** 2); this.er.takt(dt, { v: Math.hypot(q.vx, q.vz) / g.params.topSpeed, rutsch: q.air || g.g.fall ? 0 : q.skidR || 0, seite: s ? s.x * 2 - 1 : 0, nah }); toene(g.motor, .6 * nah); } else if (this.er) { this.er.ende(); this.er = null; }
    const h = fahrt.aufprall || 0; if (h > .12 && !(A.h > .12)) this.stoss(Math.min(1, h)); A.h = h; if (weg && !A.f) this.zisch(1400, 200, .7, .25, 1, 'bandpass'); A.f = weg;
    if (ph === 'bereit') { const n = Math.ceil(fahrt.uhr); if (n !== A.n && n <= 3 && n > 0) this.piep(520, .14, .22); A.n = n; } if (ph === 'los' && A.p === 'bereit') this.piep(1040, .34, .26); if (ph === 'ziel' && A.p === 'los') [660, 880, 1320].forEach((f, i) => this.piep(f, .2, .2, 'triangle', i * .11)); A.p = ph;
    const tor = fahrt.lauf?.durch || 0; if (tor > (A.tor || 0) && ph === 'los') { this.piep(880, .09, .16); this.piep(1320, .14, .16, 'triangle', .06); } A.tor = tor; if ((fahrt.durch || 0) > (A.d || 0)) [660, 880, 1320].forEach((f, i) => this.piep(f, .18, .18, 'triangle', i * .09)); A.d = fahrt.durch || 0;
    const m = fahrt.punkte?.meldung; if (m && m !== A.m) { if (m.gut) { this.piep(780, .1, .17); this.piep(1170, .2, .17, 'triangle', .07); } else this.piep(196, .24, .2, 'sawtooth'); A.m = m; }
  }
}
