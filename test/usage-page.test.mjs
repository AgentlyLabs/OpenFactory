import './tmp.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readingsOf } from '../src/accounts.mjs';
import { howItWent, moment, mostUsed, ownWork, runsOut } from '../src/analytics.mjs';
import { plain, size } from '../src/draw.mjs';
import { press } from '../src/open.mjs';
import { choices, frame, page } from '../src/screen.mjs';
import { stacked, usagePage, weekOf } from '../src/usage-page.mjs';
import { lastDays } from '../src/usage.mjs';

const HOUR = 3_600_000;
const now = new Date(2026, 11, 26, 15).getTime();
const iso = (hours) => new Date(now + hours * HOUR).toISOString();
const five = (used, resets) => ({ title: 'Now, 5 hours', used, resets, main: true });
const read = (hoursAgo, used, resets) => ({ at: now - hoursAgo * HOUR, limits: [five(used, resets)] });

test('when a limit starts again is read in every form an agent says it in, and nothing is guessed', () => {
  const at = (w) => { const t = moment(w, now); return t === null ? null : [new Date(t).getMonth() + 1, new Date(t).getDate(), new Date(t).getHours(), new Date(t).getMinutes()]; };
  assert.deepEqual(['3:59pm', '3am', 'Jan 2, 2027 at 3am', 'Jan 2 at 12am', 'Dec 28, 3pm'].map(at), [[12, 26, 15, 59], [12, 27, 3, 0], [1, 2, 3, 0], [1, 2, 0, 0], [12, 28, 15, 0]]);
  assert.deepEqual(['soon', '13am', 'Foo 2 at 3am', '', null, 7].map(at), [null, null, null, null, null, null]);
  assert.equal(moment(iso(2)), now + 2 * HOUR);
});

test('when a limit is used up is said only with enough readings of the same time, and only when it comes before the new start', () => {
  const end = iso(3);
  const out = (readings, used = 60, more = {}) => runsOut({ limit: { ...five(used, end), ...more }, readings, now });
  assert.deepEqual(out([read(1.5, 15, end), read(1, 30, end), read(0.5, 45, end)]), { at: now + (40 / 30) * HOUR });
  assert.deepEqual(out([read(1.5, 57, end), read(1, 58, end)]), { lasts: true });
  assert.deepEqual(out([read(1.5, 60, end), read(1, 60, end)]), { lasts: true });
  assert.equal(out([read(1, 30, end)]), null); // two readings are not a pace
  assert.equal(out([read(0.2, 40, end), read(0.1, 50, end)]), null); // and neither are minutes
  assert.equal(out([read(1.8, 90, end), read(1.5, 95, end), read(0.3, 50, end)]), null); // it started again since
  assert.equal(out([read(1.5, 15, end), read(1, 30, end)], 60, { resets: 'some day' }), null);
  assert.equal(out([read(1.5, 15, end), read(1, 30, end)], 100), null);
  assert.equal(out([read(9, 1, end), read(8, 2, end)]), null);
});

test('readings of an account are kept by the hour, and a damaged one is passed over', () => {
  process.env.OPENFACTORY_HOME = path.join(fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'of-read-'))), 'home');
  const at = path.join(process.env.OPENFACTORY_HOME, 'limits', 'claude-code');
  fs.mkdirSync(at, { recursive: true });
  const put = (hours, text) => fs.writeFileSync(path.join(at, `${iso(-hours).slice(0, 13)}.json`), text ?? JSON.stringify(read(hours, 100 - hours, iso(1))));
  put(1); put(2); put(3, '{"at": 12, "lim'); put(24 * 20);
  assert.deepEqual(readingsOf('claude-code', now).map((r) => r.limits[0].used), [98, 99]);
  assert.deepEqual(readingsOf('codex', now), []);
});

