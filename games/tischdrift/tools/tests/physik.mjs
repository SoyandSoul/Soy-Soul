// Prüft die Fahrphysik ohne Grafik. Aufruf: node games/tischdrift/tools/tests/physik.mjs
// Gibt eine Tabelle aus; bei einem Fehler endet das Skript mit Code 1.
import {
  DT, STAT_KEYS, SURFACES, NORMAL, deriveParams, createCar, step, collide, stepBody, collideCars, resetCar,
} from '../../shared/physics.js';

const GRAD = 180 / Math.PI;
const n = (v, k = 1) => Number(v).toFixed(k);
const tempo = c => Math.hypot(c.vx, c.vz);
let fehler = 0, anzahl = 0;
function pruefe(name, ok, wert, ziel = '') {
  anzahl++; if (!ok) fehler++;
  console.log(`${ok ? '  ok  ' : 'FEHLER'} ${name.padEnd(46)} ${String(wert).padEnd(34)} ${ziel}`);
}
const titel = t => console.log(`\n— ${t}`);
const ein = (throttle, steer = 0, handbrake = 0, brake = 0) => ({ throttle, steer, handbrake, brake });
// fährt `t` Sekunden; plan(zeit, auto) liefert die Eingabe, jedes(auto, zeit) schaut zu
function fahre(c, p, t, plan, jedes, surface = NORMAL) {
  const N = Math.round(t / DT);
  for (let i = 0; i < N; i++) { step(c, plan(i * DT, c), p, DT, surface); jedes?.(c, i * DT); }
  return c;
}
function auto(p, v = p.topSpeed, yaw = 0) {
  const c = createCar(0, 0, yaw);
  c.vx = v * Math.cos(yaw); c.vz = -v * Math.sin(yaw); c.speed = v;
  return c;
}
// kleiner fester Zufall nur für Testeingaben
function wuerfel(s) { return () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648; }
const endlich = c => Object.values(c).every(v => typeof v !== 'number' || Number.isFinite(v));

const P5 = deriveParams({ power: 5, grip: 5, steer: 5, weight: 5, drift: 5 });

// ---------------------------------------------------------------- Vorzeichen
titel('Vorzeichen');
{
  const c = fahre(createCar(), P5, 1, () => ein(1));
  pruefe('Gas bei yaw 0 fährt nach +x', c.x > 20 && Math.abs(c.z) < 1e-9 && c.speed > 0, `x ${n(c.x)}  z ${n(c.z)}`);
  const h = fahre(createCar(0, 0, Math.PI / 2), P5, 1, () => ein(1));
  pruefe('Gas bei yaw 90° fährt nach -z', h.z < -20 && Math.abs(h.x) < 1e-6, `x ${n(h.x)}  z ${n(h.z)}`);
  const l = fahre(createCar(), P5, 0.5, () => ein(1, 1));
  pruefe('Lenken +1: yaw wächst, Auto geht nach -z', l.yaw > 0.1 && l.z < 0 && l.steer > 0, `yaw ${n(l.yaw * GRAD)}°  z ${n(l.z)}`);
  const r = fahre(createCar(), P5, 1, () => ein(0, 1, 0, 1));
  pruefe('Rückwärts links: Nase schwenkt nach rechts', r.speed < 0 && r.x < 0 && r.yaw < -0.1 && r.z < 0, `v ${n(r.speed)}  yaw ${n(r.yaw * GRAD)}°  z ${n(r.z)}`, 'Heck geht nach links (-z)');
  const d = fahre(auto(P5), P5, 0.6, t => ein(1, 1, t < 0.2 ? 1 : 0));
  pruefe('Linksdrift: slip > 0, Räder lenken gegen', d.slip > 0.3 && d.steer < 0, `slip ${n(d.slip * GRAD)}°  Rad ${n(d.steer * GRAD)}°`);
  pruefe('Karosserie neigt sich nach außen (roll > 0)', d.roll > 0.02, n(d.roll, 3));
}

// ---------------------------------------------------------------- Tempo
titel('Tempo (5/5/5/5/5)');
function messeTempo(p) {
  const c = createCar(); let t80 = 0;
  const vs = []; fahre(c, p, 6, () => ein(1), a => vs.push(a.speed));
  t80 = (vs.findIndex(v => v >= 0.8 * c.speed) + 1) * DT;
  let stopp = 0; const b = auto(p); while (b.speed > 0.5 && stopp < 5) { step(b, ein(0, 0, 0, 1), p); stopp += DT; }
  return { top: c.speed, t80, stopp, weg: b.x };
}
{
  const m = messeTempo(P5);
  pruefe('Höchsttempo', Math.abs(m.top - 64) < 3, `${n(m.top)} cm/s`, 'etwa 64');
  pruefe('0 bis 80 %', Math.abs(m.t80 - 0.9) < 0.07, `${n(m.t80, 2)} s`, 'etwa 0,9');
  pruefe('Vollbremsung', Math.abs(m.stopp - 0.6) < 0.07, `${n(m.stopp, 2)} s / ${n(m.weg)} cm`, 'etwa 0,6 s');
  const r = fahre(createCar(), P5, 2, () => ein(0, 0, 0, 1));
  pruefe('Rückwärtsgang langsam', r.speed < -15 && r.speed > -30, `${n(r.speed)} cm/s`);
  const s = fahre(auto(P5), P5, 3, () => ein(0));
  pruefe('Rollt aus und steht ganz still', tempo(s) === 0 && s.yawRate === 0, `${n(s.x)} cm Ausrollweg`);
}

