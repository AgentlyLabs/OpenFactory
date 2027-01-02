import './tmp.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { audit } from '../src/audit.mjs';
import { pagesFor } from '../src/teams.mjs';
import { CLI, pkg, project } from './helpers.mjs';

const kept = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'of-teams-')));
const run = (cwd, ...args) => spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: 'utf8', env: { ...process.env, OPENFACTORY_HOME: kept } });
const read = (dir, f) => fs.readFileSync(path.join(dir, f), 'utf8');
const fresh = () => project({ 'package.json': pkg, 'a.js': 'export const a = 1;\n' });

test('a team is saved once and starts any other project, with its own roles and limits', () => {
  const one = fresh();
  assert.match(run(one, 'save', 'ours').stderr, /no factory\/ yet/);
  assert.equal(run(one, 'setup').status, 0);
  fs.appendFileSync(path.join(one, 'factory/roles/builder.md'), '\nOur rule: ship small.\n');
  fs.writeFileSync(path.join(one, 'factory/roles/writer.md'), read(one, 'factory/roles/builder.md').replace(/builder/gi, 'writer'));
  const limits = JSON.parse(read(one, '.openfactory.json')); limits.watch.repairs.max = 12;
  fs.writeFileSync(path.join(one, '.openfactory.json'), JSON.stringify({ ...limits, answers: { upkeep: { skip: 'only here', on: '2026-12-26' } } }));
  assert.match(run(one, 'save', 'ours').stdout, /^Saved: ours, with \d+ files and your limits/);
  assert.match(run(one, 'save').stdout, /  ours\n[^]*setup --from ours/);

  const two = fresh();
  const plan = run(two, 'setup', '--from', 'ours', '--plan').stdout;
  assert.match(plan, /Our rule: ship small/);
  assert.equal(fs.existsSync(path.join(two, 'factory')), false);
  assert.equal(run(two, 'setup', '--from', 'ours').status, 0);
  assert.match(read(two, 'factory/roles/builder.md'), /Our rule: ship small/);
  assert.ok(audit(two).facts.factory.roles.some((r) => r.id === 'writer'));
  const got = JSON.parse(read(two, '.openfactory.json'));
  assert.deepEqual([got.watch.repairs.max, got.answers], [12, undefined]);
  assert.deepEqual(audit(two).findings.filter((f) => f.level === 'problem').map((f) => f.id), []);

  // A project with a team keeps it. A changed team is saved again, and a folder works without saving.
  assert.match(run(two, 'setup', '--from', 'ours').stderr, /There is a team in factory\/ already/);
  fs.appendFileSync(path.join(one, 'factory/roles/builder.md'), 'And a second rule.\n');
  assert.match(run(one, 'save', 'ours').stdout, /^Saved again/);
  const three = fresh(); run(three, 'setup', '--from', 'ours'); assert.match(read(three, 'factory/roles/builder.md'), /And a second rule/);
  const four = fresh(); assert.equal(run(four, 'setup', '--from', `${one}${path.sep}`).status, 0); assert.match(read(four, 'factory/roles/builder.md'), /And a second rule/);
});

test('a project with its own guide keeps it and still gets the whole team, and a department comes along', () => {
  const one = fresh(); run(one, 'setup'); assert.equal(run(one, 'add', 'seo').status, 0); run(one, 'save', 'both');
  const two = project({ 'package.json': pkg, 'AGENTS.md': '# Ours\n\nRun npm test.\n' });
  assert.equal(run(two, 'setup', '--from', 'both').status, 0);
  assert.equal(read(two, 'AGENTS.md'), '# Ours\n\nRun npm test.\n');
  assert.ok(fs.existsSync(path.join(two, 'factory/workflows/feature.md')));
  assert.ok(fs.existsSync(path.join(two, 'factory/departments/seo/factory.json')));
  assert.ok(JSON.parse(read(two, '.openfactory.json')).watch);
  // Every role of the department can be started by its name, as after `add`.
  const held = (dir) => fs.readdirSync(path.join(dir, '.claude/agents')).sort();
  assert.deepEqual(held(two), held(one));
  // With settings of its own, they stay and it says so. Below a team further up nothing is added.
  const three = project({ 'package.json': pkg, '.openfactory.json': '{"watch":{}}' });
  assert.match(run(three, 'setup', '--from', 'both').stdout, /limits of the saved team were not added/);
  assert.equal(read(three, '.openfactory.json'), '{"watch":{}}');
  fs.mkdirSync(path.join(one, 'app')); fs.writeFileSync(path.join(one, 'app', 'package.json'), '{"name":"app"}');
  assert.match(run(path.join(one, 'app'), 'setup', '--from', 'both').stderr, /There is a team in \.\.\/factory\/ already/);
  assert.deepEqual(fs.readdirSync(path.join(one, 'app')), ['package.json']);
});

