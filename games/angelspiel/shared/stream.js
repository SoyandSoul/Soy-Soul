// Angelspiel – Bäche: fließen als eigenes Wasser den Hang hinunter, in kleinen Stufen und Wasserfällen, dazwischen ruhige Becken zum Angeln.
// Karte: m.streams = [{ p: [[x, z], …], w: Breite in m, pool: Abstand der Becken in m (0 = keine) }]. Höhen und Becken werden daraus berechnet.
import * as THREE from 'three';
import { MARGIN, WATER_Y } from './world.js';

const STEP = 0.25, BANK = 1.5, clamp = (v, a, b) => v < a ? a : v > b ? b : v, sm = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const rnd = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };

/* Gezogene Linie glätten und in gleiche Schritte teilen */
export function resample(p, step = STEP) {
  const q = []; for (const a of p) if (!q.length || Math.hypot(a[0] - q[q.length - 1][0], a[1] - q[q.length - 1][1]) > 0.05) q.push(a); if (q.length < 2) return [];
  const at = i => q[clamp(i, 0, q.length - 1)], fine = [];
  for (let i = 0; i < q.length - 1; i++) { const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 0.12));
    for (let k = 0; k < n; k++) { const t = k / n, f = j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); fine.push([f(0), f(1)]); } }
  fine.push(q[q.length - 1]); const out = [fine[0]]; let rest = step;
  for (let i = 1; i < fine.length; i++) { let [x, z] = fine[i - 1]; const [X, Z] = fine[i]; let d = Math.hypot(X - x, Z - z); while (d >= rest && d > 0) { x += (X - x) * rest / d; z += (Z - z) * rest / d; out.push([x, z]); d = Math.hypot(X - x, Z - z); rest = step; } rest -= d; }
  return out;
}
/* Punkte der Mauslinie ausdünnen, bevor sie gespeichert werden */
export function thin(p, gap = 1.4) { const o = [p[0]]; for (const a of p) if (Math.hypot(a[0] - o[o.length - 1][0], a[1] - o[o.length - 1][1]) >= gap) o.push(a); const l = p[p.length - 1], e = o[o.length - 1]; if (Math.hypot(l[0] - e[0], l[1] - e[1]) > 0.4) o.push(l); return o.map(a => [+a[0].toFixed(2), +a[1].toFixed(2)]); }

export class Streams {
  /* ground(x, z): Gelände ohne Bach, wet(x, z): steht dort schon Wasser? */
  constructor(m, ground, wet) {
    const M = MARGIN; this.m = m; this.W = m.w + 2 * M; this.H = m.h + 2 * M; this.cells = new Map(); this.runs = []; this.pools = []; this.falls = []; this.level = new Map(); this.bed = new Set();
    (m.streams || []).forEach((s, n) => this._run(s, n, ground, wet));
  }
  get empty() { return !this.runs.length; }
  _key(x, z) { return (Math.floor(z) + MARGIN) * this.W + Math.floor(x) + MARGIN; }
  _near(x, z) { return this.cells.get(this._key(x, z)); }

