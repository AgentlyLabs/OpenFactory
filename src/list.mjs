// The list of tasks that places take work from. What was decided about a task is one new file after another in ~/.openfactory/order/: added, put first,
// taken back, begun, done, or a card that somebody else has. Whoever writes the next number decided by everything before it, so of several at once only one can. The steps are with the task.
import fs from 'node:fs';
import path from 'node:path';
import { boardOn, PAUSES, takeCard, tellCard, unheard } from './board.mjs';
import { factoryOf, flowOf, whereTo } from './flow.mjs';
import { clean } from './keys.mjs';
import { begin, bornOf, breaks, claim, folderFor, home, keepNew, list, lives, load, MOST_BREAKS, newTask, own, self, shortOf, undo } from './run.mjs';
import { LOST, plain, standsAt } from './tasks.mjs';

const json = (file) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } };
const known = new Map();
let top = 0;
let from = ''; // the home these were read in: another one has a list of its own
/** Every decision so far, in order. One that can't be read is passed over, and looked at again the next time. */
function order() {
  const at = path.join(home(), 'order');
  if (at !== from) { known.clear(); [top, from] = [0, at]; }
  if (!top && fs.existsSync(at)) top = Math.max(0, ...fs.readdirSync(at).filter((f) => /^\d+\.json$/.test(f)).map((f) => parseInt(f, 10)));
  while (fs.existsSync(path.join(at, `${top + 1}.json`))) top += 1;
  for (let n = 1; n <= top; n += 1) if (!known.has(n)) { const e = json(path.join(at, `${n}.json`)); if (typeof e?.id === 'string' && typeof e.does === 'string') known.set(n, { ...e, n }); }
  return [...known.values()].sort((a, b) => a.n - b.n);
}
/** Writes down what `choose` says to, given every decision so far, or nothing. */
function decide(choose) {
  for (;;) {
    const all = order();
    const next = top + 1;
    const e = choose(all);
    if (!e) return null;
    try { claim(path.join(own('order'), `${next}.json`), JSON.stringify({ ...e, at: new Date().toISOString() })); return e; } catch (x) { if (x.code !== 'EEXIST') throw x; }
  }
}

const AGAIN = 1_800_000; // a card that somebody else had is not asked for again so soon
const TRIES = 3; // how often a worker may break off at a task while others go well with it