// ---------------------------------------------------------------- Kurve ohne Drift
titel('Kurve ohne Handbremse');
function kurve(p, v, dauer = 3) {
  const c = auto(p, v); let weg = 0, dreh = 0, maxSlip = 0, drift = false;
  fahre(c, p, dauer, (t, a) => ein(a.speed < v ? 1 : 0.1, 1), (a, t) => {
    if (t > 1) { weg += tempo(a) * DT; dreh += a.yawRate * DT; }
    maxSlip = Math.max(maxSlip, a.slip * GRAD); drift ||= a.drifting;
  });
  return { R: weg / dreh, v: tempo(c), maxSlip, drift };
}
{
  const h = kurve(P5, 37.5);
  pruefe('Wendekreis bei halbem Tempo', h.R >= 9 && h.R <= 12, `R ${n(h.R)} cm bei ${n(h.v)} cm/s`, '9–12');
  for (const drift of [0, 5]) {
    const p = deriveParams({ drift }); let schlimm = 0, d = false;
    for (const v of [20, 30, 40, 50, 60]) { const k = kurve(p, v); schlimm = Math.max(schlimm, k.maxSlip); d ||= k.drift; }
    pruefe(`Volles Lenken 20–60 cm/s bleibt sauber (drift ${drift})`, !d && schlimm < 8, `größter Driftwinkel ${n(schlimm)}°`);
  }
  const g = fahre(auto(P5), P5, 3, () => ein(1, 1));
  pruefe('Vollgas + voll lenken bei Höchsttempo: kein Drift', !g.drifting, `R ${n(tempo(g) / g.yawRate)} cm bei ${n(tempo(g))} cm/s`);
}

// ---------------------------------------------------------------- Drift
// Ein ganzer Drift: Einleiten, halten, geradestellen. dir = +1 links, -1 rechts
function drift(p, { tap = 0.2, art = 'hand', dir = 1, halten = 5, v = p.topSpeed, surface = NORMAL } = {}) {
  const c = auto(p, v), z = { max: 0, t25: 9, vmin: 1e9, vm: 0, sm: 0, smin: 1e9, smax: 0, k: 0, an: 0, weg: 0, dreh: 0 };
  let max035 = 0;
  fahre(c, p, halten, t => ein(art === 'lift' && t < tap ? 0 : 1, dir, art === 'hand' && t < tap ? 1 : 0), (a, t) => {
    const s = a.slip * GRAD * dir;
    z.max = Math.max(z.max, s); if (t <= 0.35) max035 = Math.max(max035, s);
    if (s >= 25 && z.t25 === 9) z.t25 = t;
    if (t > 1) { z.k++; z.vm += tempo(a); z.vmin = Math.min(z.vmin, tempo(a)); z.sm += s; z.smin = Math.min(z.smin, s); z.smax = Math.max(z.smax, s); z.an += a.drifting; z.weg += tempo(a) * DT; z.dreh += a.yawRate * DT * dir; }
  }, surface);
  z.max035 = max035; z.gehalten = z.an === z.k; z.vm /= z.k; z.sm /= z.k; z.R = z.weg / z.dreh; z.stufe = c.driftLevel;
  z.gerade = 9; z.ueber = 0; z.boost = 0;
  fahre(c, p, 1.5, () => ein(1), (a, t) => {
    const s = a.slip * GRAD * dir;
    if (s < 5 && z.gerade === 9) z.gerade = t;
    z.ueber = Math.max(z.ueber, -s); z.boost = Math.max(z.boost, tempo(a));
  }, surface);
  z.boost /= p.topSpeed;
  return z;
}
titel('Drift einleiten (5/5/5/5/5)');
for (const tap of [0.15, 0.2, 0.25, 0.3]) {
  const d = drift(P5, { tap });
  pruefe(`Handbremse ${n(tap, 2)} s + lenken`, d.t25 <= 0.35 && d.max <= 40 && d.max035 >= 25, `25° nach ${n(d.t25, 2)} s, größter ${n(d.max)}°`, '25–40° in 0,35 s');
}
{
  const d = drift(P5, { art: 'lift', tap: 0.25 });
  pruefe('Gas 0,25 s weg + voll lenken', d.gehalten && d.t25 <= 0.4, `25° nach ${n(d.t25, 2)} s`, 'driftet');
}
titel('Drift halten und beenden');
for (const dir of [1, -1]) {
  const d = drift(P5, { dir });
  const seite = dir > 0 ? 'links' : 'rechts';
  pruefe(`5 s halten, ${seite}, nur digital`, d.gehalten && d.smin > 20 && d.smax < 45, `${n(d.smin)}–${n(d.smax)}°, R ${n(d.R)} cm`, 'kein Dreher');
  pruefe(`Tempo im Dauerdrift, ${seite}`, d.vmin / P5.topSpeed >= 0.7, `${n(100 * d.vmin / P5.topSpeed, 0)} % (${n(d.vm)} cm/s)`, 'mindestens 70 %');
  pruefe(`Lenkung los: stellt sich gerade, ${seite}`, d.gerade <= 0.5 && d.gerade >= 0.12 && d.ueber < 4, `${n(d.gerade, 2)} s, Überschwinger ${n(d.ueber)}°`, 'bis 0,5 s, kein Schnapper');
}
{
  const c = auto(P5); let null_ = 9, drueben = 9, max = 0, weg = false;
  fahre(c, P5, 3, t => ein(1, t < 1 ? 1 : -1, t < 0.2 ? 1 : 0), (a, t) => {
    if (t <= 1) return; const s = a.slip * GRAD;
    if (s < 0) null_ = Math.min(null_, t - 1); if (s < -20) drueben = Math.min(drueben, t - 1);
    max = Math.max(max, -s); weg ||= !a.drifting;
  });
  pruefe('Umlegen links → rechts (Manji)', drueben < 0.6 && max < 45 && !weg, `0° nach ${n(null_, 2)} s, -20° nach ${n(drueben, 2)} s`, 'Ladung bleibt erhalten');
}
{
  // Kurz antippen im Drift (Finger auf/ab, 4× pro Sekunde) darf weder drehen noch hängen
  const c = auto(P5); let min = 99, max = -99;
  fahre(c, P5, 5, t => ein(1, t < 0.8 || t % 0.25 < 0.17 ? 1 : 0, t < 0.2 ? 1 : 0), (a, t) => { if (t > 1) { min = Math.min(min, a.slip * GRAD); max = Math.max(max, a.slip * GRAD); } });
  pruefe('Drift mit getippter Lenkung steuern', c.drifting && min > 5 && max < 40, `${n(min)}–${n(max)}°`);
}

