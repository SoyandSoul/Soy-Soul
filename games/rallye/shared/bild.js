// Licht, Dunst, Schatten und alle Oberflächen. Ein gemeinsamer kleiner Schattierer ohne die großen three-Materialien, damit das Handy flüssig bleibt.
// Der Schatten der ganzen Karte wird einmal beim Laden gezeichnet, nur der des Autos in jedem Bild.
import * as THREE from '../lib/three.module.min.js';
const L = h => new THREE.Color(h); // Farben kommen als sRGB und werden linear gerechnet

/** Stimmungen: Farben und Sonnenstand. Weitere Wetter- und Tageszeiten kommen hier dazu */
export const STIMMUNG = {
  morgen: { sonne: [-.62, .47, .63], licht: ['#ffcf94', 3.1], himmel: ['#8fb7c9', 1.02], boden: ['#5a5f52', .62], fern: '#a9c3bf', warm: '#ffdcae', dicht: .0072, tal: 2.4, fall: .13, oben: '#4f9db0', mitte: '#bcd3c6', satt: 1.12 },
  halle: { sonne: [.55, .75, .5], licht: ['#ffe2b8', 2.3], himmel: ['#a7b9bd', .95], boden: ['#6b5a48', .75], fern: '#59666a', warm: '#ffe2b8', dicht: 0, tal: 0, fall: 1, oben: '#c9d6d2', mitte: '#e8ddc6', satt: 1.1 },
};

const POT = 256;
/** Kachelbares Rauschen: R weiche Flecken, G Körner, B Fasern */
function rauschbild() {
  const n = POT, d = new Uint8Array(n * n * 4), h = (x, y, s) => { let q = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177) | 0; q = Math.imul(q ^ q >>> 13, 1274126177); return ((q ^ q >>> 16) >>> 0) / 4294967296; };
  const w = (x, y, p, s) => { const u = x / n * p, v = y / n * p, a = Math.floor(u), b = Math.floor(v), f = t => t * t * (3 - 2 * t), i = f(u - a), j = f(v - b), g = (q, r) => h((q % p + p) % p, (r % p + p) % p, s); return (g(a, b) * (1 - i) + g(a + 1, b) * i) * (1 - j) + (g(a, b + 1) * (1 - i) + g(a + 1, b + 1) * i) * j; };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const k = (y * n + x) * 4; d[k] = 255 * (w(x, y, 4, 1) * .5 + w(x, y, 9, 2) * .3 + w(x, y, 23, 3) * .2);
    let m = 9, t = 0; const Z = 26, u = x / n * Z, v = y / n * Z; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const cx = Math.floor(u) + a, cy = Math.floor(v) + b, zx = (cx % Z + Z) % Z, zy = (cy % Z + Z) % Z, q = Math.hypot(cx + h(zx, zy, 7) - u, cy + h(zx, zy, 8) - v) / (.35 + .65 * h(zx, zy, 9)); if (q < m) { m = q; t = h(zx, zy, 10); } }
    d[k + 1] = m < .52 ? 90 + 165 * t : 40; d[k + 2] = 255 * (w(x, y, 60, 5) * .6 + w(x, y, 120, 6) * .4); d[k + 3] = 255;
  }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

const tiefe = (w, h) => { const t = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); t.compareFunction = THREE.LessEqualCompare; t.minFilter = t.magFilter = THREE.LinearFilter; const r = new THREE.WebGLRenderTarget(w, h, { depthTexture: t, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }); return r; };

