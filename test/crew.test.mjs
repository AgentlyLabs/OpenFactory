import './tmp.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { bornOf, lives, load, self, stopStep } from '../src/run.mjs';
import { open } from './screen.mjs';
import { CLI, commit, project } from './helpers.mjs';

// The agents here are small Node programs. None of them outlives five minutes, whatever happens to the test.
const STAY = 'setTimeout(()=>{},300000);';
const unix = { skip: process.platform === 'win32' };
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const wait = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
const until = async (what, ms = 40_000) => { for (const since = Date.now(); !what(); await wait(50)) assert.ok(Date.now() - since < ms, `waited too long for ${what}`); };
const role = (name, more) => `---\nname: ${name}\ndoes: works\n${more}\n---\n# ${name}\n`;
const PAGE = '---\nname: Page\ndoes: a\nstarts: b\ndone: c\n---\n## 1. Write\n- By: writer\n## 2. Read\n- By: editor\n- Next: write, when it is wrong\n- Next: publish, when it is fine\n## 3. Publish\n- By: lead\n- Next: end\n';
const WRITE = "fs.appendFileSync('page.txt','x');console.log('Wrote it\\nNext: read')";
const FINE = "console.log('Fine\\nNext: publish')";

// In the process of a place a minute is a second, and how busy the computer is, the test says: tests run on busy computers too.
const CALM = "import fs from 'node:fs';import os from 'node:os';import path from 'node:path';if(process.argv.includes('--stay')){const s=globalThis.setTimeout;globalThis.setTimeout=(f,ms,...a)=>s(f,ms===3000?20:ms>=60000&&ms<=1800000?ms/60:ms,...a);const n={user:0,nice:0,sys:0,irq:0,idle:0};os.cpus=()=>{n[fs.existsSync(path.join(process.env.OPENFACTORY_HOME,'load'))?'user':'idle']+=1e9;return [{times:{...n}}]}}";
function rig(t, { writer = WRITE, editor = FINE, limit, files = {} } = {}) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'of-home-'));
  const as = (js) => ['-e', `const fs=require('fs');const told=process.argv[1];const mark=(f)=>fs.appendFileSync(${JSON.stringify(home)}+'/'+f,process.pid+'\\n');${js}`, '{task}'];
  fs.writeFileSync(path.join(home, 'workers.json'), JSON.stringify({ workers: [{ name: 'w', command: process.execPath, run: { builder: as(writer), reviewer: as(editor) } }] }));
  const dir = commit(project({ 'AGENTS.md': '# x\n', 'factory/factory.json': { openfactory: 1 }, 'factory/roles/writer.md': role('Writer', 'edits: yes'), 'factory/roles/editor.md': role('Editor', 'reviews: yes'), 'factory/roles/lead.md': role('Lead', 'edits: no'), 'factory/workflows/page.md': PAGE, ...files }));
  const calm = path.join(home, 'calm.mjs');
  fs.writeFileSync(calm, CALM);
  const env = { ...process.env, OPENFACTORY_HOME: home, NODE_OPTIONS: `--import ${pathToFileURL(calm).href}` };
  const call = (...args) => spawnSync(process.execPath, [CLI, ...args], { cwd: dir, encoding: 'utf8', env });
  const good = (...args) => { const s = call(...args); assert.equal(s.status, 0, s.stderr); return s.stdout; };
  if (limit) good('tasks', '--at-once', String(limit));
  const at = (id, f) => path.join(home, 'runs', id, f);
  const marks = (f) => { try { return fs.readFileSync(path.join(home, f), 'utf8').trim().split('\n').map(Number); } catch { return []; } };
  if (process.platform !== 'win32') t.after(() => call('stop', 'all'));
  const tasks = () => JSON.parse(good('tasks', '--json')).tasks;
  return { home, dir, env, call, good, at, marks, tasks, add: (words) => good('task', words).trim().split(': ')[1], task: (id) => tasks().find((x) => x.id === id), places: () => JSON.parse(good('agents', '--json')).places,
    steps: (id) => fs.readdirSync(path.join(home, 'runs', id)).filter((f) => /^\d+\.start$/.test(f)).map((f) => parseInt(f, 10)).sort((a, b) => a - b).map((n) => { try { const s = JSON.parse(fs.readFileSync(at(id, `${n}.json`), 'utf8')); return [s.step, s.next ?? s.ask ?? s.why]; } catch { return [JSON.parse(fs.readFileSync(at(id, `${n}.start`), 'utf8')).step, null]; } }),
    pid: (name, n = 1) => JSON.parse(fs.readFileSync(path.join(home, 'agents', name, `${n}.start`), 'utf8')).pid };
}
// Ends a place the way a computer that goes down does: with its agent, and without a word.
const cutOff = async (r, name, agent) => { const pid = r.pid(name); process.kill(pid, 'SIGKILL'); try { process.kill(-agent, 'SIGKILL'); } catch { /* it has ended */ } await until(() => !alive(pid) && !alive(agent)); };

