// The factories a person looks after, and how each one is doing. The list is under the person's home folder, like the workers: a project
// never says which command runs here. Everything only reads.
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { clean } from './keys.mjs';
import { program, readInside, within } from './read.mjs';
import { home, keepNew, list } from './run.mjs';
import { limitProblem, watch } from './watch.mjs';

const stop = (why) => { throw new Error(why); };
export const NOTHING = { rows: [], findings: [], numbers: [], working: [], needs: [], problems: [], pace: null };
const text = (x) => typeof x === 'string' && x.trim() !== '';
const folderOf = () => path.join(home(), 'factories');

/** One file for each, so joining the list never touches a file that is there. */
export function factories() {
  const at = folderOf();
  if (!fs.existsSync(at)) return [];
  return fs.readdirSync(at).filter((f) => f.endsWith('.json')).sort().map((name) => {
    const file = path.join(at, name);
    let f;
    try { f = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { stop(`Can't read ${file} as JSON`); }
    if (!text(f?.name) || !path.isAbsolute(text(f.folder) ? f.folder : '')) stop(`${file} needs a "name" and a "folder" with its whole path`);
    if (f.branch !== undefined && !text(f.branch)) stop(`${file} has a "branch" that is no name`);
    if (f.status !== undefined && !(Array.isArray(f.status) && f.status.length && f.status.every(text))) stop(`${file} has a "status" that is no list of a command and its words`);
    return { ...f, name: clean(f.name).trim() || 'factory' };
  });
}

/** Puts a folder on the list, once. Answers the list. */
export function remember(dir) {
  const folder = fs.realpathSync.native(dir);
  const all = factories();
  if (all.some((f) => f.folder === folder)) return all;
  const name = clean(path.basename(folder)).trim() || 'factory';
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'factory';
  let n = 1;
  while (fs.existsSync(path.join(folderOf(), `${slug}${n > 1 ? `-${n}` : ''}.json`))) n += 1;
  keepNew(folderOf(), `${slug}${n > 1 ? `-${n}` : ''}.json`, `${JSON.stringify({ name, folder }, null, 2)}\n`);
  return factories();
}

// Everything started here and not yet ended. Each has a group of its own, so what it started itself ends with it.
const running = new Set();
function end(child) {
  if (process.platform === 'win32') {
    spawnSync(path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'taskkill.exe'), ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  } else try { process.kill(-child.pid, 'SIGKILL'); } catch { /* it has ended */ }
}
/** Ends all that is still being read, for when the person leaves. */
export function endAll() { for (const stopIt of [...running]) stopIt(); }

// The PATH without the programs of a project: npx puts the project's node_modules/.bin first on it.
function cleanEnv(folder) {
  const env = { ...process.env, NoDefaultCurrentDirectoryInExePath: '1' };
  const key = Object.keys(env).find((k) => k.toUpperCase() === 'PATH');
  if (key) env[key] = env[key].split(path.delimiter).filter((d) => path.isAbsolute(d) && !/(^|[\\/])node_modules([\\/]|$)/.test(d) && !within(folder, path.resolve(d))).join(path.delimiter);
  return env;
}

const MOST = 50_000_000;
// One command to its end, as JSON. Its own words when it fails, never a guess: `says` picks the line that holds them.
export const ask = (command, args, cwd, { ms = 60_000, says = (l) => l.at(-1) } = {}) => new Promise((resolve) => {
  const file = command === 'node' ? process.execPath : path.isAbsolute(command) ? command : program(command, cwd);
  if (!file) return resolve({ error: `no program called ${command} outside the project; its whole path works too` });
  let out = '';
  let err = '';
  let child;
  // Some commands can't even be tried, such as a .cmd file on Windows.
  try { child = spawn(file, args, { cwd, env: cleanEnv(fs.realpathSync.native(cwd)), stdio: ['ignore', 'pipe', 'pipe'], detached: process.platform !== 'win32', windowsHide: true }); } catch (e) { return resolve({ error: `${command} can't be started: ${e.message}` }); }
  let grace;
  const done = (answer) => {
    if (!running.delete(give)) return;
    clearTimeout(timer); clearTimeout(grace);
    child.stdout.destroy(); child.stderr.destroy(); child.unref();
    resolve(answer);
  };
  const give = (why = 'stopped') => { if (child.pid) end(child); done({ error: why }); };
  const timer = setTimeout(() => give(`no answer in ${ms / 1000} s`), ms);
  running.add(give);
  const finish = (code) => {
    try { done({ value: JSON.parse(out) }); } catch { done({ error: says(err.trim().split('\n').filter(Boolean)) || `ended with code ${code} and no JSON` }); }
  };
  child.stdout.setEncoding('utf8').on('data', (d) => { out += d; if (out.length > MOST) give('an answer that is far too long'); });
  child.stderr.setEncoding('utf8').on('data', (d) => { if (err.length < 20_000) err += d; });
  child.on('error', (e) => done({ error: e.message }));
  child.on('close', finish);
  // What it left running may hold the pipe open for good. Its own answer is complete by then.
  child.on('exit', (code) => { grace = setTimeout(() => { if (running.has(give)) { end(child); finish(code); } }, 1000); });
});

const items = (v) => (Array.isArray(v) ? v : []).filter((x) => text(x?.what)).map((x) => ({ who: text(x.who) ? x.who : '', what: x.what, since: Number.isFinite(Date.parse(x.since)) ? x.since : null }));

/** What the tasks of `openfactory run` say about one folder: who is at work, and what waits for a person. */
export function fromTasks(tasks, folder) {
  const mine = tasks.filter((t) => t.project === folder);
  return {
    working: mine.filter((t) => t.steps.at(-1)?.running).map((t) => ({ who: `${t.steps.at(-1).role}, ${t.steps.at(-1).worker}`, what: t.task, since: t.steps.at(-1).began ?? null })),
    needs: mine.filter((t) => t.steps.length && !t.steps.at(-1).running && !t.steps.at(-1).ok).map((t) => ({ who: t.steps.at(-1).worker, what: `${t.task}: ${t.steps.at(-1).why}`, since: t.steps.at(-1).began ?? null })),
  };
}

/** How one factory is doing now. What could not be read says why, and never counts as fine. */
export async function statusOf(factory, cli, now = () => Date.now()) {
  if (!fs.existsSync(factory.folder)) return { ...NOTHING, at: now(), error: 'This folder is gone' };
  const [setup, told, flow] = await Promise.all([
    ask(process.execPath, [cli, factory.folder, '--json'], factory.folder, { says: (l) => l[0] }),
    factory.status ? ask(factory.status[0], factory.status.slice(1), factory.folder) : { value: {} },
    ask(process.execPath, [cli, 'pace', factory.folder, '--json', ...(factory.branch === undefined ? [] : ['--branch', factory.branch])], factory.folder, { says: (l) => l[0] }),
  ]);
  const problems = [];
  if (setup.error) problems.push(`The setup could not be read: ${setup.error}`);
  if (told.error) problems.push(`Its own status command failed: ${told.error}`);
  if (flow.error) problems.push(`Its history could not be read: ${flow.error}`);
  let tasks = [];
  try { tasks = list(); } catch (e) { problems.push(`The tasks could not be read: ${e.message}`); }
  let limits = {};
  try { limits = JSON.parse(readInside(factory.folder, '.openfactory.json')).watch ?? {}; } catch { /* no file is no limits, and the setup says when it is broken */ }
  const wrong = Object.entries(limits).filter(([, l]) => limitProblem(l));
  for (const [id, l] of wrong) problems.push(`The limit "${id}" ${limitProblem(l)}`);
  const own = fromTasks(tasks, factory.folder);
  return clean({
    at: now(), pace: flow.value?.pace ?? null, rows: setup.value?.rows ?? [], findings: setup.value?.findings ?? [], met: setup.value?.met ?? 0,
    // Without a job that measures, the limits stand there unmeasured, which is what the person should see.
    numbers: watch(Object.fromEntries(Object.entries(limits).filter(([, l]) => !limitProblem(l))), Array.isArray(told.value?.facts) ? told.value.facts : [], now()),
    working: [...items(told.value?.working), ...own.working], needs: [...items(told.value?.needs), ...own.needs], problems,
  });
}
