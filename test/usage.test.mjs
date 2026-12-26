import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fromServer } from '../src/accounts.mjs';
import { plain, size } from '../src/draw.mjs';
import { press } from '../src/open.mjs';
import { choices, frame, page } from '../src/screen.mjs';
import { count, lastDays, many, sumOf } from '../src/usage.mjs';

const now = new Date(2026, 11, 26, 15).getTime();
const at = (daysAgo) => new Date(2026, 11, 26 - daysAgo, 12).toISOString();
const answer = (id, daysAgo, model = 'opus', n = 10) => JSON.stringify({ type: 'assistant', timestamp: at(daysAgo), message: { id, model, usage: { input_tokens: n, cache_creation_input_tokens: 5, cache_read_input_tokens: 100, output_tokens: 7 }, content: [{ type: 'text', text: 'a secret plan' }] } });
const spot = () => { const top = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'of-usage-'))); process.env.OPENFACTORY_HOME = path.join(top, 'home'); fs.mkdirSync(path.join(top, 'projects', 'p'), { recursive: true }); return { top, dir: path.join(top, 'projects') }; };
const all = (days) => Object.values(days).flatMap((d) => Object.values(d)).reduce((n, m) => n + m.answers, 0);

test('each answer counts once, whatever repeats it, and the next pass reads only what is new', () => {
  const { top, dir } = spot();
  const file = path.join(dir, 'p', 'one.jsonl');
  fs.writeFileSync(file, `${answer('a', 1)}\n${answer('a', 1)}\n${answer('b', 0)}\nnot json\n${JSON.stringify({ type: 'user', message: {} })}\n${answer('old', 40)}\n${answer('c', 0).slice(0, 60)}`);
  fs.writeFileSync(path.join(dir, 'p', 'goes-on.jsonl'), `${answer('a', 1)}\n${answer('d', 0, 'haiku')}\n`);
  const one = count('claude', dir, { now });
  const [before, today] = lastDays(2, now);
  assert.deepEqual(Object.keys(one.days).sort(), [before, today]);
  assert.deepEqual(one.days[before], { opus: { read: 15, again: 100, written: 7, answers: 1 } });
  assert.deepEqual([one.days[today].opus.answers, one.days[today].haiku.answers, one.partial], [1, 1, false]);
  // The half line is finished, and one more comes.
  fs.appendFileSync(file, `${answer('c', 0).slice(60)}\n${answer('e', 0)}\n`);
  assert.equal(all(count('claude', dir, { now }).days), 5);
  assert.equal(all(count('claude', dir, { now }).days), 5);
  const kept = fs.readdirSync(path.join(top, 'home', 'counts'));
  assert.equal(kept.length, 1);
  assert.doesNotMatch(fs.readFileSync(path.join(top, 'home', 'counts', kept[0], 'counts.json'), 'utf8'), /secret/);
  // Another folder is another sign-in, and a name that begins the same is another account.
  assert.equal(all(count('claude', path.join(top, 'none'), { now }).days), 0);
  count('claude-b', dir, { now });
  assert.equal(fs.readdirSync(path.join(top, 'home', 'counts')).length, 2);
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
  assert.deepEqual(count('claude', dir, { now }).days, { [today]: { opus: { read: 2, again: 0, written: 13, answers: 2 } } });
  fs.appendFileSync(file, `${line('a', 900)}\n`);
  assert.equal(count('claude', dir, { now }).days[today].opus.written, 910);
  // Another window writes the newest counts at this moment: the ones before it still stand, and its own are left alone.
  fs.mkdirSync(path.join(top, 'home', 'counts', `claude.${now + 50}`));
  assert.equal(count('claude', dir, { now: now + 10 }).days[today].opus.written, 910);
  assert.ok(fs.existsSync(path.join(top, 'home', 'counts', `claude.${now + 50}`)));
});

test('Codex says its limits and its days, and one that started again says nothing about now', () => {
  const r = fromServer({ now, rate: { rateLimits: { planType: 'plus', primary: { usedPercent: 40, windowDurationMins: 300, resetsAt: now / 1000 + 60 }, secondary: { usedPercent: 90, windowDurationMins: 10_080, resetsAt: now / 1000 - 60 } } }, days: { dailyUsageBuckets: [{ startDate: '2026-12-26', tokens: 5 }, { startDate: 'x', tokens: 1 }] } });
  assert.deepEqual([r.plan, r.limits.map((l) => [l.title, l.used]), r.used], ['Plus', [['Now, 5 hours', 40]], { days: [{ day: '2026-12-26', tokens: 5 }] }]);
  assert.equal(fromServer({ rate: {}, now }), null);
  assert.equal(fromServer({ rate: { rateLimits: {} }, days: {}, now }).used, null);
});

test('the accounts page compares every account that says what it used, and fits every window', () => {
  const [d6, , , , , d1, d0] = lastDays(7, now);
  const accounts = [{ name: 'claude-code', agent: 'claude-code', title: 'Claude Code', state: 'in', limits: [], used: { days: [{ day: d6, tokens: 1e6, written: 10, models: { opus: 1e6 } }, { day: d0, tokens: 3e6, written: 5, models: { opus: 2e6, haiku: 1e6 } }] } },
    { name: 'codex', agent: 'codex', title: 'Codex', state: 'in', limits: [], used: { days: [{ day: d1, tokens: 5e5 }] } }, { name: 'grok-build', agent: 'grok-build', title: 'Grok Build', state: 'unknown', limits: [] }];
  assert.deepEqual([sumOf(accounts[0].used, 7, now).tokens, sumOf(accounts[0].used, 7, now).models[0], sumOf(accounts[2].used, 7, now)], [4e6, ['opus', 3e6], null]);
  const state = { factories: [], at: 0, status: {}, view: 'accounts', chats: [], accounts, now };
  // In a low window one key leads to them.
  assert.match(frame(state, { width: 132, height: 38 }).map(plain).join('\n'), /s statistics/);
  const there = press({ ...state, from: 0, line: 0 }, 's', { high: 16, long: page(state, 100, 24).length });
  assert.match(frame({ ...state, ...there }, { width: 100, height: 24 }).map(plain).join('\n'), /By model/);
  const out = frame(state, { width: 132, height: 60 }).map(plain).join('\n');
  for (const part of [/Last 7 days, in tokens/, /4\.5M in all, 3\.0M today/, /By model/, /opus .*3\.0M/, /haiku .*1\.0M/]) assert.match(out, part);
  assert.match(JSON.stringify(choices(state)[0].parts), /4\.0M tokens, 3\.0M of them today/);
  for (const [width, height] of [[60, 14], [80, 24], [100, 30], [220, 60]]) { const f = frame(state, { width, height }); assert.equal(f.length, height); assert.ok(f.every((l) => size(l) <= width)); }
  assert.deepEqual([999, 1500, 2.5e6, 380e6, 3.2e9].map(many), ['999', '2K', '2.5M', '380M', '3.2B']);
});
