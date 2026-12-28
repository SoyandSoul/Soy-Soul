import { COLORS, VERSION, APK_REPO, APK_TAG } from "./shared/config.js";
import { api, online, World } from "./shared/backend.js";
import { RevierMap } from "./shared/map.js";
import { Tracker, native, plugin } from "./shared/tracker.js";
import { pct, area, dist, ago, daysLeft, esc, ink } from "./shared/fmt.js";
import { face, shrink, playerCard, statsTab, sinceCard, chartHover, districts, districtAt, partAt } from "./shared/social.js";

const $ = s => document.querySelector(s), root = document.documentElement;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem("revier." + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem("revier." + k, JSON.stringify(v)); } catch {} } };
const SK = online ? "session" : "session.demo";
let ses = store.get(SK, null), tab = "rank", rows = [], permsOpen = false, update = null;
const world = new World(), tracker = new Tracker();

// ---------- Aussehen ----------
const mq = matchMedia("(prefers-color-scheme: dark)");
const theme = () => { const t = store.get("theme", "auto"); return t === "auto" ? (mq.matches ? "dark" : "light") : t; };
root.dataset.theme = theme();
const map = new RevierMap("map", { theme: theme(), ...(store.get("view", null) || {}) });
window.__revier = { world, tracker, map };
map.map.on("moveend", () => store.set("view", { center: map.map.getCenter().toArray(), zoom: map.map.getZoom() }));
const applyTheme = () => { root.dataset.theme = theme(); map.setTheme(theme()); };
mq.addEventListener("change", applyTheme);
function myColor(c) { root.style.setProperty("--me", c); root.style.setProperty("--meink", ink(c)); }

let tt; function toast(t, win) { const e = $("#toast"); e.textContent = t; e.className = "toast on" + (win ? " win" : ""); clearTimeout(tt); tt = setTimeout(() => e.className = "toast", win ? 5200 : 3600); }

// ---------- Anmelden ----------
let col = COLORS[0];
function drawSw(taken = []) {
  const t = taken.map(c => c.toLowerCase()); if (t.includes(col)) col = COLORS.find(c => !t.includes(c)) || col;
  $("#sws").innerHTML = COLORS.map((c, i) => `<button type="button" style="--c:${c}" data-c="${c}" aria-label="Farbe ${i + 1}" aria-pressed="${c === col}" ${t.includes(c) ? "disabled" : ""}></button>`).join("");
  myColor(col);
}
let taken = [];
$("#sws").onclick = e => { const b = e.target.closest("button"); if (b) { col = b.dataset.c; drawSw(taken); } };
const ERR = { invite: "Der Gruppencode stimmt nicht. Frag den, der dich eingeladen hat.", name: "Der Name braucht 2 bis 20 Zeichen.", pin: "Die PIN braucht mindestens 4 Ziffern.", taken: "Den Namen gibt es schon. Bist du das, prüf deine PIN. Sonst nimm einen anderen Namen.", color: "Diese Farbe ist schon vergeben. Such dir eine andere aus.", locked: "Zu viele falsche PINs. In 10 Minuten geht es wieder.", blocked: "Dieser Spieler ist gesperrt." };
$("#jf").onsubmit = async e => {
  e.preventDefault(); const b = $("#jgo"), er = $("#jerr"); er.hidden = true; b.disabled = true;
  try {
    const r = await api.join({ invite: $("#inv").value, name: $("#nm").value, pin: $("#pin").value, color: col });
    if (r.ok) { ses = { token: r.token, id: r.id }; store.set(SK, ses); world.rev = 0; await enter(true); }
    else { if (r.taken) { taken = r.taken; drawSw(taken); } er.textContent = ERR[r.err] || "Das hat nicht geklappt."; er.hidden = false; }
  } catch { er.textContent = "Keine Verbindung zum Server. Prüf dein Internet und versuch es noch einmal."; er.hidden = false; }
  b.disabled = false;
};
function showJoin() {
  for (const s of ["#sheet", "#side", ".tug"]) $(s).hidden = true;
  $("#join").hidden = false; $("#jInv").hidden = online ? false : true; $("#jDemo").hidden = online;
  if (!online) taken = ["#1f6fe5", "#0f9d6b", "#f2a100", "#8a3ffc"]; drawSw(taken);
}