  _run(s, n, ground, wet) {
    let P = resample(s.p || []); if (P.length < 8) return; const hw = clamp(s.w || 1.6, 0.8, 4) / 2, inside = a => a[0] > -MARGIN + 1 && a[1] > -MARGIN + 1 && a[0] < this.m.w + MARGIN - 1 && a[1] < this.m.h + MARGIN - 1; P = P.filter(inside); if (P.length < 8) return;
    const gAt = a => wet(a[0], a[1]) ? WATER_Y : ground(a[0], a[1]); if (gAt(P[0]) < gAt(P[P.length - 1]) - 0.05) P.reverse(); // immer von oben nach unten
    let cut = P.length; for (let i = 6; i < P.length; i++) if (wet(P[i][0], P[i][1]) && wet(P[Math.min(P.length - 1, i + 3)][0], P[Math.min(P.length - 1, i + 3)][1])) { cut = Math.min(P.length, i + 4); break; } // endet kurz hinter dem Ufer
    const mouth = cut < P.length || wet(P[P.length - 1][0], P[P.length - 1][1]); P = P.slice(0, cut); const N = P.length; if (N < 8) return;
    const dir = P.map((a, i) => { const b = P[Math.max(0, i - 2)], c = P[Math.min(N - 1, i + 2)], l = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1; return [(c[0] - b[0]) / l, (c[1] - b[1]) / l]; });
    const tgt = P.map((a, i) => { const [dx, dz] = dir[i]; if (wet(a[0], a[1])) return WATER_Y; return Math.max(WATER_Y + 0.02, Math.min(ground(a[0], a[1]), ground(a[0] - dz * hw, a[1] + dx * hw) + 0.12, ground(a[0] + dz * hw, a[1] - dx * hw) + 0.12) - 0.1); });
    // Becken: dort, wo es ringsum am flachsten ist
    const R = hw + 1.35, rs = Math.round(R / STEP), gap = s.pool === undefined ? 11 : s.pool, spots = [];
    if (gap > 0) for (let c = Math.round(gap * 0.6 / STEP); c < N - rs - (mouth ? 12 : rs * 2 + 8); c += Math.round(gap / STEP)) { let b = c, best = 1e9; for (let k = -10; k <= 10; k += 2) { const i = c + k; if (i < rs + 3 || i > N - rs - 4) continue; const e = Math.abs(tgt[i - rs] - tgt[Math.min(N - 1, i + rs)]); if (e < best) { best = e; b = i; } } if (best < 1e9 && (!spots.length || b - spots[spots.length - 1] > rs * 2 + 6)) spots.push(b); }
    if (gap > 0 && !spots.length && mouth && N > rs * 2 + 14) spots.push(Math.round(clamp(N * 0.42, rs + 3, N - rs - 10))); // kurzer Bach: ein Becken in der Mitte
    if (!mouth) spots.push(N - 1 - Math.round(rs * 0.6)); // ohne See am Ende sammelt sich das Wasser in einem Becken
    const y = new Float32Array(N), fall = new Float32Array(N); let cur = tgt[0], dropping = 0, per = 0, sp = 0;
    for (let i = 0; i < N; i++) {
      while (sp < spots.length && i > spots[sp] + rs) sp++;
      if (sp < spots.length && i >= spots[sp] - rs) { const c = spots[sp]; if (i === Math.max(0, c - rs) || y[i - 1] === undefined || !this._hold) { this._hold = Math.min(cur, tgt[Math.min(N - 1, c + Math.round(rs * 0.35))]); if (this._hold < 0.12) this._hold = Math.min(cur, 0.12); this.pools.push({ x: P[c][0], z: P[c][1], r: R, y: this._hold, run: this.runs.length, c }); } const before = cur; cur = Math.max(this._hold, cur - Math.max(0.3, (before - this._hold) / 2)); fall[i] = sm(0.05, 0.25, before - cur); y[i] = cur; dropping = 0; continue; }
      this._hold = 0; const d = cur - tgt[i];
      if (dropping > 0) { cur -= per; dropping--; fall[i] = 1; } else if (d > 0.42) { dropping = 2; per = d / 3; cur -= per; fall[i] = 1; } else if (d > 0) cur -= Math.min(d, 0.014);
      if (mouth && i > N - 8) { const b = cur; cur += (Math.min(cur, WATER_Y + 0.015) - cur) * 0.55; fall[i] = Math.max(fall[i], sm(0.05, 0.2, b - cur)); }
      y[i] = cur;
    }
    this._hold = 0; if (mouth) for (let i = N - 3; i < N; i++) y[i] = WATER_Y + 0.012;
    const run = { P, dir, y, fall, hw, N, mouth, s, n }; const id = this.runs.push(run) - 1;
    // Suchgitter: welche Stützpunkte liegen in der Nähe einer Zelle
    const reach = hw + BANK, put = (k, f) => { let c = this.cells.get(k); if (!c) this.cells.set(k, c = { a: [], p: [] }); f(c); };
    P.forEach(([x, z], i) => { const r = Math.ceil(reach + 0.8), X = Math.floor(x), Z = Math.floor(z); for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) { const q = Math.hypot(X + dx + 0.5 - x, Z + dz + 0.5 - z); if (q > reach + 0.75) continue; const k = this._key(X + dx, Z + dz); put(k, c => c.a.push(id, i)); if (q < hw + 0.55) this.bed.add(k); } });
    this.pools.forEach((p, j) => { if (p.run !== id) return; const r = Math.ceil(p.r + BANK + 0.8), X = Math.floor(p.x), Z = Math.floor(p.z); for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) { const q = Math.hypot(X + dx + 0.5 - p.x, Z + dz + 0.5 - p.z); if (q > p.r + BANK + 0.75) continue; const k = this._key(X + dx, Z + dz); put(k, c => c.p.push(j)); if (q < p.r + 0.5) this.bed.add(k); if (q < p.r * 0.9) this.level.set(k, p.y); } });
    for (let i = 1; i < N; i++) if (fall[i] > 0.6 && fall[i - 1] <= 0.6) { let e = i; while (e < N - 1 && fall[e] > 0.6) e++; const h = y[i - 1] - y[e]; if (h > 0.25) this.falls.push({ x: P[i][0], z: P[i][1], d: dir[i], hw, h, y: y[e], i: id * 1000 + i }); }
  }

  /* Gelände am Bach: Bett eintiefen, Ufer weich an den Hang anschließen */
  carve(x, z, h) {
    const c = this._near(x, z); if (!c) return h; let bd = 1e9, by = 0, bh = 1;
    for (let k = 0; k < c.a.length; k += 2) { const r = this.runs[c.a[k]], i = c.a[k + 1], d = Math.hypot(x - r.P[i][0], z - r.P[i][1]) - r.hw; if (d < bd - 1e-4) { bd = d; by = r.y[i]; bh = r.hw; } }
    let pd = 1e9, py = 0, pr = 1; for (const j of c.p) { const p = this.pools[j], d = Math.hypot(x - p.x, z - p.z) - p.r; if (d < pd) { pd = d; py = p.y; pr = p.r; } }
    if (pd < 0) { const k = (pd + pr) / pr; return py + 0.06 - 1.05 * (1 - Math.pow(k, 3)); }
    if (bd < 0) { const k = (bd + bh) / bh; return by + 0.05 - 0.26 * (1 - k * k); }
    const wr = 1 - sm(0, BANK, bd), wp = 1 - sm(0, BANK, pd), rest = (1 - wr) * (1 - wp), sum = wr + wp || 1;
    return h * rest + (1 - rest) * (wr * (by + 0.07 + Math.max(0, bd) * 0.2) + wp * (py + 0.1 + Math.max(0, pd) * 0.15)) / sum;
  }
  poolAt(x, z) { const c = this._near(x, z); if (c) for (const j of c.p) { const p = this.pools[j]; if (Math.hypot(x - p.x, z - p.z) < p.r * 0.94) return p; } return null; }
  isBed(cx, cz) { return this.bed.has(this._key(cx, cz)); }
  /* Wie laut rauscht es hier? 0 bis 1 */
  noise(x, z) { let b = 0; for (const r of this.runs) for (let i = 0; i < r.N; i += 6) b = Math.max(b, (1 - Math.hypot(x - r.P[i][0], z - r.P[i][1]) / 13) * 0.6); for (const f of this.falls) b = Math.max(b, (1 - Math.hypot(x - f.x, z - f.z) / 16) * (0.6 + Math.min(0.4, f.h * 0.3))); return Math.max(0, b); }
  /* Steine neben den Stufen und lose am Ufer */
  stones() {
    const o = []; for (const f of this.falls) for (const s of [-1, 1]) { const k = f.hw + 0.18 + rnd(f.i, s) * 0.3; o.push(['shoreRock', f.x - f.d[1] * k * s, f.z + f.d[0] * k * s, 0.75 + rnd(f.i, s + 4) * 0.5 + Math.min(0.5, f.h * 0.25)]); }
    for (const r of this.runs) for (let i = 5; i < r.N - 4; i += 7) { const q = rnd(i, r.n + 9); if (q > 0.6) continue; const s = rnd(i, 3) < 0.5 ? -1 : 1, k = r.hw + 0.12 + q * 0.7, [x, z] = r.P[i], [dx, dz] = r.dir[i]; if (this.poolAt(x, z)) continue; o.push([q < 0.16 ? 'shoreRock' : 'pebble', x - dz * k * s, z + dx * k * s, q < 0.16 ? 0.55 + q : 1 + q]); }
    for (const r of this.runs) { const [x, z] = r.P[0], [dx, dz] = r.dir[0]; for (const [a, b, k] of [[-0.45, 0, 1.25], [-0.1, 0.75, 0.95], [-0.05, -0.8, 1.05], [0.7, 0.95, 0.7]]) o.push(['shoreRock', x + dx * a - dz * b, z + dz * a + dx * b, k]); } // Quelle zwischen Steinen
    for (const p of this.pools) for (let i = 0; i < 9; i++) { const a = i * 0.698 + rnd(i, p.c) * 0.5, x = p.x + Math.cos(a) * (p.r + 0.22), z = p.z + Math.sin(a) * (p.r + 0.22), c = this._near(x, z), R = this.runs[p.run]; if (c && R.P.some(q => Math.hypot(q[0] - x, q[1] - z) < R.hw + 0.35)) continue; o.push([rnd(i, p.c + 5) < 0.5 ? 'shoreRock' : 'pebble', x, z, 0.6 + rnd(i, p.c + 2) * 0.6]); }
    return o;
  }

  /* Wasserband und Becken als ein Netz. aK: Weg entlang, quer (-1..1), Sturz 0..1, Gischt 0..1 · aD: Tiefe, Becken 0/1 */
  geometry() {
    const pos = [], aK = [], aD = [], idx = [], CR = 6;
    for (const r of this.runs) {
      const mine = this.pools.filter(p => this.runs[p.run] === r), inPool = i => mine.some(p => Math.hypot(r.P[i][0] - p.x, r.P[i][1] - p.z) < p.r * 0.9); let foam = 0, prev = -1;
      for (let i = 0; i < r.N; i++) {
        foam = Math.max(foam * 0.8, r.fall[i]); if (inPool(i) && (i === 0 || inPool(i - 1)) && (i === r.N - 1 || inPool(i + 1))) { prev = -1; continue; }
        const [x, z] = r.P[i], [dx, dz] = r.dir[i], base = pos.length / 3, end = i < 7 ? Math.sqrt((i + 0.15) / 7) : 1;
        for (let k = 0; k <= CR; k++) { const u = k / CR * 2 - 1, w = r.hw * u * end * 1.02; pos.push(x - dz * w, r.y[i] + (r.fall[i] > 0.5 ? 0.05 * (1 - u * u) : 0), z + dx * w); aK.push(i * STEP, u, r.fall[i], foam); aD.push((1 - u * u) * 0.35, 0); }
        if (prev >= 0) for (let k = 0; k < CR; k++) { const a = prev + k, b = base + k; idx.push(a, a + 1, b, a + 1, b + 1, b); } prev = base;
      }
      for (const p of mine) { const RN = 26, base = pos.length / 3, inn = r.P[Math.max(0, p.c - Math.round(p.r / STEP))]; const v = (x, z, k) => { pos.push(x, p.y - 0.004, z); const q = Math.hypot(x - inn[0], z - inn[1]); aK.push(p.c * STEP + (x - p.x) * r.dir[p.c][0] + (z - p.z) * r.dir[p.c][1], k, 0, Math.max(0, 1 - q / 1.3)); aD.push(1 - k * k, 1); };
        v(p.x, p.z, 0); for (let j = 1; j <= 5; j++) for (let i = 0; i < RN; i++) { const a = i / RN * 6.2832, k = j / 5; v(p.x + Math.cos(a) * p.r * k * 1.01, p.z + Math.sin(a) * p.r * k * 1.01, k); }
        for (let i = 0; i < RN; i++) idx.push(base, base + 1 + (i + 1) % RN, base + 1 + i); for (let j = 1; j < 5; j++) for (let i = 0; i < RN; i++) { const a = base + 1 + (j - 1) * RN + i, b = base + 1 + (j - 1) * RN + (i + 1) % RN, c = a + RN, d = b + RN; idx.push(a, b, c, b, d, c); } }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(aK, 4)); g.setAttribute('aD', new THREE.Float32BufferAttribute(aD, 2)); g.setIndex(idx); g.computeBoundingSphere(); return g;
  }
}

