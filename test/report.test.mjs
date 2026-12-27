import './tmp.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { audit } from '../src/audit.mjs';
import { history, WEEKS } from '../src/history.mjs';
import { toPage } from '../src/page.mjs';
import { toBoard } from '../src/report.mjs';
import { CLI, complete, pkg, project } from './helpers.mjs';

const TODAY = new Date('2026-12-24T12:00:00Z');
const run = (...a) => spawnSync(process.execPath, [CLI, ...a], { encoding: 'utf8' });

function change(dir, files, message, daysAgo, author = 'Sam') {
  for (const [f, body] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), body); }
  const date = new Date(TODAY - daysAgo * 86_400_000).toISOString();
  spawnSync('git', ['-C', dir, 'add', '-A']);
  const r = spawnSync('git', ['-C', dir, '-c', `user.name=${author}`, '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', 'commit', '-q', '--allow-empty', '-m', message], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date } });
  assert.equal(r.status, 0, r.stderr);
}

function worked() {
  const dir = project({ 'package.json': pkg, 'AGENTS.md': '# Notes\n\n`npm test`' });
  change(dir, {}, 'First version', 200);
  change(dir, { 'a.js': '1' }, 'Add a\n\nCo-Authored-By: Claude Opus <noreply@anthropic.com>', 40);
  change(dir, { 'a.js': '2', 'a.test.js': '2' }, 'Change a\n\nCo-Authored-By: Codex <codex@openai.com>', 10);
  change(dir, { 'a.js': '3' }, 'Revert "Change a"', 3);
  change(dir, { 'README.md': 'x' }, 'Words', 1, 'copilot-swe-agent[bot]');
  return dir;
}

test('the numbers of the work come from the Git history', () => {
  const h = history(worked(), ['AGENTS.md', 'gone.md'], TODAY);
  assert.equal(h.weeks.length, WEEKS);
  assert.equal(h.weeks.reduce((a, b) => a + b), 4, 'the commit of 200 days ago is out');
  assert.equal(h.weeks.at(-1), 2);
  assert.deepEqual(h.recent, { commits: 3, agent: 2, code: 2, tested: 1, undone: 1 });
  assert.deepEqual(h.instructions, [{ file: 'AGENTS.md', days: 200, since: 4 }]);
});

test('a person called like an agent is a person, and a file name in any language counts', () => {
  const dir = project({ 'package.json': pkg });
  change(dir, { 'größe.js': '1', 'größe.test.js': '1' }, 'Add\n\nCo-Authored-By: Claude Dupont <claude@example.com>', 2, 'Devin');
  assert.deepEqual(history(dir, [], TODAY).recent, { commits: 1, agent: 0, code: 1, tested: 1, undone: 0 });
});

test('in a subfolder only its own commits count', () => {
  const dir = project({ 'package.json': pkg });
  change(dir, { 'app/AGENTS.md': 'x' }, 'Add', 9);
  change(dir, { 'other/a.js': '1' }, 'Elsewhere', 5);
  change(dir, { 'app/a.js': '1' }, 'Here', 4);
  assert.deepEqual(history(path.join(dir, 'app'), ['AGENTS.md'], TODAY).instructions, [{ file: 'AGENTS.md', days: 9, since: 1 }]);
});

test('without a commit or without Git there are no numbers, and the report says so', () => {
  assert.equal(history(project({ 'a.js': '' })), null);
  const dir = project({ 'a.js': '' }, { git: false });
  assert.equal(history(dir), null);
  assert.match(run('report', dir).stdout, /Git shows no history here/);
  assert.match(run('report', dir, '--html').stdout, /Git shows no history here/);
});

test('the page stands alone, and a file name cannot put code in it', () => {
  const dir = worked();
  const r = audit(dir);
  r.findings.unshift({ row: 'self-check', level: 'problem', id: 'x', file: '<img src=x onerror=1>', message: '<script>1</script>' });
  const page = toPage(r, history(dir, ['AGENTS.md'], TODAY), { name: '<b>"x"</b>', version: '1', today: TODAY });
  assert.doesNotMatch(page, /<(script|img|b|link|iframe)\b|@import|url\(/);
  assert.match(page, /&lt;script&gt;1&lt;\/script&gt;/);
  assert.match(page, /default-src 'none'/);
  assert.match(page, /1 of 2 commits that change code/);
});

test('the board shows each row, and colours nothing by itself', () => {
  const text = toBoard(audit(project(complete, { remote: true })), null, { name: 'x' });
  assert.match(text, /^x: 9 of 9 rows pass/);
  assert.doesNotMatch(text, /\x1b/);
});

test('command line: each job prints its own steps, and the folder decides when the word does not fit', () => {
  const empty = project({}, { git: false });
  const code = project({ 'package.json': pkg });
  const broken = project({ 'package.json': pkg, 'AGENTS.md': '`npm run gone`' });
  const [NEW, SETUP, FIX] = [/^# Start from an empty folder/m, /^# Set up a project/m, /^# Repair a setup/m];
  assert.match(run('new', empty).stdout, NEW);
  assert.match(run('setup', code).stdout, SETUP);
  assert.match(run('fix', broken).stdout, FIX);
  assert.match(run('setup', empty).stdout, NEW);
  assert.match(run('fix', empty).stdout, NEW);
  assert.match(run('new', code).stdout, SETUP);
  assert.match(run('new', broken).stdout, FIX);
  assert.equal(JSON.parse(run('report', broken, '--json').stdout).history, null);
  assert.equal(run(broken, '--html').status, 2);
  assert.match(run('guide', 'first-job').stdout, /^# The first job/);
});
