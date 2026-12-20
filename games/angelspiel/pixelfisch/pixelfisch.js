// Pixel-Fisch-Werkstatt: echtes Fischbild -> Pixel-Sprite fürs Angelspiel
import * as FD from '../shared/fishdata.js';

const $ = id => document.getElementById(id);
const STORE = 'angelspiel.sprites';
const drawOriginal = FD.drawFishProcedural || FD.drawFish;

let img = null, work = null, wctx = null, mask = null, manual = null, W0 = 0, H0 = 0;
let flip = false, autoBg = true, brushMode = '', outline = true;
let sprite = null; // { w, h, data: Uint8ClampedArray RGBA }
let edits = [], tool = 'pen', penColor = [40, 40, 40, 255];

/* ---------- Bild laden ---------- */
function loadImage(src) {
  const im = new Image(); im.crossOrigin = 'anonymous';
  im.onload = () => { img = im; setup(); };
  im.onerror = () => alert('Das Bild konnte nicht geladen werden. Bei Adressen aus dem Netz klappt es nur, wenn die Seite das erlaubt (Wikimedia Commons funktioniert). Sonst das Bild herunterladen und hier hineinziehen.');
  im.src = src;
}
$('drop').onclick = () => $('file').click();
$('file').onchange = e => { const f = e.target.files[0]; if (f) loadImage(URL.createObjectURL(f)); };
$('drop').ondragover = e => { e.preventDefault(); $('drop').classList.add('over'); };
$('drop').ondragleave = () => $('drop').classList.remove('over');
$('drop').ondrop = e => { e.preventDefault(); $('drop').classList.remove('over'); const f = e.dataTransfer.files[0]; if (f) loadImage(URL.createObjectURL(f)); };
$('loadUrl').onclick = () => { const u = $('url').value.trim(); if (u) loadImage(u); };

function setup() {
  const maxW = 900, k = Math.min(1, maxW / img.naturalWidth);
  W0 = Math.round(img.naturalWidth * k); H0 = Math.round(img.naturalHeight * k);
  work = document.createElement('canvas'); work.width = W0; work.height = H0;
  wctx = work.getContext('2d', { willReadFrequently: true }); wctx.drawImage(img, 0, 0, W0, H0);
  manual = new Int8Array(W0 * H0); edits = [];
  computeMask(); render();
}

/* ---------- Hintergrund entfernen ---------- */
function computeMask() {
  const d = wctx.getImageData(0, 0, W0, H0).data, n = W0 * H0;
  mask = new Uint8Array(n).fill(1);
  if (autoBg) {
    // Hintergrundfarbe = Median der Randpixel
    const rs = [], gs = [], bs = [];
    for (let x = 0; x < W0; x += 2) for (const y of [0, H0 - 1]) { const i = (y * W0 + x) * 4; rs.push(d[i]); gs.push(d[i + 1]); bs.push(d[i + 2]); }
    for (let y = 0; y < H0; y += 2) for (const x of [0, W0 - 1]) { const i = (y * W0 + x) * 4; rs.push(d[i]); gs.push(d[i + 1]); bs.push(d[i + 2]); }
    const med = a => a.sort((p, q) => p - q)[a.length >> 1], br = med(rs), bg = med(gs), bb = med(bs), tol = +$('tol').value;
    const near = i => { const j = i * 4; if (d[j + 3] < 20) return true; const dr = d[j] - br, dg = d[j + 1] - bg, db = d[j + 2] - bb; return Math.sqrt(dr * dr + dg * dg + db * db) <= tol; };
    // Flutfüllung vom Rand aus
    const q = new Int32Array(n); let qh = 0, qt = 0; const seen = new Uint8Array(n);
    const push = i => { if (!seen[i] && near(i)) { seen[i] = 1; mask[i] = 0; q[qt++] = i; } };
    for (let x = 0; x < W0; x++) { push(x); push((H0 - 1) * W0 + x); }
    for (let y = 0; y < H0; y++) { push(y * W0); push(y * W0 + W0 - 1); }
    while (qh < qt) { const i = q[qh++], x = i % W0, y = (i / W0) | 0; if (x > 0) push(i - 1); if (x < W0 - 1) push(i + 1); if (y > 0) push(i - W0); if (y < H0 - 1) push(i + W0); }
    // Kanten säubern (erodieren)
    for (let it = 0; it < +$('feather').value; it++) {
      const m2 = mask.slice();
      for (let y = 1; y < H0 - 1; y++) for (let x = 1; x < W0 - 1; x++) { const i = y * W0 + x; if (mask[i] && (!mask[i - 1] || !mask[i + 1] || !mask[i - W0] || !mask[i + W0])) m2[i] = 0; }
      mask = m2;
    }
    // kleine Inseln entfernen: nur die größte zusammenhängende Fläche behalten
    const lab = new Int32Array(n); let best = 0, bestSize = 0, cur = 0;
    for (let s = 0; s < n; s++) if (mask[s] && !lab[s]) {
      cur++; let size = 0; qh = 0; qt = 0; q[qt++] = s; lab[s] = cur;
      while (qh < qt) { const i = q[qh++], x = i % W0, y = (i / W0) | 0; size++;
        for (const j of [x > 0 ? i - 1 : -1, x < W0 - 1 ? i + 1 : -1, y > 0 ? i - W0 : -1, y < H0 - 1 ? i + W0 : -1]) if (j >= 0 && mask[j] && !lab[j]) { lab[j] = cur; q[qt++] = j; } }
      if (size > bestSize) { bestSize = size; best = cur; }
    }
    if (best) for (let i = 0; i < n; i++) if (mask[i] && lab[i] !== best) mask[i] = 0;
  }
  for (let i = 0; i < n; i++) { if (manual[i] === 1) mask[i] = 0; else if (manual[i] === 2) mask[i] = 1; }
}

