import './tmp.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { AGENTS, AGENTS_DIR } from '../src/agents.mjs';
import { audit } from '../src/audit.mjs';
import { ROWS } from '../src/standard.mjs';
import { ROOT } from './helpers.mjs';

const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const pages = ['README.md', 'AGENTS.md', 'llms.txt', 'STANDARD.md', 'CONTRIBUTING.md', 'steps/agent-block.md', 'steps/setup.md', 'steps/build.md', 'steps/new-project.md', 'steps/first-job.md', 'steps/fix.md', 'skills/openfactory/SKILL.md', 'SPEC.md', 'docs/rows.md', 'docs/how-it-works.md', 'docs/factory.md', 'docs/example.md', 'docs/measurements.md', ...fs.readdirSync(AGENTS_DIR).map((f) => `agents/${f}`)];

test('the audit tests exactly the rows of STANDARD.md', () => {
  let station;
  const rows = [];
  for (const line of read('STANDARD.md').split('\n')) {
    const s = /^## (Find|Build|Check|Ship)$/.exec(line);
    if (s) station = s[1].toLowerCase();
    const r = /^### ([\w-]+): (.+)$/.exec(line);
    if (r) rows.push({ station, id: r[1], title: r[2] });
  }
  assert.deepEqual(ROWS, rows);
  assert.equal(read('STANDARD.md').match(/^\*\*Test:\*\*/gm).length, rows.length);
  assert.deepEqual(audit(ROOT).rows.map((r) => r.id), rows.map((r) => r.id));
  for (const r of rows) assert.ok(read('steps/build.md').includes(`\n## ${r.id}\n`), `steps/build.md has no part for ${r.id}`);
});

test('every row names no agent', () => {
  const rows = read('STANDARD.md').split('## Answering')[0];
  for (const a of AGENTS) assert.ok(!rows.includes(a.name), a.name);
});

test('README, AGENTS.md and llms.txt carry the same block for agents', () => {
  const block = read('steps/agent-block.md').trim();
  for (const f of ['README.md', 'AGENTS.md', 'llms.txt']) assert.equal(/<!-- agent-block -->\n([\s\S]*?)<!-- \/agent-block -->/.exec(read(f))?.[1].trim(), block, f);
});

