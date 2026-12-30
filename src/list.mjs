// The list of tasks that places take work from. What was decided about a task is one new file after another in ~/.openfactory/order/: added, put first,
// taken back, begun, done. Whoever writes the next number decided by everything before it, so of several at once only one can. The steps are with the task.
import fs from 'node:fs';
import path from 'node:path';
import { factoryOf, flowOf, whereTo } from './flow.mjs';
import { clean } from './keys.mjs';
import { begin, bornOf, breaks, claim, home, keepNew, list, lives, load, MOST_BREAKS, newTask, own, self, standing } from './run.mjs';
import { plain } from './tasks.mjs';

const json = (file) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } };
const known = new Map();
let top = 0;
/** Every decision so far, in order. One that can't be read is passed over, and looked at again the next time. */
function order() {
  const at = path.join(home(), 'order');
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

const LOST = 2; // how often the same step may be cut off before a person has to look
const TRIES = 3; // how often a worker may break off at a task while others go well with it

/** What a task that was begun needs next. */
function standsAt(run) {
  const title = (id) => plain(run.flow.steps.find((s) => s.id === id)?.title ?? id);
  const now = run.steps.at(-1);
  if (now?.running) return { state: 'working', step: title(now.step), role: now.role, worker: now.worker, place: now.place, since: now.began };
  const last = standing(run.steps).at(-1);
  const since = last ? new Date(Date.parse(last.began) + (last.seconds ?? 0) * 1000).toISOString() : null;
  const you = (why, go) => ({ state: 'needs you', step: last && title(last.step), role: last?.role, why: clean(why), go: `run --on ${run.id} ${go}`, since });
  const bad = breaks(run.steps);
  if (last && !last.ok) {
    const again = `--next ${last.step}`;
    const lost = run.steps.slice(run.steps.findLastIndex((s) => !s.told && !(s.lost && s.step === last.step)) + 1).filter((s) => s.lost).length;
    if (lost >= LOST) return you(`"${title(last.step)}" was cut off ${lost} times`, again);
    // Stopped by hand on the screen, or in the terminal of whoever did the step without a place.
    const held = fs.existsSync(path.join(run.at, `${last.n}.held`)) || (last.told && !last.place);
    if (last.fault && bad.length >= MOST_BREAKS) return you(`"${title(last.step)}" broke off ${bad.length} times in a row: ${last.why}`, again);
    if (held && last.fault) return you(`"${title(last.step)}" broke off ${bad.length} times, while other tasks went well: ${last.why}`, again);
    if (held || !(last.lost || last.told || (last.fault && last.place))) return you(`"${title(last.step)}" ${last.why}`, again);
  }
  const to = whereTo(run);
  if (to.end) return { state: 'done', since };
  if (to.stop) return { ...you(to.stop.replace(/\. "--next[^]*$/, ''), last?.ask ? '--answer "..."' : `--next ${to.yes || to.stuck ? to.at.id : to.at.next[0].to}`), step: plain(to.at.title), role: to.at.by.join(', ') };
  return { state: 'ready', step: plain(to.at.title), role: to.at.by[0], since, tries: bad.length, why: bad.length ? clean(last.why) : '' };
}
// A task keeps its room among those in work until somebody other than a place did something, or its worker broke off. Then it asks for room again.
const hasRoom = (run, entries) => { const o = entries.findLast((e) => e.does === 'open'); return !!o && !run.steps.some((s) => s.n > (o.steps ?? 0) && (!s.place || s.fault)); };
// A task is over as long as nothing came after the last step that was there when this was written down.
const isOver = ({ id, entries }) => { const e = entries.at(-1); return e.does === 'done' && !fs.existsSync(path.join(home(), 'runs', id, `${e.steps + 1}.start`)); };
function read(t) {
  const { id, entries } = t;
  const last = entries.at(-1);
  const run = load(id);
  const about = { task: run.task, workflow: run.flow.id };
  const first = () => { const { at, stop } = whereTo({ ...run, steps: [] }); return stop ? {} : { step: plain(at.title), role: at.by[0] }; };
  if (last.does === 'back') return { ...about, state: 'taken back', since: last.at };
  if (run.base) {
    const its = { ...about, branch: run.branch, folder: run.work };
    if (isOver(t)) return { ...its, state: 'done', since: last.at };
    if (!fs.existsSync(path.join(run.work, '.git'))) return { ...its, state: 'needs you', damaged: true, why: `Its folder ${run.work} is gone, and with it what was not committed`, repair: `git -C "${run.project}" worktree add -f "${run.work}" ${run.branch}`, since: last.at };
    return { ...its, ...standsAt(run), room: hasRoom(run, entries), last: run.last };
  }
  if (last.does === 'stuck') return { ...about, state: 'needs you', why: last.why, go: `task --first ${id}`, since: last.at };
  const tries = entries.slice(entries.findLastIndex((e) => !['open', 'failed'].includes(e.does)) + 1);
  const failed = tries.filter((e) => e.does === 'failed').length;
  if (last.does === 'failed' && failed >= MOST_BREAKS) return { ...about, state: 'needs you', why: `${last.why}. That happened ${failed} times in a row`, go: `task --first ${id}`, since: last.at };
  if (last.does === 'failed') return { ...about, state: 'ready', ...first(), begins: true, tries: failed, why: last.why, since: last.at };
  if (last.does !== 'open') return { ...about, state: 'waiting', ...first(), begins: true, since: last.at };
  if (lives(last.pid, bornOf(last))) return { ...about, state: 'working', ...first(), place: last.place, since: last.at };
  if (tries.length - 2 * failed >= LOST) return { ...about, state: 'needs you', why: `It was cut off ${LOST} times before its first step`, go: `task --first ${id}`, since: last.at };
  return { ...about, state: 'ready', ...first(), begins: true, room: true, since: last.at };
}
// Whatever is wrong with one task is said at that task, and holds up no other.
function statusOf(t) {
  const known = { id: t.id, project: t.project };
  try { return { ...known, ...read(t) }; } catch (e) {
    const last = t.entries.at(-1);
    if (last.does === 'back') return { ...known, task: t.words, state: 'taken back', since: last.at };
    const gone = !fs.existsSync(path.join(home(), 'runs', t.id));
    return { ...known, task: t.words, state: 'needs you', damaged: true, why: gone ? `Its folder ${path.join(home(), 'runs', t.id)} is gone` : clean(e.message), go: `task --back ${t.id}`, since: last.at };
  }
}
// Those in work first, in the order they were begun, then those that wait: what was put first, the newest such word before the others.
function tasksOf(all, look, keep = () => true) {
  const by = new Map();
  for (const e of all) { const t = by.get(e.id) ?? { id: e.id, project: e.project, words: e.words ?? e.id, entries: [], first: 0, open: 0 }; t.entries.push(e); if (e.does === 'first') t.first = e.n; if (e.does === 'open') t.open ||= e.n; by.set(e.id, t); }
  const tasks = [...by.values()].filter(keep).map((t) => ({ ...t, ...look(t) }));
  return [...tasks.filter((t) => t.state !== 'waiting').sort((a, b) => a.open - b.open), ...tasks.filter((t) => t.state === 'waiting').sort((a, b) => b.first - a.first)];
}
const shown = ({ entries, words, first, open, begins, room, last, ...t }) => ({ ...t, state: t.state === 'ready' ? 'next' : t.state });
/** Every task that was put on the list, in the order the places go by. */
export const tasks = () => tasksOf(order(), statusOf).map(shown);
export const taskOnList = (id) => tasksOf(order().filter((e) => e.id === id), statusOf).map(shown)[0];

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
  const seen = new Map();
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
  // What has room goes on. The rest needs room, and what a worker broke off at comes after what it did not.
  function choose(all, limit) {
    const now = tasksOf(all, look, here);
    const mine = now.filter((t) => ['ready', 'waiting'].includes(t.state) && (t.role === role || !t.role));
    const room = now.filter((t) => t.state === 'working' || (t.state === 'ready' && t.room)).length < limit;
    return mine.find((t) => t.room) ?? (room ? mine.sort((a, b) => (a.tries ?? 0) - (b.tries ?? 0))[0] : undefined);
  }
  const fresh = (id) => { seen.delete(id); return tasksOf(order().filter((e) => e.id === id), look)[0]; };
  return {
    /** What there is to do, if anything. */
    next(limit) {
      const all = order();
      for (const t of tasksOf(all, look, here)) if (t.state === 'done') decide((now) => (now.findLast((e) => e.id === t.id && e.does === 'done')?.steps === t.last ? null : { does: 'done', id: t.id, project, steps: t.last }));
      return choose(all, limit);
    },
    /** The task to do a step of, with its folder made. Null when there is none any more. */
    take(limit) {
      let t;
      decide((all) => { t = choose(all, limit); return !t || t.room && !t.begins ? null : { does: 'open', id: t.id, project, place: name, steps: t.begins ? 0 : load(t.id).last, ...self() }; });
      if (!t) return null;
      if (t.begins) try { begin(t.id); } catch (e) {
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
