// Angelspiel – Testmodus: eigener Spielstand, alles frei, Zeit, Wetter und Fisch frei wählbar
const HTML = (o, on) => `<div class="ad-h"><b>Testmodus</b><button class="ib glass" data-ad="close" aria-label="Schließen">✕</button></div>
  <p class="n" style="margin-top:0">Eigener Spielstand, dein normales Spiel bleibt unberührt.</p>
  <div class="cr"><label for="adT">Uhrzeit</label><input type="range" id="adT" min="0" max="23.75" step="0.25"><output id="adTO"></output></div>
  <div class="seg"><button data-ad="dawn">Morgen</button><button data-ad="noon">Mittag</button><button data-ad="night">Nacht</button></div>
  <div class="srow"><span>Uhr anhalten</span><label class="sw"><input type="checkbox" id="adStop"><span></span></label></div>
  <h3>Wetter</h3><div class="seg seg5" id="adW">${Object.entries(o.weather).map(([k, n]) => `<button data-w="${k}">${n}</button>`).join('')}</div>
  <h3>Jahreszeit</h3><div class="seg seg5" id="adS">${Object.entries({ auto: 'Auto', ...o.seasons }).map(([k, n]) => `<button data-s="${k}">${n}</button>`).join('')}</div>
  <h3>Kopf</h3><div class="seg seg5" id="adK">${Object.entries({ '': 'Mensch', ...o.heads }).map(([k, n]) => `<button data-k="${k}">${n}</button>`).join('')}</div>
  <h3>Karte</h3><div class="ad-m">${o.maps().map(m => `<button data-m="${m.id}">${m.name}</button>`).join('')}</div>
  <h3>Nächster Fisch</h3><select id="adF"><option value="">Zufall, wie im Spiel</option>${o.fish.map(f => `<option value="${f.id}">${f.name}</option>`).join('')}</select>
  <div class="srow"><span>Beißt sofort</span><label class="sw"><input type="checkbox" id="adQ"><span></span></label></div>
  <div class="srow"><span>Leichter Drill<small>Fisch bleibt fast stehen</small></span><label class="sw"><input type="checkbox" id="adE"><span></span></label></div>
  <h3>Auslösen</h3><div class="ad-m">${o.actions.map(([k, n]) => `<button data-x="${k}">${n}</button>`).join('')}</div>`;
export function initAdmin(o) { // o: { clock, setSeason, season, weather, seasons, heads, head, setHead, maps, fish, travel, fishing, actions, onAction, box, button }
  const F = o.fishing, st = F.force = { id: '', quick: false, easy: false }, B = o.box; B.innerHTML = HTML(o); const $ = id => B.querySelector('#' + id);
  const fmt = t => String(Math.floor(t)).padStart(2, '0') + ':' + String(Math.round(t % 1 * 60)).padStart(2, '0');
  const sync = () => { $('adT').value = o.clock.time; $('adTO').textContent = fmt(Math.floor(o.clock.time * 4) / 4); $('adStop').checked = o.clock.paused; $('adQ').checked = st.quick; $('adE').checked = st.easy; $('adF').value = st.id;
    B.querySelectorAll('#adW [data-w]').forEach(b => b.classList.toggle('on', b.dataset.w === o.clock.weather)); B.querySelectorAll('#adS [data-s]').forEach(b => b.classList.toggle('on', b.dataset.s === o.season())); B.querySelectorAll('[data-k]').forEach(b => b.classList.toggle('on', b.dataset.k === o.head())); B.querySelectorAll('[data-m]').forEach(b => b.classList.toggle('on', b.dataset.m === o.mapId())); };
  o.button.onclick = () => { B.classList.toggle('hidden'); o.button.classList.toggle('on', !B.classList.contains('hidden')); sync(); };
  B.addEventListener('input', e => { if (e.target.id === 'adT') { o.clock.time = +e.target.value; sync(); } if (e.target.id === 'adStop') o.clock.paused = e.target.checked; if (e.target.id === 'adQ') st.quick = e.target.checked; if (e.target.id === 'adE') st.easy = e.target.checked; if (e.target.id === 'adF') st.id = e.target.value; });
  B.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.ad === 'close') o.button.onclick(); if (d.ad === 'dawn') o.clock.time = 6; if (d.ad === 'noon') o.clock.time = 12.5; if (d.ad === 'night') o.clock.time = 22.5; if (d.w) o.clock.setWeather(d.w, true); if (d.s) o.setSeason(d.s); if (d.m) { o.button.onclick(); o.travel(d.m); return; } if (d.k !== undefined) o.setHead(d.k); if (d.x) o.onAction(d.x); sync(); });
  setInterval(() => { if (!B.classList.contains('hidden') && document.activeElement !== $('adT')) sync(); }, 700);
}
