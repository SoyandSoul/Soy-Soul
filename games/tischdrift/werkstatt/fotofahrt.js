// Die Welt aus einem Foto: Das Foto ist Hintergrund und Strecke zugleich. Die 3D-Kamera steht genau dort, wo das Foto
// aufgenommen wurde. Unsichtbare Körper an der Stelle der echten Gegenstände sorgen dafür, dass Autos dahinter verschwinden.
import * as THREE from '../lib/three.module.min.js';
import { Fahrt } from './fahrt.js?v=0.7.1';
import { buildCar } from '../shared/car.js?v=0.7.1';
import * as Phys from '../shared/physics.js?v=0.7.1';
import * as F from '../shared/foto.js?v=0.7.1';
import * as S from '../shared/strecke.js?v=0.7.1';

const AUTO = 7; // so lang ist ein Auto in der Physik; das echte Maß in cm steht in karte.autocm
const TIPP = globalThis.matchMedia?.('(pointer: coarse)').matches, HINTEN = 14; // so weit hinter der Startlinie steht das Auto

/** Rechnet die Karte (Bildpunkte) in die Spielwelt um. Ergebnis null, wenn das Viereck keine brauchbare Perspektive ergibt. */
export function rechne(karte) {
  const { W, H } = karte.foto; let cal = F.calibrate({ W, H, quad: karte.quad, breite: karte.mass.b, tiefe: karte.mass.t, f: karte.foto.f || undefined }); if (!cal) return null;
  const k = AUTO / karte.autocm; cal = F.skaliere(cal, k); let fl = karte.flaeche.map(p => F.toPlane(cal, ...p)); if (fl.some(p => !p || Math.hypot(...p) > 4000)) return null;
  const xs = fl.map(p => p[0]), zs = fl.map(p => p[1]), mx = (Math.min(...xs) + Math.max(...xs)) / 2, mz = (Math.min(...zs) + Math.max(...zs)) / 2; cal = F.shift(cal, mx, mz); fl = karte.flaeche.map(p => F.toPlane(cal, ...p));
  const w = { cal, k, flaeche: fl, dinge: [], zu: [], linie: karte.linie.map(p => F.toPlane(cal, ...p)).filter(Boolean) };
  for (const d of karte.dinge) { const h = Math.max(.2, d.hoehe * k); let fuss = null; try { fuss = F.footprint(cal, d.poly, h); } catch { /* unbrauchbarer Umriss */ } const o = { d, h, fuss: fuss?.length > 2 ? fuss : null }; w.dinge.push(o); if (d.art === 'fest' && o.fuss) w.zu.push(o.fuss); }
  if (w.linie.length > (karte.rund ? 2 : 1)) { w.kurve = S.platz(S.kurve(w.linie, karte.rund), karte.weite, w.zu, fl); w.raender = S.raender(w.kurve, karte.weite); w.engen = S.engstellen(w.kurve); }
  return w;
}

