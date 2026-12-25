import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ask, endAll, factories as listed, fromTasks, remember, statusOf } from '../src/factories.mjs';
import { bars, plain, setDepth, size } from '../src/draw.mjs';
import { depthOf, press } from '../src/open.mjs';
import { pace, verdict } from '../src/pace.mjs';
import { frame, opening, TABS, welcome } from '../src/screen.mjs';
import { watch } from '../src/watch.mjs';
import { CLI, complete, project } from './helpers.mjs';

const now = Date.parse('2026-12-25T12:00:00Z');
const fine = { at: now, rows: [{ id: 'a', title: 'Rules', state: 'pass' }], findings: [], numbers: [], working: [], needs: [], problems: [], pace: null };
const factories = [{ name: 'One', folder: '/one' }, { name: 'Two', folder: '/two' }];
const screen = (state, width = 110, height = 50) => frame({ factories, now, ...state }, { width, height });
const homeFor = (list) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'openfactory-home-'));
  if (list) fs.mkdirSync(path.join(dir, 'factories'));
  for (const [i, f] of (list ?? []).entries()) fs.writeFileSync(path.join(dir, 'factories', `${i}.json`), JSON.stringify(f));
  return dir;
};
const cli = (home, ...args) => spawnSync(process.execPath, [CLI, 'open', ...args], { encoding: 'utf8', env: { ...process.env, OPENFACTORY_HOME: home } });

test('the keys switch the factory and the page, and go round at the end', () => {
  const s = { factories, at: 1, tab: 0, from: 7, status: {} };
  assert.deepEqual([press(s, 'down').at, press(s, 'up').at, press(press(press(s, 'down'), 'down'), 'down').at], [2, 0, 1]);
  assert.deepEqual([press(s, 'right').tab, press(s, 'left').tab], [1, TABS.length - 1]);
  assert.equal(press(s, 'down').from, 0);
  assert.equal(press({ ...s, from: 0 }, 'space', 10, 15).from, 5);
  assert.equal(press({ ...s, from: 0 }, 'space', 10, 4).from, 0);
  assert.ok(press(s, 'q').quit && press(s, 'ctrl-c').quit && press(s, 'r').again);
  assert.equal(press(s, 'x'), s);
  // On the page of all factories there are no pages to turn, and Enter opens the first.
  const all = { ...s, at: 0 };
  assert.equal(press(all, 'right'), all);
  assert.equal(press(all, 'return').at, 1);
});

test('the screen shows the chosen factory, and marks another one that needs a look', () => {
  const two = { ...fine, needs: [{ who: 'lead', what: 'Which name?', since: '2026-12-25T11:00:00Z' }], working: [{ who: 'builder', what: 'fix the login', since: null }] };
  const out = screen({ at: 1, status: { '/one': fine, '/two': two } });
  assert.match(out.join('\n'), /▌ One/);
  assert.match(out.find((l) => l.includes('Two')), /Two +!/);
  assert.ok(!out.join('\n').includes('Which name?'));
  const other = screen({ at: 2, status: { '/one': fine, '/two': two } }).join('\n');
  assert.match(other, /! lead +Which name\? +1 h/);
  assert.match(other, /⠋ builder +fix the login/);
});

test('what could not be read never looks fine', () => {
  const s = { ...fine, problems: ['Its own status command failed: no answer'], numbers: [{ id: 'w', title: 'Wait', max: 5, unit: 'min', state: 'none' }] };
  assert.equal(verdict(s).state, 'look');
  assert.equal(verdict({ ...s, problems: [] }).state, 'unknown');
  assert.equal(verdict({ ...fine, error: 'gone' }).state, 'unknown');
  assert.equal(verdict(fine).state, 'unknown');
  const out = screen({ at: 1, status: { '/one': s } }).join('\n');
  assert.match(out, /Needs a look[^]*Its own status command failed/);
  assert.match(out, /\? Wait .*not measured/);
  assert.match(screen({ at: 1, status: {} }).join('\n'), /Reading One …/);
});

