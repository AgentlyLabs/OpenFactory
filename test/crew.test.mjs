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
const role = (name, edits) => `---\nname: ${name}\ndoes: works\nedits: ${edits}\n---\n# ${name}\n`;
const unix = { skip: process.platform === 'win32' };
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const until = async (what, ms = 15_000) => { for (const since = Date.now(); !what(); await new Promise((ok) => setTimeout(ok, 50))) assert.ok(Date.now() - since < ms, `waited too long for ${what}`); };

function rig(t, workers) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'of-home-'));
  const file = path.join(home, 'workers.json');
  const list = (all) => fs.writeFileSync(file, JSON.stringify({ workers: Object.entries(all).map(([name, js]) => ({ name, command: process.execPath, run: { builder: ['-e', js, '{task}'], reviewer: ['-e', `console.log('only reads');${js}`, '{task}'] } })) }));
  list(workers);
  const dir = commit(project({ 'AGENTS.md': '# x\n', 'factory/factory.json': { openfactory: 1 }, 'factory/roles/builder.md': role('Builder', 'yes'), 'factory/roles/lead.md': role('Lead', 'no') }));
  const env = { ...process.env, OPENFACTORY_HOME: home };
  const call = (...args) => spawnSync(process.execPath, [CLI, ...args], { cwd: dir, encoding: 'utf8', env });
  const at = (name, f) => path.join(home, 'agents', name, f);
  const text = (name, f) => { try { return fs.readFileSync(at(name, f), 'utf8'); } catch { return ''; } };
  if (process.platform !== 'win32') t.after(() => call('stop', 'all'));
  return { home, dir, env, call, at, text, list, agents: () => JSON.parse(call('agents', '--json').stdout).agents, one: (name) => JSON.parse(call('agents', '--json').stdout).agents.find((a) => a.name === name) };
}

test('agents keep running after the one that started them is gone, and each has its own name and folder', unix, async (t) => {
  const r = rig(t, { one: `console.log(process.argv[1]);console.log('at work');${STAY}` });
  const s = r.call('start', 'builder', '--count', '2');
  assert.equal(s.status, 0, s.stderr);
  assert.match(s.stdout, /Started builder-1, with one\. Folder: .*\nStarted builder-2, with one/);
  await until(() => r.text('builder-2', '1.out').includes('at work') && r.text('builder-1', '1.out').includes('at work'));
  assert.deepEqual(r.agents().map((a) => [a.name, a.role, a.worker, a.state, a.last]), [['builder-1', 'builder', 'one', 'working', 'at work'], ['builder-2', 'builder', 'one', 'working', 'at work']]);
  assert.match(r.text('builder-1', '1.out'), /You are builder-1, .*role "builder"[\s\S]*factory\/roles\/builder\.md/);
  assert.equal(r.text('builder-1', 'work/AGENTS.md'), '# x\n');
  r.call('start', 'lead');
  await until(() => r.text('lead-1', '1.out').startsWith('only reads\n')); // its page says it edits nothing
  assert.match(r.call('agents').stdout, /\n {2}builder-1 {2}builder {2}one {2}working, began just now {2}at work\n[\s\S]*\n {2}lead-1 {5}lead /);
  // A role ends only its own.
  assert.match(r.call('stop', 'builder').stdout, /builder-1 is stopped/);
  assert.deepEqual(r.agents().map((a) => a.state), ['stopped', 'stopped', 'working']);
  assert.match(r.call('start', 'builder').stdout, /Started builder-3/);
});

test('an agent outlives the terminal it was started in', unix, async (t) => {
  const r = rig(t, { one: STAY });
  // A shell in a group of its own stands for the terminal, and all of that group hears that it closes.
  const shell = spawn('/bin/sh', ['-c', `"${process.execPath}" "${CLI}" start builder; echo ready; sleep 60`], { cwd: r.dir, env: r.env, detached: true, stdio: ['ignore', 'pipe', 'ignore'] });
  let said = '';
  shell.stdout.on('data', (d) => { said += d; });
  await until(() => said.includes('ready'));
  process.kill(-shell.pid, 'SIGHUP');
  await new Promise((ok) => shell.on('exit', ok));
  assert.equal(r.one('builder-1').state, 'working');
});

