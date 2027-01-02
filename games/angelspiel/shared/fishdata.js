// Angelspiel – Fische, Köder, Ruten, Level und Drill-Logik (ohne three.js, auch in Node testbar)

import { CRABS, CRAB_ATLAS } from './crabs.js';
import { MORE_FISH } from './fishmore.js';

/* Köder: lvl = ab welchem Level freigeschaltet */
export const BAITS = [
  { id: 'bread',    name: 'Brot',        lvl: 1, desc: 'Weiche Brotflocke am einfachen Haken. Mögen viele Friedfische.', color: '#e9d8b0' },
  { id: 'corn',     name: 'Mais',        lvl: 2, desc: 'Süß und gelb. Karpfen, Schleien und Karauschen lieben ihn.', color: '#f2c935' },
  { id: 'maggot',   name: 'Made',        lvl: 3, desc: 'Der Allrounder. Fast jeder Fisch probiert sie.', color: '#f3ead6' },
  { id: 'worm',     name: 'Wurm',        lvl: 4, desc: 'Lockt Barsche, Schleien und nachts Aale.', color: '#b8555a' },
  { id: 'dough',    name: 'Teig',        lvl: 5, desc: 'Selbst geknetet, mit Vanille. Für größere Friedfische.', color: '#e7c08b' },
  { id: 'lure',     name: 'Gummifisch',  lvl: 6, desc: 'Kunstköder für Raubfische wie Barsch und Hecht.', color: '#7ad36b' },
  { id: 'spinner',  name: 'Spinner',     lvl: 7, desc: 'Blinkendes Metallblatt. Reizt Forelle, Barsch und Döbel.', color: '#d9dde3' },
  { id: 'boilie',   name: 'Boilie',      lvl: 8, desc: 'Harte Kugel für kapitale Karpfen.', color: '#c9733d' },
  { id: 'deadbait', name: 'Köderfisch',  lvl: 9, desc: 'Ein kleiner Fisch am Grund. Für Hecht, Zander und Wels.', color: '#9fb4c2' },
  { id: 'lugworm',  name: 'Wattwurm',    lvl: 5, desc: 'Frisch aus dem Watt gegraben. Plattfische können nicht widerstehen.', color: '#8a4a3a' },
  { id: 'feather',  name: 'Heringsvorfach', lvl: 5, desc: 'Bunte Federn an kleinen Haken. Für Hering und Makrele.', color: '#6ad0d8' }
];

/* Ruten: range = maximale Wurfweite (m), strength = wie viel Spannung die Schnur verträgt */
export const RODS = [
  { id: 'bamboo', name: 'Bambusrute',    lvl: 1,  range: 9,  strength: 1.0,  reel: 1.0,  desc: 'Leicht und ehrlich. Für den Anfang genau richtig.' },
  { id: 'tele',   name: 'Teleskoprute',  lvl: 3,  range: 14, strength: 1.25, reel: 1.15, desc: 'Weiter werfen, kräftigere Schnur.' },
  { id: 'ice',    name: 'Eisangel',      lvl: 4,  range: 3,  strength: 1.1,  reel: 1.0,  desc: 'Kurz und handlich – zum Angeln durchs Eisloch.' },
  { id: 'spin',   name: 'Spinnrute',     lvl: 6,  range: 18, strength: 1.5,  reel: 1.3,  desc: 'Schnelle Rolle für Raubfische.' },
  { id: 'feeder', name: 'Feederrute',    lvl: 7,  range: 20, strength: 1.6,  reel: 1.1,  desc: 'Feine Spitze, weiter Wurf. Gut in der Strömung.' },
  { id: 'carp',   name: 'Karpfenrute',   lvl: 8,  range: 22, strength: 2.0,  reel: 1.2,  desc: 'Hält auch kapitalen Fischen stand.' }
];

export const PHASES = { dawn: 'Morgendämmerung', day: 'Tag', dusk: 'Abenddämmerung', night: 'Nacht' };
export const SEASONS = { spring: 'Frühling', summer: 'Sommer', autumn: 'Herbst', winter: 'Winter' };
export const WATER_NAMES = { puddle: 'Tümpel', pond: 'Teich', lake: 'See', river: 'Fluss', sea: 'Meer', alpine: 'Bergsee' };

/* Fischarten. len in cm (fangbare Spanne), Gewicht in g = a * L^b (Längen-Gewichts-Beziehung)
   rare: Grundhäufigkeit, fight: Kampfkraft, xp: Erfahrung, value: Münzen pro kg
   waters: Gewässertypen, habitat: shallow | deep | any | current, reeds: Bonus nahe Schilf
   times / seasons: Beißlaune 0..2 je Tageszeit / Jahreszeit, ice: beißt unter Eis
   bait: Vorliebe 0..1 je Köder, look: Aussehen für drawFish, enc: Texte fürs Fischlexikon */
const T = (dawn, day, dusk, night) => ({ dawn, day, dusk, night });
const S = (spring, summer, autumn, winter) => ({ spring, summer, autumn, winter });

