import './tmp.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { audit } from '../src/audit.mjs';
import { plan } from '../src/base.mjs';
import { frontmatter } from '../src/read.mjs';
import { next, toBoard, toDiff, toText } from '../src/report.mjs';
import { toPage } from '../src/page.mjs';
import { DEFAULT, ROWS } from '../src/standard.mjs';
import { readFactory, unreviewed } from '../src/factory.mjs';
import { CLI, ROOT, complete, of, pkg, project, row } from './helpers.mjs';

const role = (more = '', does = 'does its part') => `---\nname: X\ndoes: ${does}\n${more}---\nText.\n`;
const flow = (steps) => `---\nname: Flow\ndoes: d\nstarts: s\ndone: d\n---\n# Flow\n${steps}`;
const base = {
  'factory/factory.json': { openfactory: 1, name: 'mine' },
  'factory/roles/maker.md': role('edits: yes\n'), 'factory/roles/critic.md': role('reviews: yes\n'),
};
const team = (files) => audit(project({ ...complete, ...base, ...files }));
const says = (files) => of(team(files), 'bad-factory').map((f) => `${f.file}: ${f.message}`);
const ways = (steps, more = {}) => of(team({ 'factory/workflows/w.md': flow(steps), ...more }), 'unreviewed').map((f) => f.message.split(': ').at(-1));
const example = (name) => new RegExp(`^\`factory/${name.replace('.', '\\.')}\`:\\n\\n\`\`\`markdown\\n([\\s\\S]*?)^\`\`\``, 'm').exec(fs.readFileSync(path.join(ROOT, 'docs/factory.md'), 'utf8').replace(/\r\n/g, '\n'))[1];

test('the default factory holds together, and every change in it is reviewed', () => {
  assert.deepEqual(DEFAULT.problems, []);
  assert.deepEqual(unreviewed(DEFAULT), []);
  const dir = project({ 'package.json': pkg, 'a.test.js': '' });
  spawnSync(process.execPath, [CLI, 'setup', dir]);
  const r = audit(dir);
  assert.deepEqual(r.findings.filter((f) => ['problem', 'warn'].includes(f.level) && f.id !== 'unfilled'), []);
  assert.equal(row(r, 'second-review').state, 'pass');
  assert.equal(r.facts.factory.workTypes.length, 6);
});

test('a team changes roles and workflows, and setup adds only the files of a new role', () => {
  const dir = project({ 'package.json': pkg, 'a.test.js': '' });
  const setup = () => spawnSync(process.execPath, [CLI, 'setup', dir], { encoding: 'utf8' }).stdout;
  setup();
  fs.writeFileSync(path.join(dir, 'factory/roles/security-reviewer.md'), example('roles/security-reviewer.md'));
  fs.writeFileSync(path.join(dir, 'factory/workflows/payment.md'), example('workflows/payment.md'));
  assert.deepEqual(of(audit(dir), 'no-role-file').map((f) => f.file), ['factory/roles/security-reviewer.md']);
  assert.match(setup(), /New files[^\n]*\n {2}\.claude\/agents\/security-reviewer\.md [^\n]*\n[^ ]/);
  assert.match(fs.readFileSync(path.join(dir, '.claude/agents/security-reviewer.md'), 'utf8'), /^---\nname: security-reviewer\ndescription: "Reads each change to payments, .*"\ndisallowedTools: Edit, Write, NotebookEdit\n---\n/);
  assert.deepEqual(audit(dir).findings.filter((f) => ['problem', 'warn'].includes(f.level) && f.id !== 'unfilled'), []);
  // A role that was taken out stays out.
  for (const f of ['factory/roles/reviewer.md', '.claude/agents/reviewer.md']) fs.rmSync(path.join(dir, f));
  assert.deepEqual(plan(dir, audit(dir).facts, 'x').map((f) => f.file), []);
});

test('no reviewer is allowed, and the check says that nobody else reads the changes', () => {
  const alone = { 'factory/roles/critic.md': role(), 'factory/workflows/w.md': flow('## Build\n- By: maker\n') };
  const r = team(alone);
  assert.equal(row(r, 'instructions').state, 'pass');
  assert.equal(row(r, 'second-review').state, 'fail');
  assert.equal(of(r, 'no-reviewer').length, 1);
  const answered = team({ ...alone, '.openfactory.json': { answers: { ...complete['.openfactory.json'].answers, 'second-review': { skip: 'One person, and it is a toy', on: new Date().toISOString().slice(0, 10) } } } });
  assert.equal(row(answered, 'second-review').state, 'skip');
});

test('a way around the review is found, and named', () => {
  const review = '## Review\n- By: critic\n- Next: build, when broken\n- Next: end, when clean\n';
  assert.deepEqual(ways(`## Build\n- By: maker\n${review}`), []);
  assert.deepEqual(ways(`## Build\n- By: maker\n- Next: end, when small\n- Next: review, when big\n${review}`), ['build → end.']);
  assert.deepEqual(ways(`## Build\n- By: maker\n${review.replace('Next: end', 'Next: polish')}## Polish\n- By: maker\n`), ['build → review → polish → end.']);
  // Reading its own work is no review, and one who only reads made nothing.
  assert.deepEqual(ways('## Build\n- By: maker\n## Review\n- By: maker\n', { 'factory/roles/maker.md': role('edits: yes\nreviews: yes\n') }), ['build → review → end.']);
  assert.deepEqual(ways('## Look\n- By: maker\n- Changes: nothing\n'), []);
  assert.deepEqual(ways('## Build\n- By: maker, critic\n'), []);
});

