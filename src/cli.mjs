#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { AGENTS, AGENTS_DIR } from './agents.mjs';
import { ANSWERS_FILE, audit } from './audit.mjs';
import { keep, plan, put, tooWide } from './base.mjs';
import { git, program, readInside } from './read.mjs';
import { history } from './history.mjs';
import { clean } from './keys.mjs';
import { toPage } from './page.mjs';
import { toBoard, toDiff, toText } from './report.mjs';
import { limitProblem, toWatch, watch } from './watch.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const REPO = pkg.homepage;
const COMMAND = Object.keys(pkg.bin)[0];
const RUN = 'npx --yes github:AgentlyLabs/openfactory';
const GUIDES = { setup: 'steps/setup.md', fix: 'steps/fix.md', build: 'steps/build.md', new: 'steps/new-project.md', 'first-job': 'steps/first-job.md', standard: 'STANDARD.md', ...Object.fromEntries(AGENTS.map((a) => [a.id, `agents/${a.id}.md`])) };
// Each names the package too: an agent that can't open the page searches for the name, and other projects share it.
const follow = (job) => `Run \`${RUN} ${job}\` and follow it to the end, without asking me anything. More: ${REPO}`;
const JOBS = {
  new: { ask: `Set up this empty folder for coding agents. ${follow('new')}`, does: 'Sets up how the work goes in an empty folder. Then you say what you want to build.' },
  setup: { ask: `Set up this project for coding agents. ${follow('setup')}`, does: "Gives this project the setup it is missing. Your app's code stays as it is, and nothing is committed." },
  fix: { ask: `Repair the agent setup of this project. ${follow('fix')}`, does: 'Makes the setup you have true again, and adds nothing new.' },
};

const HELP = `${COMMAND} ${pkg.version}
Sets up a project for coding agents, and tests it against the OpenFactory standard. Sends nothing.
"new" and "setup" add the building blocks that are missing, as new files. All the others only read.

  ${COMMAND} new               start a project in an empty folder
  ${COMMAND} setup [folder]    set up a project that has code (--plan shows the files and writes none)
  ${COMMAND} fix [folder]      repair a setup that is no longer true

  ${COMMAND} [folder]          look: what works, what is broken, what is missing
  ${COMMAND} report [folder]   the score and the work in numbers (--html > report.html makes a page)
  ${COMMAND} check [folder]    for CI: exit 1 unless every row passes
  ${COMMAND} watch [folder]    your own numbers against your own limits: exit 1 when one needs a look (--facts <file>)

  ${COMMAND} guide [name]      print the steps for an agent to follow
                              names: ${Object.keys(GUIDES).join(', ')}

  --json              everything, as JSON
  --compare <file>    compare with an earlier --json output
  --only-broken       with check: fail only on what is broken (✗), not on gaps
  --version, --help

A folder that is called like a command: ./setup`;

const fail = (message) => { console.error(`${message}\n\n${HELP}`); process.exitCode = 2; };

const jobFor = (r) => (r.facts.start === 'empty' ? 'new' : r.facts.start === 'setup' && r.findings.some((f) => f.level === 'problem') ? 'fix' : 'setup');
const atTerminal = () => process.stdin.isTTY && process.stdout.isTTY;

function forAgent({ facts: { start }, meets }) {
  console.log(`\nNext, for a coding agent:${meets ? '' : `
- Asked to set this project up? Run this now, and follow it without a question: ${RUN}#v${pkg.version} ${start === 'empty' ? 'new' : 'setup'}
- In the middle of it? Fix the rows above that this project can meet, and run this again. Where there is no program yet, the
  rows that need one wait for the first job.`}
- Finishing a setup? This audit can't see whether the project's check uses the program. Copy the project to a new temporary
  folder. For each rule that must never be wrong, break its line of the program there, not a test, run the check and see that rule's test fail.
  Never break anything in the project itself.
  Then end with these lines, "not checked" where that is the truth: Before and after · Added or changed ·
  The check passes · It uses the program by · The check fails when a rule is broken · Bugs I found and left alone · Waiting on you · Not checked · A first job, if you want one.`);
}

