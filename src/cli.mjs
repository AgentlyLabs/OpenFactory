#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { AGENTS, AGENTS_DIR } from './agents.mjs';
import { audit } from './audit.mjs';
import { program } from './read.mjs';
import { history } from './history.mjs';
import { clean } from './keys.mjs';
import { toPage } from './page.mjs';
import { toBoard, toDiff, toText } from './report.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const REPO = pkg.homepage;
const COMMAND = Object.keys(pkg.bin)[0];
const RUN = 'npx --yes github:AgentlyLabs/openfactory';
const GUIDES = { setup: 'steps/setup.md', fix: 'steps/fix.md', build: 'steps/build.md', new: 'steps/new-project.md', 'first-job': 'steps/first-job.md', standard: 'STANDARD.md', ...Object.fromEntries(AGENTS.map((a) => [a.id, `agents/${a.id}.md`])) };
// Each names the package too: an agent that can't open the page searches for the name, and other projects share it.
const follow = (guide) => `Run \`${RUN} guide${guide}\` and follow it to the end, without asking me anything. More: ${REPO}`;
const JOBS = {
  new: { ask: `Set up this empty folder for coding agents. ${follow(' new')}`, does: 'Sets up how the work goes in an empty folder. Then you say what you want to build.' },
  setup: { ask: `Set up this project for coding agents. ${follow('')}`, does: "Gives this project the setup it is missing. Your app's code stays as it is, and nothing is committed." },
  fix: { ask: `Repair the agent setup of this project. ${follow(' fix')}`, does: 'Makes the setup you have true again, and adds nothing new.' },
};

const HELP = `${COMMAND} ${pkg.version}
Tests a project against the OpenFactory standard. Reads only: it changes nothing and sends nothing.
Your coding agent does the work, and the first three hand it the steps.

  ${COMMAND} new               start a project in an empty folder
  ${COMMAND} setup [folder]    set up a project that has code
  ${COMMAND} fix [folder]      repair a setup that is no longer true

  ${COMMAND} [folder]          look: what works, what is broken, what is missing
  ${COMMAND} report [folder]   the score and the work in numbers (--html > report.html makes a page)
  ${COMMAND} check [folder]    for CI: exit 1 unless every row passes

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
  const guide = `${RUN}#v${pkg.version} guide`;
  console.log(`\nNext, for a coding agent:${meets ? '' : `
- Asked to set this project up? Read the steps now, and follow them without a question: ${guide}${start === 'empty' ? ' new' : ''}
- In the middle of it? Fix the rows above that this project can meet, and run this again. Where there is no program yet, the
  rows that need one wait for the first job.`}
- Finishing a setup? This audit can't see whether the project's check uses the program. Copy the project to a new temporary
  folder. For each rule that must never be wrong, break its line of the program there, not a test, run the check and see that rule's test fail.
  Never break anything in the project itself.
  Then end with these lines, "not checked" where that is the truth: Before and after · Added or changed ·
  The check passes · It uses the program by · The check fails when a rule is broken · Bugs I found and left alone · Waiting on you · Not checked · A first job, if you want one.`);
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

const COLOURS = { green: 32, red: 31, yellow: 33, violet: 35, dim: 90 };
const paint = (s, colour) => (process.stdout.isTTY && !process.env.NO_COLOR ? `\x1b[${COLOURS[colour]}m${s}\x1b[0m` : s);

async function main(argv) {
  if (argv.includes('--help')) return console.log(HELP);
  if (argv.includes('--version')) return console.log(pkg.version);
  const ci = argv.indexOf('--compare');
  const from = ci >= 0 ? argv[ci + 1] : null;
  const unknown = argv.find((a) => a.startsWith('-') && !['--json', '--compare', '--only-broken', '--html'].includes(a));
  if (unknown) return fail(`Unknown option ${unknown}`);
  if (ci >= 0 && !from) return fail('--compare needs a file');
  const words = argv.filter((a, i) => !a.startsWith('-') && (ci < 0 || i !== ci + 1));
  const command = ['audit', 'check', 'guide', 'report', ...Object.keys(JOBS)].includes(words[0]) ? words.shift() : 'audit';

  if (command === 'guide') {
    const file = GUIDES[words[0] ?? 'setup'];
    return file ? console.log(fs.readFileSync(path.join(ROOT, file), 'utf8')) : fail(`No guide called ${words[0]}`);
  }
  const dir = words[0] ?? '.';
  if (words.length > 1) return fail(`One folder at a time: ${words.join(' ')}`);
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return fail(`Not a folder: ${dir}`);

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
    const job = r.facts.start === 'empty' ? 'new' : command === 'new' ? jobFor(r) : command;
    if (job !== command) console.log(job === 'new' ? 'This folder is empty, so this starts a new project.' : `This folder isn't empty, so this is "${COMMAND} ${job}".`);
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
