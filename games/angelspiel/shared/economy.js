// Angelspiel – Wirtschaft: Münzen, Kühlbox, Laden (Ruten, Köder, Kühlbox-Ausbau)
// Geld kauft Ausrüstung (alles im Laden ist von Anfang an da, nur teuer). Level schalten nur neue Gewässer frei.
// Geld gibt es fürs Verkaufen von Fischen aus der Kühlbox. Reine Logik + DOM, ohne three.js.
import { VARIANTS } from './variants.js';
import { BAITS, RODS, FISH_BY_ID } from './fishdata.js';

export const CURRENCY = 'Münzen';
const vName = f => f.v && VARIANTS[f.v] ? VARIANTS[f.v].name : '';

/* ---------------- Preise ----------------
   Grundlage (siehe Kommentar unten bei fishPrice): ein typischer Fisch der ersten Runde am Waldteich
   (Rotauge, Rotfeder, Karausche mit Brot) bringt im Schnitt etwa 4 Münzen, ein guter Angler fängt
   rund 60–90 Fische pro Stunde. Mit besserer Ausrüstung und Ködern steigt der Schnitt auf 8–15 Münzen.
   Köder werden pro Wurf verbraucht (useBait beim Auswerfen). */
export const SHOP = {
  rods: {
    bamboo: 0,      // Startrute, schon im Besitz
    tele: 120,      // ~30 Fische der ersten Runde
    feeder: 450,
    spin: 900,
    ice: 1600,
    carp: 2400      // mehrere Stunden Sparen
  },
  baits: {
    bread:    { pack: 0,  price: 0 },   // kostenlos und unbegrenzt
    corn:     { pack: 20, price: 15 },
    maggot:   { pack: 20, price: 18 },
    worm:     { pack: 20, price: 25 },
    dough:    { pack: 20, price: 30 },
    lure:     { pack: 15, price: 60 },
    spinner:  { pack: 15, price: 90 },
    boilie:   { pack: 10, price: 70 },
    deadbait: { pack: 10, price: 80 },
    lugworm:  { pack: 20, price: 55 },
    feather:  { pack: 15, price: 70 }
  },
  coolers: [
    { cap: 12, price: 0 },
    { cap: 20, price: 100 },
    { cap: 35, price: 450 },
    { cap: 60, price: 1500 }
  ]
};

/* Ersatzwerte, falls eine Rute oder ein Köder (noch) nicht in fishdata.js steht */
const ROD_FALLBACK = {
  bamboo: { name: 'Bambusrute',   range: 9,  strength: 1.0,  desc: 'Leicht und ehrlich. Für den Anfang genau richtig.' },
  tele:   { name: 'Teleskoprute', range: 14, strength: 1.25, desc: 'Weiter werfen, kräftigere Schnur.' },
  feeder: { name: 'Feederrute',   range: 20, strength: 1.4,  desc: 'Mit Futterkorb für Friedfische auf Distanz.' },
  spin:   { name: 'Spinnrute',    range: 18, strength: 1.5,  desc: 'Schnelle Rolle für Raubfische.' },
  carp:   { name: 'Karpfenrute',  range: 22, strength: 2.0,  desc: 'Hält auch kapitalen Fischen stand.' },
  ice:    { name: 'Eisangel',     range: 4,  strength: 1.3,  desc: 'Kurz und handlich, zum Angeln durchs Eisloch.' }
};
const BAIT_FALLBACK = {
  bread:    { name: 'Brot',       color: '#e9d8b0', desc: 'Weiche Brotflocke. Mögen viele Friedfische.' },
  corn:     { name: 'Mais',       color: '#f2c935', desc: 'Süß und gelb. Karpfen, Schleien und Karauschen lieben ihn.' },
  maggot:   { name: 'Made',       color: '#f3ead6', desc: 'Der Allrounder. Fast jeder Fisch probiert sie.' },
  worm:     { name: 'Wurm',       color: '#b8555a', desc: 'Lockt Barsche, Schleien und nachts Aale.' },
  dough:    { name: 'Teig',       color: '#e7c08b', desc: 'Selbst geknetet, mit Vanille. Für größere Friedfische.' },
  lure:     { name: 'Gummifisch', color: '#7ad36b', desc: 'Kunstköder für Raubfische wie Barsch und Hecht.' },
  spinner:  { name: 'Spinner',    color: '#c8ccd4', desc: 'Blitzendes Metallblatt. Reizt Barsch, Forelle und Hecht.' },
  boilie:   { name: 'Boilie',     color: '#c9733d', desc: 'Harte Kugel für kapitale Karpfen.' },
  deadbait: { name: 'Köderfisch', color: '#9fb3bf', desc: 'Kleiner Fisch am Haken. Für große Räuber.' }
};

