import './tmp.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile, spawnSync } from 'node:child_process';
import { fromServer } from '../src/accounts.mjs';
import { count, countedBefore, lastDays, many, named, sumOf, workerUsage, usage } from '../src/usage.mjs';

const now = new Date(2026, 11, 26, 15).getTime();
const at = (daysAgo) => new Date(2026, 11, 26 - daysAgo, 12).toISOString();
const answer = (id, daysAgo, model = 'opus', n = 10) => JSON.stringify({ type: 'assistant', timestamp: at(daysAgo), message: { id, model, usage: { input_tokens: n, cache_creation_input_tokens: 5, cache_read_input_tokens: 100, output_tokens: 7 }, content: [{ type: 'text', text: 'a secret plan' }] } });
const spot = () => { const top = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'of-usage-'))); process.env.OPENFACTORY_HOME = path.join(top, 'home'); fs.mkdirSync(path.join(top, 'projects', 'p'), { recursive: true }); return { top, dir: path.join(top, 'projects') }; };
// The counts of a day: [new, from the cache, written, answers] for each project and model.
const all = (days) => Object.values(days).flatMap((d) => Object.values(d)).flatMap((d) => Object.values(d)).reduce((n, m) => n + m[3], 0);

const simple = (o) => JSON.parse(JSON.stringify(o));
test('each answer counts once, whatever repeats it, and the next pass reads only what is new', () => {
  const { top, dir } = spot();
  const file = path.join(dir, 'p', 'one.jsonl');
  fs.writeFileSync(file, `${answer('a', 1)}\n${answer('a', 1)}\n${answer('b', 0)}\nnot json\n${JSON.stringify({ type: 'user', message: {} })}\n${answer('old', 70)}\n${answer('c', 0).slice(0, 60)}`);
  fs.writeFileSync(path.join(dir, 'p', 'goes-on.jsonl'), `${answer('a', 1)}\n${answer('d', 0, 'haiku')}\n`);
  const one = count('claude', dir, { now });
  const [before, today] = lastDays(2, now);
  assert.deepEqual(Object.keys(one.days).sort(), [before, today]);
  assert.deepEqual(simple(one.days[before]), { '': { opus: [15, 100, 7, 1] } });
  assert.deepEqual([one.days[today][''].opus[3], one.days[today][''].haiku[3], one.partial], [1, 1, false]);
  // The half line is finished, and one more comes.
  fs.appendFileSync(file, `${answer('c', 0).slice(60)}\n${answer('e', 0)}\n`);
  assert.equal(all(count('claude', dir, { now }).days), 5);
  assert.equal(all(count('claude', dir, { now }).days), 5);
  const kept = fs.readdirSync(path.join(top, 'home', 'counts'));
  assert.equal(kept.length, 1);
  for (const f of ['counts.json', 'days.json']) assert.doesNotMatch(fs.readFileSync(path.join(top, 'home', 'counts', kept[0], f), 'utf8'), /secret/);
  // Another folder is another sign-in, and a name that begins the same is another account.
  assert.equal(all(count('claude', path.join(top, 'none'), { now }).days), 0);
  count('claude-b', dir, { now });
  assert.equal(fs.readdirSync(path.join(top, 'home', 'counts')).length, 2);
});

test('the hours of a day add up to its new tokens, also when an answer goes on later or the next pass adds to it', () => {
  const { dir } = spot(); const file = path.join(dir, 'p', 'one.jsonl');
  const line = (id, hour, out) => JSON.stringify({ type: 'assistant', timestamp: new Date(2026, 11, 26, hour).toISOString(), message: { id, model: 'opus', usage: { input_tokens: 10, cache_read_input_tokens: 100, output_tokens: out } } });
  fs.writeFileSync(file, `${line('a', 9, 5)}\n${line('a', 9, 8)}\n${line('b', 14, 1)}\n`);
  count('claude', dir, { now });
  fs.appendFileSync(file, `${line('c', 14, 2)}\n`);
  const today = count('claude', dir, { now }).by.at(-1);
  assert.deepEqual(today.hours.flatMap((v, h) => (v ? [[h, v]] : [])), [[9, 18], [14, 23]]);
  assert.equal(today.hours.reduce((n, v) => n + v, 0), Object.values(today.split).reduce((n, v) => n + v[0], 0));
  // An answer that goes on after midnight stays in the last hour of the day it began.
  const over = (day, hour, out) => JSON.stringify({ type: 'assistant', timestamp: new Date(2026, 11, day, hour, 1).toISOString(), message: { id: 'n', model: 'opus', usage: { input_tokens: 1, output_tokens: out } } });
  fs.appendFileSync(file, `${over(24, 23, 1)}\n${over(25, 0, 9)}\n`);
  assert.deepEqual(count('claude', dir, { now }).by.find((d) => d.day.endsWith('-24')).hours.flatMap((v, h) => (v ? [[h, v]] : [])), [[23, 10]]);
  assert.deepEqual(sumOf({ days: [today] }, 7, now).hours.map(Boolean), [false, false, false, false, false, false, true]);
});

