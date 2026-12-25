import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { audit } from '../src/audit.mjs';
import { plan } from '../src/base.mjs';
import { readFactory } from '../src/factory.mjs';
import { CLI, pkg, project, row } from './helpers.mjs';

const run = (...args) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8' });
const read = (dir, f) => fs.readFileSync(path.join(dir, f), 'utf8');
const states = (dir) => audit(dir).rows.filter((r) => r.state === 'pass').map((r) => r.id);
const names = (dir) => plan(dir, audit(dir).facts, 'x').map((f) => f.file);

test('one command puts the building blocks in place, whatever the agent does next', () => {
  const dir = project({ 'package.json': pkg, 'package-lock.json': '{}', 'a.js': 'export const a = 1;\n', 'a.test.js': '' }, { remote: true });
  assert.deepEqual(states(dir), []);
  const { status, stdout } = run('setup', dir);
  assert.equal(status, 0);
  assert.match(stdout, /building blocks are in place[\s\S]*0 of 9 before, 6 now[\s\S]*# Set up a project/);
  assert.deepEqual(states(dir), ['instructions', 'safety', 'fresh-copy', 'self-check', 'second-review', 'merge']);
  assert.match(read(dir, '.github/workflows/check.yml'), /run: npm ci\n {6}- run: npm test\n/);
  for (const w of ['feature', 'bug', 'review', 'upkeep']) assert.match(read(dir, `factory/workflows/${w}.md`), /^starts: [\s\S]*^done: [\s\S]*^- Asks: the person/m);
  assert.doesNotMatch(read(dir, 'factory/workflows/upkeep.md'), /\{\{/);
  // What only the project can tell stays open: a line to fill in never passes a row.
  assert.equal(row(audit(dir), 'principles').state, 'fail');
  assert.equal(read(dir, 'a.js'), 'export const a = 1;\n');
  assert.equal(spawnSync('git', ['-C', dir, 'diff', '--name-only'], { encoding: 'utf8' }).stdout, '');
});

test('an empty folder gets them too, and starts in Git', () => {
  const dir = project({}, { git: false });
  assert.match(run('new', dir).stdout, /0 of 9 before, 4 now[\s\S]*# Start from an empty folder/);
  assert.ok(fs.existsSync(path.join(dir, '.git')));
  const before = read(dir, 'AGENTS.md');
  assert.match(before, /^## First job$/m);
  assert.doesNotMatch(before, /\{\{|undefined/);
  // Run again before there is a program: the same steps, and nothing changes.
  assert.match(run('setup', dir).stdout, /# Start from an empty folder/);
  assert.equal(read(dir, 'AGENTS.md'), before);
});

test('the building blocks never replace a file or leave the project', { skip: process.platform === 'win32' && 'links need rights there' }, () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'openfactory-out-'));
  const dir = project({ 'package.json': pkg, 'a.test.js': '', '.gitignore': 'mine\n' });
  fs.symlinkSync(out, path.join(dir, '.github'));
  fs.symlinkSync(path.join(out, 'gone.md'), path.join(dir, 'CLAUDE.md'));
  const { stdout } = run('setup', dir);
  assert.deepEqual(fs.readdirSync(out), []);
  fs.rmSync(out, { recursive: true });
  assert.equal(read(dir, '.gitignore'), 'mine\n');
  assert.match(stdout, /AGENTS\.md/);
  assert.doesNotMatch(stdout, /Refused/); // a link is the person's own: nobody is told to write through it
  assert.ok(fs.lstatSync(path.join(dir, 'CLAUDE.md')).isSymbolicLink());
});

test('a setup that is there keeps its files, and a plan writes none', () => {
  const dir = project({ 'package.json': pkg, 'a.test.js': '', 'CLAUDE.md': '# mine\n' });
  assert.deepEqual(names(dir), ['factory/factory.json', ...['builder', 'lead', 'reviewer'].map((r) => `factory/roles/${r}.md`), ...['builder', 'lead', 'reviewer'].map((r) => `.claude/agents/${r}.md`), '.gitignore', '.github/workflows/check.yml']);
  run('setup', dir);
  assert.equal(read(dir, 'CLAUDE.md'), '# mine\n');
  assert.ok(!fs.existsSync(path.join(dir, 'AGENTS.md')));
  const fresh = project({ 'package.json': pkg, 'a.test.js': '' });
  assert.match(run('setup', fresh, '--plan').stdout, /=== AGENTS\.md[\s\S]*=== \.github\/workflows\/check\.yml/);
  assert.deepEqual(names(fresh), ['AGENTS.md', 'CLAUDE.md', 'factory/factory.json', ...['builder', 'lead', 'reviewer'].map((r) => `factory/roles/${r}.md`), ...['bug', 'feature', 'review', 'upkeep'].map((w) => `factory/workflows/${w}.md`), ...['builder', 'lead', 'reviewer'].map((r) => `.claude/agents/${r}.md`), '.gitignore', '.github/workflows/check.yml']);
  assert.equal(run('setup', os.homedir()).status, 2);
});

test('CI is written only where the files at the top show how to install and test', () => {
  const ci = (files, o) => plan(project(files, o), audit(project(files, o)).facts, 'x').find((f) => f.file.endsWith('check.yml'))?.text ?? null;
  assert.match(ci({ 'go.mod': 'module x\n', 'a_test.go': '' }), /go-version-file: go\.mod[\s\S]*go test/);
  assert.match(ci({ 'main.py': '', 'test_a.py': '' , 'requirements.txt': 'x==1\n' }), /pip install -r requirements\.txt[\s\S]*python3 -m unittest/);
  assert.equal(ci({ 'pyproject.toml': '', 'uv.lock': '', 'test_a.py': '' }), null);
  assert.equal(ci({ 'package.json': pkg, 'yarn.lock': '', 'a.test.js': '' }), null);
  assert.equal(ci({ 'main.py': '' }), null);
  assert.equal(ci({ 'package.json': pkg, 'a.test.js': '', '.gitlab-ci.yml': 'x' }), null);
});

test('git never starts through a link, and fix writes nothing', { skip: process.platform === 'win32' && 'links need rights there' }, () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'openfactory-out-'));
  const dir = project({}, { git: false });
  fs.symlinkSync(out, path.join(dir, '.git'));
  run('new', dir);
  assert.deepEqual(fs.readdirSync(out), []);
  fs.rmSync(out, { recursive: true });
  for (const files of [{}, { 'README.md': '# x' }, { 'a.js': '' }]) {
    const d = project(files, { git: false });
    assert.match(run('fix', d).stdout, /no setup to repair/);
    assert.deepEqual(fs.readdirSync(d), Object.keys(files));
  }
});

test('only instructions that are there keep new ones out, above this folder too', () => {
  assert.ok(names(project({ 'a.js': '', '.claude/settings.json': '{}' })).includes('AGENTS.md'));
  const repo = project({ 'AGENTS.md': 'Never merge.', 'packages/a/package.json': pkg, 'packages/a/a.js': '' });
  assert.deepEqual(names(path.join(repo, 'packages/a')), ['.gitignore']);
  const around = project({ '.gitignore': 'x/\n', 'x/a.js': '' });
  assert.equal(run('setup', path.join(around, 'x')).status, 2);
  assert.deepEqual(fs.readdirSync(path.join(around, 'x')), ['a.js']);
});

test('no CI from a placeholder test or from packages it would not install', () => {
  const stub = { scripts: { test: 'echo "Error: no test specified" && exit 1' } };
  assert.ok(!names(project({ 'package.json': stub, 'a.test.js': '' })).includes('.github/workflows/check.yml'));
  const py = (deps) => names(project({ 'pyproject.toml': `[project]\nname = "x"\n${deps}`, 'test_a.py': '' })).includes('.github/workflows/check.yml');
  assert.equal(py('dependencies = ["requests"]\n'), false);
  assert.equal(py(''), true);
});

test('a project with its own guide gets the roles once, and none that name pages it lacks', () => {
  const dir = project({ 'CLAUDE.md': '# mine\n', 'a.js': '' });
  const text = plan(dir, audit(dir).facts, 'x').filter((f) => /roles|agents\//.test(f.file)).map((f) => f.text).join('\n');
  assert.match(text, /You are the lead/);
  assert.doesNotMatch(text, /\{\{|undefined|docs\/workflows/);
  const own = project({ 'CLAUDE.md': '# mine\n', '.claude/agents/critic.md': '---\nname: critic\ndescription: d\n---\nx\n' });
  assert.ok(!names(own).some((f) => /roles|agents\//.test(f)));
});

test('every factory in the package has the form a project uses, and is shipped', () => {
  const root = new URL('../', import.meta.url);
  const read = (f) => fs.readFileSync(new URL(f, root), 'utf8');
  assert.ok(JSON.parse(read('package.json')).files.includes('factories'));
  for (const name of fs.readdirSync(new URL('factories/', root))) {
    const files = ['roles', 'workflows'].flatMap((k) => fs.readdirSync(new URL(`factories/${name}/${k}/`, root)).map((f) => `${k}/${f}`));
    const factory = readFactory(files, (f) => read(`factories/${name}/${f}`));
    assert.equal(factory.name, name);
    assert.deepEqual(factory.problems, []);
    assert.equal(factory.roles.size + factory.workTypes.size, files.length);
  }
});
