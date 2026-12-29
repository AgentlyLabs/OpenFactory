// Places: processes that keep running and have the steps of one role done, each step by a fresh agent. Started, looked at, stopped and started again by
// name. Everything is in files under ~/.openfactory/agents/ and with the tasks, so the command and a screen can both ask here.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { accounts, askAccount, usable } from './accounts.mjs';
import { ago } from './doing.mjs';
import { answerOf } from './events.mjs';
import { doStep, factoryOf } from './flow.mjs';
import { clean, cleanLines } from './keys.mjs';
import { limitOf, taker } from './list.mjs';
import { claim, home, installed, keepNew, list, lives, own, part, self, stepsIn, stopRun, under, wokeAt, written } from './run.mjs';
import { lastOf, pulseOf, quietFor } from './pulse.mjs';
import { plain } from './tasks.mjs';
import { settings } from './who.mjs';

const CLI = fileURLToPath(new URL('./cli.mjs', import.meta.url));
const RECENT = 200_000; // of a report: what "look" begins with
const MOST = 8_000_000;
const ASK = 300_000; // what an account said about its plan holds for this long
const wait = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
const json = (file) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } };

const read = (name) => { const at = path.join(home(), 'agents', name); const about = json(path.join(at, 'agent.json')); return about && { ...about, name, at, steps: stepsIn(at) }; };
const names = () => { const at = path.join(home(), 'agents'); return fs.existsSync(at) ? fs.readdirSync(at).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })) : []; };
const placeOf = (name) => { const p = names().includes(name) && read(name); if (!p) throw new Error(`No place called ${name}. "openfactory agents" lists them`); return p; };
const isStopped = (p) => fs.existsSync(path.join(p.at, `${p.steps.at(-1)?.n}.stop`));
/** One place by its name, all of a role, or all there are. */
export function meant(word) {
  const all = names().map(read).filter(Boolean);
  const some = all.some((p) => p.name === word) ? all.filter((p) => p.name === word) : all.filter((p) => word === 'all' || p.role === word);
  if (!some.length) throw new Error(word === 'all' ? 'No place was started yet' : `No place and no role called ${word} here. "openfactory agents" lists them`);
  return some;
}
/** The step a place has in work, or that an agent it left behind still works on. */
const workOf = (name, runs) => { const run = runs.find((r) => { const s = r.steps.at(-1); return s?.running && s.place === name; }); return run && { run, s: run.steps.at(-1) }; };

/** The role of the factory here a place can be started for. */
export function roleOf(dir, id) {
  const { roles } = factoryOf(dir);
  const can = [...roles.values()].filter((r) => r.edits || r.reviews);
  const role = roles.get(id);
  if (!role) throw new Error(`No role called ${id}. There are: ${can.map((r) => r.id).join(', ')}`);
  if (!can.includes(role)) throw new Error(`The steps of ${id} are for a person: that role neither edits nor reviews. A place can work as: ${can.map((r) => r.id).join(', ')}`);
  if (id === 'all' || id.length > 36) throw new Error(`A place can't be named after the role ${id}: give it another name, of at most 36 letters, and not "all"`);
  return { id, reads: !role.edits };
}