// A task keeps its room among those in work until somebody other than a place did something, or its worker broke off. Then it asks for room again.
const hasRoom = (run, entries) => { const o = entries.findLast((e) => e.does === 'open'); return !!o && !run.steps.some((s) => s.n > (o.steps ?? 0) && (!s.place || (s.fault && !s.passes))); };
// A task is over as long as nothing came after the last step that was there when this was written down.
const isOver = ({ id, entries }) => { const e = entries.at(-1); return e.does === 'done' && !fs.existsSync(path.join(home(), 'runs', id, `${e.steps + 1}.start`)); };
function read(t) {
  const { id, entries } = t;
  const last = entries.at(-1);
  const run = load(id);
  const about = { task: run.task, workflow: run.flow.id, ...(run.card ? { card: run.card, ...unheard(run, entries) } : {}) };
  const first = () => { const { at, stop } = whereTo({ ...run, steps: [] }); return stop ? {} : { step: plain(at.title), role: at.by[0] }; };
  if (last.does === 'back') return { ...about, state: 'taken back', since: last.at };
  if (run.base) {
    const its = { ...about, branch: run.branch, folder: run.work };
    if (isOver(t)) return { ...its, state: 'done', since: last.at };
    if (!fs.existsSync(path.join(run.work, '.git'))) return { ...its, state: 'needs you', damaged: true, why: `Its folder ${run.work} is gone, and with it what was not committed`, repair: `git -C "${run.project}" worktree add -f "${run.work}" ${run.branch}`, since: last.at };
    return { ...its, ...standsAt(run), passes: !!run.steps.at(-1)?.passes, room: hasRoom(run, entries), last: run.last };
  }
  if (last.does === 'stuck') return { ...about, state: 'needs you', why: last.why, go: `task --first ${shortOf(id)}`, since: last.at };
  const tries = entries.slice(entries.findLastIndex((e) => !['open', 'failed'].includes(e.does)) + 1);
  const failed = tries.filter((e) => e.does === 'failed').length;
  if (last.does === 'failed' && failed >= MOST_BREAKS) return { ...about, state: 'needs you', why: `${last.why}. That happened ${failed} times in a row`, go: `task --first ${shortOf(id)}`, since: last.at };
  if (last.does === 'failed') return { ...about, state: 'ready', ...first(), begins: true, tries: failed, why: last.why, since: last.at, ...(last.until ? { until: last.until } : {}) };
  if (last.does !== 'open') return { ...about, state: 'waiting', ...first(), begins: true, since: last.at };
  if (lives(last.pid, bornOf(last))) return { ...about, state: 'working', ...first(), place: last.place, since: last.at };
  if (tries.length - 2 * failed >= LOST) return { ...about, state: 'needs you', why: `It was cut off ${LOST} times before its first step`, go: `task --first ${shortOf(id)}`, since: last.at };
  return { ...about, state: 'ready', ...first(), begins: true, room: true, since: last.at };
}
// Whatever is wrong with one task is said at that task, and holds up no other.
function statusOf(t) {
  const known = { id: t.id, short: shortOf(t.id), project: t.project };
  try { const is = read(t); return { ...known, ...(is.state === 'needs you' && !is.kind ? { kind: 'stuck', asked: is.why } : {}), ...is }; } catch (e) {
    const last = t.entries.at(-1);
    if (last.does === 'back') return { ...known, task: t.words, state: 'taken back', since: last.at };
    const at = path.join(home(), 'runs', t.id);
    const why = fs.existsSync(at) ? clean(e.message) : `Its folder ${at} is gone`;
    return { ...known, task: t.words, state: 'needs you', kind: 'stuck', damaged: true, why, asked: why, go: `task --back ${known.short}`, since: last.at };
  }
}
// Those in work first, in the order they were begun, then those that wait: what was put first, the newest such word before the others.
function tasksOf(all, look, keep = () => true) {
  const by = new Map();
  for (const e of all) { const t = by.get(e.id) ?? { id: e.id, project: e.project, words: e.words ?? e.id, entries: [], first: 0, open: 0 }; t.entries.push(e); if (e.does === 'first') t.first = e.n; if (e.does === 'open') t.open ||= e.n; by.set(e.id, t); }
  const tasks = [...by.values()].filter((t) => t.entries.at(-1).does !== 'refused' && keep(t)).map((t) => ({ ...t, ...look(t) }));
  return [...tasks.filter((t) => t.state !== 'waiting').sort((a, b) => a.open - b.open), ...tasks.filter((t) => t.state === 'waiting').sort((a, b) => b.first - a.first)];
}
const shown = ({ entries, words, first, open, begins, room, passes, last, until, ...t }) => ({ ...t, state: t.state === 'ready' ? 'next' : t.state });
/** Every task that was put on the list, in the order the places go by. */
export const tasks = () => tasksOf(order(), statusOf).map(shown);
export const taskOnList = (id) => tasksOf(order().filter((e) => e.id === id), statusOf).map(shown)[0];

/** Those that wait for the person and have no step to show: never begun, or their folder is gone. */
export const oddOnes = () => tasksOf(order(), statusOf, ({ id }) => { const at = path.join(home(), 'runs', id); return !fs.existsSync(path.join(at, 'begun.json')) || !fs.existsSync(path.join(at, json(path.join(at, 'begun.json'))?.work ?? 'work', '.git')); }).filter((t) => t.state === 'needs you').map(shown);
// One that `run` began and that is not on the list, in the same words as those of the list.
export const alone = (run) => { const is = standsAt(run); return { id: run.id, short: shortOf(run.id), project: run.project, alone: true, task: run.task, workflow: run.flow?.id, branch: run.branch, folder: run.work, ...is, state: is.state === 'ready' ? 'next' : is.state }; };
/** The tasks of a project that came from its board. */
export const ofBoard = (project) => tasks().filter((t) => t.project === project && t.card);
/** Everything that waits for the person, the longest wait first. */
export function needs() {
  const all = tasks();
  const known = new Set(all.map((t) => t.id));
  const more = list().filter((r) => !known.has(r.id)).flatMap((r) => { try { return [alone(r)]; } catch { return []; } }); // a page of an older kind
  return [...all, ...more].filter((t) => t.state === 'needs you').sort((a, b) => Date.parse(a.since) - Date.parse(b.since));
}

/** The long name of a task, from its short or its long one. What is neither comes back as it is, for whoever asked to refuse. */
export function taskId(word) {
  const at = path.join(home(), 'runs');
  const all = [...new Set([...(fs.existsSync(at) ? fs.readdirSync(at) : []).filter((f) => fs.existsSync(path.join(at, f, 'task.json'))), ...order().map((e) => e.id)])];
  if (all.includes(word)) return word;
  const some = all.filter((id) => shortOf(id) === word.toLowerCase());
  if (some.length > 1) throw new Error(`${word} fits ${some.length === 2 ? 'two' : some.length} tasks: ${some.join(' and ')}. Nothing was changed. Use the long one`);
  return some[0] ?? word;
}
/** Puts a task that `run` began on the list too, so a place goes on with it. */
export function enlist({ at, id, project, task }) {
  decide((all) => (all.some((e) => e.id === id) ? null : { does: 'add', id, project, words: task.slice(0, 200) }));
  try { claim(path.join(at, 'listed.json'), '{"listed":true}'); } catch (e) { if (e.code !== 'EEXIST') throw e; }
}

