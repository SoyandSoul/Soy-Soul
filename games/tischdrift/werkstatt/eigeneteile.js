// Eigene Teile und Autos (Tischdrift) auf diesem Gerät: tischdrift.eigene. Veröffentlicht stehen sie in shared/eigene.js.
import { LOKAL } from '../shared/pakete.js?v=0.15';
import { EIGENE } from '../shared/eigene.js?v=0.15';
import { nimm, buildCar, normalize, CATEGORIES, PRESETS } from '../shared/car.js?v=0.15';
import { store } from './speicher.js?v=0.15';
const Q = ['karosserie', 'anbauteile'], NAME = Object.fromEntries(CATEGORIES.map(c => [c.key, c.name])), lese = () => store.get('eigene', {}) || {};
const je = (p, f) => { for (const q of Q) for (const k in p[q] || {}) for (const x of p[q][k]) f(q, k, x); };
const misch = (a, b) => { const o = JSON.parse(JSON.stringify(a)); je(b, (q, k, x) => { const L = ((o[q] ??= {})[k] ??= []), i = L.findIndex(y => y.id === x.id); i < 0 ? L.push(x) : L[i] = x; }); if (b.autos?.length) o.autos = [...(o.autos || []).filter(x => !b.autos.some(y => y.name === x.name)), ...b.autos]; return o; };
let offen = LOKAL; const veroeffentlicht = (k, x) => { let j = false; je(EIGENE, (q, l, y) => { if (l === k && y.id === x.id) j = true; }); return j; };
/** Liste für „Ins Spiel“ und zum Verwalten */
export const offeneTeile = () => { offen = lese(); const L = []; je(offen, (q, k, x) => { if (!veroeffentlicht(k, x)) L.push({ name: `${x.name} (${NAME[k]})`, art: k, id: x.id }); }); for (const a of offen.autos || []) if (!(EIGENE.autos || []).some(b => b.name === a.name)) L.push({ name: `${a.name} (Auto)`, art: 'auto', id: a.name }); return L; };
export const schreibeTeile = alt => { const m = alt.match(/export const EIGENE = ([\s\S]*);\s*$/); if (!m) throw new Error('eigene.js ist unlesbar'); return alt.slice(0, m.index) + 'export const EIGENE = ' + JSON.stringify(misch(JSON.parse(m[1]), lese()), null, 1) + ';\n'; };
export const teileFertig = () => { Object.assign(EIGENE, misch(EIGENE, lese())); };
/** Probe-Einbau: neue Teile in den Katalog, ein Auto damit bauen. Wirft bei unbrauchbaren Formen. */
const drin = new Set();
export function probiere(p, car) {
  const frisch = {}; je(p, (q, k, x) => { const s = k + x.id; if (!drin.has(s)) { drin.add(s); ((frisch[q] ??= {})[k] ??= []).push(x); } }); nimm(frisch); const autos = [], um = c => JSON.parse(JSON.stringify(c)); if (p.autos) autos.push(...p.autos.map(normalize)); const einzeln = []; je(p, (q, k, x) => { const c = um(car); for (const w of k === 'wheel' ? ['wheelF', 'wheelR'] : [k]) c.parts[w] = { id: x.id }; if (k === 'roof') c.parts.mid = { id: 'coupe' }; c.name = x.name; einzeln.push(normalize(c)); });
  const L = [...einzeln, ...autos]; for (const c of L) { const m = buildCar(c, { shadows: false }); let ok = true; m.group.traverse(o => { const a = o.isMesh && o.geometry.attributes.position?.array; if (a) for (let i = 0; i < a.length; i += 7) if (!Number.isFinite(a[i])) ok = false; }); m.dispose(); if (!ok) throw new Error(`„${c.name}“ ergibt keine saubere Form`); } return L;
}
/** nicht übernommene Entwürfe wieder aus dem Katalog nehmen */
export function raeume(behalten) { const da = new Set(); je(lese(), (q, k, x) => da.add(k + x.id)); if (behalten) je(behalten, (q, k, x) => da.add(k + x.id)); for (const c of CATEGORIES) for (let i = c.list.length - 1; i >= 0; i--) { const s = c.key + c.list[i].id; if (drin.has(s) && !da.has(s)) { c.list.splice(i, 1); drin.delete(s); } } }
export function speichere(p) { const autos = p.autos?.map(normalize); const ok = store.set('eigene', misch(lese(), { ...p, ...(autos ? { autos } : {}) })); if (autos) PRESETS.push(...autos); return ok; }
export function loesche(art, id) { const o = lese(); if (art === 'auto') o.autos = (o.autos || []).filter(a => a.name !== id); else for (const q of Q) if (o[q]?.[art]) { o[q][art] = o[q][art].filter(x => x.id !== id); if (!o[q][art].length) delete o[q][art]; } store.set('eigene', o); const L = CATEGORIES.find(c => c.key === art)?.list, i = L?.findIndex(x => x.id === id); if (i > 0) L.splice(i, 1); if (art === 'auto') { const j = PRESETS.findIndex(a => a.name === id); if (j >= 0) PRESETS.splice(j, 1); } }
