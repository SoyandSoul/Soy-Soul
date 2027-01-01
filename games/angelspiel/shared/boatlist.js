// Angelspiel – Bootsliste: Preise, Fahrwerte, Tank. Ohne Grafik, damit auch der Laden und die Rechenproben sie nutzen können.
/* v = Tempo in m/s, range = so weit vor die Küste (m ab Kartenrand), tank in Litern, burn = Liter je 100 m,
   L/W = Länge und Breite des Rumpfs für die Uferprüfung, seat = Platz der Figur, stand = steht am Steuer statt zu sitzen */
export const BOATS = [
  { id: 'row', name: 'Ruderboot', price: 600, stars: 4, v: 2, turn: 2.6, range: 60, L: 2.9, W: 1.25, seat: [0, -0.42], sy: -0.17, oars: true, desc: 'Ganz klassisch in Weiß und Rot. Für alle Gewässer, auf dem offenen Meer wird Rudern aber schwer und langsam.' },
  { id: 'gummi', name: 'Schlauchboot mit Motor', price: 4800, stars: 24, v: 5.2, turn: 2, range: 150, tank: 20, burn: 4, L: 3.2, W: 1.55, seat: [0.27, -0.84], sy: -0.14, tiller: true, desc: 'Flott und wendig. Bringt dich vor der Küste bis zum Wrack. Braucht Benzin.' },
  { id: 'fisch', name: 'Kleines Fischerboot', price: 16000, stars: 60, v: 6.4, turn: 1.25, range: 300, tank: 60, burn: 6, L: 5.6, W: 2.1, seat: [-0.12, -0.52], deck: [-0.42, -1.25], sy: 0.07, stand: true, sea: true, desc: 'Mit Steuerhaus, viel Platz an Deck und Licht für die Nacht. Nur für Nordsee und Ostsee, kommt bis zum Windpark.' }
];
export const BOAT = Object.fromEntries(BOATS.map(b => [b.id, b]));
export const FUEL_PRICE = 4, TOW = 150;

export function initBoats(save) {
  save.fuel = save.fuel && typeof save.fuel === 'object' ? save.fuel : {};
  for (const b of BOATS) if (b.tank) { const v = +save.fuel[b.id]; save.fuel[b.id] = Number.isFinite(v) ? Math.max(0, Math.min(b.tank, v)) : b.tank; }
  if (!save.own.boat.includes(save.boat)) save.boat = save.own.boat[save.own.boat.length - 1] || null; return save;
}
/* Welches Boot liegt an diesem Gewässer? Das gewählte, sonst das größte, das hier fahren darf */
export function boatFor(save, map) {
  const ok = id => BOAT[id] && (!BOAT[id].sea || map.waterType === 'sea'), own = save.own.boat || []; if (ok(save.boat) && own.includes(save.boat)) return BOAT[save.boat];
  return [...BOATS].reverse().find(b => own.includes(b.id) && ok(b.id)) || null;
}
export const fuelCost = (save, b) => b.tank ? Math.ceil((b.tank - (save.fuel[b.id] ?? b.tank)) * FUEL_PRICE) : 0;
export function refuel(save, b) {
  const c = fuelCost(save, b); if (c < 1) return { ok: false, msg: 'Der Tank ist schon voll.' }; const m = save.money | 0; if (!m) return { ok: false, msg: 'Dafür fehlen dir Münzen.' };
  if (m >= c) { save.money = m - c; save.fuel[b.id] = b.tank; return { ok: true, msg: `Vollgetankt für ${c} Münzen.` }; }
  save.fuel[b.id] = Math.min(b.tank, save.fuel[b.id] + m / FUEL_PRICE); save.money = 0; return { ok: true, msg: `Für ${m} Münzen getankt, mehr war nicht drin.` };
}