test('no line is wider or the screen higher than the terminal, with long and wide words too', () => {
  const long = '長い名前のタスク 🚀 '.repeat(20);
  const week = { shipped: 12345, hours: 999, repairs: 12345, undone: 9 };
  const many = { ...fine, rows: Array.from({ length: 40 }, (_, i) => ({ id: `r${i}`, title: long, state: 'fail' })), needs: [{ who: long, what: long, since: '2026-12-01T00:00:00Z' }], working: Array.from({ length: 30 }, () => ({ who: 'a', what: long, since: null })), numbers: [{ id: 'n', why: long, title: long, max: 5, unit: 'min', state: 'over', value: 9 }], problems: [long], pace: { branch: long, days: Array(14).fill(3), now: week, before: week, partial: true } };
  for (const [w, h] of [[60, 14], [80, 24], [120, 40], [200, 50], [40, 8]]) for (const at of [0, 1]) for (let tab = 0; tab < TABS.length; tab += 1) {
    const out = frame({ factories: [{ name: long, folder: '/one' }, ...factories], at, tab, from: 5, now, status: { '/one': many } }, { width: w, height: h });
    assert.ok(out.length <= h, `${out.length} lines in ${h}`);
    for (const l of out) assert.ok(size(l) <= w, `${size(l)} wide in ${w}: ${l}`);
    assert.ok(!out.some((l) => l.includes('undefined') || l.includes('NaN')));
  }
});

test('a task that runs is at work, and one that broke off waits for a person', () => {
  const at = (project, step) => ({ project, task: 'do it', steps: step ? [{ worker: 'codex', role: 'builder', began: null, ...step }] : [] });
  const r = fromTasks([at('/one', { running: true }), at('/one', { ok: false, why: 'was cut off' }), at('/one', { ok: true }), at('/one'), at('/two', { running: true })], '/one');
  assert.deepEqual(r.working.map((x) => x.who), ['builder, codex']);
  assert.deepEqual(r.needs.map((x) => x.what), ['do it: was cut off']);
});

test('open adds a folder once, reads each factory and changes nothing in it', async () => {
  const dir = project(complete);
  const home = homeFor();
  const before = fs.readdirSync(dir).sort();
  for (let i = 0; i < 2; i += 1) assert.equal(cli(home, dir, '--json').status, 0);
  const out = JSON.parse(cli(home, '--json').stdout);
  assert.equal(out.factories.length, 1);
  assert.equal(out.factories[0].folder, fs.realpathSync.native(dir));
  assert.ok(out.factories[0].rows.length > 5);
  assert.deepEqual(fs.readdirSync(dir).sort(), before);
  // A second folder of the same name joins beside the first.
  const twin = path.join(project({}), path.basename(dir));
  fs.mkdirSync(twin);
  assert.equal(JSON.parse(cli(home, twin, '--json').stdout).factories.length, 2);
  assert.match(cli(homeFor()).stdout, /No factory yet/);
  assert.equal(cli(home, '--nope').status, 2);
});

test('a status command brings numbers and agents, and keys in its answer stay hidden', async () => {
  const dir = project({ ...complete, '.openfactory.json': { watch: { wait: { title: 'Wait', max: 5, unit: 'min', why: 'agents stand still' } } } });
  const say = (o) => [process.execPath, '-e', `process.stdout.write(${JSON.stringify(JSON.stringify(o))})`];
  const key = `ghp_${'a1B2'.repeat(9)}`;
  const s = await statusOf({ name: 'x', folder: dir, status: say({ facts: [{ id: 'wait', value: 9, at: new Date().toISOString() }], working: [{ who: 'b', what: `with ${key}` }, { nothing: 1 }] }) }, CLI);
  assert.equal(s.numbers[0].state, 'over');
  assert.equal(s.working.length, 1);
  assert.ok(!JSON.stringify(s).includes(key));
  const broken = await statusOf({ name: 'x', folder: dir, status: [process.execPath, '-e', 'console.error("no network"); process.exit(3)'] }, CLI);
  assert.deepEqual([broken.numbers[0].state, broken.problems.length], ['none', 1]);
  assert.match(broken.problems[0], /no network/);
  assert.match((await statusOf({ name: 'x', folder: path.join(dir, 'gone') }, CLI)).error, /gone/);
});

