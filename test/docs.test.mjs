// The pages in docs/, SPEC.md and schemas/ say what the tool does. These tests hold them to it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { drawings } from '../docs/diagrams/build.mjs';
import { AGENTS_DIR } from '../src/agents.mjs';
import { ANSWER_DAYS, audit } from '../src/audit.mjs';
import { toText } from '../src/report.mjs';
import { ROWS } from '../src/standard.mjs';
import { CLI, ROOT, pkg, project, row, today } from './helpers.mjs';

const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const json = (f) => JSON.parse(read(f));
const flat = (s) => s.replace(/\s+/g, ' ').trim();
const blocks = (text) => [...text.matchAll(/^```(\w+)\n([\s\S]*?)\n```$/gm)].map((m) => ({ lang: m[1], body: m[2] }));
const fresh = (s) => s.replace(/"on": "\d{4}-\d\d-\d\d"/g, `"on": "${today}"`);

// The part of JSON Schema that schemas/ uses. An unknown word fails, so nothing in there is quietly not checked.
const TYPES = { object: (v) => v !== null && typeof v === 'object' && !Array.isArray(v), array: Array.isArray, string: (v) => typeof v === 'string', integer: Number.isInteger, boolean: (v) => typeof v === 'boolean', null: (v) => v === null };
const KNOWN = ['$schema', '$id', 'title', 'description', 'type', 'const', 'enum', 'pattern', 'minLength', 'minimum', 'required', 'properties', 'propertyNames', 'additionalProperties', 'items', 'minItems', 'maxItems', 'oneOf'];
function faults(schema, value, at = '$') {
  for (const k of Object.keys(schema)) assert.ok(KNOWN.includes(k), `${at}: the test doesn't know "${k}"`);
  const out = [];
  const no = (why) => out.push(`${at} ${why}`);
  if (schema.type && ![schema.type].flat().some((t) => TYPES[t](value))) { no(`is not ${schema.type}`); return out; }
  if ('const' in schema && value !== schema.const) no(`is not ${schema.const}`);
  if (schema.enum && !schema.enum.includes(value)) no(`is "${value}"`);
  if (schema.pattern && !new RegExp(schema.pattern).test(value)) no(`doesn't match ${schema.pattern}`);
  if (schema.minLength && value.length < schema.minLength) no('is too short');
  if ('minimum' in schema && value < schema.minimum) no('is too small');
  if (schema.oneOf && schema.oneOf.filter((s) => !faults(s, value, at).length).length !== 1) no('fits none or several of oneOf');
  if (Array.isArray(value)) {
    if (value.length < (schema.minItems ?? 0) || value.length > (schema.maxItems ?? Infinity)) no(`has ${value.length} items`);
    if (schema.items) value.forEach((v, i) => out.push(...faults(schema.items, v, `${at}[${i}]`)));
  } else if (TYPES.object(value)) {
    for (const k of schema.required ?? []) if (!(k in value)) no(`has no ${k}`);
    for (const [k, v] of Object.entries(value)) {
      if (schema.propertyNames) out.push(...faults(schema.propertyNames, k, `${at}, the name ${k}`));
      const s = schema.properties?.[k] ?? schema.additionalProperties;
      if (s === false) no(`has an unknown ${k}`);
      else if (s && s !== true) out.push(...faults(s, v, `${at}.${k}`));
    }
  }
  return out;
}

const example = read('docs/example.md');
const files = (part) => Object.fromEntries([...part.matchAll(/^\*\*`([^`]+)`\*\*\n\n```\w+\n([\s\S]*?)\n```$/gm)].map((m) => [m[1], fresh(m[2])]));
const notes = { 'package.json': { name: 'notes', scripts: { test: 'node --test', start: 'node src/cli.js' } }, 'src/cli.js': '', 'src/store.js': '', 'test/store.test.js': '' };
const before = { ...notes, ...files(example.split('\n## After')[0]) };
const after = { ...before, 'test/cli.test.js': '', ...files(example.split('\n## After')[1]) };
const remote = { remote: true };

test('the example has the scores its page says', () => {
  for (const [part, setup] of [['Before', before], ['After', after]]) {
    const r = audit(project(setup, remote));
    assert.equal(new RegExp(`^## ${part}: (\\d) of 9$`, 'm').exec(example)[1], String(r.met), toText(r));
  }
  assert.equal(audit(project(after, remote)).onWord, 0);
});

