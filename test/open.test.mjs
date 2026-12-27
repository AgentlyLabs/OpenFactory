import './tmp.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ask, endAll, factories as listed, fromTasks, hide, remember, statusOf, withLive } from '../src/factories.mjs';
import { agents, projectOf, running } from '../src/live.mjs';
import { bars, chart, plain, ruler, setDepth, size } from '../src/draw.mjs';
import { depthOf, press } from '../src/open.mjs';
import { pace, paceOfList, paces, verdict } from '../src/pace.mjs';
import { arrange, choices, frame, inside, opening, page, readToEnd, settle, TABS, topOf } from '../src/screen.mjs';
import { watch } from '../src/watch.mjs';
import { CLI, complete, project } from './helpers.mjs';

const now = Date.parse('2026-12-25T12:00:00Z');
const fine = { at: now, rows: [{ id: 'a', title: 'Rules', state: 'pass' }], findings: [], numbers: [], working: [], needs: [], problems: [], pace: null };
const factories = [{ name: 'One', folder: '/one' }, { name: 'Two', folder: '/two' }];
const screen = (state, width = 110, height = 50) => frame({ factories, now, ...state }, { width, height });
const first = (more) => ({ factories: [], status: {}, view: 'home', writing: true, wish: {}, accounts: [], chats: [], missing: [], here: '/my-app', ...more });
const homeFor = (list) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'openfactory-home-'));
  if (list) fs.mkdirSync(path.join(dir, 'factories'));
  for (const [i, f] of (list ?? []).entries()) fs.writeFileSync(path.join(dir, 'factories', `${i}.json`), JSON.stringify(f));
  return dir;
};
const cli = (home, ...args) => spawnSync(process.execPath, [CLI, 'open', ...args], { encoding: 'utf8', env: { ...process.env, OPENFACTORY_HOME: home, HOME: home, USERPROFILE: home, CLAUDE_CONFIG_DIR: '' } });

test('the keys choose a line, open it and lead back, and pages go round at the end', () => {
  const lines = [{ id: 'a', task: 'do a' }, { id: 'b' }, { id: 'c', to: { tab: 'Numbers', id: 'number:x' } }];
  const s = { factories, at: 1, tab: 0, from: 0, line: 0, open: null, status: {} };
  const keys = (from, ...k) => k.reduce((x, key) => press(x, key, { high: 10, long: 15, lines }), from);
  assert.deepEqual([keys(s, 'down').line, keys(s, 'up').line, keys(s, 'down', 'down', 'down').line], [1, 0, 2]);
  assert.deepEqual([keys(s, 'right').tab, keys(s, 'left').side, keys(s, 'tab').tab, keys({ ...s, tab: TABS.length - 1 }, 'right').tab, keys(s, 'down', 'right').line], [1, true, 1, TABS.length - 1, 0]);
  assert.equal(keys(s, 'space').from, 5);
  assert.equal(press(s, 'space', { high: 10, long: 4 }).from, 0);
  assert.equal(keys(s, 'space', 'down').from, 0);
  // A page without such lines moves instead.
  assert.equal(press(s, 'down', { high: 10, long: 15 }).from, 1);
  assert.equal(keys(s, 'down', 'return').open, lines[1]);
  assert.equal(keys(s, 'down', 'return', 'escape').line, 1);
  assert.equal(keys(s, 'down', 'return', 'escape').open, null);
  const there = keys(s, 'down', 'down', 'return', 'return');
  assert.deepEqual([there.tab, there.to, there.open], [TABS.indexOf('Numbers'), 'number:x', null]);
  // A task starts only from an open line that has one, and it is the one that was opened.
  assert.deepEqual(keys(s, 'return', '1').start, { helper: 0, task: 'do a' });
  assert.deepEqual(press(keys(s, 'return'), '2', { lines: [] }).start, { helper: 1, task: 'do a' });
  assert.equal(keys(s, '1').start, undefined);
  assert.equal(keys(s, 'down', 'return', '1').start, undefined);
  assert.ok(keys(s, 'q').quit && keys(s, 'ctrl-c').quit && keys(s, 'r').again);
  assert.deepEqual(keys(s, 'z'), s);
  // Hiding takes the key twice, and any other key in between takes it back.
  assert.equal(keys(s, 'x').hide, undefined);
  assert.equal(keys(s, 'x', 'x').hide, factories[0]);
  assert.equal(keys(s, 'x', 'z', 'x').hide, undefined);
  assert.equal(keys(s, 'return', 'x', 'x').hide, undefined);
  // From the page of all factories Enter goes in, and Esc leads back to the same one, then out.
  const all = keys(s, 'escape');
  assert.deepEqual([all.at, all.line], [0, 0]);
  assert.equal(keys(all, 'x').hide, undefined);
  assert.equal(keys(all, 'x', 'x').hide, all.factories[0]);
  assert.equal(keys(all, 'x', 'escape').quit, undefined);
  assert.equal(keys(all, 'right').at, 1);
  assert.equal(keys(all, 'down', 'return').at, 2);
  assert.equal(keys(all, 'down', 'return', 'escape').line, 1);
  assert.deepEqual([keys(all, 'escape').view, keys(all, 'escape').quit, keys(all, 'q').quit], ['home', undefined, true]);
});