test('the list says who is quiet, who ended by itself and with what, and who was lost', unix, async (t) => {
  const r = rig(t, { stays: `console.log('hello');${STAY}`, ends: "console.log('all done')", breaks: "console.error('limit reached');process.exit(3)" });
  for (const w of ['stays', 'ends', 'breaks', 'stays']) assert.equal(r.call('start', 'builder', '--with', w).status, 0);
  await until(() => fs.existsSync(r.at('builder-2', '1.json')) && fs.existsSync(r.at('builder-3', '1.json')) && r.text('builder-1', '1.out') && r.text('builder-4', '1.out'));
  const old = new Date(Date.now() - 20 * 60_000);
  fs.writeFileSync(r.at('builder-1', '1.start'), JSON.stringify({ ...JSON.parse(r.text('builder-1', '1.start')), began: old.toISOString(), up: os.uptime() - 1200, own: JSON.parse(r.text('builder-1', '1.start')).own }));
  for (const f of ['1.out', '1.err']) fs.utimesSync(r.at('builder-1', f), old, old);
  // The computer goes down: both processes are gone, and nobody wrote a word.
  const { pid } = JSON.parse(r.text('builder-4', '1.start'));
  process.kill(pid, 'SIGKILL');
  process.kill(-Number(r.text('builder-4', '1.pid')), 'SIGKILL');
  await until(() => !alive(pid));
  const all = r.agents();
  assert.deepEqual(all.map((a) => [a.state, a.code, a.last]), [['quiet', undefined, 'hello'], ['ended', 0, 'all done'], ['ended', 3, 'limit reached'], ['lost', undefined, 'hello']]);
  assert.ok(all.every((a) => !Number.isNaN(Date.parse(a.since))));
  assert.match(r.call('agents').stdout, /quiet, last sign 20 min ago[\s\S]*ended by itself with exit code 3, just now +limit reached[\s\S]*lost: cut off from outside, just now/);
});

test('stop ends an agent that does not listen, with what it started, also in a group of its own', unix, async (t) => {
  const child = (loose) => `require('child_process').spawn(process.execPath,['-e',"process.on('SIGTERM',()=>{});require('fs').writeFileSync('${loose}.pid',String(process.pid));${STAY}"],{stdio:'ignore',detached:${loose}});`;
  const r = rig(t, { one: `process.on('SIGTERM',()=>{});${child(true)}${child(false)}${STAY}` });
  r.call('start', 'builder');
  const pids = () => ['work/true.pid', 'work/false.pid', '1.pid'].map((f) => Number(r.text('builder-1', f)));
  await until(() => pids().every(Boolean));
  const all = pids();
  assert.ok(all.every(alive));
  const s = r.call('stop', 'builder-1');
  assert.equal(s.stdout, 'builder-1 is stopped\n', s.stderr);
  assert.deepEqual(all.map(alive), [false, false, false]);
  assert.match(r.call('stop', 'all').stdout, /builder-1 was not running/);
});

test('an agent whose keeper is gone is still seen, and still stopped', unix, async (t) => {
  const r = rig(t, { one: STAY });
  r.call('start', 'builder');
  const { pid } = JSON.parse(r.text('builder-1', '1.start'));
  process.kill(pid, 'SIGKILL');
  await until(() => !alive(pid));
  assert.equal(r.one('builder-1').state, 'working');
  assert.match(r.call('stop', 'builder-1').stdout, /is stopped/);
  assert.equal(alive(Number(r.text('builder-1', '1.pid'))), false);
  assert.equal(r.one('builder-1').state, 'stopped');
});

test('a number that belongs to another process by now is never ended', unix, async (t) => {
  const r = rig(t, { one: "console.log('done')" });
  r.call('start', 'builder');
  await until(() => fs.existsSync(r.at('builder-1', '1.json')));
  const other = spawn(process.execPath, ['-e', STAY], { detached: true, stdio: 'ignore' });
  t.after(() => other.kill('SIGKILL'));
  // As it stands after the computer was cut off: nobody wrote the end, and the number was given away since.
  const begun = JSON.parse(r.text('builder-1', '1.start'));
  fs.rmSync(r.at('builder-1', '1.json'));
  fs.writeFileSync(r.at('builder-1', '1.start'), JSON.stringify({ ...begun, pid: other.pid, began: new Date(Date.now() - 3600_000).toISOString(), up: os.uptime() - 3600, own: os.uptime() - 3600 }));
  fs.writeFileSync(r.at('builder-1', '1.pid'), String(other.pid));
  assert.equal(r.one('builder-1').state, 'lost');
  assert.match(r.call('stop', 'builder-1').stdout, /was not running/);
  assert.ok(alive(other.pid));
});

