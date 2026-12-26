// Angelspiel – Drill: Balken im Fisch halten. Halten = Balken steigt, loslassen = Balken sinkt.
// Jede Art kämpft anders; bessere Ruten machen den Balken länger und die Rolle schneller.
// Reine Logik ohne Darstellung, damit sie sich simulieren lässt (tools/sim-fight.mjs).

/* Kampfverhalten */
export const STYLES = {
  calm:   { name: 'gemütlich',   hint: 'Schwimmt ruhig auf und ab.' },
  dart:   { name: 'zappelig',    hint: 'Kurze, schnelle Haken. Tippen statt halten!' },
  heavy:  { name: 'zäh',         hint: 'Zieht lange und kräftig in eine Richtung.' },
  runner: { name: 'explosiv',    hint: 'Steht still und schießt plötzlich los.' },
  wriggle:{ name: 'windet sich', hint: 'Pendelt ohne Pause hin und her.' }
};
const STYLE_OF = {
  perch: 'dart', ruffe: 'dart', bleak: 'dart', dace: 'dart', gudgeon: 'dart', grayling: 'dart', browntrout: 'dart', rainbowtrout: 'runner',
  carp: 'heavy', tench: 'heavy', bream: 'heavy', barbel: 'heavy', wels: 'heavy', gibel: 'heavy',
  pike: 'runner', zander: 'runner', chub: 'runner', ide: 'runner',
  eel: 'wriggle', burbot: 'wriggle',
  asp: 'runner', vimba: 'calm', loach: 'dart', stickleback: 'dart', smelt: 'dart', sturgeon: 'heavy', brooktrout: 'dart', char: 'runner', mackerel: 'dart', herring: 'calm', flounder: 'heavy', plaice: 'heavy', turbot: 'heavy', garfish: 'runner', seabass: 'runner', whiting: 'calm', saithe: 'heavy', cod: 'heavy', seatrout: 'runner', salmon: 'runner'
};
export const styleOf = id => STYLE_OF[id] || 'calm';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

/* fish: { id, power, weight }, rod: aus gear.rig(), dist: Entfernung beim Biss (m)
   opt: easy = die ersten drei Fische, start = Vorsprung durch den Anschlag
   Schnur: load = Fischgewicht zu Tragkraft. Unter 0,7 kann nichts reißen, darüber spannt sie sich bei jeder Flucht, wenn man weiter hält. */
export function newFight(fish, rod, dist, rnd = Math.random, opt = {}) {
  const D = clamp(fish.power, 0.05, 1.7) * (opt.easy ? 0.5 : 1);
  const len = opt.easy ? 0.44 : clamp(0.275 + (rod.strength - 1) * 0.036 - D * 0.045, 0.17, 0.34), load = rod.lineKg ? (fish.weight || 0) / 1000 / rod.lineKg : 0;
  return {
    style: styleOf(fish.id), D, len, reel: rod.reel, strength: rod.strength, dist0: dist, dist,
    bar: 0.15, barV: 0,                 // Unterkante des Balkens, Tempo
    fish: 0.3, fishV: 0, target: 0.35, wait: 0.7, t: 0, phase: rnd() * 6.28,
    run: 0, warn: 0, runCd: 2.5 + rnd() * 2, lastRun: false,
    strain: 0, load, need: rod.net ? 0.85 : 1,
    progress: opt.start ?? 0.34, inside: true, out: 0, perfect: true, side: 0, sideT: 0, angle: 0
  };
}

function pickTarget(f, rnd) {
  const D = f.D;
  switch (f.style) {
    case 'dart': f.target = clamp(f.fish + (rnd() < 0.5 ? -1 : 1) * (0.1 + rnd() * (0.16 + D * 0.13)), 0.04, 0.96); f.wait = 0.25 + rnd() * 0.55; f.spd = 0.5 + D * 0.34; break;
    case 'heavy': f.target = rnd() < 0.62 ? rnd() * 0.45 : 0.45 + rnd() * 0.5; f.wait = 0.9 + rnd() * 1.1; f.spd = 0.24 + D * 0.24; break;
    case 'runner': f.target = clamp(f.fish + (rnd() - 0.5) * 0.34, 0.06, 0.94); f.wait = 0.45 + rnd() * 0.6; f.spd = 0.26 + D * 0.24; break;
    case 'wriggle': f.target = 0.25 + rnd() * 0.5; f.wait = 1.2 + rnd(); f.spd = 0.3 + D * 0.2; break;
    default: f.target = 0.08 + rnd() * 0.84; f.wait = 0.9 + rnd() * 1.2; f.spd = 0.2 + D * 0.4;
  }
}

