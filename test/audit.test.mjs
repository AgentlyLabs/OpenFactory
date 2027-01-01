import './tmp.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { clean } from '../src/keys.mjs';
import { audit } from '../src/audit.mjs';
import { AGENTS } from '../src/agents.mjs';
import { frontmatter, scriptOf } from '../src/read.mjs';
import { toDiff, toText } from '../src/report.mjs';
import { CLI, commit, complete, guide, ids, of, pkg, project, row, today } from './helpers.mjs';

test('reads the script name out of a command', () => {
  const name = (c) => scriptOf(c)?.name ?? null;
  assert.equal(name('npm run build'), 'build');
  assert.equal(name('npm test'), 'test');
  assert.equal(name('CI=1 pnpm --filter @a/b run test:unit --watch'), 'test:unit');
  assert.equal(name('pnpm -w lint'), 'lint');
  assert.equal(name('yarn workspace web dev'), 'dev');
  assert.equal(name('make -j4 build'), 'build');
  assert.equal(name('just fmt'), 'fmt');
  for (const c of ['npm install', 'npm ci', 'pnpm add zod', 'yarn', 'bun run src/x.ts', 'bun test', 'npx tsc', 'make -C sub all', 'npm run <name>', 'git push']) assert.equal(name(c), null, c);
});

test('picks the starting point: a setup, code without one, or an empty folder', () => {
  const start = (files, o) => audit(project(files, o)).facts.start;
  assert.equal(start({}, { git: false }), 'empty');
  assert.equal(start({ 'README.md': '# Hi', LICENSE: '', '.gitignore': '' }), 'empty');
  assert.equal(start({ 'package.json': pkg }), 'code');
  assert.equal(start({ 'main.py': '' }), 'code');
  assert.equal(start({ 'main.py': '', 'AGENTS.md': '# x' }), 'setup');
  assert.equal(start({ 'main.py': '', '.codex/config.toml': '' }), 'setup');
  assert.equal(start({ 'main.py': '', '.claude/skills/openfactory/SKILL.md': '---\nname: x\n---' }), 'code');
});

