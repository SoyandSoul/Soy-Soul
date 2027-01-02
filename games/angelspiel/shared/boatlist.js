// Angelspiel – Bootsliste: Preise, Fahrwerte, Tank. Ohne Grafik, damit auch der Laden und die Rechenproben sie nutzen können.
/* v = Tempo in m/s, range = so weit vor die Küste (m ab Kartenrand), tank in Litern, burn = Liter je 100 m,
   nets = Netze an Bord, hold = Kühlboxen für den Netzfang, draft = Tiefgang, deckY = Höhe des Arbeitsdecks, cam = [weiter weg, höher, steiler],
   L/W = Länge und Breite des Rumpfs für die Uferprüfung, seat = Platz der Figur, stand = steht am Steuer statt zu sitzen */
export const BOATS = [
  { id: 'row', name: 'Ruderboot', price: 600, stars: 4, v: 2, turn: 2.6, range: 60, L: 2.9, W: 1.25, seat: [0, -0.42], sy: -0.17, oars: true, mirror: { top: 0.33, rise: 0.1, round: 1, k: 0.35, col: ['#b3261f', '#f3efe4', '#c22c24', '#f3efe4'] }, desc: 'Ganz klassisch in Weiß und Rot. Für alle Gewässer, auf dem offenen Meer wird Rudern aber schwer und langsam.' },
  { id: 'gummi', name: 'Schlauchboot mit Motor', price: 4800, stars: 24, v: 5.2, turn: 2, range: 150, tank: 20, burn: 4, L: 3.2, W: 1.55, seat: [0.27, -0.84], sy: -0.14, tiller: true, mirror: { top: 0.33, rise: 0.12, k: 0.49, col: ['#5d656e', '#737c85', '#e8743b', '#737c85'] }, desc: 'Flott und wendig. Bringt dich vor der Küste bis zum Wrack. Braucht Benzin.' },
  { id: 'fisch', name: 'Kleines Fischerboot', price: 16000, stars: 60, v: 6.4, turn: 1.25, range: 300, tank: 60, burn: 6, L: 5.6, W: 2.1, seat: [-0.12, -0.52], deck: [-0.42, -1.25], sy: 0.07, stand: true, sea: true, mirror: { top: 0.55, rise: 0.4, k: 0.385, cab: [0.1, 1.35, 0.66, 1.55], col: ['#9a2c24', '#2f6299', '#f4f1e8', '#e9e6dc'] }, desc: 'Mit Steuerhaus, viel Platz an Deck und Licht für die Nacht. Nur für Nordsee und Ostsee, kommt bis zum Windpark.' },
  { id: 'kutter', name: 'Krabbenkutter', price: 38000, stars: 85, v: 6, turn: 0.85, range: 420, tank: 120, burn: 8, L: 10.5, W: 3.5, draft: 0.8, seat: [0, -1.68], sy: 0.42, deck: [-1.12, -3.45], deckY: 0.42, stand: true, sea: true, big: true, nets: ['beam'], hold: 6, mirror: { top: 0.95, rise: 0.8, k: 0.41, cab: [-2.5, -0.75, 1.0, 2.2], col: ['#8f2a22', '#1f6f6a', '#f4f1e8', '#e9e6dc'] }, cam: [6.4, 1.9, 1], desc: 'Zwei Netze an Auslegern, Sonar und Kühlboxen an Bord. Der Fang aus dem Netz wird an Land sofort zu Münzen.' },
  { id: 'hochsee', name: 'Hochseekutter', price: 90000, stars: 115, v: 7.2, turn: 0.7, range: 600, tank: 220, burn: 11, L: 15, W: 4.5, draft: 1.05, seat: [0, 2.86], sy: 1.72, deck: [-1.62, -2.2], deckY: 0.5, stand: true, sea: true, big: true, nets: ['trawl', 'ring'], hold: 12, mirror: { top: 1.15, rise: 1.2, k: 0.415, cab: [1.6, 3.9, 1.3, 3.6], col: ['#7d2620', '#24507f', '#f4f1e8', '#e9e6dc'] }, helper: true, cam: [10.5, 2.2, 1], desc: 'Der Größte. Schleppnetz am Heck, Ringnetz für Schwärme und Fanghelfer Jonte, der mitfischt, solange du an Bord bist.' }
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