titel('Drift-Taste gedrückt halten');
{
  // Lenkung erst voll in die Kurve, danach wie angegeben; die Taste bleibt die ganze Zeit gedrückt
  const halten = (p, danach, dir = 1, dauer = 5) => {
    const c = auto(p), z = { min: 99, max: -99, vmin: 999, bogen: 0, weg: 0, an: true };
    fahre(c, p, dauer, t => ein(1, t < 0.35 ? dir : danach * dir, 1), (a, t) => { if (t < 1.2) return; const w = a.slip * GRAD * dir; z.min = Math.min(z.min, w); z.max = Math.max(z.max, w); z.vmin = Math.min(z.vmin, tempo(a)); z.weg += tempo(a) * DT; z.bogen += a.yawRate * dir * DT; z.an &&= a.drifting; });
    z.R = z.weg / z.bogen; return z;
  };
  for (const dir of [1, -1]) {
    const frei = halten(P5, 0, dir), voll = halten(P5, 1, dir), h = P5.slipHold * GRAD, seite = dir > 0 ? 'links' : 'rechts';
    const sacht = halten(P5, -0.4, dir);
    pruefe(`ohne Lenken: quer in weitem Bogen, ${seite}`, frei.an && frei.R > 35 && frei.R < 60 && Math.abs(frei.min - 0.62 * h) < 4 && frei.max - frei.min < 3, `${n(frei.min)}–${n(frei.max)}°, R ${n(frei.R)} cm`, 'Drift bleibt stehen');
    pruefe(`hineinlenken: voller Winkel, engere Kurve, ${seite}`, voll.an && Math.abs(voll.max - h) < 4 && voll.R < 12, `${n(voll.min)}–${n(voll.max)}°, R ${n(voll.R)} cm`);
    pruefe(`leicht gegenlenken: rutscht fast geradeaus, ${seite}`, sacht.an && sacht.R > 90 && sacht.min > 10, `${n(sacht.min)}–${n(sacht.max)}°, R ${n(sacht.R)} cm`);
    pruefe(`kein Kriechen, ${seite}`, Math.min(frei.vmin, voll.vmin) > 0.62 * P5.topSpeed, `${n(frei.vmin)} / ${n(voll.vmin)} cm/s`);
  }
  let null_ = 9, drueben = 9; const c = auto(P5);
  fahre(c, P5, 3, t => ein(1, t < 1 ? 1 : -1, 1), (a, t) => { if (t > 1 && a.slip < 0) null_ = Math.min(null_, t - 1); if (t > 1 && a.slip * GRAD < -20) drueben = Math.min(drueben, t - 1); });
  pruefe('gegenlenken legt um, Taste bleibt gedrückt', drueben < 0.75 && c.slip * GRAD < -30, `0° nach ${n(null_, 2)} s, -20° nach ${n(drueben, 2)} s, Ende ${n(c.slip * GRAD)}°`);
  const d = auto(P5); fahre(d, P5, 1.5, () => ein(1, 1, 1)); let gerade = 9; fahre(d, P5, 1.2, () => ein(1), (a, t) => { if (Math.abs(a.slip) * GRAD < 5) gerade = Math.min(gerade, t); });
  pruefe('loslassen: Auto greift wieder', gerade < 0.5 && d.boostLevel >= 0 && Math.abs(d.slip) * GRAD < 2, `${n(gerade, 2)} s`);
  let schlimm = 0, still = 0, zahl = 0;
  for (const power of [1, 5, 10]) for (const grip of [1, 5, 10]) for (const steer of [1, 5, 10]) for (const weight of [0, 5, 10]) for (const drift of [0, 5, 10]) for (const l of [0, 1]) { const p = deriveParams({ power, grip, steer, weight, drift }), z = halten(p, l, 1, 4); zahl++; if (z.max > p.slipHold * GRAD + 12) schlimm++; if (z.vmin < 0.5 * p.topSpeed) still++; }
  pruefe(`${zahl} Fälle mit allen Autos: kein Dreher, bleibt in Fahrt`, schlimm === 0 && still === 0, `${schlimm} Dreher, ${still} zu langsam`);
}

titel('Boost');
{
  let vorher = 0; const texte = []; let ok = true;
  for (const [halten, stufe, soll] of [[0.4, 0, 0], [0.9, 1, 0.18], [1.7, 2, 0.27], [2.8, 3, 0.36]]) {
    const c = fahre(auto(P5), P5, halten, t => ein(1, 1, t < 0.2 ? 1 : 0)); let top = 0, dauer = 0, st = 0;
    fahre(c, P5, 2.5, () => ein(1), a => { top = Math.max(top, tempo(a)); if (a.boost > 0) { dauer += DT; st = a.boostLevel; } });
    const plus = top / P5.topSpeed - 1;
    ok &&= st === stufe && (stufe === 0 ? plus < 0.01 : Math.abs(plus - soll) < 0.05 && plus > vorher && dauer >= 0.55 && dauer <= 1.25 && tempo(c) < 1.05 * P5.topSpeed);
    vorher = plus; if (stufe) texte.push(`+${n(plus * 100, 0)}%/${n(dauer, 2)}s`);
  }
  pruefe('Stufen 1–3 (0,6 / 1,3 / 2,2 s Drift)', ok, texte.join('  '), '+18/27/36 %, 0,6–1,2 s');
}

titel('Handbremse lang');
{
  let dreh = 0; fahre(auto(P5, 20), P5, 2, () => ein(1, 1, 1), a => dreh += a.yawRate * DT);
  pruefe('Bei wenig Tempo: Kreisel auf der Stelle', dreh * GRAD > 360, `${n(dreh * GRAD, 0)}° in 2 s`);
  let max = 0; fahre(auto(P5), P5, 1, () => ein(1, 1, 1), a => max = Math.max(max, a.slip * GRAD));
  pruefe('Bei Tempo 1 s gezogen: kein Dreher', max < 70, `größter Winkel ${n(max)}°`);
}

