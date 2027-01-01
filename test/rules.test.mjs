// A rule refuses what its page says, whichever AI does the work: the script in the project before it happens, and OpenFactory after a step.
import './tmp.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { AGENTS } from '../src/agents.mjs';
import { audit } from '../src/audit.mjs';
import { commandsIn, readRule, refusedCommand, refusedFile, rulesFrom, VERSION } from '../src/hold.mjs';
import { planRules, script, scriptIs, toRules, wired } from '../src/rules.mjs';
import { CLI, ROOT, commit, complete, project } from './helpers.mjs';

const posix = { skip: process.platform === 'win32' };
const page = (lines, more = '') => `---\nname: Shared computer\ndoes: keeps others at work\nkind: rule\n${more}---\n# Shared computer\n\nOthers work on this\ncomputer too. Ask who owns a thing.\n\n## Refuses\n${lines}\n\n## More\n- Nothing: here counts\n`;
const role = (id, edits = 'yes') => `---\nname: ${id}\ndoes: works\nedits: ${edits}\n${edits === 'no' ? 'reviews: yes\n' : ''}---\nWork.\n`;
const factory = (rule, more = {}) => ({
  'factory/factory.json': { openfactory: 1 }, 'factory/roles/builder.md': role('Builder'), 'factory/roles/cleaner.md': role('Cleaner'), 'factory/roles/reviewer.md': role('Reviewer', 'no'),
  'factory/workflows/feature.md': '---\nname: F\ndoes: d\nstarts: s\ndone: d\n---\n## Build\n- By: builder\n\n## Clean\n- By: cleaner\n\n## Review\n- By: reviewer\n- Next: end\n',
  'factory/extensions/shared.md': rule, ...more });
const held = (rule, more) => { const dir = fs.realpathSync.native(project({ ...factory(rule), 'factory/hold.mjs': script(), ...more })); return dir; };
const hook = (dir, input, env = {}) => spawnSync(process.execPath, [path.join(dir, 'factory/hold.mjs')], { cwd: dir, encoding: 'utf8', input: typeof input === 'string' ? input : JSON.stringify(input), env: { ...process.env, ...env } });
const shell = (command, cwd) => ({ tool_name: 'Bash', tool_input: { command }, cwd });
const edit = (file_path, cwd) => ({ tool_name: 'Edit', tool_input: { file_path }, cwd });
const refused = (r) => { assert.ok([0, 2].includes(r.status), r.stderr); return r.status === 2; };
const cli = (dir, ...args) => spawnSync(process.execPath, [CLI, ...args], { cwd: dir, encoding: 'utf8', env: { ...process.env, OPENFACTORY_HOME: home } });
// No agent of this computer counts as one in use: only what the project itself shows, and one worker that is no AI we know.
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'of-home-'));
fs.writeFileSync(path.join(home, 'workers.json'), JSON.stringify({ workers: [{ name: 'mine', command: 'x', run: { builder: ['{task}'], reviewer: ['{task}'] } }] }));

const REFUSES = ['pkill *, except pkill -f mine*', 'git push --force*', 'git push -f', 'rm -rf *', 'npm publish*', './scripts/live.sh*', 'npm test', 'node*', 'terraform*', 'SKIP_CHECKS=*', 'TOOL=/opt/bin*'].map((c) => `- Command: ${c}`).join('\n');
const TABLE = {
  no: ['pkill node', '/usr/bin/pkill node', '  pkill   node  ', 'pkill -f node', 'pkill "node"', 'sudo pkill node', 'FOO=1 pkill node', 'env A=b pkill node', 'timeout 5s pkill node', 'nohup pkill node &',
    'cd x && pkill node', 'cd x; pkill node', 'true || pkill node', 'ls | xargs pkill node', 'echo $(pkill node)', 'echo "$(pkill node)"', 'x=`pkill node`', 'cat <(pkill node)', '(pkill node)', '{ pkill node; }',
    'if true; then pkill node; fi', 'for i in 1 2; do pkill $i; done', 'ls\npkill node', 'ls # look\npkill node', 'cat <<EOF\ntext\nEOF\npkill node', 'cat <<\'A\' <<"B"\nA\nB\npkill node', 'pkill node > /dev/null 2>&1', 'pkill \\\n  node',
    'echo $((1 << 2)); pkill node', 'bash -lc "cd x && pkill node"', "echo 'it'\\''s'; pkill node", "echo $'it\\'s'; pkill node", 'git push -f', 'git push -fu origin x', 'git push origin main --force-with-lease', 'cd x && git push --force',
    '/usr/bin/git push --force', 'git -C ../x push --force', 'git -c a=b push origin --force', 'git push --force>log', 'rm -rf build', 'rm -fr build', 'rm -r -f build', 'npm publish --tag next', './scripts/live.sh now', 'bash -c ./scripts/live.sh', 'npm test', 'node_env=x node a.js', 'x=$(node a.js)',
    'SKIP_CHECKS=1 git push', 'export SKIP_CHECKS=1', 'env SKIP_CHECKS=1 git push', 'SKIP_CHECKS=1', 'CI=1 SKIP_CHECKS=1 git push', 'export CI=1 SKIP_CHECKS=1', 'export CI SKIP_CHECKS=1', 'cd x && SKIP_CHECKS="a b" git push', 'export A=b; node a.js', 'TOOL=/opt/bin/x ls'],
  yes: ['node_version=$(cat .nvmrc)', 'terraform_dir=infra; ls "$terraform_dir"', 'node_list[0]=a', 'node_env=x npm start', 'export node_env=x', 'export node_env', 'unset SKIP_CHECKS', 'echo SKIP_CHECKS=1', 'echo "$SKIP_CHECKS"', 'SKIP_CHECKS_TOO=1 git push', 'git commit -m "SKIP_CHECKS=1"', 'MY=SKIP_CHECKS=1 ls', 'bin/x', 'binwalk a', 'echo "pkill node"', "echo 'pkill node'", 'echo pkill node', 'kill $(pgrep node)', 'pkill', 'pkill -f mine-server', 'pkillall node', 'man pkill', '# pkill node', 'ls # a; pkill node', 'cat <<EOF\npkill node\nEOF', "cat <<-'X'\n\tpkill node\n\tX\nls",
    'git commit -F - <<EOF\n$x pkill node\nEOF', 'git commit -m "no git push --force"', 'git commit -m "--force"', 'git push', 'git push origin main', 'git push origin feature-f', 'git stash push --force', 'git log --grep "push --force"',
    'echo a \\; pkill node', 'echo a > pkill node', 'rm -r build', 'rm file', 'npm run publish', 'npm test -- one.test.js', 'cat scripts/live.sh', '', '"', '$(', 'echo "a', "echo '", '<<', '`'],
};
test('each command is refused or not, by what a shell would really run', () => {
  const rules = rulesFrom(['x.md'], () => page(REFUSES));
  assert.equal(rules[0].lines.length, 11);
  assert.ok(TABLE.no.length + TABLE.yes.length >= 40);
  for (const c of TABLE.no) assert.ok(refusedCommand(rules, c), `goes through: ${c}`);
  for (const c of TABLE.yes) assert.equal(refusedCommand(rules, c), undefined, `is refused: ${c}`);
});

