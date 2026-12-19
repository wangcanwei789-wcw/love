/**
 * 像素图标系统：用字符网格手绘的小图标，渲染为 crisp 的 SVG。
 * 每个字符对应调色板中的一种颜色，'.' 为透明。
 * 同时被 .astro 组件（服务端）与浏览器脚本（客户端）使用。
 */

const PALETTE: Record<string, string> = {
  k: '#3b1d0a', // 描边深棕
  r: '#e43b44',
  R: '#a22633',
  p: '#ff9fb0',
  w: '#ffffff',
  y: '#f7c936',
  Y: '#d08a1c',
  o: '#e8892b',
  b: '#8a4b1c',
  B: '#c98a4b',
  m: '#6b3a17',
  c: '#fbe4b0',
  C: '#e3b77a',
  g: '#6cbf45',
  G: '#2f7a32',
  u: '#5aa0f0',
  U: '#2b5fae',
  l: '#cfeaff',
  s: '#c9bfae',
  S: '#7d6e5e',
  F: '#ffd3a8',
  v: '#9b6bd6',
  // 随季节变化的颜色（CSS 变量）
  L: 'var(--leaf)',
  D: 'var(--leaf-dark)',
  H: 'var(--leaf-light)',
};

type Grid = readonly string[];

function recolor(grid: Grid, map: Record<string, string>): string[] {
  return grid.map((row) => row.replace(/./g, (ch) => map[ch] ?? ch));
}

function mirror(grid: Grid): string[] {
  return grid.map((row) => row.split('').reverse().join(''));
}

const heart: Grid = [
  '..kkk...kkk..',
  '.kpprk.krrrk.',
  'kpwrrrkrrrrrk',
  'kprrrrrrrrrRk',
  'krrrrrrrrrrRk',
  'krrrrrrrrrRRk',
  '.krrrrrrrRRk.',
  '..krrrrrRRk..',
  '...krrrRRk...',
  '....krRRk....',
  '.....kRk.....',
  '......k......',
];

const house: Grid = [
  '......kk......',
  '.....kRRk.....',
  '....kRrrRk....',
  '...kRrrrrRk...',
  '..kRrrrrrrRk..',
  '.kRrrrrrrrrRk.',
  'kkkkkkkkkkkkkk',
  '.kcccccccccck.',
  '.kckkkcckkkck.',
  '.kckukckbbkck.',
  '.kckkkckbbkck.',
  '.kccccckbykck.',
  '.kccccckbbkck.',
  'kkkkkkkkkkkkkk',
];

const sign: Grid = [
  'kkkkkkkkkkkkkk',
  'kBBBBBBBBBBBBk',
  'kBmmmmmmmmBBBk',
  'kBBBBBBBBBBBBk',
  'kBmmmmmmBBBBBk',
  'kBBBBBBBBBBBBk',
  'kbbbbbbbbbbbbk',
  'kkkkkkkkkkkkkk',
  '.....kbBk.....',
  '.....kbBk.....',
  '.....kbBk.....',
  '...ggkbBkgg...',
  '..gGGkbBkGGg..',
  '.kkkkkkkkkkkk.',
];

const letter: Grid = [
  'kkkkkkkkkkkkkk',
  'kkcccccccccckk',
  'kckcccccccckck',
  'kcckcccccckcck',
  'kccckcccckccck',
  'kcccckrrkcccck',
  'kccccrrrrcccck',
  'kcccccrrccccck',
  'kCCCCCCCCCCCCk',
  'kkkkkkkkkkkkkk',
];

const frame: Grid = [
  'kkkkkkkkkkkkkk',
  'kooooooooooook',
  'kokkkkkkkkkkok',
  'kokllllllllkok',
  'koklllllyylkok',
  'koklllllyylkok',
  'koklgggllggkok',
  'kokgGgggggGkok',
  'kokGGGGGGGGkok',
  'kokkkkkkkkkkok',
  'kooooooooooook',
  'kkkkkkkkkkkkkk',
];