// ---------------------------------------------------------------- Regler
titel('Regler 1 → 10 (alle anderen 5)');
{
  const monoton = (a, richtung, anteil) => a.every((v, i) => i === 0 || (v - a[i - 1]) * richtung > 0) && Math.abs(a.at(-1) / a[0] - 1) >= anteil;
  const reihe = (k, f) => [1, 3, 5, 7, 10].map(w => f(deriveParams({ [k]: w })));
  const zeile = (name, k, f, richtung, anteil, stellen = 1) => {
    const a = reihe(k, f); pruefe(name, monoton(a, richtung, anteil), a.map(v => n(v, stellen)).join(' → '), richtung > 0 ? 'steigt' : 'fällt');
  };
  zeile('power: Höchsttempo', 'power', p => messeTempo(p).top, 1, 0.3);
  zeile('power: Zeit bis 80 %', 'power', p => messeTempo(p).t80, -1, 0.3, 2);
  zeile('grip: Kurvenradius bei Vollgas', 'grip', p => { const c = fahre(auto(p), p, 3, () => ein(1, 1)); return tempo(c) / c.yawRate; }, -1, 0.3);
  zeile('grip: Bremszeit', 'grip', p => messeTempo(p).stopp, -1, 0.2, 2);
  zeile('grip: Driftradius', 'grip', p => drift(p).R, -1, 0.3);
  zeile('steer: Wendekreis bei halbem Tempo', 'steer', p => kurve(p, 37.5).R, -1, 0.25);
  zeile('steer: Umlegen bis -20° (s)', 'steer', p => { const c = auto(p); let t2 = 9; fahre(c, p, 3, t => ein(1, t < 1 ? 1 : -1, t < 0.2 ? 1 : 0), (a, t) => { if (t > 1 && a.slip * GRAD < -20) t2 = Math.min(t2, t - 1); }); return t2; }, -1, 0.2, 2);
  zeile('weight: Zeit bis 80 %', 'weight', p => messeTempo(p).t80, 1, 0.3, 2);
  zeile('weight: Zeit bis 25° Drift', 'weight', p => drift(p, { tap: 0.25 }).t25, 1, 0.3, 2);
  zeile('weight: Driftradius', 'weight', p => drift(p).R, 1, 0.2);
  zeile('weight: Rückprall frontal (cm/s)', 'weight', p => { const c = auto(p, 60); c.x = -10; const w = [{ type: 'box', x: 5, z: 0, hx: 3, hz: 20, yaw: 0 }]; let r = 0; fahre(c, p, 0.4, () => ein(0), a => { collide(a, w, p); r = Math.max(r, -a.vx); }); return r; }, -1, 0.4);
  zeile('drift: Haltewinkel', 'drift', p => drift(p).sm, 1, 1);
  zeile('drift: größter Winkel nach 0,3 s Handbremse', 'drift', p => drift(p, { tap: 0.3 }).max, 1, 1);
}

// ---------------------------------------------------------------- Raster aller Extremwerte
titel('Raster aller Extremwerte');
{
  const liste = [];
  for (const power of [1, 4, 5, 10]) for (const grip of [1, 4, 5, 10]) for (const steer of [1, 4, 5, 10])
    for (const weight of [0, 1, 5, 10]) for (const d of [0, 1, 5, 10]) liste.push({ power, grip, steer, weight, drift: d });
  const imBudget = s => s.power + s.grip + s.steer <= 15;
  let nan = 0, dreher = [], schnell = 0, kein = [], langsam = [], schnapp = [], falsch = 0, langeGerade = 0, minV = 9, zappel = 0;
  for (const s of liste) {
    const p = deriveParams(s), m = messeTempo(p);
    if (Math.abs(m.top / p.topSpeed - 1) > 0.05 || Math.abs(m.t80 / p.accel - 1) > 0.05) falsch++;
    const grenze = p.slipHold * GRAD + 30;
    for (const dir of [1, -1]) {
      const d = drift(p, { tap: 0.25, dir, halten: 4 });
      if (!d.gehalten) kein.push(s);
      if (d.max > grenze) dreher.push(s);
      minV = Math.min(minV, d.vmin / p.topSpeed); if (d.vmin / p.topSpeed < 0.62) langsam.push(s);
      if (d.gerade > 0.55 || d.ueber > 6) schnapp.push(s);
      langeGerade = Math.max(langeGerade, d.gerade); zappel = Math.max(zappel, d.smax - d.smin);
    }
    // 12 s wilde digitale Eingaben: Handbremse höchstens 0,35 s am Stück, Gas meist an
    const w = wuerfel(7 + s.power * 31 + s.grip * 17 + s.steer * 5 + s.weight * 3 + s.drift), c = createCar();
    let e = ein(1), bis = 0, handBis = 0;
    fahre(c, p, 12, t => {
      if (t >= bis) { bis = t + 0.08 + w() * 0.6; e = ein(w() < 0.85 ? 1 : 0, Math.floor(w() * 3) - 1, 0, w() < 0.06 ? 1 : 0); if (w() < 0.35) handBis = t + 0.1 + w() * 0.25; }
      return { ...e, handbrake: t < handBis ? 1 : 0 };
    }, a => {
      if (!endlich(a)) nan++;
      schnell = Math.max(schnell, tempo(a) / p.topSpeed);
      // Rückwärtsfahren in der Kurve ist kein Dreher; ein echter fällt schon vor 90° (speed > 0) auf
      const rueckwaerts = a.speed < 0 && tempo(a) < 30;
      if (tempo(a) > 26 && !rueckwaerts && Math.abs(a.slip) * GRAD > grenze + 10) dreher.push(s);
    });
  }
  const im = l => `${l.length} (im Budget ${l.filter(imBudget).length})`;
  pruefe(`${liste.length} Autos: keine NaN`, nan === 0, nan);
  pruefe('Anzeigewerte stimmen auf 5 %', falsch === 0, `${falsch} Abweichungen`);
  pruefe('kein Dreher bei Drift und wilden Eingaben', dreher.length === 0, im(dreher));
  pruefe('jedes Auto hält den Drift 4 s', kein.length === 0, im(kein));
  pruefe('Tempo im Drift bleibt', langsam.length === 0, `kleinstes ${n(minV * 100, 0)} %`, 'mindestens 62 % bei Extremen');
  pruefe('stellt sich gerade ohne Schnapper', schnapp.length === 0, `längste ${n(langeGerade, 2)} s, ${im(schnapp)}`);
  pruefe('Winkel bleibt ruhig', zappel < 14, `größte Schwankung ${n(zappel)}°`);
  pruefe('Tempo begrenzt', schnell < 1.5, `höchstens ${n(schnell * 100, 0)} % von topSpeed`);
  if (dreher.length) console.log('   Dreher:', JSON.stringify(dreher.slice(0, 4)));
  if (kein.length) console.log('   kein Drift:', JSON.stringify(kein.slice(0, 6)));
  if (schnapp.length) console.log('   Schnapper:', JSON.stringify(schnapp.slice(0, 4)));
}