test('a project never says which command runs: the list is under the home folder and is checked', () => {
  const bad = (list) => cli(homeFor(list), '--json');
  assert.match(bad([{ name: 'x', folder: 'relative' }]).stderr, /whole path/);
  assert.match(bad([{ name: 'x', folder: '/x', status: 'rm -rf /' }]).stderr, /no list of a command/);
  assert.equal(bad([{ name: 'x' }]).status, 2);
});

const statusNumber = (trend) => watch({ w: { title: 'W', max: 5, why: 'x' } }, [{ id: 'w', value: 1, at: new Date(now).toISOString(), trend }], now)[0];
const DAY = 86_400_000;
function repo(steps) {
  const dir = project({}, { git: false });
  const run = (at, ...args) => { const r = spawnSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', ...args], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_DATE: new Date(at).toISOString(), GIT_COMMITTER_DATE: new Date(at).toISOString() } }); assert.equal(r.status, 0, r.stderr); };
  run(now, 'init', '-q', '-b', 'main');
  steps(run);
  return dir;
}

test('pace counts what landed, how long it took and what was a repair, this week against the one before', () => {
  const dir = repo((run) => {
    run(now - 30 * DAY, 'commit', '-q', '--allow-empty', '-m', 'start');
    run(now - 9 * DAY, 'commit', '-q', '--allow-empty', '-m', 'fix: a wrong sum');
    run(now - 3 * DAY, 'checkout', '-q', '-b', 'feat/x');
    run(now - 3 * DAY, 'commit', '-q', '--allow-empty', '-m', 'one');
    run(now - 2.5 * DAY, 'commit', '-q', '--allow-empty', '-m', 'two');
    run(now - 2 * DAY, 'checkout', '-q', 'main');
    run(now - 2 * DAY, 'merge', '-q', '--no-ff', '-m', 'Merge feat/x', 'feat/x');
    run(now - 1 * DAY - 1000, 'commit', '-q', '--allow-empty', '-m', 'Revert "Merge feat/x"');
  });
  const p = pace(dir, { now });
  assert.deepEqual(p.now, { shipped: 2, hours: 24, repairs: 1, undone: 1 });
  assert.deepEqual(p.before, { shipped: 1, hours: null, repairs: 1, undone: 0 });
  assert.equal(p.days.reduce((a, b) => a + b), 3);
  assert.equal(pace(dir, { now, branch: 'nope' }), null);
  assert.equal(pace(dir, { now, branch: '--output=x' }), null);
  assert.equal(pace(repo(() => {}), { now }), null);
});

test('the verdict gives its reasons, and shipping much less than the week before is one', () => {
  const flow = (a, b) => ({ ...fine, pace: { partial: false, now: { shipped: a, hours: 1 }, before: { shipped: b, hours: 1 } } });
  assert.deepEqual(verdict(flow(9, 10)), { state: 'good', why: [] });
  assert.match(verdict(flow(4, 10)).why[0], /ships less: 4 changes in 7 days, 10/);
  assert.equal(verdict(flow(0, 3)).state, 'good');
  assert.match(verdict({ ...flow(9, 10), needs: [{ what: 'x' }] }).why[0], /1 thing waits for you/);
  assert.equal(bars([0, 1, null, 8]), '·▁ █');
  assert.deepEqual(statusNumber([1, null, 3]).trend, [1, null, 3]);
  assert.equal(statusNumber([1, 'x']).trend, undefined);
});

test('the opening and the welcome fit every window, and say the same without colour', () => {
  for (const depth of [0, 8, 24]) {
    setDepth(depth);
    for (const [width, height] of [[40, 10], [60, 18], [80, 24], [200, 60]]) for (const lines of [opening({ factories, status: { '/one': fine }, tick: 7 }, 0.5, { width, height }), welcome({ folder: 'x'.repeat(90), tick: 3 }, { width, height }), welcome({ folder: '~', wide: true }, { width, height })]) {
      assert.equal(lines.length, height);
      for (const l of lines) assert.ok(size(l) <= width, `${size(l)} wide in ${width}`);
    }
  }
  assert.match(plain(opening({ factories }, 1, { width: 100, height: 40 }).join('\n')), /Made by Agently/);
  setDepth(24);
  const colour = screen({ at: 1, status: { '/one': fine } });
  setDepth(0);
  const without = screen({ at: 1, status: { '/one': fine } });
  assert.ok(colour.every((l) => size(l) === 110), 'each line fills its ground');
  assert.deepEqual(colour.map((l) => plain(l).trimEnd().replace(' ✓ Runs', '[✓ Runs')).length, without.length);
  assert.ok(!without.join('').includes('\x1b'));
  assert.match(welcome({ folder: 'my-app' }, { width: 100, height: 40 }).join('\n'), /Enter\] +add my-app/);
});