export const FISH = [
  /* ---------------- Weißfische ---------------- */
  { id: 'roach', name: 'Rotauge', latin: 'Rutilus rutilus', family: 'Weißfische (Leuciscidae)',
    len: [10, 35], a: 0.0105, b: 3.05, rare: 30, fight: 0.35, xp: 10, value: 4, habitat: 'any', reeds: 1.1,
    waters: ['puddle', 'pond', 'lake', 'river'], times: T(1.3, 1.0, 1.3, 0.4), seasons: S(1.1, 1.0, 1.2, 0.6), ice: true,
    maxCm: 50, recordCm: 50, recordKg: 2,
    bait: { bread: 0.9, corn: 0.6, maggot: 1, worm: 0.5, dough: 0.8 },
    look: { h: 0.34, back: '#4a5f72', side: '#c9d2d8', belly: '#f1f3f2', fin: '#e0693e', eye: '#d84a3a', pattern: 'scales' },
    info: 'Einer der häufigsten Fische in Teichen und Seen. Erkennbar am roten Auge.',
    enc: { text: 'Das Rotauge ist der Alltagsfisch fast jedes Gewässers: Es lebt in Teichen, Seen und ruhigen Flüssen und zieht oft in großen Schwärmen umher. Sein sicherstes Erkennungszeichen ist die rote Iris. Gefressen wird fast alles, was klein genug ist – vom Wasserfloh bis zum Algenpolster. Für viele Angler ist es der allererste Fisch am Haken.',
      lebensraum: 'Stehende und langsam fließende Gewässer aller Art, vom Dorfteich bis zum großen See.',
      nahrung: 'Plankton, Insektenlarven, kleine Schnecken, Algen und Pflanzenteile.',
      laichzeit: 'April bis Mai, die Eier kleben an Pflanzen im Flachwasser.',
      verbreitung: 'Fast ganz Europa bis nach Westsibirien.',
      tipp: 'Made oder Brot, am besten morgens und abends am Schilfrand. Beißt sogar unter dem Eis.',
      fakten: ['Beim Rotauge sitzt die Rückenflosse genau über den Bauchflossen – bei der Rotfeder dahinter.', 'Ein Schwarm kann Hunderte Tiere zählen.', 'Wichtige Beute für Hecht, Zander und Barsch.'] } },

  { id: 'rudd', name: 'Rotfeder', latin: 'Scardinius erythrophthalmus', family: 'Weißfische (Leuciscidae)',
    len: [12, 35], a: 0.0125, b: 3.0, rare: 20, fight: 0.35, xp: 12, value: 4, habitat: 'shallow', reeds: 1.8,
    waters: ['puddle', 'pond', 'lake'], times: T(1.2, 1.2, 1.2, 0.3), seasons: S(1.0, 1.3, 0.9, 0.2), ice: false,
    maxCm: 50, recordCm: 50, recordKg: 2,
    bait: { bread: 0.85, corn: 0.7, maggot: 0.8, worm: 0.4, dough: 0.6 },
    look: { h: 0.36, back: '#6a6a3a', side: '#d8bf72', belly: '#f2e6c0', fin: '#e8322e', eye: '#e5a33a', pattern: 'scales' },
    info: 'Hält sich gern zwischen Schilf und Seerosen auf. Leuchtend rote Flossen.',
    enc: { text: 'Die Rotfeder ist ein Fisch der Wasseroberfläche: Ihr Maul zeigt schräg nach oben, so schnappt sie Insekten direkt vom Wasserspiegel. Sie liebt warme, pflanzenreiche Ufer und steht gern zwischen Seerosen und Schilf. Ihre Flossen leuchten kräftig rot, der Körper schimmert messinggolden. Im Hochsommer frisst sie auch viele weiche Wasserpflanzen.',
      lebensraum: 'Flache, warme und krautreiche Teiche und Seeufer.',
      nahrung: 'Anfliegende Insekten, Larven, Plankton und zarte Wasserpflanzen.',
      laichzeit: 'April bis Juni, an Wasserpflanzen.',
      verbreitung: 'Europa nördlich von Alpen und Pyrenäen bis zum Kaspischen Meer.',
      tipp: 'Brot oder Mais flach am Schilf, am besten an warmen Sommertagen.',
      fakten: ['Die Rückenflosse sitzt deutlich hinter den Bauchflossen.', 'Kreuzt sich gelegentlich mit Rotauge oder Brasse.'] } },

  { id: 'bream', name: 'Brasse', latin: 'Abramis brama', family: 'Weißfische (Leuciscidae)',
    len: [25, 65], a: 0.0098, b: 3.12, rare: 6, fight: 0.5, xp: 26, value: 3, habitat: 'deep', reeds: 1,
    waters: ['pond', 'lake', 'river'], times: T(1.3, 0.7, 1.4, 1.1), seasons: S(0.9, 1.3, 1.0, 0.3), ice: true,
    maxCm: 82, recordCm: 82, recordKg: 9,
    bait: { bread: 0.4, corn: 0.6, maggot: 0.8, worm: 0.7, dough: 0.8, boilie: 0.15 },
    look: { h: 0.48, back: '#4a4a3a', side: '#b8a882', belly: '#e9e0c8', fin: '#6a6152', eye: '#2a2a20', pattern: 'scales' },
    info: 'Sehr hochrückig und flach. Zieht in Gruppen über den Grund.',
    enc: { text: 'Die Brasse, vielerorts auch Blei oder Brachse genannt, ist hochrückig und seitlich stark abgeflacht. Mit ihrem rüsselartig vorstülpbaren Maul wühlt sie im Schlamm nach Würmern und Larven – aufsteigende Bläschen verraten oft einen fressenden Trupp. Junge Brassen glänzen silbrig, alte werden bronzefarben. Sie ziehen meist in größeren Gruppen umher.',
      lebensraum: 'Nährstoffreiche Seen, Teiche und langsame Unterläufe von Flüssen.',
      nahrung: 'Zuckmückenlarven, Würmer, Kleinkrebse und Plankton.',
      laichzeit: 'Mai bis Juni, oft laut plätschernd im flachen Krautwasser.',
      verbreitung: 'Europa nördlich von Alpen und Pyrenäen bis zum Ural.',
      tipp: 'Made, Teig oder Mais am Grund an tiefen Stellen. Abends und nachts am besten.',
      fakten: ['Männchen bekommen zur Laichzeit kleine weiße Knötchen am Kopf.', 'Ein Flussabschnitt ist nach ihr benannt: die Brachsenregion.', 'Je älter, desto hochrückiger.'] } },

  { id: 'silverbream', name: 'Güster', latin: 'Blicca bjoerkna', family: 'Weißfische (Leuciscidae)',
    len: [12, 30], a: 0.011, b: 3.1, rare: 10, fight: 0.35, xp: 12, value: 3, habitat: 'any', reeds: 1.1,
    waters: ['pond', 'lake', 'river'], times: T(1.2, 0.9, 1.3, 0.7), seasons: S(1.0, 1.2, 1.0, 0.4), ice: false,
    maxCm: 36, recordCm: 36, recordKg: 1.2,
    bait: { bread: 0.5, corn: 0.4, maggot: 1, worm: 0.6, dough: 0.6 },
    look: { h: 0.46, back: '#56606a', side: '#cdd3d6', belly: '#f2f2ee', fin: '#b9744e', eye: '#2a2a28', pattern: 'scales' },
    info: 'Wie eine kleine Brasse, aber mit rötlichen Flossenansätzen.',
    enc: { text: 'Die Güster sieht aus wie eine kleine Brasse, bleibt aber deutlich kleiner und hat größere Augen. Sicher erkennt man sie an den rötlichen Ansätzen der Brust- und Bauchflossen. Sie lebt in Schwärmen am Grund und ist in vielen Gewässern sehr häufig. Exemplare über 30 cm sind schon selten.',
      lebensraum: 'Seen, Teiche, Altarme und langsam fließende Flüsse.',
      nahrung: 'Insektenlarven, Schnecken, kleine Muscheln und Pflanzenteile.',
      laichzeit: 'Mai bis Juni, in flachen, pflanzenreichen Zonen.',
      verbreitung: 'Mittel- und Osteuropa bis zum Kaspischen Meer.',
      tipp: 'Made am Grund – an trüben Sommerabenden beißen oft ganze Schwärme.',
      fakten: ['Wird oft mit jungen Brassen verwechselt.', 'Legt ihre Eier in mehreren Portionen ab.'] } },

  { id: 'bleak', name: 'Ukelei', latin: 'Alburnus alburnus', family: 'Weißfische (Leuciscidae)',
    len: [8, 18], a: 0.0065, b: 3.15, rare: 18, fight: 0.15, xp: 6, value: 5, habitat: 'shallow', reeds: 0.9,
    waters: ['lake', 'river'], times: T(1.0, 1.4, 1.1, 0.1), seasons: S(0.8, 1.4, 0.9, 0.2), ice: false,
    maxCm: 25, recordCm: 25, recordKg: 0.1,
    bait: { bread: 0.6, maggot: 1, dough: 0.3 },
    look: { h: 0.24, back: '#4f6a78', side: '#dfe6ea', belly: '#f6f7f6', fin: '#c4c9c4', eye: '#2a2a2a', pattern: 'none', long: true },
    info: 'Schlanker Silberfisch dicht unter der Oberfläche.',
    enc: { text: 'Der Ukelei ist ein schlanker, silbrig glänzender Schwarmfisch, der dicht unter der Oberfläche lebt. Er schnappt nach allem, was aufs Wasser fällt, und springt dabei manchmal heraus. Als Speisefisch ist er wenig gefragt, als Futter für Raubfische aber enorm wichtig. Früher stellte man aus seinen Schuppen künstlichen Perlglanz her.',
      lebensraum: 'Offenes Wasser von Seen und Flüssen, immer nahe der Oberfläche.',
      nahrung: 'Plankton, Anflug und kleine Insekten.',
      laichzeit: 'April bis Juni, im Flachwasser über Kies oder Pflanzen.',
      verbreitung: 'Europa nördlich von Alpen und Pyrenäen bis zum Kaspischen Meer.',
      tipp: 'Made oder ein Krümel Brot flach an der Oberfläche, tagsüber im Sommer. Beißt schnell und oft.',
      fakten: ['Aus seinen Schuppen wurde „Perlessenz“ für Kunstperlen gewonnen.', 'Steht im Sommer oft in riesigen Schwärmen an der Oberfläche.'] } },

  { id: 'chub', name: 'Döbel', latin: 'Squalius cephalus', family: 'Weißfische (Leuciscidae)',
    len: [20, 60], a: 0.0105, b: 3.05, rare: 8, fight: 0.75, xp: 28, value: 4, habitat: 'current', reeds: 1.1,
    waters: ['lake', 'river'], times: T(1.3, 1.0, 1.3, 0.6), seasons: S(1.0, 1.2, 1.1, 0.7), ice: false,
    maxCm: 80, recordCm: 80, recordKg: 8,
    bait: { bread: 0.8, corn: 0.4, maggot: 0.7, worm: 0.6, dough: 0.6, spinner: 0.7, lure: 0.3 },
    look: { h: 0.3, back: '#3f4f4a', side: '#b9bfae', belly: '#eeeee4', fin: '#c8643a', eye: '#c9a24a', pattern: 'bigscales', long: true },
    info: 'Kräftiger Flussfisch mit breitem Kopf. Frisst fast alles.',
    enc: { text: 'Der Döbel ist ein kräftiger Flussfisch mit breitem Kopf und großem Maul. Die dunkel umrandeten Schuppen ergeben ein netzartiges Muster auf den Flanken. Er ist ein echter Allesfresser: Kirschen, Brot, Insekten und kleine Fische landen gleichermaßen im Maul. Große Döbel sind sehr scheu und misstrauisch.',
      lebensraum: 'Bäche und Flüsse von der Forellen- bis zur Brachsenregion, auch große Seen.',
      nahrung: 'Insekten, Würmer, Krebse, Früchte, Pflanzen und kleine Fische.',
      laichzeit: 'April bis Juni, über Kiesgrund in der Strömung.',
      verbreitung: 'Fast ganz Europa bis Kleinasien.',
      tipp: 'Brot oder Spinner in der Strömung, morgens und abends. Beißt auch im Winter.',
      fakten: ['In Süddeutschland und Österreich heißt er Aitel.', 'Seine Afterflosse ist nach außen gewölbt – beim ähnlichen Hasel nach innen.'] } },

  { id: 'ide', name: 'Aland', latin: 'Leuciscus idus', family: 'Weißfische (Leuciscidae)',
    len: [25, 65], a: 0.0115, b: 3.05, rare: 5, fight: 0.7, xp: 30, value: 6, habitat: 'any', reeds: 1.1,
    waters: ['lake', 'river'], times: T(1.3, 0.9, 1.3, 0.6), seasons: S(1.3, 1.0, 1.1, 0.6), ice: false,
    maxCm: 85, recordCm: 85, recordKg: 6,
    bait: { bread: 0.6, corn: 0.5, maggot: 0.8, worm: 0.8, dough: 0.5, spinner: 0.3 },
    look: { h: 0.36, back: '#4a5566', side: '#c3c8cc', belly: '#efefe9', fin: '#d6704a', eye: '#d9c46a', pattern: 'scales' },
    info: 'Hochrückiger Weißfisch großer Flüsse. Zuchtform: die Goldorfe.',
    enc: { text: 'Der Aland ist ein hochrückiger, kräftiger Weißfisch der großen Flüsse und Seen. Seine Flanken sind silbrig, Bauch- und Afterflossen oft rötlich. Im Frühjahr zieht er in Schwärmen flussaufwärts zu den Laichplätzen. Seine goldene Zuchtform, die Goldorfe, schwimmt in vielen Gartenteichen.',
      lebensraum: 'Größere Flüsse und Seen, sogar das Brackwasser der Ostsee.',
      nahrung: 'Insekten, Schnecken, Würmer, Krebse und kleine Fische.',
      laichzeit: 'März bis Mai, an Kies- oder Pflanzenstellen.',
      verbreitung: 'Nord-, Mittel- und Osteuropa bis Sibirien.',
      tipp: 'Wurm oder Made im Fluss, morgens und abends. Im Frühjahr besonders beißfreudig.',
      fakten: ['Die Goldorfe ist eine Zuchtform des Alands.', 'Wird regional auch Nerfling oder Orfe genannt.'] } },

  { id: 'dace', name: 'Hasel', latin: 'Leuciscus leuciscus', family: 'Weißfische (Leuciscidae)',
    len: [12, 28], a: 0.0095, b: 3.05, rare: 10, fight: 0.3, xp: 12, value: 5, habitat: 'current', reeds: 1,
    waters: ['river'], times: T(1.2, 1.1, 1.2, 0.3), seasons: S(1.0, 1.1, 1.1, 0.7), ice: false,
    maxCm: 30, recordCm: 30, recordKg: 0.5,
    bait: { bread: 0.5, maggot: 1, worm: 0.4 },
    look: { h: 0.27, back: '#4d5d6a', side: '#cfd6da', belly: '#f3f4f2', fin: '#d3c7a6', eye: '#d8c55a', pattern: 'scales', long: true },
    info: 'Flinker Schwarmfisch klarer, fließender Gewässer.',
    enc: { text: 'Der Hasel ist ein schlanker, flinker Schwarmfisch klarer Fließgewässer. Er ähnelt einem jungen Döbel, hat aber einen kleineren Kopf und eine nach innen gebogene Afterflosse. Gern steht er in der Strömung und schnappt Insekten an der Oberfläche. Schon sehr früh im Jahr, wenn das Wasser noch kalt ist, laicht er.',
      lebensraum: 'Klare, sauerstoffreiche Bäche und Flüsse mit Kiesgrund.',
      nahrung: 'Insekten und deren Larven, Anflug und kleine Krebse.',
      laichzeit: 'März bis April, über Kiesbänken.',
      verbreitung: 'Europa nördlich der Alpen bis Sibirien.',
      tipp: 'Made in der Strömung, tagsüber. Bleibt auch im Herbst aktiv.',
      fakten: ['Einer der frühesten Laicher unter den Weißfischen.', 'Wird selten länger als 30 cm.'] } },

  { id: 'nase', name: 'Nase', latin: 'Chondrostoma nasus', family: 'Weißfische (Leuciscidae)',
    len: [25, 50], a: 0.0095, b: 3.05, rare: 5, fight: 0.6, xp: 26, value: 5, habitat: 'current', reeds: 0.8,
    waters: ['river'], times: T(1.0, 1.3, 1.0, 0.2), seasons: S(1.2, 1.1, 0.9, 0.4), ice: false,
    maxCm: 50, recordCm: 50, recordKg: 2,
    bait: { bread: 0.4, maggot: 0.8, worm: 0.3, dough: 0.5 },
    look: { h: 0.28, back: '#47535a', side: '#bfc6c8', belly: '#ecebe4', fin: '#d77a48', eye: '#c9b46a', pattern: 'scales', long: true, snout: true },
    info: 'Schabt mit harter Lippe Algen von den Steinen.',
    enc: { text: 'Die Nase verdankt ihren Namen der vorspringenden, stumpfen Schnauze. Ihr Maul sitzt unten und trägt eine scharfe Hornkante, mit der sie Algenbeläge von Steinen schabt. Im Frühjahr ziehen große Schwärme zu kiesigen Laichplätzen. Durch Wehre und verbaute Flüsse ist sie vielerorts selten geworden.',
      lebensraum: 'Schnell fließende Flüsse mit Kies- und Steingrund.',
      nahrung: 'Kieselalgen und Algenaufwuchs, dazu kleine Tiere am Grund.',
      laichzeit: 'März bis Mai, auf flachen Kiesbänken.',
      verbreitung: 'Mittel- und Osteuropa, vor allem in Donau, Rhein und Elbe.',
      tipp: 'Made oder Teig in flotter Strömung, tagsüber. Braucht etwas Geduld.',
      fakten: ['Ihr Bauchfell ist innen schwarz gefärbt.', 'Steht in vielen Bundesländern auf der Roten Liste.'] } },

  /* ---------------- Karpfenfische & Verwandte ---------------- */
  { id: 'barbel', name: 'Barbe', latin: 'Barbus barbus', family: 'Karpfenfische (Cyprinidae)',
    len: [30, 80], a: 0.0085, b: 3.05, rare: 4, fight: 1.05, xp: 50, value: 7, habitat: 'current', reeds: 0.8,
    waters: ['river'], times: T(1.2, 0.6, 1.5, 1.3), seasons: S(0.8, 1.4, 1.1, 0.2), ice: false,
    maxCm: 100, recordCm: 100, recordKg: 12,
    bait: { corn: 0.5, maggot: 0.9, worm: 1, dough: 0.4, boilie: 0.7 },
    look: { h: 0.26, back: '#5a5a3c', side: '#bba77a', belly: '#ece2c6', fin: '#c0764a', eye: '#3a2a12', pattern: 'scales', long: true, barbels: true, longBarbels: true },
    info: 'Kräftiger Grundfisch der Strömung mit vier Barteln.',
    enc: { text: 'Die Barbe ist ein langgestreckter, kraftvoller Grundfisch mit vier fleischigen Barteln am Maul. Mit dem unterständigen Maul durchsucht sie Kies und Steine nach Kleintieren. In der Strömung kämpft sie zäh und ausdauernd. Vorsicht: Ihr Rogen ist giftig und darf nicht gegessen werden.',
      lebensraum: 'Schnell fließende Flüsse mit Kiesgrund – die Barbenregion trägt ihren Namen.',
      nahrung: 'Insektenlarven, Würmer, Schnecken, Krebse und Fischlaich.',
      laichzeit: 'Mai bis Juli, auf überströmten Kiesbänken.',
      verbreitung: 'West- und Mitteleuropa von Frankreich bis zum Dnjepr.',
      tipp: 'Wurm oder Made am Grund in der Strömung, abends und nachts. Im Sommer am stärksten.',
      fakten: ['Zwei Barteln sitzen an der Oberlippe, zwei an den Maulwinkeln.', 'Ihr Rogen löst Übelkeit und Durchfall aus.', 'Lebt meist in kleinen Gruppen am Grund.'] } },

  { id: 'gudgeon', name: 'Gründling', latin: 'Gobio gobio', family: 'Gründlinge (Gobionidae)',
    len: [8, 16], a: 0.0095, b: 3.05, rare: 14, fight: 0.2, xp: 8, value: 8, habitat: 'shallow', reeds: 1,
    waters: ['puddle', 'pond', 'lake', 'river'], times: T(1.0, 1.3, 1.0, 0.3), seasons: S(1.0, 1.2, 1.0, 0.5), ice: false,
    maxCm: 20, recordCm: 20, recordKg: 0.12,
    bait: { bread: 0.2, corn: 0.1, maggot: 1, worm: 0.8 },
    look: { h: 0.24, back: '#5a5a48', side: '#b3ad92', belly: '#ece6d2', fin: '#9b9476', eye: '#2a2a20', pattern: 'spots', barbels: true },
    info: 'Kleiner Grundfisch mit zwei Barteln. Sucht am Boden nach Futter.',
    enc: { text: 'Der Gründling ist ein kleiner, gefleckter Grundfisch mit zwei kurzen Barteln an den Mundwinkeln. In kleinen Trupps zieht er über Sand und Kies und tastet den Boden nach Futter ab. Er kommt mit ganz unterschiedlichen Gewässern zurecht, vom Bach bis zum See. Raubfische fressen ihn gern – Angler nutzen ihn deshalb oft als Köderfisch.',
      lebensraum: 'Sand- und Kiesgrund in Bächen, Flüssen, Seen und Teichen.',
      nahrung: 'Insektenlarven, Würmer und Kleinkrebse am Boden.',
      laichzeit: 'Mai bis Juni, die Eier haften an Steinen und Pflanzen.',
      verbreitung: 'Fast ganz Europa.',
      tipp: 'Made direkt am Grund im flachen Wasser, tagsüber.',
      fakten: ['Durch seine Flecken ist er auf Kies kaum zu sehen.', 'Wird selten länger als 15 cm.'] } },

  { id: 'tench', name: 'Schleie', latin: 'Tinca tinca', family: 'Schleien (Tincidae)',
    len: [20, 55], a: 0.0138, b: 3.05, rare: 7, fight: 0.65, xp: 30, value: 10, habitat: 'deep', reeds: 1.5,
    waters: ['pond', 'lake'], times: T(1.7, 0.6, 1.6, 0.6), seasons: S(0.9, 1.5, 0.6, 0.05), ice: false,
    maxCm: 70, recordCm: 70, recordKg: 7.5,
    bait: { bread: 0.25, corn: 0.7, maggot: 0.7, worm: 1, dough: 0.6, boilie: 0.3 },
    look: { h: 0.32, back: '#2f4426', side: '#6f8a3a', belly: '#c9c47a', fin: '#3d4f28', eye: '#d0442a', pattern: 'none', barbels: true, round: true },
    info: 'Olivgrün mit winzigen Schuppen und roten Augen. Beißt gern in der Dämmerung.',
    enc: { text: 'Die Schleie ist olivgrün bis goldbraun, trägt winzige Schuppen unter einer dicken Schleimschicht und hat leuchtend rote Augen. Sie lebt versteckt am Grund krautreicher Gewässer und wirkt eher gemächlich. Am liebsten frisst sie in der Dämmerung und wühlt dabei den Schlamm auf. Den Winter verbringt sie fast reglos im Bodenschlamm.',
      lebensraum: 'Warme, pflanzenreiche Teiche, Seen und Altarme mit weichem Grund.',
      nahrung: 'Würmer, Insektenlarven, Schnecken und kleine Muscheln.',
      laichzeit: 'Mai bis Juli, erst bei warmem Wasser um 20 °C.',
      verbreitung: 'Fast ganz Europa bis nach Sibirien.',
      tipp: 'Wurm am Grund nahe Seerosen oder Schilf, ganz früh am Morgen im Sommer.',
      fakten: ['Ihr Schleim galt früher als heilsam – daher der Spitzname „Doktorfisch“.', 'Männchen haben auffallend große Bauchflossen.', 'Verträgt auch sauerstoffarmes Wasser.'] } },

  { id: 'carp', name: 'Karpfen', latin: 'Cyprinus carpio', family: 'Karpfenfische (Cyprinidae)',
    len: [30, 90], a: 0.0172, b: 3.0, rare: 3.5, fight: 1.0, xp: 60, value: 6, habitat: 'deep', reeds: 1.2,
    waters: ['pond', 'lake', 'river'], times: T(1.4, 0.7, 1.4, 1.2), seasons: S(1.1, 1.3, 1.0, 0.15), ice: false,
    maxCm: 120, recordCm: 120, recordKg: 50,
    bait: { bread: 0.35, corn: 1, worm: 0.3, dough: 0.9, boilie: 1 },
    look: { h: 0.38, back: '#4e3e22', side: '#b48a3e', belly: '#ead39a', fin: '#8a5a2a', eye: '#2a1a0a', pattern: 'bigscales', barbels: true },
    info: 'Der König des Teichs. Kräftig, schlau und manchmal richtig schwer.',
    enc: { text: 'Der Karpfen ist kräftig, vorsichtig und kann sehr alt und schwer werden. Vier Barteln am Maul helfen ihm, im Schlamm Futter zu ertasten. Die schlanke Wildform stammt aus dem Donauraum und Asien; in Klöstern und Teichwirtschaften entstand daraus der hochrückige Zuchtkarpfen. Neben dem Schuppenkarpfen gibt es Spiegel- und Lederkarpfen mit wenigen oder gar keinen Schuppen.',
      lebensraum: 'Warme, nährstoffreiche Teiche, Seen und langsame Flüsse.',
      nahrung: 'Zuckmückenlarven, Würmer, Schnecken, Muscheln und Pflanzensamen.',
      laichzeit: 'Mai bis Juni, ab etwa 18 °C an flachen, verkrauteten Stellen.',
      verbreitung: 'Ursprünglich Schwarzmeer- und Kaspiraum bis Ostasien, heute weltweit eingesetzt.',
      tipp: 'Mais oder Boilie an tiefen Stellen – früh morgens, abends oder nachts. Im Winter fast keine Bisse.',
      fakten: ['Karpfen haben keinen echten Magen.', 'Kann über 40 Jahre alt werden.', 'Ein Weibchen legt mehrere Hunderttausend Eier.'] } },

  { id: 'crucian', name: 'Karausche', latin: 'Carassius carassius', family: 'Karpfenfische (Cyprinidae)',
    len: [10, 35], a: 0.026, b: 2.95, rare: 12, fight: 0.45, xp: 16, value: 6, habitat: 'any', reeds: 1.3,
    waters: ['puddle', 'pond'], times: T(1.3, 1.0, 1.2, 0.5), seasons: S(1.0, 1.3, 0.9, 0.1), ice: false,
    maxCm: 50, recordCm: 50, recordKg: 3,
    bait: { bread: 0.6, corn: 0.8, maggot: 0.6, worm: 0.7, dough: 0.8 },
    look: { h: 0.46, back: '#5a4a24', side: '#c4a14a', belly: '#e9d49a', fin: '#9a7a3a', eye: '#3a2a12', pattern: 'scales' },
    info: 'Hochrückig und goldbraun. Übersteht sogar Teiche mit wenig Sauerstoff.',
    enc: { text: 'Die Karausche ist hochrückig, goldbraun und ein echter Überlebenskünstler. Sie kommt selbst in kleinen Tümpeln zurecht, die im Sommer fast austrocknen oder im Winter durchfrieren. Bei Sauerstoffmangel stellt sie ihren Stoffwechsel um und hält so wochenlang durch. Anders als der Karpfen hat sie keine Barteln.',
      lebensraum: 'Kleine, verkrautete Teiche, Tümpel, Moorgewässer und Altarme.',
      nahrung: 'Plankton, Insektenlarven, Pflanzenteile und Schwebstoffe.',
      laichzeit: 'Mai bis Juni, an Wasserpflanzen.',
      verbreitung: 'Mittel- und Osteuropa bis Sibirien; vielerorts selten geworden.',
      tipp: 'Mais oder Teig im Teich, tagsüber und abends im Sommer.',
      fakten: ['Ohne Sauerstoff bildet sie Alkohol statt Milchsäure.', 'Wo Hechte leben, wächst sie hochrückiger – so passt sie schlechter ins Hechtmaul.', 'Leicht mit dem Giebel zu verwechseln.'] } },

  { id: 'gibel', name: 'Giebel', latin: 'Carassius gibelio', family: 'Karpfenfische (Cyprinidae)',
    len: [15, 40], a: 0.02, b: 3.0, rare: 8, fight: 0.55, xp: 18, value: 4, habitat: 'any', reeds: 1.2,
    waters: ['puddle', 'pond', 'lake'], times: T(1.2, 1.1, 1.2, 0.5), seasons: S(1.0, 1.3, 1.0, 0.2), ice: false,
    maxCm: 45, recordCm: 45, recordKg: 3,
    bait: { bread: 0.7, corn: 0.8, maggot: 0.7, worm: 0.6, dough: 0.8 },
    look: { h: 0.42, back: '#4f5656', side: '#b9b7a2', belly: '#e9e6d6', fin: '#7e7a68', eye: '#2a2a22', pattern: 'bigscales' },
    info: 'Silbriger Verwandter der Karausche mit verblüffender Fortpflanzung.',
    enc: { text: 'Der Giebel ist ein enger Verwandter der Karausche, aber silbriger und mit gröberen Schuppen. Seine Fortpflanzung ist verblüffend: Viele Bestände bestehen fast nur aus Weibchen, denen der Samen anderer Karpfenfische nur den Startschuss gibt. Die Jungen sind dann Klone ihrer Mutter. So kann der Giebel neue Gewässer sehr schnell besiedeln.',
      lebensraum: 'Teiche, Seen und langsame Flüsse, auch warme und belastete Gewässer.',
      nahrung: 'Plankton, Insektenlarven, Pflanzen und Schwebstoffe.',
      laichzeit: 'Mai bis Juli, in mehreren Portionen.',
      verbreitung: 'Herkunft vermutlich Ostasien, heute fast überall in Europa.',
      tipp: 'Brot, Mais oder Teig im Teich, tagsüber im Sommer.',
      fakten: ['Seine Bauchhöhle ist innen schwarz ausgekleidet, bei der Karausche hell.', 'Galt lange als Stammform des Goldfischs.'] } },

  /* ---------------- Barsche ---------------- */
  { id: 'perch', name: 'Barsch', latin: 'Perca fluviatilis', family: 'Echte Barsche (Percidae)',
    len: [12, 45], a: 0.0122, b: 3.08, rare: 12, fight: 0.6, xp: 18, value: 10, habitat: 'any', reeds: 1.4,
    waters: ['pond', 'lake', 'river'], times: T(1.4, 1.2, 1.2, 0.1), seasons: S(1.0, 1.0, 1.3, 0.9), ice: true,
    maxCm: 60, recordCm: 60, recordKg: 4.8,
    bait: { maggot: 0.6, worm: 1, lure: 1, spinner: 1, deadbait: 0.3 },
    look: { h: 0.36, back: '#3f5a2a', side: '#a9b85a', belly: '#e8e7c2', fin: '#e2622a', eye: '#d8a83a', pattern: 'bars', spiny: true },
    info: 'Gestreifter Räuber mit stacheliger Rückenflosse. Jagt oft im Schwarm.',
    enc: { text: 'Den Flussbarsch erkennt man an den dunklen Querstreifen, den roten Bauchflossen und der stacheligen ersten Rückenflosse. Junge Barsche jagen gemeinsam in Schwärmen, große Tiere werden zu Einzelgängern. Er jagt mit den Augen und ist deshalb vor allem bei Tageslicht unterwegs. Weil er fast überall vorkommt, ist er einer der beliebtesten Raubfische.',
      lebensraum: 'Seen, Teiche und Flüsse aller Art, gern an Stegen, Steinen und Kanten.',
      nahrung: 'Jung Plankton und Larven, später Krebse und kleine Fische.',
      laichzeit: 'März bis Mai; die Eier hängen als lange Bänder an Ästen und Pflanzen.',
      verbreitung: 'Europa und Nordasien.',
      tipp: 'Wurm, Spinner oder Gummifisch tagsüber, besonders im Herbst. Beißt auch unter dem Eis.',
      fakten: ['Seine Laichbänder können über einen Meter lang sein.', 'Nachts ruht er fast völlig.'] } },

  { id: 'ruffe', name: 'Kaulbarsch', latin: 'Gymnocephalus cernua', family: 'Echte Barsche (Percidae)',
    len: [8, 20], a: 0.011, b: 3.1, rare: 9, fight: 0.2, xp: 9, value: 8, habitat: 'deep', reeds: 0.9,
    waters: ['lake', 'river'], times: T(1.1, 0.9, 1.2, 0.8), seasons: S(1.0, 1.0, 1.1, 0.9), ice: true,
    maxCm: 30, recordCm: 30, recordKg: 0.4,
    bait: { maggot: 0.8, worm: 1 },
    look: { h: 0.32, back: '#5a5a3a', side: '#b0a878', belly: '#e6e0c4', fin: '#9a9060', eye: '#6a8aa8', pattern: 'spots', spiny: true },
    info: 'Kleiner, schleimiger Barsch-Verwandter ohne Streifen.',
    enc: { text: 'Der Kaulbarsch ist ein kleiner, schleimiger Verwandter des Barsches – ohne Streifen und mit einer durchgehenden Rückenflosse. Er lebt am Grund und frisst gern den Laich anderer Fische. Große Sinnesgruben am Kopf lassen ihn Beute auch im trüben oder dunklen Wasser spüren. Angler finden ihn oft lästig, weil er Köder für größere Fische wegschnappt.',
      lebensraum: 'Grund von Seen und langsam fließenden Flüssen, auch in trübem Wasser.',
      nahrung: 'Zuckmückenlarven, Kleinkrebse und Fischlaich.',
      laichzeit: 'März bis Mai, über hartem Grund.',
      verbreitung: 'Mittel- und Nordeuropa bis Sibirien; in Nordamerika eingeschleppt.',
      tipp: 'Wurm oder Made am Grund im tiefen Wasser – auch im Winter und unter Eis.',
      fakten: ['Wird selten länger als 20 cm.', 'In den Großen Seen Nordamerikas gilt er als Plage.'] } },

  { id: 'zander', name: 'Zander', latin: 'Sander lucioperca', family: 'Echte Barsche (Percidae)',
    len: [35, 90], a: 0.0078, b: 3.05, rare: 2.5, fight: 0.9, xp: 65, value: 25, habitat: 'deep', reeds: 0.9,
    waters: ['lake', 'river'], times: T(1.6, 0.4, 1.8, 1.3), seasons: S(0.7, 1.0, 1.4, 0.8), ice: true,
    maxCm: 130, recordCm: 130, recordKg: 19,
    bait: { lure: 0.9, deadbait: 1, spinner: 0.3, worm: 0.1 },
    look: { h: 0.24, back: '#3e4f48', side: '#a7b2a2', belly: '#ecebe0', fin: '#8f9a86', eye: '#e8e0b0', pattern: 'bars', faint: true, spiny: true, long: true },
    info: 'Dämmerungsjäger mit Glasaugen und Fangzähnen.',
    enc: { text: 'Der Zander ist der größte Barschartige Europas und ein begehrter Speisefisch. Seine großen, glasigen Augen haben eine lichtverstärkende Schicht – deshalb jagt er bevorzugt in der Dämmerung und in trübem Wasser. Im Maul sitzen kräftige Fangzähne. Meist lebt er in kleinen Trupps über hartem Grund in der Tiefe.',
      lebensraum: 'Trübe, größere Seen, Kanäle und langsame Flüsse mit festem Grund, oft ab 4 m Tiefe.',
      nahrung: 'Kleine, schlanke Fische wie Ukelei, Rotauge und Barsch.',
      laichzeit: 'April bis Juni; das Männchen bewacht das Nest.',
      verbreitung: 'Ursprünglich Mittel- und Osteuropa, heute fast überall in Europa eingesetzt.',
      tipp: 'Köderfisch oder Gummifisch tief am Grund, in der Dämmerung und nachts. Im Herbst am besten.',
      fakten: ['Das Männchen fächelt dem Gelege frisches Wasser zu.', 'Klares, sonniges Wasser meidet er.', 'Kann 10 bis 20 Jahre alt werden.'] } },

  /* ---------------- Große Räuber ---------------- */
  { id: 'pike', name: 'Hecht', latin: 'Esox lucius', family: 'Hechte (Esocidae)',
    len: [40, 120], a: 0.0055, b: 3.1, rare: 3, fight: 1.1, xp: 70, value: 12, habitat: 'any', reeds: 2,
    waters: ['pond', 'lake', 'river'], times: T(1.5, 1.1, 1.3, 0.15), seasons: S(0.6, 0.8, 1.5, 1.1), ice: true,
    maxCm: 150, recordCm: 150, recordKg: 28,
    bait: { lure: 1, spinner: 0.8, deadbait: 1, worm: 0.08 },
    look: { h: 0.2, back: '#2e4a24', side: '#6f8a3e', belly: '#e2dfb2', fin: '#7a6a2e', eye: '#d8b03a', pattern: 'pikespots', long: true },
    info: 'Lauert zwischen Wasserpflanzen und schießt blitzschnell auf seine Beute.',
    enc: { text: 'Der Hecht ist ein Lauerjäger: Gut getarnt steht er reglos zwischen Pflanzen und schießt dann blitzartig auf seine Beute. Sein entenschnabelartiges Maul ist voller nach hinten gerichteter Zähne. Weibchen werden deutlich größer als Männchen. Er laicht sehr früh im Jahr, oft kurz nach der Eisschmelze auf überfluteten Wiesen.',
      lebensraum: 'Pflanzenreiche Ufer von Seen, Teichen und ruhigen Flüssen.',
      nahrung: 'Fische aller Art, dazu Frösche, Mäuse und junge Wasservögel.',
      laichzeit: 'Februar bis April, im flachen, überschwemmten Uferbereich.',
      verbreitung: 'Nordhalbkugel: Europa, Nordasien und Nordamerika.',
      tipp: 'Gummifisch, Spinner oder Köderfisch am Schilf, tagsüber. Im Herbst und Winter am stärksten.',
      fakten: ['Frisst auch kleinere Artgenossen.', 'Die Rückenflosse sitzt weit hinten – ideal für explosive Starts.', 'Große Weibchen werden weit über einen Meter lang.'] } },

  { id: 'wels', name: 'Wels', latin: 'Silurus glanis', family: 'Echte Welse (Siluridae)',
    len: [70, 220], a: 0.006, b: 3.05, rare: 0.8, fight: 1.4, xp: 110, value: 5, habitat: 'deep', reeds: 1,
    waters: ['lake', 'river'], times: T(0.8, 0.2, 1.4, 2.0), seasons: S(0.7, 1.5, 0.9, 0.05), ice: false,
    maxCm: 285, recordCm: 285, recordKg: 144,
    bait: { deadbait: 1, worm: 0.5, lure: 0.3, boilie: 0.2 },
    look: { h: 0.17, back: '#2c3028', side: '#5e6450', belly: '#d8d6c0', fin: '#3a3d32', eye: '#c8b060', pattern: 'mottled', catfish: true },
    info: 'Der Riese der Flüsse. Nachtaktiv, mit langen Barteln.',
    enc: { text: 'Der Wels ist der größte reine Süßwasserfisch Europas. Er hat keine Schuppen, einen breiten, flachen Kopf und ein riesiges Maul mit sechs Barteln – zwei davon sind sehr lang. Tagsüber versteckt er sich in tiefen Löchern und unter Wurzeln, nachts geht er auf Raubzug. In warmen Sommern wächst er besonders schnell.',
      lebensraum: 'Große, warme Flüsse und Seen mit tiefen Stellen und Verstecken.',
      nahrung: 'Fische, Frösche, Krebse, gelegentlich Wasservögel und Ratten.',
      laichzeit: 'Mai bis Juli; das Männchen bewacht das Nest.',
      verbreitung: 'Mittel- und Osteuropa bis Zentralasien, im Westen und Süden eingesetzt.',
      tipp: 'Köderfisch oder Wurm tief am Grund, in warmen Sommernächten. Starke Rute nötig!',
      fakten: ['Der größte bestätigte Wels war rund 2,85 m lang.', 'Kann über 140 kg schwer werden.', 'Im Winter liegt er fast reglos am Grund.'] } },

  { id: 'eel', name: 'Aal', latin: 'Anguilla anguilla', family: 'Aale (Anguillidae)',
    len: [40, 100], a: 0.00075, b: 3.2, rare: 3, fight: 0.85, xp: 45, value: 30, habitat: 'deep', reeds: 1,
    waters: ['pond', 'lake', 'river'], times: T(0.3, 0.08, 1.2, 2.0), seasons: S(0.8, 1.5, 0.9, 0.05), ice: false,
    maxCm: 150, recordCm: 150, recordKg: 6,
    bait: { worm: 1, maggot: 0.3, deadbait: 0.5 },
    look: { h: 0.11, back: '#2a2e1e', side: '#5a5a30', belly: '#cfc79a', fin: '#3a3a24', eye: '#1a1a10', pattern: 'none', eel: true },
    info: 'Schlangenförmig und nachtaktiv. Wandert zum Laichen bis in die Sargassosee.',
    enc: { text: 'Der Europäische Aal führt eines der rätselhaftesten Leben im Tierreich. Er schlüpft weit draußen im Atlantik, vermutlich in der Sargassosee, und treibt als durchsichtige Larve jahrelang bis an Europas Küsten. In Flüssen und Seen wächst er heran und kehrt erst nach vielen Jahren zum Laichen ins Meer zurück. Heute ist er vom Aussterben bedroht.',
      lebensraum: 'Flüsse, Seen und Teiche mit Verstecken am Grund.',
      nahrung: 'Würmer, Insektenlarven, Krebse, Schnecken und kleine Fische.',
      laichzeit: 'Nur einmal im Leben, weit draußen im Atlantik.',
      verbreitung: 'Europa, Nordafrika und der Nordatlantik.',
      tipp: 'Wurm oder Köderfisch am Grund – nur nachts und am besten in warmen Sommernächten.',
      fakten: ['Kann kurze Strecken über feuchte Wiesen kriechen.', 'Weibchen werden viel größer als Männchen.', 'Beim Laichen wurde er in freier Natur noch nie beobachtet.'] } },

  { id: 'burbot', name: 'Quappe', latin: 'Lota lota', family: 'Quappen (Lotidae)',
    len: [25, 70], a: 0.0055, b: 3.1, rare: 2.5, fight: 0.6, xp: 45, value: 15, habitat: 'deep', reeds: 0.8,
    waters: ['lake', 'river'], times: T(0.5, 0.1, 1.3, 2.0), seasons: S(0.3, 0.15, 1.1, 1.8), ice: true,
    maxCm: 150, recordCm: 150, recordKg: 34,
    bait: { worm: 1, deadbait: 0.8, maggot: 0.2 },
    look: { h: 0.15, back: '#3e3a26', side: '#8a8050', belly: '#ddd6b0', fin: '#5a5434', eye: '#2a2614', pattern: 'mottled', burbot: true },
    info: 'Der einzige Dorsch des Süßwassers. Im Winter am aktivsten.',
    enc: { text: 'Die Quappe, auch Rutte genannt, ist der einzige Dorschverwandte im Süßwasser. Sie hat einen langen, marmorierten Körper und eine einzelne Bartel am Kinn. Anders als fast alle heimischen Fische ist sie im Winter am aktivsten und laicht sogar unter dem Eis. Im Sommer zieht sie sich in kühle Tiefen zurück und frisst kaum.',
      lebensraum: 'Kühle, klare Seen und Flüsse mit Kies- oder Sandgrund, im Sommer tief unten.',
      nahrung: 'Jung Kleintiere vom Grund, später vor allem Fische und Fischlaich.',
      laichzeit: 'November bis März, oft unter dem Eis.',
      verbreitung: 'Rund um den Nordpol: Europa, Nordasien und Nordamerika.',
      tipp: 'Wurm oder Köderfisch am Grund, nachts im Winter – auch durchs Eisloch.',
      fakten: ['Ihre große Leber galt als Delikatesse.', 'Mag es kühl – über 18 °C wird sie träge.', 'Meist unter 40 cm, sehr selten weit über einen Meter.'] } },

  /* ---------------- Lachsfische ---------------- */
  { id: 'browntrout', name: 'Bachforelle', latin: 'Salmo trutta fario', family: 'Lachsfische (Salmonidae)',
    len: [20, 55], a: 0.011, b: 3.0, rare: 5, fight: 0.8, xp: 40, value: 18, habitat: 'current', reeds: 0.8,
    waters: ['river'], times: T(1.6, 0.8, 1.6, 0.4), seasons: S(1.3, 1.0, 0.9, 0.4), ice: false,
    maxCm: 80, recordCm: 80, recordKg: 8,
    bait: { worm: 0.8, maggot: 0.5, spinner: 1, lure: 0.4 },
    look: { h: 0.27, back: '#4a4a2a', side: '#c2a860', belly: '#efe6c4', fin: '#9a8450', eye: '#2a2414', pattern: 'troutspots', adipose: true },
    info: 'Rote Punkte, kaltes klares Wasser: der Fisch der Bäche.',
    enc: { text: 'Die Bachforelle ist der Charakterfisch klarer, kalter Bäche. Typisch sind rote Punkte mit hellem Rand zwischen schwarzen Tupfen und die kleine Fettflosse auf dem Rücken. Ihren Standplatz hinter Steinen oder unter überhängenden Ufern verteidigt sie gegen Artgenossen. Weil sie sauberes, sauerstoffreiches Wasser braucht, zeigt sie gute Wasserqualität an.',
      lebensraum: 'Kühle, sauerstoffreiche Bäche und Oberläufe – die Forellenregion.',
      nahrung: 'Insektenlarven, Anflug, Bachflohkrebse, größere Tiere auch Fische.',
      laichzeit: 'Oktober bis Januar, in selbst geschlagenen Kiesgruben.',
      verbreitung: 'Europa, Nordafrika und Westasien; weltweit eingeführt.',
      tipp: 'Spinner oder Wurm in der Strömung, früh morgens und abends. Im Frühjahr am besten.',
      fakten: ['Bach-, See- und Meerforelle gehören zur selben Art.', 'Wie alle Lachsfische trägt sie eine Fettflosse.'] } },

  { id: 'rainbowtrout', name: 'Regenbogenforelle', latin: 'Oncorhynchus mykiss', family: 'Lachsfische (Salmonidae)',
    len: [25, 65], a: 0.0115, b: 3.0, rare: 5, fight: 0.85, xp: 35, value: 14, habitat: 'any', reeds: 0.9,
    waters: ['pond', 'lake', 'river'], times: T(1.3, 1.1, 1.3, 0.3), seasons: S(1.2, 0.9, 1.1, 0.9), ice: true,
    maxCm: 120, recordCm: 120, recordKg: 25,
    bait: { corn: 0.4, maggot: 0.6, worm: 0.7, dough: 0.7, spinner: 0.9, lure: 0.4 },
    look: { h: 0.27, back: '#3e5650', side: '#c6c8b6', belly: '#f1efe6', fin: '#8a9488', eye: '#2a2a22', pattern: 'troutspots', rainbow: true, adipose: true },
    info: 'Aus Nordamerika eingeführt. Rosa Seitenband, viele schwarze Punkte.',
    enc: { text: 'Die Regenbogenforelle stammt aus Nordamerika und kam Ende des 19. Jahrhunderts nach Europa. Ein rosa schimmerndes Band an der Seite und viele kleine schwarze Punkte, auch auf der Schwanzflosse, unterscheiden sie von der Bachforelle. Sie wächst schnell und verträgt etwas wärmeres Wasser. Darum wird sie gezüchtet und gern in Angelteiche eingesetzt.',
      lebensraum: 'Bäche, Flüsse, Seen und vor allem Forellenteiche.',
      nahrung: 'Insekten, Krebse und kleine Fische.',
      laichzeit: 'Je nach Stamm Dezember bis Mai.',
      verbreitung: 'Ursprünglich Westküste Nordamerikas, heute weltweit.',
      tipp: 'Teig, Made oder Spinner im Forellenteich – beißt fast das ganze Jahr, auch unter Eis.',
      fakten: ['Vermehrt sich in Europa nur selten von selbst.', 'Die ins Meer wandernde Form heißt Steelhead.'] } },

  { id: 'grayling', name: 'Äsche', latin: 'Thymallus thymallus', family: 'Lachsfische (Salmonidae)',
    len: [25, 50], a: 0.0085, b: 3.05, rare: 3.5, fight: 0.55, xp: 45, value: 20, habitat: 'current', reeds: 0.8,
    waters: ['river'], times: T(1.2, 1.2, 1.3, 0.2), seasons: S(0.8, 1.1, 1.3, 1.1), ice: false,
    maxCm: 60, recordCm: 60, recordKg: 3,
    bait: { maggot: 1, worm: 0.5, spinner: 0.2 },
    look: { h: 0.27, back: '#45505a', side: '#b8bcc0', belly: '#eeeeea', fin: '#8a5a7a', eye: '#2a2a2a', pattern: 'scales', sail: true, adipose: true, dots: true },
    info: 'Trägt eine riesige Rückenflosse, die „Fahne“.',
    enc: { text: 'Die Äsche fällt sofort durch ihre große, fahnenartige Rückenflosse auf, die bei Männchen besonders prächtig ist. Sie lebt in klaren, kühlen Flüssen mit Kiesgrund und frisst viele Insekten von der Oberfläche. Frisch gefangen soll sie leicht nach Thymian duften – daher ihr wissenschaftlicher Name Thymallus. Ein ganzer Flussabschnitt, die Äschenregion, ist nach ihr benannt.',
      lebensraum: 'Klare, kühle Flüsse mit Kies und mäßiger Strömung.',
      nahrung: 'Insektenlarven, Anflug, kleine Krebse und Schnecken.',
      laichzeit: 'März bis Mai, auf flachen Kiesbänken.',
      verbreitung: 'Nord-, Mittel- und Osteuropa von England bis zum Ural.',
      tipp: 'Made in der Strömung, tagsüber und abends. Im Herbst und Winter ein toller Fang.',
      fakten: ['Die große Rückenflosse heißt „Fahne“.', 'Bei Gefahr versteckt sie sich nicht unter Steinen wie die Forelle.'] } },

  { id: 'whitefish', name: 'Maräne', latin: 'Coregonus lavaretus', family: 'Lachsfische (Salmonidae)',
    len: [25, 55], a: 0.0075, b: 3.1, rare: 4, fight: 0.5, xp: 35, value: 16, habitat: 'deep', reeds: 0.7,
    waters: ['lake'], times: T(1.3, 1.0, 1.2, 0.3), seasons: S(1.0, 0.9, 1.1, 1.3), ice: true,
    maxCm: 70, recordCm: 70, recordKg: 4,
    bait: { maggot: 0.9, worm: 0.4 },
    look: { h: 0.27, back: '#566c7a', side: '#d6dde0', belly: '#f6f7f5', fin: '#aab4b8', eye: '#2a2a2a', pattern: 'scales', adipose: true },
    info: 'Silberner Lachsfisch tiefer, klarer Seen. Auch Renke oder Felchen.',
    enc: { text: 'Maränen, je nach Gegend auch Renken oder Felchen genannt, sind silberne Lachsfische klarer, tiefer Seen. Sie ziehen in Schwärmen durchs Freiwasser und sieben mit feinen Kiemenreusen Plankton aus dem Wasser. Wie alle Lachsfische tragen sie eine kleine Fettflosse. Ihr zartes Fleisch macht sie zu begehrten Speisefischen, etwa am Bodensee.',
      lebensraum: 'Kalte, klare, sauerstoffreiche Seen, meist im Freiwasser oder in der Tiefe.',
      nahrung: 'Zooplankton, Insektenlarven und Kleinkrebse.',
      laichzeit: 'November bis Dezember, über Kies oder im Freiwasser.',
      verbreitung: 'Alpenvorland, Norddeutschland, Skandinavien und Baltikum.',
      tipp: 'Kleine Made tief im See, morgens – im Winter sehr gut unter Eis.',
      fakten: ['Es gibt viele kaum unterscheidbare Formen, manche nur in einem einzigen See.', 'Geräuchert besonders beliebt.'] } },

  ...MORE_FISH
];
export const FISH_BY_ID = Object.fromEntries([...FISH, ...CRABS].map(f => [f.id, f])); // auch Krebse aus den Körben, damit Kühlbox, Preise und Bilder sie kennen