/* Testmodus: leichter Drill */
export function easeFight(f) { f.D = 0.05; f.len = 0.6; f.runCd = 1e9; f.style = 'calm'; return f; }
/* Ein Schritt. hold: Knopf gedrückt. Rückgabe: null | 'caught' | 'escaped' */
export function fightStep(f, hold, dt, rnd = Math.random) {
  f.t += dt; const D = f.D;
  // Balken
  f.barV += (hold ? 2.5 : -2.3) * dt; f.barV *= 1 - Math.min(1, dt * 1.1);
  f.bar += f.barV * dt; const top = 1 - f.len;
  if (f.bar < 0) { f.bar = 0; f.barV = Math.abs(f.barV) > 0.35 ? -f.barV * 0.35 : 0; }
  if (f.bar > top) { f.bar = top; f.barV = Math.abs(f.barV) > 0.35 ? -f.barV * 0.3 : 0; }
  // Fluchten: kurz angekündigt, dann schießt der Fisch los
  if (f.warn > 0) {
    f.warn -= dt;
    if (f.warn <= 0) { f.run = (f.style === 'runner' ? 0.8 : 0.45) + rnd() * 0.35; f.target = f.fish > 0.5 ? 0.03 + rnd() * 0.2 : 0.77 + rnd() * 0.2; f.runs = (f.runs || 0) + 1; }
  } else if (f.run > 0) {
    f.run -= dt;
    // Räuber schlagen mitten in der Flucht noch einen Haken
    if (f.style === 'runner' && Math.abs(f.fish - f.target) < 0.05 && rnd() < dt * 5) f.target = f.fish > 0.5 ? 0.05 + rnd() * 0.3 : 0.65 + rnd() * 0.3;
  }
  else {
    f.runCd -= dt;
    const final = !f.lastRun && f.progress > 0.82 && D > 0.45;
    if (final) f.lastRun = true;
    if (final || (f.runCd <= 0 && D > 0.3)) {
      f.warn = 0.4; const eager = f.style === 'runner' ? 0.27 : f.style === 'heavy' ? 1.1 : 1;
      f.runCd = (3.2 + rnd() * 3.2) * eager / (0.75 + D * 0.35);
    }
  }
  // Fisch
  f.wait -= dt; if (f.wait <= 0 && f.run <= 0) pickTarget(f, rnd);
  const spd = f.run > 0 ? 0.78 + D * 0.62 : (f.spd || 0.3) * (f.warn > 0 ? 0.3 : 1);
  let goal = f.target; if (f.style === 'wriggle' && f.run <= 0) goal += Math.sin(f.t * (1.7 + D * 0.7) + f.phase) * (0.13 + D * 0.05);
  const want = clamp((goal - f.fish) * 6, -spd, spd);
  f.fishV += (want - f.fishV) * Math.min(1, dt * 8); f.fish = clamp(f.fish + f.fishV * dt, 0.02, 0.98);
  // Fortschritt
  const m = 0.03; f.inside = f.fish >= f.bar - m && f.fish <= f.bar + f.len + m;
  if (f.inside) { f.out = 0; f.progress += dt * 0.112 * Math.pow(f.reel, 0.6) / (0.55 + D * 1.2); }
  else { f.out += dt; if (f.t > 1.4) { f.lost = (f.lost || 0) + dt; if (f.lost > 1.1) f.perfect = false; } if (f.t > 1) f.progress -= dt * (0.062 + 0.03 * D) / Math.pow(f.strength, 0.3); }
  f.progress = clamp(f.progress, 0, 1);
  // Darstellung in der Welt: Entfernung, seitliches Ziehen
  f.dist = 1.5 + (f.dist0 - 1.5) * clamp(1 - (f.progress - 0.34) / 0.66, 0, 1.25);
  f.sideT -= dt; if (f.sideT <= 0) { f.side = rnd() < 0.5 ? -1 : 1; f.sideT = 0.8 + rnd() * 1.6; }
  f.angle += f.side * dt * (f.run > 0 ? 0.55 : 0.2) * (0.5 + D * 0.5); f.angle = clamp(f.angle * (1 - dt * 0.35), -0.8, 0.8);
  f.tension = clamp((f.inside ? 0.35 : 0.65) + (hold ? 0.15 : 0) + (f.run > 0 ? 0.25 : 0), 0, 1);
  // Schnurspannung: wächst beim Halten, wenn der Fisch flieht oder viel zu schwer ist; Loslassen entspannt
  const over = f.load - 0.7;
  if (over > 0) { const pull = (hold ? (f.run > 0 ? 1.25 : f.load > 1.3 ? 0.34 : 0.06) : -0.95) * (hold ? 0.45 + Math.min(1.7, over * 0.85) : 1); f.strain = clamp(f.strain + pull * dt, 0, 1); f.tension = Math.max(f.tension, f.strain); if (f.strain >= 1) return 'snapped'; }
  if (f.progress >= f.need) return 'caught';
  if (f.progress <= 0) return 'escaped';
  return null;
}
