import './tmp.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const CLI = path.join(ROOT, 'src/cli.mjs');

const made = [];
process.on('exit', () => made.forEach((dir) => fs.rmSync(dir, { recursive: true, force: true })));

export function project(files, { git = true, remote = false } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'openfactory-'));
  made.push(dir);
  for (const [f, body] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.writeFileSync(path.join(dir, f), typeof body === 'string' ? body : JSON.stringify(body));
  }
  if (git) { spawnSync('git', ['-C', dir, 'init', '-q']); spawnSync('git', ['-C', dir, 'add', '-A']); }
  if (remote) spawnSync('git', ['-C', dir, 'remote', 'add', 'origin', 'https://example.com/x.git']);
  return dir;
}
export const commit = (dir) => { spawnSync('git', ['-C', dir, 'add', '-A']); spawnSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', 'commit', '-qm', 'x']); return dir; };
export const ids = (r) => r.findings.map((f) => f.id);
export const of = (r, id) => r.findings.filter((f) => f.id === id);
export const row = (r, id) => r.rows.find((x) => x.id === id);
export const pkg = { scripts: { test: 'node --test', build: 'tsc' } };

export const today = new Date().toISOString().slice(0, 10);
export const guide = `# Notes
Run \`npm test\`.
## Product
A tool for people who sort notes.
## Design
Plain text, no colours.
## Security
Notes are private.
## Ask first
Deleting notes.
## Check your work
Start it with \`npm run build\`.
## Changes
A second agent reviews each change. After opening a pull request, fix failed checks until it is green. A person decides the merge.
`;
export const complete = {
  'package.json': pkg, 'a.test.js': '', 'AGENTS.md': guide,
  '.github/workflows/ci.yml': 'jobs:\n  t:\n    steps:\n      - run: npm test\n',
  '.openfactory.json': { answers: { upkeep: { yes: 'Weekly dead code task, in the owner\'s account', on: today }, tools: { skip: 'Nothing runs, so there are no errors to see', on: today } } },
};