test('many places that start at once do each step of a task once, back from a review too', unix, async (t) => {
  const r = rig(t, { writer: `mark('wrote');setTimeout(()=>{${WRITE}},300)`, editor: `mark('read');console.log(fs.readFileSync('page.txt','utf8').length<2?'Too thin\\nNext: write':'Fine\\nNext: publish')` });
  const id = r.add('a page on tea');
  assert.deepEqual([r.task(id).state, r.task(id).branch], ['waiting', undefined]);
  // Started side by side, not one after the other.
  await Promise.all(['writer', 'writer', 'writer', 'writer', 'editor', 'editor'].map((x) => new Promise((ok) => { spawn(process.execPath, [CLI, 'start', x], { cwd: r.dir, env: r.env, stdio: 'ignore' }).on('exit', ok); })));
  await until(() => r.task(id).state === 'needs you');
  assert.deepEqual(r.steps(id), [['write', 'read'], ['read', 'write'], ['write', 'read'], ['read', 'publish']]);
  assert.deepEqual([r.marks('wrote').length, r.marks('read').length], [2, 2]);
  assert.equal(fs.readFileSync(r.at(id, 'work/page.txt'), 'utf8'), 'xx');
  assert.deepEqual(r.places().map((p) => p.name), ['editor-1', 'editor-2', 'writer-1', 'writer-2', 'writer-3', 'writer-4']);
  assert.ok(r.places().every((p) => p.state === 'waiting'));
  assert.ok(!fs.existsSync(path.join(r.dir, 'page.txt')));
  // The step nobody was started for is the person's, who says when it is done.
  assert.match(r.good('tasks'), new RegExp(`needs you +a page on tea\\n +${id}: "3\\. Publish" is for lead\\. Then: openfactory run --on ${id} --next end`));
  r.good('run', '--on', id, '--next', 'end');
  assert.equal(r.task(id).state, 'done');
});

test('a place ends a task that needs no change, and nobody reads an empty one', unix, async (t) => {
  const r = rig(t, { writer: "console.log('It works already\\nNo change: the page is right as it is')", editor: `mark('read');${FINE}` });
  const id = r.add('a page that is right');
  r.good('start', 'editor'); r.good('start', 'writer');
  await until(() => r.task(id).state === 'done');
  assert.deepEqual(r.steps(id), [['write', 'end']]);
  assert.deepEqual(r.marks('read'), []);
});

test('with a limit of one the second task waits, and work that is begun goes first', unix, async (t) => {
  const r = rig(t, { limit: 1, writer: `mark('on');setTimeout(()=>{mark('off');${WRITE}},700)` });
  const [one, two] = [r.add('one'), r.add('two')];
  r.good('start', 'writer', '--count', '3');
  await until(() => r.steps(one).some((s) => s[1]));
  await wait(2500);
  assert.deepEqual(r.tasks().map((x) => [x.id, x.state]), [[one, 'next'], [two, 'waiting']]);
  assert.match(r.good('tasks'), /Read is next, and no editor is running: openfactory start editor/);
  r.good('start', 'editor');
  await until(() => r.task(two).state === 'needs you');
  // The first waits for a person by then, and holds up nothing.
  assert.equal(r.task(one).state, 'needs you');
  const began = (id, n) => Date.parse(JSON.parse(fs.readFileSync(r.at(id, `${n}.start`), 'utf8')).began);
  assert.ok(began(two, 1) >= began(one, 2));
});

test('many places never begin more tasks at once than the limit says', unix, async (t) => {
  const r = rig(t, { limit: 2, writer: `mark('on');${STAY}` });
  for (const x of ['a', 'b', 'c', 'd', 'e']) r.add(x);
  await Promise.all(Array.from({ length: 6 }, () => new Promise((ok) => { spawn(process.execPath, [CLI, 'start', 'writer'], { cwd: r.dir, env: r.env, stdio: 'ignore' }).on('exit', ok); })));
  await until(() => r.marks('on').length >= 2);
  await wait(3000);
  assert.deepEqual(r.tasks().map((x) => x.state), ['working', 'working', 'waiting', 'waiting', 'waiting']);
  assert.equal(r.marks('on').length, 2);
});

