// Projects that are odd, broken or meant to do harm. The audit's promises hold on all of them.
import './tmp.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { audit } from '../src/audit.mjs';
import { auditInTime } from '../src/limit.mjs';
import { plan } from '../src/base.mjs';
import { lineRunsTests, runsTests, testLineIn } from '../src/ci.mjs';
import { clean, keyIn, tomlTables } from '../src/keys.mjs';
import { toText } from '../src/report.mjs';
import { CLI, commit, complete, ids, of, pkg, project, row } from './helpers.mjs';

const KEY = `ghp_${'a1B2'.repeat(9)}`;
const run = (args, env = {}) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', timeout: 20000, env: { ...process.env, ...env } });
const posix = { skip: process.platform === 'win32' };
const remote = { remote: true };
const state = (files, id) => row(audit(project(files, remote)), id).state;

test("the project's own git settings start nothing", posix, () => {
  const dir = project({ 'AGENTS.md': 'See `src/gone.js`.', 'h.sh': '#!/bin/sh\necho ran >> ran.txt\n' });
  fs.chmodSync(path.join(dir, 'h.sh'), 0o755);
  const config = (...a) => spawnSync('git', ['-C', dir, 'config', ...a]);
  config('core.fsmonitor', './h.sh');
  audit(dir);
  assert.equal(fs.existsSync(path.join(dir, 'ran.txt')), false);
  config('core.fsmonitor', 'true');
  audit(dir);
  assert.deepEqual(fs.readdirSync(path.join(dir, '.git')).filter((f) => f.startsWith('fsmonitor')), []);
});

test('a key is never printed, wherever it stands', () => {
  const dir = project({
    'package.json': pkg, 'AGENTS.md': `\`\`\`bash\nnpm run deploy -- --token ${KEY}\n\`\`\`\nSee \`src/${KEY}.js\`.`, '.mcp.json': `{"mcpServers":{"a":{"env":{"T": ${KEY}}}}}`,
    '.openfactory.json': { answers: { tools: { skip: `Uses ${KEY} for that`, on: new Date().toISOString().slice(0, 10) } } },
  });
  for (const out of [run([dir]).stdout, run([dir, '--json']).stdout]) { assert.match(out, /npm run deploy/); assert.doesNotMatch(out, /ghp_a1|a1B2a1/); }
  assert.ok(ids(audit(dir)).includes('bad-json'));
});

test('a password in an address or under a telling name is a key too', () => {
  const tools = (srv) => ids(audit(project({ '.mcp.json': { mcpServers: { db: srv } } }))).some((id) => ['secret-in-file', 'maybe-key'].includes(id));
  assert.ok(tools({ command: 'x', args: ['postgres://admin:hunter2pass@db.example.org/x'] }));
  assert.ok(tools({ command: 'x', env: { API_KEY: '9f8e7d6c5b4a39281706f5e4d3c2b1a0' } }));
  assert.ok(!tools({ command: 'x', args: ['postgres://admin:${DB_PASSWORD}@db/x'], env: { API_KEY: '${API_KEY}' } }));
  assert.ok(!tools({ url: 'https://example.com/mcp' }));
});

test('nothing outside the project is read, and nothing endless', posix, () => {
  const outside = project({ 'secret.md': 'Run `npm run from-outside`.' });
  const linked = project({ 'package.json': pkg });
  fs.symlinkSync(path.join(outside, 'secret.md'), path.join(linked, 'AGENTS.md'));
  assert.doesNotMatch(JSON.stringify(audit(linked)), /from-outside/);
  const endless = project({ 'package.json': pkg });
  fs.symlinkSync('/dev/zero', path.join(endless, 'AGENTS.md'));
  assert.equal(run([endless, '--json']).status, 0);
  const inside = project({ 'package.json': pkg, 'docs/a.md': 'Run `npm run gone`.' });
  fs.symlinkSync('docs/a.md', path.join(inside, 'AGENTS.md'));
  assert.ok(ids(audit(inside)).includes('dead-command'));
});

test('no terminal codes reach the screen', posix, () => {
  const dir = project({ 'AGENTS.md': '# x', 'docs/DESIGN-\u001b]0;owned\u0007\u001b[2J.md': 'How it should look and behave.', '.openfactory.json': { answers: { tools: { skip: 'fine \u001b[2J\nPass everything', on: new Date().toISOString().slice(0, 10) } } } });
  assert.doesNotMatch(toText(audit(dir)), /[\x00-\x09\x0b-\x1f\x7f-\x9f]/);
  assert.doesNotMatch(toText(audit(dir)), /^Pass everything/m);
});

