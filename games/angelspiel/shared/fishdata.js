// Angelspiel – Fische, Köder, Ruten, Level und Drill-Logik (ohne three.js, auch in Node testbar)

/* Köder: lvl = ab welchem Level freigeschaltet */
export const BAITS = [
  { id: 'bread',  name: 'Brot',        lvl: 1, desc: 'Weiche Brotflocke am einfachen Haken. Mögen viele Friedfische.', color: '#e9d8b0' },
  { id: 'corn',   name: 'Mais',        lvl: 2, desc: 'Süß und gelb. Karpfen, Schleien und Karauschen lieben ihn.', color: '#f2c935' },
  { id: 'maggot', name: 'Made',        lvl: 3, desc: 'Der Allrounder. Fast jeder Fisch probiert sie.', color: '#f3ead6' },
  { id: 'worm',   name: 'Wurm',        lvl: 4, desc: 'Lockt Barsche, Schleien und nachts Aale.', color: '#b8555a' },
  { id: 'dough',  name: 'Teig',        lvl: 5, desc: 'Selbst geknetet, mit Vanille. Für größere Friedfische.', color: '#e7c08b' },
  { id: 'lure',   name: 'Gummifisch',  lvl: 6, desc: 'Kunstköder für Raubfische wie Barsch und Hecht.', color: '#7ad36b' },
  { id: 'boilie', name: 'Boilie',      lvl: 8, desc: 'Harte Kugel für kapitale Karpfen.', color: '#c9733d' }
];

/* Ruten: range = maximale Wurfweite (m), strength = wie viel Spannung die Schnur verträgt */
export const RODS = [
  { id: 'bamboo', name: 'Bambusrute',    lvl: 1, range: 9,  strength: 1.0,  reel: 1.0, desc: 'Leicht und ehrlich. Für den Anfang genau richtig.' },
  { id: 'tele',   name: 'Teleskoprute',  lvl: 3, range: 14, strength: 1.25, reel: 1.15, desc: 'Weiter werfen, kräftigere Schnur.' },
  { id: 'spin',   name: 'Spinnrute',     lvl: 6, range: 18, strength: 1.5,  reel: 1.3, desc: 'Schnelle Rolle für Raubfische.' },
  { id: 'carp',   name: 'Karpfenrute',   lvl: 8, range: 22, strength: 2.0,  reel: 1.2, desc: 'Hält auch kapitalen Fischen stand.' }
];

/* Fischarten. len in cm, Gewicht in g = a * L^b (Längen-Gewichts-Beziehung)
   bait: Vorliebe 0..1 je Köder, habitat: shallow | deep | any, reeds: Bonus nahe Schilf, rare: Grundhäufigkeit, fight: Kampfkraft */
