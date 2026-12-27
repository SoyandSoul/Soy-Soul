// Rennen zu zweit im Foto: zur Fahrt im Foto kommt das Auto des anderen dazu. Woher seine Meldungen kommen, weiß diese Datei nicht (raum.js).
import * as THREE from '../lib/three.module.min.js';
import { FotoFahrt } from '../werkstatt/fotofahrt.js?v=0.14';
import { buildCar } from '../shared/car.js?v=0.14';
import * as Phys from '../shared/physics.js?v=0.14';
import { zahl } from '../shared/driftpunkte.js?v=0.14';
import { Motor, motorId } from '../shared/motor.js?v=0.14';
import { Gegner, packe, eingabe } from './gegner.js?v=0.14';
import { Abhaengen, grenze } from './abhaengen.js?v=0.14';

const TAKT = .1; // höchstens alle 0,1 s eine Meldung, das Kontingent des Live-Kanals ist begrenzt (100 je Sekunde für alle Rennen)

export class Duell extends FotoFahrt {
  /** Gegner festlegen oder mit null entfernen */
  setGegner(g) {
    if (this.anderer) { this.anderer.modell.dispose(); this.anderer.kopie.forEach(m => m.dispose()); } this.anderer = null; if (!g) return; const modell = buildCar(g.auto); modell.group.rotation.order = 'YXZ'; this.scene.add(modell.group);
    const kopie = new Map(); modell.group.traverse(o => { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(eigen) : eigen(o.material); }); function eigen(m) { if (!kopie.has(m)) kopie.set(m, m.clone()); return kopie.get(m); } // Autos teilen sich Farben, dieses darf durchsichtig werden
    const params = Phys.deriveParams(g.auto.stats, !!g.profi, this.fahrart); this.anderer = { profi: !!g.profi, name: g.name, modell, kopie, params, last: [null, null], stats: g.auto.stats, motor: new Motor(motorId(g.auto), g.auto.stats?.power), g: new Gegner(params, (k, i, p) => { this.rolle(k, i, p); this.stosse(k, p); }), klar: 1 };
  }
  /** Fährt der andere mit Profi-Handling? Gehört zu seiner Fahrphysik und muss hier genauso gerechnet werden */
  profiGegner(p) { const A = this.anderer; if (A) { A.profi = p; A.params = A.g.params = Phys.deriveParams(A.stats, p, this.fahrart); } }
  setFahrart(a) { super.setFahrart(a); if (this.anderer) this.profiGegner(!!this.anderer.profi); }
  /** Nächster Start wird ein Duell. uhr(): Rennzeit in s, vor dem Start negativ. platz: 0 oder 1. sende(paket): eigene Meldung hinausschicken */
  plane(d) { this.duell = d; }
  // Startplätze: nebeneinander, wenn die Strecke dort breit genug ist, sonst hintereinander
  startplatz(platz, stelle) {
    if (this.welt.frei && stelle === undefined) { const [x, z, y] = this.torPose(0, 10), ab = platz ? -2.8 : 2.8, tx = Math.cos(y), tz = -Math.sin(y); return { pose: [x + tz * ab, z - tx * ab, y], i: 0 }; }
    const K = this.welt.kurve, n = K.p.length, grund = stelle ?? (K.rund ? -14 : 0), seite = platz ? -1 : 1, q = K.p[K.rund ? ((grund % n) + n) % n : 0], l = (q.l ?? 8) - 2.4, r = (q.r ?? 8) - 2.4, neben = l > 1.9 && r > 1.9;
    const i = grund - (neben ? 0 : platz * 9), ab = neben ? seite * Math.min(2.8, seite > 0 ? l : r) : 0, zurueck = K.rund ? 0 : 5 + (neben ? 0 : platz * 9), [x, z, y] = this.pose(K.rund ? i % n : 0), tx = Math.cos(y), tz = -Math.sin(y); return { pose: [x + tz * ab - tx * zurueck, z - tx * ab - tz * zurueck, y], i };
  }
  startPose() { return this.duell ? this.startplatz(this.duell.platz).pose : super.startPose(); }
  start() {
    const D = this.duell; if (D) this.geist = null; super.start(); if (!D) { if (this.anderer) this.anderer.modell.group.visible = false; return; }
    const K = this.welt.kurve; if (K.rund && !this.welt.frei) { const { i } = this.startplatz(D.platz); this.lauf.i = (i + K.p.length) % K.p.length; this.lauf.weg = i; } this.ab = this.art === 'abhaengen' ? new Abhaengen() : null; this.filmPause = false; this.bestzeit = 0; this.gesendet = -9; this.alt = -1; const A = this.anderer; if (A) { A.g.setze(...this.startplatz(1 - D.platz).pose); A.last = [null, null]; A.modell.group.visible = true; A.fertig = 0; A.punkte = 0; A.ruhe = true; this.deckung(1); }
  }
  countdown(dt) { return this.duell ? (this.ab?.neu || 0) - this.duell.uhr() : super.countdown(dt); }
  // ---------- Abhängen: Runden mit Neustart dort, wo der Vordere war ----------
  /** So weit liege ich hinter dem anderen, negativ: ich bin vorn */
  get zurueckliegen() { const g = this.anderer.g; return g.weg + Math.min(.5, g.still) * Math.hypot(g.k.vx, g.k.vz) - this.lauf.weg; }
  takt(dt) { super.takt(dt); const A = this.anderer, a = this.ab; if (!a || !A || this.phase !== 'los') return; const z = this.zurueckliegen; if (a.takt(this.duell.uhr(), z, this.lauf.weg + z, A.g.da, dt)) this.neueRunde(); }
  sturz(dt) { super.sturz(dt); this.anderenRollen(); const A = this.anderer, a = this.ab; if (a && A && this.phase === 'los' && a.takt(this.duell.uhr(), this.zurueckliegen, this.lauf.weg + this.zurueckliegen, A.g.da, dt)) this.neueRunde(); }
  neueRunde() {
    const a = this.ab, D = this.duell; if (a.schluss) { this.phase = 'ziel'; if (a.schluss === 'ich') this.onZiel?.({ zeit: Math.max(.01, D.uhr()), spur: [] }); return; }
    const K = this.welt.kurve, n = K.p.length, L = this.lauf, mein = this.startplatz(D.platz, a.weg0), sein = this.startplatz(1 - D.platz, a.weg0); Phys.resetCar(this.car, ...mein.pose); this.fall = 0; const g = this.model.group; g.position.y = 0; g.rotation.x = g.rotation.z = 0; this.last = [null, null]; L.i = ((a.weg0 % n) + n) % n; L.weg = a.weg0; L.ab = L.falsch = 0; this.anderer.g.setze(...sein.pose); this.anderer.g.weg = a.weg0; this.anderer.last = [null, null]; this.phase = 'bereit'; this.filmPause = true;
  }
  nochmal() { if (!this.duell) this.start(); } // im Duell startet nur der Raum
  get rennend() { return !!this.duell && (this.phase === 'los' || this.phase === 'ziel' || !!this.ab?.runden); }
  // Auto und Gegner rollen erst beide, dann stoßen sie zusammen, dann kommen Hindernisse und Rampen
  zusammen() { const A = this.anderer; if (!A || !this.duell || this.phase === 'bereit') return 0; const g = A.g; if (g.fall) return 0; this.rolle(g.k, g.eingabe, A.params); if (g.da) Phys.collideCars(this.car, g.k, this.params, A.params); this.stosse(g.k, A.params); return 0; }
  anderenRollen() { if (!this.duell) return; const A = this.anderer; if (A && !A.g.fall) { this.rolle(A.g.k, A.g.eingabe, A.params); this.stosse(A.g.k, A.params); } }
  update(dt, input) {
    const D = this.duell; if (!D || this.phase === 'film') return super.update(dt, input); if (this.phase === 'los') this.zeit = Math.max(0, D.uhr() - Math.min(this.acc + dt, .1)); // echte Zeit statt Rechenzeit, sonst wären ruckelnde Geräte im Vorteil
    super.update(dt, input); const A = this.anderer; if (!A) return; const p = A.g.zeichne(dt), k = A.g.k; this.zeigeAnderen(A.bild = { p: { ...p }, k: { ...k }, fall: A.g.fall, gas: this.phase === 'bereit' ? 0 : A.g.eingabe.throttle }, dt); this.deckung(A.g.da || !this.rennend ? 1 : .3);
    if (this.rennend) this.melde(input);
  }
  zeigeAnderen({ p, k, fall, gas }, dt) { const A = this.anderer, m = A.modell; m.group.position.set(p.x, p.y, p.z); m.group.rotation.set(k.slopeRoll || 0, p.yaw, (k.slopePitch || 0) - (fall ? fall * 2.4 : 0)); this.bewege(m, k, A.params); this.laeuft(A.motor, m, k, gas, fall, dt); this.reifen(k, m, A.last, fall, dt); }
  filmDazu() { return { zeit: this.zeit, er: this.anderer?.bild }; }
  filmBild(dt) { if (!super.filmBild(dt)) return false; const a = this.spielt.a.er, b = this.spielt.b.er, f = this.spielt.f; if (this.duell && a && b) { const w = Math.atan2(Math.sin(b.p.yaw - a.p.yaw), Math.cos(b.p.yaw - a.p.yaw)), nah = Math.hypot(b.p.x - a.p.x, b.p.z - a.p.z) < 12 ? f : 0; this.zeigeAnderen({ ...a, p: { x: a.p.x + (b.p.x - a.p.x) * nah, y: a.p.y + (b.p.y - a.p.y) * nah, z: a.p.z + (b.p.z - a.p.z) * nah, yaw: a.p.yaw + w * nah } }, dt); } return true; }
  melde(input) { const t = this.duell.uhr(), e = eingabe(input), g = t - this.gesendet; if (g < TAKT || (g < .16 && e === this.alt && !this.car.hit)) return; this.gesendet = t; this.alt = e; this.duell.sende([Math.round(t * 1000), +this.lauf.weg.toFixed(1), packe(this.car, this.phase === 'ziel' ? { throttle: 0, brake: 0, steer: 0, handbrake: 0 } : input, this.fall), ...(this.ab ? [this.ab.paket] : this.punkte ? [this.punkte.stand] : [])]); }
  /** Meldung des anderen */
  empfange([t, weg, z, p]) { const D = this.duell; if (this.ab && D && this.anderer) { if (this.ab.empfange(p)) this.neueRunde(); if (!this.ab.passt) return true; } if (this.anderer && Number.isFinite(p) && p >= 0) this.anderer.punkte = Math.max(this.anderer.punkte || 0, Math.min(this.ziel || 0, Math.floor(p))); return !!D && !!this.anderer && this.phase !== 'bereit' && this.anderer.g.empfange(z, t / 1000, D.uhr(), weg); }
  deckung(o) { const A = this.anderer; if (!A || A.klar === o) return; A.klar = o; A.modell.group.traverse(q => { if (!q.isMesh) return; for (const m of [q.material].flat()) { m.userData.o ??= { t: m.transparent, o: m.opacity }; m.transparent = o < 1 || m.userData.o.t; m.opacity = m.userData.o.o * o; m.needsUpdate = true; } }); }
  /** Vorsprung vor dem anderen in Sekunden, negativ: er ist vorn */
  get vorsprung() { const A = this.anderer; if (!A || !this.lauf) return 0; const g = A.g, v = Math.hypot(g.k.vx, g.k.vz), d = this.lauf.weg - g.weg - Math.min(.5, g.still) * v; return d / Math.max(35, d > 0 ? v : Math.hypot(this.car.vx, this.car.vz)); }
  get anzeige() {
    const a = super.anzeige, D = this.duell, A = this.anderer; if (!a || !D) return a; const s = v => Math.abs(v).toFixed(1).replace('.', ','), v = this.vorsprung;
    a.best = !A || this.phase === 'bereit' ? '' : !A.g.da ? `Verbindung zu ${A.name} hakt` : A.fertig ? `${A.name} ist im Ziel` : this.phase === 'ziel' ? '' : v >= 0 ? `1. Platz, ${s(v)} s vor ${A.name}` : `2. Platz, ${s(v)} s hinter ${A.name}`;
    if (this.punkte && A) { a.balken = [...a.balken, A.punkte / this.ziel]; const d = this.punkte.stand - A.punkte; if (this.phase === 'los' && A.g.da) a.best = `${A.name}: ${zahl(A.punkte)}, ${d >= 0 ? 'du führst' : `${zahl(-d)} vor dir`}`; }
    const X = this.ab; if (X && A) { const z = this.zurueckliegen, G = grenze(D.uhr() - X.neu), cm = Math.round(Math.abs(z) / this.welt.k); a.runde = `Du ${X.er} : ${X.ich} ${A.name}`; a.balken = this.phase === 'los' ? [Math.max(0, Math.min(1, -z / G)), 0, Math.max(0, Math.min(1, z / G))] : [0, 0, 0]; if (this.phase === 'los' && A.g.da) a.best = z > G * .55 ? `${cm} cm zurück, dranbleiben!` : z > 0 ? `${cm} cm zurück` : `${cm} cm vorn`; if (this.phase === 'bereit' && X.runden) { a.best = ''; a.klein = X.ichZuletzt ? 'Du wurdest abgehängt, neue Runde' : `${A.name} ist abgehängt, neue Runde`; } }
    if (this.phase === 'ziel') { a.gross = ''; a.klein = ''; } return a;
  }
  /** Wo der Name des anderen steht. → { x, y (Bildschirm 0..1), rand, winkel } */
  schild() { const A = this.anderer; if (!A) return null; const p = A.modell.group.position, q = new THREE.Vector3(p.x, p.y + 4.2, p.z).project(this.camera), x = (q.x + 1) / 2, y = (1 - q.y) / 2, m = .06, rand = x < m || x > 1 - m || y < .02 || y > 1 - m; return { x: Math.min(1 - m, Math.max(m, x)), y: Math.min(1 - m, Math.max(m + .06, y)), rand, winkel: Math.atan2(y - .5, x - .5) }; }
}