export class FotoFahrt extends Fahrt {
  constructor(env) {
    super(env); this.camera.near = 4; this.camera.far = 3000; this.scene.add(this.camera);
    this.bild = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#fff', toneMapped: false, depthTest: false, depthWrite: false, fog: false })); this.bild.visible = false; this.bild.renderOrder = -20; this.bild.frustumCulled = false; this.camera.add(this.bild);
    this.kulisse = new THREE.Group(); this.band = new THREE.Group(); this.scene.add(this.kulisse, this.band); this.sicht = { x: 0, y: 0, w: 1, h: 1 }; this.skid.renderOrder = 4; this.runden = 3; this.phase = 'frei';
  }
  setFoto(canvas) { this.tex?.dispose(); const t = this.tex = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; this.bild.visible = true; this.bild.material.map = t; this.bild.material.needsUpdate = true; this.licht(canvas); for (const m of this.kulisse.children) if (m.userData.glas) { m.material.map = t; } }
  // Helligkeit und Farbton des Fotos auf Auto und Gegenstände übertragen
  licht(canvas) {
    const c = document.createElement('canvas'); c.width = c.height = 24; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(canvas, 0, 0, 24, 24); const p = g.getImageData(0, 0, 24, 24).data; let r = 0, gr = 0, b = 0; for (let i = 0; i < p.length; i += 4) { r += p[i]; gr += p[i + 1]; b += p[i + 2]; }
    const n = p.length / 4 * 255, m = (r + gr + b) / 3 / n || .5, f = v => 1 + (v / n / m - 1) * .45, hell = Math.min(1.25, Math.max(.55, .45 + m)); this.hell = hell; this.sun.color.setRGB(f(r), f(gr), f(b)); this.sun.intensity = 2.1 * hell; this.scene.environmentIntensity = .62 * hell;
  }
  setKarte(karte, welt) {
    this.karte = karte; this.welt = welt; const W = karte.foto.W, H = karte.foto.H; this.masse = [W, H];
    for (const g of [this.kulisse, this.band]) { for (const m of [...g.children]) { m.geometry.dispose(); m.material.dispose(); g.remove(m); } } this.fixed = []; this.zones0 = [];
    if (!welt) { this.camera.position.set(0, 100, 100); this.camera.rotation.set(-.8, 0, 0); this.camera.fov = 45; this.setProps([]); return this.setSicht(); }
    const cam = F.threeKamera(welt.cal); this.camera.position.set(...cam.position); this.camera.quaternion.set(...cam.quaternion); this.camera.fov = cam.fov;
    // Tischfläche fängt die Schatten
    const sh = new THREE.Shape(welt.flaeche.map(([x, z]) => new THREE.Vector2(x, -z))), boden = new THREE.Mesh(new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: .5, depthWrite: false })); boden.receiveShadow = true; boden.position.y = .02; boden.renderOrder = 3; boden.material.toneMapped = false; this.kulisse.add(boden);
    for (const o of welt.dinge) {
      if (!o.fuss || o.d.art === 'flach') continue; const v = F.verdecker(welt.cal, o.d.poly, o.h, o.fuss), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(v.position, 3)); g.setAttribute('uv', new THREE.BufferAttribute(v.uv, 2)); g.setIndex(new THREE.BufferAttribute(v.index, 1));
      // Festes verdeckt ganz, Glas legt sich halb durchsichtig darüber
      const m = o.d.glas ? new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, opacity: .52, toneMapped: false, depthWrite: false, side: 2, fog: false }) : new THREE.MeshBasicMaterial({ colorWrite: false, side: 2 }); const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = o.d.glas ? 40 : -10; mesh.userData.glas = o.d.glas; this.kulisse.add(mesh);
      if (o.d.art === 'fest') this.fixed.push({ type: 'poly', pts: o.fuss, h: o.h });
    }
    // Ränder: Wand hält auf, Kante lässt fallen
    const n = welt.flaeche.length; let fl = 0; for (let i = 0; i < n; i++) { const [a, b] = [welt.flaeche[i], welt.flaeche[(i + 1) % n]]; fl += a[0] * b[1] - b[0] * a[1]; } const dreh = Math.sign(fl);
    welt.flaeche.forEach((a, i) => { if (karte.kanten[i] !== 'wand') return; const b = welt.flaeche[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, d = 3; this.fixed.push({ type: 'box', x: (a[0] + b[0]) / 2 + dz / l * d * dreh, z: (a[1] + b[1]) / 2 - dx / l * d * dreh, hx: l / 2 + d, hz: d, yaw: Math.atan2(-dz, dx) }); });
    this.klebeband(); this.setProps(karte.props.map(p => { const q = F.toPlane(welt.cal, p.u, p.v); return q && { prop: p.p, x: q[0], z: q[1], yaw: p.yaw }; }).filter(Boolean)); this.setSicht();
    const s = this.sun, c = this.sun.shadow.camera; c.left = c.bottom = -40; c.right = c.top = 40; c.updateProjectionMatrix(); s.shadow.radius = 3; this.sonne(0, 0);
  }
  sonne(x, z) { const a = (this.karte?.licht ?? 215) * Math.PI / 180; this.sun.position.set(x + Math.sin(a) * 30, 46, z + Math.cos(a) * 30); this.sun.target.position.set(x, 0, z); }
  // Strecke aus Klebeband: einzelne Streifen mit kleinen Überlappungen
  klebeband() {
    const w = this.welt, K = w.kurve; if (!K) return; const farbe = new THREE.Color(this.karte.band), pos = [], col = [], idx = []; let s = 5; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
    const streifen = (a, b, br, c, dunkel = 0, y = .05) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l * br / 2, nz = dx / l * br / 2, i = pos.length / 3; pos.push(a[0] - nx, y, a[1] - nz, a[0] + nx, y, a[1] + nz, b[0] - nx, y, b[1] - nz, b[0] + nx, y, b[1] + nz); for (let q = 0; q < 4; q++) col.push(c.r * (1 - dunkel), c.g * (1 - dunkel), c.b * (1 - dunkel)); idx.push(i, i + 1, i + 2, i + 2, i + 1, i + 3); };
    for (const R of [w.raender.links, w.raender.rechts]) { const n = R.length, st = 3, m = K.rund ? n : n - 1; for (let i = 0; i < m; i += st) { const a = R[i], b = R[K.rund ? (i + st + 0) % n : Math.min(n - 1, i + st)], q = R[K.rund ? (i + st + 1) % n : Math.min(n - 1, i + st + 1)]; if (K.rund && i + st >= n) { streifen(a, R[0], .62, farbe, r() * .1); break; } streifen(a, [b[0] + (q[0] - b[0]) * .35, b[1] + (q[1] - b[1]) * .35], .62, farbe, r() * .1, .05 + (i / st % 2) * .012); } }
    const hell = new THREE.Color('#f8f6f0'), schwarz = new THREE.Color('#17191c'), quer = (i, reihen) => { const p = K.p[i], L = w.raender.links[i], Q = w.raender.rechts[i], l = Math.hypot(L[0] - Q[0], L[1] - Q[1]), n = Math.max(4, Math.round(l / 1.5)); for (let k = 0; k < reihen; k++) for (let j = 0; j < n; j++) { const f = (j + .5) / n, x = L[0] + (Q[0] - L[0]) * f + p.tx * k * 1.5, z = L[1] + (Q[1] - L[1]) * f + p.tz * k * 1.5; streifen([x, z], [x + p.tx * 1.5, z + p.tz * 1.5], l / n, (j + k) % 2 ? hell : schwarz, 0, .075); } };
    quer(0, 2); if (!K.rund) quer(K.p.length - 3, 2);
    // Richtungspfeile vor Kurven und am Start
    const pfeil = i => { const p = K.p[i]; for (const d of [1, -1]) streifen([p.x + p.tz * 1.7 * d - p.tx * 1.5, p.z - p.tx * 1.7 * d - p.tz * 1.5], [p.x + p.tx * .4, p.z + p.tz * .4], .7, farbe, .04, .06); }; const n = K.p.length; let zuletzt = -99; pfeil(Math.min(n - 1, 9)); pfeil(Math.min(n - 1, 13));
    for (let i = 20; i < n - 8; i++) { const vor = K.p[(i + 7) % n]; if (Math.abs(vor.k) > .035 && Math.abs(K.p[i].k) < .03 && i - zuletzt > 30) { pfeil(i); pfeil(Math.min(n - 1, i + 4)); zuletzt = i; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .9, side: 2, toneMapped: false, depthWrite: false })); m.renderOrder = 2; m.material.color.setScalar(Math.min(1, .55 + (this.hell || 1) * .4)); this.band.add(m);
  }
  setSicht(v = this.sicht) { this.sicht = v; const [W, H] = this.masse || [1, 1]; this.camera.setViewOffset(W, H, v.x, v.y, v.w, v.h); const D = 2000, h = 2 * D * Math.tan(this.camera.fov * Math.PI / 360); this.bild.position.z = -D; this.bild.scale.set(h * W / H, h, 1); }

  // ---------- Rennen ----------
  setModus(rennen) { this.rennen = rennen && !!this.welt?.kurve; this.runden = this.welt?.kurve?.rund ? this.karte.runden : 1; }
  pose(i) { const K = this.welt.kurve, n = K.p.length, p = K.p[K.rund ? (i + n) % n : Math.max(0, Math.min(n - 1, i))]; return [p.x, p.z, Math.atan2(-p.tz, p.tx)]; }
  startPose() { const K = this.welt?.kurve; if (!K) { const f = this.welt.flaeche; return [f.reduce((a, p) => a + p[0], 0) / f.length, f.reduce((a, p) => a + p[1], 0) / f.length, 0]; } if (K.rund) return this.pose(-HINTEN); const [x, z, y] = this.pose(0); return S.inPoly(this.welt.flaeche, x - Math.cos(y) * 5, z + Math.sin(y) * 5) ? [x - Math.cos(y) * 5, z + Math.sin(y) * 5, y] : [x, z, y]; }
  zurueck() { return this.lauf && this.welt.kurve ? this.pose(Math.max(this.lauf.i, this.welt.kurve.rund ? -1e9 : 0)) : this.startPose(); }
  /** Auto wieder auf die Strecke setzen */
  retten() { if (this.fall) return; Phys.resetCar(this.car, ...this.zurueck()); this.last = [null, null]; if (this.lauf) this.lauf.ab = 0; }
  start() {
    super.start(); this.model.group.visible = true; const K = this.welt.kurve; this.zeit = 0; this.spur = []; this.lauf = K && S.neuerLauf(K); if (K?.rund) { this.lauf.i = K.p.length - HINTEN; this.lauf.weg = -HINTEN; } this.phase = this.rennen ? 'bereit' : 'frei'; this.uhr = this.rennen ? 3.2 : 0; this.rekord = false; this.zusatz = '';
    this.geistModell?.dispose(); this.geistModell = null; const G = this.jagd || { geist: this.geist, auto: this.geistAuto }; this.faehrt = G.geist; if (this.rennen && G.geist?.length) { const g = this.geistModell = buildCar(G.auto || this.spec, { shadows: false }); g.group.traverse(o => { if (o.isMesh) { o.material = [o.material].flat().map(m => { const c = m.clone(); c.transparent = true; c.opacity = .3; c.depthWrite = false; return c; }); if (o.material.length === 1) o.material = o.material[0]; o.renderOrder = 6; } }); g.group.rotation.order = 'YXZ'; this.scene.add(g.group); g.group.visible = false; }
    const v = this.fenster(); this.setSicht(v); this.look.set(this.car.x, 0, this.car.z);
  }
  draussen(x, z) { return !S.inPoly(this.welt.flaeche, x, z) && !(this.car && Math.hypot(x - this.car.x, z - this.car.z) < .01 && this.anWand(x, z)); }
  anWand(x, z) { const f = this.welt.flaeche; let best = 1e9, art = ''; f.forEach((a, i) => { const b = f[(i + 1) % f.length], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz); if (d < best) { best = d; art = this.karte.kanten[i]; } }); return art === 'wand' && best < 5; }
  surface(x, z) { const s = super.surface(x, z); return s === Phys.SURFACES.holz ? Phys.SURFACES.holz : s; }
  update(dt, input) {
    if (this.phase === 'bereit') { this.uhr = this.countdown(dt); if (this.uhr <= 0) this.phase = 'los'; else input = { throttle: 0, brake: 1, steer: input.steer, handbrake: 1 }; }
    if (this.phase === 'ziel') input = { throttle: 0, brake: this.car.speed > 4 ? .6 : 0, steer: input.steer, handbrake: 0 }; super.update(dt, input);
    if (this.geistModell && this.phase === 'los') { const g = this.faehrt, i = this.zeit * 20, a = g[Math.floor(i)], b = g[Math.floor(i) + 1], m = this.geistModell; m.group.visible = !!b; if (b) { const f = i % 1, dy = Math.atan2(Math.sin(b[2] - a[2]), Math.cos(b[2] - a[2])); m.group.position.set(a[0] + (b[0] - a[0]) * f, a[3] + (b[3] - a[3]) * f, a[1] + (b[1] - a[1]) * f); m.group.rotation.y = a[2] + dy * f; } }
    if (this.lauf?.ab > 6 && this.phase === 'los') this.retten();
  }
  countdown(dt) { return this.uhr - dt; }
  sturz(dt) { if (this.phase === 'los') this.zeit += dt; } // die Uhr läuft auch im Fallen weiter
  takt(dt) {
    const k = this.car, L = this.lauf; if (!L || this.phase === 'ziel') return; if (this.phase === 'bereit') return;
    if (this.phase === 'los') { if (this.zeit * 20 >= this.spur.length) this.spur.push([+k.x.toFixed(2), +k.z.toFixed(2), +k.yaw.toFixed(3), +(k.y || 0).toFixed(2)]); this.zeit += dt; }
    S.verfolge(L, this.welt.kurve, k.x, k.z, dt, this.karte.weite, this.runden, k.vx, k.vz);
    if (L.fertig && this.phase === 'los') { this.phase = 'ziel'; this.rekord = !this.bestzeit || this.zeit < this.bestzeit; const alt = this.bestzeit; if (this.rekord) { this.bestzeit = this.zeit; this.geist = this.spur; this.geistAuto = this.spec; } this.onZiel?.({ zeit: this.zeit, rekord: this.rekord, alt, spur: this.spur }); }
    if (L.fertig && this.phase === 'frei') Object.assign(L, S.neuerLauf(this.welt.kurve));
  }
  get anzeige() {
    if (!this.rennen) return null; const L = this.lauf, t = v => { const m = Math.floor(v / 60), s = (v % 60).toFixed(2).padStart(5, '0'); return (m ? m + ':' + s : (v % 60).toFixed(2)).replace('.', ','); };
    return { zeit: t(this.zeit), runde: this.welt.kurve.rund ? `Runde ${Math.min(this.runden, Math.max(1, L.runde + 1))} von ${this.runden}` : `${Math.round((L.anteil || 0) * 100)} %`, best: this.jagd ? `Geist ${this.jagd.name}, ${t(this.jagd.zeit)}` : this.bestzeit ? 'Bestzeit ' + t(this.bestzeit) : '',
      gross: this.phase === 'bereit' ? String(Math.min(3, Math.ceil(this.uhr))) : this.phase === 'los' && this.zeit < .8 ? 'Los!' : this.phase === 'ziel' ? (this.rekord ? 'Neue Bestzeit' : this.jagd && this.zeit < this.jagd.zeit ? 'Geist geschlagen' : 'Im Ziel') : '', klein: this.phase === 'ziel' ? `${t(this.zeit)} s${this.zusatz ? ', ' + this.zusatz : ''}. ${TIPP ? 'Hier tippen für noch einmal' : 'Noch einmal mit R'}` : this.phase === 'los' && L.falsch > .7 ? 'Falsche Richtung' : this.phase === 'los' && L.ab > 1.2 ? 'Zurück auf die Strecke, oder Z drücken' : '' };
  }
  // Bildausschnitt rund um das Auto. Bleibt im Foto und möglichst über dem Tisch, daneben ist alles unscharf.
  fenster() {
    const k = this.car, c = this.welt.cal, [W, H] = this.masse, asp = this.aspekt || 1.6, x = k.x + k.vx * .2, z = k.z + k.vz * .2, m = F.toImage(c, x, 0, z), a = F.toImage(c, x - 1, 0, z), b = F.toImage(c, x + 1, 0, z), px = Math.hypot(b[0] - a[0], b[1] - a[1]) / 2;
    const h = (asp < 1 ? 38 / asp : 44) * Math.pow(px, .75) * Math.pow(this.px0 ??= px, .25), w = h * asp; return this.imFoto({ x: m[0] - w / 2, y: m[1] - h * .54, w, h });
  }
  imFoto(v) {
    const [W, H] = this.masse, f = Math.min(1, W / v.w, H / v.h), w = v.w * f, h = v.h * f, us = this.karte.flaeche.map(p => p[0]), vs = this.karte.flaeche.map(p => p[1]);
    const lage = (o, g, von, bis, voll, a, b) => { von = Math.max(0, von - g * a); bis = Math.min(voll, bis + g * b); return bis - von > g ? Math.max(von, Math.min(bis - g, o)) : Math.max(0, Math.min(voll - g, (von + bis - g) / 2)); };
    return { x: lage(v.x + (v.w - w) / 2, w, Math.min(...us), Math.max(...us), W, .08, .08), y: lage(v.y + (v.h - h) / 2, h, Math.min(...vs), Math.max(...vs), H, .3, .1), w, h };
  }
  kamera(dt) {
    const z = this.fenster(), v = this.sicht, f = 1 - Math.exp(-dt * 5), g = 1 - Math.exp(-dt * 1.6), mx = v.x + v.w / 2 + (z.x + z.w / 2 - v.x - v.w / 2) * f, my = v.y + v.h / 2 + (z.y + z.h / 2 - v.y - v.h / 2) * f, h = v.h + (z.h - v.h) * g, w = h * (this.aspekt || 1.6), sh = this.shake * h * .012, t = performance.now();
    this.setSicht(this.imFoto({ x: mx - w / 2 + Math.sin(t * .09) * sh, y: my - h / 2 + Math.cos(t * .11) * sh, w, h })); this.sonne(this.car.x, this.car.z);
  }
}
