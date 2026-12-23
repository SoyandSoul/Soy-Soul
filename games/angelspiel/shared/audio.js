// Angelspiel – Klang: entspannte Musik, Umgebung (Wind, Vögel, Grillen, Regen, Wasser) und Effekte
// Alles wird live im Browser erzeugt (Web Audio), es werden keine Dateien geladen.

export const DEFAULT_SOUND = { music: true, musicVol: 0.45, amb: true, ambVol: 0.6, sfx: true, sfxVol: 0.75, vibrate: true };

const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
const rnd = (a, b) => a + Math.random() * (b - a);

export class GameAudio {
  constructor(settings) { this.s = { ...DEFAULT_SOUND, ...settings }; this.ctx = null; this.light = 'noon'; this.duck = 0; }

  /* Muss nach einer Nutzeraktion aufgerufen werden (Autoplay-Regeln der Browser) */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = 2.0;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3;
    this.master.connect(comp).connect(c.destination);
    this.musicBus = c.createGain(); this.ambBus = c.createGain(); this.sfxBus = c.createGain();
    this.musicBus.connect(this.master); this.ambBus.connect(this.master); this.sfxBus.connect(this.master);
    // Hall
    this.verb = c.createConvolver(); this.verb.buffer = this._impulse(2.8, 2.6);
    this.verbGain = c.createGain(); this.verbGain.gain.value = 0.5; this.verb.connect(this.verbGain).connect(this.master);
    // Echo für die Melodie
    this.delay = c.createDelay(1.5); this.delay.delayTime.value = 0.68; const fb = c.createGain(); fb.gain.value = 0.32;
    const dlp = c.createBiquadFilter(); dlp.type = 'lowpass'; dlp.frequency.value = 2200;
    this.delay.connect(dlp).connect(fb).connect(this.delay); this.delayOut = c.createGain(); this.delayOut.gain.value = 0.4;
    dlp.connect(this.delayOut).connect(this.musicBus);
    this.noise = this._noiseBuffer(3);
    this.applySettings(true);
    this._startAmbience(); this._startMusic();
    this.setLight(this.light);
  }
  _impulse(sec, decay) {
    const c = this.ctx, n = c.sampleRate * sec, b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay); }
    return b;
  }
  _noiseBuffer(sec) {
    const c = this.ctx, n = c.sampleRate * sec, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  _noiseSrc(loop = false) { const s = this.ctx.createBufferSource(); s.buffer = this.noise; s.loop = loop; return s; }

  /* ---------------- Einstellungen ---------------- */
  set(settings) { this.s = { ...this.s, ...settings }; this.applySettings(); }
  applySettings(now) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, k = now ? 0.01 : 0.4, s = this.s;
    this.musicBus.gain.setTargetAtTime(s.music ? s.musicVol * (1 - this.duck * 0.55) : 0, t, k);
    this.ambBus.gain.setTargetAtTime(s.amb ? s.ambVol : 0, t, k);
    this.sfxBus.gain.setTargetAtTime(s.sfx ? s.sfxVol : 0, t, k);
  }
  setDuck(d) { if (Math.abs(d - this.duck) < 0.01) return; this.duck = d; this.applySettings(); }

  /* ---------------- Umgebung ---------------- */
  _startAmbience() {
    const c = this.ctx;
    // Wind: gefiltertes Rauschen mit langsamen Böen
    const wn = this._noiseSrc(true), wf = c.createBiquadFilter(), wf2 = c.createBiquadFilter(), wg = c.createGain(), pan = c.createStereoPanner();
    wf.type = 'bandpass'; wf.frequency.value = 420; wf.Q.value = 0.6; wf2.type = 'lowpass'; wf2.frequency.value = 1400; wg.gain.value = 0;
    wn.connect(wf).connect(wf2).connect(wg).connect(pan).connect(this.ambBus); wn.start();
    this.wind = { f: wf, g: wg, pan, next: 0 };
    // Blätterrauschen bei Böen
    const ln = this._noiseSrc(true), lf = c.createBiquadFilter(), lg = c.createGain();
    lf.type = 'highpass'; lf.frequency.value = 2800; lg.gain.value = 0;
    ln.connect(lf).connect(lg).connect(this.ambBus); ln.start(c.currentTime + 0.7);
    this.leaves = { g: lg };
    // Regen
    const rn = this._noiseSrc(true), rf = c.createBiquadFilter(), rf2 = c.createBiquadFilter(), rg = c.createGain();
    rf.type = 'highpass'; rf.frequency.value = 900; rf2.type = 'lowpass'; rf2.frequency.value = 7000; rg.gain.value = 0;
    rn.connect(rf).connect(rf2).connect(rg).connect(this.ambBus); rn.start(c.currentTime + 1.3);
    this.rain = { g: rg };
    // Wasser plätschert leise
    const an = this._noiseSrc(true), af = c.createBiquadFilter(), ag = c.createGain();
    af.type = 'lowpass'; af.frequency.value = 380; ag.gain.value = 0.05;
    an.connect(af).connect(ag).connect(this.ambBus); an.start(c.currentTime + 2.1);
    this.water = { g: ag };
    this.nextBird = c.currentTime + 2; this.nextCricket = c.currentTime + 1; this.nextFrog = c.currentTime + 4;
  }
  setLight(key, weather) {
    this.light = key; if (weather) this.weather = weather; if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.windBase = { morning: 0.05, noon: 0.06, sunset: 0.05, night: 0.035, overcast: 0.11, rain: 0.13 }[key] ?? 0.06;
    if (this.weather === 'wind') this.windBase = 0.2; else if (this.weather === 'fog') this.windBase = 0.03;
    this.rain.g.gain.setTargetAtTime(key === 'rain' ? 0.22 : 0, t, 1.5);
    this.birdRate = { morning: 1, noon: 0.45, sunset: 0.55, night: 0, overcast: 0.3, rain: 0.05 }[key] ?? 0.4;
    this.cricketOn = key === 'night' || key === 'sunset';
    this.frogRate = key === 'night' ? 0.8 : key === 'sunset' ? 0.4 : key === 'rain' ? 0.3 : 0;
  }
  _ambUpdate() {
    const c = this.ctx, t = c.currentTime;
    if (t > this.wind.next) {
      const gust = Math.random() < 0.3, lvl = this.windBase * (gust ? rnd(1.6, 2.4) : rnd(0.6, 1.2)), dur = rnd(2.5, 6);
      this.wind.g.gain.setTargetAtTime(lvl, t, dur / 3); this.wind.f.frequency.setTargetAtTime(gust ? rnd(500, 800) : rnd(250, 480), t, dur / 3);
      this.wind.pan.pan.setTargetAtTime(rnd(-0.5, 0.5), t, dur / 2);
      this.leaves.g.gain.setTargetAtTime(gust && this.light !== 'night' ? lvl * 0.35 : lvl * 0.06, t, dur / 3);
      this.wind.next = t + dur;
    }
    if (this.birdRate > 0 && t > this.nextBird) { this._bird(t + 0.05); this.nextBird = t + rnd(1.2, 5.5) / this.birdRate; }
    if (this.cricketOn && t > this.nextCricket) { this._cricket(t + 0.02); this.nextCricket = t + rnd(0.5, 1.1); }
    if (this.frogRate > 0 && t > this.nextFrog) { this._frog(t + 0.02); this.nextFrog = t + rnd(3, 9) / this.frogRate; }
  }
  _bird(t) {
    const c = this.ctx, pan = c.createStereoPanner(), g = c.createGain(); pan.pan.value = rnd(-0.85, 0.85); g.gain.value = rnd(0.025, 0.06);
    g.connect(pan).connect(this.ambBus); const v = c.createGain(); v.gain.value = 0.25; g.connect(v).connect(this.verb);
    const kind = Math.random(), base = rnd(2300, 3600);
    const chirp = (at, f0, f1, d, amp = 1) => {
      const o = c.createOscillator(), e = c.createGain(); o.type = 'sine';
      o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(f1, at + d);
      e.gain.setValueAtTime(0, at); e.gain.linearRampToValueAtTime(amp, at + 0.01); e.gain.exponentialRampToValueAtTime(0.001, at + d);
      o.connect(e).connect(g); o.start(at); o.stop(at + d + 0.02);
    };
    if (kind < 0.4) { const n = 2 + (Math.random() * 4 | 0); for (let i = 0; i < n; i++) chirp(t + i * 0.11, base, base * rnd(1.2, 1.5), 0.07); }
    else if (kind < 0.7) { chirp(t, base * 0.8, base * 0.78, 0.18); chirp(t + 0.24, base * 1.05, base * 1.02, 0.22); }
    else { const n = 8 + (Math.random() * 8 | 0); for (let i = 0; i < n; i++) chirp(t + i * 0.045, base * 1.2, base * 0.95, 0.035, 0.7); }
  }
  _cricket(t) {
    const c = this.ctx, o = c.createOscillator(), e = c.createGain(), pan = c.createStereoPanner();
    o.type = 'sine'; o.frequency.value = rnd(4300, 4700); pan.pan.value = rnd(-0.7, 0.7);
    e.gain.value = 0; o.connect(e).connect(pan).connect(this.ambBus);
    for (let i = 0; i < 3; i++) { const a = t + i * 0.055; e.gain.setValueAtTime(0, a); e.gain.linearRampToValueAtTime(0.012, a + 0.012); e.gain.linearRampToValueAtTime(0, a + 0.035); }
    o.start(t); o.stop(t + 0.2);
  }
  _frog(t) {
    const c = this.ctx, o = c.createOscillator(), am = c.createOscillator(), amg = c.createGain(), e = c.createGain(), f = c.createBiquadFilter(), pan = c.createStereoPanner();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(rnd(110, 150), t); o.frequency.linearRampToValueAtTime(rnd(90, 120), t + 0.3);
    am.frequency.value = rnd(22, 30); amg.gain.value = 0.5; am.connect(amg).connect(e.gain);
    f.type = 'lowpass'; f.frequency.value = 700; pan.pan.value = rnd(-0.6, 0.6);
    e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(0.03, t + 0.04); e.gain.linearRampToValueAtTime(0, t + 0.32);
    o.connect(f).connect(e).connect(pan).connect(this.ambBus); o.start(t); am.start(t); o.stop(t + 0.35); am.stop(t + 0.35);
  }

  /* ---------------- Musik ---------------- */
  _startMusic() {
    this.beat = 60 / 64; this.mStep = 0; this.nextNote = this.ctx.currentTime + 1.5; this.mel = 2;
    // Fmaj9 – Em7 – Dm9 – Cmaj9 (sanft absteigend), dazu C-Dur-Pentatonik
    this.chords = [[41, [53, 57, 60, 64, 67]], [40, [52, 55, 59, 62, 67]], [38, [53, 57, 60, 62, 64]], [36, [52, 55, 59, 62, 64]]];
    this.penta = [60, 62, 64, 67, 69, 72, 74, 76, 79];
  }
  _musicUpdate() {
    const c = this.ctx, ahead = c.currentTime + 0.35;
    while (this.nextNote < ahead) {
      const t = this.nextNote, s = this.mStep, bar = Math.floor(s / 8), chordIdx = Math.floor(bar / 2) % 4, [root, notes] = this.chords[chordIdx];
      if (s % 16 === 0) { for (const n of notes) this._pad(t, mtof(n), this.beat * 8.2); this._bass(t, mtof(root), this.beat * 3.6); }
      if (s % 16 === 8) this._bass(t, mtof(root + 7), this.beat * 3.4);
      // Melodie: zufälliger, aber ruhiger Spaziergang auf der Pentatonik
      const p = s % 2 === 0 ? 0.3 : 0.12;
      if (Math.random() < p) {
        this.mel = Math.max(0, Math.min(this.penta.length - 1, this.mel + [-2, -1, -1, 0, 1, 1, 2][Math.random() * 7 | 0]));
        this._pluck(t, mtof(this.penta[this.mel]), rnd(0.05, 0.09));
        if (Math.random() < 0.15) this._pluck(t + this.beat / 4, mtof(this.penta[Math.max(0, this.mel - 2)]), 0.04);
      }
      this.nextNote += this.beat / 2; this.mStep++;
    }
  }
  _pad(t, f, dur) {
    const c = this.ctx, g = c.createGain(), lp = c.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 1100; lp.Q.value = 0.3;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.022, t + 1.8); g.gain.setValueAtTime(0.022, t + dur - 2); g.gain.linearRampToValueAtTime(0, t + dur);
    for (const [type, det] of [['triangle', -6], ['sine', 5]]) { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; o.connect(lp); o.start(t); o.stop(t + dur + 0.05); }
    lp.connect(g); g.connect(this.musicBus); const v = c.createGain(); v.gain.value = 0.6; g.connect(v).connect(this.verb);
  }
  _bass(t, f, dur) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.06, t + 0.08); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.musicBus); o.start(t); o.stop(t + dur + 0.05);
  }
  _pluck(t, f, amp, bus = this.musicBus, echo = true) {
    const c = this.ctx, o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
    o.type = 'triangle'; o.frequency.value = f; o2.type = 'sine'; o2.frequency.value = f * 2; o2.detune.value = 4;
    const g2 = c.createGain(); g2.gain.value = 0.25; o2.connect(g2).connect(lp); o.connect(lp);
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(3200, t); lp.frequency.exponentialRampToValueAtTime(700, t + 0.8);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0008, t + 1.6);
    lp.connect(g).connect(bus); if (echo) g.connect(this.delay); const v = c.createGain(); v.gain.value = 0.45; g.connect(v).connect(this.verb);
    o.start(t); o2.start(t); o.stop(t + 1.7); o2.stop(t + 1.7);
  }

  /* ---------------- Effekte ---------------- */
  _burst(t, { type = 'lowpass', f0 = 1500, f1 = null, q = 0.7, dur = 0.2, amp = 0.2, attack = 0.005, pan = 0 }) {
    const c = this.ctx, s = this._noiseSrc(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner();
    f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp, t + attack); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    p.pan.value = pan; s.connect(f).connect(g).connect(p).connect(this.sfxBus);
    s.start(t, Math.random() * 2, dur + 0.05);
  }
  _tone(t, { type = 'sine', f0, f1 = null, dur = 0.15, amp = 0.1, bus = this.sfxBus }) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type;
    o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp, t + 0.005); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(bus); o.start(t); o.stop(t + dur + 0.02);
  }
  get ok() { return this.ctx && this.ctx.state === 'running'; }
  step(surface) {
    if (!this.ok) return; const t = this.ctx.currentTime, pan = rnd(-0.1, 0.1);
    if (surface === 'wood') { this._tone(t, { f0: rnd(150, 190), f1: 90, dur: 0.09, amp: 0.09 }); this._burst(t, { f0: 900, dur: 0.05, amp: 0.05, pan }); }
    else if (surface === 'water') { this._burst(t, { f0: rnd(900, 1300), f1: 350, dur: 0.22, amp: 0.07, attack: 0.02, pan }); this._burst(t + 0.05, { type: 'bandpass', f0: rnd(1500, 2300), q: 1.2, dur: 0.12, amp: 0.03, pan }); }
    else if (surface === 'gravel') { for (let i = 0; i < 3; i++) this._burst(t + i * 0.012, { type: 'highpass', f0: rnd(2500, 4000), dur: 0.04, amp: 0.05, pan }); }
    else if (surface === 'sand') this._burst(t, { f0: 1100, dur: 0.07, amp: 0.05, pan });
    else this._burst(t, { type: 'bandpass', f0: rnd(1800, 2800), q: 0.9, dur: 0.06, amp: 0.045, pan });
  }
  cast(power) {
    if (!this.ok) return; const t = this.ctx.currentTime;
    this._burst(t, { type: 'bandpass', f0: 500, f1: 2400, q: 1.2, dur: 0.28, amp: 0.16, attack: 0.08 });
    for (let i = 0; i < 10 + power * 14; i++) this._burst(t + 0.15 + i * 0.022, { type: 'highpass', f0: 5000, dur: 0.012, amp: 0.035 * (1 - i / 26) });
  }
  splash(size = 1) {
    if (!this.ok) return; const t = this.ctx.currentTime;
    this._burst(t, { f0: 2200 * Math.min(1.4, size + 0.3), f1: 300, dur: 0.25 + size * 0.2, amp: 0.12 + size * 0.1, attack: 0.004 });
    this._tone(t, { f0: 700 / Math.max(0.5, size), f1: 220, dur: 0.09, amp: 0.05 * size });
  }
  nibble() { if (this.ok) this._tone(this.ctx.currentTime, { f0: 520, f1: 300, dur: 0.07, amp: 0.05 }); }
  bite() { if (!this.ok) return; const t = this.ctx.currentTime; this.splash(0.9); this._tone(t + 0.02, { f0: 380, f1: 150, dur: 0.18, amp: 0.1 }); }
  snap() {
    if (!this.ok) return; const t = this.ctx.currentTime;
    this._burst(t, { type: 'highpass', f0: 3000, dur: 0.05, amp: 0.25 });
    this._tone(t, { type: 'triangle', f0: 1400, f1: 260, dur: 0.35, amp: 0.1 });
    this._tone(t + 0.25, { type: 'sine', f0: 330, dur: 0.3, amp: 0.05 }); this._tone(t + 0.45, { type: 'sine', f0: 262, dur: 0.5, amp: 0.05 });
  }
  lost() { if (!this.ok) return; const t = this.ctx.currentTime; this._tone(t, { f0: 392, dur: 0.25, amp: 0.05 }); this._tone(t + 0.2, { f0: 330, dur: 0.4, amp: 0.05 }); }
  catchJingle(levelUp) {
    if (!this.ok) return; const t = this.ctx.currentTime;
    const notes = levelUp ? [60, 64, 67, 72, 76, 79, 84] : [67, 72, 76, 79];
    notes.forEach((n, i) => this._pluck(t + i * (levelUp ? 0.09 : 0.08), mtof(n), 0.1, this.sfxBus, false));
    this.splash(0.7);
  }
  // Fangmoment: Trommelwirbel, Zählton, Stempel, Fanfare (tier 0 Bronze, 1 Silber, 2 Gold)
  leap() { if (!this.ok) return; const t = this.ctx.currentTime; this.splash(1.6); for (let i = 0; i < 16; i++) this._burst(t + 0.12 + i * 0.05, { type: 'bandpass', f0: 240, q: 1.5, dur: 0.05, amp: 0.02 + i * 0.006 }); this._tone(t + 0.1, { type: 'triangle', f0: 260, f1: 780, dur: 0.8, amp: 0.035 }); }
  tick(k = 0) { if (this.ok) this._tone(this.ctx.currentTime, { type: 'square', f0: 700 + k * 700, f1: 680 + k * 700, dur: 0.025, amp: 0.018 }); }
  stamp() { if (!this.ok) return; const t = this.ctx.currentTime; this._tone(t, { f0: 180, f1: 60, dur: 0.16, amp: 0.2 }); this._burst(t, { f0: 1400, dur: 0.07, amp: 0.16 }); for (const [i, n] of [88, 95, 100].entries()) this._tone(t + 0.05 + i * 0.05, { type: 'triangle', f0: mtof(n), dur: 0.35, amp: 0.03 }); }
  fanfare(tier = 0) {
    if (!this.ok) return; const t = this.ctx.currentTime, seq = [[0, 67], [0.12, 67], [0.24, 67], [0.36, 72], [0.62, 71], [0.74, 72], [0.86, 76]]; if (tier > 0) seq.push([1.02, 79]); if (tier > 1) seq.push([1.18, 84]);
    for (const [d, n] of seq) { this._tone(t + d, { type: 'triangle', f0: mtof(n), dur: 0.26, amp: 0.075 }); this._tone(t + d, { type: 'square', f0: mtof(n - 12), dur: 0.2, amp: 0.014 }); this._pluck(t + d, mtof(n + 12), 0.05, this.sfxBus, false); }
    const e = t + (tier > 1 ? 1.4 : tier ? 1.22 : 1.04); for (const n of [60, 64, 67, 72]) this._tone(e - 0.18, { type: 'triangle', f0: mtof(n), dur: 0.9, amp: 0.04 });
  }
  click() { if (this.ok) this._tone(this.ctx.currentTime, { type: 'triangle', f0: 1200, f1: 900, dur: 0.04, amp: 0.04 }); }
  // laufend: Rolle kurbeln (Ratsche) und Bremse, wenn der Fisch Schnur nimmt
  reel(dt, reeling, drag) {
    if (!this.ok) return;
    this._rt = (this._rt || 0) - dt; this._dt = (this._dt || 0) - dt;
    const t = this.ctx.currentTime;
    if (reeling && this._rt <= 0) { this._rt = 1 / 15; this._burst(t, { type: 'bandpass', f0: 3800, q: 4, dur: 0.018, amp: 0.07 }); }
    if (drag > 0.3 && this._dt <= 0) { this._dt = 1 / (18 + drag * 22); this._burst(t, { type: 'bandpass', f0: 5200, q: 6, dur: 0.012, amp: 0.05 * drag }); }
  }

  update() { if (!this.ok) return; this._ambUpdate(); if (this.s.music) this._musicUpdate(); else this.nextNote = this.ctx.currentTime + 0.5; }
}