test('an open line says what it is, why it matters and what to do, and shows the words before an agent gets them', () => {
  const s = { ...fine, problems: [], rows: [{ station: 'build', id: 'instructions', title: 'The instructions are true', state: 'fail' }, { station: 'check', id: 'own', title: 'Our own rule', state: 'pass', evidence: [{ file: 'a.md' }] }],
    findings: [{ row: 'instructions', level: 'problem', file: 'AGENTS.md', message: 'Says to run a command that is gone' }], needs: [{ who: 'lead', what: 'Which name?', why: 'Two are free', since: null }, { who: '', what: 'Only on the board', closed: true, since: null }],
    working: [{ who: 'builder', what: 'fix the login', since: null }], numbers: [{ id: 'w', title: 'Wait', max: 5, unit: 'min', state: 'over', value: 9, why: 'agents stand still' }] };
  const at = (tab, line, more = {}) => {
    const state = { factories, now, at: 1, tab, line, status: { '/one': s }, ...more };
    return screen({ ...state, open: choices(state)[line] }).map((l) => l.trim()).join('\n');
  };
  const helpers = [{ name: 'Claude Code', file: '/x' }];
  assert.match(at(4, 0, { helpers }), /The instructions are true[^]*Why it matters[^]*Says to run a command that is gone[^]*In AGENTS\.md[^]*What your agent is told[^]*show\s+me\s+the\s+change[^]*\[1\] {2}Fix it with Claude Code/);
  assert.match(at(4, 0), /Give these words to your agent/);
  assert.doesNotMatch(at(4, 1, { helpers }), /What your agent is told/);
  assert.match(at(3, 0, { helpers }), /9 min\. The limit is at most 5 min[^]*Change\s+nothing\s+before\s+I\s+say\s+yes[^]*Look into it with/);
  assert.match(at(2, 0, { helpers }), /Which name\?[^]*lead[^]*Two are free[^]*Do\s+nothing\s+before\s+I\s+answer[^]*Talk it through with/);
  assert.doesNotMatch(at(2, 1, { helpers }), /Talk it through/);
  // Each reason on the Overview leads to the line it is about.
  const over = choices({ factories, at: 1, tab: 0, status: { '/one': s } }).filter((x) => x.id.startsWith('why:'));
  assert.deepEqual(over.map((x) => [x.to?.tab, x.to?.id]), [['Work', 'need:lead|Which name?'], ['Numbers', 'number:w'], ['Setup', 'row:instructions']]);
  for (const x of over) assert.ok(choices({ factories, at: 1, tab: TABS.indexOf(x.to.tab), status: { '/one': s } }).some((l) => l.id === x.to.id), x.to.id);
  // The chosen line is marked once, and stays in sight in a low window.
  const many = { ...fine, needs: Array.from({ length: 40 }, (_, i) => ({ who: '', what: `question ${i}`, since: null })) };
  const low = screen({ factories, now, at: 1, tab: 2, line: 35, status: { '/one': many } }, 110, 24);
  assert.equal(low.filter((l) => l.includes('▸')).length, 1);
  assert.match(low.join('\n'), /▸ ! question 35/);
});

