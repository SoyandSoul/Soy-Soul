// Angelspiel – Krebstiere aus den Krabbenkörben. Aufbau wie die Fische in fishdata.js, aber eine eigene Liste:
// Sie beißen nicht an der Angel, zählen nicht zu den Fischarten und stehen im Fischbuch in einem eigenen Teil.
// len = Länge, bei Krabben die Breite des Panzers (mass). days = so lange muss der Korb mindestens liegen.
const E = (text, lebensraum, nahrung, laichzeit, verbreitung, tipp, fakten) => ({ text, lebensraum, nahrung, laichzeit, verbreitung, tipp, fakten });
const K = (id, name, latin, family, mass, len, a, b, maxCm, recordKg, xp, value, days, w, info, enc) => ({ id, name, latin, family, mass, len, a, b, maxCm, recordCm: maxCm, recordKg, xp, value, days, w, info, enc, crab: true, rare: 0, fight: 0.2, habitat: 'deep', reeds: 0, waters: ['sea'], times: {}, seasons: {}, bait: {}, ice: false,
  look: { h: 0.3, back: '#7a4a2a', side: '#a8683c', belly: '#d8b088', fin: '#8a5230', eye: '#1a1a1a', pattern: 'none' } });

/* w = wie oft das Tier an Nordsee und Ostsee in den Korb geht */
export const CRABS = [
  K('shrimp', 'Nordseegarnele', 'Crangon crangon', 'Sandgarnelen (Crangonidae)', 'Länge', [3, 9], 0.0085, 3, 9, 0, 6, 30, 1, { nordsee: 3, ostsee: 2 }, 'Kennt jeder als Nordseekrabbe, ist aber eine Garnele.',
    E('Auf dem Fischbrötchen heißt sie Krabbe, in Wahrheit ist sie eine Garnele. Tagsüber gräbt sie sich so tief in den Sand, dass nur die Augen und Fühler herausschauen. Nachts geht sie auf die Jagd.', 'Flache Küsten mit Sand und Schlick, vor allem das Wattenmeer.', 'Würmer, kleine Krebse, Muschelbrut und Reste.', 'Fast das ganze Jahr, die Weibchen tragen die Eier unter dem Bauch.', 'Von Norwegen bis ins Mittelmeer.', 'Geht schon nach einem Tag in den Korb.', ['Ihre Farbe passt sie dem Sand an.', 'Lebend ist sie grau. Rosa wird sie erst beim Kochen.'])),
  K('shorecrab', 'Strandkrabbe', 'Carcinus maenas', 'Strandkrabben (Carcinidae)', 'Breite', [3, 9], 0.25, 2.95, 9, 0, 12, 60, 1, { nordsee: 4, ostsee: 4 }, 'Die Krabbe, die am Strand seitwärts davonläuft.',
    E('Im Watt findet man sie unter jedem zweiten Stein. Sie läuft seitwärts, kneift mutig zu und frisst so ziemlich alles. Wächst sie aus ihrem Panzer heraus, schlüpft sie hinten heraus und wartet als weicher Butterkrebs, bis der neue hart ist.', 'Flache Küsten, Häfen, Watt und Seegraswiesen.', 'Muscheln, Würmer, Schnecken und Aas.', 'Meist im Frühling und Sommer.', 'Küsten Europas, inzwischen fast weltweit verschleppt.', 'Nach einem Tag fast sicher im Korb.', ['Vorn am Panzer hat sie auf jeder Seite fünf Zacken.', 'Sie kann ein Bein abwerfen, das später nachwächst.'])),
  K('browncrab', 'Taschenkrebs', 'Cancer pagurus', 'Taschenkrebse (Cancridae)', 'Breite', [9, 25], 0.19, 2.98, 30, 3, 40, 26, 2, { nordsee: 4, ostsee: 0 }, 'Schwerer Brocken mit schwarzen Scherenspitzen.',
    E('Sein Panzer sieht aus wie eine Pastete mit gewelltem Teigrand. Mit den dicken Scheren knackt er Muscheln, als wären es Erdnüsse. Auf Helgoland gelten diese Scheren als Spezialität und heißen Knieper.', 'Felsiger und sandiger Grund, im Winter tiefer.', 'Muscheln, Schnecken, Seepocken und kleinere Krebse.', 'Paarung im Sommer nach der Häutung, die Eier trägt das Weibchen über den Winter.', 'Von Norwegen bis Marokko, in der Nordsee vor allem um Helgoland.', 'Lass den Korb mindestens zwei Tage liegen.', ['Er kann über 20 Jahre alt werden.', 'Die Weibchen wandern oft weite Strecken.'])),
  K('mittencrab', 'Wollhandkrabbe', 'Eriocheir sinensis', 'Felsenkrabben (Varunidae)', 'Breite', [4, 10], 0.5, 3, 10, 0, 30, 42, 2, { nordsee: 0.6, ostsee: 3.4 }, 'Trägt Pelz an den Scheren. Kam als blinder Passagier.',
    E('Sie sieht aus, als hätte sie Fausthandschuhe an. Vor gut hundert Jahren kam sie wohl im Ballastwasser von Schiffen aus China nach Deutschland. Aufwachsen tut sie in Flüssen, zum Laichen wandert sie Hunderte Kilometer ins Meer.', 'Flüsse, Mündungen und Küsten mit wenig Salz.', 'Pflanzen, Schnecken, Würmer und kleine Krebse.', 'Herbst und Winter, im Salzwasser.', 'Ursprünglich Ostasien, heute in vielen Flüssen Europas.', 'Zwei Tage warten, am besten in der Ostsee.', ['Auf ihrer Wanderung läuft sie notfalls über Land.', 'In China gilt sie als Delikatesse.'])),
  K('lobster', 'Hummer', 'Homarus gammarus', 'Hummerartige (Nephropidae)', 'Länge', [22, 60], 0.03, 3, 60, 6, 120, 75, 3, { nordsee: 0.9, ostsee: 0 }, 'Der blaue König der Felsen. Selten und wertvoll.',
    E('Lebend ist er tiefblau, rot wird er erst im Topf. Eine Schere ist zum Knacken da, die andere zum Schneiden. Tagsüber hockt er in seiner Höhle und verteidigt sie gegen jeden. In der Nordsee ist er selten geworden, rund um Helgoland setzen Forscher junge Hummer aus.', 'Felsgrund mit Höhlen und Spalten.', 'Muscheln, Krebse, Seesterne und Würmer.', 'Im Sommer, das Weibchen trägt die Eier fast ein Jahr.', 'Ostatlantik von Norwegen bis Marokko.', 'Nur in der Nordsee und frühestens nach drei Tagen. Glück gehört auch dazu.', ['Hummer können mehrere Jahrzehnte alt werden.', 'Junge Hummer haben noch zwei gleiche Scheren.']))
];
export const CRAB = Object.fromEntries(CRABS.map(c => [c.id, c]));
export const CRAB_ATLAS = {"shrimp":[0,0,138,51],"shorecrab":[139,0,138,93],"browncrab":[278,0,138,91],"mittencrab":[417,0,138,88],"lobster":[556,0,138,71]};
export const crabsHave = save => CRABS.filter(c => (save.counts || {})[c.id]).length;
/* Diese Tiere kommen an einer Karte überhaupt vor */
export const crabsAt = map => CRABS.filter(c => c.w[map] > 0);

