// Agents that keep running: started for a role, looked at, stopped and started again, each by its name. Every one has a small process of ours with it
// that writes down how it ended. Everything is in files under ~/.openfactory/agents/, so the command and a screen can both ask here.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ago } from './doing.mjs';
import { answerOf } from './events.mjs';
import { committed, sound } from './flow.mjs';
import { clean, cleanLines } from './keys.mjs';
import { hold, home, installed, keepNew, lives, own, part, place, setApart, stepsIn, stopRun, tail, under, wokeAt, written } from './run.mjs';
import { lastOf, newestOf, quietFor, signOf } from './pulse.mjs';
import { settings } from './who.mjs';

const CLI = fileURLToPath(new URL('./cli.mjs', import.meta.url));
const RECENT = 200_000; // of a report: what "look" begins with
const MOST = 8_000_000;
const wait = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
const json = (file) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } };

const read = (name) => { const at = path.join(home(), 'agents', name); const about = json(path.join(at, 'agent.json')); return about && { ...about, name, at, work: path.join(at, 'work'), steps: stepsIn(at) }; };
const names = () => { const at = path.join(home(), 'agents'); return fs.existsSync(at) ? fs.readdirSync(at).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })) : []; };
export const agent = (name) => (names().includes(name) && read(name)) || (() => { throw new Error(`No agent called ${name}. "openfactory agents" lists them`); })();
/** One agent by its name, all of a role, or all there are. */
export function meant(word) {
  const all = names().map(read).filter(Boolean);
  const some = all.some((a) => a.name === word) ? all.filter((a) => a.name === word) : all.filter((a) => word === 'all' || a.role === word);
  if (!some.length) throw new Error(word === 'all' ? 'No agent was started yet' : `No agent and no role called ${word} here. "openfactory agents" lists them`);
  return some;
}

/** The role of the factory here an agent can be started for. */
export function roleOf(dir, id) {
  const all = committed(dir);
  sound(all);
  const role = all.factory.roles.get(id);
  if (!role) throw new Error(`No role called ${id}. There are: ${[...all.factory.roles.keys()].join(', ')}`);
  if (id === 'all' || id.length > 36) throw new Error(`An agent can't be named after the role ${id}: give it another name, of at most 36 letters, and not "all"`);
  return { id, reads: !role.edits, page: `${all.home}/${role.file}` };
}

const prompt = (a) => `You are ${a.name}, an agent that works in the role "${a.role}". Read the project's instructions and ${a.page} first, and follow them: they say what you do and what you never do. ${place(a)} Stay in this folder. Never push, merge or change another branch.

Nobody gave you one single task. Do the work that your role's page and the project's instructions point you to, one piece after another, for as long as there is some. When none is left, or you need a person, end. Your last message then says what is done, what is open and what you need.${a.steps.length ? '\n\nYou were started in this folder before, and remember nothing of it. Look at what is changed and committed here before you go on.' : ''}`;

/** The process that stays with one agent. `openfactory start` starts it, and nobody else calls it. */
export async function stay(name, workers) {
  const a = agent(name);
  const worker = workers(a.project).find((w) => w.name === a.worker);
  await hold(a.at, worker, { mode: a.reads ? 'reviewer' : 'builder', text: prompt(a), work: a.work, project: a.project });
}

const ready = (a, workers) => { const w = workers(a.project).find((x) => x.name === a.worker); if (!w) throw new Error(`No worker ${a.worker} any more, and ${a.name} works with it`); installed(w, [a.work, a.project]); };
async function launch(name) {
  const before = agent(name).steps.length;
  // On its own, so it is still there when this terminal closes.
  const child = spawn(process.execPath, [CLI, 'start', '--stay', name], { cwd: home(), detached: true, stdio: 'ignore' });
  let gone = false;
  child.on('error', () => { gone = true; });
  child.on('exit', () => { gone = true; });
  child.unref();
  for (const since = Date.now(); ; await wait(50)) {
    const over = gone;
    const a = agent(name);
    const s = a.steps.at(-1);
    if (a.steps.length > before && (s.ended || fs.existsSync(path.join(a.at, `${s.n}.pid`)))) { if (s.ended && s.why) throw new Error(`${name} could not start: ${s.why}`); return a; }
    if (over || Date.now() - since > 15_000) throw new Error(`${name} did not start. Try: openfactory restart ${name}`);
  }
}

/** Starts agents for a role. `began` hears of each one, so those that run are known when a later one fails. */
export async function startAgents(dir, role, { count = 1, worker, began = () => {} }) {
  if (process.platform === 'win32') throw new Error('Agents that keep running work on macOS and Linux only so far. On Windows, "openfactory run" gives an agent one task');
  installed(worker, [dir]);
  const stamp = new Date().toISOString().slice(2, 19).replace(/\D/g, '');
  for (let i = 0; i < count; i += 1) {
    own('agents');
    const { id, left } = setApart(dir, { kind: 'agents', page: 'agent.json', nameOf: (n) => `${role.id}-${n}`, branchOf: (id) => `${stamp}-${id}`, about: { role: role.id, page: role.page, reads: role.reads, worker: worker.name } });
    began(await launch(id), left);
  }
}

