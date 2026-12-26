// Gegenstände aus Bausteinen: Rampen, Banden, Boostfelder … Bauplan (JSON) → 3D-Form und Hindernis für die Fahrphysik.
// Maße in Zentimetern. Baustein: t Form, p Mitte unten, r Drehung, s [Länge x, Höhe y, Breite z]. Rampen steigen nach +x.
import * as THREE from '../lib/three.module.min.js';

const { sin, cos, PI, abs, max, min, round } = Math;
export const SHAPES = [
  { id: 'quader', name: 'Quader', s: [4, 2, 4] }, { id: 'keil', name: 'Rampe', s: [9, 2.2, 6] }, { id: 'schwung', name: 'Schwungrampe', s: [9, 3, 6] },
  { id: 'zylinder', name: 'Zylinder', s: [3, 3, 3] }, { id: 'kegel', name: 'Kegel', s: [2.4, 3.6, 2.4] }, { id: 'kuppel', name: 'Kuppel', s: [4, 1.4, 4] },
  { id: 'ring', name: 'Ring', s: [6, 1.6, 6] }, { id: 'bogen', name: 'Bogen', s: [1.6, 6, 12] }, { id: 'dach', name: 'Dachkeil', s: [6, 2.4, 5] },
];
export const PATTERNS = [['uni', 'Einfarbig'], ['streifen', 'Streifen'], ['karo', 'Karo'], ['pfeile', 'Pfeile'], ['holz', 'Holz'], ['lineal', 'Lineal']];
export const FINISHES = [['matt', 'Matt'], ['glanz', 'Glanz'], ['metall', 'Metall'], ['licht', 'Leuchtend']];
export const ACTS = [
  { id: 'fest', name: 'Fest', info: 'Autos prallen ab.' }, { id: 'schieb', name: 'Verschiebbar', info: 'Lässt sich wegstoßen.' }, { id: 'rampe', name: 'Befahrbar', info: 'Autos fahren darüber und springen.' },
  { id: 'boost', name: 'Boost', info: 'Schiebt Autos an.' }, { id: 'oel', name: 'Rutschig', info: 'Autos verlieren den Halt.' }, { id: 'klebe', name: 'Klebrig', info: 'Bremst Autos ab.' }, { id: 'deko', name: 'Nur Deko', info: 'Autos fahren hindurch.' },
];
const num = (v, a, b, d) => Number.isFinite(+v) && v !== null ? min(b, max(a, +v)) : d, col = (v, d) => /^#[0-9a-f]{6}$/i.test(v) ? v : d, has = (l, v) => l.some(x => (x.id || x[0]) === v);
export const LIMIT = { p: 30, h: 20, s: [.1, 40] };
export const block = (o = {}) => {
  const t = has(SHAPES, o.t) ? o.t : 'quader', d = SHAPES.find(x => x.id === t).s;
  return { t, p: [0, 1, 2].map(i => num(o.p?.[i], i === 1 ? -5 : -LIMIT.p, i === 1 ? LIMIT.h : LIMIT.p, 0)), r: [0, 1, 2].map(i => num(o.r?.[i], -PI, PI, 0)), s: [0, 1, 2].map(i => num(o.s?.[i], ...LIMIT.s, d[i])), c: col(o.c, '#f2b705'), c2: col(o.c2, '#22262b'), pat: has(PATTERNS, o.pat) ? o.pat : 'uni', fin: has(FINISHES, o.fin) ? o.fin : 'matt' };
};
export const normalizeProp = (o = {}) => ({ v: 1, kind: 'prop', name: String(o.name ?? 'Neuer Gegenstand').slice(0, 24) || 'Neuer Gegenstand', act: has(ACTS, o.act) ? o.act : 'fest', mass: num(o.mass, .1, 5, .8), blocks: (Array.isArray(o.blocks) ? o.blocks : []).slice(0, 60).map(block) });
export const encodeProp = p => 'TG1.' + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(normalizeProp(p))))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export function decodeProp(text) { const m = String(text).trim().match(/TG1\.([\w-]+)/); if (!m) return null; try { return normalizeProp(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))))); } catch { return null; } }

