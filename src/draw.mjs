// What a terminal screen is made of: colours, panels, bars and small pictures. Every part is plain text with colour codes, and without
// colour it says the same.
const RGB = { base: [23, 23, 28], raised: [35, 35, 43], line: [58, 58, 70], text: [236, 236, 241], dim: [146, 146, 160], pink: [240, 120, 190], deep: [160, 74, 128], good: [127, 209, 160], warn: [242, 192, 99], bad: [242, 116, 96], white: [255, 255, 255], block: [84, 84, 98] };
// 0: none. 8: the 256 colours every terminal has. 24: all of them.
let depth = 0;
export const setDepth = (d) => { depth = d; };
const code = ([r, g, b], ground) => (depth === 24 ? `\x1b[${ground};2;${r};${g};${b}m` : `\x1b[${ground};5;${r === g && g === b ? 232 + Math.min(23, Math.round(r / 11)) : 16 + 36 * Math.round(r / 51) + 6 * Math.round(g / 51) + Math.round(b / 51)}m`);
const rgb = (c) => (typeof c === 'string' ? RGB[c] : c);
export const ink = (s, c) => (depth && s ? `${code(rgb(c), 38)}${s}\x1b[39m` : s);
export const on = (s, c) => (depth ? `${code(rgb(c), 48)}${s}\x1b[49m` : s);
export const bold = (s) => (depth ? `\x1b[1m${s}\x1b[22m` : s);
export const dim = (s) => ink(s, 'dim');
export const mix = (a, b, t) => rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * Math.max(0, Math.min(1, t))));