export function rodInfo(id) {
  const r = RODS.find(x => x.id === id) || {}, fb = ROD_FALLBACK[id] || {};
  return { id, name: r.name || fb.name || id, range: num(r.range, fb.range ?? 10), strength: num(r.strength, fb.strength ?? 1), desc: r.desc || fb.desc || '' };
}
export function baitInfo(id) {
  const b = BAITS.find(x => x.id === id) || {}, fb = BAIT_FALLBACK[id] || {};
  return { id, name: b.name || fb.name || id, color: b.color || fb.color || '#cccccc', desc: b.desc || fb.desc || '' };
}
export function fishName(id) { const f = FISH_BY_ID[id]; return (f && f.name) || 'Unbekannter Fisch'; }

/* ---------------- Fischpreis ----------------
   Preis = (Grundpreis der Art + kg × Kilopreis) × Größenbonus × Trophäenbonus, mindestens 1.
   - Grundpreis: klein, aus den XP der Art (Rotauge 2, Karausche 3, Karpfen 8,5, Hecht 9,8)
   - Kilopreis: Feld `value` der Art (Münzen pro kg), sonst 4
   - Größenbonus: bis +60 % je nachdem, wie nah der Fisch an der Maximallänge der Art ist
   - Trophäe (obere 20 % der Längenspanne): noch einmal × 1,5 */
const TROPHY_AT = 0.8;
function sizeOf(entry) {
  const f = FISH_BY_ID[entry && entry.id];
  if (!f || !Array.isArray(f.len) || !(f.len[1] > f.len[0])) return 0.3;
  return clamp((num(entry.len, f.len[0]) - f.len[0]) / (f.len[1] - f.len[0]), 0, 1);
}
export function isTrophy(entry) { return !!FISH_BY_ID[entry && entry.id] && sizeOf(entry) >= TROPHY_AT; }
export function fishPrice(entry) {
  if (!entry) return 1;
  const f = FISH_BY_ID[entry.id] || {};
  const value = num(f.value, 4) > 0 ? num(f.value, 4) : 4;
  const kg = Math.max(0, num(entry.weight, 0)) / 1000;
  const base = num(f.xp, 0) > 0 ? 1 + f.xp / 8 : 2;
  const size = sizeOf(entry);
  const p = (base + kg * value) * (1 + 0.6 * size) * (isTrophy(entry) ? 1.5 : 1) * (1 + num(entry.bonus, 0)) * (entry.smoked ? 1.6 : 1) * ((entry.v && VARIANTS[entry.v]?.mult) || 1);
  return Math.max(1, Math.round(p));
}

/* ---------------- Spielstand ----------------
   Felder: money (Münzen), cooler (unverkaufte Fische {id,len,weight,t,water}, neueste zuerst),
   coolerLevel (Index in SHOP.coolers), rodsOwned (Ruten-IDs), baits ({id: Anzahl}) */
export function initEconomy(save) {
  if (!save || typeof save !== 'object') return save;
  save.money = Math.max(0, Math.floor(num(save.money, 0)));
  save.coolerLevel = clamp(Math.floor(num(save.coolerLevel, 0)), 0, SHOP.coolers.length - 1);
  const firstTime = !Array.isArray(save.rodsOwned);
  if (firstTime) {
    save.rodsOwned = ['bamboo'];
    // Altes Spiel: die bisher ausgerüstete Rute (früher per Level freigeschaltet) bleibt im Besitz
    if (save.rod && save.rod !== 'bamboo' && save.rod in SHOP.rods) save.rodsOwned.push(save.rod);
  } else {
    save.rodsOwned = save.rodsOwned.filter(id => typeof id === 'string');
    if (!save.rodsOwned.includes('bamboo')) save.rodsOwned.unshift('bamboo');
  }
  if (!save.baits || typeof save.baits !== 'object' || Array.isArray(save.baits)) {
    save.baits = {};
    // Altes Spiel: vom ausgerüsteten Köder ein paar Stück als Startvorrat
    if (firstTime && save.bait && save.bait !== 'bread' && save.bait in SHOP.baits) save.baits[save.bait] = 10;
  }
  for (const k of Object.keys(save.baits)) { const n = Math.floor(num(save.baits[k], 0)); if (n > 0) save.baits[k] = n; else delete save.baits[k]; }
  if (!Array.isArray(save.cooler)) {
    save.cooler = [];
    if (Array.isArray(save.fish)) for (const f of save.fish) { // save.fish ist neueste zuerst
      if (save.cooler.length >= coolerCap(save)) break;
      const e = cleanEntry(f); if (e) save.cooler.push(e);
    }
  } else save.cooler = save.cooler.map(cleanEntry).filter(Boolean);
  return save;
}
function cleanEntry(f) {
  if (!f || typeof f.id !== 'string') return null;
  return { id: f.id, len: num(f.len, 0), weight: Math.max(0, Math.round(num(f.weight, 0))), t: num(f.t, Date.now()), water: String(f.water || f.map || ''), ...(f.bonus ? { bonus: Math.min(1, num(f.bonus, 0)) } : {}), ...(f.smoked ? { smoked: 1 } : Number.isFinite(f.h) ? { h: f.h, ...(f.w ? { w: 1 } : {}) } : {}), ...(f.v && VARIANTS[f.v] ? { v: f.v } : {}), ...(f.night ? { night: f.night } : {}) };
}