test('a choice keeps to its line while the list changes, whatever the texts say', () => {
  const asks = (...w) => ({ ...fine, needs: w.map((what) => ({ who: '', what, since: null })) });
  const at = (s, more = {}) => ({ factories, at: 1, tab: 2, line: 0, from: 0, open: null, status: { '/one': s }, ...more });
  const chosen = settle(at(asks('a', 'b', 'c'), { line: 2 }), true);
  assert.equal(settle({ ...chosen, status: { '/one': asks('b', 'c') } }).line, 1);
  assert.equal(settle({ ...chosen, status: { '/one': asks('b') } }).line, 0);
  assert.equal(new Set(choices(at(asks('same', 'same'))).map((x) => x.id)).size, 2);
  // A factory that runs comes first on the screen, whichever comes first in the list, and the choice stays with it at every refresh.
  const status = { '/one': { ...fine, live: false }, '/two': { ...fine, live: true } };
  let s = settle(arrange({ factories, at: 0, line: 0, status }), true);
  const first = s.on;
  for (let i = 0; i < 3; i += 1) { s = settle(arrange({ ...s, factories })); assert.equal(s.on, first); }
  // One reading that failed doesn't move it, and before anybody chose, the list starts at its top.
  const failed = settle({ ...chosen, status: { '/one': { ...fine, error: 'x' } } });
  assert.equal(settle({ ...failed, status: { '/one': asks('new', 'a', 'b', 'c') } }).line, 3);
  let fresh = settle(arrange({ factories, at: 0, line: 0, status: {} }));
  fresh = settle(arrange({ ...fresh, status }));
  assert.deepEqual([fresh.line, fresh.factories[0].folder], [0, '/two']);
  assert.equal(settle({ ...at(fine), at: 0, open: { id: 'x' } }).open, null);
  // The mark is the screen's own: the same sign in a text is only a sign.
  const many = asks('A ▸ B', ...Array.from({ length: 30 }, (_, i) => `question ${i}`));
  const low = screen({ now, ...at(many, { line: 25 }) }, 110, 24);
  assert.match(low.join('\n'), /▸ ! question 24/);
  assert.ok(!low.join('').includes('\u0001'));
  // Paging goes on from what is in sight.
  const state = at(many, { line: 25 });
  const all = page({ ...state, now }, 110, 24);
  const top = topOf(state, all, inside(24));
  assert.ok(top > 0);
  assert.ok(press(state, 'space', { high: 5, long: all.length, top }).from >= Math.min(top + 5, all.length - 5));
});