test("what our own records say: how it ended, how long it took and what it used, never a person's stop and never words", () => {
  const home = path.join(fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'of-own-'))), 'home');
  process.env.OPENFACTORY_HOME = home;
  const run = path.join(home, 'runs', 'r1');
  fs.mkdirSync(path.join(home, 'chats', 'c1'), { recursive: true }); fs.mkdirSync(run, { recursive: true });
  const ended = (file, text) => { fs.writeFileSync(file, text); fs.utimesSync(file, now / 1000 - 3540, now / 1000 - 3540); };
  ended(path.join(home, 'chats', 'c1', '1.out'), `half a li\n${JSON.stringify({ type: 'result', result: 'secret words', total_cost_usd: 3, usage: { input_tokens: 2, cache_creation_input_tokens: 8, cache_read_input_tokens: 500, output_tokens: 10 }, modelUsage: { 'claude-haiku-5-5': { outputTokens: 1 }, 'claude-opus-5-6': { outputTokens: 9 } } })}\n`);
  ended(path.join(run, '1.out'), `${JSON.stringify({ type: 'turn.completed', usage: { input_tokens: 100, cached_input_tokens: 90, output_tokens: 5 } })}\n`);
  const turn = { account: 'claude', agent: 'claude-code', began: iso(-1), running: false, error: null };
  const step = { worker: 'codex', agent: 'codex', role: 'builder', ok: true, seconds: 60, began: iso(-2) };
  const work = ownWork({ chats: [{ id: 'c1', title: 'A chat', turns: [{ ...turn, n: 1 }, { ...turn, n: 2, running: true }, { ...turn, n: 4, stopped: true, error: 'You stopped it' }, { ...turn, n: 3, error: 'no room' }] }],
    tasks: [{ id: 'r1', at: run, task: 'A task\nmore', steps: [{ ...step, n: 1 }, { ...step, n: 2, ok: false, why: 'was stopped by you' }, { ...step, n: 3, ok: false, why: 'ended with 1' }, { ...step, n: 4, role: 'person' }] }] });
  assert.doesNotMatch(JSON.stringify(work), /secret|cost/);
  assert.deepEqual(work.map((w) => [w.kind, w.account, w.model, w.ok, w.seconds, w.fresh, w.again]), [['chat', 'claude', 'claude-opus-5-6', true, 60, 20, 500], ['chat', 'claude', null, false, null, null, 0], ['task', 'codex', null, true, 60, 15, 90], ['task', 'codex', null, false, 60, null, 0]]);
  assert.deepEqual(mostUsed(work, now - 5 * HOUR).map((x) => [x.kind, x.title, x.fresh]), [['chat', 'A chat', 20], ['task', 'A task', 15]]);
  const went = howItWent([...Array(9).fill(work[2]), work[3], work[0]], now - 5 * HOUR);
  assert.deepEqual(went.map((g) => [g.account, g.cases, g.well, g.typical, g.enough]), [['codex', 10, 9, 60, true], ['claude', 1, 1, 60, false]]);
  assert.deepEqual(howItWent(work, now), []);
});

const day = (day_, fresh, again, model = 'opus', folder = 'notes') => ({ day: day_, tokens: fresh + again, written: 1, models: { [model]: fresh + again }, split: { [model]: [fresh, again] }, folders: { [folder]: [fresh, again] } });
const span = lastDays(60, now);
const accounts = [
  { name: 'claude-code', agent: 'claude-code', title: 'Claude Code', plan: 'Max', state: 'in', at: now - 20 * 60_000, limits: [five(30, iso(2)), { title: 'This week', used: 40, resets: 'some day', main: true }], used: { days: [day(span[20], 7e6, 1e6), day(span[50], 5e5, 1e6), day(span[57], 1e6, 9e6), day(span[59], 2e6, 3e7, 'haiku', 'shop')] } },
  { name: 'codex', agent: 'codex', title: 'Codex', state: 'in', at: now, limits: [five(70, iso(1))], readings: [read(1.5, 10, iso(1)), read(1, 30, iso(1))], used: { days: [{ day: span[58], tokens: 5e5 }] } },
  { name: 'grok-build', agent: 'grok-build', title: 'Grok Build', state: 'unknown', limits: [] },
];
const text = (more, width = 100) => usagePage({ accounts, own: [], now, ...more }, width).map(plain).join('\n');

