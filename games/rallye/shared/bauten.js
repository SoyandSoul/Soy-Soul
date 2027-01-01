// Die sieben Gebäude: Maße für die Fahrphysik und welches wo steht. Ohne Bild, läuft auch in node. Gebaut werden sie in bauten3d.js nach den Vorlagen in tools/vorlagen.
// Vorderseite ist immer +z. kasten: feste Rechtecke [x, z, halbe Breite, halbe Tiefe], rauch: Mündung des Schornsteins, licht: [x, y, z]
export const BAUTEN = [
  { id: 'waldhaus', n: 'Waldhaus', kasten: [[0, -.3, 2.4, 3.2], [-.7, 3.6, 1.6, .8]], rauch: [-.9, 5.75, -1.2], licht: [[-.6, 2, 4.6], [3.4, 1.9, 0]] },
  { id: 'scheune', n: 'Scheune', kasten: [[0, 0, 3.3, 4.3], [4.4, 1.6, .7, 1.2]], licht: [[0, 2.4, 5]] },
  { id: 'saegewerk', n: 'Sägewerk', kasten: [[0, 0, 3, 3.9], [-4.1, -.6, .8, 1.9], [4.2, .4, .8, 1.9]], licht: [[0, 2.6, 1]] },
  { id: 'tankstelle', n: 'Tankstelle', kasten: [[.6, -2, 3, 1.8], [-1.2, 2.2, 1.5, .5], [-3.6, .2, .2, .2]], licht: [[-.6, 2.7, 1.8]] },
  { id: 'bootshaus', n: 'Bootshaus', kasten: [[0, 0, 2.5, 3.4]], licht: [[0, 2.2, 4]], wasser: 1 },
  { id: 'berghuette', n: 'Berghütte', kasten: [[0, -.5, 2.7, 3.2], [-.3, 3.6, 2.4, .9]], rauch: [1.2, 6.2, -1.4], licht: [[0, 2.4, 4.4]] },
  { id: 'rasthof', n: 'Rasthof', kasten: [[0, -.8, 4.3, 2.6], [0, 2.7, 3.9, .9]], rauch: [2.2, 7.4, -1.1], licht: [[-2, 2.3, 3.8], [2, 2.3, 3.8]] },
];
const NR = Object.fromEntries(BAUTEN.map((b, i) => [b.id, i]));
/** Mitgelieferte Strecken: welche Art an den vorhandenen Stellen steht und was dazukommt [x, z, Drehung, Art] */
export const PLAETZE = {
  nebelforst: { arten: ['waldhaus', 'scheune'], mehr: [[282, 402, -2.88, 'saegewerk'], [502, 409, -2.27, 'bootshaus']] },
  huegelwiesen: { arten: ['scheune', 'rasthof', 'waldhaus'], mehr: [[171, 354, .2, 'scheune'], [533, 165, .99, 'waldhaus']] },
  schaerenkueste: { arten: ['rasthof', 'waldhaus', 'waldhaus', 'waldhaus'], mehr: [[644, 344, -2.07, 'tankstelle'], [398, 469, -.25, 'bootshaus'], [420, 476, -.33, 'bootshaus'], [191, 480, .49, 'bootshaus']] },
  schneetal: { arten: ['berghuette', 'waldhaus', 'rasthof'], mehr: [[480, 306, -.79, 'bootshaus'], [425, 139, -.86, 'berghuette']] },
  duenenpiste: { arten: ['waldhaus', 'tankstelle'], mehr: [[497, 483, .66, 'bootshaus'], [151, 301, -1.55, 'waldhaus']] },
  nachtpass: { arten: ['waldhaus', 'saegewerk', 'waldhaus'], mehr: [[492, 430, .24, 'tankstelle']] },
  aehrenweg: { arten: ['scheune', 'waldhaus', 'rasthof', 'scheune', 'waldhaus'], mehr: [[472, 70, -.15, 'scheune']] },
  birkenmoor: { arten: ['waldhaus'], mehr: [[331, 332, .13, 'saegewerk'], [134, 223, .45, 'waldhaus']] },
  fischerpfad: { arten: ['waldhaus', 'rasthof', 'waldhaus', 'scheune', 'waldhaus', 'tankstelle', 'waldhaus', 'waldhaus', 'waldhaus'] },
  kammweg: { arten: ['berghuette', 'berghuette'], mehr: [[504, 658, 2.96, 'waldhaus'], [783, 637, -.44, 'saegewerk']] },
  heidepiste: { arten: ['scheune', 'waldhaus'], mehr: [[856, 147, -1.54, 'rasthof']] },
  eiswald: { arten: ['waldhaus', 'saegewerk'], mehr: [[262, 384, .43, 'berghuette'], [464, 87, 1.44, 'waldhaus']] },
  steinbruch: { mehr: [[253, 303, 2.8, 'saegewerk'], [505, 93, .14, 'berghuette']] },
  kiesgrat: { mehr: [[414, 230, 2.97, 'berghuette'], [263, 114, -.2, 'berghuette']] },
  silberpass: { mehr: [[577, 208, .48, 'rasthof'], [432, 1124, 1.85, 'berghuette']] },
  frostkamm: { mehr: [[328, 541, -2.45, 'berghuette'], [325, 145, .88, 'berghuette']] },
  himmelsweg: { mehr: [[297, 55, -.08, 'rasthof'], [689, 215, .19, 'berghuette']] },
};
const NACH = { wald: ['waldhaus', 'saegewerk', 'waldhaus'], wiese: ['scheune', 'waldhaus', 'rasthof'], felder: ['scheune', 'waldhaus', 'rasthof'], kueste: ['waldhaus', 'rasthof', 'waldhaus', 'tankstelle'], winter: ['waldhaus', 'berghuette', 'rasthof'], gebirge: ['berghuette', 'waldhaus'], herbst: ['waldhaus', 'rasthof', 'tankstelle'], sand: ['waldhaus', 'tankstelle'] };
/** Für den Editor: mitgelieferte Häuser als eigene Dinge zum Verschieben */
export const alsDinge = d => { const P = d.wuchs !== 2 && PLAETZE[d.id] || {}, N = P.arten || NACH[d.landschaft] || NACH.wald; return [...d.haus.map((h, i) => ['haus', h[0], h[1], h[2], 1, NR[N[i % N.length]]]), ...(P.mehr || []).map(([x, z, w, a]) => ['haus', x, z, w, 1, NR[a]])]; };
/** Häuser einer Strecke: [x, z, Drehung, Nummer, 1 = nachträglich dazu]. Vorderseite zeigt zur Straße */
export function haeuserVon(S) {
  const P = S.d.wuchs !== 2 && PLAETZE[S.d.id] || {}, N = NACH[S.d.landschaft] || NACH.wald, o = {}; const L = (S.d.haus || []).map(([x, z, w], i) => { const n = S.lage(x, z, o); if (n.i >= 0) { const p = S.punkt(n.s); if ((p.x - x) * Math.sin(w) + (p.z - z) * Math.cos(w) < 0) w += Math.PI; } const vorn = r => S.hoehe(x + Math.sin(w) * r, z + Math.cos(w) * r); if (vorn(5) - vorn(0) > 1.5) w += Math.PI; /* Eingang nie in den Hang */ return [x, z, w, NR[(P.arten || N)[i % (P.arten || N).length]] ?? 0]; });
  return L.concat((P.mehr || []).map(([x, z, w, a]) => [x, z, w, NR[a], 1]));
}
/** Feste Kreise eines Hauses für die Fahrphysik */
export function mauern([x, z, w, nr = 0]) { const c = Math.cos(w), s = Math.sin(w), L = []; for (const [mx, mz, b, t] of BAUTEN[nr].kasten) { const r = Math.min(.9, b, t), nx = Math.max(1, Math.ceil((b - r) * 2 / 1.3)), nz = Math.max(1, Math.ceil((t - r) * 2 / 1.3)); for (let i = 0; i <= nx; i++) for (let k = 0; k <= nz; k++) { if (i && i < nx && k && k < nz) continue; const a = mx + (b - r) * (2 * i / nx - 1), q = mz + (t - r) * (2 * k / nz - 1); L.push({ x: x + a * c + q * s, z: z - a * s + q * c, r, h: 3, art: 'haus' }); } } return L; }
/** Höhe des Fußbodens: am Wasser über dem Wasser, sonst am Boden */
export const fuss = (S, [x, z, , nr = 0]) => BAUTEN[nr].wasser && S.wasser > -500 && S.seeAbstand(x, z) < 6 ? S.wasserBei(x, z) + .1 : S.hoehe(x, z) - .1;
