// Fisch-KI, Teil 2: holt Artikel und Bilder von Wikipedia/Wikimedia und liest daraus Steckbrief, Verhalten und Spielwerte.
// Die Texte werden aus den gefundenen Fakten neu formuliert, nicht abgeschrieben. Jede Angabe behält den Satz, aus dem sie stammt.
import { isFree } from './frei.js?v=6';
const WP = 'https://de.wikipedia.org/w/api.php', CO = 'https://commons.wikimedia.org/w/api.php', WD = 'https://query.wikidata.org/sparql';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let last = 0; export const net = { onWait: () => { }, gap: 350 };
const PAUSE = [2, 4, 8, 15, 25, 40, 60, 60];
// Eine Anfrage nach der anderen. Bremst Wikipedia („zu viele Anfragen“), so lange warten wie vorgegeben.
// Manche Brems-Antworten sieht der Browser nur als „keine Verbindung“, deshalb auch dann abwarten und neu versuchen.
export async function patient(job) {
  for (let t = 0; t < PAUSE.length; t++) {
    const w = net.gap - (Date.now() - last); if (w > 0) await sleep(w); last = Date.now();
    const r = await job(); if (r !== undefined && !(r && r.wait)) return r;
    const s = Math.min(90, Math.max(PAUSE[t], ((r && r.wait) || 0) + 1)); if (s > 5) net.onWait(s); await sleep(s * 1000);
  }
  throw new Error(navigator.onLine === false ? 'Keine Internetverbindung.' : 'Wikipedia lässt gerade keine weiteren Anfragen zu. Bitte in ein paar Minuten noch einmal.');
}
const get = (url, body) => patient(async () => {
  let r; try { r = await fetch(url, body && { method: 'POST', body }); } catch (e) { return undefined; }
  if (r.ok) { const j = await r.json(); return j.error && /busy|ratelimit|maxlag/.test(j.error.code) ? { wait: 8 } : j; }
  if (r.status === 429 || r.status >= 500) return { wait: +r.headers.get('retry-after') || 1 };
  throw new Error('Wikipedia antwortet mit Fehler ' + r.status);
});
const q = o => new URLSearchParams({ format: 'json', formatversion: 2, origin: '*', ...o });
export const LISTS = {
  meer: { name: 'Nord- und Ostsee', fish: ['Atlantischer Kabeljau', 'Makrele', 'Atlantischer Hering', 'Flunder', 'Scholle (Fisch)', 'Steinbutt', 'Gewöhnlicher Hornhecht', 'Europäischer Wolfsbarsch', 'Wittling', 'Köhler (Fisch)', 'Meerforelle', 'Atlantischer Lachs'] },
  suess: { name: 'Weitere Süßwasserfische', fish: ['Rapfen', 'Bachsaibling', 'Seesaibling', 'Europäischer Stör', 'Sterlet', 'Graskarpfen', 'Zährte', 'Europäischer Stint', 'Elritze', 'Dreistachliger Stichling', 'Westgroppe', 'Bachschmerle', 'Sonnenbarsch', 'Huchen'] },
  sued: { name: 'Mittelmeer', fish: ['Goldbrasse', 'Zahnbrasse', 'Geißbrasse', 'Dicklippige Meeräsche', 'Brauner Zackenbarsch', 'Rote Meerbarbe', 'Petersfisch', 'Großer Barrakuda'] }
};

