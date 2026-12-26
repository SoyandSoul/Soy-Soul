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
// der Hinterachse Halt, das Heck kommt herum. Im Drift lenkt ein eingebauter "Beifahrer" mit: Er stellt
// die Vorderräder in Fahrtrichtung (Gegenlenken) und hält den Winkel, den der Spieler vorgibt. Er
// arbeitet nur über die Vorderreifen, deshalb zählen Grip, Gewicht und Untergrund auch im Drift.

export const DT = 1 / 120;
export const STAT_KEYS = ['power', 'grip', 'steer', 'weight', 'drift'];

// grip = Haftung, drag = Rollwiderstand, rau = Stärke der Holperer
export const NORMAL = { grip: 1, drag: 1 };
export const SURFACES = {
  holz: { grip: 1, drag: 1 },
  papier: { grip: 0.72, drag: 1 },
  stoff: { grip: 1.1, drag: 1.7 },
  tastatur: { grip: 0.9, drag: 1.5, rau: 1 },
  glas: { grip: 0.52, drag: 1 },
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
export function deriveParams(stats = {}) {
  const s = {};
  for (const k of STAT_KEYS) s[k] = Number.isFinite(stats[k]) ? klemme(stats[k], 0, 10) : 5;
  const { power, grip, steer, weight, drift } = s;

  const vMax = regler(power, 59, 75, 92) * regler(weight, 0.96, 1, 1.04);
  const t80 = regler(power, 1.22, 0.9, 0.64) * regler(weight, 0.84, 1, 1.22);
  const p = {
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
    brake: regler(grip, 52, 71, 100) * regler(weight, 1.08, 1, 0.9),
    reverseSpeed: 24, reverseAccel: 60,           // Bremse im Stand = langsam rückwärts
    // Reifen (Kräfte als Beschleunigung in cm/s²)
    grip: regler(grip, 180, 245, 335) * regler(weight, 1.05, 1, 0.94),
    rearGrip: regler(drift, 1.17, 1.08, 0.9),     // Heck gegenüber Front: < 1 bricht von selbst aus
    slideF: 0.92,                                 // Resthalt vorne beim Rutschen
    slideR: regler(drift, 0.76, 0.71, 0.66),      // Resthalt hinten beim Rutschen
    peakF: 8.5 * GRAD, peakR: 8 * GRAD,           // Schräglauf mit dem meisten Halt
    transfer: regler(drift, 0.08, 0.2, 0.26),     // Lastwechsel: Gas weg/Bremse macht das Heck leicht
    handbrakeGrip: regler(drift, 0.42, 0.36, 0.28),
    handbrakeDrag: 75,
    // Lenkung
    steerMax: regler(steer, 0.33, 0.45, 0.6),     // größter Radeinschlag (rad)
    steerRate: regler(steer, 5, 9, 14),           // wie schnell die Lenkung der Eingabe folgt (1/s)
    // Drift
    slipHold: regler(drift, 17, 33, 50) * GRAD,   // Winkel, den volles Lenken hält
    // Beifahrer: wie zügig er den Winkel ansteuert (1/s), höchstens (rad/s) und mit wie viel Drehkraft
    assistK: 11 * regler(weight, 1.1, 1, 0.75),
    assistRate: regler(steer, 4.2, 5.5, 7.5) * regler(weight, 1.15, 1, 0.8) * regler(drift, 0.85, 1, 1.35),
    assistForce: 62 * 7 / regler(weight, 5.2, 7, 10.5),
    slideRear: 0.65,                              // so stark zieht das rutschende Heck das Auto gerade
    slideDrag: 0,                                 // so viel der Rutschkraft bremst wirklich (unten)
    slideTurn: 1.45,                              // Kurvenkraft-Zugabe: Driften zieht enger als Rollen
    // Boost
    stages: [0.6, 1.3, 2.2],                      // Ladestufen (s im Drift)
    boostGain: [0, 0.25, 0.35, 0.45],
    boostTime: [0, 0.6, 0.85, 1.15],
    boostAccel: 260,
    // Stöße
    bounce: regler(weight, 0.42, 0.28, 0.16),
    // Anzeige, unten gemessen
    topSpeed: 0, accel: 0,
  };
  // Schwacher Motor + viel Grip würde im Drift verhungern: Bremsanteil teilweise an die Leistung koppeln
  p.slideDrag = regler(drift, 0.75, 0.58, 0.4) * klemme(2.7 * p.engine / p.grip - 0.08, 0.15, 1.6);
  messen(p);
  return p;
}

// Ehrliche Anzeigewerte: das Auto fährt einmal geradeaus durch dieselbe Simulation.
function messen(p) {
  const c = createCar(), gas = { throttle: 1, brake: 0, steer: 0, handbrake: 0 }, zeiten = [];
  for (let i = 0; i < 6 / DT; i++) { step(c, gas, p); zeiten.push(c.speed); }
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
    boost: 0, boostLevel: 0,
    skidF: 0, skidR: 0, roll: 0, pitch: 0, wheelSpin: 0, hit: 0,
    // intern
    wheel: 0,        // geglättete Lenkeingabe -1..1
    ax: 0, ay: 0,    // geglättete Längs-/Kurvenbeschleunigung
    path: 0,         // geglättete Drehrate der Fahrtrichtung (rad/s)
    lock: 0,         // blockierte Hinterräder 0..1 (Handbremse mit Nachlauf)
    driftDir: 0, pause: 0, handTime: 0,
    wall: 0, wallSide: 0, // Nachlauf nach Wandkontakt (s); Hindernis links (+1) oder rechts (-1)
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
  const gas = klemme(input.throttle || 0, 0, 1), bremse = klemme(input.brake || 0, 0, 1);
  const lenk = klemme(input.steer || 0, -1, 1), zug = klemme(input.handbrake || 0, 0, 1);
  const { grip: sGrip = 1, drag: sDrag = 1, rau = 0 } = surface;
  const halt = p.grip * sGrip;
  // Die Hinterräder brauchen nach dem Loslassen kurz, bis sie wieder rollen: hilft kurzen Tippern
  const hand = car.lock = Math.max(zug, car.lock - dt / 0.12);

  // Tempo im Auto-System: u = nach vorn, w = nach links
  const co = cos(car.yaw), si = sin(car.yaw);
  let u = car.vx * co - car.vz * si, w = -car.vx * si - car.vz * co, r = car.yawRate;
  const v = laenge(u, w);
  // Unter diesem Tempo werden die Reifen "zäh" statt hart, sonst zittert das Auto im Stand
  const uMin = halt * 1.5 / (p.peakR * 110), uR = Math.max(Math.abs(u), uMin);
  const slip = v > 3 ? atan2(-w, u) : 0;
  const heck = atan((p.b * r - w) / uR);        // Schräglauf hinten
  const imDrift = u > 0 ? weich(Math.abs(heck), 9 * GRAD, 17 * GRAD) * weich(v, 9, 20) * weich(u, 0, 4) : 0;

  // --- Lenkung ---
  // Digitale Eingaben (-1/0/1) werden geglättet; zurück zur Mitte und Umlenken geht schneller.
  const tempo = p.steerRate * (lenk * car.wheel < 0 ? 2 : Math.abs(lenk) < Math.abs(car.wheel) ? 1.5 : 1);
  car.wheel += klemme(lenk - car.wheel, -tempo * dt, tempo * dt);
  // Schrammt das Auto an einer Wand und der Spieler lenkt hinein, legt es sich an ihr an, statt sich
  // mit der Nase hineinzubohren.
  const einschlag = car.wall > 0 && car.wheel * car.wallSide > 0 && v > 14 ? 0 : car.wheel;
  // Normal: nur so weit einschlagen, wie die Vorderreifen bei diesem Tempo umsetzen können
  const lMax = Math.min(p.steerMax, (p.a + p.b) * halt / (u * u + 1) + p.peakF);
  let rad = einschlag * lMax;
  // Drift: Beifahrer. Er kennt den Winkel, den der Spieler will, und die Drehrate, die dorthin führt.
  // Räder in Fahrtrichtung + so viel Einschlag, wie zu dieser Drehrate fehlt.
  const slipRate = r - car.path;
  const hinein = einschlag * slip > 0 ? Math.abs(einschlag) : 0;        // lenkt der Spieler in den Drift?
  let hilfe = 0;
  if (imDrift > 0) {
    const ziel = einschlag * p.slipHold;
    const fehlt = car.path + klemme(p.assistK * (0.65 + 0.35 * Math.abs(einschlag)) * (ziel - slip), -p.assistRate, p.assistRate) - r;
    let korrektur = klemme(0.03 * fehlt + 0.4 * p.peakF * einschlag, -p.peakF, p.peakF);
    if (korrektur * slip < 0) korrektur *= 1 - 0.7 * hinein;
    rad += (atan2(w + p.a * r, Math.max(u, 1)) + korrektur - rad) * imDrift;
    hilfe = klemme(2 * fehlt, -1, 1) * p.assistForce * sGrip * imDrift;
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
  const last = car.ax < 0 ? -klemme(-car.ax * 3 / p.grip, 0, 1) * p.transfer * Math.max(1 - gas, bremse, hand) * weich(v, 0.5 * p.vMax, 0.8 * p.vMax)
    : klemme(car.ax / p.grip, 0, 1) * 0.1;
  const cs = cos(car.steer), ss = sin(car.steer);
  const vorn = w + p.a * r, laengsF = u * cs + vorn * ss, querF = vorn * cs - u * ss;
  const sF = -atan(querF / Math.max(Math.abs(laengsF), uMin)) / p.peakF, sR = heck / p.peakR;
  // Kammscher Kreis hinten: Wer Halt für Schub/Bremse braucht, hat weniger für die Kurve
  const zugR = klemme(0.6 * schub / (0.5 * halt), -0.8, 0.8);
  const haltR = 0.5 * (1 + 2 * last) * p.rearGrip * Math.sqrt(1 - 0.5 * zugR * zugR) * (1 - (1 - p.handbrakeGrip) * hand);
  const Ff = halt * 0.5 * (1 - 2 * last) * reifen(sF, p.slideF);
  // Solange der Spieler in den Drift lenkt, bleibt das Heck am Rutschen und beißt nicht plötzlich zu
  const deckel = car.drifting ? 1 - (1 - p.slideR) * Math.abs(einschlag) : 1;
  const Fr = halt * haltR * klemme(reifen(sR, p.slideR), -deckel, deckel);

  // --- Kräfte zusammenzählen (Auto-System) ---
  const quer = Ff * cs + Fr;
  let fu = schub - Ff * ss, fw = quer;
  if (v > 1) {
    // Anteil der Reifenkraft gegen die Fahrt abschwächen, Anteil quer zur Fahrt im Drift verstärken
    const eu = u / v, ew = w / v;
    const gegen = Math.min(0, -Ff * ss * eu + quer * ew);
    const dreh = -Ff * ss * -ew + quer * eu;
    const weg = -gegen * (1 - p.slideDrag), mehr = dreh * (p.slideTurn - 1) * imDrift * hinein;
    fu += weg * eu - mehr * ew;
    fw += weg * ew + mehr * eu;
    const luft = p.engine * Math.max(0, (v / p.vMax) * (v / p.vMax) - 1);   // bremst nur über vMax (Boost-Ende)
    fu -= luft * eu; fw -= luft * ew;
  }
  // Drehung aus den Achskräften. Zugeständnis ans Spielgefühl: Im Drift dreht die Vorderachse trotz
  // Gegenlenkens mit voller Kraft und das Heck zieht schwächer gerade. So behält der Beifahrer die
  // Oberhand und große Winkel lassen sich beliebig lange halten.
  let dr = (p.a * Ff * (cs + (1 - cs) * imDrift) - p.b * Fr * (1 - (1 - p.slideRear) * imDrift)) / p.inertia + hilfe;

  // --- Sicherungen gegen Dreher und Festhängen ---
  car.handTime = zug > 0.5 ? car.handTime + dt : 0;
  const kreiseln = car.handTime > 0.5 && v < 0.35 * p.vMax;
  if (v > (u > 0 ? 14 : 1.3 * p.reverseSpeed) && !kreiseln) {
    const zuviel = Math.abs(slip) - (p.slipHold + 8 * GRAD);
    if (zuviel > 0) dr -= (slip < 0 ? -1 : 1) * Math.min(zuviel * 420, 110) + 14 * slipRate * weich(zuviel, 0, 0.2);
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

  boosten(car, p, dt);
  if (car.boost > 0 && bremse > 0) { car.boost = 0; car.boostLevel = 0; }   // wer bremst, will keinen Schub
  if (car.boost > 0 && gas > 0) {
    const ziel = p.vMax * (1 + p.boostGain[car.boostLevel] * Math.min(1, car.boost * 2.2));
    if (u > 0 && v < ziel) u += Math.min(ziel - v, p.boostAccel * dt);
  }
  // Ohne Eingabe ganz zur Ruhe kommen
  if (gas + bremse === 0 && laenge(u, w) < 0.6) { u = 0; w = 0; r *= 0.8; if (Math.abs(r) < 0.02) r = 0; }

  car.vx = u * co - w * si; car.vz = -u * si - w * co;
  begrenzen(car);
  car.yawRate = r;
  car.yaw = winkel(car.yaw + r * dt);
  car.x += car.vx * dt; car.z += car.vz * dt;

  // --- Drift erkennen und laden ---
  const richtung = heck > 0 ? 1 : -1, stark = Math.abs(heck);
  const schnell = v > 0.3 * p.vMax && u > 0;
  if (schnell && stark > (car.drifting ? 9 : 15) * GRAD) {
    if (!car.drifting) { car.drifting = true; car.driftTime = 0; }
    car.driftDir = richtung; car.pause = 0;
    if (car.wall === 0) car.driftTime += dt;   // an der Wand schrammen lädt nichts
    car.driftLevel = car.driftTime >= p.stages[2] ? 3 : car.driftTime >= p.stages[1] ? 2 : car.driftTime >= p.stages[0] ? 1 : 0;
  } else if (car.drifting) {
    // Beim Umlegen in die andere Richtung bleibt die Ladung kurz erhalten
    car.pause += dt;
    const umlegen = schnell && car.wheel * car.driftDir < -0.2 && car.pause < 0.25;
    if (!umlegen) driftEnde(car, p, schnell && bremse < 0.5);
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
  const blockiert = hand * weich(v, 4, 15), durchdrehen = klemme(spin / 60, 0, 1);
  car.skidR += (Math.max(weich(Math.abs(sR), 1.1, 2.6) * rutscht, blockiert, durchdrehen) - car.skidR) * k8;
  car.roll += (klemme(car.ay / 2000, -0.14, 0.14) - car.roll) * dt / (dt + 0.07);
  car.pitch += (klemme(car.ax / 2000, -0.09, 0.09) - car.pitch) * dt / (dt + 0.07);
  car.wheelSpin = winkel(car.wheelSpin + u / p.r * dt);
  car.hit = 0;      // collide()/collideCars() tragen danach die Stärke dieses Schritts ein
  return car;
}

function boosten(car, p, dt) {
  if (car.boost <= 0) return;
  car.boost -= dt / p.boostTime[car.boostLevel];
  if (car.boost <= 0) { car.boost = 0; car.boostLevel = 0; }
}
function driftEnde(car, p, belohnen) {
  if (belohnen && car.driftLevel > 0) { car.boost = 1; car.boostLevel = car.driftLevel; }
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
// Ablauf je Schritt: step(Autos) → collideCars → collide(je Auto) → stepBody(bewegliche Dinge).
const kontakt = { tiefe: 0, nx: 0, nz: 0 };   // Normale zeigt vom Hindernis zum Auto

function kreisGegen(c, x, z, rad) {
  if (c.type === 'circle') {
    const dx = x - c.x, dz = z - c.z, d = laenge(dx, dz);
    kontakt.tiefe = rad + c.r - d;
    if (d > 1e-9) { kontakt.nx = dx / d; kontakt.nz = dz / d; } else { kontakt.nx = 1; kontakt.nz = 0; }
  } else if (c.type === 'box') {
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
  if (c.type === 'box') return laenge(c.hx, c.hz);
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
    if (car.hit > 0.4) { driftEnde(car, p, false); car.boost = 0; car.boostLevel = 0; }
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

// ---------- Auto gegen Auto ----------
export function collideCars(a, b, pa, pb) {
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
  if (summe === 0) return false;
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