/* ---------- Pixel-Sprite erzeugen ---------- */
function build() {
  const d = wctx.getImageData(0, 0, W0, H0).data;
  let x0 = W0, y0 = H0, x1 = -1, y1 = -1;
  for (let y = 0; y < H0; y++) for (let x = 0; x < W0; x++) if (mask[y * W0 + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1, tw = +$('w').value, th = Math.max(6, Math.round(tw * bh / bw));
  const pad = outline ? 1 : 0, w = tw + pad * 2, h = th + pad * 2, out = new Uint8ClampedArray(w * h * 4);
  const sat = +$('sat').value / 100, con = +$('con').value / 100;
  const px = [];
  for (let ty = 0; ty < th; ty++) for (let tx = 0; tx < tw; tx++) {
    const sx0 = x0 + tx * bw / tw, sx1 = x0 + (tx + 1) * bw / tw, sy0 = y0 + ty * bh / th, sy1 = y0 + (ty + 1) * bh / th;
    let r = 0, g = 0, b = 0, c = 0, tot = 0;
    for (let sy = Math.floor(sy0); sy < Math.ceil(sy1); sy++) for (let sx = Math.floor(sx0); sx < Math.ceil(sx1); sx++) {
      tot++; const i = sy * W0 + sx; if (!mask[i]) continue; const j = i * 4; r += d[j]; g += d[j + 1]; b += d[j + 2]; c++;
    }
    if (!c || c / tot < 0.45) continue;
    r /= c; g /= c; b /= c;
    const l = 0.299 * r + 0.587 * g + 0.114 * b; r = l + (r - l) * sat; g = l + (g - l) * sat; b = l + (b - l) * sat;
    r = (r - 128) * con + 128; g = (g - 128) * con + 128; b = (b - 128) * con + 128;
    const X = flip ? tw - 1 - tx : tx, o = ((ty + pad) * w + X + pad) * 4;
    out[o] = r; out[o + 1] = g; out[o + 2] = b; out[o + 3] = 255; px.push(o);
  }
  // Farben reduzieren (k-Means)
  const k = +$('cols').value, cent = [];
  for (let i = 0; i < k && px.length; i++) { const o = px[Math.floor((i + 0.5) / k * px.length)]; cent.push([out[o], out[o + 1], out[o + 2]]); }
  const asg = new Int32Array(px.length);
  for (let it = 0; it < 10; it++) {
    const sum = cent.map(() => [0, 0, 0, 0]);
    px.forEach((o, n) => { let bi = 0, bd = 1e9; cent.forEach((c, ci) => { const dr = out[o] - c[0], dg = out[o + 1] - c[1], db = out[o + 2] - c[2], dd = dr * dr + dg * dg + db * db; if (dd < bd) { bd = dd; bi = ci; } }); asg[n] = bi; const s = sum[bi]; s[0] += out[o]; s[1] += out[o + 1]; s[2] += out[o + 2]; s[3]++; });
    sum.forEach((s, i) => { if (s[3]) cent[i] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]; });
  }
  px.forEach((o, n) => { const c = cent[asg[n]]; out[o] = c[0]; out[o + 1] = c[1]; out[o + 2] = c[2]; });
  // Kontur
  if (outline) {
    const ol = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (out[i * 4 + 3]) continue;
      if ((x > 0 && out[(i - 1) * 4 + 3]) || (x < w - 1 && out[(i + 1) * 4 + 3]) || (y > 0 && out[(i - w) * 4 + 3]) || (y < h - 1 && out[(i + w) * 4 + 3])) ol[i] = 1; }
    for (let i = 0; i < w * h; i++) if (ol[i]) { const o = i * 4; out[o] = 29; out[o + 1] = 26; out[o + 2] = 22; out[o + 3] = 255; }
  }
  return { w, h, data: out, palette: cent.map(c => c.map(v => Math.round(v))) };
}

