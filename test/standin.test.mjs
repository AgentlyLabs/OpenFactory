// Work goes on when a plan runs out: who may stand in, who does, and what is written down. The accounts and agents are made up, and no real one is asked.
import './tmp.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { doneBy, standIn, whoDoes } from '../src/roles.mjs';
import { breaks, list, passedOn, shortOf } from '../src/run.mjs';
import { CLI } from './helpers.mjs';
import { NOTHING, withTasks } from '../src/factories.mjs';
import { choices, frame } from '../src/screen.mjs';
import { plain } from '../src/draw.mjs';
import { taskOf } from '../src/tasks.mjs';
import { open, posix } from './screen.mjs';
import { PAGE, rig, role, unix, until, wait } from './places.mjs';

// One program is every account and its agent. What each is like right now stands in a file, so a test can change it at any moment.
const PROGRAM = (home) => `#!${process.execPath}
const fs = require('fs'); const [home, me, ...args] = [${JSON.stringify(home)}, process.env.ME, ...process.argv.slice(2)];
const is = JSON.parse(fs.readFileSync(home + '/is-' + me, 'utf8')); const note = (f, t) => fs.appendFileSync(home + '/' + f + '-' + me, t + '\\n');
if (args.includes('status')) { note('asked', process.pid); if (is.out) process.exit(1); setTimeout(() => console.log(JSON.stringify({ loggedIn: true, email: is.email })), is.slow || 0); }
else if (args.includes('/usage')) console.log(JSON.stringify({ result: 'Current session: ' + is.used + '% used' + (is.resets ? ' · resets ' + is.resets : '') }));
else if (args[0] === 'app-server') process.exit(1);
else {
  const [kind, told] = args; note('told', JSON.stringify({ kind, told, folder: process.cwd(), locked: !!process.env.GIT_CONFIG_COUNT }));
  const full = () => { if (is.then) { const f = home + '/is-' + me; fs.writeFileSync(f + '.' + process.pid, JSON.stringify({ ...is, ...is.then })); fs.renameSync(f + '.' + process.pid, f); } console.error("You've hit your session limit"); process.exit(1); };
  if (is.does === 'half') { fs.appendFileSync('page.txt', 'half by ' + me + '\\n'); full(); }
  else if (is.does === 'crash') process.exit(3);
  else {
    const end = () => { if (kind === 'build') fs.appendFileSync('page.txt', 'done by ' + me + '\\n'); console.log(kind === 'build' ? 'Wrote it\\nNext: read' : 'Fine\\nNext: publish'); };
    if (is.does !== 'hold') end(); else { const t = setInterval(() => { if (fs.existsSync(home + '/go')) { clearInterval(t); end(); } }, 50); setTimeout(() => process.exit(9), 120000).unref(); }
  }
}
`;
/** A project with places, and these accounts: `{ a: { used: 10 }, x: { agent: 'codex' } }`. */
function crew(t, who, more) {
  const r = rig(t, more);
  const program = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'of-fake-')), 'agent'); // no program inside our own home is ever started
  fs.writeFileSync(program, PROGRAM(r.home), { mode: 0o755 });
  const now = {};
  const be = (name, is) => { now[name] = { used: 10, ...now[name], ...is }; const f = path.join(r.home, `is-${name}`); fs.writeFileSync(`${f}.new`, JSON.stringify(now[name])); fs.renameSync(`${f}.new`, f); };
  const workers = (all) => fs.writeFileSync(path.join(r.home, 'workers.json'), JSON.stringify({ workers: Object.entries(all).map(([name, { agent = 'claude-code', command = program, push, minutes }]) => ({ name, agent, command, env: { ME: name, CLAUDE_CONFIG_DIR: path.join(r.home, 'nobody'), CODEX_HOME: path.join(r.home, 'nobody') }, run: { builder: ['build', '{task}'], reviewer: ['read', '{task}'] }, ...(push ? { push } : {}), ...(minutes ? { minutes } : {}) })) }));
  for (const [name, { agent, command, push, minutes, ...is }] of Object.entries(who)) be(name, is);
  workers(who);
  const linesOf = (f) => { try { return fs.readFileSync(path.join(r.home, f), 'utf8').split('\n').slice(0, -1); } catch { return []; } }; // whole lines: an agent may be writing the next one
  const step = (id, n) => { try { return JSON.parse(fs.readFileSync(r.at(id, `${n}.json`), 'utf8')); } catch { return null; } };
  return { ...r, be, workers, step, told: (name) => linesOf(`told-${name}`).map((l) => JSON.parse(l)), asked: (name) => linesOf(`asked-${name}`).length,
    did: (id) => r.steps(id).map((_, i) => { const s = step(id, i + 1); return s && [s.step, doneBy(s), s.ok]; }),
    page: (id) => fs.readFileSync(r.at(id, 'work/page.txt'), 'utf8'),
    // Five minutes later: what was heard by then holds no longer.
    later: () => fs.rmSync(path.join(r.home, 'heard'), { recursive: true, force: true }), go: () => fs.writeFileSync(path.join(r.home, 'go'), '') };
}
const why = (r) => r.places()[0].why;