test('colours follow what the terminal says, and NO_COLOR wins', () => {
  assert.deepEqual([{ COLORTERM: 'truecolor', NO_COLOR: '1' }, { TERM: 'dumb' }, { TERM: 'xterm-256color' }, { COLORTERM: 'truecolor' }].map(depthOf), [0, 0, 8, 24]);
});

test('a status command is never a program of the project, nor finds one', { skip: process.platform === 'win32' }, async () => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'of-own-')));
  const bin = path.join(dir, 'node_modules', '.bin');
  fs.mkdirSync(bin, { recursive: true });
  for (const n of ['node', 'mytool']) fs.writeFileSync(path.join(bin, n), '#!/bin/sh\necho \'{"bad":true}\'\n', { mode: 0o755 });
  const before = process.env.PATH;
  process.env.PATH = `${bin}${path.delimiter}${before}`;
  try {
    assert.deepEqual(await ask('node', ['-e', 'console.log(JSON.stringify({ path: process.env.PATH.includes("node_modules") }))'], dir), { value: { path: false } });
    assert.match((await ask('mytool', [], dir)).error, /no program called mytool/);
  } finally { process.env.PATH = before; fs.rmSync(dir, { recursive: true }); }
});

test('a command that hangs, or leaves something running, ends with what it started', { skip: process.platform === 'win32' }, async () => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'of-hang-')));
  const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
  const gone = async (pid) => { for (let i = 0; i < 40 && alive(pid); i += 1) await new Promise((r) => { setTimeout(r, 50); }); return !alive(pid); };
  const pid = () => Number(fs.readFileSync(path.join(dir, 'pid'), 'utf8'));
  const sh = (script, o) => ask('sh', ['-c', script], dir, o);
  assert.match((await sh('sleep 60 & echo $! > pid; wait', { ms: 700 })).error, /no answer in 0.7 s/);
  assert.ok(await gone(pid()));
  assert.deepEqual(await sh('sleep 60 & echo $! > pid; echo "{}"'), { value: {} });
  assert.ok(await gone(pid()));
  fs.rmSync(path.join(dir, 'pid'));
  const waits = sh('sleep 60 & echo $! > pid; wait');
  while (!fs.existsSync(path.join(dir, 'pid')) || !pid()) await new Promise((r) => { setTimeout(r, 20); });
  endAll();
  assert.equal((await waits).error, 'stopped');
  assert.ok(await gone(pid()));
  fs.rmSync(dir, { recursive: true });
});

test('a settings file that is a link out of the project is not read, and a name brings no terminal codes', { skip: process.platform === 'win32' }, async () => {
  const top = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'of-link-')));
  const dir = path.join(top, 'x\x1b]0;hello\x07\ny');
  fs.mkdirSync(dir);
  fs.writeFileSync(path.join(top, 'other.json'), '{"watch":{"secret":{"title":"T","max":1,"unit":"","why":"w"}}}');
  fs.symlinkSync(path.join(top, 'other.json'), path.join(dir, '.openfactory.json'));
  const before = process.env.OPENFACTORY_HOME;
  process.env.OPENFACTORY_HOME = path.join(top, 'home');
  try {
    remember(dir);
    const [f] = listed();
    assert.doesNotMatch(f.name, /[\x00-\x1f\x7f-\x9f]/);
    assert.equal(f.folder, dir);
    const s = await statusOf({ ...f, branch: 'origin/gone' }, CLI);
    assert.deepEqual(s.numbers, []);
    assert.match(s.problems.join('\n'), /No branch origin\/gone here/);
  } finally { if (before === undefined) delete process.env.OPENFACTORY_HOME; else process.env.OPENFACTORY_HOME = before; fs.rmSync(top, { recursive: true }); }
});

test('a command that cannot be started is an answer, not a crash', async () => {
  assert.match((await ask(process.execPath, ['a\0b'], os.tmpdir())).error, /can't be started/);
});