const calendar: Grid = [
  'kkkkkkkkkkkkkk',
  'krrrrrrrrrrrrk',
  'krwrrrrrrrrwrk',
  'krrrrrrrrrrrrk',
  'kkkkkkkkkkkkkk',
  'kcccccccccccck',
  'kcScScScScScck',
  'kcccccccccccck',
  'kcScScrrcScSck',
  'kcccccrrccccck',
  'kcScScScScScck',
  'kcccccccccccck',
  'kkkkkkkkkkkkkk',
];

const scroll: Grid = [
  '.kkkkkkkkkkkk.',
  'kBBBBBBBBBBBBk',
  '.kkkkkkkkkkkk.',
  '..kcccccccck..',
  '..kcSSSSSSck..',
  '..kcccccccck..',
  '..kcSSSScccck.',
  '..kcccccccck..',
  '..kcSSSSScck..',
  '..kcccccccck..',
  '..kcccccrrck..',
  '.kkkkkkkkkkkk.',
  'kBBBBBBBBBBBBk',
  '.kkkkkkkkkkkk.',
];

const star: Grid = [
  '.....k.....',
  '....kyk....',
  '....kyk....',
  'kkkkyyykkkk',
  '.kyyyyyyyk.',
  '..kyyyyyk..',
  '..kyyyyyk..',
  '..kyykyyk..',
  '.kyyk.kyyk.',
  '.kkk...kkk.',
];

const coin: Grid = [
  '..kkkkkk..',
  '.kyyyyyyk.',
  'kyywwyyyYk',
  'kywyyyyyYk',
  'kyyyyyyyYk',
  'kyyyyyyyYk',
  'kyyyyyyYYk',
  'kYyyyyYYYk',
  '.kYYYYYYk.',
  '..kkkkkk..',
];

const ring: Grid = [
  '....kkkk....',
  '...kluulk...',
  '...kuUUuk...',
  '....kkkk....',
  '..kkyyyykk..',
  '.kyykkkkyyk.',
  'kyk......kyk',
  'kyk......kyk',
  'kyk......kYk',
  '.kYk....kYk.',
  '..kkYYYYkk..',
  '....kkkk....',
];

const gift: Grid = [
  '...kk..kk...',
  '..krrkkrrk..',
  '...kkrrkk...',
  'kkkkkrrkkkkk',
  'kuuuurruuuuk',
  'kkkkkrrkkkkk',
  '.kuuurruuuk.',
  '.kuuurruuuk.',
  '.kUuurruuUk.',
  '.kUUUrrUUUk.',
  '.kkkkkkkkkk.',
];

const flower: Grid = [
  '...kk.kk...',
  '..kppkppk..',
  '.kpppkpppk.',
  '.kppyyyppk.',
  '..kpyyypk..',
  '.kppkykppk.',
  '..kk.g.kk..',
  '....kgk....',
  '..kggkgk...',
  '...kkgk....',
  '....kgk....',
];

const sun: Grid = [
  '.....o.....',
  '.o...o...o.',
  '..o.....o..',
  '....kkk....',
  '...kyyyk...',
  'oo.kyyyk.oo',
  '...kyyYk...',
  '....kkk....',
  '..o.....o..',
  '.o...o...o.',
  '.....o.....',
];

const leaf: Grid = [
  '........kk.',
  '......kkok.',
  '....kkooYk.',
  '...koooYook',
  '..koooYoook',
  '.koooYooook',
  '.kooYoooook',
  '.koYoooook.',
  '..kYoooook.',
  '.kYkkkkkk..',
  'kY.........',
];

const snowflake: Grid = [
  '.....u.....',
  '...u.u.u...',
  '....uUu....',
  '.u...U...u.',
  '..u..U..u..',
  'uUUUUUUUUUu',
  '..u..U..u..',
  '.u...U...u.',
  '....uUu....',
  '...u.u.u...',
  '.....u.....',
];

const check: Grid = [
  '........kk',
  '.......kgk',
  'k.....kgk.',
  'kk...kgk..',
  'kgk.kgk...',
  '.kgkgk....',
  '..kgk.....',
  '...k......',
];

const exclaim: Grid = [
  '.kkk.',
  'kyyyk',
  'kyyyk',
  'kyyyk',
  'kyyyk',
  '.kyk.',
  '.kyk.',
  '..k..',
  '.....',
  '.kkk.',
  'kyyyk',
  '.kkk.',
];