/* ---------- Artikel ---------- */
export async function articles(names) { // deutsche oder lateinische Namen → Artikel mit Artenkasten
  const out = {}, ask = [...new Set(names.flatMap(n => /\(/.test(n) ? [n] : [n, n + ' (Fisch)']))];
  for (let i = 0; i < ask.length; i += 40) {
    const j = await get(WP + '?' + q({ action: 'query', prop: 'revisions|pageprops', rvprop: 'content', rvslots: 'main', redirects: 1, titles: ask.slice(i, i + 40).join('|') })), Q = j.query || {}, map = {};
    for (const k of ['normalized', 'redirects']) for (const r of Q[k] || []) map[r.from] = r.to;
    const by = {}; for (const p of Q.pages || []) if (p.revisions) by[p.title] = { title: p.title, qid: p.pageprops?.wikibase_item, text: p.revisions[0].slots.main.content };
    for (const n of ask.slice(i, i + 40)) { let t = n; for (let k = 0; k < 3 && map[t]; k++) t = map[t]; const a = by[t]; if (a && /\{\{Taxobox/.test(a.text) && /Taxon_Rang\s*=\s*(Art|Unterart)/.test(a.text)) out[n] = a; }
  }
  return names.map(n => ({ name: n, art: out[n] || out[n + ' (Fisch)'] || null }));
}

/* ---------- Bilder ---------- */
const GOOD = [[/(Ichtyolog|Ichthyolog).*(Plate|Pl\.) /i, 11], [/D\. Marcus Elieser/i, -3], [/white background|weißer Hintergrund/i, 7], [/Gervais|Denton|Iduns/i, 6], [/La Pêche et les poissons|Unsere Süßwasserf/i, 5], [/illustration|drawing|zeichnung|plate|tafel/i, 3], [/cropped|museum/i, 1.5]];
const BAD = /skelet|anatom|\bhead\b|kopf|\bmap\b|distrib|verbreit|scale|schupp|\begg|dish|cook|food|recipe|stamp|coin|wappen|larva|juvenil|jungfisch|tooth|teeth|graph|parasit|otolith|fishing|angler|market|filet|smok|swarm|school|spawn|\bFMIB\b|brain|\.(gif|svg|tiff?|pdf|webm|og[gv])$/i;
export async function pictures(list, limit = 8, pool = 30) { // [{latin, cat, imgs}] → je Fisch eine Liste guter und freier Bilder (nur gemeinfrei oder CC0, siehe frei.js); gebündelt, damit Wikipedia wenig Anfragen bekommt
  const cats = f => [...new Set([f.cat, f.latin].filter(Boolean))].flatMap(c => [c, `${c} (illustrations)`, `${c} illustrations`, `Illustrations of ${c}`]), files = new Map();
  for (let i = 0; i < list.length; i += 6) {
    const all = [...new Set(list.slice(i, i + 6).flatMap(cats))];
    const sp = `SELECT ?c ?title WHERE { VALUES ?c {${all.map(c => JSON.stringify('Category:' + c)).join(' ')}} SERVICE wikibase:mwapi { bd:serviceParam wikibase:endpoint "commons.wikimedia.org"; wikibase:api "Generator"; mwapi:generator "categorymembers"; mwapi:gcmtitle ?c; mwapi:gcmtype "file"; mwapi:gcmlimit "max". ?title wikibase:apiOutput mwapi:title. } }`;
    for (const b of (await get(WD + '?format=json&query=' + encodeURIComponent(sp))).results.bindings) { const c = b.c.value.slice(9); files.has(c) || files.set(c, []); files.get(c).push(b.title.value.replace(/^File:/, '')); }
  }
  const seen = {}; for (const f of list) for (const x of new Set(cats(f).flatMap(c => files.get(c) || []))) seen[x] = (seen[x] || 0) + 1; // Tafeln mit mehreren Arten erkennt man daran, dass sie bei mehreren Fischen einsortiert sind
  const tops = list.map(f => {
    const S = new Map(); for (const x of f.imgs || []) S.set(x, 4);
    for (const c of cats(f)) for (const x of files.get(c) || []) { if (BAD.test(x)) continue; let s = /llustration/.test(c) ? 2 : 0; for (const [r, p] of GOOD) if (r.test(x)) s += p; if (seen[x] > 1) s -= 8; S.set(x, S.has(x) ? Math.max(S.get(x), s) : s); }
    return [...S].sort((a, b) => b[1] - a[1]).slice(0, pool);
  });
  const by = {}, ask = [...new Set(tops.flat().map(t => 'File:' + t[0]))];
  for (let i = 0; i < ask.length; i += 50) for (const p of (await get(CO + '?origin=*', new URLSearchParams({ format: 'json', formatversion: 2, action: 'query', prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiurlwidth: 1280, iiextmetadatafilter: 'LicenseShortName|License|Copyrighted|Categories|Artist', titles: ask.slice(i, i + 50).join('|') }))).query?.pages || []) if (p.imageinfo) by[p.title.slice(5).replace(/_/g, ' ')] = p.imageinfo[0];
  const txt = h => { const d = new DOMParser().parseFromString(h || '', 'text/html'); return d.body.textContent.trim().replace(/\s+/g, ' ').slice(0, 90); };
  return tops.map(top => top.map(([f, s]) => { const p = by[f.replace(/_/g, ' ')]; return p && p.width >= 500 && isFree(p.extmetadata) ? { file: f, rank: s, url: p.width > 1280 ? p.thumburl : p.url, page: p.descriptionurl, license: /^cc/i.test(p.extmetadata.LicenseShortName.value) ? 'CC0' : 'Gemeinfrei', author: txt(p.extmetadata?.Artist?.value) } : null; }).filter(Boolean).slice(0, limit));
}
export async function itemInfo(qids) { // Kategorie und Hauptbilder je Art in einer Anfrage
  const j = await get(WD + '?format=json&query=' + encodeURIComponent(`SELECT ?i ?img ?cat WHERE { VALUES ?i {${qids.map(x => 'wd:' + x).join(' ')}} OPTIONAL{?i wdt:P18 ?img} OPTIONAL{?i wdt:P373 ?cat} }`)), o = {};
  for (const b of j.results.bindings) { const e = o[b.i.value.split('/').pop()] ||= { imgs: [] }; if (b.cat) e.cat = b.cat.value; if (b.img) { const f = decodeURIComponent(b.img.value.split('FilePath/')[1]); if (!e.imgs.includes(f) && !BAD.test(f)) e.imgs.push(f); } }
  return o;
}

/* ---------- Artikel lesen ---------- */
export function plain(t) {
  t = t.replace(/<!--[\s\S]*?-->/g, '').replace(/<ref[^>/]*\/>/g, '').replace(/<ref[\s\S]*?<\/ref>/g, '').replace(/&nbsp;| /g, ' ').replace(/&ndash;/g, '–'); let p;
  do { p = t; t = t.replace(/\{\{[^{}]*\}\}/g, ''); } while (t !== p);
  t = t.replace(/\{\|[\s\S]*?\|\}/g, ''); do { p = t; t = t.replace(/\[\[(?:Datei|Bild|File|Image|Kategorie|Category):(?:[^\[\]]|\[\[[^\]]*\]\])*\]\]/g, ''); } while (t !== p);
  return t.replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, '$1').replace(/\[https?:\S+ ?([^\]]*)\]/g, '$1').replace(/'{2,}|<[^>]+>/g, '');
}
export function sentences(text) {
  const out = []; let head = '';
  for (const line of text.split('\n')) {
    const h = line.match(/^=+\s*(.*?)\s*=+\s*$/); if (h) { head = h[1]; continue; } if (/Literatur|Weblinks|Einzelnachweise|Quellen|Etymologie|Küche|Wirtschaft|Systematik/i.test(head)) continue;
    const l = line.replace(/^[*#:;]+/, '').trim(); if (l.length < 20) continue;
    const s = l.replace(/\b(z|u|d|ca|bzw|etwa|usw|vgl|max|min|Dr|St|Nr|Abb|B|a|h|cf|spp|sp|bis zu)\. ?(?=[\wÄÖÜäöü(])/g, '$1§ ').replace(/(\d)\. (?=(Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember|Jahrhundert))/g, '$1§ ');
    for (const x of s.split(/(?<=[.!?])\s+(?=[A-ZÄÖÜ„])/)) out.push({ head, s: x.replace(/§/g, '.').trim() });
  }
  return out;
}
const MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'], MR = new RegExp(MON.join('|'), 'g');
const FOOD = [['Insektenlarven', /insektenlarven|mückenlarven|zuckmück|makrozoobenthos|larven von (insekten|köcherfliegen)/i, 'maggot'], ['Insekten', /insekten(?!larv)|anflugnahrung|fliegen/i, 'maggot'], ['Würmer', /würmer|wurm|ringelw|wattwurm|borstenw/i, 'worm'], ['kleine Krebse', /krebs|flohkr|garnele|krabbe|krill|crustac|asseln/i, 'worm'], ['Schnecken', /schnecken/i, 'worm'], ['Muscheln', /muschel|weichtier|mollusk/i, 'worm'], ['Plankton', /plankton/i, 'maggot'], ['kleine Bodentiere', /kleintiere|kleinlebewesen|bodentier|wirbellose|benthos/i, 'worm'], ['Fische', /(?<!jung|rand|spitz)\bfische(n)?\b|fischfress|piscivor|kleinfisch|jungfische|heringe|sprotten|sardinen/i, 'deadbait'], ['Fischlaich', /laich(?!zeit)(?=.*(fress|ernähr|nahrung))|fischeier/i, 'worm'], ['Frösche', /frösche|amphibien|lurche/i, 'deadbait'], ['Wasserpflanzen', /pflanzliche|wasserpflanzen|pflanzen(teile|nahrung)?\b/i, 'dough'], ['Algen', /algen|aufwuchs/i, 'dough'], ['Tintenfische', /tintenfisch|kalmar|kopffüß/i, 'deadbait']];
const HABI = [['stehende Gewässer', /stehende|\bseen\b|teiche|weiher|stillgew/i], ['langsam fließende Flüsse', /langsam fließ|träge fließ|ruhig fließ/i], ['schnell fließende Flüsse und Bäche', /schnell ?fließ|strömungsreich|stark(er)? strömung|bäche|gebirgs|sauerstoffreich/i], ['Flüsse', /\bflüsse|fließgewässer/i], ['Brackwasser', /brack/i], ['Küstengewässer', /küste|schelf|wattenmeer/i], ['offenes Meer', /hochsee|offene[ns]? (meer|see|wasser)|pelagisch|freiwasser/i]];
const AREA = ['Nordsee', 'Ostsee', 'Mittelmeer', 'Schwarzes Meer', 'Schwarzen Meer', 'Atlantik', 'Nordatlantik', 'Nordamerika', 'Skandinavien', 'Island', 'Großbritannien', 'Mitteleuropa', 'Westeuropa', 'Osteuropa', 'Südeuropa', 'Nordeuropa', 'Sibirien', 'Kleinasien', 'Vorderasien', 'Zentralasien', 'Ostasien', 'China', 'Japan', 'Donau', 'Rhein', 'Elbe', 'Kaspische', 'Ural', 'Alpen', 'Pyrenäen', 'Norwegen', 'Marokko', 'Nordafrika', 'Russland', 'Europa'];
const num = s => parseFloat(s.replace(',', '.')), uniq = a => [...new Set(a)], und = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' und ' + a[a.length - 1];

export function facts(art) {
  const raw = art.text, box = k => (raw.match(new RegExp('\\|\\s*' + k + '\\s*=\\s*([^\\n|}]*)')) || [])[1]?.replace(/\[\[(?:[^|\]]*\|)?|\]\]|'/g, '').trim();
  const F = { name: box('Taxon_Name') || art.title.replace(/ \(.*\)$/, ''), latin: box('Taxon_WissName'), src: {} };
  for (let i = 2; i < 9; i++) if (/^Familie$/.test(box(`Taxon${i}_Rang`) || '')) F.family = [box(`Taxon${i}_Name`), box(`Taxon${i}_WissName`)].filter(Boolean).join(' (') + (box(`Taxon${i}_Name`) && box(`Taxon${i}_WissName`) ? ')' : '');
  const S = sentences(plain(raw)), note = (k, s) => { (F.src[k] ||= []).includes(s) || (F.src[k].length < 3 && F.src[k].push(s)); };
  const g = plain(raw).match(new RegExp('\\b(Der|Die|Das)\\s+(?:\\w+ )?' + F.name.split(' ').pop().slice(0, 5))); F.der = g ? g[1] : 'Der';
  // Größe und Gewicht
  let usual = null, max = 0, kg = 0, age = 0;
  for (const { s, head } of S) {
    const young = /jungfisch|larve|jungtier|glasaal|tiefe|schonma|mindestma|\bei(er)?\b|jährig|jahre[n]? (sind|alt)|pro jahr|stückzahl|fossil|abstand|setzlinge|barteln|zentimetern? pro/i.test(s);
    if (/lang|länge|groß|größe|messen|heranwachs|erreich|schwer|gewicht|wieg|wird|werden/i.test(s)) {
      if (!young || /maximal|höchstens|bis zu/.test(s) && !/jungfisch|larve|glasaal|tiefe|\bei(er)?\b/i.test(s)) {
        for (const m of s.replace(/\beine[nmr]? (?:halben )?Meter(?=\b(?! (?:tief|unter)))/g, x => /halb/.test(x) ? '50 cm' : '100 cm').replace(/(\d) ?(?:×|x) ?\d/g, '').matchAll(/(?:(\d+(?:,\d+)?)\s*(?:bis|–|-|und)\s*(?:zu\s*)?)?(\d+(?:,\d+)?)\)?\s*(cm\b|Zentimeter|Meter|m\b)(?!\s*(?:tief|Tiefe|Höhe|²|³|\/|über))/g)) {
          const f = /^c|^Z/.test(m[3]) ? 1 : 100, b = num(m[2]) * f, a = m[1] ? num(m[1]) * (f === 100 && num(m[1]) > 8 ? 1 : f) : 0; if (b < 4 || b > 600) continue;
          if (a && a < b && !usual && a > b * 0.2) { usual = [a, b]; note('Größe', s); } else if (!a && /meist|durchschnitt|in der regel|gewöhnlich|normal|üblich|selten (größer|länger)/i.test(s) && !usual) { usual = [b * 0.5, b]; note('Größe', s); }
          if (b > max) { max = b; F.src.Größe = usual && F.src.Größe && F.src.Größe[0] !== s ? [F.src.Größe[0], s] : [s]; }
        }
      }
      for (const m of s.matchAll(/(\d+(?:,\d+)?)\s*(kg\b|Kilogramm)/g)) if (!/besatz|hektar|ertrag|tonnen|fang(menge|quote)|futter/i.test(s) && num(m[1]) < 500 && num(m[1]) > kg) { kg = num(m[1]); F.src.Gewicht = [s]; }
      if (!kg) for (const m of s.matchAll(/(\d+)\s*(g\b|Gramm)/g)) if (num(m[1]) > 15 && num(m[1]) / 1000 > (F.kgG || 0) && !young) { F.kgG = num(m[1]) / 1000; F.src.Gewicht = [s]; }
    }
    const y = s.match(/(?:bis zu |über |maximal |etwa |)(\d{1,3}) Jahren?(?: alt| und älter|n? (?:werden|erreichen))|(?:Höchstalter|Alter)[^.]{0,40}?(\d{1,3}) Jahre/); if (y && +(y[1] || y[2]) < 160 && +(y[1] || y[2]) > age && !/geschlechtsreif|laichreif/i.test(s)) { age = +(y[1] || y[2]); note('Alter', s); }
  }
  F.max = Math.round(max) || null; F.kg = kg || F.kgG || null; F.age = age || null; if (usual && max && usual[1] > max) usual[1] = max; F.usual = usual ? usual.map(Math.round) : max ? [Math.round(max * 0.3), Math.round(max * 0.65)] : null;
  // Nahrung
  const eat = []; for (const { s } of S) if (/ernähr|nahrung|fress|frisst|beute(?!l)|jagt|jagen/i.test(s) && !/larven ernähren|konkurr|wird von|dient (als|zur)|beute (für|von)|kaviar|menschen|\baquar/i.test(s)) { let hit = 0; for (const [n, r, b] of FOOD) if (r.test(s)) { hit++; const e = eat.find(x => x.n === n); if (e) e.c++; else eat.push({ n, b, c: 1 }); } if (hit) note('Nahrung', s); }
  eat.sort((a, b) => b.c - a.c); F.food = eat.filter((e, i) => i < 3 || e.c > 1).slice(0, 5);
  // Laichzeit
  let sb = 0; for (const { s, head } of S) if (/laich|paar|fortpflanz|vermehr/i.test(s + head)) { const m = s.match(MR), v = !m || /\breifen|schlüpf|gefangen|fängig|schonzeit|heranwachs|(nach|vor) der laichzeit|nach dem ablaichen/i.test(s) ? 0 : /laichzeit|laichsaison|paarungszeit/i.test(s) ? 4 : /laich(t|en|geschäft|periode)\b|ablaich|paarung/i.test(s) ? 3 : /laich|eier/i.test(s) ? 2 : 1, v2 = v && v + (new Set(m).size > 1 ? 1.5 : 0); if (v2 > sb) { sb = v2; F.spawn = uniq([m[0], m[m.length - 1]]); F.src.Laichzeit = [s]; } }
  // Verhalten
  const has = (r, not) => { const x = S.find(o => r.test(o.s) && !(not && not.test(o.s))); if (x) note('Verhalten', x.s); return !!x; };
  F.night = has(/nachtaktiv|nachts [^.]{0,60}(aktiv|nahrung|jag|fress)|in der nacht (aktiv|auf|statt)|(dämmer|abend)[^.]{0,40}\bnacht[^.]{0,20}aktiv/i); F.dusk = has(/dämmerung/i); F.day = has(/tagaktiv|am tag[e]? aktiv/i);
  F.school = has(/schwarmfisch|gesellig|in (großen |kleinen |lockeren )?(schwärmen|gruppen|trupps)|schwärme/i); F.solo = has(/einzelgäng|revier|standort(treu|fisch)/i);
  F.bottom = has(/grundfisch|bodenleb|bodenfisch|bodennah|(lebt|leben|hält sich|halten sich|sucht|suchen|wühl|aufhalten|nahrung)[^.]{0,50}am (boden|grund|gewässergrund|gewässerboden)|gründel|grundnah|plattfisch/i, /laich|eier|larve|jungfisch/i); F.surface = has(/oberflächen(nah|fisch)|nahe der (wasser)?oberfläche|an der (wasser)?oberfläche/i, /laich|eier/i); const white = /cyprin|leucisc|gobion|tincid|xenocypr/i.test(F.family || '');
  F.pred = has(/(ist|sind|gilt|als|zu den|ein(er|zige[rn]?)?)\b[^.;]{0,70}(raubfisch(?!e fress)|lauerjäger|räuber\b)|räuberisch|\bjagt (?!nach insekt)|(erwachsene|ältere|große|adulte)[^.;]{0,60}(raubfisch|ernähren sich[^.;]{0,60}\bfische)/i, new RegExp('feind|konkurr|raubfisch(pop|best|druck|e? fehl)|fehlen|bestand|anlocken|nahrung für|ausreichend|vor raubfisch|von raubfisch|andere[nr]? raubfisch|friedfisch|beute (für|von)|köder|futterfisch|gejagt' + (white ? '|gelegentlich|auch|vereinzelt|selten|manchmal|große exemplare|größere|ältere' : ''), 'i')) || !white && (F.food[0]?.n === 'Fische');
  F.plants = has(/pflanzenreich|verkraut|schilf|seerosen|wasserpflanzen|vegetation/i, /ernähr|frisst|laich/i); F.wander = has(/wanderfisch|anadrom|katadrom|laichwanderung|wandern? (zum|zur|in)/i);
  F.winterRest = has(/winterruhe|winterstarre|winterlager|im winter[^.]{0,60}(kaum|keine|stell|ruh|träge)/i); F.winterOn = has(/winter[^.]{0,40}aktiver|im winter (aktiv|laich)|kaltwasser|(dezember|januar|februar)[^.]{0,40}laich/i);
  // Lebensraum und Verbreitung
  const hs = S.filter(o => !/verwandte|andere art|unterart|gattung/i.test(o.s) && /lebt|leben|lebensraum|bewohn|vorkomm|kommt|bevorzug|besied|halten sich|hält sich|findet man/i.test(o.s)); F.habitat = HABI.map(([n, r]) => ({ n, c: hs.filter(o => r.test(o.s)).length })).filter(x => x.c).sort((a, b) => b.c - a.c).slice(0, 4).map(x => x.n); hs.filter(o => HABI.some(h => h[1].test(o.s))).slice(0, 2).forEach(o => note('Lebensraum', o.s));
  const vs = S.filter(o => /verbreit|vorkomm|kommt|heimisch|beheimatet|gebiet/i.test(o.s + o.head)), cnt = AREA.map(a => ({ a: a.replace('Schwarzen Meer', 'Schwarzes Meer').replace(/^Kaspische$/, 'Kaspisches Meer'), c: vs.filter(o => o.s.includes(a)).length })).filter(x => x.c); F.area = uniq(cnt.sort((a, b) => b.c - a.c).map(x => x.a)).slice(0, 5); vs.slice(0, 1).forEach(o => note('Verbreitung', o.s));
  const sea = S.filter(o => /\bmeer|nordsee|ostsee|atlantik|küste|salzwasser|marin/i.test(o.s)).length, fresh = S.filter(o => /süßwasser|flüsse|bäche|teich|\bseen\b|weiher|stillgewässer|binnengew/i.test(o.s)).length;
  F.sea = sea > fresh * 1.6 && sea > 2; F.both = !F.sea && F.wander && sea > 2; F.url = 'https://de.wikipedia.org/wiki/' + encodeURIComponent(art.title.replace(/ /g, '_')); F.count = S.length;
  return F;
}

/* ---------- Spielwerte und Texte vorschlagen ---------- */
const slug = s => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z]+/g, '_').replace(/^_|_$/g, '');
export function gameData(F) {
  const max = F.max || 40, len = F.usual ? [Math.max(6, Math.round(Math.min(F.usual[0], max * 0.45))), Math.round(Math.max(F.usual[1], max * 0.62))] : [Math.round(max * 0.3), Math.round(max * 0.7)], H = F.habitat.join(' '), r = (v, d = 2) => +v.toFixed(d);
  let a = 0.0095; const slim = /aal|hornhecht/i.test(F.name), thick = /brasse|karausche|karpfen|scholle|butt|flunder/i.test(F.name); if (F.kg && F.max) a = F.kg * 1000 / Math.pow(F.max, 3.05); a = Math.max(slim ? 0.0006 : 0.004, Math.min(thick ? 0.022 : 0.016, a)); if (slim) a = Math.min(a, 0.002);
  const waters = F.sea ? ['sea'] : []; if (!F.sea) { if (/stehend|langsam/.test(H) || !H) waters.push('lake'); if (/stehend/.test(H) && max < 80 && !/schnell/.test(H)) waters.push('pond'); if (/luss|Flüsse|fließend/.test(H) || F.wander) waters.push('river'); if (F.both) waters.push('sea'); if (!waters.length) waters.push('lake', 'river'); }
  const habitat = F.sea ? (F.bottom ? 'deep' : 'any') : /schnell/.test(H) && !/stehend/.test(H) ? 'current' : F.bottom ? 'deep' : F.surface || F.plants ? 'shallow' : 'any';
  const times = F.night ? { dawn: 1.1, day: 0.4, dusk: 1.3, night: 1.5 } : F.day ? { dawn: 1.1, day: 1.3, dusk: 1.1, night: 0.25 } : F.dusk || F.pred ? { dawn: 1.35, day: 0.85, dusk: 1.4, night: 0.7 } : { dawn: 1.2, day: 1.05, dusk: 1.2, night: 0.45 };
  const seasons = F.winterOn ? { spring: 0.9, summer: 0.6, autumn: 1.2, winter: 1.35 } : F.winterRest ? { spring: 1, summer: 1.35, autumn: 1, winter: 0.12 } : { spring: 1.05, summer: 1.1, autumn: 1.1, winter: 0.6 };
  const bait = {}, w = [1, 0.85, 0.7, 0.55, 0.45, 0.35]; F.food.forEach((f, i) => { bait[f.b] = Math.max(bait[f.b] || 0, w[i]); }); if (F.pred) bait.deadbait = Math.max(bait.deadbait || 0, 0.9); if (bait.dough) { bait.corn = r(bait.dough * 0.8); bait.bread = r(bait.dough * 0.7); } if (!Object.keys(bait).length) Object.assign(bait, { worm: 0.8, maggot: 0.6 });
  const big = Math.min(1, max / 150), kgAt = a * Math.pow(len[1], 3.05) / 1000, fight = r(Math.min(1.6, 0.25 + big * 0.7 + (F.pred ? 0.25 : 0) + (/forelle|lachs|barbe|wolfsbarsch|makrele|karpfen/i.test(F.name) ? 0.2 : 0))), rare = Math.max(1.5, Math.round((max < 35 ? 18 : max < 60 ? 10 : max < 100 ? 5 : 2.5) * 2) / 2), xp = Math.round(8 + max * 0.42 + fight * 12), value = Math.max(3, Math.round((F.pred ? 9 : 4) + (/lachs|stör|aal|zander|steinbutt|wolfsbarsch|goldbrasse|saibling|forelle/i.test(F.name) ? 9 : 0) - (max < 25 ? 1 : 0)));
  // Texte: aus Fakten neu geschrieben
  const er = { Der: 'Er', Die: 'Sie', Das: 'Es' }[F.der], n = F.name, typ = F.pred ? 'Raubfisch' : F.school ? 'Schwarmfisch' : 'Fisch', wo = F.sea ? 'im Meer' : F.both ? 'im Meer und in Flüssen' : waters.includes('river') && !waters.includes('lake') ? 'in Flüssen' : waters.includes('river') ? 'in Flüssen und Seen' : 'in Seen und Teichen';
  const Nm = n.replace(/^(\S+?e)[rs] (?=\S)/, '$1 '), t1 = `${F.der} ${Nm} lebt ${wo}${F.bottom ? ', meist nahe am Grund' : F.surface ? ', oft dicht unter der Oberfläche' : ''}.${F.pred ? ` ${er} ist ein Raubfisch.` : ''}`, t2 = F.max ? `${er} wird meist ${len[0]} bis ${len[1]} cm lang${F.max > len[1] * 1.1 ? `, große Tiere schaffen bis zu ${F.max} cm` : ''}${F.kg && F.kg >= 1 ? (F.max > len[1] * 1.1 ? ` und ${String(F.kg).replace('.', ',')} kg` : ` und bis zu ${String(F.kg).replace('.', ',')} kg schwer`) : ''}.` : '';
  const t3 = F.night ? `Aktiv wird ${er.toLowerCase()} vor allem nachts.` : F.dusk ? 'Am aktivsten ist die Zeit um Morgen- und Abenddämmerung.' : '', t4 = F.school && F.solo ? 'Jungfische schwimmen im Schwarm, ältere Tiere eher allein.' : F.school ? `${er} ist gern in Gruppen unterwegs.` : F.solo ? `${er} lebt meist als Einzelgänger.` : '';
  const BN = { bread: 'Brot', corn: 'Mais', maggot: 'Made', worm: 'Wurm', dough: 'Teig', deadbait: 'Köderfisch' }, bb = Object.entries(bait).sort((x, y) => y[1] - x[1]).slice(0, 2).map(x => BN[x[0]]);
  const enc = { text: [t1, t2, t3, t4].filter(Boolean).join(' '), lebensraum: F.habitat.length ? und(F.habitat).replace(/^./, c => c.toUpperCase()) + (F.plants ? ', gern bei Pflanzen' : '') + '.' : '', nahrung: F.food.length ? und(F.food.map(f => f.n)).replace(/^./, c => c.toUpperCase()) + '.' : '', laichzeit: F.spawn ? (F.spawn.length > 1 ? `${F.spawn[0]} bis ${F.spawn[1]}` : F.spawn[0]) + '.' : '', verbreitung: F.area.length ? und(F.area) + '.' : '',
    tipp: `${bb.join(' oder ')} ${habitat === 'deep' ? 'tief am Grund' : habitat === 'shallow' ? 'flach nahe am Ufer' : habitat === 'current' ? 'in der Strömung' : 'in mittlerer Tiefe'}, am besten ${F.night ? 'nachts' : times.dawn > 1.3 ? 'morgens und abends' : times.day > 1.2 ? 'tagsüber' : 'am Morgen'}.`,
    fakten: [F.age && `Kann etwa ${F.age} Jahre alt werden.`, F.wander && 'Unternimmt weite Wanderungen, um zu laichen.', F.winterRest && 'Frisst im Winter kaum und ruht am Grund.', F.kg && F.kg >= 10 && `Sehr schwere Tiere bringen über ${Math.floor(F.kg * 0.9)} kg auf die Waage.`].filter(Boolean) };
  const miss = [!F.max && 'Größe', !F.kg && 'Gewicht', !F.food.length && 'Nahrung', !F.spawn && 'Laichzeit', !F.habitat.length && 'Lebensraum'].filter(Boolean);
  return { id: slug(n), name: n, latin: F.latin, family: F.family || '', len, a: r(a, 5), b: 3.05, rare, fight, xp, value, habitat, reeds: F.plants ? 1.5 : 1, waters, times, seasons, ice: !F.sea && !F.winterRest && waters.includes('lake'), maxCm: F.max, recordKg: F.kg, bait, info: t1, enc, source: F.url, miss, kgAt: r(kgAt) };
}
