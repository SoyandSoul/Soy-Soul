import { COLORS } from "../shared/config.js";
import { api, online, World, rank } from "../shared/backend.js";
import { RevierMap } from "../shared/map.js";
import { LoopEngine, StripBuffer } from "../shared/trail.js";
import { FIELD, FIELD_NAME } from "../shared/field-frankfurt.js";
import { pct, area, dist, ago, monthName, esc } from "../shared/fmt.js";
import { face } from "../shared/social.js";

const $ = s => document.querySelector(s), FC = f => ({ type: "FeatureCollection", features: f });
let key = null; try { key = sessionStorage.getItem("revier.admin"); } catch {}
let st = { roster: [], claims: [], invite: "" }, tab = "players", edit = null, pick = null, found = [];
const world = new World(), map = new RevierMap("map", { center: [8.68, 50.117], zoom: 12 });
window.__admin = { world, map, get st() { return st; } };
let tt; const toast = t => { const e = $("#toast"); e.textContent = t; e.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => e.classList.remove("on"), 4200); };
const ERR = { key: "Der Admin-Schlüssel stimmt nicht.", taken: "Diesen Namen gibt es schon.", name: "Der Name braucht 2 bis 20 Zeichen.", color: "Diese Farbe hat schon jemand.", shape: "Diese Fläche ist zu klein oder liegt außerhalb des Spielfelds.", demo: "In der Demo gibt es keine Codes." };

async function sync(force) {
  clearTimeout(sync.t);
  try {
    const s = await api.admin(key, "state", { since: force ? 0 : world.rev });
    if (!s.ok) { if (s.err === "key") { key = null; login(true); } return; }
    if (world.merge(s)) {
      st = { roster: s.roster, claims: s.claims, invite: s.invite };
      if (s.field && map.fieldRef !== s.field) { map.fieldRef = s.field; map.field(s.field); }
      map.territories(rank([...world.players.values()], world.fieldArea), null); drawInv(); if (!busyInput()) draw();
    }
  } catch (e) { console.warn(e); toast("Keine Verbindung zur Datenbank."); }
  sync.t = setTimeout(() => { if (document.hidden) return; sync(); }, 5000);
}
document.addEventListener("visibilitychange", () => { if (!document.hidden && (key || !online)) sync(); });
const busyInput = () => ["INPUT", "SELECT"].includes(document.activeElement?.tagName) && $("#bd").contains(document.activeElement);
async function act(action, data, msg) {
  try { const r = await api.admin(key, action, data); if (!r.ok) { toast(ERR[r.err] || "Das hat nicht geklappt."); return null; } if (msg) toast(msg); await sync(); draw(); return r; }
  catch (e) { console.warn(e); toast("Keine Verbindung zur Datenbank."); return null; }
}
function login(bad) { $("#login").hidden = false; $("#lerr").hidden = !bad; $("#lerr").textContent = ERR.key; $("#key").focus(); }
$("#login form").onsubmit = async e => {
  e.preventDefault(); const k = $("#key").value.trim().toUpperCase(); $("#lerr").hidden = true;
  try { const r = await api.admin(k, "state", { since: 0 }); if (!r.ok) return login(true); } catch { $("#lerr").textContent = "Keine Verbindung zur Datenbank."; $("#lerr").hidden = false; return; }
  key = k; try { sessionStorage.setItem("revier.admin", k); } catch {} $("#login").hidden = true; $("#key").value = ""; sync(true);
};
function drawInv() {
  $("#inv").innerHTML = online ? `<span>Gruppencode</span><b>${esc(st.invite)}</b><button class="btn sm" data-a="newinv">Neuer Code</button>` : `<span><strong>Demo-Modus.</strong> Alles hier ist simuliert und liegt nur in deinem Browser.</span><button class="btn sm" data-a="demoreset">Demo zurücksetzen</button>`;
}

