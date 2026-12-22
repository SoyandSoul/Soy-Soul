// Angelspiel – Grafikstile: Voreinstellungen und Regler für Editor und Spiel
// Ein Stil besteht aus Pixel-Look (pixel, colors, bands, outline, tile, deco), Farbe (sat, contrast, warm, shade/light + tint)
// und Effekten (bloom, blur, vignette, dither, paint, fog, detail, soft, palette).
export const PALETTES = {
  handheld: ['#1b2a1f', '#3f5a34', '#86a04a', '#d9e3a0'],
  daemmer: ['#1d1a2f', '#3a2f5a', '#6d3f6e', '#b5546a', '#e8835f', '#f6bd74', '#fbe9b4', '#5a8a8a', '#2f5560', '#8fb98a'],
  wald: ['#14201f', '#233b33', '#375b3c', '#5b8445', '#94b255', '#d8d67c', '#f4efc4', '#7a5236', '#b98650', '#e0a86a', '#3c6f80', '#76b3b8', '#c94f3c', '#4a3a4a']
};
export const PALETTE_NAMES = { '': 'Keine', handheld: 'Handheld (4 Grün)', daemmer: 'Dämmerung (10)', wald: 'Waldfarben (14)' };

export const STYLE_VERSION = 2;
export const STYLE_DEFAULT = {
  key: 'camp', v: STYLE_VERSION, look: 'fein', pixel: 1.5, colors: 48, bands: 5, outline: 0.75, tile: 3, deco: 1,
  sat: 1.12, contrast: 1.1, bright: 1.02, warm: 0.06, shade: '#1d3a55', light: '#ffdf9a', tint: 0.24,
  bloom: 0.15, blur: 0, vignette: 0.2, dither: 0, paint: 0, fog: 1, detail: 1, soft: false, palette: ''
};
const S = (key, name, like, desc, sw, o) => ({ key, name, like, desc, sw, style: { ...STYLE_DEFAULT, key, ...o } });
export const STYLES = [
  S('camp', 'Camp', 'der Look des Spiels', 'Feine Pixel, warme Farben, viele Details.', ['#6aa84a', '#e8743b', '#4a90b0'], {}),
  S('fae', 'Goldener Wald', 'Forge of the Fae', 'Olivgold und Rost, tiefe warme Schatten.', ['#a8a03a', '#b8562c', '#3a2a1c'],
    { sat: 1.12, contrast: 1.2, bright: 0.97, warm: 0.26, tint: 0.52, shade: '#3a1c24', light: '#ffc85a', bloom: 0.3, vignette: 0.42, outline: 0.7 }),
  S('tief', 'Tiefer Wald', 'gemalte Lagerfeuer-Szenen', 'Petrolgrüne Schatten, leuchtende Lichter.', ['#1f4a48', '#c9a83a', '#2a6a5a'],
    { sat: 1.12, contrast: 1.24, bright: 0.93, warm: -0.02, tint: 0.55, shade: '#0c3038', light: '#f2d070', bloom: 0.35, vignette: 0.45, fog: 1.3, outline: 0.85 }),
  S('wander', 'Wanderlust', 'A Short Hike', 'Grobe Pixel, satte warme Farben, klare Flächen.', ['#8cc152', '#ffcf5a', '#4fb0c6'],
    { pixel: 3.5, colors: 26, bands: 3, outline: 0.25, sat: 1.25, contrast: 1.08, bright: 1.05, warm: 0.14, tint: 0.2, shade: '#3a4a7a', light: '#ffe08a', bloom: 0.05, vignette: 0.05, detail: 0.6, tile: 2 }),
  S('nebel', 'Nebelküste', 'Dredge', 'Düster und kantig, kühle Schatten, dichter Nebel.', ['#2f4a4a', '#c9a45a', '#1b2a30'],
    { colors: 28, bands: 2, outline: 0.95, sat: 0.72, contrast: 1.25, bright: 0.94, warm: -0.1, tint: 0.42, shade: '#10262c', light: '#e6d3a0', bloom: 0.1, vignette: 0.5, fog: 2.1 }),
  S('gemalt', 'Gemälde', 'Tiny Glade', 'Weich und gemalt, ohne harte Pixel und Konturen.', ['#a8c686', '#f3d9b1', '#8fb8c9'],
    { pixel: 1, colors: 0, bands: 12, outline: 0, sat: 1.05, contrast: 0.97, bright: 1.05, warm: 0.12, tint: 0.2, shade: '#5a5a86', light: '#fff0cf', bloom: 0.45, blur: 0.35, vignette: 0.12, paint: 0.75, soft: true, detail: 0.7 }),
  S('hd', 'HD-Pixel', 'Octopath Traveler', 'Pixel mit Tiefenunschärfe und leuchtendem Licht.', ['#c98a4a', '#f7d774', '#35507a'],
    { pixel: 1.75, contrast: 1.18, sat: 1.15, warm: 0.12, tint: 0.28, shade: '#232a55', light: '#ffd58a', bloom: 0.55, blur: 0.75, vignette: 0.42, outline: 0.5 }),
  S('buch', 'Bilderbuch', 'Paper Trail', 'Helle Pastellfarben mit kräftigen Konturen.', ['#b9dd9a', '#f7b6b0', '#9fd2ea'],
    { colors: 26, bands: 3, outline: 1, sat: 0.98, contrast: 0.88, bright: 1.14, warm: 0.06, tint: 0.28, shade: '#8a7ab8', light: '#fff6da', bloom: 0.1, vignette: 0, detail: 0.5 }),
  S('gold', 'Abendglut', 'Firewatch', 'Kräftige Orange- und Violetttöne, Ferne verblasst.', ['#e8743b', '#7a3b6a', '#f7b267'],
    { colors: 34, bands: 3, outline: 0.35, sat: 1.2, contrast: 1.12, warm: 0.3, tint: 0.62, shade: '#4a2468', light: '#ff9a4a', bloom: 0.3, vignette: 0.25, fog: 1.7, detail: 0.6 }),
  S('wald', 'Farbpalette', 'klassische 16-Bit-Spiele', 'Nur 14 feste Farben mit Pixelraster.', ['#5b8445', '#b98650', '#3c6f80'],
    { pixel: 2, colors: 0, bands: 4, outline: 0.7, sat: 1.15, contrast: 1.12, dither: 0.5, palette: 'wald', tint: 0, bloom: 0, vignette: 0 }),
  S('hand', 'Handheld', 'alte Taschenkonsolen', 'Vier Grüntöne, grobe Pixel.', ['#1b2a1f', '#86a04a', '#d9e3a0'],
    { pixel: 3.5, colors: 0, bands: 4, outline: 0.8, sat: 1, contrast: 1.3, bright: 1.1, dither: 1, palette: 'handheld', tint: 0, bloom: 0, vignette: 0, detail: 0.7 })
];
/* Welt-Look: 'fein' (detaillierte Pixel-Welt) oder 'klassisch' (glatte Low-Poly-Welt, Stand v0.12).
   Jede Vorlage hat für „klassisch“ eigene Werte, denn dort sind Pixel gröber und Flächen glatter. */
