// The crew: five small workers, one for each part of the work. What they do on a page follows from what is true there.
import { cut, ink, mix, pad, picture, size } from './draw.mjs';

const INK = [14, 14, 18];
const WHITE = [255, 255, 255];
const GOLD = [247, 201, 98];
/** Two lines of hat for each, and a colour. All else they share. */
export const CREW = {
  lead: { colour: [167, 139, 250], hat: ['.y..y..y.', '.yyyyyyy.'] },
  builder: { colour: [240, 120, 190], hat: ['..yyyyy..', 'yyyyyyyyy'] },
  checker: { colour: [110, 214, 170], hat: ['....y....', '....d....'] },
  reviewer: { colour: [104, 178, 250], hat: ['..ddddd..', '.ddddddd.'], glasses: true },
  shipper: { colour: [251, 154, 92], hat: ['..ddddd..', '.dddddddd'] },
};
const KINDS = Object.keys(CREW);
const WIDE = 9;
const HIGH = 10;

/** One worker as signs: p body, d its shade, y gold, w and k the eyes. `mood` is good, bad, asleep or nothing. */
function worker(kind, tick, { mood, walks } = {}) {
  const { hat, glasses } = CREW[kind];
  const mine = tick + KINDS.indexOf(kind) * 13; // so they don't blink together
  const shut = mood === 'asleep' || mine % 37 < 2;
  const side = mine % 60 > 40; // now and then a look to the other side
  const eye = side ? 'kw' : 'wk';
  const rim = glasses ? 'w' : 'p';
  const eyes = shut ? ['ppppppppp', 'ppkkpkkpp'] : [`p${rim}${eye}${rim}${eye}${rim}p`, `p${rim}kk${rim}kk${rim}p`];
  const mouth = mood === 'good' ? ['ppkpppkpp', 'pppkkkppp'] : mood === 'bad' ? ['pppkkkppp', 'ppkpppkpp'] : ['ppppppppp', 'pppkkkppp'];
  return [...hat, 'ppppppppp', ...eyes, ...(mood === 'asleep' ? ['ppppppppp', 'ppppkpppp'] : mouth), 'ppppppppp', '.ppppppp.', walks && tick % 4 < 2 ? '.dd...dd.' : '..dd.dd..'];
}

// Signs of one worker, turned into signs of their own, so many colours fit on one picture.
const own = (kind, sign) => ({ p: 'PQRST', d: 'ABCDE' }[sign]?.[KINDS.indexOf(kind)] ?? sign);
const COLOURS = { w: WHITE, k: INK, y: GOLD, ...Object.fromEntries(KINDS.flatMap((k) => [[own(k, 'p'), CREW[k].colour], [own(k, 'd'), mix(CREW[k].colour, INK, 0.45)]])) };

function stand(sky, kind, x, y, tick, how) {
  worker(kind, tick, how).forEach((row, dy) => [...row].forEach((c, dx) => { if (c !== '.' && sky[y + dy]?.[x + dx] !== undefined) sky[y + dy][x + dx] = own(kind, c); }));
}
const empty = (high, width) => Array.from({ length: high }, () => Array(width).fill('.'));
const drawn = (sky, more) => picture(sky.map((r) => r.join('')), { ...COLOURS, ...more });

/** Workers side by side, as six lines. Who is awake moves a little, each in a time of its own. */
export function group(kinds, tick, how = {}) {
  const sky = empty(12, kinds.length * (WIDE + 2) - 2);
  kinds.forEach((kind, i) => stand(sky, kind, i * (WIDE + 2), how.mood !== 'asleep' && (tick + i * 5) % (how.mood === 'good' ? 9 : 17) < 2 ? 1 : 2, tick, how));
  return drawn(sky);
}