const P = id => st.roster.find(p => p.id === id);
let show = "loops";
const KIND = { line: "Strecke", walk: "Runde", admin: "von dir vergeben", test: "Testlauf", erase: "freigegeben" };
const opts = sel => st.roster.filter(p => p.active).map(p => `<option value="${p.id}" ${p.id === sel ? "selected" : ""}>${esc(p.name)}</option>`).join("");
const RULE = (id, t, h, list, v) => `<label class="fld"><span>${t}</span><select data-set="${id}">${list.map(([x, l]) => `<option value="${x}" ${+x === +v ? "selected" : ""}>${l}</option>`).join("")}</select><small>${h}</small></label>`;
const VIEW = {
  players: () => !st.roster.length ? `<p class="hint">Noch keine Spieler. Schick deinen Freunden die App und den Gruppencode.</p>` : rank(st.roster, world.fieldArea).map(p => `<div class="pl" style="--c:${p.color}"><div class="l">${face(world, p.id, 30)}<b>${esc(p.name)}</b><span>${p.active ? pct(p.share) : "gesperrt"}</span><button class="btn sm" data-a="edit" data-id="${p.id}">${edit === p.id ? "Zu" : "Bearbeiten"}</button></div>
    <p class="m">${area(p.area)}, ${p.claims} ${p.claims === 1 ? "Runde" : "Runden"}, ${dist(p.len || 0)} unterwegs${p.lastSeen ? `, zuletzt online ${ago(p.lastSeen)}` : ""}</p>
    ${edit === p.id ? `<div class="ed"><label class="fld"><span>Name</span><input type="text" id="eN" maxlength="20" value="${esc(p.name)}"></label><div class="fld"><span>Farbe</span><div class="sws" id="eC">${COLORS.map(c => `<button style="--c:${c}" data-c="${c}" aria-label="Farbe" aria-pressed="${c === p.color}" ${st.roster.some(q => q.id !== p.id && q.color === c) ? "disabled" : ""}></button>`).join("")}</div></div>
      <div class="row"><button class="btn sm main" data-a="save" data-id="${p.id}">Speichern</button><button class="btn sm" data-a="show" data-id="${p.id}">Auf Karte</button><button class="btn sm" data-a="pin" data-id="${p.id}">Neue PIN</button>${p.avatar ? `<button class="btn sm" data-a="nopic" data-id="${p.id}">Bild entfernen</button>` : ""}<button class="btn sm" data-a="block" data-id="${p.id}">${p.active ? "Sperren" : "Entsperren"}</button><button class="btn sm warn" data-a="del" data-id="${p.id}">Löschen</button></div></div>` : ""}</div>`).join(""),
  claims: () => `<p class="hint" style="margin:0 0 10px">Antippen zeigt die Eroberung auf der Karte. Rückgängig baut die Karte so auf, als hätte es sie nie gegeben.</p><label class="fld"><select id="cK" aria-label="Anzeigen"><option value="loops" ${show === "loops" ? "selected" : ""}>Runden</option><option value="lines" ${show === "lines" ? "selected" : ""}>Strecken</option></select></label>` + (st.claims.some(c => (c.kind === "line") === (show === "lines")) ? st.claims.filter(c => (c.kind === "line") === (show === "lines")).map(c => { const p = P(c.player); return `<div class="cl" style="--c:${p ? p.color : "#8796a0"}"><i></i><button class="t" data-a="claim" data-id="${c.id}">${p ? esc(p.name) : "Admin"}, ${area(c.gained || c.size)}<small>${KIND[c.kind] || c.kind}, ${ago(c.at)}</small></button><button class="btn sm" data-a="undo" data-id="${c.id}">Rückgängig</button></div>`; }).join("") : `<p class="hint">Hier ist in diesem Monat noch nichts.</p>`),
  test: () => `<div class="blk"><h2>Weg simulieren</h2><p>Klick einen Weg auf die Karte. Er wird genauso ausgewertet wie in der App, als Strecke und als Runde. So siehst du ohne rauszugehen, welche Fläche dabei herauskommt.</p><label class="fld"><span>Als Spieler</span><select id="tP">${opts(pick)}</select></label><button class="btn main" data-a="walk" ${st.roster.length ? "" : "disabled"}>Weg einzeichnen</button></div>
    <div class="blk"><h2>Fläche direkt vergeben</h2><p>Zum Korrigieren, zum Beispiel wenn das GPS versagt hat.</p><div class="row"><button class="btn" data-a="give" ${st.roster.length ? "" : "disabled"}>Fläche für Spieler zeichnen</button><button class="btn" data-a="free">Fläche freigeben</button></div></div>`,
  rules: () => { const s = world.settings; return (world.v >= 3 ? "" : `<p class="err">Für Strecken fehlt noch das Datenbank-Update: revier.sql im SQL Editor von Supabase ausführen.</p>`) + RULE("stripWidth", "Strecken", "So breit wird der Streifen entlang eines Weges. Gilt für neue Wege. Jeder Spieler kann seine Strecken in der App abschalten.", [[0, "Aus, nur Runden zählen"], [3, "3 m breit"], [5, "5 m breit"], [10, "10 m breit"], [15, "15 m breit"], [20, "20 m breit"], [30, "30 m breit"]], s.stripWidth ?? 15)
    + RULE("maxKmh", "Was zählt", "Schnellere Abschnitte beenden die laufende Spur.", [[300, "Alles, auch Bus, Bahn und Auto"], [35, "Zu Fuß und Fahrrad (bis 35 km/h)"], [14, "Nur zu Fuß und Joggen (bis 14 km/h)"]], s.maxKmh || 300)
    + RULE("minArea", "Kleinste Runde", "Kleinere Runden werden nicht gewertet.", [[500, "500 m², kleiner Häuserblock"], [2000, "2.000 m²"], [5000, "5.000 m², normaler Wohnblock"], [20000, "2 ha"]], s.minArea ?? 500)
    + RULE("maxArea", "Größte Fläche pro Runde", "Schützt davor, dass eine einzige Autofahrt um die Stadt alles entscheidet.", [[0, "Keine Grenze"], [500000, "0,5 km²"], [1000000, "1 km²"], [3000000, "3 km²"], [10000000, "10 km²"]], s.maxArea || 0)
    + RULE("clearMonthly", "Am Monatsanfang", "Der Sieger wird in beiden Fällen gespeichert.", [[1, "Karte leeren, alle starten neu"], [0, "Gebiete behalten"]], s.clearMonthly ?? 1); },
  field: () => `<div class="blk"><h2>${esc(world.fieldName || "")}</h2><p>${area(world.fieldArea || 0)}. Nur Flächen innerhalb zählen. Beim Ändern wird die Karte neu berechnet, Flächen außerhalb fallen weg.</p></div>
    <div class="blk"><h2>Andere Stadt oder Region</h2><form id="fS"><label class="fld"><span>Ort suchen</span><input type="text" id="fQ" placeholder="z. B. Offenbach am Main"></label><button class="btn">Suchen</button></form><div class="res" id="fR">${found.map((f, i) => `<button data-a="fpick" data-i="${i}">${esc(f.display_name)}</button>`).join("")}</div></div>
    <div class="blk"><h2>Eigenes Spielfeld</h2><p>Zeichne die Grenze selbst, zum Beispiel Frankfurt samt Nachbarorten.</p><div class="row"><button class="btn" data-a="fdraw">Grenze zeichnen</button><button class="btn" data-a="freset">Frankfurt wiederherstellen</button></div></div>`,
  month: () => `<div class="blk"><h2>${world.month ? monthName(world.month) : ""}</h2><p>Der Monat endet automatisch. Du kannst ihn auch jetzt beenden, dann zählt der aktuelle Stand als Ergebnis.</p><div class="row"><button class="btn" data-a="close">Jetzt beenden und Sieger speichern</button><button class="btn warn" data-a="reset">Karte leeren ohne Wertung</button></div></div>
    <div class="blk"><h2>Bisherige Sieger</h2>${world.seasons.length ? world.seasons.map(s => `<div class="cl" style="--c:${s.standings[0].color}"><i></i><span>${esc(s.standings[0].name)}<small>${monthName(s.month)}, ${pct(s.standings[0].area / s.total * 100)}</small></span><button class="btn sm warn" data-a="sdel" data-m="${s.month}">Löschen</button></div>`).join("") : `<p>Noch keiner.</p>`}</div>`
    + (online ? `<div class="blk"><h2>Admin-Schlüssel</h2><p>Erzeugt einen neuen Schlüssel, der alte gilt dann nicht mehr.</p><button class="btn" data-a="newkey">Neuen Schlüssel erzeugen</button></div>` : "")
};
function draw() { document.querySelectorAll(".tabs button").forEach(b => b.setAttribute("aria-selected", b.dataset.t === tab)); $("#bd").innerHTML = VIEW[tab](); }
$(".tabs").onclick = e => { const b = e.target.closest("button"); if (b) { tab = b.dataset.t; map.set("claim", FC([])); draw(); $("#bd").scrollTop = 0; } };
$("#bd").addEventListener("change", e => {
  if (e.target.dataset.set) act("settings", { settings: { [e.target.dataset.set]: +e.target.value } }, "Regel gespeichert.");
  if (e.target.id === "cK") { show = e.target.value; draw(); }
  if (e.target.id === "tP") pick = +e.target.value;
});
$("#bd").addEventListener("submit", async e => {
  e.preventDefault(); const q = $("#fQ").value.trim(); if (!q) return;
  try { const r = await (await fetch("https://nominatim.openstreetmap.org/search?format=jsonv2&polygon_geojson=1&polygon_threshold=0.0001&limit=6&accept-language=de&q=" + encodeURIComponent(q))).json();
    found = r.filter(x => /Polygon$/.test(x.geojson?.type)); draw(); if (!found.length) toast("Dazu gibt es keine Gebietsgrenze. Such nach einer Stadt oder einem Stadtteil."); } catch { toast("Die Ortssuche ist gerade nicht erreichbar."); }
});
const player = () => +($("#tP")?.value || pick || st.roster[0]?.id);
document.querySelector(".pan").addEventListener("click", async e => {
  const c = e.target.closest("#eC button"); if (c) { document.querySelectorAll("#eC button").forEach(b => b.setAttribute("aria-pressed", b === c)); return; }
  const b = e.target.closest("[data-a]"); if (!b) return; const id = +b.dataset.id, p = P(id);
  switch (b.dataset.a) {
    case "newinv": if (confirm("Neuen Gruppencode erzeugen? Wer schon mitspielt, bleibt dabei.")) act("new_invite", {}, "Neuer Code ist aktiv."); break;
    case "demoreset": if (confirm("Demo zurücksetzen? Alle Spieler und Flächen der Demo werden neu angelegt.")) { await act("demo_reset", {}); world.rev = 0; sync(true); } break;
    case "edit": edit = edit === id ? null : id; draw(); break;
    case "save": if (await act("player_edit", { id, name: $("#eN").value, color: $("#eC [aria-pressed=true]")?.dataset.c || p.color }, "Gespeichert.")) { edit = null; draw(); } break;
    case "show": { const w = world.players.get(id); w && w.geom ? map.fit(w.geom) : toast("Hat noch keine Fläche."); break; }
    case "pin": if (confirm(`Neue PIN für ${p.name}? Auf allen Geräten muss man sich damit neu anmelden.`)) { const r = await act("player_pin", { id }); if (r) alert(`Neue PIN für ${p.name}: ${r.pin}`); } break;
    case "nopic": if (confirm(`Profilbild von ${p.name} entfernen?`)) act("avatar_delete", { id }, "Bild entfernt."); break;
    case "block": act("player_edit", { id, name: p.name, color: p.color, active: !p.active }, p.active ? "Gesperrt." : "Entsperrt."); break;
    case "del": if (confirm(`${p.name} löschen? Alle Eroberungen verschwinden, die Karte wird neu berechnet. Das lässt sich nicht rückgängig machen.`)) act("player_delete", { id }, "Gelöscht."); break;
    case "claim": { const k = st.claims.find(x => x.id === id); map.set("claim", FC([{ type: "Feature", properties: { color: P(k.player)?.color || "#8796a0" }, geometry: k.geom }])); map.fit(k.geom, 90); break; }
    case "undo": map.set("claim", FC([])); act("claim_delete", { id }, "Rückgängig gemacht."); break;
    case "walk": { const who = player(); startDraw("Klick den Weg entlang", pts => simulate(pts, who), 2); break; }
    case "give": { const who = player(); startDraw(`Klick die Ecken der Fläche für ${P(who).name}`, pts => act("paint", { player: who, ring: pts }, "Fläche vergeben.")); break; }
    case "free": startDraw("Klick die Ecken der Fläche, die wieder frei sein soll", pts => act("paint", { player: null, ring: pts }, "Fläche freigegeben.")); break;
    case "fpick": { const f = found[+b.dataset.i]; map.fit(f.geojson, 40); if (confirm(`„${f.display_name}“ als Spielfeld übernehmen? Flächen außerhalb fallen weg.`)) { await act("field", { name: f.name || f.display_name.split(",")[0], geojson: f.geojson }, "Neues Spielfeld ist aktiv."); found = []; draw(); } break; }
    case "fdraw": startDraw("Klick die Grenze des Spielfelds", pts => { const n = prompt("Wie heißt das Spielfeld?", "Frankfurt und Umgebung"); if (n) act("field", { name: n, geojson: { type: "Polygon", coordinates: [[...pts, pts[0]]] } }, "Neues Spielfeld ist aktiv."); }); break;
    case "freset": if (confirm("Stadtgrenze Frankfurt wieder als Spielfeld nehmen?")) act("field", { name: FIELD_NAME, geojson: FIELD }, "Spielfeld ist wieder Frankfurt."); break;
    case "close": if (confirm("Monat jetzt beenden? Der aktuelle Stand wird als Ergebnis gespeichert.")) act("season_close", {}, "Monat beendet."); break;
    case "reset": if (confirm("Karte leeren? Alle Flächen dieses Monats sind dann weg, ohne Sieger. Das lässt sich nicht rückgängig machen.")) act("season_reset", {}, "Karte geleert."); break;
    case "sdel": if (confirm("Diesen Monatssieger löschen?")) act("season_delete", { month: b.dataset.m }, "Gelöscht."); break;
    case "newkey": if (confirm("Neuen Admin-Schlüssel erzeugen? Der alte gilt dann nicht mehr.")) { const r = await act("new_key", {}); if (r) { key = r.key; try { sessionStorage.setItem("revier.admin", key); } catch {} prompt("Neuer Admin-Schlüssel, bitte notieren:", key); } } break;
  }
});

