// Fisch-KI: zeichnet einen Fisch selbst, wenn es kein freies Bild gibt. Vorlage ist kein Foto, sondern nur, was über die Art bekannt ist:
// Familie (Körperform, Flossen), Farben und Muster aus dem Artikel oder aus den Spieldaten. Ergebnis läuft durch denselben Pixel-Look wie die Bilder.
const rgb = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), css = c => `rgb(${c.map(Math.round).join(',')})`;
const COL = [[/schwarz/, '#26282a'], [/dunkelblau|blauschwarz/, '#24405c'], [/blaugrün/, '#2f6468'], [/blaugrau|graublau/, '#56697a'], [/blau|bläulich/, '#3f678c'], [/dunkelgrün/, '#2f4a2c'], [/oliv|graugrün/, '#5a6238'], [/grün/, '#4a7040'], [/dunkelbraun/, '#4a3520'], [/gelbbraun|sandf/, '#a8874c'], [/rotbraun/, '#8a4a2a'], [/braun|bräunlich/, '#7a5a34'], [/orange/, '#dd7a32'], [/rot|rötlich/, '#c4482f'], [/rosa/, '#dc9a92'], [/gold|messing/, '#c9a044'], [/gelb/, '#d8bc58'], [/silber/, '#c4ccd0'], [/weiß/, '#eeeee6'], [/grau/, '#7d8586']];
const colorIn = s => { let best = null; for (const [r, c] of COL) { const m = s.match(r); if (m && (!best || m.index < best.i || m.index === best.i && m[0].length > best.n)) best = { i: m.index, n: m[0].length, c }; } return best && best.c; };
/* Farben und Muster aus den Sätzen des Artikels lesen */
export function traits(sentences) {
  const o = {}; for (const { s } of sentences) {
    if (/laichzeit|laichkleid|männchen|jungfisch|jungtier|larve|fleisch|zuchtform/i.test(s)) continue;
    const part = (k, r) => { if (o[k]) return; const m = s.match(new RegExp(`(?:${r})[^.;,]{0,60}`, 'i')); if (m) { const c = colorIn(m[0].toLowerCase()); if (c) o[k] = c; } };
    part('back', 'Rücken(?!flosse)|Oberseite'); part('side', 'Flanken|Seiten|Körperseiten'); part('belly', 'Bauch(?!flosse)(?:seite)?|Unterseite'); part('fin', 'Flossen|Bauchflossen|Afterflosse');
    if (/(?:quer|senkrecht)[^.]{0,30}(?:streifen|binden|bänder)|gebändert/i.test(s)) o.pattern ||= 'bars'; else if (/(?:flecken|punkte|tupfen|gefleckt|gepunktet)/i.test(s) && !/fleck am kiemen/i.test(s)) o.pattern ||= 'spots'; else if (/marmorier/i.test(s)) o.pattern ||= 'mottled';
  } return o;
}
/* Baupläne: r Länge zu Höhe, p Lage der größten Höhe (0 Schwanz … 1 Maul), stem Schwanzstiel, dorsal/anal [von, bis, Höhe, stachlig], tail Form */
const T = {
  weiss: { r: 3.7, p: 0.6, stem: 0.32, dorsal: [[0.42, 0.56, 0.62]], anal: [[0.22, 0.36, 0.45]], pelvic: 0.5, tail: 'fork', scales: 1, c: ['#4d5d62', '#bcc4c0', '#eeeee6', '#b0764e'] },
  hoch: { r: 2.35, p: 0.6, stem: 0.24, dorsal: [[0.42, 0.58, 0.42]], anal: [[0.14, 0.42, 0.26]], pelvic: 0.55, tail: 'fork', scales: 1, c: ['#50584e', '#b9b498', '#ebe6d2', '#7c705c'] },
  karpfen: { r: 2.9, p: 0.62, stem: 0.34, dorsal: [[0.3, 0.64, 0.34]], anal: [[0.2, 0.29, 0.36]], pelvic: 0.54, tail: 'fork', scales: 1.4, barbels: 1, c: ['#54482a', '#b0904c', '#e6d49c', '#8c6236'] },
  lachs: { r: 4.3, p: 0.6, stem: 0.36, dorsal: [[0.42, 0.56, 0.6]], anal: [[0.2, 0.29, 0.5]], pelvic: 0.44, adipose: 1, tail: 'cut', pattern: 'spots', c: ['#4c5644', '#b6aa84', '#eee6cc', '#94805c'] },
  dorsch: { r: 4.2, p: 0.68, stem: 0.2, dorsal: [[0.56, 0.7, 0.56], [0.33, 0.54, 0.44], [0.15, 0.31, 0.38]], anal: [[0.34, 0.54, 0.38], [0.15, 0.31, 0.36]], pelvic: 0.74, tail: 'cut', pattern: 'spots', chin: 1, line: 1, c: ['#5f5c3a', '#a89e6c', '#ebe6d0', '#6e6846'] },
  hering: { r: 4.4, p: 0.56, stem: 0.24, dorsal: [[0.45, 0.56, 0.48]], anal: [[0.16, 0.28, 0.2]], pelvic: 0.46, tail: 'fork', scales: 0.9, c: ['#2f5468', '#c2ccd0', '#f0f1ee', '#8c9a9e'] },
  makrele: { r: 5, p: 0.6, stem: 0.12, dorsal: [[0.55, 0.68, 0.58, 1], [0.33, 0.42, 0.4]], anal: [[0.31, 0.4, 0.4]], finlets: 1, pelvic: 0.66, tail: 'moon', pattern: 'waves', c: ['#24566a', '#bccdce', '#f0f2ee', '#55696c'] },
  barsch: { r: 2.95, p: 0.63, stem: 0.3, dorsal: [[0.46, 0.7, 0.52, 1], [0.24, 0.45, 0.42]], anal: [[0.24, 0.38, 0.42]], pelvic: 0.66, tail: 'cut', scales: 0.9, c: ['#4e5b4a', '#aeb096', '#eceadb', '#8a7a52'] },
  brasse: { r: 2.4, p: 0.68, stem: 0.26, dorsal: [[0.22, 0.7, 0.34, 1]], anal: [[0.22, 0.4, 0.28]], pelvic: 0.64, tail: 'fork', scales: 1, c: ['#5c6a70', '#bcc4c4', '#eeefea', '#88888a'] },
  hecht: { r: 6, p: 0.55, stem: 0.4, dorsal: [[0.14, 0.27, 0.72]], anal: [[0.13, 0.24, 0.68]], pelvic: 0.46, tail: 'fork', snout: 0.16, pattern: 'light', c: ['#36482a', '#7c8c48', '#e4dfb8', '#93703a'] },
  stoer: { r: 7, p: 0.62, stem: 0.24, dorsal: [[0.17, 0.26, 0.75]], anal: [[0.13, 0.19, 0.6]], pelvic: 0.3, tail: 'shark', snout: 0.16, plates: 1, barbels: 1, c: ['#4e4c40', '#8e8870', '#e6e0cc', '#7c7460'] },
  wels: { r: 5.2, p: 0.8, stem: 0.2, dorsal: [[0.66, 0.71, 0.42]], anal: [[0.05, 0.54, 0.32]], pelvic: 0.6, tail: 'round', pattern: 'mottled', whiskers: 1, c: ['#30342c', '#66694c', '#dad6bc', '#44463a'] },
  aal: { r: 13, p: 0.62, stem: 0.55, dorsal: [[0.02, 0.68, 0.42]], anal: [[0.02, 0.54, 0.4]], tail: 'none', c: ['#333826', '#686a3c', '#d6cc98', '#4a4c30'] },
  hornhecht: { r: 12, p: 0.55, stem: 0.4, dorsal: [[0.09, 0.22, 0.9]], anal: [[0.09, 0.25, 0.9]], pelvic: 0.38, tail: 'fork', snout: 0.22, c: ['#1f6258', '#bccac6', '#f0f2ee', '#66786e'] },
  grund: { r: 4.3, p: 0.76, stem: 0.3, dorsal: [[0.58, 0.72, 0.4, 1], [0.2, 0.56, 0.44]], anal: [[0.22, 0.48, 0.4]], pelvic: 0.72, big: 1, tail: 'round', pattern: 'mottled', c: ['#54452e', '#94805a', '#ddd2b2', '#7e6c48'] },
  schmerle: { r: 6.4, p: 0.62, stem: 0.52, dorsal: [[0.42, 0.53, 0.66]], anal: [[0.19, 0.27, 0.55]], pelvic: 0.46, tail: 'cut', pattern: 'mottled', barbels: 1, c: ['#64522e', '#a99058', '#e4d8b4', '#a08a54'] },
  platt: { r: 1.75, p: 0.55, stem: 0.2, dorsal: [[0.05, 0.93, 0.2]], anal: [[0.05, 0.8, 0.2]], tail: 'round', flat: 1, pattern: 'spots', c: ['#6c5a3c', '#7a6644', '#7e6b4a', '#8a7650'] }
};
export function plan(f) {
  const s = `${f.name} ${f.latin} ${f.family}`, R = [[/hornhecht|belon/i, 'hornhecht'], [/stör|sterlet|acipenser/i, 'stoer'], [/plattfisch|scholle|butt\b|flunder|kliesche|seezunge|pleuronect|scophthal|soleid/i, 'platt'], [/petersfisch|zeidae/i, 'brasse'], [/\baal|anguill|conger|muräne|muraen|neunauge/i, 'aal'], [/wels|silur|ictalur/i, 'wels'], [/schmerle|nemacheil|cobit|steinbeißer|schlammpeitz/i, 'schmerle'], [/groppe|cottid|cottus|grundel|gobi(us|idae)|leng?fisch|seeteufel|lipp?fisch/i, 'grund'], [/makrele|thun|scombr/i, 'makrele'], [/hering|sardin|sprotte|clupe|sardelle|engraul|finte|maifisch|alosa|meeräsche|mugil/i, 'hering'], [/dorsch|gadi|kabeljau|wittling|köhler|pollack|leng|schellfisch|quappe/i, 'dorsch'], [/hecht|esox|barrakuda|sphyraen/i, 'hecht'], [/lachs|salmo|forelle|saibling|huchen|stint|osmer|coregon|äsche|thymall/i, 'lachs'], [/sparid|meerbrasse|[gd]?brasse \(?sp|goldbrasse|zahnbrasse|geißbrasse|sonnenbarsch|\bcentrarch|lepomis/i, 'brasse'], [/barsch|perc|zander|moron|serran|meerbarbe|mull|stichling|gasteroste/i, 'barsch'], [/karpfen(?!fisch|artig|ähn)|cyprinus|carassius|karausche|giebel|schleie/i, 'karpfen'], [/brachse|blei\b|güster|zobel|bitterling|rotfeder|brasse/i, 'hoch']];
  return (R.find(x => x[0].test(`${f.name} ${f.latin}`)) || R.find(x => x[0].test(s)) || [0, 'weiss'])[1]; // erst die Art selbst, dann die Familie
}
const hash = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
const noise = (x, y) => { const X = Math.floor(x), Y = Math.floor(y), s = t => t * t * (3 - 2 * t), u = s(x - X), v = s(y - Y); return (hash(X, Y) * (1 - u) + hash(X + 1, Y) * u) * (1 - v) + (hash(X, Y + 1) * (1 - u) + hash(X + 1, Y + 1) * u) * v; };
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
/* f: Fisch, tr: traits(), look: Aussehen aus den Spieldaten (falls die Art schon im Spiel ist) → { src, m, W, H } */
export function drawFish(f, tr = {}, look = null) {
  const kind = plan(f), P = T[kind], c = P.c.map(rgb), pick = (k, i) => tr[k] ? mix(c[i], rgb(tr[k]), 0.62) : look && look[k] ? rgb(look[k]) : c[i];
  let back = pick('back', 0), side = pick('side', 1), belly = pick('belly', 2); const fin = pick('fin', 3); if (P.flat) { side = back; belly = mix(back, [255, 255, 255], 0.08); back = mix(back, [0, 0, 0], 0.1); }
  const pat = tr.pattern === 'bars' && /barsch|brasse|platt|weiss|hoch/.test(kind) ? 'bars' : P.pattern || (tr.pattern && !P.scales ? tr.pattern : null) || (look && look.pattern === 'bars' ? 'bars' : null);
  const L = 760, BH = L / P.r, W = 1040, H = Math.round(Math.max(360, BH * 2.3)), x0 = 200, cy = H / 2, dark = mix(back, [18, 18, 16], 0.7), sn = P.snout || 0;
  const env = t => { // Körperhöhe entlang der Länge
    const e = 1 - sn; if (sn && t > e) { const u = (t - e) / sn; return kind === 'hecht' ? 0.5 - 0.3 * u : 0.42 - 0.36 * Math.pow(u, 0.6); }
    const q = t / e, p = P.p; if (q < p) { const u = q / p, s = Math.sin(u * Math.PI / 2); return P.stem + (1 - P.stem) * Math.pow(s, 1.7) - (kind === 'aal' ? P.stem * Math.pow(1 - u, 4) * 0.9 : 0); }
    const u = (q - p) / (1 - p), end = sn ? (kind === 'hecht' ? 0.5 : 0.42) : 0.0, v = Math.pow(Math.max(0, 1 - Math.pow(u, P.big || kind === 'wels' ? 3.2 : 2.1)), 0.62); return end + (1 - end) * v; };
  const up = t => BH * env(t) * (P.flat ? 0.5 : 0.53), dn = t => BH * env(t) * (P.flat ? 0.5 : 0.47), X = t => x0 + t * L;
  const cv = mk(W, H), g = cv.getContext('2d', { willReadFrequently: true }); g.lineJoin = g.lineCap = 'round';
  const finShape = (pts, dirs, spiny) => { // Flosse mit Strahlen: pts Umriss, dirs Strahlen [von, nach]
    g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); const y = pts.map(p => p[1]), gr = g.createLinearGradient(0, Math.min(...y), 0, Math.max(...y)); gr.addColorStop(0, css(mix(fin, back, 0.25))); gr.addColorStop(0.5, css(fin)); gr.addColorStop(1, css(mix(fin, back, 0.15))); g.fillStyle = gr; g.fill();
    g.save(); g.clip(); g.lineWidth = spiny ? 6 : 4.5; g.strokeStyle = css(mix(fin, dark, 0.55)); for (const [a, b] of dirs) { g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); } g.restore(); g.lineWidth = 4; g.strokeStyle = css(mix(fin, dark, 0.8)); g.stroke(); };
  const edgeFin = ([a, b, h, spiny], top) => {
    const s = top ? -1 : 1, base = t => cy + s * (top ? up(t) : dn(t)) * 0.9, hh = Math.max(BH, 74) * h, n = Math.max(5, Math.round((b - a) * 46)), o = [], d = [], len = P.dorsal[0][1] - P.dorsal[0][0] > 0.4 || kind === 'aal' || b - a > 0.3;
    o.push([X(b), base(b)]); for (let i = 0; i <= n; i++) { const u = i / n, t = b - (b - a) * u, prof = P.flat ? Math.sin(Math.PI * Math.min(1, Math.max(0, 0.06 + u * 0.88))) : len ? Math.min(1, u * 6 + 0.25) * (1 - 0.35 * u) * Math.min(1, (1 - u) * 5 + 0.35) : spiny ? Math.sin(Math.PI * (0.16 + 0.74 * u)) : (1 - 0.62 * u) * Math.min(1, u * 4 + 0.35), lean = len ? 14 : 34, y = base(t) + s * hh * prof * (spiny && i % 2 ? 0.8 : 1), p = [X(t) - lean * prof, y]; o.push(p); d.push([[X(t), base(t)], p]); } o.push([X(a), base(a)]); finShape(o, d, spiny); };
  // Schwanzflosse
  if (P.tail !== 'none') { const st = Math.max(up(0), dn(0)), hh = P.flat ? BH * 0.24 : Math.max(BH * 0.52, 58) * (P.tail === 'round' ? 0.72 : 1), ln = P.flat ? 120 : Math.min(158, hh * 1.25 + 34), o = [], d = [], n = 14;
    o.push([X(0) + 16, cy - st * 0.95]); for (let i = 0; i <= n; i++) { const v = i / n * 2 - 1, a = Math.abs(v), deep = { fork: 0.42, moon: 0.66, cut: 0.1, round: -0.22, shark: 0.4 }[P.tail], shark = P.tail === 'shark' && v > 0 ? 0.6 : 1, x = X(0) - ln * shark * (1 - deep * (1 - Math.pow(a, 1.3))), p = [x, cy + v * hh * (v > 0 && P.tail === 'shark' ? 0.7 : 1)]; o.push(p); d.push([[X(0) + 10, cy + v * st * 0.7], p]); } o.push([X(0) + 16, cy + st * 0.95]); finShape(o, d); }
  P.dorsal.forEach(d => edgeFin(d, true)); (P.anal || []).forEach(d => edgeFin(d, false));
  if (P.adipose) { const t = 0.17, y = cy - up(t) * 0.9; finShape([[X(t) + 18, y], [X(t) - 4, y - 26], [X(t) - 24, y - 22], [X(t) - 12, y]], []); }
  if (P.finlets) for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const t = 0.06 + i * 0.045, y = cy + s * up(t) * 0.9; finShape([[X(t) + 12, y], [X(t) - 8, y + s * 17], [X(t) - 6, y]], []); }
  const paired = (t, y, l, w, a) => { const p = [X(t), y], q = (r, b) => [p[0] - Math.cos(b) * r, p[1] + Math.sin(b) * r], o = [p], d = []; for (let i = 0; i <= 8; i++) { const b = a - w / 2 + w * i / 8, r = l * (1 - 0.35 * Math.abs(i / 8 - 0.3)); o.push(q(r, b)); if (i % 2) d.push([q(r * 0.35, b), q(r, b)]); } finShape(o, d); };
  const pl = Math.min(120, Math.max(54, BH * 0.4)); if (P.pelvic) paired(P.pelvic, cy + dn(P.pelvic) * 0.84, pl, 0.55, 0.95);
  // Körper: Bildpunkt für Bildpunkt schattiert
  const bd = mk(W, H), bg = bd.getContext('2d'), im = bg.createImageData(W, H), D = im.data, sc = 21 * (P.scales || 1), gill = 1 - sn - (P.big ? 0.27 : 0.2) * (sn ? 0.7 : 1);
  for (let x = Math.ceil(x0); x <= x0 + L; x++) { const t = (x - x0) / L, U = up(t), N = dn(t); for (let y = Math.floor(cy - U); y <= cy + N; y++) {
    const v = (y - cy + U) / (U + N || 1); let k = v < 0.16 ? back : v < 0.46 ? mix(back, side, (v - 0.16) / 0.3) : v < 0.66 ? side : mix(side, belly, Math.min(1, (v - 0.66) / 0.2)); const nz = noise(x / 15, y / 15); k = mix(k, nz > 0.5 ? [255, 255, 255] : [0, 0, 0], Math.abs(nz - 0.5) * 0.22);
    const body = t < gill;
    if (P.scales && body && v > 0.06 && v < 0.9) { const row = Math.round((y - cy) / (sc * 0.55)), off = row & 1 ? 0.5 : 0, u = (x / sc + off) % 1, w = Math.abs((y - cy) / (sc * 0.55) - row); k = u + w * 0.5 < 0.32 ? mix(k, dark, 0.36) : u > 0.55 && u < 0.85 ? mix(k, [255, 255, 250], 0.2) : k; }
    if (pat === 'spots' && (P.flat || v < 0.7)) { const gx = P.flat ? 74 : 40, a = Math.floor(x / gx), b = Math.floor(y / gx), h1 = hash(a, b), px = (a + 0.3 + 0.4 * hash(b, a)) * gx, py = (b + 0.3 + 0.4 * h1) * gx, r = Math.hypot(x - px, y - py); if (h1 > 0.3 && r < gx * (0.14 + 0.12 * h1)) k = P.flat && /scholle/i.test(f.name) ? [204, 104, 44] : mix(k, dark, 0.7); }
    if (pat === 'light' && v > 0.14 && v < 0.74) { const a = Math.floor(x / 46 + (Math.floor(y / 26) & 1) * 0.5), b = Math.floor(y / 26), u = (x / 46 + (b & 1) * 0.5) % 1, w = (y / 26) % 1; if (hash(a, b) > 0.25 && Math.hypot((u - 0.5) * 1.1, w - 0.5) < 0.33) k = mix(k, [228, 218, 150], 0.68); }
    if (pat === 'mottled' && v < 0.76) { const q = noise(x / 40, y / 27) * 0.7 + nz * 0.3; if (q > 0.54) k = mix(k, dark, 0.5); }
    if (pat === 'waves' && v < 0.45 && body && Math.sin(x / 9.5 + Math.sin(y / 11) * 1.5) > 0.2) k = mix(k, [16, 34, 42], 0.75);
    if (pat === 'bars' && t > 0.08 && t < gill - 0.02 && v < 0.78 && Math.sin(t * 52 + noise(1, y / 22)) > 0.35) k = mix(k, dark, 0.5);
    if (!P.flat && body && Math.abs(v - 0.46 + 0.07 * Math.sin(t * 3)) < (P.line ? 0.022 : 0.012)) k = P.line ? mix(k, [246, 244, 230], 0.75) : mix(k, dark, 0.4);
    if (P.plates && t < 0.82) { const u = (x / 38) % 1; if ((Math.abs(v - 0.5) < 0.08 || v < 0.13) && u < 0.7) k = mix(k, [240, 234, 214], 0.6 - u * 0.5); }
    const glow = P.flat ? 0 : Math.exp(-Math.pow((v - 0.34) / 0.1, 2)) * 0.2; k = mix(k, [255, 255, 255], glow); k = mix(k, [20, 18, 14], Math.pow(Math.max(0, v - 0.72) / 0.28, 2) * 0.3 + Math.pow(Math.max(0, 0.1 - v) / 0.1, 2) * 0.3);
    const j = (y * W + x) * 4; D[j] = k[0]; D[j + 1] = k[1]; D[j + 2] = k[2]; D[j + 3] = 255; } }
  bg.putImageData(im, 0, 0); g.drawImage(bd, 0, 0);
  // Kiemendeckel, Maul, Auge, Barteln
  const gh = BH * env(gill), line = (w, col, fn) => { g.lineWidth = w; g.strokeStyle = css(col); g.beginPath(); fn(); g.stroke(); };
  g.save(); g.beginPath(); for (let i = 0; i <= 60; i++) g.lineTo(X(i / 60), cy - up(i / 60)); for (let i = 60; i >= 0; i--) g.lineTo(X(i / 60), cy + dn(i / 60)); g.clip();
  line(8, mix(side, dark, 0.75), () => g.ellipse(X(gill) + gh * 0.2, cy, gh * 0.27, gh * 0.43, 0, Math.PI * 0.52, Math.PI * 1.45)); const my = cy + BH * (sn ? 0.03 : 0.09), ml = sn ? L * sn * 0.85 : BH * (P.big || kind === 'wels' ? 0.34 : 0.15);
  line(7, dark, () => { g.moveTo(X(1) + 4, my - (sn ? 0 : BH * 0.03)); g.quadraticCurveTo(X(1) - ml * 0.5, my, X(1) - ml, my + (sn ? 4 : BH * 0.05)); }); g.restore();
  const er = Math.max(13, Math.min(27, BH * 0.075)), eye = (ex, ey) => { for (const [r, k] of [[er + 5, dark], [er, look && look.eye ? mix(rgb(look.eye), [225, 190, 90], 0.4) : [222, 188, 92]], [er * 0.58, [14, 14, 14]]]) { g.fillStyle = css(k); g.beginPath(); g.arc(ex, ey, r, 0, 7); g.fill(); } g.fillStyle = '#fff'; g.beginPath(); g.arc(ex + er * 0.2, ey - er * 0.25, er * 0.24, 0, 7); g.fill(); };
  const et = 1 - sn - Math.min(0.12, 0.28 * BH / L + 0.02); if (P.flat) { eye(X(0.9), cy - BH * 0.1); eye(X(0.925), cy + BH * 0.02); } else eye(X(et), cy - BH * env(et) * (P.big || kind === 'wels' ? 0.24 : 0.14));
  if (P.barbels || P.chin) { const n = P.barbels ? 2 : 1; for (let i = 0; i < n; i++) { const t = kind === 'stoer' ? 0.92 - i * 0.02 : 0.975 - i * 0.03, y = cy + dn(t) * 0.8; line(8, mix(fin, dark, 0.5), () => { g.moveTo(X(t), y); g.quadraticCurveTo(X(t) + 8, y + 20, X(t) - 8, y + 36); }); } }
  if (P.whiskers) { line(8, dark, () => { g.moveTo(X(0.97), cy - 4); g.quadraticCurveTo(X(1) + 60, cy + 40, X(0.84), cy + BH * 0.72); }); line(6, dark, () => { g.moveTo(X(0.94), cy + BH * 0.3); g.lineTo(X(0.9), cy + BH * 0.56); }); }
  if (!P.flat) paired(gill - 0.005, cy + BH * env(gill) * 0.22, pl * 1.05, 0.6, 0.35);
  const a = g.getImageData(0, 0, W, H).data, m = new Uint8Array(W * H); for (let i = 0; i < m.length; i++) m[i] = a[i * 4 + 3] > 110 ? 1 : 0;
  const src = mk(W, H), s = src.getContext('2d', { willReadFrequently: true }); s.fillStyle = '#f1eee4'; s.fillRect(0, 0, W, H); s.drawImage(cv, 0, 0); return { src, M: { m, W, H, main: 1, calm: true }, kind };
}