test('an agent gets only words that were on the screen, all of them', () => {
  const dims = { width: 80, height: 24 };
  const hidden = String.fromCodePoint(0xe0041, 0xe0042, 0x200b);
  const ask = `${'長い質問'.repeat(30)} ${'x'.repeat(300)} ${'word '.repeat(200)}the end${hidden}`;
  const s = { ...fine, needs: [{ who: '', what: ask, since: null }] };
  const state = { factories, at: 1, tab: 2, line: 0, from: 0, status: { '/one': s }, helpers: [{ name: 'Claude Code', file: '/x' }], now };
  const line = choices(state)[0];
  assert.ok(!line.task.includes(hidden) && line.task.includes('the end'));
  const open = { ...state, open: line };
  const all = page(open, dims.width, dims.height);
  const told = all.map(plain).join('').replace(/\s/g, '');
  assert.ok(told.includes(line.task.replace(/\s/g, '')), 'every word is there');
  for (const l of all) assert.ok(size(l) <= dims.width);
  assert.equal(readToEnd(open, all, dims), false);
  const opts = (st) => ({ high: inside(24), long: all.length, top: topOf(st, all, inside(24)), ready: readToEnd(st, all, dims), lines: [line] });
  let st = press(open, '1', opts(open));
  assert.deepEqual([st.start, st.from], [undefined, 0]);
  for (let i = 0; i < 20 && !readToEnd(st, all, dims); i += 1) st = press(st, 'space', opts(st));
  st = press(st, '1', opts(st));
  assert.equal(st.start.task, line.task);
  assert.equal(readToEnd({ ...open, from: 9999 }, all, { width: 50, height: 24 }), false);
  assert.equal(readToEnd({ ...open, from: 9999, status: { '/one': { ...s, error: 'gone' } } }, all, dims), false);
// However long the parts are, what the agent may do stands at the end, whole.
  const long = 'y'.repeat(9000);
  const big = { ...fine, needs: [{ who: long, what: long, why: long, since: null }], rows: [{ station: 'build', id: 'r', title: long, state: 'fail' }],
    findings: Array.from({ length: 9 }, (_, n) => ({ row: 'r', level: 'problem', file: `${n}${long}`, message: `${n} ${long}` })), numbers: [{ id: 'n', title: long, max: 1, state: 'over', value: 2, why: long }] };
  for (const [tab, end] of [[2, /Do nothing before I answer\.$/], [3, /Change nothing before I say yes\.$/], [4, /show me the change before you commit anything\. To check it again: .*$/]]) {
    const { task } = choices({ ...state, tab, status: { '/one': big } })[0];
    assert.match(task, end);
    assert.ok(task.length < 5000, String(task.length));
  }
  // Signs a script or an emoji needs stay, hidden ones go.
  const kept = 'می‌خواهم 👩‍💻 ❤️‍🔥';
  const signs = choices({ ...state, status: { '/one': { ...fine, needs: [{ who: '', what: `${kept}\u034f\u180b\u2800\u200d\u200d x`, since: null }] } } })[0].task;
  assert.ok(signs.includes(`"${kept} x"`), signs);
  // When it did not work, that stands at the top.
  assert.match(plain(page({ ...open, note: 'It ended' }, 80, 24).slice(0, 4).join('\n')), /It ended/);
});

