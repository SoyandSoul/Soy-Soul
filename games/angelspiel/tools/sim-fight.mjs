// Drill-Balance prüfen: node games/angelspiel/tools/sim-fight.mjs
// Bot mit Reaktionszeit und Ungenauigkeit angelt jede Art mit mehreren Ruten.
import { FISH, RODS } from '../shared/fishdata.js';
import { newFight, fightStep, styleOf } from '../shared/fight.js';
const N = 300, dt = 1 / 60;
function run(id, power, rod, delay, noise) {
  const f = newFight({ id, power }, rod, 8), hist = []; let hold = false, res = null, err = 0, next = 0;
  while (!res && f.t < 90) {
    hist.push([f.fish, f.fishV]); if (hist.length > delay) hist.shift();
    if (f.t > next) { next = f.t + 0.09; err = (Math.random() - 0.5) * noise; const mid = f.bar + f.len / 2; hold = hist[0][0] + err - mid - f.barV * 0.32 > 0; }
    res = fightStep(f, hold, dt);
  }
  return [res === 'caught', f.t, f.perfect];
}
for (const [name, delay, noise] of [['Anfänger', 20, 0.34], ['Geübt', 13, 0.16]]) {
  console.log('\n' + name + ' (Reaktion ' + Math.round(delay / 60 * 1000) + ' ms)');
  for (const f of [...FISH].sort((a, b) => a.fight - b.fight)) for (const sz of [0.35]) {
    const power = f.fight * (0.55 + 0.6 * sz), row = [];
    for (const rid of ['bamboo', 'spin', 'carp']) {
      const rod = RODS.find(r => r.id === rid); let c = 0, T = 0, p = 0;
      for (let i = 0; i < N; i++) { const [ok, t, pf] = run(f.id, power, rod, delay, noise); if (ok) { c++; T += t; if (pf) p++; } }
      row.push(`${rid} ${String(Math.round(c / N * 100)).padStart(3)}% ${(T / Math.max(1, c)).toFixed(0)}s perf ${Math.round(p / N * 100)}%`);
    }
    console.log(f.name.padEnd(18), styleOf(f.id).padEnd(8), power.toFixed(2), row.join('  |  '));
  }
}