export function coolerCap(save) { return (SHOP.coolers[clamp(save.coolerLevel | 0, 0, SHOP.coolers.length - 1)] || SHOP.coolers[0]).cap; }
export function coolerFull(save) { return (save.cooler || []).length >= coolerCap(save); }
export function coolerValue(save) { return (save.cooler || []).reduce((s, f) => s + fishPrice(f), 0); }
export function nextCooler(save) { return SHOP.coolers[(save.coolerLevel | 0) + 1] || null; }

/* Fisch in die Kühlbox legen; false, wenn sie voll ist */
export function addToCooler(save, entry) {
  if (!save.cooler) save.cooler = [];
  if (coolerFull(save)) return false;
  const e = cleanEntry({ ...entry, t: entry && entry.t ? entry.t : Date.now() });
  if (!e) return false;
  save.cooler.unshift(e);
  return true;
}
export function sellFish(save, index) {
  const f = (save.cooler || [])[index]; if (!f) return 0;
  const coins = fishPrice(f);
  save.cooler.splice(index, 1); save.money = (save.money | 0) + coins;
  return coins;
}
export function sellAll(save) {
  const coins = coolerValue(save);
  save.cooler = []; save.money = (save.money | 0) + coins;
  return coins;
}
export function releaseFish(save, index) {
  if (!(save.cooler || [])[index]) return false;
  save.cooler.splice(index, 1); return true;
}

/* Köder: Brot ist unbegrenzt, alles andere wird pro Wurf verbraucht */
export function baitCount(save, id) { return id === 'bread' ? Infinity : Math.max(0, ((save.baits || {})[id]) | 0); }
export function useBait(save, id) {
  if (id === 'bread') return true;
  const n = baitCount(save, id); if (n <= 0) return false;
  if (!save.baits) save.baits = {};
  if (n - 1 > 0) save.baits[id] = n - 1; else delete save.baits[id];
  return true;
}

/* Besitz: kind 'rod' | 'bait' | 'cooler' (bei 'cooler' ist id der Ausbau-Index 0–3) */
export function owns(save, kind, id) {
  if (kind === 'rod') return (save.rodsOwned || ['bamboo']).includes(id) || id === 'bamboo';
  if (kind === 'bait') return baitCount(save, id) > 0;
  if (kind === 'cooler') return (save.coolerLevel | 0) >= (id | 0);
  return false;
}

export function priceOf(kind, id, save) {
  if (kind === 'rod') return SHOP.rods[id];
  if (kind === 'bait') return SHOP.baits[id] && SHOP.baits[id].price;
  if (kind === 'cooler') { const n = save ? nextCooler(save) : SHOP.coolers[id | 0]; return n ? n.price : undefined; }
}

/* Kaufen: kind 'rod' | 'bait' | 'cooler' (bei 'cooler' wird immer die nächstgrößere Kühlbox gekauft) */
export function buy(save, kind, id) {
  const money = save.money | 0, lack = p => ({ ok: false, msg: `Dir fehlen noch ${fmtN(p - money)} ${CURRENCY}.` });
  if (kind === 'rod') {
    const p = SHOP.rods[id], name = rodInfo(id).name;
    if (p === undefined) return { ok: false, msg: 'Diese Rute gibt es im Laden nicht.' };
    if (owns(save, 'rod', id)) return { ok: false, msg: `Die ${name} hast du schon.` };
    if (money < p) return lack(p);
    save.money = money - p; (save.rodsOwned = save.rodsOwned || ['bamboo']).push(id);
    return { ok: true, msg: `${name} gekauft!` };
  }
  if (kind === 'bait') {
    const s = SHOP.baits[id], name = baitInfo(id).name;
    if (!s) return { ok: false, msg: 'Diesen Köder gibt es im Laden nicht.' };
    if (id === 'bread' || !s.pack) return { ok: false, msg: `${name} ist kostenlos und unbegrenzt.` };
    if (money < s.price) return lack(s.price);
    save.money = money - s.price; save.baits = save.baits || {}; save.baits[id] = baitCount(save, id) + s.pack;
    return { ok: true, msg: `+${s.pack} ${name} gekauft.` };
  }
  if (kind === 'cooler') {
    const n = nextCooler(save);
    if (!n) return { ok: false, msg: 'Du hast schon die größte Kühlbox.' };
    if (money < n.price) return lack(n.price);
    save.money = money - n.price; save.coolerLevel = (save.coolerLevel | 0) + 1;
    return { ok: true, msg: `Neue Kühlbox mit ${n.cap} Plätzen!` };
  }
  return { ok: false, msg: 'Das gibt es im Laden nicht.' };
}

