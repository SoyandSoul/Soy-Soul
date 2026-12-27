// Fotos → 3D auf dem eigenen Gerät: Kameras bestimmen und Splats trainieren mit splat.js (lib/splatjs, WebGPU). Es wird nichts hochgeladen.
import { liesPly, KartenFehler } from '../shared/raumkarte.js?v=0.15';

const warte = ms => new Promise(r => setTimeout(r, ms));
export const HANDY = matchMedia('(any-pointer: coarse)').matches && Math.min(screen.width, screen.height) <= 820, APP = !!globalThis.Capacitor?.isNativePlatform?.();
/** Kann dieses Gerät rechnen? → { ok, text } */
export async function pruefeGeraet() {
  const woanders = APP ? 'Öffne die Seite in Chrome oder am PC und lade die fertige Map danach hier in der App.' : HANDY ? 'Nimm ein aktuelles Chrome auf dem Handy oder rechne am PC und lade die fertige Map hier.' : 'Nimm ein aktuelles Chrome oder Edge und schalte die Hardwarebeschleunigung ein.';
  if (!isSecureContext) return { ok: false, text: 'Das Rechnen geht nur über eine sichere Adresse (https).' }; if (!navigator.gpu) return { ok: false, text: (APP ? 'In der App geht das Rechnen auf diesem Handy nicht. ' : 'Dieser Browser kann nicht mit der Grafikkarte rechnen (WebGPU fehlt). ') + woanders };
  let a = null; try { a = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }); } catch { /* unten */ } if (!a) return { ok: false, text: 'Die Grafikkarte ist für das Rechnen nicht freigegeben. ' + woanders };
  const i = a.info || {}, soft = /swiftshader|llvmpipe|basic render/i.test([i.vendor, i.architecture, i.description].join(' ')) || a.isFallbackAdapter; return { ok: true, langsam: soft, text: soft ? 'Hier rechnet nur der Prozessor, das dauert sehr lange.' : HANDY ? 'Dein Handy kann mit der Grafikkarte rechnen. Am PC geht es schneller und schöner.' : 'Dein Gerät kann rechnen.', name: [i.vendor, i.architecture].filter(Boolean).join(' '), grenze: a.limits.maxStorageBufferBindingSize };
}

// Stufen. splats: Obergrenze, damit die Map auch auf dem Handy flüssig bleibt und unter 15 MB
const STUFEN = {
  schnell: { pc: { fotos: 80, runden: 7000, splats: 350000, bild: 960, merk: 960, loesung: 'quick', speicher: 500e6 }, handy: { fotos: 45, runden: 4000, splats: 140000, bild: 640, merk: 800, loesung: 'quick', speicher: 120e6 } },
  schoen: { pc: { fotos: 160, runden: 25000, splats: 700000, bild: 1600, merk: 960, loesung: 'standard', speicher: 700e6 }, handy: { fotos: 60, runden: 12000, splats: 300000, bild: 960, merk: 960, loesung: 'quick', speicher: 240e6 } },
  probe: { pc: { fotos: 40, runden: 120, splats: 14000, bild: 160, merk: 640, loesung: 'quick', speicher: 100e6, extra: { siftFeats: 700 }, sitzung: { itersPerFrame: 3, fenceRing: 1 } } }, // nur für die automatische Prüfung ohne Grafikkarte
};
export const stufe = name => { const s = STUFEN[name] || STUFEN.schnell, p = { ...(HANDY && s.handy || s.pc) }; if (HANDY && navigator.deviceMemory && navigator.deviceMemory < 6) { p.splats *= .6; p.speicher *= .6; p.fotos = Math.min(p.fotos, 40); } return p; };

