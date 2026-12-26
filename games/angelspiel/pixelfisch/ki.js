// Fisch-KI: Oberfläche und Ablauf. Lesen: ki/wiki.js, Freistellen und Pixel-Look: ki/pixel.js
import * as FD from '../shared/fishdata.js';
import * as W from './ki/wiki.js?v=6';
import { freeName, OWN } from './ki/frei.js?v=6';
import * as Z from './ki/zeichner.js?v=6';
import * as P from './ki/pixel.js?v=5';

const $ = id => document.getElementById(id), STORE = 'angelspiel.fischki', Q = new URLSearchParams(location.search);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let level = Q.get('look') || 'detail', stopIt = false, busy = false; const fish = new Map(), work = new Map(); // work: Arbeitsbilder, nur im Speicher
const known = Object.fromEntries(FD.FISH.map(f => [f.latin, f]));

$('lists').innerHTML = Object.entries({ bekannte: { name: `Meine ${FD.FISH.length} Fische im Spiel` }, ...W.LISTS }).map(([k, l]) => `<button data-l="${k}">${l.name}</button>`).join('');
const listNames = k => k === 'bekannte' ? FD.FISH.map(f => f.latin) : W.LISTS[k] ? W.LISTS[k].fish : [];
$('lists').onclick = e => { const b = e.target.closest('[data-l]'); if (b) $('names').value = listNames(b.dataset.l).join('\n'); };
function drawLev() { $('lev').innerHTML = Object.entries(P.LEVELS).map(([k, l]) => `<button data-k="${k}" class="${k === level ? 'on' : ''}">${l.name}</button>`).join(''); } drawLev();
$('lev').onclick = async e => { const b = e.target.closest('[data-k]'); if (!b) return; level = b.dataset.k; drawLev(); for (const [id, f] of fish) if (work.has(id)) { repix(f); draw(f); } store(); };

const say = t => { $('stat').textContent = t; }, bar = f => { $('bar').style.width = Math.round(f * 100) + '%'; };
W.net.onWait = s => say(`Wikipedia bittet um eine kurze Pause (${s} Sekunden) …`);
const loadOnce = url => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; const t = setTimeout(() => no(new Error('Zeit abgelaufen')), 45000); i.onload = () => { clearTimeout(t); ok(i); }; i.onerror = () => { clearTimeout(t); no(new Error('Bild nicht ladbar')); }; i.src = url; });

const loadImg = url => { let n = 0; return W.patient(async () => { try { return await loadOnce(url); } catch (e) { if (++n > 5) throw e; return undefined; } }); };
const query = f => ({ latin: f.latin, cat: f.meta.cat, imgs: f.meta.imgs });