/* ---------------- Körbe ----------------
   save.pots = { own: Anzahl im Besitz, out: [{ map, x, z, h }] }, h = Spielstunden beim Aussetzen */
export const POT_PRICE = 220, POT_MAX = 6, POT_FULL = 5;
export function initPots(save) {
  const p = save.pots = save.pots && typeof save.pots === 'object' ? save.pots : {}; p.own = Math.max(0, Math.min(POT_MAX, p.own | 0)); p.out = (Array.isArray(p.out) ? p.out : []).filter(o => o && typeof o.map === 'string' && [o.x, o.z, o.h].every(Number.isFinite)).slice(0, p.own); return save;
}
export const potsAboard = save => save.pots.own - save.pots.out.length;
export const potDays = (o, now) => Math.max(0, (now - o.h) / 24);
/* wait: noch nichts drin, ok: lohnt sich, gone: zu lange gelegen. Ein voller Tag ist schon nach der Nacht erreicht */
export const potState = (o, now) => { const d = potDays(o, now); return d < 0.6 ? 'wait' : d >= POT_FULL ? 'gone' : 'ok'; };
export function potCatch(o, now, rnd = Math.random) {
  const d = potDays(o, now), out = []; if (potState(o, now) !== 'ok') return out; const day = Math.floor(d + 0.4), L = CRABS.filter(c => c.w[o.map] > 0 && c.days <= day); if (!L.length) return out;
  const n = 1 + day + (rnd() < 0.5 ? 1 : 0), W = c => c.w[o.map] * (c.days === day ? 1.5 : c.days < day - 1 ? 0.45 : 1); // je länger, desto eher die großen Tiere
  for (let i = 0; i < n; i++) { let r = rnd() * L.reduce((s, c) => s + W(c), 0), c = L[0]; for (const q of L) { r -= W(q); if (r <= 0) { c = q; break; } } const t = Math.min(1, Math.pow(rnd(), 1.8 - 0.25 * day)), len = c.len[0] + (c.len[1] - c.len[0]) * t; out.push({ id: c.id, len: Math.round(len * 10) / 10, weight: Math.max(1, Math.round(c.a * Math.pow(len, c.b) * (0.9 + rnd() * 0.2))), size: t, power: 0.2 }); }
  return out;
}
