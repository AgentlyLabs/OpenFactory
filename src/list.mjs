// The list of tasks that places take work from. What was decided about a task is one new file after another in ~/.openfactory/order/: added, put first,
// taken back, begun. Whoever writes the next number decided by everything before it, so of several at once only one can. The steps are with the task.
import fs from 'node:fs';
import path from 'node:path';
import { factoryOf, flowOf, whereTo } from './flow.mjs';
import { clean } from './keys.mjs';
import { begin, bornOf, claim, home, lives, load, newTask, own, self, standing } from './run.mjs';
import { plain } from './tasks.mjs';

const json = (file) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } };
const known = [];
function order() {
  const at = path.join(home(), 'order');
  const n = fs.existsSync(at) ? fs.readdirSync(at).filter((f) => /^\d+\.json$/.test(f)).length : 0;
  while (known.length < n) { const e = json(path.join(at, `${known.length + 1}.json`)); if (!e) break; known.push(e); }
  return known;
}
/** Writes down what `choose` says to, given every decision so far, or nothing. */
function decide(choose) {
  for (let i = 0; i < 500; i += 1) {
    const all = order();
    const e = choose(all);
    if (!e) return null;
    try { claim(path.join(own('order'), `${all.length + 1}.json`), JSON.stringify({ ...e, at: new Date().toISOString() })); return e; } catch (x) { if (x.code !== 'EEXIST') throw x; }
  }
  throw new Error(`The list in ${path.join(home(), 'order')} can't be written`);
}

