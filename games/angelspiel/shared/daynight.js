// Angelspiel – Tageszeit, Wetter und Jahreszeit
// Ein Spieltag 05:00–21:00 dauert 4 Minuten (15 s pro Spielstunde), die Nacht läuft gleich schnell.
// DayClock zählt die Zeit, applyEnvironment() färbt die Welt jedes Bild fließend ein (ersetzt world.applyLight im Spiel).
import * as THREE from 'three';
import { LIGHTS } from './world.js';

export const DAY_START = 5;     // Aufwachen im Zelt
export const DAY_END = 21;
export const SLEEP_FROM = 17;   // ab hier darf man schlafen (bis 05:00)
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
export const SEASON_NAMES = { spring: 'Frühling', summer: 'Sommer', autumn: 'Herbst', winter: 'Winter' };
export const WEATHER = {
  sun:   { name: 'Sonnig',  chance: 0.55 },
  cloud: { name: 'Bewölkt', chance: 0.30 },
  rain:  { name: 'Regen',   chance: 0.15 }
};
export const PHASE_NAMES = { dawn: 'Morgendämmerung', day: 'Tag', dusk: 'Abend', night: 'Nacht' };

export function rollWeather(rand = Math.random) {
  let r = rand();
  for (const k in WEATHER) { r -= WEATHER[k].chance; if (r < 0) return k; }
  return 'sun';
}

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/* ------------------------------------------------------------------ */
/* Uhr                                                                 */
/* ------------------------------------------------------------------ */
export class DayClock {
  constructor(state = {}, opts = { secondsPerHour: 15 }) {
    this.secondsPerHour = opts.secondsPerHour || 15;
    this.speed = opts.speed ?? 1;            // Test: z. B. 20 = zwanzigfach
    this.random = opts.random || Math.random;
    this.weatherRate = opts.weatherRate ?? 0.75; // Wetterwechsel pro Spielstunde (0..1), ~1,3 h Übergang
    this.paused = false;
    this.onNewDay = null;                    // optional: clock => {}
    this.load(state);
  }

  load(s = {}) {
    s = s || {};
    this.day = Math.max(1, Math.floor(+s.day) || 1);
    this.time = Number.isFinite(+s.time) && s.time !== null && s.time !== '' ? ((+s.time % 24) + 24) % 24 : DAY_START;
    this.weather = WEATHER[s.weather] ? s.weather : 'sun';
    this.season = SEASONS.includes(s.season) ? s.season : 'summer';
    this.daysPerSeason = Math.max(1, Math.floor(+s.daysPerSeason) || 3);
    this.seasonDay = clamp(Math.floor(+s.seasonDay) || 1, 1, this.daysPerSeason);
    this.snapWeather();
    return this;
  }

  serialize() {
    return { day: this.day, time: +this.time.toFixed(3), weather: this.weather, season: this.season, seasonDay: this.seasonDay, daysPerSeason: this.daysPerSeason };
  }

  /* Zeit vorspulen; true, wenn dabei ein neuer Tag begann */
  update(dt) {
    if (this.paused || !(dt > 0)) return false;
    const h = dt * this.speed / this.secondsPerHour;
    this.time += h;
    let newDay = false;
    while (this.time >= 24) { this.time -= 24; this._newDay(); newDay = true; }
    this._easeWeather(h);
    return newDay;
  }

  canSleep() { return this.time >= SLEEP_FROM || this.time < DAY_START; }

  /* Schlafen im Zelt: Aufwachen um 05:00 des nächsten Morgens. false, wenn es dafür zu früh ist (force übergeht das). */
  sleep(force = false) {
    if (!force && !this.canSleep()) return false;
    if (this.time >= DAY_START) this._newDay();   // vor Mitternacht: neuer Tag; nach Mitternacht hat er schon begonnen
    this.time = DAY_START; this.snapWeather();
    return true;
  }

