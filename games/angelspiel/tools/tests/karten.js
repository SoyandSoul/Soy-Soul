async (name) => {
  const W = await import('/games/angelspiel/shared/world.js'), { G, vnoise: vn, createMap, encodeMap } = W;
  const PI = Math.PI, cl = (v, a, b) => Math.max(a, Math.min(b, v)), sm = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  let seed = 4711; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let m, h; // h: Höhe in Metern
  const mk = (w, d, o) => { m = createMap(w, d); Object.assign(m, o); m.camera = { yaw: o.yaw ?? 20, pitch: 44, dist: 16, fov: 35 }; h = new Float32Array(w * d); };
  const each = f => { for (let z = 0; z < m.h; z++) for (let x = 0; x < m.w; x++) f(x + 0.5, z + 0.5, z * m.w + x); };
  const at = (x, z) => cl(z | 0, 0, m.h - 1) * m.w + cl(x | 0, 0, m.w - 1), wet = (x, z) => !!m.water[at(x, z)];
  const wetNear = (x, z, r) => { for (let a = 0; a < 8; a++) if (wet(x + Math.cos(a * PI / 4) * r, z + Math.sin(a * PI / 4) * r)) return true; return wet(x, z); };
  const seg = (p, x, z) => { let best = 1e9, len = 0, L = 0, T = 0; for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1], [bx, bz] = p[i], dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz), t = cl(((x - ax) * dx + (z - az) * dz) / (l * l), 0, 1), d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d < best) { best = d; T = len + t * l; } len += l; } return { d: best, t: T / len }; };
  const flat = (cx, cz, r, y, soft = 4) => each((x, z, i) => { const k = 1 - sm(r, r + soft, Math.hypot(x - cx, z - cz)); if (k > 0) h[i] += (y - h[i]) * k; });
  const paint = (cx, cz, r, g, n = 1.2) => each((x, z, i) => { if (!m.water[i] && Math.hypot(x - cx, z - cz) < r + (vn(x * 0.4, z * 0.4, 9) - 0.5) * 2 * n) m.ground[i] = g; });
  // Weg: Höhe entlang der Punkte [x, z, y] sanft führen
  const path = (p, w, g, soft = 3) => { const ys = []; { let len = 0; const L = [0]; for (let i = 1; i < p.length; i++) { len += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); L.push(len); } p.forEach((q, i) => ys.push([L[i] / len, q[2]])); }
    each((x, z, i) => { const s = seg(p, x, z); if (s.d > w + soft) return; let y = ys[0][1]; for (let k = 1; k < ys.length; k++) if (s.t >= ys[k - 1][0]) y = ys[k - 1][1] + (ys[k][1] - ys[k - 1][1]) * cl((s.t - ys[k - 1][0]) / (ys[k][0] - ys[k - 1][0]), 0, 1);
      if (y != null) h[i] += (y - h[i]) * (1 - sm(w, w + soft, s.d)); if (g != null && !m.water[i] && s.d < w * 0.8 + (vn(x * 0.5, z * 0.5, 3) - 0.5) * 0.9) m.ground[i] = g; }); };
  const blur = n => { for (; n--;) { const q = h.slice(); each((x, z, i) => { if (m.water[i]) return; let s = 0, c = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const X = (x | 0) + a, Z = (z | 0) + b; if (X < 0 || Z < 0 || X >= m.w || Z >= m.h || m.water[Z * m.w + X]) continue; s += q[Z * m.w + X]; c++; } h[i] = s / c; }); } };
  const O = (t, x, z, r = 0, o = {}) => m.objects.push({ t, x, z, r, s: 1, ...o });
  const free = (x, z, d) => m.objects.every(o => Math.hypot(o.x - x, o.z - z) > d * 0.5 + (W.OBJECTS[o.t].radius || 0.2) + (o.t === 'tent' || o.t === 'campfire' ? 1.6 : 0));
  const keep = []; // Wege und Plätze, die frei bleiben
  const open = (x, z) => keep.every(k => k.p ? seg(k.p, x, z).d > k.r : Math.hypot(x - k.x, z - k.z) > k.r);
  const scatter = (t, n, ok, d = 1.6, sc = [0.85, 1.2], extra) => { let k = 0; for (let i = 0; i < n * 60 && k < n; i++) { const x = 1 + rnd() * (m.w - 2), z = 1 + rnd() * (m.h - 2); if (!open(x, z) || !ok(x, z, at(x, z)) || !free(x, z, d)) continue; O(t, x, z, rnd() * 6.28, { s: sc[0] + rnd() * (sc[1] - sc[0]), ...(extra ? extra() : {}) }); k++; } return k; };
  const camp = (x, z, view, extra = []) => { view += PI; const c = Math.cos(view), s = Math.sin(view), P = (t, a, b, r = 0, o) => O(t, x + a * c + b * s, z - a * s + b * c, r + view, o);
    P('tent', -2.6, 0.6, 0.5); P('campfire', 0.6, -1.5); P('chair', 2.1, -2.2, -1.1); P('chair', -0.9, -2.6, 0.6); P('cooler', -4.6, 1.8, 0.4); P('lantern', -0.9, 1.6); P('pot', 1.6, -0.6, 2); P('woodpile', -5.4, -0.6, 1.2); P('tackle', 2.6, 0.3, 0.7); P('sign', 4.4, -1.6, -0.3); P('bucket', 3.2, 1.3); P('crate', -5.6, 0.9, 0.2); for (const e of extra) P(...e); };
  const deck = (t, ax, az, bx, bz) => O(t, ax, az, Math.atan2(bx - ax, bz - az), { len: Math.round(Math.hypot(bx - ax, bz - az)) });
  const reeds = f => each((x, z, i) => { if (m.water[i] && f(x, z)) m.deco[i] |= 1; }), lilies = f => each((x, z, i) => { if (m.water[i] && f(x, z)) m.deco[i] |= 2; });
  const shoreDist = (x, z, r) => { for (let d = 1; d <= r; d++) for (let a = 0; a < 12; a++) if (!wet(x + Math.cos(a * PI / 6) * d, z + Math.sin(a * PI / 6) * d)) return d; return r + 1; };

  if (name === 'nordsee') {
    mk(80, 64, { id: 'nordsee', name: 'Nordseeküste', level: 6, waterType: 'sea', scene: 'coast', seed: 20631, light: 'morning', yaw: 14 });
    const coast = x => 25 + 3.2 * Math.sin(x * 0.095 + 0.8) + (vn(x * 0.12, 3.3, 5) - 0.5) * 5, priel = [[62, 20], [61, 29], [64, 35], [61, 41], [65, 46]];
    each((x, z, i) => { const c = coast(x), P = seg(priel, x, z), w = 2.6 - P.t * 1.3 + (vn(x * 0.3, z * 0.3, 8) - 0.5), d = z - c;
      if (d < 0 || P.d < w) { m.water[i] = 1; m.ground[i] = G.SAND; const bank = Math.exp(-(((x - 27) / 9) ** 2 + ((z - 10) / 3) ** 2)); h[i] = d < 0 ? -cl(-d * 0.16, 0, 3.4) + bank * 2.8 : 0.25; return; }
      const e = Math.min(d, (P.d - w) * 1.4), dune = sm(9, 17, d) * (1 - sm(27, 35, d)), n = vn(x * 0.13, z * 0.17, 21), n2 = vn(x * 0.3, z * 0.3, 22);
      m.ground[i] = e < 9 + n2 * 3 ? G.SAND : d < 28 + n * 6 ? G.DUNE : n2 > 0.62 ? G.HEATH : n > 0.45 ? G.MEADOW : G.LAWN; h[i] = sm(0, 9, e) * 0.35 + dune * (0.6 + n * 3.6 + n2 * 0.9) * sm(3, 10, P.d - w);
      if (z > 60.5 + n2 * 2 || (d > 24 && (x < 2.5 + n2 * 3 || x > 77 - n2 * 3))) m.ground[i] = n > 0.5 ? G.PINES : G.THICKET; });
    const cx = 36, cz = 43; flat(cx, cz, 6.5, 0.9, 5); flat(70, 38, 4.2, 4.6, 6); flat(53, 40, 4, 0.6, 4);
    path([[36, 43, 0.9], [35, 38, 0.8], [36.5, 33, 0.5], [35, 28, 0.2]], 1.9, G.SAND, 4); path([[38, 45, 0.9], [45, 45, 0.9], [51, 42, 0.6]], 1.4, G.PATH, 4); path([[36, 46, 0.9], [34, 52, 0.7], [22, 54, 0.6], [12, 50, 0.7], [10, 41, 0.8], [11, 33, 0.4]], 1.4, G.PATH, 4);
    path([[45, 46, 0.9], [54, 51, 1], [64, 52, 1.6], [73, 48, 3], [72, 42, 4.6]], 1.4, G.PATH, 4); blur(1); paint(cx, cz, 5.2, G.SAND, 1.4);
    keep.push({ p: [[36, 43], [35, 38], [36.5, 33], [35, 28]], r: 1.6 }, { p: [[38, 45], [45, 45], [51, 42]], r: 1.4 }, { p: [[36, 46], [34, 52], [22, 54], [12, 50], [10, 41], [11, 33]], r: 1.3 }, { p: [[45, 46], [54, 51], [64, 52], [73, 48], [72, 42]], r: 1.3 }, { x: cx, z: cz, r: 6.2 });
    camp(cx, cz, 0.1, [['anker', 5.4, 1.6, 0.6], ['net', 3.8, 2.4, 0.4]]);
    O('leuchtturm', 70, 38); O('fischerhuette', 53, 39, 2.6); O('barrel', 50.4, 38.2); O('crate', 50.6, 37, 0.5); O('net', 55.4, 41.6, 1); O('barrel', 55.6, 37.4); O('bench', 50.8, 41.4, 2.9); deck('dock', 58.7, 37.5, 62.6, 36.4); O('boat', 62.4, 39.8, 0.2);
    for (const [x, l] of [[7, 11], [19, 9], [46, 13], [55, 10], [73, 12]]) deck('buhne', x, coast(x) + 2.2, x + (rnd() - 0.5), coast(x) + 2.2 - l);
    for (const [x, d, k] of [[26, 6.5, 0], [28.6, 7.2, 1], [27, 9.4, 0], [40.5, 6, 1], [43, 6.6, 0], [42, 8.8, 0], [14, 7, 1], [16.4, 6.4, 0], [30.8, 5, 0]]) O(k ? 'strandkorbrot' : 'strandkorb', x, coast(x) + d, PI + (rnd() - 0.5) * 0.9);
    O('sandburg', 29.8, coast(29.8) + 3.6); O('sandburg', 41.6, coast(41.6) + 3.6, 1); O('fahne', 33, coast(33) + 5.5); O('fahne', 38.6, coast(38.6) + 5.8); O('bench', 67.2, 34.6, 2.7); O('lantern', 38.2, 36); O('lantern', 33.2, 34); O('sign', 38.6, 47.6, 0.5); O('boat', 21.6, coast(21.6) - 2.5, 1.2); O('boje', 34, 8); O('boje', 51, 6); O('boje', 14, 9);
    for (let z = 31.5; z < 39; z += 1.45) { O('duenenzaun', 38.7 - (z > 36 ? 0.9 : 0), z, PI / 2 + 0.06); O('duenenzaun', 32.7 + (z > 36 ? 0.2 : 0), z + 0.4, PI / 2 - 0.05); }
    scatter('treibholz', 7, (x, z) => z - coast(x) > 1.5 && z - coast(x) < 6 && !wet(x, z), 5); scatter('strandhafer', 70, (x, z, i) => m.ground[i] === G.DUNE, 0.9, [0.8, 1.35]); scatter('findling', 6, (x, z) => !wetNear(x, z, 1.5) && wetNear(x, z, 4) && x > 56, 3, [0.5, 0.9]); scatter('rock', 7, (x, z) => !wetNear(x, z, 1) && wetNear(x, z, 3.5), 3, [0.6, 1]);
    scatter('pine', 12, (x, z, i) => z > 50 && !wet(x, z) && m.ground[i] < 4, 3.4, [0.7, 1.1]); scatter('bush', 9, (x, z, i) => z - coast(x) > 22 && !wet(x, z), 2.4); scatter('blueberry', 6, (x, z, i) => m.ground[i] === G.HEATH, 2); scatter('waterrock', 0, (x, z) => wet(x, z) && shoreDist(x, z, 4) > 1 && shoreDist(x, z, 4) < 4 && x < 56, 5);
    reeds((x, z) => seg(priel, x, z).t > 0.62 && z > 36 && shoreDist(x, z, 2) < 2 && vn(x * 0.6, z * 0.6, 4) > 0.45);
  }
  if (name === 'bergsee') {
    mk(76, 66, { id: 'bergsee', name: 'Bergsee', level: 8, waterType: 'alpine', scene: 'mountain', seed: 90417, light: 'noon', yaw: 10 });
    const lake = (x, z) => { const a = Math.atan2(z - 28, x - 38); return Math.hypot((x - 38) / 21, (z - 28) / 12.5) + (vn(Math.cos(a) * 2 + 5, Math.sin(a) * 2 + 5, 7) - 0.5) * 0.34 + (vn(x * 0.25, z * 0.25, 2) - 0.5) * 0.07; };
    each((x, z, i) => { const l = lake(x, z), n = vn(x * 0.1, z * 0.1, 31), n2 = vn(x * 0.28, z * 0.28, 32), n3 = vn(x * 0.6, z * 0.6, 33), out = (l - 1) * 16;
      if (l < 1) { m.water[i] = 1; m.ground[i] = G.GRAVEL; h[i] = -sm(0, 0.75, 1 - l) * 3.6; return; }
      const wob = (vn(x * 0.09, z * 0.09, 77) - 0.5) * 12 + (vn(x * 0.24, z * 0.24, 78) - 0.5) * 4, north = sm(25, 8, z + wob * 0.6), side = Math.max(sm(17, 2, x + wob), sm(60, 75, x + wob)), south = sm(57, 67, z + wob * 0.7), wall = Math.min(1, Math.hypot(north, side * sm(60, 34, z + wob) * 0.95 + side * 0.28) + south * 0.35);
      h[i] = sm(0, 4, out) * 0.4 + wall * sm(0.5, 9, out) * (6.2 + n * 5 + n2 * 2.2) + (n2 - 0.3) * 0.7 * sm(2, 6, out);
      const rocky = h[i] > 4.4 + n2 * 3.2; m.ground[i] = out < 2 + n3 * 1.6 ? G.GRAVEL : h[i] > 8.6 + n3 * 1.8 + wob * 0.12 ? G.FIRN : rocky ? G.ROCK : n > 0.74 && n2 > 0.4 ? G.BEES : n2 > 0.52 ? G.MEADOW : G.LAWN; });
    // Felswand mit Wasserfall im Norden
    each((x, z, i) => { if (m.water[i]) return; const k = (1 - sm(5, 9, Math.abs(x - 40))) * sm(17.6, 14.4, z); if (k > 0) { h[i] = Math.max(h[i], k * (8.6 + vn(x * 0.4, z * 0.4, 6) * 1.2)); if (z < 18) m.ground[i] = G.ROCK; } });
    const cx = 34, cz = 48; flat(cx, cz, 6, 0.7, 5); flat(57, 47, 5, 2.6, 5); flat(66, 30, 2.6, 8.6, 5); flat(12, 40, 3, 3.4, 5);
    path([[34, 48, 0.7], [36, 43, 0.5], [39, 41, 0.3]], 1.5, G.PATH, 3.5); path([[37, 50, 0.8], [46, 51, 1.4], [54, 50, 2.6]], 1.5, G.PATH, 4); path([[59, 48, 2.6], [65, 46, 3.8], [70, 41, 5.4], [68, 36, 6.8], [65, 33, 8], [66, 30, 8.6]], 1.6, G.PATH, 4); path([[31, 49, 0.7], [22, 48, 1.2], [15, 43, 2.8], [12, 40, 3.4]], 1.5, G.PATH, 4); path([[20, 47, 1.3], [16, 36, 0.8], [15, 29, 0.6]], 1.4, null, 4);
    blur(1); paint(cx, cz, 5, G.LAWN, 1.5); paint(57, 47, 4.6, G.LAWN, 1.5); paint(66, 30, 2.6, G.ROCK, 1);
    keep.push({ p: [[34, 48], [36, 43], [39, 41]], r: 1.6 }, { p: [[37, 50], [46, 51], [54, 50]], r: 1.5 }, { p: [[59, 48], [65, 46], [70, 41], [68, 36], [65, 33], [66, 30]], r: 1.7 }, { p: [[31, 49], [22, 48], [15, 43], [12, 40]], r: 1.5 }, { p: [[20, 47], [16, 36], [15, 29]], r: 1.3 }, { x: cx, z: cz, r: 6 });
    camp(cx, cz, 0.15, [['log', 0.8, -4.2, 1.6]]);
    let wz = 18; while (!wet(40, wz)) wz += 0.25; O('wasserfall', 40, wz - 0.2, 0, { len: 8 }); O('almhuette', 57.6, 46.6, -2.6); O('woodpile', 60.6, 48.4, 0.4); O('bench', 55, 43.4, 2.9); O('barrel', 54.4, 47.8); O('lantern', 54.6, 49); O('gipfelkreuz', 66.4, 29.2, -0.8); O('bench', 64.6, 31, -1.9); O('steinmann', 11, 39); O('bench', 13.4, 39.2, 1.4); O('sign', 41, 43.6, 0.2);
    let dz = 34; while (wet(39.4, dz)) dz += 0.25; deck('dock', 39.4, dz + 0.6, 39.4, dz - 6.4); O('boat', 42, dz - 4, 2.9); let d2 = 14; while (!wet(d2, 29)) d2 += 0.25; deck('dock', d2 - 0.6, 29, d2 + 5.4, 28.4);
    scatter('findling', 16, (x, z, i) => !wet(x, z) && !wetNear(x, z, 1), 3, [0.5, 1.15]); scatter('felswand', 8, (x, z, i) => h[i] > 5 && !wetNear(x, z, 3), 5, [0.8, 1.5]); scatter('rock', 14, (x, z, i) => !wet(x, z), 2, [0.6, 1.2]); scatter('steinmann', 5, (x, z, i) => m.ground[i] === G.ROCK, 6);
    scatter('pine', 44, (x, z, i) => !wetNear(x, z, 1.5) && h[i] > 0.5 && h[i] < 6 && m.ground[i] !== G.FIRN && !(z > 41 && z < 45 && x > 28 && x < 48), 2.6, [0.8, 1.45]); scatter('latsche', 26, (x, z, i) => h[i] > 1.6 && h[i] < 8 && !wetNear(x, z, 1), 2, [0.8, 1.4]); scatter('enzian', 26, (x, z, i) => m.ground[i] < 2 || m.ground[i] === G.BEES, 1.5); scatter('blueberry', 7, (x, z, i) => m.ground[i] < 2, 2.4); scatter('fern', 5, (x, z, i) => m.ground[i] < 2, 2); scatter('waterrock', 6, (x, z) => wet(x, z) && shoreDist(x, z, 3) < 3, 6); scatter('log', 3, (x, z, i) => m.ground[i] < 2 && h[i] < 2, 4);
    each((x, z, i) => { if (!m.water[i] && (z > 63.5 || x < 1.5 || x > 74.5)) m.ground[i] = h[i] > 5 ? m.ground[i] : G.PINES; });
  }
  if (name === 'ostsee') {
    mk(84, 66, { id: 'ostsee', name: 'Ostseebucht', level: 9, waterType: 'sea', scene: 'baltic', seed: 52718, light: 'noon', yaw: 12 });
    const coast = x => 30.5 - 13 * ((x - 45) / 39) ** 2 + (vn(x * 0.13, 7.7, 5) - 0.5) * 3.2 + (x < 30 ? Math.sin(x * 0.55) * 0.9 : 0);
    const bodden = (x, z) => Math.hypot((x - 69) / 9.5, (z - 53) / 5) + (vn(x * 0.22, z * 0.22, 44) - 0.5) * 0.5;
    each((x, z, i) => { const c = coast(x), d = z - c, n = vn(x * 0.11, z * 0.11, 61), n2 = vn(x * 0.31, z * 0.31, 62), b = bodden(x, z), west = 1 - sm(26, 35, x + (n2 - 0.5) * 3);
      if (d < 0) { m.water[i] = 1; m.ground[i] = x < 28 ? G.CHALK : G.SAND; h[i] = -cl(-d * (x < 30 ? 0.24 : 0.14), 0.05, 3.6); return; }
      if (b < 1) { m.water[i] = 1; m.ground[i] = G.MOOR; h[i] = -sm(0, 0.8, 1 - b) * 1.7; return; }
      const foot = 3.4 + n2 * 1.4, top = (6.4 + n * 2.6) * west, dune = sm(7, 12, d) * (1 - sm(18, 25, d)) * (1 - west) * (0.5 + n * 2.2 + n2 * 0.6) * sm(1, 1.8, b);
      h[i] = sm(0, 6, d) * 0.4 + top * sm(foot, foot + 2.6, d) + dune + (n2 - 0.4) * 0.5 * sm(12, 18, d);
      m.ground[i] = west > 0.45 ? (d < foot + 0.4 ? (n2 > 0.55 ? G.GRAVEL : G.CHALK) : d < foot + 3.4 ? G.CHALK : n > 0.6 ? G.MEADOW : G.LAWN) : d < 8 + n2 * 2.5 ? G.SAND : d < 18 + n * 5 ? G.DUNE : b < 1.45 ? G.MEADOW : n > 0.62 ? G.HEATH : n2 > 0.52 ? G.MEADOW : G.LAWN;
      if (z > 62.5 + n2 * 2 || ((x < 2.5 + n2 * 2.5 || x > 81 - n2 * 3) && d > (west > 0.4 ? 9 : 15))) m.ground[i] = west > 0.3 ? G.FOREST : n > 0.45 ? G.PINES : G.THICKET; });
    const cx = 43, cz = 46; flat(cx, cz, 6.4, 0.9, 4.5); flat(60, 42, 3.6, 0.8, 3); flat(70, 41, 3.6, 0.9, 3); flat(17, coast(17) + 10.5, 3, 8.2, 4);
    const vx = 17, vz = coast(17) + 10.5;
    path([[43, 46, 0.9], [45, 41, 0.8], [45.5, 36, 0.5], [46, 32, 0.3]], 1.9, G.SAND, 4); path([[46, 46, 0.9], [53, 45, 0.9], [60, 44.6, 0.8], [70, 44, 0.9]], 1.4, G.PATH, 3.5); path([[60, 42, 0.8], [59, 36, 0.4], [58, 32, 0.3]], 1.5, G.SAND, 3);
    path([[40, 48, 0.9], [34, 52, 1.6], [27, 53, 3.4], [20, 48, 5.6], [15, 41, 7.4], [vx, vz, 8.2]], 1.6, G.PATH, 4.5); path([[36, 42, 0.8], [33, 36, 0.5], [29, coast(29) + 2.2, 0.3], [20, coast(20) + 1.7, 0.25], [9, coast(9) + 1.7, 0.25]], 1.2, null, 1.2);
    blur(1); paint(cx, cz, 5.2, G.LAWN, 1.4); paint(60, 42, 3.4, G.PATH, 1.2); paint(vx, vz, 2.8, G.LAWN, 0.8);
    keep.push({ p: [[43, 46], [45, 41], [45.5, 36], [46, 32]], r: 1.8 }, { p: [[46, 46], [53, 45], [60, 44.6], [70, 44]], r: 1.4 }, { p: [[60, 42], [59, 36], [58, 32]], r: 1.4 }, { p: [[40, 48], [34, 52], [27, 53], [20, 48], [15, 41], [vx, vz]], r: 1.6 }, { x: cx, z: cz, r: 6.2 }, { x: vx, z: vz, r: 2.6 });
    camp(cx, cz, 0.1, [['netzgestell', 5.6, 1.8, 1.1]]);
    deck('seebruecke', 46, coast(46) + 2.4, 46, coast(46) - 21.6); O('fahne', 42.6, coast(42.6) + 4.6); O('fahne', 49.6, coast(49.6) + 4.8); O('lantern', 43.6, 36.8); O('lantern', 47.6, 35); O('sign', 47, 43.4, 0.4);
    O('reetdachhaus', 61.4, 40, 2.9); O('reetdachhaus', 70.6, 39.6, -2.8); O('lantern', 63.4, 42.8); O('kutter', 55, coast(55) + 3.6, 2.7); O('kutter', 62.6, coast(62.6) + 3.4, -2.5); O('netzgestell', 66.4, coast(66.4) + 7, 0.5); O('netzgestell', 53, coast(53) + 7.4, -0.4); O('anker', 58.2, 39.4, 0.7); O('barrel', 64.6, 39.4); O('barrel', 65.3, 40.2); O('crate', 64.6, 41, 0.5); O('bench', 66.6, 45.6, 3.1); O('bucket', 56.6, 38.6);
    for (const [x, d, k] of [[39.5, 5.4, 0], [37, 6.4, 1], [40.6, 7.8, 1], [51.8, 5.6, 0], [35.4, 4.8, 0]]) O(k ? 'strandkorbrot' : 'strandkorb', x, coast(x) + d, PI + (rnd() - 0.5) * 0.8);
    O('sandburg', 38.4, coast(38.4) + 3); O('boat', 50.4, coast(50.4) - 2.6, 1.3); O('boje', 38, 8); O('boje', 57, 7); O('boje', 27, 6); O('bench', vx + 1.4, vz + 0.6, 3.0); O('gipfelkreuz', vx - 1.6, vz + 0.2, 0.2);
    let bz = 47; while (bz < 53 && !wet(66, bz)) bz += 0.25; deck('dock', 66, bz - 0.8, 66, bz + 3.6);
    for (const [x, d, s] of [[5, 1.4, 1.1], [12.6, 0.8, 0.9], [23.6, 0.6, 1.0], [27.4, 1.0, 0.75], [9, -2.6, 0.8]]) O('kreidefels', x, coast(x) + d, rnd() * 6, { s });
    scatter('findling', 13, (x, z) => x < 32 && wet(x, z) && shoreDist(x, z, 5) < 5, 2.4, [0.45, 0.95]); scatter('feuerstein', 30, (x, z) => x < 36 && !wet(x, z) && z - coast(x) < 4.5, 1, [0.8, 1.3]); scatter('treibholz', 5, (x, z) => !wet(x, z) && z - coast(x) > 1.2 && z - coast(x) < 5, 6);
    scatter('sanddorn', 18, (x, z, i) => !wet(x, z) && x > 32 && z - coast(x) > 7 && z - coast(x) < 19, 2.2, [0.8, 1.35]); scatter('strandhafer', 34, (x, z, i) => m.ground[i] === G.DUNE, 1, [0.8, 1.3]); scatter('windfluechter', 7, (x, z, i) => !wet(x, z) && (x > 72 || x < 28) && z - coast(x) > 8 && z - coast(x) < 15, 4, [0.9, 1.35], () => ({ r: rnd() * 0.7 - 0.5 }));
    scatter('buche', 40, (x, z, i) => x < 33 && !wet(x, z) && h[i] > 1.4 && z - coast(x) > 8.5, 2.7, [0.8, 1.35]); scatter('pine', 22, (x, z, i) => x > 34 && !wet(x, z) && z - coast(x) > 19 && bodden(x, z) > 1.15, 2.8, [0.8, 1.3]); scatter('fern', 12, (x, z, i) => x < 34 && h[i] > 1.4 && !wet(x, z) && z - coast(x) > 9, 1.6); scatter('bush', 8, (x, z, i) => !wet(x, z) && z - coast(x) > 20, 2.6); scatter('blueberry', 7, (x, z, i) => !wet(x, z) && x < 40 && z > 44, 2.2); scatter('mushrooms', 5, (x, z, i) => x < 32 && h[i] > 2 && !wet(x, z), 2.5); scatter('log', 2, (x, z, i) => x < 32 && h[i] > 2 && !wet(x, z) && z - coast(x) > 10, 5);
    reeds((x, z) => bodden(x, z) < 1.1 && shoreDist(x, z, 2) < 2 && vn(x * 0.35, z * 0.35, 72) > 0.34);
  }
  if (name === 'nebelmoor') {
    mk(72, 70, { id: 'nebelmoor', name: 'Nebelmoor', level: 5, waterType: 'pond', scene: 'moor', seed: 31337, light: 'overcast', yaw: 16 });
    const pools = [[34, 29, 13, 9, 0], [14, 22, 6.5, 5, 1], [55, 18, 8, 5.5, 2], [58, 39, 6, 7, 3], [12, 42, 5, 6.5, 4], [36, 10, 9, 4, 5]];
    each((x, z, i) => { let l = 9; for (const [px, pz, a, b, s] of pools) l = Math.min(l, Math.hypot((x - px) / a, (z - pz) / b) + (vn(x * 0.2, z * 0.2, 40 + s) - 0.5) * 0.55); const n = vn(x * 0.11, z * 0.11, 51), n2 = vn(x * 0.33, z * 0.33, 52), out = (l - 1) * 7;
      const edge = Math.min(x, m.w - x, z, m.h - z);
      if (l < 1 && edge > 3) { m.water[i] = 1; m.ground[i] = G.MOOR; h[i] = -sm(0, 0.8, 1 - l) * 2.4; return; }
      h[i] = sm(0.5, 5, out) * (n * 1.5 + n2 * 0.5 - 0.35); m.ground[i] = n > 0.6 && out > 1.5 ? G.HEATH : n2 > 0.7 && out > 2 ? G.MEADOW : G.MOOR; if (edge < 2.5 + n2 * 4) m.ground[i] = n > 0.5 ? G.THICKET : G.FOREST; });
    // Inselchen im großen Moorauge
    each((x, z, i) => { if (Math.hypot((x - 33) / 3.6, (z - 28) / 2.6) + (vn(x * 0.5, z * 0.5, 60) - 0.5) * 0.5 < 1) { m.water[i] = 0; m.ground[i] = G.HEATH; h[i] = 0.5; } });
    const cx = 35, cz = 53; flat(cx, cz, 6, 0.4, 4); flat(48, 30, 4.5, 2.4, 4.5); flat(23, 14, 4, 1.1, 4);
    path([[35, 53, 0.4], [34, 47, 0.3], [35, 41, 0.2]], 1.3, G.PATH, 3); path([[38, 54, 0.4], [48, 51, 0.5], [50, 44, 0.6], [48, 37, 1.2], [48, 31, 2.4]], 1.3, G.PATH, 3.5); path([[31, 53, 0.4], [22, 50, 0.4], [21, 40, 0.4], [20, 30, 0.5], [23, 20, 0.8], [23, 14, 1.1]], 1.3, G.PATH, 3.5); path([[48, 28, 2.4], [46, 21, 0.6], [44, 16, 0.4], [30, 16, 0.5], [24, 14, 1.1]], 1.2, null, 3.5);
    blur(1); paint(cx, cz, 4.8, G.PATH, 1.4); keep.push({ p: [[35, 53], [34, 47], [35, 41]], r: 1.3 }, { p: [[38, 54], [48, 51], [50, 44], [48, 37], [48, 31]], r: 1.3 }, { p: [[31, 53], [22, 50], [21, 40], [20, 30], [23, 20], [23, 14]], r: 1.3 }, { p: [[48, 28], [46, 21], [44, 16], [30, 16], [24, 14]], r: 1.2 }, { x: cx, z: cz, r: 6 });
    camp(cx, cz, 0.05, [['barrel', 4.6, 0.4], ['lantern', 3.4, -3.8]]);
    const run = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L; let a = 0, b = L; while (a < L && !wet(x0 + ux * a, z0 + uz * a)) a += 0.2; while (b > 0 && !wet(x0 + ux * b, z0 + uz * b)) b -= 0.2; if (b > a) deck('bohlenweg', x0 + ux * (a - 1), z0 + uz * (a - 1), x0 + ux * Math.min(L + 1, b + 1), z0 + uz * Math.min(L + 1, b + 1)); };
    run(35, 42, 33.4, 29.5); run(20, 28, 31.8, 28); run(21, 22, 13.5, 22); run(50, 42, 57.5, 40); run(20, 42, 12.5, 42); run(46, 19, 54, 18);
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; if (i !== 2) O('hinkelstein', 48 + Math.cos(a) * 3.5, 30 + Math.sin(a) * 3.5, a, { s: 0.8 + rnd() * 0.5 }); } O('campfire', 48, 30); O('lantern', 33.6, 27.2); O('toterbaum', 32, 27, 1, { s: 1.3 });
    for (const [x, z, r] of [[21, 11.5, 0.2], [23, 11, -0.1], [25, 11.8, 0.3], [21.6, 16.6, -0.2], [25.4, 16.2, 0.15], [26.6, 13.8, 0]]) O('grabkreuz', x, z, r); O('lantern', 23, 13); O('boat', 27, 33, 0.8); O('sign', 37.6, 48.6, 0.2); O('log', 38.4, 44.6, 0.5);
    const land = (x, z, i) => !wet(x, z) && !wetNear(x, z, 0.8) && m.ground[i] !== 4 && m.ground[i] !== 5;
    scatter('toterbaum', 26, land, 3, [0.8, 1.5]); scatter('birke', 30, (x, z, i) => land(x, z, i) && h[i] > 0.2, 2.6, [0.8, 1.35]); scatter('wurzel', 14, (x, z, i) => !wet(x, z) && wetNear(x, z, 2), 3, [0.8, 1.3]); scatter('wollgras', 60, (x, z, i) => !wet(x, z) && wetNear(x, z, 3) && m.ground[i] !== 4, 0.9, [0.8, 1.3]); scatter('mushrooms', 12, land, 2); scatter('fern', 14, land, 1.6); scatter('stump', 6, land, 3); scatter('bush', 8, land, 3); scatter('blueberry', 8, (x, z, i) => land(x, z, i) && m.ground[i] === G.HEATH, 2); scatter('rock', 6, land, 3, [0.6, 1]);
    scatter('waterrock', 10, (x, z) => wet(x, z) && shoreDist(x, z, 3) < 3, 5); reeds((x, z) => shoreDist(x, z, 2) < 2 && vn(x * 0.3, z * 0.3, 70) > 0.52); lilies((x, z) => shoreDist(x, z, 4) < 4 && vn(x * 0.35, z * 0.35, 71) > 0.66);
  }
  each((x, z, i) => { m.elev[i] = cl(Math.round(h[i] * 10), -60, 120); });
  // Objekte aus dem Wasser und voneinander lösen
  m.objects = m.objects.filter(o => o.x > 0.5 && o.z > 0.5 && o.x < m.w - 0.5 && o.z < m.h - 0.5);
  window.__M = m; return encodeMap(m);
}
