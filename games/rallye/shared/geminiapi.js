// Kopie aus games/tischdrift, dort ändern und tools/nach-rallye.mjs laufen lassen.
// Direkter Draht zur Gemini-Schnittstelle von Google. Der Schlüssel gehört Noah, bleibt in diesem Browser und geht nur an Google.
const WEB = 'https://generativelanguage.googleapis.com/v1beta/', KEY = 'soyandsoul.gemini.schluessel', WAHL = 'soyandsoul.gemini.modell';
export const KEY_URL = 'https://aistudio.google.com/apikey', APP_URL = 'https://gemini.google.com/app';
let mem = ''; const lies = k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } }, merke = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { } };
export const schluessel = () => mem || lies(KEY), setzeSchluessel = (k, bleibt) => { mem = k; merke(KEY, bleibt ? k : ''); }, gewaehlt = () => lies(WAHL), waehle = m => merke(WAHL, m);

export class GeminiFehler extends Error { constructor(art, text) { super(text); this.art = art; } }
async function fehler(r) {
  let j = {}; try { j = await r.json(); if (Array.isArray(j)) j = j[0]; } catch { } const e = j.error || {}, t = String(e.message || ''), grund = (e.details || []).map(d => d.reason).join(' ');
  if (/API_KEY_INVALID/.test(grund) || r.status === 401) return new GeminiFehler('schluessel', 'Google kennt diesen Schlüssel nicht. Kopier ihn bitte noch einmal vollständig.');
  if (r.status === 403) return new GeminiFehler('schluessel', 'Dieser Schlüssel darf Gemini hier nicht benutzen. Leg in Google AI Studio einen neuen an oder prüf seine Einschränkungen.');
  if (r.status === 429) return /limit:\s*0\b/.test(t) ? new GeminiFehler('bezahlt', 'Dieses Gemini-Modell gibt es nur mit hinterlegter Zahlung bei Google. Wähl ein anderes Modell.') : new GeminiFehler('limit', 'Dein Google-Kontingent ist gerade aufgebraucht. Warte etwas oder wähl ein anderes Modell.');
  if (r.status === 404) return new GeminiFehler('modell', 'Dieses Gemini-Modell gibt es nicht mehr. Wähl ein anderes.'); if (r.status >= 500) return new GeminiFehler('last', 'Gemini ist gerade überlastet. Versuch es gleich noch einmal.');
  return new GeminiFehler('http', 'Google meldet einen Fehler (' + r.status + ')' + (t ? ': ' + t.slice(0, 200) : '.'));
}
async function hole(pfad, o = {}, key = schluessel()) { let r; try { r = await fetch(WEB + pfad, { ...o, headers: { 'x-goog-api-key': key, ...(o.body ? { 'Content-Type': 'application/json' } : {}) } }); } catch (e) { if (e.name === 'AbortError') throw e; throw new GeminiFehler('netz', 'Keine Verbindung zu Google. Prüf dein Internet und versuch es noch einmal.'); } if (!r.ok) throw await fehler(r); return r; }

