// Profilbild, Spielerkarte, Statistik, Abzeichen und „Seit dem letzten Mal“.
import { pct, area, dist, ago, monthName, esc, ink } from "./fmt.js";
import { Geo, inter, area as m2 } from "./geo.js";
import { DISTRICTS } from "./districts-frankfurt.js";

export function face(world, id, size = 40) {
  const p = world.players.get(id) || { name: "?", color: "#8796a0" }, img = world.avatars.get(id);
  return `<span class="face" style="--c:${p.color};--i:${ink(p.color)};--z:${size}px">${img ? `<img src="${img}" alt="">` : esc([...p.name][0].toUpperCase())}</span>`;
}

// Bild quadratisch zuschneiden, verkleinern und neu speichern (entfernt auch Aufnahmeort und andere Bilddaten)
export async function shrink(file) {
  const url = URL.createObjectURL(file), im = new Image(); im.src = url;
  try { await im.decode(); } catch { URL.revokeObjectURL(url); throw new Error("Dieses Bild lässt sich nicht öffnen. Nimm ein JPG oder PNG."); }
  const s = Math.min(im.naturalWidth, im.naturalHeight), c = document.createElement("canvas"); c.width = c.height = 192; const x = c.getContext("2d");
  x.fillStyle = "#fff"; x.fillRect(0, 0, 192, 192); x.imageSmoothingQuality = "high";
  // bei Hochformat etwas oberhalb der Mitte zuschneiden, dort ist meist das Gesicht
  x.drawImage(im, (im.naturalWidth - s) / 2, (im.naturalHeight - s) * .38, s, s, 0, 0, 192, 192); URL.revokeObjectURL(url);
  for (const q of [.84, .7, .55, .4]) { const d = c.toDataURL("image/jpeg", q); if (d.length < 40000) return d; }
  return c.toDataURL("image/jpeg", .3);
}

// ---------- Stadtteile ----------
let geo = null, base = null, cache = { rev: -1 };
export function districts(world) {
  if (cache.rev === world.rev) return cache.list;
  if (!geo) { geo = new Geo(8.63, 50.12); base = DISTRICTS.map(d => { const p = geo.fromGeoJSON(d.geom), xs = p.flat().map(q => q.X), ys = p.flat().map(q => q.Y); return { name: d.name, geom: d.geom, p, size: m2(p), box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] }; }); }
  const list = base.map(d => ({ name: d.name, geom: d.geom, size: d.size, own: [], taken: 0 }));
  for (const pl of world.players.values()) {
    if (!pl.geom) continue; const parts = geo.fromGeoJSON(pl.geom).map(q => { let a = 1e15, b = 1e15, c = -1e15, e = -1e15; for (const v of q) { if (v.X < a) a = v.X; if (v.Y < b) b = v.Y; if (v.X > c) c = v.X; if (v.Y > e) e = v.Y; } return { q, box: [a, b, c, e] }; });
    base.forEach((d, i) => {
      const near = parts.filter(t => t.box[0] <= d.box[2] && t.box[2] >= d.box[0] && t.box[1] <= d.box[3] && t.box[3] >= d.box[1]).map(t => t.q); if (!near.length) return;
      const a = m2(inter(near, d.p)); if (a >= 100) { list[i].own.push({ id: pl.id, m2: a }); list[i].taken += a; }
    });
  }
  for (const d of list) { d.own.sort((a, b) => b.m2 - a.m2); d.king = d.own.length ? d.own[0].id : null; }
  cache = { rev: world.rev, list }; return list;
}
export const districtAt = (lon, lat) => (DISTRICTS.find(d => d.geom.coordinates.some(p => hit(p[0], lon, lat))) || {}).name;
function hit(r, x, y) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; }
export function partAt(geom, lon, lat) {
  if (!geom) return null; const p = (geom.type === "Polygon" ? [geom.coordinates] : geom.coordinates).find(q => hit(q[0], lon, lat) && !q.slice(1).some(h => hit(h, lon, lat))); if (!p) return null;
  const g = new Geo(lon, lat), a = r => { const q = g.path(r); let s = 0; for (let i = 0; i < q.length - 1; i++) s += q[i].X * q[i + 1].Y - q[i + 1].X * q[i].Y; return Math.abs(s / 2) / 1e4; };
  return { geom: { type: "Polygon", coordinates: p }, m2: a(p[0]) - p.slice(1).reduce((s, h) => s + a(h), 0) };
}