// ---------- Abgleich ----------
let busy = false, timer = 0, fails = 0;
async function sync() {
  if (!ses || busy) return; busy = true; clearTimeout(timer);
  try {
    const s = await api.sync(ses.token, world.rev);
    if (!s.ok) { if (s.err === "auth") { ses = null; store.set(SK, null); tracker.token = null; busy = false; if (tracker.state.running) tracker.stop(); showJoin(); toast("Bitte melde dich neu an."); return; } throw 0; }
    fails = 0; $("#net").hidden = true;
    const changed = world.merge(s); if (s.now || world.now) world.seen = s.now || world.seen;
    if (changed) { store.set("cfg", 1); render(); configure(); }
    else if (tab === "feed") drawBody();
    await sinceCheck(); askStrips();
  } catch { if (++fails > 1) $("#net").hidden = false; }
  busy = false; if (!document.hidden) timer = setTimeout(sync, fails ? Math.min(30000, 4000 * fails) : 4000);
}
let cfgKey = "";
// Strecken gibt es erst, wenn die Datenbank sie kennt (revier.sql ab v0.3)
const stripW = () => world.v >= 3 ? world.settings.stripWidth ?? 15 : 0, stripsOn = () => stripW() > 0 && store.get("strips", null) === true;
function configure() { const k = JSON.stringify([world.settings, stripsOn()]); if (cfgKey === k) return; cfgKey = k; tracker.configure(ses.token, world.settings, stripsOn()); }
// Einmal fragen: Strecken zeigen den Mitspielern, wo man unterwegs war
function askStrips() {
  if (stripW() <= 0 || store.get("strips", null) !== null || !$("#since").hidden || !$("#ask").hidden) return;
  $("#ask div").innerHTML = `<h2>Jetzt zählt jede Strecke</h2><p>Jeder Weg wird ein ${stripW()} m breiter Streifen in deiner Farbe. Auch hin und zurück auf derselben Straße, auch mit Bus, Bahn oder Auto.</p><p class="note"><b>Das sehen deine Mitspieler dann:</b> welche Wege du genommen hast, wo du losgehst und wo du ankommst. Neue Stücke erscheinen schon nach wenigen Minuten auf der Karte.</p><div class="acts"><button class="btn main" data-s="1">Strecken zählen lassen</button><button class="btn" data-s="0">Nur Runden</button></div><p class="hint">Unter „Mehr“ kannst du das jederzeit ändern.</p>`;
  $("#ask").hidden = false;
}
function setStrips(v) { store.set("strips", v); configure(); drawBody(); toast(v ? "Ab jetzt zählt jede Strecke." : "Nur geschlossene Runden zählen."); }
let hiddenAt = 0, followed = false;
document.addEventListener("visibilitychange", () => { if (document.hidden) { hiddenAt = Date.now(); return; } if (Date.now() - hiddenAt > 180000) followed = false; if (hiddenAt && Date.now() - hiddenAt > 600000) fresh = true; sync(); });
window.addEventListener("online", sync);

function render() {
  rows = world.ranking(); const me = rows.find(r => r.id === world.me); if (me) myColor(me.color);
  if (world.field && map.fieldRef !== world.field) { map.fieldRef = world.field; map.field(world.field); }
  icons(); map.territories(withIcons(), world.me); drawBar(); drawBody(); drawRec(); if (card && !card.busy) drawCard();
}
async function icons() {
  let neu = false; for (const r of rows) { const img = world.avatars.get(r.id), p = world.players.get(r.id); if (!p) continue; if (!img) { if (p.icon) p.icon = ""; continue; }
    const k = await map.avatar(r.id, img, r.color); if (k && icon.get(r.id) !== k) { icon.set(r.id, k); neu = true; } }
   if (neu) map.territories(withIcons(), world.me);
}
const icon = new Map(), withIcons = () => rows.map(r => ({ ...r, icon: world.avatars.has(r.id) ? icon.get(r.id) || "" : "" }));

