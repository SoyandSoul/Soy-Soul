// Strecken-Editor: aus einem Foto vom Schreibtisch wird in vier Schritten eine Rennstrecke.
import * as THREE from '../lib/three.module.min.js';
import { normalize, PRESETS } from '../shared/car.js?v=0.15';
import { PROPS, normalizeProp, buildProp, bounds } from '../shared/props.js?v=0.15';
import { normiere, kantenArt, ersatzId, MASSE, BAND } from '../shared/karte.js?v=0.15';
import * as F from '../shared/foto.js?v=0.15';
import * as S from '../shared/strecke.js?v=0.15';
import { enden, ausduennen } from '../shared/tore.js?v=0.15';
import { makeRenderer, makeShoot } from './buehne.js?v=0.15';
import { setupDrive } from './fahren.js?v=0.15';
import { FotoFahrt, rechne } from './fotofahrt.js?v=0.15';
import { store, foto as holeFoto } from './speicher.js?v=0.15';
import { legeAb, hole, kennung } from './fotos.js?v=0.15';
import { setupKonto } from './konto.js?v=0.15';
import { bestzeit } from './bestzeit.js?v=0.15';
import { stufenVon, bereite } from './wertung.js?v=0.15';

const $ = id => document.getElementById(id), stage = $('stage'), pane = $('pane'), lage = $('lage'), lupe = $('lupe');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), klemme = (v, a, b) => Math.min(b, Math.max(a, v)), rund = (v, n = 1) => Math.round(v * n) / n;
const ARTEN = [['fest', 'Hindernis'], ['flach', 'Drüberfahren']];

