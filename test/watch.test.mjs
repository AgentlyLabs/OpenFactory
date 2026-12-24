import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { limitProblem, watch } from '../src/watch.mjs';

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
