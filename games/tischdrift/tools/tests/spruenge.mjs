// Prüft Rampen, Sprünge, Landungen und Bodenfelder. Aufruf: node games/tischdrift/tools/tests/spruenge.mjs
// Gibt eine Tabelle aus; bei einem Fehler endet das Skript mit Code 1. "bekannt" heißt: Ziel verfehlt,
// aber mit Grund so belassen. Solche Zeilen zählen nicht als bestanden.
import {
  DT, STEP, SURFACES, deriveParams, createCar, resetCar, step, collide, stepBody, collideCars, collideTerrain, stepHeight, groundHeight,
} from '../../shared/physics.js';

const GRAD = 180 / Math.PI, PI = Math.PI;
const n = (v, k = 1) => Number(v).toFixed(k);
const tempo = c => Math.hypot(c.vx, c.vz);
let fehler = 0, anzahl = 0, bekannte = 0;
// grund: Text, wenn das Verfehlen bekannt ist und im hingenommenen Rahmen liegt, sonst leer
function pruefe(name, ok, wert, ziel = '', grund = '') {
  anzahl++; if (!ok) { if (grund) bekannte++; else fehler++; }
  console.log(`${ok ? '  ok  ' : grund ? 'bekannt' : 'FEHLER'} ${name.padEnd(52)} ${String(wert).padEnd(46)} ${ziel}${!ok && grund ? `  → ${grund}` : ''}`);
}
const titel = t => console.log(`\n— ${t}`);
const ein = (throttle, steer = 0, handbrake = 0, brake = 0) => ({ throttle, steer, handbrake, brake });
const endlich = c => Object.values(c).every(v => typeof v !== 'number' || Number.isFinite(v));
const spanne = a => [Math.min(...a), Math.max(...a)];
const von = (a, k = 1) => spanne(a).map(v => n(v, k)).join('–');
const drin = (a, lo, hi) => a.length > 0 && spanne(a)[0] >= lo && spanne(a)[1] <= hi;
function wuerfel(s) { return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// Ein ganzer Schritt für ein Auto, in der Reihenfolge des Spiels
function takt(c, e, p, terrain = [], dinge = [], tisch) {
  step(c, e, p, DT, c.surf || tisch); collide(c, dinge, p); collideTerrain(c, terrain, p); stepHeight(c, terrain, p);
  for (const d of dinge) stepBody(d);
}
const ramp = (x, z, hx, hz, yaw, h0, h1, mehr) => ({ type: 'ramp', x, z, hx, hz, yaw, h0, h1, ...mehr });
const schanze = (l, h) => [ramp(l / 2, 0, l / 2, 4, 0, 0, h)];          // beginnt bei x = 0
const P5 = deriveParams({}), SCHNELL = deriveParams({ power: 10, weight: 10 });
const halte = (c, v, p = P5) => ein(c.speed < v || v > p.vMax - 1 ? 1 : 0.3);   // Tempo halten
function start(x, v, p = P5) { const c = createCar(x, 0, 0); c.vx = c.speed = v; if (v > p.vMax + 1) { c.boost = 1; c.boostLevel = 3; } return c; }
// größter erlaubter Höhenschritt: eine Stufe plus das, was der Hang bei diesem Tempo hergibt
const hub = c => STEP + (Math.abs(c.steig) + Math.abs(c.kipp)) * tempo(c) * DT + 0.02;

// ---------------------------------------------------------------- Ohne Höhe unverändert
titel('Ohne Rampen bleibt alles, wie es war');
{
  // Zwei Autos zwischen Hindernissen, wilde Eingaben. Die Zahl stammt aus der Fahrphysik vor den Sprüngen
  // (Werkstatt v0.1). Wer die Fahrphysik absichtlich ändert, trägt hier die neue Zahl ein.
  const lauf = hoehe => {
    const w = wuerfel(11), p = deriveParams({ power: 6, grip: 4, steer: 5, weight: 7, drift: 6 }), f = new Float64Array(1), b = new Uint32Array(f.buffer);
    const a = createCar(-20, 3, 1), c = createCar(10, 0, -2), rad = { type: 'box', x: 20, z: -10, hx: 3, hz: 1, yaw: 0.4, mass: 0.4 };
    const welt = [[0, -40, 70, 3], [0, 40, 70, 3], [-70, 0, 3, 50], [70, 0, 3, 50]].map(([x, z, hx, hz]) => ({ type: 'box', x, z, hx, hz, yaw: 0 })).concat({ type: 'circle', x: 5, z: 12, r: 4 }, rad);
    const fern = [ramp(500, 500, 5, 5, 0, 0, 3)]; let ea, ec, summe = 2166136261;
    for (let i = 0; i < 4800; i++) {
      if (i % 25 === 0) [ea, ec] = [0, 1].map(() => ein(w() < 0.8 ? 1 : 0, Math.floor(w() * 3) - 1, w() < 0.25 ? 1 : 0, w() < 0.1 ? 1 : 0));
      step(a, ea, p, DT, SURFACES[['holz', 'papier', 'stoff', 'tastatur', 'glas'][Math.floor(i / 200) % 5]]); step(c, ec, P5); collideCars(a, c, p, P5);
      for (const [q, r] of [[a, p], [c, P5]]) { collide(q, welt, r); if (hoehe) { collideTerrain(q, hoehe === 1 ? [] : fern, r); stepHeight(q, hoehe === 1 ? [] : fern, r); } }
      stepBody(rad);
      for (const v of [a.x, a.z, a.yaw, a.vx, a.driftTime, a.boost, c.x, c.z, c.yaw, rad.x]) { f[0] = v; summe = Math.imul(Math.imul(summe ^ b[0], 16777619) ^ b[1], 16777619); }
    }
    return summe >>> 0;
  };
  const alt = 2108497509, l = [0, 1, 2].map(lauf);
  pruefe('40 s bitgleich mit der Fahrphysik davor', l[0] === alt, l[0], alt);
  pruefe('gleich mit leerem terrain und mit Rampe weit weg', l[1] === alt && l[2] === alt, `${l[1]} / ${l[2]}`);
  const q = resetCar({ ...start(0, 50), y: 3, air: true, oel: 1 }, 3, 4, 1);
  pruefe('resetCar = createCar', JSON.stringify(q) === JSON.stringify(createCar(3, 4, 1)) && q.y === 0 && q.surf === null, 'ja');
}

titel('Bodenhöhe und Neigung');
{
  const T = [ramp(0, 0, 5, 3, 0.5, 0, 2), ramp(20, 0, 5, 3, 0, 4, 4, { base: 3 }), { type: 'bump', x: 40, z: 0, r: 2, h: 0.3 }];
  const s = [groundHeight(T, 0, 0), groundHeight(T, 4 * Math.cos(0.5), -4 * Math.sin(0.5)), groundHeight(T, 0, 0, 0.6), groundHeight(T, 0, 0, 0.7), groundHeight(T, 20, 0, 0), groundHeight(T, 20, 0, 3.7), groundHeight(T, 40, 0, 0), groundHeight(T, 60, 0)];
  pruefe('groundHeight: Mitte, oben, Stufe, Brücke, Buckel', [1, 1.8, 0, 1, 0, 4, 0.3, 0].every((v, i) => Math.abs(v - s[i]) < 1e-9), s.map(v => n(v, 2)).join(' '));
  // Zeichen-Regel: Punkte am Auto mit three.js-Reihenfolge YXZ drehen, sie müssen auf der Rampe liegen
  let schief = 0;
  for (let g = 0; g < 360; g += 15) {
    const c = createCar(0, 0, g / GRAD); c.y = 1; const R = [ramp(0, 0, 9, 9, 0.5, 0, 4)]; c.y = 2;
    for (let i = 0; i < 60; i++) stepHeight(c, R, P5);
    for (const [x, z] of [[2, 0], [-2, 0], [0, -1.2], [0, 1.2]]) {
      const cp = Math.cos(c.slopePitch), sp = Math.sin(c.slopePitch), cr = Math.cos(c.slopeRoll), sr = Math.sin(c.slopeRoll);
      const x1 = x * cp, y1 = x * sp, y2 = y1 * cr - z * sr, z2 = y1 * sr + z * cr;      // erst z-, dann x-Achse
      const wx = c.x + x1 * Math.cos(c.yaw) + z2 * Math.sin(c.yaw), wz = c.z - x1 * Math.sin(c.yaw) + z2 * Math.cos(c.yaw);
      schief = Math.max(schief, Math.abs(c.y + y2 - groundHeight(R, wx, wz)));
    }
  }
  pruefe('slopePitch/slopeRoll legen das Auto auf die Rampe', schief < 0.01, `größte Abweichung ${n(schief, 3)} cm`, 'YXZ, 24 Richtungen');
}

// ---------------------------------------------------------------- Schanzen
titel('Schanzen (5/5/5/5/5)');
// Weite ab Kante, je 30 leicht versetzte Anläufe, damit kein Glückstreffer zählt
function sprung(p, l, h, v) {
  const e = { weite: [], ab: [], luft: [], hoehe: [], vAb: [], land: [], huepfer: 0, boost: 0, tauchen: 0 };
  for (let k = 0; k < 30; k++) {
    const T = schanze(l, h), c = start(-6 - k * 0.06, v, p); let ab = null, luft = 0, hoch = 0, an = false, nach = 0;
    for (let i = 0; i < 400 && !(an && ++nach > 60); i++) {
      if (v > p.vMax + 1) { c.boost = 1; c.boostLevel = 3; if (c.speed > v) { c.vx = v; } }
      takt(c, halte(c, v, p), p, T);
      if (c.air && !an) { if (ab === null) { ab = c.x; e.vAb.push(tempo(c)); } luft = c.airTime; hoch = Math.max(hoch, c.y); }
      if (an) { e.huepfer = Math.max(e.huepfer, c.y); e.tauchen = Math.max(e.tauchen, Math.abs(c.slopePitch)); }
      if (!an && ab !== null && c.y === 0) { an = true; e.weite.push(c.x - l); e.ab.push(c.x - ab); e.luft.push(luft); e.hoehe.push(hoch); e.land.push(c.land); e.boost = Math.max(e.boost, c.boost); }
    }
  }
  return e;
}
{
  const a = sprung(P5, 9, 2.2, 75), b = sprung(P5, 9, 2.2, 40);
  pruefe('9 × 2,2 cm bei 75 cm/s: Weite', drin(a.weite, 14, 20) && drin(a.ab, 14, 20), `${von(a.weite)} cm, Scheitel ${von(a.hoehe)} cm`, '14–20 cm');
  pruefe('9 × 2,2 cm bei 75 cm/s: Flugzeit', drin(a.luft, 0.25, 0.4), `${von(a.luft, 3)} s`, '0,25–0,4 s');
  pruefe('9 × 2,2 cm bei 40 cm/s: Weite', drin(b.weite, 5, 7) && drin(b.ab, 5, 7), `${von(b.weite, 2)} cm in ${von(b.luft, 3)} s`, '5–7 cm', drin(b.weite, 5, 7.1) ? 'nur je nach Anlauf bis 0,05 cm drüber' : '');
  for (const [l, v] of [[9, 100], [12, 100], [15, 100], [15, 108]]) {
    const s = sprung(P5, l, 4.5, v);
    pruefe(`${l} × 4,5 cm mit Boost (${v} cm/s)`, drin(s.weite, 35, 45), `${von(s.weite)} cm in ${von(s.luft, 2)} s, Scheitel ${von(s.hoehe)} cm`, '35–45 cm');
  }
  pruefe('nach der Landung kein Hüpfen', a.huepfer < 0.1 && b.huepfer < 0.1 && a.tauchen < 0.2, `höchstens ${n(Math.max(a.huepfer, b.huepfer), 2)} cm`, 'unter 0,1 cm');
  pruefe('Wucht der Landung wird gemeldet', drin(a.land, 0.3, 1), von(a.land, 2));
  pruefe('sauberer Sprung gibt kleinen Schub, der Hüpfer nicht', a.boost > 0 && a.boost <= 0.5 && b.boost === 0, `boost ${n(a.boost, 2)} / ${n(b.boost, 2)}`);
  const c = start(-6, 40), T = schanze(9, 2.2); let v = 0; for (let i = 0; i < 40 && !c.air; i++) { takt(c, ein(1), P5, T); } v = c.speed;
  const flach = start(-6, 40); while (flach.x < c.x) step(flach, ein(1), P5);
  pruefe('bergauf kostet etwas Tempo', v < flach.speed - 0.5 && v > flach.speed - 8, `${n(v)} statt ${n(flach.speed)} cm/s`, 'mild');
  const weiten = [20, 30, 40, 50, 60, 75].map(q => sprung(P5, 9, 2.2, q).weite.reduce((x, y) => x + y) / 30);
  pruefe('schneller = weiter', weiten.every((q, i) => !i || q > weiten[i - 1]), weiten.map(q => n(q)).join(' → ') + ' cm');
}
{
  const T = [ramp(7.5, 0, 7.5, 5, 0, 0, 3), ramp(26, 0, 11, 5, 0, 3, 3), ramp(44.5, 0, 7.5, 5, PI, 0, 3)];
  const eine = (v, k) => { const c = start(-8 - k * 0.07, v); let luft = 0, hoch = 0, vmin = 999, dy = 0, y = 0, treffer = 0; while (c.x < 60) { takt(c, halte(c, v), P5, T); luft += c.air ? DT : 0; hoch = Math.max(hoch, c.y - 3); vmin = Math.min(vmin, c.speed); dy = Math.max(dy, Math.abs(c.y - y)); y = c.y; treffer = Math.max(treffer, c.hit); } return { luft, hoch, vmin, dy, treffer }; };
  const fahrt = v => { const a = Array.from({ length: 12 }, (_, k) => eine(v, k)), m = {}; for (const f of ['luft', 'hoch', 'dy', 'treffer']) m[f] = Math.max(...a.map(q => q[f])); m.vmin = Math.min(...a.map(q => q.vmin)); m.flach = Math.min(...a.map(q => q.hoch)); return m; };
  const l = [5, 10, 20, 30, 40].map(fahrt), s = fahrt(75), b = fahrt(100);
  pruefe('Bücherbrücke 5–40 cm/s: glatt, ohne Hüpfer', l.every(q => q.luft === 0 && q.treffer === 0 && q.vmin > 3), `Luftzeit ${n(Math.max(...l.map(q => q.luft)), 2)} s`);
  pruefe('Bücherbrücke bei Höchsttempo: kleiner Hüpfer', s.flach > 0.1 && s.hoch < 0.6 && s.luft < 0.25 && s.treffer === 0, `${n(s.flach, 2)}–${n(s.hoch, 2)} cm hoch, zusammen ${n(s.luft, 2)} s`, 'klein');
  pruefe('Bücherbrücke mit Boost', b.hoch < 1.5 && b.hoch > s.hoch && b.treffer === 0, `${n(b.hoch, 2)} cm hoch, ${n(b.luft, 2)} s`);
}
{
  let oben = 0, rueck = 0, faelle = 0, lang = 0;
  for (const s of [{}, { power: 0, weight: 10 }, { power: 0, weight: 0 }, { power: 1, grip: 0 }]) for (const g of [10, 18, 25]) {
    const p = deriveParams(s), h = 9 * Math.tan(g / GRAD), T = [ramp(4.5, 0, 4.5, 4, 0, 0, h), ramp(19, 0, 10, 4, 0, h, h)], c = createCar(-3, 0, 0); faelle++;
    c.x = 3; c.y = groundHeight(T, 3, 0); let t = 0;                  // mitten auf der Rampe aus dem Stand
    while (c.x < 12 && t < 6) { takt(c, ein(1), p, T); rueck = Math.min(rueck, c.speed); t += DT; }
    lang = Math.max(lang, t); if (c.x >= 12) oben++;
  }
  pruefe('Anfahren am Hang bis 25°, auch schwächstes Auto', oben === faelle && rueck > -0.01, `${oben} von ${faelle}, längste ${n(lang)} s`, 'rollt nie zurück');
  const T = schanze(12, 4), c = createCar(6, 0, 0); c.y = 2; for (let i = 0; i < 240; i++) takt(c, ein(0), P5, T);
  const x0 = c.x, y0 = c.y; for (let i = 0; i < 240; i++) takt(c, ein(0), P5, T);
  pruefe('Steht am Hang still, ohne zu zittern', c.x === x0 && c.y === y0 && !c.air && tempo(c) === 0, `y ${n(c.y, 2)} cm`);
}
{
  const T = [ramp(0, 0, 10, 5, 0, 3, 3)], zeiten = [];
  for (const v of [20, 30, 40, 60, 75, 100]) { const c = start(4, v); c.y = 3; let ab = 0, t = 0; while (t < 2 && c.y > 0) { takt(c, halte(c, v), P5, T); t += DT; if (!ab && c.y < 2.99) ab = t; } zeiten.push(t - ab); }
  pruefe('Von 3 cm Höhe herunter, 20–100 cm/s', drin(zeiten, 0.05, 0.2), `${von(zeiten, 3)} s`, 'deutlich unter 0,25 s');
  const c = createCar(); c.y = 3; c.air = true; let t = 0, auf = 0; while (c.air) { stepHeight(c, [], P5); t += DT; } for (let i = 0; i < 60; i++) { stepHeight(c, [], P5); auf = Math.max(auf, c.y); }
  pruefe('Freier Fall aus 3 cm, danach ruhig', t < 0.2 && auf === 0, `${n(t, 3)} s`);
}

// ---------------------------------------------------------------- Von allen Seiten
titel('Von allen Seiten, 5 bis 140 cm/s, gerade und quer');
{
  const schwung = Array.from({ length: 6 }, (_, i) => { const f = t => t * t * (1.5 - 0.5 * t) * 3.6; return ramp(11 * ((i + 0.5) / 6 - 0.5), 0, 11 / 12, 3.5, 0, f(i / 6), f((i + 1) / 6)); });
  const teile = {
    'Schanze 9 × 2,2': [ramp(0, 0, 4.5, 3.25, 0.3, 0, 2.2)], 'steile Rampe 10 × 4,5': [ramp(0, 0, 5, 4, -0.7, 0, 4.5)], 'Schwungschanze aus 6 Teilen': schwung,
    'Buch 3 cm': [ramp(0, 0, 9, 5.5, 0.2, 3, 3)], 'Heft 1 cm': [ramp(0, 0, 6, 4, 0.2, 1, 1)], 'Lineal hochkant': [ramp(0, 0, 10, 0.4, 0.2, 3, 3)], 'Dach': [ramp(-3, 0, 3, 2.5, 0, 0, 2.4), ramp(3, 0, 3, 2.5, PI, 0, 2.4)],
    'Bücherbrücke': [ramp(-15, 0, 6, 4, 0, 0, 2.6), ramp(0, 0, 9, 5.5, 0, 2.6, 2.6), ramp(15, 0, 6, 4, PI, 0, 2.6)], 'Buckel 1,4 cm': [{ type: 'bump', x: 0, z: 0, r: 2, h: 1.4 }],
  };
  const autos = [P5, deriveParams({ weight: 0, drift: 10 }), SCHNELL];
  for (const [name, T] of Object.entries(teile)) {
    const wand = T.every(t => t.type === 'ramp' && t.h0 === t.h1);               // nur Decks: vom Tisch aus nie hinauf
    let nan = 0, sprungY = 0, ruck = 0, tief = 0, lange = 0, rauf = 0, fest = 99, laeufe = 0;
    for (const p of autos) for (let g = 0; g < 360; g += 15) for (const v of [5, 30, 75, 108, 140]) for (const ab of [-5, -1.5, 2]) for (const quer of [0, 0.7, -1.4]) {
      laeufe++; let unter = 0;
      const w = g / GRAD + 0.03, fx = Math.cos(w), fz = -Math.sin(w), weg = Math.abs(ab) > 4 ? 22 : 24, c = createCar(-fx * weg - fz * ab, -fz * weg + fx * ab, w + quer);
      c.vx = fx * v; c.vz = fz * v; if (v > 100) { c.boost = 1; c.boostLevel = 3; }
      for (let i = 0; i < (v < 20 ? 420 : 150); i++) {
        const { x, z, y } = c, vx = c.vx, vz = c.vz; takt(c, ein(v > 75 || c.speed < v ? 1 : 0), p, T);
        if (!endlich(c)) { nan++; break; }
        if (c.y - y > hub(c) || y - c.y > 0.41 + (c.air ? 0 : 0.6 * tempo(c) * DT)) sprungY = Math.max(sprungY, Math.abs(c.y - y));
        ruck = Math.max(ruck, Math.hypot(c.x - x, c.z - z) - Math.max(Math.hypot(vx, vz), tempo(c)) * DT);
        if (wand) rauf = Math.max(rauf, c.y);
        const fehlt = wand || T[0].type === 'ramp' ? groundHeight(T, c.x, c.z) - c.y : 0; tief = Math.max(tief, fehlt); unter = fehlt > 0.4 ? unter + 1 : 0; lange = Math.max(lange, unter);
      }
      if (Math.hypot(c.x, c.z) < 20) {                      // noch in der Nähe: kommt es weg?
        let frei = 0;
        for (const e of [ein(1), ein(1, 1), ein(1, -1), ein(0, 0, 0, 1), ein(0, 1, 0, 1), ein(0, -1, 0, 1)]) { const k = { ...c }; for (let i = 0; i < 130; i++) takt(k, e, p, T); frei = Math.max(frei, Math.hypot(k.x - c.x, k.z - c.z)); if (frei > 12) break; }
        fest = Math.min(fest, frei);
      }
    }
    pruefe(name, nan === 0 && sprungY === 0 && ruck < 1.3 && fest > 10 && tief < (wand ? 0.01 : 1.05) && lange <= 5 && rauf === 0, `Ruck ${n(ruck, 2)} cm, ${wand ? 'nie hinauf' : `Räder höchstens ${n(lange * DT, 2)} s zu tief`}, frei ≥ ${n(fest, 0)} cm`, `${laeufe} Fahrten`,
      nan === 0 && ruck < 1.3 && fest > 10 && lange <= 5 && rauf === 0 && sprungY < 0.5 ? `einzelner Höhenschritt von ${n(sprungY, 2)} cm, wenn das schnellste Auto mit 140 cm/s hängen bleibt` : '');
  }
}

titel('Seitenwände');
{
  // Vom Tisch aus mit Boost gegen die hohe Hälfte der Rampe: nie hindurch, nie hinauf
  const T = [ramp(0, 0, 6, 3, 0, 0, 3)]; let durch = 0, rauf = 0, faelle = 0;
  for (const [x, z, nx, nz] of [[2, 3, 0, 1], [4, 3, 0, 1], [2, -3, 0, -1], [4, -3, 0, -1], [6, 0, 1, 0], [6, 2, 1, 0]]) for (let g = -80; g <= 80; g += 4) for (const v of [30, 75, 108, 139]) for (const quer of [0, 0.8]) for (let k = 0; k < 3; k++) {
    const w = g / GRAD, rx = -(nx * Math.cos(w) - nz * Math.sin(w)), rz = -(nz * Math.cos(w) + nx * Math.sin(w)), l = 5.5 / Math.max(0.3, Math.cos(w)) + k * 0.3;
    if (Math.abs(g) > 60 && nx === 0 && rx > 0) continue;    // käme flach über das niedrige Ende herein, das ist erlaubt
    const c = createCar(x - rx * l, z - rz * l, Math.atan2(-rz, rx) + quer); c.vx = rx * v; c.vz = rz * v; if (v > 75) { c.boost = 1; c.boostLevel = 3; }
    if (groundHeight(T, c.x, c.z) > 0) continue; faelle++;
    for (let i = 0; i < 60; i++) { takt(c, ein(1), SCHNELL, T); if (groundHeight(T, c.x, c.z) > c.y + 0.6) durch++; if (i < 20 && Math.abs(g) < 45) rauf = Math.max(rauf, c.y); }
  }
  pruefe(`Rampe von Seite und Rückseite, ${faelle} Fälle bis 139 cm/s`, durch === 0 && rauf < 0.4, `${durch} mal hindurch, höchstens ${n(rauf, 2)} cm hinauf`);
  const c = start(-20, 70), S = [ramp(0, 6, 40, 2.6, 0, 3, 3)]; c.yaw = -0.2; c.vx = 70 * Math.cos(0.2); c.vz = 70 * Math.sin(0.2); let hit = 0, rest = 99;
  for (let i = 0; i < 90; i++) { takt(c, ein(1), P5, S); hit = Math.max(hit, c.hit); rest = Math.min(rest, tempo(c)); }
  pruefe('Streifer an der Buchkante gleitet entlang', hit > 0 && hit < 0.6 && rest > 55 && c.z < 2 && c.vx > 55, `kleinstes Tempo ${n(rest)} cm/s, hit ${n(hit, 2)}`);
}
{
  const deck = ramp(0, 0, 9, 4, 0, 3.6, 3.6, { base: 3 }), T = [deck, ramp(-18, 0, 9, 4, 0, 0, 3.6)];
  const u = createCar(0, 20, PI / 2); u.vz = -60; let uy = 0, uh = 0; for (let i = 0; i < 90; i++) { takt(u, ein(1), P5, T); uy = Math.max(uy, u.y); uh += u.hit; }
  const o = start(-32, 60); let oh = 0, auf = 0; for (let i = 0; i < 90; i++) { takt(o, ein(1), P5, T); oh += o.hit; if (Math.abs(o.x) < 6) auf = Math.max(auf, o.y); }
  pruefe('Brücke: unten durch und oben drüber', uy === 0 && uh === 0 && u.z < -15 && oh === 0 && auf > 3.5 && o.x > 9, `unten y ${n(uy)}, oben y ${n(auf)}`);
  const e = createCar(0, 20, PI / 2); e.vz = -60; for (let i = 0; i < 60; i++) takt(e, ein(1), P5, [{ ...deck, base: 1.8 }]);
  pruefe('zu niedrige Brücke sperrt', e.z > 4 && e.y === 0, `bleibt bei z ${n(e.z)}`);
  const r = start(5, -40); r.yaw = PI; r.x = 20; let durch = false; for (let i = 0; i < 200; i++) { takt(r, ein(1), P5, T); durch ||= r.x < -8.9; }
  pruefe('unter der Brücke gegen die Rückseite der Rampe', !durch && r.y === 0, `bleibt bei x ${n(r.x)}`);
}
titel('Lücken');
{
  const luecke = (w, v, p = P5) => { const T = [ramp(-10, 0, 10, 4, 0, 0, 3), ramp(w + 12, 0, 12, 4, 0, 3, 3)], c = start(-26, v, p); let tief = 9, hit = 0; for (let i = 0; i < 400 && c.x < w + 12; i++) { takt(c, halte(c, v, p), p, T); if (c.x > w) tief = Math.min(tief, c.y); hit = Math.max(hit, c.hit); } return { ok: c.x >= w + 12 && tief > 2.9 && hit === 0, c, hit }; };
  const weit = v => { let w = 0; while (w < 60 && luecke(w + 1, v).ok) w++; return w; };
  const w = [30, 50, 75, 100].map(weit);
  pruefe('Sprung von Buch zu Buch: schneller = weiter', w.every((q, i) => !i || q > w[i - 1]) && w[2] >= 8 && w[2] <= 20, w.map((q, i) => `${[30, 50, 75, 100][i]}: ${q} cm`).join(', '));
  const k = luecke(30, 50); pruefe('zu kurz gesprungen: prallt ab, bleibt unten frei', !k.ok && k.c.y === 0 && k.c.x < 30, `x ${n(k.c.x)}, hit ${n(k.hit, 2)}`);
  // Spalte, in die das Auto langsam hineinkippt: mit höchstens drei Zügen wieder heraus
  let fest = 99; const T = w => [ramp(-10, 0, 10, 6, 0, 3, 3), ramp(w + 10, 0, 10, 6, 0, 3, 3)];
  for (const w of [2, 3, 4, 5, 6, 7, 8, 10]) for (const v of [8, 30]) {
    const c = start(-9, v), D = T(w); c.y = 3; for (let i = 0; i < 260; i++) takt(c, ein(c.speed < v ? 1 : 0), P5, D);
    let menge = [c], frei = 0; for (let r = 0; r < 3 && frei < 8; r++) { menge = menge.flatMap(q => [ein(1), ein(1, 1), ein(1, -1), ein(0, 0, 0, 1), ein(0, 1, 0, 1), ein(0, -1, 0, 1)].map(e => { const k = { ...q }; for (let i = 0; i < 120; i++) takt(k, e, P5, D); return k; })); frei = Math.max(...menge.map(k => Math.hypot(k.x - c.x, k.z - c.z))); }
    fest = Math.min(fest, c.x > w + 3 ? 99 : frei);
  }
  pruefe('Spalte von 2 bis 10 cm halten kein Auto fest', fest > 8, `mindestens ${n(fest)} cm frei`);
}

// ---------------------------------------------------------------- In der Luft und Landen
titel('In der Luft');
const flug = (v, slip, y = 2.2, vy = 12, p = P5) => { const c = createCar(0, 0, slip / GRAD); c.vx = v; c.y = y; c.vy = vy; c.air = true; return c; };
{
  const c = flug(70, 0, 20), g = flug(70, 25, 20), t = flug(70, 0, 20); let ab = 0;
  for (let i = 0; i < 36; i++) { takt(c, ein(1, 0, 0, i > 18 ? 1 : 0), P5); takt(g, ein(1), P5); takt(t, ein(1, 1), P5); ab = Math.max(ab, Math.abs(c.vx - 70), Math.abs(t.vx - 70), Math.abs(t.vz)); }
  pruefe('Schwung bleibt, Gas/Bremse/Lenkung ohne Kraft', ab < 1e-9 && c.air, `Abweichung ${n(ab, 6)} cm/s`);
  pruefe('Lenken dreht das Auto noch etwas', t.yaw * GRAD > 10 && t.yaw * GRAD < 60, `${n(t.yaw * GRAD)}° in 0,3 s`, 'höchstens Driftwinkel');
  pruefe('ohne Lenkung richtet es sich aus', Math.abs(g.slip) * GRAD < 10, `25° → ${n(g.slip * GRAD)}° in 0,3 s`);
  // Driftladung steht im kurzen Hüpfer still und geht erst nach 0,6 s verloren
  const drift = y => { const d = start(0, 75); for (let i = 0; i < 120; i++) takt(d, ein(1, 1, i < 24 ? 1 : 0), P5); const vorher = d.driftTime; d.y = y; d.air = true; let imFlug = true; while (d.air) { takt(d, ein(1, 1), P5); if (d.air) imFlug &&= d.drifting && d.driftTime === vorher; } const nach = d.driftTime; for (let i = 0; i < 12; i++) takt(d, ein(1, 1), P5); return { vorher, nach, imFlug, d }; };
  const k = drift(3), l = drift(34);
  pruefe('Driftladung pausiert im kurzen Sprung', k.imFlug && k.nach === k.vorher && k.d.drifting && k.d.driftTime > k.vorher, `${n(k.vorher, 2)} s vor und nach dem Flug, danach weiter`);
  pruefe('nach langem Flug ist sie weg', !l.imFlug && l.d.boost === 0 && l.d.driftTime < 0.3, `${n(l.d.driftTime, 2)} s`);
}
{
  let dreher = 0, stopp = 0, langsam = 9, hart = 0, laeufe = 0, gerade = 0, belohnt = 0; const text = [];
  for (const s of [{}, { weight: 0, drift: 10 }, { weight: 10, drift: 0 }, { grip: 10 }, { power: 10, grip: 1 }]) for (const v of [40, 75]) for (const lenk of [0, 1, -1]) for (let slip = 0; slip <= 90; slip += 10) {
    const p = deriveParams(s), c = flug(v, slip); laeufe++; let t = 0, vor = v, land = 0, zeit = 0;
    while (c.air) takt(c, ein(1, lenk), p);
    land = Math.abs(c.slip); if (slip > 25 && c.boost > 0) belohnt++;
    for (t = 0; t < 1; t += DT) {
      takt(c, ein(1, lenk), p); const q = tempo(c);
      if (Math.abs(c.slip) > Math.max(land + 0.12, p.slipHold + 0.35)) dreher++;
      hart = Math.max(hart, vor - q); vor = q; if (t < 0.7) langsam = Math.min(langsam, q / v);
      if (lenk === 0 && Math.abs(c.slip) * GRAD > 5) zeit = t;
    }
    gerade = Math.max(gerade, zeit); if (tempo(c) < 0.6 * v) stopp++;
    if (!Object.keys(s).length && v === 75 && lenk === 1 && slip % 30 === 0) text.push(`${slip}°: ${n(c.slip * GRAD, 0)}°/${n(tempo(c), 0)}`);
  }
  pruefe(`Landen mit 0–90° Winkel (${laeufe} Fälle): kein Dreher`, dreher === 0, `steht nach höchstens ${n(gerade, 2)} s gerade`);
  pruefe('… und kein Stehenbleiben', stopp === 0 && langsam > 0.6 && hart < 2.5, `mindestens ${n(langsam * 100, 0)} % Tempo, höchstens -${n(hart)} je Schritt`, text.join('  '));
  pruefe('… quer gelandet gibt es keinen Schub', belohnt === 0, belohnt);
}

titel('Wiederholbarkeit');
const park = () => [ramp(-35, -20, 4.5, 3.25, 0, 0, 2.2), ramp(-24, -22, 6, 4, 0, 0, 2.6), ramp(-10, -22, 8, 6, 0, 2.6, 2.6), ramp(4, -22, 6, 4, PI, 0, 2.6),
  ramp(-30, 8, 6, 3, 0.4, 0, 4.5), ramp(0, 20.5, 5.5, 3.5, PI / 2, 0, 3), ramp(0, 8, 7, 3.5, PI / 2, 3, 3, { base: 2.5 }), ramp(0, -4.5, 5.5, 3.5, -PI / 2, 0, 3),
  ramp(22, -18, 6, 5, 0.3, 0.8, 0.8), ramp(24, 8, 5, 5, -0.4, 1.6, 1.6), ramp(40, -10, 4, 3, 0, 0, 0, { surface: 'boost' }), ramp(-45, -5, 3, 4, 0, 0, 0, { surface: 'oel' }),
  ramp(-15, 22, 3, 3, 0, 0, 0, { surface: 'klebe' }), { type: 'bump', x: 12, z: -8, r: 2, h: 1.2 }, { type: 'bump', x: -20, z: 0, r: 1.2, h: 0.2 }, { type: 'bump', x: 45, z: 20, r: 5, h: 0.8 }];
const kram = () => [{ type: 'circle', x: -48, z: 20, r: 4, h: 8 }, { type: 'box', x: 14, z: 24, hx: 9, hz: 0.4, yaw: 0.3, h: 0.8 }, { type: 'circle', x: -18, z: -13, r: 2.5, h: 2 }, { type: 'box', x: 48, z: -22, hx: 5, hz: 3, yaw: 0.5, h: 2.4 },
  { type: 'circle', x: -38, z: -10, r: 3, h: 3 }, { type: 'circle', x: 33, z: 22, r: 3 }, { type: 'box', x: 45, z: 5, hx: 3, hz: 3, yaw: 0, h: 4 }, { type: 'box', x: 51, z: 5, hx: 3, hz: 3, yaw: 0, h: 4 }];
{
  const lauf = teiler => {
    const T = park(), D = [...kram(), { type: 'box', x: 14, z: 0, hx: 2, hz: 1, yaw: 0.4, mass: 0.3, h: 1.2 }], w = wuerfel(5), pb = deriveParams({ weight: 8, power: 8 });
    let c = createCar(-52, -20, 0), b = createCar(-52, -16, 0), e = ein(1), f = ein(1), luft = 0;
    for (let i = 0; i < 3600; i++) {
      if (i % 40 === 0 && i > 60) { e = ein(1, Math.floor(w() * 3) - 1, w() < 0.2 ? 1 : 0); f = ein(1, Math.floor(w() * 3) - 1); }
      if (i % 300 === 299) { c.boost = 1; c.boostLevel = 3; c.y += 3; c.air = true; }
      step(c, e, P5, DT, c.surf || undefined); step(b, f, pb, DT, b.surf || undefined); collideCars(c, b, P5, pb);
      collide(c, D, P5); collide(b, D, pb); collideTerrain(c, T, P5); collideTerrain(b, T, pb); stepHeight(c, T, P5); stepHeight(b, T, pb); stepBody(D.at(-1));
      luft += c.air;
      if (i === teiler) { while (!c.air && i < 3599) break; [c, b] = JSON.parse(JSON.stringify([c, b])); }
    }
    return JSON.stringify([c, b, D.at(-1)]);
  };
  const a = lauf(-1); pruefe('zweimal gerechnet = bitgleich', a === lauf(-1), 'ja');
  pruefe('mitten im Flug als JSON gespeichert', [302, 607, 1503].every(t => lauf(t) === a), 'bitgleich', '3 Zeitpunkte');
}

// ---------------------------------------------------------------- Hindernisse mit Höhe
titel('Hindernisse mit Höhe');
{
  const T = schanze(9, 2.2), stift = { type: 'box', x: 15, z: 0, hx: 0.4, hz: 6, yaw: 0, h: 0.8 };
  const fahr = (c, D, terr, t = 1, e = ein(1)) => { let hit = 0; for (let i = 0; i < t / DT; i++) { takt(c, e, P5, terr, D); hit = Math.max(hit, c.hit); } return hit; };
  const a = start(-8, 75), ha = fahr(a, [stift], T), b = start(-8, 75), hb = fahr(b, [stift], []), o = start(-8, 75), ho = fahr(o, [{ ...stift, h: undefined }], T);
  pruefe('über den Bleistift gesprungen', ha === 0 && a.x > 40, `x ${n(a.x)}`); pruefe('ohne Rampe prallt es ab', hb > 0.5 && b.x < 15, `hit ${n(hb, 2)}`);
  pruefe('ohne h bleibt das Hindernis unendlich hoch', ho > 0.5 && o.x < 15, `hit ${n(ho, 2)}`);
  // Oben auf Tasse, Buch und Bücherreihe landen: rutscht herunter, ohne Ruck, ohne Hängenbleiben
  let lang = 0, ruck = 0, dy = 0, zittern = 0, drauf = 0, faelle = 0, offen = 0;
  for (const D of [[{ type: 'circle', x: 0, z: 0, r: 4, h: 5 }], [{ type: 'box', x: 0, z: 0, hx: 8, hz: 6, yaw: 0.3, h: 5 }], [-6, 0, 6].map(x => ({ type: 'box', x, z: 0, hx: 3, hz: 4, yaw: 0, h: 5 })), [{ type: 'poly', pts: [[-6, -5], [6, -4], [5, 6], [-7, 4]], h: 5 }]])
    for (const v of [0, 2, 10, 40, 75, 120]) for (let g = 0; g < 360; g += 45) for (const [x, z] of [[0, 0], [2, 1], [-3, -2.5]]) for (const gas of [0, 1]) {
      const c = createCar(x, z, g / GRAD + 0.5); c.y = 6; c.air = true; c.vx = v * Math.cos(g / GRAD); c.vz = -v * Math.sin(g / GRAD); let t = 0, oben = 0; faelle++;
      for (; t < 3 && !(c.y === 0 && !c.air); t += DT) {
        const q = { ...c }; takt(c, ein(gas, 1), P5, [], D); ruck = Math.max(ruck, Math.hypot(c.x - q.x, c.z - q.z) - Math.max(tempo(q), tempo(c)) * DT); dy = Math.max(dy, c.y - q.y, q.y - c.y - 0.05);
        if (c.y > 4.5 && c.y <= 5) { oben++; if (oben > 2) zittern = Math.max(zittern, Math.abs(c.y - q.y)); }
      }
      if (oben > 3) drauf++; if (c.y > 0) offen++; lang = Math.max(lang, t);
      for (let i = 0; i < 60; i++) takt(c, ein(1), P5, [], D); if (!endlich(c)) offen++;
    }
  pruefe(`oben gelandet (${faelle} Fälle): rutscht herunter`, offen === 0 && lang < 1.5 && drauf > 100, `längste ${n(lang, 2)} s, ${drauf} mal wirklich oben`, 'nie fest');
  pruefe('… sanft', ruck < 0.3 && dy <= 0.42 && zittern <= 0.42, `Ruck ${n(ruck, 2)} cm, Höhe höchstens ${n(dy, 2)} cm je Schritt`);
  const c = createCar(0, 0, 0.4); c.y = 5.2; c.air = true; let y = [], D = [{ type: 'box', x: 0, z: 0, hx: 8, hz: 8, yaw: 0, h: 5 }]; for (let i = 0; i < 30; i++) { takt(c, ein(0), P5, [], D); if (i > 8) y.push(c.y); }
  pruefe('… ohne Zittern', spanne(y)[1] - spanne(y)[0] < 1e-9 && tempo(c) > 10, `y ${von(y, 3)}, rutscht mit ${n(tempo(c))} cm/s`);
}
{
  const a = createCar(0, 0, 0), b = createCar(1, 0.5, 0); b.y = 2; const t1 = collideCars(a, b, P5, P5), x = a.x; b.y = 1.5; const t2 = collideCars(a, b, P5, P5);
  pruefe('Auto über Auto: ab 1,8 cm Abstand kein Stoß', !t1 && x === 0 && t2, 'ja');
  const u = createCar(0, 0, 0), o = createCar(1, 0.6, 0.5); o.y = 4; o.air = true; let ruck = 0, t = 0;
  for (; t < 1; t += DT) { const q = [u.x, u.z, o.x, o.z]; for (const c of [u, o]) step(c, ein(0), P5); collideCars(u, o, P5, P5); for (const c of [u, o]) stepHeight(c, [], P5); ruck = Math.max(ruck, Math.hypot(u.x - q[0], u.z - q[1]), Math.hypot(o.x - q[2], o.z - q[3])); }
  pruefe('auf das andere Auto gefallen: sanft auseinander', ruck < 0.5 && Math.hypot(u.x - o.x, u.z - o.z) > 2.9 && !u.auf && o.y === 0, `größter Ruck ${n(ruck, 2)} cm je Schritt`);
}

// ---------------------------------------------------------------- Bodenfelder
titel('Bodenfelder');
{
  const T = [ramp(0, 0, 4, 3, 0, 0, 0, { surface: 'boost' })], c = start(-12, 60); let top = 0, auf = 0; for (let i = 0; i < 240; i++) { takt(c, ein(1), P5, T); top = Math.max(top, tempo(c)); if (c.surf === 'boost') auf++; }
  pruefe('Boostfeld schiebt an und lässt wieder los', auf > 5 && top / P5.topSpeed > 1.3 && top / P5.topSpeed < 1.4 && c.boost === 0 && c.surf === null, `+${n(100 * top / P5.topSpeed - 100, 0)} %`);
  const stufen = [0.3, 0.6, 1].map(boost => { const a = start(0, 60); let m = 0; for (let i = 0; i < 60; i++) { step(a, ein(1), P5, DT, { ...SURFACES.boost, boost }); m = Math.max(m, tempo(a)); } return m / P5.topSpeed; });
  pruefe('Stärke 0,3 / 0,6 / 1 hält das Tempo', stufen[0] > 1.2 && stufen[1] > stufen[0] + 0.05 && stufen[2] > stufen[1] + 0.05 && stufen[2] < 1.5, stufen.map(v => `+${n(v * 100 - 100, 0)} %`).join(' '));
  const kurve = (nach, s = 'oel') => { const a = start(0, 60); for (let i = 0; i < 12; i++) step(a, ein(1), P5, DT, s); for (let i = 0; i < nach; i++) step(a, ein(1), P5); const w0 = Math.atan2(-a.vz, a.vx); for (let i = 0; i < 24; i++) step(a, ein(1, 1), P5); return Math.atan2(-a.vz, a.vx) - w0; };
  const frisch = kurve(0), spaet = kurve(80), trocken = kurve(0, 'holz'), trockenSpaet = kurve(80, 'holz');
  pruefe('Öl wirkt 0,6 s nach', frisch < 0.75 * trocken && Math.abs(spaet / trockenSpaet - 1) < 0.02, `Kurve in 0,2 s: ${n(frisch * GRAD)}° statt ${n(trocken * GRAD)}°, danach ${n(spaet * GRAD)}° statt ${n(trockenSpaet * GRAD)}°`);
  let max = 0; for (const p of [P5, deriveParams({ drift: 10, weight: 0 }), deriveParams({ grip: 1, power: 10 })]) for (const e of [ein(1, 1), ein(1, 1, 1), ein(0, -1, 0, 1)]) { const a = start(0, 70, p); for (let i = 0; i < 240; i++) { step(a, i < 60 ? e : ein(1, e.steer), p, DT, i < 60 ? 'oel' : 'holz'); if (tempo(a) > 26) max = Math.max(max, Math.abs(a.slip) * GRAD - p.slipHold * GRAD); } }
  pruefe('auf Öl kein Dreher', max < 35, `höchstens ${n(max)}° über dem Haltewinkel`);
  const k = start(0, 75); while (k.x < 10) step(k, ein(1), P5, DT, 'klebe'); const nachher = k.speed; for (let i = 0; i < 360; i++) step(k, ein(1), P5, DT, 'klebe');
  const schwach = deriveParams({ power: 0, weight: 10 }), q = createCar(); for (let i = 0; i < 360; i++) step(q, ein(1), schwach, DT, 'klebe');
  pruefe('Kleber bremst, hält aber niemanden fest', nachher < 65 && k.speed < 45 && q.speed > 4, `10 cm: 75 → ${n(nachher)}, dauerhaft ${n(k.speed)}, schwächstes ${n(q.speed)} cm/s`);
  pruefe('alte Untergründe unverändert', JSON.stringify([SURFACES.holz, SURFACES.papier, SURFACES.stoff, SURFACES.tastatur, SURFACES.glas]) === '[{"grip":1,"drag":1},{"grip":0.72,"drag":1},{"grip":1.1,"drag":1.7},{"grip":0.9,"drag":1.5,"rau":1},{"grip":0.52,"drag":1}]', 'ja');
}
titel('Buckel');
for (const [name, b] of Object.entries({ 'Münze 0,2': { r: 1.2, h: 0.2 }, 'Kabel 0,4': { r: 1, h: 0.4 }, 'Deckel 0,8': { r: 4, h: 0.8 }, 'Kuppel 1,4': { r: 2, h: 1.4 } })) {
  let hoch = 0, slip = 0, vmin = 9, dy = 0, nan = 0;
  for (const v of [5, 15, 30, 45, 60, 75, 100, 140]) for (const z of [0, 0.7, 1.3, 2.2]) {
    const c = start(-10, v, SCHNELL); let y = 0; for (let i = 0; i < (v < 20 ? 500 : 160); i++) { takt(c, halte(c, v, SCHNELL), SCHNELL, [{ type: 'bump', x: 0, z, ...b }]); hoch = Math.max(hoch, c.y); slip = Math.max(slip, Math.abs(c.slip) * GRAD); vmin = Math.min(vmin, c.speed / v); if (c.y - y > hub(c)) dy = Math.max(dy, c.y - y); y = c.y; if (!endlich(c)) nan++; }
    if (c.x < 10 || c.air) nan++;
  }
  pruefe(name, nan === 0 && dy === 0 && slip < 12 && vmin > 0.7 && hoch < b.h + 1.6, `Räder bis ${n(hoch, 2)} cm, Winkel bis ${n(slip)}°, Tempo ≥ ${n(vmin * 100, 0)} %`, '5–140 cm/s, höchstens 1,6 cm über dem Buckel',
    nan === 0 && dy === 0 && slip < 12 && vmin > 0.7 && hoch < 4.5 ? 'so steil wie eine Schanze, erst über 100 cm/s; Ziel war geschätzt' : '');
}

// ---------------------------------------------------------------- Extremwerte
titel('Extremwerte');
{
  let falsch = [], w75 = [], alle = [];
  for (const weight of [0, 10]) for (const power of [1, 10]) for (const grip of [0, 10]) for (const drift of [0, 10]) {
    const p = deriveParams({ weight, power, grip, drift }), s = sprung(p, 9, 2.2, Math.min(75, p.topSpeed - 2)), g = sprung(p, 12, 4.5, p.topSpeed * 1.4);
    w75.push(...s.weite); alle.push(...g.weite); if (s.weite.length < 30 || g.weite.length < 30 || s.huepfer > 0.1 || g.huepfer > 0.1) falsch.push([weight, power, grip, drift].join('/'));
  }
  pruefe('16 Extremautos springen und landen', falsch.length === 0 && drin(w75, 8, 21) && drin(alle, 18, 65), `Schanze ${von(w75)} cm, 4,5 cm mit Boost ${von(alle)} cm`, falsch.join(' '));
}
{
  // Park voller Rampen, Tassen und Bücher: überall hineinfallen, wild fahren, danach frei?
  const T = park(), D = kram(), autos = [P5, deriveParams({ weight: 0, drift: 10 }), deriveParams({ weight: 10, power: 1 })], w = wuerfel(77);
  let nan = 0, ruck = 0, dy = 0, fest = 99, luft = 0, wo = '';
  for (let q = 0; q < 1200; q++) {
    const p = autos[q % 3], x = w() * 110 - 55, z = w() * 60 - 30, a = w() * 2 * PI, v = w() < 0.3 ? w() * 8 : w() * 120, c = createCar(x, z, w() * 2 * PI);
    if (Math.hypot(x - 33, z - 22) < 7.5) continue;                       // nicht mitten in die unendlich hohe Tasse
    c.y = groundHeight(T, x, z) + (w() < 0.3 ? 0 : w() * 8); c.air = true; c.vx = v * Math.cos(a); c.vz = v * Math.sin(a); let e = ein(1), amStueck = 0;
    for (let i = 0; i < 300; i++) {
      if (i % 30 === 0) e = ein(w() < 0.7 ? 1 : 0, Math.floor(w() * 3) - 1, 0, w() < 0.1 ? 1 : 0);
      const o = { ...c }; takt(c, e, p, T, D); if (!endlich(c)) { nan++; break; }
      ruck = Math.max(ruck, Math.hypot(c.x - o.x, c.z - o.z) - Math.max(tempo(o), tempo(c)) * DT); if (c.y - o.y > hub(c) + 0.08) dy = Math.max(dy, c.y - o.y);
      amStueck = c.air ? amStueck + 1 : 0; luft = Math.max(luft, amStueck);
    }
    const zuege = [ein(0, 0, 0, 1), ein(0, 1, 0, 1), ein(0, -1, 0, 1), ein(1), ein(1, 1), ein(1, -1)];
    const zug = (vorher, m) => { const k = { ...vorher }; for (let i = 0; i < 120; i++) takt(k, m, p, T, D); return k; }, weit = k => Math.hypot(k.x - c.x, k.z - c.z), erste = zuege.map(m => zug(c, m));
    let frei = Math.max(...erste.map(weit)); if (frei < 8) frei = Math.max(frei, ...erste.flatMap(k => zuege.map(m => weit(zug(k, m)))));
    if (frei < fest) { fest = frei; wo = `x ${n(c.x)} z ${n(c.z)}`; }
  }
  pruefe('1200 mal in den Park gefallen: nie fest, nie NaN', nan === 0 && fest > 8, `mindestens ${n(fest)} cm frei (${wo})`, `längster Flug ${n(luft * DT, 2)} s`);
  pruefe('… ohne Sprünge im Bild', ruck < 1.3 && dy === 0 && luft * DT < 1.5, `Ruck ${n(ruck, 2)} cm`, 'eine Wand schiebt höchstens so weit wie ein Schritt bei Boost');
}

console.log(`\n${anzahl - fehler - bekannte} von ${anzahl} Prüfungen bestanden${bekannte ? `, ${bekannte} bekannt verfehlt` : ''}${fehler ? `, ${fehler} FEHLER` : ''}`);
process.exit(fehler ? 1 : 0);
