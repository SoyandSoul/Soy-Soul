// Einheitlicher Zugang für Spiel und Admin: online (Supabase) oder Demo im Browser.
import { SERVER } from "./config.js";
export const online = !!(SERVER.url && SERVER.key);
let demo = null;
async function getDemo() { if (!demo) demo = new (await import("./demo.js")).DemoServer(); return demo; }

export async function rpc(fn, body, timeout = 15000) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), timeout);
  try {
    const r = await fetch(`${SERVER.url.replace(/\/$/, "")}/rest/v1/rpc/${fn}`, { method: "POST", signal: ac.signal, headers: { apikey: SERVER.key, "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error(`${fn}: ${r.status} ${(await r.text()).slice(0, 200)}`);
    return await r.json();
  } finally { clearTimeout(t); }
}
export const api = {
  async join(p) { return online ? rpc("revier_join", { p_invite: p.invite, p_name: p.name, p_pin: p.pin, p_color: p.color }) : (await getDemo()).join(p); },
  async sync(token, since) { return online ? rpc("revier_sync", { p_token: token, p_since: since }) : (await getDemo()).sync(token, since); },
  async track(token, line, uid, at) { return online ? rpc("revier_track", { p_token: token, p_line: line, p_uid: uid, p_at: new Date(at).toISOString() }, 25000) : (await getDemo()).track(token, line); },
  async claim(token, ring, uid, at, strips) { return online ? rpc("revier_claim", { p_token: token, p_ring: ring, p_uid: uid, p_at: new Date(at).toISOString(), ...(strips ? { p_strips: true } : {}) }, 25000) : (await getDemo()).claim(token, ring); },
  async avatar(token, img) { return online ? rpc("revier_avatar", { p_token: token, p_img: img }, 25000) : (await getDemo()).avatar(token, img); },
  async since(token, at) { return online ? rpc("revier_since", { p_token: token, p_at: at }) : (await getDemo()).since(token, at); },
  async spot(token, lon, lat) { return online ? rpc("revier_spot", { p_token: token, p_lon: lon, p_lat: lat }) : (await getDemo()).spot(token, lon, lat); },
  async admin(key, action, data) { return online ? rpc("revier_admin", { p_key: key, p_action: action, p_data: data || {} }, 60000) : (await getDemo()).admin(key, action, data); },
  async startBots(cb) { if (!online) (await getDemo()).startBots(cb); }
};
export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

// Gemeinsamer Zustand, wird mit jedem Sync nur um Änderungen ergänzt
export class World {
  constructor() { this.rev = 0; this.players = new Map(); this.feed = []; this.seasons = []; this.settings = {}; this.field = null; this.avatars = new Map(); this.stats = new Map(); this.duels = []; this.history = []; }
  merge(s) {
    if (!s.ok || s.same) return false;
    for (const p of s.players) this.players.set(p.id, p);
    const ids = new Set(s.ids); for (const id of [...this.players.keys()]) if (!ids.has(id)) this.players.delete(id);
    if (s.field) this.field = s.field;
    for (const a of s.avatars || []) if (a.img && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(a.img)) this.avatars.set(a.id, a.img); else this.avatars.delete(a.id);
    this.stats = new Map((s.stats || []).map(x => [x.id, x])); this.duels = s.duels || []; this.history = s.history || []; this.now = s.now; this.v = s.v || 0;
    Object.assign(this, { rev: s.rev, month: s.month, settings: s.settings, fieldName: s.fieldName, fieldArea: s.fieldArea, feed: s.feed, seasons: s.seasons });
    if (s.me) this.me = s.me;
    return true;
  }
  ranking() { return rank([...this.players.values()], this.fieldArea); }
}
export function rank(list, fieldArea) {
  const total = list.reduce((a, p) => a + p.area, 0);
  return list.slice().sort((a, b) => b.area - a.area || a.id - b.id).map((p, i) => ({ ...p, pos: i + 1, share: total ? p.area / total * 100 : 0, city: fieldArea ? p.area / fieldArea * 100 : 0 }));
}