const pin: Grid = [
  '..kkkkk..',
  '.krrrrrk.',
  'krrwwrrrk',
  'krrkwkrRk',
  'krrkkkrRk',
  'krrrrrrRk',
  '.krrrrRk.',
  '.krrrRRk.',
  '..krrRk..',
  '..krRRk..',
  '...kRk...',
  '....k....',
];

const clock: Grid = [
  '...kkkkk...',
  '.kkccccckk.',
  '.kccckccck.',
  'kcccckcccck',
  'kcccckcccck',
  'kcccckkkcck',
  'kccccccccck',
  'kccccccccck',
  '.kccccccck.',
  '.kkccccckk.',
  '...kkkkk...',
];

const tree: Grid = [
  '......kkkk......',
  '....kkLLLLkk....',
  '...kLLHHLLLLk...',
  '..kLLHHLLLLLLk..',
  '.kLLHLLLLLLDLLk.',
  '.kLLLLLLLLDLLLk.',
  'kLLLLLLLLLLLDLLk',
  'kLLDLLLLLLLLLDLk',
  'kLLLLLLLDLLLLLLk',
  'kDLLLLLLLLLLLLDk',
  '.kDLLLLDLLLLLDk.',
  '.kDDLLLLLLLLDDk.',
  '..kkDDDDDDDDkk..',
  '....kkkbbkkk....',
  '......kbBk......',
  '......kbBk......',
  '......kbBk......',
  '.....kbbBBk.....',
  '....kkkkkkkk....',
];

const portrait: Grid = [
  '....kkkkkkkk....',
  '...kbbbbbbbbk...',
  '..kbbbBBbbbbbk..',
  '.kbbBBbbbbbbbbk.',
  '.kbbbbbbbbbbbbk.',
  '.kbbFFFFFFFFbbk.',
  '.kbFFFFFFFFFFbk.',
  '.kbFFkFFFFkFFbk.',
  '.kbFFkFFFFkFFbk.',
  '.kbFpFFFFFFpFbk.',
  '.kbFFFFkkFFFFbk.',
  '..kbFFFFFFFFbk..',
  '..kkFFFFFFFFkk..',
  '...kkuuuuuukk...',
  '..kuuuuuuuuuuk..',
  '.kuuuuuuuuuuuuk.',
];

const faceHappy: Grid = [
  '...kkkkk...',
  '.kkyyyyykk.',
  '.kyyyyyyyk.',
  'kyykyyykyyk',
  'kyykyyykyyk',
  'kyyyyyyyyyk',
  'kpykyyykypk',
  'kyyykkkyyyk',
  '.kyyyyyyyk.',
  '.kkyyyyykk.',
  '...kkkkk...',
];

const faceSad: Grid = [
  '...kkkkk...',
  '.kkyyyyykk.',
  '.kyyyyyyyk.',
  'kyykyyykyyk',
  'kyykyyykyyk',
  'kyuyyyyyyyk',
  'kyuykkkyyyk',
  'kyykyyykyyk',
  '.kyyyyyyyk.',
  '.kkyyyyykk.',
  '...kkkkk...',
];

const faceCalm: Grid = [
  '...kkkkk...',
  '.kkyyyyykk.',
  '.kyyyyyyyk.',
  'kyyyyyyyyyk',
  'kykkyyykkyk',
  'kyyyyyyyyyk',
  'kpyyyyyyypk',
  'kyyykkkyyyk',
  '.kyyyyyyyk.',
  '.kkyyyyykk.',
  '...kkkkk...',
];

const arrowRight: Grid = [
  'kk.....',
  'kyk....',
  'kyyk...',
  'kyyyk..',
  'kyyyyk.',
  'kyyyk..',
  'kyyk...',
  'kyk....',
  'kk.....',
];

const close: Grid = [
  'kk.....kk',
  'krk...krk',
  '.krk.krk.',
  '..krkrk..',
  '...krk...',
  '..krkrk..',
  '.krk.krk.',
  'krk...krk',
  'kk.....kk',
];

