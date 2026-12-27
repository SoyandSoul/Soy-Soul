// Prüft die Karosserien ohne Grafik: jedes Mittelteil mit jeder Front und jedem Heck, dazu die Reglergrenzen.
// Aufruf: node games/tischdrift/tools/tests/karosserie.mjs   (rund 2 Minuten, mit ALLES=1 jede Reglerecke in jeder Kombination, das dauert lange)
// Gibt Fehler aus und endet dann mit Code 1.
import { readFileSync } from 'node:fs';
const stift = () => new Proxy({}, { get: (t, k) => k in t ? t[k] : () => ({ addColorStop() {} }), set: (t, k, v) => (t[k] = v, true) });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: stift }) };
const { buildCar, normalize, encode, decode, randomCar, PRESETS, REGLER, TINTS, LIMITS, hatDach } = await import('../../shared/car.js');
const P = await import('../../shared/parts.js');

let fehler = 0; const gesehen = new Map(), start = Date.now();
const falsch = (was, wo) => { fehler++; const n = (gesehen.get(was) || 0) + 1; gesehen.set(was, n); if (n <= 4) console.log('FEHLER', was, '·', wo); };
const klon = o => JSON.parse(JSON.stringify(o));
let saat = 7; const zufall = () => (saat = (saat * 1103515245 + 12345) % 2147483648) / 2147483648, eine = l => l[zufall() * l.length | 0];