/** Puts a task on the list. It is only written down: a place begins it. */
export function addTask(dir, words, flow) {
  const id = newTask(dir, words, { flow, listed: true });
  const { project } = load(id);
  decide(() => ({ does: 'add', id, project, words: words.slice(0, 200) }));
  return id;
}
/** Takes a task off the list, or puts it before the others. Both only before it is begun, but one that can't be read or lost its folder can always go. */
export function move(id, does) {
  decide((all) => {
    const t = tasksOf(all.filter((e) => e.id === id), statusOf)[0];
    if (!t) throw new Error(`No task ${id} on the list. "openfactory tasks" shows it`);
    const may = does === 'back' ? t.damaged || (!t.branch && t.state !== 'working' && t.state !== 'done') : t.state === 'taken back' || (!t.damaged && !t.branch && t.state !== 'working');
    if (!may) throw new Error(t.damaged ? `${id} can't be worked on: ${t.why}` : `${id} was begun already. "openfactory run --on ${id}" goes on with it`);
    return does === 'back' && t.state === 'taken back' ? null : { does, id, project: t.project };
  });
}

/** The workflow a new task follows: the one named, or the only one there is. */
export function flowFor(root, name) {
  const all = [...factoryOf(root).workTypes.keys()];
  if (!name && all.length !== 1) throw new Error(`Say how it is done, with --workflow <name>. There are: ${all.join(', ') || 'none'}`);
  return flowOf(root, name ?? all[0]);
}

