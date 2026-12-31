"use strict";
{
const $ = id => document.getElementById(id), SALT = "c4422e395365293e23a83e64bb063572", HASH = "0b1a127d6de7773f64191ff518e783c60a564cc8d113486b1ad7041f0f7856b5";
const MODE = { walk: ["Zu Fuß", "#16a37b"], bike: ["Fahrrad", "#d99a00"], rail: ["Bahn, Bus", "#3b7de0"], car: ["Auto", "#ff6b4a"], fly: ["Flug", "#9a5be0"], other: ["Unterwegs", "#ff6b4a"] };
const SPEED = [.5, 1, 2, 5, 20], FSPEED = [5, 20, 50, 100];
const TYPE = { HOME: "Zuhause", INFERRED_HOME: "Zuhause", WORK: "Arbeit", INFERRED_WORK: "Arbeit", SEARCHED_ADDRESS: "Gesuchter Ort", UNKNOWN: "Aufenthalt", ALIASED_LOCATION: "Gespeicherter Ort" };
const dark = matchMedia("(prefers-color-scheme:dark)").matches; if (dark) document.documentElement.dataset.ui = "dark";
let key, store = { days: {}, names: {} }, isDemo = false, keys = [], D = null, t = 0, playing = false, speed = 1, follow = true, chain = false, showAll = false;
let COL, film = null, cache = {}, wake = null;
let map, me, styleOk = false, lastTrail = 0, month, naming, z = 12, held = 0;
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
const km = m => m < 950 ? Math.round(m / 10) * 10 + " m" : (m / 1000).toLocaleString("de", { maximumFractionDigits: m < 1e5 ? 1 : 0 }) + " km";
const hm = s => new Date(s * 1000).toLocaleTimeString("de", { hour: "2-digit", minute: "2-digit" });
const dur = s => { const m = Math.round(s / 60); return m < 60 ? m + " min" : Math.floor(m / 60) + " h" + (m % 60 ? " " + m % 60 + " min" : ""); };
const el = (tag, txt, cls) => { const e = document.createElement(tag); if (txt != null) e.textContent = txt; if (cls) e.className = cls; return e; };

/* Speicher: verschlüsselt in IndexedDB */
const db = (rw, f) => new Promise((res, rej) => { const o = indexedDB.open("zeitachse", 1); o.onupgradeneeded = () => o.result.createObjectStore("s"); o.onerror = () => rej(o.error);
  o.onsuccess = () => { const x = o.result.transaction("s", rw), r = f(x.objectStore("s")); x.oncomplete = () => { o.result.close(); res(r.result); }; x.onerror = x.onabort = () => rej(x.error); }; });
async function save() { if (isDemo) return; const iv = crypto.getRandomValues(new Uint8Array(12)), c = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(store))); await db("readwrite", s => s.put({ iv, c }, "d")); }
async function load() { const r = await db("readonly", s => s.get("d")); if (r) store = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: r.iv }, key, r.c))); }

/* Mitgelieferte Wege: wege.bin ist mit einem zufälligen 256-Bit-Schlüssel verschlüsselt, der nur im persönlichen Link hinter # steht. */
const PACK = "2026-12-31", linkKey = (location.hash.match(/^#s=([\w-]{43})$/) || [])[1];
async function loadPack() {
  if (!linkKey || store.pack === PACK) return "";
  let b; try { const r = await fetch("wege.bin?v=" + PACK); if (!r.ok) throw 0; b = await r.arrayBuffer(); } catch (e) { return "Deine Wege konnten nicht geladen werden. Prüf die Verbindung und lade die Seite neu."; }
  try {
    const k = await crypto.subtle.importKey("raw", Uint8Array.from(atob(linkKey.replace(/-/g, "+").replace(/_/g, "/") + "="), c => c.charCodeAt(0)), "AES-GCM", false, ["decrypt"]);
    const d = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(0, 12) }, k, b.slice(12));
    ZA.merge(store.days, JSON.parse(await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream("gzip"))).text()));
  } catch (e) { return "Dein persönlicher Link passt nicht zu den gespeicherten Wegen. Öffne ihn noch einmal vollständig."; }
  store.pack = PACK;
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); await save(); } catch (e) { /* wird beim nächsten Öffnen erneut geladen */ }
  return "";
}

