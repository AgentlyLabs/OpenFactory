// The loop behind `openfactory open`: keys in, screens out.
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { spawn } from 'node:child_process';
import { accounts, askAccount, chatsOf, endAsking, kinds, newAccount, openWith, workOf } from './accounts.mjs';
import { AGENTS } from './agents.mjs';
import { setDepth } from './draw.mjs';
import { git, program } from './read.mjs';
import { ask, cleanEnv, endAll, NOTHING, statusOf, withTasks, copyOf, isIn } from './factories.mjs';
import { flowsOf } from './flow.mjs';
import { fill, formOf, newAccountForm, newChat, newTask } from './form.mjs';
import { clean } from './keys.mjs';
import { apart, home, list, load, newLog, stopRun, workers } from './run.mjs';
import { arrange, choices, frame, inside, opening, page, readToEnd, roomIn, settle, TABS, topOf, welcome } from './screen.mjs';

/** The state after a key, on a page of `long` lines of which `high` show. `quit`, `again` and `hide` say what the loop has to do. */
export function press({ sure, ...state }, key, { high = 20, long = Infinity, top = state.from, ready = true, lines = [] } = {}) {
  const go = (more) => ({ ...state, line: 0, from: 0, open: null, paged: false, ...more });
  const page = (by) => ({ ...state, paged: true, from: Math.max(0, Math.min(top + by, Math.max(0, long - high))) });
  const deep = state.at || state.view;
  const turn = (by) => (state.at && !state.view ? go({ tab: (state.tab + by + TABS.length) % TABS.length }) : state);
  const count = deep ? lines.length : state.factories.length;
  const step = (by) => (state.open || !count ? page(by) : { ...state, paged: false, from: 0, line: Math.max(0, Math.min(count - 1, (state.line ?? 0) + by)) });
  // An open line is kept as it was opened, so news that comes in meanwhile never puts another task under the key.
  const here = state.open ?? lines[state.line ?? 0];
  const act = state.open && state.sent?.id !== here.id && here.acts?.find((a) => a.key === key);
  if (act?.stop) return sure ? { ...state, stop: act.stop } : { ...state, sure: true };
  if (act) return { ...state, act };
  // Nobody hands on words they have not seen, so before the end of them the key does nothing.
  if (state.open && here.task && state.sent?.id !== here.id && /^[1-9]$/.test(key)) return !ready ? state : { ...state, start: { helper: Number(key) - 1, task: here.task } };
  switch (key) {
    case 'up': case 'k': return step(-1);
    case 'down': case 'j': return step(1);
    case 'return':
      if (!deep) return count ? go({ at: Math.min(count, (state.line ?? 0) + 1), tab: 0 }) : state;
      if (!here) return state;
      return state.open ? here.to ? go({ tab: TABS.indexOf(here.to.tab), to: here.to.id }) : state : { ...state, open: here, from: 0 };
    case 'escape': case 'backspace': return state.open ? { ...state, open: null, from: 0, paged: false } : state.view ? go({ view: undefined }) : state.at ? go({ at: 0, line: state.at - 1 }) : { ...state, quit: key === 'escape' };
    case 'left': case 'h': return turn(-1);
    case 'right': case 'l': case 'tab': return turn(1);
    case 'space': case 'pagedown': return page(high);
    case 'pageup': case 'b': return page(-high);
    case 'r': return { ...state, again: true };
    case 't': return { ...state, act: { form: { kind: 'chat' } } };
    case 'c': return state.view ? state : go({ view: 'accounts' });
    case 'n': return state.view ? { ...state, act: { form: { kind: 'account' } } } : state.at ? { ...state, act: { form: { kind: 'new' } } } : state;
    case 'a': return !state.at && !state.view && state.canAdd ? { ...state, add: true } : state;
    // Twice, so a slip hides nothing.
    case 'x': return !state.at || state.view || state.open ? state : sure ? { ...state, hide: state.factories[state.at - 1] } : { ...state, sure: true };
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
const ACCOUNTS_MS = 300_000;
const TASKS_MS = 2000; // the tasks are small files, so they are read far more often
const HAND_MS = 12; // two keys closer together than this were pasted
const TICK_MS = 110;
const LIGHT_MS = 3600; // the light goes over the name, then the maker's
const LONGEST_MS = 5500; // a slow factory never keeps the person at the door

/** Opens the screen and stays until the person leaves. Each factory is read on its own, so a slow one holds up no other. */
export function show(factories, cli, { env = process.env, folder, view: first, wide = false, here: folderHere, add, find, hide } = {}) {
  const { stdin, stdout } = process;
  setDepth(depthOf(env));
  const calm = depthOf(env) === 0;
  return new Promise((resolve, reject) => {
    let state = { factories, view: first, at: 0, tab: 0, from: 0, status: {}, tick: 0 };
    let began = calm || first ? 0 : Date.now();
    let last = [];
    let away = null; // the agent that has the terminal
    const look = () => ({ ...state, canAdd: !wide && folder && !listed() ? folder : undefined, helpers: state.open ? helpersIn(state.factories[state.at - 1]?.folder) : [] });
    const busy = new Set();
    const dims = () => ({ width: stdout.columns, height: stdout.rows });
    const bare = () => !state.factories.length && !state.view && !state.form;
    const opens = () => { const t = Date.now() - began; return t < LIGHT_MS || (t < LONGEST_MS && state.factories.some((f) => !state.status[f.folder])); };
    const now = () => (bare() ? welcome({ folder, wide, tick: state.tick }, dims()) : opens() ? opening(state, Math.min(1, (Date.now() - began) / LIGHT_MS), dims()) : frame({ ...look(), now: Date.now() }, dims()));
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
    let tasksAt = 0;
    let soon = 0; // until then a task was just started or answered, so it is looked for at once
    // What the tasks say now, without a word from anything slower.
    const readTasks = () => {
      const t = Date.now();
      if (away || t - tasksAt < (t < soon ? 300 : TASKS_MS)) return;
      tasksAt = t;
      let tasks;
      try { tasks = list(); } catch { return; } // the slower reading says why
      state = { ...state, work: workOf(tasks) };
      const status = { ...state.status };
      for (const [f, s] of Object.entries(status)) if (s?.apart) status[f] = withTasks(s, tasks, f);
      state = { ...state, status };
      const { expect } = state;
      const came = expect && tasks.find((x) => isIn(x, expect.folder) && !expect.known.includes(x.id));
      if (came) {
        const at = state.factories.findIndex((f) => f.folder === expect.folder) + 1;
        state = { ...state, expect: undefined };
        if (at && at === state.at && !state.open && !state.form) state = { ...state, tab: TABS.indexOf('Work'), from: 0, paged: false, on: `task:${came.id}`, open: { id: `task:${came.id}`, live: true, parts: [], title: '' } };
      }
      if (state.sent?.id?.startsWith('task:')) { const x = tasks.find((y) => `task:${y.id}` === state.sent.id); if (!x || x.steps.length > state.sent.steps) state = { ...state, sent: undefined }; }
      state = settle(state);
    };
    const wrong = (words) => { state = { ...state, note: words, from: 0, paged: false, sent: undefined, expect: undefined }; draw(); };
    // A command of ours that goes on when the screen is closed. What it says is kept, so its reason is known when it can't start.
    const begin = (args, at) => {
      let fd;
      let child;
      let file;
      try {
        ({ file, fd } = newLog());
        child = spawn(process.execPath, [cli, ...args], { cwd: at.folder, detached: true, windowsHide: true, stdio: ['ignore', fd, fd], env: cleanEnv(fs.realpathSync.native(at.folder), { own: true }) });
      } catch (e) { wrong(clean(e.message)); return; } finally { if (fd !== undefined) fs.closeSync(fd); }
      soon = Date.now() + 6000;
      child.on('error', safe((e) => wrong(clean(e.message))));
      // 2 says that it never began. Everything later stands with the task itself.
      child.on('exit', safe((code) => { tasksAt = 0; if (code === 2 && !left) wrong(clean(fs.readFileSync(file, 'utf8').split(/\n\n.* \d+\.\d+\.\d+\n/)[0].split('\n').findLast((l) => l.trim()) ?? 'It could not start')); else if (state.sent) state = { ...state, sent: undefined }; }));
      child.unref();
    };
    let asking = false;
    // Each account is asked how much is used. That takes seconds, so nothing waits for it.
    const readAccounts = () => {
      if (away || asking) return;
      let all;
      try { all = accounts(); } catch (e) { if (state.view) wrong(clean(e.message)); return; }
      asking = true;
      const old = new Map((state.accounts ?? []).map((a) => [a.name, a]));
      state = settle({ ...state, accounts: all.map((a) => (old.has(a.name) ? { ...a, ...old.get(a.name), can: a.can } : a)) });
      const put = safe((a) => { if (!left) state = settle({ ...state, accounts: state.accounts.map((x) => (x.name === a.name ? a : x)) }); });
      Promise.all(all.map((a) => askAccount(a).then(put, () => put({ ...a, state: 'unknown' })))).then(() => { asking = false; });
    };
    const names = (at) => { try { return workers(AGENTS, at.folder).map((w) => w.name); } catch (e) { wrong(clean(e.message)); return []; } };
    const formFor = (of, at) => {
      if (of.kind === 'account') return newAccountForm(kinds());
      const room = roomIn(state.accounts);
      if (of.kind === 'chat') { const all = state.accounts ?? accounts(); return newChat({ names: all.map((a) => a.name), room, chats: chatsOf(all), account: of.account }); }
      if (of.kind !== 'new') { const t = state.status[at.folder]?.tasks?.find((x) => x.id === of.task); return t ? formOf(of, t, names(at), room) : undefined; }
      let flows = [];
      let why = '';
      try { flows = flowsOf(copyOf(at.folder)); } catch (e) { why = clean(e.message).replace(/\.$/, ''); }
      return newTask({ flows, why, names: names(at), room, loose: fs.existsSync(at.folder) && git(at.folder, ['status', '--porcelain']).stdout.trim() !== '' });
    };
    const setUp = (at) => {
      const job = state.status[at.folder]?.setup?.start === 'empty' ? 'new' : 'setup';
      state = { ...state, sent: { id: 'setup', says: 'Putting the building blocks in place …' } };
      ask(process.execPath, [cli, job, at.folder, '--json'], at.folder, { says: (l) => l[0] }).then(safe(({ value, error }) => {
        if (left) return;
        if (error) { wrong(error); return; }
        state = settle({ ...state, sent: undefined, from: 0, status: { ...state.status, [at.folder]: { ...state.status[at.folder], built: { ...value, ...(calm ? {} : { tick: state.tick }) } } } });
        read(); draw();
      }));
    };
    const stopTask = (id) => {
      const s = load(id).steps.at(-1);
      if (s?.running && s.pid) try { stopRun(s.pid); } catch { /* it just ended */ }
      state = { ...state, sent: { id: `task:${id}`, steps: load(id).steps.length, says: 'Stopping …' } };
      soon = Date.now() + 6000;
      setTimeout(safe(() => { if (state.sent?.says === 'Stopping …') { state = { ...state, sent: undefined }; tasksAt = 0; } }), 4000).unref();
    };
    const listed = () => state.factories.some((f) => f.folder === folderHere);
    const read = () => { if (away) return; if (find) take(find()); for (const f of state.factories) if (!busy.has(f.folder)) {
      busy.add(f.folder);
      statusOf(f, cli).catch((e) => ({ ...NOTHING, at: Date.now(), error: e.message }))
        .then((s) => { busy.delete(f.folder); state = settle(arrange({ ...state, status: { ...state.status, [f.folder]: { ...s, ...(state.status[f.folder]?.built ? { built: state.status[f.folder].built } : {}) } } })); tasksAt = 0; });
    } };
    // Whatever goes wrong, the person gets the terminal back.
    const safe = (f) => (...a) => { try { return f(...a); } catch (e) { return leave(e); } };
    const timers = [setInterval(safe(readAccounts), ACCOUNTS_MS), setInterval(safe(read), EVERY_MS), setInterval(safe(() => { state.tick += calm ? 0 : 1; readTasks(); draw(); }), TICK_MS)];
    let left = false;
    const leave = (error) => {
      if (left) return;
      left = true;
      timers.forEach(clearInterval);
      endAll(); endAsking();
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
      return h && lend({ ...h, args: [task], folder: at.folder });
    };
    // The terminal goes to one program of the person's, and comes back when that ends.
    const lend = ({ name, file, args, folder: cwd, env: more = {}, after }) => {
      give();
      let done = false;
      const over = (note) => { if (done || left) return; done = true; away = null; state = { ...state, note, ...(note ? { from: 0, paged: false } : {}) }; back(); again(); read(); after?.(); };
      const failed = (e) => over(`${name} could not start here: ${e.code === 'ENOENT' && !fs.existsSync(cwd) ? 'the folder is gone' : e.message}`);
      try { away = spawn(file, args, { cwd, stdio: 'inherit', env: { ...apart(cleanEnv(fs.realpathSync.native(cwd), { own: true })), ...more } }); } catch (e) { return failed(e); }
      away.on('error', safe(failed)).on('exit', safe((status, signal) => over(signal ? `${name} was stopped (${signal})` : status ? `${name} ended with an error (${status})` : undefined)));
      return undefined;
    };
    let lastKey = 0;
    const heard = (char, key) => {
      const k = key?.ctrl && ['c', 'u', 'w'].includes(key.name) ? `ctrl-${key.name}` : key?.name;
      const quick = Date.now() - lastKey < HAND_MS;
      // Counted from when this one is dealt with: a pasted text comes at once, and drawing a long one takes a while.
      try { hear(char, key, k, quick); } finally { lastKey = Date.now(); }
    };
    const hear = (char, key, k, quick) => {
      if (state.form && k !== 'ctrl-c') {
        const { args, ...form } = fill(state.form, key?.ctrl || key?.meta ? '' : char, k, { quick }) ?? {};
        state = { ...state, paged: false, from: 0, form: args || !form.kind ? undefined : form };
        if (args && form.kind === 'chat') {
          const [name, model, words] = args;
          const cwd = state.factories[state.at - 1]?.folder ?? folderHere ?? home();
          try { lend({ ...openWith((state.accounts ?? accounts()).find((a) => a.name === name), { model, words }), folder: cwd }); } catch (e) { wrong(clean(e.message)); }
          return draw();
        }
        if (args && form.kind === 'account') {
          try { const a = newAccount(...args); lend({ ...openWith(a, { signIn: true }), folder: home(), after: () => { asking = false; readAccounts(); } }); } catch (e) { wrong(clean(e.message)); }
          return draw();
        }
        if (args) {
          const at = state.factories[state.at - 1];
          state = { ...state, note: undefined, ...(form.kind === 'new' ? { open: null, tab: TABS.indexOf('Work'), expect: { folder: at.folder, known: list().map((t) => t.id) } } : { sent: { id: `task:${form.task}`, steps: load(form.task).steps.length, says: 'It goes on …' } }) };
          begin(args, at);
        }
        return draw();
      }
      if (!['q', 'escape', 'ctrl-c'].includes(k)) {
        if (bare() && !['c', 't'].includes(k)) {
          if (k !== 'return' || wide) return undefined;
          try { state = { ...state, factories: add(), at: 1, tab: TABS.indexOf('Setup') }; } catch (e) { return leave(e); }
          began = Date.now(); read();
          return draw();
        }
        // Any key goes past the opening.
        if (!bare() && opens()) { began = 0; return draw(); }
      }
      const view = state;
      const { width, height } = dims();
      const high = inside(height);
      const all = page({ ...look(), now: Date.now() }, width, height);
      const { again: fresh, hide: gone, start, to, act, stop: halt, add: more, ...next } = press({ ...state, canAdd: look().canAdd }, k ?? key?.sequence, { high, long: all.length, top: topOf(state, all, high), ready: readToEnd(state, all, { width, height }), lines: choices(state) });
      state = settle({ ...next, on: to ?? (next.at === state.at && next.tab === state.tab && next.line === state.line ? state.on : undefined), note: next.open === state.open ? next.note : undefined, turned: calm ? undefined : next.at !== state.at || next.tab !== state.tab ? state.tick : state.turned }, true);
      if (start) return hand(start);
      const at = state.factories[state.at - 1];
      if (halt) stopTask(halt);
      if (act?.form) try { state = { ...state, form: formFor(act.form, at), from: 0, paged: false }; } catch (e) { return wrong(clean(e.message)); }
      if (act?.setup) setUp(at);
      if (act?.signIn) {
        try { return lend({ ...openWith(state.accounts.find((x) => x.name === act.signIn), { signIn: true }), folder: home(), after: () => { asking = false; readAccounts(); } }); } catch (e) { return wrong(clean(e.message)); }
      }
      if (state.view && !view.view) readAccounts();
      if (act?.run) { state = { ...state, note: undefined, sent: { id: state.open.id, steps: state.open.steps.length, says: 'It goes on …' } }; begin(act.run, at); }
      if (more) { try { take(add()); state = settle({ ...state, canAdd: undefined, at: state.factories.findIndex((f) => f.folder === folderHere) + 1, tab: TABS.indexOf('Setup'), line: 0, on: undefined }); read(); } catch (e) { wrong(clean(e.message)); } }
      if (state.quit) return leave();
      if (gone) take(hide(gone));
      if (fresh) { read(); readAccounts(); }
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
    safe(() => { draw(); read(); readAccounts(); })();
  });
}
