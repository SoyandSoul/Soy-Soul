// Angelspiel – kleine Pixelbilder für Laden und Aufträge (12 x 12), gezeichnet als Buchstabenraster
const P = { k: '#1c120a', w: '#f7ecd6', g: '#a9b4c0', G: '#66707c', b: '#8a5a30', B: '#5c3a1e', o: '#e8743b', O: '#a8481c', y: '#ffcf5a', Y: '#c48a1c', c: '#5aa6d6', C: '#2f6fa8', n: '#6b9b3f', N: '#3e6324', r: '#d2443a', R: '#8f2f24', p: '#f0b0a0' };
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
const cache = {};
export function icon(name, color) {
  const key = name + (color || ''); if (cache[key]) return cache[key]; const g = A[name] || A.star, by = {};
  g.forEach((row, y) => { for (let x = 0; x < row.length; x++) { const c = row[x]; if (c === '.') continue; let n = 1; while (row[x + n] === c) n++; (by[c] = by[c] || []).push(`M${x} ${y}h${n}v1h-${n}z`); x += n - 1; } });
  return cache[key] = `<svg class="pxi" viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true">${Object.entries(by).map(([c, d]) => `<path fill="${c === 'X' ? color : P[c]}" d="${d.join('')}"/>`).join('')}</svg>`;
}
export const starRow = (n, max = 3) => `<span class="stars" aria-label="${n} von ${max} Sternen">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}">★</i>`).join('')}</span>`;
