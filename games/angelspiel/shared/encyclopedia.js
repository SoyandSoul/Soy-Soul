// Angelspiel – Fischlexikon im Zelt (Reiter "Fischbuch")
import { KINDS, VARIANTS, drawFishV } from './variants.js';
import { starsOf, bigLen, hugeLen } from './progress.js';
import { baitIcon, starRow, medalIcon, MEDAL_NAME } from './icons.js';
import { CRABS, crabsHave } from './crabs.js';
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
.enc-card{position:relative}.enc-med{position:absolute;right:6px;top:6px}.enc-med .pxi{width:26px;height:26px;display:block}.enc-meds{display:flex;gap:14px;margin:0 0 10px;font-size:13.5px;font-weight:600}.enc-meds span{display:inline-flex;align-items:center;gap:5px}.enc-meds .pxi{width:24px;height:24px}
.enc-card:active{border-color:var(--acc)}
.enc-card canvas{width:100%;height:auto;image-rendering:pixelated}
.enc-card.new canvas{filter:brightness(0) opacity(.35)}
.enc-card b{font-size:13px}
.enc-card small{color:var(--mute);font-size:11.5px}
.enc-back{height:38px;padding:0 14px;border-radius:10px;background:var(--bg2);font-weight:600;font-size:14px;margin:0 0 12px}
.enc-pic{position:relative;display:grid;place-items:center;padding:14px 10px;border-radius:14px;background:linear-gradient(#4c93ad,#2b647f 60%,#1d4a62);box-shadow:inset 0 0 0 2px rgba(28,18,10,.55),inset 0 -10px 0 rgba(0,0,0,.12)}
.enc-pic canvas{width:min(280px,86%);height:auto;image-rendering:pixelated}
.enc-l h3{margin:12px 0 0;font-family:var(--display);font-size:26px;line-height:1.1;font-weight:700}
.enc-sub{color:var(--mute);font-size:13px;line-height:1.4;margin:3px 0 0}
.enc-tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:12px 0 0}
.enc-tiles div,.enc-when div{border-radius:11px;background:rgba(0,0,0,.2);padding:9px 6px;text-align:center;min-width:0}
.enc-tiles b{display:block;font-size:17px;line-height:1.15;font-variant-numeric:tabular-nums;white-space:nowrap}
.enc-tiles span{font-size:12px;color:var(--mute)}
.enc-none{margin:12px 0 0;border-radius:11px;background:rgba(0,0,0,.2);padding:10px 12px;font-size:13.5px;color:var(--mute);text-align:center}
.enc-sec{margin:22px 0 10px;font-family:var(--display);font-size:18px;font-weight:700;line-height:1.2}
.enc-lab{margin:14px 0 6px;font-size:13px;font-weight:600;color:var(--mute)}
.enc-tip{margin:0;border-radius:11px;background:rgba(255,207,90,.13);box-shadow:inset 0 0 0 1.5px rgba(255,207,90,.35);padding:11px 13px;font-size:14.5px;line-height:1.5}
.enc-when{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
.enc-when b{display:block;font-size:13px;font-weight:600;line-height:1.2}
.enc-when small{display:block;font-size:11.5px;line-height:1.2;color:var(--mute);margin-top:5px}
.enc-when i{display:flex;justify-content:center;gap:4px;margin-top:7px}.enc-when i u{width:9px;height:9px;border-radius:3px;background:rgba(255,255,255,.13)}
.enc-when .q1 u:nth-child(-n+1),.enc-when .q2 u:nth-child(-n+2),.enc-when .q3 u{background:#9cd060}
.enc-when .q3{background:rgba(107,155,63,.34)}.enc-when .q3 small{color:#d3efaf}
.enc-baits{display:flex;flex-wrap:wrap;gap:6px}.enc-baits span{display:inline-flex;align-items:center;gap:7px;border-radius:99px;background:rgba(0,0,0,.2);padding:7px 13px 7px 9px;font-size:14px;font-weight:600}
.enc-baits .pxi{width:24px;height:24px;flex:none;margin:-3px 0}.enc-baits .best{background:rgba(107,155,63,.4)}.enc-baits small{font-size:11.5px;color:#d3efaf;font-weight:600}
.enc-txt{margin:0 0 10px;font-size:14.5px;line-height:1.55}
.enc-facts{margin:0;font-size:14px;line-height:1.45}.enc-facts div{display:grid;grid-template-columns:104px 1fr;gap:10px;padding:8px 0;border-top:1px solid rgba(255,226,180,.13)}.enc-facts div:first-child{border-top:0}
.enc-facts dt{color:var(--mute)}.enc-facts dd{margin:0}
@media (orientation:landscape) and (max-height:560px){.enc-ctl{display:flex;gap:10px;align-items:center;margin:0 0 8px}.enc-ctl .enc-top{flex:0 0 150px;margin:0}.enc-ctl .enc-filter{flex:1;min-width:0;margin:0}
.enc-d{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,8fr);gap:18px;align-items:start}.enc-l{position:sticky;top:0}.enc-r .enc-sec:first-child{margin-top:0}.enc-l h3{font-size:22px;margin-top:9px}.enc-pic{padding:8px}.enc-tiles{gap:5px;margin-top:9px}.enc-tiles div{padding:7px 2px}.enc-tiles b{font-size:14px}.enc-tiles span{font-size:11px}}
.enc-list{margin:0;padding-left:20px;font-size:14.5px;line-height:1.5}.enc-list li{margin:0 0 7px}
`;
let cssDone = false;
function ensureCss() { if (cssDone) return; cssDone = true; const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); }

const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const BAIT_NAME = Object.fromEntries(BAITS.map(b => [b.id, b]));
const HAB = { shallow: 'Flachwasser, nahe am Ufer', deep: 'Tiefes Wasser', current: 'Strömung', any: 'Überall' };

function sprite(id, px) { const c = document.createElement('canvas'); try { drawFish(c, id, px); } catch (e) { } return c; }
/* Vier Felder mit bis zu drei Punkten statt langer Balken: auf einen Blick zu lesen */
const RATE = ['kaum', 'mäßig', 'gut', 'sehr gut'], SHORT = { dawn: 'Morgen', day: 'Tag', dusk: 'Abend', night: 'Nacht' };
function when(obj, names) {
  return `<div class="enc-when">${Object.keys(names).map(k => { const v = obj[k] || 0, q = v >= 1.15 ? 3 : v >= 0.8 ? 2 : v >= 0.4 ? 1 : 0; return `<div class="q${q}"><b>${names[k]}</b><i><u></u><u></u><u></u></i><small>${RATE[q]}</small></div>`; }).join('')}</div>`;
}
const num = (v, d = 1) => (+v).toLocaleString('de-DE', { maximumFractionDigits: d }), kg = g => g >= 1000 ? num(g / 1000, 2) + ' kg' : Math.round(g) + ' g';

/* Zeichnungen unter CC BY-SA 4.0, alle anderen sind gemeinfrei */
const CREDIT = { brooktrout: ['Rawpixel', 'https://commons.wikimedia.org/wiki/File:Vintage_illustrations_by_Denton_from_Game_Birds_and_Fishes_of_North_America_digitally_enhanced_by_rawpixel_18.jpg'],
  sturgeon: ['B kimmel', 'https://commons.wikimedia.org/wiki/File:Ichthyologie;_ou,_Histoire_naturelle_des_poissons_(Plate_88)_(7064440191)edited.png'] };
const credit = id => { const c = CREDIT[id]; return `<p class="enc-sum" style="margin-top:16px">${c ? `Bild nach <a href="${c[1]}" target="_blank" rel="noopener" style="text-decoration:underline">${c[0]}</a>, <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.de" target="_blank" rel="noopener" style="text-decoration:underline">CC BY-SA 4.0</a>, verkleinert und verpixelt.` : 'Bild nach einer alten Zeichentafel, gemeinfrei.'}</p>`; };
export function renderEncyclopedia(root, { save = {}, maps = [], here = '', open = '' } = {}) {
  ensureCss();
  const counts = save.counts || {}, records = save.records || {}, FILTERS = [['all', 'Alle'], ['got', 'Gefangen'], ...(here ? [['here', 'Hier']] : []), ...maps.filter(m => m.species).map(m => [m.id, m.name]), ['ice', 'Unter Eis'], ['crab', 'Krebstiere']];
  const st = { filter: 'all', q: '' };
  if (open) detail(open); else list();

  function list() {
    const got = FISH.filter(f => counts[f.id]).length;
    root.innerHTML = `<div class="enc-ctl"><div class="enc-top"><input type="search" placeholder="Fisch suchen …" value="${esc(st.q)}"></div>
      <div class="enc-filter">${FILTERS.map(([k, n]) => `<button data-f="${k}" class="${st.filter === k ? 'on' : ''}">${n}</button>`).join('')}</div></div>
      <p class="enc-sum">${got} von ${FISH.length} Arten gefangen${crabsHave(save) || (save.pots && save.pots.own) ? ` und ${crabsHave(save)} von ${CRABS.length} Krebstieren` : ''}. Tippe auf ein Bild für alle Infos.</p>${got ? `<div class="enc-meds">${[2, 1, 0].map(t => `<span>${medalIcon(t)}${FISH.filter(f => counts[f.id] && (save.medals?.[f.id] ?? 0) === t).length} ${MEDAL_NAME[t]}</span>`).join('')}</div>` : ''}
      <div class="enc-grid"></div>`;
    const grid = root.querySelector('.enc-grid');
    const q = st.q.trim().toLowerCase();
    for (const f of [...FISH, ...CRABS]) {
      if (st.filter === 'crab' && !f.crab) continue; if (st.filter === 'ice' && f.crab) continue;
      if (st.filter === 'got' && !counts[f.id]) continue;
      const mp = maps.find(m => m.id === (st.filter === 'here' ? here : st.filter)); if (mp && !(f.crab ? f.w[mp.id] > 0 : mp.species?.includes(f.id))) continue;
      if (st.filter === 'ice' && !f.ice) continue;
      if (q && !(f.name.toLowerCase().includes(q) || (f.latin || '').toLowerCase().includes(q))) continue;
      const b = document.createElement('button');
      b.className = 'enc-card' + (counts[f.id] ? '' : ' new');
      b.appendChild(sprite(f.id, 3));
      b.insertAdjacentHTML('beforeend', `<b>${esc(f.name)}</b><small>${counts[f.id] ? starRow(starsOf(save, f.id)) : 'noch nicht gefangen'}</small>${Object.keys((save.variants || {})[f.id] || {}).length ? `<i class="vdots">${KINDS.filter(k => save.variants[f.id][k]).map(k => `<u class="var-${k}"></u>`).join('')}</i>` : ''}`);
      if (counts[f.id]) b.insertAdjacentHTML('beforeend', `<span class="enc-med" title="${MEDAL_NAME[save.medals?.[f.id] ?? 0]}">${medalIcon(save.medals?.[f.id] ?? 0)}</span>`);
      b.onclick = () => detail(f.id);
      grid.appendChild(b);
    }
    if (!grid.children.length) grid.innerHTML = '<p class="enc-sum">Keine Fische für diesen Filter.</p>';
    const inp = root.querySelector('input');
    inp.oninput = () => { st.q = inp.value; const pos = inp.selectionStart; list(); const n = root.querySelector('input'); n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) { } };
    root.querySelectorAll('[data-f]').forEach(btn => btn.onclick = () => { st.filter = btn.dataset.f; list(); });
  }

  /* Album der Varianten einer Art: gefangen farbig mit Anzahl, sonst dunkel mit Hinweis */
  function vars(id) {
    const got = (save.variants || {})[id] || {}; return `<div class="enc-sec">Seltene Varianten</div><div class="enc-vars">${KINDS.map(k => `<div class="${got[k] ? 'on' : ''}"><canvas data-v="${k}"></canvas><b>${VARIANTS[k].name}</b><small>${got[k] ? got[k] + '× gefangen' : VARIANTS[k].tip}</small></div>`).join('')}</div>`;
  }
  function detail(id) {
    const f = FISH_BY_ID[id], e = f.enc || {}, rec = records[id], n = counts[id] || 0;
    const baits = Object.entries(f.bait || {}).filter(([, v]) => v >= 0.3).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const facts = rows => `<dl class="enc-facts">${rows.filter(r => r[1]).map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
    root.innerHTML = `<button class="enc-back">‹ Alle Fische</button><div class="enc-d">
      <div class="enc-l"><div class="enc-pic"></div><h3>${esc(f.name)}</h3><p class="enc-sub"><i>${esc(f.latin || '')}</i><br>${esc(f.family || '')}</p>
        ${n ? `<div class="enc-tiles"><div><b>${n}×</b><span>gefangen</span></div><div><b>${rec ? num(rec.len) + ' cm' : '–'}</b><span>Rekord</span></div><div><b>${rec ? kg(rec.weight) : '–'}</b><span>Gewicht</span></div></div>` : '<p class="enc-none">Noch nicht gefangen</p>'}</div>
      <div class="enc-r"><div class="enc-stars">${[['Fangen', 1], [`ab ${bigLen(f)} cm`, 2], [`ab ${hugeLen(f)} cm`, 3]].map(([t, k]) => `<div class="${starsOf(save, id) >= k ? 'on' : ''}">${starRow(k, k)}<small>${t}</small></div>`).join('')}</div>${n && !f.crab ? vars(id) : ''}<div class="enc-sec">${f.crab ? 'So kommst du dran' : 'So fängst du ihn'}</div>
        ${e.tipp ? `<p class="enc-tip">${esc(e.tipp)}</p>` : ''}
        ${f.crab ? facts([['Fang', `Krabbenkorb, ab ${f.days === 1 ? 'einem Tag' : f.days + ' Tagen'} am Grund`], ['Karten', maps.filter(m => f.w[m.id] > 0).map(m => m.name).join(', ')], ['Boot', 'Fischerboot oder Kutter']]) : `<div class="enc-lab">Köder</div><div class="enc-baits">${baits.map(([b, v], i) => { const bb = BAIT_NAME[b] || { name: b, color: '#ccc' }; return `<span class="${i ? '' : 'best'}">${baitIcon({ id: b, ...bb })}${esc(bb.name)}${i ? '' : ' <small>am besten</small>'}</span>`; }).join('')}</div>
        <div class="enc-lab">Tageszeit</div>${when(f.times || {}, SHORT)}
        <div class="enc-lab">Jahreszeit</div>${when(f.seasons || {}, SEASONS)}
        <div class="enc-lab">Ort</div>${facts([['Karten', maps.filter(m => m.species && m.species.includes(id)).map(m => m.name).join(', ')], ['Gewässer', f.waters.map(w => WATER_NAMES[w] || w).join(', ') + (f.ice ? ', auch unter Eis' : '')], ['Standort', (HAB[f.habitat] || '–') + (f.reeds > 1.2 ? ', gern am Schilf' : '')]])}`}
        <div class="enc-sec">${f.crab ? 'Über das Tier' : 'Über den Fisch'}</div><p class="enc-txt">${esc(e.text || f.info || '')}</p>
        ${facts([[f.crab ? f.mass + ' im Spiel' : 'Größe im Spiel', `${f.len[0]}–${f.len[1]} cm`], ['In der Natur', f.maxCm && `bis etwa ${f.maxCm} cm${f.recordKg ? `, Rekord um ${num(f.recordKg)} kg` : ''}`], ['Lebensraum', esc(e.lebensraum)], ['Nahrung', esc(e.nahrung)], ['Laichzeit', esc(e.laichzeit)], ['Verbreitung', esc(e.verbreitung)], ['Marktwert', f.protect ? 'Geschützt, wird nicht verkauft' : `${f.value || 4} Münzen pro kg`]])}
        ${(e.fakten || []).length ? `<div class="enc-sec">Wusstest du?</div><ul class="enc-list">${e.fakten.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${f.crab ? '<p class="enc-sum" style="margin-top:16px">Bild: eigene Zeichnung für dieses Spiel.</p>' : credit(id)}</div></div>`;
    root.querySelector('.enc-pic').prepend(sprite(id, 5)); root.querySelectorAll('.enc-vars canvas').forEach(c => drawFishV(c, id, c.dataset.v));
    root.querySelector('.enc-back').onclick = list;
    const sc = root.closest('.sh-body'); if (sc) sc.scrollTop = 0;
  }
}
