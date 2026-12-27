// „Mit Gemini bauen“ im Auto-Editor: Auftrag, Prüfung und Vorschau. Fenster und Leitung zu Google kommen aus gemini.js und geminiapi.js.
import { geminiDialog } from './gemini.js';
import { feldliste } from './modell.js';
import { normiere, normAnbau, BAU, COCKPITS } from './teile.js';
import { VERSION } from './version.js';
let text; const anleitung = async () => { text ||= await (await fetch(new URL('../gemini/auto.txt', import.meta.url) + '?v=' + VERSION)).text(); return text.replace('{{FELDER}}', feldliste()).replace('{{BAU}}', Object.entries(BAU).map(([k, [n, l]]) => `${k} (${n}) ${l.map((t, i) => i + ' ' + t).join(', ')}`).join('; ')).replace('{{COCKPIT}}', COCKPITS.map((t, i) => i + ' ' + t).join(', ')); };
const knapp = s => ({ name: s.name, form: s.form, farben: s.farben, muster: s.muster, felge: s.felge, felgenfarbe: s.felgenfarbe, nr: s.nr, bau: s.bau, cockpit: s.cockpit, ...(s.anbau ? { anbau: s.anbau } : {}) }), ist = o => o && typeof o === 'object';
/** Antwort → { ergebnis: vollständige Autobeschreibung, hinweise }. Was fehlt, bleibt wie beim jetzigen Auto. */
export function pruefe(j, art, spec) {
  if (ist(j.auto)) j = j.auto; const h = [], teile = j.anbau ?? j.teile, melde = l => h.push(...l), an = Array.isArray(teile) && teile.length ? normAnbau(teile, melde) : null; if (melde.zuviel) h.push('Zu viele Bausteine, die letzten wurden weggelassen. Zusammen höchstens 5000 Zeichen.');
  if (art === 'anbau') { if (!an) return { ergebnis: null, hinweise: h.length ? h : ['Die Liste „anbau“ fehlt oder ist leer.'] }; return { ergebnis: normiere({ ...spec, anbau: an }), hinweise: h }; }
  if (!ist(j.form)) return { ergebnis: null, hinweise: ['Die Karosserie „form“ fehlt.'] }; const n = normiere({ ...spec, modell: 'eigen', name: typeof j.name === 'string' ? j.name : spec.name, form: { ...spec.form, ...j.form }, farben: j.farben ?? spec.farben, muster: j.muster ?? spec.muster, felge: j.felge ?? spec.felge, felgenfarbe: j.felgenfarbe ?? spec.felgenfarbe, nr: j.nr ?? spec.nr, bau: { ...(ist(j.bau) ? {} : spec.bau), ...(ist(j.bau) ? j.bau : {}) }, cockpit: j.cockpit ?? spec.cockpit, anbau: an || undefined });
  for (const k in j.form) { const a = j.form[k], b = n.form[k]; if (b === undefined) { h.push(`form.${String(k).slice(0, 20)} gibt es nicht`); continue; } [a].flat().forEach((v, i) => { const w = [b].flat()[i]; if (Number.isFinite(+v) && Math.abs(v - w) > .03) h.push(`form.${k} ${v} geht nicht, ${w} genommen`); }); } return { ergebnis: n, hinweise: h };
}
/** o: { spec, art, aendern, zeige(spec, canvas), nimm(spec) } */
export function autoBauen(o) {
  const ganz = { id: 'auto', name: 'Ganzes Auto', tipp: 'Zum Beispiel: Kantiger Kombi in Moosgrün mit runden Lampen, Dachträger und breiten Kotflügeln' }, an = { id: 'anbau', name: 'Teile fürs Auto', tipp: 'Zum Beispiel: Rohrbügel vorn mit Unterfahrschutz, dazu ein Ersatzrad auf dem Dach' };
  return geminiDialog({ titel: o.aendern ? 'Mit Gemini ändern' : 'Mit Gemini bauen', arten: o.aendern ? [ganz] : [ganz, an], art: o.art || 'auto', tipp: ganz.tipp, basis: o.aendern && knapp(o.spec), basisName: o.spec.name, nimmText: 'In den Editor übernehmen', anleitung,
    auftrag: (art, w) => (art === 'anbau' ? `Baue nur Anbauteile: Gib {"anbau":[...]} zurück, ohne form und farben. Das Auto dazu steht hier, richte die Teile genau danach aus:\n${JSON.stringify(knapp({ ...o.spec, anbau: null }))}${o.spec.anbau ? `\nSchon angebaut, bitte in die Liste mit aufnehmen, außer der Wunsch sagt etwas anderes:\n${JSON.stringify(o.spec.anbau)}` : ''}` : 'Entwirf ein ganzes Auto mit allen Angaben.') + `\n\nWunsch: ${w || 'Bau das Auto auf dem Bild als eigenen Entwurf in diesem Stil.'}`,
    pruefe: (j, art) => pruefe(j, art, o.spec), zeige: o.zeige, nimm: o.nimm });
}