test('who stands in: one with room, for a reader another AI first and then another account, and among equals the one with the most room', () => {
  const [a, b, x, y] = [{ name: 'a', agent: 'claude-code', account: 'a', left: 90 }, { name: 'b', agent: 'claude-code', account: 'b', left: 40 }, { name: 'x', agent: 'codex', account: 'x', left: 10 }, { name: 'y', agent: 'codex', account: 'y', left: null }];
  const by = { agent: 'claude-code', account: 'a' };
  const name = (all, how) => standIn(all, how)?.name;
  assert.equal(name([b, x, a], { reads: false, by }), 'a');
  assert.equal(name([a, b, y, x], { reads: true, by }), 'x');
  assert.equal(name([a, b], { reads: true, by }), 'b');
  assert.equal(name([a], { reads: true, by }), 'a'); // no choice is no reason to wait
  assert.equal(name([a, b, x], { reads: true }), 'a'); // nobody changed a file yet
  assert.equal(name([y, x], {}), 'x'); // one that does not say how much comes last
  assert.equal(name([{ ...a, why: 'full' }, { ...x, why: 'out' }], {}), undefined);
  // A second folder with the same sign-in, or a preset of the account, is the same account.
  assert.equal(name([{ ...b, sign: 's', left: 80 }, { ...b, name: 'c', account: 'c', left: 5 }], { reads: true, by: { ...by, sign: 's' } }), 'c');
  assert.equal(name([{ ...a, name: 'quick' }, b], { reads: true, by }), 'b');
});

test('what a stand-in did settles nothing for later, and a break counts once nobody could take it', () => {
  const s = { role: 'writer', worker: 'b', stands: { for: 'a', why: 'full' } };
  assert.equal(doneBy(s), 'b for a, whose plan is used up');
  assert.equal(whoDoes({ by: 'writer', did: [s] }), 'a');
  assert.equal(breaks([{ fault: true }, { fault: true, passes: true }, { fault: true, passes: false }]).length, 2);
});

test('breaks that were passed on are counted until a step is finished or a person does something', () => {
  const on = (n) => Array.from({ length: n }, () => ({ fault: true, passes: true }));
  assert.equal(passedOn([...on(4), { ok: true }, ...on(3)]).length, 3);
  assert.equal(passedOn([...on(4), { ok: true, role: 'person' }, ...on(2)]).length, 2);
  // One that waited, was cut off or was stopped with its place is no turn, and nothing was finished by it.
  assert.equal(passedOn([...on(4), { fault: true, passes: false }, { lost: true }, { told: true }, ...on(5)]).length, 9);
});

test('the person allows accounts by name, hears of the terms once, and takes them back', (t) => {
  const r = crew(t, { a: { used: 69 }, b: { out: true }, c: { used: 97, resets: '11:30pm' } }, { files: { 'allowed/1.json': '{"worker":"c","may":true}', '.openfactory/allowed/1.json': '{"worker":"c","may":true}' } });
  assert.match(r.good('allow'), /^No account may stand in, so a place waits[^]*There are: a, b, c\n$/);
  const no = r.call('allow', 'a', 'nobody');
  assert.deepEqual([no.status, no.stderr], [2, 'No worker nobody. There are: a, b, c\n']);
  assert.ok(!fs.existsSync(path.join(r.home, 'allowed')));
  assert.match(r.good('allow', 'a', 'b'), /^Allowed, in every project: a, b\.[^]*check that the terms of each plan permit it/);
  assert.doesNotMatch(r.good('allow', 'c'), /terms/);
  const text = r.good('allow');
  // Windows can't start the made-up agent, so there every account says it is not signed in.
  assert.match(text, unix.skip ? /\n {2}a {2}.+\n {2}b {2}not signed in\n {2}c {2}.+\n$/ : /\n {2}a {2}31% left\n {2}b {2}not signed in\n {2}c {2}plan used up, room again at [^\n]*23:30\n$/);
  r.workers({ a: {}, b: {} });
  assert.match(r.good('allow'), /\n {2}c {2}not here any more\n/);
  r.good('allow', '--not', 'c', 'b');
  assert.doesNotMatch(r.good('allow'), /\n {2}[bc] /);
  for (const [args, what] of [[['--not'], /takes the name/], [['--not', 'b'], /b is not allowed, so there is nothing to take back\. Allowed: a/], [['--all'], /Unknown option/]]) { const s = r.call('allow', ...args); assert.equal(s.status, 2); assert.match(s.stderr, what); }
  r.good('allow', '--not', 'a');
  assert.doesNotMatch(r.good('allow', 'a'), /terms/);
});

