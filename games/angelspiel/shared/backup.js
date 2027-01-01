// Angelspiel – Spielstand sichern und laden, dazu Teilen und Speichern von Dateien (in der App über Android, im Browser über den Browser).
const cap = () => { const c = window.Capacitor; return c && c.isNativePlatform && c.isNativePlatform() && c.nativePromise ? c : null; };
const KIND = 'angelspiel-spielstand';

/* ---------- Dateien ---------- */
const b64 = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = rej; r.readAsDataURL(blob); });
/* Datei ablegen. Ergebnis: 'ok', 'cancel' oder 'fail' */
export async function saveFile(name, text, mime = 'application/json') {
  const c = cap(); if (c) { try { return (await c.nativePromise('Teilen', 'save', { name, mime, data: await b64(new Blob([text], { type: mime })) })).saved ? 'ok' : 'cancel'; } catch (e) { return 'fail'; } }
  try { const a = document.createElement('a'), u = URL.createObjectURL(new Blob([text], { type: mime })); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 20000); return 'ok'; } catch (e) { return 'fail'; }
}
/* Teilen-Fenster des Handys öffnen. file: { name, blob } oder nichts. Ergebnis: 'ok', 'copy' (Text liegt in der Zwischenablage), 'cancel' oder 'fail' */
export async function share({ title, text = '', file = null }) {
  const c = cap(); if (c) { try { await c.nativePromise('Teilen', 'share', { title, text, ...(file ? { name: file.name, mime: file.blob.type || 'application/octet-stream', data: await b64(file.blob) } : {}) }); return 'ok'; } catch (e) { /* ältere App: weiter mit der Zwischenablage */ } }
  else if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    const f = file ? [new File([file.blob], file.name, { type: file.blob.type })] : null, d = f && navigator.canShare && navigator.canShare({ files: f }) ? { title, text, files: f } : { title, text };
    try { await navigator.share(d); return 'ok'; } catch (e) { if (e && e.name === 'AbortError') return 'cancel'; }
  }
  return await copy(text) ? 'copy' : 'fail';
}
export async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) { }
  try { const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;left:-99px;opacity:0'; document.body.appendChild(t); t.select(); const ok = document.execCommand('copy'); t.remove(); return ok; } catch (e) { return false; }
}
/* Datei auswählen lassen und als Text lesen; null, wenn nichts gewählt wurde */
export function pickFile() { return new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = cap() ? '*/*' : '.json,application/json,text/plain,application/octet-stream'; i.style.display = 'none'; document.body.appendChild(i); const end = v => { i.remove(); res(v); }; i.onchange = async () => { const f = i.files && i.files[0]; if (!f) return end(null); if (f.size > 6e6) return end(''); try { end(await f.text()); } catch (e) { end(''); } }; i.addEventListener('cancel', () => end(null)); i.click(); }); }

/* ---------- Spielstand ---------- */
export const pack = (save, version) => JSON.stringify({ art: KIND, version, zeit: new Date().toISOString(), save });
const plain = v => typeof v === 'string' ? v.replace(/[<>]/g, '') : Array.isArray(v) ? v.map(plain) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => !/[<>]|^__proto__$/.test(k)).map(([k, x]) => [k, plain(x)])) : v; // keine Steuerzeichen für die Seite aus fremden Dateien
const obj = v => v && typeof v === 'object' && !Array.isArray(v);
/* Text einer Sicherung prüfen. Ergebnis: Spielstand oder null */
export function unpack(text) {
  let d; try { d = JSON.parse(text); } catch (e) { return null; } if (!obj(d)) return null; const s = d.art === KIND ? d.save : d.v && d.counts ? d : null; if (!obj(s) || !obj(s.counts)) return null;
  for (const k of ['records', 'medals', 'legends', 'hints', 'board', 'variants', 'folk', 'baits', 'own', 'stats', 'heirs', 'heirDay', 'fuel', 'pond', 'smoke', 'clock']) if (s[k] != null && !obj(s[k])) return null; for (const k of ['fish', 'cooler', 'open']) if (s[k] != null && !Array.isArray(s[k])) return null;
  if (s.money != null && !Number.isFinite(+s.money)) return null; const r = plain(s); for (const k in r.counts) if (!(Number.isFinite(r.counts[k]) && r.counts[k] > 0)) delete r.counts[k]; r.v = 2; return r;
}
/* Kopien im Gerät: '.auto' und '.auto2' von den letzten beiden Morgen, '.vorher' vor „Neues Spiel“ oder „Laden“ */
export function keepCopy(store, save, slot = 'auto') { try { if (slot === 'auto') { const o = localStorage.getItem(store + '.auto'); if (o) localStorage.setItem(store + '.auto2', o); } localStorage.setItem(store + '.' + slot, pack(save, '')); } catch (e) { } }
export function copies(store) { const L = []; for (const [k, name] of [['auto', 'Letzter Morgen'], ['auto2', 'Morgen davor'], ['vorher', 'Vor dem letzten Neustart']]) { try { const t = localStorage.getItem(store + '.' + k), s = t && unpack(t); if (s) L.push({ slot: k, name, save: s, zeit: JSON.parse(t).zeit }); } catch (e) { } } return L; }
/* Beim Start lesen. Ist der Stand beschädigt, hilft die jüngste Kopie. Ergebnis: [Stand oder null, war beschädigt] */
export function readSave(store) { let t = null; try { t = localStorage.getItem(store); } catch (e) { return [null, false]; } if (!t) return [null, false]; try { const s = JSON.parse(t); if (obj(s)) return [s, false]; } catch (e) { } const c = copies(store)[0]; return [c ? c.save : null, true]; }
export const fileName = day => { const d = new Date(), z = n => String(n).padStart(2, '0'); return `Angelspiel Tag ${day} vom ${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}.json`; };
