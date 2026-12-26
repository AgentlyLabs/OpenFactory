// The loop behind `openfactory open`: keys in, screens out.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { spawn } from 'node:child_process';
import { modelsOf, takeOff, accounts, askAccount, chatsOf, endAsking, startAsking, keepAccount, kinds, leaveAccount, missing, newAccount, openWith, readyName, unsettled, workOf } from './accounts.mjs';
import { AGENTS } from './agents.mjs';
import { ownWork } from './analytics.mjs';
import { setDepth, short } from './draw.mjs';
import { countedBefore } from './usage.mjs';
import { otherPeriod } from './usage-page.mjs';
import { changesOf, stageOf } from './change.mjs';
import { git, program } from './read.mjs';
import { projectFolder, tooWide } from './base.mjs';
import { answering, commandIn, suggest } from './commands.mjs';
import { brandName } from './connect.mjs';
import { byRow, edit, nameOf, put } from './edit.mjs';
import { ask, cleanEnv, endAll, NOTHING, statusOf, withTasks, copyOf, isIn } from './factories.mjs';
import { finds, spot } from './find.mjs';
import { answerOf } from './events.mjs';
import { flowsOf } from './flow.mjs';
import { fill, formOf, newAccountForm, newFactory, newChat, newRole, newTask, presetForm, setForm } from './form.mjs';
import { wishOf } from './home.mjs';
import { actOf } from './keymap.mjs';
import { clean } from './keys.mjs';
import { choose, chosenFor } from './roles.mjs';
import { own, apart, home, list, load, newLog, stopRun, tail, workers } from './run.mjs';
import { OURS, removeChat, canChat, chatOf, chats, changeWait, newChatIn, send, sendAfter, sendWait, stopChat, takeBack, waitIn } from './chats.mjs';
import { canHint, roomOf, talkingTo, hasSide, stops, arrange, choices, frame, inside, opening, page, readToEnd, roomIn, settle, TABS, topOf } from './screen.mjs';
import { called, found, wantsOf } from './talk.mjs';
import { dropPreset, goesOn, keepPreset, presetFor, presets, set, settings, withPresets } from './who.mjs';

/** What x takes away here: the chat or the factory that is chosen, in the sidebar, in a list or on its own page. */
export function chosen(state, lines = []) {
  if (state.open || state.form) return null;
  const preset = state.view === 'settings' && !state.side && lines[state.line ?? 0]?.preset;
  if (preset) return { id: `preset ${preset}`, preset };
  const to = state.side ? stops(state).all[stops(state).here].to : { view: state.view, at: state.at || (state.line ?? 0) + 1, chat: lines[state.line ?? 0]?.chat };
  const chat = (['chats', 'chat'].includes(to.view) || (to.view === 'home' && !state.writing)) && to.chat && state.chats?.find((c) => c.id === to.chat);
  const factory = !to.view && to.at ? state.factories[to.at - 1] : null;
  return chat ? { id: chat.id, chat: chat.id } : factory ? { id: factory.folder, factory } : null;
}

/** The state after a key, on a page of `long` lines of which `high` show. `quit`, `again` and `hide` say what the loop has to do. What each key means here stands in
 *  keymap.mjs. */
export function press({ sure, ...state }, key, { high = 20, long = Infinity, top = state.from, ready = true, lines = [], wide = true } = {}) {
  const go = (more) => ({ ...state, line: 0, from: 0, open: null, paged: false, side: false, writing: true, meet: undefined, hit: undefined, ...more });
  const page = (by) => ({ ...state, paged: true, from: Math.max(0, Math.min(top + by, Math.max(0, long - high))) });
  if (sure && key === 'escape') return state;
  const deep = state.at || state.view;
  const turn = (by) => (state.at && !state.view ? go({ tab: (state.tab + by + TABS.length) % TABS.length }) : state);
  const count = deep ? lines.length : state.factories.length;
  const step = (by) => (state.open || !count ? page(by) : { ...state, paged: false, from: 0, line: Math.max(0, Math.min(count - 1, (state.line ?? 0) + by)) });
  // An open line is kept as it was opened, so news that comes in meanwhile never puts another task under the key.
  const here = state.open ?? lines[state.line ?? 0];
  const act = state.open && state.sent?.id !== here.id && here.acts?.find((a) => a.key === key);
  if (act?.form?.words && !ready) return state; // the same for a chat
  if (act?.twice && !sure) return { ...state, sure: true };
  if (act?.stop) return sure ? { ...state, stop: act.stop } : { ...state, sure: true };
  if (act) return { ...state, act };
  // The step that is the person's: Enter says yes to it, or has their own agent do it, once they have read what that agent is told.
  if (key === 'return' && state.open && here.approve && state.sent?.id !== here.id) {
    if (here.own) return { ...state, act: here.acts.find((a) => a.key === 'g') };
    return ready ? { ...state, start: { helper: 0, task: here.task } } : { ...state, paged: true, from: Math.max(0, Math.min(top + high, long - high)) }; // one screen on, so nothing is passed over
  }
  // Nobody hands on words they have not seen, so before the end of them the key does nothing.
  if (state.open && here.task && state.sent?.id !== here.id && /^[1-9]$/.test(key)) return !ready ? state : { ...state, start: { helper: Number(key) - 1, task: here.task } };
  // In the sidebar the page follows, so a person sees where they are going before they go in.
  if (state.side) {
    const { all, here: now } = stops(state);
    const does = actOf('side', key);
    if (does === 'up' || does === 'down') return go({ ...all[Math.max(0, Math.min(all.length - 1, now + (does === 'up' ? -1 : 1)))].to, side: true });
    if (does === 'in') return { ...state, side: false };
    if (does === 'stay') return state;
  }
  const tabs = state.at && !state.view;
  // On the first page two letters mean something else: one more account of the chosen AI, and go on.
  if (state.meet && state.view === 'accounts' && !state.open) { const does = actOf('connect', key); if (does === 'another') return here?.another ? { ...state, act: { another: here.another } } : here?.on && lines.some((l) => l.another) ? { ...state, act: { form: { kind: 'account' } } } : state; if (does === 'on') key = 'escape'; }
  const start = (more = {}) => go({ view: 'home', at: 0, wish: { ...state.wish, ...(!state.view && state.at ? { folder: state.factories[state.at - 1].folder } : {}), ...more } }); // a folder that was chosen stays until the chat begins
  switch (actOf('page', key)) {
    case 'up': return state.view === 'home' && !state.line && !state.open ? { ...state, writing: true } : step(-1);
    case 'down': return step(1);
    case 'open':
      if (!deep) return count ? go({ at: Math.min(count, (state.line ?? 0) + 1), tab: 0 }) : state;
      if (!here) return state;
      if (here.on) return start();
      if (here.fill) return { ...state, wish: { ...state.wish, words: here.fill, caret: here.fill.length }, writing: true };
      if (here.use) return start({ account: here.use, model: undefined, preset: undefined });
      if (here.go) return go({ at: 0, ...here.go });
      if (here.act && !state.open) return { ...state, act: here.act };
      if (here.chat) return go({ view: 'chat', chat: here.chat, ...FRESH });
      return state.open ? here.to ? go({ tab: TABS.indexOf(here.to.tab), to: here.to.id }) : state : { ...state, open: here, from: 0 };
    case 'back': return state.open ? { ...state, open: null, from: 0, paged: false } : state.view === 'home' ? (key === 'escape' ? { ...state, writing: true } : state) : state.meet ? start() : state.view || !state.at ? go({ view: 'home', at: 0 }) : go({ at: 0, line: state.at - 1 });
    // Left leads out and right leads in: out of a line, over the pages of a factory, and to the sidebar.
    case 'left': return state.open ? { ...state, open: null, from: 0, paged: false } : tabs && state.tab ? turn(-1) : state.meet ? state : wide ? { ...state, side: true, paged: false } : press(state, 'backspace', { lines });
    case 'right': return state.open ? state : tabs ? (state.tab < TABS.length - 1 ? turn(1) : state) : press(state, 'return', { lines });
    case 'turn': return turn(1);
    case 'more': return page(high);
    case 'before': return page(-high);
    case 'again': return { ...state, again: true };
    case 'usage': return state.view === 'usage' ? state : go({ view: 'usage' });
    case 'period': return state.view === 'usage' ? { ...state, days: otherPeriod(state.days) } : state;
    case 'chat': return start(here?.of?.name && state.view === 'accounts' ? { account: here.of.name, model: undefined, preset: undefined } : {});
    case 'chats': return state.view === 'chats' ? state : go({ view: 'chats' });
    case 'accounts': return state.view === 'accounts' ? state : go({ view: 'accounts' });
    case 'factories': return go({ view: undefined, at: 0 });
    case 'settings': return state.view === 'settings' ? state : go({ view: 'settings' });
    case 'help': return { ...state, help: state.meet && state.view === 'accounts' ? 'connect' : 'page' };
    case 'new': return ['chats', 'home'].includes(state.view) ? start() : { ...state, act: { form: { kind: state.view === 'settings' ? 'preset' : state.view ? 'account' : state.at ? 'new' : 'factory' } } };
    case 'add': return !state.at && !state.view && state.canAdd ? { ...state, add: true } : state;
    // Twice, so a slip takes nothing away.
    case 'remove': { const it = chosen(state, lines); return !it ? state : sure !== it.id ? { ...state, sure: it.id } : it.preset ? { ...state, act: { drop: it.preset } } : it.chat ? { ...state, remove: it.chat } : { ...state, hide: it.factory }; }
    case 'update': return state.newer?.can ? { ...state, quit: 'update' } : state;
    case 'quit': return { ...state, quit: true };
    default: return state;
  }
}
// A chat as it opens: nothing written, and with what it was used with last.
const FRESH = { up: 0, draft: '', caret: 0, next: undefined, model: undefined, models: undefined, alone: undefined, recall: undefined, hit: undefined };

