// Angelspiel – Fischlexikon im Zelt (Reiter "Fischbuch")
import { FISH, FISH_BY_ID, BAITS, PHASES, SEASONS, WATER_NAMES, levelFromXp, drawFish } from './fishdata.js';

const CSS = `
.enc-top{display:flex;gap:8px;align-items:center;margin:0 0 10px}
.enc-top input{flex:1;height:38px;border-radius:12px;border:1px solid var(--line);background:var(--bg2);color:var(--ink);padding:0 12px;font:inherit}
.enc-filter{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;margin:0 0 12px}
.enc-filter button{flex:0 0 auto;height:32px;padding:0 12px;border-radius:99px;background:var(--bg2);font-size:12.5px;font-weight:600}
.enc-filter button.on{background:var(--acc)}
.enc-sum{color:var(--mute);font-size:12.5px;margin:0 0 10px}
.enc-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:8px}
.enc-card{background:var(--bg2);border-radius:14px;padding:8px 8px 10px;text-align:left;display:flex;flex-direction:column;gap:4px;border:1px solid transparent}
.enc-card:active{border-color:var(--acc)}
.enc-card canvas{width:100%;height:auto;image-rendering:pixelated}
.enc-card.new canvas{filter:brightness(0) opacity(.35)}
.enc-card b{font-size:13px}
.enc-card small{color:var(--mute);font-size:11.5px}
.enc-back{height:34px;padding:0 12px;border-radius:10px;background:var(--bg2);font-weight:600;font-size:13px;margin:0 0 10px}
.enc-hero{display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin:0 0 8px}
.enc-hero canvas{width:200px;max-width:100%;image-rendering:pixelated;background:rgba(255,255,255,.05);border-radius:12px}
.enc-hero h3{margin:0;font-family:var(--display);font-size:20px}
.enc-hero i{color:var(--mute);font-size:12.5px}
.enc-chip{display:inline-block;margin:4px 4px 0 0;padding:3px 8px;border-radius:99px;background:var(--bg2);font-size:11.5px;font-weight:600}
.enc-chip.got{background:var(--acc)}
.enc-txt{margin:6px 0 12px;line-height:1.5}
.enc-sec{margin:14px 0 6px;font-family:var(--display);font-size:14px}
.enc-bars{display:grid;grid-template-columns:auto 1fr;gap:5px 10px;align-items:center;font-size:12.5px}
.enc-bar{height:8px;border-radius:8px;background:rgba(255,255,255,.08);overflow:hidden}
.enc-bar span{display:block;height:100%;background:var(--acc);border-radius:8px}
.enc-bars .lock{color:var(--mute)}
.enc-facts{display:grid;grid-template-columns:auto 1fr;gap:6px 12px;font-size:12.5px}
.enc-facts dt{color:var(--mute)}.enc-facts dd{margin:0}
.enc-list{margin:4px 0 0;padding-left:18px;line-height:1.5}
`;
let cssDone = false;
function ensureCss() { if (cssDone) return; cssDone = true; const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); }

const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const BAIT_NAME = Object.fromEntries(BAITS.map(b => [b.id, b]));
const HAB = { shallow: 'Flachwasser, nahe am Ufer', deep: 'Tiefes Wasser', current: 'Strömung', any: 'Überall' };
const FILTERS = [['all', 'Alle'], ['got', 'Gefangen'], ['pond', 'Teich'], ['lake', 'See'], ['river', 'Fluss'], ['ice', 'Unter Eis']];

function sprite(id, px) { const c = document.createElement('canvas'); try { drawFish(c, id, px); } catch (e) { } return c; }
function bars(obj, names, max = 2) {
  return Object.keys(names).map(k => `<span>${names[k]}</span><div class="enc-bar"><span style="width:${Math.round(Math.min(1, (obj[k] || 0) / max) * 100)}%"></span></div>`).join('');
}

