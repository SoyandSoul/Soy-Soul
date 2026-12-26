// Karte: eigener, ruhiger Kartenstil (OpenFreeMap-Kacheln), darauf die Reviere in Spielerfarben.
const ml = window.maplibregl;
const FONT = ["Noto Sans Regular"], BOLD = ["Noto Sans Bold"];
const T = {
  light: { land: "#eef1f0", res: "#e8ecec", green: "#d7e5d3", wood: "#cbdcc7", water: "#b4cedb", build: "#dfe4e5", road: "#ffffff", case: "#d3dadc", minor: "#ffffff", path: "#cfd6d3", rail: "#c2cacd", text: "#4b5a66", halo: "#f6f8f7", mask: "#8796a0", maskO: .34, edge: "#4b5a66" },
  dark: { land: "#1c2630", res: "#202b36", green: "#21352f", wood: "#1f322c", water: "#122536", build: "#263340", road: "#3b4b5a", case: "#141c24", minor: "#304050", path: "#304050", rail: "#33424f", text: "#aebbc6", halo: "#18212a", mask: "#070b10", maskO: .55, edge: "#93a3b1" }
};
const line = ["match", ["geometry-type"], ["LineString", "MultiLineString"], true, false];
const cls = (...c) => ["all", line, ["match", ["get", "class"], c, true, false], ["!=", ["get", "brunnel"], "tunnel"]];
const w = (...s) => ["interpolate", ["exponential", 1.6], ["zoom"], ...s];
const nm = ["coalesce", ["get", "name:de"], ["get", "name"]];

function style(theme) {
  const c = T[theme], v = (id, type, l, paint, extra = {}) => ({ id, type, source: "o", "source-layer": l, paint, ...extra });
  const rd = { "line-cap": "round", "line-join": "round" };
  return { version: 8, glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
    sources: { o: { type: "vector", url: "https://tiles.openfreemap.org/planet", attribution: '<a href="https://openfreemap.org" target="_blank">OpenFreeMap</a> © <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>' } },
    layers: [
      { id: "bg", type: "background", paint: { "background-color": c.land } },
      v("res", "fill", "landuse", { "fill-color": c.res }, { filter: ["==", ["get", "class"], "residential"] }),
      v("wood", "fill", "landcover", { "fill-color": c.wood }, { filter: ["==", ["get", "class"], "wood"] }),
      v("grass", "fill", "landcover", { "fill-color": c.green }, { filter: ["==", ["get", "class"], "grass"] }),
      v("park", "fill", "park", { "fill-color": c.green }),
      v("water", "fill", "water", { "fill-color": c.water }),
      v("river", "line", "waterway", { "line-color": c.water, "line-width": w(10, .5, 16, 4) }),
      v("build", "fill", "building", { "fill-color": c.build, "fill-opacity": ["interpolate", ["linear"], ["zoom"], 14, 0, 15.2, 1] }, { minzoom: 14 }),
      v("rail", "line", "transportation", { "line-color": c.rail, "line-width": w(11, .5, 16, 2) }, { filter: cls("rail", "transit"), minzoom: 11 }),
      v("path", "line", "transportation", { "line-color": c.path, "line-width": w(14, .6, 18, 3), "line-dasharray": [2, 1.4] }, { filter: cls("path", "track"), minzoom: 14 }),
      v("minor-c", "line", "transportation", { "line-color": c.case, "line-width": w(13, 1.2, 15, 5, 18, 21) }, { filter: cls("minor", "service"), layout: rd, minzoom: 13 }),
      v("major-c", "line", "transportation", { "line-color": c.case, "line-width": w(9, 1, 13, 5, 15, 9, 18, 28) }, { filter: cls("primary", "secondary", "tertiary", "trunk", "motorway"), layout: rd }),
      v("minor", "line", "transportation", { "line-color": c.minor, "line-width": w(12, .4, 13, .8, 15, 4, 18, 19) }, { filter: cls("minor", "service"), layout: rd, minzoom: 12 }),
      v("major", "line", "transportation", { "line-color": c.road, "line-width": w(9, .6, 13, 4, 15, 7.6, 18, 26) }, { filter: cls("primary", "secondary", "tertiary", "trunk", "motorway"), layout: rd }),
      { id: "slot", type: "background", paint: { "background-opacity": 0 } },
      v("street", "symbol", "transportation_name", { "text-color": c.text, "text-halo-color": c.halo, "text-halo-width": 1.4 }, { minzoom: 14.5, filter: line, layout: { "symbol-placement": "line", "text-field": nm, "text-font": FONT, "text-size": ["interpolate", ["linear"], ["zoom"], 14, 10.5, 18, 14], "text-rotation-alignment": "map" } }),
      v("place", "symbol", "place", { "text-color": c.text, "text-halo-color": c.halo, "text-halo-width": 1.6 }, { filter: ["match", ["get", "class"], ["suburb", "quarter", "town", "village", "neighbourhood"], true, false], minzoom: 10, maxzoom: 15.5, layout: { "text-field": nm, "text-font": FONT, "text-size": ["interpolate", ["linear"], ["zoom"], 10, 11, 15, 15], "text-padding": 8 } }),
      v("city", "symbol", "place", { "text-color": c.text, "text-halo-color": c.halo, "text-halo-width": 1.8 }, { filter: ["==", ["get", "class"], "city"], maxzoom: 11.5, layout: { "text-field": nm, "text-font": BOLD, "text-size": 16 } })
    ] };
}
const FC = f => ({ type: "FeatureCollection", features: f });
const shade = (hex, k) => "#" + [1, 3, 5].map(i => Math.round(Math.min(255, Math.max(0, k < 0 ? parseInt(hex.slice(i, i + 2), 16) * (1 + k) : parseInt(hex.slice(i, i + 2), 16) + (255 - parseInt(hex.slice(i, i + 2), 16)) * k))).toString(16).padStart(2, "0")).join("");