test('a project that meets the standard passes every row, for any agent', () => {
  const r = audit(project(complete, { remote: true }));
  assert.deepEqual(r.findings.filter((f) => f.level === 'problem' || f.level === 'missing'), []);
  assert.equal(r.meets, true, toText(r));
  assert.deepEqual(r.facts.agents, []);
  assert.equal(row(r, 'tools').state, 'skip');
  assert.match(toText(r), /9 of 9 rows pass, 2 of them on the team's word[\s\S]*Said by the team on \d{4}-\d\d-\d\d, not checked here: Weekly dead code task/);
});

test('each row fails when its own part is taken away', () => {
  const without = (words) => ({ ...complete, 'AGENTS.md': guide.replace(words, 'x') });
  const cases = {
    principles: without('## Security'), safety: without('## Ask first'), 'self-check': without('## Check your work'),
    'second-review': without('A second agent reviews each change.'), merge: without('A person decides the merge.'),
    instructions: without('npm run build', 'x') && { ...complete, 'AGENTS.md': guide.replace('npm run build', 'npm run gone') },
    'fresh-copy': { ...complete, '.github/workflows/ci.yml': 'jobs:\n  t:\n    steps:\n      - run: echo hi\n' },
    upkeep: { ...complete, '.openfactory.json': { answers: { tools: { skip: 'Nothing runs, so nothing to see', on: today } } } },
    tools: { ...complete, '.openfactory.json': { answers: { upkeep: { yes: 'Weekly dead code task', on: today } } } },
  };
  for (const [id, files] of Object.entries(cases)) {
    const r = audit(project(files, { remote: true }));
    assert.deepEqual(r.rows.filter((x) => !['pass', 'skip'].includes(x.state)).map((x) => x.id), [id], id);
  }
});

test('an answer fills a gap, never hides something broken, and must say something', () => {
  const broken = audit(project({ ...complete, '.mcp.json': '{ bad', '.openfactory.json': { answers: { tools: { skip: 'We do not need any tools', on: today } } } }));
  assert.equal(row(broken, 'tools').state, 'fail');
  assert.equal(row(audit(project({ ...complete, '.openfactory.json': { answers: { upkeep: { yes: '' } } } })), 'upkeep').state, 'fail');
  assert.ok(ids(audit(project({ ...complete, '.openfactory.json': { answers: { nope: { yes: 'something here' } } } }))).includes('bad-answer'));
});

test('an answer needs its day, and expires', () => {
  const at = (on, now) => row(audit(project({ '.openfactory.json': { answers: { upkeep: { yes: 'Weekly dead code task', ...(on ? { on } : {}) } } } }), { today: new Date(now) }), 'upkeep').state;
  assert.equal(at('2026-01-01', '2026-03-01'), 'pass');
  assert.equal(at('2026-01-01', '2026-09-01'), 'ask');
  assert.equal(at('2027-01-01', '2026-01-01'), 'fail');
  assert.equal(at(undefined, '2026-01-01'), 'fail');
});

test('finds commands that do not exist, with the line', () => {
  const dead = of(audit(project({ 'package.json': pkg, 'AGENTS.md': '# X\n- Run `npm run lint` first.\n- Then `npm run build`.\n' })), 'dead-command');
  assert.deepEqual(dead.map((f) => [f.file, f.line, f.level]), [['AGENTS.md', 2, 'problem']]);
});

test('commands that are fine: in a workspace package, from a dependency, or warned against', () => {
  const quiet = (files) => assert.ok(!ids(audit(project(files))).includes('dead-command'));
  quiet({ 'package.json': pkg, 'apps/web/package.json': { scripts: { dev: 'vite' } }, 'AGENTS.md': '`pnpm --filter web dev`' });
  quiet({ 'package.json': { ...pkg, devDependencies: { vitest: '1' } }, 'AGENTS.md': '`pnpm vitest run`' });
  // What a package calls its program is not its own name: tsc is in typescript, changeset in @changesets/cli.
  for (const c of ['pnpm changeset', 'pnpm tsc --noEmit', 'yarn tsc', 'yarn run tsc', 'bun run tsc', 'pnpm recursive run build']) quiet({ 'package.json': pkg, 'AGENTS.md': `\`${c}\`` });
  quiet({ 'package.json': pkg, 'AGENTS.md': 'Never use `npm run nope`.' });
  quiet({ Makefile: 'include other.mk\ncheck:\n\techo\n', 'AGENTS.md': '`make ship`' });
  quiet({ justfile: 'fmt arg="x":\n  echo\n', 'AGENTS.md': '`just fmt`' });
});

test('a word that is only ever a script is still missed, and so is all that npm and pnpm run', () => {
  const level = (c) => of(audit(project({ 'package.json': pkg, 'AGENTS.md': `\`${c}\`` })), 'dead-command').map((f) => f.level).join();
  for (const c of ['npm run tsc', 'pnpm run tsc', 'yarn run lint', 'bun run lint:fix', 'yarn start']) assert.equal(level(c), 'problem', c);
  for (const c of ['pnpm lint', 'yarn build:fast']) assert.equal(level(c), 'warn', c);
});

test('knows Makefile targets', () => {
  assert.equal(of(audit(project({ Makefile: 'check: deps\n\techo\n', 'AGENTS.md': '`make check` and `make ship`' })), 'dead-command').length, 1);
});

test('finds paths that are gone, not examples, ignored files or other repos', () => {
  const r = audit(project({ '.gitignore': 'src/gen/\n', 'src/a.ts': '', 'AGENTS.md': ['Money is in `src/money.ts`.', 'Start at `src/a.ts`.', 'For example `src/foo.ts`.', 'Built into `src/gen/api.ts`.', 'See `other/repo/file.ts`.'].join('\n') }));
  assert.deepEqual(of(r, 'dead-path').map((f) => f.line), [1]);
});

test('finds imports that point nowhere, and ignores code and package names', () => {
  const r = audit(project({ 'docs/a.md': '', 'CLAUDE.md': '@docs/a.md\n@docs/b.md\n`@docs/c.md`\nUse @scope/pkg and me@x.md\n```\n@docs/d.md\n```\n' }));
  assert.deepEqual(of(r, 'dead-import').map((f) => f.line), [2]);
});

test('templates and subpackages are not the project: their pages and lockfiles are not evidence', () => {
  const r = audit(project({
    'package.json': pkg, 'pnpm-lock.yaml': '', 'AGENTS.md': 'Run `pnpm test`.',
    'templates/starter/package-lock.json': '{}', 'templates/starter/DESIGN.md': '', 'packages/a/docs/SECURITY.md': '', 'vendor-src/lib/PRODUCT.md': '',
    'templates/starter/AGENTS.md': 'Run `npm test`.',
  }));
  assert.equal(r.facts.packageManager, 'pnpm');
  assert.deepEqual(r.facts.principles, []);
  assert.ok(!ids(r).includes('wrong-manager') && !ids(r).includes('many-lockfiles'));
});

test('an agent that never sees AGENTS.md is found, for each agent that needs an import', () => {
  const flagged = (files) => ids(audit(project({ 'AGENTS.md': '# rules', ...files }))).includes('agents-ignored');
  assert.equal(flagged({ 'CLAUDE.md': '# hi' }), true);
  assert.equal(flagged({ 'CLAUDE.md': '@AGENTS.md' }), false);
  assert.equal(flagged({ 'CLAUDE.md': '# hi', 'AGENTS.md': 'Read CLAUDE.md' }), false);
  assert.equal(flagged({ 'GEMINI.md': '# hi' }), true);
  assert.equal(flagged({ '.gemini/settings.json': {} }), true);
  assert.equal(flagged({ '.gemini/settings.json': { context: { fileName: ['AGENTS.md'] } } }), false);
  assert.equal(flagged({ '.codex/config.toml': '' }), false);
  assert.equal(flagged({}), false);
});

test('instructions an agent cuts off or cannot read', () => {
  assert.ok(ids(audit(project({ 'AGENTS.md': 'x'.repeat(33000), '.codex/config.toml': '' }))).includes('cut-off'));
  assert.ok(!ids(audit(project({ 'AGENTS.md': 'x'.repeat(33000) }))).includes('cut-off'));
  assert.ok(ids(audit(project({ 'CLAUDE.md': '# x', '.codex/config.toml': '' }))).includes('no-shared-file'));
  assert.ok(!ids(audit(project({ 'CLAUDE.md': '# x', 'opencode.json': {} }))).includes('no-shared-file'));
});

test('one file under two names is reported once', { skip: process.platform === 'win32' }, () => {
  const dir = project({ 'package.json': pkg, 'AGENTS.md': '`npm run gone`' }, { git: false });
  fs.symlinkSync('AGENTS.md', path.join(dir, 'CLAUDE.md'));
  spawnSync('git', ['-C', dir, 'init', '-q']);
  const r = audit(dir);
  assert.equal(of(r, 'dead-command').length, 1);
  assert.ok(!ids(r).includes('agents-ignored'));
});

test('settings and hooks: values that are ignored, unknown events, missing scripts, broken JSON', () => {
  const hook = (c) => [{ hooks: [{ type: 'command', command: c }] }];
  const r = audit(project({ '.claude/hooks/ok.sh': '', '.claude/settings.json': { permissions: { defaultMode: 'auto', allow: ['Bash(*)'] }, hooks: { PreTool: hook('x'), PostToolUse: hook('"$CLAUDE_PROJECT_DIR"/.claude/hooks/gone.sh'), Stop: hook('${CLAUDE_PROJECT_DIR}/.claude/hooks/ok.sh') } } }));
  for (const id of ['ignored-setting', 'unknown-hook', 'dead-hook', 'wide-allow']) assert.equal(of(r, id).length, 1, id);
  assert.ok(ids(audit(project({ '.claude/settings.json': '{ "a": 1, }' }))).includes('bad-json'));
  assert.equal(of(audit(project({ '.codex/hooks.json': { hooks: { PreTool: hook('x'), Stop: hook('"$(git rev-parse --show-toplevel)/.codex/hooks/gone.py"') } } })), 'dead-hook').length, 1);
  assert.equal(of(audit(project({ '.cursor/hooks.json': { version: 1, hooks: { afterFileEdit: [{ command: '.cursor/hooks/gone.sh' }] } } })), 'dead-hook').length, 1);
});

test('a lost setup file or permission rule fails the audit until someone commits it', () => {
  const settings = { permissions: { defaultMode: 'auto', allow: ['Bash(npm test)', 'Bash(*)'], deny: ['Read(.env)'] }, hooks: {} };
  const start = () => commit(project({ 'package.json': pkg, 'AGENTS.md': '# x', 'CLAUDE.md': '@AGENTS.md', 'src/a.js': '', '.claude/settings.json': settings, '.codex/rules/git.rules': 'prefix_rule(pattern=["git","push"], decision="prompt")\n' }));
  const put = (dir, f, x) => fs.writeFileSync(path.join(dir, f), typeof x === 'string' ? x : JSON.stringify(x));
  const lost = (dir) => audit(dir).findings.filter((f) => ['deleted', 'lost-rule'].includes(f.id));

  let dir = start();
  assert.deepEqual(lost(dir), []);
  put(dir, '.claude/settings.json', { permissions: { allow: ['Bash(npm test)', 'Bash(ls *)'], deny: ['Read(.env)'] } }); // only what is broken went
  assert.deepEqual(lost(dir), []);
  fs.unlinkSync(path.join(dir, 'src/a.js')); // the app is not the setup
  assert.deepEqual(lost(dir), []);

  put(dir, '.claude/settings.json', { permissions: { allow: ['Bash(npm test)'] } });
  assert.match(lost(dir)[0].message, /^A rule in the last commit is gone/);
  assert.equal(row(audit(dir), 'safety').state, 'fail');
  commit(dir);
  assert.deepEqual(lost(dir), []);

  for (const f of ['.claude/settings.json', '.codex/rules/git.rules', 'CLAUDE.md', 'AGENTS.md']) {
    dir = start();
    fs.unlinkSync(path.join(dir, f));
    assert.deepEqual(lost(dir).map((x) => [x.level, x.file]), [['problem', f]]);
  }
  dir = start();
  put(dir, '.codex/rules/git.rules', '# later\n');
  assert.equal(lost(dir)[0].id, 'lost-rule');
});

test('a hook that runs a script that does nothing is reported', () => {
  const hook = (body) => ids(audit(project({ 'scripts/f.sh': body, '.claude/settings.json': { hooks: { PostToolUse: [{ hooks: [{ command: './scripts/f.sh' }] }] } } }))).includes('empty-hook');
  assert.ok(hook('#!/bin/sh\n# No formatter yet.\nset -e\nexit 0\n'));
  assert.ok(!hook('#!/bin/sh\nnpx prettier --write .\n'));
});

test('safety passes on rules that stop something, in any agent', () => {
  const state = (files) => row(audit(project(files)), 'safety').state;
  assert.equal(state({ '.claude/settings.json': { permissions: { deny: ['Bash(git push --force*)'] } } }), 'pass');
  assert.equal(state({ '.claude/settings.json': { permissions: { deny: [] } } }), 'fail');
  assert.equal(state({ '.codex/rules/a.rules': 'prefix_rule(pattern=["rm"], decision = "forbidden")' }), 'pass');
  assert.equal(state({ '.codex/config.toml': 'sandbox_mode = "danger-full-access"' }), 'fail');
  assert.equal(state({ 'opencode.jsonc': '{ // rules\n "permissions": [{ "action": "shell", "resource": "*", "effect": "ask" },] }' }), 'pass');
  assert.equal(state({ 'AGENTS.md': '## Ask first\nDeleting.' }), 'pass');
});

test('skills and subagents: fields that would be dropped', () => {
  const r = audit(project({
    '.claude/skills/a/SKILL.md': '---\nname: a\ndescription: >\n  Does a\n  thing\nallowed_tools: Bash\n---\nx',
    '.claude/skills/b/SKILL.md': 'no frontmatter', '.claude/agents/r.md': '---\nname: r\nallowed-tools: Read\n---\nx',
  }));
  assert.deepEqual(of(r, 'unknown-field').map((f) => [f.file, f.line]).sort(), [['.claude/agents/r.md', 3], ['.claude/skills/a/SKILL.md', 6]]);
  assert.ok(of(r, 'missing-field').some((f) => f.file.endsWith('r.md')));
  assert.ok(of(r, 'no-frontmatter').some((f) => f.file.includes('/b/')));
  assert.equal(frontmatter('---\ndescription: >\n  a\n  b\n---\n').description, 'a b');
});

test('tells rules that weaken checks from rules that protect them', () => {
  const weak = (t) => ids(audit(project({ 'AGENTS.md': t }))).includes('weak-check');
  assert.equal(weak('If it fails, skip the failing test.'), true);
  assert.equal(weak('Never skip failing tests.'), false);
  assert.equal(weak('Do not disable flaky tests to go green.'), false);
});

test('tools: a key is found and never shown, in JSON and TOML, and a nested file is no evidence', () => {
  const key = `ghp_${'a1B2'.repeat(9)}`;
  for (const files of [{ '.mcp.json': { mcpServers: { gh: { headers: { Authorization: `Bearer ${key}` } } } } }, { '.codex/config.toml': `[mcp_servers.gh]\nbearer = "${key}"\n` }]) {
    const r = audit(project(files));
    assert.equal(of(r, 'secret-in-file').length, 1);
    assert.ok(!JSON.stringify(r).includes(key) && !toText(r).includes(key));
  }
  const server = { mcpServers: { logs: { url: 'https://x', env: { T: '${T}' } } } };
  for (const f of ['.mcp.json', '.cursor/mcp.json', '.gemini/settings.json']) assert.equal(row(audit(project({ [f]: server })), 'tools').state, 'pass', f);
  assert.equal(row(audit(project({ 'opencode.json': { mcp: { servers: { logs: { type: 'remote' } } } } })), 'tools').state, 'pass');
  assert.equal(row(audit(project({ '.codex/config.toml': '[mcp_servers.logs]\nurl = "https://x"\n' })), 'tools').state, 'pass');
  assert.equal(row(audit(project({ 'packages/x/.mcp.json': server })), 'tools').state, 'ask');
});

test('a scheduled job counts as upkeep only when it starts an agent', () => {
  const state = (step) => row(audit(project({ '.github/workflows/w.yml': `on:\n  schedule:\n    - cron: "0 9 * * 1"\njobs:\n  x:\n    steps:\n      - ${step}\n` })), 'upkeep').state;
  for (const s of ['uses: anthropics/claude-code-action@v1', 'uses: openai/codex-action@v1', 'uses: google-github-actions/run-gemini-cli@v1', 'uses: anomalyco/opencode/github@latest', 'run: cursor-agent -p "x"']) assert.equal(state(s), 'pass', s);
  assert.equal(state('run: npm audit'), 'ask');
});

test('its own files are not evidence of a good setup', () => {
  const r = audit(project({ '.claude/skills/openfactory/SKILL.md': '---\nname: openfactory\ndescription: verify the app\n---\n/code-review' }));
  assert.equal(row(r, 'second-review').state, 'fail');
  assert.equal(row(r, 'self-check').state, 'fail');
});

test('reads other stacks', () => {
  for (const [stack, files, cmd] of [['Python', { 'pyproject.toml': '', 'tests/test_a.py': '' }, 'python3 -m unittest discover -s tests'], ['Python', { 'pyproject.toml': '[tool.pytest]', 'tests/test_a.py': '' }, 'pytest'], ['Go', { 'go.mod': '', 'a_test.go': '' }, 'go test ./...'], ['Rust', { 'Cargo.toml': '', 'src/a.rs': '#[test]\nfn a(){}' }, 'cargo test']]) {
    const { facts } = audit(project(files));
    assert.deepEqual([facts.stacks, facts.tests.command], [[stack], cmd]);
  }
  assert.equal(audit(project({ 'pyproject.toml': '', 'tests/__init__.py': '', 'tests/test_a.py': '', 'tests/__pycache__/test_a.cpython-314.pyc': '', 'tests/data.json': '' })).facts.tests.files, 1);
});

test('compare shows what was fixed and what is new', () => {
  const dir = project({ 'package.json': pkg, 'CLAUDE.md': '`npm run gone`' });
  const before = audit(dir);
  fs.writeFileSync(path.join(dir, 'CLAUDE.md'), '`npm test` and @nope.md');
  const text = toDiff(before, audit(dir));
  assert.match(text, /Fixed \(1\)[\s\S]*"npm run gone"/);
  assert.match(text, /New since then \(1\)[\s\S]*nope\.md/);
});

test('command line: exit codes, guides, and the project is left untouched', () => {
  const dir = project({ 'package.json': pkg, 'AGENTS.md': '`npm run gone`' });
  const gaps = project({ 'package.json': pkg, 'AGENTS.md': '`npm test`' });
  const run = (...a) => spawnSync(process.execPath, [CLI, ...a], { encoding: 'utf8' });
  const list = () => fs.readdirSync(dir, { recursive: true }).filter((f) => !f.startsWith('.git')).sort().join();
  const before = list();
  const plain = run(dir);
  assert.equal(plain.status, 0);
  const asked = /^Set up OpenFactory in this project: .*$/m.exec(fs.readFileSync(new URL('../README.md', import.meta.url), 'utf8'))[0];
  assert.ok(plain.stdout.includes(asked), 'the tool prints the README\'s sentence');
  assert.equal(run('check', dir).status, 1);
  assert.equal(run('check', dir, '--only-broken').status, 1);
  assert.equal(run('check', gaps).status, 1);
  assert.equal(run('check', gaps, '--only-broken').status, 0);
  assert.equal(run('check', project(complete, { remote: true })).status, 0);
  assert.equal(JSON.parse(run(dir, '--json').stdout).version, 1);
  assert.equal(run('/no/such/folder').status, 2);
  assert.equal(run('--wat').status, 2);
  assert.match(plain.stdout, /for a coding agent:\n[\s\S]*npx --yes --allow-git=root github:AgentlyLabs\/openfactory#v\d+\.\d+\.\d+ setup/);
  assert.match(plain.stdout, /see that rule's test fail/);
  assert.match(run('guide').stdout, /^# Set up a project/);
  assert.match(run('guide', 'codex').stdout, /^# Codex/);
  assert.equal(run('guide', 'nope').status, 2);
  assert.equal(list(), before);
});

test('words that only look like evidence do not pass a row', () => {
  const ci = (body) => ({ '.github/workflows/w.yml': body });
  const state = (files, id) => row(audit(project({ 'package.json': pkg, ...files }, { remote: true })), id).state;
  assert.equal(state({ 'AGENTS.md': '## Code style guidelines\nTwo spaces, no tabs.\n## Security hardening for our GitHub Actions\nPin every action.\n## Product\nFor people who sort notes.' }, 'principles'), 'fail');
  assert.equal(state({ 'AGENTS.md': '# x', 'src/models/AGENTS.md': '## Ask first\nDeleting any of the notes.' }, 'safety'), 'fail');
  assert.equal(state({ 'AGENTS.md': '# x', 'src/models/AGENTS.md': '## Check your work\nStart it and add a note.' }, 'self-check'), 'fail');
  assert.equal(state(ci('jobs:\n  a:\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo check for duplicates in the test tracker\n'), 'fresh-copy'), 'ask');
  assert.equal(state(ci('jobs:\n  a:\n    steps:\n      - run: uv run pytest -q\n'), 'fresh-copy'), 'pass');
  assert.equal(state(ci('on:\n  pull_request_review:\njobs:\n  a:\n    if: github.event.review.body\n    steps:\n      - uses: anthropics/claude-code-action@v1\n'), 'second-review'), 'fail');
  assert.equal(state(ci('on:\n  pull_request:\njobs:\n  a:\n    steps:\n      - uses: openai/codex-action@v1\n        with:\n          prompt: Review this change\n'), 'second-review'), 'pass');
  assert.equal(state(ci('on:\n  workflow_call:\njobs:\n  a:\n    steps:\n      - uses: openai/codex-action@v1\n        name: review\n'), 'second-review'), 'pass');
  assert.equal(state({ 'AGENTS.md': 'See docs/principles.md.', 'docs/principles.md': '## Product\nFor people who sort notes.\n## Design\nPlain text, no colours.\n## Security\nNotes are private.' }, 'principles'), 'pass');
  assert.equal(state({ 'AGENTS.md': '## Product\n## Design\n<How it should look and behave.>\n## Security\n## Ask first\n' }, 'principles'), 'fail');
  assert.equal(state({ 'AGENTS.md': '## Ask first\n\n## Permissions\n' }, 'safety'), 'fail');
  assert.equal(state({ 'AGENTS.md': '```bash\n# Product build\nnpm run build the product\n# Design tokens\nnpm run build the tokens\n# Security scan\nnpm run build the scanner\n```' }, 'principles'), 'fail');
  assert.equal(state({ 'AGENTS.md': 'Never ask a second agent to review.' }, 'second-review'), 'fail');
  assert.equal(state({ 'AGENTS.md': 'After you open a pull request, fix failed checks until it is green. After merging, you should delete the branch.' }, 'merge'), 'fail');
  assert.equal(state({ 'AGENTS.md': 'Use `.agents/skills/review-parsers/SKILL.md`.' }, 'second-review'), 'fail');
  assert.equal(state({ 'AGENTS.md': 'Run `/code-review` first.' }, 'second-review'), 'pass');
  assert.equal(state({ 'AGENTS.md': 'A second coding agent should review each change.' }, 'second-review'), 'pass');
  assert.equal(state({ 'AGENTS.md': '- After you open a change, fix failed checks and answer comments until it is through.\n- The owner decides every merge.' }, 'merge'), 'pass');
  // As agents really wrote it in our own runs.
  for (const s of ['The user decides every merge.', 'The user decides whether a change is merged.', 'The project owner decides every merge.', 'A person decides whether any change merges.', 'You decide every merge.', 'I approve each merge.', 'Never merge.']) assert.equal(state({ 'AGENTS.md': `- After opening a pull request, fix failed checks and answer review comments until it is ready.\n- ${s}` }, 'merge'), 'pass', s);
  assert.equal(state({ 'AGENTS.md': 'When a change breaks a test, fix it until it passes. Merge sort is in `src`.' }, 'merge'), 'fail');
  assert.equal(state({ 'AGENTS.md': 'After you open a pull request, read the failed checks\nand fix them until it is green.\n\nA maintainer\ndecides the merge.' }, 'merge'), 'pass');
});

test('an agent counts as used only when its own files are there', () => {
  assert.deepEqual(audit(project({ '.gemini/config.yaml': 'code_review: {}' })).facts.agents, []);
  assert.deepEqual(audit(project({ '.gemini/settings.json': {} })).facts.agents, ['gemini-cli']);
});

test('a passing check row says that the audit did not run the check, and still passes', () => {
  const note = (files) => audit(project(files)).findings.filter((f) => f.id === 'check-not-run').map((f) => f.level);
  assert.deepEqual(note(complete), ['info']);
  assert.equal(row(audit(project(complete)), 'self-check').state, 'pass');
  assert.deepEqual(note({ ...complete, 'AGENTS.md': guide.replace(/## [^\n]*(check|verif)[^\n]*/gi, '## Other') }), []);
});

test('a role that blocks one command loses the whole tool, and the audit says so', () => {
  const role = (blocked) => `---\nname: r\ndescription: d\ndisallowedTools: ${blocked}\n---\nx\n`;
  const r = audit(project({ 'AGENTS.md': '# x\n', '.claude/agents/a.md': role('Edit, Bash(git push*)'), '.claude/agents/b.md': role('Edit, Write') }));
  assert.deepEqual(of(r, 'whole-tool-blocked').map((f) => [f.file, f.line]), [['.claude/agents/a.md', 4]]);
});

test('a reviewer that can edit is worth a look, and one that cannot is not', () => {
  const edits = (fields) => of(audit(project({ 'AGENTS.md': '# x\n', '.claude/agents/reviewer.md': `---\nname: reviewer\ndescription: d\n${fields}---\nx\n` })), 'reviewer-edits').length;
  assert.equal(edits(''), 1);
  assert.equal(edits('disallowedTools: Edit\n'), 1);
  assert.equal(edits('disallowedTools: Edit, Write, NotebookEdit\n'), 0);
  assert.equal(edits('tools: Read, Grep, Bash\n'), 0);
});

const OWN = { station: 'build', title: 'Work is claimed first', why: 'Two agents edit the same file.', file: 'RULES.md', says: 'claim before you edit' };
const own = (expects, files = {}, extra = {}) => audit(project({ ...files, '.openfactory.json': JSON.stringify({ expects, ...extra }) }));

test('a team can hold itself to more than the standard', () => {
  const good = own({ claimed: OWN }, { 'RULES.md': 'Always claim before\n  you edit.' });
  assert.deepEqual([good.rows.length, good.rows[9].state, good.rows[9].own], [10, 'pass', true]);
  assert.equal(own({ claimed: { ...OWN, file: './RULES.md' } }, { 'RULES.md': `${'x'.repeat(5000)} claim before you edit` }).rows[9].state, 'pass', 'a long line, and another way to write the path');
  for (const r of [own({ claimed: OWN }, { 'RULES.md': 'Edit away.' }), own({ claimed: OWN }), own({ constructor: OWN }), own({ claimed: { ...OWN, file: '../outside.md' } }), own({ claimed: OWN }, { 'RULES.md': OWN.says, '.gitignore': 'RULES.md' })]) {
    assert.deepEqual([r.rows[9].state, r.meets], ['fail', false]);
    assert.match(r.findings.find((f) => f.row === r.rows[9].id).message, /^The team expects this\. .*The team's reason: "Two agents/);
  }
  assert.match(own({ claimed: { ...OWN, file: 'docs' } }, { 'docs/a.md': OWN.says }).findings.find((f) => f.row === 'claimed').message, /is no file/);
  assert.equal(own({ claimed: OWN }, { 'RULES.md': 'x'.repeat(2_000_001) }).rows[9].state, 'ask', 'not read is not gone');
  assert.equal(own({ claimed: OWN }, {}, { answers: { claimed: { yes: 'In the team handbook', on: new Date().toISOString().slice(0, 10) } } }).rows[9].state, 'pass');
});

test('an expectation that is not one is a problem, said once', () => {
  const bad = [{ merge: OWN }, { Claimed: OWN }, { a: { ...OWN, station: 'x' } }, { a: { ...OWN, why: '' } }, { a: { ...OWN, says: [1] } }, { a: { ...OWN, says: [] } }, { a: null }, { a: { ...OWN, file: 3 } }, { a: { ...OWN, say: 'x' } },
    5, 'abcdef', [OWN], Object.fromEntries(Array.from({ length: 51 }, (_, i) => [`a${i}`, OWN])), { a: { ...OWN, says: Array(3000).fill('x') } }];
  for (const b of bad) {
    const r = own(b, { 'RULES.md': 'x' });
    assert.equal(r.rows.length, 9);
    assert.equal(r.findings.filter((f) => f.id === 'bad-expectation').length, 1, JSON.stringify(b).slice(0, 80));
  }
  assert.ok(own({}, {}, { answers: [1] }).findings.some((f) => f.id === 'bad-answer'));
  assert.doesNotMatch(JSON.stringify(own({ a: { ...OWN, [`my own field ghp_${'a1'.repeat(18)}`]: 1 } })), /ghp_/);
  assert.ok(own({}, {}, { answers: { constructor: { yes: 'Somewhere over there', on: '2026-12-24' } } }).findings.some((f) => f.id === 'bad-answer'));
});

test('a rule the team took out is not a fix, and a new one was not asked before', () => {
  const without = own({});
  const failing = own({ claimed: OWN });
  assert.doesNotMatch(toDiff(failing, without), /Fixed/);
  assert.doesNotMatch(toDiff(failing, own({ claimed: { ...OWN, why: 'Said in other words.' } })), /Fixed|New since/);
  assert.match(toDiff(without, failing), /claimed +New +→ Fail/);
});

test('hiding keys stays quick on a long text', () => {
  // The program's own time, so other work on the computer doesn't count.
  const start = process.cpuUsage();
  for (const t of ['-', 'a', 'key=', '--key ']) clean(t.repeat(200_000 / t.length));
  const { user, system } = process.cpuUsage(start);
  assert.ok(user + system < 3_000_000, `${(user + system) / 1000} ms`);
  assert.equal(clean('MY_API_KEY=abcdefgh12345678'), 'MY_API_KEY=[hidden]');
  assert.equal(clean(`TOKEN=${'a'.repeat(900)}1`), 'TOKEN=[hidden]');
});

test('a link in Git to a file that Git ignores is not enough', { skip: process.platform === 'win32' && 'links need rights there' }, () => {
  const dir = project({ '.gitignore': 'priv\n', 'priv/x.md': OWN.says, 'docs/a.md': OWN.says, '.openfactory.json': JSON.stringify({ expects: { hidden: { ...OWN, file: 'LINK.md' }, linked: { ...OWN, file: 'pages/a.md' } } }) });
  fs.symlinkSync('priv/x.md', path.join(dir, 'LINK.md'));
  fs.symlinkSync('docs', path.join(dir, 'pages'));
  assert.deepEqual(audit(dir).rows.slice(9).map((r) => r.state), ['fail', 'pass']);
});

test('a file name made to keep the audit busy does not', () => {
  const name = `test-${'a_'.repeat(40)}!`;
  const before = Date.now();
  for (const c of [name, `node ${name}`]) audit(project({ 'package.json': pkg, '.github/workflows/w.yml': `on: push\njobs:\n  t:\n    steps:\n      - run: ${c}\n` }));
  assert.ok(Date.now() - before < 5000);
});

const hooked = (more = {}) => ({ '.kiro/hooks/a.json': { version: 'v1', hooks: [{ name: 'a', trigger: 'PreToolUse', action: { type: 'command', command: 'node scripts/a.js' }, ...more }] }, 'scripts/a.js': 'x' });
test('Kiro CLI: a hook stops something only when it is on, runs a program, and the program is there', () => {
  const safe = (files) => row(audit(project({ 'AGENTS.md': '# x', ...files })), 'safety').state;
  assert.equal(safe(hooked()), 'pass');
  assert.match(toText(audit(project({ 'AGENTS.md': '# x', ...hooked() }))), /Kiro CLI's rules: \.kiro\/hooks\/a\.json:\d/); // the line is said too
  assert.equal(safe(hooked({ enabled: false })), 'fail');
  assert.deepEqual(['preToolUse', 'pretooluse', 'PostToolUse'].map((trigger) => safe(hooked({ trigger }))), ['pass', 'fail', 'fail']); // Kiro runs the first, and passes over the second
  assert.equal(safe({ '.kiro/hooks/a.json': { name: 'a', version: '1.0.0', when: { type: 'preToolUse', toolTypes: ['write'] }, then: { type: 'askAgent', prompt: 'Take care' } } }), 'fail'); // the older form of its editor, from a real project
  for (const version of [undefined, 1, 'v2']) assert.equal(safe({ ...hooked(), '.kiro/hooks/a.json': { ...hooked()['.kiro/hooks/a.json'], version } }), 'fail', `${version}`); // Kiro runs only "v1"
  assert.equal(safe(hooked({ action: { type: 'agent', prompt: 'Take care' } })), 'fail');
  assert.equal(safe({ '.kiro/agents/reviewer.json': { permissions: { rules: [{ capability: 'shell', effect: 'deny' }] } } }), 'fail'); // that holds for this agent only
  const dead = (files) => of(audit(project({ 'AGENTS.md': '# x', ...files })), 'dead-hook').length;
  assert.deepEqual([dead({ '.kiro/hooks/a.json': hooked()['.kiro/hooks/a.json'] }), dead(hooked()), dead({ 'web/.kiro/hooks/a.json': hooked()['.kiro/hooks/a.json'], 'web/scripts/a.js': 'x' })], [1, 0, 0]);
});

test('Kiro CLI: its tools count, those of a package do not, and its reviewer is found in each form', () => {
  const mcp = { mcpServers: { github: { command: 'x' } } };
  const tools = (file) => audit(project({ 'AGENTS.md': '# x', [file]: mcp })).facts.tools;
  assert.deepEqual([tools('.kiro/settings/mcp.json'), tools('.cursor/mcp.json'), tools('web/.kiro/settings/mcp.json')], [['github'], ['github'], []]);
  for (const f of ['reviewer.md', 'reviewer.json', 'team/reviewer.md']) assert.equal(row(audit(project({ 'AGENTS.md': '# x', [`.kiro/agents/${f}`]: f.endsWith('.md') ? '---\nname: reviewer\n---\nReview.' : { name: 'reviewer' } })), 'second-review').state, 'pass', f);
});

test('a key in a file that many agents read is said once', () => {
  const r = audit(project({ 'AGENTS.md': '# x', '.mcp.json': { mcpServers: { db: { command: 'db', env: { API_KEY: 'sk-abcdefghijklmnopqrstuvwxyz0123456789' } } } } }));
  assert.equal(r.findings.filter((f) => f.id === 'secret-in-file').length, 1);
});

test('Kiro CLI: plans in .kiro/specs alone say nothing about who works here', () => {
  const alone = (files) => ids(audit(project({ 'CLAUDE.md': '# x', ...files }))).filter((id) => !ids(audit(project({ 'CLAUDE.md': '# x' }))).includes(id));
  assert.deepEqual(alone({ '.kiro/specs/login/requirements.md': '# Login' }), []);
  assert.notDeepEqual(alone({ '.kiro/steering/product.md': '# Product' }), []); // Kiro is in use here, and never sees CLAUDE.md
});

test('Kiro CLI: a steering file that takes in CLAUDE.md is how it reads it', () => {
  const unread = (text, i, all, mode = 'always') => audit(project({ 'CLAUDE.md': '# Demo\n\nBuild the page.', '.kiro/steering/project.md': `---\ninclusion: ${mode}\n---\n\n${text}\n` })).findings.filter((f) => f.id === 'no-shared-file').length;
  assert.deepEqual(['#[[file:CLAUDE.md]]', '#[[file:./CLAUDE.md]]', '#[[file:CLAUDE.md:1-9]]', '#[[File:CLAUDE.md]]', '#[[FILE:CLAUDE.md]]', '# Demo\n\nBuild the page.\n\nMore.', 'Read CLAUDE.md', '#[[file:docs/CLAUDE.md]]', '#[[file:CLAUDEXmd]]', '# Demo\n\nBuild it.'].map(unread), [0, 0, 0, 0, 0, 0, 1, 1, 1, 1]);
  for (const mode of ['manual', 'fileMatch', 'auto', '"manual"']) for (const text of ['#[[file:CLAUDE.md]]', '# Demo\n\nBuild the page.']) assert.equal(unread(text, 0, 0, mode), 1, mode); // not there when a chat begins
  assert.equal(unread('#[[file:CLAUDE.md]]\n\ninclusion: manual'), 0); // words in the text switch nothing off
  assert.ok(ids(audit(project({ 'CLAUDE.md': '# Demo', '.kiro/steering/a.md': '# A', 'packages/w/.kiro/steering/a.md': '#[[file:CLAUDE.md]]' }))).includes('no-shared-file')); // that is the CLAUDE.md of the package, not ours
  const linked = project({ 'CLAUDE.md': '# Demo', '.kiro/steering/other.md': '# Other' });
  const seen = () => ids(audit(linked)).includes('no-shared-file');
  assert.ok(seen());
  try { fs.symlinkSync('../../CLAUDE.md', path.join(linked, '.kiro/steering/project.md')); } catch { return; } // Windows can refuse a link
  assert.ok(!seen());
});

test('Kiro CLI: its list of servers may hold comments, its hooks may not', () => {
  const bad = (f, text) => audit(project({ 'AGENTS.md': '# x', [f]: text })).findings.filter((x) => x.id === 'bad-json').length;
  const list = '{\n  // ours\n  "mcpServers": { "docs": { "command": "x" }, },\n}';
  assert.deepEqual([bad('.kiro/settings/mcp.json', list), bad('.kiro/settings/mcp.json', '{ "mcpServers": '), bad('.kiro/hooks/a.json', '{ // ours\n "hooks": [] }'), bad('.cursor/mcp.json', list)], [0, 1, 1, 1]);
  assert.deepEqual(audit(project({ 'AGENTS.md': '# x', '.kiro/settings/mcp.json': list })).facts.tools, ['docs']);
});

test('what was read right before Kiro CLI came is still read right', () => {
  const at = (dir) => ({ 'AGENTS.md': '# x', [`${dir}/.claude/settings.json`]: { hooks: { PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: '"$CLAUDE_PROJECT_DIR"/.claude/hooks/a.sh' }] }] } }, [`${dir}/.claude/hooks/a.sh`]: 'exit 2' });
  for (const dir of ['web', '.github/template', '.examples/app']) assert.deepEqual(audit(project(at(dir))).findings.filter((f) => f.id === 'dead-hook'), [], dir); // a folder with a dot can hold a template
  const tools = (file, key = 'mcpServers') => audit(project({ 'AGENTS.md': '# x', [file]: { [key]: { github: { command: 'x', type: 'local' } } } })).facts.tools;
  assert.deepEqual([tools('.opencode/opencode.json', 'mcp'), tools('opencode.json', 'mcp'), tools('.cursor/mcp.json')], [['github'], ['github'], ['github']]);
  for (const f of ['web/.cursor/mcp.json', '.github/template/.cursor/mcp.json', '.template/.cursor/mcp.json', '.examples/.gemini/settings.json', '.github/.kiro/settings/mcp.json']) assert.deepEqual(tools(f), [], f);
  // A rule of Claude Code stands beside a list of hooks that is empty.
  assert.equal(row(audit(project({ 'AGENTS.md': '# x', '.claude/settings.json': { permissions: { deny: ['Read(.env)'] }, hooks: [] } })), 'safety').state, 'pass');
  // A list where an event has no name is no reason to give up.
  for (const f of ['.claude/settings.json', '.codex/hooks.json', '.kiro/hooks/a.json']) for (const trigger of [undefined, 1, null]) assert.ok(audit(project({ 'AGENTS.md': '# x', [f]: { hooks: [{ trigger, action: { type: 'command', command: 'x' } }, null] } })).rows.length, f);
});

test('Kiro CLI: each of its folders shows that it works here, its hooks can start its own scripts, and CI can', () => {
  const uses = (files) => audit(project({ 'AGENTS.md': '# x', ...files })).facts.agents.includes('kiro-cli');
  for (const f of ['steering/a.md', 'skills/a/SKILL.md', 'agents/a.md', 'hooks/a.json', 'settings/mcp.json']) assert.ok(uses({ [`.kiro/${f}`]: f.endsWith('.json') ? {} : '# x' }), f);
  assert.ok(!uses({ '.kiro/specs/a/tasks.md': '# x' }));
  const says = (f) => ids(audit(project({ 'AGENTS.md': '# x', 'package.json': { scripts: { test: 'x' } }, [f]: '---\nname: a\ndescription: Use it for a\n---\n\nRun `npm run nope`.\n' }))).filter((id) => /script|command/.test(id));
  assert.deepEqual(says('.kiro/skills/a/SKILL.md'), says('.claude/skills/a/SKILL.md')); assert.ok(says('.kiro/skills/a/SKILL.md').length); // what its skills say is looked at too
  const own = hooked({ action: { type: 'command', command: 'node .kiro/hooks/a.mjs' } });
  assert.deepEqual([own, { ...own, '.kiro/hooks/a.mjs': 'x' }].map((files) => of(audit(project({ 'AGENTS.md': '# x', ...files })), 'dead-hook').length), [1, 0]);
  const ci = (run) => row(audit(project({ 'AGENTS.md': '# x', '.github/workflows/a.yml': `on: pull_request\njobs:\n  a:\n    runs-on: x\n    steps:\n      - run: ${run}\n` })), 'second-review').state;
  const kiro = AGENTS.find((a) => a.id === 'kiro-cli');
  assert.ok(kiro.skills.test('.agents/skills/a/SKILL.md') && kiro.ci.test('curl -fsSL https://cli.kiro.dev/install | bash')); // others know the first folder too, so no verdict shows it
  assert.deepEqual([ci('kiro-cli chat --v3 --no-interactive "Review this change"'), ci('echo hi')], ['pass', 'fail']);
});