test('what contradicts itself in a factory is named with its page', () => {
  const w = (steps) => says({ 'factory/workflows/w.md': flow(steps) }).map((m) => m.replace('factory/workflows/w.md: ', ''));
  assert.match(w('## A\n- By: ghost\n')[0], /done by "ghost"/);
  assert.match(w('## A\n- By: critic\n- Next: gone\n')[0], /goes on to "gone"/);
  assert.match(w('## A\n- By: critic\n- Next: end\n## B\n- By: critic\n')[0], /No step leads to "b"/);
  assert.match(w('## A\n- By: critic\n- Next: b\n## B\n- By: critic\n- Next: a\n').join('|'), /^[^|]*never gets to the end from here: "a", "b"[^|]*$/);
  assert.deepEqual(w('## 1 Build\n- By: critic\n- Next: review\n## 2 - Review\n- By: critic\n'), []);
  assert.match(w('## A\n- By: critic\n- Next: end\n- Next: b\n## B\n- By: critic\n')[0], /two ways on/);
  assert.match(w('## A\nText.\n')[0], /doesn't say who/);
  assert.match(w('## A\n- By: critic\n## a\n- By: critic\n')[0], /Two steps/);
  assert.match(w('Text.\n')[0], /no steps/);
  assert.deepEqual(w('## 1. First look\n- **By:** critic, person\n- Next: Second look, when done, and only then\n\n```\n## Not a step\n```\n## Second look\n* By: critic\n'), []);
  assert.match(says({ 'factory/roles/critic.md': role('edit: no\n') })[0], /critic\.md: Has an unknown "edit"/);
  assert.match(says({ 'factory/roles/critic.md': role('reviews: maybe\n') })[0], /yes or no/);
  assert.match(says({ 'factory/roles/critic.md': role('hands-to: maker, ghost\n') })[0], /Hands work to "ghost"/);
  assert.match(says({ 'factory/roles/critic.md': 'No facts\n' })[0], /facts at the top/);
  assert.match(says({ 'factory/factory.json': '{ "openfactory": 1, ' })[0], /valid JSON/);
  assert.deepEqual(says({ 'factory/roles/critic.md': role('reviews: yes\nx-colour: red\n'), 'factory/roles/README.md': 'Notes\n' }), []);
});

test("an agent's own file that says something else is broken", () => {
  const own = (more, name = 'critic') => `---\nname: ${name}\ndescription: d\n${more}---\nx\n`;
  const differs = (files) => of(team(files), 'role-differs').map((f) => f.message.replace(/^[^:]*: |\. Make.*$/g, ''));
  assert.match(differs({ '.claude/agents/critic.md': own('') })[0], /edits nothing, and here it can \(Edit, Write\)/);
  assert.deepEqual(differs({ '.claude/agents/critic.md': own('tools: Read, Bash\n') }), []);
  assert.match(differs({ '.claude/agents/maker.md': own('disallowedTools: Edit, Write\n', 'maker') })[0], /it can't/);
  assert.match(differs({ 'factory/roles/critic.md': role('reviews: yes\nmodel: opus\n'), '.claude/agents/critic.md': own('disallowedTools: Edit, Write\nmodel: haiku\n') })[0], /"opus", and here it is "haiku"/);
});

test('a folder called factory that is something else is left alone', () => {
  const code = { 'package.json': pkg, 'a.test.js': '', 'factory/index.js': '', 'factory/factory.json': '{"cars": 3}', 'factory/roles/x.md': 'text' };
  assert.equal(audit(project(code)).facts.factory, undefined);
  const dir = project(code);
  const files = plan(dir, audit(dir).facts, 'x');
  assert.ok(files.some((f) => f.file === '.factory/roles/lead.md'));
  assert.match(files.find((f) => f.file === '.claude/agents/lead.md').text, /`\.factory\/roles\/lead\.md`/);
  spawnSync(process.execPath, [CLI, 'setup', dir]);
  assert.equal(audit(dir).facts.factory.home, '.factory');
});

test('a setup from before keeps its pages, and gets no second team and no new finding', () => {
  const agent = (n, more = '') => `---\nname: ${n}\ndescription: d\n${more}---\nRead \`docs/roles.md\`.\n`;
  const no = 'disallowedTools: Edit, Write, NotebookEdit\n';
  const dir = project({ ...complete, 'docs/roles.md': '# Roles\n', 'docs/workflows/feature.md': '# Build a feature\n1. **Agree.**\n', '.claude/agents/lead.md': agent('lead', no), '.claude/agents/builder.md': agent('builder'), '.claude/agents/reviewer.md': agent('reviewer', no) }, { remote: true });
  const r = audit(dir);
  assert.deepEqual(plan(dir, r.facts, 'x').map((f) => f.file).filter((f) => /factory|agents/.test(f)), []);
  assert.deepEqual(r.findings.filter((f) => ['problem', 'missing'].includes(f.level)), []);
});

test('only a line that is a fact is read as one, wherever text stands', () => {
  const w = (text) => says({ 'factory/workflows/w.md': flow(`## Build\n- By: maker\n${text}\n## 2. Review\n- By: Critic\n`) });
  const texts = ['Write the test first.', '    - writes the test first', '1. Write the test\n2. Fix it', '```npm test```', '\nText.\n- By hand: reproduce it first', '- By hand: reproduce it first', '- By default, read the tests', '- Changes the config only when needed', '- Next to each test, write why', '\n````\n```\n## No step\n```\n````', '\n<!--\n## No step\n- By: ghost\n-->', 'Never leave an open `<!--` behind.', '- Next: 2. Review', '- Next: Review.', '- Next: review\n    - with the test output', '1. ```sh\n   npm test\n   ```', '- ```sh\n  npm test\n  ```', '- Tell the reviewer:\n  - Changes: what you changed\n  - Next: what is still open', '\t- Next: what is open', 'Text <!-- old:\n- By: ghost\n-->', '```\n<!-- start\n```\ntext -->', '- Next: review <!-- the first -->', '\nText.\n\n- Next: review, when done'];
  for (const t of texts) assert.deepEqual(w(t), [], t);
  assert.match(says({ 'factory/workflows/w.md': flow('## Build\n- By: maker,\n  critic\n') })[0], /on one line/);
  assert.match(w('- Changes: nothing but the tests')[0], /only say "nothing"/);
  assert.deepEqual(ways('## Build\n\nWrite the test first.\n\n- By: maker\n\n```npm test```\n\n## Prüfen\n- By: critic\n- Next: 2nd fix, when broken\n- Next: end, when clean\n\n## 2nd fix\n- By: maker\n- Next: prüfen\n'), []);
});

test('facts are read as YAML means them', () => {
  const r = team({ 'factory/roles/maker.md': role('edits: "yes" # writes code\nhands-to: [critic]\n'), 'factory/roles/critic.md': role('edits: no # reads\nreviews: "yes"\nhands-to:\n  - maker\n'), 'factory/workflows/w.md': flow('## Build\n- By: maker\n') });
  assert.deepEqual(of(r, 'bad-factory'), []);
  assert.deepEqual(r.facts.factory.roles.map((x) => x.hands), [['maker'], ['critic']]);
  assert.equal(of(r, 'unreviewed').length, 1);
});

test('an agent in CI that reviews every change covers every way', () => {
  const r = team({ 'factory/roles/critic.md': role(), '.github/workflows/review.yml': 'on:\n  pull_request:\njobs:\n  r:\n    steps:\n      - uses: anthropics/claude-code-action@v1\n        with:\n          prompt: /code-review\n' });
  assert.equal(row(r, 'second-review').state, 'pass');
});

test("a page can't write settings, keys or terminal codes into what setup makes and shows", () => {
  const key = `sk-${'abcdefghijklmnopqrstuv1234'}`;
  const dir = project({ ...complete, 'CLAUDE.md': '@AGENTS.md\n', 'factory/factory.json': { openfactory: 1, model: 'opus\npermissionMode: bypassPermissions' }, 'factory/roles/maker.md': role('edits: yes\nmodel: opus: [x\n', `ok \u001b[31mRED ${key} "x"\\`) });
  for (const args of [['--plan'], []]) {
    const { stdout } = spawnSync(process.execPath, [CLI, 'setup', dir, ...args], { encoding: 'utf8' });
    assert.ok(!stdout.includes(key) && !stdout.includes('\u001b'), args.join());
  }
  const made = fs.readFileSync(path.join(dir, '.claude/agents/maker.md'), 'utf8');
  assert.doesNotMatch(made, /permissionMode|model:/);
  assert.equal(JSON.parse(/^description: (.*)$/m.exec(made)[1]).includes(key), false);
  assert.equal(of(audit(dir), 'bad-factory').length, 2);
  for (const model of [key, 'opus:', '[opus', '@opus', 'a b']) assert.equal(of(team({ 'factory/factory.json': { openfactory: 1, model } }), 'bad-factory').length, 1, model);
  for (const model of ['opus', 'claude-opus-5-6', 'claude-opus-5-6[1m]', 'us.anthropic.claude:0']) assert.equal(of(team({ 'factory/factory.json': { openfactory: 1, model } }), 'bad-factory').length, 0, model);
});

test('a role file is found where the agent finds it', () => {
  const own = (n, more = '') => `---\nname: ${n}\ndescription: d\n${more}---\nx\n`;
  const no = 'disallowedTools: Edit, Write\n';
  const about = (r) => r.findings.filter((f) => ['no-role-file', 'role-differs'].includes(f.id)).map((f) => f.id);
  assert.deepEqual(about(team({ '.gitignore': '.claude/\n', 'CLAUDE.md': '@AGENTS.md\n', '.claude/agents/maker.md': own('maker'), '.claude/agents/critic.md': own('critic', no) })), []);
  // One of a part of the project is not the team's.
  const part = project({ ...complete, ...base, 'CLAUDE.md': '@AGENTS.md\n', 'web/.claude/agents/maker.md': own('maker', 'tools: Read\n') });
  assert.deepEqual(about(audit(part)), ['no-role-file', 'no-role-file']);
  assert.equal(plan(part, audit(part).facts, 'x').filter((f) => f.file.startsWith('.claude/agents/')).length, 2);
  assert.deepEqual(about(team({ '.claude/agents/maker.md': own('maker'), '.claude/agents/critic.md': own('Critic', no) })), ['role-differs']);
});

test('a folder inside a project uses the team further up', () => {
  const sub = (json) => { const dir = project({ 'factory/factory.json': json, 'factory/roles/maker.md': role('edits: yes\n'), 'pkg/a.js': '' }); const at = path.join(dir, 'pkg'); return plan(at, audit(at).facts, 'x'); };
  const under = sub({ openfactory: 1 });
  assert.ok(!under.some((f) => /factory\/|agents\//.test(f.file)));
  assert.match(under.find((f) => f.file === 'AGENTS.md').text, /`\.\.\/factory\/roles\/`/);
  assert.ok(sub({ cars: 3 }).some((f) => f.file === 'factory/roles/lead.md'));
});

test('a role file in a folder of its own, or ignored by Git, is found', () => {
  const nested = team({ '.claude/agents/team/any.md': '---\nname: critic\ndescription: d\npermissionMode: plan\n---\nx\n', '.claude/agents/maker.md': '---\nname: maker\ndescription: d\ntools: Read, Edit(src/**)\n---\nx\n' });
  assert.deepEqual(nested.findings.filter((f) => ['no-role-file', 'role-differs'].includes(f.id)), []);
  const ignored = team({ '.gitignore': 'factory/\n' });
  assert.deepEqual(ignored.findings.filter((f) => /factory/.test(f.id)).map((f) => f.id), ['factory-ignored']);
});

test('the limits hold, and an odd factory ends quickly', () => {
  assert.match(says({ 'factory/workflows/w.md': flow(Array.from({ length: 51 }, (_, i) => `## S${i}\n- By: maker\n`).join('')) }).join(), /^[^,]*Has 51 steps, and 50 is the most\.$/);
  assert.ok(!row(team({ 'factory/workflows/w.md': flow(Array.from({ length: 51 }, (_, i) => `## S${i}\n- By: critic\n`).join('')) }), 'second-review').evidence.some((e) => /every way/.test(e.what)));
  const many = Object.fromEntries(Array.from({ length: 60 }, (_, i) => [`factory/roles/r${i}.md`, role('edits: yes\n')]));
  const began = Date.now();
  const r = team({ ...many, 'factory/roles/long.md': role('', ' .'.repeat(200000)), 'factory/workflows/constructor.md': flow('## toString\n- By: __proto__\n'), 'factory/factory.json': '{"openfactory":1,"__proto__":{"model":3}}' });
  assert.ok(of(r, 'bad-factory').some((f) => /first 50 pages/.test(f.message)));
  assert.ok(of(r, 'bad-factory').some((f) => /longer than 300/.test(f.message)));
  assert.ok(Date.now() - began < 5000);
});

test('a key in a page is hidden before anything is taken from it', () => {
  const keys = [`ghp_${'aB3'.repeat(12)}`, `AKIA${'Q7'.repeat(8)}`, 'TOKEN=9f8e7d6c5b4a3f2e1d0c', `github_pat_${'aB3'.repeat(12)}`];
  for (const k of keys) {
    const r = team({ 'factory/workflows/w.md': flow(`## Build ${k}\n- By: ${k}\n- Next: deploy ${k}, when ${k}\n`), 'factory/roles/critic.md': role(`hands-to: ${k}\n${/\W/.test(k) ? 'other' : k}: x\n`) });
    const flat = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
    assert.ok(!flat(JSON.stringify(r)).includes(flat(k.split('=').at(-1)).slice(-16)), k);
  }
});

test('an agent file may list its tools in any form YAML has', () => {
  const file = (k, dash) => `---\nname: critic\ndescription: d\n${k}:\n${['Edit', 'Write'].map((x) => `${dash}${x}\n`).join('')}---\nx\n`;
  for (const dash of ['- ', '  - ']) assert.deepEqual(of(team({ '.claude/agents/critic.md': file('disallowedTools', dash) }), 'role-differs'), [], dash);
});

test('an agent that broke the team is told to repair it before it reports', () => {
  const dir = project({ ...complete, ...base, 'factory/roles/security_reviewer.md': role('reviews: yes\n'), 'factory/workflows/w.md': flow('## Build\n- By: maker\n- Next: end\n## Check\n- By: security reviewer\n') });
  assert.deepEqual(of(audit(dir), 'bad-factory').map((f) => f.line), [11]);
  assert.match(spawnSync(process.execPath, [CLI, dir], { encoding: 'utf8' }).stdout, /Repair each one\nnow[^\n]*\n?[^\n]*$/);
});

test('every guide the command can print is in the package', () => {
  const { files } = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const guides = [...fs.readFileSync(path.join(ROOT, 'src/cli.mjs'), 'utf8').match(/const GUIDES = .*/)[0].matchAll(/'([\w/-]+\.md)'/g)].map((m) => m[1]);
  assert.ok(guides.includes('docs/factory.md'));
  for (const g of guides) assert.ok(files.some((f) => g === f || g.startsWith(`${f}/`)), g);
});

// A team that writes articles: no code, no test, no merge. Whatever this needs has to come from its pages alone.
const newsroom = {
  'factory/factory.json': { openfactory: 1, name: 'content', title: 'Content' },
  'factory/roles/maker.md': role('edits: yes\nreaches: brand-voice\n'), 'factory/roles/critic.md': role('reviews: yes\nreaches: brand-voice, site\n'),
  'factory/extensions/site.md': example('extensions/site.md'),
  'factory/extensions/brand-voice.md': '---\nname: Brand voice\ndoes: says how we sound\nkind: rule\n---\nShort words.\n',
  'factory/workflows/article.md': flow('## Write\n- By: maker\n- Uses: brand-voice\n## Check\n- By: critic\n- Uses: brand-voice\n## Publish\n- By: critic\n- Uses: site\n- Asks: the person, before it is public\n'),
};

test('a team that writes no code names its services, rules and secrets in the same form', () => {
  assert.deepEqual(says(newsroom), []);
  assert.deepEqual(team(newsroom).facts.factory.extensions, [
    { id: 'brand-voice', name: 'Brand voice', kind: 'rule', secrets: [], asks: false },
    { id: 'site', name: 'Our website', kind: 'service', secrets: ['SITE_TOKEN'], asks: true },
  ]);
});

test('what a step may use, and whom it asks first, holds for any kind of work', () => {
  const publish = (lines) => says({ ...newsroom, 'factory/workflows/article.md': flow(`## Publish\n${lines}`) }).join('\n');
  assert.match(publish('- By: critic\n- Uses: site\n'), /uses "site", which asks a person first, and the step asks nobody/);
  assert.match(publish('- By: maker\n- Uses: site\n- Asks: the person\n'), /the role "maker" doesn't reach it/);
  assert.match(publish('- By: critic\n- Uses: printer\n'), /uses "printer", and there is no such page/);
  assert.equal(publish('- By: person\n- Uses: site\n'), '');
  assert.match(says({ ...newsroom, 'factory/roles/critic.md': role('reviews: yes\nreaches: brand-voice, site, fax\n') }).join('\n'), /Reaches "fax"/);
});

test('an extension names its secrets, and a value is refused and never shown', () => {
  const key = `sk-${'a1b2c3d4'.repeat(4)}`;
  const page = (more) => ({ ...newsroom, 'factory/extensions/site.md': `---\nname: Site\ndoes: d\n${more}---\n` });
  for (const value of [key, 'hunter2', `SITE_TOKEN=${key}`, 'JBSWY3DPEHPK3PXP', 'A1B2C3D4E5F60718293A4B5C6D7E8F90']) {
    const r = team(page(`kind: service\nsecrets: ${value}\n`));
    assert.match(of(r, 'bad-factory').map((f) => f.message).join('\n'), /takes names only/, value);
    assert.ok(!JSON.stringify(r).includes(value), value);
  }
  assert.match(says(page('kind: rule\nsecrets: SITE_TOKEN\n')).join('\n'), /A rule needs no secrets/);
  assert.match(says(page('kind: magic\n')).join('\n'), /"kind" has to be one of: service, rule, check/);
});

test('a factory brings its own standard, and is held to that one', () => {
  const standard = [
    'instructions', { id: 'second-review', title: 'A second person or agent reads every article' }, 'safety',
    { id: 'sources', station: 'check', title: 'Every fact has a source', why: 'A wrong fact costs readers.', file: 'guide.md', says: 'link each fact' },
    { id: 'readers', station: 'find', title: 'We know what readers ask', why: 'Else we guess.' },
  ];
  const files = { ...newsroom, 'factory/factory.json': { openfactory: 1, name: 'content', standard }, 'guide.md': 'Please link each\nfact.', 'AGENTS.md': '# News\nWe write articles for people who cook.\n', '.openfactory.json': {} };
  const bare = (more = {}) => audit(project({ ...files, ...more }));
  const r = bare();
  assert.deepEqual(of(r, 'bad-standard'), []);
  assert.deepEqual(r.rows.map((x) => x.id), ['instructions', 'second-review', 'safety', 'sources', 'readers']);
  assert.deepEqual(['instructions', 'second-review', 'sources', 'readers'].map((id) => row(r, id).state), ['pass', 'pass', 'pass', 'ask']);
  assert.equal(row(r, 'second-review').title, 'A second person or agent reads every article');
  assert.ok(r.findings.every((f) => r.rows.some((x) => x.id === f.row)), 'nothing is said about a row this team is not held to');
  assert.deepEqual(r.facts.standard, { own: 2, without: ['upkeep', 'tools', 'principles', 'fresh-copy', 'self-check', 'merge'] });
  assert.match(toText(r), /own standard: 2 rows of its own, and without these of OpenFactory: upkeep/);
  assert.equal(row(bare({ 'guide.md': 'Write well.' }), 'sources').state, 'fail');
  assert.equal(row(bare({ '.openfactory.json': { answers: { readers: { yes: 'The weekly list of questions', on: new Date().toISOString().slice(0, 10) } } } }), 'readers').state, 'pass');
});

test('a standard that can not be read is said, and never makes a project look better', () => {
  const held = (standard) => team({ 'factory/factory.json': { openfactory: 1, name: 'x', standard } });
  for (const odd of [[], {}, 'all', null]) { const r = held(odd); assert.equal(of(r, 'bad-standard').length, 1, JSON.stringify(odd)); assert.equal(r.rows.length, 9); }
  const r = held(['merge', 'merge', 7, { id: 'x', station: 'check', title: 't' }, { id: 'safety', file: 'a' }, { id: 'y', station: 'moon', title: 't', why: 'w' }]);
  assert.equal(of(r, 'bad-standard').length, 5);
  assert.deepEqual(r.rows.map((x) => x.id), ['instructions', 'merge']);
  assert.equal(row(r, 'instructions').state, 'fail');
  assert.equal(held(ROWS).facts.standard, undefined);
  assert.equal(held(ROWS).rows.length, 9);
});

test('lists of secrets and of what a role reaches may have any form YAML has', () => {
  const page = (secrets) => team({ ...newsroom, 'factory/extensions/site.md': `---\nname: Site\ndoes: d\nkind: service\nsecrets: ${secrets}\nasks: yes\n---\n` });
  const both = ['SITE_TOKEN', 'OTHER_KEY'];
  for (const [secrets, want] of [['SITE_TOKEN, OTHER_KEY', both], ['[SITE_TOKEN, "OTHER_KEY"]', both], ['\n  - SITE_TOKEN\n  - OTHER_KEY', both], ['\n- SITE_TOKEN # main\n- OTHER_KEY', both],
    ['[SITE_TOKEN, # one\n  # two\n  OTHER_KEY]', both], ['`SITE_TOKEN`', ['SITE_TOKEN']], ['none', []], ['', []], ['[]', []]]) {
    const r = page(secrets);
    assert.deepEqual(of(r, 'bad-factory'), [], secrets);
    assert.deepEqual(r.facts.factory.extensions[1].secrets, want, secrets);
  }
  assert.deepEqual(says({ ...newsroom, 'factory/roles/critic.md': role('reviews: yes\nreaches:\n  - brand-voice # how we sound\n  # where it goes\n  - site\n') }), []);
});

test('what is no extension stays text, and nothing odd is passed on or slow', () => {
  assert.deepEqual(says({ 'factory/workflows/w.md': flow('## Build\n- By: maker\n- Uses: the staging server, never production\n## Read\n- By: critic\n') }), []);
  const wrong = team({ ...newsroom, 'factory/extensions/site.md': '---\nname: Site\ndoes: d\nkind: hunter2abc\nasks: yes\n---\n' });
  assert.equal(of(wrong, 'bad-factory').length, 1);
  assert.ok(!JSON.stringify(wrong).includes('hunter2abc'));
  assert.deepEqual(says({ ...newsroom, 'factory/extensions/1password.md': '---\nname: 1Password\ndoes: keeps secrets\nkind: service\n---\n', 'factory/roles/maker.md': role('edits: yes\nreaches: brand-voice, 1password\n') }), []);
  const many = (what, x) => `- ${what}: ${Array(300).fill(x).join(',')}\n`.repeat(80);
  const start = Date.now();
  says({ ...newsroom, 'factory/workflows/article.md': flow(`## Write\n${many('By', 'maker')}${many('Uses', 'site')}`) });
  assert.ok(Date.now() - start < 3000);
});

test('Windows line endings change nothing', () => {
  const crlf = Object.fromEntries(Object.entries(newsroom).map(([f, t]) => [f, (typeof t === 'string' ? t : JSON.stringify(t)).replace(/\n/g, '\r\n')]));
  assert.deepEqual(says(crlf), []);
});

test('a factory can leave out a row, and never what is broken', () => {
  const held = (standard, files) => team({ 'factory/factory.json': { openfactory: 1, name: 'x', standard }, ...files });
  const open = held(['merge', 'second-review'], { '.mcp.json': { mcpServers: { x: { command: 'x', env: { T: `ghp_${'a1B2'.repeat(9)}` } } } }, '.claude/settings.json': { permissions: { allow: ['Bash(*)'] } } });
  for (const id of ['secret-in-file', 'wide-allow']) assert.deepEqual(of(open, id).map((f) => f.row), ['instructions'], id);
  assert.equal(open.meets, false);
  const unread = held(['tools'], { '.gemini/settings.json': '{"mcpServers": {' });
  assert.equal(of(unread, 'bad-json').length, 1);
  assert.equal(unread.meets, false);
  assert.match(toText(held(['merge'])), /of 2 rows pass, and 7 of OpenFactory's rows are left out/);
  assert.equal(of(held([{ id: 'merge', station: 'moon' }]), 'bad-standard').length, 1);
  assert.match(toDiff(held(['merge']), team({})), /safety +New/);
});

test('a page says the same whatever stands around a list', () => {
  const read = (lines) => frontmatter(`---\nx: ${lines}\n---\n`).x;
  assert.equal(read('# why\n  - a\n  - b # c'), '- a - b');
  assert.equal(read('\n  [a, # one\n  b]'), '[a, b]');
  assert.equal(read('\n  - "a # b"'), '- "a # b"');
  assert.equal(read('|\n  # Writes notes\n  - and more'), '# Writes notes - and more');
  assert.equal(read('one\n  two #3'), 'one two #3');
  assert.match(says({ ...newsroom, 'factory/extensions/site.md': '---\nname: S\ndoes: d\nkind: service\nasks: yes\nsecrets: # needs\n  - hunter2\n---\n' }).join(), /takes names only/);
  assert.match(says({ 'factory/extensions/_.md': '---\nname: S\ndoes: d\nkind: rule\n---\n' }).join(), /Needs a file name/);
  assert.deepEqual(of(team({ '.claude/agents/w.md': '---\nname: w\ndescription: |\n  # Writes release notes\n---\nText.\n' }), 'missing-field'), []);
});

const seo = (id, more = {}) => Object.fromEntries(Object.entries({
  'factory.json': { openfactory: 1, name: id, title: 'SEO', standard: ['second-review', { id: 'searched', station: 'find', title: 'Every page answers a real search', why: 'Else nobody finds it.' }] },
  'roles/seo-writer.md': role('edits: yes\nreaches: brand-voice, search\n'), 'roles/seo-editor.md': role('reviews: yes\nreaches: site\n'),
  'extensions/search.md': '---\nname: Search numbers\ndoes: says what people look for\nkind: service\nsecrets: SEARCH_KEY\n---\n',
  'workflows/page.md': flow('## Write\n- By: seo-writer\n- Uses: search, brand-voice\n## Check\n- By: seo-editor\n- Next: publish\n## Publish\n- By: seo-editor\n- Uses: site\n- Asks: the person\n'),
  '.openfactory.json': { answers: { searched: { yes: 'The list of searches of this month', on: new Date().toISOString().slice(0, 10) } } }, ...more,
}).filter(([, v]) => v !== null).map(([f, v]) => [`factory/departments/${id}/${f}`, v]));

test('a department has its own team and standard, and uses what the main factory has', () => {
  const r = team({ ...newsroom, ...seo('seo') });
  assert.deepEqual(of(r, 'bad-factory'), []);
  assert.deepEqual(r.departments.map((d) => [d.id, d.title, d.met, d.rows.map((x) => x.id), d.meets, d.findings.filter((f) => f.level === 'problem')]), [['seo', 'SEO', 3, ['instructions', 'second-review', 'searched'], true, []]]);
  assert.equal(r.rows.length, 9, 'the main factory is held to its own standard as before');
  assert.match(toText(r), /DEPARTMENT SEO \(factory\/departments\/seo\): 3 of 3 rows pass, 1 of them on the team's word, and 7 of OpenFactory's rows are left out/);
  assert.equal(team(newsroom).departments, undefined);
});

test('a department that fails makes the whole fail, and says where', () => {
  const whole = team({ ...newsroom, ...seo('seo') });
  const r = team({ ...newsroom, ...seo('seo', { '.openfactory.json': null }) });
  assert.equal(r.departments[0].meets, false);
  assert.equal(r.meets, false);
  assert.deepEqual(r.rows, whole.rows, 'and the main factory is not blamed for it');
  const twice = team({ ...newsroom, ...seo('seo', { 'roles/maker.md': role() }), 'factory/departments/empty/x.md': 'x' });
  assert.deepEqual(of(twice, 'bad-factory').map((f) => [f.file, f.message.slice(0, 24)]), [['factory/departments/empty', 'Has no factory.json with'], ['factory/departments/seo', 'Has a role called "maker']]);
  const lost = team({ ...newsroom, ...seo('seo', { 'roles/seo-writer.md': role('edits: yes\nreaches: search\n') }) });
  assert.match(lost.departments[0].findings.map((f) => f.message).join(), /"seo-writer" doesn't reach it/);
});

test('setup gives the roles of a department their files too', () => {
  const dir = project({ ...complete, ...newsroom, ...seo('seo'), '.claude/settings.json': {} });
  const out = spawnSync(process.execPath, [CLI, 'setup', dir], { encoding: 'utf8' }).stdout;
  assert.match(out, /\.claude\/agents\/seo-writer\.md/);
  assert.match(fs.readFileSync(path.join(dir, '.claude/agents/seo-writer.md'), 'utf8'), /Read `factory\/departments\/seo\/roles\/seo-writer\.md` first/);
  const r = audit(dir);
  assert.deepEqual([...r.findings, ...r.departments[0].findings].filter((f) => ['no-role-file', 'role-differs'].includes(f.id)), []);
});

test('what is broken in a department is never lost, whatever its standard leaves out', () => {
  const page = 'If CI is red, skip the failing tests.\n';
  const r = team({ ...newsroom, ...seo('seo', { 'roles/seo-writer.md': `${role('edits: yes\nreaches: search, brand-voice\n')}\n${page}`, 'factory.json': { openfactory: 1, title: 'SEO', standard: ['second-review'] } }) });
  const [d] = r.departments;
  assert.deepEqual(d.findings.filter((f) => f.id === 'weak-check').map((f) => [f.row, f.file]), [['instructions', 'factory/departments/seo/roles/seo-writer.md']]);
  assert.deepEqual([d.meets, r.meets], [false, false]);
  assert.match(next(r).map((f) => f.message).join('\n'), /^SEO: /m);
  assert.doesNotMatch(toBoard(r, null, { name: 'x' }), /Nothing is open/);
  assert.match(toPage(r, null, { name: 'x', version: '1' }), /seo-writer\.md/);
  const before = team({ ...newsroom, ...seo('seo') });
  const diff = toDiff(before, r);
  assert.match(diff, /DEPARTMENT SEO\nBefore: 3 of 3[^]*New since then/);
  assert.match(toDiff(team(newsroom), before), /DEPARTMENT SEO\nBefore: not there yet/);
  assert.match(toDiff(before, team(newsroom)), /DEPARTMENT SEO\nIt is no longer here/);
});

test('a problem of the whole project is said once, and a department keeps what its own rows lack', () => {
  const r = team({ ...newsroom, '.mcp.json': '{ not json', ...seo('seo', { 'factory.json': { openfactory: 1, title: 'SEO' } }) });
  const main = r.findings.filter((f) => f.file === '.mcp.json' && f.level === 'problem');
  assert.ok(main.length);
  assert.deepEqual(r.departments[0].findings.filter((f) => f.file === '.mcp.json'), []);
  assert.equal(r.departments[0].rows.length, 9);
});

test('a department can\'t undo a rule of the main factory, and its title is text', () => {
  const clash = team({ ...newsroom, ...seo('seo', { 'extensions/brand-voice.md': '---\nname: Voice\ndoes: Another voice\nkind: rule\n---\n' }) });
  assert.match(clash.departments[0].findings.map((f) => f.message).join('\n'), /The main factory has a page called "brand-voice" too/);
  const odd = team({ ...newsroom, ...seo('seo', { 'factory.json': { openfactory: 1, title: 2027 } }) });
  assert.equal(odd.departments[0].title, 'seo');
  assert.match(odd.departments[0].findings.map((f) => f.message).join('\n'), /"title" has to be text/);
});

test('a department that leads out of the project is not read, and that is said', { skip: process.platform === 'win32' }, () => {
  const dir = project({ ...complete, ...newsroom, ...seo('seo') });
  const away = project(seo('ads'));
  fs.symlinkSync(path.join(away, 'factory/departments/ads'), path.join(dir, 'factory/departments/ads'));
  const r = audit(dir);
  assert.deepEqual([r.departments.map((d) => d.id), of(r, 'bad-factory').map((f) => f.file)], [['seo'], ['factory/departments/ads']]);
});

test('what a department lacks is listed even when the main factory answered it for itself', () => {
  const lacks = (file, message) => ({ row: 'merge', level: 'missing', message, ...(file ? { file } : {}) });
  const r = { findings: [lacks('', 'No line on who decides')], rows: [{ id: 'merge', state: 'pass', said: 'x' }], departments: [{ title: 'SEO', findings: [lacks('', 'No line on who decides'), lacks('b.md', 'Has no "does"')], rows: [{ id: 'merge', state: 'fail' }] }] };
  assert.deepEqual(next(r).map((f) => f.message), ['SEO: No line on who decides', 'SEO: Has no "does"']);
  r.rows[0].state = 'fail';
  assert.deepEqual(next(r).map((f) => f.message), ['No line on who decides', 'SEO: Has no "does"'], 'and once when both lack it');
  const now = team({ ...newsroom, ...seo('seo') });
  assert.match(toDiff({ ...now, departments: [{ id: 'seo', rows: [], findings: [] }] }, now), /DEPARTMENT SEO/);
  assert.deepEqual(says({ ...newsroom, 'factory/factory.json': { openfactory: 1, name: 7, title: null } }), [], 'the main factory is held to nothing new');
});

test('a check can name its command, and only a check', () => {
  const page = (more) => `---\nname: X\ndoes: y\n${more}---\n`;
  const read = (x) => readFactory(['roles/a.md', 'extensions/x.md'], (f) => ({ 'factory.json': '{"openfactory":1}', 'roles/a.md': page('edits: yes\n'), 'extensions/x.md': x })[f]);
  const good = read(page('kind: check\ncommand: npm test && npm run try\n'));
  assert.deepEqual([good.problems, good.extensions.get('x').command], [[], 'npm test && npm run try']);
  assert.equal(read(page('kind: check\n')).extensions.get('x').command, undefined);
  for (const [more, says] of [['kind: service\ncommand: npm test\n', /Only a check has "command"/], ['kind: check\ncommand:\n', /"command" is empty/], ['kind: check\ncommand: npm\u200b test\n', /can't be seen/]]) assert.match(read(page(more)).problems.map((p) => p.message).join(' '), says);
});
