// What a terminal sends for a key, in the form Node reads. Enter and Shift with Enter are one and the same in most terminals until a program
// asks for more, and then other keys come in a new form as well. So whoever asks has to read all of them: https://sw.kovidgoyal.net/kitty/keyboard-protocol/
import { Transform } from 'node:stream';

// Asking a terminal that doesn't know the question does nothing. One that does answers, and only then it is switched on.
// tmux and WezTerm don't answer, and have an older way that changes only the keys which had no form before.
export const ASK = '\x1b[?u';
export const ON = '\x1b[>5u'; export const OFF = '\x1b[<u';
export const OLD_ON = '\x1b[>4;1m'; export const OLD_OFF = '\x1b[>4m';
export const oldWay = (env) => !!env.TMUX || env.TERM_PROGRAM === 'WezTerm';

const SPLIT_MS = 20; // the rest of a key that came in two parts is here by then
const [SHIFT, ALT, CTRL, LOCKS] = [1, 2, 4, 64 | 128];
// The keys of the number pad have numbers of their own.
const PAD = new Map([...[...'0123456789./*-+'].map((c, i) => [57399 + i, c]), [57415, '='], [57416, ',']]);
const PAD_MOVES = new Map([[57417, '1D'], [57418, '1C'], [57419, '1A'], [57420, '1B'], [57421, '5~'], [57422, '6~'], [57423, '1H'], [57424, '1F'], [57425, '2~'], [57426, '3~']]);
const moved = (n, held, end) => (held ? `\x1b[${n};${held + 1}${end}` : `\x1b[${n === '1' && end !== '~' ? '' : n}${end}`);

/** One key with what is held down beside it, as it came before anybody asked. Nothing for one that had no form then, and null where the terminal doesn't say which key it is. */
function before(code, mod, shifted, base) {
  const held = ((mod || 1) - 1) & ~LOCKS;
  if (PAD_MOVES.has(code)) { const to = PAD_MOVES.get(code); return moved(to[0], held, to[1]); }
  if (held > (SHIFT | ALT | CTRL)) return ''; // with Command or the Windows key it is a key of the system
  const alt = held & ALT ? '\x1b' : '';
  if (code === 13 || code === 57414) return held & (SHIFT | ALT) ? '\x1b\r' : '\r';
  if (code === 27) return '\x1b';
  if (code === 9) return held === SHIFT ? '\x1b[Z' : held ? '' : '\t';
  if (code === 127 || code === 8) return `${alt}\x7f`;
  if (PAD.has(code)) return held & CTRL ? '' : alt + PAD.get(code);
  if (code < 32 || code > 0x10ffff || (code >= 57344 && code <= 63743)) return '';
  if (held & CTRL && code > 127 && !base) return null;
  const key = code > 127 && base && held & (ALT | CTRL) ? base : code; // ctrl c is the same key on a Russian keyboard
  if (held & CTRL) return key === 32 || (key >= 64 && key < 127) ? alt + String.fromCharCode(key & 31) : '';
  return alt + String.fromCodePoint(held & SHIFT && shifted ? shifted : key);
}
const KEY = /\x1b\[(?:\?(\d+)u|(\d+)(?::(\d*))?(?::(\d*))?(?:;(\d+))?u|27;(\d+);(\d+)~|(\d+);(\d+)([~A-HPQS]))/g;
const utf8 = (text) => Buffer.from(text, 'utf8').toString('latin1');

/** Stands between the terminal and the keys. `can` is called with true when the terminal says it can tell all keys apart, and with false when it then doesn't say which one it was. */
export function fromTerminal(can) {
  let rest = ''; let late;
  const read = (text) => text.replace(KEY, (all, answer, code, shifted, base, mod, otherMod, other, n, moveMod, end) => {
    if (answer) { can(true); return ''; }
    if (!code && !other) return Number(moveMod) > 64 ? moved(n, (Number(moveMod) - 1) & ~LOCKS, end) : all;
    const key = code ? before(Number(code), Number(mod), Number(shifted), Number(base)) : before(Number(other), Number(otherMod));
    if (key === null) can(false);
    return utf8(key ?? '');
  });
  return new Transform({
    transform(bytes, _, done) {
      clearTimeout(late);
      const text = rest + bytes.toString('latin1'); // byte for byte, for a letter can come in two parts as well
      rest = /\x1b(?:\[[?\d;:]{0,30})?$/.exec(text)?.[0] ?? '';
      if (rest) late = setTimeout(() => { const was = rest; rest = ''; this.push(Buffer.from(was, 'latin1')); }, SPLIT_MS);
      done(null, Buffer.from(read(text.slice(0, text.length - rest.length)), 'latin1'));
    },
    flush(done) { clearTimeout(late); done(null, Buffer.from(rest, 'latin1')); },
  });
}
