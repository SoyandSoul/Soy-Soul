// Rund um den Motorklang-Editor: WAV schreiben, Aufnahmen lesen und absuchen, „Mit Gemini bauen“ für Klänge.
import { geminiDialog } from './gemini.js';
import { rendere, MotorSynth, gleichLaut } from './motorsynth.js';
import { BAUARTEN, FELDER, BAENDER, normTon, fuerSynth } from './motorton.js';
import { spektrum, drehzahl } from './motorabgleich.js';
import { Probefahrt } from './motorfahrt.js';
import { TOENE } from './motortoene.js';
import { VERSION } from './version.js';

// ---------- WAV ----------
export function wav(kanaele, sr) { const n = kanaele[0].length, k = kanaele.length, b = new DataView(new ArrayBuffer(44 + n * k * 2)), s = (p, t) => { for (let i = 0; i < t.length; i++) b.setUint8(p + i, t.charCodeAt(i)); }; s(0, 'RIFF'); b.setUint32(4, 36 + n * k * 2, true); s(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, k, true); b.setUint32(24, sr, true); b.setUint32(28, sr * k * 2, true); b.setUint16(32, k * 2, true); b.setUint16(34, 16, true); s(36, 'data'); b.setUint32(40, n * k * 2, true); for (let i = 0, p = 44; i < n; i++) for (let q = 0; q < k; q++, p += 2) b.setInt16(p, Math.max(-1, Math.min(1, kanaele[q][i])) * 32767, true); return new Blob([b.buffer], { type: 'audio/wav' }); }
const alsUrl = blob => new Promise((ja, nein) => { const r = new FileReader(); r.onload = () => ja(r.result); r.onerror = nein; r.readAsDataURL(blob); }), pause = () => new Promise(r => setTimeout(r));
/** Ton samt gleicher Lautheit */
export const mitPegel = (ton, m) => { const t = normTon(ton); t.norm = gleichLaut(fuerSynth(t, m)); return t; };
/** Ganze Probefahrt rechnen, in Häppchen, damit die Seite nicht hängt. → [links, rechts] */
export async function fahrtRechnen(t, m, sr = 44100, melde) { const F = new Probefahrt(m), S = new MotorSynth(sr, t, 7), n = Math.round(F.dauer * sr), l = new Float32Array(n), r = new Float32Array(n), st = Math.round(sr / 120); for (let i = 0; i < n; i += st) { const z = F.schritt(st / sr); S.steuer(z.u, z.gas, z.druck, z.lader, z.zu, z.tempo); if (z.blase) S.abblasen(z.blase); S.rechne(l, r, i, Math.min(st, n - i)); if (i % (st * 120) === 0) { melde?.(i / n); await pause(); } } return [l, r]; }
/** Kurze Hörprobe für Gemini: Leerlauf, Gasstoß, Volllast hoch, vom Gas, halbe Last. 12 s, einkanalig */
export function hoerprobe(ton, m, sr = 24000) { const t = fuerSynth(mitPegel(ton, m), m), T = m.turbo || 0, U = m.umax, L = m.leer, mix = (a, b, x) => a + (b - a) * Math.min(1, Math.max(0, x)); let war = 0; const lage = s => s < 1.8 ? [L, 0, 0, 0] : s < 2.2 ? [mix(L, U * .62, (s - 1.8) / .4), .9, T * .2, .4] : s < 3.2 ? [mix(U * .62, L, (s - 2.2) / 1), 0, 0, .2] : s < 8 ? [mix(U * .34, U, (s - 3.2) / 4.6), 1, T * mix(.2, 1, (s - 3.2) / 1.6), mix(.4, 1, (s - 3.2) / 1.6)] : s < 9.6 ? [mix(U, U * .5, (s - 8) / 1.6), 0, 0, .3] : [U * .62, .55, T * .35, .6]; return rendere(t, sr, 12, lage, { samen: 5, blase: s => { if (T && s > 8.02 && !war) { war = 1; return 1; } return 0; } }).l; }