// ---------- Formen ----------
const swing = t => t * t * (1.5 - .5 * t); // Profil der Schwungrampe
function profile(pts, w) { const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }); g.translate(0, 0, -w / 2); return g; }
export function shape(t, [l, h, w]) {
  let g; const a = l / 2, b = w / 2;
  if (t === 'keil') g = profile([[-a, 0], [a, 0], [a, h]], w);
  else if (t === 'schwung') g = profile([[-a, 0], [a, 0], ...Array.from({ length: 13 }, (_, i) => [a - l * i / 12, h * swing(1 - i / 12)]).slice(0, -1)], w);
  else if (t === 'dach') g = profile([[-a, 0], [a, 0], [0, h]], w);
  else if (t === 'zylinder') g = new THREE.CylinderGeometry(.5, .5, 1, 40).translate(0, .5, 0).scale(l, h, w);
  else if (t === 'kegel') g = new THREE.CylinderGeometry(.09, .5, 1, 36).translate(0, .5, 0).scale(l, h, w);
  else if (t === 'kuppel') g = new THREE.SphereGeometry(.5, 40, 14, 0, 2 * PI, 0, PI / 2).scale(l, h * 2, w);
  else if (t === 'ring' || t === 'bogen') {
    const s = new THREE.Shape(), k = .68;
    if (t === 'ring') { s.absarc(0, 0, .5, 0, 2 * PI); const o = new THREE.Path(); o.absarc(0, 0, .5 * k, 0, 2 * PI, true); s.holes.push(o); g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 36 }); g.rotateX(-PI / 2); g.scale(l, h, w); }
    else { const d = min(.9, w * .12, h * .4); s.absarc(0, 0, 1, 0, PI); s.lineTo(-1 + d / b, 0); s.absarc(0, 0, 1 - d / b, PI, 0, true); s.lineTo(1, 0); g = new THREE.ExtrudeGeometry(s, { depth: l, bevelEnabled: false, curveSegments: 28 }); g.translate(0, 0, -a); g.rotateY(PI / 2); g.scale(1, h, b); }
  } else {
    const v = min(.14, l / 5, h / 3, w / 5), s = new THREE.Shape(), x = a - v, z = b - v; s.moveTo(-x, -z).lineTo(x, -z).lineTo(x, z).lineTo(-x, z).closePath();
    g = new THREE.ExtrudeGeometry(s, { depth: h - 2 * v, bevelEnabled: true, bevelSize: v, bevelThickness: v, bevelSegments: 3 }); g.rotateX(-PI / 2); g.translate(0, v, 0);
  }
  if (g.index) g = g.toNonIndexed(); g.computeBoundingBox();
  // Muster liegt in echter Größe auf (Kachel 4 cm)
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 3) {
    let nx = 0, ny = 0, nz = 0; for (let k = 0; k < 3; k++) { nx += abs(n.getX(i + k)); ny += abs(n.getY(i + k)); nz += abs(n.getZ(i + k)); }
    for (let k = i; k < i + 3; k++) { const top = ny >= nx * .7 && ny >= nz * .7; uv[k * 2] = (top || nz > nx ? p.getX(k) : p.getZ(k)) / 4; uv[k * 2 + 1] = (top ? -p.getZ(k) : p.getY(k)) / 4; }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
const texs = new Map();
function pattern(pat, c, c2) {
  const key = pat + c + c2; if (texs.has(key)) return texs.get(key);
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, 256, 256); g.fillStyle = g.strokeStyle = c2;
  if (pat === 'streifen') for (let i = -2; i < 4; i++) { g.beginPath(); g.moveTo(i * 128, 256); g.lineTo(i * 128 + 64, 256); g.lineTo(i * 128 + 320, 0); g.lineTo(i * 128 + 256, 0); g.fill(); }
  if (pat === 'karo') for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) if ((i + k) % 2) g.fillRect(i * 64, k * 64, 64, 64);
  if (pat === 'pfeile') for (let i = 0; i < 2; i++) { const x = i * 128; g.beginPath(); g.moveTo(x + 14, 0); g.lineTo(x + 64, 0); g.lineTo(x + 114, 128); g.lineTo(x + 64, 256); g.lineTo(x + 14, 256); g.lineTo(x + 64, 128); g.fill(); }
  if (pat === 'holz') { g.globalAlpha = .22; let s = 5; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 34; i++) { g.lineWidth = 1 + r() * 4; const y = r() * 256, a = r() * 8; g.beginPath(); for (let x = 0; x <= 256; x += 16) g.lineTo(x, y + sin(x / 256 * 2 * PI) * a); g.stroke(); } }
  if (pat === 'lineal') for (let i = 0; i < 40; i++) g.fillRect(i * 6.4, 0, 1.6, i % 10 === 0 ? 74 : i % 5 === 0 ? 54 : 34);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (texs.size > 90) { texs.forEach(x => x.dispose()); texs.clear(); } texs.set(key, t); return t;
}
const FIN = { matt: { roughness: .8 }, glanz: { roughness: .28 }, metall: { roughness: .3, metalness: .85 }, licht: { roughness: .5 } };
/** Baut den Gegenstand. Rückgabe: { group, meshes, dispose } */
export function buildProp(prop, { shadows = true } = {}) {
  const group = new THREE.Group(), meshes = prop.blocks.map((b, i) => {
    const map = b.pat === 'uni' ? null : pattern(b.pat, b.c, b.c2), m = new THREE.MeshStandardMaterial({ ...FIN[b.fin], color: map ? '#fff' : b.c, map, side: b.t === 'ring' || b.t === 'bogen' ? 2 : 0 });
    if (b.fin === 'licht') { m.emissive.set(map ? '#fff' : b.c); m.emissiveMap = map; m.emissiveIntensity = .55; }
    const o = new THREE.Mesh(shape(b.t, b.s), m); o.position.fromArray(b.p); o.rotation.set(...b.r, 'YXZ'); o.castShadow = shadows && b.s[1] > .12; o.receiveShadow = shadows; o.userData.i = i; group.add(o); return o;
  });
  return { group, meshes, dispose() { group.removeFromParent(); for (const m of meshes) { m.geometry.dispose(); m.material.dispose(); } } };
}
const flat = b => abs(b.r[0]) < .01 && abs(b.r[2]) < .01;
const box = new THREE.Box3(), one = new THREE.Box3();
export function bounds(blocks) { box.makeEmpty(); for (const b of blocks) { const m = new THREE.Matrix4().compose(new THREE.Vector3(...b.p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...b.r, 'YXZ')), new THREE.Vector3(1, 1, 1)), g = shape(b.t, b.s); one.copy(g.boundingBox).applyMatrix4(m); box.union(one); g.dispose(); } return box.isEmpty() ? new THREE.Box3(new THREE.Vector3(), new THREE.Vector3()) : box.clone(); }

