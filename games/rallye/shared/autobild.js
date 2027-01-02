// Kleine Bilder der Autos für Listen: einmal gezeichnet, dann aus dem Zwischenspeicher. Höchstens eins je Bild, damit die Werkstatt nicht stockt.
import * as THREE from '../lib/three.module.min.js';
import { Wagen } from './wagen.js';
import { sicher } from './anzeige.js';
const B = 240, H = 132, fertig = new Map(), offen = new Map(); let ziel = null, szene, cam;
const nur = s => ({ modell: s.modell, form: s.form, farben: s.farben, felge: s.felge, felgenfarbe: s.felgenfarbe, fluegel: s.fluegel, muster: s.muster, licht: s.licht, nr: s.nr, bau: s.bau, anbau: s.anbau, reifen: s.reifen, feder: s.feder });
export const schluessel = spec => { const t = JSON.stringify(nur(spec)); let a = 5381; for (let i = 0; i < t.length; i++) a = Math.imul(a, 33) ^ t.charCodeAt(i); return 'c' + (a >>> 0).toString(36) + t.length; };
/** HTML für das Bild eines Autos. Ist es noch nicht gezeichnet, steht erst ein leerer Platz da */
export function autoBild(spec, klasse = 'abild') { const k = schluessel(spec), da = fertig.get(k); if (!da) offen.set(k, spec); return `<img class="${klasse}${da ? '' : ' leer'}" data-bild="${k}" alt="${sicher(spec.name || 'Auto')}" src="${da || 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=='}">`; }
export const wartet = () => offen.size > 0;
/** Ein wartendes Bild zeichnen. r: Zeichner, Licht muss auf „Halle“ stehen. → true, wenn etwas zu tun war */
export function zeichneBild(r) {
  const e = offen.entries().next(); if (e.done) return false; const [k, spec] = e.value; offen.delete(k); if (!ziel) { ziel = new THREE.WebGLRenderTarget(B, H, { samples: 4 }); szene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(17, B / H, 1, 60); }
  let url; try {
    const w = new Wagen(spec, { motor: false }); w.steh(0, .32); szene.add(w.g); const a = .82, n = .30, L = w.L.N0 - w.L.K0; let d = 5.0 + L * .92; const hy = w.laster ? 1.5 : .52; if (w.laster) d += 1.2; cam.position.set(Math.sin(a) * Math.cos(n) * d, Math.sin(n) * d + hy - .02, Math.cos(a) * Math.cos(n) * d); cam.lookAt(0, hy, (w.L.N0 + w.L.K0) / 2 + w.versatz); cam.updateMatrixWorld(true);
    const alt = r.getRenderTarget(), al = r.getClearAlpha(), px = new Uint8Array(B * H * 4); r.setRenderTarget(ziel); r.setClearAlpha(0); r.clear(); r.render(szene, cam); r.readRenderTargetPixels(ziel, 0, 0, B, H, px); r.setRenderTarget(alt); r.setClearAlpha(al); szene.clear(); for (const t in w.teile) w.teile[t].geometry.dispose(); w.mat.dispose(); w.schein?.geometry.dispose(); w.schein?.material.dispose();
    const c = document.createElement('canvas'); c.width = B; c.height = H; const x = c.getContext('2d'), I = x.createImageData(B, H); for (let y = 0; y < H; y++) I.data.set(px.subarray((H - 1 - y) * B * 4, (H - y) * B * 4), y * B * 4); x.putImageData(I, 0, 0); url = c.toDataURL('image/webp', .9);
  } catch (f) { console.warn('Autobild', f); szene.clear(); return true; }
  fertig.set(k, url); if (fertig.size > 80) fertig.delete(fertig.keys().next().value); document.querySelectorAll(`[data-bild="${k}"]`).forEach(i => { i.src = url; i.classList.remove('leer'); }); return true;
}
/** Ein Auto genau von oben, Nase nach oben, 2,6 × 5,2 m. Licht muss auf „Halle“ stehen. → Leinwand oder null */
export function zeichneOben(r, spec) {
  const B = 156, H = 312; try {
    const w = new Wagen(spec, { motor: false }), s = new THREE.Scene(), z = new THREE.WebGLRenderTarget(B, H, { samples: 4 }), k = new THREE.OrthographicCamera(-1.3, 1.3, 2.6, -2.6, .1, 30); w.steh(0, 0); if (w.laster) { k.left = -1.75; k.right = 1.75; k.top = 3.5; k.bottom = -3.5; k.updateProjectionMatrix(); } s.add(w.g); const m = (w.L.N0 + w.L.K0) / 2 + w.versatz; k.up.set(0, 0, 1); k.position.set(0, 12, m); k.lookAt(0, 0, m); k.updateMatrixWorld(true);
    const alt = r.getRenderTarget(), al = r.getClearAlpha(), px = new Uint8Array(B * H * 4); r.setRenderTarget(z); r.setClearAlpha(0); r.clear(); r.render(s, k); r.readRenderTargetPixels(z, 0, 0, B, H, px); r.setRenderTarget(alt); r.setClearAlpha(al); z.dispose(); for (const t in w.teile) w.teile[t].geometry.dispose(); w.mat.dispose(); w.schein?.geometry.dispose(); w.schein?.material.dispose();
    const c = document.createElement('canvas'); c.width = B; c.height = H; const x = c.getContext('2d'), I = x.createImageData(B, H); for (let y = 0; y < H; y++) I.data.set(px.subarray((H - 1 - y) * B * 4, (H - y) * B * 4), y * B * 4); x.putImageData(I, 0, 0); return c;
  } catch (f) { console.warn('Autobild oben', f); return null; }
}
