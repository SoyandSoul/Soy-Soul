// Angelspiel – Laden: Köder, Angel (Rute, Rolle, Schnur), Werkzeug, Camp
import { BAITS } from './fishdata.js';
import { GEAR, KINDS, item, owned, buyGear, rig } from './gear.js';
import { BOATS, BOAT, fuelCost, refuel } from './boatlist.js';
import { ensureCss } from './economy.js';
import { baitIcon, gearIcon, icon } from './icons.js';
const fmt = n => (n | 0).toLocaleString('de-DE'), COIN = '<i class="eco-coin" aria-hidden="true"></i>';
let sec = 'bait', slot = 'rod', note = null;
export function shopSection(s) { sec = s; }
export function renderShop(root, { save, stars, onChange, onBuy, onEquip, bait }) {
  ensureCss(); const money = save.money | 0, R = rig(save), kgT = k => k.toLocaleString('de-DE') + ' kg';
  const btn = (kind, id, it) => {
    if (kind !== 'bait' && kind !== 'cooler' && owned(save, kind, id)) return save[kind] === undefined || !['rod', 'reel', 'line'].includes(kind) ? '<em class="sh-own">Gekauft</em>' : save[kind] === id ? '<em class="sh-own">Benutzt</em>' : `<button class="eco-btn" data-use="${kind}:${id}">Benutzen</button>`;
    if ((it.stars || 0) > stars) return `<em class="sh-lock">★ ${it.stars}</em>`;
    return `<button class="eco-btn ${money >= it.price ? 'pri' : ''}" data-buy="${kind}:${id}" ${money >= it.price ? '' : 'disabled'}><span class="eco-l">${fmt(it.price)} ${COIN}</span></button>`;
  };
  const row = (kind, id, it, ic, name, sub, extra = '') => `<div class="sh-it ${(it.stars || 0) > stars ? 'lock' : ''} ${save[kind] === id ? 'on' : ''}"><span class="sh-ic">${ic}</span><div><b>${name}</b><small>${sub}</small>${extra}</div>${btn(kind, id, it)}</div>`;
  const stat = (n, v, max, t) => `<div class="sh-st"><span>${n}</span><i><u style="width:${Math.min(100, v / max * 100)}%"></u></i><b>${t}</b></div>`;
  let h = `<div class="sh-sec sh-5">${[['bait', 'Köder'], ['rig', 'Angel'], ['tool', 'Werkzeug'], ['camp', 'Camp'], ['boat', 'Boote']].map(([k, n]) => `<button data-sec="${k}" class="${sec === k ? 'on' : ''}">${n}</button>`).join('')}</div>${note ? `<p class="sh-note ${note.ok ? 'ok' : 'bad'}">${note.msg}</p>` : ''}`;
  if (sec === 'bait') h += BAITS.map(b => { const g = GEAR.bait[b.id], n = save.baits[b.id] | 0, use = b.id === 'bread' || n > 0;
    return `<div class="sh-it ${(g.stars || 0) > stars && !use ? 'lock' : ''} ${bait === b.id ? 'on' : ''}"><span class="sh-ic">${baitIcon(b)}</span><div><b>${b.name} <em>${b.id === 'bread' ? '∞' : n + '×'}</em></b><small>${b.desc}</small>${use && bait !== b.id ? `<button class="sh-link" data-bait="${b.id}">An den Haken</button>` : bait === b.id ? '<span class="sh-use">Am Haken</span>' : ''}</div>${b.id === 'bread' ? '<em class="sh-own">Gratis</em>' : (g.stars || 0) > stars ? `<em class="sh-lock">★ ${g.stars}</em>` : `<button class="eco-btn ${money >= g.price ? 'pri' : ''}" data-buy="bait:${b.id}" ${money >= g.price ? '' : 'disabled'}><span class="eco-l">${fmt(g.price)} ${COIN}</span><small>${g.pack} Stück</small></button>`}</div>`; }).join('');
  if (sec === 'rig') {
    h += `<div class="sh-rig">${['rod', 'reel', 'line'].map(k => `<button data-slot="${k}" class="${slot === k ? 'on' : ''}">${gearIcon(k, save[k])}<small>${KINDS[k]}</small><b>${item(k, save[k]).name}</b></button>`).join('')}</div>
      <div class="sh-sts">${stat('Wurfweite', R.range, 30, R.range + ' m')}${stat('Balken im Drill', R.strength, 2.5, ['klein', 'mittel', 'groß', 'riesig'][Math.min(3, (R.strength - 0.8) / 0.5 | 0)])}${stat('Tempo', R.reel, 1.6, '×' + R.reel.toLocaleString('de-DE'))}${stat('Schnur hält', Math.sqrt(R.lineKg), Math.sqrt(140), kgT(R.lineKg))}</div>`;
    h += GEAR[slot].map(x => row(slot, x.id, x, gearIcon(slot, x.id), x.name, x.desc, `<span class="sh-use">${slot === 'rod' ? `${x.range} m weit` : slot === 'reel' ? `Tempo ×${x.reel.toLocaleString('de-DE')}` : `hält ${kgT(x.kg)}`}</span>`)).join('');
  }
  if (sec === 'tool') h += GEAR.tool.map(x => row('tool', x.id, x, icon(x.id), x.name, x.desc)).join('');
  if (sec === 'boat') {
    const b = BOAT[save.boat], c = b && b.tank ? fuelCost(save, b) : 0;
    if (b && b.tank) h += `<div class="sh-it on"><span class="sh-ic">${icon('fuel')}</span><div><b>Tank: ${Math.round(save.fuel[b.id])} von ${b.tank} Litern</b><div class="bar"><i style="width:${save.fuel[b.id] / b.tank * 100}%"></i></div><small>Reicht noch für rund ${Math.round(save.fuel[b.id] / b.burn * 100 / 50) * 50} Meter.</small></div>${c > 0 ? `<button class="eco-btn ${money ? 'pri' : ''}" data-fuel="1" ${money ? '' : 'disabled'}><span class="eco-l">${fmt(Math.min(c, money))} ${COIN}</span><small>Tanken</small></button>` : '<em class="sh-own">Voll</em>'}</div>`;
    h += BOATS.map(x => { const own = owned(save, 'boat', x.id), use = save.boat === x.id; return `<div class="sh-it ${(x.stars || 0) > stars && !own ? 'lock' : ''} ${use ? 'on' : ''}"><span class="sh-ic">${icon('b_' + x.id)}</span><div><b>${x.name}</b><small>${x.desc}</small><span class="sh-use">${x.tank ? `bis ${x.range} m vor die Küste · Tank ${x.tank} Liter` : `bis ${x.range} m vor die Küste · kein Benzin`}</span></div>${own ? use ? '<em class="sh-own">Benutzt</em>' : `<button class="eco-btn" data-use="boat:${x.id}">Benutzen</button>` : btn('boat', x.id, x)}</div>`; }).join('') + '<p class="sum" style="margin-top:10px">Dein Boot liegt am Ufer in der Nähe vom Zelt. </p>';
  }
  if (sec === 'camp') { const n = (save.coolerLevel | 0) + 1, c = GEAR.cooler[n]; h += c ? row('cooler', n, c, icon('cooler'), c.name, `Platz für ${c.cap} Fische statt ${GEAR.cooler[n - 1].cap}.`) : `<div class="sh-it on"><span class="sh-ic">${icon('cooler')}</span><div><b>Kühltruhe</b><small>Größer geht es nicht: Platz für 60 Fische.</small></div><em class="sh-own">Gekauft</em></div>`; h += GEAR.camp.map(x => row('camp', x.id, x, icon(x.id), x.name, x.desc)).join(''); }
  root.innerHTML = `<div class="shop">${h}</div>`; note = null;
  root.onclick = e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset, again = () => { const y = root.scrollTop; renderShop(root, { save, stars, onChange, onBuy, onEquip, bait }); root.scrollTop = y; };
    if (d.fuel) { const r = refuel(save, BOAT[save.boat]); note = r; if (r.ok) onBuy('fuel', r); else again(); return; } if (d.sec) { sec = d.sec; root.scrollTop = 0; return again(); } if (d.slot) { slot = d.slot; return again(); }
    if (d.bait) return onEquip('bait', d.bait); if (d.use) { const [k, id] = d.use.split(':'); save[k] = id; return onEquip(k, id); }
    if (d.buy) { const [k, id] = d.buy.split(':'), r = buyGear(save, k, k === 'cooler' ? +id : id, stars); note = r; if (r.ok) onBuy(k, r); else again(); }
  };
}