const folder: Grid = [
  '.kkkkk........',
  'koyyyyk.......',
  'koyyyyykkkkkk.',
  'koyyyyyyyyyyyk',
  'koyyyyyyyyyyyk',
  'koyyyyyyyyyyyk',
  'koYYYYYYYYYYYk',
  'koYYYYYYYYYYYk',
  'koYYYYYYYYYYYk',
  'koYYYYYYYYYYYk',
  'kbbbbbbbbbbbbk',
  '.kkkkkkkkkkkk.',
];

export const pencil: Grid = [
  '........kk..',
  '.......kppk.',
  '......kpppk.',
  '.....ksspk..',
  '....kyysk...',
  '...kyyyk....',
  '..kyyyk.....',
  '.kyyYk......',
  '.kcyk.......',
  '.kck........',
  '.kk.........',
  '............',
];

const ICONS = {
  heart,
  'heart-empty': recolor(heart, { r: 'S', R: 'm', p: 's', w: 's' }),
  house,
  sign,
  letter,
  frame,
  calendar,
  scroll,
  star,
  coin,
  ring,
  gift,
  flower,
  sun,
  leaf,
  snowflake,
  check,
  exclaim,
  pin,
  clock,
  tree,
  'portrait-a': portrait,
  'portrait-b': recolor(portrait, { b: 'o', B: 'y', u: 'r' }),
  'face-happy': faceHappy,
  'face-sad': faceSad,
  'face-calm': faceCalm,
  'face-angry': recolor(faceSad, { y: 'o', u: 'o' }),
  'arrow-right': arrowRight,
  'arrow-left': mirror(arrowRight),
  close,
  folder,
  pencil,
} satisfies Record<string, Grid>;

export type IconName = keyof typeof ICONS;

export interface IconOptions {
  /** 每个像素点渲染成多少 CSS 像素，默认 2 */
  scale?: number;
  className?: string;
  label?: string;
}

const cache = new Map<string, string>();

function buildPaths(grid: Grid): string {
  const byColor = new Map<string, string>();
  grid.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x]!;
      if (ch === '.' || ch === ' ' || !PALETTE[ch]) {
        x += 1;
        continue;
      }
      let len = 1;
      while (row[x + len] === ch) len += 1;
      byColor.set(ch, (byColor.get(ch) ?? '') + `M${x} ${y}h${len}v1h-${len}z`);
      x += len;
    }
  });
  let out = '';
  for (const [ch, d] of byColor) {
    const color = PALETTE[ch]!;
    out += color.startsWith('var(')
      ? `<path d="${d}" style="fill:${color}"/>`
      : `<path d="${d}" fill="${color}"/>`;
  }
  return out;
}

export function iconSvg(name: IconName, opts: IconOptions = {}): string {
  const grid = ICONS[name];
  const scale = opts.scale ?? 2;
  const w = Math.max(...grid.map((r) => r.length));
  const h = grid.length;
  let paths = cache.get(name);
  if (!paths) {
    paths = buildPaths(grid);
    cache.set(name, paths);
  }
  const a11y = opts.label
    ? `role="img" aria-label="${opts.label}"`
    : 'aria-hidden="true"';
  const cls = `px-icon${opts.className ? ` ${opts.className}` : ''}`;
  return `<svg class="${cls}" ${a11y} width="${w * scale}" height="${h * scale}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg">${paths}</svg>`;
}

export type Season = 'spring' | 'summer' | 'fall' | 'winter';

export const SEASON_ICON: Record<Season, IconName> = {
  spring: 'flower',
  summer: 'sun',
  fall: 'leaf',
  winter: 'snowflake',
};

export function moodIcon(mood?: string): IconName | null {
  if (!mood) return null;
  const m = mood.toLowerCase();
  if (/love|爱|心动|甜/.test(m)) return 'heart';
  if (/happy|开心|快乐|高兴|棒/.test(m)) return 'face-happy';
  if (/sad|难过|伤心|哭|想你/.test(m)) return 'face-sad';
  if (/angry|生气|气/.test(m)) return 'face-angry';
  if (/calm|平静|普通|安心/.test(m)) return 'face-calm';
  return null;
}
