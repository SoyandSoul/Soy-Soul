// Angelspiel – Klang: entspannte Musik, Umgebung (Wind, Vögel, Grillen, Regen, Wasser) und Effekte
// Alles wird live im Browser erzeugt (Web Audio), es werden keine Dateien geladen.

export const DEFAULT_SOUND = { music: true, musicVol: 0.45, amb: true, ambVol: 0.6, sfx: true, sfxVol: 0.75, vibrate: true };

const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
const rnd = (a, b) => a + Math.random() * (b - a);

const clampI = (v, m) => Math.max(0, Math.min(m, v));
/* Themen: chords [Bass, Akkord], per = Achtel je Akkord, scale = Töne der Melodie, night = [Grundton, einzelne Töne] */
const MUSIC = {
  waldteich: { bpm: 64, per: 16, even: 0.3, odd: 0.12, scale: [60, 62, 64, 67, 69, 72, 74, 76, 79], chords: [[41, [53, 57, 60, 64, 67]], [40, [52, 55, 59, 62, 67]], [38, [53, 57, 60, 62, 64]], [36, [52, 55, 59, 62, 64]]], night: [33, 69, 72, 75, 76, 81] },
  see: { bpm: 72, per: 12, even: 0.3, odd: 0.1, arp: [0, null, 2, null, 3, null, 1, null, 3, null, 2, null], scale: [62, 64, 67, 69, 71, 74, 76, 79, 81], chords: [[43, [55, 59, 62, 66]], [40, [52, 55, 59, 62]], [36, [55, 60, 64, 67]], [38, [54, 57, 62, 66]]], night: [31, 67, 70, 74, 75, 79] },
  fluss: { bpm: 88, per: 16, even: 0.26, odd: 0.16, arp: [0, 2, 1, 3, 0, 2, 1, 3, 0, 2, 1, 3, 0, 2, 4, 3], scale: [57, 60, 62, 64, 67, 69, 72, 74, 76], chords: [[45, [57, 60, 64, 67, 69]], [38, [57, 62, 66, 69, 74]], [43, [55, 59, 62, 67, 71]], [41, [53, 57, 60, 64, 69]]], night: [33, 64, 69, 70, 76, 77] },
  nebelmoor: { bpm: 54, per: 16, even: 0.24, odd: 0.05, lead: 'reed', cut: 700, scale: [57, 60, 62, 64, 65, 69, 72, 74, 76], chords: [[38, [53, 57, 62, 64]], [34, [53, 58, 62, 65]], [41, [53, 57, 60, 67]], [33, [52, 57, 60, 64]]], night: [33, 62, 65, 69, 70, 74] },
  nordsee: { bpm: 80, per: 12, even: 0.34, odd: 0.1, lead: 'reed', cut: 1000, arp: [0, null, 1, null, 2, null, 3, null, 2, null, 1, null], scale: [60, 62, 64, 65, 67, 69, 72, 74, 76], chords: [[41, [53, 57, 60, 65]], [38, [53, 57, 62, 65]], [46, [53, 58, 62, 65]], [36, [52, 55, 60, 64]]], night: [33, 65, 69, 72, 76, 77] },
  ostsee: { bpm: 70, per: 16, even: 0.3, odd: 0.12, cut: 1350, arp: [0, null, 2, 1, null, 3, null, 2, 0, null, 2, 1, null, 4, null, 3], scale: [62, 64, 66, 69, 71, 74, 76, 78, 81], chords: [[38, [57, 62, 64, 66, 69]], [47, [59, 62, 66, 69, 71]], [43, [55, 59, 62, 66, 69]], [45, [57, 61, 64, 69, 71]]], night: [33, 62, 66, 69, 73, 76] },
  aquarium: { bpm: 60, per: 16, even: 0.24, odd: 0.05, lead: 'bell', cut: 900, arp: [0, null, null, 2, null, null, 1, null, 3, null, null, 2, null, null, 1, null], scale: [65, 67, 69, 72, 74, 77, 79, 81, 84], chords: [[41, [53, 57, 60, 64, 67]], [38, [53, 57, 60, 62, 65]], [46, [53, 58, 62, 65, 69]], [36, [52, 55, 58, 62, 65]]], night: [33, 65, 69, 72, 76, 81] },
  feier: { bpm: 104, per: 16, even: 0.6, odd: 0.3, arp: [0, 2, 1, 3, 2, 3, 1, 2, 0, 2, 1, 3, 2, 3, 4, 3], scale: [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84], chords: [[36, [55, 60, 64, 67, 72]], [43, [55, 59, 62, 67, 71]], [45, [57, 60, 64, 69, 72]], [41, [53, 57, 60, 65, 69]]], night: [33, 65, 69, 72, 76, 81] },
  bergsee: { bpm: 58, per: 16, even: 0.27, odd: 0.07, lead: 'bell', cut: 1500, scale: [64, 69, 71, 73, 75, 76, 80, 81, 83], chords: [[45, [57, 64, 69, 71]], [47, [59, 63, 66, 71]], [42, [57, 61, 64, 68]], [40, [56, 59, 64, 71]]], night: [33, 64, 69, 75, 76, 81] }
};