export function renderEncyclopedia(root, { save = {} } = {}) {
  ensureCss();
  const counts = save.counts || {}, records = save.records || {};
  const st = { filter: 'all', q: '' };
  list();

  function list() {
    const got = FISH.filter(f => counts[f.id]).length;
    root.innerHTML = `<div class="enc-top"><input type="search" placeholder="Fisch suchen …" value="${esc(st.q)}"></div>
      <div class="enc-filter">${FILTERS.map(([k, n]) => `<button data-f="${k}" class="${st.filter === k ? 'on' : ''}">${n}</button>`).join('')}</div>
      <p class="enc-sum">${got} von ${FISH.length} Arten gefangen. Tippe auf einen Fisch für alle Infos.</p>
      <div class="enc-grid"></div>`;
    const grid = root.querySelector('.enc-grid');
    const q = st.q.trim().toLowerCase();
    for (const f of FISH) {
      if (st.filter === 'got' && !counts[f.id]) continue;
      if (['pond', 'lake', 'river'].includes(st.filter) && !f.waters.includes(st.filter)) continue;
      if (st.filter === 'ice' && !f.ice) continue;
      if (q && !(f.name.toLowerCase().includes(q) || (f.latin || '').toLowerCase().includes(q))) continue;
      const b = document.createElement('button');
      b.className = 'enc-card' + (counts[f.id] ? '' : ' new');
      b.appendChild(sprite(f.id, 3));
      const md = save.medals && save.medals[f.id]; if (md != null) b.insertAdjacentHTML('beforeend', `<svg class="encm" viewBox="0 0 10 13" shape-rendering="crispEdges"><path d="M2 0h2l1 4h-2zM8 0H6L5 4h2z" fill="#b8402f"/><path d="M3 4h4v1h1v1h1v4H8v1H7v1H3v-1H2v-1H1V6h1V5h1z" fill="#1c120a"/><path d="M3 5h4v1h1v4H7v1H3v-1H2V6h1z" fill="${['#c07a45', '#c3cdd8', '#ffcf5a'][md]}"/><path d="M3 6h2v1H4v1H3z" fill="#fff"/></svg>`);
      b.insertAdjacentHTML('beforeend', `<b>${esc(f.name)}</b><small>${counts[f.id] ? `${counts[f.id]}× gefangen` : 'noch nicht gefangen'}</small>`);
      b.onclick = () => detail(f.id);
      grid.appendChild(b);
    }
    if (!grid.children.length) grid.innerHTML = '<p class="enc-sum">Keine Fische für diesen Filter.</p>';
    const inp = root.querySelector('input');
    inp.oninput = () => { st.q = inp.value; const pos = inp.selectionStart; list(); const n = root.querySelector('input'); n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) { } };
    root.querySelectorAll('[data-f]').forEach(btn => btn.onclick = () => { st.filter = btn.dataset.f; list(); });
  }

  function detail(id) {
    const f = FISH_BY_ID[id], e = f.enc || {}, lvl = levelFromXp(save.xp || 0).level;
    const rec = records[id], n = counts[id] || 0;
    const baits = Object.entries(f.bait || {}).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
    root.innerHTML = `<button class="enc-back">‹ Alle Fische</button>
      <div class="enc-hero"></div>
      <p class="enc-txt">${esc(e.text || f.info || '')}</p>
      <div class="enc-sec">Beste Tageszeit</div><div class="enc-bars">${bars(f.times || {}, PHASES)}</div>
      <div class="enc-sec">Jahreszeit</div><div class="enc-bars">${bars(f.seasons || {}, SEASONS)}</div>
      <div class="enc-sec">Köder</div><div class="enc-bars">${baits.map(([b, v]) => { const bb = BAIT_NAME[b] || { name: b, lvl: 1 }; const lk = bb.lvl > lvl; return `<span class="${lk ? 'lock' : ''}">${esc(bb.name)}${lk ? ` · ab Lv ${bb.lvl}` : ''}</span><div class="enc-bar"><span style="width:${Math.round(v * 100)}%"></span></div>`; }).join('')}</div>
      <div class="enc-sec">Steckbrief</div>
      <dl class="enc-facts">
        <dt>Gewässer</dt><dd>${f.waters.map(w => WATER_NAMES[w] || w).join(', ')}${f.ice ? ' · beißt auch unter Eis' : ''}</dd>
        <dt>Standort</dt><dd>${HAB[f.habitat] || '–'}${f.reeds > 1.2 ? ', gern am Schilf' : ''}</dd>
        <dt>Größe im Spiel</dt><dd>${f.len[0]}–${f.len[1]} cm</dd>
        ${f.maxCm ? `<dt>In der Natur</dt><dd>bis etwa ${f.maxCm} cm${f.recordKg ? `, Rekord um ${f.recordKg} kg` : ''}</dd>` : ''}
        ${e.lebensraum ? `<dt>Lebensraum</dt><dd>${esc(e.lebensraum)}</dd>` : ''}
        ${e.nahrung ? `<dt>Nahrung</dt><dd>${esc(e.nahrung)}</dd>` : ''}
        ${e.laichzeit ? `<dt>Laichzeit</dt><dd>${esc(e.laichzeit)}</dd>` : ''}
        ${e.verbreitung ? `<dt>Verbreitung</dt><dd>${esc(e.verbreitung)}</dd>` : ''}
        <dt>Marktwert</dt><dd>${f.value || 4} Münzen pro kg</dd>
      </dl>
      ${e.tipp ? `<div class="enc-sec">Angeltipp</div><p class="enc-txt">${esc(e.tipp)}</p>` : ''}
      ${(e.fakten || []).length ? `<div class="enc-sec">Wusstest du?</div><ul class="enc-list">${e.fakten.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}`;
    const hero = root.querySelector('.enc-hero');
    hero.appendChild(sprite(id, 5));
    hero.insertAdjacentHTML('beforeend', `<div><h3>${esc(f.name)}</h3><i>${esc(f.latin || '')}</i><br><small style="color:var(--mute)">${esc(f.family || '')}</small><div>
      <span class="enc-chip ${n ? 'got' : ''}">${n ? `${n}× gefangen` : 'noch nicht gefangen'}</span>
      ${rec ? `<span class="enc-chip">Rekord ${rec.len} cm · ${rec.weight >= 1000 ? (rec.weight / 1000).toFixed(2).replace('.', ',') + ' kg' : rec.weight + ' g'}</span>` : ''}</div></div>`);
    root.querySelector('.enc-back').onclick = list;
    const sc = root.closest('.sh-body'); if (sc) sc.scrollTop = 0;
  }
}