export const FISH = [
  { id: 'roach',   name: 'Rotauge',     latin: 'Rutilus rutilus',            len: [10, 35],  a: 0.0105, b: 3.05, rare: 30, fight: 0.35, habitat: 'any',     reeds: 1.1, waters: ['puddle', 'pond', 'lake'], xp: 10,
    bait: { bread: 0.9, corn: 0.6, maggot: 1, worm: 0.5, dough: 0.8 },
    look: { h: 0.34, back: '#4a5f72', side: '#c9d2d8', belly: '#f1f3f2', fin: '#e0693e', eye: '#d84a3a', pattern: 'scales' },
    info: 'Einer der häufigsten Fische in Teichen und Seen. Erkennbar am roten Auge.' },
  { id: 'rudd',    name: 'Rotfeder',    latin: 'Scardinius erythrophthalmus', len: [12, 35],  a: 0.0125, b: 3.0, rare: 20, fight: 0.35, habitat: 'shallow', reeds: 1.8, waters: ['puddle', 'pond', 'lake'], xp: 12,
    bait: { bread: 0.85, corn: 0.7, maggot: 0.8, worm: 0.4, dough: 0.6 },
    look: { h: 0.36, back: '#6a6a3a', side: '#d8bf72', belly: '#f2e6c0', fin: '#e8322e', eye: '#e5a33a', pattern: 'scales' },
    info: 'Hält sich gern zwischen Schilf und Seerosen auf. Leuchtend rote Flossen.' },
  { id: 'crucian', name: 'Karausche',   latin: 'Carassius carassius',        len: [10, 35],  a: 0.022, b: 2.95, rare: 12, fight: 0.45, habitat: 'any',     reeds: 1.3, waters: ['puddle', 'pond'], xp: 16,
    bait: { bread: 0.6, corn: 0.8, maggot: 0.6, worm: 0.7, dough: 0.8 },
    look: { h: 0.46, back: '#5a4a24', side: '#c4a14a', belly: '#e9d49a', fin: '#9a7a3a', eye: '#3a2a12', pattern: 'scales' },
    info: 'Hochrückig und goldbraun. Übersteht sogar Teiche mit wenig Sauerstoff.' },
  { id: 'gudgeon', name: 'Gründling',   latin: 'Gobio gobio',                len: [8, 16],   a: 0.0095, b: 3.05, rare: 14, fight: 0.2, habitat: 'shallow', reeds: 1, waters: ['puddle', 'pond', 'lake', 'river'], xp: 8,
    bait: { bread: 0.2, corn: 0.1, maggot: 1, worm: 0.8 },
    look: { h: 0.24, back: '#5a5a48', side: '#b3ad92', belly: '#ece6d2', fin: '#9b9476', eye: '#2a2a20', pattern: 'spots', barbels: true },
    info: 'Kleiner Grundfisch mit zwei Barteln. Sucht am Boden nach Futter.' },
  { id: 'perch',   name: 'Barsch',      latin: 'Perca fluviatilis',          len: [12, 45],  a: 0.0122, b: 3.08, rare: 12, fight: 0.6, habitat: 'any',     reeds: 1.4, waters: ['pond', 'lake', 'river'], xp: 18,
    bait: { maggot: 0.6, worm: 1, lure: 1 },
    look: { h: 0.36, back: '#3f5a2a', side: '#a9b85a', belly: '#e8e7c2', fin: '#e2622a', eye: '#d8a83a', pattern: 'bars', spiny: true },
    info: 'Gestreifter Räuber mit stacheliger Rückenflosse. Jagt oft im Schwarm.' },
  { id: 'tench',   name: 'Schleie',     latin: 'Tinca tinca',                len: [20, 55],  a: 0.0138, b: 3.05, rare: 7, fight: 0.65, habitat: 'deep',    reeds: 1.5, waters: ['pond', 'lake'], xp: 30,
    bait: { bread: 0.25, corn: 0.7, maggot: 0.7, worm: 1, dough: 0.6 },
    look: { h: 0.32, back: '#2f4426', side: '#6f8a3a', belly: '#c9c47a', fin: '#3d4f28', eye: '#d0442a', pattern: 'none', barbels: true, round: true },
    info: 'Olivgrün mit winzigen Schuppen und roten Augen. Beißt gern in der Dämmerung.' },
  { id: 'bream',   name: 'Brasse',      latin: 'Abramis brama',              len: [25, 65],  a: 0.0098, b: 3.12, rare: 6, fight: 0.5, habitat: 'deep',    reeds: 1, waters: ['pond', 'lake', 'river'], xp: 26,
    bait: { bread: 0.4, corn: 0.6, maggot: 0.8, worm: 0.7, dough: 0.8 },
    look: { h: 0.48, back: '#4a4a3a', side: '#b8a882', belly: '#e9e0c8', fin: '#6a6152', eye: '#2a2a20', pattern: 'scales' },
    info: 'Sehr hochrückig und flach. Zieht in Gruppen über den Grund.' },
  { id: 'carp',    name: 'Karpfen',     latin: 'Cyprinus carpio',            len: [30, 90],  a: 0.0172, b: 3.0, rare: 3.5, fight: 1.0, habitat: 'deep',   reeds: 1.2, waters: ['pond', 'lake'], xp: 60,
    bait: { bread: 0.35, corn: 1, worm: 0.3, dough: 0.9, boilie: 1 },
    look: { h: 0.38, back: '#4e3e22', side: '#b48a3e', belly: '#ead39a', fin: '#8a5a2a', eye: '#2a1a0a', pattern: 'bigscales', barbels: true },
    info: 'Der König des Teichs. Kräftig, schlau und manchmal richtig schwer.' },
  { id: 'eel',     name: 'Aal',         latin: 'Anguilla anguilla',          len: [40, 100], a: 0.0012, b: 3.2, rare: 3, fight: 0.85, habitat: 'deep',   reeds: 1, waters: ['pond', 'lake', 'river'], xp: 45, night: true,
    bait: { worm: 1, maggot: 0.3 },
    look: { h: 0.11, back: '#2a2e1e', side: '#5a5a30', belly: '#cfc79a', fin: '#3a3a24', eye: '#1a1a10', pattern: 'none', eel: true },
    info: 'Schlangenförmig und nachtaktiv. Wandert zum Laichen bis in die Sargassosee.' },
  { id: 'pike',    name: 'Hecht',       latin: 'Esox lucius',                len: [40, 120], a: 0.0055, b: 3.1, rare: 3, fight: 1.1, habitat: 'any',     reeds: 2, waters: ['pond', 'lake', 'river'], xp: 70,
    bait: { lure: 1, worm: 0.08 },
    look: { h: 0.2, back: '#2e4a24', side: '#6f8a3e', belly: '#e2dfb2', fin: '#7a6a2e', eye: '#d8b03a', pattern: 'pikespots', long: true },
    info: 'Lauert zwischen Wasserpflanzen und schießt blitzschnell auf seine Beute.' }
];
export const FISH_BY_ID = Object.fromEntries(FISH.map(f => [f.id, f]));