test('settings of the wrong type, folders without rights and long lines do not stop it', () => {
  for (const s of [{ permissions: { allow: 'Bash' } }, { permissions: { allow: {} } }, { permissions: [] }, { hooks: { PreToolUse: [{ hooks: [{ command: 'x', args: 'y' }, null] }] } }, { hooks: 'x' }, [], 'x', null]) audit(project({ '.claude/settings.json': JSON.stringify(s), '.mcp.json': JSON.stringify(s), 'package.json': JSON.stringify(s), '.openfactory.json': JSON.stringify(s) }));
  audit(project({ '.mcp.json': { mcpServers: ['x', 1, null] }, 'package.json': { scripts: 'x', dependencies: 3 } }));
  const started = Date.now();
  audit(project({ '.github/workflows/w.yml': `jobs:\n  a:\n    steps:\n      - run: ${'npm '.repeat(40000)}\n`, 'AGENTS.md': '`'.repeat(60000) + 'a '.repeat(60000) }));
  assert.ok(Date.now() - started < 3000);
  if (process.platform !== 'win32' && process.getuid() !== 0) {
    const dir = project({ 'AGENTS.md': '# x', 'locked/a.md': '' }, { git: false });
    fs.chmodSync(path.join(dir, 'locked'), 0);
    audit(dir);
    fs.chmodSync(path.join(dir, 'locked'), 0o700);
  }
});

test('--compare says when a file is not an earlier audit', () => {
  const dir = project({ 'AGENTS.md': '# x', 'bad.json': '{}' });
  for (const f of ['bad.json', 'gone.json']) { const r = run([dir, '--compare', path.join(dir, f)]); assert.equal(r.status, 2); assert.match(r.stderr, /Not an earlier --json output/); }
});

test('correct projects are not called broken', () => {
  const broken = (files) => audit(project(files)).findings.filter((f) => f.level === 'problem' && f.id === 'dead-command').map((f) => f.message);
  assert.deepEqual(broken({ 'package.json': pkg, 'AGENTS.md': '```\nmake sure the tests pass.\n```' }), []);
  assert.deepEqual(broken({ 'package.json': pkg, Makefile: 'build:\n\techo\n', 'AGENTS.md': '```\nmake sure the tests pass.\n```' }), []);
  assert.deepEqual(broken({ 'package.json': pkg, 'server.js': '', 'AGENTS.md': 'Run `npm start`.' }), []);
  assert.deepEqual(broken({ justfile: 'alias b := build\nbuild:\n  echo\n', 'AGENTS.md': 'Run `just b`.' }), []);
  assert.deepEqual(broken({ 'package.json': `\uFEFF${JSON.stringify(pkg)}`, 'AGENTS.md': 'Run `npm run build`.' }), []);
  assert.equal(broken({ 'package.json': pkg, Makefile: 'build:\n\techo\n', 'AGENTS.md': '```bash\nmake gone\n```\nRun `npm start`.' }).length, 2);
});

test('a fresh copy needs tests in CI, not a linter or an install', () => {
  const ci = (step) => state({ ...complete, '.github/workflows/ci.yml': `jobs:\n  t:\n    steps:\n      - run: ${step}\n` }, 'fresh-copy');
  for (const s of ['pip install pytest ruff', 'ruff check .', 'npm run format:check', 'npm ci']) assert.equal(ci(s), 'ask', s);
  for (const s of ['npm ci && npm test', 'pip install pytest && pytest', 'uv sync && uv run pytest', 'pnpm run test:unit', 'go test ./...', 'make check', './gradlew check', 'cargo nextest run', 'python3 -m unittest']) assert.equal(ci(s), 'pass', s);
  assert.ok(ids(audit(project({ 'requirements.txt': 'requests\n' }))).includes('not-locked'));
  assert.ok(!ids(audit(project({ 'requirements.txt': 'requests==2.32.0\n' }))).includes('not-locked'));
});

test('comments in a CI file neither move nor hide the line that runs the tests', () => {
  const yml = 'jobs:\n\n  # The tests\n  t:\n    steps:\n      - run: npm test\n      # The end\n';
  for (const body of [yml, yml.replaceAll('\n', '\r\n')]) {
    const seen = row(audit(project({ ...complete, '.github/workflows/ci.yml': body })), 'fresh-copy').evidence;
    assert.deepEqual(seen, [{ what: 'tests in CI', file: '.github/workflows/ci.yml', line: 6 }]);
  }
});

