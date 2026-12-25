// The building blocks a setup starts with. `setup` and `new` put them in place, so they are there whatever the agent does next.
// The only part that writes in a project. It makes files that are not there yet: it never changes, replaces or deletes one.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { clean } from './keys.mjs';
import { git, place, readInside } from './read.mjs';

const TEMPLATES = fileURLToPath(new URL('../templates/base/', import.meta.url));
const template = (name, values) => fs.readFileSync(TEMPLATES + name, 'utf8').replace(/\r\n/g, '\n').replace(/\{\{(\w+)\}\}/g, (_, k) => values[k]);

const WORKFLOWS = { feature: 'from a wish to a merged feature', bug: 'from a report to a fix that holds', review: 'a second agent reads each change', upkeep: 'a small repair every week' };
const ROLES = { lead: 'leads the work and edits no code', builder: 'builds one task at a time', reviewer: 'reads each change and edits nothing' };
const IGNORE = ['.env', '.env.*', '!.env.example', 'node_modules/', '.venv/', '__pycache__/', 'coverage/', '*.log', '.DS_Store'];

// Something is there under this name, a link that leads nowhere included.
const there = (dir, f) => { try { fs.lstatSync(path.join(dir, f)); return true; } catch { return false; } };

// The steps that install and test a fresh copy, or null where that takes more than the files at the top can tell.
function steps(has, command, pyproject) {
  const use = (name, key, value) => `      - uses: actions/setup-${name}@v6\n        with:\n          ${key}: ${value}\n`;
  const run = (...lines) => lines.map((l) => `      - run: ${l}\n`).join('');
  if (command === 'npm test') return use('node', 'node-version', 22) + run(has('package-lock.json') ? 'npm ci' : 'npm install', command);
  if (command === 'pnpm test') return use('node', 'node-version', 22) + run('corepack enable', 'pnpm install --frozen-lockfile', command);
  if (command === 'go test ./...' && has('go.mod')) return use('go', 'go-version-file', 'go.mod') + run(command);
  if (command === 'cargo test' && has('Cargo.toml')) return run(command);
  if (/^(pytest|python3 )/.test(command ?? '') && !['uv.lock', 'poetry.lock', 'pdm.lock', 'Pipfile', 'setup.py', 'setup.cfg'].some(has) && !/dependencies/.test(pyproject)) {
    const install = [has('requirements.txt') && 'pip install -r requirements.txt', command === 'pytest' && 'pip install pytest'].filter(Boolean);
    return use('python', 'python-version', "'3.x'") + run(...install, command);
  }
  return null;
}

// What is missing and can be made as a new file. Instructions that are there stay the only ones, those of the repo around this folder
// too: its agent repairs them.
export function plan(dir, facts, run) {
  const has = (f) => there(dir, f);
  const stub = /no test specified/.test(readInside(dir, 'package.json'));
  const command = stub ? null : facts.tests.command;
  const top = git(dir, ['rev-parse', '--show-prefix']);
  const above = (top.stdout ?? '').trim().split('/').filter(Boolean).map((_, i) => '../'.repeat(i + 1));
  const guided = facts.instructions.files.length > 0 || above.some((up) => has(`${up}AGENTS.md`) || has(`${up}CLAUDE.md`));
  const name = clean(path.basename(fs.realpathSync.native(dir))).replace(/[^\p{L}\p{N} ._-]/gu, '') || 'This project';
  const values = {
    name, run, work: template('how-we-work.md', {}),
    commands: command ? `- \`${command}\`: runs the tests` : '<The commands you ran, and what each does.>',
    check: command ? `\`${command}\` runs the tests. After every change, also start the real program, use what you changed, and see it work.` : 'After every change, start the real program, use what you changed, and see it work.',
  };
  const empty = facts.start === 'empty';
  // A project with its own guide gets the roles too, unless it has some. They name the workflow pages only where those are.
  const roles = !guided || (facts.instructions.files.length > 0 && !facts.instructions.subagents.length && !has('docs/roles.md'));
  Object.assign(values, guided
    ? { flow: '', reviewFlow: '`AGENTS.md` or `CLAUDE.md`, and `docs/roles.md`', guide: "the project's guide (`AGENTS.md` or `CLAUDE.md`)" }
    : { flow: ', and follow the page in `docs/workflows/` that fits the work', reviewFlow: '`AGENTS.md`, `docs/roles.md` and `docs/workflows/review.md`', guide: '`AGENTS.md`' });
  const files = [
    ...(guided ? [] : [{ file: 'AGENTS.md', text: template(empty ? 'new.md' : 'code.md', values), why: 'how agents work here, for every agent' },
    { file: 'CLAUDE.md', text: '@AGENTS.md\n', why: 'Claude Code reads the same file' },
    ...Object.entries(WORKFLOWS).map(([w, why]) => ({ file: `docs/workflows/${w}.md`, text: template(`workflows/${w}.md`, values), why }))]),
    ...(roles ? [
      { file: 'docs/roles.md', text: template('roles.md', values), why: 'who does what, for every agent' },
      ...Object.entries(ROLES).map(([r, why]) => ({ file: `.claude/agents/${r}.md`, text: template(`roles/${r}.md`, values), why }))] : []),
    { file: '.gitignore', text: `${[...IGNORE, ...(empty ? ['dist/', 'build/'] : [])].join('\n')}\n`, why: 'keeps secrets and installed packages out of Git' },
  ];
  const elsewhere = /gitlab|bitbucket|dev\.azure/.test(git(dir, ['remote', '-v']).stdout ?? '');
  const ci = !facts.ci.files && !elsewhere && top.status === 0 && !top.stdout.trim() && steps(has, command, readInside(dir, 'pyproject.toml'));
  if (ci) files.push({ file: '.github/workflows/check.yml', why: 'runs the tests on every change, from a fresh copy',
    text: `name: Check\non: [push, pull_request]\npermissions:\n  contents: read\njobs:\n  check:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v6\n${ci}` });
  return files.filter((f) => !has(f.file) && f.file.split('/').every((_, i, all) => !i || !has(all.slice(0, i).join('/')) || place(dir, all.slice(0, i).join('/')) === 'inside'));
}

// 'wx' makes a new file or fails: it can't replace one, and it follows no link at the end of the path.
function make(file, text) {
  const fd = fs.openSync(file, 'wx');
  try { fs.writeSync(fd, text); } finally { fs.closeSync(fd); }
}

export const tooWide = (dir) => { const at = fs.realpathSync.native(dir); return at === fs.realpathSync.native(os.homedir()) || at === path.parse(at).root; };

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
