// Tischdrift – Fahrphysik
//
// Reines Rechenmodul: kein DOM, kein three.js, kein Zufall, keine Uhrzeit. Gleicher Zustand + gleiche
// Eingaben = exakt gleiches Ergebnis, damit zwei Handys dasselbe Rennen rechnen.
//
// Einheiten: cm, s, rad. Boden = x/z, y zeigt nach oben (wie three.js).
// Blickrichtung bei `yaw`: (cos yaw, -sin yaw) in (x, z). Links = (-sin yaw, -cos yaw).
// Lenken > 0 = links = yaw wächst.
//
// Aufbau: Zwei-Achsen-Modell ("Fahrradmodell"). Jede Achse hat einen Schräglaufwinkel und daraus eine
// Seitenkraft, die bis zu einem Höchstwert steigt und danach abfällt (= rutscht). Die Handbremse nimmt
// der Hinterachse Halt, das Heck kommt herum. Im Drift stellen sich die Vorderräder wie bei einem echten
// Auto von selbst in Fahrtrichtung (Nachlauf). Gas und Lenkung geben den Winkel vor: hineinlenken und Gas
// stellen das Auto steiler, Gas weg lässt die Reifen greifen, gegenlenken fängt ab oder legt um. Wer es
// übertreibt, dreht sich. Mit profi = true hilft der Nachlauf deutlich weniger und nichts fängt den Dreher ab.
//
// Höhe: Rampen, Decks und Buckel sind "terrain". stepHeight() führt das Auto darüber, lässt es
// abspringen und landen; in der Luft (car.air) haben die Reifen keine Kraft.
// Ablauf je Schritt: step(jedes Auto) → collideCars → collide → collideTerrain → stepHeight(jedes Auto)
// → stepBody(bewegliche Dinge). Ohne terrain dürfen die Höhen-Aufrufe entfallen.

export const DT = 1 / 120;
export const STAT_KEYS = ['power', 'grip', 'steer', 'weight', 'drift'];

// grip = Haftung, drag = Rollwiderstand, rau = Stärke der Holperer, nach = so lange bleiben die Reifen danach glatt (s),
// schub = schiebt in Fahrtrichtung an, solange man darauf fährt (nur Pfeilfelder, die jemand selbst aufstellt)
export const NORMAL = { grip: 1, drag: 1 };
export const SURFACES = {
  holz: { grip: 1, drag: 1 },
  papier: { grip: 0.72, drag: 1 },
  stoff: { grip: 1.1, drag: 1.7 },
  tastatur: { grip: 0.9, drag: 1.5, rau: 1 },
  glas: { grip: 0.52, drag: 1 },
  boost: { grip: 1, drag: 1, schub: 1 },
  oel: { grip: 0.25, drag: 1, nach: 0.6 },
  klebe: { grip: 1.15, drag: 4 },
};

const GRAD = Math.PI / 180;