/* ---------- Anzeige ---------- */
function render() {
  if (!work) return;
  const sc = $('srcC'); sc.width = W0; sc.height = H0; const c = sc.getContext('2d');
  const id = wctx.getImageData(0, 0, W0, H0); for (let i = 0; i < W0 * H0; i++) if (!mask[i]) id.data[i * 4 + 3] = 40;
  c.putImageData(id, 0, 0);
  sprite = build(); edits = []; drawSprite(); drawPalette();
}
function drawSprite() {
  const pc = $('pixC');
  if (!sprite) { pc.width = 10; pc.height = 10; return; }
  pc.width = sprite.w; pc.height = sprite.h; pc.getContext('2d').putImageData(new ImageData(sprite.data, sprite.w, sprite.h), 0, 0);
  const b = $('cmpB'); b.width = sprite.w; b.height = sprite.h; b.getContext('2d').putImageData(new ImageData(sprite.data, sprite.w, sprite.h), 0, 0);
  const a = $('cmpA'); drawOriginal(a, $('species').value, 1);
}
function drawPalette() {
  if (!sprite) return;
  $('pal').innerHTML = [[29, 26, 22], ...sprite.palette, [255, 255, 255]].map((c, i) => `<i data-c="${c.join(',')}" style="background:rgb(${c.join(',')})" class="${i === 0 ? 'on' : ''}"></i>`).join('');
  penColor = [29, 26, 22, 255];
}
$('pal').onclick = e => { const i = e.target.closest('[data-c]'); if (!i) return; penColor = [...i.dataset.c.split(',').map(Number), 255]; $('pal').querySelectorAll('i').forEach(x => x.classList.toggle('on', x === i)); };

/* ---------- Regler ---------- */
for (const [id, fmt, remask] of [['tol', v => v, true], ['feather', v => v, true], ['w', v => v], ['cols', v => v], ['sat', v => v + ' %'], ['con', v => v + ' %']]) {
  $(id).oninput = () => { $(id + 'O').textContent = fmt($(id).value); if (!work) return; if (remask) computeMask(); render(); };
}
$('flip').onclick = () => { flip = !flip; render(); };
$('auto').onclick = () => { autoBg = !autoBg; $('auto').classList.toggle('on', autoBg); if (work) { computeMask(); render(); } };
$('outline').onclick = () => { outline = !outline; $('outline').classList.toggle('on', outline); $('outline').textContent = outline ? 'An' : 'Aus'; render(); };
$('erase').onclick = () => { brushMode = brushMode === 'erase' ? '' : 'erase'; $('erase').classList.toggle('on', brushMode === 'erase'); $('restore').classList.remove('on'); };
$('restore').onclick = () => { brushMode = brushMode === 'restore' ? '' : 'restore'; $('restore').classList.toggle('on', brushMode === 'restore'); $('erase').classList.remove('on'); };

