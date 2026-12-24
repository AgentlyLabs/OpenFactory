// The building blocks a setup starts with. `setup` and `new` put them in place, so they are there whatever the agent does next.
// The only part that writes in a project. It makes files that are not there yet: it never changes, replaces or deletes one.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { clean } from './keys.mjs';
import { git, place } from './read.mjs';

const TEMPLATES = fileURLToPath(new URL('../templates/base/', import.meta.url));
const template = (name, values) => fs.readFileSync(TEMPLATES + name, 'utf8').replace(/\r\n/g, '\n').replace(/\{\{(\w+)\}\}/g, (_, k) => values[k]);

const IGNORE = ['.env', '.env.*', '!.env.example', 'node_modules/', '.venv/', '__pycache__/', 'coverage/', '*.log', '.DS_Store'];

// The steps that install and test a fresh copy, or null where that takes more than the files at the top can tell.
function steps(has, { tests: { command } }) {
  const use = (name, key, value) => `      - uses: actions/setup-${name}@v6\n        with:\n          ${key}: ${value}\n`;
  const run = (...lines) => lines.map((l) => `      - run: ${l}\n`).join('');
  if (command === 'npm test') return use('node', 'node-version', 22) + run(has('package-lock.json') ? 'npm ci' : 'npm install', command);
  if (command === 'pnpm test') return use('node', 'node-version', 22) + run('corepack enable', 'pnpm install --frozen-lockfile', command);
  if (command === 'go test ./...' && has('go.mod')) return use('go', 'go-version-file', 'go.mod') + run(command);
  if (command === 'cargo test' && has('Cargo.toml')) return run(command);
  if (/^(pytest|python3 )/.test(command ?? '') && !['uv.lock', 'poetry.lock', 'pdm.lock', 'Pipfile'].some(has)) {
    const install = [has('requirements.txt') && 'pip install -r requirements.txt', command === 'pytest' && 'pip install pytest'].filter(Boolean);
    return use('python', 'python-version', "'3.x'") + run(...install, command);
  }
  return null;
}

// What is missing and can be made as a new file. A project with a setup keeps its own instructions: its agent repairs those.
export function plan(dir, facts, run) {
  const has = (f) => fs.existsSync(path.join(dir, f));
  const { command } = facts.tests;
  const name = clean(path.basename(fs.realpathSync(dir))).replace(/[^\p{L}\p{N} ._-]/gu, '') || 'This project';
  const values = {
    name, run, work: template('how-we-work.md', {}),
    commands: command ? `- \`${command}\`: runs the tests` : '<The commands you ran, and what each does.>',
    check: command ? `\`${command}\` runs the tests. After every change, also start the real program, use what you changed, and see it work.` : 'After every change, start the real program, use what you changed, and see it work.',
  };
  const empty = facts.start === 'empty';
  const files = facts.start === 'setup' ? [] : [
    { file: 'AGENTS.md', text: template(empty ? 'new.md' : 'code.md', values), why: 'how agents work here, for every agent' },
    { file: 'CLAUDE.md', text: '@AGENTS.md\n', why: 'Claude Code reads the same file' },
    { file: '.gitignore', text: `${[...IGNORE, ...(empty ? ['dist/', 'build/'] : [])].join('\n')}\n`, why: 'keeps secrets and installed packages out of Git' },
  ];
  const top = git(dir, ['rev-parse', '--show-prefix']);
  const elsewhere = /gitlab|bitbucket|dev\.azure/.test(git(dir, ['remote', '-v']).stdout ?? '');
  const ci = !facts.ci.files && !elsewhere && top.status === 0 && !top.stdout.trim() && steps(has, facts);
  if (ci) files.push({ file: '.github/workflows/check.yml', why: 'runs the tests on every change, from a fresh copy',
    text: `name: Check\non: [push, pull_request]\npermissions:\n  contents: read\njobs:\n  check:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v6\n${ci}` });
  return files.filter((f) => !has(f.file) && place(dir, f.file) === 'missing');
}

// 'wx' makes a new file or fails: it can't replace one, and it follows no link at the end of the path.
function make(file, text) {
  const fd = fs.openSync(file, 'wx');
  try { fs.writeSync(fd, text); } finally { fs.closeSync(fd); }
}

export const tooWide = (dir) => { const at = fs.realpathSync(dir); return at === fs.realpathSync(os.homedir()) || at === path.parse(at).root; };

// Writes what it can and says what it could not: a sandbox that refuses one file must not cost the others.
export function put(dir, files) {
  const done = [];
  const refused = [];
  for (const f of files) {
    try {
      const parts = path.dirname(f.file).split('/').filter((p) => p !== '.');
      parts.forEach((_, i) => {
        const folder = parts.slice(0, i + 1).join('/');
        if (place(dir, folder) === 'missing') fs.mkdirSync(path.join(dir, folder));
        if (place(dir, folder) !== 'inside') throw new Error('it leads out of the project');
      });
      make(path.join(dir, f.file), f.text);
      done.push(f);
    } catch (e) { refused.push({ ...f, error: clean(e.code ?? e.message) }); }
  }
  return { done, refused };
}

// The first result, kept outside the project, for the comparison at the end.
export function keep(result) {
  try {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'openfactory-')), 'before.json');
    make(file, JSON.stringify(result));
    return file;
  } catch { return null; }
}