let karte = normiere(store.get('strecke', {})), roh = null, bild = null, nurFertig = false, tab = 'foto', wahl = -1, pwahl = -1, werkzeug = 'zieh', pinsel = 46, past = [], future = [], mark = JSON.stringify(karte), welt = null, saat = 1;
function commit() { const now = JSON.stringify(karte); if (now === mark) return; past.push(mark); if (past.length > 60) past.shift(); future = []; mark = now; store.set('strecke', karte); btns(); }
function btns() { $('undo').disabled = !past.length; $('redo').disabled = !future.length; }
function jump(a, b) { if (!a.length) return; b.push(mark); mark = a.pop(); karte = normiere(JSON.parse(mark)); store.set('strecke', karte); wahl = pwahl = -1; btns(); $('name').value = karte.name; mische(); neu(); render(); }
let tt; const toast = t => { $('toast').textContent = wort(t); $('toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('on'), 3200); };
const busy = (t, p = 0) => { $('busy').hidden = !t; if (t) { $('busy').children[0].textContent = t; $('busy').children[1].style.setProperty('--p', p * 100 + '%'); } };

// ---------- Bild ----------
const { renderer, env } = makeRenderer(stage), fahrt = new FotoFahrt(env); fahrt.scene.background = new THREE.Color('#17534a');
const autoPlan = () => normalize(store.get('entwurf', PRESETS[0])); const setzeAuto = () => { fahrt.setCar(autoPlan()); fahrt.model.group.rotation.order = 'YXZ'; fahrt.model.group.visible = false; }; setzeAuto();
let sicht = { x: 0, y: 0, s: 1 }, need = true; const dirty = () => { need = true; };
const leinwand = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
// Weichzeichner ohne Filter, damit er überall läuft: stark verkleinern und stufenweise wieder vergrößern
function verwischt(q) { let c = q, w = q.width, h = q.height; while (w > 70) { w /= 2; h /= 2; const n = leinwand(w, h); n.getContext('2d').drawImage(c, 0, 0, n.width, n.height); c = n; } while (w < q.width) { w = Math.min(q.width, w * 2); h = Math.min(q.height, h * 2); const n = leinwand(w, h), g = n.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, n.width, n.height); c = n; } return c; }
const pfad = (g, p, f = 1) => { g.moveTo(p[0][0] * f, p[0][1] * f); for (const [u, v] of p.slice(1)) g.lineTo(u * f, v * f); g.closePath(); };
/** Bearbeitetes Foto: alles außerhalb der Tischfläche unscharf, dazu die Stellen vom Pinsel */
function mische() {
  if (!roh) return; const W = roh.width, H = roh.height; if (nurFertig || (!karte.umgebung && !karte.unscharf.length && !karte.dinge.some(d => d.matt))) bild = roh; else {
    bild = leinwand(W, H); const g = bild.getContext('2d'), w = verwischt(roh), f = 1 / 6, m = leinwand(W * f, H * f), mg = m.getContext('2d');
    if (karte.umgebung) { mg.beginPath(); pfad(mg, karte.flaeche, f); mg.fill(); mg.lineWidth = 5; mg.lineJoin = 'round'; mg.stroke(); for (const d of karte.dinge) { if (d.matt) continue; mg.beginPath(); pfad(mg, d.poly, f); mg.fill(); mg.lineWidth = 2; mg.stroke(); } } else mg.fillRect(0, 0, m.width, m.height);
    mg.globalCompositeOperation = 'destination-out'; for (const d of karte.dinge) if (d.matt) { mg.beginPath(); pfad(mg, d.poly, f); mg.fill(); } mg.lineCap = mg.lineJoin = 'round'; for (const s of karte.unscharf) { mg.lineWidth = s.r * 2 * f; mg.beginPath(); s.p.forEach(([u, v], i) => i ? mg.lineTo(u * f, v * f) : mg.moveTo(u * f, v * f)); if (s.p.length === 1) mg.lineTo(s.p[0][0] * f + .1, s.p[0][1] * f); mg.stroke(); }
    const sch = leinwand(W, H), sg = sch.getContext('2d'); sg.imageSmoothingQuality = 'high'; sg.drawImage(m, 0, 0, W, H); sg.globalCompositeOperation = 'source-in'; sg.drawImage(roh, 0, 0); g.drawImage(w, 0, 0, W, H); g.drawImage(sch, 0, 0);
  }
  fahrt.setFoto(bild); dirty();
}
let mt; const mischeBald = () => { clearTimeout(mt); mt = setTimeout(mische, 350); };

// Welt neu berechnen, höchstens einmal je Bild
let offen = false; function neu() { if (offen) return; offen = true; requestAnimationFrame(() => offen && bau()); }
function bau() {
  offen = false; if (run.active) return; if (!roh) return dirty(); const k = { ...karte, kanten: kantenArt(karte) }; welt = rechne(k); fahrt.setKarte(k, welt); fahrt.setSicht(fenster()); auto(); zeichne(); hinweise(); dirty();
}
function auto() { const m = fahrt.model.group; m.visible = !!welt && tab !== 'foto'; if (!welt) return; let p; if (welt.kurve && tab === 'strecke') p = fahrt.startPose(); else { const R = new S.Raster(welt.zu, welt.flaeche, 7); let b = 0; R.d.forEach((d, i) => { if (d > R.d[b]) b = i; }); p = [R.x0 + b % R.w * 7, R.z0 + Math.floor(b / R.w) * 7, .5]; } // größte freie Stelle
  m.position.set(p[0], 0, p[1]); m.rotation.set(0, p[2], 0); fahrt.sonne(p[0], p[1]); }

// Ausschnitt: x, y in Bildpunkten, s = Bildpunkte je Bildschirmpunkt
const fenster = () => ({ x: sicht.x, y: sicht.y, w: stage.clientWidth * sicht.s, h: stage.clientHeight * sicht.s });
function passend() { const { W, H } = karte.foto, w = stage.clientWidth, h = stage.clientHeight; sicht.s = Math.max(W / w, H / h) * 1.04; sicht.x = (W - w * sicht.s) / 2; sicht.y = (H - h * sicht.s) / 2; zeige(); }
function zeige() { fahrt.setSicht(fenster()); zeichne(); dirty(); }
function zoom(f, cx, cy) { const s = klemme(sicht.s * f, .12, Math.max(karte.foto.W / stage.clientWidth, karte.foto.H / stage.clientHeight) * 1.8); sicht.x += cx * (sicht.s - s); sicht.y += cy * (sicht.s - s); sicht.s = s; zeige(); }

// ---------- Zeichnung über dem Foto ----------
const P = p => p.map(q => `${q[0].toFixed(1)},${q[1].toFixed(1)}`).join(' ');
const zuBild = (x, z, y = 0) => F.toImage(welt.cal, x, y, z);
function zeichne() {
  if (!roh || run.active) { lage.innerHTML = ''; return; } const e = sicht.s, f = fenster(); lage.setAttribute('viewBox', `${f.x} ${f.y} ${f.w} ${f.h}`); lage.classList.toggle('kreuz', ['pinsel', 'umfahren', 'plus', 'minus', 'zeichnen', 'tippen'].includes(werkzeug) && tab !== 'tisch'); let h = '';
  const eng = stage.clientWidth < 560, bs = eng ? 34 : 62, griff = (p, d, c, r = 9) => `<circle class="g" ${d} cx="${p[0]}" cy="${p[1]}" r="${r * e * (eng ? .72 : 1)}" fill="${c}" stroke="#fff" stroke-width="2.5"/><circle class="g" ${d} cx="${p[0]}" cy="${p[1]}" r="${19 * e}" fill="transparent"/>`;
  if (tab === 'tisch') {
    if (welt) { const c = welt.cal, sch = 10 * welt.k, xs = welt.flaeche.map(p => p[0]), zs = welt.flaeche.map(p => p[1]), [a, b, q, r] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]; let d = ''; const li = (x1, z1, x2, z2) => { const u = F.toImage(c, x1, 0, z1), v = F.toImage(c, x2, 0, z2); d += `M${u[0].toFixed(1)} ${u[1].toFixed(1)}L${v[0].toFixed(1)} ${v[1].toFixed(1)}`; }; if ((b - a) / sch < 120 && (r - q) / sch < 120) { for (let x = Math.ceil(a / sch) * sch; x <= b; x += sch) li(x, q, x, r); for (let z = Math.ceil(q / sch) * sch; z <= r; z += sch) li(a, z, b, z); } h += `<clipPath id="cl"><polygon points="${P(karte.flaeche)}"/></clipPath><path d="${d}" clip-path="url(#cl)" fill="none" stroke="#2f7be0" stroke-opacity=".5" stroke-width="1.2"/>`; }
    const art = kantenArt(karte), n = karte.flaeche.length; h += `<polygon points="${P(karte.flaeche)}" fill="#ff6a3d" fill-opacity=".07"/>`;
    h += `<polygon points="${P(karte.quad)}" fill="#2f7be0" fill-opacity=".22" stroke="${welt ? '#2f7be0' : '#ff3b30'}" stroke-width="3" class="g" data-quad/>`;
    karte.flaeche.forEach((a, i) => { const b = karte.flaeche[(i + 1) % n], w = art[i] === 'wand', mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; h += `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${w ? '#fff' : '#ff6a3d'}" stroke-width="3.5" ${w ? '' : 'stroke-dasharray="11 8"'}/>`;
      const bx = klemme(mx, f.x + bs * e, f.x + f.w - bs * e), by = klemme(my, f.y + 24 * e, f.y + f.h - 24 * e); h += `<g class="k" data-kante="${i}"><rect x="${bx - bs * e}" y="${by - 15 * e}" width="${2 * bs * e}" height="${30 * e}" rx="${15 * e}" fill="${w ? '#fff' : '#ff6a3d'}"/><text x="${bx}" y="${by + 5 * e}" text-anchor="middle" style="font-size:${13.5 * e}px" fill="#1d1d1f">${w ? 'Wand' : eng ? 'Kante' : 'Auto fällt'}</text></g>`; h += griff([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], `data-neu="${i}"`, 'rgba(255,255,255,.45)', 5); });
    karte.flaeche.forEach((p, i) => { h += griff(p, `data-fl="${i}"`, '#ff6a3d'); }); karte.quad.forEach((p, i) => { h += griff(p, `data-q="${i}"`, '#2f7be0'); });
  } else if (tab === 'foto') { h += karte.umgebung ? `<polygon points="${P(karte.flaeche)}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.5" stroke-dasharray="6 6"/>` : ''; }
  else {
    if (tab === 'dinge') karte.dinge.forEach((d, i) => { const s = i === wahl, c = d.art === 'flach' ? '#2f7be0' : '#ff6a3d', w = welt?.dinge[i]; if (s && w?.fuss) { h += `<polygon points="${P(w.fuss.map(p => zuBild(...p)))}" fill="${c}" fill-opacity=".45" stroke="#fff" stroke-width="2" stroke-dasharray="5 4"/>`; if (d.art !== 'flach') h += `<polygon points="${P(w.fuss.map(p => zuBild(p[0], p[1], w.h)))}" fill="none" stroke="#fff" stroke-width="1.6" stroke-dasharray="3 5"/>`; } h += `<polygon class="k" data-ding="${i}" points="${P(d.poly)}" fill="${c}" fill-opacity="${s ? .16 : .26}" stroke="${c}" stroke-width="${s ? 3.5 : 2}"/>`; });
    if (tab === 'strecke' && welt) {
      if (karte.frei) h += torBild(griff); else if (welt.kurve) { h += `<path d="M${welt.kurve.p.filter((_, i) => i % 3 === 0).map(p => { const q = zuBild(p.x, p.z); return q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join('L')}${karte.rund ? 'Z' : ''}" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="2" stroke-dasharray="2 7" stroke-linecap="round"/><path class="k" data-linie d="M${karte.linie.map(p => p.join(' ')).join('L')}" fill="none" stroke="transparent"/>`;
        for (const g of welt.engen) { const s = welt.kurve.p.slice(g.von, g.bis + 1).map(p => zuBild(p.x, p.z)); if (s.length > 1) h += `<polyline points="${P(s)}" fill="none" stroke="${g.art === 'zu' ? '#ff3b30' : '#ffc400'}" stroke-width="9" stroke-opacity=".75" stroke-linecap="round"/>`; } }
      if (werkzeug !== 'zeichnen') { if (!karte.frei) karte.linie.forEach((p, i) => { h += griff(p, `data-p="${i}"`, i === 0 ? '#22262b' : '#ff6a3d', i === 0 ? 9 : 7); }); karte.props.forEach((p, i) => { const q = F.toPlane(welt.cal, p.u, p.v); if (!q) return; const s = i === pwahl, sp = zuBild(q[0] + Math.cos(p.yaw) * 9, q[1] - Math.sin(p.yaw) * 9); if (s) h += `<line x1="${p.u}" y1="${p.v}" x2="${sp[0]}" y2="${sp[1]}" stroke="#fff" stroke-width="3"/>` + griff(sp, `data-dreh="${i}"`, '#1a9c8c', 8); h += griff([p.u, p.v], `data-prop="${i}"`, s ? '#1a9c8c' : '#fff', 9); }); }
    }
  }
  if (strich) h += `<polyline points="${P(strich)}" fill="none" stroke="${werkzeug === 'minus' ? '#ff3b30' : '#fff'}" stroke-opacity=".8" stroke-width="${['pinsel', 'plus', 'minus'].includes(werkzeug) ? pinsel * 2 / e : 3}" stroke-linecap="round" stroke-linejoin="round"/>`;
  lage.innerHTML = h;
}

// Tore einer freien Strecke: Band über den Tisch, in der Mitte die Nummer
function torBild(griff) {
  const T = welt.frei?.tore, e = sicht.s, n = karte.linie.length; let h = ''; if (T) h += `<path d="M${T.map(t => zuBild(t.x, t.z).map(v => v.toFixed(1)).join(' ')).join('L')}${karte.rund ? 'Z' : ''}" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2" stroke-dasharray="2 8" stroke-linecap="round"/>`;
  karte.linie.forEach((p, i) => { const haupt = i === 0 || (!karte.rund && i === n - 1 && n > 1), s = i === twahl, c = haupt ? '#22262b' : karte.band, t = T?.[i]; if (t) { const [a, b] = enden(t).map(q => zuBild(...q)); h += `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="#fff" stroke-width="${s ? 9 : 7}" stroke-linecap="round"/><line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${c}" stroke-width="${s ? 5.5 : 4}" stroke-linecap="round"/>`; }
    h += griff(p, `data-p="${i}"`, c, s ? 15 : 13) + `<text x="${p[0]}" y="${p[1] + 5 * e}" text-anchor="middle" pointer-events="none" style="font-size:${14 * e}px" fill="#fff">${i === 0 ? 'S' : haupt ? 'Z' : i}</text>`; }); return h;
}
let twahl = -1;