// ---------- Statistik ----------
export function total(world, id, life) {
  const s = world.stats.get(id); if (!s) return {}; if (!life) return s.m;
  const o = {}; for (const k of new Set([...Object.keys(s.m), ...Object.keys(s.l || {})])) o[k] = k === "best" ? Math.max(s.m[k] || 0, (s.l || {})[k] || 0) : (s.m[k] || 0) + ((s.l || {})[k] || 0); return o;
}
const crown = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 18.5h18L22 7l-5.4 4L12 4 7.4 11 2 7z"/></svg>';

const BADGE = [
  ["1", "Erste Runde", "Eine Runde schließen", (s) => [s.rounds, 1]],
  ["10", "Warmgelaufen", "10 Runden schließen", (s) => [s.rounds, 10]],
  ["50", "Dauerläufer", "50 Runden schließen", (s) => [s.rounds, 50]],
  ["5 ha", "Großer Bogen", "Eine Runde mit mindestens 5 ha", (s) => [s.best / 1e4, 5]],
  ["50 ha", "Riesenrunde", "Eine Runde mit mindestens 50 ha", (s) => [s.best / 1e4, 50]],
  ["1 km²", "Landnahme", "Insgesamt 1 km² erobern", (s) => [s.gained / 1e6, 1]],
  ["Klau", "Langfinger", "Anderen insgesamt 10 ha abnehmen", (s) => [s.stolen / 1e4, 10]],
  ["42", "Marathon", "42 km unterwegs sein", (s) => [s.len / 1000, 42.195]],
  ["7 T", "Dranbleiber", "An 7 Tagen etwas erobern", (s) => [s.days, 7]],
  ["5 Uhr", "Frühaufsteher", "Eine Runde zwischen 4 und 7 Uhr", (s) => [s.early, 1]],
  ["Nacht", "Nachteule", "Eine Runde zwischen 22 und 4 Uhr", (s) => [s.night, 1]],
  ["Krone", "Stadtteilkönig", "In einem Stadtteil am meisten halten", (s, x) => [x.kings, 1]],
  ["5 St", "Rumgekommen", "Gebiet in 5 Stadtteilen halten", (s, x) => [x.quarters, 5]],
  ["Sieg", "Monatssieger", "Einen Monat gewinnen", (s) => [s.wins || 0, 1]]
];
export function badges(world, id) {
  const s = { rounds: 0, best: 0, gained: 0, stolen: 0, len: 0, days: 0, early: 0, night: 0, ...total(world, id, true) }, d = districts(world);
  const x = { kings: d.filter(q => q.king === id).length, quarters: d.filter(q => q.own.some(o => o.id === id)).length };
  return BADGE.map(([t, name, how, f]) => { const [v, goal] = f(s, x); return { t, name, how, v: v || 0, goal, ok: v >= goal }; });
}
const badge = (b, c) => `<div class="bdg${b.ok ? "" : " no"}" style="--c:${c}"><svg viewBox="0 0 64 60" aria-hidden="true"><path d="M6 20 36 5l22 19-8 29-37 3z"/><text x="32" y="38" text-anchor="middle" font-size="${b.t.length > 4 ? 13 : b.t.length > 2 ? 16 : 22}">${b.t}</text></svg><b>${b.name}</b><small>${b.ok ? b.how : `${b.how}. ${b.goal > 1 ? `Stand: ${(Math.min(b.v, b.goal)).toLocaleString("de-DE", { maximumFractionDigits: b.v < 10 && b.v % 1 ? 1 : 0 })} von ${b.goal.toLocaleString("de-DE", { maximumFractionDigits: 0 })}` : ""}`}</small></div>`;
const cell = (v, l) => `<div><b>${v}</b><span>${l}</span></div>`;