test('the page says what is used now, what needs a look first, and how old each number is', () => {
  const out = text();
  assert.ok(/70%  5 hours[^]*40%  week[^]*30%  5 hours/.test(out));
  assert.match(out, /At this pace, an estimate[^]*runs out in 45 min/);
  assert.equal(out.match(/runs out in/g).length, 1); // the other one has too few readings
  assert.match(out, /asked 20 min ago/);
  assert.match(out, /resets in (60 min|1 h)/);
  assert.match(out, /resets some day/);
  assert.match(out, /Grok +does not say what is used/);
  assert.doesNotMatch(out, /Grok.* 0/);
  // Before it is asked: the last reading, and only of a limit that has not started again since.
  const before = text({ accounts: [{ ...accounts[1], limits: [], at: undefined, state: 'asking', readings: [{ at: now - 2 * HOUR, limits: [five(20, iso(1)), { title: 'Today', used: 88, resets: iso(-1), main: true }] }] }] });
  assert.match(before, /20%  5 hours/); assert.match(before, /asked 2 h ago/); assert.doesNotMatch(before, /88%/);
});

test('tokens stand by day, model and project, for 7 or 30 days, and one number with the cache in it is never added to the others', () => {
  const week = text();
  for (const part of [/3\.0M new and 39\.0M from the cache +500K new in the 7 days before/, /so far/, /shop +67% +2\.0M +30\.0M.*haiku +67% +2\.0M +30\.0M/, /ChatGPT +500K in all/, /not in the chart/, /Nothing is sent/, /not turned into money/]) assert.match(week, part);
  const month = text({ days: 30 });
  for (const part of [/Tokens, last 30 days/, /3\.5M new and 40\.0M from the cache +7\.0M new in the 30 days before/, /Nov 27 .*today, so far/, /Most on Dec 26: 2\.0M/]) assert.match(month, part);
  assert.match(text({ accounts: [{ ...accounts[0], used: undefined }] }), /Counting the records on this computer/);
  assert.match(text({ accounts: [{ ...accounts[0], used: { ...accounts[0].used, partial: true } }] }), /Still counting older records/);
  assert.match(text({ accounts: [] }), /No account yet/);
});

test('two accounts in one chart stay apart without colour, and a day with any use has a block', () => {
  const rows = stacked([{ agent: 'claude-code', of: [8, 0, 4] }, { agent: 'claude-code', of: [2, 0, 4] }], 24, 5).map(plain);
  assert.deepEqual(rows.map((r) => [r[0], r[8], r[16]].join('')), ['▒  ', '█ ▒', '█ ▒', '█ █', '█·█']);
  const two = text({ accounts: [accounts[0], { ...accounts[0], name: 'claude-work', used: { days: [day(span[59], 4e6, 1e6)] } }] });
  assert.match(two, /██ .*work +.*4\.0M/); assert.match(two, /▒▒ .*3\.0M/);
});

test('the menu says the new tokens of the week, and never a number nobody counted', () => {
  assert.equal(weekOf(accounts, now), '3.0M new tokens this week');
  assert.equal(weekOf([accounts[1]], now), '500K tokens this week');
  assert.deepEqual([weekOf([], now), weekOf([{ agent: 'claude-code' }], now)], ['nothing counted yet', 'counting …']);
  assert.equal(weekOf([accounts[1], { agent: 'claude-code' }], now), 'counting …', 'no sum while one account is missing');
  assert.equal(weekOf([{ ...accounts[0], used: { ...accounts[0].used, partial: true } }, accounts[1]], now), 'counting …', 'nor while older records are read');
});

test('an account or model with few cases gets no verdict', () => {
  const one = { kind: 'task', id: 't', title: 'Search', account: 'codex', agent: 'codex', model: null, ok: true, seconds: 120, fresh: 5000, again: 1, at: now - HOUR };
  assert.match(text(), /Nothing was done through OpenFactory/);
  assert.match(text({ own: [one, one] }), /model not said, tasks +2 so far, too few to say/);
  assert.match(text({ own: Array(12).fill(one) }), /12 of 12 ended well, 2 min each/);
});