/** Gleichmäßig auswählen, wenn es zu viele Fotos sind */
const auswahl = (l, m) => l.length <= m ? l : Array.from({ length: m }, (_, i) => l[Math.floor((i + .5) * l.length / m)]);
/** Scharfe Einzelbilder aus einem Video: aus jedem Zeitfenster das schärfste von vier */
export async function ausVideo(datei, ziel, { melde = () => {}, abbruch } = {}) {
  const v = document.createElement('video'), url = URL.createObjectURL(datei); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
  try {
    await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(new KartenFehler('Dieses Video kann der Browser nicht lesen. Am besten als MP4 in Full HD aufnehmen.')); setTimeout(() => no(new KartenFehler('Das Video lädt nicht.')), 30000); });
    let L = v.duration; if (!Number.isFinite(L)) { v.currentTime = 1e6; await new Promise(r => { v.onseeked = r; }); L = v.currentTime; } if (!(L > 3)) throw new KartenFehler('Das Video ist zu kurz. Geh in etwa einer Minute einmal langsam um den Tisch.');
    const n = Math.min(ziel, Math.max(12, Math.floor(L * 2.5))), f = Math.min(1, 1920 / Math.max(v.videoWidth, v.videoHeight)), W = Math.round(v.videoWidth * f), H = Math.round(v.videoHeight * f), k = document.createElement('canvas'), g = k.getContext('2d', { willReadFrequently: true }), kw = 320, kh = Math.round(320 * H / W), voll = document.createElement('canvas'), gv = voll.getContext('2d'), out = []; k.width = kw; k.height = kh; voll.width = W; voll.height = H;
    for (let i = 0; i < n; i++) { let best = -1; for (let j = 0; j < 4; j++) {
      if (abbruch?.aborted) throw new DOMException('', 'AbortError'); const t = Math.min(L - .05, (i + (j + .5) / 4) / n * L); await new Promise((ok, no) => { const z = setTimeout(ok, 4000); v.onseeked = () => { clearTimeout(z); ok(); }; v.onerror = () => no(new KartenFehler('Das Video ist beschädigt.')); v.currentTime = t; });
      g.drawImage(v, 0, 0, kw, kh); const p = g.getImageData(0, 0, kw, kh).data; let s = 0, q = 0, m = 0; for (let y = 1; y < kh - 1; y++) for (let x = 1; x < kw - 1; x++) { const o = (y * kw + x) * 4 + 1, l = 4 * p[o] - p[o - 4] - p[o + 4] - p[o - 4 * kw] - p[o + 4 * kw]; s += l; q += l * l; m++; } const scharf = q / m - (s / m) ** 2; if (scharf > best) { best = scharf; gv.drawImage(v, 0, 0, W, H); } }
      out.push(new File([await new Promise(r => voll.toBlob(r, 'image/jpeg', .92))], `bild_${String(i).padStart(3, '0')}.jpg`, { type: 'image/jpeg' })); melde((i + 1) / n); } return out;
  } finally { v.removeAttribute('src'); v.load(); URL.revokeObjectURL(url); }
}

// Anteil jeder Stufe am ganzen Balken und ihr Name
const TEILE = { decode: [0, .04, 'Fotos werden gelesen'], features: [.04, .1, 'Merkmale werden gesucht'], matching: [.1, .2, 'Fotos werden verglichen'], focal: [.2, .23, 'Kamera wird vermessen'], register: [.23, .3, 'Standorte werden bestimmt'], ba: [.3, .32, 'Standorte werden verfeinert'], seed: [.32, .33, 'Training startet'], train: [.33, 1, '3D-Bild wird trainiert'] };