// The agents a person can talk to in a terminal, started with the first words said for them. Only these two were tried.
const TALKS = ['claude-code', 'codex'];
/** Those of them that are on this computer, never one from inside the project. */
export const helpersIn = (folder) => { try { return AGENTS.filter((a) => TALKS.includes(a.id)).flatMap((a) => { const file = program(a.command, folder); return file ? [{ name: a.name, file }] : []; }); } catch { return []; } };

/** What a person typed as a folder, as its whole path. */
export const folderFrom = (typed, base) => path.resolve(base, typed === '~' || /^~[\\/]/.test(typed) ? path.join(os.homedir(), typed.slice(1)) : typed);

/** What the agent of a running step has done so far, the newest of it. Null for one that reports only at its end. */
export function liveOf(run) {
  const s = run.steps.at(-1);
  if (!s?.running || !s.speaks) return null;
  const file = path.join(run.at, `${s.n}.out`);
  // Its newest lines. One line alone can be longer than that, and then more is read.
  for (const most of [400_000, 4_000_000, 32_000_000]) {
    let text = '';
    try { text = tail(file, most); } catch { /* it has just begun */ }
    const { items } = answerOf(s.speaks, text, run.work);
    if (items.length || Buffer.byteLength(text) < most || most > 30_000_000) return { id: `task:${run.id}`, items: items.slice(-20), some: text.length > 0 };
  }
  return null;
}

const version = () => JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;
/** How many colours this terminal says it has. */
export const depthOf = (env) => (env.NO_COLOR || env.TERM === 'dumb' ? 0 : /truecolor|24bit/i.test(env.COLORTERM ?? '') ? 24 : 8);

const EVERY_MS = 60_000;
const ACCOUNTS_MS = 300_000;
const TASKS_MS = 2000; // the tasks are small files, so they are read far more often
const HELD_MS = 130; // a key that is held down repeats faster than this
const STANDS_MS = 700; // so long the end of a page has to stand there before Enter starts anything: longer than a held key waits to repeat
const WORK_MS = 3000; // what a task changed is read again this often while its page is open
const WHEEL_MS = 30; // so long an up waits, in case it is the wheel of a mouse
const HAND_MS = 12; // two keys closer together than this were pasted
const TICK_MS = 110;
const LIGHT_MS = 3600; // the light goes over the name, then the maker's
const LONGEST_MS = 5500; // a slow factory never keeps the person at the door