  /* Wetter sofort übernehmen (nach Laden oder Schlafen) */
  snapWeather() { this.cloudK = this.weather === 'sun' ? 0 : 1; this.rainK = this.weather === 'rain' ? 1 : 0; }
  setWeather(w, snap = false) { if (!WEATHER[w]) return; this.weather = w; if (snap) this.snapWeather(); }

  get phase() {
    const t = this.time;
    return t >= 5 && t < 7.5 ? 'dawn' : t >= 7.5 && t < 17.5 ? 'day' : t >= 17.5 && t < 21 ? 'dusk' : 'night';
  }
  /* Schlüssel aus LIGHTS – für Audio und alten Code */
  get lightKey() {
    if (this.weather === 'rain') return 'rain';
    const t = this.time, night = t < DAY_START || t >= DAY_END;
    if (night) return 'night';
    if (this.weather === 'cloud') return 'overcast';
    return t < 10 ? 'morning' : t < 17.5 ? 'noon' : 'sunset';
  }
  get isNight() { return this.time < DAY_START || this.time >= DAY_END; }

  /* 'HH:MM', optional in Minutenschritten (z. B. 10) */
  timeString(step = 1) {
    let m = Math.floor(this.time * 60 + 1e-6); m -= m % Math.max(1, step | 0);
    const hh = Math.floor(m / 60) % 24, mm = m % 60;
    return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
  }

  _newDay() {
    this.day++;
    if (++this.seasonDay > this.daysPerSeason) { this.seasonDay = 1; this.season = SEASONS[(SEASONS.indexOf(this.season) + 1) % SEASONS.length]; }
    this.weather = rollWeather(this.random);
    if (this.onNewDay) this.onNewDay(this);
  }
  _easeWeather(h) {
    const step = h * this.weatherRate, tc = this.weather === 'sun' ? 0 : 1, tr = this.weather === 'rain' ? 1 : 0;
    this.cloudK += clamp(tc - this.cloudK, -step, step);
    this.rainK += clamp(tr - this.rainK, -step, step);
  }
}

/* ------------------------------------------------------------------ */
/* Licht-Stationen über den Tag                                        */
/* ------------------------------------------------------------------ */
// sun = Farbe/Stärke des Hauptlichts (nachts der Mond), day = Helligkeit 0..1, stars = Sterne 0..1
const P = (base, o) => ({ ...base, ...o });
const NIGHT = P(LIGHTS.night, { sky: '#101b40', fog: '#14214a', fogD: 0.03, sun: '#a4bcff', sunI: 1.15, hemi: '#3449ac', hemiG: '#121838', hemiI: 0.98, water: '#1f3f78', fire: 1.6, flies: 1, day: 0, stars: 1 });
const BLUE_HOUR = P(NIGHT, { sky: '#22336c', fog: '#263a70', fogD: 0.026, hemi: '#4058b4', hemiG: '#181e3e', hemiI: 1.02, water: '#24467e', fire: 1.5, flies: 1, day: 0.08, stars: 0.75 });
const PREDAWN = { sky: '#4a3f78', fog: '#56487c', fogD: 0.028, sun: '#c8a8ff', sunI: 1.0, hemi: '#7464b4', hemiG: '#201c36', hemiI: 1.05, water: '#2e3f78', fire: 1.2, flies: 0.4, day: 0.15, stars: 0.4 };
const DAWN = { sky: '#f2a0b4', fog: '#e6a6bc', fogD: 0.02, sun: '#ff9c80', sunI: 2.8, hemi: '#c8a6d8', hemiG: '#3f3850', hemiI: 1.05, water: '#5c6aa8', fire: 0.55, flies: 0.1, day: 0.45, stars: 0 };
const SUNRISE = { sky: '#f8c4a6', fog: '#f0cbb8', fogD: 0.016, sun: '#ffc49a', sunI: 3.0, hemi: '#d8c8e2', hemiG: '#4a523e', hemiI: 1.18, water: '#4f7ca2', fire: 0.3, flies: 0, day: 0.65, stars: 0 };
const MORNING = P(LIGHTS.morning, { sky: '#e6d6c8', fog: '#e2d8cc', fogD: 0.014, sun: '#ffdcb4', sunI: 3.0, hemi: '#f2e0d6', day: 0.85, stars: 0 });
const NOON = P(LIGHTS.noon, { day: 1, stars: 0 });
const AFTERNOON = P(LIGHTS.noon, { sky: '#a8d0ea', fog: '#c9e0ea', fogD: 0.011, sun: '#fff0cf', sunI: 3.4, hemi: '#d7e6f6', fire: 0.1, day: 0.97, stars: 0 });
const GOLDEN = { sky: '#f0cb92', fog: '#e8c89e', fogD: 0.013, sun: '#ffcc80', sunI: 3.8, hemi: '#e0d0b8', hemiG: '#555a36', hemiI: 1.15, water: '#4a7f9c', fire: 0.45, flies: 0.1, day: 0.85, stars: 0 };
const GOLDEN2 = { sky: '#f4b47a', fog: '#e8ae88', fogD: 0.014, sun: '#ffb868', sunI: 3.9, hemi: '#d2bcd0', hemiG: '#4a4440', hemiI: 1.38, water: '#577398', fire: 0.75, flies: 0.3, day: 0.75, stars: 0 };
const SUNSET = P(LIGHTS.sunset, { sky: '#f39466', fog: '#e4927a', sun: '#ff9a50', sunI: 3.9, hemi: '#c4a8d2', hemiG: '#40344e', hemiI: 1.45, water: '#5a66a2', day: 0.6, stars: 0 });
const DUSK = { sky: '#8a6aa0', fog: '#7a6696', fogD: 0.02, sun: '#ff8a62', sunI: 2.2, hemi: '#7c76b8', hemiG: '#262842', hemiI: 1.0, water: '#3c4f8c', fire: 1.3, flies: 0.8, day: 0.35, stars: 0.15 };