test('a pass that runs out of time says so, and the next ones bring the rest', () => {
  const { dir } = spot();
  for (let i = 0; i < 4; i += 1) fs.writeFileSync(path.join(dir, 'p', `${i}.jsonl`), `${answer(`x${i}`, 0)}\n`);
  assert.equal(count('claude', dir, { now, ms: -1 }).partial, true);
  let last;
  for (let i = 0; i < 5; i += 1) last = count('claude', dir, { now });
  assert.deepEqual([all(last.days), last.partial], [4, false]);
});

test('a longer count for the same answer, a line that is far too long and a date nobody can read do no harm', () => {
  const { top, dir } = spot();
  const line = (id, out, when = at(0)) => JSON.stringify({ type: 'assistant', timestamp: when, message: { id, model: 'opus', usage: { input_tokens: 1, output_tokens: out } } });
  const file = path.join(dir, 'p', 'one.jsonl');
  fs.writeFileSync(file, `${line('a', 3)}\n${line('bad', 5, 'never')}\n${JSON.stringify({ type: 'user', text: 'x'.repeat(40_000_000) })}\n${line('b', 10)}\n`);
  const today = lastDays(1, now)[0];
  assert.deepEqual(simple(count('claude', dir, { now }).days), { [today]: { '': { opus: [2, 0, 13, 2] } } });
  fs.appendFileSync(file, `${line('a', 900)}\n`);
  assert.equal(count('claude', dir, { now }).days[today][''].opus[2], 910);
  // Another window writes the newest counts at this moment: the ones before it still stand, and its own are left alone.
  fs.mkdirSync(path.join(top, 'home', 'counts', `claude.v4.${now + 50}`));
  assert.equal(count('claude', dir, { now: now + 10 }).days[today][''].opus[2], 910);
  assert.ok(fs.existsSync(path.join(top, 'home', 'counts', `claude.v4.${now + 50}`)));
});

test('Codex says its limits and its days, and one that started again says nothing about now', () => {
  const r = fromServer({ now, rate: { rateLimits: { planType: 'plus', primary: { usedPercent: 40, windowDurationMins: 300, resetsAt: now / 1000 + 60 }, secondary: { usedPercent: 90, windowDurationMins: 10_080, resetsAt: now / 1000 - 60 } } }, days: { dailyUsageBuckets: [{ startDate: '2026-12-26', tokens: 5 }, { startDate: 'x', tokens: 1 }] } });
  assert.deepEqual([r.plan, r.limits.map((l) => [l.title, l.used]), r.used], ['Plus', [['Now, 5 hours', 40]], { days: [{ day: '2026-12-26', tokens: 5 }] }]);
  assert.equal(fromServer({ rate: {}, now }), null);
  assert.equal(fromServer({ rate: { rateLimits: {} }, days: {}, now }).used, null);
});

test('counts of the form before this one are neither read nor added to, and go once nothing renews them', () => {
  const { top, dir } = spot();
  fs.writeFileSync(path.join(dir, 'p', 'one.jsonl'), `${answer('a', 0)}\n`);
  const counts = path.join(top, 'home', 'counts');
  const old = (stamp) => { fs.mkdirSync(path.join(counts, `claude.${stamp}`), { recursive: true }); fs.writeFileSync(path.join(counts, `claude.${stamp}`, 'counts.json'), JSON.stringify({ version: 2, dir, files: { [path.join(dir, 'p', 'one.jsonl')]: 9e9 }, days: { [lastDays(1, now)[0]]: { opus: { read: 9, again: 9, written: 9, answers: 9 } } }, seen: {} })); };
  old(now - 1000); old(now - 8 * 86_400_000); old(`v3.${now - 2000}`); old(`v3.${now - 8 * 86_400_000}`);
  assert.equal(all(count('claude', dir, { now }).days), 1);
  assert.deepEqual(fs.readdirSync(counts).sort(), [`claude.${now - 1000}`, `claude.v3.${now - 2000}`, `claude.v4.${now}`]);
});