// ---------- Aufnahmen ----------
const SR = 32000;
/** Ton oder Video lesen, einkanalig bei 32 kHz, höchstens zwei Minuten */
export async function liesAufnahme(datei) { const A = globalThis.OfflineAudioContext, roh = await new A(1, 8, 44100).decodeAudioData(await datei.arrayBuffer()), n = Math.min(roh.duration, 120); if (n < .4) throw new Error('kurz'); const o = new A(1, Math.ceil(n * SR), SR), q = o.createBufferSource(); q.buffer = roh; q.connect(o.destination); q.start(); return (await o.startRendering()).getChannelData(0).slice(); }
/** Ruhige, laute Stellen suchen, an denen die Drehzahl steht. → [{ von, bis, u, wahl }] in Sekunden */
export function stellen(x, zyl, m, zahl = 4) {
  const H = 3200, F = 8192, n = Math.floor((x.length - F) / H), B = []; let laut = 0; for (let i = 0; i < n; i++) { const s = x.subarray(i * H, i * H + F), P = spektrum(s); let e = 0; for (const v of s) e += v * v; e = 10 * Math.log10(e / F + 1e-9); laut = Math.max(laut || -99, e); const v = new Float32Array(160); let q = 0; for (let k = 0; k < 160; k++) { const f = 60 * Math.pow(2, k / 27), a = f / (SR / F) | 0; v[k] = Math.log10(Math.max(P[a], P[a + 1] || 0) + 1e-6); q += v[k]; } q /= 160; let w = 0; for (let k = 0; k < 160; k++) { v[k] -= q; w += v[k] * v[k]; } w = Math.sqrt(w) || 1; for (let k = 0; k < 160; k++) v[k] /= w; B.push({ e, v }); }
  const G = []; for (let i = 0; i + 3 < n; i++) { let g = 0; for (let j = 0; j < 3; j++) for (let k = 0; k < 160; k++) g += B[i + j].v[k] * B[i + j + 1].v[k] / 3; const e = (B[i].e + B[i + 1].e + B[i + 2].e + B[i + 3].e) / 4; if (e > laut - 16) G.push({ i, g: g + (e - laut) * .012 }); } G.sort((a, b) => b.g - a.g);
  const aus = []; for (const q of G) { if (aus.length >= zahl) break; if (aus.some(a => Math.abs(a.i - q.i) < 6)) continue; const von = q.i * H, bis = Math.min(x.length, von + H * 3 + F), w = drehzahl(x.subarray(von, bis), SR, zyl, m.leer * .9, m.umax * 1.05); if (!w.length || w[0].guete < 1.2) continue; if (aus.some(a => Math.abs(a.u / w[0].u - 1) < .05) && G.length > 12) continue; aus.push({ i: q.i, von: von / SR, bis: bis / SR, u: w[0].u, wahl: w.map(k => k.u) }); } return aus.sort((a, b) => a.von - b.von);
}
export const ausschnitt = (x, s) => x.slice(Math.round(s.von * SR), Math.round(s.bis * SR)), ABTAST = SR;

// ---------- Gemini ----------
let text; const anleitung = async () => { text ||= await (await fetch(new URL('../gemini/motor.txt', import.meta.url) + '?v=' + VERSION)).text(); const zeile = f => `- ${f.k}: ${f.n}, ${f.a} bis ${f.b}${f.e ? ' ' + f.e : ''}${f.l ? `, ${f.a} = ${f.l}, ${f.b} = ${f.r}` : ''}${f.h ? '. ' + f.h : ''}${f.turbo ? ' Nur bei Turbomotoren.' : ''}`; return text.replace('{{BAUARTEN}}', BAUARTEN.map(b => `- ${b.id}: ${b.name}`).join('\n')).replace('{{FELDER}}', FELDER.map(zeile).join('\n')).replace('{{BAENDER}}', BAENDER.join(', ')).replace('{{BEISPIEL}}', JSON.stringify(knapp(TOENE.r4t))); };
const knapp = t => { const { v, norm, ...r } = t; return r; };
/** Antwort → { ergebnis: { ton, warum }, hinweise } */
export function pruefe(j, m) { if (j.klang && typeof j.klang === 'object') j = j.klang; const da = FELDER.filter(f => Number.isFinite(+j[f.k]) && j[f.k] !== null).length; if (da < 10) return { ergebnis: null, hinweise: [`Nur ${da} der ${FELDER.length} Felder sind da. Gib alle Felder aus der Tabelle an.`] }; const h = [], ton = normTon({ ...j, laut: 0 }, t => h.push(t)); return { ergebnis: { ton: mitPegel(ton, m), warum: String(j.warum || j.text || '').replace(/[<>&"]/g, '').slice(0, 220) }, hinweise: h }; }
/** o: { ton, m, name, aendern, spiele(ton, element), nimm(ton, warum) } */
export function klangBauen(o) {
  const lage = `Der Motor im Spiel heißt „${o.name}“: ${o.m.bau}, ${o.m.zyl} Zylinder, Leerlauf ${o.m.leer}, höchstens ${o.m.umax} Umdrehungen, ${o.m.turbo ? `Turbo mit bis zu ${o.m.turbo} bar` : 'ohne Turbo'}.`;
  return geminiDialog({ titel: o.aendern ? 'Klang mit Gemini ändern' : 'Klang mit Gemini bauen', art: 'motor', tipp: o.aendern ? 'Zum Beispiel: tiefer und rauer, weniger Zischen, mehr Knallen beim Gaswegnehmen' : 'Zum Beispiel: Fünfzylinder-Turbo wie in den wilden Rallyejahren der Achtziger, heiser, mit lautem Schubknallen', basis: o.aendern && knapp(o.ton), basisName: o.name, nimmText: 'In den Editor übernehmen', anleitung,
    auftrag: (art, w) => `${lage}\n\nWunsch: ${w || 'Stell den Klang aus der Aufnahme so genau wie möglich nach.'}`, pruefe: j => pruefe(j, o.m), zeige: (e, el) => o.spiele(e, el), nimm: e => o.nimm(e.ton, e.warum),
    ton: { async lies(d) { const x = await liesAufnahme(d), n = Math.min(x.length, 30 * SR), h = new Float32Array(n >> 1); for (let i = 0; i < h.length; i++) h[i] = (x[2 * i] + x[2 * i + 1]) / 2; return alsUrl(wav([h], SR / 2)); }, probe: async e => alsUrl(wav([hoerprobe(e.ton, o.m)], 24000)), pruefen: 'Die Aufnahme ist dein Entwurf, so wie ihn das Programm rechnet: Leerlauf, ein Gasstoß, Volllast bis zur Höchstdrehzahl, vom Gas, zum Schluss halbe Last.', note: 'Eine echte Aufnahme hilft am meisten, auch aus einem Video. Bis zu 30 Sekunden gehen mit.' } });
}