test('the screen shows the chosen factory, and marks another one that needs a look', () => {
  const two = { ...fine, needs: [{ who: 'lead', what: 'Which name?', since: '2026-12-25T11:00:00Z' }], working: [{ who: 'builder', what: 'fix the login', since: null }] };
  const out = screen({ at: 1, status: { '/one': fine, '/two': two } });
  assert.match(out.join('\n'), /▎ ■ One/);
  assert.match(out.find((l) => l.includes('Two')), /Two +1 for you/);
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
  assert.deepEqual(p.now, { shipped: 2, timed: 1, hours: 24, repairs: 1, undone: 1 });
  assert.deepEqual(p.before, { shipped: 1, timed: 0, hours: null, repairs: 1, undone: 0 });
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

test('the opening and the first pages fit every window, and say the same without colour', () => {
  for (const depth of [0, 8, 24]) {
    setDepth(depth);
    for (const [width, height] of [[40, 10], [60, 18], [80, 24], [200, 60]]) for (const lines of [opening({ factories, status: { '/one': fine }, tick: 7 }, 0.5, { width, height }), ...(height < 18 ? [] : [frame(first({ here: `/${'x'.repeat(90)}`, tick: 3 }), { width, height }), frame(first({ view: 'accounts', meet: true }), { width, height })])]) {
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
  assert.match(frame(first(), { width: 100, height: 40 }).join('\n'), /What do you want to do\?[^]*my-app[^]*Connect your AI/);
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

// A home folder with the files Claude Code keeps for its open sessions. The process of this test stands for one that is alive.
function sessions(list) {
  const top = fs.mkdtempSync(path.join(os.tmpdir(), 'openfactory-top-'));
  for (const { at = '.claude', pid = process.pid, ...s } of list) {
    fs.mkdirSync(path.join(top, at, 'sessions'), { recursive: true });
    fs.writeFileSync(path.join(top, at, 'sessions', `${pid}.json`), typeof s.raw === 'string' ? s.raw : JSON.stringify({ pid, name: 'lead', status: 'busy', statusUpdatedAt: now, ...s }));
  }
  return top;
}

test('an open agent makes its project a live factory, from every account and from inside a worktree', () => {
  const dir = repo((run) => { run(now, 'commit', '-q', '--allow-empty', '-m', 'one'); });
  const real = fs.realpathSync.native(dir);
  const tree = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'openfactory-tree-')), 'login');
  assert.equal(spawnSync('git', ['-C', dir, 'worktree', 'add', '-q', '-b', 'fix/login', tree]).status, 0);
  fs.mkdirSync(path.join(tree, 'src'));
  assert.deepEqual(projectOf(path.join(tree, 'src')), { root: real, branch: 'fix/login' });
  assert.deepEqual(projectOf(dir), { root: real, branch: 'main' });
  assert.equal(projectOf('relative'), null);
  for (const at of ['.claude', '.claude-work', '.claude-accounts/two']) {
    const [a] = agents(sessions([{ at, cwd: path.join(tree, 'src') }]), now);
    assert.deepEqual([a.root, a.who, a.what, a.busy], [real, 'lead', 'fix/login', true], at);
  }
  const one = (s) => agents(sessions([{ cwd: dir, ...s }]), now);
  assert.deepEqual(one({ status: 'idle' }).map((a) => [a.busy, a.recent]), [[false, true]]);
  assert.deepEqual(one({ status: 'idle', statusUpdatedAt: now - 2 * 3_600_000, startedAt: now }).map((a) => a.recent), [false]);
  // No process, no Git, or a file that is broken: no agent, and no crash.
  for (const s of [{ pid: 2 ** 22 + 12345 }, { cwd: os.tmpdir() }, { raw: '{' }, { raw: 'null' }, { cwd: 7 }]) assert.deepEqual(one(s), [], JSON.stringify(s));
  // A time no calendar has is no time. One from before the computer started, or busy without a word for a day, is no agent at work.
  assert.deepEqual(one({ statusUpdatedAt: 1e20, startedAt: now }).map((a) => [a.busy, a.since]), [[false, null]]);
  assert.deepEqual(one({ statusUpdatedAt: now - os.uptime() * 1000 - 3_600_000 }), []);
  assert.deepEqual(one({ statusUpdatedAt: now - 25 * 3_600_000, startedAt: now }).map((a) => [a.busy, a.recent]), [[false, false]]);
  if (process.platform !== 'win32') {
    // The start of a process tells a long turn from a number that another program has now.
    const procStart = (ago) => { const d = new Date(Date.now() - process.uptime() * 1000 - ago).toUTCString(); const [w, n, m, y, t] = d.replace(',', '').split(' '); return `${w} ${m} ${n} ${t} ${y}`; };
    assert.deepEqual(one({ statusUpdatedAt: now - 30 * 3_600_000, procStart: procStart(0) }).map((a) => a.busy), [true]);
    assert.deepEqual(one({ procStart: procStart(10 * 60_000) }), []);
  }
  // Projects in a folder for temporary things don't join by themselves.
  assert.deepEqual(running(one({})), []);
  assert.deepEqual(running([{ root: '/work/shop', recent: true }, { root: '/work/shop', recent: true }, { root: '/work/old', recent: false }]), ['/work/shop']);
});

test('a live project joins the list once and stays, and a hidden one never comes back by itself', () => {
  const old = process.env.OPENFACTORY_HOME;
  process.env.OPENFACTORY_HOME = homeFor();
  try {
    const dir = fs.realpathSync.native(project(complete));
    const open = [{ root: path.resolve('/'), recent: false }];
    assert.deepEqual(withLive({ open }), []);
    remember(dir);
    assert.deepEqual(withLive({ open: [{ root: dir, recent: true }], keep: true }).map((f) => f.folder), [dir]);
    const [f] = listed();
    const before = fs.readdirSync(path.join(process.env.OPENFACTORY_HOME, 'factories'));
    assert.deepEqual(hide(f), []);
    assert.deepEqual(hide(f), []);
    assert.deepEqual(withLive({ open: [{ root: dir, recent: true }], keep: true }), []);
    assert.deepEqual(fs.readdirSync(path.join(process.env.OPENFACTORY_HOME, 'factories')), before);
    assert.deepEqual(remember(dir).map((x) => x.folder), [dir], 'only when the person adds it again');
  } finally { if (old === undefined) delete process.env.OPENFACTORY_HOME; else process.env.OPENFACTORY_HOME = old; }
});

test('running factories come first, the others stand below, and the chosen one stays chosen', () => {
  const state = { factories, at: 1, tab: 0, from: 0, now, status: { '/one': { ...fine, live: false }, '/two': { ...fine, live: true } } };
  const next = arrange(state);
  assert.deepEqual([next.factories.map((f) => f.name), next.at], [['Two', 'One'], 2]);
  assert.equal(arrange({ ...state, at: 0 }).at, 0);
  assert.deepEqual(arrange({ ...state, status: {} }).factories, factories);
  const out = screen({ ...next, at: 0 }).join('\n');
  assert.ok(out.indexOf('Two') < out.indexOf('Not running now'));
  assert.match(out, /Not running now[^]*One/);
  assert.match(screen({ ...state, sure: true }).join('\n'), /x again takes this factory off the screen/);
});

test('a broken limits file is said, and is not the same as none', async () => {
  const dir = project({ '.openfactory.json': '{ "watch": { ,' });
  const s = await statusOf({ name: 'x', folder: dir }, CLI);
  assert.match(s.unread.limits, /can't be read/);
  assert.match(screen({ factories, now, at: 1, tab: 3, status: { '/one': s } }).join('\n'), /! .*can't be read/);
  assert.equal((await statusOf({ name: 'x', folder: project({ 'a.txt': 'x' }) }, CLI)).unread.limits, undefined);
});

test('every page fits its window in colour, says first what could not be read, and never cuts a wide sign in half', () => {
  const at = (state, width, height) => frame({ factories, now, ...state }, { width, height });
  const words = (s, tab) => plain(at({ at: 1, tab, status: { '/one': { ...fine, ...s } } }, 110, 60).join('\n'));
  setDepth(24);
  try {
    for (const [width, height] of [[60, 34], [84, 40], [110, 50], [200, 60]]) for (const tick of [0, 5, 9]) {
      for (const lines of [...TABS.map((_, tab) => at({ at: 1, tab, tick, status: { '/one': fine } }, width, height)), at({ at: 0, tick, status: { '/one': fine } }, width, height),
        ...[0, 0.3, 0.7, 1].map((t) => opening({ factories, tick }, t, { width, height })), frame(first({ tick }), { width, height }), frame(first({ view: 'accounts', meet: true, tick }), { width, height })]) {
        assert.equal(lines.length, height);
        for (const l of lines) assert.equal(size(l), width);
      }
    }
    for (const [part, tab] of [['history', 1], ['status', 2], ['tasks', 2], ['limits', 3], ['status', 3], ['setup', 4]]) assert.match(words({ unread: { [part]: `The ${part} could not be read: x` } }, tab), new RegExp(`! The ${part} could not be read: x`), `${part} on ${TABS[tab]}`);
    for (const title of ['長い名前のタスク '.repeat(6), `a${'🚀'.repeat(40)}`, 'x'.repeat(200)]) for (const width of [60, 110]) {
      const lines = at({ at: 1, tab: 4, status: { '/one': { ...fine, rows: [{ id: 'x', title, state: 'fail' }] } } }, width, 60);
      for (const l of lines) assert.equal(size(l), width);
      assert.doesNotMatch(lines.join(''), /\ufffd|[\ud800-\udbff](?![\udc00-\udfff])/);
    }
    for (const height of [18, 20, 22, 26]) assert.match(plain(frame(first({ view: 'accounts', meet: true }), { width: 100, height }).join('\n')), /enter[^]*q quit/, `the keys stay at ${height} lines`);
  } finally { setDepth(0); }
});

test('a line shows where the limit is, a chart rises when its page opens, and dark tones stay grey in 256 colours', () => {
  setDepth(24);
  try {
    const mark = (v, limit) => plain(ruler(v, limit, true, 40, 'bad')).indexOf('┃');
    assert.ok(mark(2, 10) > mark(20, 10), 'far past the limit, its mark stands further left');
    for (const v of [0, undefined, 5, 1e9]) assert.equal(size(ruler(v, 10, true, 40, 'good')), 40);
    const rows = (grow) => chart([1, 8], 8, 4, { grow }).filter((l) => plain(l).trim()).length;
    assert.ok(rows(0.2) < rows(1));
    const s = { ...fine, pace: { branch: 'main', days: Array(14).fill(3), now: { shipped: 21, hours: 2, repairs: 0, undone: 0 }, before: { shipped: 21, hours: 2, repairs: 0, undone: 0 }, partial: false } };
    const at = (o) => screen({ at: 1, tab: 1, status: { '/one': s }, ...o }).join('');
    assert.notEqual(at({ turned: 4, tick: 4 }), at({ turned: 4, tick: 40 }));
    setDepth(8);
    assert.match(at({}), /\x1b\[48;5;23[2-9]m/);
    assert.doesNotMatch(at({}), /\x1b\[48;5;1[67]m/);
  } finally { setDepth(0); }
});

test('work that is not in Git is counted from the list of the team, and a line nobody can read is never skipped in silence', () => {
  const at = Date.parse('2026-12-20T12:00:00Z');
  const line = (x) => JSON.stringify(x);
  const list = [line({ what: 'a', started: '2026-12-16', done: '2026-12-18' }), line({ what: 'b', done: '2026-12-19', repair: true }), line({ what: 'c', started: '2026-12-08', done: '2026-12-09', undone: true }), line({ what: 'old', done: '2026-10-01' })].join('\r\n');
  const p = paceOfList(list, 'x/finished.jsonl', at);
  assert.deepEqual([p.now, p.before, p.partial], [{ shipped: 2, timed: 1, hours: 48, repairs: 1, undone: 0 }, { shipped: 1, timed: 1, hours: 24, repairs: 0, undone: 1 }, false]);
  assert.equal(p.days.reduce((a, b) => a + b), 3);
  for (const bad of ['{', 'null', '[]', '{}', line({ done: 'soon' }), line({ done: 5 }), line({ done: '2026-11-31' }), line({ done: '2026-13-01' }), line({ done: '2027-12-01' }), line({ started: '2026-12-19', done: '2026-12-18' }), line({ started: 'x', done: '2026-12-18' })]) {
    const q = paceOfList(`${list}\n${bad}`, 'x', at);
    assert.deepEqual([q.partial, q.now.shipped], [true, 2], bad);
  }
  const same = paceOfList(line({ started: '2026-12-18T09:00:00Z', done: '2026-12-18' }), 'x', at);
  assert.deepEqual([same.partial, same.now.shipped, same.now.hours], [false, 1, null]);
  assert.equal(paceOfList('', 'x', at, false).partial, true);
  for (const [started, done] of [['2026-12-18', '2026-12-18T09:00:00Z'], ['2026-12-17T23:00:00Z', '2026-12-18'], ['2026-12-18', '2026-12-18T01:00:00+09:00']]) { const q = paceOfList(line({ started, done }), 'x', at); assert.deepEqual([q.partial, q.now.hours], [false, null], done); }
  assert.deepEqual([paceOfList('', 'x', at).partial, paceOfList('', 'x', at).last], [false, null]);
  const dir = project({ 'factory/factory.json': '{"openfactory":1,"name":"a"}', 'factory/departments/seo/finished.jsonl': list });
  const both = paces(dir, { now: at });
  assert.deepEqual(both.departments.map((d) => [d.id, d.pace.now.shipped]), [['seo', 2]]);
  assert.notEqual(both.pace?.branch, 'factory/finished.jsonl');
  fs.writeFileSync(path.join(dir, 'factory/finished.jsonl'), list);
  assert.equal(paces(dir, { now: at }).pace.now.shipped, 2);
});