test('"allow" says that it asks the accounts before it does, and only to a person at a terminal', unix, async (t) => {
  const r = crew(t, { a: { slow: 1500 } });
  const see = async (...ttys) => {
    r.later();
    const js = `data:text/javascript,${encodeURIComponent(ttys.map((x) => `process.${x}.isTTY=true;`).join(''))}`;
    const p = spawn(process.execPath, ['--import', js, CLI, 'allow'], { cwd: r.dir, env: r.env });
    const got = { out: '', err: '', early: null };
    p.stdout.on('data', (d) => { got.out += d; });
    p.stderr.on('data', (d) => { got.early ??= !fs.existsSync(path.join(r.home, 'heard/a.1.json')); got.err += d; });
    await new Promise((ok) => { p.on('close', ok); });
    return got;
  };
  assert.equal((await see('stdout', 'stderr')).err, ''); // nobody is allowed, so nobody is asked
  r.good('allow', 'a');
  const [person, piped, kept] = [await see('stdout', 'stderr'), await see('stderr'), await see('stdout')];
  assert.deepEqual([person.err, person.early], ['Asking the accounts how much room they have. This can take a few seconds.\n', true]);
  assert.deepEqual([piped.err, kept.err], ['', '']);
  assert.match(person.out, /\n {2}a {2}90% left\n$/);
  assert.deepEqual([piped.out, kept.out], [person.out, person.out]);
});

test('a place whose worker is full has the step done by an allowed one, says so everywhere, and tries its own first at the next', unix, async (t) => {
  const r = crew(t, { a: { used: 99 }, b: { used: 40, does: 'hold' }, c: { used: 80 } });
  r.good('allow', 'c', 'b');
  const id = r.add('a page');
  r.good('start', 'writer', '--with', 'a');
  await until(() => r.told('b').length === 1);
  const said = 'b for a, whose plan is used up';
  assert.match(r.good('agents'), new RegExp(`writer-1 +${said} +working`));
  assert.match(r.good('tasks'), new RegExp(`Write, writer-1 \\(${said}\\), began`));
  assert.match(r.good('needs', shortOf(id)), new RegExp(`writer-1 \\(${said}\\)`));
  assert.deepEqual([r.places()[0].worker, r.places()[0].stands], ['a', { for: 'a', why: 'full' }]);
  // The Work page and the page of the task.
  process.env.OPENFACTORY_HOME = r.home;
  let tasks;
  try { tasks = list(); } finally { delete process.env.OPENFACTORY_HOME; }
  const state = { now: Date.now(), factories: [{ name: 'one', folder: tasks[0].project }], status: { [tasks[0].project]: withTasks({ ...NOTHING, at: Date.now(), apart: { working: [], needs: [], rests: [] } }, tasks, tasks[0].project) }, accounts: [], chats: [], at: 1, tab: 2, line: 0 };
  const at = (more) => frame({ ...state, ...more }, { width: 132, height: 40 }).map(plain).join('\n');
  assert.match(at({}), new RegExp(said));
  assert.match(at({ open: choices(state).find((l) => l.id === `task:${id}`) }), new RegExp(`Write: ${said} works on it[^]*The way so far[^]*${said}`));
  r.go();
  await until(() => r.task(id).step === 'Read');
  assert.deepEqual(r.step(id, 1).stands, { for: 'a', why: 'full' });
  assert.match(r.good('needs', id), new RegExp(`The last handover, from writer, ${said}`));
  r.be('a', { used: 5 });
  r.later();
  const two = r.add('one more');
  await until(() => r.task(two).step === 'Read');
  assert.deepEqual(r.did(two), [['write', 'a', true]]);
});