test('a team with a key in it is not saved, and strange names and files are refused', () => {
  const one = fresh(); run(one, 'setup');
  assert.match(run(one, 'save', '../x').stderr, /Not a name for a team/);
  assert.match(run(one, 'setup', '--from').stderr, /--from needs/);
  assert.match(run(fresh(), 'setup', '--from', 'nobody').stderr, /No team called nobody/);
  assert.match(run(one, 'check', '--from', 'ours').stderr, /goes with setup/);
  fs.appendFileSync(path.join(one, 'factory/roles/builder.md'), `\nUse ghp_${'a1B2'.repeat(9)}\n`);
  fs.appendFileSync(path.join(one, 'factory/roles/lead.md'), '\nLogs show [key hidden].\n');
  const r = run(one, 'save', 'leaky');
  assert.match(r.stderr, /looks like a key/);
  assert.equal(fs.existsSync(path.join(kept, 'teams', 'leaky')), false);
  assert.match(run(one, 'save', 'x', '--plan').stderr, /no options/);
  for (const [name, team] of [['nohome', { version: 1, files: [{ file: 'factory.json', text: '{}' }], limits: null }], ['nofile', { version: 1, home: 'factory', files: [], limits: null }]]) {
    fs.mkdirSync(path.join(kept, 'teams', name, '1'), { recursive: true }); fs.writeFileSync(path.join(kept, 'teams', name, '1', 'team.json'), JSON.stringify(team));
    assert.match(run(fresh(), 'setup', '--from', name).stderr, /can't be read/);
  }
  fs.mkdirSync(path.join(kept, 'teams', 'bad', '1'), { recursive: true });
  fs.writeFileSync(path.join(kept, 'teams', 'bad', '1', 'team.json'), JSON.stringify({ version: 1, home: 'factory', files: [{ file: '../../out.md', text: 'x' }] }));
  assert.match(run(fresh(), 'setup', '--from', 'bad').stderr, /can't be read/);
});

test('nothing of a team is lost without a word: spaces in names, long lines, files that stay', () => {
  const one = fresh(); run(one, 'setup');
  const long = `Long: ${'word '.repeat(900)}end.`;
  fs.writeFileSync(path.join(one, 'factory/roles/code review.md'), `${read(one, 'factory/roles/builder.md').replace(/builder/gi, 'code review')}\n${long}\n`);
  fs.writeFileSync(path.join(one, 'factory/extensions/check.sh'), 'npm test\n');
  assert.match(run(one, 'save', 'all').stdout, /stay here too:\n {2}factory\/extensions\/check\.sh/);
  const two = fresh(); run(two, 'setup', '--from', 'all');
  assert.ok(read(two, 'factory/roles/code review.md').includes(long));
  fs.writeFileSync(path.join(one, '.openfactory.json'), '{"watch": {},}');
  assert.match(run(one, 'save', 'all').stderr, /\.openfactory\.json can't be read as JSON/);
});

test('a key behind a mark is found, and the model of a team goes along', () => {
  const one = fresh(); run(one, 'setup');
  fs.writeFileSync(path.join(one, 'factory/factory.json'), JSON.stringify({ ...JSON.parse(read(one, 'factory/factory.json')), model: 'opus' }));
  assert.equal(run(one, 'save', 'opus').status, 0);
  const two = fresh(); run(two, 'setup', '--from', 'opus');
  assert.match(read(two, '.claude/agents/builder.md'), /^model: opus$/m);
  const three = project({ 'package.json': pkg, '.openfactory.json': '{"watch":{}}' });
  assert.match(run(three, 'setup', '--from', 'opus', '--plan').stderr, /limits of the saved team were not added/);
  fs.appendFileSync(path.join(one, 'factory/roles/lead.md'), '\nLogs show [key hidden].\n');
  assert.equal(run(one, 'save', 'opus').status, 0);
  fs.appendFileSync(path.join(one, 'factory/roles/lead.md'), 'API_TOKEN=[hidden]a1b2c3d4e5f6g7\n');
  assert.match(run(one, 'save', 'opus').stderr, /looks like a key/);
});

test('the pages name the folder they stand in now, and the version that put them there', () => {
  const t = { home: 'factory', files: [{ file: 'roles/a.md', text: 'See `factory/roles/`, ./factory/x, ../factory/x and my-factory/x. Run `npx --yes github:AgentlyLabs/openfactory#v1.0.0 guide`' }] };
  assert.equal(pagesFor(t, '.factory', 'npx --yes github:AgentlyLabs/openfactory#v2.0.0')[0].text, 'See `.factory/roles/`, ./.factory/x, ../factory/x and my-factory/x. Run `npx --yes github:AgentlyLabs/openfactory#v2.0.0 guide`');
  // npm 12 needs the flag for a repo on GitHub: pages from before get it, and one that has it keeps one.
  const now = 'npx --yes --allow-git=root github:AgentlyLabs/openfactory#v2.0.0';
  for (const was of ['npx --yes github:AgentlyLabs/openfactory#v1.0.0', 'npx --yes --allow-git=root github:AgentlyLabs/openfactory#v1.0.0', 'npx --yes @agentlylabs/openfactory@1.0.0']) assert.equal(pagesFor({ home: 'factory', files: [{ file: 'roles/a.md', text: was }] }, 'factory', now)[0].text, now);
});

test('the command of the check stays with its project, and the next one gets its own', () => {
  const one = project({ 'package.json': pkg, 'a.test.js': '' }); run(one, 'setup'); run(one, 'save', 'checked');
  assert.match(read(one, 'factory/extensions/check.md'), /command: npm test/);
  const bare = project({ 'a.js': '' }); assert.equal(run(bare, 'setup', '--from', 'checked').status, 0);
  assert.match(read(bare, 'factory/extensions/check.md'), /kind: check\n---/);
  const go = project({ 'go.mod': 'module x\n', 'a_test.go': '' }); run(go, 'setup', '--from', 'checked');
  assert.match(read(go, 'factory/extensions/check.md'), /kind: check\ncommand: go test \.\/\.\.\.\n---/);
});