test('Usage has its own place in the menu and its own key, d switches the days, and it fits every window', () => {
  const state = { factories: [], at: 0, status: {}, chats: [], accounts, now, line: 0, from: 0 };
  const there = press(state, 's', { high: 20, long: 0 });
  assert.equal(there.view, 'usage');
  assert.deepEqual(choices(there), []);
  const month = press(there, 'd', { high: 20, long: 90 });
  assert.deepEqual([month.days, press(month, 'd', { high: 20, long: 90 }).days, press({ ...state, view: 'accounts' }, 'd', { high: 20, long: 90 }).days], [30, 7, undefined]);
  assert.ok(press(there, 'down', { high: 20, long: 90 }).from > 0);
  const big = frame(there, { width: 132, height: 38 }).map(plain).join('\n');
  assert.match(big, /CHATS[^]*USAGE +s[^]*3\.0M new tokens this week[^]*ACCOUNTS[^]*FACTORIES/); assert.match(big, /d 30 days/);
  for (const s of [there, month]) for (const [width, height] of [[60, 14], [80, 24], [100, 30], [132, 38], [220, 60]]) { const f = frame(s, { width, height }); assert.equal(f.length, height); assert.ok(f.every((l) => size(l) <= width), `${width}x${height}`); }
  assert.ok(page(there, 60, 14).every((l) => size(l) <= 60));
  // The accounts say the week in short, and where there is more.
  assert.match(JSON.stringify(choices({ ...state, view: 'accounts' })[0].parts), /3\.0M new tokens, 2\.0M of them today.*More under Usage: s/);
});

test('openfactory usage prints the same page, and --json keeps the fields it had', { skip: process.platform === 'win32' }, () => {
  const top = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'of-print-')));
  const records = path.join(top, '.claude', 'projects', 'p');
  fs.mkdirSync(records, { recursive: true });
  const line = (id, daysAgo) => JSON.stringify({ type: 'assistant', cwd: path.join(top, 'notes'), timestamp: new Date(Date.now() - daysAgo * 24 * HOUR).toISOString(), message: { id, model: 'opus', usage: { input_tokens: 10, cache_read_input_tokens: 100, output_tokens: 5 } } });
  fs.writeFileSync(path.join(records, 'a.jsonl'), `${line('a', 0)}\n${line('b', 20)}\n`);
  const bin = path.join(top, 'bin'); // an agent that says nothing of its plan
  fs.mkdirSync(bin); fs.writeFileSync(path.join(bin, 'claude'), '#!/bin/sh\nexit 0\n', { mode: 0o755 });
  const { CLAUDE_CONFIG_DIR: _, ...env } = process.env;
  const cli = fileURLToPath(new URL('../src/cli.mjs', import.meta.url));
  const run = (...args) => spawnSync(process.execPath, [cli, 'usage', ...args], { encoding: 'utf8', cwd: top, env: { ...env, HOME: top, PATH: bin, OPENFACTORY_HOME: path.join(top, 'home') } });
  const week = JSON.parse(run('--json').stdout);
  assert.deepEqual([week.version, week.days, week.accounts.length, week.accounts[0].days.length], [1, 7, 1, 1]);
  const { day: when, hours, ...rest } = week.accounts[0].days[0];
  assert.deepEqual([hours.length, hours.reduce((n, v) => n + v, 0)], [24, 15]);
  assert.match(when, /^\d{4}-\d\d-\d\d$/);
  assert.deepEqual(rest, { tokens: 115, written: 5, models: { opus: 115 }, split: { opus: [15, 100] }, folders: { notes: [15, 100] } });
  assert.equal(JSON.parse(run('--json', '--days', '30').stdout).accounts[0].days.length, 2);
  assert.match(run('--days', '30').stdout, /Tokens, last 30 days\n30 new and 200 from the cache/);
  assert.match(run('--days', '9').stderr, /7 or 30/);
  assert.match(run('--all').stderr, /only --json and --days/);
});


