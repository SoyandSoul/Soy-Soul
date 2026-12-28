// Aufzeichnung: in der Android-App übernimmt das der native Dienst (läuft im Hintergrund weiter),
// im Browser nur, solange die Seite offen ist. Testlauf: simulierte Punkte entlang einer Strecke.
import { LoopEngine, StripBuffer } from "./trail.js";
import { api, uid, online } from "./backend.js";
import { SERVER } from "./config.js";

const cap = window.capacitorExports && window.capacitorExports.Capacitor.isNativePlatform() ? window.capacitorExports.registerPlugin("RevierTracker") : null;
export const native = !!cap;
export const plugin = cap;

export class Tracker extends EventTarget {
  constructor() {
    super(); this.state = { running: false, mode: "off", lat: null, lon: null, acc: null, openLen: 0, trail: [], pending: 0 };
    this.engine = new LoopEngine(); this.strip = new StripBuffer(); this.strips = false; this.queue = []; this.sending = false;
    try { this.queue = JSON.parse(localStorage.getItem("revier.queue") || "[]"); } catch {}
    setInterval(() => { if (!cap && this.watch) this.lines(false); this.flush(); }, 20000);
  }
  emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }
  set(p) { Object.assign(this.state, p); this.emit("state", this.state); }

  async configure(token, settings, strips) {
    this.token = token; if (strips !== this.strips) { this.strips = strips; this.strip.reset(); } this.engine.o.maxKmh = settings.maxKmh || 300; this.engine.o.minArea = Math.min(500, settings.minArea || 500);
    if (cap) {
      await cap.configure({ url: SERVER.url, key: SERVER.key, token, maxKmh: this.engine.o.maxKmh, minArea: this.engine.o.minArea, strips });
      if (!this.sub) { this.sub = true; cap.addListener("change", () => this.pull()); document.addEventListener("visibilitychange", () => { if (!document.hidden) this.pull(); }); }
      await this.pull();
    } else this.flush();
  }
  async pull() {
    if (!cap || document.hidden || this.pulling) { this.again = this.pulling; return; }
    this.pulling = true;
    try {
      const s = await cap.getState();
      this.set({ running: s.running, mode: s.mode, lat: s.lat ?? null, lon: s.lon ?? null, acc: s.acc ?? null, openLen: s.openLen || 0, trail: s.trail || [], pending: s.pending || 0, perms: s.perms, build: s.build });
      // Online reicht der Dienst Runden selbst ein; im Demo-Modus holt die App sie hier ab.
      for (const l of s.loops || []) if (!online) await this.submit(l.ring, l.at, l.uid, l.line);
      for (const r of s.results || []) this.emit("claim", r);
    } catch (e) { console.warn(e); }
    this.pulling = false; if (this.again) { this.again = false; setTimeout(() => this.pull(), 300); }
  }

  async start() {
    if (this.sim) return;
    if (cap) { await cap.start(); return this.pull(); }
    if (!navigator.geolocation) throw new Error("Dieser Browser kann keinen Standort bestimmen.");
    await new Promise((ok, no) => navigator.geolocation.getCurrentPosition(p => { this.set({ lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy }); ok(); }, e => no(new Error(e.code === 1 ? "Standort ist nicht erlaubt. Erlaube ihn in den Browser-Einstellungen für diese Seite." : "Standort gerade nicht verfügbar. Versuch es draußen noch einmal.")), { enableHighAccuracy: true, timeout: 20000, maximumAge: 10000 }));
    this.watch = navigator.geolocation.watchPosition(p => this.point(p.coords.latitude, p.coords.longitude, p.coords.accuracy, p.timestamp), () => {}, { enableHighAccuracy: true, maximumAge: 2000 });
    this.set({ running: true, mode: "move" }); this.lock();
    if (!this.vis) { this.vis = true; document.addEventListener("visibilitychange", () => { if (!document.hidden && this.state.running) this.lock(); }); }
  }
  async lock() { try { this.wl = await navigator.wakeLock.request("screen"); } catch {} }
  async stop() {
    if (this.sim) return this.stopSim();
    if (cap) { await cap.stop(); return this.pull(); }
    this.lines(true); this.strip.reset();
    navigator.geolocation.clearWatch(this.watch); this.watch = null; try { this.wl && this.wl.release(); } catch {}
    this.engine.reset(); this.set({ running: false, mode: "off", trail: [], openLen: 0 });
  }
  point(lat, lon, acc, t) {
    const r = this.engine.add(lat, lon, acc, t);
    this.set({ lat, lon, acc, trail: this.engine.open(), openLen: this.engine.openLength() });
    this.strip.push(r.s, lat, lon, t); this.lines(!!r.loop, t);
    if (r.loop) this.submit(r.loop, t);
  }
  // fertige Streckenstücke einreichen, wenn der Spieler das eingeschaltet hat
  lines(force, t = Date.now()) { if (this.strips) for (const l of this.strip.take(t, force)) this.submit(l, Date.now(), null, true); }
  submit(ring, at, id, line) { this.queue.push({ ring, at, uid: id || uid(), line: !!line, strips: this.strips }); this.save(); return this.flush(); }
  save() { try { localStorage.setItem("revier.queue", JSON.stringify(this.queue)); } catch {} if (!cap) this.state.pending = this.queue.length; }
  async flush() {
    if (this.sending || !this.token) return; this.sending = true;
    try {
      while (this.queue.length) {
        const q = this.queue[0], r = await (q.line ? api.track(this.token, q.ring, q.uid, q.at) : api.claim(this.token, q.ring, q.uid, q.at, q.strips));
        if (!r.ok && r.err === "auth") break;
        this.queue.shift(); this.save(); this.emit("claim", { ...r, ring: q.ring, line: q.line });
      }
    } catch (e) { this.emit("offline", e); }
    this.sending = false;
  }

  // Testlauf ohne Rausgehen: Strecke in etwa 12 Sekunden ablaufen
  simulate(pts, color) {
    if (this.sim) return; const keep = this.engine, sb = new StripBuffer(); this.engine = new LoopEngine(keep.o); const send = f => { if (this.strips) for (const l of sb.take(t, f)) this.submit(l, Date.now(), null, true); };
    const M = 111320, kx = M * Math.cos(pts[0][1] * Math.PI / 180), path = [...pts, pts[1]]; let len = 0; const seg = [];
    for (let i = 1; i < path.length; i++) { const d = Math.hypot((path[i][0] - path[i - 1][0]) * kx, (path[i][1] - path[i - 1][1]) * M); seg.push(d); len += d; }
    const step = Math.max(10, len / 240); let pos = 0, t = Date.now();
    this.set({ running: true, mode: "sim" });
    this.sim = { keep, id: setInterval(() => {
      pos += step; t += step / 1.6 * 1000; let p = pos, i = 0; while (i < seg.length && p > seg[i]) p -= seg[i++];
      if (i >= seg.length) { send(true); return this.stopSim(); }
      const f = seg[i] ? p / seg[i] : 0, a = path[i], b = path[i + 1], j = () => (Math.random() - .5) * 5;
      const lat = a[1] + (b[1] - a[1]) * f + j() / M, lon = a[0] + (b[0] - a[0]) * f + j() / kx;
      const r = this.engine.add(lat, lon, 8, t);
      this.set({ lat, lon, acc: 8, trail: this.engine.open(), openLen: this.engine.openLength() });
      sb.push(r.s, lat, lon, t); send(!!r.loop);
      if (r.loop) { this.submit(r.loop, Date.now()); this.stopSim(); }
    }, 50) };
  }
  stopSim() { clearInterval(this.sim.id); this.engine = this.sim.keep; this.sim = null; this.set({ running: !!this.watch, mode: this.watch ? "move" : "off", trail: [], openLen: 0 }); if (cap) this.pull(); }
}