export const U = { // für alle Oberflächen gemeinsam
  uSonne: { value: new THREE.Vector3(0, 1, 0) }, uLicht: { value: L('#fff') }, uHimmel: { value: L('#fff') }, uBodenL: { value: L('#fff') }, uFern: { value: L('#fff') }, uWarm: { value: L('#fff') }, uOben: { value: L('#fff') }, uMitte: { value: L('#fff') }, uDunst: { value: new THREE.Vector4() }, uSatt: { value: 1 },
  uSchatten: { value: null }, uSchattenM: { value: new THREE.Matrix4() }, uAutoS: { value: null }, uAutoM: { value: new THREE.Matrix4() }, uZeit: { value: 0 }, uAuto: { value: new THREE.Vector3() }, uRausch: { value: null }, uInnen: { value: 0 },
};
const GEMEIN = /* glsl */`
uniform vec3 uSonne, uLicht, uHimmel, uBodenL, uFern, uWarm, uOben, uMitte, uAuto; uniform vec4 uDunst; uniform float uZeit, uSatt;
vec3 dunstF(vec3 r){ float s = max(dot(r, uSonne) * .5 + .5, 0.); s *= s; s *= s; return mix(uFern, uWarm * 1.12, s); }
vec4 dunst(vec3 w){ vec3 d = w - cameraPosition; float l = length(d), tief = exp(-max(w.y - uDunst.w, 0.) * uDunst.z); return vec4(dunstF(d / max(l, .01)), 1. - exp(-l * uDunst.x * (1. + uDunst.y * tief * smoothstep(8., 90., l)))); }
vec3 licht(vec3 a, vec3 n, float s){ return a * (mix(uBodenL, uHimmel, n.y * .5 + .5) + uLicht * max(dot(n, uSonne), 0.) * s); }
`;
const SCHATTEN = /* glsl */`
uniform highp sampler2DShadow uSchatten; uniform mat4 uSchattenM;
float sonneAn(vec3 w){ vec3 p = (uSchattenM * vec4(w, 1.)).xyz; if (p.x < 0. || p.y < 0. || p.x > 1. || p.y > 1.) return 1.; return textureLod(uSchatten, p, 0.); }
float sonneWeich(vec3 w){ vec3 p = (uSchattenM * vec4(w, 1.)).xyz; if (p.x < 0. || p.y < 0. || p.x > 1. || p.y > 1.) return 1.; const float e = .00026; return (textureLod(uSchatten, p + vec3(-e, -e * .4, 0.), 0.) + textureLod(uSchatten, p + vec3(e * .4, -e, 0.), 0.) + textureLod(uSchatten, p + vec3(e, e * .4, 0.), 0.) + textureLod(uSchatten, p + vec3(-e * .4, e, 0.), 0.)) * .25; }
`;
const FERTIG = /* glsl */`
vec3 fertig(vec3 c){ c = c / (1. + c * .28) * 1.12; c = pow(max(c, 0.), vec3(.4545)); float g = dot(c, vec3(.3, .59, .11)); c = mix(vec3(g), c, uSatt); return mix(c, c * c * (3. - 2. * c), .28); }
`;
const mat = (vs, fs, o = {}, u = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...U, ...u }, vertexShader: GEMEIN + (o.schattenV ? SCHATTEN : '') + vs, fragmentShader: 'out vec4 aus;\n' + GEMEIN + (o.schattenF ? SCHATTEN : '') + FERTIG + fs, side: o.side ?? THREE.FrontSide, transparent: !!o.transparent, depthWrite: o.depthWrite ?? !o.transparent, blending: o.blending ?? THREE.NormalBlending, defines: o.defines || {}, polygonOffset: !!o.offset, polygonOffsetFactor: o.offset || 0, polygonOffsetUnits: o.offset || 0 });