/* Pinsel im Originalbild */
let painting = false;
function srcPaint(e) {
  const r = $('srcC').getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W0, y = (e.clientY - r.top) / r.height * H0, rad = Math.max(4, W0 * 0.02);
  for (let yy = Math.max(0, y - rad | 0); yy < Math.min(H0, y + rad); yy++) for (let xx = Math.max(0, x - rad | 0); xx < Math.min(W0, x + rad); xx++)
    if ((xx - x) ** 2 + (yy - y) ** 2 < rad * rad) manual[(yy | 0) * W0 + (xx | 0)] = brushMode === 'erase' ? 1 : 2;
}
$('srcC').onpointerdown = e => { if (!brushMode || !work) return; painting = true; srcPaint(e); };
$('srcC').onpointermove = e => { if (painting) srcPaint(e); };
addEventListener('pointerup', () => { if (painting) { painting = false; computeMask(); render(); } });

/* Pixel bearbeiten */
for (const t of ['pen', 'rub', 'pick']) $(t).onclick = () => { tool = t; ['pen', 'rub', 'pick'].forEach(x => $(x).classList.toggle('on', x === t)); };
$('pen').classList.add('on');
let pxDown = false;
function pxEdit(e) {
  if (!sprite) return;
  const r = $('pixC').getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * sprite.w), y = Math.floor((e.clientY - r.top) / r.height * sprite.h);
  if (x < 0 || y < 0 || x >= sprite.w || y >= sprite.h) return;
  const o = (y * sprite.w + x) * 4;
  if (tool === 'pick') { penColor = [sprite.data[o], sprite.data[o + 1], sprite.data[o + 2], 255]; tool = 'pen'; $('pick').classList.remove('on'); $('pen').classList.add('on'); return; }
  const nv = tool === 'pen' ? penColor : [0, 0, 0, 0];
  if (sprite.data[o] === nv[0] && sprite.data[o + 1] === nv[1] && sprite.data[o + 2] === nv[2] && sprite.data[o + 3] === nv[3]) return;
  edits.push([o, [...sprite.data.slice(o, o + 4)]]); sprite.data.set(nv, o); drawSprite();
}
$('pixC').onpointerdown = e => { pxDown = true; pxEdit(e); };
$('pixC').onpointermove = e => { if (pxDown) pxEdit(e); };
addEventListener('pointerup', () => { pxDown = false; });
$('undo').onclick = () => { const e = edits.pop(); if (e) { sprite.data.set(e[1], e[0]); drawSprite(); } };

/* ---------- Speichern ---------- */
const loadAll = () => { try { return JSON.parse(localStorage.getItem(STORE) || '{}'); } catch (e) { return {}; } };
const saveAll = s => { localStorage.setItem(STORE, JSON.stringify(s)); };
$('species').innerHTML = FD.FISH.map(f => `<option value="${f.id}">${f.name}</option>`).join('');
$('species').onchange = drawSprite;
$('save').onclick = () => {
  if (!sprite) return alert('Erst ein Bild laden.');
  const c = document.createElement('canvas'); c.width = sprite.w; c.height = sprite.h; c.getContext('2d').putImageData(new ImageData(sprite.data, sprite.w, sprite.h), 0, 0);
  const all = loadAll(); all[$('species').value] = { data: c.toDataURL('image/png'), w: sprite.w, h: sprite.h, src: $('url').value || 'eigenes Bild', t: Date.now() };
  saveAll(all); renderList();
};
$('reset').onclick = () => { const all = loadAll(); delete all[$('species').value]; saveAll(all); renderList(); };
function renderList() {
  const all = loadAll(), ids = Object.keys(all);
  $('list').innerHTML = ids.length ? ids.map(id => `<div><img src="${all[id].data}" style="width:100%;image-rendering:pixelated"><b>${FD.FISH_BY_ID[id]?.name || id}</b><button data-del="${id}">Entfernen</button></div>`).join('') : '<p class="n">Noch keine eigenen Sprites.</p>';
}
$('list').onclick = e => { const b = e.target.closest('[data-del]'); if (!b) return; const all = loadAll(); delete all[b.dataset.del]; saveAll(all); renderList(); };
$('exportAll').onclick = () => {
  const blob = new Blob([JSON.stringify({ format: 'angelspiel-sprites', sprites: loadAll() })], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'fisch-sprites.json'; a.click();
};
$('importBtn').onclick = () => $('importF').click();
$('importF').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const j = JSON.parse(await f.text()); saveAll({ ...loadAll(), ...(j.sprites || {}) }); renderList(); } catch (err) { alert('Keine gültige Sprite-Datei.'); } };
renderList();
