// Fisch-KI: Welche Bilder darf das Spiel ohne Auflagen verwenden? Nur gemeinfreie Bilder und CC0.
// Im Zweifel nein: Alles mit Namensnennung, „Weitergabe unter gleichen Bedingungen“, NC, ND oder unklarer Angabe fällt raus.
const FREE = /^(public domain|gemeinfrei|cc0|cc[ -]zero|pd)\b/i;
// Nur in den USA frei (z. B. vor 1931 erschienen oder US-Behörde) reicht in Deutschland nicht. Hier zählt, dass der Urheber über 70 Jahre tot ist oder das Bild freigegeben hat.
const US = /^PD[ -]?(US|NOAA|NASA|USFWS|USGS|USDA)|public domain in the United States/i, WORLD = /^PD[ -]?(old|self|user|author|scan \(PD-old|art \(PD-old|anon.*(70|expired))|author died more than (70|75|80|100)|^CC-?0|^CC-Zero/i;
export function isFree(meta) { // meta: extmetadata von Wikimedia Commons
  const v = k => String(meta?.[k]?.value ?? '').trim(), name = v('LicenseShortName'), code = v('License').toLowerCase();
  if (!FREE.test(name) || (code && !/^(pd|cc0|cc-zero|public)/.test(code)) || /^true$/i.test(v('Copyrighted')) && !/^cc[ -]?(0|zero)/i.test(name)) return false;
  const cats = v('Categories').split('|').map(c => c.trim()); return !(cats.some(c => US.test(c)) && !cats.some(c => WORLD.test(c)));
}
export const freeName = n => FREE.test(String(n || '')) || n === OWN; // für bereits gespeicherte Fische
export const OWN = 'selbst gezeichnet';