/* Bachwasser: gleiche Farben wie das große Wasser, Striche in Fließrichtung, weiße Gischt an den Stufen */
export function streamMaterial(uw) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { uTime: uw.uTime, uColor: uw.uColor, uLight: uw.uLight, uSky: uw.uSky, uTS: uw.uTS, uTD: uw.uTD, uTK: uw.uTK, uFg: { value: 0 }, uFogC: { value: new THREE.Color() }, uIce: { value: 0 } },
    vertexShader: 'attribute vec4 aK; attribute vec2 aD; varying vec4 vK; varying vec2 vD; varying vec3 vW; varying float vZ; void main(){ vK = aK; vD = aD; vW = position; vec4 mv = viewMatrix * vec4(position, 1.0); vZ = -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `
      uniform float uTime, uTK, uFg, uIce; uniform vec3 uColor, uLight, uSky, uTS, uTD, uFogC; varying vec4 vK; varying vec2 vD; varying vec3 vW; varying float vZ;
      float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float vn(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){
        float t = uTime, pool = vD.y, fall = vK.z, lum = dot(uColor, vec3(0.3, 0.59, 0.11)), along = vK.x * (1.0 - fall * 0.4) + fall * -vW.y * 1.6;
        vec2 px = floor(vec2(vK.x, vK.y * 1.2) * 26.0) / 26.0, wp = floor(vW.xz * 26.0) / 26.0;
        vec3 shal = mix(mix(uColor, vec3(lum) * vec3(0.5, 1.5, 1.05), 0.6) * 1.3, uTS * lum / 0.188 * 0.72, uTK), deep = mix(uColor * vec3(0.55, 0.85, 0.9), uTD * lum / 0.188 * 0.95, uTK);
        vec3 bed = vec3(0.21, 0.18, 0.13) * (0.75 + 0.5 * vn(wp * 5.0)) * (lum / 0.188);
        vec3 col = mix(mix(bed, shal, mix(0.34, 0.62, smoothstep(0.02, 0.32, vD.x)) + 0.2 * pool), deep, smoothstep(0.35, 1.0, vD.x) * 0.8 * pool);
        float sp = mix(1.5, 0.22, pool); // im Becken steht das Wasser fast
        float st = vn(vec2(along * 0.9 - t * sp, px.y * 5.0)) * 0.6 + vn(vec2(along * 2.2 - t * sp * 2.2, px.y * 11.0)) * 0.4;
        float line = step(0.62, st) * (1.0 - 0.75 * pool); col = mix(col, shal * 1.35 + uSky * 0.08, line * 0.55); col *= 1.0 - step(st, 0.3) * 0.12;
        float ring = pool * step(abs(fract(length(vW.xz) * 1.1 - t * 0.12) - 0.5), 0.03) * step(0.55, vn(wp * 1.4 + t * 0.1)); col = mix(col, shal * 1.4, ring * 0.4);
        col *= uLight;
        float edge = step(0.8 + 0.18 * vn(vec2(vK.x * 2.4 - t * 0.5, vK.y * 2.0)), abs(vK.y)) * (0.45 + 0.4 * pool * step(0.95, abs(vK.y)));
        float cn = vn(vec2(px.y * 9.0, along * 1.5 - t * 3.4)) * 0.6 + vn(vec2(px.y * 21.0, along * 3.0 - t * 5.0)) * 0.4, cas = fall * (0.3 + 0.35 * step(0.36, cn) + 0.35 * step(0.55, cn)), spray = step(1.08 - vK.w, vn(wp * 4.2 + vec2(0.0, -t * 1.1)) * 0.95 + 0.06);
        float foam = max(max(edge * (1.0 - fall), cas), spray * smoothstep(0.08, 0.35, vK.w) * (1.0 - fall) * 0.95); col = mix(col, mix(vec3(0.88, 0.95, 1.0), uSky, 0.15) * uLight, foam * 0.88);
        gl_FragColor = vec4(mix(uFogC, col, exp(-uFg * uFg * vZ * vZ)), 1.0);
      }`
  });
}
