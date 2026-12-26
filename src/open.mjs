// The loop behind `openfactory open`: keys in, screens out.
import fs from 'node:fs';
import readline from 'node:readline';
import { spawn } from 'node:child_process';
import { AGENTS } from './agents.mjs';
import { setDepth } from './draw.mjs';
import { program } from './read.mjs';
import { cleanEnv, endAll, NOTHING, statusOf } from './factories.mjs';
import { arrange, choices, frame, inside, opening, page, readToEnd, settle, TABS, topOf, welcome } from './screen.mjs';

/** The state after a key, on a page of `long` lines of which `high` show. `quit`, `again` and `hide` say what the loop has to do. */
export function press({ sure, ...state }, key, { high = 20, long = Infinity, top = state.from, ready = true, lines = [] } = {}) {
  const go = (more) => ({ ...state, line: 0, from: 0, open: null, paged: false, ...more });
  const page = (by) => ({ ...state, paged: true, from: Math.max(0, Math.min(top + by, Math.max(0, long - high))) });
  const turn = (by) => (state.at ? go({ tab: (state.tab + by + TABS.length) % TABS.length }) : state);
  const count = state.at ? lines.length : state.factories.length;
  const step = (by) => (state.open || !count ? page(by) : { ...state, paged: false, from: 0, line: Math.max(0, Math.min(count - 1, (state.line ?? 0) + by)) });
  // An open line is kept as it was opened, so news that comes in meanwhile never puts another task under the key.
  const here = state.open ?? lines[state.line ?? 0];
  // Nobody hands on words they have not seen, so before the end of them the key does nothing.
  if (state.open && here.task && /^[1-9]$/.test(key)) return !ready ? state : { ...state, start: { helper: Number(key) - 1, task: here.task } };
  switch (key) {
    case 'up': case 'k': return step(-1);
    case 'down': case 'j': return step(1);
    case 'return':
      if (!state.at) return count ? go({ at: Math.min(count, (state.line ?? 0) + 1), tab: 0 }) : state;
      if (!here) return state;
      return state.open ? here.to ? go({ tab: TABS.indexOf(here.to.tab), to: here.to.id }) : state : { ...state, open: here, from: 0 };
    case 'escape': case 'backspace': return state.open ? { ...state, open: null, from: 0, paged: false } : state.at ? go({ at: 0, line: state.at - 1 }) : { ...state, quit: key === 'escape' };
    case 'left': case 'h': return turn(-1);
    case 'right': case 'l': case 'tab': return turn(1);
    case 'space': case 'pagedown': return page(high);
    case 'pageup': case 'b': return page(-high);
    case 'r': return { ...state, again: true };
    // Twice, so a slip hides nothing.
    case 'x': return !state.at || state.open ? state : sure ? { ...state, hide: state.factories[state.at - 1] } : { ...state, sure: true };
    case 'q': case 'ctrl-c': return { ...state, quit: true };
    default: return state;
  }
}

// The agents a person can talk to in a terminal, started with the first words said for them. Only these two were tried.
const TALKS = ['claude-code', 'codex'];
/** Those of them that are on this computer, never one from inside the project. */
export const helpersIn = (folder) => { try { return AGENTS.filter((a) => TALKS.includes(a.id)).flatMap((a) => { const file = program(a.command, folder); return file ? [{ name: a.name, file }] : []; }); } catch { return []; } };

/** How many colours this terminal says it has. */
export const depthOf = (env) => (env.NO_COLOR || env.TERM === 'dumb' ? 0 : /truecolor|24bit/i.test(env.COLORTERM ?? '') ? 24 : 8);