test('restart goes on in the same folder, and ends the one before', unix, async (t) => {
  const r = rig(t, { one: `require('fs').appendFileSync('runs.txt','x');console.log(process.argv[1].includes('started in this folder before'));${STAY}` });
  r.call('start', 'builder');
  await until(() => r.text('builder-1', '1.out'));
  const before = Number(r.text('builder-1', '1.pid'));
  const s = r.call('restart', 'builder-1');
  assert.match(s.stdout, /Started builder-1 again/, s.stderr);
  await until(() => r.text('builder-1', '2.out'));
  assert.equal(alive(before), false);
  assert.deepEqual([r.text('builder-1', '1.out'), r.text('builder-1', '2.out'), r.text('builder-1', 'work/runs.txt')], ['false\n', 'true\n', 'xx']);
  assert.equal(r.one('builder-1').state, 'working');
  // Without its worker nothing could start, so the one at work is left alone.
  r.list({ other: STAY });
  assert.match(r.call('restart', 'builder-1').stderr, /No worker one any more/);
  assert.equal(r.one('builder-1').state, 'working');
});

test('look tells what an agent says until it ends, in words, and hides a key', unix, async (t) => {
  const r = rig(t, { one: `console.log('first');setTimeout(()=>{console.log('TOKEN='+'9f8e7d6c'.repeat(4));process.exit(2)},2500)` });
  r.call('start', 'builder');
  const s = r.call('look', 'builder-1');
  assert.match(s.stdout, /^first\nTOKEN=\[hidden\]\nbuilder-1: ended by itself with exit code 2, just now\n$/);
  // One that reports in a form of its own is told in words, each thing once.
  const say = (o) => `${JSON.stringify(o)}\n`;
  fs.writeFileSync(r.at('builder-1', '1.json'), JSON.stringify({ ...JSON.parse(r.text('builder-1', '1.json')), speaks: 'codex' }));
  fs.writeFileSync(r.at('builder-1', '1.out'), say({ type: 'item.started', item: { id: 'a', type: 'command_execution', command: 'npm test' } }) + say({ type: 'item.completed', item: { id: 'a', type: 'command_execution', command: 'npm test' } }) + say({ type: 'item.completed', item: { id: 'b', type: 'agent_message', text: 'It works.' } }));
  assert.match(r.call('look', 'builder-1').stdout, /^npm test\nIt works\.\nbuilder-1: ended/);
});

test('what cannot be started is said, and nothing runs', (t) => {
  const r = rig(t, { one: STAY });
  for (const [args, why] of [[['start', 'cook'], /No role called cook\. There are: builder, lead/], [['start', 'builder', '--with', 'nobody'], /No worker nobody/], [['start', 'builder', '--count', '0'], /from 1 to 50/], [['start'], /one role/], [['stop', '../x'], /No agent and no role/], [['look', '../x'], /No agent called/], [['restart', 'builder'], /No agent called builder/], [['agents', '--all'], /Unknown option/]]) {
    const s = r.call(...args);
    assert.match(s.stderr, why);
    assert.equal(s.status, 2);
  }
  assert.match(r.call('agents').stdout, /No agent was started yet/);
  // On Windows it says so before it makes anything.
  const windows = path.join(r.home, 'windows.mjs');
  fs.writeFileSync(windows, "Object.defineProperty(process, 'platform', { value: 'win32' });");
  const js = `import(${JSON.stringify(pathToFileURL(path.join(path.dirname(CLI), 'crew.mjs')).href)}).then((m) => m.startAgents('.', { id: 'builder' }, { worker: {} })).catch((e) => console.log(e.message))`;
  assert.match(spawnSync(process.execPath, ['--import', pathToFileURL(windows).href, '-e', js], { cwd: r.dir, encoding: 'utf8', env: r.env }).stdout, /macOS and Linux only/);
  assert.ok(!fs.existsSync(path.join(r.home, 'agents')));
});