// ---------- Form einer Karosserie ----------
const MAX_KABINE = 3600; let nForm = 0, groesste = 0;
function pruefeForm(spec, wo) {
  const S = P.buildShell(spec), T = S.b.tris, k3 = p => p.map(v => Math.round(v * 5000)).join(), [a, e] = S.zelle; nForm++;
  for (const t of [...T, ...S.lay.tris]) for (const p of t.p) if (!Number.isFinite(p[0] + p[1] + p[2])) return falsch('keine Zahl', wo);
  if (!(S.gx0 > S.rx0 && S.rx0 > S.rx1 && S.rx1 > S.gx1)) falsch('Reihenfolge der Dachpunkte', wo);
  if (S.gx0 > S.front - .2 || S.gx1 < S.back + .1) falsch('Scheibe ragt übers Auto', wo);
  // Fensterkanten, Säulen, Dach: jede Kante gehört zu genau zwei Dreiecken, offen ist nur der Fuß
  const fuss = new Set(S.naht.map(k3)), kanten = new Map(), mitte = [(Math.min(S.rx0, 9) + S.rx1) / 2, S.yr - .35, 0]; groesste = Math.max(groesste, e - a);
  if (S.M.bau === 'targa') mitte[0] = (Math.max(...S.naht.map(p => p[0])) + S.rx1) / 2;
  for (const { p } of T.slice(a, e)) {
    const k = p.map(k3); if (new Set(k).size < 3) continue;
    for (let i = 0; i < 3; i++) { const q = [k[i], k[(i + 1) % 3]], s = q.slice().sort().join('|'), m = kanten.get(s) || { n: 0, q }; m.n += q[0] < q[1] ? 1 : -1; m.z = (m.z || 0) + 1; kanten.set(s, m); }
    const [A, B, C] = p, u = B.map((v, i) => v - A[i]), w = C.map((v, i) => v - A[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n); if (l / Math.max(...p.map((v, i) => Math.hypot(...v.map((c, k) => c - p[(i + 1) % 3][k])))) < .02) continue; // Splitter unter 0,2 mm sieht niemand
    const d = A.map((v, i) => (v + B[i] + C[i]) / 3 - mitte[i]); if ((n[0] * d[0] + n[1] * d[1] + n[2] * d[2]) / l / Math.hypot(...d) < -.12) falsch('umgestülpte Fläche', wo);
  }
  for (const m of kanten.values()) if (m.z % 2 && !(fuss.has(m.q[0]) && fuss.has(m.q[1]))) { falsch('Lücke in der Kabine', wo); break; }
  if (e - a > MAX_KABINE) falsch('zu viele Dreiecke', wo + ' ' + (e - a));
  // Der Fuß der Kabine steckt überall im Blech (Strahl von oben auf die Karosserie)
  const blech = T.slice(0, a).filter(t => t.m !== 'under').map(t => t.p);
  for (const [x, y, z] of S.naht) {
    let oben = null; for (const [A, C, D] of blech) { if (Math.min(A[0], C[0], D[0]) > x + .01 || Math.max(A[0], C[0], D[0]) < x - .01) continue; const q = (C[0] - D[0]) * (A[2] - D[2]) + (D[2] - C[2]) * (A[0] - D[0]); if (Math.abs(q) < 1e-9) continue; const u = ((C[0] - D[0]) * (z - D[2]) + (D[2] - C[2]) * (x - D[0])) / q, v = ((D[0] - A[0]) * (z - D[2]) + (A[2] - D[2]) * (x - D[0])) / q; if (u < -.01 || v < -.01 || u + v > 1.01) continue; const h = u * A[1] + v * C[1] + (1 - u - v) * D[1]; if (oben === null || h > oben) oben = h; }
    if (oben === null) { falsch('Kabine ragt seitlich übers Blech', wo + ` x ${x.toFixed(2)} z ${z.toFixed(2)}`); break; } if (y > oben + .002) { falsch('Spalt zwischen Kabine und Blech', wo + ` x ${x.toFixed(2)} z ${z.toFixed(2)} ${(y - oben).toFixed(3)}`); break; }
  }
  // Querschnitte: Schulter über Schweller, Radausschnitt nicht abgeschnitten
  for (let i = 0; i <= 60; i++) { const s = S.sec(S.back + (S.front - S.back) * i / 60); if (s.belt - s.sill < .2 || Math.abs(s.top - s.belt) > .42 || s.w < .75) { falsch('Querschnitt', wo + ' ' + JSON.stringify(s)); break; } }
  return S;
}
const bau = (front, mid, rear, f = {}, s = {}, glas) => normalize({ parts: { front: { id: front, f: f.front, s: s.front }, mid: { id: mid, f: f.mid, s: s.mid }, rear: { id: rear, f: f.rear, s: s.rear } }, glas });
const ecken = n => Array.from({ length: 2 ** n }, (_, i) => Array.from({ length: n }, (_, k) => i >> k & 1 ? 1 : -1));
const ALLES = process.env.ALLES; let nr = 0; const E5 = ecken(5), E2 = ecken(2), kurz = o => JSON.stringify(o);
for (const M of P.MIDS) for (const F of P.FRONTS) for (const R of P.REARS) {
  const wo = `${F.id}/${M.id}/${R.id}`, i = nr++; if (ALLES || i % 3 === 0) pruefeForm(bau(F.id, M.id, R.id), wo);
  for (const m of ALLES ? E5 : i % 3 ? [eine(E5)] : []) { const f = { mid: m, front: eine(E2), rear: eine(E2) }, h = eine([1, LIMITS.midH[0], LIMITS.midH[1]]), l = eine([1, LIMITS.bodyS[0], LIMITS.bodyS[1]]), s = { mid: [l, h, 1], front: [eine([1, .75, 1.35]), 1, 1], rear: [eine([1, .75, 1.35]), 1, 1] }; pruefeForm(bau(F.id, M.id, R.id, f, s), wo + ' ' + kurz(f) + kurz(s)); }
}
// Jeder Regler einzeln in fünf Stellungen, auch mit schmalen und niedrigen Enden
for (const M of P.MIDS) for (const R of P.REARS) for (let i = 0; i < 5; i++) for (const w of ALLES ? [-1, -.5, .5, 1] : [eine([-1, -.5]), eine([.5, 1])]) { const f = [0, 0, 0, 0, 0]; f[i] = w; pruefeForm(bau('klassik', M.id, R.id, { mid: f }), `${M.id}/${R.id} Regler ${REGLER.mid[i][0]} ${w}`); }
for (const M of P.MIDS) for (const Q of [...P.FRONTS.map(x => ['front', x.id]), ...P.REARS.map(x => ['rear', x.id])]) for (const s of [[1, .75, .75], [1, 1.35, 1.35], [.75, .75, 1.35]]) pruefeForm(bau(Q[0] === 'front' ? Q[1] : 'gt', M.id, Q[0] === 'rear' ? Q[1] : 'stufe', {}, { [Q[0]]: s }), `${M.id} ${Q} ${s}`);
// Nase und Heckkante lassen dem Rad genug Platz unter der Haube
for (const [key, liste] of [['front', P.FRONTS], ['rear', P.REARS]]) for (const Q of liste) for (const f of [-1, 1]) for (const u of [-1, 1]) {
  const S = pruefeForm(key === 'front' ? bau(Q.id, 'coupe', 'stufe', { front: [f, u] }) : bau('gt', 'coupe', Q.id, { rear: [f, u] }), `${key} ${Q.id} ${f} ${u}`); if (!S || Q.bed) continue;
  const [x, r] = key === 'front' ? [S.axF, S.rF] : [S.axR, S.rR]; for (const z of [1, 1.2, 1.35]) if ((S.castY(x, z) ?? 9) < 2 * r + .01) falsch('Rad durchstößt die Haube', `${key} ${Q.id} ${f} ${u} z ${z}`);
}
console.log(`${nForm} Karosserien geformt, größte Kabine ${groesste} Dreiecke, ${((Date.now() - start) / 1000).toFixed(0)} s`);

// ---------- Ganze Autos ----------
const zahlen = m => { let teile = 0, dreiecke = 0; m.group.traverse(o => { if (!o.isMesh) return; const a = o.geometry.attributes.position.array; teile += [o.material].flat().length; dreiecke += a.length / 9; for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) { falsch('keine Zahl in ' + o.userData.part, m.car.name); break; } }); return [teile, dreiecke | 0]; };
let nAuto = 0; const hoch = { teile: 0, dreiecke: 0 };
function ganz(c, wo, grenze = true) {
  const m = buildCar(c), [teile, dreiecke] = zahlen(m); nAuto++;
  if (grenze) { hoch.teile = Math.max(hoch.teile, teile); hoch.dreiecke = Math.max(hoch.dreiecke, dreiecke); }
  if (!Array.isArray(m.auspuff) || m.auspuff.some(r => !['x', 'y', 'z', 'dx', 'dy', 'dz'].every(k => Number.isFinite(r[k])) || Math.abs(Math.hypot(r.dx, r.dy, r.dz) - 1) > .001)) falsch('Auspuffliste', wo);
  if ((c.parts.exhaust.id === 'kein') !== !m.auspuff.length) falsch('Auspuff ohne Rohrende', wo);
  if (kurz(decode(encode(c))) !== kurz(normalize(c))) falsch('Autocode', wo);
  m.dispose(); return m;
}
for (const c of PRESETS) { const [t, d] = zahlen(buildCar(c)); if (d > 32000 || t > 62) falsch('fertiges Auto zu schwer', `${c.name} ${t} Zeichenaufrufe ${d} Dreiecke`); ganz(c, c.name); }
for (const r of P.ROOFS) for (const M of P.MIDS) { // Dachteile liegen auf und bleiben über dem Dach, offene Autos haben keine
  const c = bau('gt', M.id, eine(P.REARS).id, { mid: Array.from({ length: 5 }, () => Math.round(zufall() * 200 - 100) / 100) }); c.parts.roof.id = r.id; const m = ganz(c, r.id + ' auf ' + M.id, false), o = m.parts.roof;
  if (!!o !== (r.id !== 'kein' && hatDach(M.id))) falsch('Dachteil fehlt oder ist zu viel', r.id + ' auf ' + M.id);
}
for (const t of TINTS) for (const M of P.MIDS) ganz(bau('gt', M.id, 'stufe', {}, {}, t.id), `${t.id} ${M.id}`);
for (const x of P.EXHAUSTS) { const c = klon(PRESETS[0]); c.parts.exhaust.id = x.id; const m = ganz(c, x.id); for (const r of m.auspuff) if (r.y < .1 || r.x > 1 || (x.id !== 'hoch' && r.dx > -.8)) falsch('Rohrende', x.id + ' ' + kurz(r)); }
for (let i = 0; i < 60; i++) { const c = randomCar(); ganz(c, 'Zufall ' + kurz(c.parts), false); }
console.log(`${nAuto} ganze Autos, höchstens ${hoch.dreiecke} Dreiecke und ${hoch.teile} Zeichenaufrufe bei den fertigen`);