// Reihenfolge und Hinweis auf Kosten, Stand Dezember 2026. Unbekannte neue Modelle stehen einfach ohne Hinweis dahinter.
const VORN = ['gemini-helium', 'gemini-4-hydrogen', 'gemini-3.8-flash'], BEZAHLT = /carbon|neon|argon|-pro/, NICHT = /image|tts|live|audio|embed|robot|computer|transcri|translat|omni|customtools|research|learnlm|latest|argon|-\d{3}$|gemini-[12]\./;
/** Liste der brauchbaren Modelle für diesen Schlüssel; prüft ihn damit zugleich */
export async function modelle(key) {
  const j = await (await hole('models?pageSize=200', {}, key)).json(), L = (j.models || []).map(m => ({ id: m.name.replace('models/', ''), name: m.displayName || m.name, grenze: m.outputTokenLimit || 8192, denkt: !!m.thinking, ok: (m.supportedGenerationMethods || []).includes('generateContent') })).filter(m => m.ok && m.id.startsWith('gemini')), gut = L.filter(m => !NICHT.test(m.id)), M = gut.length ? gut : L;
  const rang = m => { const i = VORN.indexOf(m.id); return i < 0 ? BEZAHLT.test(m.id) ? 50 : 20 : i; }; return M.sort((a, b) => rang(a) - rang(b) || b.id.localeCompare(a.id)).map(m => ({ ...m, bezahlt: BEZAHLT.test(m.id) }));
}
/** verlauf: [{ rolle: 'user' | 'model', text, bilder: [dataURL] }]. melde({ denkt, zeichen }) läuft mit. Liefert den Text. */
export async function frage({ modell, system, verlauf, melde, signal }) {
  const contents = verlauf.map(v => ({ role: v.rolle, parts: [...(v.bilder || []).map(b => ({ inlineData: { mimeType: b.slice(5, b.indexOf(';')), data: b.slice(b.indexOf(',') + 1) } })), { text: v.text }] }));
  const body = { systemInstruction: { parts: [{ text: system }] }, contents, generationConfig: { responseMimeType: 'application/json', maxOutputTokens: Math.min(65536, modell.grenze || 65536), ...(modell.denkt ? { thinkingConfig: { includeThoughts: true } } : {}) } };
  const r = await hole(`models/${encodeURIComponent(modell.id)}:streamGenerateContent?alt=sse`, { method: 'POST', body: JSON.stringify(body), signal }), L = r.body.getReader(), D = new TextDecoder(); let rest = '', text = '', ende = '', block = '';
  const zeile = l => { if (!l.startsWith('data:')) return; let j; try { j = JSON.parse(l.slice(5)); } catch { return; } if (j.error) throw new GeminiFehler('last', 'Gemini hat mittendrin abgebrochen. Versuch es noch einmal.'); block = j.promptFeedback?.blockReason || block; const c = j.candidates?.[0]; for (const p of c?.content?.parts || []) if (p.thought) melde?.({ denkt: true, zeichen: text.length }); else text += p.text || ''; ende = c?.finishReason || ende; melde?.({ denkt: !text, zeichen: text.length }); };
  for (; ;) { let q; try { q = await L.read(); } catch (e) { if (e.name === 'AbortError') throw e; throw new GeminiFehler('netz', 'Die Verbindung zu Gemini ist abgerissen. Versuch es noch einmal.'); } rest += D.decode(q.value || new Uint8Array(), { stream: !q.done }); const Z = rest.split(/\r?\n/); rest = q.done ? '' : Z.pop(); Z.forEach(zeile); if (q.done) break; }
  if (block || /SAFETY|PROHIBITED|BLOCKLIST|SPII|RECITATION/.test(ende)) throw new GeminiFehler('abgelehnt', 'Gemini hat diesen Auftrag abgelehnt. Beschreib ihn ohne Marken- und Modellnamen neu.');
  if (ende === 'MAX_TOKENS') throw new GeminiFehler('lang', 'Die Antwort wurde zu lang und ist abgeschnitten. Bestell weniger auf einmal.'); if (!text.trim()) throw new GeminiFehler('leer', 'Gemini hat nichts geliefert. Versuch es noch einmal.'); return text;
}
/** JSON aus einer Antwort holen, auch wenn Text oder ``` drumherum steht */
export function ausText(t) {
  const s = String(t).replace(/^\uFEFF/, ''), F = [...s.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)].map(m => m[1]), a = s.indexOf('{'), b = s.lastIndexOf('}'); if (a >= 0 && b > a) F.push(s.slice(a, b + 1)); F.unshift(s);
  for (const q of F) for (const f of [x => x, x => x.replace(/[“”„]/g, '"').replace(/^\s*\/\/.*$/gm, '').replace(/,\s*([}\]])/g, '$1')]) try { const j = JSON.parse(f(q)); if (j && typeof j === 'object') return Array.isArray(j) ? j[0] : j; } catch { }
  return null;
}
