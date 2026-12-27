// Aus einem Bauplan (reines JSON) wird ein fertiges Auto. Spiel und Werkstatt nutzen dieselbe Datei.
import * as THREE from '../lib/three.module.min.js';
import { MOTOREN } from './motor.js?v=0.15';
import * as P from './parts.js?v=0.15';
import { PAKETE } from './pakete.js?v=0.15';

export const CATEGORIES = [
  { key: 'front', name: 'Front', list: P.FRONTS, body: true }, { key: 'mid', name: 'Mittelteil', list: P.MIDS, body: true }, { key: 'rear', name: 'Heck', list: P.REARS, body: true }, { key: 'roof', name: 'Dach', list: P.ROOFS },
  { key: 'head', name: 'Scheinwerfer', list: P.HEADS }, { key: 'tail', name: 'Rücklichter', list: P.TAILS }, { key: 'fender', name: 'Radhäuser', list: P.FENDERS },
  { key: 'wheel', name: 'Räder', list: P.WHEELS }, { key: 'exhaust', name: 'Auspuff', list: P.EXHAUSTS }, { key: 'spoiler', name: 'Spoiler', list: P.SPOILERS },
];
export const STATS = [
  { key: 'power', name: 'Leistung', lo: 'gemütlich', hi: 'Rakete', budget: true }, { key: 'grip', name: 'Grip', lo: 'rutschig', hi: 'klebt', budget: true }, { key: 'steer', name: 'Lenkung', lo: 'träge', hi: 'zackig', budget: true },
  { key: 'weight', name: 'Gewicht', lo: 'leicht', hi: 'schwer' }, { key: 'drift', name: 'Driftwinkel', lo: 'brav', hi: 'quer' },
];
export const BUDGET = 15;
export const TINTS = P.TINTS, REGLER = P.REGLER, reglerFuer = P.reglerFuer, hatDach = P.hatDach;
const PARTS = ['front', 'mid', 'rear', 'head', 'tail', 'fender', 'wheelF', 'wheelR', 'exhaust', 'spoiler', 'roof'];
const BODY = new Set(['front', 'mid', 'rear']);
const LISTS = { front: P.FRONTS, mid: P.MIDS, rear: P.REARS, head: P.HEADS, tail: P.TAILS, fender: P.FENDERS, wheelF: P.WHEELS, wheelR: P.WHEELS, exhaust: P.EXHAUSTS, spoiler: P.SPOILERS, roof: P.ROOFS };
export const nimm = P.nimm;
export const catOf = key => key.startsWith('wheel') ? 'wheel' : key;
export const isBody = key => BODY.has(key);
const num = (v, a, b, d) => Number.isFinite(+v) && v !== null ? Math.min(b, Math.max(a, +v)) : d;
const col = (v, d) => /^#[0-9a-f]{6}$/i.test(v) ? v : d;

// Grenzen, damit nichts abfällt oder im Boden versinkt
export const LIMITS = { bodyS: [.75, 1.35], midH: [.55, 1.6], s: [.5, 1.8], p: 1.2, r: Math.PI / 2, wheelS: [.78, 1.32], wheelW: [.6, 1.7], wheelP: .4, ride: [-.14, .5] };