test('what the report diagram shows is what the audit prints', () => {
  const said = flat(toText(audit(project(before, remote))));
  const svg = drawings().find((d) => d.file.endsWith('report-light.svg')).svg;
  const texts = [...svg.matchAll(/<text [^>]*>([^<]*)<\/text>/g)].map((m) => flat(m[1].replaceAll('&quot;', '"').replaceAll('&amp;', '&'))).slice(1);
  const shown = texts.slice(0, texts.indexOf('After the setup'));
  assert.ok(shown.length > 15);
  for (const t of shown) assert.ok(said.includes(t), t);
});

test('the states in the report diagram are those of the example', () => {
  const [was, is] = [before, after].map((files) => audit(project(files, remote)).rows.map((r) => r.state[0].toUpperCase() + r.state.slice(1)));
  const texts = [...drawings().find((d) => d.file.endsWith('report-light.svg')).svg.matchAll(/<text [^>]*>([^<]*)<\/text>/g)].map((m) => flat(m[1]));
  ROWS.forEach((r, i) => assert.equal(texts[texts.indexOf(r.id) + 1], was[i] === is[i] ? is[i] : `${was[i]} → ${is[i]}`, r.id));
  for (const [i, t] of texts.entries()) { const n = ROWS.findIndex((r) => r.title === t); if (n >= 0) assert.equal(texts[i - 1], was[n], t); }
});

test('the results diagram has the numbers of the table in docs/measurements.md', () => {
  const svg = drawings().find((d) => d.file.endsWith('results-light.svg')).svg;
  const shown = [...svg.matchAll(/<text [^>]*>(\d+(?: s)?)<\/text>/g)].map((m) => m[1]);
  const table = read('docs/measurements.md').replaceAll('**', '');
  const line = (name) => new RegExp(`^\\| ${name}[^|]*\\| (.+) \\|$`, 'm').exec(table)[1].split(' | ');
  assert.deepEqual(shown, ['Ran the app', 'A second agent reviewed', 'What was asked works', 'Time for all six'].flatMap(line));
  assert.equal((svg.match(/<circle [^>]*fill="none"/g) ?? []).length, 9 * 8 - shown.slice(0, 12).reduce((n, v) => n + Number(v), 0));
});