/* Wasser je Karte: lap = Wellen am Ufer, drop = Glucksen, stream = Rauschen fließenden Wassers, low = tiefer, duck = Enten */
const WATERS = {
  aquarium: { lap: 0.12, lapRate: 0.5, drop: 1, dropRate: 1.4, low: 0.8, dry: true }, feier: { lap: 0, lapRate: 0.2, drop: 0.5, dropRate: 0.6, dry: true },
  waldteich: { lap: 0.7, lapRate: 0.8, drop: 1, dropRate: 1, duck: true }, see: { lap: 1, lapRate: 1.2, drop: 0.8, dropRate: 0.8, duck: true },
  fluss: { lap: 0.8, lapRate: 1.3, drop: 0.9, dropRate: 4.5, stream: 0.028, duck: true },
  nebelmoor: { lap: 0.4, lapRate: 0.5, drop: 1.3, dropRate: 1.5, low: 0.55 }, nordsee: { lap: 0.9, lapRate: 0.8, drop: 0.5, dropRate: 0.5 }, ostsee: { lap: 1, lapRate: 1.1, drop: 0.6, dropRate: 0.6 }, bergsee: { lap: 0.9, lapRate: 1, drop: 0.8, dropRate: 0.9 }
};

export class GameAudio {
  constructor(settings) { this.s = { ...DEFAULT_SOUND, ...settings }; this.ctx = null; this.light = 'noon'; this.duck = 0; this.place = 'waldteich'; this.fear = 0; }