/* Sperre */
let code = "", busy = false;
["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "Löschen"].forEach(k => { const b = el(k ? "button" : "span", k, k.length > 1 ? "t" : ""); if (k) b.onclick = () => press(k); $("keys").append(b); });
const onKey = e => { if (/^\d$/.test(e.key)) press(e.key); else if (e.key === "Backspace") press("Löschen"); };
addEventListener("keydown", onKey);
function dots() { [...$("dots").children].forEach((d, i) => d.classList.toggle("on", i < code.length)); }
async function press(k) {
  if (busy) return; code = k.length > 1 ? code.slice(0, -1) : code + k; dots(); if (code.length < 4) return;
  busy = true; $("lockMsg").textContent = "Wird geprüft …";
  try {
    const raw = await crypto.subtle.importKey("raw", new TextEncoder().encode(code), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", iterations: 600000, salt: Uint8Array.from(SALT.match(/../g), h => parseInt(h, 16)) }, raw, 512);
    if (hex(await crypto.subtle.digest("SHA-256", bits.slice(0, 32))) !== HASH) { $("lockMsg").textContent = "Falscher Code"; $("dots").classList.remove("shake"); void $("dots").offsetWidth; $("dots").classList.add("shake"); }
    else { key = await crypto.subtle.importKey("raw", bits.slice(32), "AES-GCM", false, ["encrypt", "decrypt"]); removeEventListener("keydown", onKey);
      let bad = ""; try { await load(); } catch (e) { bad = "Die gespeicherten Wege ließen sich nicht lesen. Bitte lade die Datei noch einmal."; }
      if (linkKey && store.pack !== PACK) $("lockMsg").textContent = "Deine Wege werden geladen …";
      bad = await loadPack() || (Object.keys(store.days).length ? "" : bad);
      $("lock").remove(); start(bad); return; }
  } catch (e) { $("lockMsg").textContent = "Dieser Browser unterstützt die Verschlüsselung nicht."; }
  code = ""; dots(); busy = false;
}

/* Karte */
function start(bad) {
  map = new maplibregl.Map({ container: "map", style: "https://tiles.openfreemap.org/styles/" + (dark ? "dark" : "positron"), center: [10.2, 51], zoom: 5, attributionControl: false, dragRotate: false, pitchWithRotate: false });
  map.touchZoomRotate.disableRotation(); map.addControl(new maplibregl.AttributionControl({ compact: true }), "top-left");
  me = new maplibregl.Marker({ element: el("div", null, "me") });
  const stop = e => { if (e.originalEvent && follow) { follow = false; press2(); } }; map.on("dragstart", stop); map.on("zoomstart", stop);
  map.on("load", () => { const none = { type: "FeatureCollection", features: [] }, col = COL = ["match", ["get", "m"], ...Object.entries(MODE).flatMap(([k, v]) => k === "other" ? [] : [k, v[1]]), MODE.other[1]], round = { "line-cap": "round", "line-join": "round" };
    for (const s of ["all", "day", "trail", "stay"]) map.addSource(s, { type: "geojson", data: none });
    map.addLayer({ id: "all", type: "line", source: "all", layout: round, paint: { "line-color": dark ? "#7fb2dd" : "#17324d", "line-width": 2, "line-opacity": .3 } });
    map.addLayer({ id: "day", type: "line", source: "day", layout: round, paint: { "line-color": col, "line-width": 3, "line-opacity": .3 } });
    map.addLayer({ id: "trail", type: "line", source: "trail", layout: round, paint: { "line-color": col, "line-width": 5 } });
    map.addLayer({ id: "stay", type: "circle", source: "stay", paint: { "circle-radius": 7, "circle-color": dark ? "#15212d" : "#fff", "circle-stroke-width": 3, "circle-stroke-color": dark ? "#eff3f6" : "#17324d" } });
    map.on("click", "stay", e => { stopPlay(); seek(e.features[0].properties.t); });
    styleOk = true; if (D) drawDay(); drawAll(); });
  $("top").hidden = false; keys = Object.keys(store.days).sort();
  if (keys.length) { open(keys.at(-1)); if (bad) dataSheet(bad); } else dataSheet(bad);
  requestAnimationFrame(frame);
}
const fc = f => ({ type: "FeatureCollection", features: f });
const line = (c, m) => ({ type: "Feature", properties: { m }, geometry: { type: "LineString", coordinates: c } });
function lines(D, end) { const out = []; let cur, m; const n = end ? end.i : D.seg.length;
  for (let i = 0; i <= n && i < D.seg.length; i++) { const g = D.seg[i], a = D.T[i], b = i === n && end ? [0, ...end.q] : D.T[i + 1]; if (g.stay) { cur = null; continue; }
    if (!cur || m !== g.mode) { cur = [[a[2], a[1]]]; m = g.mode; out.push(line(cur, m)); } cur.push([b[2], b[1]]); } return out; }
function drawDay() { map.getSource("day").setData(fc(lines(D))); map.getSource("stay").setData(fc(D.V.map(v => ({ type: "Feature", properties: { t: v[0] }, geometry: { type: "Point", coordinates: [v[3], v[2]] } })))); lastTrail = 0; show(true); }
function drawAll() { if (styleOk) map.getSource("all").setData(fc(showAll ? keys.flatMap(k => lines(built(k))) : [])); }
const padB = () => $("panel").hidden ? 0 : $("panel").offsetHeight;
function fit(list) { const b = new maplibregl.LngLatBounds(); list.forEach(q => b.extend([q[2], q[1]])); if (!b.isEmpty()) map.fitBounds(b, { padding: { top: 135, left: 40, right: 40, bottom: padB() + 40 }, maxZoom: 15, duration: 700 }); held = performance.now() + 750; }

const built = k => cache[k] || (cache[k] = ZA.build(k, store.days[k]));
const sNum = n => String(n).replace(".", ",") + "×";

/* Jahr im Schnelldurchlauf: alle Tage hintereinander, gefahrene Wege bleiben stehen */
function startFilm(year) {
  const days = keys.filter(k => k.startsWith(year) && built(k).T.length > 1); if (!days.length || !styleOk) return;
  const pre = [0], m = [0]; days.forEach((k, i) => { pre.push(pre[i] + built(k).W.at(-1)); m.push(m[i] + built(k).meters); });
  film = { year, days, pre, m, i: 0, back: speed }; speed = 20; follow = true; showAll = false;
  $("panel").classList.remove("open"); moreText(); document.body.classList.add("film");
  map.getSource("all").setData(fc(days.flatMap((k, i) => lines(built(k)).map(f => (f.properties.d = i, f)))));
  map.setPaintProperty("all", "line-color", COL); map.setPaintProperty("all", "line-opacity", .5);
  for (const x of ["day", "stay"]) map.getSource(x).setData(fc([]));
  $("seek").max = pre.at(-1); $("seek").setAttribute("aria-label", "Stelle im Jahr");
  $("band").replaceChildren(...days.flatMap((k, i) => { if (!i || k.slice(0, 7) === days[i - 1].slice(0, 7)) return []; const b = el("i"); b.style.cssText = `left:${pre[i] / pre.at(-1) * 100}%;width:2px;background:var(--mute)`; return [b]; }));
  filmDay(0); fastCam(0, true); playing = true; held = performance.now() + 500; press2();
}
function filmDay(i) { film.i = i; D = built(film.days[i]); t = D.T[0][0]; map.setFilter("all", ["<", ["get", "d"], i]);
  const k = film.days[i]; $("dName").textContent = "Jahr " + film.year; $("dSub").textContent = "Tag " + (i + 1) + " von " + film.days.length;
  film.label = new Date(ZA.dayStart(k) * 1000).toLocaleDateString("de", { day: "numeric", month: "long" }); }
function filmSeek(w) { let i = film.days.length - 1; while (i && film.pre[i] > w) i--; filmDay(i); t = ZA.w2t(D, w - film.pre[i]); show(true); if (follow) fastCam(0, true); }
function endFilm() { if (!film) return; speed = film.back; film = null; playing = false; follow = true; document.body.classList.remove("film"); $("seek").setAttribute("aria-label", "Uhrzeit");
  map.setFilter("all", null); map.setPaintProperty("all", "line-color", dark ? "#7fb2dd" : "#17324d"); map.setPaintProperty("all", "line-opacity", .3); drawAll(); press2(); }
const boxOf = D => D.box || (D.box = D.T.reduce((b, p) => { const c = maplibregl.MercatorCoordinate.fromLngLat([p[2], p[1]]); return [Math.min(b[0], c.x), Math.min(b[1], c.y), Math.max(b[2], c.x), Math.max(b[3], c.y)]; }, [1, 1, 0, 0]));
// Ruhige Kamera für hohes Tempo: zeigt den ganzen Tag und das, was in der nächsten Sekunde kommt.
function fastCam(dt, snap) {
  const L = film ? film.days : chain ? keys : [D.k], i0 = L.indexOf(D.k); let b = boxOf(D).slice(), left = 1.2 * speed - (D.W.at(-1) - ZA.t2w(D, t));
  for (let i = i0 + 1; i < L.length && i < i0 + 12 && left > 0; i++) { const N = built(L[i]); if (!N.T.length) continue; const c = boxOf(N); b = [Math.min(b[0], c[0]), Math.min(b[1], c[1]), Math.max(b[2], c[2]), Math.max(b[3], c[3])]; left -= N.W.at(-1); }
  const h = innerHeight - padB() - 80, zt = Math.max(1.5, Math.min(13, Math.log2(Math.min(innerWidth * .72 / Math.max(1e-7, b[2] - b[0]), h * .8 / Math.max(1e-7, b[3] - b[1])) / 512)));
  const f = snap ? 1 : 1 - Math.exp(-dt * 3), z0 = map.getZoom(), zn = z0 + (zt - z0) * f, c = maplibregl.MercatorCoordinate.fromLngLat(map.getCenter());
  const off = (innerHeight / 2 - (80 + h / 2)) / (512 * 2 ** zn), tx = (b[0] + b[2]) / 2, ty = (b[1] + b[3]) / 2 + off;
  map.jumpTo({ zoom: zn, center: new maplibregl.MercatorCoordinate(c.x + (tx - c.x) * f, c.y + (ty - c.y) * f).toLngLat() });
}

/* Tag */
const nameKey = v => v[2].toFixed(3) + "," + v[3].toFixed(3);
const place = v => store.names[nameKey(v)] || TYPE[String(v[4]).toUpperCase().replace(/^TYPE_/, "")] || v[4] || "Aufenthalt";
function open(k, keep) {
  endFilm(); D = built(k); if (!D.T.length) { delete store.days[k]; keys = keys.filter(x => x !== k); return keys.length ? open(keys.at(-1)) : dataSheet("Darin sind keine Orte."); }
  $("year").textContent = "Jahr " + k.slice(0, 4) + " abspielen";
  t = D.T[0][0]; const i = keys.indexOf(k), d = new Date(ZA.dayStart(k) * 1000);
  $("panel").hidden = false; $("demoTag").hidden = !isDemo; $("prev").disabled = i < 1; $("next").disabled = i >= keys.length - 1;
  $("dName").textContent = d.toLocaleDateString("de", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  $("dSub").textContent = km(D.meters) + " · " + D.V.length + (D.V.length === 1 ? " Ort" : " Orte");
  const s0 = ZA.dayStart(k), L = ZA.dayEnd(k) - s0; $("seek").max = L;
  $("band").replaceChildren(...D.seg.flatMap((g, i) => { if (g.stay) return []; const b = el("i"), a = D.T[i][0], e = D.T[i + 1][0]; b.style.cssText = `left:${(a - s0) / L * 100}%;width:${Math.max(.4, (e - a) / L * 100)}%;background:${MODE[g.mode][1]}`; return [b]; }));
  list(); if (styleOk) drawDay(); show(true); me.addTo(map); if (!keep) fit(D.T); else if (follow) { const q = ZA.at(D, t).q; map.jumpTo({ center: [q[1], q[0]] }); }
}
function list() {
  const it = [...D.V.map(v => ({ s: v[0], e: v[1], v })), ...D.A.map(a => ({ s: a[0], e: a[1], a }))].sort((x, y) => x.s - y.s);
  $("list").replaceChildren(...it.map(x => { const r = el("div", null, "r"), b = el("button"), i = el("i"), w = el("span");
    i.style.background = x.a ? MODE[x.a[2]][1] : "var(--ink)"; w.append(el("b", x.a ? MODE[x.a[2]][0] + ", " + km(x.a[3]) : place(x.v)), el("small", hm(x.s) + " bis " + hm(x.e))); b.append(i, w, el("small", dur(x.e - x.s))); b.onclick = () => { stopPlay(); seek(x.s); }; r.append(b);
    if (x.v) { const n = el("button", "Benennen", "ren"); n.onclick = () => { naming = x.v; $("name").value = store.names[nameKey(x.v)] || ""; $("nameS").hidden = false; $("name").focus(); }; r.append(n); } return r; }));
  if (!it.length) $("list").append(el("p", "Für diesen Tag gibt es nur Wegpunkte, keine erkannten Orte."));
}
function show(force) {
  const p = ZA.at(D, t), now = performance.now(); me.setLngLat([p.q[1], p.q[0]]);
  if (styleOk && (force || now - lastTrail > 40)) { lastTrail = now; map.getSource("trail").setData(fc(lines(D, p))); }
  if (film) { const w = ZA.t2w(D, t), W = D.W.at(-1) || 1; $("clock").textContent = film.label; $("seek").value = film.pre[film.i] + w;
    $("now").textContent = km(film.m[film.i] + (film.m[film.i + 1] - film.m[film.i]) * w / W); return; }
  $("clock").textContent = hm(t); $("seek").value = t - ZA.dayStart(D.k);
  const v = D.V.find(v => t >= v[0] && t < v[1]), g = D.seg[p.i]; $("now").textContent = v ? place(v) : g && !g.stay ? MODE[g.mode][0] : "";
}
function seek(x) { t = Math.max(D.T[0][0], Math.min(D.T.at(-1)[0], x)); show(true); if (follow) { const q = ZA.at(D, t).q; map.easeTo({ center: [q[1], q[0]], offset: [0, -padB() / 2 + 30], duration: 300 }); held = performance.now() + 320; } }

/* Abspielen */
const ICON = { play: '<svg class="i"><path d="M8 5l11 7-11 7z"/></svg>', pause: '<svg class="i"><path d="M7 5h3v14H7zM14 5h3v14h-3z"/></svg>' };
function press2() { $("play").innerHTML = playing ? ICON.pause : ICON.play; $("play").setAttribute("aria-label", playing ? "Anhalten" : "Abspielen"); $("follow").setAttribute("aria-pressed", follow); $("chain").setAttribute("aria-pressed", chain); $("all").setAttribute("aria-pressed", showAll); $("speed").textContent = sNum(speed);
  if (playing && !wake && navigator.wakeLock) { wake = navigator.wakeLock.request("screen").catch(() => null); } else if (!playing && wake) { wake.then(l => l && l.release().catch(() => {})); wake = null; } }
document.addEventListener("visibilitychange", () => { wake = null; if (!document.hidden) press2(); });
function stopPlay() { playing = false; press2(); }
let last = 0;
function frame(now) {
  const dt = Math.min(.1, (now - last) / 1000); last = now; requestAnimationFrame(frame);
  if (!D || !playing || now < held) return;
  let w = ZA.t2w(D, t) + dt * speed, end = D.W.at(-1);
  if (film) {
    while (w >= end && film.i < film.days.length - 1) { w -= end; filmDay(film.i + 1); end = D.W.at(-1); }
    if (w >= end) { t = D.T.at(-1)[0]; map.setFilter("all", null); show(true); stopPlay(); if (follow) fit(film.days.flatMap(k => built(k).T)); return; }
    t = ZA.w2t(D, w); show(); if (follow) fastCam(dt); return;
  }
  if (w >= end) { t = D.T.at(-1)[0]; show(true); const n = keys[keys.indexOf(D.k) + 1]; if (chain && n) open(n, true); else stopPlay(); return; }
  t = ZA.w2t(D, w); show();
  if (follow && speed >= 20) fastCam(dt); else if (follow) { // Ausschnitt richtet sich danach, wie weit es in den nächsten Sekunden geht
    const q = ZA.at(D, t).q, a = ZA.at(D, ZA.w2t(D, Math.max(0, w - 1.2 * speed))).q, b = ZA.at(D, ZA.w2t(D, Math.min(end, w + 1.2 * speed))).q, m = Math.max(250, ZA.dist(...a, ...b));
    const px = Math.min(innerWidth, innerHeight - padB()) * .55, zt = Math.max(3, Math.min(15.5, Math.log2(40075016 * Math.cos(q[0] * Math.PI / 180) * px / (512 * m))));
    z = map.getZoom() + (zt - map.getZoom()) * (1 - Math.exp(-dt * 2));
    const o = map.project([q[1], q[0]]), cx = innerWidth / 2, cy = (innerHeight - padB() + 60) / 2, f = 1 - Math.exp(-dt * 6);
    map.jumpTo({ zoom: z, center: map.unproject([cx + (o.x - cx) * f, innerHeight / 2 + (o.y - cy) * f]) });
  }
}
$("play").onclick = () => { if (film) { if (!playing && film.i === film.days.length - 1 && t >= D.T.at(-1)[0] - 1) filmDay(0); } else if (!playing && t >= D.T.at(-1)[0] - 1) { const n = keys[keys.indexOf(D.k) + 1]; if (chain && n) open(n, true); else t = D.T[0][0]; } playing = !playing; press2(); };
$("speed").onclick = () => { const S = film ? FSPEED : SPEED; speed = S[(S.indexOf(speed) + 1) % S.length]; press2(); };
$("follow").onclick = () => { follow = !follow; if (film) { if (follow && !playing) fastCam(0, true); } else if (follow) seek(t); else fit(D.T); press2(); };
$("chain").onclick = () => { chain = !chain; press2(); };
$("all").onclick = () => { showAll = !showAll; drawAll(); if (showAll) { stopPlay(); follow = false; fit(keys.flatMap(k => built(k).T)); } press2(); };
$("year").onclick = () => startFilm(D.k.slice(0, 4)); $("quit").onclick = () => open(D.k);
$("seek").oninput = e => { stopPlay(); if (film) return filmSeek(+e.target.value); seek(ZA.dayStart(D.k) + +e.target.value); };
const step = n => { const k = keys[keys.indexOf(D.k) + n]; if (k) { open(k); } };
$("prev").onclick = () => D && step(-1); $("next").onclick = () => D && step(1);
function moreText() { const o = $("panel").classList.contains("open"); $("more").textContent = o ? "Tagesablauf ausblenden" : "Tagesablauf zeigen"; $("more").setAttribute("aria-expanded", o); }
$("more").onclick = () => { $("panel").classList.toggle("open"); moreText(); };

/* Kalender */
$("cal").onclick = () => { if (!D) return; month = D.k.slice(0, 7); drawCal(); $("calS").hidden = false; };
const moveM = n => { const [y, m] = month.split("-").map(Number); month = ZA.keyOf(new Date(y, m - 1 + n, 1) / 1000).slice(0, 7); drawCal(); };
$("mPrev").onclick = () => moveM(-1); $("mNext").onclick = () => moveM(1);
function drawCal() {
  const [y, m] = month.split("-").map(Number), first = new Date(y, m - 1, 1); $("mName").textContent = first.toLocaleDateString("de", { month: "long", year: "numeric" });
  $("mPrev").disabled = month <= keys[0].slice(0, 7); $("yearC").textContent = "Jahr " + y + " abspielen"; $("yearC").disabled = !keys.some(k => k.startsWith(y)); $("yearC").onclick = () => { $("calS").hidden = true; startFilm(String(y)); };
  $("mNext").disabled = month >= keys.at(-1).slice(0, 7);
  const out = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map(x => el("span", x)); for (let i = 0; i < (first.getDay() + 6) % 7; i++) out.push(el("span"));
  for (let d = 1; d <= new Date(y, m, 0).getDate(); d++) { const k = month + "-" + String(d).padStart(2, "0"), b = el("button", d), x = store.days[k]; b.disabled = !x;
    if (x) { const M = built(k).meters; b.className = "has" + (k === D.k ? " sel" : ""); b.style.setProperty("--p", Math.min(60, 8 + 13 * Math.log2(1 + M / 3000)) + "%"); b.append(el("small", Math.round(M / 1000) + " km")); b.onclick = () => { $("calS").hidden = true; stopPlay(); open(k); }; } out.push(b); }
  $("grid").replaceChildren(...out);
}

/* Daten */
function dataSheet(msg) { stopPlay(); if (film) open(D.k); const n = isDemo ? 0 : keys.length; $("err").hidden = !msg; $("err").textContent = msg || ""; $("have").hidden = !n; $("have").textContent = n + (n === 1 ? " Tag ist" : " Tage sind") + " in diesem Browser gespeichert."; $("dataH").textContent = n ? "Deine Daten" : "Deine Wege laden"; $("wipe").hidden = !n; $("wipe").textContent = "Alle Daten in diesem Browser löschen"; $("demo").hidden = !!keys.length; $("dataX").hidden = !keys.length; $("dataS").hidden = false; }
$("menu").onclick = () => dataSheet(); $("pick").onclick = () => $("file").click();
$("file").onchange = async e => {
  const files = [...e.target.files]; if (!files.length) return; $("pick").disabled = true; $("pick").textContent = "Wird eingelesen …"; await new Promise(r => setTimeout(r, 60));
  let got = {}, msg = "";
  try { for (const f of files) ZA.merge(got, await ZA.read(f)); if (!Object.keys(got).length) msg = "In dieser Datei sind keine Wege. Ein Google-Takeout enthält nur die Einstellungen der Zeitachse, du brauchst den Export direkt vom Handy."; }
  catch (x) { msg = "Die Datei ließ sich nicht lesen. Ist der Export vollständig gespeichert?"; }
  if (!msg) { if (isDemo) { isDemo = false; store = { days: {}, names: {} }; } ZA.merge(store.days, got); cache = {}; keys = Object.keys(store.days).sort();
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); await save(); } catch (x) { msg = "Die Wege sind geladen, konnten aber nicht dauerhaft gespeichert werden."; } drawAll(); open(keys.at(-1)); }
  $("pick").disabled = false; $("pick").textContent = "Datei auswählen"; e.target.value = ""; if (msg) dataSheet(msg); else $("dataS").hidden = true;
};
$("demo").onclick = () => { isDemo = true; store = { days: ZA.demo(), names: {} }; cache = {}; keys = Object.keys(store.days).sort(); $("dataS").hidden = true; open(keys[0]); };
$("wipe").onclick = async e => { if (e.target.dataset.sure !== "1") { e.target.dataset.sure = "1"; e.target.textContent = "Wirklich löschen? Noch einmal tippen"; return; } await db("readwrite", s => s.delete("d")); history.replaceState(null, "", location.pathname); location.reload(); };
$("nameOk").onclick = async () => { const n = $("name").value.trim(), k = nameKey(naming); if (n) store.names[k] = n; else delete store.names[k]; $("nameS").hidden = true; list(); show(); try { await save(); } catch (e) { dataSheet("Der Name konnte nicht gespeichert werden."); } };
document.querySelectorAll("[data-close]").forEach(b => b.onclick = () => { b.closest(".sheet").hidden = true; delete $("wipe").dataset.sure; });
press2();
}
