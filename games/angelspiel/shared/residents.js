// Angelspiel – Bewohner: wer auf welcher Karte steht, was sie erzählen, ihre drei Aufgaben, Tipps. Daten und Logik ohne three.
import { FISH_BY_ID, BAITS, speciesWeights } from './fishdata.js';
import { GEAR } from './gear.js';
import { legendOf, hintCount } from './progress.js';
import { hallById, hallHave } from './aquadata.js';

const LOOK = o => ({ body: 'b', build: 'normal', head: 1.2, hat: 'none', hair: 'short', beard: 'none', eyes: 'friendly', top: 'plain', over: 'none', bag: 'none', skin: '#f6d3b3', hairC: '#8a5a2e', hatC: '#7a5a34', topC: '#4e7a3a', overC: '#b08445', pantsC: '#3a4a68', bootC: '#4a3424', ...o });
/* q: Aufgaben. k: species (ids), big (id, len), kinds, phase, perfect, streak, kilo, star2 (großes Tier), smoke, hall (so viele Arten im Saal)
   ask = Bitte, done = Dank, text = kurz für die Anzeige, coins, baits = Köder dazu */
export const PEOPLE = {
  waldteich: { name: 'Frieda', role: 'Hüterin des Aquariums', char: LOOK({ hair: 'long', hairC: '#c9c4bb', eyes: 'glasses', top: 'plain', topC: '#8a3a5a', over: 'overall', overC: '#3a4a68', hat: 'straw', hatC: '#d8b46a' }),
    hello: ['Da bist du ja! Ich bin Frieda. Das alte Aquarium gehört mir, und es ist zum Heulen: zwanzig Jahre kein einziger Fisch.', 'Früher standen die Leute hier Schlange. Ich will, dass es wieder so wird. Und du kannst angeln!', 'So machen wir es: Von jeder Art, die du fängst, zieht einer ins Aquarium. Den Rest verkaufst du, wie du magst.'],
    q: [{ k: 'kinds', need: 3, text: '3 verschiedene Arten fangen', ask: 'Fangen wir klein an. Bring mir drei verschiedene Arten, dann ist im Teichsaal endlich wieder Leben.', done: 'Drei Arten! Ich habe vorhin zwanzig Minuten vor der Scheibe gestanden. Danke!', coins: 50, baits: { worm: 8 } },
      { k: 'star2', need: 1, text: 'Ein großes Tier fangen (zwei Sterne)', ask: 'Kleine Fische sind niedlich, aber die Leute wollen staunen. Fang ein richtig großes Tier, eins mit zwei Sternen.', done: 'Was für ein Brocken! Vor dem Becken bleibt jeder stehen.', coins: 90, baits: { corn: 6 } },
      { k: 'hall', need: 6, text: '6 Arten für den Teichsaal', ask: 'Im Teichsaal ist Platz für acht Arten. Mit sechs davon können wir ihn wieder zeigen.', done: 'Der Teichsaal ist wieder ein Saal! Jetzt kann ich dir auch alles über Moosrücken erzählen. Ins große Becken gehört nämlich eine Legende.', coins: 160, hints: 1 }],
    chat: ['Schlaf ruhig mal aus. Die Fische laufen dir nicht weg. Sie schwimmen höchstens.', 'Ich habe die Scheiben geputzt. Alle. Mein Rücken weiß es noch.', 'Mein Großvater hat das Aquarium gebaut. Er konnte selbst nicht schwimmen.'],
    legend: 'Moosrücken im großen Becken! Mein Großvater hat ihn sein Leben lang gesucht.' },
  see: { name: 'Bruno', role: 'Bootsverleiher', char: LOOK({ hat: 'captain', hatC: '#2f4f86', beard: 'mustache', hairC: '#5a3a22', top: 'stripes', topC: '#34507e', pantsC: '#8a7a5a', build: 'strong', skin: '#d09468' }),
    hello: ['Ahoi! Bruno, Bootsverleih. Das Ruderboot da drüben darfst du nehmen, kostet nichts.', 'Frieda hat schon von dir erzählt. Für den Seesaal helfe ich gern mit. Ich kenne hier jede Schilfkante.'],
    q: [{ k: 'species', ids: ['perch'], need: 3, text: '3 Barsche fangen', ask: 'Ohne Barsche kein See. Drei Stück, und der Saal hat seine Streifen.', done: 'Schau, wie die sich aufplustern. Richtige Angeber!', coins: 110, baits: { spinner: 3 } },
      { k: 'big', id: 'pike', len: 60, need: 1, text: 'Hecht ab 60 cm fangen', ask: 'Ein Hecht frisst mir ständig die Köder weg. Hol ihn raus, aber unter 60 Zentimetern zählt nicht.', done: 'Der Bursche! Jetzt frisst er auf Friedas Kosten.', coins: 190, baits: { deadbait: 4 } },
      { k: 'hall', need: 6, text: '6 Arten für den Seesaal', ask: 'Der Seesaal hat neun Plätze. Bring sechs Arten zusammen, dann verrate ich dir, wo der Graf jagt.', done: 'Sechs Arten, und alle munter. Abgemacht ist abgemacht: Ich erzähle dir vom Grafen.', coins: 260, hints: 1 }],
    chat: ['Auf dem Wasser beißen sie besser. Oder man merkt nur nicht, wie die Zeit vergeht.', 'Wenn es abends still wird, hörst du den Grafen schmatzen. Ehrlich.', 'Ein Boot ohne Loch ist schon fast eine Yacht.'],
    legend: 'Du hast den Grafen gefangen? Die Enten feiern seit gestern.' },
  fluss: { name: 'Mara', role: 'Fliegenfischerin', char: LOOK({ hair: 'pony', hairC: '#a8432c', hat: 'cap', hatC: '#3f6f4a', top: 'plaid', topC: '#3a8a8a', over: 'vest', overC: '#6f7a4a', build: 'slim', head: 1.28, bag: 'basket' }),
    hello: ['Pst, nicht so laut auftreten. Fische hören mit dem Bauch.', 'Ich bin Mara. Am Fluss zählt Gefühl, nicht Kraft. Zeig mir, dass du das draufhast, dann helfe ich dir mit dem Flusssaal.'],
    q: [{ k: 'perfect', need: 3, text: '3-mal perfekt anschlagen', ask: 'Schlag dreimal genau in dem Moment an, in dem die Pose abtaucht. Nicht früher, nicht später.', done: 'Sauber. So angelt jemand, der zuhört.', coins: 200, baits: { feather: 4 } },
      { k: 'species', ids: ['barbel'], need: 1, text: 'Eine Barbe fangen', ask: 'In der Strömung am Grund stehen die Barben. Die ziehen, als hingen sie an einem Traktor. Hol mir eine.', done: 'Spürst du deine Arme noch? Gut, dann war es eine echte Barbe.', coins: 280, baits: { boilie: 5 } },
      { k: 'hall', need: 5, text: '5 Arten für den Flusssaal', ask: 'Der Flusssaal hat eine echte Strömung, die habe ich selbst eingebaut. Mir fehlen fünf Arten, die sie mögen.', done: 'Sie stehen alle mit dem Kopf gegen die Strömung. Genau so muss das. Jetzt hör gut zu, es geht um den Eisernen.', coins: 380, hints: 1 }],
    chat: ['Hinter den Steinen ist es ruhig. Da würde ich auch wohnen, wenn ich ein Fisch wäre.', 'Regen ist kein schlechtes Wetter. Regen ist Futter von oben.', 'Mein längster Drill hat vierzig Minuten gedauert. Es war ein Fahrrad.'],
    legend: 'Der Eiserne. Ich habe drei Ruten an ihn verloren. Und du schenkst ihm ein Zuhause.' },
  nebelmoor: { name: 'Knut', role: 'Moorgänger', char: LOOK({ hat: 'beanie', hatC: '#33363f', beard: 'long', hairC: '#c9c4bb', eyes: 'stern', top: 'rain', topC: '#5a4a7a', pantsC: '#33363f', bootC: '#23262e', bag: 'pack' }),
    hello: ['Bleib auf den Bohlen. Wer hier danebentritt, kommt erst in tausend Jahren wieder raus. Gut erhalten, immerhin.', 'Knut. Ich passe auf das Moor auf. Oder das Moor auf mich, so genau weiß das keiner mehr.'],
    q: [{ k: 'phase', phase: 'night', need: 3, text: '3 Fische in der Nacht fangen', ask: 'Am Tag ist hier nichts los. Komm nachts wieder und fang drei Fische. Nimm Licht mit.', done: 'Du lebst noch. Und drei Fische hast du auch. Respekt.', coins: 320, baits: { worm: 12 } },
      { k: 'species', ids: ['eel'], need: 2, text: '2 Aale fangen', ask: 'Im Nachthaus fehlen die Aale. Zwei Stück. Wurm auf den Grund legen, wenn es dunkel ist.', done: 'Glitschig wie eine Ausrede. Die zwei werden sich gut verstehen.', coins: 380, baits: { deadbait: 6 } },
      { k: 'hall', need: 3, text: '3 Arten für das Nachthaus', ask: 'Das Nachthaus mag ich am liebsten. Kein Licht, keine Fragen. Drei Arten noch, dann erzähle ich dir, was hier nachts vorbeizieht.', done: 'Schön finster. So, und jetzt dreh dich nicht um, während ich dir von Nachtschatten erzähle.', coins: 460, hints: 1 }],
    chat: ['Hast du das auch gehört? Nein? Dann war da auch nichts.', 'Nebel ist bloß eine Wolke, die keine Lust mehr hatte.', 'Ich zähle nachts die Frösche. Einer fehlt immer.'],
    legend: 'Nachtschatten ist weg aus meinem Moor. Ich schlafe seitdem viel schlechter.' },
  nordsee: { name: 'Fiete', role: 'Alter Fischer', char: LOOK({ hat: 'beanie', hatC: '#b83a34', beard: 'full', hairC: '#c9c4bb', top: 'rain', topC: '#e2b52e', pantsC: '#3a4a68', bootC: '#c9a03a', build: 'strong', skin: '#e8b48c' }),
    hello: ['Moin.', 'Fiete. Fünfzig Jahre auf See, jetzt steh ich hier und guck, ob sie noch da ist. Is sie.', 'Frieda ihr Aquarium? Da war ich als Junge. Für den Nordseesaal helf ich dir.'],
    q: [{ k: 'species', ids: ['herring'], need: 4, text: '4 Heringe fangen', ask: 'Hering is der Anfang von allem. Bring vier, allein werden die traurig.', done: 'Jo. Das is ein Schwarm. Ein kleiner, aber ein Schwarm.', coins: 380, baits: { lugworm: 10 } },
      { k: 'smoke', need: 3, text: '3 Fische räuchern', ask: 'Fisch verdirbt, wenn du trödelst. Häng drei in den Räucherofen. Das hab ich schon als Kind gelernt.', done: 'Riechst du das? So roch meine ganze Kindheit.', coins: 450, baits: { lugworm: 10 } },
      { k: 'hall', need: 5, text: '5 Arten für den Nordseesaal', ask: 'Acht Arten passen in den Nordseesaal. Fünf davon, dann schnack ich mal über den Störtebeker.', done: 'Fein. So, Störtebeker. Setz dich, das dauert.', coins: 600, hints: 1 }],
    chat: ['Jo.', 'Wind kommt. Oder er geht. Eins von beiden.', 'Ein Boot ohne Sprit is ein sehr nasser Spaziergang. Guck auf deinen Tank.'],
    legend: 'Störtebeker. Mit meinem Haken im Maul, von 1974. Ich glaub, ich muss mich setzen.' },
  bergsee: { name: 'Resi', role: 'Hüttenwirtin', char: LOOK({ hair: 'pony', hairC: '#e3bd62', hat: 'none', top: 'plaid', topC: '#b0402f', over: 'overall', overC: '#7a4a32', pantsC: '#6a4a30', head: 1.28 }),
    hello: ['Grüß dich! Bist du wirklich zu Fuß hier rauf? Setz dich, trink was.', 'Ich bin die Resi. Für den Bergsaal brauchen wir Fische, die es kalt mögen. Davon habe ich einen ganzen See voll.'],
    q: [{ k: 'species', ids: ['browntrout', 'rainbowtrout'], need: 3, text: '3 Forellen fangen', ask: 'Drei Forellen, egal ob Bach oder Regenbogen. Und bitte lebend, nicht in Butter.', done: 'Prächtig! Schau, wie die Punkte leuchten.', coins: 480, baits: { spinner: 5 } },
      { k: 'species', ids: ['char', 'brooktrout'], need: 2, text: '2 Saiblinge fangen', ask: 'Jetzt die Saiblinge. Die stehen tief, also wirf weit hinaus.', done: 'Mit dem roten Bauch sehen sie aus wie im Sonntagskleid.', coins: 600, baits: { feather: 6 } },
      { k: 'hall', need: 4, text: 'Alle 4 Arten für den Bergsaal', ask: 'Vier Plätze hat der Bergsaal. Machen wir ihn ganz voll, ja? Dann erzähle ich dir vom Firngeist.', done: 'Der erste volle Saal! Ich habe Gipfelschnaps aufgemacht. Für dich gibt es die Geschichte vom Firngeist.', coins: 800, hints: 1 }],
    chat: ['Hier oben ist die Luft so dünn, dass sogar die Sorgen schnaufen.', 'Wenn die Gipfel rosa werden, sei schon am Wasser.', 'Der Stein da drüben ist 200 Millionen Jahre alt. Und hat noch nie gedrängelt.'],
    legend: 'Der Firngeist schwimmt jetzt bei Frieda. Ich habe ihn für ein Märchen gehalten.' },
  ostsee: { name: 'Ada', role: 'Meeresforscherin', char: LOOK({ hair: 'curly', hairC: '#2a2018', eyes: 'glasses', top: 'rain', topC: '#3a8a8a', pantsC: '#33363f', skin: '#7c4c30', head: 1.26, bag: 'pack' }),
    hello: ['Oh, hallo! Warte kurz, ich zähle gerade Wellen. Achthundertzwölf. Gut, jetzt habe ich Zeit.', 'Ada, Meeresforscherin. Hier mischen sich Süßwasser und Salzwasser, darum leben Hecht und Hering in derselben Bucht. Ist das nicht verrückt?'],
    q: [{ k: 'kilo', need: 10, text: 'Zusammen 10 kg Fisch fangen', ask: 'Für meine Studie brauche ich Gewichte. Fang zusammen zehn Kilo Fisch, ich schreibe alles mit.', done: 'Wunderbare Daten! Ich rahme mir die Tabelle ein.', coins: 620, baits: { lure: 5 } },
      { k: 'streak', need: 6, text: '6 Fische hintereinander, ohne einen zu verlieren', ask: 'Jetzt ein Versuch: sechs Fische nacheinander, ohne dass dir einer entwischt. Rein wissenschaftlich natürlich.', done: 'Sechs von sechs. Das glaubt mir im Institut kein Mensch.', coins: 760, baits: { boilie: 8 } },
      { k: 'hall', need: 4, text: '4 Arten für den Ostseesaal', ask: 'Der Ostseesaal wird mein Liebling. Vier Arten, dann zeige ich dir meine Notizen über die Kreidekönigin.', done: 'Vollkommen! Hier, meine Notizen. Die Kreidekönigin gibt es wirklich, ich habe sie zweimal gesehen.', coins: 1000, hints: 1 }],
    chat: ['Wusstest du, dass Schollen nach rechts schielen? Flundern meistens auch.', 'Das Wasser der Ostsee braucht rund dreißig Jahre, bis es einmal ausgetauscht ist.', 'Ich habe einen Stein mit Loch gefunden. Das bringt Glück. Sagt die Wissenschaft nicht, sage ich.'],
    legend: 'Die Kreidekönigin aus der Nähe! Ich habe vor der Scheibe geweint. Nur ein bisschen.' }
};
export const ORDER = ['waldteich', 'see', 'fluss', 'nebelmoor', 'nordsee', 'bergsee', 'ostsee'];
export function initFolk(save) { save.folk = save.folk && typeof save.folk === 'object' ? save.folk : {}; return save.folk; }
export const stateOf = (save, id) => save.folk[id] || (save.folk[id] = { met: 0, n: 0, have: 0, on: 0 });
export const questOf = (save, id) => { const s = save.folk[id]; return s && s.on ? PEOPLE[id].q[s.n] || null : null; };
export const questHave = (save, id) => { const q = questOf(save, id); return !q ? 0 : q.k === 'hall' ? Math.min(q.need, hallHave(save, hallById(id))) : Math.min(q.need, save.folk[id].have); };
export const questReady = (save, id) => { const q = questOf(save, id); return !!q && questHave(save, id) >= q.need; };
export const folkDone = (save, id) => (save.folk[id]?.n || 0) >= PEOPLE[id].q.length;
export const questsDone = save => ORDER.reduce((s, id) => s + Math.min(3, save.folk[id]?.n || 0), 0);
/* Fang oder Ereignis an alle laufenden Aufgaben geben. Rückgabe: Bewohner, deren Aufgabe gerade fertig wurde */
export function feedFolk(save, ev) {
  const out = []; for (const id of ORDER) {
    const q = questOf(save, id), s = save.folk[id]; if (!q || s.told) continue; const c = ev.fish; let n = 0;
    if (q.k === 'streak') { if (ev.streak != null) s.have = ev.streak; } else if (q.k === 'perfect') n = ev.perfect ? 1 : 0; else if (q.k === 'smoke') n = ev.smoke || 0;
    else if (c) { if (q.k === 'species' && q.ids.includes(c.id)) n = 1; if (q.k === 'big' && c.id === q.id && c.len >= q.len) n = 1; if (q.k === 'star2' && ev.tier >= 1) n = 1; if (q.k === 'phase' && ev.phase === q.phase) n = 1; if (q.k === 'kilo') n = Math.round(c.weight / 100) / 10; if (q.k === 'kinds') { s.seen = s.seen || []; if (!s.seen.includes(c.id)) { s.seen.push(c.id); n = 1; } } }
    s.have = Math.round((s.have + n) * 10) / 10; if (questReady(save, id)) { s.told = 1; out.push(id); } } return out;
}
export const questCount = (save, id) => { const q = questOf(save, id), h = questHave(save, id); return q.k === 'kilo' ? `${h.toLocaleString('de-DE')} / ${q.need} kg` : `${h} / ${q.need}`; };
/* Welche Art fehlt hier noch, und womit beißt sie am ehesten? */
const WHEN = { dawn: 'früh am Morgen', day: 'am Tag', dusk: 'am Abend', night: 'in der Nacht' };
export function missingTip(save, m, { stars = 0, season = 'summer', rnd = Math.random } = {}) {
  const best = {}; for (const b of BAITS) { if ((GEAR.bait[b.id]?.stars || 0) > stars && !(save.baits[b.id] > 0)) continue; for (const phase of Object.keys(WHEN)) for (const depth of [1.4, 3.2]) for (const nearReeds of [false, true]) { const L = speciesWeights({ species: m.species, waterType: m.waterType, bait: b.id, phase, season, weather: 'sun', depth, current: m.waterType === 'river', nearReeds }), sum = L.reduce((q, x) => q + x[1], 0) || 1; for (const [f, w] of L) if (!save.counts[f.id] && w / sum > (best[f.id]?.p || 0)) best[f.id] = { p: w / sum, b, phase, depth, nearReeds }; } }
  const L = Object.entries(best).sort((a, b) => b[1].p - a[1].p).slice(0, 4); if (!L.length) return null; const [id, t] = L[Math.floor(rnd() * L.length)], where = t.depth > 3 ? 'weit draußen im Tiefen' : t.nearReeds && m.waterType !== 'sea' ? 'dicht am Schilf' : 'nicht zu weit vom Ufer';
  return { id, text: `Dir fehlt noch: ${FISH_BY_ID[id].name}. Nimm ${t.b.name} und versuch es ${WHEN[t.phase]}, ${where}.` };
}
/* Was der Bewohner gerade rät: Legende, fehlende Art oder ein Spruch */
export function tipFor(save, m, opt = {}) {
  const P = PEOPLE[m.id], l = legendOf(m.id), got = (save.legends || {})[m.id], r = (opt.rnd || Math.random)(), h = hintCount(save, m); if (got && !save.folk[m.id].leg) { save.folk[m.id].leg = 1; return P.legend; }
  if (!got && h > 0 && r < 0.45) return `${l.name}? ${l.hints[Math.floor((opt.rnd || Math.random)() * h)]}`; const t = missingTip(save, m, opt); if (t && r < 0.88) return t.text; return P.chat[Math.floor((opt.rnd || Math.random)() * P.chat.length)];
}