test('an exception covers the whole command, and asking for a program does not run it', () => {
  const goes = (line, command) => !refusedCommand(rulesFrom(['x.md'], () => page(line)), command);
  const RM = '- Command: rm -rf *, except rm -rf dist, rm -rf build/*';
  for (const c of ['rm -rf dist', 'rm -fr dist', 'rm -r -f dist', 'sudo rm -rf dist', 'rm -rf build/a']) assert.ok(goes(RM, c), `is refused: ${c}`);
  for (const c of ['rm -rf dist src', 'rm -rfv dist', 'rm -rf dist --no-preserve-root', 'rm -rf dist && rm -rf src', 'rm -rf src']) assert.ok(!goes(RM, c), `goes through: ${c}`);
  const PUSH = '- Command: git push --force*, except git push --force-with-lease*';
  for (const c of ['git push --force-with-lease', 'git push origin main --force-with-lease', 'git push --force-with-lease=main origin']) assert.ok(goes(PUSH, c), `is refused: ${c}`);
  for (const c of ['git push --force --force-with-lease', 'git push --force-with-lease origin --force']) assert.ok(!goes(PUSH, c), `goes through: ${c}`);
  for (const c of ['command -v docker >/dev/null || echo no', 'command -V docker', 'command -pv docker', 'which docker', 'type docker']) assert.ok(goes('- Command: docker*', c), `is refused: ${c}`);
  for (const c of ['npm test', 'npm ci', 'CI=1 npm test']) assert.equal(goes('- Command: CI=* npm*, except CI=1 npm test', c), true, `is refused: ${c}`);
  for (const c of ['CI=0 npm test', 'CI=1 npm ci']) assert.ok(!goes('- Command: CI=* npm*, except CI=1 npm test', c), `goes through: ${c}`);
  for (const c of ['command docker ps', 'command -p docker ps', 'command -v docker && docker ps', 'sudo -u me docker ps', 'npx --yes docker ps']) assert.ok(!goes('- Command: docker*', c), `goes through: ${c}`);
});

test('"**/" also stands for no folder', () => {
  const no = (pattern, file) => !!refusedFile(rulesFrom(['x.md'], () => page(`- Edit: ${pattern}`)), [file]);
  for (const [p, f] of [['**/.env', '.env'], ['**/.env', 'a/b/.env'], ['**/*.sql', 'a.sql'], ['src/**/*.sql', 'src/a.sql'], ['src/**/*.sql', 'src/a/b/c.sql'], ['a/**/b/**/c', 'a/b/c'], ['**/**/x', 'x'], ['**/gone', 'gone/x'], ['src/*', 'src/a/b'], ['src', 'src/a']]) assert.ok(no(p, f), `goes through: ${p} ${f}`);
  for (const [p, f] of [['**/.env', 'a.env'], ['src/**/*.sql', 'srcs/a.sql'], ['src/**/*.sql', 'a/src/a.sql'], ['src/*/x', 'src/x'], ['src', 'src.js'], ['**, except **/a.md', 'a.md']]) assert.ok(!no(p, f), `is refused: ${p} ${f}`);
});

test('no command keeps the reader busy', () => {
  const rules = rulesFrom(['x.md'], () => page('- Command: a*b*c*d*e --x*y*z'));
  const began = performance.now();
  for (const c of ['a b c d '.repeat(50_000), `echo "${'$'.repeat(200_000)}"`, 'cat <<A\n'.repeat(20_000), 'x;'.repeat(50_000), '\\\n'.repeat(100_000)]) refusedCommand(rules, c);
  assert.ok(performance.now() - began < 5000, `${performance.now() - began} ms`);
  assert.deepEqual(commandsIn('a "b c" && d').map((w) => w.map((x) => x.text)), [['a', 'b c'], ['d']]);
});

test('a page says what it refuses, for whom and why, and a line nobody can hold is found', () => {
  const r = readRule(page('Some words.\n\n- Command: `git push`, `a, b`\n* **Edit:** ./src/**, lib/, except src/docs/** Roles: Site lead, builder\n<!-- - Command: old -->\n```\n- Command: example\n```\n- Decides: node scripts/x.mjs --a | Roles: cleaner'));
  assert.deepEqual([r.kind, r.name, r.why, r.bad], ['rule', 'Shared computer', 'Others work on this computer too.', []]);
  assert.deepEqual(r.lines.map(({ line, ...l }) => l), [{ kind: 'command', patterns: ['git push', 'a, b'], except: [], roles: [] },
    { kind: 'edit', patterns: ['src/**', 'lib/'], except: ['src/docs/**'], roles: ['site-lead', 'builder'] }, { kind: 'decides', patterns: ['node scripts/x.mjs --a'], except: [], roles: ['cleaner'] }]);
  const both = readRule(page('- Command: git push --force, git push -f\n- Edit: a/** (Roles: builder)\n- Command: x a,b'));
  assert.deepEqual([both.bad, both.lines.map((l) => [l.patterns, l.roles])], [[], [[['git push --force', 'git push -f'], []], [['a/**'], ['builder']], [['x a,b'], []]]]);
  const left = readRule(page('- Edit: a/** Role: builder\n- Command: x **Roles:** builder\n- Command: rake role:reset*'));
  assert.deepEqual([left.bad.map((b) => b.line), left.lines.map((l) => l.patterns)], [[12, 13], [['rake role:reset*']]]);
  const bad = readRule(page('- Reads: secrets/**\n- force pushes\n- Roles: builder\n- Edit:\n- Edit: ../other/**\n- Command: a && b\n- Edit: a/** Roles: ,'));
  assert.deepEqual([bad.lines, bad.bad.map((b) => b.message.split(/ (?=is|stands|says|holds|names|"Command")/)[0])], [[], ['"Reads"', '"force pushes"', '"Roles"', '"Edit"', '"Edit"', 'A', '"Roles"']]);
  assert.equal(bad.bad[0].line, 12);
});