test('a place that is cut off loses its step only, and another place does it again', unix, async (t) => {
  const r = rig(t, { writer: `mark('wrote');if(!fs.existsSync('half.txt')){fs.writeFileSync('half.txt','x');${STAY}}else{console.log(told.includes('may be half done')+'\\nNext: read')}` });
  const id = r.add('a page');
  r.good('start', 'writer');
  await until(() => r.marks('wrote').length === 1 && fs.existsSync(r.at(id, 'work/half.txt')));
  // Its agent lives on: as long as it does, nobody else gets the step.
  const [agent] = r.marks('wrote');
  process.kill(r.pid('writer-1'), 'SIGKILL');
  r.good('start', 'writer');
  await wait(6500);
  assert.deepEqual([r.task(id).state, r.marks('wrote').length], ['working', 1]);
  process.kill(-agent, 'SIGKILL');
  await until(() => r.task(id).step === 'Read');
  assert.deepEqual(r.steps(id), [['write', null], ['write', 'read']]);
  assert.match(fs.readFileSync(r.at(id, '2.md'), 'utf8'), /^true/);
  assert.deepEqual(r.places().map((p) => p.state), ['lost', 'waiting']);
});

test('a step that was cut off twice waits for a person, who can have it done again', unix, async (t) => {
  const r = rig(t, { writer: `mark('wrote');${STAY}` });
  const id = r.add('a page');
  for (const n of [1, 2]) {
    r.good('start', 'writer');
    await until(() => r.marks('wrote').length === n);
    await cutOff(r, `writer-${n}`, r.marks('wrote')[n - 1]);
  }
  r.good('start', 'writer');
  await wait(2500);
  assert.deepEqual([r.task(id).state, r.task(id).why, r.marks('wrote').length], ['needs you', '"Write" was cut off 2 times', 2]);
  r.good('run', '--on', id, '--next', 'write');
  await until(() => r.marks('wrote').length === 3);
  assert.equal(r.task(id).place, 'writer-3');
});

test('a question waits in the list, and the answer is all a place needs to go on', unix, async (t) => {
  const r = rig(t, { writer: "console.log(told.includes('green tea')?'Wrote it\\nNext: read':'Open\\nAsk: Which tea?')" });
  const id = r.add('a page');
  r.good('start', 'writer'); r.good('start', 'editor');
  await until(() => r.task(id).state === 'needs you');
  assert.equal(r.task(id).tries, undefined);
  assert.match(r.good('tasks'), /needs an answer: Which tea\?[^\n]* Then: openfactory run --on \S+ --answer/);
  assert.match(r.good('run', '--on', id, '--answer', 'green tea'), /Written down/);
  await until(() => r.steps(id).at(-1)[1] === 'publish');
  assert.deepEqual(r.steps(id).map((s) => s[0]), ['write', 'write', 'write', 'read']); // the second is the person's
});

test('stop ends the step with all it started, and the task goes to another place', unix, async (t) => {
  const child = (loose) => `require('child_process').spawn(process.execPath,['-e',"process.on('SIGTERM',()=>{});require('fs').writeFileSync('${loose}.pid',String(process.pid));${STAY}"],{stdio:'ignore',detached:${loose}});`;
  const r = rig(t, { writer: `mark('wrote');if(fs.existsSync('true.pid')){${WRITE}}else{process.on('SIGTERM',()=>{});${child(true)}${child(false)}${STAY}}` });
  const id = r.add('a page');
  r.good('start', 'writer');
  const pids = () => ['true.pid', 'false.pid'].map((f) => { try { return Number(fs.readFileSync(r.at(id, `work/${f}`), 'utf8')); } catch { return 0; } });
  await until(() => pids().every(Boolean));
  const all = [...pids(), r.pid('writer-1'), r.marks('wrote')[0]];
  assert.ok(all.every(alive));
  const [p] = r.places();
  assert.deepEqual([p.state, p.task, p.step], ['working', id, 'Write']);
  assert.match(r.good('agents'), /writer-1 {2}w {2}working, began just now {2}Write: "a page"/);
  assert.equal(r.good('stop', 'writer-1'), 'writer-1 is stopped\n');
  assert.deepEqual(all.map(alive), [false, false, false, false]);
  assert.deepEqual([r.task(id).state, r.places()[0].state], ['next', 'stopped']);
  assert.match(r.good('stop', 'all'), /writer-1 was not running/);
  assert.equal(r.good('restart', 'writer'), 'writer-1 stays stopped\n'); // what the person stopped stays stopped, unless it is named
  assert.match(r.good('restart', 'writer-1'), /Started writer-1 again, with w/);
  await until(() => r.task(id).step === 'Read');
  assert.deepEqual(r.steps(id), [['write', 'was stopped by you'], ['write', 'read']]);
});

const within = (r, f) => { const old = process.env.OPENFACTORY_HOME; process.env.OPENFACTORY_HOME = r.home; try { return f(); } finally { if (old === undefined) delete process.env.OPENFACTORY_HOME; else process.env.OPENFACTORY_HOME = old; } };