/* Gewicht in g bei Länge len (cm), ohne Zufall */
export function fishWeight(f, len) { if (typeof f === 'string') f = FISH_BY_ID[f]; return f.a * Math.pow(len, f.b); }

/* Level */
export const MAX_LEVEL = 12;
export function xpForLevel(l) { return Math.round(80 * Math.pow(l, 1.55)); } // XP von Level l nach l+1
export function levelFromXp(xp) { let l = 1, need = 0; while (l < MAX_LEVEL && xp >= need + xpForLevel(l)) { need += xpForLevel(l); l++; } return { level: l, into: xp - need, next: l < MAX_LEVEL ? xpForLevel(l) : 0 }; }
export function unlocksAt(l) { return [...RODS.filter(r => r.lvl === l).map(r => r.name), ...BAITS.filter(b => b.lvl === l).map(b => b.name)]; }

/* Umgebung: Tageszeit, Wetter, Jahreszeit -------------------------------- */
const LIGHT_TO_PHASE = { morning: 'dawn', noon: 'day', sunset: 'dusk', night: 'night', overcast: 'day', rain: 'day' };
const LIGHT_TO_WEATHER = { overcast: 'cloud', rain: 'rain' };
const PHASE_RATE = { dawn: 1.3, day: 0.8, dusk: 1.35, night: 1.0 };
const WEATHER_RATE = { sun: 1.0, cloud: 1.12, rain: 1.25, fog: 1.15, wind: 1.05, thunder: 1.35, storm: 1.2, snow: 1.05 };
const hunts = f => Math.max(f.bait.lure || 0, f.bait.spinner || 0, f.bait.deadbait || 0) >= 0.6; // jagt andere Fische