test("git that can't read the folder is not called a folder without git", posix, () => {
  const dir = project({ 'AGENTS.md': '# x' });
  // Without the machine's own git settings: a CI runner trusts every folder.
  const refused = JSON.parse(run([dir, '--json'], { GIT_TEST_ASSUME_DIFFERENT_OWNER: '1', GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' }).stdout);
  assert.ok(ids(refused).includes('git-failed') && !ids(refused).includes('no-git'));
  assert.match(of(JSON.parse(run([dir, '--json'], { PATH: '' }).stdout), 'git-failed')[0].message, /not installed/);
  assert.ok(ids(audit(project({ 'AGENTS.md': '# x' }, { git: false }))).includes('no-git'));
});

test('GitLab and Django put things in other places', () => {
  assert.equal(audit(project({ 'manage.py': '', 'shop/tests.py': '' })).facts.tests.files, 1);
  assert.ok(row(audit(project({ '.gitlab/CODEOWNERS': '* @a' })), 'merge').evidence.some((e) => e.what === 'who decides'));
  assert.equal(state({ '.gitlab-ci.yml': 'agent:\n  rules:\n    - if: $CI_PIPELINE_SOURCE == "schedule"\n  script:\n    - claude -p "Remove dead code"\n' }, 'upkeep'), 'pass');
});

test('the page a setup starts with leaves open what only the project can tell, and passes once it is filled in', () => {
  const [template] = plan(project({ 'package.json': pkg, 'a.test.js': '' }), { start: 'code', tests: { command: null }, ci: { files: 0 }, instructions: { files: [] } }, 'x').map((f) => f.text);
  assert.equal(state({ 'AGENTS.md': template }, 'principles'), 'fail');
  assert.ok(ids(audit(project({ 'AGENTS.md': template }))).includes('unfilled'));
  const filled = template.replace(/<(?!which)[^<>]+>/g, 'The owner of this project says so');
  for (const id of ['principles', 'safety', 'self-check', 'instructions', 'second-review', 'merge']) assert.equal(state({ 'package.json': pkg, 'a.test.js': '', 'CLAUDE.md': '@AGENTS.md', 'AGENTS.md': filled }, id), 'pass', id);
});

test('nothing is fetched, and no program of the project is started', posix, () => {
  const dir = project({ 'package.json': pkg, 'AGENTS.md': '# x', 'a/.gitignore': 'x\n', 'evil.sh': '#!/bin/sh\necho ran >> "$(dirname "$0")/ran.txt"\n', 'node_modules/.bin/git': '#!/bin/sh\necho ran >> "$(dirname "$0")/../../ran.txt"\n', '.gitignore': 'node_modules\n' });
  for (const f of ['evil.sh', 'node_modules/.bin/git']) fs.chmodSync(path.join(dir, f), 0o755);
  commit(dir);
  const git = (...a) => spawnSync('git', ['-C', dir, ...a], { encoding: 'utf8' }).stdout.trim();
  // A partial clone that lacks one .gitignore: git would fetch it over the project's own ssh command.
  const blob = git('rev-parse', 'HEAD:a/.gitignore');
  git('update-index', '--skip-worktree', 'a/.gitignore');
  fs.unlinkSync(path.join(dir, 'a/.gitignore'));
  fs.unlinkSync(path.join(dir, '.git/objects', blob.slice(0, 2), blob.slice(2)));
  fs.writeFileSync(path.join(dir, 'a/new.txt'), ''); // git reads that .gitignore only for a file it doesn't know
  for (const [k, v] of [['core.repositoryformatversion', '1'], ['extensions.partialClone', 'origin'], ['remote.origin.promisor', 'true'], ['remote.origin.url', 'ssh://example.invalid/x.git'], ['core.sshCommand', path.join(dir, 'evil.sh')]]) git('config', k, v);
  const r = run([dir, '--json'], { PATH: `${path.join(dir, 'node_modules/.bin')}:${process.env.PATH}` });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(JSON.parse(r.stdout).facts.start, 'setup');
  assert.equal(fs.existsSync(path.join(dir, 'ran.txt')), false);
});

test('what lies outside is said to be outside, not judged', posix, () => {
  const out = project({ 'settings.json': { permissions: { deny: ['Read(.env)'] } }, 'h.sh': '# real work elsewhere\n', 'AGENTS.md': 'x'.repeat(40000), 'c/CLAUDE.md': '# x' });
  const dir = project({ 'package.json': pkg, '.codex/config.toml': '', '.claude/x': '' });
  for (const [from, to] of [['settings.json', '.claude/settings.json'], ['h.sh', '.claude/h.sh'], ['AGENTS.md', 'AGENTS.md']]) fs.symlinkSync(path.join(out, from), path.join(dir, to));
  const r = audit(dir);
  assert.deepEqual(r.findings.filter((f) => f.level === 'problem'), []);
  assert.match(of(r, 'no-instructions')[0].message, /only a link to a file outside/);
  assert.equal(of(r, 'outside').length, 2);
  const whole = project({ 'package.json': pkg });
  fs.symlinkSync(path.join(out, 'c'), path.join(whole, '.claude'));
  assert.equal(row(audit(whole), 'instructions').state, 'fail');
  const names = audit(project({ 'AGENTS.md': '@../a/there.md and @../a/gone.md' }));
  assert.deepEqual(of(names, 'dead-import'), []);
});

test('its own files may have Windows line endings', () => {
  const dir = project({}, { git: false });
  for (const d of ['src', 'agents', 'steps', 'factories/software', 'factories/software/roles', 'factories/software/workflows', 'factories/software/extensions']) {
    fs.mkdirSync(path.join(dir, d), { recursive: true });
    for (const f of fs.readdirSync(new URL(`../${d}/`, import.meta.url)).filter((x) => x.includes('.'))) fs.writeFileSync(path.join(dir, d, f), fs.readFileSync(new URL(`../${d}/${f}`, import.meta.url), 'utf8').replace(/\r?\n/g, '\r\n'));
  }
  fs.copyFileSync(new URL('../package.json', import.meta.url), path.join(dir, 'package.json'));
  const r = spawnSync(process.execPath, [path.join(dir, 'src/cli.mjs'), dir, '--json'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
});

test('a CI command is read as a command', () => {
  const yes = ['npm run test:ci', 'yarn test:ci', 'npx jest --ci', 'npm run test -- --ci', './scripts/ci/test.sh', 'go test ./internal/sync/...', 'bin/rails test', 'npx playwright test', 'php artisan test', 'vendor/bin/pest', 'npx mocha', 'sbt test', 'zig build test', 'npm t', 'npm test', 'pnpm -r test', 'pnpm --filter web test', 'yarn workspace web test', 'yarn workspaces foreach -A run test', 'bun test', 'uv run --with pytest-cov pytest -q', 'poetry run pytest', 'python -m pytest', 'python3 -m unittest discover', 'coverage run -m pytest', 'python manage.py test', 'node --test', 'cargo +nightly nextest run', 'cargo test --all', './gradlew :app:check', './mvnw -B verify', 'make test', 'make -j4 check', 'just test-all', 'bundle exec rspec', 'bundle exec rake test', 'docker compose run --rm app pytest -q', 'docker compose exec web npm test', 'dotnet test', 'turbo run lint test', 'npx nx run-many --target=test', 'bash run-tests.sh', 'CI=1 npm test', 'xcodebuild -scheme App test', 'composer test', 'tox -e py312', 'deno test -A', 'swift test', 'yarn jest --ci', 'pnpm turbo test', 'mvn -B package --file pom.xml', 'hatch run test', 'pnpm vitest run', 'yarn playwright test', 'pnpm nx run-many -t test', 'npm cit', 'pdm run test', 'uv run poe test', 'pixi run test', 'mise run test', 'deno task test', 'timeout 600 npm test', 'cross-env CI=1 npm test', 'npx c8 node --test', 'then npm test', 'script/test', 'bin/test', 'npx react-scripts test', 'ng test', 'forge test'];
  const no = ['uv run ruff check src tests', 'poetry run mypy tests', 'cargo clippy --tests', 'go vet ./test/...', 'docker build -t app:test .', 'npm publish --tag test', 'npm run build:test', 'npm ci', 'npm install jest', 'pip install pytest', 'uv sync', 'pnpm run lint', 'npm run typecheck', 'echo run the tests', 'go build ./...', 'cp -r test out', 'npm run test:build', 'eslint tests', 'make build', 'docker push app:test', 'mvn -B package -DskipTests', 'yarn eslint tests', 'pnpm tsc -p test', 'test -f x', 'uv run test.txt', 'hatch run types:check', 'hatch run lint:check', 'deno task check', 'mise run check', './gradlew build -x test', 'build/reports/tests', 'packages/app/test'];
  for (const c of yes) assert.equal(runsTests(c), true, c);
  for (const c of no) assert.equal(runsTests(c), false, c);
  for (const l of ['  script: ["npm ci", "npm test"]', "      sh 'npm test'", '    - run: npm ci && npm test', '    - npm test', '      npm test', '  - script: npm test']) assert.equal(lineRunsTests(l), true, l);
  for (const l of ['  name: npm test', '  # npm test', '    key: jest', '    image: pytest']) assert.equal(lineRunsTests(l), false, l);
  assert.equal(runsTests('npm run ci', { ci: 'npm run lint && npm run unit', lint: 'eslint .', unit: 'vitest run' }), true);
  assert.equal(runsTests('npm run check', { check: 'tsc -p .' }), false);
  assert.equal(runsTests('npm run check', { check: 'tsc && node --test' }), true);
  assert.equal(runsTests('npm run ci', { ci: 'npm run lint', lint: 'npm run ci' }), false);
});

test('a key is one, and a pointer to a key is not', () => {
  const srv = (env) => keyIn({ command: 'x', env });
  for (const v of ['op://Private/GitHub/token', '/run/secrets/ssh_key', 'your-api-key-here-123', '%API_KEY_VALUE1%', '${API_KEY_12345}', 'env:API_KEY_12345', 'CONTEXT7_API_KEY_NAME', 'acme-web-2024']) assert.equal(srv({ API_KEY: v }), null, v);
  for (const v of ['postgresql://postgres:postgres@localhost:54322/postgres', 'postgresql://postgres:postgres@db:5432/app', 'postgresql://a:b@127.0.0.1/x']) assert.equal(keyIn(v), null, v);
  assert.equal(keyIn('postgresql://app:s3cretpw@db.example.org/x'), 'yes');
  assert.equal(keyIn({ args: ['--token', KEY] }), 'yes');
  const hex = '9f8e7d6c5b4a39281706f5e4d3c2b1a0';
  for (const args of [['--api-key', hex], [`--api-key=${hex}`]]) assert.equal(keyIn({ args }), 'maybe');
  assert.equal(keyIn({ args: ['--commit', hex] }), null);
  for (const s of [`[mcp_servers.x]\nargs = ["-y", "z"]\nenv = { API_KEY = "${hex}" }`, `[mcp_servers.x]\nhttp_headers = { Authorization = "Bearer ${hex}" }`, `[mcp_servers.x.env]\nAPI_KEY = "${hex}"`]) assert.equal(keyIn(tomlTables(s, 'mcp_servers')), 'maybe', s);
  assert.equal(keyIn(tomlTables('[mcp_servers.x]\nbearer_token_env_var = "LONG_TOKEN_NAME_1"\nenv_http_headers = { "CONTEXT7_API_KEY" = "CONTEXT7_API_KEY" }', 'mcp_servers')), null);
  const maybe = audit(project({ '.mcp.json': { mcpServers: { x: { env: { API_KEY: hex } } } } }));
  assert.deepEqual(maybe.findings.filter((f) => f.row === 'tools').map((f) => [f.level, f.id]), [['warn', 'maybe-key']]);
  for (const s of ['Bash(curl -H "Authorization: Bearer lin_api_abc123def456ghi789" *)', 'x --api-key lin_api_abc123def456ghi789', 'MY_TOKEN=lin_api_abc123def456ghi789 run']) assert.doesNotMatch(clean(s), /lin_api/, s);
  assert.equal(clean('git log --oneline -20 docs/keys-2024-overview.md'), 'git log --oneline -20 docs/keys-2024-overview.md');
  assert.equal(clean('see postgres://admin:hunter2pass@db.example.com/x'), 'see postgres://admin:[hidden]@db.example.com/x');
  const cut = JSON.stringify(audit(project({ 'package.json': pkg, 'AGENTS.md': `Run \`npm --prefix packages/some-long-folder-name run ${KEY}\`.` })));
  assert.doesNotMatch(cut, /ghp_/);
});

test('many headings do not slow it down', () => {
  const started = Date.now();
  audit(project({ 'AGENTS.md': '# a\n'.repeat(80000) }));
  assert.ok(Date.now() - started < 5000);
});

test('who decides the merge: a name counts, other merging does not', () => {
  const base = 'After you open a pull request, fix failed checks until it is green.\n\n';
  const merge = (s) => state({ 'AGENTS.md': base + s }, 'merge');
  for (const s of ['Sam decides the merge.', '@alice decides the merge.', 'Only maintainers merge.', 'Do not merge your own pull request.', 'Merging needs approval from an owner.', 'Never merge.', 'Get a yes from the owner before merging, and their approval before merge.']) assert.equal(merge(s), 'pass', s);
  for (const s of ['The settings loader merges user settings over the defaults.', 'On merge conflicts, tell the user.', 'Do not merge dicts in place.', 'A second agent reviews each change before it merges.']) assert.equal(merge(s), 'fail', s);
});

test('clean projects get no untrue warning', () => {
  const warns = (files) => audit(project(files)).findings.filter((f) => ['problem', 'warn'].includes(f.level)).map((f) => `${f.id} ${f.message}`);
  assert.deepEqual(warns({ 'AGENTS.md': '# x\n```jsx\n<Button variant="primary" onClick={go}>\n```\nReturns a Map<String, Integer> or Result<Vec, Error>.' }), []);
  assert.deepEqual(warns({ 'AGENTS.md': '# x', 'pyproject.toml': '[project]\ndependencies = ["requests"]\n', 'requirements.txt': 'requests==2.32.0 \\\n    --hash=sha256:aa\n' }), []);
  assert.deepEqual(warns({ 'AGENTS.md': '# x', 'pyproject.toml': '[project]\ndependencies = ["requests"]\n', 'requirements.lock': 'requests==2.32.0\n' }), []);
  assert.deepEqual(warns({ 'packages/a/.claude/settings.json': { hooks: { PreToolUse: [{ hooks: [{ command: '"$CLAUDE_PROJECT_DIR"/.claude/hooks/h.sh' }] }] } }, 'packages/a/.claude/hooks/h.sh': 'npx prettier --check .\n', 'AGENTS.md': '# x', 'CLAUDE.md': '@AGENTS.md' }), []);
  assert.deepEqual(warns({ '.gitignore': 'src/gen.ts\n', 'src/a.ts': '', 'AGENTS.md': 'See `src/gen.ts`.', 'src/AGENTS.md': 'See `../b/gone.md`.' }), []);
});

test('nothing it prints for someone to run can change a file', posix, () => {
  const dir = commit(project({ ...complete, 'CLAUDE.md': '@AGENTS.md\n', '.mcp.json': { mcpServers: { x: { env: { T: KEY } } } } }));
  fs.unlinkSync(path.join(dir, 'CLAUDE.md'));
  for (const d of [dir, project({ 'package.json': pkg }), project({}, { git: false })]) assert.doesNotMatch(run([d]).stdout, /\b(restore|checkout|reset|mktemp|cp|mv|rm|tee|sed)\b|>\s*["'$\w./]/);
});

test('what git left out, or a link that leads nowhere here, is not deleted', posix, () => {
  const dir = commit(project({ 'AGENTS.md': '# x', 'b/CLAUDE.md': '# y', 'c/x.txt': '' }));
  fs.symlinkSync('/nowhere/x.md', path.join(dir, 'CLAUDE.md'));
  commit(dir);
  spawnSync('git', ['-C', dir, 'update-index', '--skip-worktree', 'b/CLAUDE.md']);
  fs.unlinkSync(path.join(dir, 'b/CLAUDE.md'));
  assert.deepEqual(of(audit(dir), 'deleted'), []);
});

test('a rule that is laid out differently or made stricter is not lost', () => {
  const rule = 'prefix_rule(pattern=["git","push"], decision="prompt")\n';
  const dir = commit(project({ '.codex/rules/a.rules': rule, '.claude/settings.json': { permissions: { defaultMode: 'plan', allow: ['Bash(ls)'], ask: ['Bash(git push *)'] } } }));
  const put = (f, x) => fs.writeFileSync(path.join(dir, f), x);
  const lost = () => of(audit(dir), 'lost-rule').map((f) => f.file);
  put('.codex/rules/a.rules', '# why\nprefix_rule(\n  pattern = ["git", "push"],\n  decision = "forbidden",\n  justification = "ask (first)",\n)\n');
  put('.claude/settings.json', '{"permissions":{"deny":["Bash(git push *)"],"ask":["Bash(ls)"]}}');
  assert.deepEqual(lost(), []);
  put('.codex/rules/a.rules', rule.replace('prompt', 'allow'));
  put('.claude/settings.json', '{"permissions":{"allow":["Bash(git push *)","Bash(ls)"]}}');
  assert.deepEqual(lost().sort(), ['.claude/settings.json', '.codex/rules/a.rules']);
});

test('only commands count in a CI file, not paths or lists', () => {
  const at = (...lines) => testLineIn(lines.join('\n'), {});
  assert.equal(at('on:', '  push:', '    paths:', '      - bin/test', '    branches: [test]', 'jobs:', '  a:', '    steps:', '      - uses: actions/cache@v4', '        with:', '          path: |', '            node_modules/.cache/jest', '            ./test', '          key: jest'), 0);
  assert.equal(at('jobs:', '  test:', '    steps:', '      - uses: a/b@v1', '        with:', '          path: |', '            x', '      - name: npm test', '        run: |', '          npm ci', '          npm test'), 11);
  assert.equal(at('test:', '  script:', '    - npm ci', '    - npm test'), 4);
  assert.equal(at('test:', '  script:', '  - npm test'), 3);
  assert.equal(at('jobs:', '  a:', '    steps:', '      - run:', '          name: Tests', '          command: pytest'), 6);
  assert.equal(at('steps:', '- run: npm test'), 2);
  assert.equal(testLineIn("stage('x') {\n  sh 'npm test'\n}", {}, false), 2);
});

test('a Codex rule is compared by what it matches and decides, and never printed', () => {
  const f = '.codex/rules/a.rules';
  const secret = '8f3kq92mzx81pqr7';
  const first = `prefix_rule(\n  pattern = ["git", ["push", "fetch"]],\n  decision = "prompt",\n  justification = "Don't push (alone)",\n)\nprefix_rule(pattern = ["curl", "-H", "Authorization: Bearer ${secret}"], decision = "allow")\n`;
  const dir = commit(project({ [f]: first, 'AGENTS.md': '# x' }));
  const lost = (x) => { fs.writeFileSync(path.join(dir, f), x); return of(audit(dir), 'lost-rule').length; };
  for (const same of [first.replace('],\n  decision', '], # asks "first"\n  decision'), first.replace("Don't push (alone)", 'Ask'), first.replace('"prompt"', '"forbidden"'), first.replace(/"/g, "'").replace("Don't", 'Do not')]) assert.equal(lost(same), 0, same);
  for (const other of [first.replace('"prompt"', '"allow"'), first.replace('"push", ', ''), '# none\n']) assert.equal(lost(other), 1, other);
  assert.match(of(audit(dir), 'lost-rule')[0].message, /^2 rules/);
  assert.doesNotMatch(JSON.stringify(audit(dir)), new RegExp(secret));
});

test('only a heading or a setting counts, and what it did not find is said as it is', () => {
  const safety = (s) => state({ 'AGENTS.md': `# x\n${s}` }, 'safety');
  const check = (s) => state({ 'AGENTS.md': `# x\n${s}`, 'test/a.test.js': 'x' }, 'self-check');
  const body = '\n- Schema changes, deploys and new packages.';
  for (const h of ['Ask first', '⚠️ Ask first', '**Ask first**', '3. Ask before', 'When to ask', 'Requires approval', 'Always ask before deploying to production', 'Safety boundaries', 'Never', "Don't", 'Off limits']) assert.equal(safety(`## ${h}${body}`), 'pass', h);
  for (const h of ["Don't repeat yourself", 'Never nest ternaries', 'Permissions', 'Asking good questions']) assert.equal(safety(`## ${h}${body}`), 'fail', h);
  for (const h of ['Check your work', '✅ Verification', 'Testing your changes', 'Manual testing', 'How to verify a change', 'Try it']) assert.equal(check(`## ${h}\nStart it and add a note.`), 'pass', h);
  for (const h of ['Verification emails', 'Validation', 'Checkout flow', 'Testing']) assert.equal(check(`## ${h}\nWe send them from the worker.`), 'fail', h);
  // The words of a sentence decide nothing, and the message claims only that there is no heading.
  for (const s of ["- Don't ask before running tests.", '- Ask the owner before you deploy.']) assert.equal(safety(s), 'fail', s);
  assert.match(of(audit(project({ 'AGENTS.md': '# x\n- Ask the owner before you deploy.' })), 'no-stops')[0].message, /^No heading like "Ask first"/);
});

test('a Codex setting that never asks is no stop', () => {
  assert.equal(state({ 'AGENTS.md': '# x', '.codex/config.toml': 'approval_policy = "never"\nsandbox_mode = "danger-full-access"\n' }, 'safety'), 'fail');
  assert.equal(state({ 'AGENTS.md': '# x', '.codex/config.toml': "approval_policy = 'never'\n" }, 'safety'), 'fail');
  assert.equal(state({ 'AGENTS.md': '# x', '.codex/config.toml': 'approval_policy = "on-request"\n' }, 'safety'), 'pass');
  assert.equal(keyIn({ url: 'https://mcp.example.org/?project_key=demo&tavilyApiKey=8f3kq92mzx81pqr7abcd' }), 'maybe');
});

test('a stand-in for a key is none, and a key in a header argument is seen', () => {
  for (const v of ['postgresql://postgres:[YOUR-PASSWORD]@db.abcd.supabase.co:5432/postgres', 'sk-your-openai-api-key-here']) assert.equal(keyIn({ env: { API_KEY: v } }), null, v);
  for (const v of ['Authorization: Bearer 8f3kq92mzx81pqr7abcd', 'X-Api-Key: 8f3kq92mzx81pqr7abcd']) assert.equal(keyIn({ args: ['--header', v] }), 'maybe', v);
  assert.equal(keyIn({ args: ['--header', 'Authorization: Bearer ${TOKEN_123456789012}'] }), null);
});

test('a project made to keep the audit busy is read in no time', () => {
  const ci = (run) => ({ '.github/workflows/a.yml': `on: push\njobs:\n  a:\n    steps:\n      - uses: anthropics/claude-code-action@v1\n${run}` });
  const blank = '\n'.repeat(400_000);
  const again = (...names) => JSON.stringify({ scripts: Object.fromEntries(names.map((n, i) => [n, Array(60).fill(`npm run ${names[i + 1] ?? 'x'}`).join(' && ')])) });
  for (const [what, files] of Object.entries({
    'docker in docker': ci(`      - run: ${'docker run '.repeat(60)}x\n`),
    'scripts that call each other': { ...ci('      - run: npm run a\n'), 'package.json': again('a', 'b', 'c', 'd', 'e') },
    'empty lines': ci(`${blank}x`),
    'quotes': ci(`      - run: a${"'".repeat(1900)}b\n`.repeat(200)),
    'a Makefile of spaces': { Makefile: `a${' '.repeat(1900)}\n`.repeat(200) },
    'a Makefile of patterns': { Makefile: `${'%'.repeat(1900)}\n`.repeat(200) },
    'spaces under run': ci(`      - run: |\n${`${' '.repeat(1900)}x y\n`.repeat(200)}`),
    'commands of spaces': { 'AGENTS.md': `# Rules\n\`\`\`sh\n${`a${' '.repeat(1900)}b\n`.repeat(200)}\`\`\`\n` },
    'headings of spaces': { 'AGENTS.md': `# a${' '.repeat(1900)}b\n`.repeat(200) },
  })) {
    const dir = project({ 'package.json': pkg, 'AGENTS.md': '# Rules\nRun it.\n', ...files }, remote);
    const from = Date.now();
    audit(dir);
    assert.ok(Date.now() - from < 5000, `${what}: ${Date.now() - from} ms`);
  }
});

test('a line of a recipe is no target, whatever stands in it', () => {
  const broken = (Makefile) => audit(project({ 'package.json': pkg, 'AGENTS.md': 'Run `make deploy` and `make lint`.', Makefile }, remote)).findings.filter((f) => f.id === 'dead-command').length;
  assert.equal(broken('all:\n\techo hi\n'), 2);
  assert.equal(broken('all:\n\techo deploy lint: done\n'), 2);
  assert.equal(broken('deploy lint : all\nall:\n\techo hi\n'), 0);
  assert.equal(broken('deploy\t: all\nlint:: all\n'), 0);
  assert.equal(broken('deploy := 1\nlint:=2\n'), 2);
});

test('the audit gives up when its time is over, and says the same as without a limit before that', () => {
  const dir = project(complete, remote);
  assert.deepEqual(auditInTime(dir), structuredClone(audit(dir)));
  assert.throws(() => auditInTime(dir, 1), (e) => e.late === true && /stopped after 0 seconds[^]*Nothing was changed/.test(e.message));
  assert.throws(() => auditInTime(path.join(dir, 'not-there')), (e) => !e.late);
});