/** Boden mit Straße: Kanten, Spuren und Steinchen entstehen je Bildpunkt aus dem Abstand zur Fahrlinie */
export const bodenMat = () => mat(/* glsl */`
in vec4 aD; in vec2 aB; out vec3 vW, vN; out vec4 vD; out vec2 vB;
void main(){ vW = position; vN = normal; vD = aD; vB = aB; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`, /* glsl */`
uniform sampler2D uRausch; uniform highp sampler2DShadow uAutoS; uniform mat4 uAutoM; in vec3 vW, vN; in vec4 vD; in vec2 vB;
void main(){
  vec2 q = vW.xz; float fl = texture(uRausch, q * .021).r, f2 = texture(uRausch, q * .113 + .37).r, korn = texture(uRausch, q * .29).g, fein = texture(uRausch, q * .61).b;
  float a = vD.y > 3. ? vD.y : abs(vD.x), b = vD.z, rand = a - b + (f2 - .5) * 1.5 + (korn - .4) * .3, asph = smoothstep(.35, .65, vB.x), mat_ = smoothstep(.3, .7, vB.y); rand = mix(rand, a - b + .25 + (korn - .5) * .16, asph);
  float weg = 1. - smoothstep(-.07, .07, rand), saum = (1. - smoothstep(.2, 1.5, rand + (fein - .5))) * (1. - weg);
  vec3 wald = mix(vec3(.085, .135, .040), vec3(.215, .245, .055), smoothstep(.42, .60, fl)); wald = mix(wald, vec3(.20, .115, .055), smoothstep(.53, .60, f2) * .75 * (1. - smoothstep(2., 9., a - b) * .35)); wald *= .82 + .36 * fein;
  float hang = 1. - smoothstep(.80, .93, vN.y); wald = mix(wald, vec3(.20, .17, .15) * (.8 + .4 * f2), hang);
  float spur = exp(-pow((a - .84) / .36, 2.)), mitte = exp(-pow(a / .32, 2.));
  vec3 kies = mix(vec3(.47, .335, .235), vec3(.60, .445, .32), f2 * .7 + spur * .4); kies *= 1. + (step(.62, korn) * .20 - step(korn, .3) * .02) * (1. - spur * .75); kies = mix(kies, vec3(.40, .28, .19), mitte * .5 + smoothstep(b - 1.4, b - .1, a) * .55);
  vec3 matsch = mix(vec3(.17, .105, .066), vec3(.27, .175, .11), f2) * (1. - .35 * spur); vec3 teer = vec3(.115, .118, .135) * (.86 + .28 * fein + .12 * step(.8, korn)); teer = mix(teer, vec3(.62, .60, .55), smoothstep(.05, .02, abs(a - b + .42)) * smoothstep(.25, .5, f2 + fein * .3));
  vec3 bahn = mix(mix(kies, matsch, mat_), teer, asph), c = mix(wald, mix(vec3(.42, .30, .20), vec3(.25, .16, .1), mat_) * (.8 + .4 * step(.5, korn)), saum * (.75 - .35 * asph)); c = mix(c, bahn, weg);
  vec3 n0 = normalize(vN), p = (uAutoM * vec4(vW, 1.)).xyz; float s = sonneWeich(vW + n0 * .32 + uSonne * .45); if (p.x > 0. && p.y > 0. && p.x < 1. && p.y < 1. && p.z < 1.) s = min(s, textureLod(uAutoS, vec3(p.xy, p.z - .004), 0.));
  float nah = length((vW - uAuto) * vec3(1., .6, 1.)); float ao = 1. - .5 * (1. - smoothstep(.6, 2.1, nah));
  vec3 n = n0, f = licht(c, n, s) * ao; vec3 v = normalize(cameraPosition - vW);
  float nass = weg * mat_ * smoothstep(.565, .60, texture(uRausch, q * .052 + .11).r + spur * .045); if (nass > .01) { vec3 r = reflect(-v, normalize(vec3((fein - .5) * .03, 1., (f2 - .5) * .03))); float fr = .10 + .75 * pow(1. - max(v.y, 0.), 3.); f = mix(f, mix(vec3(.05, .045, .04), mix(uMitte, uOben, r.y) * 1.05, fr) + uLicht * s * pow(max(dot(r, uSonne), 0.), 90.) * 1.6, nass); }
  vec4 d = dunst(vW); aus = vec4(fertig(mix(f, d.rgb, d.a)), 1.);
}`, { schattenF: true }, { uAutoS: U.uAutoS, uAutoM: U.uAutoM, uRausch: U.uRausch });

/** Pflanzen in großer Zahl. Licht und Schatten je Ecke, der Bildpunkt bekommt nur noch fertige Farbe */
export const pflanzenMat = ({ nah = false, gras = false, wiegen = 1, glanz = .35 } = {}) => mat(/* glsl */`
in vec3 aF; in vec2 aW; in vec4 iP, iQ; out vec3 vC; ${nah ? 'out float vZ;' : ''}
void main(){
  float c = cos(iQ.x), s = sin(iQ.x); vec3 p = position * iP.w; p = vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c); vec3 n = vec3(normal.x * c + normal.z * s, normal.y, -normal.x * s + normal.z * c), w = p + iP.xyz;
  float wind = sin(uZeit * 1.3 + iP.x * .11 + iP.z * .17) + .5 * sin(uZeit * 3.1 + iQ.z * 20. + p.y * .6); w.xz += vec2(.8, .5) * wind * aW.x * ${wiegen.toFixed(2)};
  ${gras ? 'vec2 zu = w.xz - uAuto.xz; float dz = length(zu); float k = (1. - smoothstep(.7, 2.0, dz)) * aW.x * 6.; w.xz += zu / max(dz, .2) * min(k, 1.) * .5; w.y -= min(k, 1.) * p.y * .75;' : ''}
  float an = sonneAn(${gras ? 'iP.xyz + vec3(0., .5, 0.) + uSonne * .5' : 'w + n * .35 + uSonne * 1.6'}); vec3 f = aF * mix(vec3(.80, .90, 1.02), vec3(1.22, 1.08, .78), iQ.y);
  vec3 l = licht(f, ${gras ? 'normalize(n + vec3(0., 1.6, 0.))' : 'n'}, an) * aW.y; vec3 v = normalize(w - cameraPosition); l += f * uLicht * an * pow(max(dot(v, uSonne), 0.), 3.) * ${glanz.toFixed(2)};
  vec4 d = dunst(w); vC = mix(l, d.rgb, d.a); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
  ${nah ? 'vec2 zA = uAuto.xz - cameraPosition.xz, zB = iP.xz - cameraPosition.xz; float L2 = max(dot(zA, zA), 1.), t = clamp(dot(zB, zA) / L2, 0., .92), q = length(zB - zA * t); vZ = 1. - smoothstep(1.7, 3.4, q); vZ = max(vZ, 1. - smoothstep(2.5, 4.5, length(zB))); vZ *= step(4., L2) ;' : ''}
}`, /* glsl */`in vec3 vC; ${nah ? 'in float vZ;' : ''} void main(){ ${nah ? 'if (vZ > .02 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) < vZ * .86) discard;' : ''} aus = vec4(fertig(vC), 1.); }`, { schattenV: true, side: gras ? THREE.DoubleSide : THREE.FrontSide });
export const pflanzenTiefe = () => mat(/* glsl */`in vec4 iP, iQ; void main(){ float c = cos(iQ.x), s = sin(iQ.x); vec3 p = position * iP.w; gl_Position = projectionMatrix * viewMatrix * vec4(vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c) + iP.xyz, 1.); }`, 'void main(){ aus = vec4(1.); }', { side: THREE.DoubleSide });
export const tiefeMat = () => mat('void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', 'void main(){ aus = vec4(1.); }', { side: THREE.DoubleSide });