// ---------- Maus und Finger ----------
let strich = null, zug = null, leer = false, doppelt = ['', 0]; const finger = new Map(); const ort = e => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, zuFoto = ([x, y]) => [sicht.x + x * sicht.s, sicht.y + y * sicht.s];
function lupeAn(p) { if (!p || !bild) { lupe.hidden = true; return; } const g = lupe.getContext('2d'), r = 75 / 3; lupe.hidden = false; g.fillStyle = '#17534a'; g.fillRect(0, 0, 150, 150); g.imageSmoothingEnabled = true; const q = sicht.s * r; g.drawImage(nurFertig ? bild : roh, p[0] - q, p[1] - q, q * 2, q * 2, 0, 0, 150, 150); g.strokeStyle = '#ff6a3d'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(75, 50); g.lineTo(75, 100); g.moveTo(50, 75); g.lineTo(100, 75); g.stroke(); const [x] = ort({ clientX: letzte[0], clientY: letzte[1] }); lupe.style.left = x < 220 ? 'auto' : '14px'; lupe.style.right = x < 220 ? '14px' : 'auto'; }
let letzte = [0, 0];
lage.addEventListener('pointerdown', e => {
  if (!roh) return; letzte = [e.clientX, e.clientY]; finger.set(e.pointerId, ort(e)); lage.setPointerCapture(e.pointerId); if (finger.size === 2) { strich = zug = null; lupeAn(null); return zeichne(); } if (finger.size > 2) return;
  const d = e.target.closest('[data-fl],[data-q],[data-quad],[data-neu],[data-kante],[data-p],[data-prop],[data-dreh],[data-ding],[data-linie]')?.dataset || {}, p = zuFoto(ort(e)); if (e.button || leer) { zug = { art: 'schieb', von: ort(e), s: { ...sicht } }; return; }
  if (tab === 'tisch') { if (d.kante) { const i = +d.kante; karte.kanten[i] = kantenArt(karte)[i] === 'wand' ? 'tief' : 'wand'; neu(); commit(); return; } if (d.neu) { const i = +d.neu + 1; karte.flaeche.splice(i, 0, p); karte.kanten.splice(i, 0, karte.kanten[+d.neu]); zug = { art: 'fl', i }; } else if (d.fl) zug = { art: 'fl', i: +d.fl }; else if (d.q) zug = { art: 'q', i: +d.q }; else if ('quad' in d) zug = { art: 'quad', von: p, alt: karte.quad.map(q => q.slice()) }; }
  if (tab === 'strecke' && werkzeug !== 'zeichnen') { if (d.p) { zug = { art: 'p', i: +d.p }; if (karte.frei && twahl !== +d.p) { twahl = +d.p; pwahl = -1; render(true); } } else if (d.dreh) zug = { art: 'dreh', i: +d.dreh }; else if (d.prop) { zug = { art: 'prop', i: +d.prop }; if (pwahl !== +d.prop) { pwahl = +d.prop; render(); } } }
  const malt = (tab === 'foto' && werkzeug === 'pinsel') || (tab === 'dinge' && ['umfahren', 'plus', 'minus'].includes(werkzeug)) || (tab === 'strecke' && werkzeug === 'zeichnen'); if (malt) { if (['plus', 'minus'].includes(werkzeug) && !karte.dinge[wahl]) return toast('Wähle zuerst einen Gegenstand aus.'); strich = [p]; zug = { art: 'strich' }; }
  zug ??= { art: 'schieb', von: ort(e), s: { ...sicht }, d, p }; if (['fl', 'q', 'p'].includes(zug.art)) lupeAn(p); zeichne();
});
lage.addEventListener('pointermove', e => {
  if (!finger.has(e.pointerId)) return; const q = ort(e), alt = finger.get(e.pointerId); letzte = [e.clientX, e.clientY];
  if (finger.size === 2) { const o = [...finger.entries()].find(([i]) => i !== e.pointerId)[1], a = Math.hypot(alt[0] - o[0], alt[1] - o[1]), b = Math.hypot(q[0] - o[0], q[1] - o[1]); finger.set(e.pointerId, q); sicht.x -= (q[0] - alt[0]) / 2 * sicht.s; sicht.y -= (q[1] - alt[1]) / 2 * sicht.s; if (a > 10) zoom(klemme(a / b, .8, 1.25), (q[0] + o[0]) / 2, (q[1] + o[1]) / 2); return; }
  finger.set(e.pointerId, q); if (!zug) return; const p = zuFoto(q);
  if (zug.art === 'schieb') { sicht.x = zug.s.x - (q[0] - zug.von[0]) * sicht.s; sicht.y = zug.s.y - (q[1] - zug.von[1]) * sicht.s; if (Math.hypot(q[0] - zug.von[0], q[1] - zug.von[1]) > 6) zug.weit = true; return zug.weit && zeige(); }
  if (zug.art === 'strich') { const l = strich.at(-1); if (Math.hypot(p[0] - l[0], p[1] - l[1]) > 3 * sicht.s) strich.push(p); return zeichne(); }
  zug.weit = true; const im = [klemme(p[0], 0, karte.foto.W), klemme(p[1], 0, karte.foto.H)];
  if (zug.art === 'fl') karte.flaeche[zug.i] = im; if (zug.art === 'q') karte.quad[zug.i] = p; if (zug.art === 'quad') karte.quad = zug.alt.map(a => [a[0] + p[0] - zug.von[0], a[1] + p[1] - zug.von[1]]); if (zug.art === 'p') karte.linie[zug.i] = im;
  if (zug.art === 'prop') Object.assign(karte.props[zug.i], { u: p[0], v: p[1] }); if (zug.art === 'dreh' && welt) { const o = karte.props[zug.i], a = F.toPlane(welt.cal, o.u, o.v), b = F.toPlane(welt.cal, ...p); if (a && b) { const w = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); o.yaw = e.shiftKey ? w : Math.round(w / (Math.PI / 24)) * Math.PI / 24; } }
  if (['fl', 'q', 'p'].includes(zug.art)) lupeAn(p); neu(); zeichne();
});
const los = async e => {
  if (!finger.delete(e.pointerId)) return; const z = zug, s = strich; zug = null; strich = null; lupeAn(null); if (e.type === 'pointercancel' || !z) return zeichne(); const p = zuFoto(ort(e));
  if (z.art === 'strich') { if (tab === 'foto') { karte.unscharf.push({ r: pinsel, p: duenn(s, 6) }); mische(); } else if (tab === 'dinge') malen(s); else strichFertig(s); return fertig(); }
  if (z.art === 'schieb') { if (z.weit || !z.d) return; if (tab === 'dinge') { const i = trifft(p); if (i >= 0 && (werkzeug !== 'tippen' || i !== wahl)) { wahl = i; render(); return zeichne(); } if (werkzeug === 'tippen') return tippe(p); wahl = -1; render(); return zeichne(); } if (tab === 'strecke') { if (pwahl >= 0) { pwahl = -1; render(); } else if (karte.frei) setzeTor(p); else einfuegen(p); return zeichne(); } return; }
  // zweimal auf denselben Punkt: weg damit (eigene Erkennung, damit es mit Maus und Finger gleich geht)
  const wer = z.art + z.i, jetzt = performance.now(); if (!z.weit && ['fl', 'p'].includes(z.art)) { if (doppelt[0] === wer && jetzt - doppelt[1] < 420) { doppelt = ['', 0]; if (z.art === 'p') { karte.linie.splice(z.i, 1); karte.tore?.splice(z.i, 1); twahl = -1; } else if (karte.flaeche.length > 3) { karte.flaeche.splice(z.i, 1); karte.kanten.splice(z.i, 1); mische(); } return fertig(); } doppelt = [wer, jetzt]; }
  if (z.art === 'fl') mische(); if (z.weit || z.art === 'fl') fertig(); else zeichne();
};
lage.addEventListener('pointerup', los); lage.addEventListener('pointercancel', los); lage.addEventListener('contextmenu', e => e.preventDefault());
stage.addEventListener('wheel', e => { if (run.active || !roh) return; e.preventDefault(); zoom(Math.exp(klemme(e.deltaY, -120, 120) * .0022), ...ort(e)); }, { passive: false });
addEventListener('keyup', e => { if (e.code === 'Space') leer = false; });
function fertig() { karte = normiere(karte); neu(); commit(); render(true); }
const duenn = (p, d) => p.filter((q, i) => !i || i === p.length - 1 || i % Math.max(1, Math.ceil(p.length / 380)) === 0);
const trifft = p => { let b = -1, a = 1e12; karte.dinge.forEach((d, i) => { if (!S.inPoly(d.poly, ...p)) return; const f = Math.abs(F.flaeche(d.poly)); if (f < a) { a = f; b = i; } }); return b; };