test('a task the person stopped waits for them, and the step its place has gone on to is not touched', unix, async (t) => {
  const r = rig(t, { writer: `mark('wrote');${STAY}` });
  const [slow, other] = [r.add('slow page'), r.add('other page')];
  r.good('start', 'writer');
  await until(() => r.marks('wrote').length === 1);
  const old = within(r, () => load(slow));
  within(r, () => stopStep(old, old.steps[0]));
  await until(() => r.marks('wrote').length === 2);
  assert.deepEqual([r.task(slow).state, r.task(slow).why], ['needs you', '"Write" was stopped by you']);
  // The same word again comes too late, and the place is at the other task by now.
  within(r, () => stopStep(old, old.steps[0]));
  await wait(1500);
  assert.deepEqual([r.task(other).state, r.places()[0].task, alive(r.marks('wrote')[1])], ['working', other, true]);
});

test('Ctrl-C on a step a person does by hand leaves the task to them', unix, async (t) => {
  const r = rig(t, { writer: `mark('wrote');if(told.includes('by hand')){${STAY}}else console.log('Which?\\nAsk: Which?')` });
  const id = r.add('a page');
  r.good('start', 'writer');
  await until(() => r.task(id).state === 'needs you');
  r.good('stop', 'all');
  const p = spawn(process.execPath, [CLI, 'run', '--on', id, '--answer', 'by hand', '--with', 'w'], { cwd: r.dir, env: r.env, stdio: 'ignore' });
  await until(() => r.marks('wrote').length === 2);
  r.good('restart', 'writer-1');
  p.kill('SIGINT');
  await new Promise((ok) => { p.on('exit', ok); });
  await wait(2500);
  assert.deepEqual([r.task(id).state, r.task(id).why, r.marks('wrote').length], ['needs you', '"Write" was stopped by you', 2]);
});

test('a step that ends without a way on waits for a person, and the place takes the next task', unix, async (t) => {
  const r = rig(t, { writer: `if(told.includes('bad'))console.log('Hm');else{${WRITE}}` });
  const [bad, fine] = [r.add('bad'), r.add('fine')];
  r.good('start', 'writer');
  await until(() => r.task(fine).state === 'next');
  assert.deepEqual([r.task(bad).state, r.task(bad).why], ['needs you', '"Write" did not say which step comes next']);
});

test('a task can come first or be taken back, until it is begun', unix, async (t) => {
  const r = rig(t, { limit: 1, writer: `mark('wrote');${STAY}` });
  const [a, b, c] = ['a', 'b', 'c'].map(r.add);
  r.good('task', '--first', c);
  r.good('task', '--back', a);
  assert.deepEqual(r.tasks().filter((x) => x.state === 'waiting').map((x) => x.id), [c, b]);
  assert.doesNotMatch(r.good('tasks'), new RegExp(a));
  r.good('start', 'writer');
  await until(() => r.marks('wrote').length === 1);
  assert.equal(r.task(c).state, 'working');
  assert.match(r.call('task', '--back', c).stderr, /was begun already/);
  assert.match(r.call('run', '--on', b).stderr, /not begun yet/);
  r.good('task', '--first', a);
  assert.deepEqual(r.tasks().map((x) => x.id), [c, a, b]);
});

test('a place outlives the terminal it was started in, and one with a full plan says so', unix, async (t) => {
  const r = rig(t);
  // A shell in a group of its own stands for the terminal, and all of that group hears that it closes.
  const shell = spawn('/bin/sh', ['-c', `"${process.execPath}" "${CLI}" start writer; echo ready; sleep 60`], { cwd: r.dir, env: r.env, detached: true, stdio: ['ignore', 'pipe', 'ignore'] });
  let said = '';
  shell.stdout.on('data', (d) => { said += d; });
  await until(() => said.includes('ready'));
  process.kill(-shell.pid, 'SIGHUP');
  await new Promise((ok) => { shell.on('exit', ok); });
  assert.equal(r.places()[0].state, 'waiting');
  // This program answers for the account. No real one is asked.
  const fake = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'of-fake-')), 'fake-agent');
  fs.writeFileSync(fake, `#!${process.execPath}\nconsole.log(process.argv.includes('status')?'{"loggedIn":true}':JSON.stringify({result:'Current session: 99% used'}))`, { mode: 0o755 });
  const file = path.join(r.home, 'workers.json');
  const list = JSON.parse(fs.readFileSync(file, 'utf8'));
  list.workers[0] = { ...list.workers[0], agent: 'claude-code', command: fake, env: { CLAUDE_CONFIG_DIR: path.join(r.home, 'nobody') } };
  fs.writeFileSync(file, JSON.stringify(list));
  const id = r.add('a page');
  await until(() => r.places()[0].why);
  assert.match(r.good('agents'), /waiting +the plan of w is nearly used up\. Tries again in 5 min/);
  assert.equal(r.task(id).state, 'waiting');
});