export function normalize(o = {}) {
  const parts = {};
  for (const k of PARTS) {
    const q = o.parts?.[k] || {}, id = LISTS[k].some(x => x.id === q.id) ? q.id : LISTS[k][0].id, w = k.startsWith('wheel'), L = LIMITS;
    parts[k] = {
      id,
      s: [0, 1, 2].map(i => { const [a, b] = k === 'mid' && i === 1 ? L.midH : BODY.has(k) ? L.bodyS : w ? (i === 2 ? L.wheelW : L.wheelS) : L.s; return num(q.s?.[i], a, b, 1); }),
      p: [0, 1, 2].map(i => BODY.has(k) ? 0 : num(q.p?.[i], w ? -L.wheelP : -L.p, w ? L.wheelP : L.p, 0)),
      r: [0, 1, 2].map(i => BODY.has(k) || w ? 0 : num(q.r?.[i], -L.r, L.r, 0)),
    };
    if (w) parts[k].s[1] = parts[k].s[0];
    if (q.c) { const c = col(q.c); if (c) parts[k].c = c; }
    if (BODY.has(k) && Array.isArray(q.f)) { const f = P.REGLER[k].map((_, i) => Math.round(num(q.f[i], -1, 1, 0) * 100) / 100 || 0); if (f.some(v => v)) parts[k].f = f; } // Formregler nur, wenn einer verstellt ist
  }
  const c = o.color || {}, st = o.stats || {}, stats = {};
  for (const s of STATS) stats[s.key] = Math.round(num(st[s.key], s.budget ? 1 : 0, 10, 5));
  while (stats.power + stats.grip + stats.steer > BUDGET) { const k = ['power', 'grip', 'steer'].sort((a, b) => stats[b] - stats[a])[0]; stats[k]--; }
  return {
    v: 1, name: String(o.name ?? 'Neues Auto').slice(0, 24) || 'Neues Auto', parts, ride: num(o.ride, ...LIMITS.ride, 0),
    color: { body: col(c.body, '#e8432b'), second: col(c.second, '#f7f3ea'), rim: col(c.rim, '#d9dde2'), glass: col(c.glass, '#10181f') },
    finish: ['glanz', 'metallic', 'matt'].includes(o.finish) ? o.finish : 'glanz',
    stripe: ['kein', 'mitte', 'doppel', 'seite', 'dach'].includes(o.stripe) ? o.stripe : 'kein',
    number: String(o.number ?? '').replace(/[^0-9A-Z]/gi, '').slice(0, 2).toUpperCase(), stats,
    ...P.TINTS.some(t => t.id === o.glas) && o.glas !== 'dunkel' ? { glas: o.glas } : {},
    ...MOTOREN.some(m => m.id === o.motor) ? { motor: o.motor } : {}, // fehlt er, entscheidet motorId() in motor.js
  };
}

// Autocode: kompakter Text zum Kopieren und Einfügen
export const encode = car => 'TD1.' + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(normalize(car))))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export function decode(text) {
  const m = String(text).trim().match(/TD1\.([\w-]+)/); if (!m) return null;
  try { return normalize(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))))); } catch { return null; }
}

