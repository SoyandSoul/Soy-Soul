// Alles, was man an die Strecke stellen kann: Maße für die Fahrphysik, Namen für den Editor und die automatische Ausstattung der Strecken.
// Ohne Bild, läuft auch in node. Gebaut werden die Dinge in deko.js.
import { BAUTEN, haeuserVon } from './bauten.js';
// hart: Kreise [quer, längs, Radius, Höhe] im eigenen Maß, weich: fällt um statt zu halten, frei: so weit bleiben Bäume weg, licht: [x, y, z, Reichweite, Farbe, Stärke]
const reihe = (b, r, h, n) => Array.from({ length: n }, (_, i) => [-b + 2 * b * i / (n - 1), 0, r, h]);
export const DINGE = {
  banner: { n: 'Werbebanner', g: 'Rand', hart: [[-1.5, 0, .10, 1], [0, 0, .10, 1], [1.5, 0, .10, 1]], weich: 1, frei: 2.2, arten: 21 },
  fahne: { n: 'Strandfahne', g: 'Rand', hart: [[0, 0, .12, 3]], weich: 1, frei: 1.6, arten: 8 },
  gitter: { n: 'Absperrgitter', g: 'Rand', hart: [[-1, 0, .10, 1.1], [1, 0, .10, 1.1]], weich: 1, frei: 1.6 },
  stroh: { n: 'Strohballen', g: 'Rand', hart: [[-.55, 0, .34, .5], [.55, 0, .34, .5]], weich: 1, frei: 1.6 },
  reifen: { n: 'Reifenstapel', g: 'Rand', hart: [[0, 0, .42, 1.1]], frei: 1.5 },
  kegel: { n: 'Leitkegel', g: 'Rand', hart: [[0, 0, .16, .6]], weich: 1, frei: 1 },
  leitplanke: { n: 'Leitplanke', g: 'Rand', hart: reihe(1.6, .42, .8, 5), frei: 2.4 },
  pfosten: { n: 'Leitpfosten', g: 'Rand', hart: [[0, 0, .08, 1]], weich: 1, frei: 1 },
  mast: { n: 'Strommast mit Kabeln', g: 'Rand', hart: [[0, 0, .17, 8]], frei: 2.6 },
  mauer: { n: 'Stützmauer', g: 'Rand', hart: reihe(1.65, .36, 1.7, 5), frei: 2.4 },
  bogen: { n: 'Werbebogen über der Straße', g: 'Rand', hart: [], bogen: 1, frei: 3, arten: 21 },
  zelt: { n: 'Servicezelt', g: 'Fahrerlager', hart: [[-2, -2, .15, 3], [2, -2, .15, 3], [-2, 2, .15, 3], [2, 2, .15, 3]], frei: 6, licht: [0, 2.3, 0, 11, '#ffd9a0', 1.0], arten: 4 },
  bus: { n: 'Servicewagen', g: 'Fahrerlager', hart: [[0, -1.7, 1.05, 2.4], [0, 0, 1.05, 2.4], [0, 1.7, 1.05, 2.4]], frei: 6, arten: 4 },
  tribuene: { n: 'Tribüne mit Zuschauern', g: 'Fahrerlager', hart: [[-4, 0, 1.6, 3], [-2, 0, 1.6, 3], [0, 0, 1.6, 3], [2, 0, 1.6, 3], [4, 0, 1.6, 3]], frei: 9 },
  lautsprecher: { n: 'Lautsprechermast', g: 'Fahrerlager', hart: [[0, 0, .14, 4]], frei: 2 },
  kasten: { n: 'Kistenstapel', g: 'Fahrerlager', hart: [[0, 0, .7, 1.2]], frei: 2.5 },
  laterne: { n: 'Laterne', g: 'Licht', hart: [[0, 0, .16, 6]], frei: 3, licht: [0, 5.1, 1.5, 17, '#ffc98a', 1.5] },
  flut: { n: 'Flutlichtmast', g: 'Licht', hart: [[0, 0, .24, 8]], frei: 3.5, licht: [0, 7.7, 1.4, 34, '#f0eee2', 1.9] },
  stativ: { n: 'Arbeitslampe auf Stativ', g: 'Licht', hart: [[0, 0, .22, 2.4]], frei: 1.6, licht: [0, 2.35, .3, 15, '#fff0d2', 1.4] },
  feuer: { n: 'Lagerfeuer', g: 'Licht', hart: [[0, 0, .5, .4]], frei: 4, licht: [0, .8, 0, 13, '#ff8a3c', 1.7], flackert: 1 },
  zuschauer: { n: 'Zuschauergruppe', g: 'Leben', hart: [], frei: 1.6, menschen: 7 },
  posten: { n: 'Streckenposten', g: 'Leben', hart: [], frei: 1.6, menschen: 1 },
  haus: { n: 'Haus', g: 'Landschaft', hart: [], frei: 11, arten: BAUTEN.length },
  holz: { n: 'Holzstapel', g: 'Landschaft', hart: [[-1.4, 0, 1.2, 1.7], [0, 0, 1.2, 1.7], [1.4, 0, 1.2, 1.7]], frei: 4 },
  fels: { n: 'Großer Fels', g: 'Landschaft', hart: [[0, 0, 1.25, 1.6]], skal: 1, frei: 2 },
  fichte: { n: 'Fichte', g: 'Landschaft', pflanze: 1, r: .24, h: 6 }, kiefer: { n: 'Kiefer', g: 'Landschaft', pflanze: 1, r: .24, h: 6 }, birke: { n: 'Birke', g: 'Landschaft', pflanze: 1, r: .17, h: 6 }, eiche: { n: 'Eiche', g: 'Landschaft', pflanze: 1, r: .34, h: 6 }, fichteS: { n: 'Verschneite Fichte', g: 'Landschaft', pflanze: 1, r: .24, h: 6 },
  busch: { n: 'Busch', g: 'Landschaft', pflanze: 1 }, ahorn: { n: 'Herbstbaum', g: 'Landschaft', pflanze: 1, r: .3, h: 6, arten: 7 }, buschH: { n: 'Herbstbusch', g: 'Landschaft', pflanze: 1, arten: 7 }, stein: { n: 'Stein', g: 'Landschaft', pflanze: 1, r: .62, h: .8 }, ballen: { n: 'Heuballen', g: 'Landschaft', pflanze: 1, r: .8, h: 1.3 }, stamm: { n: 'Baumstamm', g: 'Landschaft', pflanze: 1 },
};
export const MARKEN = ['NORDSCHOTTER', 'SOY & SOUL', 'FJELLÖL', 'KEHRE SIEBEN', 'STAUBWOLKE', 'ELCHLIMO', 'MOOSWERK', 'POLARFUNK', 'HOLZWURM', 'RASTHOF NORD', 'BIRKENSAFT', 'SCHRAUBKASTEN', 'ELCHWERK', 'POLARÖL', 'FUCHSBAU', 'NEBELKAFFEE', 'HAMMERSJÖ', 'LUCHS', 'BLAUBEER', 'KIESGRUBE NORD', 'TANNENFUNK']; // alles erfunden
const zufall = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const MAXDINGE = 1200; // mehr passt nicht sicher in den Speicher auf dem Server (60 KB je Strecke)
/** Fremde Liste prüfen: [[Art, x, z, Drehung, Größe, Variante], …] */
export const normDinge = (l, W, H) => (Array.isArray(l) ? l : []).slice(0, MAXDINGE).map(k => { if (!Array.isArray(k) || !DINGE[k[0]] || ![k[1], k[2]].every(v => Number.isFinite(+v))) return null; const z = (v, a, b, d) => Number.isFinite(+v) && v != null ? Math.min(b, Math.max(a, +v)) : d; return [k[0], +z(k[1], 2, W - 2, 0).toFixed(1), +z(k[2], 2, H - 2, 0).toFixed(1), +z(k[3], -7, 7, 0).toFixed(2), +z(k[4], .3, 4, 1).toFixed(2), Math.round(z(k[5], 0, 31, 0))]; }).filter(Boolean);