// ---------- Rechenhelfer ----------
// Math.sin/atan2 dürfen je nach Browser in der letzten Stelle abweichen. Diese hier nutzen nur
// + - * / und floor und liefern überall dieselben Bits.
const ZWEIPI = Math.PI * 2, HALBPI = Math.PI / 2;
function sin(x) {
  x -= ZWEIPI * Math.floor(x / ZWEIPI + 0.5);
  if (x > HALBPI) x = Math.PI - x; else if (x < -HALBPI) x = -Math.PI - x;
  const q = x * x;
  return x * (1 - q / 6 * (1 - q / 20 * (1 - q / 42 * (1 - q / 72 * (1 - q / 110 * (1 - q / 156 * (1 - q / 210)))))));
}
const cos = x => sin(x + HALBPI);
function atan(t) {
  if (t < 0) return -atan(-t);
  if (t > 1) return HALBPI - atan(1 / t);
  if (t > 0.42) return Math.PI / 4 + atan((t - 1) / (t + 1));
  const q = t * t;
  return t * (1 - q * (1 / 3 - q * (1 / 5 - q * (1 / 7 - q * (1 / 9 - q * (1 / 11 - q * (1 / 13 - q * (1 / 15 - q / 17))))))));
}
function atan2(y, x) {
  if (x > 0) return atan(y / x);
  if (x < 0) return y >= 0 ? atan(y / x) + Math.PI : atan(y / x) - Math.PI;
  return y > 0 ? HALBPI : y < 0 ? -HALBPI : 0;
}
const klemme = (v, a, b) => v < a ? a : v > b ? b : v;
const laenge = (x, z) => Math.sqrt(x * x + z * z);
const weich = (v, a, b) => { const t = klemme((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const winkel = a => a - ZWEIPI * Math.floor(a / ZWEIPI + 0.5);
// Regler 0..10 → Wert, mit eigenem Wert für die Mitte
const regler = (s, bei0, bei5, bei10) => s <= 5 ? bei0 + (bei5 - bei0) * s / 5 : bei5 + (bei10 - bei5) * (s - 5) / 5;

// ---------- Auto-Werte ----------
// Zwei Fahrarten: 'rennen' klebt auf der Straße und schiebt eher über die Vorderräder, 'drift' lässt das Heck kommen.
// Ihr tempo ist ein Zeitmaß: Bei 0,6 läuft dieselbe Fahrphysik in 60 % der Geschwindigkeit ab. Alle Bögen und Winkel bleiben gleich,
// Beschleunigen, Bremsen, Lenken und Flüge dauern länger. So wirkt das Auto schwerer und der Tisch größer. Ohne Fahrart gilt 1.
export const TEMPO = { rennen: 0.64, drift: 0.6 };
export function deriveParams(stats = {}, profi = false, art = '') {
  const s = {};
  for (const k of STAT_KEYS) s[k] = Number.isFinite(stats[k]) ? klemme(stats[k], 0, 10) : 5;
  const { power, grip, steer, weight, drift } = s;

  const vMax = regler(power, 52, 62, 75) * regler(weight, 0.96, 1, 1.04);
  const t80 = regler(power, 1.22, 0.9, 0.64) * regler(weight, 0.84, 1, 1.22);
  const p = {
    profi: !!profi,
    // Maße
    length: 7, width: 3.1,
    a: 2.3, b: 2.3,          // Abstand Schwerpunkt → Vorder-/Hinterachse
    r: 0.75,                 // Radradius (für wheelSpin)
    mass: regler(weight, 0.6, 1, 1.7),            // nur für Zusammenstöße
    inertia: regler(weight, 5.2, 7, 10.5),        // Drehträgheit je Masse (cm²): groß = träge drehen
    // Längs
    vMax,                                         // Tempo, bei dem dem Motor die Luft ausgeht
    engine: 1.0986 * vMax / t80,                  // Schub (cm/s²)
    engineBrake: 45,                              // Ausrollen ohne Gas
    brake: regler(grip, 46, 62, 86) * regler(weight, 1.08, 1, 0.9),
    reverseSpeed: 24, reverseAccel: 60,           // Bremse im Stand = langsam rückwärts
    // Reifen (Kräfte als Beschleunigung in cm/s²)
    grip: regler(grip, 152, 200, 268) * regler(weight, 1.05, 1, 0.94),
    rearGrip: regler(drift, 1.11, 1.04, 0.9),     // Heck gegenüber Front: < 1 bricht von selbst aus
    slideF: 0.92,                                 // Resthalt vorne beim Rutschen
    slideR: regler(drift, 0.76, 0.71, 0.66),      // Resthalt hinten beim Rutschen
    peakF: 8.5 * GRAD, peakR: 8 * GRAD,           // Schräglauf mit dem meisten Halt
    transfer: regler(drift, 0.14, 0.26, 0.34),     // Lastwechsel: Gas weg/Bremse macht das Heck leicht
    pendel: regler(drift, 0.14, 0.32, 0.4) * regler(weight, 0.8, 1, 1.25), // Ausholen: schnelles Umlenken wirft das Heck herum
    kraft: regler(drift, 0.45, 0.62, 0.78),       // so viel Seitenhalt kostet volles Gas die Hinterräder
    handbrakeGrip: regler(drift, 0.36, 0.34, 0.28),
    handbrakeDrag: 38,
    // Lenkung
    steerMax: regler(steer, 0.33, 0.45, 0.6),     // größter Radeinschlag (rad)
    steerRate: regler(steer, 5, 9, 14),           // wie schnell die Lenkung der Eingabe folgt (1/s)
    // Drift
    slipHold: regler(drift, 21, 37, 52) * GRAD,   // Winkel, den volles Lenken hält
    // Nachlauf: wie zügig das Auto den Winkel findet (1/s), höchstens (rad/s) und mit wie viel Drehkraft
    assistK: 8.5 * regler(weight, 1.1, 1, 0.75) * (profi ? 0.7 : 1),
    assistRate: regler(steer, 3.6, 4.6, 6.2) * regler(weight, 1.15, 1, 0.8) * regler(drift, 0.85, 1, 1.35),
    assistForce: 46 * 7 / regler(weight, 5.2, 7, 10.5) * (profi ? 0.6 : 1),
    dreher: regler(drift, 20, 17, 14) * GRAD * (profi ? 0.6 : 1), // so weit über dem Haltewinkel verliert man das Auto
    slideRear: 0.65,                              // so stark zieht das rutschende Heck das Auto gerade
    slideDrag: 0,                                 // so viel der Rutschkraft bremst wirklich (unten)
    driftWide: 0.78,                              // Drift mit wenig Lenkung: so viel weiter wird der Bogen
    slideTurn: 1.45,                              // Kurvenkraft-Zugabe: Driften zieht enger als Rollen
    stages: [0.6, 1.3, 2.2],                      // Driftstufen (s), nur für Anzeige und Rauch
    // Stöße
    bounce: regler(weight, 0.42, 0.28, 0.16),
    // Anzeige, unten gemessen
    topSpeed: 0, accel: 0,
    tempo: TEMPO[art] || 1,
    wank: art ? 1.4 : 1,                          // so viel stärker neigt sich die Karosserie sichtbar
  };
  if (art) p.inertia *= 1.12;
  // Im Drift-Modus kommt das Heck leichter: beim Gaswegnehmen, beim Umlenken und mit viel Gas in der Kurve
  if (art === 'drift') Object.assign(p, {
    rearGrip: p.rearGrip * 0.95, transfer: p.transfer * 1.25, pendel: p.pendel * 1.3, kraft: Math.min(0.9, p.kraft * 1.25),
    slipHold: p.slipHold * 1.08, handbrakeDrag: 26,
  });
  if (art === 'rennen') Object.assign(p, {
    rearGrip: p.rearGrip * 0.45 + 0.64, slideF: 0.95, slideR: p.slideR * 0.5 + 0.47,
    transfer: p.transfer * 0.35, pendel: p.pendel * 0.2, kraft: p.kraft * 0.45, handbrakeGrip: 0.6,
    slipHold: p.slipHold * 0.55, slideTurn: 1.15, driftWide: 0.5, dreher: p.dreher * 1.2,
  });
  // Schwacher Motor + viel Grip würde im Drift verhungern: Bremsanteil teilweise an die Leistung koppeln
  p.slideDrag = regler(drift, 0.75, 0.58, 0.4) * klemme(2.7 * p.engine / p.grip - 0.08, 0.15, 1.6);
  messen(p);
  return p;
}

// Ehrliche Anzeigewerte: das Auto fährt einmal geradeaus durch dieselbe Simulation.
function messen(p) {
  const c = createCar(), gas = { throttle: 1, brake: 0, steer: 0, handbrake: 0 }, zeiten = [];
  for (let i = 0; i < 6 / p.tempo / DT; i++) { step(c, gas, p); zeiten.push(c.speed); }
  p.topSpeed = c.speed;
  p.accel = (zeiten.findIndex(v => v >= 0.8 * c.speed) + 1) * DT;
}

// ---------- Zustand ----------
export function createCar(x = 0, z = 0, yaw = 0) {
  return {
    x, z, yaw, vx: 0, vz: 0, yawRate: 0,
    steer: 0,        // Winkel der Vorderräder (rad, + = links)
    throttle: 0,
    speed: 0,        // Tempo in Blickrichtung (rückwärts negativ)
    slip: 0,         // Driftwinkel: + = Nase zeigt links von der Fahrtrichtung (Linksdrift)
    drifting: false, driftTime: 0, driftLevel: 0,
    pedal: 0,        // Gas mit kurzer Trägheit 0..1
    schwung: 0,      // Lenkeingabe von vor einem Augenblick, der Abstand zu jetzt ist das Ausholen
    skidF: 0, skidR: 0, roll: 0, pitch: 0, wheelSpin: 0, hit: 0,
    // intern
    wheel: 0,        // geglättete Lenkeingabe -1..1
    ax: 0, ay: 0,    // geglättete Längs-/Kurvenbeschleunigung
    path: 0,         // geglättete Drehrate der Fahrtrichtung (rad/s)
    lock: 0,         // blockierte Hinterräder 0..1 (Handbremse mit Nachlauf)
    driftDir: 0, pause: 0, handTime: 0,
    wall: 0, wallSide: 0, // Nachlauf nach Wandkontakt (s); Hindernis links (+1) oder rechts (-1)
    // Höhe
    y: 0, vy: 0,     // Unterkante der Räder über dem Tisch (cm), Steigen (+) oder Fallen (-) in cm/s
    air: false, airTime: 0,
    land: 0,         // Wucht der Landung in diesem Schritt 0..1
    slopePitch: 0, slopeRoll: 0,  // Neigung zum Zeichnen, siehe stepHeight()
    surf: null,      // Untergrund des Bauteils, auf dem das Auto steht
    steig: 0, kipp: 0,            // intern: Gefälle unter dem Auto nach vorn / nach links (cm je cm)
    oel: 0, setz: 0,              // Nachlauf: Öl an den Reifen, Aufsetzen nach einem Sprung (s)
    auf: false,                   // ist auf dem anderen Auto gelandet und noch nicht frei
  };
}
export function resetCar(car, x, z, yaw) { return Object.assign(car, createCar(x, z, yaw)); }

// Reifenkennlinie: steigt bis s = 1, fällt danach weich auf `rest` ab
function reifen(s, rest) {
  const b = s < 0 ? -s : s;
  const k = b < 1 ? b * (1.5 - 0.5 * b * b) : 1 - (1 - rest) * weich(b, 1, 3);
  return s < 0 ? -k : k;
}

// ---------- Ein Zeitschritt ----------
export function step(car, input, p, dt = DT, surface = NORMAL) {
  const T = p.tempo || 1; if (T === 1) return schritt(car, input, p, dt, surface);
  const vor = car.driftTime; zeitmass(car, 1 / T); schritt(car, input, p, dt * T, surface); zeitmass(car, T);
  if (car.driftTime > vor) car.driftTime += dt * (1 - T);   // Driftzeit in echten Sekunden
  return car;
}
// Rechnet zwischen echten Geschwindigkeiten und denen der Fahrphysik um
function zeitmass(car, f) { car.vx *= f; car.vz *= f; car.vy *= f; car.yawRate *= f; car.speed *= f; car.path *= f; }
function schritt(car, input, p, dt, surface) {
  const gas = car.pedal = car.pedal + klemme(klemme(input.throttle || 0, 0, 1) - car.pedal, -11 * dt, 9 * dt), bremse = klemme(input.brake || 0, 0, 1);
  const lenk = klemme(input.steer || 0, -1, 1), zug = klemme(input.handbrake || 0, 0, 1);
  if (typeof surface === 'string') surface = SURFACES[surface] || NORMAL;
  if (car.air) return fliegen(car, lenk, gas, p, dt);
  let { grip: sGrip = 1, drag: sDrag = 1, rau = 0 } = surface;
  if (surface.nach) car.oel = surface.nach;
  if (car.oel > 0) {
    sGrip = Math.min(sGrip, 1 - (1 - SURFACES.oel.grip) * weich(car.oel, 0, 0.6));
    car.oel = Math.max(0, car.oel - dt);
  }
  if (car.setz > 0) {                            // quer gelandet: erst rutschen, dann greifen
    sGrip *= 1 - 0.55 * weich(car.setz, 0, 0.35);
    car.setz = Math.max(0, car.setz - dt);
  }
  const halt = p.grip * sGrip;

  // Tempo im Auto-System: u = nach vorn, w = nach links
  const co = cos(car.yaw), si = sin(car.yaw);
  let u = car.vx * co - car.vz * si, w = -car.vx * si - car.vz * co, r = car.yawRate;
  const v = laenge(u, w);
  // Unter diesem Tempo werden die Reifen "zäh" statt hart, sonst zittert das Auto im Stand
  const uMin = halt * 1.5 / (p.peakR * 110), uR = Math.max(Math.abs(u), uMin);
  const slip = v > 3 ? atan2(-w, u) : 0;
  const heck = atan((p.b * r - w) / uR);        // Schräglauf hinten
  const imDrift = u > 0 ? weich(Math.abs(heck), 9 * GRAD, 17 * GRAD) * weich(v, 9, 20) * weich(u, 0, 4) : 0;

  // Handbremse: blockiert die Hinterräder, solange sie gezogen ist. Danach brauchen sie kurz, bis sie wieder rollen
  const hand = car.lock = Math.max(zug, car.lock - dt / 0.12), seite = slip < 0 ? -1 : 1;

  // --- Lenkung ---
  // Die Eingabe wird geglättet; zurück zur Mitte und Umlenken geht schneller.
  const tempo = p.steerRate * (lenk * car.wheel < 0 ? 2 : Math.abs(lenk) < Math.abs(car.wheel) ? 1.5 : 1);
  car.wheel += klemme(lenk - car.wheel, -tempo * dt, tempo * dt);
  car.schwung += (car.wheel - car.schwung) * dt / (dt + 0.22);
  // Schrammt das Auto an einer Wand und der Spieler lenkt hinein, legt es sich an ihr an, statt sich
  // mit der Nase hineinzubohren.
  const einschlag = car.wall > 0 && car.wheel * car.wallSide > 0 && v > 14 ? 0 : car.wheel;
  // Normal: nur so weit einschlagen, wie die Vorderreifen bei diesem Tempo umsetzen können
  const lMax = Math.min(p.steerMax, (p.a + p.b) * halt / (u * u + 1) + p.peakF);
  let rad = einschlag * lMax;
  // Drift: Räder in Fahrtrichtung (Nachlauf) + so viel Einschlag, wie zur gewünschten Drehrate fehlt.
  // Haltewinkel als Anteil von slipHold: hineinlenken und Gas machen ihn größer, die Handbremse noch einmal.
  // Ohne Lenken läuft der Drift aus, gegenlenken fängt ihn ab und legt um.
  const slipRate = r - car.path, mit = einschlag * seite, treib = (0.3 + 0.7 * gas) * (p.profi ? 1.3 : 1);   // Profis müssen das Gas dosieren
  const wunsch = seite * (mit > 0 ? treib * (0.5 * weich(mit, 0, 0.3) + 0.6 * mit) + 0.35 * hand * Math.min(1, 3 * mit) : 1.15 * mit);
  const hinein = Math.max(0, Math.min(1, mit));
  // Zu weit herum: Die Vorderräder sind am Anschlag, der Nachlauf hilft nicht mehr
  const halten = 1 - weich(Math.abs(slip), p.slipHold + p.dreher, p.slipHold + p.dreher + 22 * GRAD) * (p.profi ? 1 : 0.75);
  let hilfe = 0;
  if (imDrift > 0) {
    const ziel = wunsch * p.slipHold;
    const fehlt = car.path + klemme(p.assistK * (0.65 + 0.35 * Math.min(1, Math.abs(wunsch))) * (ziel - slip), -p.assistRate, p.assistRate) - r;
    let korrektur = klemme(0.03 * fehlt + 0.4 * p.peakF * klemme(wunsch, -1, 1), -p.peakF, p.peakF);
    if (korrektur * slip < 0) korrektur *= 1 - 0.7 * hinein;
    rad += (atan2(w + p.a * r, Math.max(u, 1)) + korrektur - rad) * imDrift;
    hilfe = klemme(2 * fehlt, -1, 1) * p.assistForce * sGrip * imDrift * halten;
  }
  rad = klemme(rad, -60 * GRAD, 60 * GRAD);
  car.steer += klemme(rad - car.steer, -16 * dt, 16 * dt);

  // --- Längskräfte ---
  let schub = 0, brems = 0;                      // schub wirkt nach vorn, brems gegen u (nie über 0 hinaus)
  if (gas > 0 && bremse < 0.5) {
    // Motor zieht bis vMax immer schwächer, halbes Gas = kleineres Höchsttempo
    const voll = u > 0 ? (v / p.vMax) * (v / p.vMax) : 0;
    schub = p.engine * Math.max(0, gas - voll) * (1 - 0.4 * hand);
    if (u < 0) schub += p.brake * gas;
  } else if (bremse === 0 || u > 1.5) brems += p.engineBrake + 0.25 * v;
  if (bremse > 0) {
    if (u > 1.5) brems += bremse * p.brake;
    else if (u > -p.reverseSpeed) schub -= bremse * p.reverseAccel;
  }
  brems += hand * p.handbrakeDrag + (sDrag - 1) * (10 + 0.45 * v) * (1 - 0.7 * imDrift);
  if (car.wall > 0 && v > 14) brems += 14;           // Schrammen kostet etwas Tempo
  const traktion = 0.95 * halt, spin = Math.max(0, Math.abs(schub) - traktion);
  schub = klemme(schub, -traktion, traktion);
  brems = Math.min(brems, traktion);

  // --- Seitenkräfte ---
  // Lastwechsel: Gas weg oder Bremse bei Tempo → Last nach vorn, Heck wird leicht
  const last = car.ax < 0 ? -klemme(-car.ax * 3 / p.grip, 0, 1) * p.transfer * Math.max(1 - gas, bremse, hand) * weich(v, 0.35 * p.vMax, 0.7 * p.vMax)
    : klemme(car.ax / p.grip, 0, 1) * 0.1;
  const cs = cos(car.steer), ss = sin(car.steer);
  const vorn = w + p.a * r, laengsF = u * cs + vorn * ss, querF = vorn * cs - u * ss;
  const sF = -atan(querF / Math.max(Math.abs(laengsF), uMin)) / p.peakF, sR = heck / p.peakR;
  // Kammscher Kreis hinten: Wer Halt für Schub/Bremse braucht, hat weniger für die Kurve
  const zugR = klemme(0.6 * schub / (0.5 * halt), -0.8, 0.8);
  // Ausholen: Wer schnell von einer Seite auf die andere lenkt, wirft das Gewicht herum, das Heck wird kurz leicht
  const wurf = p.pendel * weich(Math.abs(car.wheel - car.schwung), 0.6, 1.5) * weich(v, 0.4 * p.vMax, 0.75 * p.vMax);
  const haltR = 0.5 * (1 + 2 * last) * p.rearGrip * Math.sqrt(1 - p.kraft * zugR * zugR) * (1 - wurf) * (1 - (1 - p.handbrakeGrip) * hand);
  const Ff = halt * 0.5 * (1 - 2 * last) * reifen(sF, p.slideF);
  // Solange der Spieler mit Gas in den Drift lenkt, bleibt das Heck am Rutschen. Gas weg: Es beißt wieder zu
  const deckel = car.drifting ? 1 - (1 - p.slideR) * Math.max(Math.min(1, 2 * Math.abs(einschlag)) * (0.35 + 0.65 * gas), hand) : 1;
  const Fr = halt * haltR * klemme(reifen(sR, p.slideR), -deckel, deckel);

  // --- Kräfte zusammenzählen (Auto-System) ---
  const quer = Ff * cs + Fr;
  let fu = schub - Ff * ss, fw = quer;
  if (v > 1) {
    // Anteil der Reifenkraft gegen die Fahrt abschwächen, Anteil quer zur Fahrt im Drift verstärken
    const eu = u / v, ew = w / v;
    const gegen = Math.min(0, -Ff * ss * eu + quer * ew);
    const dreh = -Ff * ss * -ew + quer * eu;
    const weg = -gegen * (1 - p.slideDrag), mehr = dreh * imDrift * ((p.slideTurn - 1) * hinein - p.driftWide * (1 - Math.max(-0.2, mit)) * (0.4 + 0.6 * gas));
    fu += weg * eu - mehr * ew;
    fw += weg * ew + mehr * eu;
    const luft = p.engine * Math.max(0, (v / p.vMax) * (v / p.vMax) - 1);   // bremst nur über vMax
    fu -= luft * eu; fw -= luft * ew;
  }
  // Drehung aus den Achskräften. Zugeständnis ans Spielgefühl: Im Drift dreht die Vorderachse trotz
  // Gegenlenkens mit voller Kraft und das Heck zieht schwächer gerade. So behält der Beifahrer die
  // Oberhand und große Winkel lassen sich beliebig lange halten.
  let dr = (p.a * Ff * (cs + (1 - cs) * imDrift) - p.b * Fr * (1 - (1 - p.slideRear) * imDrift)) / p.inertia + hilfe;

  // --- Sicherungen gegen Dreher und Festhängen ---
  car.handTime = zug > 0.5 ? car.handTime + dt : 0;
  const kreiseln = car.handTime > 0.5 && v < 0.35 * p.vMax;
  // Reifen dämpfen das Kreiseln. Ein Rest Schutz fängt knappe Fälle ab, aber nicht mit gezogener Handbremse und nicht für Profis
  if (v > (u > 0 ? 14 : 1.3 * p.reverseSpeed) && !kreiseln) {
    const zuviel = Math.abs(slip) - (p.slipHold + p.dreher);
    if (zuviel > 0) dr -= (p.profi || zug > 0.5 ? 0 : (slip < 0 ? -1 : 1) * Math.min(zuviel * 260, 60) * (1 - weich(zuviel, 0.25, 0.6))) + 6 * slipRate * weich(zuviel, 0, 0.2);
  }
  // Langer Handbremszug bei wenig Tempo: Kreisel auf der Stelle
  if (kreiseln && gas > 0) dr += (car.wheel * 8 - r) * 10 * Math.abs(car.wheel);
  // An der Wand mit Gas und Lenkung: Auto dreht sich an der Wand heraus
  car.wall = Math.max(0, car.wall - dt);
  if (car.wall > 0 && v < 14 && gas + bremse > 0) dr += (car.wheel * 4 * (bremse > gas ? -1 : 1) - r) * 14 * Math.abs(car.wheel);

  // --- Holperer (Tastatur): hängen nur vom Ort ab, also auf beiden Handys gleich ---
  if (rau) {
    const h = sin(car.x * 3.3 + 0.7 * sin(car.z * 1.9)) * sin(car.z * 3.3 + 1.3), k = rau * Math.min(1, v / 40);
    dr += 22 * k * h;
    fu -= 30 * k * h * h;
  }

  // --- Integrieren ---
  r = klemme(r + dr * dt, -14, 14);
  u += fu * dt; w += fw * dt;
  // Rollend bremst das Auto längs, quer rutschend gegen die Fahrtrichtung
  const stopp = brems * dt, quer2 = v > 1 ? imDrift : 0;
  const stoppU = stopp * (1 - quer2 + quer2 * Math.abs(u) / (v || 1)), stoppW = stopp * quer2 * Math.abs(w) / (v || 1);
  u = u > stoppU ? u - stoppU : u < -stoppU ? u + stoppU : 0;
  w = w > stoppW ? w - stoppW : w < -stoppW ? w + stoppW : 0;

  if (surface.schub && gas > 0 && u > 0 && v < 1.25 * p.vMax) u += Math.min(1.25 * p.vMax - v, 200 * dt * surface.schub);
  // Ohne Eingabe ganz zur Ruhe kommen
  if (gas + bremse === 0 && laenge(u, w) < 0.6) { u = 0; w = 0; r *= 0.8; if (Math.abs(r) < 0.02) r = 0; }

  car.vx = u * co - w * si; car.vz = -u * si - w * co;
  begrenzen(car);
  car.yawRate = r;
  car.yaw = winkel(car.yaw + r * dt);
  car.x += car.vx * dt; car.z += car.vz * dt;

  // --- Drift erkennen ---
  const richtung = heck > 0 ? 1 : -1, stark = Math.abs(heck);
  const schnell = v > 0.3 * p.vMax && u > 0;
  if (schnell && stark > (car.drifting ? 9 : 15) * GRAD) {
    if (!car.drifting) { car.drifting = true; car.driftTime = 0; }
    car.driftDir = richtung; car.pause = 0;
    if (car.wall === 0) car.driftTime += dt;   // an der Wand schrammen zählt nicht
    car.driftLevel = car.driftTime >= p.stages[2] ? 3 : car.driftTime >= p.stages[1] ? 2 : car.driftTime >= p.stages[0] ? 1 : 0;
  } else if (car.drifting) {
    // Beim Umlegen in die andere Richtung läuft die Driftzeit weiter
    car.pause += dt;
    const umlegen = schnell && car.wheel * car.driftDir < -0.2 && car.pause < 0.25;
    if (!umlegen) driftEnde(car);
  }

  // --- Werte zum Zeichnen ---
  const k8 = dt / (dt + 0.05);
  const eu2 = v > 1 ? u / v : 1, ew2 = v > 1 ? w / v : 0;
  car.ax += (klemme(fu - (u === 0 ? 0 : u > 0 ? brems : -brems), -300, 300) - car.ax) * k8;
  car.ay += (klemme(fw * eu2 - fu * ew2, -900, 900) - car.ay) * dt / (dt + 0.015);
  car.path += ((v > 5 && car.wall === 0 ? klemme(car.ay / v, -12, 12) : 0) - car.path) * dt / (dt + 0.045);
  car.throttle = gas;
  car.speed = u;
  car.slip = slip;
  const rutscht = weich(v, 6, 25);
  car.skidF += (weich(Math.abs(sF), 1.1, 2.4) * rutscht - car.skidF) * k8;
  // Beim Anfahren drehen die Hinterräder sichtbar durch, starke Autos mit wenig Grip am meisten (nur Bild und Ton, kostet keine Zeit)
  const anfahren = (1 - bremse) * gas * (1 - weich(v, 0.12 * p.vMax, 0.42 * p.vMax)) * klemme(2.1 * p.engine / p.grip, 0.3, 1);
  const blockiert = hand * weich(v, 4, 15), durchdrehen = Math.max(klemme(spin / 60, 0, 1), anfahren);
  car.skidR += (Math.max(weich(Math.abs(sR), 1.1, 2.6) * rutscht, blockiert, durchdrehen) - car.skidR) * k8;
  car.roll += (klemme(car.ay * p.wank / 2000, -0.18, 0.18) - car.roll) * dt / (dt + 0.07);
  car.pitch += (klemme(car.ax * p.wank / 2000, -0.12, 0.12) - car.pitch) * dt / (dt + 0.07);
  car.wheelSpin = winkel(car.wheelSpin + (u + 35 * anfahren) / p.r * dt);
  car.hit = 0;      // collide()/collideCars() tragen danach die Stärke dieses Schritts ein
  return car;
}

// Im Flug: Schwung bleibt, die Reifen greifen nicht. Das Auto lässt sich noch etwas drehen und richtet
// sich ohne Lenkung sacht nach der Flugrichtung aus. Die Driftzeit steht so lange still.
function fliegen(car, lenk, gas, p, dt) {
  const v = laenge(car.vx, car.vz), k = dt / (dt + 0.05), t = p.steerRate * dt;
  const u = car.vx * cos(car.yaw) - car.vz * sin(car.yaw), w = -car.vx * sin(car.yaw) - car.vz * cos(car.yaw);
  const slip = v > 3 ? atan2(-w, u) : 0;
  car.wheel += klemme(lenk - car.wheel, -t, t);
  const frei = 1 - weich(slip * (car.wheel < 0 ? -1 : 1), 0.7 * p.slipHold, p.slipHold + 12 * GRAD);
  const ziel = car.wheel * 3 * frei - (1 - Math.abs(car.wheel)) * klemme(slip * 5, -2.5, 2.5);
  car.yawRate += (ziel - car.yawRate) * dt / (dt + 0.07);
  car.yaw = winkel(car.yaw + car.yawRate * dt);
  car.x += car.vx * dt; car.z += car.vz * dt;
  if (car.drifting && car.airTime > 0.6) driftEnde(car);
  car.steer += klemme(car.wheel * p.steerMax - car.steer, -16 * dt, 16 * dt);
  car.wheelSpin = winkel(car.wheelSpin + (u + gas * 25) / p.r * dt);
  car.lock = Math.max(0, car.lock - dt / 0.12); car.wall = Math.max(0, car.wall - dt); car.handTime = 0;
  for (const f of ['ax', 'ay', 'path', 'skidF', 'skidR', 'roll', 'pitch']) car[f] -= car[f] * k;
  car.throttle = gas; car.speed = u; car.slip = slip; car.hit = 0;
  return car;
}

function driftEnde(car) {
  car.drifting = false; car.driftTime = 0; car.driftLevel = 0; car.driftDir = 0; car.pause = 0;
}
// Höchsttempo so, dass ein Autokreis (Radius 1,55) in einem Schritt nie durch ein Hindernis springt
const V_GRENZE = 160;
function begrenzen(car) {
  const v = laenge(car.vx, car.vz);
  if (v > V_GRENZE) { car.vx *= V_GRENZE / v; car.vz *= V_GRENZE / v; }
}

// ---------- Hindernisse ----------
// Das Auto besteht aus drei Kreisen entlang seiner Längsachse.
//   {type:'circle', x, z, r}   {type:'box', x, z, hx, hz, yaw}   {type:'poly', pts:[[x, z], ...]}
// Dazu wahlweise restitution (Federn) und mass (1 = ein normales Auto): Dinge mit Masse werden
// weggeschoben, bekommen vx/vz/yawRate und müssen jeden Schritt durch stepBody().
// Mit h (Höhe) kann ein Auto darüber springen; ohne h ist das Hindernis unendlich hoch.
const kontakt = { tiefe: 0, nx: 0, nz: 0 };   // Normale zeigt vom Hindernis zum Auto

function kreisGegen(c, x, z, rad) {
  if (c.type === 'circle') {
    const dx = x - c.x, dz = z - c.z, d = laenge(dx, dz);
    kontakt.tiefe = rad + c.r - d;
    if (d > 1e-9) { kontakt.nx = dx / d; kontakt.nz = dz / d; } else { kontakt.nx = 1; kontakt.nz = 0; }
  } else if (c.type === 'box' || c.type === 'ramp') {
    const co = cos(c.yaw || 0), si = sin(c.yaw || 0), dx = x - c.x, dz = z - c.z;
    const lx = dx * co - dz * si, lz = dx * si + dz * co;                 // in Box-Richtung gedreht
    const qx = klemme(lx, -c.hx, c.hx), qz = klemme(lz, -c.hz, c.hz);
    let nx = lx - qx, nz = lz - qz, d = laenge(nx, nz);
    if (d > 1e-9) { nx /= d; nz /= d; kontakt.tiefe = rad - d; }
    else {                                                                // Mittelpunkt in der Box
      const tx = c.hx - Math.abs(lx), tz = c.hz - Math.abs(lz);
      if (tx < tz) { nx = lx < 0 ? -1 : 1; nz = 0; kontakt.tiefe = rad + tx; }
      else { nx = 0; nz = lz < 0 ? -1 : 1; kontakt.tiefe = rad + tz; }
    }
    kontakt.nx = nx * co + nz * si; kontakt.nz = -nx * si + nz * co;
  } else {
    // Vieleck: nächster Punkt auf dem Rand + Test, ob der Mittelpunkt drin liegt
    const pts = c.pts;
    let best = Infinity, bx = 0, bz = 0, ex = 0, ez = 0, drin = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const ax = pts[j][0], az = pts[j][1], kx = pts[i][0] - ax, kz = pts[i][1] - az, l2 = kx * kx + kz * kz;
      const t = l2 > 0 ? klemme(((x - ax) * kx + (z - az) * kz) / l2, 0, 1) : 0;
      const px = ax + kx * t, pz = az + kz * t, d2 = (x - px) * (x - px) + (z - pz) * (z - pz);
      if (d2 < best) { best = d2; bx = px; bz = pz; ex = kx; ez = kz; }
      if ((az > z) !== (az + kz > z) && x < ax + kx * (z - az) / kz) drin = !drin;
    }
    const d = Math.sqrt(best);
    let nx = x - bx, nz = z - bz;
    if (d > 1e-9) { nx /= d; nz /= d; if (drin) { nx = -nx; nz = -nz; } }
    else { const l = laenge(ex, ez) || 1; nx = ez / l; nz = -ex / l; }
    kontakt.tiefe = drin ? rad + d : rad - d; kontakt.nx = nx; kontakt.nz = nz;
  }
  return kontakt.tiefe > 0;
}

function umkreis(c) {
  if (c.type === 'circle') return c.r;
  if (c.type === 'box' || c.type === 'ramp') return laenge(c.hx, c.hz);
  let m = 0;
  for (const q of c.pts) m = Math.max(m, laenge(q[0] - c.x, q[1] - c.z));
  return m;
}
// Bewegliche Dinge brauchen Mittelpunkt und Tempo; fehlt etwas, wird es einmalig ergänzt
function vorbereiten(c) {
  if (c.type === 'poly' && c.x === undefined) {
    c.x = 0; c.z = 0;
    for (const q of c.pts) { c.x += q[0] / c.pts.length; c.z += q[1] / c.pts.length; }
  }
  if (c.mass && c.vx === undefined) { c.vx = 0; c.vz = 0; c.yawRate = 0; }
}

export function collide(car, colliders, p) {
  return abprallen(car, colliders.some(c => c.h !== undefined) ? colliders.filter(c => c.h === undefined || imWeg(car, c, p)) : colliders, p);
}
// blockt(car, c, fx, fz, rad): entscheidet je Berührung, ob dort wirklich eine Wand ist (nur für terrain)
function abprallen(car, colliders, p, blockt) {
  const rad = p.width / 2, ab = p.length / 2 - rad, reich = p.length / 2;
  let beruehrt = false;
  // Mehrere Durchgänge, damit Ecken und Keile sauber aufgelöst werden
  for (let runde = 0; runde < 5; runde++) {
    let neu = false;
    for (const c of colliders) {
      vorbereiten(c);
      const weit = reich + umkreis(c);
      if (Math.abs(car.x - c.x) > weit || Math.abs(car.z - c.z) > weit) continue;
      for (let i = 1; i >= -1; i--) {
        const fx = cos(car.yaw) * ab * i, fz = -sin(car.yaw) * ab * i;
        if (!kreisGegen(c, car.x + fx, car.z + fz, rad)) continue;
        if (blockt && !blockt(car, c, fx, fz, rad)) continue;
        neu = beruehrt = true;
        const { nx, nz, tiefe } = kontakt;
        const teil = c.mass ? c.mass / (c.mass + p.mass) : 1;
        car.x += nx * tiefe * teil; car.z += nz * tiefe * teil;
        if (c.mass) schieben(c, -nx * tiefe * (1 - teil), -nz * tiefe * (1 - teil), 0);
        car.wallSide = nx * sin(car.yaw) + nz * cos(car.yaw) > 0 ? 1 : -1;
        stoss(car, c, p, nx, nz, fx - nx * rad, fz - nz * rad);
      }
    }
    if (!neu) break;
  }
  if (beruehrt) {
    car.wall = 0.15;
    begrenzen(car);
    if (car.hit > 0.4) driftEnde(car);
  }
  return beruehrt;
}

// Stoß am Punkt (rx, rz) relativ zum Auto. Die Drehwirkung ist gedämpft, damit Treffer nicht kreiseln.
const HEBEL = 0.6;
function stoss(car, c, p, nx, nz, rx, rz) {
  let vx = car.vx + car.yawRate * rz, vz = car.vz - car.yawRate * rx, im2 = 0, bn = 0, tr = 1;
  const im = 1 / p.mass, I = p.inertia * p.mass;
  let bx = 0, bz = 0;
  if (c.mass) {
    bx = car.x + rx - c.x; bz = car.z + rz - c.z;
    vx -= c.vx + c.yawRate * bz; vz -= c.vz - c.yawRate * bx;
    im2 = 1 / c.mass; tr = c.mass * traegheit(c); bn = bz * nx - bx * nz;
  }
  const vn = vx * nx + vz * nz;
  if (vn >= 0) return;
  const rn = rz * nx - rx * nz;
  const e = (c.restitution ?? p.bounce) * klemme((-vn - 6) / 20, 0, 1);  // sanfte Berührung federt nicht
  const j = -(1 + e) * vn / (im + im2 + HEBEL * rn * rn / I + bn * bn / tr);
  // wenig Reibung: am Hindernis entlangrutschen statt hängenbleiben
  const vt = vx * nz - vz * nx, jt = klemme(-vt / (im + im2) * 0.5, -0.08 * j, 0.08 * j);
  const jx = nx * j + nz * jt, jz = nz * j - nx * jt;
  car.vx += jx * im; car.vz += jz * im;
  car.yawRate = klemme(car.yawRate + HEBEL * (rz * jx - rx * jz) / I, -14, 14);
  if (c.mass) {
    c.vx -= jx * im2; c.vz -= jz * im2;
    c.yawRate = klemme(c.yawRate - (bz * jx - bx * jz) / tr, -14, 14);
  }
  car.hit = Math.max(car.hit, Math.min(1, j * im / (1 + e) / 70));
}

const traegheit = c => { const m = umkreis(c); return Math.max(0.5, c.type === 'box' ? m * m / 3 : m * m / 2); };

function schieben(c, dx, dz, dyaw) {
  c.x += dx; c.z += dz;
  if (c.type === 'poly') {
    const co = cos(dyaw), si = sin(dyaw);
    for (const q of c.pts) {
      const lx = q[0] + dx - c.x, lz = q[1] + dz - c.z;
      q[0] = c.x + lx * co + lz * si; q[1] = c.z - lx * si + lz * co;
    }
  }
  if (dyaw) c.yaw = winkel((c.yaw || 0) + dyaw);
}

// Bewegliche Dinge (Radiergummi): gleiten und durch Reibung stehenbleiben
export function stepBody(body, dt = DT) {
  if (!body.mass) return body;
  vorbereiten(body);
  const v = laenge(body.vx, body.vz), brems = 170 * dt, dreh = 22 * dt;
  const f = v > brems ? Math.min(1, V_GRENZE / v) * (v - brems) / v : 0;
  body.vx *= f; body.vz *= f;
  body.yawRate = body.yawRate > dreh ? body.yawRate - dreh : body.yawRate < -dreh ? body.yawRate + dreh : 0;
  if (body.vx || body.vz || body.yawRate) schieben(body, body.vx * dt, body.vz * dt, body.yawRate * dt);
  return body;
}

// ---------- Höhe: Rampen, Decks, Buckel ----------
//   {type:'ramp', x, z, hx, hz, yaw, h0, h1, base?, surface?}  Oberseite von h0 (bei lokal -x) bis h1 (+x),
//                                                h0 = h1 ist ein Deck. base > 0 = Unterkante, unterfahrbar.
//   {type:'bump', x, z, r, h, base?, surface?}   runder Buckel, in der Mitte h hoch
export const STEP = 0.35;                         // so hohe Kanten rollt das Auto einfach hinauf
const SPIEL = 0.4;                                // Zugabe beim Suchen des Bodens unter den Rädern
const ACHSE = 2.3, SPUR = 1.3;                    // Räder: Abstand zur Mitte längs und quer
const AUTOHOEHE = 2.4;
const G_AUF = 114, G_AB = 700, FALL_MAX = 48;     // Schwerkraft im Steigen/Fallen (cm/s²), Falltempo
const G_HANG = 60;                                // Hangabtrieb: so viel kostet bergauf, bringt bergab
const HAFT = 150, FEDERWEG = 0.1;                 // Federung hält die Räder über Kuppen am Boden
const unten = { stueck: null };                   // Nebenergebnis von boden(): das getroffene Teil

const rampeBei = (c, x, z) => {                   // Höhe der Oberseite, außerhalb die der nächsten Kante
  const lx = (x - c.x) * cos(c.yaw || 0) - (z - c.z) * sin(c.yaw || 0);
  return c.h0 + (c.h1 - c.h0) * klemme((lx + c.hx) / (2 * c.hx), 0, 1);
};
const inRampe = (c, x, z) => {
  const co = cos(c.yaw || 0), si = sin(c.yaw || 0), dx = x - c.x, dz = z - c.z;
  return Math.abs(dx * co - dz * si) <= c.hx && Math.abs(dx * si + dz * co) <= c.hz;
};
// Höchste Oberseite bis `grenze`. Buckel sind überall rund, zählen also ab ihrem Fuß (außer `streng`).
// `fuss`: Teile, deren Unterkante höher liegt, zählen nicht mit (Brücke über dem Auto).
function boden(terrain, x, z, grenze, streng = false, fuss = Infinity) {
  let best = 0; unten.stueck = null;
  for (const c of terrain) {
    let h;
    if (c.base > fuss) continue;
    if (c.type === 'bump') {
      const q = ((x - c.x) * (x - c.x) + (z - c.z) * (z - c.z)) / (c.r * c.r), b = c.base || 0;
      if (!(q < 1) || b > grenze) continue;
      h = b + c.h * (1 - q) * (1 - q);
      if (streng && h > grenze) continue;
    } else {
      const weit = c.hx + c.hz;
      if (Math.abs(x - c.x) > weit || Math.abs(z - c.z) > weit || !inRampe(c, x, z)) continue;
      h = rampeBei(c, x, z);
      if (h > grenze) continue;
    }
    if (h >= best) { best = h; unten.stueck = c; }
  }
  return best;
}
export function groundHeight(terrain, x, z, y = Infinity) { return boden(terrain, x, z, y + STEP, true); }

// Worauf steht das Auto? Vier Räder und die Mitte tasten den Boden ab.
const stand = { h: 0, steig: 0, kipp: 0, vorn: 0, hinten: 0, surf: null };
let kippAchse = 0;
function achse(car, terrain, o, co, si) {
  const x = car.x + co * o, z = car.z - si * o, grenze = car.y + Math.max(0, car.steig * o) + STEP + SPIEL;
  const m = boden(terrain, x, z, grenze);
  let l = boden(terrain, x - si * SPUR, z - co * SPUR, grenze) - m, r = boden(terrain, x + si * SPUR, z + co * SPUR, grenze) - m;
  l *= 1 - weich(Math.abs(l), 0.6, 1); r *= 1 - weich(Math.abs(r), 0.6, 1);   // Rad neben einer Kante: hängt
  kippAchse = (l - r) / (2 * SPUR);
  return m + (l + r) / 2;
}
function abtasten(car, terrain) {
  const co = cos(car.yaw), si = sin(car.yaw), s = stand;
  const vorn = s.vorn = achse(car, terrain, ACHSE, co, si), kv = kippAchse;
  const hinten = s.hinten = achse(car, terrain, -ACHSE, co, si);
  s.kipp = (kv + kippAchse) / 2;
  const mitte = boden(terrain, car.x, car.z, Math.max(car.y, vorn, hinten) + 1.1);
  s.surf = unten.stueck && unten.stueck.surface || null;
  // Ragt eine Achse über eine Kante, bleibt sie in der Ebene der anderen; ragen beide, liegt das Auto flach
  let v = vorn, h = hinten;
  const frei = weich(2 * mitte - v - h, 1.1, 1.5), andere = mitte - Math.max(v, h), beide = weich(andere, 1.4, 1.8);
  if (frei > 0) {
    const tief = mitte + (1 - beide) * andere, hoch = frei * beide * andere;
    if (vorn <= hinten) { v += frei * (tief - v); h += hoch; } else { h += frei * (tief - h); v += hoch; }
  }
  s.h = Math.max((v + h) / 2, mitte - 0.35);      // der Bauch darf fast aufsitzen
  s.steig = klemme((v - h) / (2 * ACHSE), -0.9, 0.9);
  return s;
}

// Ein Zeitschritt Höhe. Setzt y, vy, air, airTime, land, surf und die Neigung zum Zeichnen:
//   Objekt mit rotation.order = 'YXZ', rotation.y = yaw, rotation.z = slopePitch, rotation.x = slopeRoll,
//   Nase bei +x, linke Seite bei -z. slopePitch > 0 = Nase hoch, slopeRoll > 0 = linke Seite hoch.
//   (roll/pitch der Karosserie aus step() kommen zusätzlich auf den Aufbau.)
export function stepHeight(car, terrain, p, dt = DT) {
  const T = p.tempo || 1; if (T === 1) return hoehenschritt(car, terrain, p, dt);
  const vor = car.airTime; zeitmass(car, 1 / T); hoehenschritt(car, terrain, p, dt * T); zeitmass(car, T);
  if (car.air && car.airTime > vor) car.airTime += dt * (1 - T);
  return car;
}
function hoehenschritt(car, terrain, p, dt) {
  const s = abtasten(car, terrain || []), y0 = car.y;
  const co = cos(car.yaw), si = sin(car.yaw), u = car.vx * co - car.vz * si, w = -car.vx * si - car.vz * co;
  const hang = s.steig * u + s.kipp * w;          // so schnell steigt der Boden unter dem Auto
  car.land = 0;
  if (!car.air) {
    // Am Boden: Er drückt nach oben; nach unten folgt das Auto nur so schnell, wie die Federung kann.
    const vb = Math.min((s.h - y0) / dt, hang), vy = Math.max(vb, car.vy - HAFT * dt), y = y0 + vy * dt;
    if (y - s.h > FEDERWEG) {
      car.air = true; car.airTime = 0;
      if (car.vy > 20) car.vy = 20 + (car.vy - 20) / (1 + (car.vy - 20) / 8);  // steile Schanzen gezähmt
    } else if (y > s.h) { car.y = y; car.vy = vy; }
    else { car.y = Math.min(s.h, y0 + STEP + Math.max(0, hang) * dt); car.vy = vb; }
  }
  if (car.air) {
    car.airTime += dt;
    car.vy = Math.max(-FALL_MAX, car.vy - (car.vy > 0 ? G_AUF : G_AB) * dt);
    car.y = y0 + car.vy * dt;
    if (car.y <= s.h) aufsetzen(car, s, hang, p, y0);
  }
  if (car.air) {
    // Nase folgt der Flugbahn; solange eine Achse noch oder schon aufliegt, kippt das Auto um sie
    const k = dt / (dt + 0.07), ziel = klemme(0.8 * car.vy / Math.max(Math.abs(u), 25), -0.6, 0.6);
    car.steig += (ziel - car.steig) * k; car.kipp -= car.kipp * k; car.surf = null;
    if (car.y + car.steig * ACHSE < s.vorn) car.steig = Math.min(0.9, (s.vorn - car.y) / ACHSE);
    if (car.y - car.steig * ACHSE < s.hinten) car.steig = Math.max(-0.9, (car.y - s.hinten) / ACHSE);
  } else {
    car.steig = s.steig; car.kipp = s.kipp; car.surf = s.surf;
    // Hangabtrieb: Wer steht, bleibt stehen; unter Gas rollt niemand rückwärts. Hängt das Auto mit einer
    // Achse an einer Kante (steiler als jede Rampe), rutscht es zügig ab, außer es fährt gerade hinauf.
    const steil = u * car.steig > 0 ? 0 : weich(Math.abs(car.steig), 0.5, 0.65);
    if ((car.steig || car.kipp) && (u || w || car.throttle > 0 || steil > 0)) {
      const al = -G_HANG * car.kipp * dt;
      let av = -(G_HANG + 200 * steil) * car.steig * dt;
      if (car.throttle > 0 && u >= 0 && av < 0 && steil === 0) av = Math.max(av, -u);
      car.vx += av * co - al * si; car.vz -= av * si + al * co;
    }
  }
  const k = dt / (dt + 0.025), kr = atan(car.kipp);
  car.slopeRoll += (kr - car.slopeRoll) * k;
  car.slopePitch += (atan(car.steig * cos(kr)) - car.slopePitch) * k;
  return car;
}
function aufsetzen(car, s, hang, p, y0) {
  car.land = klemme((hang - car.vy - 5) / 50, 0, 1);
  car.y = Math.min(s.h, y0 + STEP); car.vy = Math.min(0, hang); car.air = false;
  // Sauber gelandet: kleiner Schub. Quer gelandet: Reifen fassen erst nach und nach.
  car.setz = 0.35 * weich(Math.abs(car.slip), 12 * GRAD, 50 * GRAD) * weich(car.airTime, 0.04, 0.12);
  car.airTime = 0;
}

// Liegt ein Teil mit Höhe im Weg? Sonst springt das Auto darüber, rutscht oben ab oder wird sanft gelöst.
function imWeg(car, c, p) {
  const faellt = car.air && car.vy <= 0;
  if (car.y > (faellt ? c.h : c.h - 0.1)) return false;
  vorbereiten(c);
  if (!trifft(car, c, p)) return false;
  if (faellt && car.y > c.h - 0.42) {
    // Oben gelandet: Das Auto schlittert in Fahrtrichtung weiter hinunter, aus dem Stand zur nächsten Seite
    car.y = c.h; car.vy = G_AUF * DT; car.airTime = 0; driftEnde(car);
    const v = laenge(car.vx, car.vz);
    if (v < 30) {
      kreisGegen(c, car.x, car.z, p.length);
      const s = Math.min(30 - v, 200 * DT), nx = v > 3 ? car.vx / v : kontakt.nx, nz = v > 3 ? car.vz / v : kontakt.nz;
      car.vx += nx * s; car.vz += nz * s;
    }
    return false;
  }
  if (lage(car, c, p) < 2) return true;
  sanftLoesen(car, c, p);
  return false;
}
// Wie liegt das Auto am Hindernis? 0 = frei, 1 = Berührung, 2 = tiefer drin, als es in einem Schritt
// hineinfahren kann: Es kam von oben und wird sanft gelöst.
function lage(car, c, p, blockt) {
  const rad = p.width / 2, ab = p.length / 2 - rad;
  let wie = 0;
  for (let i = 1; i >= -1; i--) {
    const fx = cos(car.yaw) * ab * i, fz = -sin(car.yaw) * ab * i;
    if (!kreisGegen(c, car.x + fx, car.z + fz, rad) || (blockt && !blockt(car, c, fx, fz, rad))) continue;
    const { nx, nz, tiefe } = kontakt;
    const vn = (car.vx + car.yawRate * (fz - nz * rad)) * nx + (car.vz - car.yawRate * (fx - nx * rad)) * nz;
    wie = Math.max(wie, tiefe > (vn > 0 ? 0.25 : 0.8 - vn * DT) ? 2 : 1);
  }
  return wie;
}
// Zügig, aber ohne Sprung zur nächsten freien Seite hinausschieben
function sanftLoesen(car, c, p, anteil = 1, terrain) {
  kreisGegen(c, car.x, car.z, p.length);
  let { nx, nz } = kontakt;
  if (terrain && inRampe(c, car.x, car.z)) {
    const co = cos(c.yaw || 0), si = sin(c.yaw || 0), dx = car.x - c.x, dz = car.z - c.z, lx = dx * co - dz * si, lz = dx * si + dz * co;
    let best = Infinity;
    for (const [ax, az, d] of [[1, 0, c.hx - lx], [-1, 0, c.hx + lx], [0, 1, c.hz - lz], [0, -1, c.hz + lz]]) {
      const wx = ax * co + az * si, wz = az * co - ax * si;
      if (d < best && offen(terrain, c, car.x + wx * d, car.z + wz * d, wx, wz, car.y)) { best = d; nx = wx; nz = wz; }
    }
  }
  const vn = car.vx * nx + car.vz * nz, weg = anteil * Math.max(0, STEP - Math.max(0, vn) * DT);
  car.x += nx * weg; car.z += nz * weg;
  if (vn < 0) { car.vx -= nx * vn; car.vz -= nz * vn; }
}
// Steht die Kante eines Teils bei (x, z) nach außen (nx, nz) frei? Sonst ist dort eine Fuge zum Nachbarteil.
function offen(terrain, c, x, z, nx, nz, y) {
  const h = rampeBei(c, x, z);
  return h - boden(terrain, x + nx * 0.3, z + nz * 0.3, h + STEP, false, y + STEP) > STEP;
}
function trifft(car, c, p) {
  const rad = p.width / 2, ab = p.length / 2 - rad;
  for (let i = 1; i >= -1; i--) if (kreisGegen(c, car.x + cos(car.yaw) * ab * i, car.z - sin(car.yaw) * ab * i, rad)) return true;
  return false;
}

// Seitenwände und hohe Enden von Rampen und Decks. Nach collide() und vor stepHeight() aufrufen.
export function collideTerrain(car, terrain, p) {
  const co = cos(car.yaw), si = sin(car.yaw), nah = [];
  for (const c of terrain) {
    if (c.type === 'bump' || Math.max(c.h0, c.h1) <= car.y + STEP || !trifft(car, c, p)) continue;
    if (c.base > 0 && car.y < c.base) {
      if (car.y + AUTOHOEHE <= c.base) continue;                         // passt darunter durch
      if (inRampe(c, car.x, car.z)) { if (car.vy > 0) car.vy = 0; continue; }   // schon darunter: Kopf stößt an
    }
    // Steht eine Achse oder die Mitte schon darauf, ist die Kante keine Wand mehr
    let drauf = false;
    for (let o = -ACHSE; o <= ACHSE; o += ACHSE) {
      const x = car.x + co * o, z = car.z - si * o;
      if (inRampe(c, x, z) && rampeBei(c, x, z) <= car.y + Math.max(0, car.steig * o) + STEP + SPIEL) drauf = true;
    }
    if (!drauf) nah.push(c);
  }
  if (nah.length === 0) return false;
  // Wand ist, was höher als eine Stufe über dem Auto liegt und nach außen frei steht
  const wand = (a, c, fx, fz, rad) => {
    const { nx, nz, tiefe } = kontakt, ox = fx - nx * (rad - tiefe), oz = fz - nz * (rad - tiefe);
    const neigung = a.steig * (ox * co - oz * si) - a.kipp * (ox * si + oz * co);
    return rampeBei(c, a.x + ox, a.z + oz) > a.y + Math.max(0, neigung) + STEP && offen(terrain, c, a.x + ox, a.z + oz, nx, nz, a.y);
  };
  const wie = nah.map(c => lage(car, c, p, wand));
  if (!wie.includes(2)) return abprallen(car, nah, p, wand);
  const mit = nah.filter((c, i) => wie[i] > 0);
  for (const c of mit) sanftLoesen(car, c, p, 1 / mit.length, terrain);
  return true;
}

// ---------- Auto gegen Auto ----------
export function collideCars(a, b, pa, pb) {
  const hoch = Math.abs((a.y || 0) - (b.y || 0));
  if (hoch > 1.8) return false;          // eins fliegt über das andere
  // Feste Reihenfolge, damit beide Handys bitgleich rechnen – egal, welches Auto "a" ist
  if (a.x > b.x || (a.x === b.x && (a.z > b.z || (a.z === b.z && a.yaw > b.yaw)))) { [a, b] = [b, a]; [pa, pb] = [pb, pa]; }
  if (laenge(a.x - b.x, a.z - b.z) > (pa.length + pb.length) / 2) return false;
  const ra = pa.width / 2, rb = pb.width / 2, la = pa.length / 2 - ra, lb = pb.length / 2 - rb;
  // Alle Überlappungen der 3 × 3 Kreise nach Tiefe gewichtet zu einer Berührung zusammenfassen
  let summe = 0, tiefe = 0, nx = 0, nz = 0, px = 0, pz = 0;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const ax = a.x + cos(a.yaw) * la * i, az = a.z - sin(a.yaw) * la * i;
    const bx = b.x + cos(b.yaw) * lb * j, bz = b.z - sin(b.yaw) * lb * j;
    const dx = ax - bx, dz = az - bz, d = laenge(dx, dz), t = ra + rb - d;
    if (t <= 0) continue;
    const ex = d > 1e-9 ? dx / d : 1, ez = d > 1e-9 ? dz / d : 0;
    summe += t; tiefe = Math.max(tiefe, t); nx += ex * t; nz += ez * t;
    px += (bx + ex * (rb - t / 2)) * t; pz += (bz + ez * (rb - t / 2)) * t;
  }
  // Eins fällt auf das andere: bis sie frei sind sanft auseinanderschieben statt in einem Ruck
  a.auf = b.auf = summe > 0 && (hoch > STEP || a.auf || b.auf);
  if (summe === 0) return false;
  if (a.auf) tiefe = Math.min(tiefe, STEP);
  const l = laenge(nx, nz);
  if (l < 1e-9) { nx = 1; nz = 0; } else { nx /= l; nz /= l; }
  px /= summe; pz /= summe;

  const ma = pa.mass, mb = pb.mass, Ia = pa.inertia * ma, Ib = pb.inertia * mb;
  a.x += nx * tiefe * mb / (ma + mb); a.z += nz * tiefe * mb / (ma + mb);
  b.x -= nx * tiefe * ma / (ma + mb); b.z -= nz * tiefe * ma / (ma + mb);
  const ax = px - a.x, az = pz - a.z, bx = px - b.x, bz = pz - b.z;
  const vx = a.vx + a.yawRate * az - b.vx - b.yawRate * bz, vz = a.vz - a.yawRate * ax - b.vz + b.yawRate * bx;
  const vn = vx * nx + vz * nz;
  if (vn >= 0) return true;
  const na = az * nx - ax * nz, nb = bz * nx - bx * nz, H = 0.35;   // Drehwirkung gedämpft: Schubser statt Dreher
  const j = -1.3 * vn / (1 / ma + 1 / mb + H * na * na / Ia + H * nb * nb / Ib);
  a.vx += nx * j / ma; a.vz += nz * j / ma; b.vx -= nx * j / mb; b.vz -= nz * j / mb;
  a.yawRate = klemme(a.yawRate + H * na * j / Ia, -14, 14);
  b.yawRate = klemme(b.yawRate - H * nb * j / Ib, -14, 14);
  const h = Math.min(1, -vn / 70);
  a.hit = Math.max(a.hit, h); b.hit = Math.max(b.hit, h);
  begrenzen(a); begrenzen(b);
  return true;
}
