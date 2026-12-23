// Demo-Server: gleiche Funktionen wie server/revier.sql, aber komplett im Browser und mit simulierten Mitspielern.
import * as G from "./geo.js";
import { FIELD, FIELD_NAME } from "./field-frankfurt.js";
import { ROUTES } from "./demo-routes.js";

const KEY = "revier.demo.v1";
const month = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" }).slice(0, 7);
const BOTS = [["Mia", "#1f6fe5", "Nordend"], ["Jonas", "#0f9d6b", "Sachsenhausen"], ["Lea", "#f2a100", "Bornheim"], ["Emre", "#8a3ffc", "Bockenheim"]];

export class DemoServer {
  constructor() {
    let raw = null; try { raw = JSON.parse(localStorage.getItem(KEY)); } catch {}
    this.d = raw || this._fresh();
    this._setField();
    if (!raw) { this._seed(); this._save(); }
    this._roll();
    window.addEventListener("storage", e => { if (e.key === KEY && e.newValue) { try { this.d = JSON.parse(e.newValue); this._setField(); } catch {} } });
  }
  _fresh() {
    return { rev: 1, fieldRev: 1, month: month(), nextId: 1, invite: "DEMO", fieldName: FIELD_NAME, field: FIELD,
      settings: { minArea: 500, maxArea: 0, maxKmh: 300, clearMonthly: 1 }, players: [], claims: [], seasons: [] };
  }
  _setField() {
    const f = this.d.field, r = f.type === "Polygon" ? f.coordinates[0] : f.coordinates[0][0];
    const xs = r.map(p => p[0]), ys = r.map(p => p[1]);
    this.g = new G.Geo((Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2);
    this.field = this.g.fromGeoJSON(f); this.fieldArea = G.area(this.field);
  }
  _save() { try { localStorage.setItem(KEY, JSON.stringify(this.d)); } catch {} }
  _seed() {
    for (const [name, color] of BOTS) this.d.players.push({ id: this.d.nextId++, name, color, bot: true, active: true, area: 0, paths: [], rev: 1, created: Date.now(), lastSeen: Date.now() });
    const now = Date.now();
    for (let i = 0; i < 26; i++) this._bot(now - (26 - i) * 5400e3);
    const last = new Date(); last.setDate(0);
    this.d.seasons.unshift({ month: last.toLocaleDateString("sv-SE").slice(0, 7), total: 9.1e6, standings: BOTS.map(([name, color], i) => ({ id: i + 1, name, color, area: [3.4e6, 2.6e6, 1.9e6, 1.2e6][i] })) });
  }
  _bot(at) {
    const bots = this.d.players.filter(p => p.bot && p.active); if (!bots.length) return;
    const p = bots[Math.floor(Math.random() * bots.length)], home = (BOTS.find(b => b[0] === p.name) || BOTS[0])[2];
    const pool = Math.random() < .65 ? ROUTES.filter(r => r.name === home) : ROUTES;
    this._claim(p, pool[Math.floor(Math.random() * pool.length)].pts, "walk", at); p.lastSeen = at || Date.now();
  }
  startBots(cb) { clearInterval(this.t); this.t = setInterval(() => { if (document.hidden) return; this._bot(); this._save(); cb && cb(); }, 25000); }

  _shape(ring) {
    if (!ring || ring.length < 3) return [];
    return G.dropSmall(G.open(G.union([this.g.path(ring)]), 5), 100);
  }
  _apply(p, shape) {
    let s = G.inter(shape, this.field); const size = G.area(s), min = this.d.settings.minArea ?? 500;
    if (!s.length) return { gained: 0, size: 0, stolen: [], why: "outside" };
    if (p && size < min) return { gained: 0, size, stolen: [], why: "small" };
    const stolen = [];
    for (const o of this.d.players) if (o !== p && o.paths.length) {
      const n = G.dropSmall(G.open(G.diff(o.paths, s), 4), 300), a = G.area(n);
      if (o.area - a < 1) continue;
      stolen.push({ id: o.id, m2: Math.round(o.area - a) }); o.paths = n; o.area = a; o.rev = this.d.rev;
    }
    if (!p) return { gained: 0, size, stolen };
    let own = G.weld(G.union(p.paths, s));
    for (const o of this.d.players) if (o !== p && o.paths.length) own = G.diff(own, o.paths);
    own = G.dropSmall(G.inter(own, this.field), 100);
    const a = G.area(own), gained = Math.max(0, Math.round(a - p.area)); p.paths = own; p.area = a; p.rev = this.d.rev;
    return { gained, size: Math.round(size), stolen };
  }
  _claim(p, ring, kind, at) {
    const shape = this._shape(ring); if (!shape.length) return { ok: true, gained: 0, stolen: [], why: "small" };
    const max = this.d.settings.maxArea; if (kind === "walk" && max > 0 && G.area(shape) > max) return { ok: true, gained: 0, stolen: [], why: "big" };
    this.d.rev++;
    const r = this._apply(p, shape);
    if (r.why) { this.d.rev--; return { ok: true, ...r }; }
    this.d.claims.push({ id: this.d.nextId++, player: p ? p.id : null, kind, ring, gained: r.gained, size: r.size, stolen: r.stolen, at: at || Date.now() });
    if (this.d.claims.length > 400) this.d.claims.splice(0, 100);
    return { ok: true, ...r };
  }
  _replay() {
    this.d.rev++; for (const p of this.d.players) { p.paths = []; p.area = 0; p.rev = this.d.rev; }
    for (const c of this.d.claims) { const r = this._apply(this.d.players.find(p => p.id === c.player) || null, this._shape(c.ring)); c.gained = r.gained; c.stolen = r.stolen; }
  }
  _standings() { return this.d.players.filter(p => p.active && p.area > 0).sort((a, b) => b.area - a.area).map(p => ({ id: p.id, name: p.name, color: p.color, area: Math.round(p.area) })); }
  _close(m, archive) {
    const s = this._standings();
    if (archive && s.length) this.d.seasons.unshift({ month: m, standings: s, total: s.reduce((a, b) => a + b.area, 0) });
    this.d.rev++;
    if (!archive || this.d.settings.clearMonthly) { this.d.claims = []; for (const p of this.d.players) { p.paths = []; p.area = 0; p.rev = this.d.rev; } }
    this.d.month = month();
  }
  _roll() { if (this.d.month !== month()) { this._close(this.d.month, true); this._save(); } }

  _snapshot(since) {
    const d = this.d; if (d.rev === since) return { ok: true, rev: d.rev, same: true };
    return { ok: true, rev: d.rev, month: d.month, settings: d.settings, fieldName: d.fieldName, fieldArea: Math.round(this.fieldArea),
      field: d.fieldRev > since ? d.field : null, ids: d.players.filter(p => p.active).map(p => p.id),
      players: d.players.filter(p => p.active && p.rev > since).map(p => ({ id: p.id, name: p.name, color: p.color, area: Math.round(p.area), geom: this.g.toGeoJSON(p.paths) })),
      feed: d.claims.filter(c => c.player && c.gained >= 100).slice(-40).reverse().map(c => ({ id: c.id, player: c.player, gained: c.gained, stolen: c.stolen, kind: c.kind, at: c.at })),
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
      this.d.rev++; p = { id: this.d.nextId++, name, pin, color, active: true, area: 0, paths: [], rev: this.d.rev, created: Date.now(), lastSeen: Date.now() }; this.d.players.push(p); this._save();
    }
    return { ok: true, token: "demo-" + p.id, id: p.id, name: p.name, color: p.color };
  }
  _me(token) { return this.d.players.find(p => "demo-" + p.id === token && p.active); }
  async sync(token, since) { const p = this._me(token); if (!p) return { ok: false, err: "auth" }; this._roll(); return { ...this._snapshot(since), me: p.id }; }
  async claim(token, ring) { const p = this._me(token); if (!p) return { ok: false, err: "auth" }; p.lastSeen = Date.now(); const r = this._claim(p, ring, "walk"); this._save(); return r; }

  async admin(_key, action, a = {}) {
    const d = this.d, p = d.players.find(x => x.id === a.id); let out = { ok: true };
    switch (action) {
      case "state": { const s = this._snapshot(a.since || 0); if (s.same) return s;
        return { ...s, invite: d.invite, roster: d.players.map(x => ({ id: x.id, name: x.name, color: x.color, active: x.active, area: Math.round(x.area), lastSeen: x.lastSeen, created: x.created, claims: d.claims.filter(c => c.player === x.id).length })).sort((x, y) => y.area - x.area),
          claims: d.claims.slice(-100).reverse().map(c => ({ id: c.id, player: c.player, kind: c.kind, gained: c.gained, size: c.size, at: c.at, geom: this.g.toGeoJSON(this._shape(c.ring)) })) }; }
      case "settings": Object.assign(d.settings, a.settings); d.rev++; break;
      case "player_edit":
        if (!a.name || a.name.trim().length < 2) return { ok: false, err: "name" };
        if (d.players.some(x => x !== p && x.name.toLowerCase() === a.name.trim().toLowerCase())) return { ok: false, err: "taken" };
        if (d.players.some(x => x !== p && x.color === a.color)) return { ok: false, err: "color" };
        d.rev++; p.name = a.name.trim(); p.color = a.color; if (a.active != null) p.active = a.active; p.rev = d.rev; break;
      case "player_pin": p.pin = String(10000 + Math.floor(Math.random() * 90000)); out.pin = p.pin; break;
      case "player_delete": d.players = d.players.filter(x => x !== p); d.claims = d.claims.filter(c => c.player !== a.id); this._replay(); break;
      case "paint": out = this._claim(a.player ? d.players.find(x => x.id === a.player) : null, a.ring, a.player ? a.kind || "admin" : "erase"); if (out.why) out = { ...out, ok: false, err: "shape" }; break;
      case "claim_delete": d.claims = d.claims.filter(c => c.id !== a.id); this._replay(); break;
      case "field": d.field = a.geojson; d.fieldName = a.name || "Spielfeld"; this._setField(); this._replay(); d.fieldRev = d.rev; break;
      case "season_close": this._close(d.month, true); break;
      case "season_reset": this._close(d.month, false); break;
      case "season_delete": { const i = d.seasons.findIndex(s => s.month === a.month); if (i >= 0) d.seasons.splice(i, 1); d.rev++; break; }
      case "new_invite": case "new_key": return { ok: false, err: "demo" };
      case "demo_reset": this.d = this._fresh(); this._setField(); this._seed(); break;
      default: return { ok: false, err: "action" };
    }
    this._save(); return out;
  }
}