/* ---------------- Oberfläche ---------------- */
const CSS = `
.eco{--eco-gold:#ffd166;--eco-ok:#7ee0a0;--eco-bad:#ff8a7a;display:flex;flex-direction:column;gap:10px;color:var(--ink,#f3f2ee);font-size:14px;line-height:1.35}
.eco *{box-sizing:border-box}
.eco-coin{display:inline-block;flex:none;width:.85em;height:.85em;border-radius:50%;vertical-align:-.1em;background:radial-gradient(circle at 35% 30%,#fff1b8 0 18%,#f6c445 45%,#c48a1c 100%);box-shadow:inset 0 0 0 1.5px rgba(110,64,0,.55),0 1px 2px rgba(0,0,0,.35)}
.eco-money{display:inline-flex;align-items:center;gap:6px;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}
.eco-money .eco-coin{width:14px;height:14px}
.eco-head{position:sticky;top:0;z-index:2;display:flex;flex-direction:column;gap:8px;margin:0 -4px;padding:8px 4px 8px;background:rgba(23,25,31,.98);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border-bottom:1px solid rgba(255,255,255,.07)}
.eco-row{display:flex;align-items:center;gap:10px}
.eco-wallet{display:flex;align-items:center;gap:8px;min-height:44px;padding:0 14px;border-radius:14px;background:var(--bg2,rgba(255,255,255,.08))}
.eco-wallet .eco-coin{width:20px;height:20px}
.eco-wallet b{font-family:var(--display,inherit);font-size:20px;font-variant-numeric:tabular-nums}
.eco-wallet span{color:var(--mute,#a3a5b0);font-size:12px}
.eco-wallet.bump b{animation:ecoBump .45s ease-out}
@keyframes ecoBump{30%{transform:scale(1.18);color:var(--eco-gold)}}
.eco-cap{flex:1;min-width:0;font-size:12.5px;color:var(--mute,#a3a5b0)}
.eco-cap b{color:var(--ink,#fff)}
.eco-bar{height:8px;margin-top:5px;border-radius:6px;background:rgba(255,255,255,.12);overflow:hidden}
.eco-bar i{display:block;height:100%;border-radius:6px;background:var(--eco-gold)}
.eco-cap.full .eco-bar i{background:var(--eco-bad)}
.eco-msg{font-size:13px;font-weight:600;padding:8px 12px;border-radius:12px;background:rgba(255,255,255,.06);transition:opacity .3s}
.eco-msg:empty{display:none}
.eco-msg.ok{color:var(--eco-ok);background:rgba(126,224,160,.1)}
.eco-msg.bad{color:var(--eco-bad);background:rgba(255,138,122,.1)}
.eco-msg.fade{opacity:0}
.eco-btn{display:inline-flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;min-height:46px;padding:6px 12px;border-radius:13px;border:0;font:inherit;font-weight:700;font-size:13.5px;line-height:1.15;color:var(--ink,#fff);background:rgba(255,255,255,.12);cursor:pointer;text-align:center;transition:transform .08s,background .15s}
.eco-btn:active:not(:disabled){transform:scale(.97)}
.eco-btn small{font-weight:600;font-size:11.5px;opacity:.8}
.eco-btn .eco-l{display:inline-flex;align-items:center;white-space:nowrap}
.eco-btn .eco-l .eco-coin{margin:0 .05em 0 .3em}
.eco-btn.pri{background:var(--acc,#ff6a3d);color:#fff}
.eco-btn.gold{background:var(--eco-gold);color:#3a2a00}
.eco-btn.ghost{background:transparent;box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.18);color:var(--mute,#a3a5b0)}
.eco-btn.on{background:transparent;box-shadow:inset 0 0 0 2px var(--acc,#ff6a3d);color:var(--ink,#fff);cursor:default}
.eco-btn:disabled:not(.on){background:rgba(255,255,255,.06);color:var(--mute,#a3a5b0);cursor:default}
.eco-btn:disabled .eco-coin{filter:grayscale(.7) brightness(.8)}
.eco-wide{width:100%;min-height:54px;font-size:15.5px}
.eco-warn{font-size:13px;color:var(--eco-bad);padding:0 2px}
.eco-list{display:flex;flex-direction:column;gap:8px}
.eco-fish{display:grid;grid-template-columns:80px 1fr auto;grid-template-areas:"img info price" "acts acts acts";align-items:center;column-gap:10px;row-gap:8px;padding:10px;border-radius:16px;background:var(--bg2,rgba(255,255,255,.08));border:1.5px solid transparent}
.eco-fish.trophy{border-color:rgba(255,209,102,.55);background:linear-gradient(135deg,rgba(255,209,102,.13),var(--bg2,rgba(255,255,255,.08)) 60%)}
.eco-fish canvas{grid-area:img;width:80px;height:40px;image-rendering:pixelated;image-rendering:crisp-edges;border-radius:8px;background:radial-gradient(ellipse at center,rgba(90,160,200,.22),transparent 72%)}
.eco-fi{grid-area:info;min-width:0}
.eco-fi b{display:block;font-size:15px;overflow-wrap:anywhere}
.eco-fi span{display:block;color:var(--mute,#a3a5b0);font-size:12.5px}
.eco-fi .eco-tro{display:inline-block;padding:2px 7px;border-radius:99px;background:var(--eco-gold);color:#3a2a00;font-style:normal;font-size:10.5px;font-weight:800;line-height:1.3;vertical-align:2px;letter-spacing:.02em}
.eco-price{grid-area:price;display:flex;align-items:center;gap:5px;font-family:var(--display,inherit);font-weight:700;font-size:18px;font-variant-numeric:tabular-nums}
.eco-acts{grid-area:acts;display:grid;grid-template-columns:1fr 1fr;gap:8px}
.eco-empty{text-align:center;padding:28px 16px;border-radius:16px;background:var(--bg2,rgba(255,255,255,.08));color:var(--mute,#a3a5b0)}
.eco-empty b{display:block;color:var(--ink,#fff);font-family:var(--display,inherit);font-size:18px;margin-bottom:4px}
.eco-empty .eco-ico{width:56px;height:36px;margin:0 auto 10px;border-radius:8px 8px 10px 10px;background:linear-gradient(#3a8fd0 0 30%,#e9edf2 30%);box-shadow:inset 0 0 0 2px rgba(0,0,0,.25);position:relative}
.eco-empty .eco-ico::after{content:"";position:absolute;left:18px;right:18px;top:-6px;height:6px;border:2px solid #c9ced6;border-bottom:0;border-radius:6px 6px 0 0}
.eco-h{margin:10px 2px 0;font-size:11px;text-transform:uppercase;letter-spacing:.09em;color:var(--mute,#a3a5b0);font-weight:700}
.eco-hint{font-size:12px;color:var(--mute,#a3a5b0);margin:0 2px}
.eco-item{display:flex;flex-direction:column;gap:8px;padding:12px;border-radius:16px;background:var(--bg2,rgba(255,255,255,.08));border:1.5px solid transparent}
.eco-item.on{border-color:var(--acc,#ff6a3d)}
.eco-ih{display:flex;align-items:center;gap:9px}
.eco-ih b{font-size:15px;flex:1;min-width:0}
.eco-ih .eco-dot{width:16px;height:16px;border-radius:50%;flex:none;box-shadow:inset 0 0 0 1.5px rgba(0,0,0,.3)}
.eco-tag{font-size:11.5px;font-weight:700;padding:3px 9px;border-radius:99px;background:rgba(255,255,255,.1);color:var(--mute,#a3a5b0);white-space:nowrap}
.eco-tag.own{background:rgba(126,224,160,.14);color:var(--eco-ok)}
.eco-tag.zero{background:rgba(255,138,122,.12);color:var(--eco-bad)}
.eco-desc{font-size:12.5px;color:var(--mute,#a3a5b0);margin:-2px 0 0}
.eco-stats{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.eco-stat{font-size:11.5px;color:var(--mute,#a3a5b0)}
.eco-stat div{display:flex;justify-content:space-between;gap:6px}
.eco-stat b{color:var(--ink,#fff);font-size:12.5px}
.eco-stat .eco-bar{height:6px;margin-top:4px}
.eco-stat .eco-bar i{background:#5ab0ff}
.eco-stat.str .eco-bar i{background:#7ee0a0}
.eco-two{display:grid;grid-template-columns:1.45fr 1fr;gap:8px}
.eco-steps{display:flex;gap:6px}
.eco-steps span{flex:1;text-align:center;padding:7px 0;border-radius:10px;font-size:12.5px;font-weight:700;background:rgba(255,255,255,.06);color:var(--mute,#a3a5b0)}
.eco-steps span.have{background:rgba(255,209,102,.18);color:var(--eco-gold)}
.eco-steps span.cur{box-shadow:inset 0 0 0 1.5px var(--eco-gold)}
.eco-badge{display:inline-flex;align-items:center;gap:6px;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}
.eco-badge .eco-coin{width:13px;height:13px}
`;
export function ensureCss() {
  if (typeof document === 'undefined' || document.getElementById('eco-css')) return;
  const s = document.createElement('style'); s.id = 'eco-css'; s.textContent = CSS; document.head.appendChild(s);
}