/** Feste Bauten und Zubehör mit Eckenfarben. aW.x > 0: flattert (Fahnen, Absperrband), aW.y Eigenleuchten */
export const dingMat = (o = {}) => mat(/* glsl */`
in vec3 aF; in vec2 aW; out vec3 vC, vW, vN; out float vE; void main(){ vec4 w = modelMatrix * vec4(position, 1.); w.xyz += vec3(.35, .12, .35) * aW.x * sin(uZeit * 5. + w.x * 1.3 + w.y * 2.1 + w.z * 1.7); vW = w.xyz; vN = mat3(modelMatrix) * normal; vC = aF; vE = aW.y; gl_Position = projectionMatrix * viewMatrix * w; }`, /* glsl */`
in vec3 vC, vW, vN; in float vE; void main(){ vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; float s = sonneAn(vW + n * .25 + uSonne * .35); vec3 f = licht(vC, n, s) + vC * vE; vec4 d = dunst(vW); aus = vec4(fertig(mix(f, d.rgb, d.a)), 1.); }`, { schattenF: true, side: THREE.DoubleSide, ...o });

export const himmelMat = () => mat(/* glsl */`out vec3 vR; void main(){ vR = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }`, /* glsl */`
uniform sampler2D uRausch; in vec3 vR; void main(){ vec3 r = normalize(vR); float h = max(r.y, 0.); vec3 c = mix(dunstF(r), uMitte, smoothstep(.0, .22, h)); c = mix(c, uOben, smoothstep(.12, .75, h)); vec2 q = r.xz / (r.y + .22); float w = texture(uRausch, q * vec2(.09, .16) + uZeit * .0006).r + texture(uRausch, q * vec2(.23, .41)).r * .35; c = mix(c, uWarm * 1.15, smoothstep(.70, .84, w) * smoothstep(.04, .3, h) * .62);
float s = max(dot(r, uSonne), 0.); c += uWarm * (pow(s, 420.) * 6. + pow(s, 26.) * .55 + pow(s, 5.) * .16); aus = vec4(fertig(c), 1.); }`, { side: THREE.BackSide, depthWrite: false });
/** Ferne Hügelketten: nur Umriss und Dunst */
export const fernMat = tief => mat('in float aH; out vec3 vW; out float vH; void main(){ vW = position; vH = aH; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', `in vec3 vW; in float vH; void main(){ vec3 c = dunstF(normalize(vW - cameraPosition)); aus = vec4(fertig(mix(c, vec3(.05, .13, .13), ${tief.toFixed(2)} * smoothstep(0., 1., vH))), 1.); }`, { side: THREE.DoubleSide });
export const wasserMat = () => mat('in float aT; out vec3 vW; out float vT; void main(){ vW = position; vT = aT; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', /* glsl */`
uniform sampler2D uRausch; in vec3 vW; in float vT; void main(){ vec3 v = normalize(cameraPosition - vW); vec2 q = vW.xz; float a = texture(uRausch, q * .04 + uZeit * vec2(.006, .003)).r, b = texture(uRausch, q * .11 - uZeit * vec2(.008, -.005)).r; vec3 n = normalize(vec3((a - .5) * .16, 1., (b - .5) * .16)), r = reflect(-v, n); r.y = abs(r.y);
vec3 h = mix(mix(dunstF(r), uMitte, smoothstep(0., .22, r.y)), uOben, smoothstep(.12, .75, r.y)); float fr = .16 + .8 * pow(1. - max(dot(v, n), 0.), 4.); vec3 c = mix(mix(vec3(.10, .16, .12), vec3(.018, .06, .07), smoothstep(0., 7., vT)), h * .95, fr); c = mix(c, vec3(.05, .09, .08), .55 * smoothstep(.0, -1., vT)); c += uLicht * pow(max(dot(r, uSonne), 0.), 180.) * step(.54, a * .5 + b * .5) * 2.6 * sonneAn(vW + vec3(0., 1., 0.)); vec4 d = dunst(vW); aus = vec4(fertig(mix(c, d.rgb, d.a)), smoothstep(-.4, .7, vT)); }`, { transparent: true, schattenF: true }, { uRausch: U.uRausch });
/** Sonnenstrahl: Band entlang der Lichtrichtung, zum Betrachter gedreht. Leuchtet nur, wo die Sonne wirklich durchkommt */
export const strahlMat = () => mat(/* glsl */`in vec4 iP; in vec2 iQ; out vec2 vU; out float vA; void main(){ vec3 b = iP.xyz, m = b + uSonne * iQ.x * .5; vec3 v = normalize(cameraPosition - m), q = normalize(cross(uSonne, v)); vec3 w = b + uSonne * (position.y * iQ.x) + q * (position.x * iP.w); float an = sonneAn(b + vec3(0., 1.4, 0.)) * .5 + sonneAn(b + uSonne * 5.) * .5; float l = length(cameraPosition - m); vA = an * an * smoothstep(5., 20., l) * (1. - smoothstep(70., 150., l)) * (.75 + .25 * sin(uZeit * .35 + iQ.y * 40.)) * (.35 + .65 * (max(dot(-v, uSonne), 0.) + .25)); vU = position.xy; if (vA < .01) w = vec3(0., -99., 0.); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`, /* glsl */`
in vec2 vU; in float vA; void main(){ float q = 1. - abs(vU.x) * 2.; q = q * q * (3. - 2. * q); float a = q * smoothstep(0., .12, vU.y) * smoothstep(1., .45, vU.y) * vA; aus = vec4(uWarm * a * .30, 1.); }`, { transparent: true, blending: THREE.AdditiveBlending, schattenV: true, side: THREE.DoubleSide });
/** Nebelbank: weiche, langsam ziehende Schwaden in Senken und über dem See */
export const schwadenMat = () => mat(/* glsl */`in vec4 iP; in vec2 iQ; out vec2 vU; out float vA, vS; out vec3 vR; void main(){ vec3 c = iP.xyz; c.xz += vec2(sin(uZeit * .05 + iQ.y * 9.), cos(uZeit * .04 + iQ.y * 7.)) * 5.; vec3 v = cameraPosition - c; float l = length(v); vec3 q = normalize(vec3(v.z, 0., -v.x)); vec3 w = c + q * position.x * iP.w + vec3(0., position.y * iQ.x, 0.); vU = position.xy; vS = iQ.y; vR = -v / l; vA = smoothstep(14., 34., l) * (1. - smoothstep(110., 210., l)); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`, /* glsl */`
uniform sampler2D uRausch; in vec2 vU; in float vA, vS; in vec3 vR; void main(){ vec2 p = vU * 2.; float r = max(1. - dot(p, p), 0.); float n = texture(uRausch, vU * vec2(.5, .22) + vS + uZeit * .004).r; aus = vec4(fertig(dunstF(vR) * 1.06), r * smoothstep(.25, .75, n) * vA * .62); }`, { transparent: true, side: THREE.DoubleSide }, { uRausch: U.uRausch });