/* Level */
export const MAX_LEVEL = 12;
export function xpForLevel(l) { return Math.round(80 * Math.pow(l, 1.55)); } // XP von Level l nach l+1
export function levelFromXp(xp) { let l = 1, need = 0; while (l < MAX_LEVEL && xp >= need + xpForLevel(l)) { need += xpForLevel(l); l++; } return { level: l, into: xp - need, next: l < MAX_LEVEL ? xpForLevel(l) : 0 }; }
export function unlocksAt(l) { return [...RODS.filter(r => r.lvl === l).map(r => r.name), ...BAITS.filter(b => b.lvl === l).map(b => b.name)]; }

/* Tageszeit-Faktoren */
const LIGHT_RATE = { morning: 1.3, noon: 0.75, sunset: 1.35, night: 1.0, overcast: 1.1, rain: 1.25 };

/* Welche Art beißt? ctx = { bait, waterType, depth (1 = Ufer), nearReeds, light } */
export function speciesWeights(ctx) {
  const out = [];
  for (const f of FISH) {
    if (!f.waters.includes(ctx.waterType)) continue;
    const bp = f.bait[ctx.bait] || 0; if (!bp) continue;
    let w = f.rare * bp;
    if (f.habitat === 'shallow') w *= ctx.depth <= 2 ? 1.4 : 0.5;
    if (f.habitat === 'deep') w *= ctx.depth >= 3 ? 1.5 : ctx.depth === 2 ? 0.8 : 0.35;
    if (ctx.nearReeds) w *= f.reeds;
    if (f.night) w *= ctx.light === 'night' ? 4 : ctx.light === 'sunset' ? 1.2 : 0.15;
    if (f.id === 'tench' && (ctx.light === 'morning' || ctx.light === 'sunset')) w *= 1.6;
    out.push([f, w]);
  }
  return out;
}
export function biteDelay(ctx, rnd = Math.random) {
  const total = speciesWeights(ctx).reduce((s, [, w]) => s + w, 0);
  if (!total) return Infinity;
  const rate = (LIGHT_RATE[ctx.light] || 1) * Math.min(1.3, 0.55 + total / 60);
  return (5 + rnd() * 11) / rate;
}
export function pickFish(ctx, rnd = Math.random) {
  const ws = speciesWeights(ctx), total = ws.reduce((s, [, w]) => s + w, 0);
  if (!total) return null;
  let x = rnd() * total, f = ws[0][0];
  for (const [ff, w] of ws) { x -= w; if (x <= 0) { f = ff; break; } }
  const t = Math.pow(rnd(), 1.9), len = f.len[0] + (f.len[1] - f.len[0]) * t;
  const weight = f.a * Math.pow(len, f.b) * (0.9 + rnd() * 0.2);
  const size = (len - f.len[0]) / (f.len[1] - f.len[0]);
  return { id: f.id, len: Math.round(len * 10) / 10, weight: Math.round(weight), size, power: f.fight * (0.55 + 0.6 * size) };
}
export function xpForCatch(c, firstOfSpecies, record) {
  const f = FISH_BY_ID[c.id];
  return Math.round(f.xp * (0.7 + c.size * 0.9)) + (firstOfSpecies ? 25 : 0) + (record ? 10 : 0);
}

/* Drill ----------------------------------------------------------------
   Zustand f: { power, stamina, dist, tension, pull, pullT, snapT, slackT, angle }
   input: { reel: 0|1, steer: -1..1 } ; rod: aus RODS
   Rückgabe: null | 'caught' | 'snap' | 'slack' | 'runout' */