// ---------- Übersetzung für die Fahrphysik ----------
const CAR_H = 2.3;
export function toPhysics(prop, X = 0, Z = 0, yaw = 0) {
  const out = { terrain: [], colliders: [], zones: [], body: null }, c = cos(yaw), s = sin(yaw), at = (x, z) => ({ x: X + x * c + z * s, z: Z - x * s + z * c });
  const solid = b => {
    if (flat(b)) {
      const [l, h, w] = b.s, y = b.p[1], o = at(b.p[0], b.p[2]), ry = yaw + b.r[1]; if (y > CAR_H || y + h < .15) return;
      if (b.t === 'bogen') { const d = min(.9, w * .12, h * .4), cc = cos(b.r[1]), ss = sin(b.r[1]); for (const k of [1, -1]) { const z = k * (w / 2 - d / 2); out.colliders.push({ type: 'box', ...at(b.p[0] + z * ss, b.p[2] + z * cc), hx: l / 2, hz: d / 2 + .15, yaw: ry, h: y + h }); } return; }
      if (['zylinder', 'kegel', 'kuppel', 'ring'].includes(b.t) && abs(l - w) < .25 * max(l, w)) return out.colliders.push({ type: 'circle', ...o, r: (l + w) / 4 * (b.t === 'kegel' ? .86 : 1), h: y + h });
      return out.colliders.push({ type: 'box', ...o, hx: l / 2, hz: w / 2, yaw: ry, h: y + h });
    }
    const q = bounds([b]); if (q.min.y > CAR_H || q.max.y < .15) return; out.colliders.push({ type: 'box', ...at((q.min.x + q.max.x) / 2, (q.min.z + q.max.z) / 2), hx: (q.max.x - q.min.x) / 2, hz: (q.max.z - q.min.z) / 2, yaw, h: q.max.y });
  };
  if (prop.act === 'deko') return out;
  if (prop.act === 'schieb') { const q = bounds(prop.blocks), m = at((q.min.x + q.max.x) / 2, (q.min.z + q.max.z) / 2); out.body = { type: 'box', ...m, hx: max(.3, (q.max.x - q.min.x) / 2), hz: max(.3, (q.max.z - q.min.z) / 2), yaw, h: q.max.y, mass: prop.mass, vx: 0, vz: 0, yawRate: 0 }; out.off = [(q.min.x + q.max.x) / 2, (q.min.z + q.max.z) / 2]; out.colliders.push(out.body); return out; }
  for (const b of prop.blocks) {
    const [l, h, w] = b.s, y = b.p[1], o = at(b.p[0], b.p[2]), ry = yaw + b.r[1];
    if (['boost', 'oel', 'klebe'].includes(prop.act)) { if (y < .6 && h <= .8) out.zones.push({ ...o, hx: l / 2, hz: w / 2, c: cos(ry), s: sin(ry), round: ['zylinder', 'kuppel', 'kegel'].includes(b.t), surf: prop.act }); else solid(b); continue; }
    if (prop.act !== 'rampe' || !flat(b)) { solid(b); continue; }
    const base = y > .3 ? y : 0, ramp = (x0, x1, h0, h1) => { const m = (x0 + x1) / 2, cc = cos(b.r[1]), ss = sin(b.r[1]); out.terrain.push({ type: 'ramp', ...at(b.p[0] + m * cc, b.p[2] - m * ss), hx: (x1 - x0) / 2, hz: w / 2, yaw: ry, h0: y + h0, h1: y + h1, base }); };
    if (b.t === 'keil') ramp(-l / 2, l / 2, 0, h);
    else if (b.t === 'schwung') for (let i = 0; i < 6; i++) ramp(l * (i / 6 - .5), l * ((i + 1) / 6 - .5), h * swing(i / 6), h * swing((i + 1) / 6));
    else if (b.t === 'dach') { ramp(-l / 2, 0, 0, h); const m = l / 4, cc = cos(b.r[1]), ss = sin(b.r[1]); out.terrain.push({ type: 'ramp', ...at(b.p[0] + m * cc, b.p[2] - m * ss), hx: l / 4, hz: w / 2, yaw: ry + PI, h0: y, h1: y + h, base }); }
    else if (b.t === 'quader') ramp(-l / 2, l / 2, h, h);
    else if (b.t === 'kuppel' && y < .3) out.terrain.push({ type: 'bump', ...o, r: (l + w) / 4, h: y + h });
    else solid(b);
  }
  return out;
}
// Steilste Auffahrt in Grad (0 = keine)
export const steepest = p => max(0, ...p.blocks.filter(b => flat(b) && ['keil', 'schwung', 'dach'].includes(b.t)).map(b => Math.atan(b.s[1] / b.s[0] * (b.t === 'dach' ? 2 : b.t === 'schwung' ? 1.5 : 1)) * 180 / PI));