test('a number that belongs to another process by now is never ended', unix, async (t) => {
  const r = rig(t, { writer: `mark('wrote');${STAY}` });
  const id = r.add('a page');
  r.good('start', 'writer');
  await until(() => r.marks('wrote').length === 1);
  await cutOff(r, 'writer-1', r.marks('wrote')[0]);
  const other = spawn(process.execPath, ['-e', STAY], { detached: true, stdio: 'ignore' });
  t.after(() => other.kill('SIGKILL'));
  // As it stands after the computer was started again, and the numbers were given away since.
  for (const f of [path.join(r.home, 'agents/writer-1/1.start'), r.at(id, '1.start')]) fs.writeFileSync(f, JSON.stringify({ ...JSON.parse(fs.readFileSync(f, 'utf8')), pid: other.pid, began: new Date(Date.now() - 3600_000).toISOString(), up: os.uptime() - 3600, own: os.uptime() - 3600, was: Date.now() - 3600_000 }));
  fs.writeFileSync(r.at(id, '1.pid'), String(other.pid));
  assert.deepEqual([r.places()[0].state, r.task(id).state], ['lost', 'next']);
  assert.match(r.good('stop', 'writer-1'), /was not running/);
  assert.ok(alive(other.pid));
});

test('look tells what the agents of a place say, step after step, and hides a key', unix, async (t) => {
  const r = rig(t, { writer: `console.log('first');setTimeout(()=>{console.log('TOKEN='+'9f8e7d6c'.repeat(4));${WRITE}},2500)` });
  r.add('one'); r.add('two');
  r.good('start', 'writer');
  const p = spawn(process.execPath, [CLI, 'look', 'writer-1'], { cwd: r.dir, env: r.env });
  let said = '';
  p.stdout.on('data', (d) => { said += d; });
  await until(() => said.split('Next: read').length === 3);
  r.good('stop', 'writer-1');
  await new Promise((ok) => { p.on('exit', ok); });
  assert.match(said, /--- write: one \(\S+\)\nfirst\nTOKEN=\[hidden\]\nWrote it\nNext: read\n(?:--- waiting for work\n)?--- write: two [\s\S]*\nNext: read\n[\s\S]*writer-1: stopped just now\n$/);
});

test('what cannot be started or listed is said, and nothing runs', (t) => {
  const r = rig(t);
  for (const [args, why] of [[['start', 'cook'], /No role called cook\. There are: editor, writer/], [['start', 'lead'], /steps of lead are for a person/], [['start', 'writer', '--with', 'nobody'], /No worker nobody/], [['start', 'writer', '--count', '0'], /from 1 to 50/], [['start'], /one role/], [['task', 'x', '--workflow', 'nope'], /No workflow called nope/], [['task', 'a', 'b'], /in quotes/], [['task', '--back', '../x'], /No task \.\.\/x on the list/], [['stop', '../x'], /No place and no role/], [['look', '../x'], /No place called/], [['agents', '--all'], /Unknown option/]]) {
    const s = r.call(...args);
    assert.match(s.stderr, why);
    assert.equal(s.status, 2);
  }
  assert.match(r.good('agents'), /No place was started yet/);
  assert.match(r.good('tasks'), /The list is empty/);
  // On Windows it says so before it makes anything.
  const windows = path.join(r.home, 'windows.mjs');
  fs.writeFileSync(windows, "Object.defineProperty(process, 'platform', { value: 'win32' });");
  const js = `import(${JSON.stringify(pathToFileURL(path.join(path.dirname(CLI), 'crew.mjs')).href)}).then((m) => m.startPlaces('.', { id: 'writer' }, { worker: {} })).catch((e) => console.log(e.message))`;
  assert.match(spawnSync(process.execPath, ['--import', pathToFileURL(windows).href, '-e', js], { cwd: r.dir, encoding: 'utf8', env: r.env }).stdout, /macOS and Linux only/);
  assert.ok(!fs.existsSync(path.join(r.home, 'agents')) && !fs.existsSync(path.join(r.home, 'runs')));
});

