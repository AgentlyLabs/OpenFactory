// The loop behind `openfactory open`: keys in, screens out.
import readline from 'node:readline';
import { setDepth } from './draw.mjs';
import { endAll, NOTHING, statusOf } from './factories.mjs';
import { arrange, frame, inside, opening, page, TABS, welcome } from './screen.mjs';

/** The state after a key, on a page of `long` lines of which `high` show. `quit`, `again` and `hide` say what the loop has to do. */
export function press({ sure, ...state }, key, high = 20, long = Infinity) {
  const n = state.factories.length + 1;
  const turn = (by, of, i) => (i + by + of) % of;
  const go = (at) => ({ ...state, at, from: 0 });
  const down = (by) => ({ ...state, from: Math.max(0, Math.min(state.from + by, Math.max(0, long - high))) });
  switch (key) {
    case 'up': case 'k': return go(turn(-1, n, state.at));
    case 'down': case 'j': return go(turn(1, n, state.at));
    case 'return': return state.at || n < 2 ? state : go(1);
    case 'left': case 'h': return state.at ? { ...state, tab: turn(-1, TABS.length, state.tab), from: 0 } : state;
    case 'right': case 'l': case 'tab': return state.at ? { ...state, tab: turn(1, TABS.length, state.tab), from: 0 } : state;
    case 'space': case 'pagedown': return down(high);
    case 'pageup': case 'b': return down(-high);
    case 'r': return { ...state, again: true };
    // Twice, so a slip hides nothing.
    case 'x': return !state.at ? state : sure ? { ...state, hide: state.factories[state.at - 1] } : { ...state, sure: true };
    case 'q': case 'escape': case 'ctrl-c': return { ...state, quit: true };
    default: return state;
  }
}

/** How many colours this terminal says it has. */
export const depthOf = (env) => (env.NO_COLOR || env.TERM === 'dumb' ? 0 : /truecolor|24bit/i.test(env.COLORTERM ?? '') ? 24 : 8);

const EVERY_MS = 60_000;
const TICK_MS = 110;
const LIGHT_MS = 3600; // the crew walks in while the light goes over the name, then the maker's
const LONGEST_MS = 5500; // a slow factory never keeps the person at the door

/** Opens the screen and stays until the person leaves. Each factory is read on its own, so a slow one holds up no other. */
export function show(factories, cli, { env = process.env, folder, wide = false, add, find, hide } = {}) {
  const { stdin, stdout } = process;
  setDepth(depthOf(env));
  const calm = depthOf(env) === 0;
  return new Promise((resolve, reject) => {
    let state = { factories, at: 0, tab: 0, from: 0, status: {}, tick: 0 };
    let began = calm ? 0 : Date.now();
    let last = [];
    const busy = new Set();
    const dims = () => ({ width: stdout.columns, height: stdout.rows });
    const opens = () => { const t = Date.now() - began; return t < LIGHT_MS || (t < LONGEST_MS && state.factories.some((f) => !state.status[f.folder])); };
    const now = () => (!state.factories.length ? welcome({ folder, wide, tick: state.tick }, dims()) : opens() ? opening(state, Math.min(1, (Date.now() - began) / LIGHT_MS), dims()) : frame({ ...state, now: Date.now() }, dims()));
    // Only the lines that changed are written, so nothing flickers and a quiet screen costs nothing.
    const draw = () => {
      const lines = now();
      stdout.write(lines.map((l, i) => (l === last[i] ? '' : `\x1b[${i + 1};1H${l}\x1b[K`)).join('') + (lines.length < last.length ? '\x1b[J' : ''));
      last = lines;
    };
    // The list as it is now. The chosen factory stays chosen while it is on it.
    const take = (list) => {
      const here = state.factories[state.at - 1]?.folder;
      const at = list.findIndex((f) => f.folder === here) + 1;
      state = arrange({ ...state, factories: list, at });
    };
    const again = () => { last = []; stdout.write('\x1b[2J'); draw(); };
    const read = () => { if (find) take(find()); for (const f of state.factories) if (!busy.has(f.folder)) {
      busy.add(f.folder);
      statusOf(f, cli).catch((e) => ({ ...NOTHING, at: Date.now(), error: e.message }))
        .then((s) => { busy.delete(f.folder); state = arrange({ ...state, status: { ...state.status, [f.folder]: s } }); });
    } };
    // Whatever goes wrong, the person gets the terminal back.
    const safe = (f) => (...a) => { try { return f(...a); } catch (e) { return leave(e); } };
    const timers = [setInterval(safe(read), EVERY_MS), setInterval(safe(() => { state.tick += calm ? 0 : 1; draw(); }), TICK_MS)];
    let left = false;
    const leave = (error) => {
      if (left) return;
      left = true;
      timers.forEach(clearInterval);
      endAll();
      stdin.off('keypress', keys); stdout.off('resize', resized);
      for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.off(s, stop);
      stdin.setRawMode(false); stdin.pause();
      stdout.write('\x1b[0m\x1b[?25h\x1b[?1049l');
      if (error instanceof Error) reject(error); else resolve();
    };
    const stop = () => leave();
    const heard = (_, key) => {
      const k = key?.ctrl && key.name === 'c' ? 'ctrl-c' : key?.name;
      if (!['q', 'escape', 'ctrl-c'].includes(k)) {
        if (!state.factories.length) {
          if (k !== 'return' || wide) return undefined;
          try { state = { ...state, factories: add(), at: 1 }; } catch (e) { return leave(e); }
          began = Date.now(); read();
          return draw();
        }
        // Any key goes past the opening.
        if (opens()) { began = 0; return draw(); }
      }
      const { again: fresh, hide: gone, ...next } = press(state, k, inside(stdout.rows), page({ ...state, now: Date.now() }, stdout.columns, stdout.rows).length);
      state = next;
      if (state.quit) return leave();
      if (gone) take(hide(gone));
      if (fresh) read();
      return draw();
    };
    const keys = safe(heard);
    const resized = safe(again);
    stdout.write('\x1b[?1049h\x1b[?25l\x1b[2J');
    readline.emitKeypressEvents(stdin);
    stdin.setRawMode(true); stdin.resume();
    stdin.on('keypress', keys); stdout.on('resize', resized);
    for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, stop);
    safe(() => { draw(); read(); })();
  });
}