/** Opens the screen and stays until the person leaves. Each factory is read on its own, so a slow one holds up no other. */
export function show(factories, cli, { env = process.env, folder, view: first, fresh = false, wide = false, here: folderHere, add, find, hide, look: lookNewer, io = process } = {}) {
  const { stdin, stdout } = io;
  startAsking();
  setDepth(depthOf(env));
  const calm = depthOf(env) === 0;
  return new Promise((resolve, reject) => {
    const kept = () => ({ presets: presets(), set: settings() });
    let state = { factories, ...kept(), ...(first ? { view: first } : fresh ? { view: 'accounts', meet: true } : { view: 'home' }), writing: true, wish: {}, missing: [], high: inside(stdout.rows), beside: hasSide(stdout.columns), at: 0, tab: 0, from: 0, status: {}, tick: 0 };
    let began = calm || first || state.set.opening === false ? 0 : Date.now();
    let last = [];
    let away = null; // the agent that has the terminal
    let boxed = { id: null, at: 0 }; // since when an agent's question stands on the screen
    const look = () => ({ ...state, home: folderHere ?? home(), here: folderHere, home0: home(), wide, canAdd: !wide && folder && !listed() ? folder : undefined, helpers: state.open ? helpersIn(state.factories[state.at - 1]?.folder) : [] });
    const busy = new Set();
    let left = false;
    const dims = () => ({ width: stdout.columns, height: stdout.rows });
    const inBox = () => state.view === 'home' && state.writing && !state.side && !state.form && !state.find && !state.help;
    const opens = () => { const t = Date.now() - began; return t < LIGHT_MS || (t < LONGEST_MS && state.factories.some((f) => !state.status[f.folder])); };
    const now = () => (opens() && !state.form && !state.find ? opening(state, Math.min(1, (Date.now() - began) / LIGHT_MS), dims()) : frame({ ...look(), now: Date.now() }, dims()));
    // Only the lines that changed are written, so nothing flickers and a quiet screen costs nothing.
    let onPage = null; // the line that is open, and since when its end stands on the screen
    let endAt = 0;
    let asked0;
    let startOf; // a start that waits a moment, in case the key is only held down
    let work = { at: 0, every: WORK_MS };
    // A pasted text is thousands of keys at once. They are drawn together.
    let later;
    let pasted = false;
    const draw = () => { if (pasted) later ??= setTimeout(safe(paint), 15); else paint(); };
    // Who gets the next message, on which model and where, as it stands on the screen. Exactly that is sent.
    let stands = {};
    const spotOf = () => `${state.view} ${state.chat}`;
    const shown = () => (stands.spot === spotOf() ? stands.who : state.view === 'home' ? wishOf(look()) : talkingTo(state));
    const paint = () => {
      clearTimeout(later); later = undefined;
      if (away || left) return;
      stands = { spot: spotOf(), who: state.view === 'home' ? wishOf(look()) : state.view === 'chat' ? talkingTo(state) : null };
      // What was read of one page never stands on the next.
      // Another question on the same page is a new one, so its end has to stand there anew.
      const asks = `${state.open?.id} ${!!state.open?.approve} ${state.open?.steps?.length}`;
      if (asks !== asked0) { asked0 = asks; endAt = 0; }
      if ((state.open?.id ?? null) !== onPage) { onPage = state.open?.id ?? null; endAt = 0; tasksAt = 0; state = { ...state, diff: undefined, changed: undefined, live: null }; }
      const ended = state.open && !state.form && !state.find && readToEnd(state, page({ ...look(), now: Date.now() }, dims().width, dims().height), dims());
      endAt = ended ? endAt || Date.now() : 0;
      const lines = now();
      const talkOf = state.view === 'chat' && state.chats?.find((c) => c.id === state.chat);
      const box = talkOf && wantsOf(talkOf).length ? `${talkOf.id} ${talkOf.turns.length}` : null;
      if (box !== boxed.id) boxed = { id: box, at: Date.now() };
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
    const again = () => { if (away) return; endAt = 0; last = []; stdout.write('\x1b[2J'); draw(); };
    let tasksAt = 0;
    // The files as they are now, whoever changed them. What a person had read before that counts for nothing.
    const readWork = (x) => {
      const began0 = Date.now();
      const fresh = changesOf(x);
      work = { at: Date.now(), every: Math.max(WORK_MS, (Date.now() - began0) * 10) };
      const was = state.changed;
      const moved = !!was && was.stamp !== fresh.stamp;
      const stage = !!was && was.as !== fresh.as;
      state = { ...state, changed: { ...fresh, moved: !stage && (moved || !!was?.moved) }, ...(stage ? { diff: undefined } : {}), ...(state.open.approve && (!was || moved || stage) ? { from: 0, paged: false } : {}) };
      if (!was || moved || stage) endAt = 0;
      return !was || moved || stage;
    };
    // Enter and the numbers start an agent only as a press of their own, and for the work as it stands on the screen.
    const startSoon = (start, enter) => {
      if (heldNow || (enter && Date.now() - endAt < STANDS_MS)) return draw();
      const { id } = state.open;
      startOf = setTimeout(safe(() => {
        startOf = undefined;
        if (left || away || state.form || state.open?.id !== id) return;
        if (state.open.steps && readWork(load(id.slice(5)))) return draw();
        hand(start);
      }), HELD_MS);
      return draw();
    };
    let soon = 0; // until then a task was just started or answered, so it is looked for at once
    // What the tasks say now, without a word from anything slower.
    const readTasks = () => {
      const t = Date.now();
      if (away || t - tasksAt < (t < soon ? 300 : TASKS_MS)) return;
      tasksAt = t;
      let tasks;
      try { tasks = list(); } catch { return; } // the slower reading says why
      state = { ...state, ...kept(), work: workOf(tasks, t, state.presets) };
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
      const x = state.open?.steps && tasks.find((y) => `task:${y.id}` === state.open.id);
      if (x && (!state.changed || state.changed.as !== stageOf(x) || t - work.at > work.every)) readWork(x);
      state = { ...state, live: x ? liveOf(x) : null };
    };
    // Chats are files too. The open one is looked at often while it answers, so its words appear as they are written.
    let chatsAt = 0;
    const readChats = (now = false) => {
      const t = Date.now();
      if (away || (!now && t - chatsAt < (state.chats?.some((c) => c.running) ? 350 : TASKS_MS))) return;
      chatsAt = t;
      const was = state.chats?.find((c) => c.id === state.chat)?.running;
      state = settle({ ...state, chats: chats() });
      sendWaiting();
      if (was && !state.chats.find((c) => c.id === state.chat)?.running) { asking = false; readAccounts(); } // what it used shows at once
    };
    // A message that waits goes when the answer before it ended well, here where that was seen. Only one screen can take it.
    const seen = new Set();
    const sendWaiting = () => {
      for (const c of state.chats) {
        if (c.running) { seen.add(c.id); continue; }
        if (seen.delete(c.id)) try { sendAfter(c, (w) => sent(c.id, w)); } catch (e) { readChats(true); if (c.id === state.chat) state = { ...state, note: clean(e.message) }; }
      }
    };
    const sent = (id, w) => { say(id, { ...w, from: w.n }); seen.add(id); };
    const say = (id, { account: name, text, model, alone, allow: rules, from }) => {
      const a = (state.accounts ?? accounts()).find((x) => x.name === name);
      if (!a) throw new Error(`There is no account called ${name} here`);
      if (!canChat(a.agent)) throw new Error(`${a.title} can't answer inside the screen yet. Esc, and start a new chat to open it by itself`);
      const at = chatOf(id).folder;
      send(id, a, text, { file: openWith(a, {}).file, model: model ?? '', alone: !!alone, allow: rules, from, env: cleanEnv(fs.realpathSync.native(at), { own: true }) });
      readChats(true);
    };
    const drop = (id) => {
      try { removeChat(id); } catch (e) { return wrong(clean(e.message)); }
      state = { ...state, ...(state.view === 'home' ? {} : { view: 'chats' }), chat: undefined, side: false, line: 0, open: null, on: undefined, ...FRESH, sure: undefined };
      readChats(true);
    };
    // Letters are words here, so every shortcut needs ctrl.
    // The list of models: asked for once for each account, while the person can type a name already.
    const lists = new Map();
    const openModels = () => {
      const a = state.view === 'home' ? wishOf(look()).account : talkingTo(state).turns.of;
      if (!a) return;
      state = { ...state, models: { name: a.name, words: '', at: 0, all: lists.get(a.name) } };
      if (!lists.has(a.name)) modelsOf(a).then(safe((all) => { lists.set(a.name, all); if (state.models?.name === a.name) { state = { ...state, models: { ...state.models, all, at: 0 } }; draw(); } }), () => {});
    };
    let spent = false; // what stood in the field was a command, so it is no draft
    let yes; // a y that waits a moment, in case a word follows
    const allow = (c, who, may) => { say(c.id, { account: who.name, text: `You may do this now:\n${may.map((x) => x.what).join('\n')}\nGo on.`, model: shown().model, alone: shown().alone, allow: may.map((x) => x.rule) }); state = { ...state, up: 0, alone: undefined, model: undefined }; };
    const able = () => answering(state.accounts, state.view === 'home' ? 'box' : 'chat');
    const after = (names, now) => names[(names.indexOf(now) + 1) % names.length];
    /** Who answers next, on which model: for the box of the first page, or for the open chat. */
    const turnTo = ({ account, model, preset }) => { if (state.view === 'home') state = { ...state, wish: { ...state.wish, account, model, preset } }; else if (!store({ account, model })) state = { ...state, next: account, model }; };
    /** A choice for the held message Enter would send is stored with that message. False when there is none. */
    const store = ({ account, model, alone }) => {
      const { front } = talkingTo(state);
      if (!front) return false;
      const c = state.chats.find((x) => x.id === state.chat);
      const of = account ? (state.accounts ?? []).find((a) => a.name === account) : front.of;
      const was = of?.name === front.account ? { model: front.model, alone: front.alone } : {};
      changeWait(c.id, front.n, { account: of?.name ?? front.account, ...(({ model: m, alone: b }) => ({ model: m, alone: b }))(goesOn(c, of, { model: model ?? was.model, alone: alone ?? was.alone })) });
      readChats(true);
      return true;
    };
    const use = (name) => { const p = presetFor(name, state.accounts ?? accounts(), state.presets); turnTo({ account: p.account, model: p.model, preset: p.name }); };
    // A command of ours, on the first page and in a chat. True when the text was one.
    const command = (text) => {
      const c = commandIn(text, state.view === 'home' ? 'box' : 'chat');
      if (!c) return false;
      spent = true;
      const empty = () => { state = state.view === 'home' ? { ...state, wish: { ...state.wish, words: '', caret: 0 }, hit: undefined } : { ...state, draft: '', caret: 0, hit: undefined }; };
      if (c.lacks) throw new Error(c.name === 'use' ? state.presets.length ? `Which preset? You have: ${state.presets.map((p) => p.name).join(', ')}` : 'You have no presets yet. Press , outside a text box to make one' : 'Which folder? Type its path after /folder');
      if (c.name === 'account' && c.arg && !able().some((a) => a.name === c.arg)) throw new Error(`No account called ${c.arg} can answer now. You have: ${able().map((a) => a.name).join(', ')}`);
      if (c.name === 'folder') { const at = folderFrom(c.arg, folderHere ?? home()); if (!fs.statSync(at, { throwIfNoEntry: false })?.isDirectory()) throw new Error(`There is no folder ${clean(at)}`); state = { ...state, wish: { ...state.wish, folder: at } }; }
      if (c.name === 'model' && c.arg.startsWith('-')) throw new Error('A model has a name, not an option');
      if (c.name === 'use') presetFor(c.arg, state.accounts ?? accounts(), state.presets);
      empty(); // first, so the choice is for what stands there without it
      if (c.name === 'use') use(c.arg);
      if (c.name === 'account') { if (!c.arg) next(); else turnTo({ account: c.arg }); }
      if (c.name === 'model') { if (!c.arg) openModels(); else if (state.view === 'home') state = { ...state, wish: { ...state.wish, account: wishOf(look()).account?.name, model: c.arg, preset: undefined } }; else if (!store({ model: c.arg })) state = { ...state, model: c.arg }; }
      if (c.name === 'help') state = { ...state, help: state.view === 'home' ? 'box' : 'chat' };
      if (c.name === 'new') state = { ...state, view: 'home', at: 0, chat: undefined, writing: true, open: null, ...FRESH }; // what was begun there still stands there
      return true;
    };
    const next = () => { const now0 = state.view === 'home' ? wishOf(look()).account?.name : talkingTo(state).turns.of?.name; const all = able().map((a) => a.name); if (all.length) turnTo({ account: after(all, now0) }); };
    const nextPreset = () => { if (!state.presets.length) throw new Error('You have no presets yet. Make one under Settings'); const { of, model } = state.view === 'home' ? {} : talkingTo(state).turns; const now0 = state.view === 'home' ? state.wish.preset : state.presets.find((p) => p.account === of?.name && p.model === (model ?? ''))?.name; use(after(state.presets.map((p) => p.name), now0)); };
    /** The keys of a list under a text: the models, or what fits after a slash. True when the key was for it. */
    const inList = (char, key, k, quick, place) => {
      if (state.models) {
        const m = state.models; const list = found(m); const does = actOf('list', k);
        if (does === 'leave' || k === 'ctrl-o') state = { ...state, models: undefined };
        else if (does === 'up' || does === 'down') state = { ...state, models: { ...m, at: Math.max(0, Math.min(list.length - 1, m.at + (does === 'up' ? -1 : 1))) } };
        else if (does === 'take') { if (!quick) { const model = list[m.at] ?? ''; if (state.view === 'home') state = { ...state, wish: { ...state.wish, account: m.name, preset: undefined, model } }; else if (!store({ model })) state = { ...state, model }; state = { ...state, models: undefined }; } } else {
          const t = edit({ text: m.words }, clean(char ?? ''), k, 120);
          if (t) state = { ...state, models: { ...m, at: t.text === m.words ? m.at : 0, words: t.text } };
        }
        return true;
      }
      const text = place === 'box' ? state.wish.words ?? '' : state.draft ?? '';
      const list = quick || (place === 'chat' && !canHint(look(), dims())) ? null : suggest(text, place, { accounts: state.accounts, presets: state.presets });
      if (!list) return false;
      const at = Math.min(state.hit ?? 0, list.length - 1);
      const write = (t) => { state = place === 'box' ? { ...state, wish: { ...state.wish, words: t, caret: t.length }, hit: undefined } : { ...state, draft: t, caret: t.length, hit: undefined }; };
      if (k === 'up' || k === 'down') state = { ...state, hit: Math.max(0, Math.min(list.length - 1, at + (k === 'up' ? -1 : 1))) };
      else if (k === 'tab') write(list[at].text);
      else if (k === 'escape') write('');
      else if (k === 'return' && !key?.shift) { if (heldNow) return true; if (list[at].whole) command(list[at].text); else write(list[at].text); } else return false;
      return true;
    };
    // The box of the first page.
    const boxed0 = (char, key, k, quick) => {
      const { wish = {} } = state;
      const words = wish.words ?? '';
      const caret = Math.min(wish.caret ?? words.length, words.length);
      const sure = state.sureWide;
      state = { ...state, note: undefined, sure: undefined, sureWide: undefined };
      if (inList(char, key, k, quick, 'box')) return draw();
      const wrote = (t) => { state = { ...state, hit: undefined, wish: { ...state.wish, words: t.text, caret: t.caret } }; };
      const does = actOf('box', k);
      switch (does) {
        case 'send': {
          if (quick || key?.shift) { wrote(put({ text: words, caret }, '\n')); break; }
          if (heldNow || !words.trim() || command(words)) break;
          const now0 = shown();
          // With nobody signed in there is one way on: the page that signs in. What was written stays.
          if (!now0.wants && !(state.accounts ?? []).some((a) => !['out', 'gone'].includes(a.state))) { state = settle({ ...state, ...FRESH, view: 'accounts', meet: true, side: false, open: null, at: 0, line: 0, on: undefined, note: '· Connect one of these first. What you wrote stays in the box' }); return draw(); }
          if (!now0.account) return wrong(now0.wants ? `${now0.wants} is not here any more. Ctrl s takes another account` : 'Connect an AI first. Press esc, then a');
          if (['out', 'gone'].includes(now0.account.state)) return wrong(`${called(now0.account).filter(Boolean).join(' ')} is not signed in. Ctrl s takes another account`);
          const cwd = now0.folder;
          if (!cwd || !fs.statSync(cwd, { throwIfNoEntry: false })?.isDirectory()) return wrong(`There is no folder ${clean(cwd ?? '')}. Type /folder and the path of a project`);
          if (tooWide(cwd) && sure !== cwd) { wrong('This is your whole home folder or disk, so the agent could change anything in it. Enter again starts there, or type /folder and the path of a project'); state = { ...state, sureWide: cwd }; return draw(); }
          startChat({ name: now0.account.name, model: now0.model, words: words.trim(), cwd });
          if (!state.note) state = { ...state, wish: { account: wish.account, model: wish.model, preset: wish.preset } };
          break;
        }
        case 'line': if (k === 'enter' && prior === 'return' && quick) break; wrote(put({ text: words, caret }, '\n')); break;
        case 'account': next(); break;
        case 'model': openModels(); break;
        case 'preset': if (k === 'tab' && quick) wrote(put({ text: words, caret }, ' ')); else if (state.presets.length) nextPreset(); else next(); break;
        case 'menu': if (!words && hasSide(dims().width)) state = { ...state, side: true }; else wrote(edit({ text: words, caret }, '', k)); break;
        // In a text up and down are of the text. Only Esc leaves it.
        case 'down': if (!words) { if (!quick) state = settle({ ...state, writing: false, line: 0 }, true); break; } // falls through
        case 'up': { const t = byRow({ text: words, caret }, does === 'up' ? -1 : 1, roomOf(dims().width) - 6); if (t) wrote(t); break; }
        case 'leave': if (!quick) state = settle({ ...state, writing: false, line: 0 }, true); break;
        default: { const t = edit({ text: words, caret }, char === ' ' ? ' ' : clean(char ?? ''), k); if (t) wrote(t); }
      }
      return draw();
    };
    let upSoon; // an up that waits a moment: a wheel sends several at once, and those scroll
    const typed = (char, key, k, quick) => {
      if (yes) { clearTimeout(yes); yes = undefined; state = { ...state, draft: `y${state.draft ?? ''}`, caret: 1 + (state.caret ?? 0) }; }
      const scroll = (by) => { state = { ...state, up: Math.max(0, by < 0 ? (state.up ?? 0) + by : Math.min((state.up ?? 0) + by, Math.max(0, page({ ...look(), now: Date.now() }, dims().width, dims().height).length - 4))) }; };
      if (upSoon) { clearTimeout(upSoon); upSoon = undefined; scroll(1); }
      const c = state.chats?.find((x) => x.id === state.chat);
      const sure = state.sure;
      state = { ...state, sure: undefined, note: undefined };
      if (sure && k === 'escape') return draw();
      if (inList(char, key, k, quick, 'chat')) return draw();
      const does = actOf('chat', k);
      const draft = state.draft ?? '';
      const other = !draft && !quick && /^[12]$/.test(char ?? '') && talkingTo(state).move[Number(char) - 1];
      if (other) { turnTo({ account: other.name }); return draw(); }
      const { may, turns, apart, account: who } = talkingTo({ ...state, room: roomOf(dims().width), high: inside(dims().height) });
      const row = (by) => { const t = draft && from === null && byRow({ text: draft, caret }, by, roomOf(dims().width) - 6); if (t) wrote(t); else scroll(-by); };
      // The box has to have been there for a moment, and a y with more behind it is the beginning of a word.
      if (char === 'y' && !draft && !quick && !sure && may.length) { if (Date.now() - boxed.at < 700) return draw(); yes = setTimeout(safe(() => { yes = undefined; if (left || away || state.view !== 'chat' || state.chat !== c.id || state.draft) return; try { allow(c, who, may); } catch (e) { wrong(clean(e.message)); } draw(); }), HELD_MS); return draw(); }
      const caret = Math.min(state.caret ?? draft.length, draft.length);
      const wrote = (t) => { state = { ...state, draft: t.text, caret: t.caret, hit: undefined, recall: undefined }; };
      // Their own messages before, the newest first. What was taken from there and not changed goes on to the next one.
      const mine = c?.turns.map((t) => t.text) ?? [];
      const from = state.recall !== undefined && mine[state.recall] === draft ? state.recall : null;
      const recall = (n) => { const text = mine[n] ?? ''; state = { ...state, draft: text, caret: text.length, recall: n < mine.length ? n : undefined }; };
      switch (does) {
        case 'delete': if (sure) drop(state.chat); else state = { ...state, sure: true }; break;
        case 'alone': if (turns.canAlone && !quick) { if (!store({ alone: !turns.alone }) || apart) state = { ...state, alone: !turns.alone }; } break;
        case 'leave': state = settle({ ...state, view: 'chats', chat: undefined, model: undefined, open: null, note: undefined, on: `chat:${state.chat}` }); break;
        case 'menu': if (!draft && hasSide(dims().width)) state = { ...state, side: true }; else wrote(edit({ text: draft, caret }, '', k)); break;
        case 'earlier':
          if (quick) { scroll(1); break; }
          upSoon = setTimeout(safe(() => {
            upSoon = undefined;
            if (left || away || state.view !== 'chat' || state.chat !== c?.id || state.draft !== draft && (state.draft ?? '') !== draft) return;
            if (draft && from === null) { row(-1); return draw(); }
            const w = !draft && c.waits.at(-1);
            if (w) { if (takeBack(c.id, w.n)) { readChats(true); state = { ...state, draft: w.text, caret: w.text.length }; } } else if (!mine.length) scroll(1); else recall(Math.max(0, (from ?? mine.length) - 1));
            return draw();
          }), WHEEL_MS);
          break;
        case 'later': if (quick) scroll(-1); else if (from !== null) recall(from + 1); else row(1); break;
        case 'up': scroll(k === 'shift-up' ? 1 : 10); break;
        case 'down': scroll(k === 'shift-down' ? -1 : -10); break;
        case 'account': next(); break;
        case 'preset': nextPreset(); break;
        case 'model': openModels(); break;
        case 'stop': { if (c) stopChat(c); seen.delete(c?.id); readChats(true); break; }
        case 'line': wrote(put({ text: draft, caret }, '\n')); break;
        case 'send':
          if (quick || key?.shift) { wrote(put({ text: draft, caret }, '\n')); break; }
          if (!c || heldNow) break;
          if (!draft.trim()) { const w = shown().waits[0]; if (!c.running && w) { try { if (sendWait(c.id, w, (x) => sent(c.id, x))) state = { ...state, ...FRESH }; } finally { readChats(true); } } break; }
          if (command(draft)) break;
          {
            const now0 = shown();
            if (!now0.account) throw new Error('This account is not here any more. Ctrl s picks another');
            const m = { text: draft.trim(), account: now0.account.name, model: now0.model, alone: now0.alone };
            if (c.running) waitIn(c.id, m); else say(c.id, m);
          }
          state = { ...state, ...FRESH }; readChats(true);
          break;
        default: { const t = edit({ text: draft, caret }, char === '\t' || char === ' ' ? ' ' : clean(char ?? ''), k === 'tab' ? undefined : k); if (t) wrote(t); }
      }
      return draw();
    };
    // A chat on the screen, or the agent's own app where it can't answer in here.
    const startChat = ({ name, model, words, cwd, more = {} }) => {
      const a = (state.accounts ?? accounts()).find((x) => x.name === name);
      if (!words || !canChat(a?.agent)) return lend({ ...openWith(a, { model: model || undefined, words }), folder: cwd });
      let id;
      try { id = newChatIn(cwd, words); say(id, { account: name, text: words, model, ...more }); } catch (e) { if (id) try { removeChat(id); } catch { /* its first message stands there, with what went wrong */ } throw e; }
      state = { ...state, view: 'chat', chat: id, at: 0, ...FRESH, open: null, side: false, meet: undefined };
      return undefined;
    };
    // An agent signs a person in by itself. What came of it is said when they are back, in plain words.
    let signing = null;
    const signIn = (a, isNew = false) => {
      const who = called(a).filter(Boolean).join(' ');
      const look0 = () => { asking = false; readAccounts(); };
      const came = safe((now0) => {
        if (left) return;
        // One more account is there once it is signed in. A sign-in that was left leaves nothing behind.
        try {
          if (['out', 'gone'].includes(now0.state)) { leaveAccount(a); if (signing === a.name) signing = null; state = { ...state, note: `${who} was not added: its sign-in was closed or did not work. You can try again` }; } else keepAccount(a);
        } catch (e) { state = { ...state, note: `${who} could not be kept: ${clean(e.message)}` }; }
        look0(); return draw();
      });
      signing = a.name;
      try { openWith(a, { signIn: true }); } catch (e) { if (isNew) leaveAccount(a); throw e; }
      lend({ ...openWith(a, { signIn: true }), folder: home(), tell: `${a.title} signs you in here, in its own way. Ctrl c brings you back to OpenFactory.`, after: () => { state = { ...state, note: `· Looking whether ${who} is signed in …`, on: isNew ? state.on : `account:${a.name}` }; if (isNew) askAccount(a).then(came, () => came(a)); else look0(); } });
    };
    // One whose screen ended before it knew what came of it is asked again now.
    const settleOld = () => { for (const a of unsettled()) askAccount(a).then((x) => { if (left || x.state === 'gone') return; if (x.state === 'out') leaveAccount(a); else { keepAccount(a); asking = false; readAccounts(); } }).catch(() => {}); }; // the next start looks once more
    const signed = (a) => {
      if (signing !== a.name || a.state === 'asking') return;
      signing = null;
      const who = called(a).filter(Boolean).join(' ');
      state = { ...state, note: a.state === 'in' ? `· ${who} is ready` : a.state === 'unknown' ? undefined : a.state === 'late' ? `${who} did not say in time whether it is signed in. Press r to look again` : `${who} is not signed in: its sign-in was closed or did not work. Press Enter to try again` };
      if (a.state === 'in' || a.state === 'unknown') state = { ...state, on: state.meet ? 'continue' : state.on };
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
      } catch (e) { wrong(clean(e.code === 'E2BIG' || e.code === 'ENAMETOOLONG' ? 'This is more text than a command can take on this computer. Put it into a file of the project, and name that file here' : e.message)); return false; } finally { if (fd !== undefined) fs.closeSync(fd); }
      soon = Date.now() + 6000;
      child.on('error', safe((e) => wrong(clean(e.message))));
      // 2 says that it never began. Everything later stands with the task itself.
      child.on('exit', safe((code) => { tasksAt = 0; if (code === 2 && !left) wrong(clean(fs.readFileSync(file, 'utf8').split(/\n\n.* \d+\.\d+\.\d+\n/)[0].split('\n').findLast((l) => l.trim()) ?? 'It could not start')); else if (state.sent) state = { ...state, sent: undefined }; }));
      child.unref();
      return true;
    };
    let asking = false;
    // Each account is asked how much is used. That takes seconds, so nothing waits for it.
    const readAccounts = () => {
      if (away || asking) return;
      let all;
      try { all = accounts(); } catch (e) { if (state.view) wrong(clean(e.message)); return; }
      asking = true;
      const old = new Map((state.accounts ?? []).map((a) => [a.name, a]));
      state = settle({ ...state, accounts: all.map((a) => (old.has(a.name) ? { ...a, ...old.get(a.name), can: a.can } : { ...a, used: countedBefore(a.name) ?? undefined })) });
      const has = missing();
      state = settle({ ...state, missing: has });
      const put = safe((a) => { if (left) return; state = settle({ ...state, accounts: state.accounts.map((x) => (x.name === a.name ? { ...a, counted: x.counted, used: a.used ?? x.used } : x)) }); signed(a); });
      readUsage();
      Promise.all(all.map((a) => askAccount(a, Date.now(), put).then(put, () => put({ ...a, state: 'unknown' })))).then(() => { asking = false; });
    };
    // What our own records say of each chat and task. A finished one is read once.
    const readOwn = () => { try { state = { ...state, own: ownWork({ chats: chats(), tasks: list() }) }; } catch { /* the page of the tasks says why */ } };
    // Counting takes a while the first time, so a process of its own does it, and goes on where it stopped.
    let counting = false;
    const readUsage = () => {
      if (away || counting) return;
      counting = true;
      const at = own('.');
      ask(process.execPath, [cli, 'usage', '--json', '--days', '30'], at, { ms: 90_000, says: (l) => l[0] }).then(safe(({ value }) => {
        counting = false;
        readOwn();
        if (left || !value?.accounts) return;
        const by = new Map(value.accounts.map((a) => [a.name, a]));
        state = settle({ ...state, accounts: (state.accounts ?? []).map((a) => ({ ...a, counted: true, ...(by.has(a.name) ? { used: by.get(a.name) } : {}) })) });
        if (value.accounts.some((a) => a.partial)) setTimeout(safe(readUsage), 3000).unref();
      }));
    };
    // While the page of the accounts is open, one that is installed meanwhile shows up by itself.
    let lookAt = 0;
    const lookAgain = () => {
      if (away || state.view !== 'accounts' || !state.missing.length || Date.now() - lookAt < TASKS_MS) return;
      lookAt = Date.now();
      const now0 = missing();
      const came = state.missing.find((m) => !now0.some((x) => x.agent === m.agent));
      if (!came && now0.length === state.missing.length) return;
      state = { ...state, missing: now0, ...(came ? { note: `· ${came.title} is here now`, on: undefined, ...(state.open?.missing?.agent === came.agent ? { open: null } : {}) } : {}) };
      asking = false; readAccounts();
    };
    const names = (at) => { try { return withPresets(workers(AGENTS, at.folder)).map((w) => w.name); } catch (e) { wrong(clean(e.message)); return []; } };
    const formFor = (of, at) => {
      if (of.kind === 'account') { const all = kinds(); const now0 = accounts(); return newAccountForm(all, Object.fromEntries(all.map((x) => [x.value, readyName(x.value, brandName(x.value), now0)]))); }
      const picks = () => (state.accounts ?? accounts()).filter((a) => a.state !== 'gone').map((a) => ({ value: a.name, label: called(a).filter(Boolean).join(' ') }));
      if (of.kind === 'set') return setForm(of.key, { accounts: picks(), now: state.set[of.key], models: AGENTS.find((x) => x.id === state.accounts?.find((a) => a.name === state.set.account)?.agent)?.chat?.models });
      if (of.kind === 'preset') return presetForm({ accounts: picks(), preset: state.presets.find((p) => p.name === of.preset) });
      const room = roomIn(state.accounts, state.presets);
      if (of.kind === 'chat') { const all = state.accounts ?? accounts(); return newChat({ names: all.map((a) => a.name), room, chats: chatsOf(all), account: of.account, words: of.words, ours: of.ours, folder: at?.folder ?? folderHere ?? home() }); }
      if (of.kind === 'factory') return newFactory(folderHere && !wide ? short(folderHere) : `~${path.sep}`);
      if (!['new', 'role'].includes(of.kind)) { const t = state.status[at.folder]?.tasks?.find((x) => x.id === of.task); return t ? formOf(of, t, names(at), room) : undefined; }
      if (of.kind === 'role') return newRole({ ...of, names: names(at), now: state.status[at.folder]?.ai?.[of.role], room });
      let flows = [];
      let why = '';
      try { flows = flowsOf(copyOf(at.folder)); } catch (e) { why = clean(e.message).replace(/\.$/, ''); }
      return newTask({ flows, why, team: flows[0]?.team, names: names(at), room, ai: chosenFor(at.folder), loose: fs.existsSync(at.folder) && git(at.folder, ['status', '--porcelain']).stdout.trim() !== '' });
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
    const timers = [setInterval(safe(readAccounts), ACCOUNTS_MS), setInterval(safe(read), EVERY_MS), setInterval(safe(() => { state.tick += calm ? 0 : 1; readTasks(); readChats(); lookAgain(); draw(); }), TICK_MS)];
    try { settleOld(); } catch { /* a folder that can't be read is looked at again at the next start */ }
    if (state.set.update !== false) lookNewer?.().then(safe((version) => { if (version && !left) { state = { ...state, newer: version }; draw(); } }), () => {});
    const leave = (error) => {
      if (left) return;
      left = true;
      timers.forEach(clearInterval);
      endAll(); endAsking();
      stdout.off('resize', resized);
      for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.off(s, stop);
      if (away) { away.kill('SIGTERM'); away.unref(); stdout.write('\x1b[?25h'); } else give();
      if (error instanceof Error) reject(error); else resolve(state.quit === 'update' ? 'update' : undefined);
    };
    const stop = (signal) => { if (!(away && signal === 'SIGINT')) leave(); };
    const give = () => { pasting = false; stdin.off('keypress', keys); stdin.setRawMode(false); stdin.pause(); stdout.write('\x1b[0m\x1b[?25h\x1b[?2004l\x1b[?1049l'); };
    const back = () => { stdout.write('\x1b[?1049h\x1b[?2004h\x1b[?25l'); stdin.setRawMode(true); stdin.resume(); stdin.on('keypress', keys); };
    // The agent gets this terminal, the project's folder and the words. No shell reads them.
    const hand = ({ helper, task }) => {
      const at = state.factories[state.at - 1];
      const h = helpersIn(at.folder)[helper];
      return h && lend({ ...h, args: [task], folder: at.folder });
    };
    // The terminal goes to one program of the person's, and comes back when that ends.
    const lend = ({ name, file, args, folder: cwd, env: more = {}, after, tell }) => {
      give();
      if (tell) stdout.write(`\n${clean(tell)}\n\n`);
      let done = false;
      const over = (how) => { if (done || left) return; done = true; away = null; const note = tell ? undefined : how; tasksAt = 0; state = { ...state, changed: undefined, diff: undefined, note, ...(note ? { from: 0, paged: false } : {}) }; back(); again(); read(); after?.(); draw(); };
      const failed = (e) => over(`${name} could not start here: ${e.code === 'ENOENT' && !fs.existsSync(cwd) ? 'the folder is gone' : e.message}`);
      try { away = spawn(file, args, { cwd, stdio: 'inherit', env: { ...apart(cleanEnv(fs.realpathSync.native(cwd), { own: true })), ...more } }); } catch (e) { return failed(e); }
      away.on('error', safe(failed)).on('exit', safe((status, signal) => over(signal ? `${name} was stopped (${signal})` : status ? `${name} ended with an error (${status})` : undefined)));
      return undefined;
    };
    let lastKey = 0;
    let heldNow = false; // this key is the one before it, still held down
    let pasting = false;
    let prior; // the key before this one
    let sureOf; // a yes that waits a moment, in case the key is only held down
    let asked = 0;
    const drafts = new Map(); // what was written and not sent waits in its chat
    const heard = (char, key) => {
      const k = nameOf(key);
      if (/^paste-(start|end)$/.test(k ?? '')) { pasting = k === 'paste-start'; return; }
      if (pasting && Date.now() - lastKey > 1000) pasting = false; // its end got lost on the way
      const quick = pasting || Date.now() - lastKey < HAND_MS;
      if (!quick && later) paint();
      clearTimeout(startOf); startOf = undefined;
      if (state.sure && k !== 'escape' && k !== 'ctrl-c') {
        const held = quick || sureOf || Date.now() - lastKey < HELD_MS || Date.now() - asked < 300;
        clearTimeout(sureOf); sureOf = undefined; lastKey = Date.now();
        if (!held) sureOf = setTimeout(safe(() => { sureOf = undefined; if (!left && !away) deal(char, key, k, false); }), HELD_MS);
        return;
      }
      clearTimeout(sureOf); sureOf = undefined;
      deal(char, key, k, quick);
    };
    const deal = (char, key, k, quick) => {
      const was = state;
      const twice = quick && prior === 'return' && k === 'enter'; // the two halves of one line break from Windows
      heldNow = prior === k && Date.now() - lastKey < HELD_MS;
      prior = k;
      if (twice) return;
      // Counted from when this one is dealt with: a pasted text comes at once, and drawing a long one takes a while.
      spent = false; pasted = quick; mayQuit = asksQuit; asksQuit = false; if (state.leaving) state = { ...state, leaving: undefined };
      try { hear(char, key, k, quick); } finally { lastKey = Date.now(); pasted = false; }
      if (was.meet && !state.meet && !state.set.met) { set('met', true); state = { ...state, ...kept() }; }
      if (state.sure && !was.sure) asked = Date.now();
      if (was.view === state.view && was.chat === state.chat) return;
      if (state.alone !== undefined) state = { ...state, alone: undefined };
      if (was.view === 'chat' && was.draft && !spent) drafts.set(was.chat, was.draft);
      if (state.view === 'chat' && !state.draft && state.chat !== was.chat && drafts.has(state.chat)) { const draft = drafts.get(state.chat); drafts.delete(state.chat); state = { ...state, draft, caret: draft.length }; draw(); }
    };
    // Words that were not sent are not lost to one key.
    let asksQuit = false;
    let mayQuit = false;
    const unsent = () => [state.wish?.words, state.view === 'chat' ? state.draft : '', ...[...drafts].filter(([id]) => state.chats?.some((c) => c.id === id)).map(([, d]) => d), ...(state.form?.fields ?? []).filter((f) => ['words', 'task', 'answer', 'say'].includes(f.id)).map((f) => f.value)].some((t) => t?.trim());
    const quit = (k) => {
      if (!unsent() || (mayQuit && (k === 'ctrl-c' || !heldNow))) return leave();
      asksQuit = true;
      state = { ...state, quit: undefined, help: undefined, find: undefined, leaving: true }; // said in the bottom line, which is always in sight
      return draw();
    };
    const hear = (char, key, k, quick) => {
      // A pasted text is words. Where nobody writes it does nothing, and it never answers "are you sure".
      if (k !== 'ctrl-c' && !state.help && quick && !state.form && !state.find && !inBox() && !(state.view === 'chat' && !state.side) && char) return;
      if (state.help) { if (['ctrl-c', 'q'].includes(k)) return quit(k); state = { ...state, help: undefined }; return draw(); }
      if (state.form && k !== 'ctrl-c') {
        const was = state.form;
        const { args, ...form } = fill(state.form, key?.ctrl || key?.meta ? '' : clean(char ?? '') || (char === ' ' ? ' ' : ''), k === 'meta-return' ? undefined : k, { quick }) ?? {};
        if (args && heldNow) return draw(); // a held key sends nothing
        state = { ...state, paged: false, from: 0, form: args || !form.kind ? undefined : form };
        if (args && form.kind === 'chat') {
          const [name, model, words, at] = args;
          if (!at) { state = { ...state, form: { ...was, missing: 'folder', on: was.fields.findIndex((x) => x.id === 'folder') } }; return wrong('Name a folder first'); }
          const cwd = folderFrom(at, folderHere ?? home());
          if (!fs.statSync(cwd, { throwIfNoEntry: false })?.isDirectory()) { state = { ...state, form: was }; return wrong(`There is no folder ${clean(cwd)}`); }
          try { startChat({ name, model, words: words?.trim(), cwd, more: was.ours && words.trim() === was.typed?.words && cwd === was.folder ? { allow: OURS(version()) } : {} }); } catch (e) { state = { ...state, form: was }; wrong(clean(e.message)); }
          return draw();
        }
        if (args && form.kind === 'factory') {
          try {
            const real = projectFolder(folderFrom(args[0], folderHere ?? home()));
            take(add(real));
            state = settle({ ...state, view: undefined, at: state.factories.findIndex((f) => f.folder === real) + 1, tab: TABS.indexOf('Setup'), line: 0, open: null, on: undefined, side: false });
            began = 0; read();
          } catch (e) { state = { ...state, form: was }; return wrong(clean(e.message)); }
          return draw();
        }
        if (args && form.kind === 'account') {
          try { signIn(newAccount(...args, { later: true }), true); } catch (e) { state = { ...state, form: was }; wrong(clean(e.message)); }
          return draw();
        }
        if (args && ['set', 'preset'].includes(form.kind)) {
          try {
            if (form.kind === 'preset') keepPreset(args[0], { was: args[1], taken: (state.accounts ?? accounts()).map((a) => a.name) }); else {
              const [key0, typed0] = args;
              const at = key0 === 'folder' && typed0 ? folderFrom(typed0, folderHere ?? home()) : null;
              if (at && !fs.statSync(at, { throwIfNoEntry: false })?.isDirectory()) throw new Error(`There is no folder ${clean(at)}`);
              if (at && tooWide(at)) throw new Error('This is your whole home folder or disk. Name the folder of one project');
              if (key0 === 'model' && typed0?.startsWith('-')) throw new Error('A model has a name, not an option');
              if (key0 === 'account' && typed0 !== state.set.account) set('model', null); // the model belonged to the one before
              set(key0, at ?? typed0);
            }
            state = settle({ ...state, ...kept() });
          } catch (e) { state = { ...state, form: was }; wrong(clean(e.message)); }
          return draw();
        }
        if (args) {
          const at = state.factories[state.at - 1];
          // A yes is for the files the person saw. When they changed meanwhile it says so, and the next Enter is for the files as they are.
          if (was.stamp && form.task && state.open?.id === `task:${form.task}`) {
            readWork(load(form.task));
            const { stamp } = state.changed;
            if (stamp !== was.stamp) { state = { ...state, form: { ...was, stamp } }; return wrong('Files changed since you opened this, so nothing was sent. Esc goes back to look, Enter sends it as it is now'); }
          }
          if (form.kind === 'role') { try { choose(at.folder, ...args); } catch (e) { return wrong(clean(e.message)); } state = settle({ ...state, status: { ...state.status, [at.folder]: { ...state.status[at.folder], ai: chosenFor(at.folder) } } }); return draw(); }
          state = { ...state, note: undefined, ...(form.kind === 'new' ? { open: null, tab: TABS.indexOf('Work'), expect: { folder: at.folder, known: list().map((t) => t.id) } } : { sent: { id: `task:${form.task}`, steps: load(form.task).steps.length, says: 'It goes on …' } }) };
          if (!begin(args, at)) state = { ...state, form: was };
        }
        return draw();
      }
      if (k === 'ctrl-k') { state = { ...state, sure: undefined, find: state.find ? undefined : { words: '', at: 0 } }; if (state.find) state = { ...state, find: { ...state.find, on: finds(state)[0]?.id } }; return draw(); }
      if (state.find && k !== 'ctrl-c') {
        const lookFor = (words) => { state = { ...state, find: { words, at: 0 } }; state = { ...state, find: { ...state.find, on: finds(state)[0]?.id } }; };
        const was0 = state;
        const f = state.find; const list = finds(state); const now = spot(f, list); const it = list[now];
        if (k === 'escape') state = { ...state, find: undefined };
        else if (k === 'up' || k === 'down') state = { ...state, find: { ...f, ...((to) => ({ at: to, on: list[to]?.id }))(Math.max(0, Math.min(list.length - 1, now + (k === 'up' ? -1 : 1)))) } };
        else if ((k === 'return' || k === 'enter') && !quick) {
          if (!it) return undefined;
          state = { ...state, find: undefined, open: null, side: false, paged: false, from: 0, sure: undefined, note: undefined };
          if (it.to?.view === 'chat' && was0.view === 'chat' && it.to.chat === was0.chat) return draw();
          if (it.act?.help) { state = { ...state, help: 'page' }; return draw(); }
          if (it.act?.update) { if (unsent()) return wrong('What you wrote is not sent yet. Send it or delete it first, then update'); state = { ...state, quit: 'update' }; return leave(); }
          if (it.act?.use || it.act?.go) { const { go: to = { view: 'home' } } = it.act; state = settle({ ...state, line: 0, at: 0, on: undefined, writing: true, meet: undefined, ...FRESH, chat: undefined, ...to, wish: { ...state.wish, ...to.wish } }); if (it.act.use) try { use(it.act.use); } catch (e) { return wrong(clean(e.message)); } if (to.view === 'accounts') readAccounts(); return draw(); }
          if (it.act) { try { state = { ...state, form: formFor(it.act.form, state.factories[state.at - 1]) }; } catch (e) { return wrong(clean(e.message)); } } else state = settle({ ...state, line: 0, ...it.to, tab: Math.max(0, TABS.indexOf(it.to.tab)) }, !!it.to.on);
          if (it.to?.view === 'accounts') readAccounts();
        } else if (k === 'backspace') lookFor([...f.words].slice(0, -1).join(''));
        else if (char && !key?.ctrl && !key?.meta) lookFor(`${f.words}${clean(char)}`.slice(0, 80));
        return draw();
      }
      if (inBox() && k !== 'ctrl-c') { if (opens()) began = 0; try { return boxed0(char, key, k, quick); } catch (e) { return wrong(clean(e.message)); } }
      if (state.view === 'chat' && !state.side && k !== 'ctrl-c') { try { return typed(char, key, k, quick); } catch (e) { return wrong(clean(e.message)); } }
      if (!['q', 'escape', 'ctrl-c'].includes(k)) {
        // Any key goes past the opening.
        if (opens()) { began = 0; return draw(); }
      }
      if (heldNow && k === 'return' && state.open?.approve) return draw();
      const view = state;
      const { width, height } = dims();
      const high = inside(height);
      const all = page({ ...look(), now: Date.now() }, width, height);
      const { again: fresh, hide: gone, remove: away, start, to, act, stop: halt, add: more, ...next } = press({ ...state, canAdd: look().canAdd }, k ?? key?.sequence, { high, long: all.length, top: topOf(state, all, high), wide: hasSide(width) && !state.meet, ready: readToEnd(state, all, { width, height }), lines: choices(state) });
      state = settle({ ...next, on: to ?? (next.view === state.view && next.at === state.at && next.tab === state.tab && next.line === state.line ? state.on : undefined), note: next.open === state.open ? next.note : undefined, turned: calm ? undefined : next.at !== state.at || next.tab !== state.tab ? state.tick : state.turned }, true);
      if (start) return startSoon(start, k === 'return');
      const at = state.factories[state.at - 1];
      if (halt) stopTask(halt);
      if (act?.form) try { state = { ...state, form: { ...formFor(act.form, at), ...(state.open?.approve && state.changed ? { stamp: state.changed.stamp } : {}) }, from: 0, paged: false }; } catch (e) { return wrong(clean(e.message)); }
      if (act?.setup) setUp(at);
      if (act?.diff) state = { ...state, from: 0, paged: true, diff: state.diff ? undefined : true };
      if (act?.takeOff) { const a = state.accounts.find((x) => x.name === act.takeOff); takeOff(a).then(safe(() => { if (!left) { asking = false; state = settle({ ...state, open: null, line: 0, from: 0 }); readAccounts(); draw(); } }), safe((e) => { if (!left) wrong(clean(e.message)); })); }
      if (act?.signIn || act?.another) {
        try { return act.signIn ? signIn(state.accounts.find((x) => x.name === act.signIn)) : signIn(newAccount(act.another, readyName(act.another, brandName(act.another)), { later: true }), true); } catch (e) { return wrong(clean(e.message)); }
      }
      if (act?.note) return wrong(act.note);
      if (act?.toggle) { set(act.toggle, state.set[act.toggle] === false); state = { ...state, ...kept() }; }
      if (act?.drop) { dropPreset(act.drop); state = settle({ ...state, ...kept(), on: undefined }); }
      if (state.view === 'usage' && view.view !== 'usage') readOwn();
      if (['accounts', 'usage'].includes(state.view) && view.view !== state.view) readAccounts();
      if (act?.run) { state = { ...state, note: undefined, sent: { id: state.open.id, steps: state.open.steps.length, says: 'It goes on …' } }; begin(act.run, at); }
      if (more) { try { take(add()); state = settle({ ...state, canAdd: undefined, at: state.factories.findIndex((f) => f.folder === folderHere) + 1, tab: TABS.indexOf('Setup'), line: 0, on: undefined }); read(); } catch (e) { wrong(clean(e.message)); } }
      if (state.quit) return quit(k);
      if (gone) { take(hide(gone)); state = settle({ ...state, at: 0, line: 0, on: undefined }); }
      if (away) drop(away);
      if (fresh) { read(); readAccounts(); }
      return draw();
    };
    const keys = safe(heard);
    // Another width breaks the words elsewhere, so an open line is read from its start again.
    const resized = safe(() => { state = settle({ ...state, high: inside(stdout.rows), beside: hasSide(stdout.columns) }); if (state.open) state = { ...state, from: 0 }; again(); });
    stdout.write('\x1b[?1049h\x1b[?2004h\x1b[?25l\x1b[2J');
    readline.emitKeypressEvents(stdin, { escapeCodeTimeout: 40 });
    stdin.setRawMode(true); stdin.resume();
    stdin.on('keypress', keys); stdout.on('resize', resized);
    for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, stop);
    safe(() => { readChats(true); draw(); read(); readAccounts(); })();
  });
}