test('a step that breaks off at a limit half way is done again at once by another account, with the files and the words, and counts for nothing', unix, async (t) => {
  const r = crew(t, { a: { does: 'half' }, b: {} }, { limit: 1 });
  r.good('allow', 'b');
  const [id, two] = [r.add('a page'), r.add('one more')];
  r.good('note', shortOf(id), 'mind the spoon');
  r.good('start', 'writer', '--with', 'a');
  await until(() => r.task(id).step === 'Read');
  assert.deepEqual(r.did(id), [['write', 'a', false], ['write', 'b for a, which broke off at its limit', true]]);
  assert.equal(r.page(id), 'half by a\ndone by b\n');
  const [[first], [again]] = [r.told('a'), r.told('b')];
  assert.equal(again.folder, first.folder);
  assert.match(again.told, /The last one \(a, writer\) stopped before it was done, so its work may be half done/);
  for (const x of [first, again]) assert.match(x.told, /mind the spoon/);
  assert.equal(r.task(id).tries, 0);
  assert.ok(Date.parse(r.step(id, 2).began) - Date.parse(r.step(id, 1).began) < 15_000);
  // It kept its room among the tasks in work, so no other one was begun in between. And the one that broke off is not tried again right away.
  assert.equal(r.task(two).state, 'waiting');
  r.good('start', 'editor', '--with', 'b');
  await until(() => r.task(two).step === 'Read');
  assert.deepEqual(r.did(two)[0], ['write', 'b for a, which broke off at its limit', true]);
  assert.equal(r.told('a').length, 1);
});

test('the one that stands in breaks off too, then nobody has room, and later one has it again', unix, async (t) => {
  const r = crew(t, { a: { used: 99, resets: 'Jan 2, 2099 at 3am' }, b: { used: 20, does: 'half', then: { used: 100, resets: 'Jan 2, 2098 at 3am' } }, c: { used: 50, does: 'half', then: { used: 100 } } });
  r.good('allow', 'b', 'c');
  const id = r.add('a page');
  r.good('start', 'writer', '--with', 'a');
  await until(() => why(r));
  assert.deepEqual(r.did(id), [['write', 'b for a, whose plan is used up', false], ['write', 'c for a, whose plan is used up', false]]);
  assert.match(why(r), /^No account has room\. The first one that says when has room again at 2 Jan, 03:00: b\. Asked: a \(plan used up\), b \(plan used up\), c \(plan used up\)$/);
  assert.match(r.good('agents'), /waiting +No account has room\. The first one [^\n]*Tries again in \d min/);
  // Only the break nobody could take over counts, and the task is still theirs.
  assert.deepEqual([r.task(id).state, r.task(id).tries], ['next', 1]);
  r.be('c', { used: 3, does: 'write' });
  r.later();
  await until(() => r.task(id).step === 'Read');
  assert.equal(r.page(id), 'half by b\nhalf by c\ndone by c\n');
});

test('ten breaks in a row that were passed on bring the task to the person, though another account has room', unix, async (t) => {
  const names = [...'abcdefghijk'];
  const r = crew(t, Object.fromEntries(names.map((n, i) => [n, { used: 10 + i, does: 'half' }])));
  r.good('allow', ...names.slice(1));
  const id = r.add('a page');
  r.good('start', 'writer', '--with', 'a');
  await until(() => r.task(id).state === 'needs you', 120_000);
  assert.deepEqual([r.steps(id).length, r.told('k').length, r.task(id).kind], [10, 0, 'stuck']);
  const said = 'broke off at a limit 10 times in a row, and nothing was finished in between. These accounts took turns: a, b, c, d, e, f, g, h, i, j';
  assert.equal(r.task(id).why, `"Write" ${said}`);
  assert.match(r.good('needs'), /broke off at a limit 10 times in a row/);
  process.env.OPENFACTORY_HOME = r.home;
  try { assert.equal(taskOf(list()[0]).why, said); } finally { delete process.env.OPENFACTORY_HOME; }
  // The word of the person begins the count anew, and the work goes on from the files as they are.
  r.be('k', { does: 'write' });
  r.good('answer', shortOf(id), '--next', 'write');
  await until(() => r.task(id).step === 'Read');
  assert.deepEqual(r.did(id).at(-1), ['write', 'k for a, which broke off at its limit', true]);
});