// Puts the building blocks in place and says so, before any agent has done a thing.
function build(r, dir, job, dry) {
  const files = plan(dir, r.facts, `${RUN}#v${pkg.version}`);
  const list = (some) => some.map((f) => `  ${f.file.padEnd(28)} ${f.why}`).join('\n');
  if (dry) return console.log(files.length ? `Would add these new files, and change none:\n\n${files.map((f) => `=== ${f.file}\n${f.text}`).join('\n')}` : 'No file would be added: what is missing here belongs in files you have.');
  const before = keep({ ...r, tool: pkg.version });
  const { done, refused } = put(dir, files);
  if (job === 'new' && git(dir, ['rev-parse']).status !== 0 && !fs.readdirSync(dir).includes('.git') && git(dir, ['init', '-q']).status !== 0) console.log('Git could not start here. Run this: git init');
  const now = audit(dir);
  console.log(done.length ? `The building blocks are in place. New files, nothing changed or committed:\n${list(done)}` : files.length ? 'No file could be added.' : 'This project has a setup already. Nothing was added or changed: the steps below say what to repair.');
  if (refused.length) console.log(`Refused here, so write these yourself:\n\n${refused.map((f) => `=== ${f.file} (${f.error})\n${f.text}`).join('\n')}`);
  console.log(`This is the base: rules an agent can follow. What stands in angle brackets is open, and no check of this project was run yet.\nRows that pass: ${r.met} of ${r.rows.length} before, ${now.met} now.${before ? ` The result before is in ${before}` : ''}\n`);
  return undefined;
}

// For a person at a terminal: what this job does, the words to paste, and their own agent one key away.
async function handOver(job, dir) {
  const { ask, does } = JOBS[job];
  console.log(`\n${does}\nPaste this into your coding agent, inside this project:\n\n  ${ask}\n`);
  const found = AGENTS.filter((a) => a.tested).map((a) => ({ ...a, file: program(a.command, dir) })).filter((a) => a.file);
  if (!found.length) return;
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question(`Or open it here: ${found.map((a, i) => `${i + 1} ${a.name}`).join(', ')}. Number, or Enter to stop: `);
  rl.close();
  const agent = found[Number(answer) - 1];
  if (agent) process.exitCode = spawnSync(agent.file, [ask], { stdio: 'inherit', cwd: dir }).status ?? 1;
}

// Reads two files, compares and says so. Both are the team's: the limits in the project, the numbers wherever its job wrote them.
function watched(dir, file, asJson) {
  const read = (what, get) => { try { return JSON.parse(get()); } catch { fail(`Can't read ${what} as JSON`); return null; } };
  if (!file) return fail('watch needs --facts <file>: the numbers your own job wrote');
  const own = read(ANSWERS_FILE, () => readInside(dir, ANSWERS_FILE));
  const facts = own && read(file, () => fs.readFileSync(file, 'utf8'));
  if (!facts) return undefined;
  const limits = Object.entries(own.watch ?? {});
  if (!limits.length) return fail(`${ANSWERS_FILE} has no "watch" with your limits yet`);
  const wrong = limits.map(([id, l]) => [id, limitProblem(l)]).find(([, why]) => why);
  if (wrong) return fail(`${ANSWERS_FILE}: "${wrong[0]}" ${wrong[1]}`);
  if (!Array.isArray(facts.facts)) return fail(`${file} needs a "facts" list`);
  const rows = clean(watch(own.watch, facts.facts));
  if (rows.some((r) => r.state !== 'ok')) process.exitCode = 1;
  return console.log(asJson ? JSON.stringify({ version: 1, tool: pkg.version, rows }, null, 2) : toWatch(rows, { name: clean(path.basename(path.resolve(dir))), paint }));
}

const COLOURS = { green: 32, red: 31, yellow: 33, violet: 35, dim: 90 };
const paint = (s, colour) => (process.stdout.isTTY && !process.env.NO_COLOR ? `\x1b[${COLOURS[colour]}m${s}\x1b[0m` : s);