// ---------- Seit dem letzten Mal ----------
let fresh = true;
const LK = () => "last." + SK + "." + world.me;
async function sinceCheck() {
  const me = rows.find(r => r.id === world.me); if (!me) return; const now = Date.now(), last = store.get(LK(), null);
  if (fresh) {
    fresh = false; if (last && now - last.local > 10 * 60000) try {
      const d = await api.since(ses.token, last.at), h = d.ok && sinceCard(world, last, d);
      if (h) { $("#since div").innerHTML = h; $("#since").hidden = false; $("#since .btn")?.focus({ preventScroll: true }); } else if (d.ok) toast(`Seit deinem letzten Besuch ${ago(last.at)} hat sich bei dir nichts geändert.`);
    } catch (e) { console.warn(e); fresh = true; return; }
  }
  store.set(LK(), { at: world.seen || new Date().toISOString(), local: now, area: me.area, pos: me.pos, month: world.month });
}
$("#ask").onclick = e => { const b = e.target.closest("[data-s]"); if (!b) return; $("#ask").hidden = true; setStrips(b.dataset.s === "1"); };
$("#since").onclick = e => { const b = e.target.closest("[data-s]"); if (e.target.id !== "since" && !b) return; $("#since").hidden = true; askStrips(); if (b && b.dataset.s === "p") openCard(+b.dataset.id); };

// ---------- Spielerkarte ----------
let card = null;
function openCard(id, spot) { if (!world.players.has(id)) return; card = { id, life: false, spot }; openSheet(false); drawCard(); const c = $("#card"); c.hidden = false; c.scrollTop = 0; requestAnimationFrame(() => c.classList.add("on")); map.pick(spot ? spot.geom : null); }
function closeCard() { if (!card) return; card = null; $("#card").classList.remove("on"); map.pick(null); setTimeout(() => { if (!card) $("#card").hidden = true; }, 260); }
function drawCard() { const h = playerCard(world, card.id, card); if (!h) return closeCard(); const c = $("#card"), y = c.scrollTop; c.innerHTML = h; c.scrollTop = y; }
$("#card").onclick = async e => {
  const d = e.target.closest("[data-d]"); if (d) return showDistrict(d.dataset.d);
  const b = e.target.closest("[data-c]"); if (!b || !card) return;
  switch (b.dataset.c) {
    case "close": closeCard(); break; case "m": card.life = false; drawCard(); break; case "l": card.life = true; drawCard(); break;
    case "map": { const p = world.players.get(card.id); closeCard(); if (p.geom) map.fit(p.geom, 90); break; }
    case "pic": $("#file").click(); break;
    case "nopic": if (confirm("Profilbild entfernen?")) savePic(null); break;
  }
};
{ let y0 = null; const c = $("#card"); c.addEventListener("touchstart", e => { y0 = c.scrollTop <= 0 ? e.touches[0].clientY : null; }, { passive: true }); c.addEventListener("touchend", e => { if (y0 != null && e.changedTouches[0].clientY - y0 > 90 && c.scrollTop <= 0) closeCard(); }, { passive: true }); }
document.addEventListener("keydown", e => { if (e.key === "Escape") { closeCard(); $("#since").hidden = true; } });
async function savePic(img) { try { const r = await api.avatar(ses.token, img); if (!r.ok) throw 0; toast(img ? "Profilbild gespeichert. Deine Mitspieler sehen es jetzt." : "Profilbild entfernt."); await sync(); } catch { toast("Das Bild konnte nicht gespeichert werden. Prüf dein Internet und versuch es noch einmal."); } }
$("#file").onchange = async e => { const f = e.target.files[0]; e.target.value = ""; if (!f) return; try { await savePic(await shrink(f)); } catch (x) { toast(x.message); } };
function showDistrict(n) { const d = districts(world).find(x => x.name === n); if (!d) return; closeCard(); openSheet(false); map.pick(d.geom); map.fit(d.geom, 60); }
map.map.on("click", async e => {
  if (!ses || !$("#join").hidden) return; const f = map.map.getLayer("terr-f") && map.map.queryRenderedFeatures([[e.point.x - 4, e.point.y - 4], [e.point.x + 4, e.point.y + 4]], { layers: ["terr-f"] });
  if (!f || !f.length) { closeCard(); map.pick(null); return; }
  const id = f[0].properties.id, { lng, lat } = e.lngLat, part = partAt(world.players.get(id)?.geom, lng, lat); if (!part) return openCard(id);
  const spot = { ...part, where: districtAt(lng, lat), log: null }; openCard(id, spot);
  if (innerWidth < 860) map.map.easeTo({ center: [lng, lat], offset: [0, -innerHeight * .28], duration: 400 });
  try { const r = await api.spot(ses.token, lng, lat); if (r.ok && card && card.spot === spot) { spot.log = r.log; drawCard(); } } catch {}
});
map.map.on("mousemove", e => { map.map.getCanvas().style.cursor = map.map.getLayer("terr-f") && map.map.queryRenderedFeatures(e.point, { layers: ["terr-f"] }).length ? "pointer" : ""; });
function drawBar() {
  const on = rows.filter(r => r.area > 0), bar = $("#bar");
  if (!on.length) { bar.innerHTML = `<p>Noch gehört die Stadt niemandem</p>`; }
  else {
    if (bar.querySelector("p")) bar.innerHTML = "";
    const W = bar.clientWidth || 340; const old = new Map([...bar.children].map(b => [+b.dataset.id, b]));
    on.forEach(r => {
      let b = old.get(r.id); old.delete(r.id); if (!b) { b = document.createElement("button"); b.dataset.id = r.id; }
      bar.append(b);
      b.style.cssText = `--g:${Math.max(r.share, .5)};--c:${r.color};--i:${ink(r.color)}`; b.setAttribute("aria-label", `${r.name}: ${pct(r.share)}`);
      const w = W * r.share / 100; b.className = (r.id === world.me ? "me " : "") + (w < 42 ? "nar" : ""); b.textContent = w > 96 ? `${r.name.slice(0, Math.floor((w - 50) / 8))} ${Math.round(r.share)} %` : `${Math.round(r.share)} %`;
    }); old.forEach(b => b.remove());
  }
  const d = daysLeft(); $("#left").textContent = d <= 1 ? "Letzter Tag des Monats" : `Noch ${d} Tage`;
}
$("#bar").onclick = e => { const b = e.target.closest("button"); if (b) openCard(+b.dataset.id); };