// ---------- Lack ----------
function paintCanvas(car, info) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d'), X = x => (x / 8 + .5) * 1024, Z = z => (z / 4 + .5) * 512, sec = car.color.second;
  g.fillStyle = car.color.body; g.fillRect(0, 0, 1024, 512); g.fillStyle = sec;
  if (car.stripe === 'mitte') g.fillRect(0, Z(-.36), 1024, Z(.36) - Z(-.36));
  if (car.stripe === 'doppel') for (const z of [-.5, .14]) g.fillRect(0, Z(z), 1024, Z(.36) - Z(0));
  if (car.stripe === 'seite') g.fillRect(0, Z(.42), 1024, Z(.86) - Z(.42));
  if (car.number) {
    const x = X(info.numX), y = Z(0), r = info.numR * 128;
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#15171a'; g.stroke();
    g.save(); g.translate(x, y); g.rotate(Math.PI / 2); g.fillStyle = '#15171a'; g.font = `800 ${r * (car.number.length > 1 ? 1.15 : 1.4)}px "Bricolage", system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(car.number, 0, r * .06); g.restore();
  }
  return c;
}
const FIN = { glanz: { roughness: .34, metalness: 0, clearcoat: 1, clearcoatRoughness: .06 }, metallic: { roughness: .36, metalness: .62, clearcoat: 1, clearcoatRoughness: .08 }, matt: { roughness: .72, metalness: .05, clearcoat: 0 } };
const M = (o, C = THREE.MeshStandardMaterial) => new C(o);
let shared;
const common = () => shared ??= {
  under: M({ color: '#15171a', roughness: .9 }), inside: M({ color: '#1b1d21', roughness: .85 }), black: M({ color: '#16181b', roughness: .55 }), plastic: M({ color: '#26292d', roughness: .75 }),
  trim: M({ color: '#33373c', roughness: .45, metalness: .3 }), dark: M({ color: '#0e0f11', roughness: .8 }), seam: M({ color: '#101214', roughness: 1, transparent: true, opacity: .75 }),
  grille: M({ color: '#1a1c1f', roughness: .5, metalness: .4 }), chrome: M({ color: '#e9edf1', roughness: .12, metalness: 1 }), rubber: M({ color: '#1c1d1f', roughness: .92 }), seat: M({ color: '#8a4b2d', roughness: .7 }),
  lamp: M({ color: '#f4f8ff', roughness: .12, metalness: .1, emissive: '#cfe0ff', emissiveIntensity: .35 }), lampY: M({ color: '#ffe48a', roughness: .15, emissive: '#ffcf4a', emissiveIntensity: .35 }),
  red: M({ color: '#c81e1e', roughness: .18, emissive: '#ff1a1a', emissiveIntensity: .28 }), amber: M({ color: '#f29a1f', roughness: .2, emissive: '#ff8a00', emissiveIntensity: .2 }), plate: M({ color: '#f5f5f0', roughness: .6 }), vinyl: M({ color: '#1d1e21', roughness: .7 }), stift: M({ color: '#f2b705', roughness: .45 }),
};

// Scheiben: dunkel ist deckend, klar und leicht lassen ins Auto schauen, verspiegelt und schillernd nehmen die Scheibenfarbe auf
function scheibe(car) {
  const g = car.color.glass, c = new THREE.Color(g), dunkel = c.r * .3 + c.g * .59 + c.b * .11 < .05, { glas } = car, offen = P.TINTS.find(t => t.id === glas)?.offen;
  if (offen) return M({ color: glas === 'klar' ? c.lerp(new THREE.Color('#cfe6ee'), dunkel ? .8 : .55) : c, roughness: .04, metalness: .2, envMapIntensity: 2.2, transparent: true, opacity: offen });
  if (glas === 'spiegel') { const f = dunkel ? '#a9bccb' : g; return M({ color: f, roughness: .07, metalness: .95, envMapIntensity: 2.6, emissive: f, emissiveIntensity: .13 }); }
  if (glas === 'schiller') { // Farbverlauf rund um die Scheibenfarbe, längs über das Auto gelegt
    const k = document.createElement('canvas'), x = (k.width = 128, k.height = 4, k.getContext('2d')), v = x.createLinearGradient(20, 0, 108, 0), h = new THREE.Color(dunkel ? '#6a3fd6' : g); for (let i = 0; i <= 6; i++) v.addColorStop(i / 6, '#' + h.clone().offsetHSL((i / 3 - 1) * .2, .1, 0).getHexString());
    x.fillStyle = v; x.fillRect(0, 0, 128, 4); const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; const m = M({ map: t, roughness: .08, metalness: .8, envMapIntensity: 2.4, emissive: '#fff', emissiveMap: t, emissiveIntensity: .22 }); m.addEventListener('dispose', () => t.dispose()); return m;
  }
  return M({ color: g, roughness: .06, metalness: .35, envMapIntensity: 1.3 });
}

/** Baut das Auto. Rückgabe: { group, body, wheels, parts, dims, auspuff, setSteer, spin, dispose } – Fahrbahn liegt bei y = 0.
 *  auspuff: Rohrenden als [{ x, y, z, dx, dy, dz }] in Koordinaten von group (Nase +x), leer beim E-Auto. */
export function buildCar(input, { shadows = true } = {}) {
  const car = normalize(input), S = P.buildShell(car), C = common(), own = [], parts = {};
  const group = new THREE.Group(), body = new THREE.Group(); group.add(body); body.position.set(S.shift, S.ride, 0);
  const keep = m => (own.push(m), m);
  const dach = P.hatDach(car.parts.mid.id), dachteil = dach && car.parts.roof.id !== 'kein', vorn = S.front - S.gx0; // Startnummer auf dem Dach, sonst auf der Haube
  const platz = dach && !dachteil ? [S.cab(1).c, Math.min(.62, S.cab(1).a * .82, S.cab(1).h * .72)] : S.M.vor ? [S.front - vorn * .55, Math.min(.5, vorn * .3)] : [S.xf + S.Lf * .4, .5];
  const tex = keep(new THREE.CanvasTexture(paintCanvas(car, { numX: platz[0], numR: platz[1] })));
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const Phys = o => keep(M({ ...FIN[car.finish], ...o }, THREE.MeshPhysicalMaterial));
  const paint = Phys({ map: tex }), solid = Phys({ color: car.color.body }), glass = keep(scheibe(car)), rim = keep(M({ color: car.color.rim, roughness: .28, metalness: .75 }));
  const clear = keep(M({ color: '#bcd6df', roughness: .05, metalness: .1, transparent: true, opacity: .32, side: THREE.DoubleSide }));
  if (S.M.open && car.glas) { const o = P.TINTS.find(t => t.id === car.glas).offen; clear.color.copy(glass.color); clear.opacity = o ?? .86; clear.metalness = glass.metalness; }
  const mats = { ...C, paint, paintSolid: solid, mirror: solid, glass, clear, rim, dach: car.stripe === 'dach' ? Phys({ color: car.color.second }) : paint };
  const tint = {};
  const matFor = (key, m) => {
    const c = car.parts[key]?.c;
    if (c && (m === 'paint' || m === 'dach' || m === 'paintSolid' || m === 'plastic' || m === 'mirror')) return tint[key] ??= Phys({ color: c });
    if (c && m === 'rim') return tint[key + 'r'] ??= keep(M({ color: c, roughness: .28, metalness: .75 }));
    return mats[m] || C.black;
  };
  const meshes = (geos, key, into) => { for (const m in geos) { const mesh = new THREE.Mesh(geos[m], matFor(key, m)); mesh.castShadow = shadows && m !== 'clear' && m !== 'seam'; mesh.receiveShadow = shadows; mesh.userData.part = key; into.add(mesh); own.push(geos[m]); } return into; };

  // Karosserie
  for (const src of [S.b.build(), S.lay.build()]) for (const tag in src) {
    const key = tag === 'glass' || tag === 'x' ? 'mid' : tag, g = parts[key]?.obj || new THREE.Group();
    if (!parts[key]) { parts[key] = { obj: g, body: true }; body.add(g); }
    meshes(src[tag], key, g);
  }
  // Anbauteile: Anker (sitzt am Blech) → adj (Verschiebung, Drehung, Größe aus dem Editor) → Form
  const mount = (key, builder, x, y, z, { mirror = true, yaw = 0, tilt = 0, parent = body } = {}) => {
    const q = car.parts[key], sideG = new THREE.Group(), anchor = new THREE.Group(), adj = new THREE.Group(), shape = new THREE.Group();
    anchor.position.set(x, y, z); adj.position.fromArray(q.p); adj.rotation.set(...q.r); adj.scale.fromArray(q.s); shape.rotation.set(0, yaw, tilt, 'YXZ');
    sideG.add(anchor); anchor.add(adj); adj.add(shape); const geos = builder.build(); if (geos.x) meshes(geos.x, key, shape); parent.add(sideG);
    const e = parts[key] ??= { obj: adj, adjs: [] }; e.adjs.push(adj);
    if (mirror) { const other = sideG.clone(); other.scale.z = -1; parent.add(other); e.adjs.push(other.children[0].children[0]); }
    return adj;
  };
  const q = car.parts, bend = (y, z, s) => { const a = S.faceX(y, z - .12, s), b = S.faceX(y, z + .12, s); return Math.atan2(a - b, .24); };
  const lean = (y, z, s) => { const a = S.faceX(y - .07, z, s), b = S.faceX(y + .07, z, s); return Math.max(-.6, Math.min(.6, Math.atan2(a - b, .14) * s)) * s; };

  const hy = S.lift(S.F.lamp.y, 1), hz = S.F.lamp.z * S.wideF, pop = q.head.id === 'klapp';
  if (pop) { const x = S.front - S.Lf * .2, y = S.castY(x, hz) ?? 1.1; mount('head', P.headlight('klapp'), x, y - .06, hz); }
  else mount('head', P.headlight(q.head.id), S.faceX(hy, hz, 1), hy, hz, { yaw: -bend(hy, hz, 1) * .8, tilt: lean(hy, hz, 1) * .7 });
  const ty = S.lift(S.R.lamp.y, -1), tz = S.R.lamp.z * S.wideR;
  mount('tail', P.taillight(q.tail.id), S.faceX(ty, tz, -1), ty, tz, { yaw: -bend(ty, tz, -1) * .8, tilt: lean(ty, tz, -1) * .7 });

  // Radhäuser und Räder
  const f = P.FENDERS.find(x => x.id === q.fender.id), wheels = [];
  for (const [key, ax, r, name] of [['wheelF', S.axF, S.rF, 'front'], ['wheelR', S.axR, S.rR, 'rear']]) {
    const cy = r - S.ride, half = S.sec(ax).w, sideZ = (x, y) => { const s = S.sec(ax + x); return s.w * (y > s.belt - .1 ? .985 : 1); };
    if (f.ext) mount('fender', P.fender(q.fender.id, r + .085, sideZ, S.sec(ax).sill, cy, x => S.sec(ax + x).belt, q[name].f?.[1] < 0 ? name === 'front' ? [-9, S.front - S.bogF * .9 - ax] : [S.back + S.bogR * .9 - ax, 9] : undefined), ax, cy, 0);
    const wd = .52 * q[key].s[2], z = half + f.ext * .82 - wd / 2 - .035 + q[key].p[2];
    const geos = P.wheel(q[key].id).build();
    for (const s of [1, -1]) {
      const st = new THREE.Group(), sp = new THREE.Group(); st.position.set(ax + S.shift, r + q[key].p[1], s * z); st.add(sp);
      const side = new THREE.Group(); side.scale.set(r, r, s * wd); sp.add(side); if (geos.x) meshes(geos.x, key, side);
      group.add(st); wheels.push({ steer: st, spin: sp, front: name === 'front', r });
      if (s > 0) parts[key] = { obj: st };
    }
  }

  // Auspuff
  const id = q.exhaust.id, e = { mitte: 'mitte', einzeln: 'einzel', beidseitig: 'doppel' }[P.extra('exhaust', id)?.platz] || id, back = S.back; // e: Einbauort
  if (e === 'seite') mount('exhaust', P.exhaust(id), (S.axF + S.axR) / 2, .4, S.sec(0).w + .04);
  else if (e === 'hoch') mount('exhaust', P.exhaust(id), S.xr - .1 - Math.max(0, S.xr - S.gx1) * .0, 1.3, S.sec(S.xr).w * .99);
  else if (e === 'mitte') mount('exhaust', P.exhaust(id), S.faceX(.6, 0, -1) - .02, .52, 0, { mirror: false });
  else if (e !== 'kein') mount('exhaust', P.exhaust(id), S.faceX(.62, .9 * S.wideR, -1) - .02, .5, .88 * S.wideR, { mirror: e !== 'einzel' });

  const auspuff = [];
  if (parts.exhaust) { // Lage der Rohrenden samt Verschiebung und Drehung aus dem Editor
    const enden = P.rohrenden(id), p = new THREE.Vector3(), d = new THREE.Vector3(); group.updateMatrixWorld(true);
    for (const adj of parts.exhaust.adjs) for (const [x, y, z, dx, dy, dz] of enden) { p.set(x, y, z).applyMatrix4(adj.matrixWorld); d.set(dx, dy, dz).transformDirection(adj.matrixWorld); auspuff.push({ x: p.x, y: p.y, z: p.z, dx: d.x, dy: d.y, dz: d.z }); }
  }

  // Spoiler
  const half = S.sec(back + .2).w, voll = S.M.ende && !S.R.bed; // voll: Dach bis ganz hinten, dann sitzen auch Heckspoiler oben
  if (dachteil) { const c = S.cab(1), x = (c.f + c.k) / 2, y0 = S.castY(x, 0) ?? S.yr; mount('roof', P.dachteil(q.roof.id, { L: c.a, B: c.h, h: (u, v) => (S.castY(x + u, v) ?? y0 - .09) - y0 }), x, y0, 0, { mirror: false }); }
  if (q.spoiler.id === 'dach' && dach) { const c = S.cab(1); mount('spoiler', P.spoiler('dach', c.h), c.k - .06, (S.M.fall ? S.castY(c.k + .1, 0) - .07 : S.yr) + .05, 0, { mirror: false }); }
  else if (q.spoiler.id !== 'kein' && voll) { const id = q.spoiler.id, x = S.rx1 + (id === 'lippe' || id === 'buerzel' || P.extra('spoiler', id)?.platz === 'kante' ? .1 : .36); mount('spoiler', P.spoiler(id, S.cab(1).h), x, (S.castY(x, 0) ?? S.yr) - .03, 0, { mirror: false }); }
  else if (q.spoiler.id !== 'kein') { const id = q.spoiler.id === 'dach' ? 'lippe' : q.spoiler.id, x = back + (id === 'lippe' || id === 'buerzel' || P.extra('spoiler', id)?.platz === 'kante' ? .2 : .42); mount('spoiler', P.spoiler(id, half), x, (S.R.bed ? S.sec(x).belt + .02 : S.castY(x, 0) ?? 1.3) - .03, 0, { mirror: false }); }

  const dims = { length: S.front - S.back, width: 2 * Math.max(...wheels.map(w => Math.abs(w.steer.position.z))) + .5, height: Math.max(S.roofY, 1.6) + S.ride, wheelbase: S.axF - S.axR, front: S.front + S.shift, back: S.back + S.shift };
  return {
    car, group, body, wheels, parts, dims, auspuff,
    setSteer(a) { for (const w of wheels) if (w.front) w.steer.rotation.y = a; },
    spin(a) { for (const w of wheels) w.spin.rotation.z = -a * wheels[0].r / w.r; },
    dispose() { group.removeFromParent(); for (const o of own) o.dispose(); },
  };
}

// ---------- Fertige Autos zum Loslegen ----------
const mk = (name, ids, extra = {}) => normalize({ name, parts: Object.fromEntries(Object.entries({ wheelF: ids.wheel, wheelR: ids.wheel, ...ids }).filter(([k]) => k !== 'wheel').map(([k, v]) => [k, typeof v === 'string' ? { id: v } : v])), ...extra });
export const PRESETS = [
  mk('Radiergummi', { front: 'klassik', mid: 'coupe', rear: 'fliess', head: 'rund', tail: 'rund', fender: 'rund', wheel: 'fuenf', exhaust: 'mitte', spoiler: 'buerzel' }, { color: { body: '#e8432b', second: '#fff6e6', rim: '#e3e6ea', glass: '#10181f' }, stripe: 'doppel', number: '7', stats: { power: 5, grip: 5, steer: 5, weight: 4, drift: 6 }, motor: 'sauger' }),
  mk('Tackernadel', { front: 'keil', mid: 'chop', rear: 'lang', head: 'klapp', tail: 'band', fender: 'breit', wheel: 'tief', exhaust: 'vier', spoiler: 'gt' }, { color: { body: '#f2b705', second: '#17181a', rim: '#f5f5f5', glass: '#0c1116' }, stripe: 'mitte', number: '23', stats: { power: 7, grip: 4, steer: 4, weight: 4, drift: 8 }, motor: 'turbo' }),
  mk('Locher', { front: 'muscle', mid: 'coupe', rear: 'stufe', head: 'doppel', tail: 'drei', fender: 'lippe', wheel: 'stahl', exhaust: 'seite', spoiler: 'lippe' }, { color: { body: '#1f4fa3', second: '#ffffff', rim: '#c9ced4', glass: '#0d1318' }, stripe: 'doppel', stats: { power: 8, grip: 3, steer: 4, weight: 8, drift: 7 }, motor: 'v8' }),
  mk('Büroklammer', { front: 'kompakt', mid: 'kompakt', rear: 'steil', head: 'rallye', tail: 'hoch', fender: 'niet', wheel: 'rallye', exhaust: 'einzel', spoiler: 'dach' }, { color: { body: '#f4f2ec', second: '#1a9c8c', rim: '#ffffff', glass: '#12191f' }, stripe: 'seite', number: '4', stats: { power: 4, grip: 6, steer: 5, weight: 2, drift: 4 }, motor: 'sauger' }),
  mk('Kaffeefahrt', { front: 'bullig', mid: 'limousine', rear: 'pritsche', head: 'eckig', tail: 'hoch', fender: 'offroad', wheel: 'rallye', exhaust: 'hoch', spoiler: 'kein' }, { ride: .22, color: { body: '#2e7d5b', second: '#f3e3c3', rim: '#e0c48a', glass: '#10181f' }, stripe: 'dach', stats: { power: 5, grip: 7, steer: 3, weight: 9, drift: 3 }, motor: 'v8' }),
  mk('Sommerpause', { front: 'gt', mid: 'roadster', rear: 'stufe', head: 'mandel', tail: 'rund', fender: 'lippe', wheel: 'fein', exhaust: 'doppel', spoiler: 'kein' }, { color: { body: '#7fd0d6', second: '#ffffff', rim: '#eef1f4', glass: '#10181f' }, finish: 'metallic', stats: { power: 5, grip: 4, steer: 6, weight: 1, drift: 6 }, motor: 'sauger' }),
  mk('Hauspost', { front: { id: 'kompakt', f: [.35, -.5] }, mid: { id: 'bus', f: [-.35, 0, 0, 0, .3] }, rear: { id: 'kombi', f: [0, -.4] }, head: 'rund', tail: 'hoch', fender: 'lippe', wheel: { id: 'stahl', s: [.94, .94, 1] }, exhaust: 'einzel', spoiler: 'kein', roof: 'traeger' }, { ride: .06, color: { body: '#1a9c8c', second: '#f7f0dc', rim: '#f7f0dc', glass: '#10181f' }, stripe: 'dach', glas: 'klar', stats: { power: 4, grip: 6, steer: 5, weight: 8, drift: 3 }, motor: 'sauger' }),
  mk('Füllfeder', { front: { id: 'klassik', s: [1.08, 1, .94], f: [.25, .7] }, mid: { id: 'oldtimer', f: [-.4, .2, 0, .1, 0] }, rear: { id: 'fliess', f: [-.55, 0] }, head: { id: 'rund', s: [1.1, 1.1, 1.1] }, tail: 'rund', fender: 'wulst', wheel: { id: 'stahl', s: [1.12, 1.12, .78] }, exhaust: 'einzel', spoiler: 'kein' }, { ride: .06, color: { body: '#1c2742', second: '#c9a45a', rim: '#d9bd7a', glass: '#1a2026' }, finish: 'metallic', glas: 'leicht', stats: { power: 6, grip: 4, steer: 5, weight: 7, drift: 6 }, motor: 'sauger' }),
  mk('Umzugskarton', { front: { id: 'bullig', s: [.92, .96, 1], f: [0, -.8] }, mid: { id: 'wuerfel', s: [.95, 1, 1] }, rear: { id: 'steil', f: [0, -.5] }, head: 'eckig', tail: 'hoch', fender: 'schutz', wheel: { id: 'scheibe', s: [.96, .96, 1.05] }, exhaust: 'einzel', spoiler: 'kein', roof: 'korb' }, { ride: .1, color: { body: '#c08a4e', second: '#f3e6cf', rim: '#f3e6cf', glass: '#10181f' }, finish: 'matt', stripe: 'mitte', stats: { power: 3, grip: 6, steer: 6, weight: 5, drift: 2 }, motor: 'v8' }),
  mk('Feierabend', { front: { id: 'gt', f: [-.4, -.2] }, mid: { id: 'targa', f: [.35, 0, -.2, 0, 0] }, rear: { id: 'fastback', f: [.35, -.2] }, head: 'mandel', tail: 'band', fender: 'rund', wheelF: { id: 'fuenf', s: [.98, .98, 1.1] }, wheelR: { id: 'fuenf', s: [1.04, 1.04, 1.3] }, exhaust: 'doppel', spoiler: 'lippe' }, { ride: -.05, color: { body: '#f0793a', second: '#3a1f1a', rim: '#f1ede4', glass: '#10181f' }, finish: 'metallic', stats: { power: 6, grip: 4, steer: 5, weight: 3, drift: 7 }, motor: 'sauger' }),
  mk('Reißzwecke', { front: { id: 'schaufel', s: [1.02, 1, 1.06], f: [-.8, .35] }, mid: { id: 'prototyp', f: [.3, .4, 0, 0, .3] }, rear: { id: 'lang', s: [1.04, 1, 1.06], f: [-.3, .2] }, head: 'schlitz', tail: 'band', fender: 'balken', wheelF: { id: 'aero', s: [.98, .98, 1.25] }, wheelR: { id: 'aero', s: [1.08, 1.08, 1.5] }, exhaust: 'mitte', spoiler: 'gt' }, { ride: -.07, color: { body: '#f4f2ec', second: '#e2342b', rim: '#e2342b', glass: '#f2b705' }, stripe: 'doppel', number: '1', glas: 'spiegel', stats: { power: 7, grip: 5, steer: 3, weight: 1, drift: 5 }, motor: 'v8' }),
  mk('Aktenkoffer', { front: { id: 'chromnase', s: [1.05, 1, 1], f: [.3, .3] }, mid: { id: 'hardtop', f: [-.2, -.5, .1, .1, 0] }, rear: { id: 'koffer', s: [1.05, 1, 1], f: [.1, .7] }, head: 'doppel', tail: 'drei', fender: 'lippe', wheel: { id: 'stahl', s: [1, 1, 1.15] }, exhaust: 'doppel', spoiler: 'kein' }, { ride: .02, color: { body: '#5b1f2b', second: '#e9dcc3', rim: '#d5d9de', glass: '#10181f' }, finish: 'metallic', stats: { power: 8, grip: 3, steer: 4, weight: 9, drift: 8 }, motor: 'v8' }),
  mk('Überstunde', { front: { id: 'klappkeil', s: [1, 1, 1.03], f: [-.3, .1] }, mid: { id: 'langdach', s: [1, .84, 1], f: [.5, .2, .3, .2, -.2] }, rear: { id: 'turbolader', f: [.3, -.2] }, head: 'led', tail: 'blitz', fender: 'breit', wheelF: { id: 'klinge', s: [1, 1, 1.15] }, wheelR: { id: 'klinge', s: [1.06, 1.06, 1.35] }, exhaust: 'vier', spoiler: 'entenschwanz' }, { ride: -.07, color: { body: '#2b2e36', second: '#8b5cf6', rim: '#8b5cf6', glass: '#10181f' }, finish: 'matt', glas: 'schiller', stats: { power: 7, grip: 3, steer: 5, weight: 4, drift: 10 }, motor: 'turbo' }),
  mk('Drehstuhl', { front: { id: 'bagger', s: [.9, .95, 1], f: [0, -.8] }, mid: { id: 'kaefig', f: [.2, .2, 0, .2] }, rear: { id: 'pritsche', s: [.85, 1, 1], f: [0, -.6] }, head: 'vierauge', tail: 'block', fender: 'offroad', wheelF: { id: 'rallye', s: [1.2, 1.2, 1.3] }, wheelR: { id: 'rallye', s: [1.26, 1.26, 1.45] }, exhaust: 'hoch', spoiler: 'kein', roof: 'lampen' }, { ride: .4, color: { body: '#8fbf3f', second: '#22262b', rim: '#f2b705', glass: '#10181f' }, stripe: 'mitte', stats: { power: 5, grip: 7, steer: 3, weight: 4, drift: 5 }, motor: 'v8' }),
];
PRESETS.push(...PAKETE.flatMap(p => p.autos || []).map(normalize));
export function randomCar() {
  const r = a => a[Math.random() * a.length | 0], id = k => k === 'roof' && Math.random() < .65 ? 'kein' : r(LISTS[k]).id, w = id('wheelF'), form = k => Math.random() < .6 ? { f: P.REGLER[k].map(() => Math.random() * 1.4 - .7) } : {};
  const bodies = ['#e8432b', '#f2b705', '#1f4fa3', '#2e7d5b', '#f4f2ec', '#22262b', '#7fd0d6', '#f0793a', '#d64f86', '#6b4fb3', '#8fbf3f'];
  return normalize({ name: r(['Heftklammer', 'Bleistift', 'Textmarker', 'Untersetzer', 'Klebestift', 'Lineal', 'Krümel', 'Anspitzer', 'Büroschlaf']), parts: Object.fromEntries(PARTS.map(k => [k, { id: k.startsWith('wheel') ? w : id(k), ...BODY.has(k) ? form(k) : {} }])), glas: r(['dunkel', 'dunkel', ...P.TINTS.map(t => t.id)]), motor: r(MOTOREN).id, color: { body: r(bodies), second: r(['#ffffff', '#17181a', '#f2b705', '#e8432b']), rim: r(['#d9dde2', '#ffffff', '#22262b', '#e0c48a']) }, finish: r(['glanz', 'glanz', 'metallic', 'matt']), stripe: r(['kein', 'mitte', 'doppel', 'seite', 'dach']), number: Math.random() < .5 ? String(1 + Math.random() * 98 | 0) : '' });
}
