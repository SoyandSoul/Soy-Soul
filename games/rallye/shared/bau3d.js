// Creative Mode des Strecken-Editors: die echte Landschaft, durch die man fliegt, dazu Bildpunkt <-> Ort und Vorschau der Dinge. Bedient wird er aus strecken-editor.js.
import { Effekte } from './effekte.js';
import { flockenVon } from './wetter.js';
import * as THREE from '../lib/three.module.min.js';
import { Bild, U, pflanzenMat } from './bild.js';
import { Welt } from './welt.js';
import { Strecke, normStrecke } from './strecke.js';
import { Deko } from './deko.js';
import { DINGE } from './dinge.js';
import { pflanzenGeo } from './formen.js';
const V3 = THREE.Vector3, klemme = (v, a, b) => v < a ? a : v > b ? b : v, WEG = [-1e4, -1e4];

export class Bau3D {
  constructor(canvas) { this.c = canvas; this.B = new Bild(canvas); this.B.bodenStufe(2); this.B.wieder = () => { this.B.boden = null; this.B.bodenStufe(2); this.W?.backe(4096); }; this.cam = new THREE.PerspectiveCamera(58, 1, .3, 5400); this.pos = new V3(300, 60, 300); this.yaw = 0; this.nick = -.45; this.v = new V3(); this.schub = 0; this.tasten = new Set(); this.t = 0; this.geister = new Map(); this.groesse(); }
  groesse() { this.B.r.setPixelRatio(this.B.dichte(1.5)); this.B.r.setSize(innerWidth, innerHeight, false); this.cam.aspect = innerWidth / innerHeight; this.cam.updateProjectionMatrix(); this.richte(); }
  /** Landschaft bauen. Ändern sich nur Dinge, Tore oder Bäume, bleibt der Boden stehen: das geht dreimal so schnell */
  baue(d, licht, wetter = null) {
    const n = normStrecke(d), land = JSON.stringify([n.punkte, n.groesse, n.saat, n.landschaft, n.huegel, n.see, n.wasser, n.mal?.boden, !!n.wetter?.regen, n.berge, n.kuppen, n.uneben, n.grund, n.belag, n.steil]); this.B.talHoehe = 0;
    if (this.W && land === this.land) { this.G.neuBelebt(n); this.W.neuBelebt(); } else { this.W?.weg(); this.G = new Strecke(n); this.W = new Welt(this.G, this.B); this.land = land; }
    const G = this.G; this.B.talHoehe = G.bergig ? G.y.reduce((a, b) => Math.min(a, b), 1e9) + 3 : G.y.reduce((a, b) => a + b, 0) / G.n - 1; this.licht(licht, wetter); this.W.backe(4096); this.entgeistere();
  }
  /** Sonne, Nebel, Regen und Schnee sofort zeigen. echt: Nebel so dicht wie im Spiel, sonst dünner, damit man von oben weit sieht */
  licht(id, w, echt = this.echt) { this.echt = echt; this.B.stimmung(id, w); if (!echt) U.uDunst.value.x *= .4; const s = this.B.st, re = s.regen || 0, fl = flockenVon(s); if ((re || fl) && this.wetter?.szene !== this.W.szene) this.wetter = new Effekte(this.W.szene, null); if (this.wetter?.szene === this.W.szene) { for (const M of [this.wetter.pollen, this.wetter.regen?.M]) if (M && !M.parent) this.W.szene.add(M); this.wetter.wetter(fl, re); this.wetter.pollen.visible = fl > 0; } }
  // ---------- Fliegen ----------
  richte() { const c = this.cam; c.position.copy(this.pos); const k = Math.cos(this.nick); c.lookAt(this.pos.x + Math.sin(this.yaw) * k, this.pos.y + Math.sin(this.nick), this.pos.z + Math.cos(this.yaw) * k); c.updateMatrixWorld(true); }
  schau(dx, dy) { this.yaw += dx * .0038; this.nick = klemme(this.nick + dy * .0034, -1.5, 1.2); }
  /** Seitlich und hoch schieben, in Bildpunkten */
  schiebe(dx, dy) { const s = Math.max(6, this.hoch()) * .0016; this.pos.x += Math.cos(this.yaw) * dx * s; this.pos.z -= Math.sin(this.yaw) * dx * s; this.pos.y += dy * s; }
  vor(m) { const k = Math.cos(this.nick); this.pos.x += Math.sin(this.yaw) * k * m; this.pos.y += Math.sin(this.nick) * m; this.pos.z += Math.cos(this.yaw) * k * m; }
  hoch() { return this.pos.y - (this.G ? this.G.hoehe(this.pos.x, this.pos.z) : 0); }
  /** Von schräg oben auf eine Stelle blicken */
  hin(X, Z, weit = 46) { const y = this.G.hoehe(X, Z); this.nick = -.55; this.pos.set(X - Math.sin(this.yaw) * weit * .85, y + weit * .55, Z - Math.cos(this.yaw) * weit * .85); this.v.set(0, 0, 0); }
  anStart() { const G = this.G, p = G.punkt(4); this.yaw = Math.atan2(p.tx, p.tz); this.nick = -.34; this.pos.set(p.x - p.tx * 26, p.y + 17, p.z - p.tz * 26); }
  fliege(dt) {
    const T = this.tasten, a = q => T.has(q) ? 1 : 0, vor = a('KeyW') + a('ArrowUp') - a('KeyS') - a('ArrowDown'), quer = a('KeyA') + a('ArrowLeft') - a('KeyD') - a('ArrowRight'), hoch = a('KeyE') + a('Space') - a('KeyQ'), m = (a('ShiftLeft') ? 95 : a('AltLeft') ? 6 : 30) * klemme(.5 + this.hoch() / 50, .6, 2.4), k = Math.cos(this.nick), z = this._z ??= new V3();
    z.set(Math.sin(this.yaw) * k * vor + Math.cos(this.yaw) * quer, Math.sin(this.nick) * vor + hoch, Math.cos(this.yaw) * k * vor - Math.sin(this.yaw) * quer); if (z.lengthSq() > 1) z.normalize(); z.multiplyScalar(m); this.v.lerp(z, 1 - Math.exp(-dt * 9)); this.pos.addScaledVector(this.v, dt); if (Math.abs(this.schub) > .01) { const s = this.schub * (1 - Math.exp(-dt * 11)); this.vor(s); this.schub -= s; }
    const G = this.G; this.pos.x = klemme(this.pos.x, -90, G.W + 90); this.pos.z = klemme(this.pos.z, -90, G.H + 90); this.pos.y = klemme(this.pos.y, G.hoehe(this.pos.x, this.pos.z) + .7, Math.max(520, Math.max(G.W, G.H) * .75)); this.richte(); return this.v.lengthSq() > .01 || Math.abs(this.schub) > .01;
  }
  zeichne(dt) {
    if (this.B.aus) return; this.t += dt; const p = this.pos, an = this.B.st.lampen ?? this.B.st.nacht ?? 0; U.uZeit.value = this.t; U.uAuto.value.set(p.x, p.y + 400, p.z); U.uLampP.value.set(p.x, p.y, p.z); U.uLampR.value.set(Math.sin(this.yaw) * Math.cos(this.nick), Math.sin(this.nick), Math.cos(this.yaw) * Math.cos(this.nick)); U.uLampQ.value.set(70, .75, .93, an ? 1.5 * an : 0); U.uLsA && (U.uLsA.value = 0); this.W.lebe(dt, this.cam, p, null, Math.min(1, an * 1.15)); this.W.sichte(this.cam); this.wetter?.szene === this.W.szene && this.wetter.regen?.takt(dt, this.cam); this.B.r.render(this.W.szene, this.cam);
  }
  // ---------- Bildpunkt und Ort ----------
  zuS(X, Z, h = .25) { const v = this._v ??= new V3(); v.set(X, this.G.hoehe(X, Z) + h, Z).applyMatrix4(this.cam.matrixWorldInverse); if (v.z > -.4) return WEG; v.applyMatrix4(this.cam.projectionMatrix); return [(v.x * .5 + .5) * innerWidth, (.5 - v.y * .5) * innerHeight]; }
  k(X, Z) { const d = Math.hypot(X - this.pos.x, this.G.hoehe(X, Z) - this.pos.y, Z - this.pos.z); return innerHeight / 2 / Math.tan(this.cam.fov * Math.PI / 360) / Math.max(1, d); }
  /** Wo trifft der Blick durch diesen Bildpunkt den Boden? null, wenn nur Himmel */
  zuW(px, py) { const G = this.G, r = new V3(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2, .5).unproject(this.cam).sub(this.pos).normalize(), p = this.pos, unter = t => p.y + r.y * t < G.hoehe(p.x + r.x * t, p.z + r.z * t); let t = 0, s = .5; while (t < 2600) { if (unter(t + s)) { let a = t, b = t + s; for (let i = 0; i < 14; i++) { const m = (a + b) / 2; unter(m) ? b = m : a = m; } return [p.x + r.x * b, p.z + r.z * b]; } t += s; s = Math.min(6, .5 + t * .02); } return null; }
  // ---------- Vorschau ----------
  /** Ein einzelnes Ding im Nullpunkt, das man verschieben kann */
  ding(art, v = 0) {
    const A = DINGE[art], g = new THREE.Group(); if (A.pflanze) { const n = this.G?.d.landschaft === 'winter' ? { fichte: 'fichteS', birke: 'birkeK', busch: 'buschS', stein: 'steinS', stamm: 'stammS' }[art] || art : art, g0 = pflanzenGeo(n), G = new THREE.InstancedBufferGeometry(); for (const k in g0.attributes) G.setAttribute(k, g0.attributes[k]); const P = new THREE.InstancedBufferAttribute(new Float32Array([0, 0, 0, 1]), 4), Q = new THREE.InstancedBufferAttribute(new Float32Array([0, .5, .5, 0]), 4); G.setAttribute('iP', P); G.setAttribute('iQ', Q); G.instanceCount = 1; const M = new THREE.Mesh(G, pflanzenMat({ nah: !!A.r, wiegen: 1, glanz: .4 })); M.frustumCulled = false; g.add(M); g.pflanze = [P, Q]; return g; }
    if (art === 'haus') { g.add(this.W.hausNetz(this.G.d.landschaft === 'winter', v)); return g; } const D = new Deko({ haeuser: [] }, g, [{ art, x: 0, y: 0, z: 0, w: 0, gr: 1, v, A, b: 5.5 }]); for (const f of D.felder) for (const M of f.Ms) if (M) M.frustumCulled = false; return g;
  }
  setze(g, x, z, w, gr, y = this.G.hoehe(x, z)) { if (g.pflanze) { const [P, Q] = g.pflanze; P.array.set([x, y, z, gr]); Q.array[0] = w; P.needsUpdate = Q.needsUpdate = true; } else { g.position.set(x, y, z); g.rotation.y = w; g.scale.setScalar(gr); } }
  /** Vorschau-Dinge an diese Stellen setzen: [[art, x, z, w, gr, v], …] */
  geist(L) { const zahl = new Map(); for (const [art, x, z, w, gr, v] of L.slice(0, 80)) { const k = art + '|' + v, i = zahl.get(k) || 0; zahl.set(k, i + 1); let P = this.geister.get(k); if (!P) this.geister.set(k, P = []); if (!P[i]) { P[i] = this.ding(art, v); this.W.szene.add(P[i]); } P[i].visible = true; this.setze(P[i], x, z, w, gr); } for (const [k, P] of this.geister) for (let i = zahl.get(k) || 0; i < P.length; i++) P[i].visible = false; }
  entgeistere() { for (const P of this.geister.values()) for (const g of P) { g.traverse(o => o.geometry?.dispose()); g.removeFromParent(); } this.geister.clear(); this.mit = null; }
  /** Ausgewähltes Ding beim Ziehen und Drehen mitnehmen */
  nimm(i, e) { const art = e[0]; if (this.mit?.i !== i) { if (this.mit) this.entgeistere(); let k = -1, n = -1; if (!DINGE[art].pflanze) { this.G.deko.some((q, j) => { if (q.eigen && ++n === this.nummer(i)) { k = j; return true; } return false; }); } const q = k >= 0 ? this.G.deko[k] : null; if (q && art !== 'haus' && !DINGE[art].menschen) { const g = this.W.deko.loese(q); this.mit = { i, g, w: q.w, gr: q.gr, dy: .3 }; } else { const g = this.ding(art, e[5]); this.W.szene.add(g); this.mit = { i, g, w: 0, gr: 1, dy: 0, neu: true }; } } const M = this.mit; if (M.neu) this.setze(M.g, e[1], e[2], e[3], e[4]); else { M.g.position.set(e[1], this.G.hoehe(e[1], e[2]) + M.dy, e[2]); M.g.rotation.y = e[3] - M.w; M.g.scale.setScalar(e[4] / M.gr); } }
  /** Das wievielte Nicht-Gewächs in der Liste ist Ding i? Bögen abseits der Straße zählen nicht mit */
  nummer(i) { const D = this.G.d.dinge; let n = -1; for (let k = 0; k <= i; k++) { const A = DINGE[D[k]?.[0]]; if (!A || A.pflanze || A.bogen && this.G.lage(D[k][1], D[k][2]).i < 0) continue; n++; } return n; }
  /** Kleine Bilder aller Dinge für die Auswahl */
  bilder(n = 132) {
    const R = this.B.r, alt = new THREE.Vector2(); R.getSize(alt); const pr = R.getPixelRatio(), o = {}, L = document.createElement('canvas'); L.width = L.height = n; const c2 = L.getContext('2d'), sz = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, .1, 200), dunst = U.uDunst.value.clone(), last = [U.uLicht.value.clone(), U.uSonne.value.clone(), U.uAuto.value.clone()]; U.uDunst.value.set(0, 0, 1, -900); U.uAuto.value.set(0, 1900, 900); const Q = U.uLampQ.value.w; U.uLampQ.value.w = 0; R.setPixelRatio(1); R.setSize(n, n, false); const farbe = new THREE.Color(); R.getClearColor(farbe); const al = R.getClearAlpha(); R.setClearColor(0xa9c4bd, 1); U.uSonne.value.set(.45, .75, .6).normalize(); U.uLicht.value.setRGB(1.25, 1.15, 1); 
    for (const art in DINGE) { if (DINGE[art].menschen) continue; const g = this.ding(art, { banner: 1, fahne: 2, bogen: 0, zelt: 0, bus: 1 }[art] || 0); sz.add(g); const h = { banner: [1.9, .55], fahne: [2.1, 1.75], gitter: [1.5, .55], stroh: [1.4, .3], reifen: [.85, .55], kegel: [.45, .3], leitplanke: [2.4, .5], pfosten: [.8, .45], bogen: [8, 3], zelt: [4, 1.7], bus: [4, 1.3], tribuene: [6.4, 1.6], lautsprecher: [2.7, 2.2], kasten: [1.3, .7], laterne: [3.3, 2.8], flut: [5, 4.2], stativ: [1.5, 1.2], feuer: [1.1, .4], haus: [5, 2.2], holz: [2.8, .9], fels: [2, .7], busch: [1.2, .5], stein: [1, .4], ballen: [1.2, .7], stamm: [2, .3], birke: [5.8, 3.6], kiefer: [7, 4.3], eiche: [6.4, 3.8] }[art] || [7, 4.2]; const w = h[0] / Math.tan(13 * Math.PI / 180) * 1.08; cam.position.set(w * .5, 900 + h[1] + w * .22, w * .84); this.setze(g, 0, 0, 0, 1, 900); cam.lookAt(0, 900 + h[1], 0); cam.updateMatrixWorld(true); g.updateMatrixWorld(true); g.traverse(q => { if (q.renderOrder === 9.5) q.visible = false; if (!g.pflanze && q.isMesh) q.matrixWorld.copy(g.matrixWorld); }); R.render(sz, cam); c2.drawImage(this.c, 0, 0, n, n); o[art] = L.toDataURL('image/jpeg', .85); g.removeFromParent(); g.traverse(q => q.geometry?.dispose()); }
    R.setClearColor(farbe, al); R.setPixelRatio(pr); R.setSize(alt.x, alt.y, false); U.uDunst.value.copy(dunst); U.uLicht.value.copy(last[0]); U.uSonne.value.copy(last[1]); U.uAuto.value.copy(last[2]); U.uLampQ.value.w = Q; return o;
  }
}