// ---------- Aufzeichnung ----------
const PLAY = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 4.5v15l12-7.5z"/></svg>', PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4.2" height="14" rx="1"/><rect x="13.8" y="5" width="4.2" height="14" rx="1"/></svg>';
let lastOn = null;
function drawRec() {
  const s = tracker.state, g = $("#go"); if (s.running !== lastOn) { lastOn = s.running; g.innerHTML = s.running ? PAUSE : PLAY; g.setAttribute("aria-label", s.running ? "Aufzeichnung pausieren" : "Aufzeichnung starten"); }
  g.classList.toggle("on", s.running && s.mode !== "still");
  let t, u;
  if (s.mode === "sim") { t = "Testlauf"; u = `${dist(s.openLen)} gelaufen`; }
  else if (!s.running) { t = "Aufzeichnung ist aus"; u = native ? "Starten, dann läuft sie im Hintergrund weiter" : "Starten und die Seite offen lassen"; }
  else if (s.mode === "still") { t = "Bereit"; u = "Läuft automatisch weiter, wenn du losgehst"; }
  else if (s.mode === "wait") { t = "Suche GPS"; u = "Draußen geht es am schnellsten"; }
  else { t = s.openLen > 20 ? `${dist(s.openLen)} unterwegs` : "Du bist unterwegs"; u = stripsOn() ? "Jeder Meter zählt. Schließ eine Runde für das ganze Gebiet" : "Kreuze deine Spur, um das Gebiet zu erobern"; }
  if (s.pending) u = `${s.pending} ${s.pending === 1 ? "Eroberung wartet" : "Eroberungen warten"} auf Internet`;
  $("#rT").textContent = t; $("#rS").textContent = u;
}
tracker.addEventListener("state", () => {
  const s = tracker.state; drawRec(); const me = world.players.get(world.me); const c = me ? me.color : col;
  map.trail(s.trail, c); if (s.lat != null) { map.me(s.lon, s.lat, c); if (!followed && s.running && s.mode !== "sim") { followed = true; map.map.easeTo({ center: [s.lon, s.lat], zoom: Math.max(15, map.map.getZoom()) }); } }
  if (tab === "more" && s.perms && JSON.stringify(s.perms) !== permKey) { permKey = JSON.stringify(s.perms); drawBody(); }
});
let permKey = "";
tracker.addEventListener("claim", e => {
  const r = e.detail; if (r.line) { if (r.gained > 0) sync(); return; }   // Strecken laufen still mit
  if (r.ring) map.flash(r.ring);
  if (r.gained > 0) {
    const st = (r.stolen || []).map(x => { const p = world.players.get(x.id); return p ? `${area(x.m2)} von ${p.name}` : ""; }).filter(Boolean);
    const all = st.length === 1 && r.stolen[0].m2 >= r.gained * .97;
    toast(all ? `Erobert: ${st[0]}` : `Erobert: ${area(r.gained)}` + (st.length ? `, davon ${st.join(" und ")}` : ""), true); if (navigator.vibrate) navigator.vibrate([60, 50, 120]);
  } else if (r.why === "outside") toast(`Diese Runde liegt außerhalb von ${world.fieldName}.`);
  else if (r.why === "big") toast("Diese Runde ist größer als erlaubt.");
  else if (r.why === "small") toast("Die Runde war zu klein.");
  else if (!r.why) toast("Runde geschlossen. Das Gebiet gehört dir schon.");
  sync();
});
$("#go").onclick = async () => {
  try {
    if (tracker.state.running) { await tracker.stop(); toast("Aufzeichnung pausiert."); return; }
    if (native) {
      const p = await plugin.checkPerms();
      if (!p.fine) { permsOpen = true; show("more"); openSheet(true); return; }
    }
    followed = false; await tracker.start();
    if (native) { const p = await plugin.checkPerms(); if (!p.always || !p.battery) { permsOpen = true; show("more"); openSheet(true); } }
  } catch (e) { toast(e.message || "Standort nicht verfügbar."); }
};