// A step that needs a yes of the person before it is done.
const GATED = { files: { 'factory/workflows/page.md': PAGE.replace('- By: writer', '- By: writer\n- Uses: online\n- Asks: the person, before it is live'), 'factory/extensions/online.md': '---\nname: Online\ndoes: puts it online\nkind: service\nasks: yes\n---\n', 'factory/roles/writer.md': role('Writer', 'edits: yes\nreaches: online') } };

test('the yes of the person holds for whoever does the step again after a limit, and for no other break', unix, async (t) => {
  const r = crew(t, { a: { does: 'half' }, b: {} }, GATED);
  r.good('allow', 'b');
  const id = r.add('a page');
  r.good('start', 'writer', '--with', 'a');
  await until(() => r.task(id).kind === 'yes');
  assert.equal(r.told('a').length, 0);
  r.good('answer', shortOf(id), '--next', 'write', 'only the blue one');
  await until(() => r.told('b').length === 1);
  await until(() => r.task(id).step === 'Read');
  assert.deepEqual(r.did(id).slice(1), [['write', 'a', false], ['write', 'b for a, which broke off at its limit', true]]);
  assert.match(r.told('b')[0].told, /saying: only the blue one/);
  // A crash is no limit, so the person is asked once more.
  r.be('a', { does: 'crash' });
  r.good('stop', 'all');
  r.good('start', 'writer', '--with', 'a');
  r.later();
  const two = r.add('one more');
  await until(() => r.task(two).kind === 'yes');
  r.good('answer', shortOf(two), '--next', 'write');
  await until(() => r.did(two).filter(Boolean).length === 2);
  assert.deepEqual([r.did(two)[1], r.task(two).state, r.task(two).kind], [['write', 'a', false], 'needs you', 'yes']);
});

test('the yes also holds when nobody has room after a limit, until one has it again', unix, async (t) => {
  const r = crew(t, { a: { does: 'half', then: { used: 100 } }, b: { used: 99 } }, GATED);
  r.good('allow', 'b');
  const id = r.add('a page');
  r.good('start', 'writer', '--with', 'a');
  await until(() => r.task(id).kind === 'yes');
  r.good('answer', shortOf(id), '--next', 'write');
  await until(() => why(r));
  assert.match(why(r), /^No account has room/);
  assert.deepEqual([r.task(id).state, r.task(id).tries], ['next', 1]);
  r.be('b', { used: 3 });
  r.later();
  await until(() => r.task(id).step === 'Read');
  assert.deepEqual(r.did(id).slice(1).map((s) => s[2]), [false, true]);
});

test('one that is signed out, not installed or gone from the list is passed over, and the place says whom it asked', unix, async (t) => {
  const r = crew(t, { a: { out: true }, b: { out: true }, c: { command: '/nowhere/agent' }, d: {} });
  r.good('allow', 'b', 'c', 'd');
  r.workers({ a: {}, b: {}, c: { command: '/nowhere/agent' } });
  const id = r.add('a page');
  r.good('start', 'writer', '--with', 'a');
  await until(() => why(r));
  assert.equal(why(r), 'No account has room. Asked: a (not signed in), b (not signed in), c (not installed), d (not here any more)');
  assert.equal(r.task(id).state, 'waiting');
  r.workers({ a: {}, b: {}, d: {} });
  await until(() => r.task(id).step === 'Read');
  assert.deepEqual(r.did(id), [['write', 'd for a, which is not signed in', true]]);
});

test('two places that switch at the same moment ask each account once, and each does a step of its own', unix, async (t) => {
  const r = crew(t, { a: { used: 99, slow: 700 }, b: { used: 10, slow: 700 }, c: { used: 30, slow: 700 } });
  r.good('allow', 'b', 'c');
  r.good('start', 'writer', '--with', 'a', '--count', '2');
  const all = [r.add('one'), r.add('two')];
  await until(() => all.every((id) => r.task(id).step === 'Read'));
  assert.deepEqual(all.map(r.did), Array(2).fill([['write', 'b for a, whose plan is used up', true]]));
  assert.deepEqual(['a', 'b', 'c'].map(r.asked), [1, 1, 1]);
});

test('an account that is taken back ends its step, and gets no other', unix, async (t) => {
  const r = crew(t, { a: { used: 99 }, b: { does: 'hold' } });
  r.good('allow', 'b');
  const id = r.add('one');
  r.good('start', 'writer', '--with', 'a');
  await until(() => r.told('b').length === 1);
  r.good('allow', '--not', 'b');
  const two = r.add('two');
  r.go();
  await until(() => why(r));
  assert.deepEqual([r.did(id), r.did(two), why(r)], [[['write', 'b for a, whose plan is used up', true]], [], 'the plan of a is nearly used up']);
  assert.equal(r.told('b').length, 1);
});