const COLS = ['sky', 'fog', 'sun', 'hemi', 'hemiG', 'water'], NUMS = ['fogD', 'sunI', 'hemiI', 'fire', 'flies', 'day', 'stars'];
const KF = [[0, NIGHT], [3.6, NIGHT], [4.3, PREDAWN], [5.2, DAWN], [6.3, SUNRISE], [8, MORNING], [12, NOON], [15, NOON], [17.4, AFTERNOON],
  [18.6, GOLDEN], [19.6, GOLDEN2], [20.4, SUNSET], [21.1, DUSK], [22.1, BLUE_HOUR], [23.2, NIGHT], [24, NIGHT]]
  .map(([t, p]) => { const k = { t }; for (const c of COLS) k[c] = new THREE.Color(p[c]); for (const n of NUMS) k[n] = p[n]; return k; });

// Sonne geht um ~04:30 auf und ~21:30 unter (Sommer, Mitteleuropa); dazwischen der Mond
const SUN_UP = 4.5, SUN_DOWN = 21.5, SUN_MAX_EL = 62, MOON_EL = 34;

/* Wiederverwendete Objekte – keine Speicheranforderung pro Bild */
const cur = {}; for (const c of COLS) cur[c] = new THREE.Color();
const _c = new THREE.Color(), _c2 = new THREE.Color(), _tint = new THREE.Color(), _orbPos = new THREE.Vector3();

function samplePalette(t) {
  let i = 0; while (i < KF.length - 2 && t >= KF[i + 1].t) i++;
  const a = KF[i], b = KF[i + 1], f0 = clamp((t - a.t) / (b.t - a.t), 0, 1), f = f0 * f0 * (3 - 2 * f0);
  for (let j = 0; j < COLS.length; j++) { const c = COLS[j]; cur[c].copy(a[c]).lerp(b[c], f); }
  for (let j = 0; j < NUMS.length; j++) { const n = NUMS[j]; cur[n] = a[n] + (b[n] - a[n]) * f; }
  return cur;
}