// ---------- Zeichnen ----------
let dr = null;
function startDraw(text, done, min) { dr = { pts: [], done, min }; $("#dT").textContent = text; $("#draw").hidden = false; map.map.getCanvas().style.cursor = "crosshair"; map.map.doubleClickZoom.disable(); redraw(); }
function endDraw() { dr = null; $("#draw").hidden = true; map.map.getCanvas().style.cursor = ""; map.map.doubleClickZoom.enable(); map.set("draft", FC([])); }
function redraw(cur) {
  const p = dr.pts, l = cur ? [...p, cur] : p;
  map.set("draft", FC([...(l.length > 1 ? [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: l } }] : []), ...p.map(q => ({ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: q } }))]));
  $("#dF").disabled = p.length < (dr.min || 3); $("#dU").disabled = !p.length;
}
map.map.on("click", e => { if (!dr) return; const q = [+e.lngLat.lng.toFixed(6), +e.lngLat.lat.toFixed(6)], l = dr.pts[dr.pts.length - 1]; if (l && l[0] === q[0] && l[1] === q[1]) return; dr.pts.push(q); redraw(); });
map.map.on("mousemove", e => { if (dr && dr.pts.length) redraw([e.lngLat.lng, e.lngLat.lat]); });
$("#dU").onclick = () => { dr.pts.pop(); redraw(); }; $("#dX").onclick = endDraw;
$("#dF").onclick = () => { const d = dr; endDraw(); d.done(d.pts); };
document.addEventListener("keydown", e => { if (!dr) return; if (e.key === "Escape") endDraw(); if (e.key === "Enter" && dr.pts.length >= (dr.min || 3)) $("#dF").click(); });

