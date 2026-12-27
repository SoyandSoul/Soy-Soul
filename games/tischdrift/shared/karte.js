// Die Strecke als reine Daten (JSON), Punkte in Bildpunkten des Fotos. Werkstatt und Spiel lesen sie nur über normiere(), auch Strecken von anderen.
import { normalizeProp } from './props.js?v=0.13';

const klemme = (v, a, b) => Math.min(b, Math.max(a, v)), rund = (v, n = 1) => Math.round(v * n) / n;
const zahl = (v, a, b, d) => Number.isFinite(+v) && v !== null && v !== '' ? klemme(+v, a, b) : d, neueId = () => [...crypto.getRandomValues(new Uint8Array(6))].map(b => b.toString(36).padStart(2, '0')).join('').slice(0, 10);
export const MASSE = [['a4', 'A4-Blatt quer', 29.7, 21], ['a4h', 'A4-Blatt hoch', 21, 29.7], ['tast', 'Tastatur', 45, 16], ['tisch', 'Ganzer Tisch', 160, 80], ['eigen', 'Eigenes Maß', 20, 20]], BAND = ['#ff6a3d', '#2f7be0', '#f2b705', '#1a9c8c', '#d64f86', '#f7f3ea', '#22262b'];

const punkte = (l, max) => (Array.isArray(l) ? l : []).filter(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])).slice(0, max).map(p => [rund(p[0], 10), rund(p[1], 10)]);
// Kennung der Strecke. Bis v0.5 fehlte sie beim Speichern, dann entsteht sie aus dem Foto, auf jedem Gerät gleich.
export const ersatzId = o => typeof o.id === 'string' && /^[a-z0-9]{6,12}$/.test(o.id) ? o.id : /^[0-9a-f]{16,64}$/.test(o.foto?.id || '') ? 'f' + o.foto.id.slice(0, 9) : neueId();
export function normiere(o = {}) {
  const W = zahl(o.foto?.W, 1, 9000, 1600), H = zahl(o.foto?.H, 1, 9000, 1200), vier = (l, d) => { const p = punkte(l, 4); return p.length === 4 ? p : d.map(([u, v]) => [u * W, v * H]); }, fl = punkte(o.flaeche, 16);
  const k = { v: 1, kind: 'strecke', id: ersatzId(o), name: String(o.name ?? 'Neue Strecke').slice(0, 24) || 'Neue Strecke', foto: { id: /^[0-9a-f]{16,64}$/.test(o.foto?.id) ? o.foto.id : '', W, H, ...(o.foto?.f ? { f: zahl(o.foto.f, 100, 50000, 2000) } : {}) },
    flaeche: fl.length > 2 ? fl : [[.12, .36], [.88, .36], [.97, .92], [.03, .92]].map(([u, v]) => [u * W, v * H]), quad: vier(o.quad, [[.38, .52], [.62, .52], [.655, .68], [.345, .68]]), mass: { art: MASSE.some(m => m[0] === o.mass?.art) ? o.mass.art : 'a4', b: zahl(o.mass?.b, 2, 600, 29.7), t: zahl(o.mass?.t, 2, 600, 21) }, autocm: zahl(o.autocm, 2.5, 12, 5),
    dinge: (Array.isArray(o.dinge) ? o.dinge : []).slice(0, 60).map(d => ({ poly: punkte(d.poly, 120), hoehe: rund(zahl(d.hoehe, .1, 80, 5), 10), art: d.art === 'flach' ? 'flach' : 'fest', glas: !!d.glas, name: String(d.name || 'Gegenstand').slice(0, 20), ...(d.eigen ? { eigen: true } : {}), ...(d.matt ? { matt: true } : {}) })).filter(d => d.poly.length > 2),
    props: (Array.isArray(o.props) ? o.props : []).slice(0, 30).map(p => ({ p: normalizeProp(p.p), u: zahl(p.u, -W, 2 * W, W / 2), v: zahl(p.v, -H, 2 * H, H / 2), yaw: zahl(p.yaw, -7, 7, 0) })),
    linie: punkte(o.linie, 90), rund: o.rund !== false, weite: zahl(o.weite, 8, 34, 16), band: /^#[0-9a-f]{6}$/i.test(o.band) ? o.band : BAND[0], runden: Math.round(zahl(o.runden, 1, 9, 3)), licht: zahl(o.licht, 0, 360, 215), umgebung: o.umgebung !== false, unscharf: (Array.isArray(o.unscharf) ? o.unscharf : []).slice(0, 80).map(s => ({ r: zahl(s.r, 4, 400, 40), p: punkte(s.p, 400) })), kanten: [], bild: typeof o.bild === 'string' && o.bild.length < 20000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(o.bild) ? o.bild : '' };
  if (o.frei === true) { k.frei = true; k.linie = k.linie.slice(0, 20); if (k.linie.length < 3) k.rund = false; k.tore = k.linie.map((_, i) => [rund(zahl(o.tore?.[i]?.[0], -180, 180, 0)), rund(zahl(o.tore?.[i]?.[1], 8, 60, 22), 10)]); } // nur Tore, keine Strecke
  k.kanten = k.flaeche.map((_, i) => ['wand', 'tief'].includes(o.kanten?.[i]) ? o.kanten[i] : ''); return k;
}
// Kante ohne eigene Wahl: am Bildrand und hinten Wand, sonst fällt das Auto herunter
export function kantenArt(k) {
  const { W, H } = k.foto, f = k.flaeche, n = f.length, rand = ([u, v]) => [u < W * .025, u > W * .975, v < H * .025, v > H * .975]; let dreh = 0; f.forEach((a, i) => { const b = f[(i + 1) % n]; dreh += a[0] * b[1] - b[0] * a[1]; });
  return k.kanten.map((a, i) => { if (a) return a; const p = f[i], q = f[(i + 1) % n], du = q[0] - p[0], dv = q[1] - p[1], hoch = -du * Math.sign(dreh) / (Math.hypot(du, dv) || 1), x = rand(p), y = rand(q); return hoch < -.5 || x.some((r, j) => r && y[j]) ? 'wand' : 'tief'; }); // zeigt nach hinten oder liegt am Bildrand
}