const AT = ['lead', 'builder', 'checker', 'reviewer', 'shipper'];
const RAW = [92, 92, 108];
/** The whole crew at the belt. They walk in until `t` is about a half, and a block changes with everyone it passes. */
export function floor(tick, width, t = 1, tall = false) {
  const crew = width >= 76 ? AT : ['builder', 'reviewer', 'shipper'];
  const w = Math.min(width, crew.length * 16);
  const over = tall ? 6 : 0; // room above their heads
  const sky = empty(over + 12, w);
  const home = crew.map((_, i) => Math.round((i + 0.5) * (w / crew.length)) - (WIDE >> 1));
  const cheer = t > 0.55 && t < 1;
  if (tall && t > 0.5) for (let i = 0; i < w / 5; i += 1) { // paper in the air, falling
    const [x, y] = [(i * 37 + 11) % w, (i * 7 + (tick >> 1)) % (over + 6)];
    sky[y][x] = i % 3 ? 'PQRST'[i % 5] : 'y';
  }
  crew.forEach((kind, i) => {
    const way = Math.max(0, Math.min(1, (t - (crew.length - 1 - i) * 0.04) / 0.34));
    const x = Math.round(-WIDE - 2 + (home[i] + WIDE + 2) * (1 - (1 - way) ** 2));
    const hop = way < 1 ? tick % 2 : cheer ? (tick + i * 2) % 6 < 3 : (tick + i * 4) % 15 < 2;
    stand(sky, kind, x, over + (hop ? 1 : 2), tick, { mood: 'good', walks: way < 1 });
  });
  const belt = empty(6, w);
  const steps = {};
  for (let x = -9 + (tick % 9); x < w; x += 9) {
    const passed = home.filter((h) => h + 2 < x).length;
    const sign = String(passed);
    steps[sign] = passed ? mix(CREW[crew[passed - 1]].colour, WHITE, passed === crew.length ? 0.75 : 0.1) : RAW;
    for (let i = 0; i < 5; i += 1) for (let y = 0; y < 4; y += 1) if (belt[y][x + i] !== undefined) belt[y][x + i] = passed === crew.length && y === 1 && i === 2 ? 'y' : sign;
  }
  for (let x = 0; x < w; x += 1) { belt[4][x] = 'L'; belt[5][x] = (x + w * 9 - tick) % 4 === 0 ? 'l' : 'L'; }
  return drawn([...sky, ...belt], { ...steps, L: [58, 58, 70], l: RAW });
}

/** Up to three lines, each no wider than `most` in the terminal. What doesn't fit ends in …. */
function words(text, most) {
  const out = [];
  for (const w of text.split(' ')) {
    const next = out.length ? `${out.at(-1)} ${w}` : w;
    if (out.length && size(next) <= most) out[out.length - 1] = next;
    else if (out.length < 3) out.push(cut(w, most));
    else { out[2] = size(out[2]) <= most - 2 ? `${out[2]} …` : cut(`${out[2]}  `, most); break; }
  }
  return out;
}
/** Workers with what they say in a bubble beside them: up to three lines, all of it true. */
export function scene(kinds, says, width, tick, how = {}) {
  const crew = group(kinds, tick, how);
  const wide = kinds.length * (WIDE + 2) - 2;
  const said = words(says, Math.min(58, width - wide - 9));
  const long = Math.max(...said.map(size));
  const colour = CREW[kinds.at(-1)].colour;
  const edge = (s) => ink(s, colour);
  const bubble = [edge(`╭${'─'.repeat(long + 2)}╮`), ...said.map((l, i) => `${edge(i === 0 ? '┤' : '│')} ${pad(l, long)} ${edge('│')}`), edge(`╰${'─'.repeat(long + 2)}╯`)];
  const z = how.mood === 'asleep' ? ['   z', '  z', ' z'].map((s, i) => ink((tick >> 3) % 3 >= 2 - i ? s.padEnd(4) : '    ', colour)) : [];
  return crew.map((l, i) => ` ${l}${z[i] ?? '    '}${bubble[i - 1] ?? ''}`);
}