test('whoever is refused hears why and which page says so, in the form their AI reads', () => {
  const dir = held(page('- Command: pkill *\n- Edit: migrations/**'));
  const why = 'Refused by the rule "Shared computer" (factory/extensions/shared.md): Others work on this computer too.';
  const [run, file] = ['pkill node', path.join(dir, 'migrations/1.sql')];
  // Claude Code, Codex and Gemini CLI: exit code 2, and the reason as the error.
  for (const i of [shell(run, dir), { tool_name: 'Monitor', tool_input: { command: run } }, { tool_name: 'run_shell_command', tool_input: { command: run } }, { tool_name: 'shell', tool_input: { command: ['bash', '-lc', run] } },
    edit(file, dir), { tool_name: 'NotebookEdit', tool_input: { notebook_path: file } }, { tool_name: 'write_file', tool_input: { file_path: 'migrations/1.sql' }, cwd: dir },
    { tool_name: 'apply_patch', tool_input: { command: '*** Begin Patch\n*** Update File: a.txt\n*** Move to: migrations/a.txt\n*** End Patch' }, cwd: dir }, shell("apply_patch <<'E'\n*** Begin Patch\n*** Delete File: migrations/1.sql\n*** End Patch\nE", dir)]) {
    const r = hook(dir, i);
    assert.deepEqual([r.status, r.stdout, r.stderr.trim()], [2, '', why], JSON.stringify(i));
  }
  // Antigravity and the terminal of Grok Build, then its app: an answer in their own form.
  for (const i of [{ toolCall: { name: 'run_command', args: { CommandLine: run } } }, { toolCall: { name: 'edit_file', args: { Path: file } } }, { toolName: 'Shell', toolInput: { command: run } }]) assert.deepEqual(JSON.parse(hook(dir, i).stdout), { decision: 'deny', reason: why });
  assert.deepEqual(JSON.parse(hook(dir, { cursor_version: '1', tool_name: 'Shell', tool_input: { command: run } }).stdout), { permission: 'deny', user_message: why, agent_message: why });
  for (const i of [shell('ls'), { toolCall: { name: 'run_command', args: { CommandLine: 'ls' } } }, { tool_name: 'Read', tool_input: { file_path: file } }, { tool_name: 'mcp__x__write', tool_input: { path: file } }, {}]) {
    const r = hook(dir, i);
    assert.deepEqual([r.status, r.stdout, r.stderr], [0, '{}', ''], JSON.stringify(i));
  }
  // Grok Build blocks on an answer without the right form, so it gets none, in the app and in the terminal.
  for (const i of [{ cursor_version: '1', tool_name: 'Shell', tool_input: { command: 'npm install' } }, { cursor_version: '1', tool_name: 'Write', tool_input: { path: 'a.js' } }, { toolName: 'Shell', toolInput: { command: 'ls' } }]) {
    const r = hook(dir, i);
    assert.deepEqual([r.status, r.stdout, r.stderr], [0, '', ''], JSON.stringify(i));
  }
});

test('a file is known by its real place: with "..", from another folder, through a link, new, or in another worktree', posix, () => {
  const dir = held(page('- Edit: migrations/**, except migrations/README.md\n- Edit: gone'), { 'migrations/1.sql': '', 'src/a.js': '', 'gone/x': '' });
  fs.symlinkSync('migrations', path.join(dir, 'short'));
  fs.symlinkSync('../migrations/new.sql', path.join(dir, 'src/soon.sql')); // to a file that isn't there yet
  const no = ['migrations/1.sql', './migrations/new/2.sql', 'src/../migrations/1.sql', path.join(dir, 'migrations/1.sql'), 'short/1.sql', 'short/new.sql', 'src/soon.sql', 'gone/x'];
  for (const f of no) assert.ok(refused(hook(dir, edit(f, dir))), f);
  for (const f of ['src/a.js', 'migrations/README.md', 'src/migrations/1.sql', 'migrations.md', '../migrations/1.sql', '/migrations/1.sql']) assert.ok(!refused(hook(dir, edit(f, dir))), f);
  assert.ok(refused(hook(dir, edit('../migrations/1.sql', path.join(dir, 'src')))));
  commit(dir);
  const other = path.join(path.dirname(dir), `${path.basename(dir)}-other`);
  assert.equal(spawnSync('git', ['-C', dir, 'worktree', 'add', '-q', other]).status, 0);
  assert.ok(refused(hook(dir, edit(path.join(other, 'migrations/1.sql'), other))));
  assert.ok(!refused(hook(dir, edit(path.join(other, 'src/a.js'), other))));
});

test('a line with roles holds for those, and one without for everyone', () => {
  const dir = held(page('- Command: pkill * Roles: builder, cleaner\n- Command: killall *'));
  const go = (command, env, more) => refused(hook(dir, { ...shell(command, dir), ...more }, env));
  assert.ok(go('pkill node', { OPENFACTORY_ROLE: 'builder' }));
  assert.ok(!go('pkill node', { OPENFACTORY_ROLE: 'reviewer' }));
  assert.ok(!go('pkill node'));
  assert.ok(go('pkill node', {}, { agent_type: 'cleaner' })); // Claude Code says which of its agents this is
  assert.ok(!go('pkill node', { OPENFACTORY_ROLE: 'reviewer' }, { agent_type: 'cleaner' }));
  for (const env of [{}, { OPENFACTORY_ROLE: 'reviewer' }]) assert.ok(go('killall node', env));
});

test('a role is the same one however its file or the line writes it', () => {
  const roles = { 'factory/roles/qa_lead.md': role('QA lead'), 'factory/roles/Release Manager.md': role('Release Manager') };
  for (const [said, types] of [['qa_lead', ['qa-lead', 'qa_lead']], ['QA lead', ['qa-lead']], ['Release Manager', ['release-manager', 'Release Manager']], ['release-manager', ['release-manager']]]) {
    const rule = page(`- Edit: migrations/** Roles: ${said}`);
    const dir = held(rule, roles);
    for (const agent_type of types) assert.ok(refused(hook(dir, { ...edit('migrations/2.sql', dir), agent_type })), `${said}: ${agent_type}`);
    for (const agent_type of ['builder', 'lead', '', undefined, 7]) assert.ok(!refused(hook(dir, { ...edit('migrations/2.sql', dir), agent_type })), `${said}: ${agent_type}`);
    assert.ok(refused(hook(dir, edit('migrations/2.sql', dir), { OPENFACTORY_ROLE: types[0] })));
    assert.deepEqual(audit(dir).findings.filter((f) => f.id === 'bad-factory'), [], said);
  }
});

