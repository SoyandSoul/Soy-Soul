/* Zeitachse – Einlesen der Exporte und Aufbereiten eines Tages.
   Tagesformat: { p:[[t,lat,lng]], v:[[von,bis,lat,lng,typ]], a:[[von,bis,art,meter,lat1,lng1,lat2,lng2]] }, Zeiten in Sekunden (Unix). */
"use strict";
const ZA = (() => {
  const sec = s => Math.round((typeof s === "number" ? s : Date.parse(s)) / 1000);
  const two = n => String(n).padStart(2, "0");
  const keyOf = t => { const d = new Date(t * 1000); return d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate()); };
  const dayStart = k => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d).getTime() / 1000; };
  const dayEnd = k => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d + 1).getTime() / 1000; };
  const ok = q => q && isFinite(q[0]) && isFinite(q[1]) && Math.abs(q[0]) <= 90 && Math.abs(q[1]) <= 180 && (q[0] || q[1]);
  const ll = s => { // "50.1°, 8.6°" | "geo:50.1,8.6" | {latLng} | {latitudeE7}
    if (!s) return null;
    if (typeof s === "object") return s.latitudeE7 != null ? E7(s.latitudeE7, s.longitudeE7) : ll(s.latLng || s.LatLng);
    const m = String(s).match(/(-?\d+(?:\.\d+)?)[^\d-]+(-?\d+(?:\.\d+)?)/);
    const q = m && [+m[1], +m[2]]; return ok(q) ? q : null;
  };
  const E7 = (a, b) => { const f = x => (x > 1800000000 ? x - 4294967296 : x) / 1e7; const q = [f(a), f(b)]; return ok(q) ? q : null; };
  const dist = (a, b, c, d) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2), y = Math.sin((d - b) * r / 2);
    return 12742000 * Math.asin(Math.min(1, Math.sqrt(x * x + Math.cos(a * r) * Math.cos(c * r) * y * y))); };
  const mode = s => { s = String(s || "").toUpperCase();
    return /WALK|RUN|FOOT|HIK/.test(s) ? "walk" : /CYCL|BIK/.test(s) && !/MOTOR/.test(s) ? "bike" : /FLY/.test(s) ? "fly" :
      /TRAIN|SUBWAY|TRAM|BUS|RAIL|FERRY|CABLE|FUNIC|GONDOLA|TRANSIT/.test(s) ? "rail" : /VEHICLE|CAR|DRIV|TAXI|MOTOR/.test(s) ? "car" : "other"; };

  function sink() {
    const days = {}, day = t => { const k = keyOf(t); return days[k] || (days[k] = { p: [], v: [], a: [] }); };
    const split = (s, e, f) => { for (let c = s, n = 0; c < e && n < 60; n++) { const x = Math.min(e, dayEnd(keyOf(c))); f(c, x); c = x; } };
    const r5 = x => Math.round(x * 1e5) / 1e5;
    return { days,
      pt(t, q) { if (q && t > 0) day(t).p.push([t, r5(q[0]), r5(q[1])]); },
      visit(s, e, q, type) { if (q && s > 0 && e > s) split(s, e, (x, y) => day(x).v.push([x, y, r5(q[0]), r5(q[1]), type || ""])); },
      act(s, e, m, meters, q, w) { if (!(s > 0 && e > s)) return;
        if (!q || !w) { q = w = null; }
        const at = t => { const f = (t - s) / (e - s); return q ? [r5(q[0] + (w[0] - q[0]) * f), r5(q[1] + (w[1] - q[1]) * f)] : [null, null]; };
        const M = +meters || (q ? dist(q[0], q[1], w[0], w[1]) : 0);
        split(s, e, (x, y) => day(x).a.push([x, y, m, Math.round(M * (y - x) / (e - s)), ...at(x), ...at(y)])); } };
  }

  function json(o, S) {
    const segs = Array.isArray(o) ? o : o.semanticSegments;
    if (Array.isArray(segs)) for (const g of segs) {
      if (!g) continue; const s = sec(g.startTime), e = sec(g.endTime);
      if (g.visit) { if (+g.visit.hierarchyLevel > 0) continue; const c = g.visit.topCandidate || {}; S.visit(s, e, ll(c.placeLocation), c.semanticType); }
      else if (g.activity) { const a = g.activity; S.act(s, e, mode((a.topCandidate || {}).type), a.distanceMeters, ll(a.start), ll(a.end)); }
      if (Array.isArray(g.timelinePath)) for (const p of g.timelinePath)
        S.pt(p.time ? sec(p.time) : s + 60 * (+p.durationMinutesOffsetFromStartTime || 0), ll(p.point));
    }
    if (Array.isArray(o.timelineObjects)) for (const g of o.timelineObjects) {
      const T = d => d ? [sec(d.startTimestamp || +d.startTimestampMs), sec(d.endTimestamp || +d.endTimestampMs)] : [0, 0];
      if (g.placeVisit) { const v = g.placeVisit, l = v.location || {}, [s, e] = T(v.duration); S.visit(s, e, ll(l), l.name || l.semanticType); }
      if (g.activitySegment) { const a = g.activitySegment, [s, e] = T(a.duration); S.act(s, e, mode(a.activityType), a.distance, ll(a.startLocation), ll(a.endLocation));
        const raw = a.simplifiedRawPath && a.simplifiedRawPath.points, way = a.waypointPath && a.waypointPath.waypoints;
        if (raw) raw.forEach(p => S.pt(sec(p.timestamp || +p.timestampMs), E7(p.latE7, p.lngE7)));
        else if (way) way.forEach((p, i) => S.pt(Math.round(s + (e - s) * (i + 1) / (way.length + 1)), E7(p.latE7, p.lngE7))); }
    }
    if (Array.isArray(o.locations)) { let last = 0; for (const p of o.locations) {
      const t = sec(p.timestamp || +p.timestampMs); if (p.accuracy > 200 || Math.abs(t - last) < 30) continue; last = t; S.pt(t, E7(p.latitudeE7, p.longitudeE7)); } }
  }
  function gpx(x, S) {
    const d = new DOMParser().parseFromString(x, "text/xml");
    for (const p of d.getElementsByTagName("trkpt")) { const t = p.getElementsByTagName("time")[0]; if (t) S.pt(sec(t.textContent), ll(p.getAttribute("lat") + "," + p.getAttribute("lon"))); }
  }
  async function unzip(file) { // liest das Verzeichnis am Dateiende, entpackt nur json/gpx
    const size = file.size, tail = new DataView(await file.slice(Math.max(0, size - 66000)).arrayBuffer());
    let i = tail.byteLength - 22; while (i >= 0 && tail.getUint32(i, true) !== 0x06054b50) i--;
    if (i < 0) throw Error("zip");
    const n = tail.getUint16(i + 10, true), len = tail.getUint32(i + 12, true), off = tail.getUint32(i + 16, true);
    const cd = new DataView(await file.slice(off, off + len).arrayBuffer()), out = [];
    for (let k = 0, p = 0; k < n && p + 46 <= cd.byteLength; k++) {
      const m = cd.getUint16(p + 10, true), cs = cd.getUint32(p + 20, true), nl = cd.getUint16(p + 28, true), lo = cd.getUint32(p + 42, true);
      const name = new TextDecoder().decode(new Uint8Array(cd.buffer, p + 46, nl)); p += 46 + nl + cd.getUint16(p + 30, true) + cd.getUint16(p + 32, true);
      if (!/\.(json|gpx)$/i.test(name)) continue;
      const h = new DataView(await file.slice(lo, lo + 30).arrayBuffer()), st = lo + 30 + h.getUint16(26, true) + h.getUint16(28, true), b = file.slice(st, st + cs);
      out.push({ name, text: () => (m === 8 ? new Response(b.stream().pipeThrough(new DecompressionStream("deflate-raw"))) : b).text() });
    }
    return out;
  }
  async function read(file) {
    const S = sink(), head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
    const parts = head[0] === 0x50 && head[1] === 0x4b ? await unzip(file) : [file];
    for (const f of parts) { const t = await f.text(); if (/^\uFEFF?\s*</.test(t)) gpx(t, S); else { let o; try { o = JSON.parse(t.replace(/^\uFEFF/, "")); } catch (e) { continue; } if (o && typeof o === "object") json(o, S); } }
    for (const k in S.days) S.days[k].p.sort((a, b) => a[0] - b[0]);
    return S.days;
  }
  // Zwei Handys am selben Tag: die ausführlichere Aufzeichnung gewinnt, damit der Punkt nicht zwischen beiden springt.
  const weight = d => d.p.length + 5 * (d.v.length + d.a.length);
  const merge = (A, B) => { for (const k in B) if (!A[k] || weight(B[k]) >= weight(A[k])) A[k] = B[k]; return A; };

  function build(k, d) {
    const V = d.v.slice().sort((a, b) => a[0] - b[0]).filter((v, i, l) => !l.slice(0, i).some(w => w[0] <= v[0] && w[1] >= v[1]));
    const A = d.a.slice().sort((a, b) => a[0] - b[0]);
    const T = d.p.filter(p => !V.some(v => p[0] >= v[0] && p[0] <= v[1])).map(p => p.slice());
    for (const a of A) if (a[4] != null && !d.p.some(p => p[0] > a[0] && p[0] < a[1])) T.push([a[0], a[4], a[5]], [a[1], a[6], a[7]]);
    for (const v of V) T.push([v[0], v[2], v[3]], [v[1], v[2], v[3]]);
    T.sort((a, b) => a[0] - b[0]);
    const seg = []; let km = 0;
    for (let i = 0; i + 1 < T.length; i++) {
      const a = T[i], b = T[i + 1], mid = (a[0] + b[0]) / 2, m = dist(a[1], a[2], b[1], b[2]), act = A.find(x => mid >= x[0] && mid <= x[1]);
      const stay = V.some(v => mid >= v[0] && mid <= v[1]) || (m < 60 && b[0] - a[0] > 300);
      if (!stay) km += m; seg.push({ m, stay, mode: act ? act[2] : "other" });
    }
    const sum = A.reduce((s, a) => s + a[3], 0);
    // Abspielkurve: Bewegung läuft gleichmäßig, Aufenthalte werden auf eine halbe Sekunde gerafft.
    const mv = seg.reduce((s, g, i) => s + (g.stay ? 0 : T[i + 1][0] - T[i][0]), 0), len = 6 + Math.min(24, mv / 360), W = [0];
    seg.forEach((g, i) => { const dt = T[i + 1][0] - T[i][0]; W.push(W[i] + (g.stay ? Math.min(.5, dt / 60) : dt / mv * len)); });
    return { k, T, seg, V, A, W, meters: Math.max(sum, km) };
  }
  const idx = (arr, x, f) => { let a = 0, b = arr.length - 1; while (b - a > 1) { const m = (a + b) >> 1; f(arr[m]) <= x ? a = m : b = m; } return a; };
  function at(D, t) { const T = D.T; if (T.length < 2) return { i: 0, q: [T[0][1], T[0][2]] };
    const i = idx(T, t, p => p[0]), a = T[i], b = T[i + 1], f = Math.max(0, Math.min(1, (t - a[0]) / ((b[0] - a[0]) || 1)));
    return { i, q: [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f] }; }
  const t2w = (D, t) => { if (D.T.length < 2) return 0; const i = idx(D.T, t, p => p[0]), a = D.T[i][0], b = D.T[i + 1][0]; return D.W[i] + (D.W[i + 1] - D.W[i]) * Math.max(0, Math.min(1, (t - a) / ((b - a) || 1))); };
  const w2t = (D, w) => { if (D.T.length < 2) return D.T[0][0]; const i = idx(D.W, w, x => x), a = D.W[i], b = D.W[i + 1]; return D.T[i][0] + (D.T[i + 1][0] - D.T[i][0]) * Math.max(0, Math.min(1, (w - a) / ((b - a) || 1))); };

  function demo() { // frei erfundene Tage
    const S = sink(), n = new Date(), D = (o, h, m) => new Date(n.getFullYear(), n.getMonth(), n.getDate() - o, h, m).getTime() / 1000;
    const R = [50.1105, 8.682], P = [50.1003, 8.6722], F = [50.0513, 8.5716], O = [50.1068, 8.7656], M = [48.3538, 11.786], Z = [48.1374, 11.5755];
    const way = (s, e, m, l) => { S.act(s, e, m, 0, l[0], l[l.length - 1]); const a = S.days[keyOf(s)].a.at(-1); let L = [0]; for (let i = 1; i < l.length; i++) L.push(L[i - 1] + dist(...l[i - 1], ...l[i])); a[3] = Math.round(L.at(-1)); l.forEach((q, i) => S.pt(Math.round(s + (e - s) * L[i] / L.at(-1)), q)); };
    S.visit(D(2, 0, 0), D(2, 9, 0), R, "Startpunkt"); way(D(2, 9, 0), D(2, 9, 25), "walk", [R, [50.1092, 8.6822], [50.1069, 8.6815], [50.1052, 8.6782], [50.1035, 8.6741], P]); S.visit(D(2, 9, 25), D(2, 12, 0), P, "Museum");
    way(D(2, 12, 0), D(2, 12, 45), "bike", [P, [50.1035, 8.6741], [50.1062, 8.6865], [50.1068, 8.6985], [50.1035, 8.7165], [50.1072, 8.7365], [50.1121, 8.7522], O]); S.visit(D(2, 12, 45), D(2, 15, 30), O, "Hafen"); way(D(2, 15, 30), D(2, 16, 0), "rail", [O, [50.1038, 8.7605], [50.1043, 8.7212], [50.1068, 8.7021], [50.1137, 8.6852], R]); S.visit(D(2, 16, 0), D(1, 7, 0), R, "Startpunkt");
    way(D(1, 7, 0), D(1, 7, 35), "rail", [R, [50.1072, 8.6643], [50.0951, 8.6365], [50.0815, 8.6358], [50.0685, 8.6062], F]); S.visit(D(1, 7, 35), D(1, 9, 0), F, "Flughafen"); way(D(1, 9, 0), D(1, 9, 55), "fly", [F, [50.03, 8.72], [49.75, 9.5], [49.2, 10.6], [48.62, 11.45], [48.37, 11.65], M]); S.visit(D(1, 9, 55), D(1, 10, 30), M, "Flughafen"); way(D(1, 10, 30), D(1, 11, 15), "car", [M, [48.3345, 11.6632], [48.2512, 11.6351], [48.1893, 11.6148], [48.1612, 11.5872], Z]); S.visit(D(1, 11, 15), D(1, 22, 0), Z, "Innenstadt");
    return S.days;
  }
  return { read, merge, build, at, t2w, w2t, demo, dayStart, dayEnd, keyOf, dist };
})();