titel('Untergründe');
for (const name of ['holz', 'papier', 'stoff', 'tastatur', 'glas']) {  // Boost, Öl und Kleber prüft spruenge.mjs
  const surface = SURFACES[name];
  const c = createCar(); fahre(c, P5, 5, () => ein(1), null, surface); const top = c.speed, ab = Math.abs(c.z);
  const d = drift(P5, { surface, halten: 3 });
  pruefe(name, top > 45 && ab < 8 && d.gehalten && d.max < 65, `top ${n(top)}  Drift ${n(d.sm)}° R ${n(d.R)} v ${n(d.vm)}`);
}

// ---------------------------------------------------------------- Gleichheit
titel('Wiederholbarkeit');
{
  const lauf = (spiegel, json, teiler) => {
    const p = deriveParams({ power: 6, grip: 4, steer: 5, weight: 7, drift: 6 });
    let c = createCar(), b = createCar(9, spiegel * 1.5), rad = { type: 'box', x: 40, z: spiegel * -9, hx: 2, hz: 1, yaw: spiegel * 0.4, mass: 0.3 };
    const fest = [{ type: 'circle', x: 60, z: spiegel * -30, r: 4 }, rad], w = wuerfel(99);
    let e = ein(1), bis = 0;
    for (let i = 0; i < 2400; i++) {
      if (i >= bis) { bis = i + 10 + Math.floor(w() * 60); e = ein(1, (Math.floor(w() * 3) - 1) * spiegel, w() < 0.3 ? 1 : 0); }
      step(c, e, p); step(b, ein(1, -e.steer), P5);
      collide(c, fest, p); collide(b, fest, P5); collideCars(c, b, p, P5); stepBody(rad);
      if (json && i === teiler) { [c, b] = JSON.parse(JSON.stringify([c, b])); }
    }
    return [c, b, rad];
  };
  const a = JSON.stringify(lauf(1)), a2 = JSON.stringify(lauf(1)), a3 = JSON.stringify(lauf(1, true, 1111));
  pruefe('zweimal gerechnet = bitgleich', a === a2, 'ja');
  pruefe('Zustand als JSON gespeichert und weitergefahren', a === a3, a === a3 ? 'ja' : 'nein', 'bitgleich');
  const [l] = lauf(1), [r] = lauf(-1);
  const ab = Math.max(Math.abs(l.x - r.x), Math.abs(l.z + r.z), Math.abs(Math.sin(l.yaw + r.yaw)));
  pruefe('links/rechts spiegelgleich (20 s mit Stößen)', ab < 1e-6, ab.toExponential(1));
  const q = resetCar(l, 3, 4, 1); pruefe('resetCar = createCar', JSON.stringify(q) === JSON.stringify(createCar(3, 4, 1)), 'ja');
}

