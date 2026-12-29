import './tmp.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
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

function rig(t, { writer = WRITE, editor = FINE, limit, files = {} } = {}) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'of-home-'));
  const as = (js) => ['-e', `const fs=require('fs');const told=process.argv[1];const mark=(f)=>fs.appendFileSync(${JSON.stringify(home)}+'/'+f,process.pid+'\\n');${js}`, '{task}'];
  fs.writeFileSync(path.join(home, 'workers.json'), JSON.stringify({ workers: [{ name: 'w', command: process.execPath, run: { builder: as(writer), reviewer: as(editor) } }] }));
  const dir = commit(project({ 'AGENTS.md': '# x\n', 'factory/factory.json': { openfactory: 1, ...(limit ? { 'at-once': limit } : {}) }, 'factory/roles/writer.md': role('Writer', 'edits: yes'), 'factory/roles/editor.md': role('Editor', 'reviews: yes'), 'factory/roles/lead.md': role('Lead', 'edits: no'), 'factory/workflows/page.md': PAGE, ...files }));
  const env = { ...process.env, OPENFACTORY_HOME: home };
  const call = (...args) => spawnSync(process.execPath, [CLI, ...args], { cwd: dir, encoding: 'utf8', env });
  const good = (...args) => { const s = call(...args); assert.equal(s.status, 0, s.stderr); return s.stdout; };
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
  assert.match(r.good('tasks'), /needs an answer: Which tea\?[^\n]* Then: openfactory run --on \S+ --answer/);
  assert.match(r.good('run', '--on', id, '--answer', 'green tea'), /A place goes on with it/);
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
  assert.equal(r.call('restart', 'writer').stdout, ''); // what the person stopped stays stopped, unless it is named
  assert.match(r.good('restart', 'writer-1'), /Started writer-1 again, with w/);
  await until(() => r.task(id).step === 'Read');
  assert.deepEqual(r.steps(id), [['write', 'was stopped by you'], ['write', 'read']]);
});

test('a task the person stopped on the screen waits for them, and its place goes on with another', unix, async (t) => {
  const r = rig(t, { writer: `mark('wrote');if(told.includes('slow page'))${STAY}else{${WRITE}}` });
  const [slow, other] = [r.add('slow page'), r.add('other page')];
  r.good('start', 'writer');
  await until(() => r.marks('wrote').length === 1);
  fs.writeFileSync(r.at(slow, '1.held'), '');
  process.kill(r.pid('writer-1'), 'SIGTERM');
  await until(() => r.task(other).state === 'next');
  assert.deepEqual([r.task(slow).state, r.task(slow).why], ['needs you', '"Write" was stopped by you']);
});

test('a step that fails waits for a person, and the place takes the next task', unix, async (t) => {
  const r = rig(t, { writer: `if(told.includes('bad'))process.exit(3);${WRITE}` });
  const [bad, fine] = [r.add('bad'), r.add('fine')];
  r.good('start', 'writer');
  await until(() => r.task(fine).state === 'next');
  assert.deepEqual([r.task(bad).state, r.task(bad).why], ['needs you', '"Write" ended with code 3']);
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
  assert.match(r.good('agents'), /waiting: The plan of w is nearly used up/);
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
  for (const f of [path.join(r.home, 'agents/writer-1/1.start'), r.at(id, '1.start')]) fs.writeFileSync(f, JSON.stringify({ ...JSON.parse(fs.readFileSync(f, 'utf8')), pid: other.pid, began: new Date(Date.now() - 3600_000).toISOString(), up: os.uptime() - 3600, own: os.uptime() - 3600 }));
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
  await until(() => /--- waiting for work\n$/.test(said) && said.includes(': two'));
  r.good('stop', 'writer-1');
  await new Promise((ok) => { p.on('exit', ok); });
  assert.match(said, /--- write: one \(\S+\)\nfirst\nTOKEN=\[hidden\]\nWrote it\nNext: read\n--- write: two [\s\S]*writer-1: stopped just now\n$/);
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