const COIN = '<i class="eco-coin" aria-hidden="true"></i>';
export function moneyBadgeHTML(save) {
  ensureCss();
  return `<span class="eco-badge" title="${CURRENCY}" aria-label="${fmtN(save.money | 0)} ${CURRENCY}">${COIN}<b>${fmtN(save.money | 0)}</b></span>`;
}
const walletHTML = (save, bump) => `<div class="eco-wallet${bump ? ' bump' : ''}" aria-label="${fmtN(save.money | 0)} ${CURRENCY}">${COIN}<b>${fmtN(save.money | 0)}</b><span>${CURRENCY}</span></div>`;

/* Nachricht + Neuzeichnen: der Zustand (Nachricht, Geld-Animation) lebt nur bis zum nächsten Neuzeichnen */
function mount(root, html, state) {
  const sc = scroller(root), top = sc ? sc.scrollTop : 0;
  root.innerHTML = '';
  const w = document.createElement('div'); w.className = 'eco'; w.innerHTML = html; root.appendChild(w);
  if (sc) {
    sc.scrollTop = top;
    const head = w.querySelector('.eco-head'), pt = parseFloat(getComputedStyle(sc).paddingTop) || 0;
    if (head && pt) { head.style.top = -pt + 'px'; head.style.paddingTop = (8 + pt) + 'px'; if (sc === root) head.style.marginTop = -pt + 'px'; }
  }
  const m = w.querySelector('.eco-msg');
  if (m && state && state.msg) {
    m.textContent = state.msg; m.className = 'eco-msg ' + (state.ok ? 'ok' : 'bad');
    const msg = state.msg;
    setTimeout(() => { if (m.isConnected && m.textContent === msg) m.classList.add('fade'); }, 3200);
  }
  return w;
}
function scroller(el) { for (let e = el; e && e !== document.body && e !== document.documentElement; e = e.parentElement) { if (/auto|scroll/.test(getComputedStyle(e).overflowY)) return e; } return null; }