const EVERY_MS = 60_000;
const TICK_MS = 110;
const LIGHT_MS = 3600; // the light goes over the name, then the maker's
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
    let away = null; // the agent that has the terminal
    const look = () => ({ ...state, helpers: state.open ? helpersIn(state.factories[state.at - 1]?.folder) : [] });
    const busy = new Set();
    const dims = () => ({ width: stdout.columns, height: stdout.rows });
    const opens = () => { const t = Date.now() - began; return t < LIGHT_MS || (t < LONGEST_MS && state.factories.some((f) => !state.status[f.folder])); };
    const now = () => (!state.factories.length ? welcome({ folder, wide, tick: state.tick }, dims()) : opens() ? opening(state, Math.min(1, (Date.now() - began) / LIGHT_MS), dims()) : frame({ ...look(), now: Date.now() }, dims()));
    // Only the lines that changed are written, so nothing flickers and a quiet screen costs nothing.
    const draw = () => {
      if (away) return;
      const lines = now();
      stdout.write(lines.map((l, i) => (l === last[i] ? '' : `\x1b[${i + 1};1H${l}\x1b[K`)).join('') + (lines.length < last.length ? '\x1b[J' : ''));
      last = lines;
    };
    // The list as it is now. The chosen factory stays chosen while it is on it.
    const take = (list) => {
      const here = state.factories[state.at - 1]?.folder;
      const at = list.findIndex((f) => f.folder === here) + 1;
      // Its page goes with it when it leaves the list.
      state = settle(arrange({ ...state, factories: list, at, ...(state.at && !at ? { line: 0, from: 0, open: null } : {}) }));
    };
    const again = () => { if (away) return; last = []; stdout.write('\x1b[2J'); draw(); };
    const read = () => { if (away) return; if (find) take(find()); for (const f of state.factories) if (!busy.has(f.folder)) {
      busy.add(f.folder);
      statusOf(f, cli).catch((e) => ({ ...NOTHING, at: Date.now(), error: e.message }))
        .then((s) => { busy.delete(f.folder); state = settle(arrange({ ...state, status: { ...state.status, [f.folder]: s } })); });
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
      stdout.off('resize', resized);
      for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.off(s, stop);
      if (away) { away.kill('SIGTERM'); away.unref(); stdout.write('\x1b[?25h'); } else give();
      if (error instanceof Error) reject(error); else resolve();
    };
    const stop = (signal) => { if (!(away && signal === 'SIGINT')) leave(); };
    const give = () => { stdin.off('keypress', keys); stdin.setRawMode(false); stdin.pause(); stdout.write('\x1b[0m\x1b[?25h\x1b[?1049l'); };
    const back = () => { stdout.write('\x1b[?1049h\x1b[?25l'); stdin.setRawMode(true); stdin.resume(); stdin.on('keypress', keys); };
    // The agent gets this terminal, the project's folder and the words. No shell reads them.
    const hand = ({ helper, task }) => {
      const at = state.factories[state.at - 1];
      const h = helpersIn(at.folder)[helper];
      if (!h) return undefined;
      give();
      let done = false;
      const over = (note) => { if (done || left) return; done = true; away = null; state = { ...state, note, ...(note ? { from: 0, paged: false } : {}) }; back(); again(); read(); };
      const failed = (e) => over(`${h.name} could not start here: ${e.code === 'ENOENT' && !fs.existsSync(at.folder) ? 'the folder is gone' : e.message}`);
      try { away = spawn(h.file, [task], { cwd: at.folder, stdio: 'inherit', env: cleanEnv(fs.realpathSync.native(at.folder), { own: true }) }); } catch (e) { return failed(e); }
      away.on('error', safe(failed)).on('exit', safe((status, signal) => over(signal ? `${h.name} was stopped (${signal})` : status ? `${h.name} ended with an error (${status}). To see what it said, start it yourself in ${at.folder}` : undefined)));
      return undefined;
    };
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
      const { width, height } = dims();
      const high = inside(height);
      const all = page({ ...look(), now: Date.now() }, width, height);
      const { again: fresh, hide: gone, start, to, ...next } = press(state, k ?? key?.sequence, { high, long: all.length, top: topOf(state, all, high), ready: readToEnd(state, all, { width, height }), lines: choices(state) });
      state = settle({ ...next, on: to ?? (next.at === state.at && next.tab === state.tab && next.line === state.line ? state.on : undefined), note: next.open === state.open ? next.note : undefined, turned: calm ? undefined : next.at !== state.at || next.tab !== state.tab ? state.tick : state.turned }, true);
      if (start) return hand(start);
      if (state.quit) return leave();
      if (gone) take(hide(gone));
      if (fresh) read();
      return draw();
    };
    const keys = safe(heard);
    // Another width breaks the words elsewhere, so an open line is read from its start again.
    const resized = safe(() => { if (state.open) state = { ...state, from: 0 }; again(); });
    stdout.write('\x1b[?1049h\x1b[?25l\x1b[2J');
    readline.emitKeypressEvents(stdin);
    stdin.setRawMode(true); stdin.resume();
    stdin.on('keypress', keys); stdout.on('resize', resized);
    for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, stop);
    safe(() => { draw(); read(); })();
  });
}