/* Fehlende Felder ergänzen; alte ctx.light-Werte werden übersetzt */
function norm(ctx) {
  const phase = PHASES[ctx.phase] ? ctx.phase : (LIGHT_TO_PHASE[ctx.light] || 'day');
  const season = SEASONS[ctx.season] ? ctx.season : 'summer';
  const weather = WEATHER_RATE[ctx.weather] ? ctx.weather : (LIGHT_TO_WEATHER[ctx.light] || 'sun');
  const current = ctx.current != null ? !!ctx.current : ctx.waterType === 'river';
  return { bait: ctx.bait, waterType: ctx.waterType || 'pond', depth: ctx.depth || 2, nearReeds: !!ctx.nearReeds, phase, season, weather, iced: !!ctx.iced, current };
}

/* Welche Art beißt? ctx = { bait, waterType, depth (1 = Ufer .. 6), nearReeds, phase, season, weather, iced, current }
   Rückgabe: [[fish, gewicht], ...] */
// ctx.species: feste Artenliste einer Karte, sonst zählt der Gewässertyp
export function speciesWeights(ctx) {
  const c = norm(ctx), out = [], wild = c.weather === 'thunder' || c.weather === 'storm';
  for (const f of FISH) {
    if (ctx.species ? !ctx.species.includes(f.id) : !f.waters.includes(c.waterType)) continue;
    if (c.iced && !f.ice) continue;
    const bp = f.bait[c.bait] || 0; if (!bp) continue;
    let w = f.rare * bp * f.times[c.phase] * f.seasons[c.season];
    if (f.habitat === 'shallow') w *= c.depth <= 2 ? 1.4 : 0.5;
    if (f.habitat === 'deep') w *= c.depth >= 3 ? 1.5 : c.depth === 2 ? 0.8 : 0.35;
    if (f.habitat === 'current') w *= c.current ? 1.8 : ctx.species ? 0.8 : 0.3;
    if (c.nearReeds) w *= f.reeds;
    if (wild) w *= hunts(f) ? 2 : 0.85; // vor Gewitter und bei Sturm sind die Räuber unterwegs
    if (w > 0) out.push([f, w]);
  }
  return out;
}
export function biteDelay(ctx, rnd = Math.random) {
  const c = norm(ctx), total = speciesWeights(ctx).reduce((s, [, w]) => s + w, 0);
  if (!total) return Infinity;
  const rate = PHASE_RATE[c.phase] * WEATHER_RATE[c.weather] * (c.iced ? 0.85 : 1) * Math.min(1.3, 0.55 + total / 60);
  return (5 + rnd() * 11) / rate;
}
export function pickFish(ctx, rnd = Math.random) {
  const ws = speciesWeights(ctx), total = ws.reduce((s, [, w]) => s + w, 0);
  if (!total) return null;
  let x = rnd() * total, f = ws[0][0];
  for (const [ff, w] of ws) { x -= w; if (x <= 0) { f = ff; break; } }
  const wild = ctx.weather === 'thunder' || ctx.weather === 'storm', far = Math.min(1, (ctx.off || 0) / 200); // weit draußen vor der Küste stehen die größeren Fische
  const t = Math.pow(rnd(), (wild ? 1.5 : 1.9) - 0.95 * far), len = f.len[0] + (f.len[1] - f.len[0]) * t;
  const weight = f.a * Math.pow(len, f.b) * (0.9 + rnd() * 0.2);
  const size = (len - f.len[0]) / (f.len[1] - f.len[0]);
  return { id: f.id, len: Math.round(len * 10) / 10, weight: Math.round(weight), size, power: f.fight * (0.55 + 0.6 * size) };
}
/* Bestimmten Fisch erzeugen; t = 0..1 über die Größenspanne der Art */
export function makeFish(id, t = Math.pow(Math.random(), 1.9)) {
  const f = FISH_BY_ID[id], len = f.len[0] + (f.len[1] - f.len[0]) * t;
  return { id, len: Math.round(len * 10) / 10, weight: Math.round(f.a * Math.pow(len, f.b) * (0.9 + Math.random() * 0.2)), size: t, power: f.fight * (0.55 + 0.6 * t) };
}
export function xpForCatch(c, firstOfSpecies, record) {
  const f = FISH_BY_ID[c.id];
  return Math.round(f.xp * (0.7 + c.size * 0.9)) + (firstOfSpecies ? 25 : 0) + (record ? 10 : 0);
}