test('new tokens and tokens from the cache stand apart, by model and by project, and what was counted is there at once the next time', () => {
  const { top, dir } = spot();
  const line = (id, cwd, model) => JSON.stringify({ ...JSON.parse(answer(id, 0, model)), cwd });
  const [a, b] = [path.join(top, 'x', 'app'), path.join(top, 'y', 'app')];
  const lost = JSON.parse(answer('n', 0)); delete lost.message.model;
  fs.writeFileSync(path.join(dir, 'p', 'one.jsonl'), `${[line('1', a, 'opus'), line('2', a, 'haiku'), line('3', b, 'opus'), JSON.stringify(lost)].join('\n')}\n`);
  assert.equal(countedBefore('claude'), null);
  const { by } = count('claude', dir, { now });
  assert.deepEqual(simple(by[0].split), { opus: [44, 200], haiku: [22, 100], 'not said': [22, 100] });
  assert.deepEqual(simple(by[0].folders), { 'x/app': [44, 200], 'y/app': [22, 100], '': [22, 100] });
  assert.deepEqual([by[0].tokens, by[0].written, by[0].models.opus], [4 * 122, 28, 244]); // the fields a script knew before
  assert.deepEqual(countedBefore('claude'), { name: 'claude', partial: false, at: now, days: simple(by) });
  const s = sumOf({ days: by }, 7, now);
  assert.deepEqual([s.split, s.fresh, s.again, s.today, s.before, s.models[0]], [true, 88, 400, 88, 0, ['opus', [44, 200]]]);
  assert.deepEqual([...named(['/a/one', '/b/one', '/c/two']).values()], ['a/one', 'b/one', 'two']);
});

test('two windows that count at the same time both come to the same number', async () => {
  const { top, dir } = spot();
  for (let i = 0; i < 30; i += 1) fs.writeFileSync(path.join(dir, 'p', `${i}.jsonl`), `${answer(`x${i}`, i % 3)}\n`);
  const code = `import('${new URL('../src/usage.mjs', import.meta.url)}').then(({ count }) => { const d = count('claude', process.argv[1], { now: ${now} }); console.log(d.by.reduce((n, x) => n + x.tokens, 0)); })`;
  const go = () => new Promise((done) => { execFile(process.execPath, ['--input-type=module', '-e', code, dir], { env: { ...process.env, OPENFACTORY_HOME: path.join(top, 'home') } }, (e, out) => done(e ? String(e) : out.trim())); });
  assert.deepEqual(await Promise.all([go(), go()]), ['3660', '3660']);
  assert.equal(all(count('claude', dir, { now }).days), 30);
});

test('days follow the clock on the wall, also over the night it is moved', () => {
  const code = `import('${new URL('../src/usage.mjs', import.meta.url)}').then(({ lastDays, sumOf }) => { const now = Date.parse('2026-11-03T04:30:00Z'); console.log(JSON.stringify([lastDays(4, now), sumOf({ days: lastDays(4, now).map((day) => ({ day, tokens: 1, written: 0 })) }, 4, now).days])); })`;
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', code], { env: { ...process.env, TZ: 'America/New_York' }, encoding: 'utf8' });
  assert.deepEqual(JSON.parse(r.stdout), [['2026-10-30', '2026-10-31', '2026-11-01', '2026-11-02'], [1, 1, 1, 1]]); // 1 November has 25 hours there
});

test('many() says a number in a few signs', () => assert.deepEqual([999, 1500, 2.5e6, 380e6, 3.2e9].map(many), ['999', '2K', '2.5M', '380M', '3.2B']));

test('a project or a model with the name of something every object has is counted like any other', () => {
  const s = sumOf({ days: [{ day: '2026-12-26', tokens: 3, written: 1, split: JSON.parse('{"constructor":[1,0],"__proto__":[2,0]}'), folders: { toString: [3, 0] } }] }, 7, Date.parse('2026-12-26T12:00:00'));
  assert.deepEqual([s.models, s.folders], [[['__proto__', [2, 0]], ['constructor', [1, 0]]], [['toString', [3, 0]]]]);
});


test('a custom worker supplies its own local snapshot by day, model and project', () => {
  const { top } = spot();
  const home = path.join(top, 'home');
  const dir = path.join(home, 'usage');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(home, 'workers.json'), JSON.stringify({ workers: [
    { name: 'local-worker', command: process.execPath, run: { builder: ['{task}'], reviewer: ['{task}'] } }
  ] }));
  const today = lastDays(1, now)[0];
  const file = path.join(dir, 'local-worker.json');
  const row = (model, project, input, cached, output, day = today) => ({ day, model, project, input, cached, output });
  const put = (...days) => fs.writeFileSync(file, JSON.stringify({ version: 1, incomplete: true, days }));
  put(row('local-model', 'translations', 10, 20, 5), row('constructor', 'notes', 2, 3, 1),
      row('old', 'notes', 999, 0, 1, lastDays(61, now)[0]));
  const a = usage({ now }).find((x) => x.name === 'local-worker');
  assert.equal(a.source, 'worker');
  assert.equal(a.incomplete, true);
  assert.deepEqual(simple(a.days), [{ day: today, tokens: 41, written: 6,
    models: { 'local-model': 35, constructor: 6 }, split: { 'local-model': [15, 20], constructor: [3, 3] },
    folders: { translations: [15, 20], notes: [3, 3] } }]);
  assert.deepEqual(usage({ now }).find((x) => x.name === 'local-worker'), a); // no double-count
  put(row('local-model', 'translations', 12, 30, 6));
  assert.equal(workerUsage('local-worker', now).days[0].tokens, 48);
  fs.unlinkSync(file);
  assert.deepEqual(usage({ now }).find((x) => x.name === 'local-worker'), { name: 'local-worker', days: [] });
});