/* Kühlbox: Geld, Plätze, Fische mit Preis, Verkaufen / Freilassen / Alle verkaufen */
export function renderCooler(root, opts, state) {
  ensureCss();
  if (!Array.isArray(opts.save.cooler) || !Array.isArray(opts.save.rodsOwned)) initEconomy(opts.save);
  const { save, onChange, drawFish } = opts, fW = opts.fmtW || defW, fL = opts.fmtL || defL;
  const cap = coolerCap(save), n = save.cooler.length, total = coolerValue(save), full = n >= cap;
  let h = `<div class="eco-head"><div class="eco-row">${walletHTML(save, state && state.bump)}
      <div class="eco-cap${full ? ' full' : ''}"><b>${n} / ${cap}</b> Plätze belegt<div class="eco-bar"><i style="width:${Math.min(100, n / cap * 100)}%"></i></div></div></div>
    <div class="eco-msg" aria-live="polite"></div></div>`;
  if (!n) {
    h += `<div class="eco-empty"><div class="eco-ico"></div><b>Die Kühlbox ist leer</b>Fang ein paar Fische und verkauf sie hier.<br>Für das Geld gibt es im Laden bessere Ruten, Köder und eine größere Kühlbox.</div>`;
  } else {
    if (full) h += `<div class="eco-warn">Die Kühlbox ist voll. Verkaufe oder lass Fische frei, damit neue hineinpassen.</div>`;
    h += `<button class="eco-btn gold eco-wide" data-eco="sellall"><span class="eco-l">Alle verkaufen (+${fmtN(total)} ${COIN})</span></button><div class="eco-list">`;
    save.cooler.forEach((f, i) => {
      const tro = isTrophy(f), p = fishPrice(f);
      h += `<div class="eco-fish${tro ? ' trophy' : ''}"><canvas data-eco-sprite="${esc(f.id)}" data-eco-v="${f.v || ''}" width="160" height="80"></canvas>
        <div class="eco-fi"><b>${esc(fishName(f.id))}${vName(f) ? ` <em class="eco-tro var-${f.v}">${vName(f)}</em>` : ''}${tro ? ' <em class="eco-tro">Prachtstück</em>' : ''}${f.smoked ? ' <em class="eco-tro smk">Geräuchert</em>' : ''}</b>${opts.fresh ? opts.fresh(f) : ''}<span>${fL(f.len)} · ${fW(f.weight)}</span>${f.water ? `<span>${esc((opts.waterName || (x => x))(f.water))}</span>` : ''}</div>
        <div class="eco-price">${COIN}${fmtN(p)}</div>
        <div class="eco-acts${opts.pond && !f.smoked && !FISH_BY_ID[f.id]?.crab ? ' three' : ''}"><button class="eco-btn pri" data-eco="sell" data-i="${i}"><span class="eco-l">Verkaufen</span></button>${opts.pond && !f.smoked && !FISH_BY_ID[f.id]?.crab ? `<button class="eco-btn" data-eco="pond" data-i="${i}" ${opts.pond.room ? "" : "disabled"}><span class="eco-l">${opts.pond.room ? "In den Teich" : "Teich voll"}</span></button>` : ""}<button class="eco-btn ghost" data-eco="free" data-i="${i}"><span class="eco-l">Freilassen</span></button></div></div>`;
    });
    h += '</div>';
  }
  const w = mount(root, h, state);
  if (drawFish) w.querySelectorAll('canvas[data-eco-sprite]').forEach(c => { try { drawFish(c, c.dataset.ecoSprite, c.dataset.ecoV || null, 4); } catch (e) { } });
  w.addEventListener('click', e => {
    const b = e.target.closest('[data-eco]'); if (!b || b.disabled) return;
    const act = b.dataset.eco, i = +b.dataset.i, f = save.cooler[i];
    let st = null; if (act === 'pond') { opts.pond.add(i); return; }
    if (act === 'sellall') { const c = sellAll(save); st = { ok: true, bump: true, msg: `Alles verkauft: +${fmtN(c)} ${CURRENCY}` }; }
    else if (act === 'sell' && f) { const c = sellFish(save, i); st = { ok: true, bump: true, msg: `${fishName(f.id)} verkauft: +${fmtN(c)} ${CURRENCY}` }; }
    else if (act === 'free' && f) { releaseFish(save, i); st = { ok: true, msg: `${fishName(f.id)} schwimmt wieder frei.` }; }
    else return;
    renderCooler(root, opts, st);
    if (onChange) onChange();
  });
  return w;
}

