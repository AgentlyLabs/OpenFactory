import './tmp.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { releaseNotes } from '../scripts/release-notes.mjs';
import { ROOT, project } from './helpers.mjs';

const at = (version, changelog) => project({ 'package.json': { version, homepage: 'https://example.com/x' }, 'CHANGELOG.md': changelog }, { git: false });
const log = '# Changelog\n\n## 1.2.10\n\n- Ten.\n\n## 1.2.1\n\n- **One.** Text\n  goes on.\n\n### More\n\n- Two.\n\n## 1.2.0\n\nFirst.\n';

test('the release page gets the part of its version, and nothing of another', () => {
  assert.equal(releaseNotes(at('1.2.1', log)), '- **One.** Text\n  goes on.\n\n### More\n\n- Two.');
  assert.equal(releaseNotes(at('1.2.10', log)), '- Ten.');
  assert.equal(releaseNotes(at('1.2.0', log)), 'First.');
  assert.equal(releaseNotes(at('1.2.10', log.replaceAll('\n', '\r\n'))), '- Ten.');
});

test('a link to a file of the repo works from the release page, and other links stay', () => {
  const text = '[a](docs/run.md#x) [b](https://example.org/y) [c](#z)';
  assert.equal(releaseNotes(at('1.0.0', `## 1.0.0\n${text}\n`)), '[a](https://example.com/x/blob/v1.0.0/docs/run.md#x) [b](https://example.org/y) [c](#z)');
});

test('a missing or empty part ends with an error and prints no text', () => {
  assert.throws(() => releaseNotes(at('1.2.2', log)), /no part "## 1\.2\.2"/);
  assert.throws(() => releaseNotes(at('1x2.0', log)), /no part/);
  assert.throws(() => releaseNotes(at('1.3.0', log.replace('## 1.2.10', '## 1.3.0\n\n## 1.2.10'))), /says nothing under "## 1\.3\.0"/);
  const dir = at('1.2.2', log);
  fs.mkdirSync(path.join(dir, 'scripts'));
  fs.copyFileSync(path.join(ROOT, 'scripts/release-notes.mjs'), path.join(dir, 'scripts/release-notes.mjs'));
  const r = spawnSync(process.execPath, [path.join(dir, 'scripts/release-notes.mjs')], { encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.equal(r.stdout, '');
  assert.match(r.stderr, /^CHANGELOG\.md has no part "## 1\.2\.2"/);
});

test('the version of this repo has its text', () => {
  assert.ok(releaseNotes(ROOT));
});

test('the text is made before anything is published, and only the job that runs none of our code can write', () => {
  const yml = fs.readFileSync(path.join(ROOT, '.github/workflows/release.yml'), 'utf8').replace(/\r\n/g, '\n');
  const [top, body] = yml.replace(/^ *#.*\n/gm, '').split(/^jobs:\n/m);
  const jobs = Object.fromEntries(body.split(/^ {2}(?=\S)/m).filter(Boolean).map((s) => [/^[^:]+/.exec(s)[0], s]));
  assert.deepEqual(Object.keys(jobs), ['test', 'npm', 'github']);
  assert.match(top, /^permissions: \{\}$/m);
  const may = (job) => /^ {4}permissions:\n((?: {6}.*\n)+)/m.exec(jobs[job])[1].trim().split(/\n\s*/);
  assert.deepEqual(may('test'), ['contents: read']);
  assert.deepEqual(may('npm'), ['contents: read', 'id-token: write']);
  assert.deepEqual(may('github'), ['contents: write']);
  assert.match(jobs.test, /node scripts\/release-notes\.mjs/);
  assert.match(jobs.npm, /^ {4}needs: test$/m);
  assert.match(jobs.github, /^ {4}needs: \[test, npm\]$/m);
  assert.doesNotMatch(jobs.github, /uses:|\bnode\b|\bnpm (?:run|test)|run: .*\$\{\{/);
});
