import './tmp.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { audit } from '../src/audit.mjs';
import { plan } from '../src/base.mjs';
import { readFactory } from '../src/factory.mjs';
import { CLI, pkg, project, row } from './helpers.mjs';
import { waitFor } from './wait.mjs';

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
  for (const w of ['feature', 'bug', 'urgent', 'migration', 'review', 'upkeep']) assert.match(read(dir, `factory/workflows/${w}.md`), /^starts: [\s\S]*^done: [\s\S]*^- Asks: the person/m);
  for (const w of ['upkeep', 'feature']) assert.doesNotMatch(read(dir, `factory/workflows/${w}.md`), /\{\{/);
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
  assert.deepEqual(names(dir), ['factory/factory.json', ...['builder', 'lead', 'reviewer'].map((r) => `factory/roles/${r}.md`), ...['bug', 'feature', 'migration', 'review', 'upkeep', 'urgent'].map((w) => `factory/workflows/${w}.md`), ...['check', 'design', 'hosting'].map((x) => `factory/extensions/${x}.md`), ...['builder', 'lead', 'reviewer'].map((r) => `.claude/agents/${r}.md`), '.gitignore', '.github/workflows/check.yml']);
  run('setup', dir);
  assert.equal(read(dir, 'CLAUDE.md'), '# mine\n');
  assert.ok(!fs.existsSync(path.join(dir, 'AGENTS.md')));
  const fresh = project({ 'package.json': pkg, 'a.test.js': '' });
  assert.match(run('setup', fresh, '--plan').stdout, /=== AGENTS\.md[\s\S]*=== \.github\/workflows\/check\.yml/);
  assert.deepEqual(names(fresh), ['AGENTS.md', 'CLAUDE.md', 'factory/factory.json', ...['builder', 'lead', 'reviewer'].map((r) => `factory/roles/${r}.md`), ...['bug', 'feature', 'migration', 'review', 'upkeep', 'urgent'].map((w) => `factory/workflows/${w}.md`), ...['check', 'design', 'hosting'].map((x) => `factory/extensions/${x}.md`), '.openfactory.json', ...['builder', 'lead', 'reviewer'].map((r) => `.claude/agents/${r}.md`), '.gitignore', '.github/workflows/check.yml']);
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
  const files = plan(dir, audit(dir).facts, 'x');
  const text = files.filter((f) => /roles|agents\//.test(f.file)).map((f) => f.text).join('\n');
  assert.match(text, /You are the lead/);
  assert.doesNotMatch(text, /\{\{|undefined|docs\/workflows/);
  const own = project({ 'CLAUDE.md': '# mine\n', '.claude/agents/critic.md': '---\nname: critic\ndescription: d\n---\nx\n' });
  assert.ok(!names(own).some((f) => /roles|agents\//.test(f)));
});

test('a project with its own guide gets the workflows too, so a task can follow one, and setup says that the guide stays', () => {
  const dir = project({ 'CLAUDE.md': 'usa npm test\n', 'a.js': '' });
  const made = run('setup', dir);
  assert.match(made.stdout, /CLAUDE\.md stays as it is\. Where the new workflows say something else/);
  assert.equal(read(dir, 'CLAUDE.md'), 'usa npm test\n');
  const { factory, problems = [] } = audit(dir).facts;
  assert.deepEqual(problems, []);
  assert.ok(factory.files.includes('workflows/feature.md'));
  const bare = project({ 'a.js': '' });
  assert.doesNotMatch(run('setup', bare).stdout, /stays as it is/);
});

test('setup writes the command it found onto the page of the check, so it can be run there', () => {
  const dir = project({ 'package.json': pkg, 'a.test.js': '' });
  run('setup', dir);
  const { factory, problems = [] } = audit(dir).facts;
  assert.deepEqual(problems, []);
  assert.match(read(dir, 'factory/extensions/check.md'), /^---\n[^]*kind: check\ncommand: npm test\n---/);
  assert.ok(factory);
  const none = project({ 'a.js': '' });
  run('setup', none);
  assert.doesNotMatch(read(none, 'factory/extensions/check.md'), /command:/);
});

test('every factory in the package has the form a project uses, and is shipped', () => {
  const root = new URL('../', import.meta.url);
  const read = (f) => fs.readFileSync(new URL(f, root), 'utf8');
  assert.ok(JSON.parse(read('package.json')).files.includes('factories'));
  for (const name of fs.readdirSync(new URL('factories/', root))) {
    const files = ['roles', 'workflows', 'extensions'].filter((k) => fs.existsSync(new URL(`factories/${name}/${k}/`, root))).flatMap((k) => fs.readdirSync(new URL(`factories/${name}/${k}/`, root)).map((f) => `${k}/${f}`));
    const factory = readFactory(files, (f) => read(`factories/${name}/${f}`));
    assert.equal(factory.name, name);
    assert.deepEqual(factory.problems, []);
    assert.equal(factory.roles.size + factory.workTypes.size + factory.extensions.size, files.length);
  }
});

test('add puts a department next to the team, once, and changes nothing that is there', () => {
  const dir = project({ 'package.json': pkg, 'a.js': '' });
  assert.match(run('add', 'seo', dir).stderr, /no factory\/ to stand next to yet/);
  run('setup', dir);
  const before = audit(dir);
  const main = read(dir, 'factory/factory.json');
  assert.match(run('add', 'seo', dir, '--plan').stdout, /Would add[\s\S]*departments\/seo\/roles\/seo-writer\.md/);
  assert.ok(!fs.existsSync(path.join(dir, 'factory/departments')));
  const made = run('add', 'seo', dir);
  assert.equal(made.status, 0, made.stderr);
  const r = audit(dir);
  const [seo] = r.departments;
  assert.deepEqual([seo.id, seo.title, seo.findings.filter((f) => f.level === 'problem')], ['seo', 'SEO', []]);
  assert.deepEqual(seo.rows.filter((x) => x.state === 'pass').map((x) => x.id), ['instructions', 'second-review']);
  assert.equal(r.met, before.met);
  assert.equal(read(dir, 'factory/factory.json'), main);
  assert.ok(fs.existsSync(path.join(dir, '.claude/agents/seo-editor.md')));
  assert.match(run('add', 'seo', dir).stderr, /is there already/);
  for (const name of ['software', '../software', 'nothing', '']) assert.match(run('add', name, dir).stderr, /There are: seo/);
});

test('a department takes what the main team has under the same name, and a folder of a larger repo gets no limits', () => {
  const page = '---\nname: Our site\ndoes: shows pages\nkind: service\nasks: yes\n---\n';
  const dir = project({ 'package.json': pkg, 'a.js': '' });
  run('setup', dir);
  fs.writeFileSync(path.join(dir, 'factory/extensions/site.md'), page);
  run('add', 'seo', dir);
  assert.ok(!fs.existsSync(path.join(dir, 'factory/departments/seo/extensions/site.md')));
  assert.deepEqual(audit(dir).departments[0].findings.filter((f) => f.level === 'problem'), []);
  const other = project({ 'package.json': pkg, 'a.js': '' });
  run('setup', other);
  fs.writeFileSync(path.join(other, 'factory/extensions/voice.md'), page);
  assert.match(run('add', 'seo', other).stderr, /doesn't fit next to your team yet, so nothing was added[\s\S]*uses "voice", which asks a person first/);
  assert.ok(!fs.existsSync(path.join(other, 'factory/departments')));
  const large = project({ 'packages/app/package.json': pkg, 'packages/app/a.test.js': '' });
  assert.ok(!names(path.join(large, 'packages/app')).includes('.openfactory.json'));
});

test('every test file keeps its folders in one that goes with it', () => {
  const dir = path.dirname(fileURLToPath(import.meta.url));
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.mjs') && f !== 'tmp.mjs');
  const loose = files.filter((f) => { const s = fs.readFileSync(path.join(dir, f), 'utf8'); return s.includes('mkdtempSync(') && !s.includes("import './tmp.mjs';"); });
  assert.deepEqual(loose, []);
  assert.match(path.basename(os.tmpdir()), /^of-tests-/);
});

// A busy computer takes many times as long. So what will come is waited for in one way, which looks until it is there and gives up late.
test('no test counts its own looks at what will come, or gives it a time of its own', () => {
  const dir = path.dirname(fileURLToPath(import.meta.url));
  const short = [/\bfor \(let (\w+) = 0; \1 < \d+\b.*\bsetTimeout\(/, /\bwhile \(.*\bsetTimeout\(/, /\bPromise\.race\(.*\bsetTimeout\(/, /\bsetTimeout\(endAll,/];
  const found = fs.readdirSync(dir).filter((f) => f.endsWith('.mjs')).flatMap((f) => read(dir, f).split('\n').flatMap((l, i) => (!l.includes('const short = [') && short.some((r) => r.test(l)) ? [`${f}:${i + 1}`] : [])));
  assert.deepEqual(found, []);
});

test('a stopped test file leaves no folder behind', { skip: process.platform === 'win32' }, async () => {
  const code = `import ${JSON.stringify(new URL('./tmp.mjs', import.meta.url).href)}; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; fs.mkdtempSync(path.join(os.tmpdir(), 'x-')); console.log(os.tmpdir()); setInterval(() => {}, 1000);`;
  const child = spawn(process.execPath, ['--input-type=module', '-e', code], { stdio: ['ignore', 'pipe', 'inherit'] });
  const dir = await new Promise((done) => child.stdout.once('data', (d) => done(String(d).trim())));
  assert.ok(fs.existsSync(dir));
  child.kill('SIGTERM');
  await new Promise((done) => child.once('exit', done));
  assert.equal(fs.existsSync(dir), false);
});

test('a test file starts without the session of the agent that runs it, and so does what it starts', () => {
  const session = { GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'url.nowhere::.pushInsteadOf', GIT_CONFIG_VALUE_0: '', GIT_CONFIG_PARAMETERS: "'a.b=c'", CLAUDECODE: '1', CLAUDE_CONFIG_DIR: '/nowhere', CLAUDE_CODE_SESSION_ID: 'x', AI_AGENT: 'x' };
  const say = 'console.log(JSON.stringify(Object.keys(process.env)))';
  const code = `import ${JSON.stringify(new URL('./tmp.mjs', import.meta.url).href)}; import { spawnSync } from 'node:child_process'; ${say}; spawnSync(process.execPath, ['-e', ${JSON.stringify(say)}], { stdio: 'inherit' });`;
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8', env: { ...process.env, NODE_TEST_CONTEXT: undefined, ...session, OF_STAYS: '1' } }); // or it reports as a part of this run
  const both = r.stdout.split('\n').filter((l) => l.startsWith('[')).map((l) => JSON.parse(l));
  assert.equal(both.length, 2, r.stderr);
  for (const keys of both) { assert.deepEqual(keys.filter((k) => /^(GIT_CONFIG_|CLAUDE|AI_AGENT$)/.test(k)), []); assert.ok(keys.includes('OF_STAYS')); }
});

test('every test file takes the session out before it loads anything else', () => {
  const dir = path.dirname(fileURLToPath(import.meta.url));
  const late = fs.readdirSync(dir).filter((f) => f.endsWith('.test.mjs') && /^import .*$/m.exec(fs.readFileSync(path.join(dir, f), 'utf8'))?.[0] !== "import './tmp.mjs';");
  assert.deepEqual(late, []);
});

// A real test that starts a runner with a worker, cut off while both are at work: by a signal, as a time limit and Ctrl+C do, or by its own failed check.
const FAILS = `data:text/javascript,${encodeURIComponent("import assert from 'node:assert/strict'; assert.match = () => { throw new Error('made to fail'); };")}`;
for (const [how, signal, args] of [['stopped by a time limit', 'SIGTERM', []], ['stopped with Ctrl+C', 'SIGINT', []], ['that fails halfway', null, ['--import', FAILS]]]) {
  test(`a test ${how} leaves no program running`, { skip: process.platform === 'win32' }, async () => {
    const env = { ...process.env }; delete env.NODE_TEST_CONTEXT; // or it takes itself for a part of this run
    const top = fs.mkdtempSync(path.join(os.tmpdir(), 'of-cut-'));
    for (const key of ['TMPDIR', 'TMP', 'TEMP']) env[key] = top;
    const child = spawn(process.execPath, [...args, '--test-name-pattern=a step that was killed is on record', fileURLToPath(new URL('./run.test.mjs', import.meta.url))], { stdio: 'ignore', env });
    let ended = false; child.once('exit', () => { ended = true; });
    // The runner writes down its own number and the one of its worker.
    const started = () => { try {
      const at = path.join(top, fs.readdirSync(top)[0]); const home = path.join(at, fs.readdirSync(at).find((n) => n.startsWith('of-home-')), 'runs');
      const run = path.join(home, fs.readdirSync(home)[0]);
      if (!fs.existsSync(path.join(run, 'work', 'half.txt'))) return null; // the first thing the worker does
      return { runner: JSON.parse(fs.readFileSync(path.join(run, '1.start'), 'utf8')).pid, worker: Number(fs.readFileSync(path.join(run, '1.pid'), 'utf8')) };
    } catch { return null; } };
    const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
    let its;
    const clear = () => { for (const pid of [child.pid, its?.runner, its?.worker]) if (pid) try { process.kill(pid, 'SIGKILL'); } catch { /* gone already */ } };
    process.on('exit', clear);
    try {
      await waitFor(() => { its = started(); return its?.worker; }, 'the worker start');
      if (signal) child.kill(signal);
      const left = () => Object.keys(its).filter((k) => alive(its[k]));
      await waitFor(() => ended && !left().length, () => `the end of all: ended ${ended}, left ${left()}`);
    } finally { clear(); process.off('exit', clear); }
  });
}

// Two programs in groups of their own, and the one that started `sleep` has ended.
const LEAVES = `import ${JSON.stringify(new URL('./tmp.mjs', import.meta.url).href)}; import { spawn } from 'node:child_process'; import os from 'node:os';
  const o = { detached: true, stdio: ['ignore', 'pipe', 'inherit'] }; const first = (c) => new Promise((done) => c.stdout.once('data', (d) => done(Number(d))));
  const sh = spawn('/bin/sh', ['-c', 'sleep 60 >/dev/null & echo $!; exit 0'], o); const over = new Promise((done) => sh.once('exit', done));
  const sleep = await first(sh); await over;
  const node = await first(spawn(process.execPath, ['-e', 'console.log(process.pid); setInterval(() => {}, 1000)'], o));
  console.log('left ' + JSON.stringify({ dir: os.tmpdir(), sleep, node })); setInterval(() => {}, 1000);`;
for (const [how, signal] of [['that is stopped ends what its programs left', 'SIGTERM'], ['that is killed leaves its programs to the next one', 'SIGKILL']]) {
  test(`a test file ${how}`, { skip: process.platform === 'win32' }, async () => {
    const child = spawn(process.execPath, ['--input-type=module', '-e', LEAVES], { stdio: ['ignore', 'pipe', 'inherit'] });
    const its = await new Promise((done, no) => { let all = ''; child.stdout.on('data', (d) => { all += d; const m = /^left (.*)\n/m.exec(all); if (m) done(JSON.parse(m[1])); }); child.once('exit', () => no(new Error(`ended early: ${all}`))); });
    const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
    try {
      assert.deepEqual([alive(its.sleep), alive(its.node)], [true, true]);
      child.kill(signal);
      await new Promise((done) => child.once('exit', done));
      if (signal === 'SIGKILL') {
        assert.ok(alive(its.node)); // nobody could end it
        spawnSync(process.execPath, ['--input-type=module', '-e', `import ${JSON.stringify(new URL('./tmp.mjs', import.meta.url).href)};`]);
      }
      await waitFor(() => !alive(its.node) && !alive(its.sleep), 'the end of what it left');
      assert.deepEqual([alive(its.sleep), alive(its.node), fs.existsSync(its.dir)], [false, false, false]);
    } finally { for (const pid of [child.pid, its.sleep, its.node]) try { process.kill(pid, 'SIGKILL'); } catch { /* gone already */ } }
  });
}

test('a stopped test file does not work on through tests that never wait', { skip: process.platform === 'win32' }, async () => {
  const code = `import ${JSON.stringify(new URL('./tmp.mjs', import.meta.url).href)}; import test from 'node:test'; import fs from 'node:fs';
    for (let i = 0; i < 40; i += 1) test('t' + i, () => { fs.writeSync(2, 'x'); Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100); });`;
  const env = { ...process.env }; delete env.NODE_TEST_CONTEXT;
  const child = spawn(process.execPath, ['--input-type=module', '-e', code], { stdio: ['ignore', 'ignore', 'pipe'], env });
  let ran = ''; child.stderr.on('data', (d) => { if (!ran) child.kill('SIGTERM'); ran += d; });
  assert.equal(await new Promise((done) => child.once('close', done)), 143);
  assert.ok(ran.length < 20, `${ran.length} of 40 tests ran`);
});

test('a test file whose runner is gone first leaves no folder behind', { skip: process.platform === 'win32' }, async () => {
  const code = `import ${JSON.stringify(new URL('./tmp.mjs', import.meta.url).href)}; import test from 'node:test'; import fs from 'node:fs'; import os from 'node:os';
    fs.writeSync(2, os.tmpdir()); for (const i of Array(100).keys()) test('t' + i, () => new Promise((done) => setTimeout(done, 50)));`;
  const child = spawn(process.execPath, ['--input-type=module', '-e', code], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, NODE_TEST_CONTEXT: 'child-v8' } });
  const over = new Promise((done) => child.once('exit', done));
  const dir = await new Promise((done) => child.stderr.once('data', (d) => done(String(d))));
  assert.ok(fs.existsSync(dir));
  child.stdout.destroy(); child.stderr.destroy();
  await over;
  assert.equal(fs.existsSync(dir), false);
});