/* ---------- Ablauf ---------- */
async function run(names) {
  if (busy || !names.length) return; busy = true; stopIt = false; $('go').disabled = true; $('stop').disabled = false;
  try {
    say('Suche die Artikel auf Wikipedia …'); bar(0.02);
    const found = await W.articles(names), miss = found.filter(f => !f.art).map(f => f.name), ok = found.filter(f => f.art), info = await W.itemInfo(ok.map(f => f.art.qid).filter(Boolean));
    const list = ok.map(o => { const F = W.facts(o.art), g = W.gameData(F), k = known[F.latin]; const f = { ...g, facts: { src: F.src, der: F.der }, inGame: k ? k.id : null, id: k ? k.id : g.id, pick: 0, flip: false, state: 'wartet', yes: null, traits: Z.traits(W.sentences(W.plain(o.art.text))) }; f.meta = info[o.art.qid] || { imgs: [] }; fish.set(f.id, f); draw(f); return f; });
    say('Suche freie Bilder …'); { const c = await W.pictures(list.map(query)); list.forEach((f, i) => f.cands = [...c[i], drawn()]); }
    if (list.some(f => f.cands.length > 1)) { say('Lade den Freisteller (nur beim ersten Mal) …'); await P.loadModel(p => bar(0.05 + p * 0.1)); }
    for (let i = 0; i < list.length && !stopIt; i++) { const f = list[i]; bar(0.15 + 0.85 * i / list.length); say(`${f.name} (${i + 1} von ${list.length}): lade Bild …`); try { await pictureFor(f, t => say(`${f.name} (${i + 1} von ${list.length}): ${t}`)); } catch (e) { f.state = 'Kein passendes Bild gefunden'; console.warn(f.name, e.message); } draw(f); store(); }
    const own = list.filter(f => f.credit && f.credit.license === OWN).length; bar(1); say((stopIt ? 'Angehalten. ' : 'Fertig. ') + `${list.length} Fische geholt.` + (own ? ` ${own} davon selbst gezeichnet, weil es kein passendes freies Bild gibt.` : '') + (miss.length ? ` Nicht gefunden: ${miss.join(', ')}.` : ''));
  } catch (e) { say(e.message); }
  busy = false; $('go').disabled = false; $('stop').disabled = true;
}
async function pictureFor(f, tell) {
  const real = f.cands.filter(c => !c.own).length; let best = null;
  for (let i = 0; i < Math.min(4, real) && !stopIt; i++) { // bis zu vier Bilder prüfen, das beste nehmen
    tell(`prüfe Bild ${i + 1} …`); let r; try { r = await cut(f, f.cands[i]); } catch (e) { continue; }
    if (r.A.box && (!best || r.A.score > best.r.A.score)) best = { i, r }; if (r.A.score > 0.74) break;
  }
  if (!best || best.r.A.score < 0.3) { tell('kein passendes freies Bild, zeichne selbst …'); const i = real; best = { i, r: await cut(f, f.cands[i]) }; }
  f.pick = best.i; f.bent = !f.cands[best.i].own && best.r.A.crook > 0.05; f.flip = false; work.set(f.id, f.bent ? { ...P.upright(P.straighten(best.r.src, best.r.M)), orig: best.r.src } : best.r); f.state = ''; repix(f);
}
const drawn = () => ({ own: true, file: null, page: null, license: OWN, author: '' }); // immer die letzte Auswahl bei „Anderes Bild“
async function cut(f, c) { if (c.own) { const { src, M } = Z.drawFish(f, f.traits || {}, (known[f.latin] || {}).look), A = P.analyse(src, M); return { src, M, A: { ...A, ang: 0, headRight: true, why: '' } }; } const src = P.toCanvas(await loadImg(c.url)), M = P.makeMask(src, await P.segment(src)); return { src, M, A: P.analyse(src, M) }; }
async function again(f) { const r = await cut(f, f.cands[f.pick]); work.set(f.id, f.bent ? { ...P.upright(P.straighten(r.src, r.M)), orig: r.src } : r); }
function repix(f) {
  const w = work.get(f.id), sp = P.pixelate(w.src, w.M, w.A, { ...P.LEVELS[level], flip: f.flip }), c = f.cands[f.pick]; f.sprite = { w: sp.w, h: sp.h, png: P.spriteCanvas(sp).toDataURL('image/png') };
  const O = w.orig || w.src, t = document.createElement('canvas'), k = 148 / O.width; t.width = 148; t.height = Math.round(O.height * k); const g = t.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(O, 0, 0, t.width, t.height); f.thumb = t.toDataURL('image/jpeg', 0.8);
  f.credit = { file: c.file, page: c.page, license: c.license, author: c.author }; f.score = +w.A.score.toFixed(2); f.why = w.A.why;
}

