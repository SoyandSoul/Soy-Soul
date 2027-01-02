// Angelspiel – kleine Pixelbilder für Laden und Aufträge (12 x 12), gezeichnet als Buchstabenraster
const P = { k: '#1c120a', w: '#f7ecd6', g: '#a9b4c0', G: '#66707c', b: '#8a5a30', B: '#5c3a1e', o: '#e8743b', O: '#a8481c', y: '#ffcf5a', Y: '#c48a1c', c: '#5aa6d6', C: '#2f6fa8', n: '#6b9b3f', N: '#3e6324', r: '#d2443a', R: '#8f2f24', p: '#f0b0a0',
  s: '#f0dfb4', S: '#cfb27c', t: '#c07a3c', T: '#8f5426', l: '#a9dd78', m: '#f3e7c8', M: '#c9b184', v: '#cf666c', V: '#963f47', q: '#dfe4ea', Q: '#93a0ab', u: '#9c5644', U: '#673328', e: '#a9bdca', E: '#6b8494', h: '#5cc6d0',
  0: '#f0a878', 1: '#e9c48e', 2: '#cb743c', 3: '#8c4720', 4: '#eeb084', 5: '#b98849', 6: '#c98468' };
const A = {
  rod: ['..........kk', '.........kbk', '........kbk.', '.......kbk.w', '......kbk..w', '.....kbk...w', '....kbk....w', '...kBk.....w', '..kBGk....kr', '.kBkGgk...kw', 'kBk.kk.....k', 'kk..........'],
  reel: ['....kkkk....', '..kkggggkk..', '.kggGGGGggk.', '.kgGkkkkGgk.', 'kgGkwwwwkGgk', 'kgGkwyywkGgk', 'kgGkwyywkGgk', 'kgGkwwwwkGgk', '.kgGkkkkGgk.', '.kggGGGGggkk', '..kkggggkkbk', '....kkkk.kk.'],
  line: ['..kkkkkkkk..', '..kbbbbbbk..', '...kwcwck...', '...kcwcwk...', '...kwcwck...', '...kcwcwkkk.', '...kwcwckwwk', '...kcwcwk..w', '...kwcwck.w.', '..kbbbbbbkw.', '..kkkkkkkk..', '............'],
  net: ['...kkkkkk...', '..kggggggk..', '.kgwkwkwkgk.', '.kgkwkwkwgk.', '.kgwkwkwkgk.', '..kgkwkwgk..', '...kggggk...', '....kkkk....', '.....kbk....', '.....kbk....', '.....kBk....', '.....kkk....'],
  lamp: ['............', '..kkkkkkkk..', '.kooooooook.', 'kokkkkkkkkok', 'kok.kyyk.kok', 'kkkkyyyykkkk', 'kOkkywwykkOk', '.kk.kyyk.kk.', '....kkkk....', '...y.yy.y...', '..y..yy..y..', '............'],
  thermos: ['....kkkk....', '...kGggGk...', '...kGGGGk...', '...kkkkkk...', '..kcccccCk..', '..kcwcccCk..', '..kcwcccCk..', '..kcwcccCk..', '..kccccCCk..', '..kccccCCk..', '..kkkkkkkk..', '............'],
  waders: ['..kk....kk..', '..kNk..kNk..', '..knkkkknk..', '..knnnnnnk..', '..knnnnnNk..', '..knnnnnNk..', '..knnkknNk..', '..knnkknNk..', '..knnkknNk..', '.kkNNkkNNkk.', 'kNNNNkkNNNNk', 'kkkkkkkkkkkk'],
  finder: ['.kkkkkkkkkk.', '.kGGGGGGGGk.', '.kGkkkkkkGk.', '.kGkCCCCkGk.', '.kGkCnnCkGk.', '.kGknCnnkGk.', '.kGkkkkkkGk.', '.kGrGGyGnGk.', '.kGGGGGGGGk.', '.kkkkkkkkkk.', '...kG..Gk...', '...kk..kk...'],
  bed: ['............', '............', 'kk..........', 'kwk.........', 'kwwkkkkkkkkk', 'kwwnnnnnnnnk', 'kknnnnnnnnNk', 'kBBBBBBBBBBk', '.kk.kB.kB.k.', '.k.kB...kBk.', '.kkk.....kk.', '............'],
  fuel: ['...kkkkk....', '..kooooOk.k.', '..kowwoOkkok', '..kowwoOk.ok', '..kooooOk.ok', '..kooooOkkok', '..krrrrRkk..', '..krrrrRk...', '..krrrrRk...', '..krrrrRk...', '.kkkkkkkkk..', '............'],
  b_row: ['............', '........kk..', '.......kbk..', '..k...kbk...', '..kk.kbk..kk', '.krrkrrrrrrk', '.kwwwwwwwwwk', '.kwwwwwwwwk.', '..krrrrrrk..', '...kkkkkk...', 'cc.cccc.cccc', '............'],
  b_gummi: ['............', '............', 'kk..........', 'kGk.........', 'krk.........', 'kGkkkkkkkk..', 'kGkggggggGk.', '.kgggggggGGk', '.kooooooooOk', '..kkkkkkkkk.', 'cc.cccc.cccc', '............'],
  b_kutter: ['.....y......', '.y...y...y..', '..y..y..y...', '...y.y.y....', '....yy..kkk.', '.....ykkrrk.', 'kkk..yykcwk.', 'knnkkykkcwkk', 'knnnnnnnnnnk', '.kwwwwwwwwk.', '.kRRRRRRRRk.', 'cckkkkkkkkcc'],
  b_hochsee: ['...w........', '...w....yyyy', '..kkkk..y..y', '..kCCk..y..y', '..kcwk..y..y', 'kkkcwk..y..y', 'kwkwwkkkykkk', 'kwwwwwwwwwwk', 'kCCCCCCCCCCk', '.kCCCCCCCCk.', '.kRRRRRRRRk.', 'cckkkkkkkkcc'],
  pot: ['.....kk.....', '....kwwk....', '...kkkkkk...', '..kooooook..', '.koCoCoCook.', '.kooooooook.', '.koCoCoCook.', '.kooooooook.', '.koCoCoCook.', '.kbbbbbbbbk.', '.kBBBBBBBBk.', '.kkkkkkkkkk.'],
  b_fisch: ['.....k......', '.....k......', '...kkkkk....', '...krrrk....', '...kcwck...k', '...kwwwk..kk', 'kkkkwwwkkkwk', 'kwwwwwwwwwwk', 'kCCCCCCCCCk.', '.kRRRRRRRk..', 'cckkkkkkkccc', '............'],
  lights: ['k..........k', 'bk........kb', 'bkkk....kkkb', 'b.y.kkkk.r.b', 'b.y..cc..r.b', 'b....cc....b', 'b..........b', 'b..........b', 'b..........b', 'b..........b', 'B..........B', 'B..........B'],
  smoker: ['....kk.g....', '....kGk.g...', '....kGk.....', '..kkkkkkkk..', '..kGGGGGGk..', '..kGkkkkGk..', '..kGkppkGk..', '..kGkkkkGk..', '..kGGGGGGk..', '..kGkoykGk..', '..kkkkkkkk..', '...kk..kk...'],
  board: ['.kkkkkkkkkk.', '.kbbbbbbbbk.', '.kbwwbbwwbk.', '.kbwwbbwkbk.', '.kbwkbbwwbk.', '.kbbbbbbbbk.', '.kbwwwbwwbk.', '.kbwkwbwwbk.', '.kbbbbbbbbk.', '.kkkkkkkkkk.', '..kB....Bk..', '..kk....kk..'],
  cooler: ['....kkkk....', '...kw..wk...', '.kkkkkkkkkk.', '.kwwwwwwwwk.', '.kwwwwwwwwk.', '.kkkkkkkkkk.', '.kCCCCCCCCk.', '.kCccccccCk.', '.kCCCCCCCCk.', '.kCCCCCCCCk.', '.kkkkkkkkkk.', '............'],
  star: ['.....kk.....', '....kyyk....', '....kyyk....', 'kkkkyyyykkkk', 'kyyywwyyyyYk', '.kyyyyyyyYk.', '..kyyyyyYk..', '..kyyyyyYk..', '.kyyyYYyyYk.', '.kyYYkkYYYk.', '.kkk....kkk.', '............'],
  task: ['.kkkkkkkkk..', '.kwwwwwwwk..', '.kwnwkkkwk..', '.kwnwwwwwk..', '.kwwwwwwwk..', '.kwnwkkkwk..', '.kwnwwwwwk..', '.kwwwwwwwk..', '.kwgwkkwwk..', '.kwgwwwwwk..', '.kwwwwwwwk..', '.kkkkkkkkk..'],
  pond: ['............', '............', '...kkkkkk...', '.kkcccccckk.', 'kccwwcccccck', 'kccccoocccck', 'kcccooooocck', 'kccccoocccck', 'kCccccccwwCk', '.kkCCCCCCkk.', '...kkkkkk...', '............'],
  heart: ['............', '..kk....kk..', '.krrk..krrk.', 'krwrrkkrrrrk', 'krwrrrrrrrRk', 'krrrrrrrrrRk', '.krrrrrrrRk.', '..krrrrrRk..', '...krrrRk...', '....krRk....', '.....kk.....', '............'],
  cup: ['............', '.kkkkkkkkkk.', '.kXwXXXXXXk.', 'kkXwXXXXXXkk', 'k.kXwXXXXk.k', '.kkXXXXXXkk.', '...kXXXXk...', '....kXXk....', '.....kk.....', '....kXXk....', '...kXXXXk...', '...kkkkkk...'],
  hat: ['............', '............', '...kkkkkk...', '..kXXwXXXk..', '..kXXXXXXk..', '..kXXXXXXk..', '..kkkkkkkk..', '.kXXXXXXXXk.', 'kXXXXXXXXXXk', 'kkkkkkkkkkkk', '............', '............'],
  rodx: ['..........kk', '.........kXk', '........kXk.', '.......kwk.w', '......kXk..w', '.....kXk...w', '....kwk....w', '...kXk.....w', '..kXGk....kr', '.kXkGgk...kw', 'kXk.kk.....k', 'kk..........'],
  flag: ['..kk........', '..kbkkkkkk..', '..kbXXXXXXk.', '..kbXwXXXXk.', '..kbXXXXXk..', '..kbXXXXXXk.', '..kbkkkkkk..', '..kbk.......', '..kbk.......', '..kbk.......', '..kbk.......', '..kkk.......'],
  medal: ['.rrwk..kwrr.', '.krrwkkwrrk.', '..krrwwrrk..', '...krrrrk...', '...kkkkkk...', '..kXXXXXXk..', '.kXwwXXXXxk.', '.kXwXxxXXxk.', '.kXXXxxXXxk.', '.kXXXXXXxxk.', '..kXXXXxxk..', '...kkkkkk...'],
  bait: ['............', '.....kkk....', '.....kGk....', '.....kGk....', '....kXXk....', '...kXwXXk...', '...kXXXXk...', '...kXXXXk...', '....kXXk.k..', '.....kk.kGk.', '......kkGk..', '.......kk...']
};
/* Köder: 14 x 14 ohne Rand gezeichnet, den dunklen Umriss setzt outline() */
const BAIT = {
  bread: ['..tttttttttt..', '.tssssssssssT.', 'tsswsssssssssT', 'tswssssssSsssT', 'tsssssssssssST', '.tsssSssssssT.', '.tssssssssssT.', '.tswsssssSssT.', '.tssssssssssT.', '.tsssSssssssT.', '.tssssssswssT.', '.tsSssssssssT.', '.tssssssssSST.', '..TTTTTTTTTT..'],
  corn: ['.....yyyy.....', '....ywyyyy....', '....yyYyyY....', '...lywyyyyn...', '...lyyYyyYn...', '..lnywyyyynN..', '..lnyyYyyYnN..', '..lnnwyyynnN..', '..lnnyYyynnN..', '...lnnyynnN...', '...lnnnnnnN...', '....lnnnnN....', '.....lnnN.....', '......nN......'],
  maggot: ['..............', '.....mmmm.....', '...mmwwwmmm...', '..mwwMmmmMmm..', '.mwwmMmmmMmmm.', '.mwmmMmmmmMmmM', 'mwmMM.....MmmM', 'mmmm.......MmM', 'mmMM......MmmM', 'kkm.......mmM.', 'kk.......MmmM.', '........mmmM..', '.........MM...', '..............'],
  worm: ['..............', '.vvvv.........', 'vpppvvv.......', 'vv..vvvv..vvv.', '.....vvvV.vpvV', '......vvvV.vvV', '.....0vvV..vvV', '....000V...vvV', '...000V...vvvV', '...0vV...vvvV.', '...vpv..vvvV..', '...vvpvvvvV...', '....vvvvVV....', '..............'],
  dough: ['..............', '..............', '.....1111.....', '...11w1111....', '..1ww11115111.', '.1ww1111511115', '.1w1111511w115', '.1111115111115', '.111551111w115', '.1511111111155', '.1111111551115', '.511115511115.', '..5511111155..', '....555555....'],
  lure: ['..............', '...lllll......', '.lllnnnnnn....', 'llwwnnnnnnnn..', 'llwknnnnnnnnnN', '.nnnnnnnnnNNNN', '.yyyyyyyNN.nNN', '..yyyyyy...nnN', '.....g.....nnN', '.....g......nN', '..g..g........', '..g..g........', '..gggg........', '..............'],
  spinner: ['......gg......', '......gg......', '....qqqg......', '...qwwqqQ.....', '..qwwqqqQ.....', '..qwqqqqQ.....', '..qqqrqQQ.....', '..qqqqqQQ.....', '...qqQQrr.....', '.......rr.....', '......yyY.....', '......yyY..g..', '.......g...g..', '.......ggggg..'],
  boilie: ['..............', '...2222.......', '..244223......', '.24422233.....', '.22222223.....', '.22222233.....', '..2223kkkkk...', '...33k222233..', '....k2442223..', '....k24222233.', '....k22222233.', '.....2222233..', '......33333...', '..............'],
  deadbait: ['..............', '..............', '.....EEEE....E', '...EEEeeeEE.EE', '..EeeeeeeeeEEe', '.ewkeeeEeeeeEe', '.eeeeeeEeeeeE.', '.eewwweeeeeEEe', '..wwwwwwweE.Ee', '....wwww.....E', '.......g......', '....g..g......', '....gggg......', '..............'],
  lugworm: ['..............', '..uuuu........', '.u66uuur......', '.uuuUuuur.....', '.....uuuUr....', '......uuuur...', '......uUuur...', '.....ruuuU....', '...rruuUu.....', '..ruuuuU......', '.ruUuur.......', '.uuur.........', '.u6U..........', '..uUU.........'],
  feather: ['......q.......', '......qhh.....', '......qhhhh...', '......q.hhww..', '......q...w...', '....ooq.......', '..ooooq.......', '..wwo.q.......', '...w..q.......', '......qyy.....', '......qyyyy...', '......q.yyww..', '..g...q...w...', '..ggggg.......']
};
function outline(rows) { const n = rows.length, at = (x, y) => rows[y]?.[x] && rows[y][x] !== '.' ? rows[y][x] : ''; return Array.from({ length: n + 2 }, (_, y) => Array.from({ length: n + 2 }, (_, x) => at(x - 1, y - 1) || (at(x - 2, y - 1) || at(x, y - 1) || at(x - 1, y - 2) || at(x - 1, y) ? 'k' : '.')).join('')); }
for (const k in BAIT) A['bait_' + k] = outline(BAIT[k]);
export const baitIcon = b => icon(BAIT[b.id] ? 'bait_' + b.id : 'bait', b.color);
/* Ruten, Rollen und Schnüre: gleiche Grundform, eigene Farben und Einzelheiten je Stück. X Farbe, x dunkler Ton, y Zierfarbe */
const R0 = ['..........kk', '.........kXk', '........kXk.', '.......kXk.w', '......kXk..w', '.....kXk...w', '....kXk....w', '...kXk.....w', '..kyxk....kr', '.kykGgk...kw', 'kyk.kk.....k', 'kk..........'], swap = (g, m) => g.map((r, y) => [...r].map((c, x) => m[y + ',' + x] || c).join(''));
const GEARS = {
  rod_bamboo: [swap(R0, { '2,9': 'Y', '4,7': 'Y', '6,5': 'Y' }), '#d2a94e', '#b5523c'], rod_tele: [swap(R0, { '2,9': 'q', '5,6': 'q', '7,4': 'q' }), '#3f6fa8', '#22262c'],
  rod_ice: [['............', '............', '.......kk...', '......kXk...', '.....kXkw...', '....kXk.w...', '...kyk..w...', '..kykGk.w...', '.kykGGgkw...', '.kkk.kk.r...', 'hhhhhhhkkhhh', 'wwwwwwwwwwww'], '#5aa6d6', '#e8743b'],
  rod_feeder: [swap(R0, { '0,10': 'r', '0,11': 'r', '1,10': 'r', '8,11': 'G', '9,11': 'G', '9,10': 'G', '10,11': 'G' }), '#6b9b3f', '#5c3a1e'], rod_spin: [swap(R0, { '8,10': 'g', '8,11': 'y', '9,11': 'g', '10,11': 'r' }), '#d2443a', '#22262c'],
  rod_carp: [swap(R0, { '2,9': 'x', '4,7': 'x', '9,4': 'y', '9,5': 'G', '8,11': 'Y', '9,11': 'Y' }), '#4a5a3a', '#c48a1c'], rod_surf: [['.........kkk', '........kXXk', '.......kXXkw', '......kXXk.w', '.....kwwk..w', '....kXXk...w', '...kXXk....w', '..kwwk.....w', '.kyyGkk...kG', 'kyykGggk..GG', 'kyk.kkk...kG', 'kk..........'], '#5a7fb0', '#2f4f86'],
  reel_r1: [A.reel, '#a77b4a', '#5c3a1e'], reel_r2: [A.reel, '#a9b4c0', '#66707c'], reel_r3: [A.reel, '#5aa6d6', '#2f6fa8'], reel_r4: [A.reel, '#ffcf5a', '#c48a1c'],
  line_l1: [A.line, '#dfe4ea', '#f7ecd6'], line_l2: [A.line, '#a9dd78', '#6b9b3f'], line_l3: [A.line, '#e8743b', '#ffcf5a'], line_l4: [A.line, '#5aa6d6', '#2f6fa8'], line_l5: [A.line, '#a9b4c0', '#66707c']
};
for (const k in GEARS) { const g = GEARS[k][0], m = k.startsWith('reel') ? { g: 'X', G: 'x' } : k.startsWith('line') ? { w: 'X', c: 'x' } : null; A[k] = m ? g.map((r, y) => [...r].map((c, x) => k.startsWith('line') && x > 7 ? c === 'w' ? 'X' : c : m[c] || c).join('')) : g; }
export const gearIcon = (kind, id) => { const G = GEARS[kind + '_' + id]; return G ? icon(kind + '_' + id, G[1], G[2]) : icon(kind); };
export const MEDAL = [['#d98c55', '#a35f31'], ['#dbe3ea', '#93a0ab'], ['#ffcf5a', '#c48a1c']], MEDAL_NAME = ['Bronze', 'Silber', 'Gold'];
export const medalIcon = t => icon('medal', ...MEDAL[t]);
const cache = {};
export function icon(name, color, dark) {
  const key = name + (color || '') + (dark || ''); if (cache[key]) return cache[key]; const g = A[name] || A.star, by = {};
  g.forEach((row, y) => { for (let x = 0; x < row.length; x++) { const c = row[x]; if (c === '.') continue; let n = 1; while (row[x + n] === c) n++; (by[c] = by[c] || []).push(`M${x} ${y}h${n}v1h-${n}z`); x += n - 1; } });
  return cache[key] = `<svg class="pxi" viewBox="0 0 ${g[0].length} ${g.length}" shape-rendering="crispEdges" aria-hidden="true">${Object.entries(by).map(([c, d]) => `<path fill="${c === 'X' ? color : c === 'x' ? dark || color : (c === 'y' || c === 'Y') && dark && name.startsWith('rod_') ? c === 'y' ? dark : P.Y : P[c]}" d="${d.join('')}"/>`).join('')}</svg>`;
}
export const starRow = (n, max = 3) => `<span class="stars" aria-label="${n} von ${max} Sternen">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}">★</i>`).join('')}</span>`;
