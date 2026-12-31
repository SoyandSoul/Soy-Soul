// Fortschritt durchrechnen: node games/angelspiel/tools/sim-fortschritt.mjs [Läufe]
// Ein Bot spielt vom ersten Fisch bis zur letzten Legende: echte Fischverteilung, echter Drill, Preise, Aufträge, Läden, Karten.
import { readFileSync } from 'node:fs';
import { FISH, FISH_BY_ID, BAITS, pickFish, biteDelay, speciesWeights } from '../shared/fishdata.js';
import { newFight, fightStep } from '../shared/fight.js';
import { GEAR, initGear, buyGear, rig, has } from '../shared/gear.js';
import { initEconomy, fishPrice, coolerCap } from '../shared/economy.js';
import { totalStars, starsOf, tierOf, LEGENDS, legendReady, legendFish, hintCount, giveHint, rollTasks, feedTasks, legendsCaught } from '../shared/progress.js';
import { initTrophies, checkTrophies } from '../shared/trophies.js';
import { initPond } from '../shared/pond.js';
import { registerHooks } from 'node:module';
registerHooks({ resolve: (q, c, n) => q === 'three' ? { url: new URL('../lib/three.module.min.js', import.meta.url).href, shortCircuit: true } : n(q, c) }); // three liegt im Spielordner
const { DayClock } = await import('../shared/daynight.js');
const MAPS = JSON.parse(readFileSync(new URL('../maps/index.json', import.meta.url))); if (process.env.STERNE) process.env.STERNE.split(',').forEach((n, i) => MAPS[i].stars = +n); // Probe: STERNE=0,8,20,… node …
const RUNS = +process.argv[2] || 6, dt = 1 / 40, R = Math.random;
function fight(fish, rod, easy, delay, noise) {
  const f = newFight(fish, rod, 8, R, { easy, start: R() < 0.35 ? 0.46 : 0.36 }), h = []; let hold = false, res = null, err = 0, next = 0;
  while (!res && f.t < 120) { h.push(f.fish); if (h.length > delay) h.shift(); if (f.t > next) { next = f.t + 0.09; err = (R() - 0.5) * noise; hold = h[0] + err - (f.bar + f.len / 2) - f.barV * 0.32 > 0; if (f.strain > 0.72) hold = false; } res = fightStep(f, hold, dt); }
  return [res, f.t, f.perfect];
}
export function play({ delay = 9, noise = 0.2, hours = 40, plan = 0.7 } = {}) { // plan: wie zielstrebig neue Arten gesucht werden (0 = zufällig, 1 = immer)
  const s = { fish: [], records: {}, counts: {}, medals: {}, legends: {}, hints: {}, stats: {}, streak: 0, rod: 'bamboo', bait: 'bread', xp: 0 }; initEconomy(s); initGear(s); initTrophies(s); initPond(s);
  const c = new DayClock({}), log = { maps: {}, gear: {}, leg: {}, hour: [], money0: s.money | 0 }; let T = 0, map = MAPS[0], n = 0, lost = 0, snap = 0, tasks = [], day = -1, earned = 0, dry = 0, maxDry = 0, taskN = 0; const all = MAPS.flatMap(m => m.species).filter((v, i, a) => a.indexOf(v) === i).length;
  const min = () => T / 60, go = sec => { T += sec; c.speed = c.isNight ? 0.6 : 1; c.update(sec); };
  const env = (b, m, depth, reeds) => ({ species: m.species, bait: b, waterType: m.waterType, depth, nearReeds: reeds, phase: c.phase, season: c.season, weather: c.weather, current: m.waterType === 'river' });
  const buy = () => { const S = totalStars(s), open = MAPS.filter(m => m.stars <= S);
    const want = ['line', 'tool', 'rod', 'reel', 'cooler', 'camp'].flatMap(k => k === 'cooler' ? (GEAR.cooler[(s.coolerLevel | 0) + 1] ? [[k, 0, GEAR.cooler[(s.coolerLevel | 0) + 1].price * 1.4]] : []) : GEAR[k].filter(g => !s.own[k].includes(g.id) && g.stars <= S && g.id !== 'ice').map(g => [k, g.id, g.price * (k === 'camp' ? 1.6 : 1)])).sort((a, b) => a[2] - b[2]);
    for (const b of Object.keys(GEAR.bait)) if (b !== 'bread' && GEAR.bait[b].stars <= S && (s.baits[b] | 0) < 4 && s.money > GEAR.bait[b].price * 1.5 && open.some(m => m.species.some(i => (FISH_BY_ID[i].bait[b] || 0) > 0.3))) buyGear(s, 'bait', b, S);
    for (const [k, id] of want) { const r = buyGear(s, k, id, S); if (r.ok) { const nm = k === 'cooler' ? 'cooler' + s.coolerLevel : k + ':' + id; log.gear[nm] = min(); if (k === 'rod') s.rod = id; } else break; } };
  const sell = () => { for (const f of s.cooler) { const p = fishPrice(f); s.money += p; earned += p; } s.cooler = []; };
  while (min() < hours * 60) {
    const S = totalStars(s);
    for (const m of MAPS) if (m.stars <= S && log.maps[m.id] == null) log.maps[m.id] = min();
    if (day !== c.day) { day = c.day; tasks = rollTasks(s, map, { stars: S, season: c.season, extra: has(s, 'board') }); go(12); }
    if (s.cooler.length >= coolerCap(s) || (R() < 0.05 && s.cooler.length > 4)) { sell(); buy(); go(25); }
    // Wohin, welcher Köder? Erwartete neue Sterne je Biss
    const open = MAPS.filter(m => m.stars <= S), ready = LEGENDS.filter(l => !s.legends[l.map] && open.some(m => m.id === l.map) && hintCount(s, MAPS.find(m => m.id === l.map)) >= 2 && (rig(s).lineKg * 1.35 > l.weight / 1000)); let best = null;
    const opt = []; for (const m of open) for (const b of BAITS) { if (b.id !== 'bread' && !(s.baits[b.id] > 0)) continue; for (const [d, r] of [[1, false], [2, true], [4, false]]) { const e = env(b.id, m, d, r), w = speciesWeights(e), sum = w.reduce((q, x) => q + x[1], 0); if (sum < 3) continue; let g = 0; for (const [f, x] of w) { const st = starsOf(s, f.id); g += x / sum * (st === 0 ? 1 : st === 1 ? 0.33 : st === 2 ? 0.1 : 0) * (f.a * f.len[0] ** f.b / 1000 > rig(s).lineKg * 1.3 ? 0.05 : 1); }
      for (const l of ready) if (l.map === m.id && legendReady(l, e, c.time)) g += 0.5; opt.push([g * (m === map ? 1.15 : 1), m, b.id, d, r]); } }
    if (!opt.length) opt.push([0, map, 'bread', 2, false]); opt.sort((a, b) => b[0] - a[0]); best = R() < plan ? opt[0] : opt[R() * Math.min(opt.length, 25) | 0];
    if (best[1] !== map) { map = best[1]; go(35); }
    const e = env(best[2], map, best[3], best[4]), l = LEGENDS.find(q => q.map === map.id); let fish = l && !s.legends[l.map] && legendReady(l, e, c.time) && R() < 0.34 ? legendFish(l) : null, wait = fish ? 8 : biteDelay(e) * 0.85; if (!isFinite(wait)) { go(10); continue; } wait = R() < 0.5 ? Math.min(wait, 5 + R() * 3) : wait; fish = fish || pickFish(e);
    go(5 + wait); if (best[2] !== 'bread') s.baits[best[2]]--;
    if (R() < 0.07) { s.streak = 0; lost++; continue; } // zu früh oder zu spät
    const easy = n < 3, [res, t, perfect] = fight(fish, rig(s), easy, delay, noise); go(t);
    if (res !== 'caught') { lost++; if (res === 'snapped') { snap++; } s.streak = 0; go(3); continue; }
    n++; s.streak++; const before = totalStars(s), tier = tierOf(fish.size), F = FISH_BY_ID[fish.id]; s.counts[fish.id] = (s.counts[fish.id] | 0) + 1; s.medals[fish.id] = Math.max(s.medals[fish.id] ?? 0, tier); s.stats.streak = Math.max(s.stats.streak | 0, s.streak); if (perfect) s.stats.perfect = (s.stats.perfect | 0) + 1; if (R() < 0.35) s.stats.strike = (s.stats.strike | 0) + 1; const rec = s.records[fish.id]; if (!rec || fish.weight > rec.weight) s.records[fish.id] = { len: fish.len, weight: fish.weight };
    if (fish.legend) { s.legends[fish.legend] = 1; log.leg[fish.legend] = min(); s.money += LEGENDS.find(q => q.map === fish.legend).reward; earned += LEGENDS.find(q => q.map === fish.legend).reward; }
    else if (F.protect) { const p = Math.round(F.protect * (0.7 + fish.size)); s.money += p; earned += p; } else s.cooler.push({ id: fish.id, len: fish.len, weight: fish.weight, t: 1, bonus: Math.min(0.75, Math.min(0.3, (s.streak - 1) * 0.05) + (c.isNight ? 0.25 : 0)), ...(R() < 1 / 40 ? { v: 'albino' } : {}) });
    const done = feedTasks(tasks, { fish, phase: c.phase, streak: s.streak }); for (const q of done) { s.money += q.coins; earned += q.coins; taskN++; s.stats.tasks = (s.stats.tasks | 0) + 1; } if (done.length && tasks.every(q => q.have >= q.need)) giveHint(s, MAPS, totalStars(s), map.id);
    const m0 = s.money; checkTrophies(s, FISH.length); earned += s.money - m0;
    go(R() < 0.3 ? 6 : 3); if (totalStars(s) > before) { dry = T; } else maxDry = Math.max(maxDry, T - dry);
    if (c.isNight && !(has(s, 'lamp') && R() < 0.97)) { c.sleep(true); T += 6; sell(); buy(); }
    if (min() / 30 > log.hour.length) log.hour.push([totalStars(s), Object.keys(s.counts).length, s.money, n]);
    if (legendsCaught(s) === LEGENDS.length && log.end == null) { log.end = min(); log.endStars = totalStars(s); log.endKinds = Object.keys(s.counts).length; }
    if (Object.keys(s.counts).length >= all && log.all == null) log.all = min();
  }
  return { ...log, n, lost, snap, earned, money: s.money, stars: totalStars(s), kinds: Object.keys(s.counts).length, maxDry: maxDry / 60, taskN, days: c.day, missing: FISH.filter(f => !s.counts[f.id]).map(f => f.name) };
}
if (process.argv[1].endsWith('sim-fortschritt.mjs')) {
  const H = +process.argv[3] || 30, med = a => { const b = a.filter(x => x != null).sort((x, y) => x - y); return b.length ? b[b.length >> 1] : null; }, hm = m => m == null ? '   nie' : `${String(m / 60 | 0).padStart(2)}:${String(m % 60 | 0).padStart(2, '0')}`;
  for (const [name, o] of [['Gelegenheitsspieler', { delay: 13, noise: 0.3, plan: 0.35, hours: H }], ['Geübter Spieler', { delay: 8, noise: 0.16, plan: 0.75, hours: H }]]) {
    const L = Array.from({ length: RUNS }, () => play(o)); console.log(`\n== ${name} (Median aus ${RUNS} Läufen, Zeit h:min echte Spielzeit) ==`);
    console.log('Karten    ', MAPS.map(m => `${m.name} ${hm(med(L.map(l => l.maps[m.id])))}`).join(' | ')); console.log('Legenden  ', LEGENDS.map(l => `${l.map} ${hm(med(L.map(x => x.leg[l.map])))} (${L.filter(x => x.leg[l.map] != null).length}/${RUNS})`).join(' | '));
    console.log('Ausrüstung', Object.entries(L.reduce((a, l) => { for (const k in l.gear) (a[k] = a[k] || []).push(l.gear[k]); return a; }, {})).map(([k, v]) => [k, med(v), v.length]).sort((a, b) => a[1] - b[1]).map(([k, v, q]) => `${k} ${hm(v)}${q < RUNS ? `(${q})` : ''}`).join(' | '));
    console.log('Alle 30 min: ★/Arten/Münzen/Fische'); console.log('  ' + Array.from({ length: Math.min(24, H * 2) }, (_, i) => { const a = L.map(l => l.hour[i]).filter(Boolean); return a.length ? `${(i / 2).toFixed(1)}h ${med(a.map(x => x[0]))}/${med(a.map(x => x[1]))}/${Math.round(med(a.map(x => x[2])))}/${med(a.map(x => x[3]))}` : ''; }).join('  '));
    console.log(`Alle Legenden ${hm(med(L.map(l => l.end)))} (${L.filter(l => l.end != null).length}/${RUNS}), alle Arten ${hm(med(L.map(l => l.all)))} | am Ende ★ ${med(L.map(l => l.stars))}, Arten ${med(L.map(l => l.kinds))}, Münzen ${Math.round(med(L.map(l => l.money)))}, Tage ${med(L.map(l => l.days))}, längste Durststrecke ohne neuen Stern ${med(L.map(l => l.maxDry)).toFixed(0)} min`);
    console.log(`Verloren ${(100 * med(L.map(l => l.lost / (l.lost + l.n)))).toFixed(0)} %, Schnurrisse ${med(L.map(l => l.snap))}, es fehlen oft: ${Object.entries(L.flatMap(l => l.missing).reduce((a, x) => (a[x] = (a[x] || 0) + 1, a), {})).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  }
}