/** Asks an agent to end, and ends it with what it started when it doesn't within three seconds. True once nothing of it is left, null when it didn't run. */
export async function stopAgent(name) {
  let a = agent(name);
  let s = a.steps.at(-1);
  if (!s?.running) return null;
  const mine = under(Math.abs(s.pid));
  try { keepNew(a.at, `${s.n}.stop`, ''); } catch (e) { if (e.code !== 'EEXIST') throw e; }
  let asked;
  for (const since = Date.now(); s.running && Date.now() - since < 10_000; await wait(100)) {
    // When the process that stays with it is gone or goes, the agent itself is asked.
    if (s.pid !== asked) { asked = s.pid; try { stopRun(Math.abs(s.pid), { ...s.born, group: s.pid < 0 }); } catch { /* it just ended */ } }
    a = agent(name);
    s = a.steps.at(-1);
  }
  // What it started in a group of its own hears nothing of all that.
  const left = () => mine.filter((p) => lives(p.pid, p));
  for (const [signal, ms] of [['SIGTERM', 3000], ['SIGKILL', 1000]]) {
    for (const p of left()) try { process.kill(p.pid, signal); } catch { /* it just ended */ }
    for (const since = Date.now(); left().length && Date.now() - since < ms;) await wait(100);
  }
  return !s.running && !left().length;
}

/** The same agent once more, in its folder and with its worker, in a new session. */
export async function restartAgent(name, workers) {
  ready(agent(name), workers);
  if (await stopAgent(name) === false) throw new Error(`${name} could not be stopped, so it was not started again`);
  return launch(name);
}

const said = (a, s) => {
  const [out, err] = ['out', 'err'].map((end) => path.join(a.at, `${s.n}.${end}`));
  const heard = s.speaks ? lastOf(newestOf(out, s.speaks, a.work)) : '';
  const last = (file) => { try { return clean(tail(file, 8000).trimEnd().split('\n').at(-1)).trim(); } catch { return ''; } };
  return heard || (!s.speaks && last(out)) || last(err);
};
/** How an agent is: working, quiet, stopped by the person, ended by itself, or lost, when nobody could write down how it ended. */
export function stateOf(a, { now = Date.now(), set = settings(), awake = wokeAt() } = {}) {
  const s = a.steps.at(-1);
  const about = { name: a.name, role: a.role, worker: a.worker, project: a.project, folder: a.work };
  if (!s) return { ...about, state: 'lost', since: null, last: '' };
  const sign = signOf(a.at, s.n, s.began);
  const stop = path.join(a.at, `${s.n}.stop`);
  const [state, since] = s.running ? (quietFor(sign, { now, set, awake }) ? ['quiet', sign] : ['working', Date.parse(s.began)])
    : fs.existsSync(stop) ? ['stopped', Date.parse(s.ended) || written(stop).mtimeMs]
      : s.ended && !s.told ? ['ended', Date.parse(s.ended)] : ['lost', Date.parse(s.ended) || sign];
  return { ...about, state, ...(state === 'ended' ? { code: s.code, signal: s.signal } : {}), since: new Date(since).toISOString(), last: s.why && state === 'ended' ? clean(s.why) : said(a, s) };
}
export const states = () => { const more = { set: settings(), awake: wokeAt() }; return names().map(read).filter(Boolean).map((a) => stateOf(a, more)); };

const SAYS = { working: 'working, began', quiet: 'quiet, last sign', stopped: 'stopped', lost: 'lost: cut off from outside,' };
export const inWords = (s, now = Date.now()) => `${SAYS[s.state] ?? `ended by itself with ${s.code === null ? s.signal ?? 'an error' : `exit code ${s.code}`},`} ${ago({ at: Date.parse(s.since) }, now)}`.trimEnd().replace(/,$/, '');
export function toList(all) {
  const rows = all.map((s) => [s.name, s.role, s.worker, inWords(s), s.last.slice(0, 80)]);
  const widths = [0, 1, 2, 3].map((i) => Math.max(...rows.map((r) => r[i].length)));
  const line = (r) => `  ${r.map((x, i) => x.padEnd(widths[i] ?? 0)).join('  ')}`.trimEnd();
  return [...new Set(all.map((s) => s.project))].map((p) => `${p}\n${rows.filter((_, i) => all[i].project === p).map(line).join('\n')}`).join('\n\n');
}

/** Tells what an agent says, from a little while ago until it ends, and then how it is. */
export async function look(name, tell) {
  const a = agent(name);
  const n = a.steps.at(-1)?.n;
  const files = ['out', 'err'].map((end) => { const file = path.join(a.at, `${n}.${end}`); const size = fs.existsSync(file) ? written(file).size : 0; return { file, speaks: end === 'out' ? a.steps.at(-1)?.speaks : undefined, from: Math.max(0, size - RECENT), cut: size > RECENT, had: new Set() }; });
  const news = (f, over) => {
    let bytes;
    try { bytes = part(f.file, f.from, MOST); } catch { return []; }
    const end = over || bytes.length === MOST ? bytes.length : bytes.lastIndexOf(10) + 1; // a line is told once it is whole
    if (!end) return [];
    let text = bytes.subarray(0, end).toString('utf8').replace(/\n$/, '');
    if (f.cut) text = text.slice(text.indexOf('\n') + 1);
    const heard = f.speaks ? answerOf(f.speaks, text, a.work) : null;
    if (heard?.live && !over) return []; // words that still come in pieces
    f.from += end; f.cut = false;
    if (!heard) return cleanLines(text).split('\n');
    const items = heard.items.filter((i) => !i.id || !f.had.has(i.id));
    for (const i of items) f.had.add(i.id);
    return [...items.map((i) => (i.kind === 'text' ? i.text : lastOf({ items: [i] }))), ...(heard.live ? [heard.live] : []), ...(heard.error ? [`Error: ${heard.error}`] : [])].flatMap((t) => t.split('\n'));
  };
  for (let first = true; ; first = false) {
    // Asked before reading, so the last words are not missed.
    const over = !agent(name).steps.find((s) => s.n === n)?.running;
    for (const f of files) { const all = news(f, over); for (const l of first ? all.slice(-40) : all) tell(l); }
    if (over) return stateOf(agent(name));
    await wait(700);
  }
}