  /* Muss nach einer Nutzeraktion aufgerufen werden (Autoplay-Regeln der Browser) */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = 2.0;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3;
    this.master.connect(comp).connect(c.destination);
    this.musicBus = c.createGain(); this.ambBus = c.createGain(); this.ambVerb = c.createGain(); this.sfxBus = c.createGain();
    this.musicBus.connect(this.master); this.ambBus.connect(this.master); this.sfxBus.connect(this.master);
    // Hall
    this.verb = c.createConvolver(); this.verb.buffer = this._impulse(2.8, 2.6);
    this.verbGain = c.createGain(); this.verbGain.gain.value = 0.5; this.verb.connect(this.verbGain).connect(this.master); this.ambVerb.connect(this.verb);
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
    this.ambBus.gain.setTargetAtTime(s.amb ? s.ambVol : 0, t, k); this.ambVerb.gain.setTargetAtTime(s.amb ? s.ambVol : 0, t, k);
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
    lf.type = 'highpass'; lf.frequency.value = 2800; lg.gain.value = 0; const lf2 = c.createBiquadFilter(); lf2.type = 'lowpass'; lf2.frequency.value = 6000;
    ln.connect(lf).connect(lf2).connect(lg).connect(this.ambBus); ln.start(c.currentTime + 0.7);
    this.leaves = { g: lg };
    // Regen
    const rn = this._noiseSrc(true), rf = c.createBiquadFilter(), rf2 = c.createBiquadFilter(), rg = c.createGain();
    rf.type = 'highpass'; rf.frequency.value = 900; rf2.type = 'lowpass'; rf2.frequency.value = 7000; rg.gain.value = 0;
    rn.connect(rf).connect(rf2).connect(rg).connect(this.ambBus); rn.start(c.currentTime + 1.3);
    this.rain = { g: rg };
    // Wasser plätschert leise
    const an = this._noiseSrc(true), af = c.createBiquadFilter(), ag = c.createGain();
    af.type = 'bandpass'; af.frequency.value = 620; af.Q.value = 0.8; ag.gain.value = 0;
    an.connect(af).connect(ag).connect(this.ambBus); an.start(c.currentTime + 2.1);
    this.water = { g: ag };
    // Brandung am Meer, Wasserfall am Bergsee
    const sn = this._noiseSrc(true), sf = c.createBiquadFilter(), sg = c.createGain(); sf.type = 'lowpass'; sf.frequency.value = 600; sg.gain.value = 0; sn.connect(sf).connect(sg).connect(this.ambBus); sn.start(c.currentTime + 0.4); this.sea = { g: sg, f: sf, next: 0 };
    // Bach: helles Rauschen, das beim Näherkommen lauter wird
    const bn = this._noiseSrc(true), bf = c.createBiquadFilter(), bg = c.createGain(); bf.type = 'bandpass'; bf.frequency.value = 1150; bf.Q.value = 0.55; bg.gain.value = 0; bn.connect(bf).connect(bg).connect(this.ambBus); bn.start(c.currentTime + 1.7); this.brook = { g: bg };
    this.nextLap = c.currentTime + 1; this.nextDrop = c.currentTime + 3; this.nextJump = c.currentTime + 8; this.nextDuck = c.currentTime + 12; this.nextGull = c.currentTime + 5; this.nextBird = c.currentTime + 2; this.nextCricket = c.currentTime + 1;
  }
  /* Karte wechseln: eigene Musik und eigene Geräusche */
  setPlace(id) { this.place = MUSIC[id] ? id : 'waldteich'; this.mStep = 0; if (this.ctx) this.setLight(this.light); }
  setFear(k) { this.fear = k; }
  setLight(key, weather) {
    this.light = key; if (weather) this.weather = weather; if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.windBase = { morning: 0.014, noon: 0.016, sunset: 0.014, night: 0.012, overcast: 0.024, rain: 0.026 }[key] ?? 0.016; // Wind bleibt im Hintergrund
    if (this.weather === 'wind') this.windBase = 0.045; else if (this.weather === 'storm') this.windBase = 0.1; else if (this.weather === 'thunder') this.windBase = 0.04; else if (this.weather === 'fog') this.windBase = 0.008;
    this.rain.g.gain.setTargetAtTime(key === 'rain' ? (this.weather === 'thunder' ? 0.13 : 0.085) : 0, t, 1.5);
    this.birdRate = { morning: 1, noon: 0.45, sunset: 0.55, night: 0, overcast: 0.3, rain: 0.05 }[key] ?? 0.4;
    if (this.place === 'nordsee') this.birdRate *= 0.12; if (this.place === 'ostsee') this.birdRate *= 0.6; if (this.place === 'nebelmoor') this.birdRate *= 0.3; if (this.place === 'bergsee') this.birdRate *= 0.45;
    this.sea.g.gain.setTargetAtTime(this.place === 'bergsee' ? 0.035 : 0, t, 1);
    this.cricketOn = (key === 'night' || key === 'sunset') && !['nordsee', 'ostsee', 'bergsee'].includes(this.place);
    if (WATERS[this.place]?.dry) { this.windBase = 0.0012; this.birdRate = 0; this.cricketOn = false; this.rain.g.gain.setTargetAtTime(0, t, 0.5); } // im Aquarium
  }
  _ambUpdate() {
    const c = this.ctx, t = c.currentTime;
    if (t > this.wind.next) {
      const gust = Math.random() < 0.3, lvl = this.windBase * (gust ? rnd(1.4, 1.9) : rnd(0.5, 1.1)), dur = rnd(2.5, 6);
      this.wind.g.gain.setTargetAtTime(lvl, t, dur / 3); this.wind.f.frequency.setTargetAtTime(gust ? rnd(500, 800) : rnd(250, 480), t, dur / 3);
      this.wind.pan.pan.setTargetAtTime(rnd(-0.5, 0.5), t, dur / 2);
      this.leaves.g.gain.setTargetAtTime(gust && this.light !== 'night' ? lvl * 0.16 : lvl * 0.03, t, dur / 3);
      this.wind.next = t + dur;
    }
    this._waterUpdate(t);
    if (this.birdRate > 0 && t > this.nextBird) { this._bird(t + 0.05); this.nextBird = t + rnd(1.2, 5.5) / this.birdRate; }
    if (this.cricketOn && t > this.nextCricket) { this._cricket(t + 0.02); this.nextCricket = t + rnd(0.5, 1.1); }
    if (this.place === 'nordsee' || this.place === 'ostsee') { const calm = this.place === 'ostsee' ? 0.6 : 1; // die Ostsee ist ruhiger
      if (t > this.sea.next) { const wild = this.weather === 'storm' ? 2.3 : this.weather === 'wind' || this.weather === 'thunder' ? 1.4 : 1, up = rnd(1.6, 2.6), down = rnd(3, 4.6) / Math.sqrt(wild), a = rnd(0.09, 0.17) * calm * wild, G = this.sea.g.gain, F = this.sea.f.frequency; G.setTargetAtTime(a, t, up / 2.4); F.setTargetAtTime(rnd(900, 1500), t, up / 2.4); G.setTargetAtTime(0.03, t + up, down / 2.6); F.setTargetAtTime(380, t + up, down / 2.2); this.sea.next = t + up + down * 0.8; }
      if (this.birdRate > 0 && t > this.nextGull) { this._gull(t + 0.05); this.nextGull = t + rnd(6, 17) / calm; }
    }
  }
  /* Wasser: near 0 (weit weg) bis 1 (am Ufer), frozen = Eis. Je Gewässer eigene Mischung */
  setBrook(k) { if (this.ctx && Math.abs(k - (this.brookK || 0)) > 0.01) { this.brookK = k; this.brook.g.gain.setTargetAtTime(k * k * 0.075, this.ctx.currentTime, 0.5); } }
  jump(k) { if (this.ctx && this.s.amb && k > 0.05) this._jump(this.ctx.currentTime + 0.02, k * 0.7); }
  /* Bootsmotor: k 0 = aus, 0,25 = Leerlauf, 1 = Vollgas; deep = Diesel */
  motor(k, deep = false) {
    if (!this.ctx || (!k && !this.eng)) return; const c = this.ctx, t = c.currentTime;
    if (!this.eng) { const g = c.createGain(), lp = c.createBiquadFilter(), a = c.createOscillator(), b = c.createOscillator(), l = c.createOscillator(), lg = c.createGain(), tr = c.createGain(); g.gain.value = 0; lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 0.6; a.type = 'sawtooth'; b.type = 'square'; l.type = 'sine'; lg.gain.value = 0.35; tr.gain.value = 0.65; l.connect(lg).connect(tr.gain); const bg = c.createGain(); bg.gain.value = 0.35; a.connect(tr); b.connect(bg).connect(tr); tr.connect(lp).connect(g).connect(this.sfxBus); for (const o of [a, b, l]) o.start(); this.eng = { g, lp, a, b, l }; }
    const E = this.eng, f = deep ? 34 + 30 * k : 52 + 62 * k; E.a.frequency.setTargetAtTime(f, t, 0.18); E.b.frequency.setTargetAtTime(f * 0.503, t, 0.18); E.l.frequency.setTargetAtTime(f / (deep ? 4 : 5), t, 0.2); E.lp.frequency.setTargetAtTime((deep ? 200 : 300) + 420 * k, t, 0.2); E.g.gain.setTargetAtTime(k ? (deep ? 0.06 : 0.042) * (0.45 + 0.55 * k) : 0, t, k ? 0.12 : 0.2);
  }
  /* Winde auf dem Kutter: Klacken der Sperrklinke und ein tiefes Brummen */
  winch() { if (!this.ok) return; const t = this.ctx.currentTime; for (let i = 0; i < 4; i++) this._burst(t + i * 0.13, { type: 'bandpass', f0: 620 + (i % 2) * 160, q: 3.2, dur: 0.05, amp: 0.05 }); this._tone(t, { type: 'sawtooth', f0: 62, f1: 58, dur: 0.55, amp: 0.018 }); }
  /* Donner: near 0 (fern, nur Grollen) bis 1 (nah, mit Krachen) */
  thunder(near = 0.5) {
    if (!this.ctx || !this.s.amb) return; const c = this.ctx, t = c.currentTime + 0.02, pan = rnd(-0.5, 0.5);
    if (near > 0.55) this._burst(t, { type: 'bandpass', f0: 1500, f1: 260, q: 0.5, dur: 0.5, amp: 0.13 * near, attack: 0.01, pan, bus: this.ambBus });
    const n = this._noiseSrc(true), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(), D = rnd(3.2, 5); f.type = 'lowpass'; f.frequency.setValueAtTime(190 + near * 220, t); f.frequency.exponentialRampToValueAtTime(70, t + D); p.pan.value = pan; g.gain.setValueAtTime(0.0001, t);
    let a = t; const amp = 0.2 + near * 0.35; for (let i = 0; i < 6; i++) { g.gain.linearRampToValueAtTime(amp * rnd(0.45, 1) * (1 - i / 7), a + rnd(0.08, 0.25)); a += D / 6; } g.gain.linearRampToValueAtTime(0.0001, t + D); n.connect(f).connect(g).connect(p).connect(this.ambBus); n.start(t); n.stop(t + D + 0.1);
  }
  setWater(near, frozen) { this.near = frozen ? 0 : near; }
  _waterUpdate(t) {
    const W = WATERS[this.place] || WATERS.waldteich, n = this.near ?? 0.6, night = this.light === 'night'; this.water.g.gain.setTargetAtTime((W.stream || 0) * (0.25 + 0.75 * n), t, 0.8); if (n < 0.04) return;
    if (t > this.nextLap) { this._lap(t + 0.03, n * W.lap); this.nextLap = t + rnd(1.6, 4.2) / W.lapRate; }
    if (t > this.nextDrop) { this._bubbles(t + 0.03, n * W.drop, W.low); this.nextDrop = t + rnd(1.2, 5) / W.dropRate; }
    if (!W.dry && t > this.nextJump) { this._jump(t + 0.03, 0.35 + 0.65 * n); this.nextJump = t + rnd(9, 26); }
    if (W.duck && !night && t > this.nextDuck) { this._duck(t + 0.03); this.nextDuck = t + rnd(16, 45); }
  }
  /* Kleine Welle schwappt ans Ufer */
  _lap(t, k) { const pan = rnd(-0.6, 0.6), m = 1 + (Math.random() * 2.4 | 0); for (let i = 0; i < m; i++) { const a = t + i * rnd(0.28, 0.5), f = rnd(420, 760); this._burst(a, { type: 'bandpass', f0: f, f1: f * rnd(0.5, 0.75), q: 1.1, dur: rnd(0.35, 0.7), amp: rnd(0.05, 0.085) * k, attack: 0.12, pan, bus: this.ambBus }); if (Math.random() < 0.6) this._drop(a + rnd(0.1, 0.3), rnd(380, 720), 0.016 * k, pan); } }
  /* Tropfen und Glucksen: kurzer Ton, der nach oben springt */
  _drop(t, f, amp, pan = 0) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner(), v = c.createGain(), d = rnd(0.05, 0.11); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * rnd(1.5, 2.1), t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0004, t + d + 0.05); p.pan.value = pan; v.gain.value = 0.5; o.connect(g).connect(p).connect(this.ambBus); g.connect(v).connect(this.ambVerb); o.start(t); o.stop(t + d + 0.07); }
  _bubbles(t, k, low = 1) { const pan = rnd(-0.8, 0.8), n = 1 + (Math.random() * 4 | 0), f = rnd(420, 900) * low; let a = t; for (let i = 0; i < n; i++) { this._drop(a, f * rnd(0.8, 1.3), rnd(0.018, 0.04) * k, pan); a += rnd(0.05, 0.17); } }
  /* Irgendwo springt ein Fisch */
  _jump(t, k) { const pan = rnd(-0.9, 0.9); this._burst(t, { f0: rnd(1100, 1700), f1: 320, dur: 0.24, amp: 0.05 * k, attack: 0.006, pan, bus: this.ambBus }); this._drop(t + 0.02, rnd(240, 330), 0.05 * k, pan); this._burst(t + rnd(0.32, 0.45), { f0: 1500, f1: 420, dur: 0.38, amp: 0.035 * k, attack: 0.01, pan, bus: this.ambBus }); for (let i = 0; i < 3; i++) this._drop(t + 0.5 + i * rnd(0.08, 0.16), rnd(600, 1100), 0.012 * k, pan); }
  _duck(t) { const pan = rnd(-0.85, 0.85), n = 2 + (Math.random() * 4 | 0), b = rnd(250, 300); for (let i = 0; i < n; i++) this._cry(t + i * rnd(0.2, 0.26), b * (1.25 - i * 0.04), b * 0.85, 0.15, 0.03 * (1 - i * 0.12), pan, 'sawtooth', 1500); }
  _bird(t) {
    const c = this.ctx, pan = c.createStereoPanner(), g = c.createGain(); pan.pan.value = rnd(-0.85, 0.85); g.gain.value = rnd(0.018, 0.045);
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
  _gull(t) { const pan = rnd(-0.8, 0.8), n = 2 + (Math.random() * 4 | 0), b = rnd(900, 1150); for (let i = 0; i < n; i++) this._cry(t + i * 0.36, b * rnd(1.25, 1.4), b * 0.8, 0.28, 0.022, pan, 'sawtooth', 2600); }
  _cry(t, f0, f1, dur, amp, pan = 0, type = 'sine', cut = 1800, bus = this.ambBus) { // Tierlaute mit Hall
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(), p = c.createStereoPanner(), v = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0 * 0.85, t); o.frequency.linearRampToValueAtTime(f0, t + dur * 0.25); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    f.type = 'lowpass'; f.frequency.value = cut; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp, t + dur * 0.2); g.gain.linearRampToValueAtTime(0, t + dur); p.pan.value = pan; v.gain.value = 0.7; o.connect(f).connect(g).connect(p).connect(bus); g.connect(v).connect(this.verb); o.start(t); o.stop(t + dur + 0.05);
  }
  /* Nachtgeräusche: pan -1 links bis 1 rechts */
  rustle(pan = 0, size = 0.7) { if (!this.ok || !this.s.amb) return; const t = this.ctx.currentTime, n = 4 + (Math.random() * 5 | 0); for (let i = 0; i < n; i++) this._burst(t + i * rnd(0.07, 0.15), { type: 'bandpass', f0: rnd(1700, 3600), f1: rnd(1100, 2000), q: 0.8, dur: rnd(0.09, 0.2), amp: 0.045 * size * rnd(0.5, 1.2), attack: 0.03, pan }); }
  twig(pan = 0) { if (!this.ok || !this.s.amb) return; const t = this.ctx.currentTime; for (const d of [0, 0.05]) this._burst(t + d, { type: 'bandpass', f0: rnd(1200, 2200), q: 3, dur: 0.05, amp: 0.13, attack: 0.001, pan }); }
  owl(pan = 0) { if (!this.ok || !this.s.amb) return; const t = this.ctx.currentTime + 0.05, f = rnd(330, 390); this._cry(t, f, f * 0.92, 0.42, 0.035, pan); this._cry(t + 0.75, f, f * 0.94, 0.2, 0.03, pan); this._cry(t + 1.05, f * 1.02, f * 0.86, 0.75, 0.04, pan); }
  growl(pan = 0) { if (!this.ok || !this.s.amb) return; const t = this.ctx.currentTime + 0.02; this._cry(t, rnd(62, 78), 44, 1.5, 0.09, pan, 'sawtooth', 260); this._burst(t, { f0: 300, f1: 140, dur: 1.3, amp: 0.06, attack: 0.3, pan }); }
  heart(k = 0.5) { if (!this.ok) return; const t = this.ctx.currentTime; for (const [d, a] of [[0, 1], [0.17, 0.7]]) this._tone(t + d, { f0: 74, f1: 38, dur: 0.17, amp: (0.12 + k * 0.16) * a }); }
  coin() { if (!this.ok) return; const t = this.ctx.currentTime; this._tone(t, { type: 'square', f0: 988, dur: 0.07, amp: 0.03 }); this._tone(t + 0.07, { type: 'square', f0: 1319, dur: 0.22, amp: 0.03 }); }
  coinUp(i = 0) { if (this.ok) this._tone(this.ctx.currentTime, { type: 'square', f0: mtof(84 + [0, 2, 4, 5, 7, 9, 11, 12, 14, 16][i % 10]), dur: 0.06, amp: 0.016 }); }
  star(n = 1) { if (!this.ok) return; const t = this.ctx.currentTime; for (let i = 0; i < n; i++) [79, 84, 91].forEach((m, j) => this._tone(t + i * 0.22 + j * 0.06, { type: 'triangle', f0: mtof(m + i * 2), dur: 0.4, amp: 0.05 })); }
  _cricket(t) {
    const c = this.ctx, o = c.createOscillator(), e = c.createGain(), pan = c.createStereoPanner();
    o.type = 'sine'; o.frequency.value = rnd(4300, 4700); pan.pan.value = rnd(-0.7, 0.7);
    e.gain.value = 0; o.connect(e).connect(pan).connect(this.ambBus);
    for (let i = 0; i < 3; i++) { const a = t + i * 0.055; e.gain.setValueAtTime(0, a); e.gain.linearRampToValueAtTime(0.008, a + 0.012); e.gain.linearRampToValueAtTime(0, a + 0.035); }
    o.start(t); o.stop(t + 0.2);
  }

  /* ---------------- Musik ---------------- */
  _startMusic() { this.mStep = 0; this.nextNote = this.ctx.currentTime + 1.5; this.mel = 3; }
  /* Jede Karte hat eigene Akkorde, Tonleiter, Tempo und Klang. Am Abend wird es langsamer und dunkler, nachts bleibt fast nur ein tiefer Ton. */
  _musicUpdate() {
    const c = this.ctx, ahead = c.currentTime + 0.35;
    while (this.nextNote < ahead) {
      const M = MUSIC[this.place] || MUSIC.waldteich, eve = this.light === 'sunset', night = this.light === 'night' || (this.light === 'rain' && this.fear > 0.05), t = this.nextNote, s = this.mStep;
      if (night) this._nightStep(t, s, M);
      else {
        const beat = 60 / (M.bpm * (eve ? 0.84 : 1)), per = M.per, bar = Math.floor(s / per), n = bar % M.chords.length, [root, notes] = M.chords[n], q = s % per, tr = eve ? -2 : 0, soft = eve ? 0.8 : 1;
        if (q === 0) { for (const x of notes) this._pad(t, mtof(x + tr), beat * per / 2 * 1.04, eve ? 800 : M.cut || 1100); this._bass(t, mtof(root + tr), beat * per / 4.4); }
        if (q === per / 2) this._bass(t, mtof(root + 7 + tr), beat * per / 4.6);
        if (M.arp && M.arp[q] != null && Math.random() < (eve ? 0.45 : 0.85)) this._pluck(t, mtof(notes[M.arp[q] % notes.length] + 12 + tr), 0.032 * soft, this.musicBus, false);
        if (Math.random() < (q % 2 ? M.odd : M.even) * (eve ? 0.7 : 1)) { this.mel = clampI(this.mel + [-2, -1, -1, 0, 1, 1, 2][Math.random() * 7 | 0], M.scale.length - 1); const f = mtof(M.scale[this.mel] + tr), a = rnd(0.05, 0.09) * soft; M.lead === 'reed' ? this._reed(t, f, beat * rnd(0.7, 1.3), a * 0.42) : M.lead === 'bell' ? this._bell(t, f, a * 0.62) : this._pluck(t, f, a); if (Math.random() < 0.15) this._pluck(t + beat / 4, mtof(M.scale[Math.max(0, this.mel - 2)] + tr), 0.035); }
        this.nextNote += beat / 2;
      }
      this.mStep++;
    }
  }
  _nightStep(t, s, M) {
    const beat = 1.25, fear = this.fear, r = M.night[0], q = s % 16;
    if (q === 0) { this._drone(t, mtof(r), beat * 8.6, 0.022 + fear * 0.05); this._pad(t, mtof(r + 12), beat * 8.2, 520); this._pad(t, mtof(r + [15, 13, 15, 18][(s / 16 | 0) % 4]), beat * 8.2, 480 + fear * 300); if (fear > 0.45) this._pad(t + beat, mtof(r + 25), beat * 6, 700); }
    if (Math.random() < 0.13 + fear * 0.05) this._bell(t, mtof(M.night[1 + (Math.random() * (M.night.length - 1) | 0)]), rnd(0.012, 0.028));
    if (fear > 0.55 && q % 8 === 6 && Math.random() < 0.5) this._drone(t, mtof(r + 6), beat * 2.5, 0.05 * fear);
    this.nextNote += beat / 2;
  }
  /* Tiefer Ton der Nachtmusik: weich und leise, erst mit der Angst kräftiger */
  _drone(t, f, dur, amp) { const c = this.ctx, g = c.createGain(), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(130, t); lp.frequency.linearRampToValueAtTime(260 + this.fear * 260, t + dur / 2); lp.frequency.linearRampToValueAtTime(120, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp, t + dur * 0.3); g.gain.linearRampToValueAtTime(0, t + dur); for (const d of [-4, 3]) { const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = f; o.detune.value = d; o.connect(lp); o.start(t); o.stop(t + dur + 0.05); } lp.connect(g).connect(this.musicBus); }
  _reed(t, f, dur, amp) { const c = this.ctx, g = c.createGain(), lp = c.createBiquadFilter(), v = c.createGain(); lp.type = 'lowpass'; lp.frequency.value = 1500; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp, t + 0.07); g.gain.setValueAtTime(amp, t + dur * 0.7); g.gain.linearRampToValueAtTime(0, t + dur); for (const d of [-7, 7]) { const o = c.createOscillator(); o.type = 'square'; o.frequency.value = f; o.detune.value = d; o.connect(lp); o.start(t); o.stop(t + dur + 0.05); } lp.connect(g).connect(this.musicBus); v.gain.value = 0.5; g.connect(v).connect(this.verb); }
  _bell(t, f, amp) { const c = this.ctx, g = c.createGain(), v = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0005, t + 3); for (const [k, a] of [[1, 1], [2.76, 0.28], [5.4, 0.1]]) { const o = c.createOscillator(), e = c.createGain(); o.frequency.value = f * k; e.gain.value = a; o.connect(e).connect(g); o.start(t); o.stop(t + 3.1); } g.connect(this.musicBus); g.connect(this.delay); v.gain.value = 0.7; g.connect(v).connect(this.verb); }
  _pad(t, f, dur, cut = 1100) {
    const c = this.ctx, g = c.createGain(), lp = c.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = cut; lp.Q.value = 0.3;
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
  _burst(t, { type = 'lowpass', f0 = 1500, f1 = null, q = 0.7, dur = 0.2, amp = 0.2, attack = 0.005, pan = 0, bus = this.sfxBus }) {
    const c = this.ctx, s = this._noiseSrc(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner();
    f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp, t + attack); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    p.pan.value = pan; s.connect(f).connect(g).connect(p).connect(bus);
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
  /* Seltene Variante: leises Glitzern, wenn sie auftaucht, und eine eigene Melodie beim Fang. Trophäe: kurzer Tusch */
  shimmer() { if (!this.ok) return; const t = this.ctx.currentTime; [91, 95, 98, 103].forEach((m, i) => this._tone(t + i * 0.085, { type: 'sine', f0: mtof(m), dur: 0.5, amp: 0.028 })); }
  rare() { if (!this.ok) return; const t = this.ctx.currentTime; [67, 71, 74, 78, 81, 86, 90, 93].forEach((m, i) => { this._tone(t + i * 0.1, { type: 'triangle', f0: mtof(m), dur: 0.55, amp: 0.055 }); this._pluck(t + i * 0.1, mtof(m + 12), 0.05, this.sfxBus, false); }); for (const m of [62, 66, 69, 74, 78]) this._tone(t + 0.95, { type: 'triangle', f0: mtof(m), dur: 1.4, amp: 0.04 }); }
  /* Weicher Bläserton, Glockenspiel und Pauke für die Fangmelodien */
  _horn(t, m, dur, amp, cut = 1700) { const c = this.ctx, g = c.createGain(), lp = c.createBiquadFilter(), v = c.createGain(); lp.type = 'lowpass'; lp.Q.value = 0.8; lp.frequency.setValueAtTime(300, t); lp.frequency.linearRampToValueAtTime(cut, t + 0.06); lp.frequency.linearRampToValueAtTime(cut * 0.55, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp, t + 0.035); g.gain.setValueAtTime(amp * 0.85, t + Math.max(0.05, dur * 0.7)); g.gain.linearRampToValueAtTime(0, t + dur); for (const d of [-7, 0, 6]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = d; o.connect(lp); o.start(t); o.stop(t + dur + 0.03); } lp.connect(g).connect(this.sfxBus); v.gain.value = 0.35; g.connect(v).connect(this.verb); }
  _glock(t, m, amp, dur = 1.1) { for (const [k, a, d] of [[1, 1, 1], [3.01, 0.22, 0.35], [6.2, 0.08, 0.15]]) this._tone(t, { type: 'sine', f0: mtof(m) * k, dur: dur * d, amp: amp * a }); }
  _pauke(t, m, amp) { this._tone(t, { type: 'sine', f0: mtof(m) * 1.25, f1: mtof(m), dur: 0.5, amp }); this._burst(t, { f0: 500, f1: 120, dur: 0.12, amp: amp * 0.7 }); }
  /* Neue Art: Entdeckung, Harfe und Glockenspiel */
  newSpecies() {
    if (!this.ok) return; const t = this.ctx.currentTime;
    [62, 66, 69, 74, 78, 81].forEach((m, i) => this._pluck(t + i * 0.065, mtof(m), 0.085, this.sfxBus, false));
    for (const [d, m, l] of [[0.42, 81, 0.5], [0.66, 78, 0.4], [0.82, 81, 0.4], [0.98, 86, 0.9], [1.4, 85, 0.4], [1.56, 83, 0.4], [1.72, 86, 0.4], [1.88, 90, 1.8]]) { this._glock(t + d, m, 0.06, l + 0.5); this._pluck(t + d, mtof(m - 12), 0.05, this.sfxBus, false); }
    for (const [d, ch, l] of [[0.42, [50, 57, 62, 66], 0.56], [0.98, [55, 59, 62, 67], 0.42], [1.4, [57, 61, 64, 69], 0.48], [1.88, [50, 57, 62, 66, 69], 1.7]]) for (const m of ch) this._tone(t + d, { type: 'triangle', f0: mtof(m), dur: l + 0.35, amp: 0.026 });
  }
  /* Neuer Rekord: Triumph, Bläser und Pauke */
  record() {
    if (!this.ok) return; const t = this.ctx.currentTime;
    for (const [d, m, l] of [[0, 67, 0.13], [0.15, 67, 0.13], [0.3, 67, 0.13], [0.45, 72, 0.42], [0.9, 71, 0.14], [1.05, 72, 0.14], [1.2, 74, 0.14], [1.35, 76, 0.4], [1.8, 74, 0.14], [1.95, 76, 0.14], [2.1, 79, 1.2]]) { this._horn(t + d, m, l + 0.05, 0.034); this._horn(t + d, m - (m === 79 ? 7 : 5), l + 0.05, 0.02, 1200); }
    for (const [d, ch, l] of [[0.45, [48, 55, 60], 0.45], [0.9, [43, 55, 59], 0.45], [1.35, [45, 57, 60], 0.45], [1.8, [43, 55, 62], 0.3], [2.1, [48, 60, 64, 67], 1.25]]) { this._pauke(t + d, ch[0] - 5, 0.13); for (const m of ch) this._horn(t + d, m, l, 0.013, 800); } for (let i = 0; i < 6; i++) this._pauke(t + 2.1 + i * 0.07, 43, 0.05 + i * 0.012); this._burst(t + 2.1, { type: 'highpass', f0: 5200, dur: 1.3, amp: 0.05 }); [84, 88, 91, 96].forEach((m, i) => this._glock(t + 2.1 + i * 0.07, m, 0.03, 1));
  }
  trophy() { if (!this.ok) return; const t = this.ctx.currentTime; [[0, 72], [0.11, 76], [0.22, 79], [0.36, 84]].forEach(([d, m]) => { this._tone(t + d, { type: 'square', f0: mtof(m), dur: 0.2, amp: 0.016 }); this._pluck(t + d, mtof(m), 0.09, this.sfxBus, false); }); for (const m of [72, 76, 79]) this._tone(t + 0.38, { type: 'triangle', f0: mtof(m), dur: 0.8, amp: 0.04 }); }
  clap() { if (!this.ok) return; const t = this.ctx.currentTime; for (let i = 0; i < 150; i++) { const a = Math.random() * 3.2; this._burst(t + a, { type: 'bandpass', f0: 1100 + Math.random() * 1400, q: 1.4, dur: 0.045, amp: 0.05 * (1 - a / 3.6), attack: 0.001, pan: Math.random() * 1.6 - 0.8 }); } }
  talk(p = 1) { if (this.ok) this._tone(this.ctx.currentTime, { type: 'triangle', f0: 190 * p * (0.88 + Math.random() * 0.3), f1: 170 * p, dur: 0.045, amp: 0.022 }); }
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