// ---------- Alte Autos und kaputte Angaben ----------
for (const { code, teile, mitte } of JSON.parse(readFileSync(new URL('./karosserie-alt.json', import.meta.url)))) {
  const c = decode(code), roh = JSON.parse(Buffer.from(code.slice(4), 'base64url')), { roof, ...parts } = c.parts;
  if (kurz({ ...c, parts }) !== kurz(roh) || roof.id !== 'kein') falsch('alter Autocode verändert', c.name);
  const m = buildCar(c), f = {}, b = [9, 9, -9, -9]; m.group.traverse(o => { if (!o.isMesh) return; const k = o.userData.part, a = o.geometry.attributes.position.array; if (k === 'mid') return; const e = f[k] ??= [0, 0]; e[0] += a.length / 9; for (const v of a) e[1] += Math.abs(v); });
  m.parts.mid.obj.traverse(o => { if (!o.isMesh) return; const a = o.geometry.attributes.position.array; for (let i = 0; i < a.length; i += 3) { b[0] = Math.min(b[0], a[i]); b[1] = Math.min(b[1], a[i + 1]); b[2] = Math.max(b[2], a[i]); b[3] = Math.max(b[3], a[i + 1]); } });
  for (const k in teile) if (f[k]?.[0] !== teile[k][0] || Math.abs(f[k][1] - teile[k][1]) > .2) falsch('altes Auto sieht anders aus', `${c.name} ${k} ${teile[k]} → ${f[k]}`);
  if (b.some((v, i) => Math.abs(v - mitte[i]) > .03)) falsch('altes Mittelteil sieht anders aus', `${c.name} ${mitte} → ${b.map(v => v.toFixed(3))}`); m.dispose();
}
for (const f of ['quatsch', { 0: 9 }, [NaN, 'x', null, {}, [5]], [1e9, -1e9, Infinity, -Infinity, '0.5', 7, 8, 9], [[]]]) for (const glas of ['__proto__', 5, null, 'spiegel', { id: 'klar' }]) {
  const c = normalize({ parts: { front: { id: 'gt', f, s: 'x' }, mid: { id: 'constructor', f, s: [1e9, -5, null] }, rear: { f }, roof: { id: ['box'], s: [99, NaN], p: 'x' }, exhaust: { id: '__proto__' } }, glas });
  for (const k of ['front', 'mid', 'rear']) if (c.parts[k].f && !(c.parts[k].f.length === REGLER[k].length && c.parts[k].f.every(v => typeof v === 'number' && v >= -1 && v <= 1))) falsch('Regler nicht begrenzt', kurz(c.parts[k]));
  if (c.glas !== undefined && !TINTS.some(t => t.id === c.glas)) falsch('Scheibe nicht begrenzt', kurz(c.glas)); ganz(c, 'kaputte Angaben', false);
}
if (fehler) console.log([...gesehen].map(([k, n]) => `${n}× ${k}`).join('\n')); console.log(fehler ? `${fehler} Fehler` : 'Alles in Ordnung', `(${((Date.now() - start) / 1000).toFixed(0)} s)`); process.exit(fehler ? 1 : 0);