/* Pixel-Sprite eines Fischs auf ein Canvas zeichnen (Seitenansicht, Kopf rechts, 40 x 20 Zellen)
   look: h (Körperhöhe), Farben back/side/belly/fin/eye, pattern scales|bigscales|bars|spots|pikespots|troutspots|mottled|none
   Formen: eel (Aal), catfish (Wels), burbot (Quappe), long (schlank), round (runde Schwanzflosse)
   Extras: barbels, longBarbels, spiny, faint (blasse Streifen), sail (große Rückenflosse), adipose (Fettflosse),
           rainbow (rosa Seitenband), dots (dunkle Pünktchen vorn), snout (Nasen-Schnauze) */
export function drawFishProcedural(canvas, id, px = 4) {
  const f = FISH_BY_ID[id], L = f.look, W = 40, H = 20;
  canvas.width = W * px; canvas.height = H * px;
  const g = canvas.getContext('2d'); g.imageSmoothingEnabled = false;
  const set = (x, y, c) => { if (x < 0 || x >= W || y < 0 || y >= H) return; g.fillStyle = c; g.fillRect(x * px, y * px, px, px); };
  const mix = (a, b, t) => { const p = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)); const A = p(a), B = p(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const elong = L.eel || L.catfish || L.burbot;
  const cy = H / 2 - (L.sail ? -1 : 0);
  const bodyL = L.eel ? 34 : L.catfish ? 33 : L.burbot ? 32 : L.long ? 30 : 27;
  const x0 = L.eel ? 3 : elong ? 5 : 8;
  const bh = Math.max(2.2, L.h * bodyL * 0.62);
  const half = x => { // halbe Körperhöhe an Position x (0..1 von Schwanz zu Kopf)
    if (L.eel) return bh * (x < 0.9 ? 0.8 + 0.2 * Math.sin(x * 3) : Math.sqrt(Math.max(0, (1 - x) / 0.1)) * 0.9);
    if (L.catfish) return x < 0.84 ? bh * (0.3 + 0.7 * Math.pow(x / 0.84, 0.75)) : bh * (0.45 + 0.55 * Math.sqrt(Math.max(0, (1 - x) / 0.16)));
    if (L.burbot) return x < 0.8 ? bh * (0.4 + 0.6 * Math.pow(x / 0.8, 0.8)) : bh * (0.45 + 0.55 * Math.sqrt(Math.max(0, (1 - x) / 0.2)));
    const s = Math.sin(Math.pow(x, L.long ? 0.7 : 0.85) * Math.PI); return bh * (x < 0.15 ? 0.35 + x * 2 : s);
  };
  const outline = '#1d1a16';
  // Schwanzflosse (gegabelt; rund bei Schleie, Wels und Quappe)
  const roundTail = L.round || L.catfish || L.burbot, tailN = elong ? 4 : 7;
  if (!L.eel) for (let j = 0; j < tailN; j++) {
    const x = x0 - 1 - j, hw = elong ? 1.2 + j * 0.55 : 1.3 + j * 0.75;
    for (let y = -Math.round(hw); y <= Math.round(hw); y++) {
      const ay = Math.abs(y);
      if (!roundTail && j >= 3 && ay < (j - 2.2) * 0.9) continue;
      const edge = ay === Math.round(hw) || j === tailN - 1 || (!roundTail && j >= 3 && ay < (j - 1.2) * 0.9);
      let c = edge ? outline : mix(L.fin, L.back, ay / (hw + 1) * 0.3);
      if (!edge && L.rainbow && (j * 3 + y * 5) % 4 === 0) c = mix(c, '#141414', 0.6);
      set(x, cy + y, c);
    }
  }
  // Körper
  for (let i = 0; i < bodyL; i++) {
    const t = i / (bodyL - 1), hh = half(t), x = x0 + i;
    for (let y = -Math.round(hh); y <= Math.round(hh); y++) {
      const v = (y + hh) / (2 * hh + 0.001); // 0 oben .. 1 unten
      let c = v < 0.35 ? mix(L.back, L.side, v / 0.35) : v < 0.7 ? L.side : mix(L.side, L.belly, (v - 0.7) / 0.3);
      if (L.pattern === 'bars' && t > 0.2 && t < 0.8 && v < 0.65 && Math.floor(t * (L.faint ? 14 : 12)) % 2 === 0) c = mix(c, '#1f2a14', L.faint ? 0.3 : 0.55);
      if (L.pattern === 'spots' && v > 0.3 && v < 0.65 && (i * 7 + y * 3) % 5 === 0) c = mix(c, '#2a2a20', 0.6);
      if (L.pattern === 'pikespots' && v > 0.2 && v < 0.75 && (i * 5 + y * 11) % 7 === 0) c = mix(c, '#e8e2a0', 0.65);
      if (L.pattern === 'scales' && (i + y * 2) % 4 === 0 && v < 0.75) c = mix(c, '#ffffff', 0.18);
      if (L.pattern === 'bigscales' && ((i + (y % 2 ? 2 : 0)) % 4 === 0) && v < 0.8) c = mix(c, '#2a1a08', 0.25);
      if (L.pattern === 'mottled' && v < 0.72 && Math.sin(i * 1.7 + y * 0.9) + Math.sin(i * 0.6 - y * 2.3) > 0.9) c = mix(c, '#14160e', 0.45);
      if (L.rainbow && v > 0.42 && v < 0.62 && t > 0.08) c = mix(c, '#e0708a', 0.55);
      if (L.pattern === 'troutspots' && t > 0.1 && t < 0.92) {
        const k = (i * 7 + y * 13 + 40) % 9;
        if (L.rainbow) { if (k === 0 && v < 0.7) c = '#1a1a16'; }
        else if (k === 0 && v < 0.6) c = '#1e1a12';
        else if (k === 5 && v > 0.35 && v < 0.7) c = '#d8352a';
      }
      if (L.dots && t > 0.55 && t < 0.8 && v > 0.25 && v < 0.6 && (i * 5 + y * 7) % 6 === 0) c = mix(c, '#1a1a1a', 0.7);
      if (Math.abs(y) === Math.round(hh)) c = outline;
      set(x, cy + y, c);
    }
  }
  // Flossen: fin(von, bis, oben?, Höhe, Farbe)
  const fin = (xs, xe, up, hgt, col) => { for (let x = xs; x <= xe; x++) { const t = (x - x0) / (bodyL - 1), base = Math.round(half(t)), k = 1 - Math.abs((x - xs) / Math.max(1, xe - xs) - (up ? 0.35 : 0.5)) * 2; const n = Math.max(1, Math.round(hgt * k)); for (let j = 1; j <= n; j++) set(x, cy + (up ? -(base + j) : base + j), j === n ? outline : col); } };
  const flat = (xs, xe, up, n, col) => { for (let x = xs; x <= xe; x++) { const t = (x - x0) / (bodyL - 1), base = Math.round(half(t)); for (let j = 1; j <= n; j++) set(x, cy + (up ? -(base + j) : base + j), j === n ? outline : col); } };
  const at = r => Math.round(x0 + bodyL * r);
  if (L.eel) { fin(x0 + 8, x0 + bodyL - 6, true, 1.4, L.fin); fin(x0 + 8, x0 + bodyL - 9, false, 1.2, L.fin); }
  else if (L.catfish) {
    fin(at(0.62), at(0.68), true, 2, L.fin);                  // winzige Rückenflosse
    flat(at(0.02), at(0.58), false, 2, mix(L.fin, L.belly, 0.2)); // lange Afterflosse
    fin(at(0.7), at(0.76), false, 2, L.fin);                   // Bauchflosse
    for (let k = 0; k < 3; k++) set(at(0.8) - k, cy + 1 + k, L.fin);
  } else if (L.burbot) {
    fin(at(0.6), at(0.7), true, 2, L.fin);
    flat(at(0.06), at(0.56), true, 2, L.fin);
    flat(at(0.06), at(0.5), false, 2, L.fin);
    for (let k = 0; k < 3; k++) set(at(0.76) - k, cy + 1 + k, L.fin);
  } else {
    if (L.sail) {
      const xs = at(0.36), xe = at(0.68);
      for (let x = xs; x <= xe; x++) { const t = (x - x0) / (bodyL - 1), base = Math.round(half(t)), n = Math.max(2, Math.round(2 + (x - xs) / (xe - xs) * 3.5)); for (let j = 1; j <= n; j++) set(x, cy - (base + j), j === n ? outline : (x + j) % 3 === 0 ? mix(L.fin, '#202020', 0.45) : L.fin); }
    } else {
      const dorsalS = L.long ? 0.15 : 0.4, dorsalE = L.long ? 0.3 : 0.62;
      if (L.spiny && L.long) { fin(at(0.46), at(0.66), true, 4, mix(L.fin, L.back, 0.5)); fin(at(0.24), at(0.42), true, 3, L.fin); }
      else {
        fin(at(dorsalS), at(dorsalE), true, L.spiny ? 4 : 3, L.spiny ? mix(L.fin, L.back, 0.5) : mix(L.fin, L.back, 0.3));
        if (L.spiny) fin(at(0.22), at(0.38), true, 3, L.fin);
      }
    }
    if (L.adipose) { const x = at(0.16), base = Math.round(half((x - x0) / (bodyL - 1))); set(x, cy - base - 1, outline); set(x + 1, cy - base - 1, mix(L.fin, L.back, 0.4)); }
    fin(at(0.3), at(0.42), false, 2, L.fin);
    fin(at(0.55), at(0.65), false, 2, L.fin);
    for (let k = 0; k < 3; k++) set(at(0.72) - k, cy + 1 + k, L.fin);
  }
  // Kopf: Auge, Kiemendeckel, Maul, Barteln
  const hx = x0 + bodyL - 1;
  if (L.catfish) {
    const ex = hx - 3;
    set(ex, cy - 2, L.eye); set(ex + 1, cy - 2, '#111111');
    for (let k = 0; k < 4; k++) set(hx - k, cy + 1, mix(L.belly, outline, 0.6)); // breites Maul
    set(hx + 1, cy + 1, outline);
    for (let k = 0; k <= 8; k++) set(hx - 1 - k, cy + 1 + Math.round(k * 0.75), outline); // lange Barteln
    set(hx - 2, cy + 3, outline); set(hx - 3, cy + 4, outline); set(hx - 1, cy + 3, outline); // kurze Kinnbarteln
  } else {
    const ex = hx - (L.eel ? 2 : L.burbot ? 3 : 4);
    set(ex - 1, cy - 2, L.eye); set(ex, cy - 2, L.eye); set(ex - 1, cy - 1, L.eye); set(ex, cy - 1, '#111111'); set(ex + 1, cy - 2, '#ffffff');
    if (!L.eel && !L.burbot) for (let y = -Math.round(half(0.86)) + 1; y < Math.round(half(0.86)); y++) set(hx - 6, cy + y, mix(L.side, outline, 0.45));
    if (L.snout) { set(hx + 1, cy, mix(L.back, L.side, 0.5)); set(hx, cy + 2, outline); set(hx - 1, cy + 2, outline); }
    else { set(hx + 1, cy + 1, outline); set(hx, cy + 1, mix(L.belly, outline, 0.4)); }
    if (L.barbels) { set(hx - 1, cy + 2, outline); set(hx - 1, cy + 3, outline); if (L.longBarbels) { set(hx - 2, cy + 4, outline); set(hx + 1, cy + 2, outline); set(hx + 1, cy + 3, outline); } }
    if (L.burbot) { set(hx - 1, cy + 2, outline); set(hx - 1, cy + 3, outline); set(hx - 2, cy + 4, outline); }
  }
}