/** The process of a place. `openfactory start` starts it, and nobody else calls it. It ends only when it is told to, or when something breaks. */
export async function stay(name, workers) {
  const p = placeOf(name);
  const n = (p.steps.at(-1)?.n ?? 0) + 1;
  claim(path.join(p.at, `${n}.start`), JSON.stringify({ n, ...self() }));
  let [working, ending] = [false, false];
  // During a step its agent is ended first, and that is written down.
  for (const s of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(s, () => { ending = true; if (!working) process.exit(0); });
  let said = '';
  let k = 0;
  const tell = (why) => { if (why !== said) keepNew(p.at, `${n}-says-${String(k++).padStart(6, '0')}.json`, JSON.stringify({ why: said = why })); };
  let [limit, limitAt, askedAt] = [0, 0, 0];
  const work = taker(p);
  try {
    for (;; await wait(1500)) {
      if (!work.some(limit)) tell('');
      if (Date.now() - limitAt > 60_000) [limit, limitAt] = [limitOf(p.project), Date.now()];
      while (work.some(limit)) {
        const worker = workers(p.project).find((w) => w.name === p.worker);
        if (!worker) { tell(`The worker ${p.worker} is not here any more`); break; }
        if (Date.now() - askedAt > ASK) {
          const a = accounts().find((x) => x.name === (worker.of ?? worker.name));
          const now = a && await askAccount(a);
          if (now && !usable(now)) { tell(now.state === 'out' ? `${p.worker} is not signed in` : now.state === 'gone' ? `${p.worker} is not installed` : `The plan of ${p.worker} is nearly used up`); await wait(ASK); continue; }
          askedAt = Date.now();
        }
        tell('');
        const t = work.take(limit);
        if (!t) break;
        working = true;
        const s = await doStep(t.run, t.at, worker, { place: name }).catch((e) => { if (!e.taken) throw e; });
        working = false;
        // Told to end while the person only stopped this one task: then the place goes on.
        if (ending && !(s?.told && fs.existsSync(path.join(t.run.at, `${s.n}.held`)))) process.exit(0);
        ending = false;
        if (s && !s.ok) askedAt = 0;
      }
    }
  } catch (e) {
    keepNew(p.at, `${n}.json`, JSON.stringify({ n, ended: new Date().toISOString(), why: clean(e.message) }));
    process.exit(1);
  }
}

async function launch(name) {
  const before = placeOf(name).steps.length;
  // On its own, so it is still there when this terminal closes.
  const child = spawn(process.execPath, [CLI, 'start', '--stay', name], { cwd: home(), detached: true, stdio: 'ignore' });
  let gone = false;
  for (const e of ['error', 'exit']) child.on(e, () => { gone = true; });
  child.unref();
  for (const since = Date.now(); ; await wait(50)) {
    const over = gone;
    const p = placeOf(name);
    if (p.steps.length > before && !over) return p;
    if (over || Date.now() - since > 15_000) throw new Error(`${name} did not start${p.steps.at(-1)?.ended && p.steps.length > before ? `: ${p.steps.at(-1).why}` : ''}. Try again: openfactory restart ${name}`);
  }
}

/** Starts places for a role. `began` hears of each one, so those that run are known when a later one fails. */
export async function startPlaces(dir, role, { count = 1, worker, began = () => {} }) {
  if (process.platform === 'win32') throw new Error('Places that keep running work on macOS and Linux only so far. On Windows, "openfactory run" gives an agent one task');
  installed(worker, [dir]);
  for (let i = 0; i < count; i += 1) {
    for (let n = 1; ; n += 1) {
      const name = `${role.id}-${n}`;
      try { keepNew(path.join(own('agents'), name), 'agent.json', JSON.stringify({ role: role.id, worker: worker.name, project: dir })); } catch (e) { if (e.code !== 'EEXIST') throw e; continue; }
      began(await launch(name));
      break;
    }
  }
}

/** Ends a place and the step it has in work, with everything that started. True once nothing of it is left, null when there was nothing to end. */
export async function stopPlace(name) {
  const p = placeOf(name);
  const s = p.steps.at(-1);
  const at = workOf(name, list());
  if (!s?.running && !at) return null;
  const ends = [...(s?.running ? [[s.pid, s.born]] : []), ...(at && at.s.pid !== s?.pid ? [[at.s.pid, at.s.born]] : [])];
  const all = ends.flatMap(([pid, born]) => [{ pid: Math.abs(pid), ...born }, ...under(Math.abs(pid))]);
  if (s) try { keepNew(p.at, `${s.n}.stop`, ''); } catch (e) { if (e.code !== 'EEXIST') throw e; }
  for (const [pid, born] of ends) try { stopRun(Math.abs(pid), { ...born, group: pid < 0 }); } catch { /* it just ended */ }
  const first = all.filter((x) => ends.some(([pid]) => Math.abs(pid) === x.pid));
  const left = (some) => some.filter((x) => lives(x.pid, x));
  for (const since = Date.now(); left(first).length && Date.now() - since < 15_000;) await wait(100);
  // What an agent started in a group of its own hears nothing of all that.
  for (const [signal, ms] of [['SIGTERM', 3000], ['SIGKILL', 1000]]) {
    for (const x of left(all)) try { process.kill(x.pid, signal); } catch { /* it just ended */ }
    for (const since = Date.now(); left(all).length && Date.now() - since < ms;) await wait(100);
  }
  return !left(all).length;
}

/** The same place once more, with its worker. */
export async function restartPlace(name, workers) {
  const p = placeOf(name);
  const worker = workers(p.project).find((w) => w.name === p.worker);
  if (!worker) throw new Error(`No worker ${p.worker} any more, and ${name} works with it`);
  installed(worker, [p.project]);
  if (await stopPlace(name) === false) throw new Error(`${name} could not be stopped, so it was not started again`);
  return launch(name);
}
/** Those a word means that should run: with a role or "all", what the person stopped stays stopped. */
export const toRestart = (word) => meant(word).filter((p) => p.name === word || !isStopped(p));

/** Every place: working, quiet, waiting for work, stopped by the person, ended by a fault, or lost, when nobody could write down how it ended. */
export function states({ now = Date.now(), set = settings(), awake = wokeAt() } = {}) {
  const runs = list();
  return names().map(read).filter(Boolean).map((p) => {
    const s = p.steps.at(-1);
    const at = workOf(p.name, runs);
    const { sign, last = '' } = at ? pulseOf(at.run) : {};
    const says = s?.running && !at ? json(path.join(p.at, fs.readdirSync(p.at).filter((f) => f.startsWith(`${s.n}-says-`)).sort().at(-1) ?? ''))?.why ?? '' : '';
    const stop = path.join(p.at, `${s?.n}.stop`);
    const [state, since] = s?.running ? (!at ? ['waiting', null] : quietFor(sign, { now, set, awake }) ? ['quiet', sign] : ['working', Date.parse(at.s.began)])
      : isStopped(p) ? ['stopped', written(stop).mtimeMs] : s?.ended ? ['ended', Date.parse(s.ended)] : ['lost', null];
    return { name: p.name, role: p.role, worker: p.worker, project: p.project, state, since: since && new Date(since).toISOString(), ...(at ? { task: at.run.id, words: at.run.task, step: plain(at.run.flow.steps.find((x) => x.id === at.s.step)?.title ?? at.s.step) } : {}), why: state === 'ended' ? s.why : says, last };
  });
}

const SAYS = { working: 'working, began', quiet: 'quiet, last sign', waiting: 'waiting for work', stopped: 'stopped', lost: 'lost: cut off from outside', ended: 'ended by a fault' };
const short = (t, n) => { const l = clean(t.split('\n')[0]); return l.length > n ? `${l.slice(0, n - 1)}…` : l; };
const when = (s) => (s.since ? ago({ at: Date.parse(s.since) }, Date.now()) : '');
const table = (rows) => { const w = rows[0].map((_, i) => Math.max(...rows.map((r) => r[i].length))); return rows.map((r) => `  ${r.map((x, i) => (i < r.length - 1 ? x.padEnd(w[i]) : x)).join('  ')}`.trimEnd()).join('\n'); };
const byProject = (all, lines) => [...new Set(all.map((x) => x.project))].map((p) => `${p}\n${lines(all.filter((x) => x.project === p))}`).join('\n\n');
export const toPlaces = (all) => byProject(all, (some) => table(some.map((s) => [s.name, s.worker, s.state === 'waiting' && s.why ? `waiting: ${s.why}` : `${SAYS[s.state]} ${when(s)}`.trimEnd(), s.task ? `${s.step}: "${short(s.words, 40)}"${s.last ? `  ${short(s.last, 60)}` : ''}` : s.state === 'ended' ? s.why : ''])));
/** The list of tasks as text. `places` says whether anybody is there for the next step. */
export function toTasks(all, places) {
  const some = all.filter((t) => t.state !== 'taken back');
  const here = (t) => places.some((p) => p.role === t.role && p.project === t.project && ['working', 'quiet', 'waiting'].includes(p.state));
  const how = (t) => (t.state === 'working' ? `${t.step}, ${t.place ?? t.worker ?? 'somebody'}, began ${when(t)}` : t.state === 'needs you' ? `${t.why.replace(/[.]$/, '')}. ${t.branch ? `Then: openfactory run --on ${t.id} ${t.go}` : `Then: openfactory task --first ${t.id}`}`
    : t.state === 'done' ? `on the branch ${t.branch}` : `${t.step ?? 'a person'} ${t.state === 'next' ? 'is next' : 'comes first'}${!t.role || here(t) ? '' : `, and no ${t.role} is running: openfactory start ${t.role}`}`);
  return byProject(some, (its) => its.map((t) => `  ${t.state.padEnd(9)}  ${short(t.task, 70)}\n${' '.repeat(13)}${t.id}: ${how(t)}`).join('\n'));
}

// What the agent of a step says, in words and in whole lines, each thing once. `over` when nothing comes after it.
function hears({ run, s }) {
  const files = [s.speaks ? 'out' : 'md', 'log'].map((end) => { const file = path.join(run.at, `${s.n}.${end}`); const size = fs.existsSync(file) ? written(file).size : 0; return { file, speaks: end === 'out' ? s.speaks : undefined, from: Math.max(0, size - RECENT), cut: size > RECENT, had: new Set() }; });
  const news = (f, over) => {
    let bytes;
    try { bytes = part(f.file, f.from, MOST); } catch { return []; }
    const end = over || bytes.length === MOST ? bytes.length : bytes.lastIndexOf(10) + 1;
    if (!end) return [];
    let text = bytes.subarray(0, end).toString('utf8').replace(/\n$/, '');
    if (f.cut) text = text.slice(text.indexOf('\n') + 1);
    const heard = f.speaks ? answerOf(f.speaks, text, run.work) : null;
    if (heard?.live && !over) return []; // words that still come in pieces
    f.from += end; f.cut = false;
    if (!heard) return cleanLines(text).split('\n');
    const items = heard.items.filter((i) => !i.id || !f.had.has(i.id));
    for (const i of items) f.had.add(i.id);
    return [...items.map((i) => (i.kind === 'text' ? i.text : lastOf({ items: [i] }))), ...(heard.live ? [heard.live] : []), ...(heard.error ? [`Error: ${heard.error}`] : [])].flatMap((t) => t.split('\n'));
  };
  return (over) => files.flatMap((f) => news(f, over));
}
/** Tells what the agents of a place say, step after step, until the place ends. */
export async function look(name, tell) {
  let [on, hear, idle] = [null, null, false];
  for (let first = true; ; first = false) {
    const there = placeOf(name).steps.at(-1)?.running; // asked before reading, so the last words are not missed
    const at = workOf(name, list());
    const id = at && `${at.run.id} ${at.s.n}`;
    if (hear && id !== on) { for (const l of hear(true)) tell(l); hear = null; }
    if (at && id !== on) { hear = hears(at); tell(`--- ${at.s.step}: ${short(at.run.task, 70)} (${at.run.id})`); }
    if (hear) for (const l of first ? hear(false).slice(-40) : hear(false)) tell(l);
    if (!at && there && !idle) tell('--- waiting for work');
    [on, idle] = [id, !at];
    if (!there && !at) return states().find((s) => s.name === name);
    await wait(700);
  }
}
export const inWords = (s) => `${SAYS[s.state]} ${when(s)}`.trimEnd() + (s.why ? `: ${s.why}` : '');