// ---------- Untere Leiste ----------
function openSheet(o) { root.toggleAttribute("data-open", o); }
const isOpen = () => root.hasAttribute("data-open");
$("#grab").onclick = () => openSheet(!isOpen());
{ let y0 = null; const sh = $("#sheet"); sh.addEventListener("touchstart", e => { y0 = e.target.closest(".body") ? null : e.touches[0].clientY; }, { passive: true });
  sh.addEventListener("touchend", e => { if (y0 == null) return; const d = e.changedTouches[0].clientY - y0; if (Math.abs(d) > 36) openSheet(d < 0); }, { passive: true }); }
function show(t) { tab = t; document.querySelectorAll(".tabs button").forEach(b => b.setAttribute("aria-selected", b.dataset.t === t)); drawBody(true); }
document.querySelector(".tabs").onclick = e => { const b = e.target.closest("button"); if (!b) return; if (isOpen() && tab === b.dataset.t) return openSheet(false); show(b.dataset.t); openSheet(true); closeCard(); };

function drawBody(top) {
  if (!top && !isOpen() && innerWidth < 860 && tab === "stats") return;
  const el = $("#body"), sc = el.scrollTop; el.innerHTML = VIEWS[tab](); el.scrollTop = top ? 0 : sc;
}
const who = id => world.players.get(id);
const VIEWS = {
  rank: () => !rows.length ? "" : rows.map(r => `<button class="rk" data-player="${r.id}" style="--c:${r.color};--w:${rows[0].area ? r.area / rows[0].area * 100 : 0}%"><span class="p">${r.pos}</span>${face(world, r.id, 40)}<span class="n">${esc(r.name)}${r.id === world.me ? " <em>(du)</em>" : ""}</span><span class="s">${pct(r.share)}</span><span class="d"><span>${area(r.area)}</span><span>${pct(r.city)} der Stadt</span></span><span class="b"><i></i></span></button>`).join("") + `<p class="hint">Große Zahl: Anteil an allem, was erobert ist. Klein: Anteil an ${esc(world.fieldName || "")} (${area(world.fieldArea || 0)}).</p>`,
  feed: () => !world.feed.length ? `<p class="empty">Noch hat niemand etwas erobert. Geh los und hol dir das erste Gebiet.</p>` : world.feed.filter(f => who(f.player)).map(f => {
    const p = who(f.player), st = f.stolen.filter(s => who(s.id)), hurt = st.find(s => s.id === world.me), me = f.player === world.me;
    const other = st.filter(s => s !== hurt).map(s => esc(who(s.id).name));
    const tx = hurt ? `${esc(p.name)} hat dir ${area(hurt.m2)} abgenommen` : `${me ? "Du hast" : esc(p.name) + " hat"} ${f.kind === "line" ? `auf ${dist(f.len)} Strecke ` : ""}${area(f.gained)} erobert${other.length ? `, auch von ${other.join(" und ")}` : ""}`;
    return `<button class="ev${hurt ? " hurt" : ""}" data-player="${p.id}">${face(world, p.id, 34)}<span>${tx}</span><time>${ago(f.at)}</time></button>`;
  }).join(""),
  stats: () => statsTab(world),
  more: () => {
    const p = tracker.state.perms || {}, th = store.get("theme", "auto"), me = who(world.me);
    const step = (ok, a, t, h) => `<div class="perm"><span>${t}<small>${h}</small></span>${ok ? "<b>Erledigt</b>" : `<button class="btn sm main" data-perm="${a}">Erlauben</button>`}</div>`;
    return (update ? `<div class="set"><h3>Neue Version verfügbar</h3><p>Einfach über die alte App installieren, dein Spielstand bleibt.</p><button class="btn main" data-a="update">Herunterladen</button></div>` : "")
    + (native ? `<div class="set"><h3>Aufzeichnung im Hintergrund</h3><p>Die App erfasst deinen Standort auch dann, wenn sie geschlossen ist, um deine Runden und Strecken zu erkennen. ${stripsOn() ? "Übertragen werden geschlossene Runden und deine Wege als schmale Streifen." : "Übertragen werden nur geschlossene Runden, dein Weg bleibt auf dem Handy."}</p>${step(p.fine, "fine", "Standort", "Genauen Standort bei Nutzung der App zulassen")}${step(p.notify, "notify", "Hinweis in der Statusleiste", "Zeigt dir, dass aufgezeichnet wird")}${step(p.always, "always", "Immer zulassen", "Damit es nach einem Neustart weiterläuft")}${step(p.battery, "battery", "Akku nicht einschränken", "Sonst beendet Android die Aufzeichnung")}</div>`
      : `<div class="set"><h3>Android-App</h3><p>Im Browser wird nur aufgezeichnet, solange die Seite offen ist. Die App läuft im Hintergrund weiter.</p><a class="btn" style="text-decoration:none;color:inherit" href="https://github.com/${APK_REPO}/releases/download/${APK_TAG}/Revier.apk">App herunterladen</a></div>`)
    + (!online ? `<div class="set"><h3>Testlauf</h3><p>Läuft eine Runde in der Nähe der Kartenmitte für dich ab. So siehst du, wie das Erobern funktioniert.</p><button class="btn" data-a="sim">Testlauf starten</button></div>` : "")
    + (stripW() > 0 ? `<div class="set"><h3>Strecken zählen</h3><p>${stripsOn() ? `An. Jeder Weg wird ein ${stripW()} m breiter Streifen. Deine Mitspieler sehen, wo du unterwegs warst.` : "Aus. Nur geschlossene Runden zählen, niemand sieht deine Wege."}</p><button class="btn sm" data-a="strips">${stripsOn() ? "Ausschalten" : "Einschalten"}</button></div>` : "")
    + `<div class="set"><h3>So geht's</h3><ul>${stripW() > 0 ? `<li>Jeder Weg wird ein ${stripW()} m breiter Streifen, auch hin und zurück.</li>` : ""}<li>Erreichst du deine eigene Spur wieder, gehört dir alles, was du umrundet hast.</li><li>${(world.settings.maxKmh || 300) >= 100 ? "Zu Fuß, mit Rad, Bus, Bahn oder Auto: Alles zählt. In Tunneln fehlt das GPS, dort entsteht nichts." : `Es zählt nur Tempo bis ${world.settings.maxKmh} km/h.`}</li><li>Läufst du durch fremdes Gebiet, nimmst du dir den Streifen. Läufst du drum herum, das Ganze.</li><li>Tipp auf ein Gebiet, um zu sehen, wem es gehört und wer es vorher hatte.</li><li>Am Monatsende gewinnt, wer am meisten hält.${world.settings.clearMonthly ? " Danach startet die Karte leer." : ""}</li></ul></div>`
    + `<div class="set"><h3>Darstellung</h3><select id="th" aria-label="Darstellung"><option value="auto">Wie das Gerät</option><option value="light">Hell</option><option value="dark">Dunkel</option></select></div>`
    + `<div class="set"><div class="mine">${face(world, world.me, 52)}<div><h3>${me ? esc(me.name) : ""}</h3><button class="lnk" data-a="me">Profil und Bild ändern</button></div></div><p>Version ${VERSION}${tracker.state.build ? ` (App ${tracker.state.build})` : ""}</p><button class="btn sm" data-a="logout">Abmelden</button></div>`;
  }
};
for (const t of ["pointermove", "pointerdown"]) $("#body").addEventListener(t, e => { if (e.target.closest("#cht")) chartHover(world, e); });
$("#body").addEventListener("change", e => { if (e.target.id === "th") { store.set("theme", e.target.value); applyTheme(); } });
new MutationObserver(() => { const t = $("#th"); if (t) t.value = store.get("theme", "auto"); }).observe($("#body"), { childList: true });
$("#body").onclick = async e => {
  const f = e.target.closest("[data-player]"); if (f) return openCard(+f.dataset.player);
  const di = e.target.closest("[data-d]"); if (di) return showDistrict(di.dataset.d);
  const pm = e.target.closest("[data-perm]"); if (pm) { await plugin.requestPerm({ what: pm.dataset.perm }); const p = await plugin.checkPerms(); if (pm.dataset.perm === "fine" && p.fine && !tracker.state.running) await tracker.start(); return tracker.pull(); }
  const a = e.target.closest("[data-a]"); if (!a) return;
  if (a.dataset.a === "logout") { if (!confirm("Abmelden? Mit Name und PIN kommst du wieder rein.")) return; await tracker.stop(); if (native) await plugin.forget(); ses = null; store.set(SK, null); location.reload(); }
  if (a.dataset.a === "strips") return setStrips(!stripsOn());
  if (a.dataset.a === "me") return openCard(world.me);
  if (a.dataset.a === "sim") simRun();
  if (a.dataset.a === "update") window.open(update, "_system");
};
async function simRun() {
  const { ROUTES } = await import("./shared/demo-routes.js"), c = map.map.getCenter();
  const ctr = r => { let x = 0, y = 0; for (const p of r.pts) { x += p[0]; y += p[1]; } return Math.hypot((x / r.pts.length - c.lng) * .64, y / r.pts.length - c.lat); };
  const near = ROUTES.slice().sort((a, b) => ctr(a) - ctr(b)).slice(0, 4), r = near[Math.floor(Math.random() * near.length)];
  openSheet(false); map.fit({ type: "Polygon", coordinates: [r.pts] }, 80); setTimeout(() => tracker.simulate(r.pts), 800);
}
window.__revier.sim = simRun;
$("#bField").onclick = () => map.bounds && map.map.fitBounds(map.bounds, { padding: { top: 90, bottom: 180, left: innerWidth >= 860 ? 400 : 20, right: 20 }, duration: 700 });
$("#bLoc").onclick = () => {
  const s = tracker.state; if (s.lat != null) return map.map.easeTo({ center: [s.lon, s.lat], zoom: Math.max(15.5, map.map.getZoom()) });
  if (native) return $("#go").click();
  navigator.geolocation && navigator.geolocation.getCurrentPosition(p => { tracker.set({ lat: p.coords.latitude, lon: p.coords.longitude }); map.map.easeTo({ center: [p.coords.longitude, p.coords.latitude], zoom: 15.5 }); }, () => toast("Standort ist nicht erlaubt oder gerade nicht verfügbar."));
};