// ---------- Spielerkarte ----------
export function playerCard(world, id, { life = false, spot = null } = {}) {
  const r = world.ranking().find(p => p.id === id); if (!r) return "";
  const me = id === world.me, s = { rounds: 0, best: 0, stolen: 0, lost: 0, len: 0, days: 0, gained: 0, ...total(world, id, life) }, st = world.stats.get(id) || {}, d = districts(world);
  const kings = d.filter(q => q.king === id).sort((a, b) => b.own[0].m2 - a.own[0].m2), bs = badges(world, id), show = me ? bs : bs.filter(b => b.ok);
  const duel = (a, b) => (world.duels.find(x => x.a === a && x.b === b) || { m2: 0 }).m2, won = duel(world.me, id), lost = duel(id, world.me), top = Math.max(won, lost, 1), mine = world.players.get(world.me);
  const nm = p => { const q = world.players.get(p); return p === world.me ? "Du" : q ? esc(q.name) : "ehemaliger Spieler"; };
  return `<div class="ph" style="--c:${r.color};--i:${ink(r.color)}">${me ? `<button class="fbtn" data-c="pic" aria-label="Profilbild ändern">${face(world, id, 72)}<i>${CAM}</i></button>` : face(world, id, 72)}<div><h2>${esc(r.name)}${me ? " <em>(du)</em>" : ""}</h2><p>${r.area ? `Platz ${r.pos} mit ${pct(r.share)}` : "Noch ohne Gebiet"}</p></div><button class="x" data-c="close" aria-label="Schließen">${X}</button></div>`
    + `<div class="pb">` + (spot ? `<div class="spot"><h3>Dieses Gebiet${spot.where ? ` in ${esc(spot.where)}` : ""}</h3><p>${area(spot.m2)}${spot.log && spot.log[0] ? `, zuletzt abgelaufen ${ago(spot.log[0].at)}` : ""}</p>${spot.log && spot.log.length > 1 ? `<ol>${spot.log.map(l => `<li>${l.player ? face(world, l.player, 22) : ""}<span>${l.player ? nm(l.player) : "Vom Admin freigegeben"}</span><time>${ago(l.at)}</time></li>`).join("")}</ol>` : ""}</div>` : "")
    + `<div class="seg" role="group" aria-label="Zeitraum"><button data-c="m" aria-pressed="${!life}">Dieser Monat</button><button data-c="l" aria-pressed="${life}">Insgesamt</button></div>`
    + `<div class="grid">${life ? cell(area(s.gained), "erobert") : cell(area(r.area), "Fläche jetzt")}${cell(s.rounds, s.rounds === 1 ? "Runde" : "Runden")}${cell(area(s.best), "größte Runde")}${cell(area(s.stolen), "anderen abgenommen")}${cell(area(s.lost), "an andere verloren")}${cell(dist(s.len), "unterwegs")}${cell(s.days, s.days === 1 ? "aktiver Tag" : "aktive Tage")}${life ? cell(s.wins || 0, "Monatssiege") : cell(pct(r.city), "der Stadt")}${life ? cell(kings.length, "Stadtteile geführt") : cell(st.parts || 0, "Gebiete")}</div>`
    + (!me && (won || lost) ? `<h3>Du gegen ${esc(r.name)}</h3><p class="hint">Diesen Monat gegenseitig abgenommen</p><div class="vs" style="--a:${mine.color};--b:${r.color}"><div><i style="width:${won / top * 100}%;background:var(--a)"></i></div><span>Du ${area(won)}</span><div><i style="width:${lost / top * 100}%;background:var(--b)"></i></div><span>${esc(r.name)} ${area(lost)}</span></div>` : "")
    + (kings.length ? `<h3>Führt in</h3><p class="kings">${kings.slice(0, 8).map(k => `<button data-d="${esc(k.name)}">${crown}${esc(k.name)}</button>`).join("")}</p>` : "")
    + (show.length ? `<h3>Abzeichen${me ? ` (${bs.filter(b => b.ok).length} von ${bs.length})` : ""}</h3><div class="bdgs">${show.map(b => badge(b, r.color)).join("")}</div>` : "")
    + `<div class="acts">${r.area ? `<button class="btn" data-c="map">Gebiet zeigen</button>` : ""}${me ? `<button class="btn" data-c="pic">${world.avatars.has(id) ? "Bild ändern" : "Profilbild hinzufügen"}</button>${world.avatars.has(id) ? `<button class="btn warn" data-c="nopic">Bild entfernen</button>` : ""}` : ""}</div></div>`;
}
const X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>', CAM = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 4 7.4 6H4a1.6 1.6 0 0 0-1.6 1.6v10A1.6 1.6 0 0 0 4 19.2h16a1.6 1.6 0 0 0 1.6-1.6v-10A1.6 1.6 0 0 0 20 6h-3.4L15 4zm3 4.6a4 4 0 1 1 0 8 4 4 0 0 1 0-8z"/></svg>';

