// Fertige 3D-Maps auf diesem Gerät (IndexedDB, eigene Datenbank). Liste und Inhalt getrennt, damit die Übersicht schnell bleibt.
let db; const offen = () => db ??= new Promise((ok, no) => { const r = indexedDB.open('tischdrift-raum', 1); r.onupgradeneeded = () => { r.result.createObjectStore('liste', { keyPath: 'id' }); r.result.createObjectStore('daten'); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blockiert')); }).catch(e => { db = null; throw e; });
const tx = async (mode, f) => { const d = await offen(); return new Promise((ok, no) => { const t = d.transaction(['liste', 'daten'], mode), r = f(t.objectStore('liste'), t.objectStore('daten')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error || new Error('Speicher')); }); };
export const liste = async () => { try { return (await tx('readonly', l => l.getAll())).sort((a, b) => b.zeit - a.zeit); } catch { return []; } };
/** eintrag: { id, name, bild, n }, daten: Uint8Array */
export async function sichere(eintrag, daten) { try { navigator.storage?.persist?.(); } catch { /* egal */ } await tx('readwrite', (l, d) => { d.put(daten, eintrag.id); return l.put({ ...eintrag, bytes: daten.length, zeit: Date.now() }); }); }
export const lies = id => tx('readonly', (_, d) => d.get(id));
export const loesche = id => tx('readwrite', (l, d) => { d.delete(id); return l.delete(id); });