export function newFight(fish, dist, rnd = Math.random) {
  return { power: fish.power, stamina: 1, dist, tension: 0.25, pull: 0, pullT: 1 + rnd(), snapT: 0, slackT: 0, angle: 0, burst: 0 };
}
export function fightStep(f, input, rod, dt, rnd = Math.random) {
  const P = f.power / rod.strength;
  // Fischverhalten
  f.pullT -= dt;
  if (f.pullT <= 0) {
    const r = rnd();
    f.pull = r < 0.38 ? -1 : r < 0.76 ? 1 : 0;
    f.pullT = (0.9 + rnd() * 1.8) / (0.7 + f.power * 0.4);
    f.burst = rnd() < 0.18 + f.power * 0.15 ? 0.8 : 0;
  }
  f.burst = Math.max(0, f.burst - dt);
  const pullStr = P * (0.35 + 0.65 * f.stamina) * (f.burst > 0 ? 1.6 : 1);
  const steer = input.steer || 0;
  const good = f.pull !== 0 && Math.sign(steer) === -f.pull && Math.abs(steer) > 0.3;
  const wrong = f.pull !== 0 && Math.sign(steer) === f.pull && Math.abs(steer) > 0.3;
  // Spannung
  let target = pullStr * (f.pull ? 0.75 : 0.4) + input.reel * (0.3 + pullStr * 0.45);
  if (good) target -= 0.3 * pullStr; if (wrong) target += 0.22 * pullStr;
  target = Math.max(0, target);
  f.tension += (target - f.tension) * Math.min(1, dt * 3.2);
  // Distanz
  const reelSpd = 1.25 * rod.reel * (1 - 0.65 * Math.min(1, pullStr) * (f.pull ? 1 : 0.4));
  f.dist -= input.reel * reelSpd * dt;
  f.dist += pullStr * (input.reel ? 0.25 : 0.9) * dt * (f.burst > 0 ? 1.5 : 1);
  // Ausdauer
  f.stamina = Math.max(0, f.stamina - dt * (0.025 + input.reel * 0.03 + (good ? 0.07 : 0) + f.tension * 0.03) / (0.45 + f.power * 0.7));
  // Seitliche Bewegung
  f.angle += f.pull * dt * 0.22 * (0.4 + f.stamina) / Math.max(1.5, f.dist) * 3;
  f.angle = Math.max(-0.9, Math.min(0.9, f.angle * (1 - dt * 0.15)));
  // Ende?
  if (f.tension > 0.95) f.snapT += dt; else f.snapT = Math.max(0, f.snapT - dt * 2);
  if (f.snapT > 0.55) return 'snap';
  if (f.tension < 0.08 && f.stamina > 0.35) f.slackT += dt; else f.slackT = Math.max(0, f.slackT - dt * 2);
  if (f.slackT > 4.5) return 'slack';
  if (f.dist > rod.range + 7) return 'runout';
  if (f.dist <= 1.4) return 'caught';
  return null;
}