test('what is wrong with one task is said at that task, and the others go on', unix, async (t) => {
  const r = rig(t);
  const [gone, half, tree, empty] = ['gone', 'half', 'tree', 'empty'].map(r.add);
  fs.rmSync(path.join(r.home, 'runs', gone), { recursive: true });
  fs.writeFileSync(r.at(half, 'task.json'), '{"id":');
  fs.writeFileSync(path.join(r.home, 'order/3.json'), ''); // the word that added "tree" is lost to a power cut
  fs.writeFileSync(r.at(empty, '1.start'), '');
  const old = new Date(Date.now() - 60_000);
  fs.utimesSync(r.at(empty, '1.start'), old, old);
  const last = r.add('last');
  r.good('start', 'writer');
  await until(() => [empty, last].every((id) => r.task(id).step === 'Read'));
  assert.equal(r.task(tree), undefined);
  assert.deepEqual([gone, half].map((id) => r.task(id).state), ['needs you', 'needs you']);
  const text = r.good('tasks');
  assert.match(text, new RegExp(`needs you +gone\\n +${gone}: Its folder \\S+ is gone\\. Then: openfactory task --back ${gone}`));
  assert.match(text, /task\.json can't be read/);
  // The command it names makes a lost worktree again, and the work goes on.
  fs.rmSync(r.at(last, 'work'), { recursive: true });
  const { why, repair } = r.task(last);
  assert.match(why, /work is gone/);
  r.good('start', 'editor');
  await until(() => r.task(empty).state === 'needs you');
  assert.equal(r.task(last).damaged, true);
  assert.equal(spawnSync('/bin/sh', ['-c', repair]).status, 0);
  await until(() => r.steps(last).at(-1)[1] === 'publish');
  for (const id of [gone, half]) r.good('task', '--back', id);
  assert.deepEqual([gone, half].map((id) => r.task(id).state), ['taken back', 'taken back']);
  r.good('task', '--first', r.add('one more'));
  assert.deepEqual(r.places().map((p) => p.state), ['waiting', 'waiting']);
});

test('a fault of the project or of the list of workers makes a place wait and say so, until it is right again', unix, async (t) => {
  const r = rig(t);
  const git = (...a) => spawnSync('git', ['-C', r.dir, '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...a]);
  fs.writeFileSync(path.join(r.home, 'load'), '');
  r.good('start', 'writer');
  const id = r.add('a page');
  git('rm', '-rq', '--cached', 'factory'); git('commit', '-qm', 'without');
  fs.rmSync(path.join(r.home, 'load'));
  await until(() => /not committed yet/.test(r.places()[0].why));
  assert.equal(r.task(id).state, 'waiting');
  const file = path.join(r.home, 'workers.json');
  const good = fs.readFileSync(file, 'utf8');
  fs.writeFileSync(file, '{');
  await until(() => /workers\.json as JSON/.test(r.places()[0].why));
  git('add', '-A'); git('commit', '-qm', 'with');
  fs.writeFileSync(file, good);
  await until(() => r.task(id).step === 'Read');
  assert.deepEqual(r.places().map((p) => [p.name, p.state]), [['writer-1', 'waiting']]);
});

test('a worker that breaks off costs no task, and its place tries again later', unix, async (t) => {
  const r = rig(t, { writer: `mark('tried');if(!fs.existsSync(process.env.OPENFACTORY_HOME+'/up')){const zero=fs.existsSync(process.env.OPENFACTORY_HOME+'/zero');console[zero?'error':'log']("You've hit your weekly limit for Opus");process.exit(zero?0:1)}${WRITE}` });
  const all = ['a', 'b', 'c'].map(r.add);
  r.good('start', 'writer');
  await until(() => r.marks('tried').length === 2 && r.places()[0].why);
  assert.match(r.places()[0].why, /^w broke off: ended with code 1: You've hit your weekly limit for Opus/);
  assert.match(r.good('agents'), /Tries again in 5 min/);
  fs.writeFileSync(path.join(r.home, 'zero'), '');
  await until(() => r.marks('tried').length === 3);
  await until(() => r.places()[0].why);
  assert.ok(r.tasks().every((x) => ['next', 'waiting'].includes(x.state)), JSON.stringify(r.tasks()));
  assert.match(r.good('tasks'), /Broke off once: ended with code 1[^\n]*\. No writer goes on now\. writer-1: w broke off: said nothing at the end/);
  fs.writeFileSync(path.join(r.home, 'up'), '');
  await until(() => all.every((id) => r.steps(id).at(-1)?.[1] === 'read'));
});

test('a task at which the worker breaks off again and again, while others go well, waits for a person', unix, async (t) => {
  const r = rig(t, { writer: `if(told.includes('bad'))process.exit(3);${WRITE}` });
  const [bad, fine] = [r.add('bad'), r.add('fine')];
  r.good('start', 'writer');
  await until(() => r.task(bad).state === 'needs you');
  assert.equal(r.task(bad).why, '"Write" broke off 3 times, while other tasks went well: ended with code 3');
  assert.equal(r.task(fine).state, 'next');
});

test('an agent whose number could not be written down does not go on', unix, async (t) => {
  const r = rig(t, { writer: `mark('wrote');setTimeout(()=>{mark('went on');${WRITE}},1500)` });
  const id = r.add('a page');
  fs.mkdirSync(r.at(id, '1.pid'));
  r.good('start', 'writer');
  await until(() => r.task(id).step === 'Read');
  assert.equal(r.marks('went on').length, 1);
  assert.equal(r.steps(id).length, 2);
});

test('an answer does not put more tasks in work than the limit says', unix, async (t) => {
  const r = rig(t, { limit: 1, writer: `if(told.includes('long page')){mark('long');${STAY}}else console.log(told.includes('green tea')?'Wrote it\\nNext: read':'Open\\nAsk: Which tea?')` });
  const id = r.add('a page');
  const long = r.add('long page');
  r.good('start', 'writer', '--count', '2');
  await until(() => r.marks('long').length === 1);
  assert.match(r.good('run', '--on', id, '--answer', 'green tea'), /A place goes on with it/);
  await wait(3000);
  assert.deepEqual([r.task(id).state, r.task(long).state], ['next', 'working']);
  const old = within(r, () => load(long));
  within(r, () => stopStep(old, old.steps[0]));
  await until(() => r.task(id).step === 'Read');
  // Nobody is there for the step that comes now, and that is what the answer says.
  r.good('stop', 'all');
  assert.match(r.good('run', '--on', long, '--next', 'write'), /Write is next, and no writer is running: openfactory start writer/);
});

test('restart brings back what went down by itself, says how each place fared, and leaves the others alone', unix, async (t) => {
  const r = rig(t);
  r.good('start', 'writer', '--count', '4');
  for (const n of [1, 2, 3]) { const pid = r.pid(`writer-${n}`); process.kill(pid, 'SIGKILL'); await until(() => !alive(pid)); }
  assert.match(r.good('stop', 'writer-2'), /was not running, and stays stopped/);
  const about = path.join(r.home, 'agents/writer-1/agent.json');
  fs.writeFileSync(about, JSON.stringify({ ...JSON.parse(fs.readFileSync(about, 'utf8')), worker: 'nobody' }));
  const pid = r.pid('writer-4');
  const s = r.call('restart', 'all');
  assert.equal(s.stdout, 'writer-1 did not start: No worker nobody any more, and writer-1 works with it\nwriter-2 stays stopped\nStarted writer-3 again, with w\nwriter-4 runs, and was left alone\n');
  assert.equal(s.status, 1);
  assert.ok(alive(pid));
  r.good('restart', 'writer-4');
  assert.equal(alive(pid), false);
  // One that could not start again is not taken for one the person stopped.
  const four = path.join(r.home, 'agents/writer-4/agent.json');
  const was = fs.readFileSync(four, 'utf8');
  fs.writeFileSync(path.join(r.home, 'calm.mjs'), `${CALM};if(process.argv.includes('--stay'))process.exit(1)`);
  assert.match(r.call('restart', 'writer-4').stdout, /writer-4 did not start/);
  fs.writeFileSync(path.join(r.home, 'calm.mjs'), CALM);
  assert.equal(fs.readFileSync(four, 'utf8'), was);
  assert.match(r.good('agents'), /writer-4 +w +lost: cut off from outside +To start it again: openfactory restart all/);
  assert.match(r.call('restart', 'all').stdout, /Started writer-4 again/);
  // Without its own folder a place has nothing to go by, and ends.
  const own = r.pid('writer-3', 2);
  fs.rmSync(path.join(r.home, 'agents/writer-3'), { recursive: true });
  await until(() => !alive(own));
});

test('no new step starts while the computer is overloaded, and one that runs goes on', unix, async (t) => {
  const r = rig(t, { writer: `mark('wrote');setTimeout(()=>{${WRITE}},1500)` });
  const [one, two] = [r.add('one'), r.add('two')];
  r.good('start', 'writer');
  await until(() => r.marks('wrote').length === 1);
  fs.writeFileSync(path.join(r.home, 'load'), '');
  await until(() => /overloaded/.test(r.places()[0].why));
  assert.deepEqual([r.steps(one).at(-1)[1], r.task(two).state], ['read', 'waiting']);
  fs.rmSync(path.join(r.home, 'load'));
  await until(() => r.task(two).state === 'next');
});

test('a folder called like a command is named, with the way to look at it', (t) => {
  const r = rig(t, { files: { 'tasks/a.txt': 'x' } });
  assert.match(r.call('tasks').stderr, /There is a folder called tasks here too\. To look at it as a project: openfactory \.\/tasks/);
  assert.equal(r.call('agents').stderr, '');
});

test('a step that is stopped on the screen leaves its task to the person, and the place goes on', unix, () => open({ claude: 'in' }, { fresh: false }, async (s, { top, folder, start }) => {
  for (const [f, text] of Object.entries({ 'AGENTS.md': '# x\n', 'factory/factory.json': '{"openfactory":1}', 'factory/roles/writer.md': role('Writer', 'edits: yes'), 'factory/workflows/page.md': '---\nname: Page\ndoes: a\nstarts: b\ndone: c\n---\n## 1. Write\n- By: writer\n- Next: end\n' })) { fs.mkdirSync(path.dirname(path.join(folder, f)), { recursive: true }); fs.writeFileSync(path.join(folder, f), text); }
  spawnSync('git', ['-C', folder, 'init', '-q']);
  commit(folder);
  const calm = path.join(top, 'calm.mjs');
  fs.writeFileSync(calm, CALM);
  const call = (...args) => { const r = spawnSync(process.execPath, [CLI, ...args], { cwd: folder, encoding: 'utf8', env: { ...process.env, NODE_OPTIONS: `--import ${pathToFileURL(calm).href}` } }); assert.equal(r.status, 0, r.stderr); return r.stdout; };
  try {
    fs.writeFileSync(path.join(top, 'home/workers.json'), JSON.stringify({ workers: [{ name: 'one', command: process.execPath, run: { builder: ['-e', STAY, '{task}'], reviewer: ['-e', STAY, '{task}'] } }] }));
    call('task', 'hang here');
    call('start', 'writer', '--with', 'one');
    const task = () => JSON.parse(call('tasks', '--json')).tasks[0];
    await until(() => task().state === 'working');
    const screen = start({ find: () => [{ name: 'my-app', folder }] });
    await screen.key('\x14');
    await screen.until(/hang here/);
    await screen.key('x');
    await screen.until(/x again stops hang here/);
    await wait(450);
    await screen.key('x');
    await until(() => task().state === 'needs you');
    assert.equal(task().why, '"Write" was stopped by you');
    await wait(2500);
    assert.deepEqual([task().state, JSON.parse(call('agents', '--json')).places[0].state], ['needs you', 'waiting']);
  } finally { spawnSync(process.execPath, [CLI, 'stop', 'all'], { cwd: folder }); }
}));

test('a finished task that somebody goes on with is open again', unix, async (t) => {
  const r = rig(t, { limit: 1, writer: `mark('wrote');${WRITE}` });
  const id = r.add('a page');
  r.good('start', 'writer'); r.good('start', 'editor');
  await until(() => r.task(id).state === 'needs you');
  r.good('run', '--on', id, '--next', 'end');
  await until(() => fs.readdirSync(path.join(r.home, 'order')).some((f) => JSON.parse(fs.readFileSync(path.join(r.home, 'order', f), 'utf8')).does === 'done'));
  assert.equal(r.task(id).state, 'done');
  // By hand: the places take it up from there, and it comes to its end once more.
  r.good('run', '--on', id, '--next', 'write', '--with', 'w');
  assert.notEqual(r.task(id).state, 'done');
  await until(() => r.task(id).state === 'needs you');
  assert.deepEqual([r.marks('wrote').length, r.steps(id).at(-1)], [2, ['read', 'publish']]);
  r.good('run', '--on', id, '--next', 'end');
  await until(() => r.task(id).state === 'done');
});

test('a step that breaks off five times in a row waits for the person, also when it is the only task', unix, async (t) => {
  const r = rig(t, { writer: "mark('tried');process.exit(3)" });
  const id = r.add('a page');
  r.good('start', 'writer');
  const end = Date.now() + 80_000;
  while (r.task(id).state !== 'needs you' && Date.now() < end) await wait(500);
  assert.equal(r.task(id).why, '"Write" broke off 5 times in a row: ended with code 3');
  assert.equal(r.marks('tried').length, 5);
});

test('an agent that writes about a limit in its handover has not reached one', unix, async (t) => {
  const r = rig(t, { writer: "console.log('Done.\\nIt is refused once the limit is reached')" });
  const id = r.add('a page');
  r.good('start', 'writer');
  await until(() => r.task(id).state === 'needs you');
  assert.equal(r.task(id).why, '"Write" did not say which step comes next');
});

test('stop ends a place also when that cannot be written down, and says so', unix, async (t) => {
  const r = rig(t);
  r.good('start', 'writer');
  const pid = r.pid('writer-1');
  const at = path.join(r.home, 'agents/writer-1');
  fs.chmodSync(at, 0o500);
  try {
    const s = r.call('stop', 'all');
    assert.equal(s.stdout, 'writer-1 is stopped. That could not be written down, so "restart all" starts it again\n');
    assert.equal(s.status, 1);
    assert.equal(alive(pid), false);
  } finally { fs.chmodSync(at, 0o700); }
});

test('a place whose folder is gone ends its step too', unix, async (t) => {
  const r = rig(t, { writer: `mark('wrote');${STAY}` });
  r.add('a page');
  r.good('start', 'writer');
  await until(() => r.marks('wrote').length === 1);
  const pid = r.pid('writer-1');
  fs.rmSync(path.join(r.home, 'agents/writer-1'), { recursive: true });
  await until(() => !alive(pid) && !alive(r.marks('wrote')[0]));
});

test('a clock that is corrected while a process runs does not make another one of it', unix, () => {
  const me = self();
  // The system knows when it began by the old clock. By the new one that was 100 seconds later.
  const later = { ...me, own: me.own - 100, began: new Date(Date.parse(me.began) + 100_000).toISOString() };
  assert.ok(lives(process.pid, bornOf(me)) && lives(process.pid, bornOf(later)));
  assert.ok(!lives(process.pid, bornOf({ ...later, was: me.was - 100_000 })));
});
