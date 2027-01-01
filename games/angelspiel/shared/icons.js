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
const cache = {};
export function icon(name, color) {
  const key = name + (color || ''); if (cache[key]) return cache[key]; const g = A[name] || A.star, by = {};
  g.forEach((row, y) => { for (let x = 0; x < row.length; x++) { const c = row[x]; if (c === '.') continue; let n = 1; while (row[x + n] === c) n++; (by[c] = by[c] || []).push(`M${x} ${y}h${n}v1h-${n}z`); x += n - 1; } });
  return cache[key] = `<svg class="pxi" viewBox="0 0 ${g[0].length} ${g.length}" shape-rendering="crispEdges" aria-hidden="true">${Object.entries(by).map(([c, d]) => `<path fill="${c === 'X' ? color : P[c]}" d="${d.join('')}"/>`).join('')}</svg>`;
}
export const starRow = (n, max = 3) => `<span class="stars" aria-label="${n} von ${max} Sternen">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}">★</i>`).join('')}</span>`;