// ---------------------------------------------------------------- Stöße
titel('Hindernisse');
const wand = { type: 'box', x: 0, z: 10, hx: 200, hz: 5, yaw: 0 }; // Oberkante bei z = 5
{
  for (const grad of [10, 20, 35]) {
    const w = grad / GRAD, c = auto(P5, 70, -w); c.x = -40; c.z = 2 - 25 * Math.sin(w); let hit = 0, rest = 9;
    fahre(c, P5, 0.8, () => ein(1), a => { collide(a, [wand], P5); hit = Math.max(hit, a.hit); rest = Math.min(rest, tempo(a) / 70); });
    const soll = grad <= 20 ? 0.8 : 0.6;
    pruefe(`Streifer ${grad}° mit Gas`, rest > soll && c.vx > 50 && c.z < 3.6 && c.z > 0, `kleinstes Tempo ${n(rest * 100, 0)} %, hit ${n(hit, 2)}`, `über ${soll * 100} %`);
  }
  {
    const c = auto(P5, 75); c.x = -60; let slip = 0, min = 99, stufe = 0;
    fahre(c, P5, 2.5, () => ein(1, -1), (a, t) => { collide(a, [wand], P5); min = Math.min(min, tempo(a)); stufe = Math.max(stufe, a.driftLevel); if (t > 1) slip = Math.max(slip, Math.abs(a.slip)); });
    pruefe('Dauerhaft in die Wand lenken: gleitet entlang', min > 0.65 * 75 && slip * GRAD < 6 && stufe === 0, `kleinstes Tempo ${n(min)}, Ende ${n(tempo(c))} cm/s`, 'keine geschenkte Driftladung');
  }
  const c = auto(P5, 75); c.x = -30; let hit = 0, zurueck = 0;
  const klotz = [{ type: 'circle', x: 0, z: 0, r: 4 }];
  fahre(c, P5, 0.7, t => ein(t < 0.3 ? 1 : 0), a => { collide(a, klotz, P5); hit = Math.max(hit, a.hit); zurueck = Math.max(zurueck, -a.vx); });
  pruefe('frontal gegen Tasse', hit > 0.8 && zurueck > 4 && zurueck < 30 && c.x < -7.4, `Rückprall ${n(zurueck)} cm/s, hit ${n(hit, 2)}`);
  // Mit Gas an der Wand stehen: allein durch Lenken wieder loskommen
  const f = auto(P5, 60, -Math.PI / 2); f.z = -10;
  fahre(f, P5, 1, () => ein(1), a => collide(a, [wand], P5)); const x0 = f.x;
  fahre(f, P5, 1.5, () => ein(1, 1), a => collide(a, [wand], P5));
  pruefe('mit Vollgas vor der Wand: Lenken befreit', Math.abs(f.x - x0) > 15, `${n(Math.abs(f.x - x0))} cm in 1,5 s`);
}
{
  // Bleistift (0,8 cm) mit Boost-Tempo unter vielen Winkeln: nie hindurch
  const schnellstes = deriveParams({ power: 10, weight: 10 }), v = schnellstes.topSpeed * 1.45;
  let durch = 0, faelle = 0;
  for (const art of ['box', 'poly']) for (let g = 0; g < 180; g += 3) for (const dreh of [0, 0.4, 1.1]) for (let versatz = 0; versatz < 4; versatz++) for (const quer of [0, 0.9]) {
    const w = (g - 90) / GRAD, co = Math.cos(dreh), si = Math.sin(dreh), nx = si, nz = co; // Normale der Bleistift-Längsseite
    const stift = art === 'box' ? { type: 'box', x: 0, z: 0, hx: 60, hz: 0.4, yaw: dreh }
      : { type: 'poly', pts: [[-60, -0.4], [60, -0.4], [60, 0.4], [-60, 0.4]].map(([x, z]) => [x * co + z * si, -x * si + z * co]) };
    // Fahrtrichtung mit Winkel w zur Normalen, Auto evtl. quer im Drift
    const rx = -(nx * Math.cos(w) - nz * Math.sin(w)), rz = -(nz * Math.cos(w) + nx * Math.sin(w));
    if (Math.abs(w) > 1.45) continue;
    faelle++;
    const l = (7 + versatz * 0.27) / Math.cos(w), c = createCar(-rx * l, -rz * l, Math.atan2(-rz, rx) + quer);
    c.vx = rx * v; c.vz = rz * v; c.boost = 1; c.boostLevel = 3;
    fahre(c, schnellstes, l / v + 0.3, () => ein(1), a => { collide(a, [stift], schnellstes); if (a.x * nx + a.z * nz < 0) durch++; });
  }
  pruefe(`Bleistift 0,8 cm bei ${n(v, 0)} cm/s, ${faelle} Fälle`, durch === 0, `${durch} mal hindurch`);
}
{
  // Einspringende Ecke eines L-förmigen Gegenstands: hinein, dann rückwärts wieder heraus
  const L = { type: 'poly', pts: [[0, -30], [6, -30], [6, 6], [-30, 6], [-30, 0], [0, 0]] };
  const drin = c => c.x > 0.5 || c.z > 0.5;
  const c = auto(P5, 75, -Math.PI / 4); c.x = -20; c.z = -20; let schlecht = 0;
  fahre(c, P5, 1.5, t => ein(1, t % 0.4 < 0.2 ? 1 : -1), a => { collide(a, [L], P5); if (drin(a)) schlecht++; });
  const x0 = c.x, z0 = c.z; fahre(c, P5, 1, () => ein(0, 0, 0, 1), a => { collide(a, [L], P5); if (drin(a)) schlecht++; });
  pruefe('einspringende Ecke (Vieleck)', schlecht === 0 && Math.hypot(c.x - x0, c.z - z0) > 8, `rückwärts ${n(Math.hypot(c.x - x0, c.z - z0))} cm frei`);
  // Keil zwischen zwei Tassen
  const keil = [{ type: 'circle', x: 0, z: -5.2, r: 4 }, { type: 'circle', x: 0, z: 5.2, r: 4 }];
  const k = auto(P5, 108); k.x = -25; let tief = -99;
  fahre(k, P5, 1.5, t => ein(1, t % 0.3 < 0.15 ? 1 : -1), a => { collide(a, keil, P5); tief = Math.max(tief, a.x); });
  const k0 = k.x; fahre(k, P5, 1, () => ein(0, 0, 0, 1), a => collide(a, keil, P5));
  pruefe('Keil zwischen zwei Tassen (Lücke 2,4 cm)', tief < 0 && k0 - k.x > 8 && endlich(k), `rückwärts ${n(k0 - k.x)} cm frei`);
}
{
  // Dichter Parcours in einem Rahmen, 8 Autos je 60 s mit wilden Eingaben: nie im Hindernis, nie fest
  const rahmen = [[0, -33, 62, 2], [0, 33, 62, 2], [-60, 0, 2, 33], [60, 0, 2, 33]].map(([x, z, hx, hz]) => ({ type: 'box', x, z, hx, hz, yaw: 0 }));
  const dinge = [...rahmen, { type: 'circle', x: -30, z: -10, r: 4 }, { type: 'circle', x: -21, z: -8, r: 3 }, { type: 'circle', x: 25, z: 12, r: 5 },
    { type: 'box', x: 0, z: 0, hx: 9, hz: 0.4, yaw: 0.5 }, { type: 'box', x: 30, z: -15, hx: 8, hz: 5, yaw: -0.3 },
    { type: 'poly', pts: [[-20, 10], [-8, 8], [-9, 14], [-14, 13], [-13, 20], [-21, 20]] }];
  let tief = 0, fest = 99, proben = 0, schwer = 0;
  [{}, { weight: 0, drift: 10 }, { weight: 10, drift: 10 }, { power: 10, grip: 1, steer: 4 }, { power: 1, grip: 4, steer: 10 }, { power: 4, grip: 10, steer: 1 }, { drift: 0 }, { power: 10, grip: 4, steer: 1, weight: 10 }].forEach((s, nr) => {
    const p = deriveParams(s), w = wuerfel(100 + nr), c = createCar(-45, 25); let e = ein(1), bis = 0;
    fahre(c, p, 60, t => {
      if (t >= bis) { bis = t + 0.15 + w() * 0.7; const z = w(); e = z < 0.72 ? ein(1, Math.floor(w() * 3) - 1, w() < 0.25 ? 1 : 0) : ein(0, Math.floor(w() * 3) - 1, 0, 1); }
      return e;
    }, (a, t) => {
      collide(a, dinge, p);
      if (!endlich(a) || Math.abs(a.x) > 58 || Math.abs(a.z) > 31) tief = 99;
      for (const o of [-1.95, 0, 1.95]) { // Kreise des Autos gegen Tassen und Bücher nachmessen
        const x = a.x + Math.cos(a.yaw) * o, z = a.z - Math.sin(a.yaw) * o;
        for (const d of dinge) {
          let ab = 9;
          if (d.type === 'circle') ab = Math.hypot(x - d.x, z - d.z) - d.r;
          else if (d.type === 'box') { const lx = (x - d.x) * Math.cos(d.yaw) - (z - d.z) * Math.sin(d.yaw), lz = (x - d.x) * Math.sin(d.yaw) + (z - d.z) * Math.cos(d.yaw), qx = Math.abs(lx) - d.hx, qz = Math.abs(lz) - d.hz; ab = Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0); }
          tief = Math.max(tief, 1.55 - ab);
        }
      }
      // Steht das Auto fast, probiert eine Kopie davon, mit höchstens zwei Zügen zu je 1 s wegzukommen
      // (vor oder zurück, links/gerade/rechts). Zwei Züge, weil die engste Tasche schmaler ist als das Auto lang.
      if (tempo(a) < 5 && Math.round(t / DT) % 30 === 0) {
        proben++;
        const zuege = [[0, 0, 0, 1], [0, 1, 0, 1], [0, -1, 0, 1], [1, 0], [1, 1], [1, -1]];
        const zug = (von, x) => { const k = { ...von }; fahre(k, p, 1, () => ein(...x), q => collide(q, dinge, p)); return k; };
        const weit = k => Math.hypot(k.x - a.x, k.z - a.z), erste = zuege.map(x => zug(a, x));
        let frei = Math.max(...erste.map(weit));
        if (frei < 8) { schwer++; frei = Math.max(frei, ...erste.flatMap(k => zuege.map(x => weit(zug(k, x))))); }
        fest = Math.min(fest, frei);
      }
    });
  });
  pruefe('Parcours, 8 Autos je 60 s wild gefahren', tief < 0.3 && fest > 8, `tiefste Überlappung ${n(Math.max(0, tief), 2)} cm`, `aus ${proben} Lagen mindestens ${n(fest)} cm frei, ${schwer} mal mit zwei Zügen`);
}
{
  const teile = [];
  for (const weight of [0, 10]) {
    const p = deriveParams({ weight }), c = auto(p, 60), g = { type: 'box', x: 15, z: 0.4, hx: 2.2, hz: 1.2, yaw: 0.3, mass: 0.35 };
    c.x = -5; fahre(c, p, 0.5, () => ein(1), a => { collide(a, [g], p); stepBody(g); });
    fahre(createCar(500), p, 1.5, () => ein(0), () => stepBody(g));
    teile.push({ weg: Math.hypot(g.x - 15, g.z), rest: c.speed / p.topSpeed, ruhe: g.vx === 0 && g.vz === 0 && g.yawRate === 0 });
  }
  const [l, s] = teile;
  pruefe('Radiergummi: schweres Auto schiebt weiter', l.weg > 2 && s.weg > l.weg && s.rest > l.rest && l.ruhe && s.ruhe, `leicht ${n(l.weg)} cm, schwer ${n(s.weg)} cm`, 'bleibt danach liegen');
  const poly = { type: 'poly', pts: [[12, -2], [16, -2], [16, 2], [12, 2]], mass: 0.3 }, c = auto(P5, 60), f0 = 16;
  fahre(c, P5, 1.2, t => ein(t < 0.3 ? 1 : 0), a => { collide(a, [poly], P5); stepBody(poly); });
  const pts = poly.pts, fl = Math.abs(pts.reduce((sum, q, i) => { const w = pts[(i + 1) % 4]; return sum + q[0] * w[1] - w[0] * q[1]; }, 0)) / 2;
  pruefe('bewegliches Vieleck behält seine Form', poly.x > 16 && Math.abs(fl - f0) < 1e-6, `${n(poly.x - 14)} cm verschoben`);
}
{
  // Auto gegen Auto: Impuls bleibt erhalten, Reihenfolge egal, Schwer schiebt Leicht
  const pl = deriveParams({ weight: 0 }), ps = deriveParams({ weight: 10 });
  const bau = () => { const a = auto(pl, 50), b = auto(ps, -40); a.x = -6.7; a.z = 0.8; b.yaw = 0.3; return [a, b]; };
  const [a, b] = bau(), [a2, b2] = bau();
  const imp = () => [pl.mass * a.vx + ps.mass * b.vx, pl.mass * a.vz + ps.mass * b.vz], vor = imp();
  collideCars(a, b, pl, ps); collideCars(b2, a2, ps, pl); const nach = imp();
  pruefe('Auto–Auto: Impuls erhalten', Math.hypot(nach[0] - vor[0], nach[1] - vor[1]) < 1e-9 && a.hit > 0 && b.hit > 0, `vx leicht ${n(a.vx)}, schwer ${n(b.vx)}`);
  pruefe('Auto–Auto: Reihenfolge egal', JSON.stringify([a, b]) === JSON.stringify([a2, b2]), 'bitgleich');
  pruefe('leichtes Auto wird zurückgeworfen', a.vx < -20 && b.vx < 0 && 50 - a.vx > 2.5 * (b.vx + 40), `Δ leicht ${n(a.vx - 50)}, schwer ${n(b.vx + 40)}`);
  const c = auto(P5, 60), d = auto(P5, 60); d.z = 2.9; let dreh = 0, eng = 9;
  const kreise = q => [-1.95, 0, 1.95].map(o => [q.x + Math.cos(q.yaw) * o, q.z - Math.sin(q.yaw) * o]);
  fahre(c, P5, 1, () => { step(d, ein(1, 1), P5); return ein(1, 0); }, x => {
    collideCars(x, d, P5, P5); dreh = Math.max(dreh, Math.abs(x.slip), Math.abs(d.slip));
    for (const q of kreise(x)) for (const k of kreise(d)) eng = Math.min(eng, Math.hypot(q[0] - k[0], q[1] - k[1]));
  });
  pruefe('Tür an Tür drängeln: kein Dreher, kein Ineinander', dreh * GRAD < 45 && eng > 2.8, `größter Winkel ${n(dreh * GRAD)}°, Abstand ${n(eng)} cm`, 'Breite 3,1');
}

