// Drill-Balance prüfen: node games/angelspiel/tools/sim-fight.mjs
// Bot mit Reaktionszeit und Ungenauigkeit angelt jede Art mit drei Ausrüstungen. Bei roter Schnur lässt er los.
import { FISH, fishWeight } from '../shared/fishdata.js';
import { newFight, fightStep, styleOf } from '../shared/fight.js';
import { rig } from '../shared/gear.js';
const N = 250, dt = 1 / 60, own = { tool: ['net'], camp: [], rod: [], reel: [], line: [] };
const SETS = [['Start', rig({ rod: 'bamboo', reel: 'r1', line: 'l1', own: { ...own, tool: [] } })], ['Mitte', rig({ rod: 'feeder', reel: 'r2', line: 'l3', own })], ['Ende', rig({ rod: 'carp', reel: 'r4', line: 'l5', own })]];
function run(fish, rod, delay, noise) {
  const f = newFight(fish, rod, 8), hist = []; let hold = false, res = null, err = 0, next = 0;
  while (!res && f.t < 120) { hist.push([f.fish, f.fishV]); if (hist.length > delay) hist.shift();
    if (f.t > next) { next = f.t + 0.09; err = (Math.random() - 0.5) * noise; const mid = f.bar + f.len / 2; hold = hist[0][0] + err - mid - f.barV * 0.32 > 0; if (delay < 15 && f.strain > 0.72) hold = false; }
    res = fightStep(f, hold, dt); }
  return [res, f.t];
}
for (const [name, delay, noise] of [['Anfänger', 20, 0.34], ['Geübt', 13, 0.16]]) {
  console.log('\n' + name);
  for (const f of [...FISH].sort((a, b) => a.fight - b.fight)) { const sz = 0.35, len = f.len[0] + (f.len[1] - f.len[0]) * sz, weight = fishWeight(f, len), row = [];
    for (const [sn, rod] of SETS) { let c = 0, s = 0, T = 0; for (let i = 0; i < N; i++) { const [r, t] = run({ id: f.id, power: f.fight * (0.55 + 0.6 * sz), weight }, rod, delay, noise); if (r === 'caught') { c++; T += t; } if (r === 'snapped') s++; } row.push(`${sn} ${String(Math.round(c / N * 100)).padStart(3)}% ${(T / Math.max(1, c)).toFixed(0).padStart(2)}s Riss ${String(Math.round(s / N * 100)).padStart(2)}%`); }
    console.log(f.name.padEnd(18), styleOf(f.id).padEnd(8), (weight / 1000).toFixed(1).padStart(6) + ' kg', row.join(' | ')); }
}