/* Tageshelligkeit 0 (Nacht) .. 1 (Mittag) für eine Uhrzeit – z. B. für Fisch-Aktivität oder Audio */
export function daylight(time) {
  const t = ((time % 24) + 24) % 24; let i = 0; while (i < KF.length - 2 && t >= KF[i + 1].t) i++;
  const a = KF[i], b = KF[i + 1], f0 = clamp((t - a.t) / (b.t - a.t), 0, 1), f = f0 * f0 * (3 - 2 * f0);
  return a.day + (b.day - a.day) * f;
}

/* Sonnen- bzw. Mondstand: Azimut wie in LIGHTS (90° = Morgen, 270° = Abend), fade = Stärke beim Wechsel Sonne/Mond */
const key = { az: 0, el: 0, fade: 1, moon: false };
function keyLight(t) {
  if (t >= SUN_UP && t <= SUN_DOWN) {
    const u = (t - SUN_UP) / (SUN_DOWN - SUN_UP);
    key.moon = false; key.az = 85 + 190 * u; key.el = Math.max(7, SUN_MAX_EL * Math.sin(Math.PI * u)); // flacher gibt Schattenstreifen
    key.fade = smooth(SUN_UP, 4.95, t) * (1 - smooth(21.05, SUN_DOWN, t));
  } else {
    const tn = t < 12 ? t + 24 : t, v = (tn - SUN_DOWN) / (24 - SUN_DOWN + SUN_UP);
    key.moon = true; key.az = 115 + 130 * v; key.el = MOON_EL + 20 * Math.sin(Math.PI * v);
    key.fade = smooth(SUN_DOWN, 22.0, tn) * (1 - smooth(28.0, SUN_UP + 24, tn));
  }
  return key;
}

const lum = c => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
/* Farbe entsättigen (d), abdunkeln (m) und leicht tönen */
function weatherize(c, d, m, tint) {
  if (d <= 0 && m === 1) return c;
  const l = lum(c);
  c.r = (c.r + (l - c.r) * d) * m * tint.r; c.g = (c.g + (l - c.g) * d) * m * tint.g; c.b = (c.b + (l - c.b) * d) * m * tint.b;
  return c;
}