async function checkUpdate() {
  if (!native || !tracker.state.build || Date.now() - store.get("upd", 0) < 6 * 3600e3) return;
  try { const r = await (await fetch(`https://api.github.com/repos/${APK_REPO}/releases/tags/${APK_TAG}`)).json(); store.set("upd", Date.now());
    const b = +(/Build (\d+)/.exec(r.name || "") || [])[1]; if (b > tracker.state.build) { update = `https://github.com/${APK_REPO}/releases/download/${APK_TAG}/Revier.apk`; toast("Neue Version verfügbar, unter „Mehr“."); } } catch {}
}

async function enter(first) {
  $("#join").hidden = true; for (const s of ["#sheet", "#side", ".tug"]) $(s).hidden = false; $("#demo").hidden = online;
  show("rank"); drawRec(); await sync();
  if (first && world.players.size) { const lead = rows[0]; if (lead && lead.geom) map.map.easeTo({ center: [8.688, 50.117], zoom: 12.9 }); if (native) { permsOpen = true; show("more"); openSheet(true); } }
  api.startBots(() => sync()); setTimeout(checkUpdate, 5000);
}
await map.ready;
if (ses) enter(); else {
  showJoin();
  import("./shared/field-frankfurt.js").then(m => map.field(m.FIELD));
}