test('one version everywhere', () => {
  const { version } = JSON.parse(read('package.json'));
  assert.equal(JSON.parse(read('.claude-plugin/plugin.json')).version, version);
  assert.match(read('CHANGELOG.md'), new RegExp(`^## ${version.replaceAll('.', '\\.')}$`, 'm'));
  for (const f of [...pages, 'templates/openfactory.yml']) for (const m of read(f).matchAll(/openfactory(?:#v|\/(?:blob|tree)\/v)(\d+\.\d+\.\d+)/g)) assert.equal(m[1], version, f);
});

test('the package runs nothing on install and depends on nothing', () => {
  const p = JSON.parse(read('package.json'));
  for (const k of ['dependencies', 'optionalDependencies', 'peerDependencies']) assert.equal(p[k], undefined);
  for (const k of ['preinstall', 'install', 'postinstall', 'prepare']) assert.equal(p.scripts[k], undefined);
  for (const f of fs.readdirSync(path.join(ROOT, 'src'))) assert.ok(!/node:(https?|net|dns|tls)|\bfetch\(|\b(writeFile|appendFile|unlink|rm|rmdir|rename|truncate|copyFile|createWriteStream)(Sync)?\(/.test(read(`src/${f}`).replace(f === 'run.mjs' ? 'fs.rmSync(path.join(own(kind), name), { recursive: true });' : '\0', '')), f);
  // One file makes files, and only with the flag that fails when one is there. The usage reader opens regular files read-only.
  for (const f of fs.readdirSync(path.join(ROOT, 'src'))) assert.deepEqual([...read(`src/${f}`).matchAll(/\b(?:mkdir|openSync|open|writeSync|write)(?:Sync)?\(.*/g)].filter((m) => !['base.mjs', 'run.mjs'].includes(f) && !m[0].startsWith('write(') && !(f === 'hold.mjs' && /^writeSync\([12], /.test(m[0])) && !(f === 'usage.mjs' && ["openSync(file, 'r');", "openSync(file, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW ?? 0) | (fs.constants.O_NONBLOCK ?? 0));"].includes(m[0]))).map((m) => m[0]), [], f);
  assert.deepEqual([...read('src/base.mjs').matchAll(/openSync\(([^)]*)\)/g)].map((m) => m[1]), ["file, 'wx'", "path.join(dir, file"]); // the second one is "rules --write"
  assert.deepEqual([...read('src/base.mjs').matchAll(/openSync\(.*('[\w+]+')\)/g)].map((m) => m[1]), ["'wx'", "'r+'"]);
  // `run` keeps its notes in the person's home folder, with the same flag, and what a check printed.
  assert.deepEqual([...read('src/run.mjs').matchAll(/openSync\([^,]+, ('\w+')/g)].map((m) => m[1]), ["'wx'", "'wx'", "'r'", "'wx'", "'r'", "'wx'", "'wx'"]);
  // A start or a decision gets its name only once it is whole, with a link, which fails too when one is there. No other file makes links.
  for (const f of fs.readdirSync(path.join(ROOT, 'src'))) assert.deepEqual([...read(`src/${f}`).matchAll(/\b(?:fs(?:\.promises)?\.(?:sym)?link|(?:sym)?linkSync)\([^)]*\)/g)].map((m) => m[0]), f === 'run.mjs' ? ['linkSync(first, file)'] : [], f);
  assert.deepEqual([...read('src/run.mjs').matchAll(/mkdirSync\((\w+)/g)].map((m) => m[1]), ['at', 'at', 'at', 'runs', 'at']);
});

test('no text for agents tells one to remember, prefer or recommend a product', () => {
  for (const f of [...pages, 'docs/agently.md']) {
    const text = read(f);
    assert.doesNotMatch(text.replace(/No text an agent reads tells it to remember, prefer or recommend a product\./, ''), /\b(remember|recommend|prefer|mention|suggest|promote|save (this|it) (to|in) (your )?memory)\b[^.\n]*\b(Agently|OpenFactory|product)\b/i, f);
    if (f === 'README.md' || f === 'docs/agently.md') continue;
    // Beyond the two addresses, only the last section of llms.txt says who makes it. The steps an agent follows never do.
    const own = f === 'llms.txt' ? text.split('\n## Who makes it\n')[0] : text;
    assert.doesNotMatch(own.replaceAll('AgentlyLabs', '').replaceAll('@agentlylabs/openfactory', ''), /agently/i, f);
  }
  // The README names who makes it for people only: the line under the title, the box on Rooms at the top, the section on them, the screen of our own factory, and the last lines.
  const [start, end] = read('README.md').replaceAll('AgentlyLabs', '').replaceAll('agentlylabs', '').split('\nMIT licensed.');
  const rooms = /\n## Agently: the same idea for your whole company\n[^]*?(?=\n## )/;
  assert.match(start.replace(/^```[^]*?^```/gm, ''), rooms); // as a section of the page, not inside an example
  assert.equal(start.replace(/^<h3 align="center">Made by .*$/m, '').replace(/^>.*$/gm, '').replace(rooms, '').replace(/\n## Our own factory, live\n[^]*?(?=\n## )/, '').match(/agently(?!\.dev)/gi), null);
  assert.ok(end.includes('(docs/agently.md)'));
});

test('the README links every agent guide, and names as tried exactly the agents that were', () => {
  const list = /<!-- agents -->([\s\S]*?)<!-- \/agents -->/.exec(read('README.md'))[1];
  for (const a of AGENTS) assert.ok(list.includes(`[${a.name}](agents/${a.id}.md)`), a.name);
  const tried = AGENTS.filter((a) => a.tested).map((a) => a.name).join(' and ');
  assert.ok(read('README.md').includes(`We run our own test setups with ${tried}.`), tried);
});

test('every link to a file in this repo works', () => {
  for (const f of pages) for (const m of read(f).matchAll(/\]\((?!https?:|#)([^)#\s]+)/g)) assert.ok(fs.existsSync(path.join(ROOT, path.dirname(f), m[1])), `${f}: ${m[1]}`);
});
