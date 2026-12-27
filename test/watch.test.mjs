import './tmp.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { counted } from '../src/pace.mjs';
import { COUNTED, limitProblem, toWatch, watch } from '../src/watch.mjs';

const now = Date.parse('2026-12-24T12:00:00Z');
const limit = { title: 'Slowest tenth of small test runs waits', max: 5, unit: 'min', why: 'an agent stands still' };
const one = (l, ...facts) => watch({ wait: l }, facts, now)[0].state;

test('a number over its limit, an old one and a missing one are never fine', () => {
  assert.equal(one(limit, { id: 'wait', value: 5, at: '2026-12-24T11:00:00Z' }), 'ok');
  assert.equal(one(limit, { id: 'wait', value: 5.1, at: '2026-12-24T11:00:00Z' }), 'over');
  assert.equal(one({ ...limit, max: undefined, min: 90 }, { id: 'wait', value: 80, at: '2026-12-24T11:00:00Z' }), 'over');
  assert.equal(one(limit, { id: 'wait', value: 1, at: '2026-12-23T11:00:00Z' }), 'old');
  assert.equal(one({ ...limit, hours: 48 }, { id: 'wait', value: 1, at: '2026-12-23T11:00:00Z' }), 'ok');
  assert.equal(one(limit), 'none');
  for (const bad of [{ id: 'wait', value: '1', at: '2026-12-24T11:00:00Z' }, { id: 'wait', value: 1 }, { id: 'wait', value: 1, at: '2027-01-01T00:00:00Z' }, null]) assert.equal(one(limit, bad), 'none', JSON.stringify(bad));
});

test('the newest number counts, wherever it stands in the file', () => {
  const [a, b] = [{ id: 'wait', value: 9, at: '2026-12-24T11:00:00Z' }, { id: 'wait', value: 1, at: '2026-12-24T10:00:00Z' }];
  assert.equal(one(limit, a, b), 'over');
  assert.equal(one(limit, b, a), 'over');
});

test('a limit says what, how much and why', () => {
  assert.equal(limitProblem(limit), null);
  for (const bad of [null, {}, { ...limit, title: ' ' }, { ...limit, why: '' }, { ...limit, max: '5' }, { ...limit, min: 1 }, { ...limit, hours: 0 }]) assert.ok(limitProblem(bad), JSON.stringify(bad));
});

test('watch compares two files, exits 1 when a number needs a look, and writes nothing', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'of-watch-'));
  const run = (...args) => spawnSync(process.execPath, [fileURLToPath(new URL('../src/cli.mjs', import.meta.url)), 'watch', dir, ...args], { encoding: 'utf8' });
  const file = path.join(dir, 'facts.json');
  const say = (value) => fs.writeFileSync(file, JSON.stringify({ facts: [{ id: 'wait', value, at: new Date().toISOString(), note: '12 runs waited' }] }));
  say(39.2);
  assert.equal(run('--facts', file).status, 2, 'no limits yet');
  fs.writeFileSync(path.join(dir, '.openfactory.json'), JSON.stringify({ watch: { wait: limit } }));
  const over = run('--facts', file);
  assert.equal(over.status, 1);
  assert.match(over.stdout, /✗ Slowest tenth of small test runs waits: 39\.2 min {2}\(at most 5 min\)\n {6}12 runs waited\n {6}Why it matters: an agent stands still/);
  say(3);
  const ok = run('--facts', file, '--json');
  assert.equal(ok.status, 0);
  assert.equal(JSON.parse(ok.stdout).rows[0].state, 'ok');
  assert.equal(run().status, 2);
  assert.equal(run('--facts', path.join(dir, 'none.json')).status, 2);
  assert.deepEqual(fs.readdirSync(dir).sort(), ['.openfactory.json', 'facts.json']);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('a number from too few cases is open, never fine', () => {
  const at = new Date().toISOString();
  const [n] = watch({ w: { title: 'Wait', max: 5, unit: 'min', why: 'agents stand still' } }, [{ id: 'w', value: 1, at, enough: false }]);
  assert.equal(n.state, 'few');
  assert.match(toWatch([n], { name: 'x' }), /1 of 1 numbers need a look[^]*too few cases/);
});

test('three numbers are counted from Git, and too few changes are never judged', () => {
  const limits = JSON.parse(fs.readFileSync(new URL('../factories/software/limits.json', import.meta.url), 'utf8')).watch;
  assert.deepEqual(Object.values(limits).map((l) => [l.from, limitProblem(l)]), [['repairs', null], ['taken-back', null]]);
  limits['to-land'] = { ...limit, from: 'to-land' };
  assert.deepEqual(Object.values(limits).map((l) => l.from).sort(), [...COUNTED].sort());
  assert.match(limitProblem({ ...limit, from: 'magic' }), /"from" that is none of/);
  const p = (more) => ({ partial: false, now: { shipped: 10, timed: 5, hours: 3, repairs: 6, undone: 0, ...more } });
  const states = (x) => watch(limits, counted(limits, x, now), now).map((r) => r.state);
  assert.deepEqual(states(p()), ['over', 'ok', 'ok']);
  assert.deepEqual(states(p({ shipped: 4, timed: 4, repairs: 0 })), ['few', 'few', 'few']);
  assert.deepEqual(states({ ...p(), partial: true }), ['few', 'few', 'few']);
  assert.deepEqual(states(p({ hours: null })), ['over', 'ok', 'none']);
  assert.deepEqual(states(p({ timed: 1, hours: 96 })), ['over', 'ok', 'few']);
  assert.deepEqual(states(null), ['none', 'none', 'none']);
  assert.deepEqual(counted({ wait: limit }, p(), now), []);
});