export class Rechner {
  /** melde({ anteil, text, rest, splats }): Fortschritt, rest in Sekunden oder null */
  constructor(name, { melde = () => {}, leinwand = null } = {}) { this.p = stufe(name); this.melde = melde; this.leinwand = leinwand; this.ab = new AbortController(); this.teil = ''; this.protokoll = []; }
  get abgebrochen() { return this.ab.signal.aborted; }
  abbrechen() { this.ab.abort(); this.ende?.(); }
  /** Training früher beenden und nehmen, was da ist */
  genug() { this.genugSchon = true; this.s?.finish(); }
  schritt(teil, a = 0, mehr = {}) {
    const T = TEILE[teil]; if (!T) return; if (teil !== this.teil) { this.teil = teil; this.seit = performance.now(); this.ab0 = a; } const v = Math.max(0, Math.min(1, a)), t = (performance.now() - this.seit) / 1000, rest = mehr.rest ?? (t > 3 && v - this.ab0 > .04 ? t / (v - this.ab0) * (1 - v) : null); this.melde({ teil, anteil: T[0] + (T[1] - T[0]) * v, text: T[2], rest, ...mehr, imTeil: teil !== 'train' });
  }
  halt() { if (this.abgebrochen) throw new DOMException('', 'AbortError'); }
  /** dateien: Bilder → { splats, kameras } in der Einheit der Rechnung */
  async rechne(dateien) {
    const p = this.p, l = auswahl(dateien, p.fotos); if (l.length < 8) throw new KartenFehler('Das sind zu wenige Fotos. Mach mindestens 20, besser 40 bis 60.');
    this.schritt('decode', 0); const { createSession } = await import('../lib/splatjs/session.js'); this.halt(); const TIER = { quick: { siftFeats: 3900, siftFirstOctave: 0, refineAspect: false }, standard: { siftFeats: 8000, siftFirstOctave: -1, refineAspect: true } }[p.loesung], hoch = innerHeight > innerWidth;
    const s = this.s = createSession({ maxIters: p.runden, holdout: -1, initTarget: Math.min(HANDY ? 60000 : 120000, Math.round(p.splats / 3)), refineEvery: p.runden < 1000 ? 100 : 500, refineFrom: p.runden < 1000 ? 80 : 1000, maxViewW: hoch ? 720 : 1280, maxViewH: hoch ? 1280 : 720, lowMem: HANDY, viewEvery: HANDY ? 1500 : 600, ...(HANDY ? { gpuChunkMs: 150, fenceRing: 2 } : {}), perf: false, ...p.sitzung,
      sfm: { ...TIER, ...(HANDY ? { workers: 3 } : {}), uiYield: true, signal: this.ab.signal, ...p.extra }, frames: { featMaxDim: p.merk, trainMaxDim: this.kante(l.length), targetBudgetBytes: p.speicher }, trainer: { shDeg: 0, maxSplats: Math.round(p.splats), capMult: 8, growRate: .05, mcmcNoise: true, scaleReg: .01, moveCap: .25, ...(HANDY ? { entriesCap: Math.max(3e6, Math.round(p.splats * 24)) } : {}) } });
    s.on('log', m => { this.protokoll.push(m); if (this.protokoll.length > 400) this.protokoll.shift(); if (/^matching \d/.test(m)) this.schritt('matching', 0); }); s.on('stage', e => { if (TEILE[e.stage] && e.stage !== 'train') this.schritt(e.stage, e.total ? e.done / e.total : 0); });
    try {
      const f = await s.load(l); this.halt(); if (f.length < 8) throw new KartenFehler(l.some(d => /hei[cf]$/i.test(d.name || '')) ? 'Der Browser kann HEIC-Fotos nicht lesen. Stell die Kamera auf JPEG um oder nimm ein Video.' : 'Die meisten Bilder ließen sich nicht öffnen.');
      let r; try { r = await s.solve(); } catch (e) { this.halt(); console.warn(e); throw new KartenFehler('Die Fotos passen nicht zusammen. Mach mehr Fotos mit viel Überlappung, geh in kleinen Schritten um den Tisch und achte auf Licht und Schärfe.'); } this.halt();
      const quote = r.cams.length / f.length; if (r.cams.length < 6 || quote < .3) throw new KartenFehler(`Nur ${r.cams.length} von ${f.length} Fotos passen zusammen, das reicht nicht. Mach mehr Fotos mit viel Überlappung und lass Spiegelndes weg.`);
      const kameras = r.cams.map(({ R, t }) => ({ pos: [0, 1, 2].map(k => -(R[k] * t[0] + R[3 + k] * t[1] + R[6 + k] * t[2])), blick: [R[6], R[7], R[8]], oben: [-R[3], -R[4], -R[5]] })); await s.seed(); this.halt(); if (this.leinwand) this.zeige(s);
      await this.trainiere(s); this.halt(); const ply = new Uint8Array(await (await s.exportPlyBlob()).arrayBuffer()); this.halt(); return { splats: liesPly(ply), kameras, dabei: r.cams.length, von: f.length };
    } finally { this.schliesse(); }
  }
  // Kantenlänge der Trainingsbilder so, dass alle zusammen in den Speicher passen
  kante(n) { return Math.max(320, Math.min(this.p.bild, Math.floor(Math.sqrt(this.p.speicher / 4 / n / .75)))); }
  trainiere(s) {
    return new Promise((ok, no) => {
      this.ende = ok; const T = performance.now(); let neu = false; s.on('metrics', m => { const a = m.iter / this.p.runden, t = (performance.now() - T) / 1000; this.schritt('train', a, { rest: m.iter > 40 && t > 4 ? t / m.iter * (this.p.runden - m.iter) * 1.1 : null, splats: m.splats, guete: m.psnrTrain }); });
      s.on('event', async e => { if (e.kind === 'train-complete') ok(); if (e.kind === 'device-lost') { if (neu || HANDY || this.abgebrochen) return no(new KartenFehler('Das System hat die Grafikkarte angehalten, wahrscheinlich war zu wenig Speicher frei. Schließ andere Apps und nimm die Stufe „Schnell“.')); neu = true; try { s.opts.trainer.maxSplats = Math.round(this.p.splats * .5); await warte(1500); await s.recover(); if (this.leinwand) this.zeige(s); s.start(); } catch (f) { console.warn(f); no(new KartenFehler('Die Grafikkarte macht nicht mehr mit. Lade die Seite neu und nimm die Stufe „Schnell“.')); } } });
      this.schritt('train', 0, { rest: null }); s.start(); if (this.genugSchon) s.finish();
    });
  }
  // Vorschau: alle paar Sekunden ein Blick durch die Augen eines Fotos, als gewöhnliches 2D-Bild
  zeige(s) {
    clearInterval(this.uhr); const z = this.leinwand.getContext('2d'); let i = 0, los = false; const f = async () => { const M = s.trainer?.camMeta; if (los || !M?.length || !s.training) return; los = true; try { const b = await s.view.snapshot({ ...M[i % M.length] }); i += Math.max(1, Math.round(M.length / 14)); if (this.s !== s) return; this.leinwand.width = b.width; this.leinwand.height = b.height; z.drawImage(b, 0, 0); this.melde({ vorschau: true }); } catch (e) { console.warn(e); } finally { los = false; } };
    this.uhr = setInterval(f, HANDY ? 5000 : 2500); setTimeout(f, 400);
  }
  schliesse() { clearInterval(this.uhr); try { this.s?.dispose(); } catch { /* schon weg */ } this.s = null; }
}