/* Laden: Ruten, Köder, Kühlbox */
export function renderShop(root, opts, state) {
  ensureCss();
  if (!Array.isArray(opts.save.cooler) || !Array.isArray(opts.save.rodsOwned)) initEconomy(opts.save);
  const { save, onChange, onEquip } = opts;
  const eq = opts.equipped || (opts.equipped = { rod: save.rod || 'bamboo', bait: save.bait || 'bread' });
  const money = save.money | 0;
  const rods = Object.keys(SHOP.rods).sort((a, b) => SHOP.rods[a] - SHOP.rods[b]).map(rodInfo);
  const maxR = Math.max(...rods.map(r => r.range)), maxS = Math.max(...rods.map(r => r.strength));
  const priceBtn = (data, label, price, wide) => {
    const ok = money >= price;
    return `<button class="eco-btn ${ok ? 'pri' : ''}${wide ? ' eco-wide' : ''}" ${data} ${ok ? '' : 'disabled'}><span class="eco-l">${label} · ${fmtN(price)} ${COIN}</span>${ok ? '' : `<small>Noch ${fmtN(price - money)} ${CURRENCY}</small>`}</button>`;
  };
  let h = `<div class="eco-head"><div class="eco-row">${walletHTML(save, state && state.bump)}<p class="eco-hint" style="flex:1">Münzen bekommst du für Fische aus der Kühlbox.</p></div><div class="eco-msg" aria-live="polite"></div></div>`;

  h += '<h4 class="eco-h">Ruten</h4>';
  for (const r of rods) {
    const have = owns(save, 'rod', r.id), on = eq.rod === r.id;
    h += `<div class="eco-item${on ? ' on' : ''}"><div class="eco-ih"><b>${esc(r.name)}</b>${have && !on ? '<span class="eco-tag own">Im Besitz</span>' : ''}</div>
      ${r.desc ? `<p class="eco-desc">${esc(r.desc)}</p>` : ''}
      <div class="eco-stats"><div class="eco-stat"><div><span>Wurfweite</span><b>${fmtN(r.range)} m</b></div><div class="eco-bar"><i style="width:${r.range / maxR * 100}%"></i></div></div>
        <div class="eco-stat str"><div><span>Schnurstärke</span><b>×${fmtD(r.strength)}</b></div><div class="eco-bar"><i style="width:${r.strength / maxS * 100}%"></i></div></div></div>
      ${on ? '<button class="eco-btn on eco-wide" disabled><span class="eco-l">Ausgerüstet</span></button>'
        : have ? `<button class="eco-btn eco-wide" data-eco="equip-rod" data-id="${r.id}"><span class="eco-l">Ausrüsten</span></button>`
        : priceBtn(`data-eco="buy-rod" data-id="${r.id}"`, 'Kaufen', SHOP.rods[r.id], true)}</div>`;
  }

  h += '<h4 class="eco-h">Köder</h4><p class="eco-hint">Brot gibt es immer. Andere Köder kaufst du in Packungen, pro Wurf geht einer drauf.</p>';
  for (const id of Object.keys(SHOP.baits)) {
    const b = baitInfo(id), s = SHOP.baits[id], cnt = baitCount(save, id), on = eq.bait === id, free = id === 'bread' || !s.pack;
    const tag = free ? '<span class="eco-tag own">Unbegrenzt</span>' : `<span class="eco-tag${cnt ? ' own' : ' zero'}">${fmtN(cnt)} im Vorrat</span>`;
    const use = on ? '<button class="eco-btn on" disabled><span class="eco-l">In Benutzung</span></button>'
      : `<button class="eco-btn" data-eco="equip-bait" data-id="${id}" ${cnt > 0 ? '' : 'disabled'}><span class="eco-l">Benutzen</span></button>`;
    const ok = money >= s.price;
    const buyB = free ? '<button class="eco-btn" disabled><span class="eco-l">Kostenlos</span></button>'
      : `<button class="eco-btn ${ok ? 'pri' : ''}" data-eco="buy-bait" data-id="${id}" ${ok ? '' : 'disabled'}><span class="eco-l">Packung kaufen</span><small class="eco-l">${ok ? `+${s.pack} für ${fmtN(s.price)} ${COIN}` : `+${s.pack} · noch ${fmtN(s.price - money)} ${CURRENCY}`}</small></button>`;
    h += `<div class="eco-item${on ? ' on' : ''}"><div class="eco-ih"><i class="eco-dot" style="background:${b.color}"></i><b>${esc(b.name)}</b>${tag}</div>
      ${b.desc ? `<p class="eco-desc">${esc(b.desc)}</p>` : ''}<div class="eco-two">${buyB}${use}</div></div>`;
  }

  const lv = save.coolerLevel | 0, nx = nextCooler(save);
  h += `<h4 class="eco-h">Kühlbox</h4><div class="eco-item"><div class="eco-ih"><b>Kühlbox</b><span class="eco-tag own">${coolerCap(save)} Plätze</span></div>
    <p class="eco-desc">Mehr Platz heißt: länger angeln, bevor du verkaufen musst.</p>
    <div class="eco-steps">${SHOP.coolers.map((c, i) => `<span class="${i <= lv ? 'have' : ''}${i === lv ? ' cur' : ''}">${c.cap}</span>`).join('')}</div>
    ${nx ? priceBtn('data-eco="buy-cooler"', `${nx.cap} Plätze kaufen`, nx.price, true) : '<button class="eco-btn on eco-wide" disabled><span class="eco-l">Größte Kühlbox</span></button>'}</div>`;

  const w = mount(root, h, state);
  w.addEventListener('click', e => {
    const b = e.target.closest('[data-eco]'); if (!b || b.disabled) return;
    const act = b.dataset.eco, id = b.dataset.id;
    let st = null;
    if (act === 'equip-rod' || act === 'equip-bait') {
      const kind = act === 'equip-rod' ? 'rod' : 'bait';
      eq[kind] = id; if (onEquip) onEquip(kind, id);
      st = { ok: true, msg: `${kind === 'rod' ? rodInfo(id).name : baitInfo(id).name} ${kind === 'rod' ? 'ausgerüstet' : 'am Haken'}.` };
    } else if (act.startsWith('buy-')) {
      const kind = act.slice(4), r = buy(save, kind, id);
      st = { ok: r.ok, msg: r.msg };
      if (r.ok && kind === 'rod' && opts.autoEquip !== false) { eq.rod = id; if (onEquip) onEquip('rod', id); st.msg = `${rodInfo(id).name} gekauft und ausgerüstet!`; }
    } else return;
    renderShop(root, opts, st);
    if (onChange) onChange();
  });
  return w;
}

/* ---------------- Hilfen ---------------- */
function num(v, d) { return typeof v === 'number' && isFinite(v) ? v : d; }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function fmtN(n) { return Math.round(n).toLocaleString('de-DE'); }
function fmtD(n) { return n.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 2 }); }
function defW(g) { return g >= 1000 ? (g / 1000).toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' kg' : Math.round(g) + ' g'; }
function defL(l) { return (+l).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' cm'; }
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