// ---------- Vorlagen ----------
const T = (name, act, blocks, o = {}) => normalizeProp({ name, act, blocks, ...o }), Q = (p, s, o = {}) => ({ t: 'quader', p, s, ...o });
export const PROPS = [
  T('Sprungschanze', 'rampe', [{ t: 'keil', p: [0, 0, 0], s: [9, 2.2, 6.5], c: '#f2b705', c2: '#22262b', pat: 'pfeile' }, Q([0, 0, 3.4], [9, .5, .4], { c: '#22262b' }), Q([0, 0, -3.4], [9, .5, .4], { c: '#22262b' })]),
  T('Lineal-Rampe', 'rampe', [{ t: 'keil', p: [-6, 0, 0], s: [14, 1.8, 5], c: '#f6e7b4', c2: '#3a3f45', pat: 'lineal', fin: 'glanz' }, Q([2.4, 0, 0], [2.8, 1.8, 5], { c: '#4f8fe0', c2: '#ffffff' })]),
  T('Bücherbrücke', 'rampe', [{ t: 'keil', p: [-15, 0, 0], s: [12, 2.6, 8], c: '#c9a26b', c2: '#6b4a22', pat: 'holz' }, Q([0, 0, 0], [18, 2.6, 11], { c: '#20518c', fin: 'glanz' }), { t: 'keil', p: [15, 0, 0], r: [0, PI, 0], s: [12, 2.6, 8], c: '#c9a26b', c2: '#6b4a22', pat: 'holz' }]),
  T('Schwungschanze', 'rampe', [{ t: 'schwung', p: [0, 0, 0], s: [11, 3.6, 7], c: '#e8432b', c2: '#f7f3ea', pat: 'streifen', fin: 'glanz' }]),
  T('Boostfeld', 'boost', [Q([0, 0, 0], [8, .1, 5], { c: '#ff6a3d', c2: '#ffe9a8', pat: 'pfeile', fin: 'licht' })]),
  T('Tintenfleck', 'oel', [{ t: 'zylinder', p: [0, 0, 0], s: [7, .06, 6], c: '#1c2b5a', fin: 'glanz' }, { t: 'zylinder', p: [3.6, 0, 1.6], s: [3, .06, 2.6], c: '#1c2b5a', fin: 'glanz' }, { t: 'zylinder', p: [-3, 0, -2.4], s: [2.6, .06, 3], c: '#1c2b5a', fin: 'glanz' }]),
  T('Honigfleck', 'klebe', [{ t: 'kuppel', p: [0, 0, 0], s: [8, .25, 7], c: '#e59a1c', fin: 'glanz' }, { t: 'kuppel', p: [3.6, 0, -2], s: [4, .2, 4], c: '#e59a1c', fin: 'glanz' }]),
  T('Pylone', 'schieb', [Q([0, 0, 0], [2.4, .3, 2.4], { c: '#22262b' }), { t: 'kegel', p: [0, .3, 0], s: [1.9, 3.2, 1.9], c: '#f0793a' }, { t: 'zylinder', p: [0, 1.5, 0], s: [1.3, .6, 1.3], c: '#f7f3ea' }], { mass: .25 }),
  T('Reifenstapel', 'schieb', [0, 1, 2].map(i => ({ t: 'ring', p: [i % 2 * .12, i * 1.05, 0], s: [3.4, 1, 3.4], c: ['#22262b', '#f4f2ec', '#22262b'][i] })), { mass: 1.2 }),
  T('Bande', 'fest', [Q([0, 0, 0], [16, 1.8, 1], { c: '#e8432b', c2: '#f7f3ea', pat: 'streifen', fin: 'glanz' })]),
  T('Zieltor', 'fest', [Q([0, 0, 7], [1, 7, 1], { c: '#22262b' }), Q([0, 0, -7], [1, 7, 1], { c: '#22262b' }), Q([0, 6, 0], [1.2, 2, 15.4], { c: '#f7f3ea', c2: '#22262b', pat: 'karo' })]),
  T('Klebebandrolle', 'fest', [{ t: 'ring', p: [0, 0, 0], s: [8, 2, 8], c: '#c98f4a', fin: 'glanz' }]),
];
