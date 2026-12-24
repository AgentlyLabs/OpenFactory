#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { AGENTS, AGENTS_DIR } from './agents.mjs';
import { audit } from './audit.mjs';
import { program } from './read.mjs';
import { toDiff, toText } from './report.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const REPO = pkg.homepage;
const COMMAND = Object.keys(pkg.bin)[0];
const GUIDES = { setup: 'steps/setup.md', build: 'steps/build.md', new: 'steps/new-project.md', standard: 'STANDARD.md', ...Object.fromEntries(AGENTS.map((a) => [a.id, `agents/${a.id}.md`])) };
// It names the package too: an agent that can't open the page searches for the name, and other projects share it.
const ASK = `Set up this project for coding agents. Run \`npx --yes ${pkg.name} guide\` and follow it. More: ${REPO}`;

const HELP = `${COMMAND} ${pkg.version}
Tests a project against the OpenFactory standard. Reads only: it changes nothing and sends nothing.

  ${COMMAND} [folder]          the audit
  ${COMMAND} check [folder]    the same, and exit 1 unless every row passes (for CI)
  ${COMMAND} guide [name]      print the steps for an agent to follow
                              names: ${Object.keys(GUIDES).join(', ')}

  --json              everything, as JSON
  --compare <file>    compare with an earlier --json output
  --only-broken       with check: fail only on what is broken (✗), not on gaps
  --version, --help`;

const fail = (message) => { console.error(`${message}\n\n${HELP}`); process.exitCode = 2; };

async function offer({ facts: { start }, meets }, dir) {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    const guide = `npx --yes ${pkg.name}@${pkg.version} guide`;
    console.log(`\nNext, for a coding agent:${meets ? '' : `
- Nothing agreed yet? Read the steps now: ${guide}${start === 'empty' ? ' new' : ''}
  Then show the person this result and your proposal in one message, and write nothing before their yes.
- In the middle of a setup they said yes to? It isn't finished while a row they agreed to still fails. Fix the rows above and run
  this again.`}
- Finishing a setup? This audit can't see whether the project's check uses the program. Copy the project to a new temporary
  folder. For each rule that must never be wrong, break its line of the program there, not a test, run the check and see that rule's test fail.
  Never break anything in the project itself.
  Then end with these lines, "not checked" where that is the truth: Before and after ·
  The check passes · It uses the program by · The check fails when a rule is broken · Waiting on you · Not checked · The first job to hand over.`);
    if (!meets) console.log(`Next, for a person: paste this into your coding agent, inside this project:\n  ${ASK}`);
    return;
  }
  if (meets) return;
  console.log(`\nTo fix this, paste this into your coding agent, inside this project:\n\n  ${ASK}\n`);
  const found = AGENTS.filter((a) => a.tested).map((a) => ({ ...a, file: program(a.command, dir) })).filter((a) => a.file);
  if (!found.length) return;
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question(`Or open it here: ${found.map((a, i) => `${i + 1} ${a.name}`).join(', ')}. Number, or Enter to stop: `);
  rl.close();
  const agent = found[Number(answer) - 1];
  if (agent) process.exitCode = spawnSync(agent.file, [ASK], { stdio: 'inherit', cwd: dir }).status ?? 1;
}

async function main(argv) {
  if (argv.includes('--help')) return console.log(HELP);
  if (argv.includes('--version')) return console.log(pkg.version);
  const ci = argv.indexOf('--compare');
  const from = ci >= 0 ? argv[ci + 1] : null;
  const unknown = argv.find((a) => a.startsWith('-') && !['--json', '--compare', '--only-broken'].includes(a));
  if (unknown) return fail(`Unknown option ${unknown}`);
  if (ci >= 0 && !from) return fail('--compare needs a file');
  const words = argv.filter((a, i) => !a.startsWith('-') && (ci < 0 || i !== ci + 1));
  const command = ['check', 'guide'].includes(words[0]) ? words.shift() : 'audit';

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
  const r = audit(dir);
  const broken = r.findings.some((f) => f.level === 'problem');
  if (command === 'check' && (argv.includes('--only-broken') ? broken : !r.meets)) process.exitCode = 1;
  if (from) return console.log(toDiff(earlier, r));
  if (argv.includes('--json')) return console.log(JSON.stringify({ ...r, tool: pkg.version }, null, 2));
  console.log(toText(r));
  if (command === 'audit') await offer(r, dir);
  return undefined;
}

await main(process.argv.slice(2));