/* ------------------------------------------------------------------ */
/* Welt einfärben – jedes Bild aufrufen, VOR world.update()            */
/* ------------------------------------------------------------------ */
export function applyEnvironment(world, clock) {
  const t = ((clock.time % 24) + 24) % 24;
  const cl = clock.cloudK ?? (clock.weather && clock.weather !== 'sun' ? 1 : 0);
  const rn = clock.rainK ?? (clock.weather === 'rain' ? 1 : 0);
  const k = smooth(0, 1, cl), r = smooth(0, 1, rn);
  const p = samplePalette(t), kl = keyLight(t), day = p.day;

  // Wetter: Wolken entsättigen und dämpfen, Regen macht dunkler und dichter
  _tint.setRGB(1 - 0.03 * k, 1, 1 + 0.04 * k);
  const dSky = 0.72 * k + 0.15 * r, mSky = (1 - 0.24 * k) * (1 - 0.5 * r);
  weatherize(p.sky, dSky, mSky, _tint); weatherize(p.fog, dSky, mSky, _tint);
  weatherize(p.sun, 0.8 * k, 1, _tint);
  weatherize(p.hemi, 0.6 * k, 1 - 0.55 * r, _tint);
  weatherize(p.hemiG, 0.35 * k, 1 - 0.25 * r, _tint);
  weatherize(p.water, 0.5 * k, (1 - 0.12 * k) * (1 - 0.25 * r), _tint);
  const sunI = p.sunI * kl.fade * (1 - 0.62 * k) * (1 - 0.35 * r);
  const hemiI = p.hemiI * (1 + k * (0.3 * day - 0.12)) * (1 + 0.1 * r);
  const fogD = p.fogD + 0.015 * k + 0.016 * r;

  // Sonne / Mond
  const el = kl.el * Math.PI / 180, az = kl.az * Math.PI / 180, sun = world.sun;
  if (!world.sunDir) world.sunDir = new THREE.Vector3();
  world.sunDir.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)).normalize();
  const tgt = sun.target.position;
  if (!world.shadowFocus && world.map) { tgt.set(world.map.w / 2, 0, world.map.h / 2); sun.target.updateMatrixWorld(); }
  sun.position.set(tgt.x + world.sunDir.x * 80, tgt.y + world.sunDir.y * 80, tgt.z + world.sunDir.z * 80);
  sun.color.copy(p.sun); sun.intensity = sunI;

  world.hemi.color.copy(p.hemi); world.hemi.groundColor.copy(p.hemiG); world.hemi.intensity = hemiI;
  const scene = world.scene;
  if (scene.fog) scene.fog.color.copy(p.fog);
  if (!scene.background) scene.background = new THREE.Color();
  if (scene.background.isColor) scene.background.copy(p.sky);

  // Wasser
  const u = world.water && world.water.material.uniforms;
  if (u) {
    if (u.uColor) u.uColor.value.copy(p.water);
    if (u.uSky) u.uSky.value.copy(p.sky);
    if (u.uRain) u.uRain.value = r;
    if (u.uLight) {
      _c.copy(p.hemi).multiplyScalar(hemiI * 0.55).add(_c2.copy(p.sun).multiplyScalar(sunI * Math.sin(el) * 0.2 + 0.08 * Math.max(kl.fade, 0.3)));
      u.uLight.value.setRGB(Math.min(_c.r, 1.25), Math.min(_c.g, 1.25), Math.min(_c.b, 1.25));
    }
    if (u.uSpark) u.uSpark.value.copy(p.sun).multiplyScalar((0.55 + 0.45 * day) * (1 - 0.4 * k) * (0.35 + 0.65 * kl.fade));
  }

  // Effekte
  if (world.uWind) world.uWind.value = 1 + 0.4 * k + 0.8 * r;
  if (world.rain) { world.rain.visible = r > 0.03; world.rain.material.opacity = 0.55 * Math.min(1, r * 1.4); }
  const flies = p.flies * (1 - r) * (1 - 0.3 * k);
  if (world.flies) world.flies.visible = flies > 0.02;
  world.beeLight = day > 0.6 && r < 0.35 && t > 6.5 && t < 19.8;
  world.daylight = day * (1 - 0.25 * k) * (1 - 0.2 * r);

  // world.light: von world.update (fogD, flies) und _applyFire (fire) gelesen
  const L = world._envLight || (world._envLight = { name: 'Tageszeit', key: 'noon', fogD: 0.01, fire: 0, flies: 0, rain: 0 });
  L.key = clock.lightKey || L.key; L.fogD = fogD; L.fire = Math.min(1.8, p.fire + 0.2 * k + 0.1 * r); L.flies = flies; L.rain = r;
  world.light = L;
  world._applyFire();

  // Sterne, Mond und Sonnenscheibe
  updateSky(world, t, p.stars * (1 - k), kl, k, p.sun);
}