// ---------------------------------------------------------------- Testfahrer
// Rundkurs auf 120 × 70 cm mit drei Haarnadeln (R 11), als dichte Punktfolge
const kurs = (() => {
  const pts = []; let x = 26, z = 64, w = 0;
  const gerade = l => { for (let i = 0; i < l; i++) { pts.push({ x, z, w, R: 0 }); x += Math.cos(w); z -= Math.sin(w); } };
  const bogen = (R, grad) => { const N = Math.round(R * Math.abs(grad) / GRAD), d = grad / GRAD / N; for (let i = 0; i < N; i++) { pts.push({ x, z, w, R: Math.sign(grad) * R }); const l = R * Math.abs(d); w += d / 2; x += Math.cos(w) * l; z -= Math.sin(w) * l; w += d / 2; } };
  gerade(69); bogen(11, 180); gerade(35); bogen(11, -180); gerade(35); bogen(11, 180); gerade(69); bogen(15, 90); gerade(36); bogen(15, 90);
  return pts;
})();
// Fährt mit reinen Digital-Eingaben (Lenken -1/0/1, Gas/Bremse/Handbremse 0/1).
// stil.tap = 0: anbremsen und sauber lenken. Sonst: Handbremse vor der Haarnadel, im Drift halten,
// bis die Nase fast zum Ausgang zeigt, dann loslassen (so würde es ein Mensch machen).
function rennen(p, stil, runden = 5) {
  const N = kurs.length, c = createCar(kurs[0].x, kurs[0].z, 0), zeiten = [];
  let i = 0, ganze = 0, t = 0, start = 0, hand = 0, gesperrt = 0, seite = 0, ausgang = 0, abw = 0, taps = 0, driftZeit = 0, steht = 0, maxSteht = 0;
  const diff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  const vNadel = Math.sqrt(0.93 * p.grip * 11.5); // so schnell geht die Haarnadel ohne Drift
  while (ganze < runden && t < runden * 25) {
    for (let k = 0; k < 12; k++) { // nächster Punkt, nur vorwärts
      const a = kurs[i % N], b = kurs[(i + 1) % N];
      if ((c.x - b.x) ** 2 + (c.z - b.z) ** 2 >= (c.x - a.x) ** 2 + (c.z - a.z) ** 2) break;
      if (++i % N === 0) { ganze++; zeiten.push(t - start); start = t; }
    }
    const v = tempo(c), hier = kurs[i % N]; abw = Math.max(abw, Math.hypot(c.x - hier.x, c.z - hier.z));
    // Zielpunkt voraus; im Drift zählt, wohin die Nase zeigt, sonst die Fahrtrichtung
    const ziel = kurs[(i + Math.round(5 + v * 0.13)) % N];
    const richtung = v > 8 && c.speed > 0 && !c.drifting ? Math.atan2(-c.vz, c.vx) : c.yaw;
    const f = diff(Math.atan2(-(ziel.z - c.z), ziel.x - c.x), richtung);
    let steer = f > 0.07 ? 1 : f < -0.07 ? -1 : 0, brake = 0, throttle = 1;
    let dist = 0; while (dist < 70 && Math.abs(kurs[(i + dist) % N].R) !== 11) dist++; // bis zur nächsten Haarnadel
    if (stil.tap && dist > 0 && dist < stil.vor + v * stil.proV && v > Math.min(0.5 * p.vMax, 0.9 * vNadel) && !c.drifting && t > gesperrt) {
      hand = t + stil.tap; gesperrt = t + 0.9; taps++; seite = Math.sign(kurs[(i + dist) % N].R);
      let e = i + dist; while (Math.abs(kurs[e % N].R) === 11) e++;
      ausgang = kurs[e % N].w;
    }
    // Bremspunkt: passt das Tempo noch zu allen Kurven auf den nächsten 70 cm?
    let zuSchnell = false;
    for (let k = 0; k < 70 && !zuSchnell; k++) {
      const R = Math.abs(kurs[(i + k) % N].R);
      if (R) zuSchnell = v > Math.sqrt(0.93 * p.grip * (R + 0.5) + 200 * Math.max(0, k - 3)) * stil.br;
    }
    if (t < hand) steer = seite;
    else if (c.drifting) {
      if (t < gesperrt && c.driftDir === seite) steer = seite * diff(ausgang, c.yaw) > stil.los ? seite : 0;
      else steer = f * c.driftDir > 0.07 ? c.driftDir : f * c.driftDir < -0.6 ? -c.driftDir : 0; // loslassen statt gegenlenken
      if (dist > 0 && zuSchnell) { throttle = 0; brake = 1; } else if (v > 1.25 * vNadel) throttle = 0;
    } else if (zuSchnell) { throttle = 0; brake = 1; }
    step(c, { throttle, brake, steer, handbrake: t < hand ? 1 : 0 }, p);
    t += DT; driftZeit += c.drifting ? DT : 0;
    steht = v < 5 && t > 1 ? steht + DT : 0; maxSteht = Math.max(maxSteht, steht);
  }
  const fliegend = zeiten.slice(1);
  return { fertig: ganze >= runden, runde: fliegend.reduce((a, b) => a + b, 0) / fliegend.length, abw, taps, anteil: driftZeit / t, steht: maxSteht };
}
titel('Testfahrer, 5 Runden, nur digitale Eingaben (Rundkurs mit 3 Haarnadeln, R 11 cm)');
{
  // Jedes Auto will anders gefahren werden: der Fahrer probiert ein paar Stile und nimmt den besten
  const sauber = [0.8, 0.9, 1, 1.05, 1.1, 1.15, 1.2, 1.3].map(br => ({ tap: 0, br }));
  const drifter = [];
  for (const vor of [-1, 2, 5]) for (const tap of [0.12, 0.2, 0.3]) for (const br of [0.9, 1, 1.1]) drifter.push({ vor, proV: 0.06, tap, los: 0.35, br });
  const bester = (p, stile, breite) => {
    const l = stile.map(s => rennen(p, s)).filter(m => m.fertig && m.steht < 0.5), eng = l.filter(m => m.abw <= breite);
    return eng.length ? eng.sort((a, b) => a.runde - b.runde)[0] : l.sort((a, b) => a.abw - b.abw)[0];
  };
  const autos = {
    '5/5/5 w5 d5': {}, '10/4/1 w5 d5': { power: 10, grip: 4, steer: 1 }, '1/10/4 w5 d5': { power: 1, grip: 10, steer: 4 }, '4/1/10 w5 d5': { power: 4, grip: 1, steer: 10 },
    '5/5/5 w0 d10': { weight: 0, drift: 10 }, '5/5/5 w10 d0': { weight: 10, drift: 0 }, '5/5/5 w10 d10': { weight: 10, drift: 10 }, '10/1/4 w10 d10': { power: 10, grip: 1, steer: 4, weight: 10, drift: 10 },
  };
  for (const [name, s] of Object.entries(autos)) {
    const p = deriveParams(s), o = bester(p, sauber, 8), m = bester(p, drifter, 8);
    pruefe(name, m && o && m.taps >= 10 && Math.min(m.abw, o.abw) < 25, m && o ? `Drift ${n(m.runde, 2)} s, ohne ${n(o.runde, 2)} s` : 'kommt nicht herum', m && o ? `Abstand zur Ideallinie bis ${n(m.abw)} / ${n(o.abw)} cm` : '');
    if (name === '5/5/5 w5 d5') pruefe('Driften lohnt sich (Standardauto)', m.runde <= o.runde && m.runde > o.runde * 0.87, `${n((m.runde / o.runde - 1) * 100)} % Rundenzeit`, 'gleich schnell bis etwas schneller');
  }
}

console.log(`\n${anzahl - fehler} von ${anzahl} Prüfungen bestanden${fehler ? `, ${fehler} FEHLER` : ''}`);
process.exit(fehler ? 1 : 0);