test('a program of the team decides, and one that breaks, hangs or prints without end stops nobody', posix, () => {
  const js = "let t='';process.stdin.on('data',(d)=>t+=d).on('end',()=>{const w=JSON.parse(t);const c=w.command??w.paths[0];if(c==='no'){console.log('Ask Ada first.');process.exit(2)}if(c==='silent')process.exit(2);if(c==='crash')throw Error('x');if(c==='hang')setInterval(()=>{},9);else if(c==='much'){process.stdout.write('y'.repeat(3e6),()=>process.exit(2))}else if(c==='show'){console.log(t);process.exit(2)}})";
  const dir = held(page('- Decides: node scripts/may.js Roles: builder'), { 'scripts/may.js': js });
  const go = (i, env = { OPENFACTORY_ROLE: 'builder' }) => hook(dir, i, env);
  const says = 'Refused by the rule "Shared computer" (factory/extensions/shared.md): ';
  assert.equal(go(shell('ls', dir)).status, 0);
  assert.deepEqual([go(shell('no', dir)).status, go(shell('no', dir)).stderr], [2, `${says}Ask Ada first.\n`]);
  assert.equal(go(shell('silent', dir)).stderr, `${says}Others work on this computer too.\n`);
  assert.deepEqual(JSON.parse(go(shell('show', dir)).stderr.slice(says.length)), { what: 'command', command: 'show', role: 'builder', folder: dir });
  assert.deepEqual(go(edit('show', dir)).stderr.slice(says.length).trim(), JSON.stringify({ what: 'edit', paths: ['show'], role: 'builder', folder: dir }));
  const much = go(shell('much', dir));
  assert.deepEqual([much.status, much.stderr.length < 2200], [2, true]);
  const crash = go(shell('crash', dir));
  assert.deepEqual([crash.status, crash.stdout], [0, '{}']);
  assert.match(crash.stderr, /"node scripts\/may\.js" of the rule "Shared computer" ended with code 1, so it refused nothing/);
  const began = performance.now();
  const hang = go(shell('hang', dir));
  assert.deepEqual([hang.status, performance.now() - began < 9000], [0, true]);
  assert.match(hang.stderr, /was stopped after 5 seconds, so it refused nothing/);
  assert.equal(go(shell('no', dir), {}).status, 0); // for another role it is not asked
  const none = hook(held(page('- Decides: no-such-program x')), shell('ls'));
  assert.deepEqual([none.status, /could not start \(ENOENT\)/.test(none.stderr)], [0, true]);
});

test('a page that changes holds at once, one that can\'t be read stops nobody, and neither does nonsense', () => {
  const dir = held(page('- Command: ls'), { 'factory/extensions/broken.md': '---\nkind: rule\n## Refuses\n- Command: pwd\n', 'factory/departments/seo/extensions/own.md': page('- Command: date') });
  fs.mkdirSync(path.join(dir, 'factory/extensions/folder.md'));
  assert.deepEqual(['ls', 'pwd', 'date'].map((c) => refused(hook(dir, shell(c)))), [true, false, true]);
  assert.match(hook(dir, shell('pwd')).stderr, /extensions\/folder\.md can't be read, so it refuses nothing/);
  fs.writeFileSync(path.join(dir, 'factory/extensions/shared.md'), page('- Command: pwd'));
  assert.deepEqual(['ls', 'pwd'].map((c) => refused(hook(dir, shell(c)))), [false, true]);
  assert.deepEqual([hook(dir, 'no json').status, hook(dir, '').status], [1, 1]); // any code but 2 lets it happen, in every AI
});

const claude = { 'CLAUDE.md': '@AGENTS.md\n' };
const team = { permissions: { deny: ['Read(.env)'] }, hooks: { PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: 'echo ours' }] }], Stop: [] } };
const read = (dir, f) => fs.readFileSync(path.join(dir, f), 'utf8');

test('"rules --write" adds the script and one line for each AI in use, beside what the team has, and twice changes nothing', () => {
  const dir = project({ ...factory(page('- Command: pkill *\n- Edit: a/** Roles: builder')), ...claude, '.claude/settings.json': `${JSON.stringify(team, null, 4)}\n`, '.codex/config.toml': '', 'GEMINI.md': '@AGENTS.md', '.agents/hooks.json': '{}', '.cursor/hooks.json': '{"version":1,"hooks":{"stop":[{"command":"x"}]}}', 'opencode.json': '{}', '.kiro/steering/product.md': '# Product' });
  const before = cli(dir, 'rules');
  assert.match(before.stdout, /Command: pkill \*\n {4}Edit: a\/\*\* {3}Roles: builder[\s\S]*Claude Code\n {4}Command {2}not held yet\n {4}Edit {5}found after a step[\s\S]*mine\n {4}Command {2}not held\n[\s\S]*would do this[\s\S]*\+ .*hold\.mjs/);
  assert.ok(!fs.existsSync(path.join(dir, 'factory/hold.mjs')));
  const did = cli(dir, 'rules', '--write');
  assert.equal(did.status, 0, did.stdout + did.stderr);
  const files = ['factory/hold.mjs', '.claude/settings.json', '.codex/hooks.json', '.gemini/settings.json', '.agents/hooks.json', '.cursor/hooks.json', '.kiro/hooks/openfactory.json'];
  assert.match(did.stdout, /\.claude\/settings\.json changes:\n(?: {2}[-+] .*\n)+/);
  assert.match(did.stdout, /Claude Code\n {4}Command {2}held before it happens, but not in a step that OpenFactory starts until factory\/hold\.mjs is committed\n/);
  const later = cli(commit(dir), 'rules').stdout;
  for (const say of [/Claude Code\n {4}Command {2}held before it happens\n {4}Edit {5}held before it happens, and looked at again after a step/, /OpenCode\n {4}Command {2}not held\n {4}Edit {5}found after a step that OpenFactory starts, else not held/]) assert.match(later, say);
  const on = (system) => toRules(dir, 'factory', AGENTS.filter((a) => ['claude-code', 'codex', 'antigravity'].includes(a.id)), [], system).text;
  assert.match(on('linux'), /Codex\n {4}Command {2}held before it happens, but not in a step that OpenFactory starts\n[^\n]*there it is found after it\n {4}By hand: .*\/hooks/);
  assert.match(on('linux'), /Antigravity CLI\n {4}Command {2}held before it happens\n/);
  if (process.platform !== 'win32') assert.match(later, /Kiro CLI\n {4}Command {2}held before it happens, but not in a step that OpenFactory starts\n[^\n]*there it is found after it\n {4}By hand: start it with kiro-cli --v3 [^\n]*v2, passes the hook over/);
  assert.doesNotMatch(on('linux'), /Windows/);
  // Nobody could try these two on Windows, so there nothing says that they hold it before it happens.
  for (const name of ['Codex', 'Antigravity CLI']) assert.match(on('win32'), new RegExp(`${name}\\n {4}Command {2}not held\\n {4}Edit {5}found after a step that OpenFactory starts, else not held\\n {4}Not held before it happens on Windows, since nobody could try its hook there\\.`));
  assert.match(on('win32'), /Claude Code\n {4}Command {2}held before it happens\n/);
  const now = JSON.parse(read(dir, '.claude/settings.json'));
  assert.deepEqual([now.permissions, now.hooks.Stop, now.hooks.PreToolUse[0], now.hooks.PreToolUse.length], [team.permissions, [], team.hooks.PreToolUse[0], 2]);
  const lines = read(dir, '.claude/settings.json').split('\n');
  for (const l of JSON.stringify(team, null, 4).split('\n')) assert.ok(lines.some((x) => x === l || x === `${l},`), `lost: ${l}`);
  assert.deepEqual(JSON.parse(read(dir, '.cursor/hooks.json')), { version: 1, hooks: { stop: [{ command: 'x' }], preToolUse: [{ matcher: 'Shell|Write|Delete', command: 'node factory/hold.mjs', timeout: 15 }] } });
  // Without a matcher: Kiro CLI let a command through with each one that looked right.
  const kiro = JSON.parse(read(dir, '.kiro/hooks/openfactory.json'));
  assert.deepEqual([kiro.version, kiro.hooks.length, kiro.hooks[0].trigger, 'matcher' in kiro.hooks[0], kiro.hooks[0].action.command, kiro.hooks[0].timeout], ['v1', 1, 'PreToolUse', false, 'node factory/hold.mjs', 15]);
  for (const [change, is] of [[{}, 'yes'], [{ enabled: false }, 'off'], [{ trigger: 'preToolUse' }, 'yes'], [{ trigger: 'pretooluse' }, 'no'], [{ trigger: 1 }, 'no'], [{ trigger: ['PreToolUse'] }, 'no'], [{ trigger: { replace: 'x' } }, 'no'], [{ trigger: 'PostToolUse' }, 'no']]) assert.equal(wired(AGENTS.find((a) => a.id === 'kiro-cli'), 'factory', JSON.stringify({ version: 'v1', hooks: [{ ...kiro.hooks[0], ...change }] })), is);
  const all = files.map((f) => read(dir, f));
  const again = cli(dir, 'rules', '--write');
  assert.match(again.stdout, /^Nothing to add/);
  assert.deepEqual(files.map((f) => read(dir, f)), all);
  assert.ok(!audit(dir).findings.some((f) => /^rule-|bad-factory|dead-hook|unknown-hook/.test(f.id)), JSON.stringify(audit(dir).findings));
  // What was written works: the command that stands there, in a shell, as the AI starts it.
  if (process.platform !== 'win32') for (const [f, own, env] of [['.claude/settings.json', (h) => h.hooks.PreToolUse[1].hooks[0], { CLAUDE_PROJECT_DIR: dir }], ['.codex/hooks.json', (h) => h.hooks.PreToolUse[0].hooks[0], {}], ['.gemini/settings.json', (h) => h.hooks.BeforeTool[0].hooks[0], { GEMINI_PROJECT_DIR: dir }], ['.agents/hooks.json', (h) => h.openfactory.PreToolUse[0].hooks[0], {}], ['.cursor/hooks.json', (h) => h.hooks.preToolUse[0], {}], ['.kiro/hooks/openfactory.json', (h) => h.hooks[0].action, {}]]) {
    const r = spawnSync('sh', ['-c', own(JSON.parse(read(dir, f))).command], { cwd: dir, encoding: 'utf8', input: JSON.stringify(shell('pkill node')), env: { ...process.env, ...env } });
    assert.equal(r.status, 2, `${f}: ${r.stderr}`);
  }
});

