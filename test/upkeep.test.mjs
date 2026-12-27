import './tmp.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { AGENT_DAYS, ANSWER_DAYS, upkeep } from '../scripts/upkeep.mjs';
import { ROOT } from './helpers.mjs';

const START = Date.parse('2026-01-01T00:00:00Z');
const later = (days) => START + days * 86_400_000;

function project(t, { agent = 'Checked against\nhttps://example.com/docs on 2026-01-01.', on = '2026-01-01' } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'openfactory-upkeep-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, 'agents'));
  fs.writeFileSync(path.join(root, 'agents/one.md'), `# One\n\n${agent}\n`);
  fs.writeFileSync(path.join(root, '.openfactory.json'), JSON.stringify({ answers: { tools: { skip: 'Nothing runs anywhere', on } } }));
  return root;
}

test('upkeep names an agent file once its facts are old, and an answer a month before it runs out', (t) => {
  const root = project(t);
  assert.deepEqual(upkeep(root, later(AGENT_DAYS)), []);
  assert.match(upkeep(root, later(AGENT_DAYS + 1)).join('\n'), /^agents\/one\.md was last checked on 2026-01-01\.[^\n]*$/);
  assert.equal(ANSWER_DAYS, 150);
  assert.match(upkeep(root, later(ANSWER_DAYS + 1)).at(-1), /^\.openfactory\.json: the answer for tools is from 2026-01-01\./);
});

test('upkeep names a day that is missing or no day', (t) => {
  assert.equal(upkeep(project(t, { agent: 'No date.' }), START).length, 1);
  assert.equal(upkeep(project(t, { agent: 'Checked against https://example.com on 2026-13-45.' }), START).length, 1);
  assert.equal(upkeep(project(t, { on: '2026-13-45' }), START).length, 1);
});

test('upkeep can read the day in every agent file of this repo', () => {
  assert.deepEqual(upkeep(ROOT, START).filter((l) => l.includes("doesn't say when")), []);
});