// ---------- Gegenstände ----------
let KI = null; const ki = async () => { if (KI) return KI; busy('Erkennung wird geladen', .02); const m = await import('../shared/erkennung.js?v=0.15'); await m.lade(p => busy('Erkennung wird geladen', p)); return KI = m; };
const nimm = d => ({ poly: d.poly, hoehe: d.hoehe, art: d.art === 'flach' ? 'flach' : 'fest', glas: !!d.glas, name: d.name || 'Gegenstand', ...(d.bildschirm ? { matt: true } : {}) });
let sucht = false;
async function erkenne() {
  if (sucht) return; if (!welt) return toast('Lege zuerst im Schritt „Tisch“ Fläche und Maß fest.'); sucht = true;
  try { const m = await ki(); busy('Gegenstände werden gesucht', 0); const l = (await m.findeAlles(roh, { cal: welt.cal, flaeche: karte.flaeche, onProgress: p => busy('Gegenstände werden gesucht', p) })).filter(d => d.name !== 'Kabel'); /* über Kabel fährt man einfach drüber */ const eigene = karte.dinge.filter(d => d.eigen), mitte = q => [q.reduce((a, p) => a + p[0], 0) / q.length, q.reduce((a, p) => a + p[1], 0) / q.length], neue = l.filter(d => !eigene.some(o => S.inPoly(o.poly, ...mitte(d.poly)) || S.inPoly(d.poly, ...mitte(o.poly)))); karte.dinge = [...eigene, ...neue.map(d => nimm({ ...d, hoehe: d.hoehe / welt.k }))]; wahl = -1; werkzeug = 'tippen'; mische(); fertig(); toast(l.length ? `${l.length === 1 ? '1 Gegenstand' : l.length + ' Gegenstände'} gefunden. Prüf kurz, ob alles stimmt.` : 'Nichts gefunden. Tippe die Gegenstände im Foto an.'); }
  catch (e) { console.error(e); toast('Die Erkennung hat nicht geklappt. Du kannst Gegenstände selbst umfahren.'); } finally { sucht = false; busy(''); }
}
async function tippe(p) {
  if (sucht) return; if (!welt) return toast('Lege zuerst im Schritt „Tisch“ Fläche und Maß fest.'); sucht = true;
  try { const m = await ki(); busy('Umriss wird gesucht', .5); await new Promise(r => setTimeout(r, 30)); const d = await m.findeHier(roh, ...p, { cal: welt.cal, flaeche: karte.flaeche }); if (d) { karte.dinge.push({ ...nimm({ ...d, hoehe: d.hoehe / welt.k }), eigen: true }); wahl = karte.dinge.length - 1; mische(); fertig(); } else toast('Hier ist nichts zu erkennen. Nimm „Umfahren“ und zeichne den Umriss selbst.'); }
  catch (e) { console.error(e); toast('Das hat nicht geklappt. Umfahre den Gegenstand selbst.'); } finally { sucht = false; busy(''); }
}
function malen(s) {
  if (werkzeug === 'umfahren') { if (s.length < 6) return; const poly = F.vereinfache(F.glaette(s), 1.5); let h = 5; try { h = F.hoeheVon(welt.cal, poly, '') / welt.k; } catch { /* Standardhöhe */ } karte.dinge.push({ poly, hoehe: h, art: 'fest', glas: false, name: 'Gegenstand', eigen: true }); wahl = karte.dinge.length - 1; }
  else { const d = karte.dinge[wahl], n = F.mitPinsel(d.poly, s, pinsel, werkzeug === 'plus'); if (n?.length > 2) { d.poly = n; d.eigen = true; } } mischeBald();
}

// ---------- Strecke ----------
function strichFertig(s) {
  if (!welt || s.length < 8) return; let q = s.map(p => F.toPlane(welt.cal, ...p)).filter(Boolean); const L = q.reduce((a, p, i) => a + (i ? Math.hypot(p[0] - q[i - 1][0], p[1] - q[i - 1][1]) : 0), 0); if (L < 40) return toast('Die Linie ist zu kurz. Zieh sie in einem Zug über den Tisch.');
  q = S.ausStrich(q, karte.rund); const R = new S.Raster(welt.zu, welt.flaeche); q = S.entspanne(q, karte.rund, R, karte.weite, 26); setLinie(q); werkzeug = 'zieh';
}
// Tippen setzt Tore: erst Start, dann Ziel, danach Checkpoints dazwischen
function setzeTor(p) {
  if (!welt) return toast('Lege zuerst im Schritt „Tisch“ Fläche und Maß fest.'); if (twahl >= 0) { twahl = -1; render(true); return; } if (!S.inPoly(karte.flaeche, ...p)) return toast('Das Tor muss auf dem Tisch liegen.'); if (karte.linie.length >= 20) return toast('Mehr als 20 Tore gehen nicht.');
  const n = karte.linie.length, i = karte.rund || n < 2 ? n : n - 1; karte.linie.splice(i, 0, p); (karte.tore ??= []).splice(i, 0, [0, 22]); if (n === 1) toast('Start und Ziel stehen. Weitere Tipps setzen Checkpoints dazwischen.'); fertig();
}
function stelleFrei(an) {
  if (!!karte.frei === an) return; twahl = -1; werkzeug = 'zieh'; if (an) { const w = welt?.kurve; karte.linie = w ? ausduennen(w.p.map(q => [q.x, q.z]), karte.rund, Math.max(40, w.laenge / 8)).map(q => zuBild(...q)) : []; karte.tore = karte.linie.map(() => [0, 22]); karte.frei = true; if (karte.linie.length < 3) karte.rund = false; } else { delete karte.frei; delete karte.tore; if (karte.linie.length < 3) karte.linie = []; } fertig();
}
const setLinie = q => { karte.linie = q.map(p => zuBild(...p)); };
function vorschlagen() { if (!welt) return toast('Lege zuerst im Schritt „Tisch“ Fläche und Maß fest.'); busy('Strecke wird gesucht', .4); setTimeout(() => { let v = null; for (let i = 0; i < 3 && !v; i++) v = S.vorschlag({ hindernisse: welt.zu, flaeche: welt.flaeche, rund: karte.rund, weite: karte.weite, saat: saat++, versuche: 340 }); busy(''); if (!v) return toast('Zwischen den Gegenständen ist zu wenig Platz. Mach das Auto kleiner oder räum etwas weg.'); if (karte.frei) { const K = S.kurve(v.punkte, karte.rund); setLinie(ausduennen(K.p.map(q => [q.x, q.z]), karte.rund, Math.max(40, K.laenge / 6))); karte.tore = karte.linie.map(() => [0, 22]); twahl = -1; } else setLinie(v.punkte); werkzeug = 'zieh'; fertig(); }, 40); }
function einfuegen(p) { if (!welt?.kurve || werkzeug !== 'zieh') return; let b = 1e9, bi = -1; const n = karte.linie.length, K = welt.kurve.p, q = F.toPlane(welt.cal, ...p); if (!q) return; let s = 0; K.forEach((k, i) => { const d = Math.hypot(k.x - q[0], k.z - q[1]); if (d < b) { b = d; s = i; } }); if (b > 5) return; const L = karte.linie.map(l => F.toPlane(welt.cal, ...l)).map(l => { let m = 1e9, j = 0; K.forEach((k, i) => { const d = Math.hypot(k.x - l[0], k.z - l[1]); if (d < m) { m = d; j = i; } }); return j; }); bi = L.findIndex((j, i) => i > 0 && j > s); if (bi < 0) bi = karte.rund ? n : n - 1; karte.linie.splice(bi, 0, p); fertig(); }
function hinweise() { const w = pane.querySelector('.eng'); if (!w) return; if (karte.frei) { const zu = welt?.engen || []; w.innerHTML = zu.length ? '<p class="warn">Ein Tor steht in einem Gegenstand oder neben dem Tisch. Zieh es heraus.</p>' : welt?.frei ? `<p class="note">Luftlinie ${Math.round(welt.frei.laenge / welt.k)} cm${karte.rund ? ' je Runde' : ''}</p>` : ''; return; } const l = !welt?.kurve ? [] : welt.engen.filter(g => g.art === 'zu').map(g => [g, 'Hier kommt kein Auto durch. Verschieb die Punkte.']).concat(welt.engen.filter(g => g.art === 'eng' && g.bis - g.von > 3).slice(0, 3).map(g => [g, 'Hier wird es eng.'])).concat(welt.engen.filter(g => g.art === 'knick').slice(0, 2).map(g => [g, 'Diese Kurve ist sehr scharf.'])).slice(0, 5); w.innerHTML = l.map(([g, t]) => `<button data-hin="${(g.von + g.bis) >> 1}">${t}</button>`).join('') + (welt?.kurve ? `<p class="note">Länge ${Math.round(welt.kurve.laenge / welt.k)} cm auf deinem Tisch${karte.rund ? ' je Runde' : ''}</p>` : ''); }