test('who reads is not the account that built, where another one has room', unix, async (t) => {
  const r = crew(t, { a: { used: 99 }, b: { used: 5, email: 'me@example.com' }, again: { used: 1, email: 'me@example.com' }, d: { used: 60 }, x: { agent: 'codex' }, e: { used: 99 } });
  r.good('allow', 'b', 'd');
  const id = r.add('one');
  r.good('start', 'writer', '--with', 'a');
  await until(() => r.task(id).step === 'Read');
  assert.deepEqual(r.did(id), [['write', 'b for a, whose plan is used up', true]]);
  // The reader is full too: "again" has the most room, and is the account that built under another name.
  r.good('allow', 'again');
  r.good('start', 'editor', '--with', 'e');
  await until(() => r.task(id).state === 'needs you');
  assert.deepEqual(r.did(id)[1], ['read', 'd for e, whose plan is used up', true]);
  // Its own worker has room, and has built this one as a stand-in. So another one reads, and here that is another AI.
  r.good('stop', 'editor');
  r.good('allow', 'x');
  r.good('start', 'editor', '--with', 'b');
  const two = r.add('two');
  await until(() => r.task(two).state === 'needs you');
  assert.deepEqual(r.did(two), [['write', 'again for a, whose plan is used up', true], ['read', 'x for b, which did the work that is read here', true]]);
});

test('each worker keeps its own settings, and only one that may push does the steps of one that may', unix, async (t) => {
  const r = crew(t, { a: { used: 99, push: true }, b: {}, c: { used: 80, push: true }, d: { used: 99 } });
  r.good('allow', 'b', 'c');
  const id = r.add('one');
  r.good('start', 'writer', '--with', 'a');
  await until(() => r.task(id).step === 'Read');
  assert.deepEqual([r.did(id)[0][1], r.told('c')[0].locked], ['c for a, whose plan is used up', false]);
  r.good('allow', '--not', 'c');
  r.add('two');
  await until(() => why(r));
  assert.match(why(r), /Asked: a \(plan used up\), b \(may not push, and this place may\)/);
  // One that may push gives that to nobody: whoever stands in for one that may not has the lock of its own.
  r.good('stop', 'all');
  r.good('start', 'editor', '--with', 'd');
  await until(() => r.told('b').length === 1);
  assert.equal(r.told('b')[0].locked, true);
});

test('with nobody allowed a place waits as before, and a break at a limit counts as before', unix, async (t) => {
  const r = crew(t, { a: { does: 'half' }, b: {} });
  const id = r.add('one');
  r.good('start', 'writer', '--with', 'a');
  await until(() => why(r));
  assert.match(why(r), /^a broke off: ended with code 1: You've hit your session limit$/);
  assert.deepEqual([r.task(id).tries, r.step(id, 1).passes, r.told('b').length], [1, undefined, 0]);
  r.be('a', { used: 98 });
  await until(() => why(r) === 'the plan of a is nearly used up');
  assert.match(r.good('agents'), /the plan of a is nearly used up\. Tries again in 5 min/);
  assert.equal(r.asked('b'), 0);
});

test('an error that is no limit moves nothing to another account', unix, async (t) => {
  const r = crew(t, { a: { does: 'crash' }, b: {} });
  r.good('allow', 'b');
  const id = r.add('one');
  r.good('start', 'writer', '--with', 'a');
  await until(() => r.did(id).filter(Boolean).length === 2);
  assert.deepEqual([r.did(id).map((s) => s[1]), r.told('b').length], [['a', 'a'], 0]);
});

test('y on the page of the accounts allows one and takes it back', posix, () => open({ claude: 'in' }, { fresh: false }, async (s, { top }) => {
  await s.key('\x1b'); await s.key('a');
  await s.until(/Add an account/);
  await s.until(/y stand in/);
  await s.key('y');
  await s.until(/may stand in now, in every project[^]*check that the terms/);
  await s.until(/Claude ↷[^]*may stand in when the worker of a place has no room\. y changes it/);
  assert.equal(fs.readdirSync(path.join(top, 'home/allowed')).length, 1);
  await s.key('\r');
  await s.until(/Do not let it stand in any more/);
  await s.key('y');
  await s.until(/does not stand in any more/);
  await wait(200);
  assert.doesNotMatch(s.text(), /↷/);
}));
