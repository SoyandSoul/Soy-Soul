// Kopie aus games/angelspiel/shared, erzeugt von tools/figur.mjs. Nicht hier ändern.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ss = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
export const GAIT = { v: 1.5, run: 3.6, cad: 126, st: 0.5, drop: 0.042, sway: 0.03, roll: 0.045, lean: 0.045, lift: 0.075, arm: 0.42, wide: 0.012, acc: 5.2, twist: 0.13 };
/** Laufzyklus der Figur. Erwartet mesh, x, y, z, rot, speed, t */
export class Gang {
  constructor() { this.x = this.y = this.z = this.rot = this.speed = this.t = this.phase = this.gait = this.wade = 0; this.pose = null; this.J = null; }
  animate(dt) {
    const u = this.mesh.userData, LG = u.LEG, v = this.speed, run = clamp((v - 2.4) / 1.6, 0, 1), W = clamp(this.wade / 0.5, 0, 1), sin = Math.sin, cos = Math.cos, TAU = Math.PI * 2;
    this.gait += (clamp(v / 0.9, 0, 1) - this.gait) * (1 - Math.exp(-dt * 8)); const g = this.boat ? 0 : this.gait, amt = Math.min(1, v / 2.1);
    const cyc = this._cycle(v, run, W, GAIT), p0 = this.phase; if (v > 0.03 && !this.boat) this.phase += v / cyc * dt; const ph = this.phase;
    if (this.onStep && v > 0.3 && !this.boat && Math.floor(ph * 2) !== Math.floor(p0 * 2)) this.onStep(this.surface());
    const T = { rz: 0, sL: 1, sR: 1 }, idle = 1 - g, br = sin(this.t * 1.7), sway = sin(this.t * 0.55); let hop = 0;
    this._gait(T, { v, run, W, g, ph, cyc, idle, br, sway, LG, G: GAIT, dt });
    if (this.boat) { // sitzen und rudern
      T.by = 0.36; T.lL = T.lR = -1.42; T.lLk = T.lRk = 1.2; T.lLf = T.lRf = 0.15; T.lLz = 0.12; T.lRz = -0.12;
      if (!this.pose) { const o = v > 0.05 ? this.t * 3.4 : 0, row = v > 0.05 ? sin(o) : 0; T.aLx = T.aRx = -0.85 + row * 0.5; T.eLx = T.eRx = -0.55 - (v > 0.05 ? cos(o) * 0.35 : 0); T.trx = 0.05 + row * 0.2; T.aLz = 0.2; T.aRz = -0.2; T.hrx = -row * 0.12; }
    }
    if (this.pose) { // Angel-Haltung: Arm nach vorn, Rute schräg nach oben, linke Hand an der Rolle
      const p = this.pose; T.aRx = p.arm; T.aRz = -0.04; T.eRx = p.elbow ?? -0.35; T.rx = p.rod; T.rz = p.rodZ || 0; T.aLx = p.armL ?? -0.86; T.eLx = -0.95; T.aLz = -0.4; T.trx = (p.lean || 0.05) + br * 0.008; T.try = 0.1; T.trz = 0; T.hry = -0.05; T.hrx = 0.04;
      if (p.hold != null) { // Fang zeigen: Rute aufrecht in der rechten Hand, der Fisch hängt daran, linke Faust hoch
        const h = p.hold, c = p.cheer || 0; T.aRx = -0.75 * h; T.aRz = -0.42 * h; T.eRx = -0.95; T.rx = 1.7 + 0.32 * h; T.rz = (this.tall ? 0.6 : 0.72) * h * Math.min(1.25, 1.75 / u.rodL); T.trx = -0.05; T.try = 0; T.trz = 0.03 * h; T.hrx = -0.12; T.hry = -0.2 * h; T.hrz = sin(this.t * 3) * 0.05 * c;
        if (p.grip) { T.trx = p.lean || 0; T.try = 0; T.trz = 0; T.hrx = p.look || 0; T.hry = 0; T.rx = 0; T.rz = 0; } else if (p.look) { T.hrx = -0.1; T.hry = -p.look; }
        T.aLx = -0.25 - 2.45 * Math.min(1, c * 1.6) * h; T.aLz = 0.35 + sin(this.t * 9) * 0.12 * c; T.eLx = -1.1 + 0.55 * Math.min(1, c * 1.6); hop = Math.abs(sin(this.t * 7)) * 0.05 * c;
      }
    }
    // gedämpft übernehmen; Beine folgen beim Laufen fast direkt, damit die Füße genau aufsetzen
    const J = this.J && this.Jm === this.mesh ? this.J : null, kl = 1 - Math.exp(-dt * 26), ka = 1 - Math.exp(-dt * (this.pose ? 18 : 13)); this.Jm = this.mesh; this.J = J || {}; for (const k in T) this.J[k] = J ? J[k] + (T[k] - J[k]) * (k[0] === 'l' || k[0] === 'b' ? kl : ka) : T[k]; const q = this.J;
    this.mesh.position.set(this.x, this.y, this.z); this.mesh.rotation.y = this.rot;
    u.body.position.set(q.bx, q.by + hop, 0); u.body.rotation.set(0, q.bry, q.brz); u.torso.rotation.set(q.trx, q.try, q.trz); u.torso.scale.set(1, 1 + br * 0.006 * idle, 1 + br * 0.012 * idle); u.head.rotation.set(q.hrx, q.hry, q.hrz);
    for (const [m, n] of [[u.legL, 'lL'], [u.legR, 'lR']]) { m.rotation.set(q[n], -q.bry, q[n + 'z'] - q.brz); m.userData.knee.rotation.x = q[n + 'k']; m.userData.foot.rotation.x = q[n + 'f']; }
    u.armL.rotation.set(q.aLx, 0, q.aLz); u.armR.rotation.set(q.aRx, 0, q.aRz); u.armL.userData.elbow.rotation.x = q.eLx; u.armR.userData.elbow.rotation.x = q.eRx; u.armL.scale.y = q.sL; u.armR.scale.y = q.sR; if (!u.stood) u.rod.rotation.set(q.rx, 0, q.rz);
    if (this.pose?.grip) this._gripArms(u, this.pose.grip);
    this.blinkT = (this.blinkT ?? 2) - dt; if (this.blinkT < -0.13) this.blinkT = 2.2 + Math.random() * 3.5; u.blink(this.blinkT < 0);
  }
  // Länge eines Doppelschritts: langsam = kurze Schritte, rennen = weite Sprünge
  _cycle(v, run, W, G) { const k = clamp(v / G.v, 0.25, 1), cad = G.cad * (0.62 + 0.38 * k) + run * (166 - G.cad) + W * 6; return Math.max(0.35, v * 120 / cad); }
  /* Schwerer Gang: Der Körper sinkt beim Auftreten ein, das Gewicht wandert auf das Standbein, Schultern und Kopf kommen etwas später nach.
     Der Fuß bleibt am Boden stehen, solange er trägt (S = Weg des Bodens in dieser Zeit, begrenzt durch die Beinlänge). */
  _gait(T, { v, run, W, g, ph, cyc, idle, br, sway, LG, G, dt }) {
    const sin = Math.sin, cos = Math.cos, TAU = Math.PI * 2, st = G.st - run * 0.17, stance = this.pose ? 1 : 0, amt = clamp(v / G.v, 0, 1), fr = x => x - Math.floor(x);
    const h = fr(ph * 2), load = h < 0.2 ? ss(0, 0.2, h) : 1 - ss(0.2, 0.78, h), drop = G.drop * (0.5 + 0.5 * amt) * (1 + run * 0.35) * LG.hip / 0.6; // schnell einsinken, langsam hochdrücken
    const fly = run * sin(Math.PI * clamp((h - 0.62) / 0.38, 0, 1)) * 0.045;
    const hipY = LG.hip - 0.006 - (0.032 + run * 0.03) * g - load * drop * g + fly * g - stance * 0.014 - (this.pose?.dip || 0) + br * 0.003 * idle, R = LG.l1 + LG.l2 - 0.004;
    const up = 0.1 * LG.hip / 0.6, span = y => Math.sqrt(Math.max(0.004, R * R - (hipY - LG.ankle - y) ** 2)), F0 = span(0.012) + 0.045, B0 = span(up) + 0.03, S = Math.min(st * cyc, F0 + B0 + run * 0.1) * (1 - W * 0.15) * Math.min(1, g * 1.4), fr0 = F0 / (F0 + B0); // vorn und hinten verschieden weit
    const lift = (G.lift * (0.55 + 0.45 * amt) + run * 0.12 + W * 0.05) * g; this.slip = v > 0.3 ? 1 - S / (st * cyc) : 0;
    const leg = (q, side, n) => {
      q = fr(q); let z, y = 0, pit;
      if (q < st) { const k = q / st; z = S * (fr0 - k); pit = k < 0.18 ? -0.36 * (1 - ss(0, 0.18, k)) : k > 0.56 ? Math.pow((k - 0.56) / 0.44, 1.5) * 0.85 : 0; pit *= g; y = pit > 0 ? pit * 0.115 * (LG.hip / 0.6) : -pit * 0.02; }
      else { const k = (q - st) / (1 - st), e = ss(0, 1, Math.pow(k, 0.92)); z = S * (fr0 - 1 + e); y = sin(Math.PI * Math.pow(k, 0.78)) * lift + (1 - ss(0, 0.5, k)) * 0.085 * g * (LG.hip / 0.6); pit = (0.85 * (1 - ss(0, 0.55, k)) - 0.36 * ss(0.55, 1, k)) * g; }
      z += (side * 0.04 * stance + 0.012) * idle;
      const dy = hipY - LG.ankle - y, D = Math.min(R + 0.002, Math.hypot(dy, z)), a = Math.atan2(z, dy), B = Math.acos(clamp((LG.l1 ** 2 + D * D - LG.l2 ** 2) / (2 * LG.l1 * D), -1, 1)), K = Math.PI - Math.acos(clamp((LG.l1 ** 2 + LG.l2 ** 2 - D * D) / (2 * LG.l1 * LG.l2), -1, 1));
      T[n] = -(a + B); T[n + 'k'] = K; T[n + 'f'] = a + B - K + pit; T[n + 'z'] = side * (0.02 + (this.pose?.wide || 0) + 0.045 * idle + 0.05 * W + G.wide * g);
    };
    leg(ph, 1, 'lL'); leg(ph + 0.5, -1, 'lR');
    // w = +1: Gewicht links. Rumpf folgt ein wenig später, der Kopf hält dagegen
    const w = sin((ph + 0.02) * TAU), wl = sin((ph - 0.05) * TAU), c1 = cos(ph * TAU), c2 = cos((ph - 0.07) * TAU), A = g * (0.45 + 0.55 * amt), turn = clamp((this.turnV || 0) * 0.02, -0.12, 0.12) * g;
    this.push = (this.push || 0) + (clamp((v - (this.pv ?? v)) / Math.max(dt, 0.001) * 0.035, -0.16, 0.16) - (this.push || 0)) * (1 - Math.exp(-dt * 7)); this.pv = v; // anlaufen: vorbeugen, bremsen: zurücklehnen
    T.by = hipY; T.bx = w * G.sway * A + sway * 0.01 * idle * (1 - stance); T.brz = -w * G.roll * 0.55 * A - sway * 0.02 * idle * (1 - stance); T.bry = -c1 * (G.twist * 0.7 + run * 0.06) * A;
    T.trx = 0.025 + G.lean * A + run * 0.13 + load * 0.045 * A + br * 0.01 * idle + W * 0.05 + this.push; T.try = c2 * (G.twist + run * 0.12) * A; T.trz = wl * G.roll * 1.05 * A + sway * 0.016 * idle - turn;
    T.hrx = -T.trx * 0.55 + load * 0.035 * A + sin(this.t * 0.37) * 0.03 * idle; T.hry = -T.try * 0.7 - T.bry * 0.6 + clamp((this.turnV || 0) * 0.07, -0.3, 0.3) * g + (sin(this.t * 0.31) * 0.3 + sin(this.t * 0.83) * 0.1) * idle * (1 - stance); T.hrz = -(T.trz + T.brz) * 0.7;
    const sw = G.arm + run * 0.35, c3 = cos((ph - 0.05) * TAU), c4 = cos((ph - 0.13) * TAU);
    T.aLx = c3 * sw * A + 0.04 * A + 0.05 * idle * br - W * 0.5; T.aLz = 0.13 + run * 0.05 + W * 0.42 + load * 0.03 * A; T.eLx = -0.2 - 0.1 * A - run * 0.9 - Math.max(0, -c4) * 0.42 * A;
    T.aRx = -c3 * sw * 0.36 * A - 0.12 - W * 0.35; T.aRz = -0.13 - W * 0.25 - load * 0.02 * A; T.eRx = -0.6 - run * 0.35 - Math.max(0, c4) * 0.12 * A - load * 0.05 * A; T.rx = 1.12 - 0.12 * (T.aRx + 0.12) + load * 0.05 * A;
  }
}