/* Eigene Fischbilder aus der Pixel-Fisch-Werkstatt (localStorage "angelspiel.sprites") ersetzen das gezeichnete Sprite */
const SPRITES = {};
try {
  const raw = typeof localStorage !== 'undefined' && localStorage.getItem('angelspiel.sprites');
  const all = raw ? JSON.parse(raw) : {};
  for (const id in all) if (FISH_BY_ID[id] && all[id] && all[id].data && typeof Image !== 'undefined') { const img = new Image(); img.src = all[id].data; SPRITES[id] = img; }
} catch (e) { }
/* Fischbilder: ein großes Bild mit allen Arten (nach alten Zeichentafeln, Köpfe rechts) */
export const ATLAS = {"crucian":[0,0,138,99],"plaice":[139,0,138,86],"turbot":[278,0,138,86],"silverbream":[417,0,138,83],"bream":[556,0,138,79],"gibel":[695,0,138,79],"flounder":[834,0,138,78],"garfish":[0,100,138,78],"rudd":[139,100,138,76],"tench":[278,100,138,72],"asp":[417,100,138,71],"roach":[556,100,138,71],"carp":[695,100,138,71],"perch":[834,100,138,69],"ruffe":[0,179,138,67],"vimba":[139,179,138,66],"dace":[278,179,138,66],"ide":[417,179,137,64],"brooktrout":[555,179,138,63],"barbel":[694,179,138,62],"grayling":[833,179,138,62],"whitefish":[0,247,138,61],"chub":[139,247,138,59],"nase":[278,247,138,59],"wels":[417,247,135,59],"smelt":[553,247,138,58],"rainbowtrout":[692,247,138,58],"stickleback":[831,247,138,57],"zander":[0,309,138,57],"gudgeon":[139,309,138,55],"seabass":[278,309,138,55],"bleak":[417,309,138,52],"herring":[556,309,138,52],"whiting":[695,309,138,52],"salmon":[834,309,138,51],"eel":[0,367,138,49],"browntrout":[139,367,138,48],"mackerel":[278,367,138,46],"char":[417,367,138,45],"pike":[556,367,137,42],"seatrout":[694,367,138,41],"sturgeon":[833,367,137,40],"loach":[0,417,138,40],"saithe":[139,417,138,40],"burbot":[278,417,138,26],"cod":[417,417,138,57]};
let atlas = null, crabs = null; const waiting = new Set();
if (typeof Image !== 'undefined') { atlas = new Image(); atlas.onload = () => { for (const f of waiting) f(); waiting.clear(); }; atlas.src = new URL('./fische.png', import.meta.url).href; crabs = new Image(); crabs.src = new URL('./krebse.png', import.meta.url).href; }
export const spritesReady = () => !atlas || (atlas.complete && atlas.naturalWidth > 0);
export function whenSprites(f) { spritesReady() ? f() : waiting.add(f); }
function blitSprite(canvas, img, r) {
  const W = Math.max(r[2], r[3] * 2), H = W >> 1; canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d'); g.imageSmoothingEnabled = false; g.clearRect(0, 0, W, H); g.drawImage(img, r[0], r[1], r[2], r[3], (W - r[2]) >> 1, (H - r[3]) >> 1, r[2], r[3]);
}
/* Fisch in seiner echten Pixelgröße zeichnen (Seitenverhältnis 2:1). Eigene Bilder aus der Werkstatt gehen vor. */
export function drawFish(canvas, id) {
  const own = SPRITES[id], go = i => blitSprite(canvas, i, [0, 0, i.naturalWidth, i.naturalHeight]);
  if (own) { if (own.complete && own.naturalWidth) return go(own); own.addEventListener('load', () => go(own), { once: true }); canvas.width = 140; canvas.height = 70; return; }
  if (CRAB_ATLAS[id]) { const q = () => blitSprite(canvas, crabs, CRAB_ATLAS[id]); if (!crabs) return drawFishProcedural(canvas, id, 4); if (crabs.complete && crabs.naturalWidth) return q(); canvas.width = 140; canvas.height = 70; crabs.addEventListener('load', q, { once: true }); return; }
  if (!atlas || !ATLAS[id]) return drawFishProcedural(canvas, id, 4);
  if (spritesReady()) return blitSprite(canvas, atlas, ATLAS[id]);
  canvas.width = 140; canvas.height = 70; waiting.add(() => blitSprite(canvas, atlas, ATLAS[id]));
}