const LOST = 2; // how often the same step may be cut off before a person has to look
const NOW = ['ready', 'working']; // these count as open: work that waits for a person holds up nothing else
/** What a task that was begun needs next. */
function standsAt(run) {
  const title = (id) => plain(run.flow.steps.find((s) => s.id === id)?.title ?? id);
  const now = run.steps.at(-1);
  if (now?.running) return { state: 'working', step: title(now.step), role: now.role, worker: now.worker, place: now.place, since: now.began };
  const last = standing(run.steps).at(-1);
  const since = last ? new Date(Date.parse(last.began) + (last.seconds ?? 0) * 1000).toISOString() : null;
  const you = (why, go) => ({ state: 'needs you', step: last && title(last.step), role: last?.role, why: clean(why), go, since });
  if (last && !last.ok) {
    const tries = run.steps.slice(run.steps.findLastIndex((s) => !s.told && !(s.lost && s.step === last.step)) + 1).filter((s) => s.lost).length;
    if (tries >= LOST) return you(`"${title(last.step)}" was cut off ${tries} times`, `--next ${last.step}`);
    if (!last.lost && (!last.told || fs.existsSync(path.join(run.at, `${last.n}.held`)))) return you(`"${title(last.step)}" ${last.why}`, `--next ${last.step}`);
  }
  const to = whereTo(run);
  if (to.end) return { state: 'done', since };
  if (to.stop) return { ...you(to.stop.replace(/\. "--next[^]*$/, ''), last?.ask ? '--answer "..."' : `--next ${to.yes || to.stuck ? to.at.id : to.at.next[0].to}`), step: plain(to.at.title), role: to.at.by.join(', ') };
  return { state: 'ready', step: plain(to.at.title), role: to.at.by[0], since };
}
function statusOf({ id, entries }) {
  const last = entries.at(-1);
  const run = load(id);
  const about = { id, task: run.task, workflow: run.flow.id, project: run.project };
  const first = () => { const { at, stop } = whereTo({ ...run, steps: [] }); return stop ? {} : { step: plain(at.title), role: at.by[0] }; };
  if (last.does === 'back') return { ...about, state: 'taken back', since: last.at };
  if (last.does === 'stuck') return { ...about, state: 'needs you', why: last.why, since: last.at };
  if (last.does !== 'open') return { ...about, state: 'waiting', ...first(), since: last.at };
  if (run.base) return { ...about, branch: run.branch, folder: run.work, ...standsAt(run) };
  if (lives(last.pid, bornOf(last))) return { ...about, state: 'working', ...first(), place: last.place, since: last.at };
  if (entries.slice(entries.findLastIndex((e) => e.does !== 'open') + 1).length >= LOST) return { ...about, state: 'needs you', why: `It was cut off ${LOST} times before its first step`, since: last.at };
  return { ...about, state: 'ready', ...first(), unbegun: true, since: last.at };
}
// Those in work first, in the order they were begun, then those that wait: what was put first, the newest such word before the others.
function tasksOf(all, project, look = statusOf) {
  const by = new Map();
  all.forEach((e, n) => { if (!project || e.project === project) by.set(e.id, { id: e.id, entries: [...(by.get(e.id)?.entries ?? []), e], first: e.does === 'first' ? n : by.get(e.id)?.first ?? -1, open: e.does === 'open' ? by.get(e.id)?.open ?? n : by.get(e.id)?.open }); });
  const tasks = [...by.values()].map((t) => ({ ...t, ...look(t) }));
  return [...tasks.filter((t) => t.state !== 'waiting').sort((a, b) => (a.open ?? -1) - (b.open ?? -1)), ...tasks.filter((t) => t.state === 'waiting').sort((a, b) => b.first - a.first)];
}
/** Every task that was put on the list, in the order the places go by. */
export const tasks = () => tasksOf(order()).map(({ entries, first, open, unbegun, ...t }) => ({ ...t, state: t.state === 'ready' ? 'next' : t.state }));

/** Puts a task on the list. It is only written down: a place begins it. */
export function addTask(dir, words, flow) {
  const id = newTask(dir, words, { flow, listed: true });
  const { project } = load(id);
  decide(() => ({ does: 'add', id, project }));
  return id;
}
/** Takes a task off the list, or puts it before the others. Both only before it is begun, and one that was taken back can be put on it again. */
export function move(id, does) {
  decide((all) => {
    const t = tasksOf(all.filter((e) => e.id === id))[0];
    if (!t) throw new Error(`No task ${id} on the list. "openfactory tasks" shows it`);
    if (t.branch || !['waiting', 'taken back', 'needs you'].includes(t.state)) throw new Error(`${id} was begun already. "openfactory run --on ${id}" goes on with it`);
    return does === 'back' && t.state === 'taken back' ? null : { does, id, project: t.project };
  });
}

/** How many tasks of a project may be in work at once: "at-once" in its factory.json. */
export const limitOf = (project) => factoryOf(project).atOnce ?? 3;
/** The workflow a new task follows: the one named, or the only one there is. */
export function flowFor(root, name) {
  const all = [...factoryOf(root).workTypes.keys()];
  if (!name && all.length !== 1) throw new Error(`Say how it is done, with --workflow <name>. There are: ${all.join(', ') || 'none'}`);
  return flowOf(root, name ?? all[0]);
}

/** Takes work for one place. What it saw of a task stays true until a file is added there, or for five seconds where a process has to be asked. */
export function taker({ name, project, role }) {
  const seen = new Map();
  const look = (t) => {
    const key = `${t.entries.length} ${fs.readdirSync(path.join(home(), 'runs', t.id)).length}`;
    const had = seen.get(t.id);
    if (had?.key === key && (had.is.state !== 'working' || Date.now() - had.at < 5000)) return had.is;
    const is = statusOf(t);
    seen.set(t.id, { key, is, at: Date.now() });
    return is;
  };
  const mine = (t) => t.role === role || !t.role;
  const choose = (all, limit) => {
    const now = tasksOf(all, project, look);
    const ready = now.find((t) => t.state === 'ready' && mine(t));
    return ready ?? (now.filter((t) => NOW.includes(t.state)).length < limit ? now.find((t) => t.state === 'waiting' && mine(t)) : undefined);
  };
  return {
    /** Whether there is something to do. */
    some: (limit) => !!choose(order(), limit),
    /** The task to do a step of, with its folder made. Null when there is none any more, or when its folder could not be made. */
    take(limit) {
      let t;
      decide((all) => { t = choose(all, limit); return !t || (t.state === 'ready' && !t.unbegun) ? null : { does: 'open', id: t.id, project, place: name, ...self() }; });
      if (!t) return null;
      try { if (!load(t.id).base) begin(t.id); } catch (e) { decide(() => ({ does: 'stuck', id: t.id, project, why: `Its folder could not be made: ${clean(e.message)}` })); return null; }
      const run = load(t.id);
      const is = standsAt(run);
      return is.state === 'ready' && is.role === role ? { run, at: whereTo(run).at } : null;
    },
  };
}