export const LOOKS = [['fein', 'Detailliert', 'feine Pixel, Blätter, Maserung'], ['klassisch', 'Klassisch', 'grobe Pixel, glatte Flächen']];
const CLASSIC_BASE = { key: 'camp', look: 'klassisch', pixel: 3, colors: 34, bands: 5, outline: 0.45, tile: 3, deco: 1, sat: 1.08, contrast: 1.05, bright: 1, warm: 0.05, shade: '#2a3a5a', light: '#ffe6b8', tint: 0.12,
  bloom: 0.15, blur: 0, vignette: 0.18, dither: 0, paint: 0, fog: 1, detail: 0.8, soft: false, palette: '' };
const CLASSIC = {
  camp: {},
  fae: { sat: 1.1, contrast: 1.15, bright: 0.97, warm: 0.26, tint: 0.5, shade: '#3a1c24', light: '#ffc85a', bloom: 0.3, vignette: 0.42 },
  tief: { sat: 1.1, contrast: 1.18, bright: 0.93, warm: -0.02, tint: 0.52, shade: '#0c3038', light: '#f2d070', bloom: 0.35, vignette: 0.45, fog: 1.3, outline: 0.55 },
  wander: { pixel: 5, colors: 22, bands: 3, outline: 0.15, sat: 1.28, contrast: 1.08, bright: 1.04, warm: 0.16, tint: 0.18, shade: '#3a4a7a', light: '#ffe08a', bloom: 0.05, vignette: 0.05, detail: 0.55, deco: 0.9 },
  nebel: { pixel: 2, colors: 20, bands: 2, outline: 0.85, sat: 0.72, contrast: 1.25, bright: 0.92, warm: -0.1, tint: 0.42, shade: '#10262c', light: '#e6d3a0', bloom: 0.1, vignette: 0.5, fog: 2.1, detail: 0.7 },
  gemalt: { pixel: 1, colors: 0, bands: 12, outline: 0, sat: 1.05, contrast: 0.95, bright: 1.05, warm: 0.12, tint: 0.2, shade: '#5a5a86', light: '#fff0cf', bloom: 0.45, blur: 0.35, vignette: 0.12, paint: 0.75, soft: true, detail: 0.6 },
  hd: { pixel: 3, colors: 40, bands: 5, outline: 0.3, sat: 1.15, contrast: 1.18, warm: 0.12, tint: 0.25, shade: '#232a55', light: '#ffd58a', bloom: 0.6, blur: 0.8, vignette: 0.42, detail: 1 },
  buch: { pixel: 2, colors: 18, bands: 3, outline: 1, sat: 0.98, contrast: 0.88, bright: 1.14, warm: 0.06, tint: 0.28, shade: '#8a7ab8', light: '#fff6da', bloom: 0.1, vignette: 0, detail: 0.35 },
  gold: { pixel: 2, colors: 26, bands: 3, outline: 0.1, sat: 1.2, contrast: 1.12, warm: 0.3, tint: 0.62, shade: '#4a2468', light: '#ff9a4a', bloom: 0.3, vignette: 0.25, fog: 1.7, detail: 0.45 },
  wald: { pixel: 3, colors: 0, bands: 4, outline: 0.55, sat: 1.15, contrast: 1.12, dither: 0.7, palette: 'wald', tint: 0, bloom: 0, vignette: 0, detail: 0.9 },
  hand: { pixel: 5, colors: 0, bands: 4, outline: 0.7, sat: 1, contrast: 1.3, bright: 1.1, dither: 1, palette: 'handheld', tint: 0, bloom: 0, vignette: 0, detail: 0.7 }
};
export const presetStyle = (key, look = 'fein') => look === 'klassisch' ? normalizeStyle({ ...CLASSIC_BASE, ...CLASSIC[key], key, v: STYLE_VERSION }) : { ...STYLE_BY_KEY[key].style };
// Denselben Stil im anderen Look: Vorlagen haben eigene Werte, bei eigenen Stilen bleibt die Farbe und die Pixel werden umgerechnet
export function withLook(s, look) {
  if (s.look === look) return s; if (STYLE_BY_KEY[s.key]) return presetStyle(s.key, look);
  return normalizeStyle(look === 'klassisch' ? { ...s, look, pixel: s.pixel <= 1 ? 1 : s.pixel * 2, outline: s.outline * 0.6, detail: s.detail * 0.8 } : { ...s, look, pixel: s.pixel <= 1 ? 1 : s.pixel / 2, outline: Math.min(1, s.outline / 0.6), detail: Math.min(1.5, s.detail / 0.8) });
}
export const STYLE_BY_KEY = Object.fromEntries(STYLES.map(s => [s.key, s]));
const num = (v, d, a, b) => { v = +v; return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d; };
const hex = (v, d) => /^#[0-9a-f]{6}$/i.test(v) ? v : d;
export function normalizeStyle(s) {
  const D = STYLE_DEFAULT; let o = s || {};
  // Stile aus älteren Versionen: Vorlagen neu übernehmen, eigene Stile auf feinere Pixel umrechnen
  if (o.v !== STYLE_VERSION) { const P = STYLE_BY_KEY[o.key]; o = !s || P ? { ...(P ? P.style : D) } : { ...o, pixel: Math.max(1, (+o.pixel || 3) * 0.55), outline: Math.min(1, (+o.outline || 0) * 1.4), detail: 1 }; }
  return {
    v: STYLE_VERSION, look: o.look === 'klassisch' ? 'klassisch' : 'fein',
    key: typeof o.key === 'string' ? o.key : 'eigen', pixel: Math.round(num(o.pixel, D.pixel, 1, 8) * 4) / 4, colors: Math.round(num(o.colors, D.colors, 0, 64)), bands: Math.round(num(o.bands, D.bands, 2, 16)),
    outline: num(o.outline, D.outline, 0, 1), tile: Math.round(num(o.tile, D.tile, 1, 5)), deco: num(o.deco, D.deco, 0.3, 1.5),
    sat: num(o.sat, D.sat, 0, 2), contrast: num(o.contrast, D.contrast, 0.5, 1.6), bright: num(o.bright, D.bright, 0.6, 1.4), warm: num(o.warm, D.warm, -0.5, 0.5),
    shade: hex(o.shade, D.shade), light: hex(o.light, D.light), tint: num(o.tint, D.tint, 0, 1),
    bloom: num(o.bloom, D.bloom, 0, 1), blur: num(o.blur, D.blur, 0, 1), vignette: num(o.vignette, D.vignette, 0, 1), dither: num(o.dither, D.dither, 0, 1),
    paint: num(o.paint, D.paint, 0, 1), fog: num(o.fog, D.fog, 0, 3), detail: num(o.detail, D.detail, 0, 1.5), soft: !!o.soft, palette: PALETTES[o.palette] ? o.palette : ''
  };
}

/* Stil auf Pixel-Pass und Welt anwenden. lite: teure Effekte weglassen (Grafik „Flüssig“) */
export function applyStyle(st, pix, world, lite = false) {
  pix.classic = st.look === 'klassisch'; world.setLook(st.look);
  pix.px = st.pixel; pix.outline = st.outline; pix.levels = st.colors; pix.setStyle(st, lite);
  world.setBands(st.bands); world.setGroundDetail(st.detail, st.soft); world.setTile(st.tile); world.fogMul = st.fog;
  const ps = st.pixel <= 1 ? 4 : st.pixel <= 2 ? 3 : st.pixel <= 4 ? 2 : 1; for (const k of ['butterflies', 'dragons', 'bees', 'flies']) if (world[k]) world[k].material.size = ps;
}