/* Pixel-Sprite eines Fischs auf ein Canvas zeichnen (Seitenansicht, Kopf rechts) */
export function drawFish(canvas, id, px = 4) {
  const f = FISH_BY_ID[id], L = f.look, W = 40, H = 20;
  canvas.width = W * px; canvas.height = H * px;
  const g = canvas.getContext('2d'); g.imageSmoothingEnabled = false;
  const set = (x, y, c) => { g.fillStyle = c; g.fillRect(x * px, y * px, px, px); };
  const mix = (a, b, t) => { const p = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)); const A = p(a), B = p(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const cy = H / 2, bodyL = L.eel ? 34 : L.long ? 30 : 27, x0 = L.eel ? 3 : 8, bh = Math.max(2.2, L.h * bodyL * 0.62);
  const half = x => { // halbe Körperhöhe an Position x (0..1 von Schwanz zu Kopf)
    if (L.eel) return bh * (x < 0.9 ? 0.8 + 0.2 * Math.sin(x * 3) : Math.sqrt(Math.max(0, (1 - x) / 0.1)) * 0.9);
    const s = Math.sin(Math.pow(x, L.long ? 0.7 : 0.85) * Math.PI); return bh * (x < 0.15 ? 0.35 + x * 2 : s);
  };
  const outline = '#1d1a16';
  // Schwanzflosse (gegabelt, bei Schleie rund)
  if (!L.eel) for (let j = 0; j < 7; j++) {
    const x = x0 - 1 - j, hw = 1.3 + j * 0.75;
    for (let y = -Math.round(hw); y <= Math.round(hw); y++) {
      const ay = Math.abs(y);
      if (!L.round && j >= 3 && ay < (j - 2.2) * 0.9) continue;
      const edge = ay === Math.round(hw) || j === 6 || (!L.round && j >= 3 && ay < (j - 1.2) * 0.9);
      set(x, cy + y, edge ? outline : mix(L.fin, L.back, ay / (hw + 1) * 0.3));
    }
  }
  // Körper
  for (let i = 0; i < bodyL; i++) {
    const t = i / (bodyL - 1), hh = half(t), x = x0 + i;
    for (let y = -Math.round(hh); y <= Math.round(hh); y++) {
      const v = (y + hh) / (2 * hh + 0.001); // 0 oben .. 1 unten
      let c = v < 0.35 ? mix(L.back, L.side, v / 0.35) : v < 0.7 ? L.side : mix(L.side, L.belly, (v - 0.7) / 0.3);
      if (L.pattern === 'bars' && t > 0.2 && t < 0.8 && v < 0.65 && Math.floor(t * 12) % 2 === 0) c = mix(c, '#1f2a14', 0.55);
      if (L.pattern === 'spots' && v > 0.3 && v < 0.65 && (i * 7 + y * 3) % 5 === 0) c = mix(c, '#2a2a20', 0.6);
      if (L.pattern === 'pikespots' && v > 0.2 && v < 0.75 && (i * 5 + y * 11) % 7 === 0) c = mix(c, '#e8e2a0', 0.65);
      if (L.pattern === 'scales' && (i + y * 2) % 4 === 0 && v < 0.75) c = mix(c, '#ffffff', 0.18);
      if (L.pattern === 'bigscales' && ((i + (y % 2 ? 2 : 0)) % 4 === 0) && v < 0.8) c = mix(c, '#2a1a08', 0.25);
      if (Math.abs(y) === Math.round(hh)) c = outline;
      set(x, cy + y, c);
    }
  }
  // Rücken-, Bauch- und Brustflossen
  const fin = (xs, xe, up, hgt, col) => { for (let x = xs; x <= xe; x++) { const t = (x - x0) / (bodyL - 1), base = Math.round(half(t)), k = 1 - Math.abs((x - xs) / Math.max(1, xe - xs) - (up ? 0.35 : 0.5)) * 2; const n = Math.max(1, Math.round(hgt * k)); for (let j = 1; j <= n; j++) set(x, cy + (up ? -(base + j) : base + j), j === n ? outline : col); } };
  if (L.eel) { fin(x0 + 8, x0 + bodyL - 6, true, 1.4, L.fin); fin(x0 + 8, x0 + bodyL - 9, false, 1.2, L.fin); }
  else {
    const dorsalS = L.long ? 0.15 : 0.4, dorsalE = L.long ? 0.3 : 0.62;
    fin(Math.round(x0 + bodyL * dorsalS), Math.round(x0 + bodyL * dorsalE), true, L.spiny ? 4 : 3, L.spiny ? mix(L.fin, L.back, 0.5) : mix(L.fin, L.back, 0.3));
    if (L.spiny) fin(Math.round(x0 + bodyL * 0.22), Math.round(x0 + bodyL * 0.38), true, 3, L.fin);
    fin(Math.round(x0 + bodyL * 0.3), Math.round(x0 + bodyL * 0.42), false, 2, L.fin);
    fin(Math.round(x0 + bodyL * 0.55), Math.round(x0 + bodyL * 0.65), false, 2, L.fin);
    for (let k = 0; k < 3; k++) set(Math.round(x0 + bodyL * 0.72) - k, cy + 1 + k, L.fin);
  }
  // Kopf: Auge, Kiemendeckel, Maul, Barteln
  const hx = x0 + bodyL - 1, ex = hx - (L.eel ? 2 : 4);
  set(ex - 1, cy - 2, L.eye); set(ex, cy - 2, L.eye); set(ex - 1, cy - 1, L.eye); set(ex, cy - 1, '#111111'); set(ex + 1, cy - 2, '#ffffff');
  if (!L.eel) for (let y = -Math.round(half(0.86)) + 1; y < Math.round(half(0.86)); y++) set(hx - 6, cy + y, mix(L.side, outline, 0.45));
  set(hx + 1, cy + 1, outline); set(hx, cy + 1, mix(L.belly, outline, 0.4));
  if (L.barbels) { set(hx - 1, cy + 2, outline); set(hx - 1, cy + 3, outline); }
}