/** Auto. aM = (Art, u, v). Lackmuster, Fugen, Schmutz und Scheiben rechnet der Bildpunkt aus der unverbeulten Lage aO, deshalb bleiben alle Kanten scharf */
export const autoMat = (o = {}) => mat(/* glsl */`
in vec3 aO, aM; out vec3 vW, vO; flat out float vArt; out vec2 vU; out float vAn; out vec3 vK; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vK = vW - cameraPosition; vAn = sonneAn(vW + uSonne * .9); vO = aO; vArt = aM.x; vU = aM.yz; gl_Position = projectionMatrix * viewMatrix * w; }`, /* glsl */`
uniform sampler2D uRausch, uNummer; uniform vec3 uLack1, uLack2, uLack3, uDreckF, uFelge; uniform float uMuster, uDreck, uNass, uBrems, uFern2, uRiss, uGeist, uSchattenA; in vec3 vW, vO; flat in float vArt; in vec2 vU; in float vAn; in vec3 vK;
void main(){
  vec3 n = normalize(cross(dFdx(vK), dFdy(vK))), v = normalize(-vK); if (dot(n, v) < 0.) n = -n; int art = int(vArt + .5); float ax = abs(vO.x);
  ${o.geist ? 'float k = pow(1. - max(dot(n, v), 0.), 1.6); float l = length(cameraPosition - vW); aus = vec4(mix(vec3(.45, .85, .95), vec3(1.), k), uGeist * (.16 + .55 * k) * smoothstep(1.5, 5., l)); return; }' : `
  vec3 c = uLack1; float glanz = .5, leucht = 0., glas = 0.; float seite = step(.42, abs(n.x));
  if (art == 0 || art == 8 || art == 9) { // Lack mit Muster
    if (uMuster < .5) { } else if (uMuster < 1.5) { float d = vO.z * .55 + vO.y * 1.25; c = d < .34 ? uLack2 : d < .52 ? uLack3 : c; if (vO.y > .80 && ax < .24) c = uLack2; if (vO.y > .80 && ax > .24 && ax < .33) c = uLack3; }
    else if (uMuster < 2.5) { c = vO.y < .56 ? uLack2 : vO.y < .62 ? uLack3 : c; } else if (uMuster < 3.5) { float d = vO.z + vO.y * .5; c = d > 1.15 ? uLack2 : d > .98 ? uLack3 : d < -1.25 ? uLack2 : c; } else { float d = fract((vO.z + vO.y * .8) * .9); c = vO.y > .5 && d < .33 && vO.z < .7 ? uLack2 : d < .42 && vO.y > .5 && vO.z < .7 ? uLack3 : c; }
    if (art == 0) { float f = 0.; if (ax > .7 && vO.y > .33) { f = max(step(abs(vO.z - .64), .007), step(abs(vO.z + .46), .007)) * step(vO.y, .93); if (abs(vO.y - .70) < .018 && abs(vO.z + .33) < .07) f = .8; } if (vO.y > .7 && abs(ax - .70) < .007 && vO.z > .76) f = 1.; c *= 1. - f * .75;
      vec2 q = vec2((vO.z - .09) / .46, (vO.y - .60) / .46) + .5; if (ax > .6 && vO.x < 0.) q.x = 1. - q.x; q.x = 1. - q.x; if (ax > .6 && q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) { vec4 t = texture(uNummer, q); c = mix(c, t.rgb * t.rgb, t.a); } }
  }
  if (art == 8) { float g = step(.10, vU.y) * step(vU.y, .90), a = step(.075 + .02 * vU.y, vU.x) * step(vU.x, .50), b = step(.535, vU.x) * step(vU.x, .80 - .05 * vU.y); glas = g * (a + b); } if (art == 9) glas = step(.055, vU.x) * step(vU.x, .945) * step(.06, vU.y) * step(vU.y, .93); if (art == 1) glas = 1.;
  if (art == 2) { c = vec3(.028, .03, .035); glanz = .15; } else if (art == 3) { c = vec3(.95, .93, .85); glanz = .9; leucht = uFern2 * 1.7 + .12; } else if (art == 4) { c = vec3(.62, .02, .015); glanz = .7; leucht = .16 + uBrems * 2.6; } else if (art == 5) { c = vec3(.46, .47, .5); glanz = .8; } else if (art == 6) { c = vec3(.012, .013, .016); glanz = 0.; } else if (art == 7) { c = vec3(.8, .25, .02); } else if (art == 12) { c = uFelge; glanz = .5; } else if (art == 13) { c = vec3(.022, .021, .021) * (1. + .8 * step(.5, fract(vU.x * 26. + step(.5, vU.y) * .5)) * step(.12, vU.y) * step(vU.y, .88)); glanz = .04; } else if (art == 14) { c = vec3(.55, .035, .03); glanz = .1; }
  if (art == 10) { c = ax < .47 && vO.y > .57 && vO.y < .715 ? vec3(.02) + .035 * step(.5, fract(vO.y * 28.)) : uLack1; if (uMuster > .5 && vO.y < .56) c = uLack2; } if (art == 11) { float r = step(.50, ax) * step(ax, .76) * step(.665, vO.y) * step(vO.y, .80); c = ax < .74 && vO.y > .64 && vO.y < .825 ? vec3(.02) : uLack1; if (r > .5) { c = ax > .69 ? vec3(.8, .3, .02) : vec3(.62, .02, .015); leucht = ax > .69 ? .1 : .2 + uBrems * 2.6; } if (ax < .2 && abs(vO.y - .73) < .045) c = vec3(.75, .73, .66); }
  // Schmutz: kriecht von unten und hinter den Rädern hoch
  float rn = texture(uRausch, vec2(vO.z, vO.y + vO.x * .7) * .55).r, k2 = texture(uRausch, vec2(vO.z + vO.x, vO.y) * 1.9).g; float hoch = (1.05 - vO.y) * .85 + .32 * exp(-pow((vO.z + .55) / .5, 2.)) * step(vO.y, .8) + .25 * exp(-pow((vO.z - .65) / .42, 2.)) * step(vO.y, .75); float dr = smoothstep(.50, .62, uDreck * (hoch + .62) + (rn - .5) * .75 * step(.01, uDreck) - .12) * .93; dr = max(dr, step(.72, k2) * step(1. - uDreck * .8, hoch * .9 + rn * .3)); if (art == 6 || art == 3 && uDreck < .8) dr *= .3; if (glas > .5) dr *= .55;
  float an = uSchattenA * vAn; vec3 r = reflect(-v, n); vec3 hi = mix(mix(uBodenL * .35, dunstF(r), smoothstep(-.12, .05, r.y)), uOben, smoothstep(.1, .8, r.y)); float fr = pow(1. - max(dot(n, v), 0.), 3.);
  if (glas > .5) { c = vec3(.012, .022, .028); glanz = 1.; if (uRiss > 0. && art == 9 && vO.z > -.2) { vec2 p = vU - vec2(.33, .4); float w = atan(p.y, p.x), l = length(p); float ri = step(abs(fract(w * 1.75 + rn * .5) - .5), .02 / (l * 6. + .3)) + step(abs(fract(l * 7. + rn) - .5), .035) * step(l, .28); c = mix(c, vec3(.55, .6, .62), clamp(ri, 0., 1.) * step(l, uRiss * .8)); } }
  c = mix(c, uDreckF * (.75 + .5 * rn), dr); glanz *= 1. - dr; glanz += uNass * .4; vec3 f = licht(c * .84, n, an) + c * leucht * (1. - dr * .7) + hi * glanz * (.05 + .55 * fr) + uLicht * an * glanz * pow(max(dot(r, uSonne), 0.), 40.) * .9; f = max(f, vec3(0.)); vec4 d = dunst(vW); aus = vec4(fertig(mix(f, d.rgb, d.a)), 1.); }`}
`, { transparent: !!o.geist, depthWrite: true, side: o.side, schattenV: true }, { uRausch: U.uRausch, uNummer: { value: null }, uLack1: { value: L('#f2ead8') }, uLack2: { value: L('#c8452b') }, uLack3: { value: L('#eaa23a') }, uDreckF: { value: L('#6d4c33') }, uFelge: { value: L('#e8e2d2') }, uMuster: { value: 1 }, uDreck: { value: 0 }, uNass: { value: 0 }, uBrems: { value: 0 }, uFern2: { value: 0 }, uRiss: { value: 0 }, uGeist: { value: .8 }, uSchattenA: { value: 1 } });

