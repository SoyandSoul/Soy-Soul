// Flächen-Mathematik für den Demo-Modus und Vorschauen (online rechnet die Datenbank mit PostGIS).
import C from "../lib/clipper.mjs";
const S = 100, M = 111320;                    // Clipper rechnet in Ganzzahlen: Zentimeter
const { ctUnion, ctDifference, ctIntersection } = C.ClipType;
const NZ = C.PolyFillType.pftNonZero;

export class Geo {
  constructor(lon0, lat0) { this.lon0 = lon0; this.lat0 = lat0; this.kx = M * Math.cos(lat0 * Math.PI / 180); }
  path(ring) { return ring.map(([lon, lat]) => ({ X: Math.round((lon - this.lon0) * this.kx * S), Y: Math.round((lat - this.lat0) * M * S) })); }
  ring(path) { const r = path.map(p => [+(this.lon0 + p.X / S / this.kx).toFixed(6), +(this.lat0 + p.Y / S / M).toFixed(6)]); r.push(r[0]); return r; }
  fromGeoJSON(g) {
    if (!g) return [];
    const polys = g.type === "Polygon" ? [g.coordinates] : g.coordinates; const out = [];
    for (const p of polys) p.forEach((r, i) => { const q = this.path(r.slice(0, -1)); if (C.Clipper.Orientation(q) !== (i === 0)) q.reverse(); out.push(q); });
    return out;
  }
  toGeoJSON(paths) {
    if (!paths.length) return null;
    const tree = run(ctUnion, paths, [], true);
    const ex = C.JS.PolyTreeToExPolygons(tree);
    return { type: "MultiPolygon", coordinates: ex.map(e => [this.ring(e.outer), ...e.holes.map(h => this.ring(h))]) };
  }
}
function run(type, a, b, tree) {
  const c = new C.Clipper(); c.StrictlySimple = true;
  if (a.length) c.AddPaths(a, C.PolyType.ptSubject, true);
  if (b.length) c.AddPaths(b, C.PolyType.ptClip, true);
  const out = tree ? new C.PolyTree() : new C.Paths(); c.Execute(type, out, NZ, NZ); return out;
}
export const union = (a, b = []) => run(ctUnion, a, b);
export const diff = (a, b) => !a.length ? [] : !b.length ? a : run(ctDifference, a, b);
export const inter = (a, b) => !a.length || !b.length ? [] : run(ctIntersection, a, b);
export const area = p => Math.abs(C.JS.AreaOfPolygons ? C.JS.AreaOfPolygons(p) : p.reduce((s, q) => s + C.Clipper.Area(q), 0)) / S / S;
export const isOuter = q => C.Clipper.Orientation(q);
export function offset(p, m) {
  if (!p.length) return [];
  const co = new C.ClipperOffset(2, 0.25 * S); co.AddPaths(p, C.JoinType.jtMiter, C.EndType.etClosedPolygon);
  const out = new C.Paths(); co.Execute(out, m * S); return out;
}
// Linie als Streifen mit Breite w (m)
export function strip(path, w) {
  if (path.length < 2) return [];
  const co = new C.ClipperOffset(2, 0.25 * S); co.AddPath(path, C.JoinType.jtMiter, C.EndType.etOpenSquare);
  const out = new C.Paths(); co.Execute(out, w / 2 * S); return out;
}
// dünne Zipfel entfernen (z. B. Hin- und Rückweg auf derselben Straße)
export const open = (p, m = 4) => offset(offset(p, -m), m);
// schmale Lücken zwischen eigenen Nachbarflächen schließen (gegenüberliegende Straßenseiten)
export const weld = (p, m = 5) => offset(offset(p, m), -m);
export const dropSmall = (p, minM2) => p.filter(q => Math.abs(C.Clipper.Area(q)) / S / S >= minM2);