test('the Usage page identifies worker-provided counts and missing measurements', () => {
  const a = { name: 'local-worker', agent: null, state: 'unknown', limits: [], used: {
    source: 'worker', incomplete: true, days: [day(span[59], 120, 400, 'local-model', 'translation')]
  } };
  const out = text({ accounts: [a] });
  assert.match(out, /local-model/);
  assert.match(out, /translation/);
  assert.match(out, /counts they supplied in a local file/);
  assert.match(out, /did not report token counts/);
});

test('the accounts stand as cards, and one that does not say what was used each day gets no curve', () => {
  const days = lastDays(7, now).map((day, i) => ({ day, tokens: i * 1000, written: 1, split: { opus: [i * 1000, 0] }, folders: {} }));
  const a = (name, agent, more) => ({ name, agent, title: agent, state: 'in', chats: true, limits: [five(40, iso(2))], past: [], readings: [], env: {}, at: now, ...more });
  const state = { factories: [], view: 'accounts', at: 0, line: 0, now, accounts: [a('claude-code', 'claude-code', { used: { days } }), a('grok', 'grok')], held: [{ agent: 'claude-code', name: 'studio', home: '/h/.claude-studio', who: 'studio@x.example', same: 's' }], missing: [], chats: [], status: {} };
  const text = (line, width = 132) => frame({ ...state, line }, { width, height: 60 }).map(plain).join('\n');
  assert.match(text(0), /[\u2801-\u28ff][^]*21K new tokens in 7 days[^]*does not say what was used each day[^]*40% of 5 hours[^]*Found on this computer[^]*studio/);
  assert.doesNotMatch(text(0), /Already signed in on this computer/, 'it is offered once');
  assert.match(text(2), /Enter[^\n]*adds it/);
  assert.equal(choices({ ...state, line: 2 })[2].act.take.length, 1);
  for (const height of [22, 26, 30]) assert.match(frame({ ...state, line: 2 }, { width: 132, height }).map(plain).join('\n'), /adds it/, 'the chosen card is in the window');
  assert.match(text(0, 80), /Already signed in on this computer/, 'a narrow window keeps the list');
});

test('at this pace: a mark where a plan runs out, and nothing said too early', () => {
  const a = (name, readings) => ({ name, agent: 'claude-code', title: 'Claude', state: 'in', limits: [five(70, iso(3))], readings, at: now });
  const out = plain(usagePage({ accounts: [a('claude-code', [read(1.5, 20, iso(3)), read(1, 40, iso(3))]), a('work', [])], now }, 110).join('\n'));
  const used = { ...a('codex', []), agent: 'codex', title: 'Codex', limits: [five(100, iso(1)), { title: 'This week', used: 40, resets: iso(90), main: true }] };
  assert.match(plain(usagePage({ accounts: [used], now }, 110).join('\n')), /At this pace[^]*ChatGPT[^\n]*used up, back in 1 h/);
  assert.match(out, /At this pace, an estimate[^]*●[^\n]*runs out in[^]*work[^\n]*too early to say/);
});

test('hour by hour names only the AI that tells the time, and leaves the hours to come empty', () => {
  const day = lastDays(1, now)[0]; const hours = Array(24).fill(0); hours[9] = 5000;
  const claude = { name: 'claude-code', agent: 'claude-code', limits: [], used: { days: [{ day, tokens: 5000, written: 1, split: { opus: [5000, 0] }, folders: {}, hours }] } };
  const codex = { name: 'codex', agent: 'codex', limits: [], used: { days: [{ day, tokens: 9000, written: 1 }] } };
  assert.match(plain(usagePage({ accounts: [claude, codex], now }, 110).join('\n')), /Claude, hour by hour[^]*Most in one hour: 5K new tokens, today from 9:00/);
  assert.doesNotMatch(plain(usagePage({ accounts: [codex], now }, 110).join('\n')), /hour by hour/);
});