const segments = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
// Wide signs, like Chinese and emoji, take two places in a terminal.
const wide = (s) => (/\p{Extended_Pictographic}|[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6]/u.test(s) ? 2 : 1);
const NARROW = /^[\x20-\x7e\u00a0-\u00a8\u00aa-\u00ad\u00af-\u02ff\u2010-\u2027\u2190-\u2193\u2500-\u25a9\u25cb-\u25cf\u2800-\u28ff\u2713\u2717]*$/;
export const plain = (s) => s.replace(/\x1b\[[\d;]*m/g, '');
export const size = (s) => { const p = plain(s); return NARROW.test(p) ? p.length : [...segments.segment(p)].reduce((n, { segment }) => n + wide(segment), 0); };
/** Shortens plain words. A line with colours is cut only as a last resort, and loses them. */
export function cut(s, most) {
  if (size(s) <= most) return s;
  let out = '';
  let n = 0;
  for (const { segment } of segments.segment(plain(s))) { n += wide(segment); if (n > most - 1) break; out += segment; }
  return most > 0 ? `${out}…` : '';
}
export const pad = (s, to) => s + ' '.repeat(Math.max(0, to - size(s)));
export const left = (s, to) => ' '.repeat(Math.max(0, to - size(s))) + s;
export const middle = (s, to) => pad(' '.repeat(Math.max(0, (to - size(s)) >> 1)) + s, to);
/** Words on the left, more on the right, exactly as wide as asked. */
export const ends = (a, b, width) => `${pad(cut(a, Math.max(0, width - size(b) - (b ? 1 : 0))), width - size(b))}${b}`;

/** A whole line of the screen on its ground. */
export const ground = (s, width) => { const l = size(s) > width ? cut(s, width) : s; return depth ? `${code(RGB.base, 48)}${code(RGB.text, 38)}${pad(l, width).replaceAll('\x1b[39m', code(RGB.text, 38)).replaceAll('\x1b[49m', code(RGB.base, 48))}\x1b[0m` : l; };

export function panel(title, lines, width, tone = 'line') {
  const inner = width - 4;
  const t = title ? ` ${cut(title, inner - 2)} ` : '';
  const edge = (s) => ink(s, tone);
  return [`${edge('╭─')}${dim(t)}${edge(`${'─'.repeat(Math.max(0, width - 3 - size(t)))}╮`)}`, ...lines.map((l) => `${edge('│')} ${pad(size(l) > inner ? cut(l, inner) : l, inner)} ${edge('│')}`), edge(`╰${'─'.repeat(width - 2)}╯`)];
}
/** Panels next to each other, as high as the highest. Each is made for its width and for the lines it gets. */
export function beside(width, ...makes) {
  const each = Math.floor((width - (makes.length - 1)) / makes.length);
  const widths = makes.map((_, i) => (i === makes.length - 1 ? width - (each + 1) * (makes.length - 1) : each));
  const inner = makes.map((m, i) => m.lines(widths[i] - 4));
  const high = Math.max(...inner.map((l) => l.length));
  const done = makes.map((m, i) => panel(m.title, [...inner[i], ...Array(high - inner[i].length).fill('')], widths[i], m.tone));
  return done[0].map((_, row) => done.map((d) => d[row]).join(' '));
}

const EIGHTHS = ' ▁▂▃▄▅▆▇█';
/** Columns that rise from the ground, brighter the higher they get. */
export function chart(list, width, high) {
  const most = Math.max(...list, 1);
  const step = Math.max(1, Math.min(8, Math.floor(width / list.length)));
  const gap = step > 2 ? 1 : 0;
  return Array.from({ length: high }, (_, row) => list.map((v) => {
    const full = v > 0 ? Math.max(1, Math.round((v / most) * high * 8)) : 0;
    const here = Math.max(0, Math.min(8, full - (high - 1 - row) * 8));
    const sign = v === 0 && row === high - 1 ? ink('·'.repeat(step - gap), 'line') : ink(EIGHTHS[here].repeat(step - gap), mix('deep', 'pink', 1 - row / high));
    return sign + ' '.repeat(gap);
  }).join(''));
}
/** One sign for each value. Nothing at all is a dot, and a time nobody measured a gap, so neither looks like a small one. */
export const bars = (list) => { const most = Math.max(...list, 0); return list.map((v) => (v === null ? ' ' : v > 0 ? EIGHTHS[Math.min(8, Math.ceil((v / most) * 8))] : '·')).join(''); };
export function gauge(part, width, colour) {
  const n = Math.max(part > 0 ? 1 : 0, Math.min(width, Math.round(part * width)));
  return ink('━'.repeat(n), colour) + ink('─'.repeat(width - n), 'line');
}
export const pill = (words, colour) => (depth ? on(ink(bold(` ${words} `), 'base'), colour) : `[${words}]`);
export const spinner = (tick) => ink('⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏'[tick % 10], 'pink');

/** A small picture, two dots high in each line. `rows` are signs, `colours` says which sign is which colour. */
export function picture(rows, colours) {
  const at = (y, x) => colours[rows[y]?.[x]];
  return Array.from({ length: Math.ceil(rows.length / 2) }, (_, l) => [...rows[0]].map((_c, x) => {
    const [up, down] = [at(l * 2, x), at(l * 2 + 1, x)];
    if (!up && !down) return ' ';
    if (!depth) return up && down ? '█' : up ? '▀' : '▄';
    return up && down ? on(ink('▀', up), down) : up ? ink('▀', up) : ink('▄', down);
  }).join(''));
}

const LETTERS = {
  O: ['####', '#..#', '#..#', '#..#', '####'], P: ['####', '#..#', '####', '#...', '#...'], E: ['####', '#...', '###.', '#...', '####'], N: ['#..#', '##.#', '#.##', '#..#', '#..#'],
  F: ['####', '#...', '###.', '#...', '#...'], A: ['####', '#..#', '####', '#..#', '#..#'], C: ['####', '#...', '#...', '#...', '####'], T: ['###', '.#.', '.#.', '.#.', '.#.'], R: ['####', '#..#', '###.', '#.#.', '#..#'], Y: ['#.#', '#.#', '.#.', '.#.', '.#.'],
};
/** The name in large letters. The light goes over it with `t`, from 0 to 1. */
export function name(t = 1) {
  const word = [...'OPENFACTORY'].map((l) => LETTERS[l]);
  const rows = Array.from({ length: 5 }, (_, y) => word.map((l) => l[y]).join('.'));
  const across = rows[0].length;
  const lit = rows.map((r) => [...r].map((c, x) => (c === '#' ? String.fromCharCode(0x100 + x) : '.')).join(''));
  return picture(lit, Object.fromEntries(Array.from({ length: across }, (_, x) => {
    const far = t * (across + 16) - x;
    return [String.fromCharCode(0x100 + x), far < 0 ? RGB.line : far < 8 ? mix('white', 'pink', far / 8) : x < 20 ? RGB.text : RGB.pink];
  })));
}

const BUILDER = ['ddddddddd', 'ddddddddd', 'ppppppppp', 'ppwkpwkpp', 'ppkkpkkpp', 'ppppppppp', 'ppppppppp', '.ddddddd.', '...ddd...'];
/** The builder at the belt: dark blocks come in from the left, and leave finished. */
export function belt(tick, width) {
  const w = Math.min(width, 56);
  const mid = w >> 1;
  const dip = tick % 9 < 2 ? 1 : 0;
  const sky = Array.from({ length: 12 }, () => Array(w).fill('.'));
  BUILDER.forEach((r, y) => [...r].forEach((c, x) => { if (c !== '.') sky[y + dip][mid - 4 + x] = c; }));
  const blocks = Array.from({ length: 6 }, () => Array(w).fill('.'));
  for (let x = -9 + (tick % 9); x < w; x += 9) for (let i = 0; i < 5; i += 1) for (let y = 0; y < 4; y += 1) if (x + i >= 0 && x + i < w) blocks[y][x + i] = x + 2 > mid ? 'W' : 'B';
  blocks[4].fill('L'); blocks[5].forEach((_, x) => { blocks[5][x] = (x + w * 9 - tick) % 4 === 0 ? 'B' : 'L'; });
  return picture([...sky.slice(0, 10), ...blocks].map((r) => r.join('')), { d: RGB.deep, p: RGB.pink, w: RGB.white, k: [14, 14, 18], W: RGB.text, B: RGB.block, L: RGB.line });
}