/** Finds work for one place. What it saw of a task stays true until a file is added there, or for five seconds where something outside can change it. */
export function taker({ name, project, role }) {
  const [seen, quiet] = [new Map(), new Map()];
  const files = (id) => { try { return fs.readdirSync(path.join(home(), 'runs', id)).length; } catch { return 0; } };
  const look = (t) => {
    const last = t.entries.at(-1);
    // Before it is begun nothing in its folder changes, so that is not asked.
    const key = `${last.n} ${['add', 'first', 'back'].includes(last.does) ? '' : files(t.id)}`;
    const had = seen.get(t.id);
    if (had?.key === key && (!(had.is.state === 'working' || had.is.damaged) || performance.now() - had.at < 5000)) return had.is;
    const is = statusOf(t);
    seen.set(t.id, { key, is, at: performance.now() });
    return is;
  };
  const here = (t) => t.project === project && t.entries.at(-1).does !== 'back' && !isOver(t); // what is over is not read again
  const inWork = (t) => t.state === 'working' || (t.state === 'ready' && t.room);
  // What is passed on to another account goes first, then what has room. The rest needs room, and what a worker broke off at comes after what it did not.
  function choose(all, limit, only) {
    const now = tasksOf(all, look, here);
    const mine = now.filter((t) => ['ready', 'waiting'].includes(t.state) && !(Date.parse(t.until) > Date.now()) && (t.role === role || !t.role) && (!only || t.id === only));
    const room = now.filter(inWork).length < limit;
    return mine.find((t) => t.passes) ?? mine.find((t) => t.room) ?? (room ? mine.sort((a, b) => (a.tries ?? 0) - (b.tries ?? 0))[0] : undefined);
  }
  // One task for a card, for good: it is not taken again after its end, or once the person took it off the list.
  const isFree = (all, card) => { const its = new Map(all.filter((e) => e.project === project && e.card === card).map((e) => [e.id, all.findLast((x) => x.id === e.id)])); return [...its.values()].every((e) => e.does === 'refused' && Math.abs(Date.now() - Date.parse(e.at)) > AGAIN); };
  const fits = (all, limit) => tasksOf(all, look, here).filter((t) => inWork(t) || (t.card && t.begins)).length < limit;
  const fresh = (id) => { seen.delete(id); return tasksOf(order().filter((e) => e.id === id), look)[0]; };
  return {
    /** What there is to do, if anything. */
    next(limit) {
      const all = order();
      for (const t of tasksOf(all, look, here)) if (t.state === 'done') decide((now) => (now.findLast((e) => e.id === t.id && e.does === 'done')?.steps === t.last ? null : { does: 'done', id: t.id, project, steps: t.last }));
      return choose(all, limit);
    },
    /** Whether one more card may be begun. */
    hasRoom: (limit) => fits(order(), limit),
    isFree: (card) => isFree(order(), card),
    count: () => order().length,
    /** Puts a card on the list, when it is on it nowhere and there is room for one more. */
    add({ id: card, title, text, link }, flow, limit) {
      const may = (all) => isFree(all, card) && fits(all, limit);
      if (!may(order())) return false;
      const id = newTask(project, text ? `${title}\n\n${text}` : title, { flow, listed: true, card: { id: card, title, ...(link ? { link } : {}) } });
      if (decide((all) => (may(all) ? { does: 'add', id, project, words: title, card } : null))) return true;
      undo(id);
      return false;
    },
    /** Tells the cards of this project what they have not heard yet, and takes away what a card that somebody else has left here. */
    async tell() {
      const all = new Map(order().filter((e) => e.project === project && e.card && e.does === 'add').map((e) => [e.id, []]));
      for (const e of order()) all.get(e.id)?.push(e);
      for (const [id, its] of all) {
        const there = fs.existsSync(path.join(home(), 'runs', id));
        if (its.at(-1).does === 'refused') { if (there) try { undo(id); } catch { /* tried again */ } continue; }
        // Read again only when a file was added, or while a step runs that may be cut off.
        const key = `${its.at(-1).n} ${files(id)}`;
        if (!there || quiet.get(id) === key) continue;
        try {
          const run = load(id);
          if (await tellCard(run, its)) { while (await tellCard(load(id), its)); } else if (!run.steps.at(-1)?.running && !unheard(run, its).owed) quiet.set(id, key);
        } catch { /* one that can't be read is said at that task, and holds up no other */ }
      }
    },
    /** The task to do a step of, with its folder made and its card taken, or `only` this one. Null when there is none any more. */
    async take(limit, only) {
      let t;
      decide((all) => { t = choose(all, limit, only); return !t || t.room && !t.begins ? null : { does: 'open', id: t.id, project, place: name, steps: t.begins ? 0 : load(t.id).last, ...self() }; });
      if (!t) return null;
      if (t.begins) try {
        const { card } = load(t.id);
        // What could not be taken away now goes later.
        const drop = () => { decide(() => ({ does: 'refused', id: t.id, project, card: card.id })); try { undo(t.id); } catch { /* the next look at the cards does it */ } return null; };
        // Turned off, or changed: a card nobody asked for yet just goes. For one that may be ours already the person looks.
        if (card && !boardOn(project) && !t.entries.some((e) => e.does === 'open')) return drop();
        const made = folderFor(t.id);
        // What is meant stands in the list by now. So whoever comes after us asks once more, from the same folder.
        const is = card ? await takeCard(load(t.id), path.join(home(), 'runs', t.id, made.work)) : { ours: true };
        if (is.theirs) return drop();
        if (is.why) { const n = t.entries.filter((e) => e.does === 'failed').length; decide(() => ({ does: 'failed', id: t.id, project, why: is.why, until: new Date(Date.now() + PAUSES[Math.min(n, PAUSES.length - 1)] * 60_000).toISOString() })); return null; }
        begin(t.id, made);
      } catch (e) {
        const owed = () => decide(() => ({ does: 'failed', id: t.id, project, why: `Its folder could not be made: ${clean(e.message)}` }));
        try { owed(); } catch { e.owed = owed; }
        throw Object.assign(e, { id: t.id });
      }
      const is = fresh(t.id);
      if (is?.state !== 'ready' || is.role !== role) return null;
      const run = load(t.id);
      const { at } = whereTo(run);
      return at?.by[0] === role ? { run, at } : null;
    },
    /** Nobody can take over what broke off at a limit, so it waits like after any other break. */
    leave(id) { const s = load(id).steps.at(-1); if (s?.passes) try { claim(path.join(home(), 'runs', id, `${s.n}.waits`), ''); } catch (e) { if (e.code !== 'EEXIST') throw e; } },
    /** After a worker broke off at a task: whether that is the task's own fault after all. It is when that happened a few times, and another task went well
     *  with the same worker meanwhile. Then the task waits for the person. */
    blame(id, worker) {
      const t = fresh(id);
      if (t?.state !== 'ready' || (t.tries ?? 0) < TRIES) return;
      const run = load(id);
      const since = t.begins ? t.entries.find((e) => e.does === 'failed').at : breaks(run.steps)[0].began;
      if (!list().some((r) => r.id !== id && r.steps.some((s) => s.worker === worker && s.ok && s.role !== 'person' && s.began > since))) return;
      if (t.begins) decide(() => ({ does: 'stuck', id, project, why: t.why })); else keepNew(run.at, `${run.steps.at(-1).n}.held`, '');
    },
    /** Whether something is wrong with the task itself. */
    damaged: (id) => !!fresh(id)?.damaged,
  };
}