/* ---------- Karten ---------- */
function draw(f) {
  let el = document.querySelector(`[data-id="${f.id}"]`); if (!el) { el = document.createElement('article'); el.dataset.id = f.id; $('grid').append(el); }
  el.className = 'f' + (f.yes === true ? ' yes' : f.yes === false ? ' no' : '');
  el.innerHTML = `<div class="pic">${f.sprite ? '<canvas class="s"></canvas>' : `<span class="w">${esc(f.state)}</span>`}${f.thumb ? `<img class="o" alt="Vorlage" src="${f.thumb}">` : ''}</div>
    <div class="b"><div><h3>${esc(f.name)}</h3><em>${esc(f.latin)}</em>${f.sprite && f.credit ? `<span class="lz">${f.credit.license === OWN ? 'Selbst gezeichnet' : `Freies Bild · ${esc(f.credit.license)}`}</span>` : ''}</div><p class="t">${esc(f.enc.text)}</p>${f.miss.length ? `<p class="miss">Im Artikel nicht gefunden: ${esc(f.miss.join(', '))}</p>` : ''}
    <details><summary>Steckbrief, Verhalten, Werte</summary><div class="d"></div></details>
    <div class="act"><button data-a="yes" class="${f.yes ? 'on' : ''}">Gefällt mir</button><button data-a="no">Weg</button><button data-a="next">Anderes Bild</button><button data-a="flip">Spiegeln</button><button data-a="bend" class="${f.bent ? 'on' : ''}">Geradebiegen</button></div></div>`;
  if (f.sprite) { const i = new Image(); i.onload = () => { const c = el.querySelector('canvas.s'); if (!c) return; c.width = i.width; c.height = i.height; const s = Math.max(1, Math.floor(Math.min(282 / i.width, 170 / i.height) * 2) / 2); c.style.width = i.width * s + 'px'; c.getContext('2d').drawImage(i, 0, 0); }; i.src = f.sprite.png; }
  el.querySelector('details').ontoggle = e => { if (e.target.open) detail(f, el.querySelector('.d')); }; count();
}
const PH = { dawn: 'Morgen', day: 'Tag', dusk: 'Abend', night: 'Nacht' }, WN = { ...FD.WATER_NAMES, sea: 'Meer' }, HN = { shallow: 'flach am Ufer', deep: 'tief am Grund', any: 'überall', current: 'Strömung' };
function detail(f, box) {
  const src = k => (f.facts.src[k] || []).slice(0, 1).map(s => `<small>${esc(s.length > 220 ? s.slice(0, 217) + ' …' : s)}</small>`).join(''), row = (n, v, k) => v ? `<dt>${n}</dt><dd>${esc(v)}${k ? src(k) : ''}</dd>` : '';
  const best = Object.entries(f.times).sort((a, b) => b[1] - a[1]).slice(0, 2).map(x => PH[x[0]]).join(', '), BN = Object.fromEntries(FD.BAITS.map(b => [b.id, b.name]));
  box.innerHTML = `<dl>${row('Familie', f.family)}${row('Größe', `${f.len[0]}–${f.len[1]} cm${f.maxCm ? `, höchstens ${f.maxCm} cm` : ''}`, 'Größe')}${row('Gewicht', f.recordKg && `bis ${String(f.recordKg).replace('.', ',')} kg`, 'Gewicht')}${row('Nahrung', f.enc.nahrung, 'Nahrung')}${row('Verhalten', `beißt am besten: ${best}`, 'Verhalten')}${row('Laichzeit', f.enc.laichzeit, 'Laichzeit')}${row('Lebensraum', f.enc.lebensraum, 'Lebensraum')}${row('Verbreitung', f.enc.verbreitung)}${row('Im Spiel', `${f.waters.map(w => WN[w]).join(', ')}, ${HN[f.habitat]}`)}${row('Köder', Object.entries(f.bait).sort((a, b) => b[1] - a[1]).map(([b]) => BN[b]).join(', '))}${row('Tipp', f.enc.tipp)}
    <dt>Quellen</dt><dd><a style="color:var(--acc)" href="${esc(f.source)}" target="_blank" rel="noopener">Wikipedia-Artikel</a>${!f.credit ? '' : f.credit.page ? `, <a style="color:var(--acc)" href="${esc(f.credit.page)}" target="_blank" rel="noopener">Bild</a> (${esc(f.credit.license)}${f.credit.author ? ', ' + esc(f.credit.author) : ''})` : ', Bild selbst gezeichnet'}</dd></dl>
    <div class="vals">${[['Kleinste Länge (cm)', 'len0', f.len[0]], ['Größte Länge (cm)', 'len1', f.len[1]], ['Kampfkraft', 'fight', f.fight], ['Häufigkeit', 'rare', f.rare], ['Erfahrung', 'xp', f.xp], ['Münzen pro kg', 'value', f.value]].map(([n, k, v]) => `<label>${n}<input type="number" step="any" data-v="${k}" value="${v}"></label>`).join('')}</div>`;
  box.querySelectorAll('[data-v]').forEach(i => i.onchange = () => { const v = +i.value, k = i.dataset.v; if (!(v > 0)) return; if (k === 'len0') f.len[0] = v; else if (k === 'len1') f.len[1] = v; else f[k] = v; store(); });
}
$('grid').onclick = async e => {
  const b = e.target.closest('[data-a]'); if (!b) return; const f = fish.get(b.closest('[data-id]').dataset.id), a = b.dataset.a;
  if (a === 'yes') f.yes = f.yes ? null : true; else if (a === 'no') f.yes = f.yes === false ? null : false;
  else if (busy) return say('Bitte warten, bis alle Fische fertig sind.');
  else { busy = true; try {
    if (!f.cands) { f.cands = [...(await W.pictures([query(f)]))[0], drawn()]; }
    if (a === 'flip') { f.flip = !f.flip; if (!work.has(f.id)) await again(f); repix(f); }
    else if (a === 'bend') { f.bent = !f.bent; say(`${f.name}: wird neu berechnet …`); await again(f); repix(f); say(''); }
    else for (let n = 0; n < f.cands.length; n++) { f.pick = (f.pick + 1) % f.cands.length; f.flip = false; f.bent = false; say(`${f.name}: prüfe Bild ${f.pick + 1} von ${f.cands.length} …`); try { const r = await cut(f, f.cands[f.pick]); if (!r.A.box) continue; work.set(f.id, r); repix(f); say(`${f.name}: ` + (f.cands[f.pick].own ? 'selbst gezeichnet' : `Bild ${f.pick + 1} von ${f.cands.length}`) + (f.why ? ` (${f.why})` : '')); break; } catch (x) { } }
  } catch (x) { say(x.message); } busy = false; }
  draw(f); store();
};