export class RevierMap {
  constructor(el, { theme = "light", center = [8.682, 50.114], zoom = 12.6 } = {}) {
    this.theme = theme; this.data = {}; this.icons = new Map();
    this.map = new ml.Map({ container: el, style: style(theme), center, zoom, minZoom: 8, maxZoom: 19, attributionControl: false, dragRotate: false, pitchWithRotate: false, fadeDuration: 120 });
    this.map.touchZoomRotate.disableRotation();
    this.map.addControl(new ml.AttributionControl({ compact: true }), "top-left");
    this.map.on("style.load", () => this._layers());
    this.ready = new Promise(r => this.map.once("style.load", r));
  }
  setTheme(t) { if (t === this.theme) return; this.theme = t; this.map.setStyle(style(t), { diff: false }); }
  _layers() {
    const m = this.map, c = T[this.theme], dark = this.theme === "dark";
    for (const id of ["mask", "terr", "names", "trail", "flash", "draft", "claim", "pick"]) m.addSource(id, { type: "geojson", data: this.data[id] || FC([]) });
    for (const [id, img] of this.icons) if (!m.hasImage(id)) m.addImage(id, img, { pixelRatio: 1 });
    const add = l => m.addLayer(l, "slot"), top = l => m.addLayer(l);
    const mine = ["==", ["get", "me"], true];
    add({ id: "terr-f", type: "fill", source: "terr", paint: { "fill-color": ["get", "color"], "fill-opacity": ["case", mine, dark ? .62 : .56, dark ? .46 : .4] } });
    add({ id: "terr-l", type: "line", source: "terr", layout: { "line-join": "round" }, paint: { "line-color": ["get", dark ? "lite" : "deep"], "line-width": ["interpolate", ["linear"], ["zoom"], 10, ["case", mine, 1.4, .8], 15, ["case", mine, 3.4, 2]] } });
    add({ id: "flash-f", type: "fill", source: "flash", paint: { "fill-color": "#ffffff", "fill-opacity": 0, "fill-opacity-transition": { duration: 900 } } });
    add({ id: "mask-f", type: "fill", source: "mask", paint: { "fill-color": c.mask, "fill-opacity": c.maskO } });
    add({ id: "mask-l", type: "line", source: "mask", paint: { "line-color": c.edge, "line-width": 1.6, "line-dasharray": [3, 2] } });
    add({ id: "claim-f", type: "fill", source: "claim", paint: { "fill-color": ["get", "color"], "fill-opacity": .35 } });
    add({ id: "claim-l", type: "line", source: "claim", paint: { "line-color": dark ? "#fff" : "#14202e", "line-width": 2.5 } });
    top({ id: "pick-c", type: "line", source: "pick", layout: { "line-join": "round" }, paint: { "line-color": dark ? "#0d141b" : "#ffffff", "line-width": 7 } });
    top({ id: "pick-l", type: "line", source: "pick", layout: { "line-join": "round" }, paint: { "line-color": dark ? "#ffffff" : "#14202e", "line-width": 3 } });
    top({ id: "trail-c", type: "line", source: "trail", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": dark ? "#0d141b" : "#ffffff", "line-width": 9, "line-opacity": .9 } });
    top({ id: "trail-l", type: "line", source: "trail", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": ["get", "color"], "line-width": 5 } });
    top({ id: "draft-l", type: "line", source: "draft", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": dark ? "#fff" : "#14202e", "line-width": 3, "line-dasharray": [1.6, 1.4] } });
    top({ id: "draft-p", type: "circle", source: "draft", filter: ["==", ["geometry-type"], "Point"], paint: { "circle-radius": 5, "circle-color": "#fff", "circle-stroke-color": "#14202e", "circle-stroke-width": 2.5 } });
    top({ id: "names-t", type: "symbol", source: "names", minzoom: 11, layout: { "text-field": ["get", "name"], "text-font": BOLD, "text-size": ["interpolate", ["linear"], ["zoom"], 11, 11, 15, 16], "icon-image": ["get", "icon"], "icon-size": ["interpolate", ["linear"], ["zoom"], 11, .3, 15, .5], "icon-anchor": "bottom", "text-anchor": ["case", ["==", ["get", "icon"], ""], "center", "top"], "text-optional": true, "symbol-sort-key": ["get", "rank"], "text-padding": 4 }, paint: { "text-color": ["get", dark ? "lite" : "deep"], "text-halo-color": dark ? "#141c24" : "#ffffff", "text-halo-width": 2 } });
  }
  set(id, data) { this.data[id] = data; const s = this.map.getSource(id); if (s) s.setData(data); }

  field(g) {
    if (!g) return;
    const outer = (g.type === "Polygon" ? [g.coordinates] : g.coordinates).map(p => p[0]);
    this.set("mask", FC([{ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[[-30, 30], [50, 30], [50, 72], [-30, 72], [-30, 30]], ...outer] } }]));
    this.bounds = outer.flat().reduce((b, p) => b.extend(p), new ml.LngLatBounds(outer[0][0], outer[0][0]));
  }
  // rundes Kartenzeichen mit Ring in Spielerfarbe
  async avatar(id, src, color) {
    const key = `av-${id}-${color}-${src.length}-${src.slice(-24)}`; if (this.icons.has(key)) return key;
    const im = new Image(); im.src = src; try { await im.decode(); } catch { return null; }
    const n = 96, c = document.createElement("canvas"); c.width = c.height = n; const x = c.getContext("2d");
    x.beginPath(); x.arc(n / 2, n / 2, 46, 0, 7); x.fillStyle = "#fff"; x.fill(); x.beginPath(); x.arc(n / 2, n / 2, 43, 0, 7); x.fillStyle = color; x.fill();
    x.beginPath(); x.arc(n / 2, n / 2, 36, 0, 7); x.clip(); x.drawImage(im, n / 2 - 36, n / 2 - 36, 72, 72);
    const d = x.getImageData(0, 0, n, n); this.icons.set(key, d); if (this.map.getSource("names") && !this.map.hasImage(key)) this.map.addImage(key, d, { pixelRatio: 1 });
    return key;
  }
  territories(players, me) {
    const f = [], n = [];
    players.forEach((p, i) => {
      if (!p.geom || !p.geom.coordinates.length) return;
      const props = { id: p.id, name: p.name, color: p.color, deep: shade(p.color, -.38), lite: shade(p.color, .45), me: p.id === me, rank: i, icon: p.icon || "" };
      f.push({ type: "Feature", properties: props, geometry: p.geom });
      const polys = p.geom.type === "Polygon" ? [p.geom.coordinates] : p.geom.coordinates;
      polys.map(q => [Math.abs(ringArea(q[0])), q[0]]).sort((a, b) => b[0] - a[0]).slice(0, 4).filter((q, k, a) => k === 0 || q[0] > a[0][0] * .25)
        .forEach(q => n.push({ type: "Feature", properties: props, geometry: { type: "Point", coordinates: inside(q[1]) } }));
    });
    this.set("terr", FC(f)); this.set("names", FC(n));
  }
  // ausgewähltes Gebiet oder Stadtteil umranden
  pick(g) { this.set("pick", FC(g ? [{ type: "Feature", properties: {}, geometry: g }] : [])); }
  trail(coords, color) { this.set("trail", FC(coords && coords.length > 1 ? [{ type: "Feature", properties: { color }, geometry: { type: "LineString", coordinates: coords } }] : [])); }
  flash(ring) {
    this.set("flash", FC([{ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[...ring, ring[0]]] } }]));
    if (!this.map.getLayer("flash-f")) return;
    this.map.setPaintProperty("flash-f", "fill-opacity-transition", { duration: 0 }); this.map.setPaintProperty("flash-f", "fill-opacity", .95);
    setTimeout(() => { if (!this.map.getLayer("flash-f")) return; this.map.setPaintProperty("flash-f", "fill-opacity-transition", { duration: 1100 }); this.map.setPaintProperty("flash-f", "fill-opacity", 0); }, 120);
  }
  me(lon, lat, color) {
    if (!this.dot) { const e = document.createElement("div"); e.className = "medot"; this.dot = new ml.Marker({ element: e }).setLngLat([lon, lat]).addTo(this.map); }
    this.dot.getElement().style.setProperty("--c", color); this.dot.setLngLat([lon, lat]);
  }
  fit(geom, pad = 60) {
    const pts = (geom.type === "Polygon" ? [geom.coordinates] : geom.coordinates).flatMap(p => p[0]); if (!pts.length) return;
    this.map.fitBounds(pts.reduce((b, p) => b.extend(p), new ml.LngLatBounds(pts[0], pts[0])), { padding: pad, maxZoom: 16, duration: 700 });
  }
}
function ringArea(r) { let s = 0; for (let i = 0; i < r.length - 1; i++) s += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; return s / 2; }
// Punkt sicher innerhalb der Fläche: Mitte des breitesten waagerechten Schnitts
function inside(r) {
  const ys = r.map(p => p[1]), a = Math.min(...ys), b = Math.max(...ys); let best = [0, r[0]];
  for (const f of [.5, .38, .62, .25, .75]) {
    const y = a + (b - a) * f, xs = [];
    for (let i = 0; i < r.length - 1; i++) { const [p, q] = [r[i], r[i + 1]]; if ((p[1] > y) !== (q[1] > y)) xs.push(p[0] + (y - p[1]) / (q[1] - p[1]) * (q[0] - p[0])); }
    xs.sort((m, n) => m - n); for (let i = 0; i + 1 < xs.length; i += 2) if (xs[i + 1] - xs[i] > best[0]) best = [xs[i + 1] - xs[i], [(xs[i] + xs[i + 1]) / 2, y]];
  }
  return best[1];
}