/* ------------------------------------------------------------------ */
/* Sternenhimmel (lazy) – folgt der Kamera, wird vor allem anderen    */
/* gezeichnet und von allem überdeckt                                  */
/* ------------------------------------------------------------------ */
const SKY_R = 60;
function makeSky(world) {
  const g = new THREE.Group(); g.name = 'daynightSky';
  // Sterne: nur oberhalb von ~7° über dem Horizont, damit sie nie unter der Kimm auftauchen
  let s = 12345; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const N = 650, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), y0 = Math.sin(7 * Math.PI / 180);
  for (let i = 0; i < N; i++) {
    const y = y0 + (1 - y0) * rnd(), a = rnd() * Math.PI * 2, rr = Math.sqrt(1 - y * y);
    pos[i * 3] = Math.cos(a) * rr * SKY_R; pos[i * 3 + 1] = y * SKY_R; pos[i * 3 + 2] = Math.sin(a) * rr * SKY_R;
    const b = 0.25 + 0.75 * Math.pow(rnd(), 2.2), w = rnd();
    col[i * 3] = b * (w < 0.2 ? 1 : w > 0.8 ? 0.8 : 0.92); col[i * 3 + 1] = b * 0.94; col[i * 3 + 2] = b * (w > 0.8 ? 1 : w < 0.2 ? 0.75 : 0.95);
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const starMat = new THREE.PointsMaterial({ size: 1, sizeAttenuation: false, vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: false });
  const stars = new THREE.Points(sg, starMat); stars.frustumCulled = false; stars.renderOrder = -10;
  // ein paar hellere, größere Sterne
  const NB = 40, pb = new Float32Array(NB * 3);
  for (let i = 0; i < NB; i++) { const y = y0 + 0.1 + (0.9 - y0) * rnd(), a = rnd() * Math.PI * 2, rr = Math.sqrt(1 - y * y); pb[i * 3] = Math.cos(a) * rr * SKY_R; pb[i * 3 + 1] = y * SKY_R; pb[i * 3 + 2] = Math.sin(a) * rr * SKY_R; }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(pb, 3));
  const brightMat = new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, color: '#dfe8ff', blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: false });
  const bright = new THREE.Points(bg, brightMat); bright.frustumCulled = false; bright.renderOrder = -10;
  // Scheibe für Sonne/Mond (runder Punkt über eine kleine Maske)
  const D = 16, m = new Uint8Array(D * D * 4);
  for (let y = 0; y < D; y++) for (let x = 0; x < D; x++) { const dx = x + 0.5 - D / 2, dy = y + 0.5 - D / 2, o = (y * D + x) * 4; m[o] = m[o + 1] = m[o + 2] = 255; m[o + 3] = dx * dx + dy * dy <= (D / 2) * (D / 2) ? 255 : 0; }
  const disc = new THREE.DataTexture(m, D, D, THREE.RGBAFormat); disc.minFilter = disc.magFilter = THREE.NearestFilter; disc.needsUpdate = true;
  const og = new THREE.BufferGeometry(); og.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3));
  const orbMat = new THREE.PointsMaterial({ size: 5, sizeAttenuation: false, map: disc, alphaTest: 0.5, depthWrite: false, fog: false, transparent: false });
  const orb = new THREE.Points(og, orbMat); orb.frustumCulled = false; orb.renderOrder = -9;
  g.add(stars, bright, orb);
  // Himmel wandert mit der Kamera (nie abgeschnitten, nie näherkommend)
  stars.onBeforeRender = (rr, sc, cam) => { g.position.copy(cam.position); g.updateMatrixWorld(true); };
  orb.onBeforeRender = bright.onBeforeRender = stars.onBeforeRender;
  g.userData = { stars, bright, orb, starMat, brightMat, orbMat };
  world.scene.add(g);
  return g;
}

function updateSky(world, t, starK, kl, cloud, sunCol) {
  const g = world._stars || (world._stars = makeSky(world)), d = g.userData;
  const sv = starK > 0.01;
  d.stars.visible = d.bright.visible = sv;
  if (sv) { d.starMat.color.setScalar(starK); d.brightMat.color.setRGB(0.87 * starK, 0.91 * starK, starK); }
  // langsame Himmelsdrehung über die Nacht
  d.stars.rotation.y = d.bright.rotation.y = -t * 0.045;
  // Sonne bzw. Mond als Scheibe an der Lichtrichtung (nur sichtbar, wenn die Kamera flach in den Himmel schaut)
  d.orb.visible = kl.fade > 0.3 && cloud < 0.5;
  if (d.orb.visible) {
    _orbPos.copy(world.sunDir).multiplyScalar(SKY_R * 0.97); d.orb.position.copy(_orbPos);
    if (kl.moon) { d.orbMat.size = 4; d.orbMat.color.setRGB(0.86, 0.9, 1.0); }
    else { d.orbMat.size = 7; d.orbMat.color.setRGB(Math.min(1, sunCol.r * 0.4 + 0.62), Math.min(1, sunCol.g * 0.55 + 0.42), Math.min(1, sunCol.b * 0.5 + 0.25)); }
  }
}