// ---------- Reiter „Statistik“ ----------
export function statsTab(world) {
  const rows = world.ranking(), all = rows.reduce((a, r) => a + r.area, 0), d = districts(world), taken = d.filter(q => q.king).sort((a, b) => b.taken / b.size - a.taken / a.size);
  const best = (k) => rows.map(r => ({ r, v: (total(world, r.id) || {})[k] || 0 })).sort((a, b) => b.v - a.v)[0];
  const rec = [["Größte Runde", best("best"), area], ["Meiste Runden", best("rounds"), v => v], ["Am meisten abgenommen", best("stolen"), area], ["Am meisten verloren", best("lost"), area], ["Weiteste Strecke", best("len"), dist]].filter(x => x[1] && x[1].v > 0);
  return `<div class="big"><b>${pct(world.fieldArea ? all / world.fieldArea * 100 : 0)}</b><span>von ${esc(world.fieldName || "")} erobert, ${area(all)}</span></div>`
    + `<h3 class="sec">Verlauf im ${world.month ? new Date(world.month + "-15").toLocaleDateString("de-DE", { month: "long" }) : "Monat"}</h3>${chart(world, rows)}`
    + (rec.length ? `<h3 class="sec">Rekorde diesen Monat</h3>` + rec.map(([t, x, f]) => `<button class="rec1" data-player="${x.r.id}">${face(world, x.r.id, 34)}<span>${t}<small>${esc(x.r.name)}</small></span><b>${f(x.v)}</b></button>`).join("") : "")
    + `<h3 class="sec">Stadtteile</h3>` + (taken.length ? taken.map(q => `<button class="dst" data-d="${esc(q.name)}"><span class="n">${esc(q.name)}</span><span class="v">${pct(q.taken / q.size * 100)}</span><span class="sb">${q.own.map(o => `<i style="width:${o.m2 / q.size * 100}%;background:${world.players.get(o.id).color}"></i>`).join("")}</span><span class="k">${crown}${q.king === world.me ? "Du führst" : `${esc(world.players.get(q.king).name)} führt`}</span></button>`).join("") : "") + `<p class="hint">${46 - taken.length ? `${46 - taken.length} von 46 Stadtteilen sind noch ganz frei.` : "In jedem Stadtteil hält schon jemand ein Gebiet."}</p>`
    + `<h3 class="sec">Bisherige Sieger</h3>` + (!world.seasons.length ? `<p class="empty">Der erste Sieger steht am Monatsende fest.</p>` : world.seasons.map(s => `<div class="mon"><h3>${monthName(s.month)}</h3>${s.standings.slice(0, 5).map((p, i) => `<div><span>${i + 1}. ${esc(p.name)}</span><span>${pct(p.area / s.total * 100)}</span></div>`).join("")}</div>`).join(""));
}
// Fläche je Spieler und Tag; Linien in Spielerfarbe, Namen stehen an den Linienenden
function chart(world, rows) {
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" }), H = world.history.filter(h => h[0] <= today); const days = [...new Set([...H.map(h => h[0]), today])].sort();
  const from = new Date(days[0] + "T12:00"), n = Math.round((new Date(today + "T12:00") - from) / 864e5) + 1; if (n < 2) return `<p class="empty">Ab morgen siehst du hier, wie sich die Gebiete entwickeln.</p>`;
  const key = i => { const t = new Date(from); t.setDate(t.getDate() + i); return t.toLocaleDateString("sv-SE"); }, ser = rows.filter(r => r.area > 0 || H.some(h => h[1] === r.id && h[2] > 0)).slice(0, 8).map(r => { let v = 0; const pts = []; for (let i = 0; i < n; i++) { const h = H.find(q => q[0] === key(i) && q[1] === r.id); if (h) v = h[2]; if (i === n - 1) v = r.area; pts.push(v); } return { r, pts }; });
  const max = Math.max(...ser.flatMap(s => s.pts), 1), unit = max >= 2e6 ? [1e6, "km²"] : max >= 2e4 ? [1e4, "ha"] : [1, "m²"], raw = max / unit[0] / 3, p10 = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(k => k * p10).find(k => k >= raw), top = Math.ceil(max / unit[0] / step) * step;
  const W = 360, Hh = 190, L = 36, R = 74, T = 18, B = 22, x = i => L + i / (n - 1) * (W - L - R), y = v => Hh - B - v / unit[0] / top * (Hh - T - B), ticks = []; for (let t = 0; t <= top + 1e-9; t += step) ticks.push(t);
  const ends = ser.map(s => ({ s, y: y(s.pts[n - 1]) })).sort((a, b) => a.y - b.y); ends.forEach((e, i) => { if (i && e.y < ends[i - 1].y + 14) e.y = ends[i - 1].y + 14; }); const over = ends.length ? ends[ends.length - 1].y - (Hh - B + 4) : 0; if (over > 0) ends.forEach(e => e.y -= over);
  const lab = i => new Date(key(i) + "T12:00").toLocaleDateString("de-DE", { day: "numeric", month: "numeric" }), nf = v => v.toLocaleString("de-DE", { maximumFractionDigits: 1 });
  world.chart = { n, ser, x, W, L, R, lab };
  return `<div class="cht" id="cht"><svg viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Fläche je Spieler und Tag"><g class="grid">${ticks.map(t => `<line x1="${L}" x2="${W - R}" y1="${y(t * unit[0])}" y2="${y(t * unit[0])}"/><text x="${L - 6}" y="${y(t * unit[0]) + 4}" text-anchor="end">${nf(t)}</text>`).join("")}<text x="${L - 6}" y="9" text-anchor="end">${unit[1]}</text><text x="${L}" y="${Hh - 5}">${lab(0)}</text><text x="${W - R}" y="${Hh - 5}" text-anchor="end">heute</text></g><line class="cur" id="cur" y1="${T}" y2="${Hh - B}" hidden/>${ser.slice().reverse().map(s => `<path d="M${s.pts.map((v, i) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join("L")}" stroke="${s.r.color}" class="${s.r.id === world.me ? "me" : ""}"/><circle cx="${x(n - 1)}" cy="${y(s.pts[n - 1])}" r="4" fill="${s.r.color}"/>`).join("")}${ends.map(e => `<text class="nm" x="${W - R + 9}" y="${e.y + 4}">${esc(e.s.r.name.length > 9 ? e.s.r.name.slice(0, 8) + "…" : e.s.r.name)}</text>`).join("")}</svg><div class="tip" id="tip" hidden></div></div>`;
}
export function chartHover(world, ev) {
  const c = world.chart, el = document.getElementById("cht"); if (!c || !el) return; const b = el.getBoundingClientRect(), vx = (ev.clientX - b.left) / b.width * c.W, i = Math.max(0, Math.min(c.n - 1, Math.round((vx - c.L) / (c.W - c.L - c.R) * (c.n - 1))));
  const cur = document.getElementById("cur"), tip = document.getElementById("tip"); cur.removeAttribute("hidden"); cur.setAttribute("x1", c.x(i)); cur.setAttribute("x2", c.x(i));
  tip.hidden = false; tip.innerHTML = `<b>${i === c.n - 1 ? "Heute" : c.lab(i)}</b>${c.ser.map(s => ({ s, v: s.pts[i] })).sort((a, b) => b.v - a.v).map(q => `<span><i style="background:${q.s.r.color}"></i>${esc(q.s.r.name)}<em>${area(q.v)}</em></span>`).join("")}`;
  const px = c.x(i) / c.W * b.width; tip.style.left = Math.max(0, Math.min(b.width - tip.offsetWidth, px > b.width / 2 ? px - tip.offsetWidth - 10 : px + 10)) + "px";
}