test('bad, too large, duplicate or secret-like custom snapshots supply no counts', () => {
  const { top } = spot();
  const dir = path.join(top, 'home', 'usage');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'local-worker.json');
  const row = { day: lastDays(1, now)[0], model: 'local-model', project: 'notes', input: 1, cached: 0, output: 1 };
  for (const data of ['{', JSON.stringify({ version: 2, days: [row] }), JSON.stringify({ version: 1, days: [row, row] }),
    JSON.stringify({ version: 1, days: [{ ...row, input: -1 }] }),
    JSON.stringify({ version: 1, days: [{ ...row, output: '1' }] }),
    JSON.stringify({ version: 1, days: [{ ...row, day: '2026-02-30' }] }),
    JSON.stringify({ version: 1, days: [{ ...row, day: '2026-12-27' }] }),
    JSON.stringify({ version: 1, days: [{ ...row, model: 'sk-' + 'a'.repeat(40) }] }),
    JSON.stringify({ version: 1, days: [{ ...row, project: 'line\ncontrol' }] }), ' '.repeat((1 << 20) + 1)]) {
    fs.writeFileSync(file, data);
    assert.equal(workerUsage('local-worker', now), null);
  }
  assert.equal(workerUsage('../local-worker', now), null);
  fs.unlinkSync(file);
  fs.mkdirSync(file);
  assert.equal(workerUsage('local-worker', now), null);
});

test('a custom snapshot symlink is not followed', { skip: process.platform === 'win32' }, () => {
  const { top } = spot();
  const dir = path.join(top, 'home', 'usage');
  fs.mkdirSync(dir, { recursive: true });
  const other = path.join(top, 'outside.json');
  fs.writeFileSync(other, JSON.stringify({ version: 1, days: [] }));
  fs.symlinkSync(other, path.join(dir, 'local-worker.json'));
  assert.equal(workerUsage('local-worker', now), null);
  fs.unlinkSync(path.join(dir, 'local-worker.json'));
  fs.linkSync(other, path.join(dir, 'local-worker.json'));
  assert.equal(workerUsage('local-worker', now), null);
  fs.unlinkSync(path.join(dir, 'local-worker.json'));
  fs.rmdirSync(dir);
  fs.symlinkSync(top, dir);
  fs.writeFileSync(path.join(top, 'local-worker.json'), JSON.stringify({ version: 1, days: [] }));
  assert.equal(workerUsage('local-worker', now), null);
});


test('the public usage CLI reads only the declared custom worker snapshot', () => {
  const { top } = spot();
  const home = path.join(top, 'home');
  const dir = path.join(home, 'usage');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(home, 'workers.json'), JSON.stringify({ workers: [
    { name: 'local-worker', command: process.execPath, run: { builder: ['{task}'], reviewer: ['{task}'] } },
    { name: 'claude', agent: 'claude-code', command: process.execPath }
  ] }));
  const snap = { version: 1, incomplete: true, days: [{ day: lastDays(1)[0], model: 'local', project: 'notes', input: 3, cached: 4, output: 5 }] };
  for (const name of ['local-worker', 'not-listed', 'claude']) fs.writeFileSync(path.join(dir, name + '.json'), JSON.stringify(snap));
  const cli = new URL('../src/cli.mjs', import.meta.url);
  const call = (...args) => spawnSync(process.execPath, [fileURLToPath(cli), 'usage', ...args], {
    cwd: top, env: { ...process.env, HOME: top, USERPROFILE: top, CLAUDE_CONFIG_DIR: path.join(top, 'no-records'), OPENFACTORY_HOME: home }, encoding: 'utf8'
  });
  const r = call('--json');
  assert.equal(r.status, 0, r.stderr);
  const accounts = JSON.parse(r.stdout).accounts;
  assert.deepEqual(accounts.map((a) => a.name), ['local-worker']);
  assert.equal(accounts[0].days[0].tokens, 12);
  assert.equal(accounts[0].incomplete, true);
  fs.unlinkSync(path.join(dir, 'local-worker.json'));
  assert.deepEqual(JSON.parse(call('--json').stdout).accounts, [{ name: 'local-worker', days: [] }]);
});