test('docs/rows.md: what fails is printed so, and what passes makes a project that meets the standard', () => {
  const parts = read('docs/rows.md').split(/^## (?=[a-z])/m).slice(1).map((p) => ({ id: p.split('\n')[0], text: p }));
  assert.deepEqual(parts.map((p) => p.id), ROWS.map((r) => r.id));
  const empty = audit(project({ 'package.json': pkg, 'index.js': '' }));
  const found = [...audit(project(before, remote)).findings, ...empty.findings];
  const MARK = { problem: '✗', missing: '+', ask: '?', warn: '!' };
  const good = { 'package.json': pkg, 'app.test.js': '', 'AGENTS.md': '# App\n' };
  for (const { id, text } of parts) {
    assert.ok(text.includes(`**${ROWS.find((r) => r.id === id).title}.**`), `${id}: the title`);
    const [fails, passes] = [text.split('**Passes')[0], text.split('**Passes')[1]].map(blocks);
    for (const line of fails[0].body.split('\n')) assert.ok(found.some((f) => f.row === id && `${MARK[f.level]} ${f.file ? `${f.file}${f.line ? `:${f.line}` : ''} ` : ''}${f.message}` === flat(line)), `${id}: ${line}`);
    for (const b of passes) {
      if (b.lang === 'markdown') good['AGENTS.md'] += `\n${b.body}\n`;
      if (b.lang === 'yaml') good['.github/workflows/test.yml'] = b.body;
      if (b.lang === 'json') good[b.body.includes('"answers"') ? '.openfactory.json' : '.mcp.json'] = fresh(b.body);
    }
  }
  if (good['.mcp.json']) good['CLAUDE.md'] = '@AGENTS.md\n'; // .mcp.json is Claude Code's, which reads CLAUDE.md
  const r = audit(project(good, remote));
  assert.ok(r.meets, toText(r));
});

test('reports, answers and agent files fit their schemas', () => {
  const report = json('schemas/report.schema.json');
  for (const dir of [ROOT, project(before, remote), project(after, remote), project({}, { git: false })]) {
    const out = JSON.parse(spawnSync(process.execPath, [CLI, dir, '--json'], { encoding: 'utf8' }).stdout);
    assert.deepEqual(faults(report, out), [], dir);
    const board = JSON.parse(spawnSync(process.execPath, [CLI, 'report', dir, '--json'], { encoding: 'utf8' }).stdout);
    assert.deepEqual(faults(report, board), [], `report ${dir}`);
  }
  const answers = json('schemas/answers.schema.json');
  for (const body of [read('.openfactory.json'), blocks(read('SPEC.md')).find((b) => b.lang === 'json').body]) assert.deepEqual(faults(answers, JSON.parse(body)), []);
  const agent = json('schemas/agent.schema.json');
  for (const f of fs.readdirSync(AGENTS_DIR)) assert.deepEqual(faults(agent, JSON.parse(blocks(read(`agents/${f}`).split('## What the audit reads')[1])[0].body)), [], f);
});

test('the answers schema refuses what the audit refuses', () => {
  const answers = json('schemas/answers.schema.json');
  const on = today;
  // A schema can't know which rows the team added, so a name nobody has is for the audit alone.
  const nobody = { nope: { skip: 'long enough reason', on } };
  assert.ok(audit(project({ ...after, '.openfactory.json': { answers: nobody } }, remote)).findings.some((f) => f.id === 'bad-answer'));
  for (const bad of [{ 'No row': { skip: 'long enough reason', on } }, { tools: { skip: 'short', on } }, { tools: { yes: 'long enough reason' } }, { tools: { on } }, { tools: { yes: 'long enough reason', skip: 'long enough reason', on } }, { tools: { skip: ' '.repeat(12), on } }, { tools: { skip: 'long enough reason', on: '2026-13-01' } }]) {
    assert.ok(faults(answers, { answers: bad }).length, JSON.stringify(bad));
    assert.ok(audit(project({ ...after, '.openfactory.json': { answers: bad } }, remote)).findings.some((f) => f.id === 'bad-answer'), JSON.stringify(bad));
  }
});

test('SPEC.md has the rows, the days and the verdicts of the tool', () => {
  const spec = read('SPEC.md');
  assert.deepEqual([...spec.matchAll(/^\| `(find|build|check|ship)` \| `([\w-]+)` \|/gm)].map((m) => [m[1], m[2]]), ROWS.map((r) => [r.station, r.id]));
  assert.ok(spec.includes(`**${ANSWER_DAYS} days**`));
  assert.equal(audit(ROOT).version, Number(/^\*\*Version (\d+)\.\*\*/m.exec(spec)[1]));
  const least = Number(/of at least (\d+) characters/.exec(spec)[1]);
  const judged = (setup, id, answer) => row(audit(project({ ...setup, ...(answer ? { '.openfactory.json': { answers: { [id]: { on: today, ...answer } } } } : {}) }, remote)), id);
  assert.deepEqual([least - 1, least].map((n) => judged(notes, 'safety', { skip: 'x'.repeat(n) }).state), ['fail', 'skip']);
  // The rules as the page has them, read line by line, against what the audit says.
  const rules = blocks(spec).find((b) => b.lang === 'text').body.split('\n').map((l) => /^(?:else )?(?:if )?(.*?)\s*-> (.+)$/.exec(l).slice(1));
  const holds = (when, levels, answer) => ({ 'any finding is a problem': levels.includes('problem'), 'none is missing or ask': !levels.includes('missing') && !levels.includes('ask'), 'a valid answer exists': Boolean(answer), 'any finding is missing': levels.includes('missing'), '': true })[when];
  const skip = { skip: 'the owner said so' }; const yes = { yes: 'the owner said so' };
  const seen = new Set();
  for (const [setup, id, answer] of [[before, 'safety', skip], [before, 'safety'], [notes, 'safety', skip], [notes, 'safety', yes], [notes, 'safety'], [notes, 'tools'], [notes, 'tools', yes], [after, 'merge'], [after, 'principles', skip]]) {
    const levels = audit(project(setup, remote)).findings.filter((f) => f.row === id && f.file !== '.openfactory.json').map((f) => f.level);
    const [when, verdict] = rules.find(([w]) => holds(w, levels, answer));
    const want = verdict.startsWith('skip when') ? (answer.skip ? 'skip' : 'pass') : verdict;
    assert.equal(judged(setup, id, answer).state, want, `${id} ${JSON.stringify(answer)}`);
    seen.add(when);
  }
  assert.equal(seen.size, rules.length);
});

test('SPEC.md has the exit codes of the tool', () => {
  const codes = Object.fromEntries([...read('SPEC.md').matchAll(/^\| `(\d)` \| (.+) \|$/gm)].map((m) => [m[2].split(/[.:]| only/)[0], Number(m[1])]));
  const run = (...args) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8' }).status;
  const bad = project(before, remote);
  assert.deepEqual(codes, { 'The audit ran': run(bad), 'With `check`': run('check', bad), 'The command itself was wrong': run('--nope') });
  assert.equal(run('check', '--only-broken', project(notes, remote)), 0);
});

test('every diagram is what docs/diagrams/build.mjs draws', () => {
  const all = drawings();
  assert.deepEqual(fs.readdirSync(path.join(ROOT, 'docs/diagrams')).filter((f) => f.endsWith('.svg')).sort(), all.map((d) => path.basename(d.file)).sort());
  for (const d of all) assert.equal(read(d.file), d.svg, `${d.file} is old. Run: node docs/diagrams/build.mjs`);
});

test('the promises in docs/how-it-works.md name tests that exist', () => {
  const page = read('docs/how-it-works.md');
  const tests = fs.readdirSync(path.join(ROOT, 'test')).map((f) => read(`test/${f}`)).join('\n');
  const named = [...page.split('## Why it is safe to run')[1].matchAll(/\| `([^`]+)` \|$/gm)].map((m) => m[1]);
  assert.ok(named.length >= 7);
  for (const t of named) assert.ok(tests.includes(`test('${t}'`), t);
  const lines = fs.readdirSync(path.join(ROOT, 'src')).reduce((n, f) => n + read(`src/${f}`).split('\n').length, 0);
  assert.ok(lines < 2700, `src/ has ${lines} lines, and the page says under 2,700`);
});

test('every picture is there, and links to a heading lead to one', () => {
  const pages = ['README.md', 'SPEC.md', 'STANDARD.md', 'CONTRIBUTING.md', ...fs.readdirSync(path.join(ROOT, 'docs')).filter((f) => f.endsWith('.md')).map((f) => `docs/${f}`)];
  const anchors = (f) => [...read(f).replace(/^```[\s\S]*?^```/gm, '').matchAll(/^#+ (.+)$/gm)].map((m) => m[1].toLowerCase().replace(/[^\w\- ]/g, '').trim().replace(/ /g, '-'));
  for (const f of pages) for (const m of read(f).matchAll(/ (?:src|srcset|href)="(?!https?:)([^"#]+)/g)) assert.ok(fs.existsSync(path.join(ROOT, path.dirname(f), m[1])), `${f}: ${m[1]}`);
  for (const f of pages) for (const m of read(f).matchAll(/(?:\]\(|href=")(?!https?:)([^)"#\s]*)#([^)"\s]+)[)"]/g)) {
    const to = m[1] ? path.posix.join(path.posix.dirname(f), m[1]) : f;
    assert.ok(anchors(to).includes(m[2]), `${f}: ${m[0]}`);
  }
});