/** Staub: weiche Ballen, in der Sonne warm, dicht vor der Kamera durchsichtig */
export const staubMat = () => mat(/* glsl */`in vec4 iP; in vec4 iQ; out vec2 vU; out vec4 vC; void main(){ vec4 m = viewMatrix * vec4(iP.xyz, 1.); float c = cos(iQ.z), s = sin(iQ.z); vec2 p = vec2(position.x * c - position.y * s, position.x * s + position.y * c); m.xy += p * iP.w; vU = position.xy * 2.; vec3 w = iP.xyz; float an = sonneAn(w + vec3(0., .6, 0.)); vec3 r = normalize(w - cameraPosition); vec3 f = mix(vec3(.66, .53, .41), vec3(.30, .23, .17), iQ.w); vec3 l = f * (mix(uHimmel, vec3(dot(uHimmel, vec3(.33))), .6) * .9 + uLicht * an * (.50 + .7 * pow(max(dot(r, uSonne), 0.), 2.))); vec4 d = dunst(w); vC = vec4(mix(l, d.rgb, d.a), iQ.x * smoothstep(.9, 4.2, -m.z) * mix(.42, 1., smoothstep(-1.2, 1.5, -m.z + (viewMatrix * vec4(uAuto, 1.)).z))); gl_Position = projectionMatrix * m; }`, /* glsl */`
uniform sampler2D uRausch; in vec2 vU; in vec4 vC; void main(){ float r = 1. - dot(vU, vU); if (r < 0.) discard; aus = vec4(fertig(vC.rgb * (.88 + .24 * (vU.y * .5 + .5))), vC.a * r * (.5 + .5 * r) * 1.35); }`, { transparent: true, schattenV: true });
/** Kiesel, Erdklumpen, Blech und Funken: kleine drehende Splitter */
export const splitterMat = () => mat(/* glsl */`in vec4 iP; in vec4 iQ; out vec3 vC; void main(){ float c = cos(iQ.w), s = sin(iQ.w); vec3 p = position * iP.w; p = vec3(p.x * c - p.y * s, p.x * s + p.y * c, p.z); p = vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c); vec3 n = normal; n = vec3(n.x * c - n.y * s, n.x * s + n.y * c, n.z); vec3 w = p + iP.xyz; vec3 l = licht(iQ.rgb, n, sonneAn(w)) + max(iQ.rgb - 1., 0.); vec4 d = dunst(w); vC = mix(l, d.rgb, d.a); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`, 'in vec3 vC; void main(){ aus = vec4(fertig(vC), 1.); }', { schattenV: true });
export const spurMat = () => mat('in vec2 aA; out vec3 vW; out vec2 vA; void main(){ vW = position; vA = aA; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', 'in vec3 vW; in vec2 vA; void main(){ float r = 1. - abs(vA.y); aus = vec4(vec3(.055, .038, .03), vA.x * smoothstep(0., .5, r) * (1. - smoothstep(40., 80., length(vW - cameraPosition)))); }', { transparent: true, offset: -4, side: THREE.DoubleSide });