/** Stellt Banner, Zelte, Lampen und Zuschauer auf. Ergebnis: S.deko [{ art, x, y, z, w, gr, v, b }] und S.leute [{ x, z, w }] */
export function statteAus(S) {
  S.haeuser = haeuserVon(S); const D = S.deko = [], L = S.leute = [], R = zufall(S.d.saat + 77), o = {}, M = S.d.schmuck ?? 1; let bn = S.d.saat % MARKEN.length;
  const drin = (x, z) => x > 3 && z > 3 && x < S.W - 3 && z < S.H - 3, ort = (s, d) => { const p = S.punkt(s); return { x: p.x + p.tz * d, z: p.z - p.tx * d, p }; };
  const leute = (x, z, w) => { if (drin(x, z)) L.push({ x, z, w }); }, trocken = (x, z) => S.seeAbstand(x, z) > 2 && !S.sperre?.(x, z, 7), tal = S.tal?.length;
  /** Ding neben die Straße, Gesicht zur Fahrbahn. ab: Mindestabstand zur Kante, auch zu anderen Straßenstücken */
  const setz = (art, s, d, { ab = 1.1, dreh = 0, v = 0, gr = 1 } = {}) => { const q = ort(s, d), n = S.lage(q.x, q.z, o); if (!drin(q.x, q.z) || !trocken(q.x, q.z) || n.i >= 0 && Math.abs(n.d) < n.b + ab) return null; for (const h of S.haeuser) if (Math.hypot(h[0] - q.x, h[1] - q.z) < 7) return null; const e = { art, x: q.x, z: q.z, w: Math.atan2(q.p.x - q.x, q.p.z - q.z) + dreh, gr, v }; D.push(e); return e; };
  const menge = (s, d0, tief, n, breit = 12) => { for (let i = 0; i < n; i++) { const t = s + (R() - .5) * breit, d = d0 + Math.sign(d0) * R() * tief, q = ort(t, d), k = S.lage(q.x, q.z, o); if (!trocken(q.x, q.z) || k.i >= 0 && Math.abs(k.d) < k.b + 2.6) continue; leute(q.x, q.z, Math.atan2(q.p.x - q.x, q.p.z - q.z)); } };
  if (M > 0) {
    const b = s => S.punkt(s).b, berg = S.d.modus === 'berg', herbst = S.d.landschaft === 'herbst', teer = i => S.bel[i] === 1;
    for (const v of [-1, 1]) { // Start und Ziel
      for (let s = S.start - 9; s <= S.start + 22; s += 3.5) setz('banner', s, v * (b(s) + 2.7), { v: bn++ % MARKEN.length }); for (let s = S.ziel - 23; s <= S.ziel + 14; s += 3.5) setz('banner', s, v * (b(s) + 2.7), { v: bn++ % MARKEN.length });
      for (const [s, k] of [[S.start - 3, 0], [S.start + 4, 1], [S.ziel - 6, 2], [S.ziel + 5, 3]]) setz('fahne', s, v * (b(s) + 1.9), { dreh: 1.57, v: (k * 2 + (v > 0 ? 1 : 0)) % 8, ab: .9 }); setz('flut', S.start + 9, v * (b(S.start + 9) + 5.4)); setz('flut', S.ziel - 9, v * (b(S.ziel - 9) + 5.4)); menge(S.start + 5, v * (b(S.start) + 4.4), 4, 9, 22); menge(S.ziel - 4, v * (b(S.ziel) + 4.4), 4.5, 13, 28);
    }
    const lager = R() < .5 ? 1 : -1; for (const [i, art] of [[0, 'zelt'], [1, 'bus'], [2, 'zelt'], [3, 'zelt'], [4, 'bus']]) setz(art, S.start - 7 + i * 7.2, lager * (b(S.start) + 14.5), { ab: 8, v: i % 4, dreh: art === 'bus' ? 1.57 : 0 }); setz('lautsprecher', S.start + 13, lager * (b(S.start) + 6), { ab: 3 }); setz('lautsprecher', S.ziel - 14, -lager * (b(S.ziel) + 6), { ab: 3 }); setz('tribuene', S.ziel - 1, lager * (b(S.ziel) + 11.5), { ab: 7 });
    S.tore.forEach((t, i) => { for (const v of [-1, 1]) { for (const e of [-7, -3.5]) setz('banner', t + e, v * (b(t) + 2.7), { v: bn++ % MARKEN.length }); setz('fahne', t + 2.5, v * (b(t) + 2.1), { dreh: 1.57, v: (i * 3 + 1) % 8 }); setz('stativ', t - 1, v * (b(t) + 3.6)); } menge(t + 5, (i & 1 ? 1 : -1) * (b(t) + 4), 3, 5, 9); });
    const voll = Math.min(1, 15 / (S.notizen.filter(k => k.art === 'kurve' && k.grad <= 4).length || 1)); let nr = 0; for (const k of S.notizen) { // Kurven: außen Banner oder Strohballen, dahinter Leute
      if (k.art === 'kuppe') { if (R() < .75) { const v = R() < .5 ? 1 : -1; menge(k.s + 12, v * (b(k.s) + 4.6), 4, 6, 10); } continue; } if (k.grad > 4 || k.s < S.start + 30 || k.e > S.ziel - 30) continue; nr++; const v = -k.v, m = (k.s + k.e) / 2, l = Math.min(30, k.e - k.s + 8), art = berg && teer(m / 2 | 0) ? 'reifen' : nr % 2 ? 'banner' : 'stroh', w = art === 'banner' ? 3.5 : art === 'stroh' ? 2.4 : 1.05; if (R() > M * voll) continue;
      if (k.grad <= 3 || nr % 3 === 0) for (let s = m - l / 2; s <= m + l / 2; s += w / Math.max(.6, 1 + (b(m) + 3) * Math.abs(S.punkt(s).k))) setz(art, s, v * (b(s) + (art === 'reifen' ? 2 : 3.1)), { v: bn++ % MARKEN.length, ab: art === 'reifen' ? 1.3 : 2 }); if (k.grad <= 3) { menge(m, v * (b(m) + 5.4), 5, 6 + R() * 8, l * .9); menge(k.s + 4, k.v * (b(m) + 4.6), 3, 3 + R() * 4, 9); setz('stativ', m, v * (b(m) + 4.6), { ab: 3 }); if (R() < .4) setz('posten', k.s - 5, k.v * (b(m) + 2.9), { ab: 2 }); }
    }
    // Werbebögen auf geraden Stücken, Leitpfosten mit Rückstrahlern, am Berg Leitplanken zur Talseite
    for (const t of [.22, .47, .73, .88]) { let s = t * S.laenge; for (let q = 0; q < 14 && Math.abs(S.punkt(s).k) > 1 / 160; q++) s += 8; if (Math.abs(S.punkt(s).k) < 1 / 150 && !S.sperre?.(S.punkt(s).x, S.punkt(s).z) && [S.start, S.ziel, ...S.tore].every(q => Math.abs(q - s) > 45)) { const p = S.punkt(s); D.push({ art: 'bogen', x: p.x, z: p.z, w: Math.atan2(p.tx, p.tz), gr: 1, v: bn++ % MARKEN.length, b: p.b + 1.8 }); } }
    for (let s = S.start + 30; s < S.ziel - 28; s += 4) { const i = s / 2 | 0, p = S.punkt(s); for (const v of [-1, 1]) { const f = d => { const q = ort(s, d); return tal ? S.boden(q.x, q.z) : S.natur(q.x, q.z); }; let planke = false; if ((tal && p.y - f(v * (p.b + 12)) > 5 || (berg || herbst) && teer(i) && p.y - f(v * (p.b + 16)) > (herbst ? 1.3 : 2.6) && !(herbst && p.k * v > 1 / 26))) planke = !!setz('leitplanke', s, v * (p.b + 1.75), { ab: 1.2 }); if (!planke && Math.round((s - S.start - 30) / 4) % 8 === (v > 0 ? 0 : 4)) setz('pfosten', s, v * (p.b + 1.25), { ab: .9 }); } }
    if (herbst) { // Passstraße: Mauern zur Bergseite, Strommasten immer auf derselben Seite
      const hoch = (s, v) => { const p = S.punkt(s), q = ort(s, v * (p.b + 12)); return S.natur(q.x, q.z) - p.y; }; for (const v of [-1, 1]) { let n = 0; for (let s = S.start + 40; s < S.ziel - 34; s += 3.9) { const p = S.punkt(s), h = hoch(s, v), da = n ? h > 1.5 : h > 2.5 && Math.sin(s / 61 + v) > -.25; if (da && Math.abs(p.k) < 1 / 24 && S.tore.every(t => Math.abs(t - s) > 12)) { setz('mauer', s, v * (p.b + 2.15), { ab: 1.5, v: n % 4 }); n = n > 26 ? 0 : n + 1; if (!n) s += 50; } else n = 0; } }
      const seite = S.d.saat & 1 ? 1 : -1; for (let s = S.start + 18; s < S.ziel - 6; s += 41) setz('mast', s, seite * (b(s) + 4.6), { ab: 3.2 });
    }
  }
  for (const [art, x, z, w, gr, v] of S.d.dinge || []) { const A = DINGE[art]; if (A.pflanze) continue; const e = { art, x, z, w, gr, v, eigen: 1 }; if (A.bogen) { const n = S.lage(x, z, o); if (n.i < 0) continue; const p = S.punkt(n.s); Object.assign(e, { x: p.x, z: p.z, w: Math.atan2(p.tx, p.tz), b: p.b + 1.8 }); } D.push(e); if (art === 'haus') S.haeuser.push([x, z, w, v % BAUTEN.length]); if (A.menschen) for (let i = 0; i < A.menschen; i++) leute(x + (R() - .5) * (A.menschen > 1 ? 7 : 0), z + (R() - .5) * (A.menschen > 1 ? 3 : 0), w); }
  for (const e of D) { e.y = S.hoehe(e.x, e.z); e.A = DINGE[e.art]; if (e.art === 'posten' && !e.eigen) leute(e.x, e.z, e.w); }
}
/** Hindernisse eines Dings für die Fahrphysik */
export function haerte(e, i) { const A = e.A, c = Math.cos(e.w), s = Math.sin(e.w), g = A.skal ? e.gr : 1, L = A.bogen ? [[-e.b, 0, .28, 4], [e.b, 0, .28, 4]] : A.hart || []; return L.map(([a, b, r, h]) => ({ x: e.x + (a * c + b * s) * g, z: e.z + (-a * s + b * c) * g, r: r * g, h: h * g, art: A.weich ? 'schild' : e.art === 'reifen' ? 'ballen' : e.art === 'fels' ? 'stein' : 'bogen', weich: A.weich ? 1 : 0, ding: i })); }