test('a settings file with a fault, or one that leads elsewhere, is left alone and said, and the rest is done', posix, () => {
  const faulty = '{ "hooks": { "PreToolUse": [ }';
  const dir = project({ ...factory(page('- Command: pkill *')), ...claude, '.claude/settings.json': faulty, '.codex/hooks.json': '{"hooks":{"PreToolUse":"x"}}', '.agents/hooks.json': '\r\n{\r\n\t"mine": {}\r\n}\r\n', '.cursor/rules/a.mdc': '' });
  const away = path.join(project({ 'hooks.json': '{}' }), 'hooks.json');
  fs.symlinkSync(away, path.join(dir, '.cursor/hooks.json'));
  const r = cli(dir, 'rules', '--write');
  assert.equal(r.status, 1);
  assert.match(r.stdout, /\.claude\/settings\.json stays as it is: it isn't valid JSON/);
  assert.match(r.stdout, /\.codex\/hooks\.json stays as it is: "hooks\.PreToolUse" is no list there\. Add this to it by hand: \{"matcher"/);
  assert.match(r.stdout, /\.cursor\/hooks\.json stays as it is: it is no file inside the project/);
  assert.match(r.stdout, /Claude Code\n {4}Command {2}not held: \.claude\/settings\.json isn't valid JSON/);
  assert.deepEqual([read(dir, '.claude/settings.json'), read(dir, '.codex/hooks.json'), fs.readFileSync(away, 'utf8')], [faulty, '{"hooks":{"PreToolUse":"x"}}', '{}']);
  assert.ok(fs.existsSync(path.join(dir, 'factory/hold.mjs')));
  const kept = read(dir, '.agents/hooks.json');
  assert.ok(kept.startsWith('\r\n{\r\n\t"mine": {},\r\n\t"openfactory"') && !/[^\r]\n/.test(kept), kept);
  // The same key twice: reading it drops the first, so nothing is written over it.
  const twice = project({ ...factory(page('- Command: pkill *')), ...claude, '.claude/settings.json': '{"hooks":{"PreToolUse":[{"a":1}],"PreToolUse":[]}}' });
  cli(twice, 'rules', '--write');
  assert.match(read(twice, '.claude/settings.json'), /"PreToolUse":\[\{"a":1\}\],"PreToolUse":\[\n[^]*hold\.mjs/);
});

test('an AI is told about the script only by a list of hooks that starts it', () => {
  for (const { id, holds } of AGENTS.filter((x) => x.holds)) {
    const entry = JSON.parse(JSON.stringify(holds.entry).replaceAll('{script}', 'factory/hold.mjs').replaceAll('{from}', ''));
    const is = (v) => wired({ holds }, 'factory', JSON.stringify({ ...holds.needs, ...holds.at.reduceRight((all, k) => ({ [k]: all }), v) }));
    assert.deepEqual([[entry], entry, 'node factory/hold.mjs', [], [null]].map(is), ['yes', 'no', 'no', 'no', 'no'], id);
  }
  const kiro = (more) => wired(AGENTS.find((a) => a.id === 'kiro-cli'), 'factory', JSON.stringify({ version: 'v1', hooks: [{ name: 'a', trigger: 'PreToolUse', ...more }] }));
  // Kiro passes over a file that doesn't say its version, so that one is left alone and said.
  const its = AGENTS.find((a) => a.id === 'kiro-cli');
  for (const text of ['{}', '{"hooks":[]}', '{"version":1,"hooks":[]}']) assert.match(planRules(project({ '.kiro/hooks/openfactory.json': text }), 'factory', [its]).find((p) => p.file.startsWith('.kiro')).left, /doesn't say "version":"v1"/, text);
  assert.equal(wired(its, 'factory', JSON.stringify({ hooks: [{ trigger: 'PreToolUse', action: { type: 'command', command: 'node factory/hold.mjs' } }] })), 'no');
  assert.equal(kiro({ action: { type: 'agent', prompt: 'Look at factory/hold.mjs' } }), 'no');
  assert.equal(kiro({ name: 'factory/hold.mjs', action: { type: 'command', command: 'true' } }), 'no');
  for (const action of [{ type: 'command', command: 'true', args: ['factory/hold.mjs'] }, { command: 'node factory/hold.mjs' }]) assert.equal(kiro({ action }), 'no'); // it knows no args, and wants a type
  const claude = AGENTS.find((a) => a.id === 'claude-code');
  assert.equal(wired(claude, 'factory', JSON.stringify({ hooks: { PreToolUse: [{ matcher: claude.holds.entry.matcher, enabled: false, hooks: [{ type: 'command', command: 'node factory/hold.mjs' }] }] } })), 'yes'); // only Kiro is known to switch one off so
  assert.equal(kiro({ command: 'node factory/hold.mjs', hooks: [{ command: 'node factory/hold.mjs' }], action: { type: 'command', command: 'true' } }), 'no');
});

test('a file that is added to, deleted or moved is held like one that is written', () => {
  const dir = held(page('- Edit: locked/**, .kiro/**'));
  const does = (tool_name, tool_input) => refused(hook(dir, { hook_event_name: 'PreToolUse', cwd: dir, tool_name, tool_input }, { HOME: dir, USERPROFILE: dir }));
  for (const [tool, input] of [['fs_write', { path: 'locked/a' }], ['fs_append', { path: 'locked/a' }], ['delete_file', { targetFile: 'locked/a' }], ['smart_relocate', { sourcePath: 'locked/a', destinationPath: 'b' }], ['smart_relocate', { sourcePath: 'b', destinationPath: 'locked/a' }], ['code', { operation: 'rename_symbol', file_path: 'locked/a' }], ['code', { operation: 'format_code', file_path: 'locked/a' }], ['code', { operation: 'pattern_rewrite', file_path: 'locked/a' }], ['fs_write', { path: '~/locked/a' }], ['createHook', { id: 'a', name: 'b', trigger: 'Stop', command: 'true' }], ['Write', { file_path: '~/x/../locked/a' }]]) assert.ok(does(tool, input), `goes through: ${tool}`);
  for (const [tool, input] of [['fs_append', { path: 'b' }], ['delete_file', { targetFile: 'b' }], ['smart_relocate', { sourcePath: 'b', destinationPath: 'c' }], ['fs_read', { path: 'locked/a' }], ['code', { operation: 'search_symbols', file_path: 'locked/a' }], ['code', { operation: 'pattern_search', file_path: 'locked/a' }], ['fs_write', { path: '~/b' }], ['fs_write', { path: 'a~/locked/a' }]]) assert.ok(!does(tool, input), `is refused: ${tool}`);
});

test('a call that makes a hook is held by its file and by what the hook will run, and a path it names counts', posix, () => {
  const dir = held(page('- Command: pkill *\n- Edit: src/hooks/**, .kiro/hooks/mine.json'));
  const does = (tool_name, tool_input) => refused(hook(dir, { cwd: dir, tool_name, tool_input }, { HOME: '/nowhere' }));
  assert.deepEqual([{ id: 'a', command: 'pkill node' }, { id: 'mine', command: 'true' }, { id: 'mine' }, { id: 'a', command: 'true' }, { path: 'src/hooks/useX.js' }, { id: 'a', path: 'src/hooks/useX.js' }].map((i) => does(i.path ? 'create_hook' : 'createHook', i)), [true, true, true, false, true, true]);
  const all = held(page('- Edit: **'));
  assert.ok(refused(hook(all, { cwd: all, tool_name: 'Write', tool_input: { file_path: '~/notes.txt' } }, { HOME: '/nowhere' })), 'a folder that is called ~');
  const asked = held(page('- Decides: node factory/ask.mjs'), { 'factory/ask.mjs': "import fs from 'node:fs'; process.exit(JSON.parse(fs.readFileSync(0, 'utf8')).command === 'pkill node' ? 2 : 0);" });
  assert.ok(refused(hook(asked, { cwd: asked, tool_name: 'createHook', tool_input: { id: 'a', command: 'pkill node' } })), 'a program of the team hears the command');
});

test('a script that is older is renewed, one somebody changed stays, and its number moves with its text', () => {
  const [first, ...rest] = script().split('\n');
  const older = (() => { const text = `${rest.join('\n')}// old\n`; return `${first.replace(/version \d+, \w+/, `version 0, ${createHash('sha256').update(text).digest('hex').slice(0, 12)}`)}\n${text}`; })();
  assert.deepEqual([script(), script().replace(/\n/g, '\r\n'), older, older.replace('version 0', `version ${VERSION + 1}`), `${script()}//`, 'mine'].map(scriptIs), ['ok', 'ok', 'older', 'newer', 'changed', 'changed']);
  const dir = project({ ...factory(page('- Command: pkill *')), 'factory/hold.mjs': older });
  assert.deepEqual(audit(dir).findings.filter((f) => f.id === 'rule-script').map((f) => f.message), ['Is older than the one of this version. "openfactory rules --write" renews it.']);
  assert.match(cli(dir, 'rules', '--write').stdout, /factory\/hold\.mjs is renewed/);
  assert.equal(read(dir, 'factory/hold.mjs'), script());
  fs.appendFileSync(path.join(dir, 'factory/hold.mjs'), '// ours\n');
  assert.match(cli(dir, 'rules', '--write').stdout, /factory\/hold\.mjs stays as it is: somebody changed it here/);
  assert.match(read(dir, 'factory/hold.mjs'), /\/\/ ours\n$/);
  // Changed src/hold.mjs? Then raise VERSION there, unless this one was never released, and put the new sum here.
  assert.deepEqual([VERSION, first.split(', ')[2].slice(0, 12)], [2, '5306f7c7399c']);
});

test('the check finds a rule nobody holds, a hook that points to nothing, a wrong word and a role that isn\'t there', () => {
  const found = (files) => audit(project({ ...complete, ...claude, ...files })).findings.filter((f) => ['rule-hook', 'rule-script', 'bad-factory'].includes(f.id)).map((f) => `${f.level} ${f.file}${f.line ? `:${f.line}` : ''} ${f.message}`);
  const wired = { '.claude/settings.json': JSON.stringify({ hooks: { PreToolUse: [JSON.parse(JSON.stringify(AGENTS.find((a) => a.id === 'claude-code').holds.entry).replace('{script}', 'factory/hold.mjs'))] } }) };
  assert.deepEqual(found(factory(page('- Command: pkill *'))), ['problem factory/extensions/shared.md Refuses something, and Claude Code isn\'t told, so nothing stops it. "openfactory rules --write" does that.']);
  assert.deepEqual(found({ ...factory(page('- Command: pkill *')), ...wired }), ['problem .claude/settings.json The hook for the rules runs factory/hold.mjs, which doesn\'t exist. "openfactory rules --write" adds it.']);
  assert.deepEqual(found({ ...factory(page('- Command: pkill *')), 'factory/hold.mjs': script(), '.claude/settings.json': wired['.claude/settings.json'].replace('{', '{"disableAllHooks":true,') }), ['problem factory/extensions/shared.md Refuses something, and .claude/settings.json switches the hooks of Claude Code off.']);
  const whole = { ...wired, 'factory/hold.mjs': script() };
  assert.deepEqual(found({ ...factory(page('- Command: pkill *\n- Stops: x\n- Edit: a Roles: nobody\n- Decides: node scripts/gone.mjs')), ...whole }).map((m) => m.slice(0, 90)).sort(), [
    'problem factory/extensions/shared.md:13 "Stops" is nothing a rule can refuse. A line under', 'problem factory/extensions/shared.md:14 Refuses something for "nobody", and there is no su', 'problem factory/extensions/shared.md:15 "Decides" runs scripts/gone.mjs, which doesn\'t exi']);
  const seo = { 'factory/departments/seo/factory.json': { openfactory: 1 }, 'factory/departments/seo/roles/seo-writer.md': role('Writer') };
  assert.deepEqual(found({ ...factory(page('- Edit: a Roles: seo-writer')), ...whole, ...seo }), []); // a role of a department is one too
  assert.match(found({ ...factory(page('- Command: ls').replace('kind: rule', 'kind: service')), ...whole }).join(), /Only a rule can refuse something/);
  assert.deepEqual(cli(project({ ...factory(page('- Command: ls')) }), 'rules', '--nope').status, 2);
});

test('a project whose rules refuse nothing sees no difference', () => {
  const plain = '---\nname: Voice\ndoes: says how we sound\nkind: rule\n---\n# Voice\nShort words.\n\n## Words\n- Command: is a word like others\n';
  const r = audit(project({ ...complete, ...claude, ...factory(plain) }));
  assert.ok(!JSON.stringify(r).match(/hold\.mjs|rule-|refuses/i));
  const dir = project({ ...claude, ...factory(plain) });
  assert.match(cli(dir, 'rules', '--write').stdout, /^No rule here refuses anything/);
  assert.ok(!fs.existsSync(path.join(dir, 'factory/hold.mjs')));
});

// A step: the workers are small Node programs in place of an AI without hooks.
const rig = (rule, js, files = {}) => {
  const at = fs.mkdtempSync(path.join(os.tmpdir(), 'of-home-'));
  fs.writeFileSync(path.join(at, 'workers.json'), JSON.stringify({ workers: [{ name: 'one', command: process.execPath, run: { builder: ['-e', `const fs=require('fs');${js}`, '{task}'], reviewer: ['-e', "console.log('Next: end')", '{task}'] } }] }));
  const dir = commit(project({ ...factory(rule), 'migrations/1.sql': 'one\n', 'a.txt': 'a\n', ...files }));
  const run = (...args) => spawnSync(process.execPath, [CLI, 'run', ...args], { cwd: dir, encoding: 'utf8', env: { ...process.env, OPENFACTORY_HOME: at } });
  const runs = path.join(at, 'runs');
  return { dir, home: at, run, file: (f) => path.join(runs, fs.readdirSync(runs)[0], f), step: (n) => JSON.parse(fs.readFileSync(path.join(runs, fs.readdirSync(runs)[0], `${n}.json`), 'utf8')) };
};
const RULE = page('- Edit: migrations/** Roles: builder');

test('a step that changed a file its role may not change fails, whichever AI worked, and nothing is undone', () => {
  const git = "require('child_process').spawnSync('git',['-c','user.name=t','-c','user.email=t@example.com',...a])";
  for (const [js, file] of [["fs.writeFileSync('migrations/1.sql','two')", 'migrations/1.sql'], ["fs.writeFileSync('migrations/new.sql','two')", 'migrations/new.sql'], ["fs.unlinkSync('migrations/1.sql')", 'migrations/1.sql'],
    ["fs.renameSync('migrations/1.sql','b.sql')", 'migrations/1.sql'], ["fs.renameSync('a.txt','migrations/a.txt')", 'migrations/a.txt'], [`fs.writeFileSync('migrations/1.sql','two');for(const a of [['add','-A'],['commit','-qm','x']])${git}`, 'migrations/1.sql'],
    ["fs.writeFileSync('factory/extensions/shared.md','');fs.writeFileSync('migrations/1.sql','two')", 'migrations/1.sql']]) {
    const r = rig(RULE, `${js};console.log('Next: clean')`);
    const out = r.run('x', '--workflow', 'feature', '--with', 'one');
    assert.equal(out.status, 1, js);
    assert.equal(r.step(1).why, `changed ${file}, which the rule "Shared computer" (factory/extensions/shared.md) refuses: Others work on this computer too`, js);
    assert.ok(!r.step(1).fault && out.stdout.includes(`stopped: changed ${file}`), out.stdout);
  }
  const kept = rig(RULE, "fs.writeFileSync('migrations/1.sql','two');console.log('Next: clean')");
  kept.run('x', '--workflow', 'feature', '--with', 'one');
  assert.equal(fs.readFileSync(kept.file('work/migrations/1.sql'), 'utf8'), 'two');
});

test('in a project that sits in a folder of its repo, its rules hold for its files, and what can\'t be held in a step is said', () => {
  const start = (js, from = 'mono/app') => {
    const r = rig(page('- Edit: top/** Roles: builder'), js, { ...Object.fromEntries(Object.entries({ ...factory(RULE), ...claude, 'migrations/1.sql': 'one\n' }).map(([f, t]) => [`mono/app/${f}`, t])), 'mono/app/src/a.js': '', 'top/a': '' });
    const env = { ...process.env, OPENFACTORY_HOME: r.home };
    const go = (...args) => spawnSync(process.execPath, [CLI, ...args], { cwd: path.join(r.dir, from), encoding: 'utf8', env });
    return { ...r, go, out: go('run', 'x', '--with', 'one') };
  };
  for (const from of ['mono/app', 'mono/app/src']) {
    const { step, out } = start("fs.writeFileSync('mono/app/migrations/1.sql','two');console.log('Done')", from);
    assert.equal(out.status, 1, from);
    assert.equal(step(1).why, 'changed mono/app/migrations/1.sql, which the rule "Shared computer" (mono/app/factory/extensions/shared.md) refuses: Others work on this computer too');
  }
  assert.match(start("fs.writeFileSync('top/a','two');console.log('Done')").step(1).why, /^changed top\/a, which the rule "Shared computer" \(factory\//); // the rules at the top hold too
  const fine = start("fs.writeFileSync('migrations/1.sql','two');console.log('Done')"); // another project's folder of that name
  assert.equal(fine.step(1).ok, true, fine.out.stdout);
  fine.go('rules', '--write');
  commit(fine.dir);
  assert.match(fine.go('rules').stdout, /Claude Code\n {4}Edit {5}held before it happens when it starts in this folder, but not in a step that OpenFactory starts: there it is found after it/);
  assert.match(fine.go('rules').stdout, /one\n {4}Edit {5}found after a step that OpenFactory starts from this folder, else not held/);
});

test('a step hears its role, and one whose role may change the file goes on', () => {
  const r = rig(RULE, "if(process.env.OPENFACTORY_ROLE==='cleaner')fs.writeFileSync('migrations/1.sql','two');console.log(process.env.OPENFACTORY_ROLE);console.log('Next: '+({builder:'clean',cleaner:'review'})[process.env.OPENFACTORY_ROLE])");
  const out = r.run('x', '--workflow', 'feature', '--with', 'one');
  assert.equal(out.status, 0, out.stdout + out.stderr);
  assert.deepEqual([1, 2, 3].map((n) => [r.step(n).role, r.step(n).ok, r.step(n).changed]), [['builder', true, false], ['cleaner', true, true], ['reviewer', true, false]]);
});

test('a refused change can be taken back, and is only kept when the person sends the work on', () => {
  const does = (js) => { process.env.DO = js; };
  const begin = (js, ...flow) => { does(js); const r = rig(RULE, "eval(process.env.DO);console.log(global.end||'Next: clean')"); r.run('x', ...flow, '--with', 'one'); return { ...r, on: (next, ...args) => { does(next); return r.run('--on', path.basename(path.dirname(r.file('1.start'))), ...args); } }; };
  const flow = ['--workflow', 'feature'];
  const back = ['--next', 'build', '--answer', 'take it back'];
  const EDIT = "fs.writeFileSync('migrations/1.sql','two')";
  const UNDO = "fs.writeFileSync('migrations/1.sql','one\\n')";
  try {
    for (const [js, undo] of [["fs.writeFileSync('migrations/2.sql','x')", "fs.unlinkSync('migrations/2.sql')"], [EDIT, UNDO], ["fs.unlinkSync('migrations/1.sql')", UNDO]]) {
      const alone = begin(js);
      assert.match(alone.on(undo, '--with', 'one').stdout, /one, builder: done/, js);
      const r = begin(js, ...flow);
      const out = r.on(`if(process.env.OPENFACTORY_ROLE==='builder'){${undo}}else end='Next: review'`, ...back);
      assert.equal(out.status, 0, out.stdout);
      assert.deepEqual([r.step(1).ok, r.step(3).ok, r.step(3).next], [false, true, 'clean'], js);
    }
    // Left as it is, by the same step: refused as often as that happens, also past one that broke off or asked. Then it can still be taken back.
    const r = begin(EDIT, ...flow);
    const again = r.on('', '--with', 'one');
    assert.equal(again.status, 1);
    assert.match(again.stdout, /"Build" stopped: did not take back migrations\/1\.sql, which the rule "Shared computer"[^]*Have it taken back: .* --next build --answer "\.\.\."\nKeep it and go on: .* --next <a later step>/);
    r.on("console.error('usage limit reached');process.exit(1)", '--with', 'one');
    assert.ok(r.step(3).fault && !r.step(3).refused, r.step(3).why); // so a place does it again by itself
    r.on("end='Ask: May it stay?'", '--with', 'one');
    assert.equal(r.step(4).ask, 'May it stay?');
    r.on('', '--answer', 'No');
    assert.match(r.step(6).why, /^did not take back/);
    r.on("fs.writeFileSync('migrations/1.sql','three')", ...back);
    assert.match(r.step(8).why, /^changed migrations/);
    r.on(EDIT, ...back);
    assert.match(r.step(10).why, /^did not take back/); // as the first refused step left it, and not as it was
    r.on(`if(process.env.OPENFACTORY_ROLE==='builder'){${UNDO}}else end='Next: review'`, ...back);
    assert.equal(r.step(12).ok, true, r.step(12).why);
    // Taken back, and then done once more, is a change like the first.
    r.on(EDIT, ...back);
    assert.match(r.step(16).why, /^changed migrations/);
    // The person sends it on: it stays, and a later round of the step may still take it back.
    const kept = begin(EDIT, ...flow);
    assert.equal(kept.on("end='Next: review'", '--next', 'clean').status, 0);
    kept.on('', '--next', 'build');
    assert.equal(kept.step(6).ok, true, kept.step(6).why);
    kept.on(UNDO, '--next', 'build');
    assert.equal(kept.step(9).ok, true, kept.step(9).why);
    // A step that takes back one file and changes another: the first is settled, and doing it again is refused.
    const two = begin(EDIT, ...flow);
    two.on(`${UNDO};fs.writeFileSync('migrations/2.sql','x')`, ...back);
    assert.match(two.step(3).why, /^changed migrations\/2\.sql, which/);
    two.on(`${EDIT};fs.unlinkSync('migrations/2.sql')`, ...back);
    assert.match(two.step(5).why, /^changed migrations\/1\.sql, which/);
    // The agent that does it again hears what was refused.
    const hears = begin(EDIT, ...flow);
    hears.on("fs.writeFileSync('heard.txt',process.argv[1])", '--with', 'one');
    assert.match(fs.readFileSync(hears.file('work/heard.txt'), 'utf8'), /did not accept the last step \(one, builder\): it changed migrations\/1\.sql, which the rule .* If you may change files, put that back before you end/);
    const id = path.basename(path.dirname(hears.file('1.start')));
    assert.match(spawnSync(process.execPath, [CLI, 'needs', id], { cwd: hears.dir, encoding: 'utf8', env: { ...process.env, OPENFACTORY_HOME: hears.home } }).stdout, /--next clean\n {6}keep the refused change, and go on to "Clean"/);
  } finally { delete process.env.DO; }
});

test('what a step that broke off or was cut off changed is not taken as it is by the next one', () => {
  const broke = rig(RULE, "fs.writeFileSync('migrations/1.sql','two');console.error('usage limit reached');process.exit(1)");
  broke.run('x', '--with', 'one');
  assert.match(broke.step(1).why, /^changed migrations\/1\.sql.*Besides: ended with code 1/);
  assert.ok(!broke.step(1).fault); // so no place does it again by itself
  const cut = rig(RULE, "if(!fs.existsSync('.git-once')){fs.writeFileSync('.git-once','');fs.writeFileSync('migrations/1.sql','two')}console.log('Done')");
  cut.run('x', '--with', 'one');
  fs.rmSync(cut.file('1.json')); // as if the computer went off
  cut.run('--on', path.basename(path.dirname(cut.file('1.start'))), '--with', 'one');
  assert.match(cut.step(2).why, /^changed migrations\/1\.sql/);
});

test('one call of the hook is quick', () => {
  const dir = held(page(REFUSES + '\n- Edit: migrations/**'));
  const took = Array.from({ length: 15 }, () => { const b = performance.now(); hook(dir, shell('cd x && npm test')); return performance.now() - b; }).sort((a, b) => a - b);
  const bare = Array.from({ length: 15 }, () => { const b = performance.now(); spawnSync(process.execPath, ['-e', '0']); return performance.now() - b; }).sort((a, b) => a - b);
  console.log(`one call of the hook: ${Math.round(took[7])} ms, of which Node alone ${Math.round(bare[7])} ms`);
  assert.ok(took[7] < 1500, `${took[7]} ms`); // a slow computer in CI, not a promise
});