export class Bild {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false, stencil: false }); r.autoClear = true; r.info.autoReset = true; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setClearColor(0x000000, 1); r.sortObjects = true;
    U.uRausch.value = rauschbild(); this.autoZiel = tiefe(512, 512); U.uAutoS.value = this.autoZiel.depthTexture; r.setRenderTarget(this.autoZiel); r.clear(); r.setRenderTarget(null); this.autoCam = new THREE.OrthographicCamera(-3.4, 3.4, 3.4, -3.4, 1, 40); this.tm = tiefeMat(); this.vor = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
  }
  stimmung(id) { const s = STIMMUNG[id], f = (u, [h, k]) => u.value.copy(L(h)).multiplyScalar(k); U.uSonne.value.set(...s.sonne).normalize(); f(U.uLicht, s.licht); f(U.uHimmel, s.himmel); f(U.uBodenL, s.boden); U.uFern.value.copy(L(s.fern)); U.uWarm.value.copy(L(s.warm)); U.uOben.value.copy(L(s.oben)); U.uMitte.value.copy(L(s.mitte)); if (id === 'halle') U.uSchattenM.value.set(0, 0, 0, 9, 0, 0, 0, 9, 0, 0, 0, 9, 0, 0, 0, 1); else if (this.karteM) U.uSchattenM.value.copy(this.karteM); this.st = s; U.uSatt.value = s.satt; U.uDunst.value.set(s.dicht, s.tal, s.fall, this.talHoehe || 0); }
  /** Schatten der ganzen Karte. szene: alles, was Schatten wirft */
  backeSchatten(szene, W, H, y0, y1, groesse) {
    const s = U.uSonne.value, m = new THREE.Vector3(W / 2, (y0 + y1) / 2, H / 2), cam = new THREE.OrthographicCamera(), P = new THREE.Vector3(); cam.position.copy(m).addScaledVector(s, 900); cam.lookAt(m); cam.updateMatrixWorld(true); const inv = cam.matrixWorld.clone().invert(); let a = 1e9, b = -1e9, c = 1e9, d = -1e9, n = 1e9, f = -1e9;
    for (const x of [0, W]) for (const y of [y0, y1]) for (const z of [0, H]) { P.set(x, y, z).applyMatrix4(inv); a = Math.min(a, P.x); b = Math.max(b, P.x); c = Math.min(c, P.y); d = Math.max(d, P.y); n = Math.min(n, -P.z); f = Math.max(f, -P.z); }
    Object.assign(cam, { left: a, right: b, bottom: c, top: d, near: n - 5, far: f + 5 }); cam.updateProjectionMatrix(); this.schattenZiel?.dispose(); const G = Math.min(groesse, this.r.capabilities.maxTextureSize), z = this.schattenZiel = tiefe(G, G); const R = this.r; R.setRenderTarget(z); R.clear(); R.render(szene, cam); R.setRenderTarget(null); U.uSchatten.value = z.depthTexture; this.karteM = new THREE.Matrix4().multiplyMatrices(this.vor, cam.projectionMatrix).multiply(cam.matrixWorldInverse); U.uSchattenM.value.copy(this.karteM);
  }
  autoSchatten(szene, p) { const c = this.autoCam, R = this.r; c.position.copy(p).addScaledVector(U.uSonne.value, 18); c.lookAt(p); c.updateMatrixWorld(true); szene.overrideMaterial = this.tm; R.setRenderTarget(this.autoZiel); R.clear(); R.render(szene, c); R.setRenderTarget(null); szene.overrideMaterial = null; U.uAutoM.value.multiplyMatrices(this.vor, c.projectionMatrix).multiply(c.matrixWorldInverse); }
}
export { THREE };