// ---------- Bedienfeld ----------
const TIPP = matchMedia('(pointer: coarse)').matches, wort = t => TIPP ? t.replaceAll(', Doppelklick', ', zweimal tippen').replaceAll('Doppelklick entfernt', 'Zweimal tippen entfernt').replaceAll('Klick auf ein Schild', 'Ein Tipp auf ein Schild').replaceAll('Klick auf die Linie', 'Ein Tipp auf die Linie').replaceAll('Klick', 'Tipp').replaceAll('mit gedrückter Maustaste', 'mit dem Finger') : t;
const seg = (l, v, a) => `<div class="seg">${l.map(([k, n]) => `<button data-${a}="${k}" aria-pressed="${k === v}">${n}</button>`).join('')}</div>`, sl = (id, n, v, a, b, st, t) => `<label class="sl"><b>${n}</b><input type="range" data-s="${id}" min="${a}" max="${b}" step="${st}" value="${v}"><output>${t}</output></label>`;
const fill = i => i.style.setProperty('--f', (i.value - i.min) / (i.max - i.min) * 100 + '%'), cm = v => String(rund(v, 10)).replace('.', ',') + ' cm';
const WERT = { pinsel: v => rund(v) + '', autocm: cm, hoehe: cm, weite: v => cm(v / (welt?.k || 1.4)), tdreh: v => v + '°', tbreit: v => cm(v / (welt?.k || 1.4)), runden: v => v + '', licht: v => rund(v) + '°', yaw: v => rund(v) + '°' };
const TOOLS = { foto: [['zieh', 'Verschieben'], ['pinsel', 'Unkenntlich machen']], dinge: [['tippen', 'Antippen'], ['umfahren', 'Umfahren'], ['plus', 'Mehr'], ['minus', 'Weniger']], strecke: [['zieh', 'Punkte ziehen'], ['zeichnen', 'Selbst zeichnen']] };
const eigene = () => { const l = store.get('regal', []); return [...(Array.isArray(l) ? l : []).map(normalizeProp), ...PROPS]; };
function render(leise) {
  document.querySelectorAll('.tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === tab)); if (TOOLS[tab] && !TOOLS[tab].some(t => t[0] === werkzeug)) werkzeug = TOOLS[tab][0][0]; const y = pane.scrollTop; let h = '';
  if (!roh) h = `<div class="adj"><p class="txt2"><b>So gelingt das Foto</b><br>Fotografiere schräg von oben und halte das Handy quer. Der vordere Tischrand sollte ganz im Bild sein. Leg etwas Flaches, Rechteckiges dazu, zum Beispiel ein A4-Blatt. Daran erkennt die Werkstatt Größe und Blickwinkel.</p><p class="txt2">Gläser, Tassen und die Tastatur dürfen stehen bleiben, die werden zu Hindernissen.</p></div>`;
  else if (tab === 'foto') h = `<div class="adj t"><label class="check"><input type="checkbox" data-c="umgebung" ${karte.umgebung ? 'checked' : ''} ${nurFertig ? 'disabled' : ''}>Alles neben dem Tisch unscharf machen</label><p class="txt2">${nurFertig ? 'Dieses Foto ist schon bearbeitet, das Original liegt auf dem Gerät, mit dem du es aufgenommen hast.' : 'So sind Bildschirme und Zettel hinter dem Tisch nicht mehr lesbar. Für Privates auf dem Tisch nimm den Pinsel. Online gespeichert wird nur die unscharfe Fassung.'}</p>${nurFertig ? '' : seg(TOOLS.foto, werkzeug, 'w') + (werkzeug === 'pinsel' ? sl('pinsel', 'Pinsel', pinsel, 10, 200, 1, pinsel) : '')}<div class="bar">${TIPP ? '<button class="chip" data-a="kamera">Neu fotografieren</button><button class="chip" data-a="datei">Aus der Galerie</button>' : '<button class="chip" data-a="datei">Anderes Foto</button>'}${karte.unscharf.length ? '<button class="link" data-a="klar">Pinselstriche entfernen</button>' : ''}</div></div>`;
  else if (tab === 'tisch') h = `<div class="adj t"><p class="txt2"><b>1. Fläche.</b> Zieh die orangen Punkte an die Ränder der freien Tischfläche. Doppelklick entfernt einen Punkt, die blassen Punkte fügen einen hinzu. Klick auf ein Schild wechselt zwischen Wand und Tischkante.</p><p class="txt2"><b>2. Maß.</b> Leg das blaue Viereck genau auf etwas Rechteckiges, das flach auf dem Tisch liegt.</p></div><div class="row" style="margin-top:10px">${MASSE.map(([k, n]) => `<button class="chip" data-mass="${k}" aria-pressed="${k === karte.mass.art}">${n}</button>`).join('')}</div><div class="adj"><div class="mass"><label>Breite in cm<input type="number" data-m="b" value="${karte.mass.b}" min="2" max="600" step="0.1"></label><label>Tiefe in cm<input type="number" data-m="t" value="${karte.mass.t}" min="2" max="600" step="0.1"></label></div>${sl('autocm', 'Autogröße', karte.autocm, 2.5, 10, .1, cm(karte.autocm))}<p class="note">Kleinere Autos haben mehr Platz und längere Strecken. Das blaue Gitter hat 10 cm große Felder.</p><p class="warn" id="qw" ${welt ? 'hidden' : ''} style="margin:0">Das blaue Viereck passt so nicht. Setz die vier Ecken der Reihe nach auf die Ecken des Gegenstands.</p></div>`;
  else if (tab === 'dinge') {
    const d = karte.dinge[wahl]; h = `<div class="adj t"><div class="bar"><button class="big2" data-a="erkenne">${karte.dinge.length ? 'Neu erkennen' : 'Automatisch erkennen'}</button></div>${seg(TOOLS.dinge, werkzeug, 'w')}<p class="note">${{ tippen: 'Klick im Foto auf einen Gegenstand, dann wird sein Umriss gesucht.', umfahren: 'Fahr mit gedrückter Maustaste einmal um den Gegenstand herum.', plus: 'Mal über Stellen, die noch zum gewählten Gegenstand gehören.', minus: 'Mal über Stellen, die nicht dazugehören.' }[werkzeug]}</p>${['plus', 'minus'].includes(werkzeug) ? sl('pinsel', 'Pinsel', pinsel, 6, 120, 1, pinsel) : ''}</div>`;
    if (karte.dinge.length) h += `<div class="row" style="margin-top:10px">${karte.dinge.map((q, i) => `<button class="chip" data-ding="${i}" aria-pressed="${i === wahl}">${esc(q.name)}</button>`).join('')}</div>`;
    if (d) h += `<div class="adj">${seg(ARTEN, d.art, 'art')}${sl('hoehe', 'Höhe', d.hoehe, .5, 40, .1, cm(d.hoehe))}<p class="note">Die volle Fläche zeigt, wo der Gegenstand auf dem Tisch steht. Passt sie nicht, ändere die Höhe.</p><label class="check"><input type="checkbox" data-c="glas" ${d.glas ? 'checked' : ''}>Durchsichtig, Autos schimmern durch</label>${nurFertig ? '' : `<label class="check"><input type="checkbox" data-c="matt" ${d.matt ? 'checked' : ''}>Im Foto unkenntlich machen</label>`}<div class="bar"><button class="link" data-a="dingweg">Löschen</button></div></div>`;
  } else {
    const p = karte.props[pwahl], t = karte.frei && karte.tore?.[twahl]; h = karte.frei ? `<div class="adj t">${seg([['0', 'Strecke mit Linien'], ['1', 'Frei mit Toren']], '1', 'frei')}${seg([['0', 'Start bis Ziel'], ['1', 'Rundkurs']], karte.rund ? '1' : '0', 'rund')}<p class="note">${karte.linie.length < 1 ? 'Tipp auf den Tisch, dort ist der Start.' : karte.linie.length < 2 ? 'Tipp noch einmal, dort ist das Ziel.' : 'Klick auf den Tisch setzt einen Checkpoint. Tore kannst du ziehen, Doppelklick entfernt eins. Wie man dazwischen fährt, ist jedem selbst überlassen.'}</p>${t ? `${sl('tdreh', 'Tor drehen', t[0], -180, 180, 5, t[0] + '°')}${sl('tbreit', 'Torbreite', t[1], 10, 60, 1, WERT.weite(t[1]))}<div class="bar"><button class="link" data-a="torweg">Tor löschen</button></div>` : ''}${karte.rund ? sl('runden', 'Runden', karte.runden, 1, 9, 1, karte.runden) : ''}<div class="bar"><button class="chip" data-a="vorschlag">Tore vorschlagen</button>${karte.linie.length > 1 ? '<button class="chip" data-a="um">Umdrehen</button>' : ''}${karte.linie.length ? '<button class="link" data-a="torleer">Alle entfernen</button>' : ''}</div><div class="eng"></div></div>` : `<div class="adj t">${seg([['0', 'Strecke mit Linien'], ['1', 'Frei mit Toren']], '0', 'frei')}${seg([['1', 'Rundkurs'], ['0', 'Start bis Ziel']], karte.rund ? '1' : '0', 'rund')}<div class="bar" style="flex-wrap:wrap"><button class="big2" data-a="vorschlag">${karte.linie.length ? 'Andere Strecke vorschlagen' : 'Strecke vorschlagen'}</button>${karte.linie.length ? '<button class="chip" data-a="um">Umdrehen</button>' : ''}</div>${seg(TOOLS.strecke, werkzeug, 'w')}<p class="note">${werkzeug === 'zeichnen' ? 'Zieh die Strecke in einem Zug über den Tisch.' : karte.linie.length ? 'Zieh an den Punkten. Klick auf die Linie fügt einen hinzu, Doppelklick entfernt ihn. Am schwarzen Punkt ist der Start.' : ''}</p>${sl('weite', 'Breite', karte.weite, 9, 32, .5, WERT.weite(karte.weite))}${karte.rund ? sl('runden', 'Runden', karte.runden, 1, 9, 1, karte.runden) : ''}<div class="eng"></div></div>`;
    h += `<p class="lab">Farbe der Streckenlinien</p><div class="row colors">${BAND.map(c => `<button class="sw" style="--k:${c}" data-band="${c}" aria-label="Farbe ${c}" aria-pressed="${c === karte.band}"></button>`).join('')}</div><div class="adj" style="padding-top:8px">${sl('licht', 'Licht aus', karte.licht, 0, 360, 5, WERT.licht(karte.licht))}</div>`;
    h += p ? `<div class="adj"><p class="txt2"><b>${esc(p.p.name)}</b></p>${sl('yaw', 'Drehen', rund(p.yaw * 180 / Math.PI), -180, 180, 5, WERT.yaw(p.yaw * 180 / Math.PI))}<div class="bar"><button class="chip" data-a="propdop">Noch einer</button><button class="link" data-a="propweg">Löschen</button></div></div>` : '';
    h += `<p class="lab">Gegenstand aufstellen</p><div class="grid3">${eigene().map((q, i) => `<button class="add" data-setz="${i}"><canvas></canvas>${esc(q.name)}</button>`).join('')}</div>`;
  }
  const reihe = ['foto', 'tisch', 'dinge', 'strecke'], w = reihe[reihe.indexOf(tab) + 1]; if (roh) h += w ? `<button class="next" data-weiter="${w}">Weiter zu ${{ tisch: 'Tisch', dinge: 'Dinge', strecke: 'Strecke' }[w]}</button>` : `<button class="next" data-a="speichern">„${esc(karte.name)}“ speichern</button>${karte.linie.length ? '<button class="next zwei" data-a="einladen">Speichern und zum Rennen zu zweit</button>' : ''}`;
  pane.innerHTML = wort(h); if (leise) pane.scrollTop = y; pane.querySelectorAll('input[type=range]').forEach(fill); hinweise(); leereSeite(); if (tab === 'strecke') { jobs.length = 0; const l = eigene(); pane.querySelectorAll('.add').forEach(a => jobs.push([a.firstChild, l[+a.dataset.setz]])); }
}
function leereSeite() { let l = stage.querySelector('.leer'); $('name').hidden = !roh; stage.querySelector('.corner').hidden = !roh; if (roh) return l?.remove(); if (l) return; l = document.createElement('div'); l.className = 'leer'; l.innerHTML = '<b>Mach deinen Schreibtisch zur Rennstrecke</b><p>' + (TIPP ? 'Fotografiere ihn schräg von oben, am besten quer.' : 'Wähle ein Foto aus oder zieh es hier hinein.') + '</p><div>' + (TIPP ? '<button class="p" data-a="kamera">Foto aufnehmen</button><button data-a="datei">Aus der Galerie</button>' : '<button class="p" data-a="datei">Foto wählen</button>') + '<button data-a="beispiel">Beispieltisch ansehen</button></div>'; stage.append(l); l.onclick = e => AKTION[e.target.dataset.a]?.(); }
const wechsel = t => { tab = t; wahl = pwahl = twahl = -1; pane.scrollTop = 0; render(); if (t !== 'foto') neu(); auto(); zeichne(); dirty(); };
const AKTION = {
  datei: () => $('datei').click(), kamera: () => $('kamera').click(), beispiel, erkenne, vorschlag: vorschlagen, speichern, async einladen() { commit(); await speichern(); if (stock().some(k => k.id === karte.id)) location.href = '../index.html?s=' + karte.id; }, klar() { karte.unscharf = []; mische(); fertig(); }, dingweg() { karte.dinge.splice(wahl, 1); wahl = -1; mischeBald(); fertig(); },
  torweg() { karte.linie.splice(twahl, 1); karte.tore.splice(twahl, 1); twahl = -1; fertig(); }, torleer() { karte.linie = []; karte.tore = []; karte.rund = false; twahl = -1; fertig(); },
  um() { if (karte.frei) karte.tore = karte.linie.map(() => [0, 22]); twahl = -1; karte.linie = karte.rund ? [karte.linie[0], ...karte.linie.slice(1).reverse()] : karte.linie.reverse(); fertig(); }, propweg() { karte.props.splice(pwahl, 1); pwahl = -1; fertig(); }, propdop() { const p = karte.props[pwahl]; karte.props.push({ ...JSON.parse(JSON.stringify(p)), u: p.u + 60 * sicht.s, v: p.v + 20 * sicht.s }); pwahl = karte.props.length - 1; fertig(); },
};
pane.addEventListener('click', e => {
  const b = e.target.closest('button'), d = b?.dataset; if (!d) return; if (d.a) return AKTION[d.a](); if (d.weiter) return wechsel(d.weiter); if (d.w) { werkzeug = d.w; render(true); return zeichne(); }
  if (d.mass) { const m = MASSE.find(x => x[0] === d.mass); karte.mass = { art: m[0], b: m[2], t: m[3] }; if (d.mass === 'tisch' && karte.flaeche.length === 4) karte.quad = karte.flaeche.map(p => p.slice()); return fertig(); }
  if (d.ding) { wahl = +d.ding; render(true); return zeichne(); } if (d.art) { karte.dinge[wahl].art = d.art; return fertig(); } if (d.frei) return stelleFrei(d.frei === '1'); if (d.rund) { if (karte.frei && d.rund === '1' && karte.linie.length < 3) return toast('Ein Rundkurs braucht mindestens drei Tore.'); karte.rund = d.rund === '1'; return fertig(); } if (d.band) { karte.band = d.band; return fertig(); }
  if (d.setz) { const p = eigene()[+d.setz], K = welt?.kurve, q = K ? K.p[Math.floor(K.p.length * .3)] : null, o = q ? zuBild(q.x, q.z) : [0, 1].map(i => karte.flaeche.reduce((a, c) => a + c[i], 0) / karte.flaeche.length); if (karte.props.length >= 30) return toast('Mehr als 30 Gegenstände gehen nicht.'); karte.props.push({ p, u: o[0], v: o[1], yaw: q ? Math.atan2(-q.tz, q.tx) : 0 }); pwahl = karte.props.length - 1; werkzeug = 'zieh'; fertig(); return toast('Zieh den Gegenstand an seinen Platz.'); }
  if (d.hin) { const q = welt.kurve.p[+d.hin], p = zuBild(q.x, q.z); sicht.s = Math.min(sicht.s, .8 * karte.foto.W / stage.clientWidth * .5); sicht.x = p[0] - stage.clientWidth * sicht.s / 2; sicht.y = p[1] - stage.clientHeight * sicht.s / 2; zeige(); }
});
pane.addEventListener('input', e => {
  const i = e.target, d = i.dataset, v = +i.value; if (d.s) { if (d.s === 'pinsel') pinsel = v; else if (d.s === 'hoehe') karte.dinge[wahl].hoehe = v; else if (d.s === 'yaw') karte.props[pwahl].yaw = v * Math.PI / 180; else if (d.s === 'tdreh') karte.tore[twahl][0] = v; else if (d.s === 'tbreit') karte.tore[twahl][1] = v; else karte[d.s] = v; i.nextElementSibling.textContent = WERT[d.s](v); fill(i); if (d.s !== 'pinsel') neu(); }
  if (d.m && v >= 2) { karte.mass[d.m] = v; if (karte.mass.art !== 'tast' && karte.mass.art !== 'tisch') karte.mass.art = 'eigen'; neu(); setTimeout(() => { const w = $('qw'); if (w) w.hidden = !!welt; }, 60); }
});
pane.addEventListener('change', e => { const d = e.target.dataset; if (d.c === 'umgebung') { karte.umgebung = e.target.checked; mische(); } if (d.c === 'glas') karte.dinge[wahl].glas = e.target.checked; if (d.c === 'matt') { karte.dinge[wahl].matt = e.target.checked; mische(); } if (d.s || d.m || d.c) { karte = normiere(karte); neu(); commit(); } });
document.querySelector('.tabs').addEventListener('click', e => { const t = e.target.dataset.tab; if (t) roh || t === 'foto' ? wechsel(t) : toast('Wähle zuerst ein Foto.'); });
$('undo').onclick = () => jump(past, future); $('redo').onclick = () => jump(future, past); $('alles').onclick = passend;
$('name').oninput = e => { karte.name = e.target.value; }; $('name').onchange = e => { karte = normiere(karte); e.target.value = karte.name; commit(); render(true); }; $('name').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
addEventListener('keydown', e => {
  if (run.active || $('dlg').open || (/INPUT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range')) return; const k = e.key.toLowerCase(), c = e.ctrlKey || e.metaKey;
  if (e.code === 'Space') { leer = true; if (e.target.tagName !== 'BUTTON') e.preventDefault(); return; } if (c && k === 'z') $(e.shiftKey ? 'redo' : 'undo').click(); else if (c && k === 'y') $('redo').click(); else if (k === 'delete' || k === 'backspace') { if (tab === 'dinge' && wahl >= 0) AKTION.dingweg(); else if (tab === 'strecke' && pwahl >= 0) AKTION.propweg(); } else return; e.preventDefault();
});

// ---------- Foto laden ----------
// Brennweite aus den Aufnahmedaten: macht die Perspektive genauer, wenn die Kamera sie mitliefert
async function brennweite(f, W, H) { try { const b = new DataView(await f.slice(0, 131072).arrayBuffer()); let o = 2; if (b.getUint16(0) !== 0xffd8) return 0; while (o < b.byteLength - 12) { const m = b.getUint16(o), l = b.getUint16(o + 2); if (m === 0xffe1 && b.getUint32(o + 4) === 0x45786966) { const t = o + 10, le = b.getUint16(t) === 0x4949, u16 = p => b.getUint16(t + p, le), u32 = p => b.getUint32(t + p, le), such = (d, tag) => { for (let i = 0, n = u16(d); i < n; i++) if (u16(d + 2 + i * 12) === tag) return d + 2 + i * 12; return 0; }; const ex = such(u32(4), 0x8769); if (!ex) return 0; const e = such(u32(ex + 8), 0xa405); return e && u16(e + 8) > 8 ? u16(e + 8) / 43.27 * Math.hypot(W, H) : 0; } o += 2 + l; } } catch { /* keine Angaben */ } return 0; }
async function ladeFoto(datei) {
  if (!datei) return; busy('Foto wird geladen', .3); try {
    const b = await createImageBitmap(datei, { imageOrientation: 'from-image' }), k = Math.min(1, 2800 / Math.max(b.width, b.height)), c = leinwand(b.width * k, b.height * k), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(b, 0, 0, c.width, c.height); const f = await brennweite(datei, c.width, c.height);
    await neuesBild(c, { foto: { W: c.width, H: c.height, ...(f ? { f } : {}) }, name: karte.dinge.length || karte.linie.length ? 'Neue Strecke' : karte.name }); wechsel('foto'); toast('Weiter geht es im Schritt „Tisch“.');
  } catch (e) { console.error(e); toast('Dieses Bild lässt sich nicht öffnen. Nimm ein JPG oder PNG.'); } finally { busy(''); }
}
const jpeg = (c, q) => new Promise(r => c.toBlob(r, 'image/jpeg', q));
async function neuesBild(c, o) { roh = c; nurFertig = false; karte = normiere({ ...o, foto: { ...o.foto, id: '' } }); past = []; future = []; mark = ''; store.set('strecke', karte); mark = JSON.stringify(karte); btns(); $('name').value = karte.name; legeAb('entwurf', await jpeg(c, .92)); mische(); passend(); neu(); }
for (const id of ['datei', 'kamera']) $(id).onchange = e => { ladeFoto(e.target.files[0]); e.target.value = ''; };
for (const t of ['dragover', 'dragleave', 'drop']) stage.addEventListener(t, e => { e.preventDefault(); stage.classList.toggle('over', t === 'dragover'); if (t === 'drop') ladeFoto([...e.dataTransfer.files].find(f => f.type.startsWith('image/'))); });
addEventListener('paste', e => { const f = [...(e.clipboardData?.files || [])].find(q => q.type.startsWith('image/')); if (f && !run.active) ladeFoto(f); });
const alsLeinwand = async blob => { const b = await createImageBitmap(blob), c = leinwand(b.width, b.height); c.getContext('2d').drawImage(b, 0, 0); return c; };
// Beispiel: der Testtisch aus der Testfahrt, wie von einer Handykamera aufgenommen
async function beispiel() {
  busy('Beispieltisch wird aufgebaut', .4); await new Promise(r => setTimeout(r, 40)); const { Drive } = await import('./testfahrt.js?v=0.15'), d = new Drive(env), W = 2000, H = 1400, cam = new THREE.PerspectiveCamera(50, W / H, 1, 900); d.erMesh.position.set(-3, 0, 2); d.scene.fog = null; cam.position.set(4, 118, 128); cam.lookAt(2, 0, 8); d.sun.position.set(-40, 90, -30); Object.assign(d.sun.shadow.camera, { left: -110, right: 110, top: 90, bottom: -90, far: 260 }); d.sun.shadow.camera.updateProjectionMatrix(); d.sun.shadow.mapSize.set(2048, 2048);
  const pr = renderer.getPixelRatio(); renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.render(d.scene, cam); const c = leinwand(W, H); c.getContext('2d').drawImage(renderer.domElement, 0, 0); renderer.setPixelRatio(pr); resize(); const p = (x, z) => { const v = new THREE.Vector3(x, 0, z).project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; }, ecken = [[-90, -55], [90, -55], [90, 55], [-90, 55]].map(q => p(...q));
  await neuesBild(c, { name: 'Beispieltisch', foto: { W, H }, flaeche: ecken, quad: ecken, kanten: ['tief', 'tief', 'tief', 'tief'], mass: { art: 'tisch', b: 180, t: 110 }, autocm: 7, umgebung: false, weite: 17 }); wechsel('dinge'); busy(''); toast('Klick auf „Automatisch erkennen“, oder umfahre die Gegenstände selbst.');
}

// ---------- Sammlung ----------
const stock = () => { const l = store.get('strecken', []); return Array.isArray(l) ? l.map(k => ({ ...k, id: ersatzId(k) })) : []; }; let mine = stock();
const X = '<svg class="i" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>', best = () => store.get('best', {}), bz = k => best()[k.id]?.zeit;
function sammlung() { mine = stock(); $('mine').innerHTML = `<p class="dh2">Meine Strecken</p>${mine.length ? '' : '<p class="txt2" style="padding:0 18px 12px">Noch nichts gespeichert.</p>'}<div class="cars">${mine.map((c, i) => `<div class="carc"><button data-mine="${i}"><img alt="" src="${esc(c.bild || '')}"><span>${esc(c.name)}</span>${bz(c) ? `<br><small>${bz(c).toFixed(2).replace('.', ',')} s</small>` : ''}</button><button class="del" data-del="${i}" aria-label="${esc(c.name)} löschen">${X}</button></div>`).join('')}</div><div class="code" style="padding-top:4px"><div>${roh ? `<button class="p" data-save>„${esc(karte.name)}“ speichern</button>` : ''}<button data-leer>Neues Foto</button></div></div>`; }
async function speichern() {
  if (!roh) return; busy('Wird gespeichert', .3); try {
    clearTimeout(mt); mische(); let blob, q = .86, c = bild; do { blob = await jpeg(c, q); q -= .1; if (q < .5 && blob.size > 1.35e6) { const n = leinwand(c.width * .8, c.height * .8); n.getContext('2d').drawImage(c, 0, 0, n.width, n.height); c = n; q = .8; } } while (blob.size > 1.35e6);
    const id = await kennung(blob); await legeAb(id, blob); if (!nurFertig) await legeAb('roh-' + karte.id, await jpeg(roh, .92)); karte.foto.id = id; const t = leinwand(240, 168), g = t.getContext('2d'), k = Math.max(240 / bild.width, 168 / bild.height); g.drawImage(bild, 120 - bild.width * k / 2, 84 - bild.height * k / 2, bild.width * k, bild.height * k); if (karte.frei) karte.linie.forEach((p, i) => { g.fillStyle = i ? karte.band : '#fff'; g.beginPath(); g.arc(120 + (p[0] - bild.width / 2) * k, 84 + (p[1] - bild.height / 2) * k, 6, 0, 7); g.fill(); }); else if (welt?.kurve) { g.strokeStyle = karte.band; g.lineWidth = 3.5; g.beginPath(); welt.kurve.p.forEach((p, i) => { const q = zuBild(p.x, p.z), x = 120 + (q[0] - bild.width / 2) * k, y = 84 + (q[1] - bild.height / 2) * k; i ? g.lineTo(x, y) : g.moveTo(x, y); }); if (karte.rund) g.closePath(); g.stroke(); } karte.bild = t.toDataURL('image/jpeg', .7);
    karte = normiere(karte); commit(); mine = stock(); const i = mine.findIndex(m => m.name === karte.name && m.id !== karte.id); if (i >= 0) { karte.name = karte.name.slice(0, 20) + ' ' + (mine.length + 1); $('name').value = karte.name; commit(); } mine = [JSON.parse(JSON.stringify(karte)), ...mine.filter(m => m.id !== karte.id)]; const ok = store.set('strecken', mine); if ($('dlg').open) sammlung(); render(true); toast(ok ? `„${karte.name}“ gespeichert` : 'Der Speicher des Browsers ist voll. Lösch eine alte Strecke.');
  } catch (e) { console.error(e); toast('Speichern hat nicht geklappt.'); } finally { busy(''); }
}
async function oeffne(k) { busy('Strecke wird geöffnet', .5); try { const n = normiere(k), r = await hole('roh-' + n.id), b = r || await holeFoto(n.foto.id); if (!b) return toast('Das Foto dazu ist noch nicht hier. Prüf, ob du angemeldet bist.'); roh = await alsLeinwand(b); nurFertig = !r; legeAb('entwurf', b); store.set('strecke-fertig', nurFertig); karte = n; if (roh.width !== n.foto.W) { const s = roh.width / n.foto.W, c = leinwand(n.foto.W, n.foto.H); c.getContext('2d').drawImage(roh, 0, 0, c.width, c.height); if (s) roh = c; } past = []; future = []; mark = JSON.stringify(karte); store.set('strecke', karte); btns(); $('name').value = karte.name; $('dlg').close(); mische(); passend(); wechsel(karte.linie.length ? 'strecke' : 'tisch'); } catch (e) { console.error(e); toast('Die Strecke lässt sich nicht öffnen.'); } finally { busy(''); } }
$('garage').onclick = () => { sammlung(); $('dlg').showModal(); }; $('dclose').onclick = () => $('dlg').close();
$('dlg').addEventListener('click', e => { if (e.target === $('dlg')) return $('dlg').close(); const d = e.target.closest('button')?.dataset; if (!d) return; if (d.mine) oeffne(mine[d.mine]); if ('save' in d) speichern(); if ('leer' in d) { $('dlg').close(); $('datei').click(); } if (d.del) { const g = mine[+d.del]; mine = stock().filter(c => c.id !== g.id); store.set('strecken', mine); sammlung(); toast(`„${g.name}“ gelöscht`); } });

// ---------- Rennen ----------
const run = setupDrive({ stage, renderer, env, getCar: autoPlan, welt: () => fahrt,
  onStart: () => { jobs.length = 0; bestzeit(fahrt, karte, autoPlan()); fahrt.stufen = stufenVon(karte); if (!fahrt.stufen) { const k = karte; bereite(k, welt).then(s => { if (k === karte && run.active) fahrt.stufen = s; }).catch(() => {}); } fahrt.px0 = null; fahrt.setModus(true); resize(); zeichne(); },
  onEnd: () => { fahrt.geistModell?.dispose(); fahrt.geistModell = null; fahrt.setModus(false); fahrt.phase = 'frei'; fahrt.model.body.rotation.set(0, 0, 0); bau(); resize(); render(true); } });
$('drive').onclick = () => { if (!roh) return toast('Wähle zuerst ein Foto.'); if (offen) bau(); if (!welt) { wechsel('tisch'); return toast('Das blaue Viereck passt noch nicht.'); } if (!welt.kurve) { wechsel('strecke'); return toast(karte.frei ? 'Setz zuerst Start und Ziel.' : 'Zeichne zuerst eine Strecke oder lass dir eine vorschlagen.'); } if (welt.engen.some(g => g.art === 'zu')) { wechsel('strecke'); return toast(karte.frei ? 'Ein Tor steht in einem Gegenstand oder neben dem Tisch.' : 'An den roten Stellen kommt kein Auto durch.'); } commit(); run.start(); };

// ---------- Vorschau und Takt ----------
const jobs = [], shoot = makeShoot({ renderer, env, stage, after: dirty });
function resize() { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, run.active ? 1.75 : 2)); renderer.setSize(w, h); fahrt.aspekt = w / h; if (!run.active && roh) zeige(); if (run.active) return; need = false; renderer.render(fahrt.scene, fahrt.camera); }
let erst = true; new ResizeObserver(() => { resize(); if (erst && roh) { erst = false; passend(); } }).observe(stage); let lt = 0;
function frame(t) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (t - lt) / 1000 || 0); lt = t; if (run.active) return run.frame(dt);
  if (jobs.length && !zug) { const [c, p] = jobs.shift(); if (c.isConnected) { const m = buildProp(p, { shadows: false }); shoot(c, m.group, bounds(p.blocks)); m.dispose(); } }
  if (need) { need = false; renderer.render(fahrt.scene, fahrt.camera); }
}
store.listen(w => { if (w.has('strecken')) { mine = stock(); if ($('dlg').open) sammlung(); } if (w.has('entwurf') && !run.active) { setzeAuto(); if (roh) auto(); dirty(); } });
setupKonto({ toast, open: () => $('garage').click() });
$('name').value = karte.name; btns(); (async () => { const b = await hole('entwurf'); if (b && store.get('strecke', null)) { try { roh = await alsLeinwand(b); nurFertig = !!store.get('strecke-fertig', false); if (roh.width !== karte.foto.W) roh = null; } catch { roh = null; } } render(); resize(); if (roh) { mische(); passend(); wechsel(karte.linie.length ? 'strecke' : karte.dinge.length ? 'dinge' : 'foto'); } requestAnimationFrame(frame); window.werkstatt = { get karte() { return karte; }, setKarte(k) { karte = normiere({ ...karte, ...k }); mische(); neu(); render(); }, get welt() { return welt; }, fahrt, run, get drive() { return fahrt; }, get sicht() { return sicht; }, ladeFoto, wechsel, erkenne, get sucht() { return sucht; }, get offen() { return offen; } }; })();