// ---------- „Seit dem letzten Mal“ ----------
export function sinceCard(world, last, d) {
  const me = world.ranking().find(r => r.id === world.me); if (!me) return null;
  const list = (l) => l.filter(x => world.players.has(x.id) && x.m2 >= 100).slice(0, 5).map(x => `<li>${face(world, x.id, 30)}<span>${esc(world.players.get(x.id).name)}</span><b>${area(x.m2)}</b></li>`).join("");
  if (last.month !== world.month) {
    const s = world.seasons[0], i = s ? s.standings.findIndex(p => p.id === world.me) : -1, w = s && s.standings[0]; if (!w) return null;
    return `<h2>${esc(w.id === world.me ? "Du hast" : w.name + " hat")} den ${monthName(s.month)} gewonnen</h2><p>${i > 0 ? `Du bist auf Platz ${i + 1} gelandet, mit ${pct(s.standings[i].area / s.total * 100)}.` : i === 0 ? `Mit ${pct(w.area / s.total * 100)} von allem, was erobert war.` : ""} ${me.area ? "Die neue Runde läuft schon." : "Die Karte ist wieder leer. Hol dir das erste Gebiet."}</p><button class="btn main" data-s="ok">Los geht's</button>`;
  }
  const net = me.area - last.area, lost = d.lost.reduce((a, x) => a + x.m2, 0); if (Math.abs(net) < 100 && !d.rounds && !d.len && lost < 100) return null;
  const mv = last.pos - me.pos, up = net >= 0;
  return `<p class="when">Seit deinem letzten Besuch ${ago(last.at)}</p><div class="net ${up ? "up" : "dn"}">${ARR(up)}<b>${up ? "+" : "−"}${area(Math.abs(net))}</b></div><p>${mv > 0 ? `Du bist von Platz ${last.pos} auf ${me.pos} geklettert.` : mv < 0 ? `Du bist von Platz ${last.pos} auf ${me.pos} gerutscht.` : `Du bist weiter auf Platz ${me.pos}.`} Dir gehören jetzt ${area(me.area)}.</p>`
    + (d.rounds || d.gained >= 1 ? `<h3>Dazugewonnen <em>${area(d.gained)}</em></h3><p class="hint">${[d.rounds === 1 ? "Eine Runde" : d.rounds ? d.rounds + " Runden" : "", d.len >= 20 ? dist(d.len) + " Strecke" : ""].filter(Boolean).join(" und ")}${d.took.some(x => x.m2 >= 100) ? ", dabei abgenommen:" : ""}</p><ul>${list(d.took)}</ul>` : "") + (lost >= 100 ? `<h3>Abgenommen bekommen <em>${area(lost)}</em></h3><ul>${list(d.lost)}</ul>` : "")
    + `<div class="acts"><button class="btn main" data-s="ok">Zur Karte</button>${d.lost.length && world.players.has(d.lost[0].id) ? `<button class="btn" data-s="p" data-id="${d.lost[0].id}">${esc(world.players.get(d.lost[0].id).name)} ansehen</button>` : ""}</div>`;
}
const ARR = up => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${up ? "M12 20V5M5 12l7-7 7 7" : "M12 4v15M5 12l7 7 7-7"}"/></svg>`;