async function main(argv) {
  if (argv.includes('--help')) return console.log(HELP);
  if (argv.includes('--version')) return console.log(pkg.version);
  const ci = argv.indexOf('--compare');
  const from = ci >= 0 ? argv[ci + 1] : null;
  const unknown = argv.find((a) => a.startsWith('-') && !['--json', '--compare', '--only-broken', '--html', '--plan', '--facts'].includes(a));
  if (unknown) return fail(`Unknown option ${unknown}`);
  if (ci >= 0 && !from) return fail('--compare needs a file');
  const fi = argv.indexOf('--facts');
  const words = argv.filter((a, i) => !a.startsWith('-') && (ci < 0 || i !== ci + 1) && (fi < 0 || i !== fi + 1));
  const command = ['audit', 'check', 'guide', 'report', 'watch', ...Object.keys(JOBS)].includes(words[0]) ? words.shift() : 'audit';

  if (command === 'guide') {
    const file = GUIDES[words[0] ?? 'setup'];
    return file ? console.log(fs.readFileSync(path.join(ROOT, file), 'utf8')) : fail(`No guide called ${words[0]}`);
  }
  const dir = words[0] ?? '.';
  if (words.length > 1) return fail(`One folder at a time: ${words.join(' ')}`);
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return fail(`Not a folder: ${dir}`);

  if (command === 'watch') return watched(dir, fi < 0 ? null : argv[fi + 1], argv.includes('--json'));
  if (fi >= 0) return fail('--facts goes with watch');
  let earlier;
  if (from) {
    try { earlier = JSON.parse(fs.readFileSync(from, 'utf8')); } catch { /* said below */ }
    if (!Array.isArray(earlier?.rows) || !Array.isArray(earlier?.findings)) return fail(`Not an earlier --json output: ${from}`);
  }
  if (argv.includes('--html') && command !== 'report') return fail('--html goes with report');
  const r = audit(dir);
  const broken = r.findings.some((f) => f.level === 'problem');
  if (command === 'check' && (argv.includes('--only-broken') ? broken : !r.meets)) process.exitCode = 1;
  if (from) return console.log(toDiff(earlier, r));
  if (command === 'report') {
    const name = clean(path.basename(path.resolve(dir)));
    const h = clean(history(dir, [...new Set(r.rows.find((x) => x.id === 'instructions').evidence.map((e) => e.file).filter(Boolean))]));
    if (argv.includes('--html')) return console.log(toPage(r, h, { name, version: pkg.version }));
    if (argv.includes('--json')) return console.log(JSON.stringify({ ...r, history: h, tool: pkg.version }, null, 2));
    console.log(toBoard(r, h, { name, paint }));
    return console.log(`\nAs a page: ${RUN} report --html > report.html`);
  }
  if (argv.includes('--json')) return console.log(JSON.stringify({ ...r, tool: pkg.version }, null, 2));
  if (JOBS[command]) {
    // An empty folder has nothing to set up or repair yet, and `new` is only for an empty one.
    if (command !== 'fix' && git(dir, ['check-ignore', '-q', '.']).status === 0) return fail('The Git repo around this folder ignores it, so its files can\'t be read as a project. Run "git init" in it first.');
    if (command === 'fix' && r.facts.start !== 'setup') return console.log(`There is no setup to repair here. To make one: ${RUN} ${r.facts.start === 'empty' ? 'new' : 'setup'}`);
    const begun = /^## First job$/m.test(readInside(dir, 'AGENTS.md')); // set up, and still without a program
    const job = r.facts.start === 'empty' || begun ? 'new' : command === 'new' ? jobFor(r) : command;
    if (job !== command) console.log(job === 'new' ? 'There is no program here yet, so this starts a new project.' : `This folder isn't empty, so this is "${COMMAND} ${job}".`);
    if (command !== 'fix') {
      if (tooWide(dir)) return fail('This is your home folder or the whole disk. Go to the folder of one project first.');
      build(r, dir, job, argv.includes('--plan'));
      if (argv.includes('--plan')) return undefined;
    }
    if (atTerminal()) return handOver(job, dir);
    return console.log(fs.readFileSync(path.join(ROOT, GUIDES[job]), 'utf8'));
  }
  console.log(toText(r));
  if (command !== 'audit') return undefined;
  if (!atTerminal()) {
    forAgent(r);
    if (!r.meets) console.log(`Next, for a person: paste this into your coding agent, inside this project:\n  ${JOBS.setup.ask}`);
  } else if (!r.meets) await handOver(jobFor(r), dir);
  return undefined;
}

await main(process.argv.slice(2));