function simulate(pts, who) {
  const sb = new StripBuffer(); let sum = 0; const lines = async f => { if (world.v >= 3 && (world.settings.stripWidth ?? 15) > 0) for (const l of sb.take(t, f)) { const q = await act("paint", { player: who, line: l }); if (q) sum += q.gained; } };
  const M = 111320, kx = M * Math.cos(pts[0][1] * Math.PI / 180), eng = new LoopEngine({ maxKmh: 1e9 }), P0 = P(who); let i = 0, f = 0, t = Date.now(), n = 0;
  const seg = pts.slice(1).map((b, k) => Math.hypot((b[0] - pts[k][0]) * kx, (b[1] - pts[k][1]) * M)), step = Math.max(10, seg.reduce((a, b) => a + b, 0) / 180);
  const iv = setInterval(async () => {
    f += step; while (i < seg.length && f > seg[i]) f -= seg[i++];
    const end = i >= seg.length, a = pts[Math.min(i, pts.length - 1)], b = pts[Math.min(i + 1, pts.length - 1)], k = end ? 0 : f / seg[i]; t += 5000;
    const r = eng.add(a[1] + (b[1] - a[1]) * k, a[0] + (b[0] - a[0]) * k, 5, t); sb.push(r.s, a[1] + (b[1] - a[1]) * k, a[0] + (b[0] - a[0]) * k, t); map.trail(eng.open(), P0.color);
    if (end) clearInterval(iv); await lines(end || !!r.loop);
    if (r.loop) { n++; const q = await act("paint", { player: who, ring: r.loop, kind: "test" }); if (q) { map.flash(r.loop); toast(`${P0.name} erobert ${area(q.gained)}.`); } }
    if (end) { map.trail([], "#000"); if (!n) toast(`Keine geschlossene Runde. ${P0.name} erobert ${area(sum)} als Strecke.`); }
  }, 30);
}

draw(); if (online && !key) login(); else { await map.ready; sync(true); }