/* ---------- Merken und Speichern ---------- */
function store() { try { localStorage.setItem(STORE, JSON.stringify([...fish.values()])); } catch (e) { } count(); }
function count() { const y = [...fish.values()].filter(f => f.yes).length; $('cnt').textContent = fish.size ? `${y} von ${fish.size} ausgewählt` : ''; }
$('go').onclick = () => run([...new Set($('names').value.split(/\n|,/).map(s => s.trim()).filter(Boolean))].slice(0, 60));
$('stop').onclick = () => { stopIt = true; say('Halte nach diesem Fisch an …'); };
$('allyes').onclick = () => { for (const f of fish.values()) if (f.sprite && f.yes !== false) { f.yes = true; draw(f); } store(); };
$('clear').onclick = () => { if (fish.size && confirm('Alle Fische aus dieser Liste entfernen?')) { fish.clear(); work.clear(); $('grid').innerHTML = ''; store(); } };
$('save').onclick = () => {
  const L = [...fish.values()].filter(f => f.yes && f.sprite && freeName(f.credit?.license)); if (!L.length) return say('Markiere zuerst Fische mit „Gefällt mir“.');
  const data = L.map(({ facts, meta, cands, traits, thumb, state, yes, pick, flip, bent, why, ...f }) => f), a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ format: 'angelspiel-fischpaket', version: 1, look: level, fish: data })], { type: 'application/json' })); a.download = 'fischpaket.json'; a.click(); say(`${L.length} Fische gespeichert.`);
};
window.__ki = { fish, work, run, P, W };
if (Q.has('bild')) document.body.classList.add('bild');
if (Q.get('fische')) { const n = Q.get('fische').split(',').flatMap(k => { const l = listNames(k); return l.length ? l : [k]; }); $('names').value = n.join('\n'); run(n); }
else try { let old = 0; for (const f of JSON.parse(localStorage.getItem(STORE) || '[]')) { if (f.sprite && !freeName(f.credit?.license)) { old++; f.sprite = f.thumb = f.credit = null; f.cands = null; f.pick = 0; f.yes = null; f.state = 'Bild war nicht frei, „Anderes Bild“ sucht neu'; } fish.set(f.id, f); draw(f); } if (old) { store(); say(`${old} Bilder aus deiner alten Liste waren nicht frei nutzbar und sind entfernt. Mit „Fische holen“ suchst du neue.`); } } catch (e) { }
