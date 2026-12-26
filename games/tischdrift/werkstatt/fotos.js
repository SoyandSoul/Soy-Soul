// Fotos der Strecken: liegen in der Browser-Datenbank (IndexedDB), online nur die bearbeitete Fassung.
let db; const open = () => db ??= new Promise((ok, no) => { const r = indexedDB.open('tischdrift', 1); r.onupgradeneeded = () => r.result.createObjectStore('fotos'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }).catch(e => { db = null; throw e; });
const tx = async (mode, f) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction('fotos', mode), r = f(t.objectStore('fotos')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); };
const ram = new Map(); // falls der Browser keine Datenbank erlaubt (privates Fenster)
export async function legeAb(id, blob) { ram.set(id, blob); try { await tx('readwrite', s => s.put(blob, id)); } catch { /* bleibt im Speicher */ } }
export async function hole(id) { if (ram.has(id)) return ram.get(id); try { return await tx('readonly', s => s.get(id)) || null; } catch { return null; } }
export async function wirfWeg(id) { ram.delete(id); try { await tx('readwrite', s => s.delete(id)); } catch { /* egal */ } }
export const kennung = async blob => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()))].slice(0, 16).map(b => b.toString(16).padStart(2, '0')).join('');
export const alsText = async blob => { const b = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); };
export const ausText = t => new Blob([Uint8Array.from(atob(t), c => c.charCodeAt(0))], { type: 'image/jpeg' });
