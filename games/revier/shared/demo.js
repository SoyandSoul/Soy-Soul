// Demo-Server: gleiche Funktionen wie server/revier.sql, aber komplett im Browser und mit simulierten Mitspielern.
import * as G from "./geo.js";
import { FIELD, FIELD_NAME } from "./field-frankfurt.js";
import { ROUTES } from "./demo-routes.js";

const KEY = "revier.demo.v1";
const berlin = t => new Date(t).toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
const merge = (a, b) => { const o = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) o[k] = k === "best" ? Math.max(a[k] || 0, b[k] || 0) : (a[k] || 0) + (b[k] || 0); return o; };
const month = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" }).slice(0, 7);
const BOTS = [["Mia", "#1f6fe5", "Nordend"], ["Jonas", "#0f9d6b", "Sachsenhausen"], ["Lea", "#f2a100", "Bornheim"], ["Emre", "#8a3ffc", "Bockenheim"]];

export class DemoServer {
  constructor() {
    let raw = null; try { raw = JSON.parse(localStorage.getItem(KEY)); } catch {}
    this.d = raw || this._fresh(); this._upgrade();
    this._setField();
    if (!raw) { this._seed(); this._save(); }
    this._roll(); this._absence();
    window.addEventListener("storage", e => { if (e.key === KEY && e.newValue) { try { this.d = JSON.parse(e.newValue); this._setField(); } catch {} } });
  }
  _fresh() {
    return { rev: 1, fieldRev: 1, month: month(), nextId: 1, invite: "DEMO", fieldName: FIELD_NAME, field: FIELD,
      settings: { minArea: 500, maxArea: 0, maxKmh: 300, clearMonthly: 1, stripWidth: 15 }, players: [], claims: [], seasons: [] };
  }
  _upgrade() { this.d.history ||= []; this.d.monthStart ||= 0; for (const p of this.d.players) { p.life ||= {}; p.avRev ||= 0; } }
  _setField() {
    const f = this.d.field, r = f.type === "Polygon" ? f.coordinates[0] : f.coordinates[0][0];
    const xs = r.map(p => p[0]), ys = r.map(p => p[1]);
    this.g = new G.Geo((Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2);
    this.field = this.g.fromGeoJSON(f); this.fieldArea = G.area(this.field);
  }
  _save() { try { localStorage.setItem(KEY, JSON.stringify(this.d)); } catch {} }
  _seed() {
    for (const [name, color] of BOTS) this.d.players.push({ id: this.d.nextId++, name, color, bot: true, active: true, life: {}, avRev: 0, area: 0, paths: [], rev: 1, created: Date.now(), lastSeen: Date.now() });
    const now = Date.now();
    const span = Math.min(12, new Date().getDate() - .5) * 864e5, n = 44;
    for (let i = 0; i < n; i++) this._bot(now - span * (1 - i / n));
    const last = new Date(); last.setDate(0);
    this.d.seasons.unshift({ month: last.toLocaleDateString("sv-SE").slice(0, 7), total: 9.1e6, standings: BOTS.map(([name, color], i) => ({ id: i + 1, name, color, area: [3.4e6, 2.6e6, 1.9e6, 1.2e6][i] })) });
  }
  // War die Demo länger zu, waren die simulierten Mitspieler in der Zwischenzeit unterwegs, gern auch bei dir
  _absence() {
    const t = this.d.active || 0, gap = Date.now() - t; this.d.active = Date.now();
    if (t && gap > 30 * 60000) { const n = Math.min(6, 2 + Math.floor(gap / 7200e3)); for (let i = 0; i < n; i++) this._bot(t + gap * (i + 1) / (n + 1), i < 2); }
    this._save();
  }
  _bot(at, attack) {
    const bots = this.d.players.filter(p => p.bot && p.active); if (!bots.length) return;
    const p = bots[Math.floor(Math.random() * bots.length)], home = (BOTS.find(b => b[0] === p.name) || BOTS[0])[2];
    const pool = Math.random() < .65 ? ROUTES.filter(r => r.name === home) : ROUTES;
    if (attack) { const h = this.d.players.find(x => !x.bot && x.paths.length), hit = h ? ROUTES.filter(r => G.area(G.inter(h.paths, [this.g.path(r.pts)])) > 3000 || G.area(G.inter(h.paths, [this.g.path(r.pts).reverse()])) > 3000) : []; if (hit.length) pool.splice(0, pool.length, ...hit); }
    const rt = pool[Math.floor(Math.random() * pool.length)].pts; this._claim(p, rt, "line", at); if (attack || Math.random() < .55) this._claim(p, rt, "walk", at); p.lastSeen = at || Date.now();
  }
  startBots(cb) { clearInterval(this.t); this.t = setInterval(() => { if (document.hidden) return; this._bot(); this.d.active = Date.now(); this._save(); cb && cb(); }, 25000); }

  _shape(ring) {
    if (!ring || ring.length < 3) return [];
    return G.dropSmall(G.open(G.union([this.g.path(ring)]), 5), 100);
  }
  _of(c) { return c.kind === "line" ? G.strip(this.g.path(c.ring), c.w || 15) : this._shape(c.ring); }
  _apply(p, shape, min = 0) {
    let s = G.inter(shape, this.field); const size = G.area(s);
    if (!s.length) return { gained: 0, size: 0, stolen: [], why: "outside" };
    if (p && size < min) return { gained: 0, size, stolen: [], why: "small" };
    const stolen = [];
    for (const o of this.d.players) if (o !== p && o.paths.length) {
      const n = G.dropSmall(G.diff(o.paths, s), 20), a = G.area(n);
      if (o.area - a < 1) continue;
      stolen.push({ id: o.id, m2: Math.round(o.area - a) }); o.paths = n; o.area = a; o.rev = this.d.rev;
    }
    if (!p) return { gained: 0, size, stolen };
    let own = G.union(G.weld(G.union(p.paths, s), 4), s);
    for (const o of this.d.players) if (o !== p && o.paths.length) own = G.diff(own, o.paths);
    own = G.dropSmall(G.inter(own, this.field), 20);
    const a = G.area(own), gained = Math.max(0, Math.round(a - p.area)); p.paths = own; p.area = a; p.rev = this.d.rev;
    return { gained, size: Math.round(size), stolen };
  }
  _claim(p, ring, kind, at) {
    const w = this.d.settings.stripWidth ?? 15; if (kind === "line" && !w) return { ok: true, gained: 0, stolen: [], why: "off" };
    const shape = this._of({ kind, ring, w }); if (!shape.length) return { ok: true, gained: 0, stolen: [], why: "small" };
    const max = this.d.settings.maxArea; if (kind === "walk" && max > 0 && G.area(shape) > max) return { ok: true, gained: 0, stolen: [], why: "big" };
    this.d.rev++;
    const r = this._apply(p, shape, kind === "walk" ? this.d.settings.minArea ?? 500 : 0);
    if (r.why) { this.d.rev--; return { ok: true, ...r }; }
    this.d.claims.push({ id: this.d.nextId++, player: p ? p.id : null, kind, ring, w: kind === "line" ? w : undefined, len: kind === "line" ? Math.max(0, Math.round(G.area(shape) / w - w)) : undefined, gained: r.gained, size: r.size, stolen: r.stolen, at: at || Date.now() });
    if (this.d.claims.length > 400) this.d.claims.splice(0, 100);
    this._log(berlin(at || Date.now()));
    return { ok: true, ...r };
  }
  _log(day) { for (const p of this.d.players) if (p.rev === this.d.rev) { const h = this.d.history.find(x => x[0] === day && x[1] === p.id); if (h) h[2] = Math.round(p.area); else this.d.history.push([day, p.id, Math.round(p.area)]); } }
  _len(ring) { let s = 0; const q = this.g.path([...ring, ring[0]]); for (let i = 1; i < q.length; i++) s += Math.hypot(q[i].X - q[i - 1].X, q[i].Y - q[i - 1].Y) / 100; return s; }
  _stats(id) {
    const o = { rounds: 0, gained: 0, stolen: 0, lost: 0, best: 0, len: 0, days: 0, early: 0, night: 0 }, days = new Set();
    for (const c of this.d.claims) if (c.at >= this.d.monthStart && c.player) {
      for (const s of c.stolen) if (s.id === id) o.lost += s.m2;
      if (c.player !== id || c.kind === "admin") continue;
      const h = new Date(c.at).getHours(); o.gained += c.gained; o.len += c.kind === "line" ? c.len : this._len(c.ring); days.add(berlin(c.at)); for (const s of c.stolen) o.stolen += s.m2; if (c.kind === "line") continue;
      o.rounds++; o.best = Math.max(o.best, c.size); if (h >= 4 && h < 7) o.early++; if (h >= 22 || h < 4) o.night++;
    }
    o.days = days.size; o.len = Math.round(o.len); return o;
  }
  _replay() {
    this.d.rev++; for (const p of this.d.players) { p.paths = []; p.area = 0; p.rev = this.d.rev; }
    for (const c of this.d.claims) { const r = this._apply(this.d.players.find(p => p.id === c.player) || null, this._of(c)); c.gained = r.gained; c.stolen = r.stolen; }
    this._log(berlin(Date.now()));
  }
  _standings() { return this.d.players.filter(p => p.active && p.area > 0).sort((a, b) => b.area - a.area).map(p => ({ id: p.id, name: p.name, color: p.color, area: Math.round(p.area) })); }
  _close(m, archive) {
    const s = this._standings();
    if (archive && s.length) for (const p of this.d.players) p.life = merge(p.life, { ...this._stats(p.id), months: p.area > 0 ? 1 : 0, wins: s[0].id === p.id ? 1 : 0 });
    if (archive && s.length) this.d.seasons.unshift({ month: m, standings: s, total: s.reduce((a, b) => a + b.area, 0) });
    this.d.rev++;
    if (!archive || this.d.settings.clearMonthly) { this.d.claims = []; for (const p of this.d.players) { p.paths = []; p.area = 0; p.rev = this.d.rev; } }
    this.d.month = month(); this.d.history = []; this.d.monthStart = Date.now();
  }
  _roll() { if (this.d.month !== month()) { this._close(this.d.month, true); this._save(); } }

  _feed() {
    const out = [], day = {};
    for (const c of this.d.claims) { if (!c.player) continue; if (c.kind !== "line") { if (c.gained >= 100) out.push({ id: c.id, player: c.player, gained: c.gained, stolen: c.stolen, kind: c.kind, at: c.at }); continue; }
      const k = c.player + berlin(c.at); let f = day[k]; if (!f) out.push(f = day[k] = { player: c.player, kind: "line", gained: 0, len: 0, stolen: [], day: berlin(c.at) });
      f.id = c.id; f.at = c.at; f.gained += c.gained; f.len += c.len; for (const s of c.stolen) { const q = f.stolen.find(x => x.id === s.id); if (q) q.m2 += s.m2; else f.stolen.push({ ...s }); } }
    return out.sort((a, b) => b.at - a.at).slice(0, 60);
  }
  _snapshot(since) {
    const d = this.d; if (d.rev === since) return { ok: true, rev: d.rev, same: true };
    const duels = {}; for (const c of d.claims) if (c.player && c.at >= d.monthStart) for (const s of c.stolen) { const k = c.player + "|" + s.id; duels[k] = (duels[k] || 0) + s.m2; }
    return { ok: true, v: 3, now: new Date().toISOString(), rev: d.rev, month: d.month, settings: d.settings, fieldName: d.fieldName, fieldArea: Math.round(this.fieldArea),
      field: d.fieldRev > since ? d.field : null,
      stats: d.players.filter(p => p.active).map(p => ({ id: p.id, m: this._stats(p.id), l: p.life, since: p.created, parts: p.paths.filter(q => G.isOuter(q)).length })),
      duels: Object.entries(duels).map(([k, m2]) => ({ a: +k.split("|")[0], b: +k.split("|")[1], m2 })), history: d.history,
      avatars: d.players.filter(p => p.avRev > since).map(p => ({ id: p.id, img: p.avatar || null })),
      ids: d.players.filter(p => p.active).map(p => p.id),
      players: d.players.filter(p => p.active && p.rev > since).map(p => ({ id: p.id, name: p.name, color: p.color, area: Math.round(p.area), geom: this.g.toGeoJSON(p.paths) })),
      feed: this._feed(),
      seasons: d.seasons };
  }

  async join({ name, pin, color }) {
    name = (name || "").trim().replace(/\s+/g, " ");
    if (name.length < 2 || name.length > 20) return { ok: false, err: "name" };
    if (!/^\d{4,8}$/.test(pin || "")) return { ok: false, err: "pin" };
    let p = this.d.players.find(x => x.name.toLowerCase() === name.toLowerCase());
    if (p) { if (p.bot || p.pin !== pin) return { ok: false, err: "taken" }; }
    else {
      if (this.d.players.some(x => x.color === color)) return { ok: false, err: "color", taken: this.d.players.map(x => x.color) };
      this.d.rev++; p = { id: this.d.nextId++, name, pin, color, active: true, life: {}, avRev: 0, area: 0, paths: [], rev: this.d.rev, created: Date.now(), lastSeen: Date.now() }; this.d.players.push(p); this._save();
    }
    return { ok: true, token: "demo-" + p.id, id: p.id, name: p.name, color: p.color };
  }
  _me(token) { return this.d.players.find(p => "demo-" + p.id === token && p.active); }
  async sync(token, since) { const p = this._me(token); if (!p) return { ok: false, err: "auth" }; this._roll(); return { ...this._snapshot(since), me: p.id }; }
  async track(token, line) { const p = this._me(token); if (!p) return { ok: false, err: "auth" }; p.lastSeen = Date.now(); const r = this._claim(p, line, "line"); this._save(); return r; }
  async claim(token, ring) { const p = this._me(token); if (!p) return { ok: false, err: "auth" }; p.lastSeen = Date.now(); const r = this._claim(p, ring, "walk"); this._save(); return r; }

  async avatar(token, img) { const p = this._me(token); if (!p) return { ok: false, err: "auth" }; p.avatar = img; p.avRev = ++this.d.rev; this._save(); return { ok: true }; }
  async since(token, at) {
    const p = this._me(token); if (!p) return { ok: false, err: "auth" };
    const from = Math.max(new Date(at).getTime(), this.d.monthStart), took = {}, lost = {}; let rounds = 0, gained = 0, len = 0;
    for (const c of this.d.claims) if (c.at > from && c.player) { if (c.player === p.id) { if (c.kind === "line") len += c.len; else rounds++; gained += c.gained; for (const s of c.stolen) took[s.id] = (took[s.id] || 0) + s.m2; } else for (const s of c.stolen) if (s.id === p.id) lost[c.player] = (lost[c.player] || 0) + s.m2; }
    const l = o => Object.entries(o).map(([id, m2]) => ({ id: +id, m2 })).sort((a, b) => b.m2 - a.m2);
    return { ok: true, rounds, len, gained, took: l(took), lost: l(lost) };
  }
  async spot(token, lon, lat) {
    const q = this.g.path([[lon - 5e-6, lat - 5e-6], [lon + 5e-6, lat - 5e-6], [lon + 5e-6, lat + 5e-6], [lon - 5e-6, lat + 5e-6]]), log = [];
    for (let i = this.d.claims.length - 1; i >= 0 && log.length < 6; i--) { const c = this.d.claims[i]; if (G.area(G.inter(this._of(c), [q])) > 0) log.push({ id: c.id, player: c.player, kind: c.kind, at: c.at, size: c.size }); }
    return { ok: true, log };
  }

  async admin(_key, action, a = {}) {
    const d = this.d, p = d.players.find(x => x.id === a.id); let out = { ok: true };
    switch (action) {
      case "state": { const s = this._snapshot(a.since || 0); if (s.same) return s;
        return { ...s, invite: d.invite, roster: d.players.map(x => ({ id: x.id, name: x.name, color: x.color, active: x.active, avatar: !!x.avatar, area: Math.round(x.area), lastSeen: x.lastSeen, created: x.created, claims: d.claims.filter(c => c.player === x.id && c.kind !== "line").length, len: this._stats(x.id).len })).sort((x, y) => y.area - x.area),
          claims: d.claims.slice(-100).reverse().map(c => ({ id: c.id, player: c.player, kind: c.kind, gained: c.gained, size: c.size, at: c.at, geom: this.g.toGeoJSON(this._of(c)) })) }; }
      case "settings": Object.assign(d.settings, a.settings); d.rev++; break;
      case "player_edit":
        if (!a.name || a.name.trim().length < 2) return { ok: false, err: "name" };
        if (d.players.some(x => x !== p && x.name.toLowerCase() === a.name.trim().toLowerCase())) return { ok: false, err: "taken" };
        if (d.players.some(x => x !== p && x.color === a.color)) return { ok: false, err: "color" };
        d.rev++; p.name = a.name.trim(); p.color = a.color; if (a.active != null) p.active = a.active; p.rev = d.rev; break;
      case "player_pin": p.pin = String(10000 + Math.floor(Math.random() * 90000)); out.pin = p.pin; break;
      case "avatar_delete": p.avatar = null; p.avRev = ++d.rev; break;
      case "player_delete": d.players = d.players.filter(x => x !== p); d.claims = d.claims.filter(c => c.player !== a.id); this._replay(); break;
      case "paint": out = this._claim(a.player ? d.players.find(x => x.id === a.player) : null, a.line || a.ring, a.line ? "line" : a.player ? a.kind || "admin" : "erase"); if (out.why) out = { ...out, ok: false, err: "shape" }; break;
      case "claim_delete": d.claims = d.claims.filter(c => c.id !== a.id); this._replay(); break;
      case "field": d.field = a.geojson; d.fieldName = a.name || "Spielfeld"; this._setField(); this._replay(); d.fieldRev = d.rev; break;
      case "season_close": this._close(d.month, true); break;
      case "season_reset": this._close(d.month, false); break;
      case "season_delete": { const i = d.seasons.findIndex(s => s.month === a.month); if (i >= 0) d.seasons.splice(i, 1); d.rev++; break; }
      case "new_invite": case "new_key": return { ok: false, err: "demo" };
      case "demo_reset": this.d = this._fresh(); this._upgrade(); this._setField(); this._seed(); break;
      default: return { ok: false, err: "action" };
    }
    this._save(); return out;
  }
}
