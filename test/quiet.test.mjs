// What every agent is doing: its last sign, when it counts as quiet, who is told, and how its work goes on with another account.
import './tmp.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chatOf, chats, holds, leaves, newChatIn, send, sendWait, stopChat, told, waitIn, wantsYou } from '../src/chats.mjs';
import { doing } from '../src/doing.mjs';
import { plain, setDepth, size } from '../src/draw.mjs';
import { NOTHING, withTasks } from '../src/factories.mjs';
import { callOf, firstToTell, lastOf, newestOf, quietFor, signOf } from '../src/pulse.mjs';
import { press } from '../src/open.mjs';
import { doneBy } from '../src/roles.mjs';
import { endOnWindows, lives, wokeAt } from '../src/run.mjs';
import { choices, frame, others, page, settle, topOf } from '../src/screen.mjs';
import { mayWords, set, settings } from '../src/who.mjs';
import { ENTER, ESC, open, posix } from './screen.mjs';
import { waitFor } from './wait.mjs';

const MIN = 60_000;
const now = Date.parse('2026-12-26T12:00:00Z');
const at = (m) => new Date(now - m * MIN).toISOString();
const room = () => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'of-quiet-')));
const write = (file, text, when) => { fs.writeFileSync(file, text); if (when) fs.utimesSync(file, when / 1000, when / 1000); };
const used = (dir) => { const old = process.env.OPENFACTORY_HOME; process.env.OPENFACTORY_HOME = dir; return () => { if (old === undefined) delete process.env.OPENFACTORY_HOME; else process.env.OPENFACTORY_HOME = old; fs.rmSync(dir, { recursive: true, force: true }); }; };

test('the last sign is the newest write, never before the beginning, and a file that is gone is no crash', () => {
  const dir = room();
  assert.equal(signOf(dir, 1, at(3)), now - 3 * MIN);
  write(path.join(dir, '1.out'), 'x', now - 9 * MIN);
  assert.equal(signOf(dir, 1, at(3)), now - 3 * MIN);
  write(path.join(dir, '1.err'), 'x', now - MIN);
  assert.equal(signOf(dir, 1, at(3)), now - MIN);
  assert.equal(signOf(dir, 1, undefined), now - MIN);
  assert.deepEqual(newestOf(path.join(dir, 'none'), 'codex', '/p'), { items: [], live: '', some: false });
  fs.rmSync(dir, { recursive: true });
});

test('what it still runs is what it does, before what it finished or said', () => {
  const did = (what, state) => ({ kind: 'did', what, state });
  assert.equal(lastOf({ items: [did('npm test', 'running'), did('Read a.js', 'done')] }), 'npm test');
  assert.equal(lastOf({ items: [did('Read a.js', 'done'), { kind: 'diff', file: 'a.js', state: 'done' }] }), 'Changed a.js');
  assert.equal(lastOf({ items: [did('Read a.js', 'done')], live: '\nI look at\nthe rest' }), 'I look at');
  assert.equal(lastOf({}), '');
});

test('quiet begins at the minutes that are set, and neither sleep nor another clock makes one quiet', () => {
  const on = { now, set: {} };
  assert.deepEqual([4.9, 5, 6.7].map((m) => quietFor(now - m * MIN, on)), [0, 5, 6]);
  assert.deepEqual([0, 3, 20, 7, 'x'].map((quiet) => quietFor(now - 6 * MIN, { now, set: { quiet } })), [0, 6, 0, 6, 6]);
  assert.equal(quietFor(now + 60 * MIN, on), 0);
  assert.equal(quietFor(undefined, on), 0);
  assert.deepEqual([quietFor(now - 90 * MIN, { ...on, awake: now - MIN }), quietFor(now - 90 * MIN, { ...on, awake: now - 6 * MIN })], [0, 6]);
});

const turn = (more) => ({ n: 1, account: 'claude-code', agent: 'claude-code', text: 'x', items: [], wants: [], live: '', error: null, done: true, running: false, stopped: false, began: at(20), sign: now - 2 * MIN, ...more });
const chat = (id, more, title = `Chat ${id}`) => { const t = turn(more); return { id, title, folder: '/work/notes', account: t.account, at: t.began, running: t.running, waits: [], turns: [t] }; };
const running = { running: true, done: false };
const said = (text) => ({ items: [{ kind: 'text', text }] });

test('a chat needs the person only where its answer ends with a question, asks to do something, or broke off', () => {
  const wants = (more) => wantsYou(chat('a', more));
  assert.match(wants(said('Two ways.\n**Red or blue?**')), /It asks: \*\*Red or blue\?\*\*/);
  assert.equal(wants(said('See https://example.com/?a=1 for more.')), null);
  assert.match(wants({ wants: [{ what: 'npm test' }] }), /npm test/);
  assert.match(wants({ done: false, error: 'No room left' }), /broke off: No room left/);
  for (const more of [running, { done: false, stopped: true, error: 'You stopped it' }, said('Done.')]) assert.equal(wants(more), null);
});

const flow = { id: 'feature', file: 'f.md', roles: { builder: { file: 'b.md', edits: true } }, steps: [{ id: 'build', title: '1. Build', by: ['builder'], next: [{ to: 'end' }], asks: [] }] };
const task = (id, step, more) => ({ id, task: `Task ${id}`, project: '/one', base: 'a'.repeat(40), branch: id, work: '/w', flow, steps: [{ n: 1, step: 'build', role: 'builder', worker: 'codex', agent: 'codex', ok: false, running: true, pid: 1, began: at(9), handover: '', ...step }], ...more });

test('one list holds every agent once, and one that says nothing before its end never counts as quiet', () => {
  const dir = room();
  write(path.join(dir, '1.out'), `${JSON.stringify({ type: 'item.started', item: { id: 'i', type: 'command_execution', command: 'npm run build' } })}\n`, now - 7 * MIN);
  const tasks = [task('loud', { speaks: 'codex' }, { at: dir }), task('mute', {}, { at: dir }), task('asks', { running: false, ok: true, ask: 'CSV or PDF?', seconds: 60 })];
  const base = { ...NOTHING, at: now, apart: { needs: [], live: true, working: [{ id: 's1', agent: 'claude-code', who: 'lead', what: 'main', since: at(30) }], rests: [] } };
  const state = { now, factories: [{ name: 'one', folder: '/one' }, { name: 'again', folder: '/again' }], status: { '/one': withTasks(base, tasks, '/one'), '/again': withTasks(base, tasks.map((t) => ({ ...t, project: '/again' })), '/again') },
    chats: [chat('w', { ...running, sign: now - 1000, last: 'npm test' }), chat('q', { ...running, sign: now - 8 * MIN, last: 'npm test' }), chat('n', said('Which one?')), chat('d', said('Done.')), chat('old', { ...said('Which one?'), began: at(3000), sign: now - 3000 * MIN })] };
  const list = doing(state);
  assert.deepEqual(list.map((e) => [e.id, e.kind]), [['chat:n', 'needs'], ['task:asks', 'needs'], ['chat:q', 'quiet'], ['task:loud', 'quiet'], ['task:mute', 'work'], ['chat:w', 'work'], ['tab:s1', 'work'], ['chat:d', 'done']]);
  assert.deepEqual([list[3].last, list[3].min, list[4].last], ['npm run build', 7, 'Says what it did only when it is done']);
  assert.equal(doing({ ...state, set: { quiet: 0 } }).filter((e) => e.kind === 'quiet').length, 0);
  // Enter leads to the chat, and to the task itself.
  const page = settle({ ...state, view: 'doing', at: 0, line: 0 }, true);
  const lines = choices(page);
  assert.equal(lines[2].chat, 'q');
  const there = settle({ ...state, line: 0, ...lines[3].go }, true);
  assert.equal(there.open.title, 'Task loud');
  assert.match(frame(there, { width: 132, height: 50 }).map(plain).join('\n'), /! No activity for 7 min\. Last: npm run build[^]*s\W+Stop it/);
  try {
    for (const depth of [0, 24]) { setDepth(depth); for (const [width, height] of [[60, 14], [80, 24], [132, 38]]) for (const more of [{ view: 'doing' }, { view: 'home', writing: true, wish: {} }, { view: 'chat', chat: 'q', draft: '' }, { view: 'settings' }]) {
      const out = frame({ ...page, line: 0, ...more }, { width, height });
      assert.equal(out.length, height);
      for (const l of out) assert.ok(size(l) <= width);
      const text = out.map(plain).join('\n');
      assert.match(text, more.view === 'chat' ? /● 1 quiet +● 2 for you/ : /● 2 quiet +● 2 for you/); // the chat on the screen is not counted beside itself
      if (more.view === 'chat') assert.match(text, /No activity for 8 min\. Last: npm test/);
      if (more.view === 'doing' && height > 20) assert.match(text, /Needs you, 2[^]*Which one\?[^]*Gone quiet, 2[^]*No activity for 8 min\. Last: npm test/);
      if (more.view === 'home' && height > 20) assert.match(text, /Who is doing what[^]*needs you/);
      if (width === 132 && more.view !== 'chat') assert.match(text, /Chat q +quiet/);
    } }
  } finally { setDepth(0); }
  fs.rmSync(dir, { recursive: true });
});

test('the list says for whom an account stands in, in the words of the tasks, and fits a small window', () => {
  const step = { worker: 'claude-work', agent: 'claude-code' };
  const stands = { for: 'claude', why: 'full' };
  const shown = (more, { width, height }) => {
    const tasks = [task('one', { ...step, ...more })];
    const state = settle({ now, factories: [{ name: 'one', folder: '/one' }], status: { '/one': withTasks({ ...NOTHING, at: now, apart: { needs: [], live: false, working: [], rests: [] } }, tasks, '/one') }, accounts: [], chats: [], view: 'doing', at: 0, line: 0 }, true);
    const out = frame(state, { width, height });
    assert.equal(out.length, height);
    for (const l of out) assert.ok(size(l) <= width, plain(l));
    return out.map(plain).join(' ').replace(/[│┃|\s]+/g, ' '); // it may go on in the next row
  };
  try {
    for (const depth of [0, 24]) { setDepth(depth); for (const dims of [{ width: 60, height: 24 }, { width: 80, height: 24 }, { width: 132, height: 38 }]) for (const how of [{}, { running: false, ok: true, ask: 'CSV or PDF?', seconds: 60 }]) {
      assert.ok(shown({ ...how, stands }, dims).includes(doneBy({ ...step, stands })), `${dims.width} columns: "${doneBy({ ...step, stands })}" is not in ${shown({ ...how, stands }, dims)}`);
      assert.doesNotMatch(shown(how, dims), /for claude|used up/); // nobody is stood in for
    } }
  } finally { setDepth(0); }
});

test('a name brings no code into the terminal, and only one that knows a notification gets it', () => {
  const evil = 'Hi\x07\x1b]9;4;1\x07\x9d\u202e there\nnew';
  for (const [env, begins] of [[{ TERM_PROGRAM: 'iTerm.app' }, '\x07\x1b]9;OpenFactory: '], [{ TERM_PROGRAM: 'ghostty' }, '\x07\x1b]777;notify;OpenFactory;'], [{ KITTY_WINDOW_ID: '1' }, '\x07\x1b]777;notify;OpenFactory;']]) {
    const out = callOf(evil, env);
    assert.ok(out.startsWith(begins) && out.endsWith('\x07'));
    assert.doesNotMatch(out.slice(begins.length, -1), /[\x00-\x1f\x7f-\x9f\u202e]/);
  }
  for (const env of [{}, { TERM_PROGRAM: 'Apple_Terminal' }, { TERM_PROGRAM: 'iTerm.app', TMUX: 'x' }, { TERM: 'dumb', TERM_PROGRAM: 'ghostty' }]) assert.equal(callOf(evil, env), '\x07');
});

test('of two screens one tells, once, and never into a folder that is gone', () => {
  const back = used(room());
  try {
    const dir = path.join(process.env.OPENFACTORY_HOME, 'chats', 'a'); fs.mkdirSync(dir, { recursive: true });
    assert.deepEqual([firstToTell(dir, '1.told-quiet-5'), firstToTell(dir, '1.told-quiet-5'), firstToTell(dir, '1.told-quiet-9')], [true, false, true]);
    assert.equal(firstToTell(`${dir}b`, '1.told-done'), false);
    assert.equal(fs.existsSync(`${dir}b`), false);
  } finally { back(); }
});

test('the two settings take only what they know, and a chat that rests is not read again', () => {
  const back = used(room());
  try {
    set('quiet', 10); set('nudge', 'all');
    assert.deepEqual([settings().quiet, settings().nudge], [10, 'all']);
    const id = newChatIn('/p', 'Hi');
    const dir = path.join(process.env.OPENFACTORY_HOME, 'chats', id);
    write(path.join(dir, '1.json'), JSON.stringify({ text: 'Hi', account: 'c', agent: 'codex', began: at(9) }));
    write(path.join(dir, '1.out'), `${JSON.stringify({ type: 'turn.completed' })}\n`, now - 8 * MIN);
    const [one] = chats();
    assert.equal(chats()[0], one);
    assert.equal(one.turns[0].sign, now - 8 * MIN);
  } finally { back(); }
});

test('the accounts that can go on stand with the most room first, without the one that answered', () => {
  const account = (name, agent, n, more) => ({ name, agent, title: name, state: 'in', limits: n < 0 ? [] : [{ title: 'w', used: n, main: true }], ...more });
  const list = others(chat('a', { alone: true, model: 'opus' }), [account('claude-code', 'claude-code', 1), account('full', 'claude-code', 97), account('new', 'codex', -1), account('codex', 'codex', 12), account('out', 'codex', 0, { state: 'out' })]);
  assert.deepEqual(list.map((x) => [x.account, x.model, x.alone]), [['codex', '', false], ['full', '', false], ['new', '', false]]);
});

// The real screen. An answer looks old because its files say so. Its process is as young as it is, just like after somebody moved the clock.
const age = (id, m) => { const dir = path.join(process.env.OPENFACTORY_HOME, 'chats', id); const said0 = JSON.parse(fs.readFileSync(path.join(dir, '1.json'), 'utf8')); fs.writeFileSync(path.join(dir, '1.json'), JSON.stringify({ ...said0, began: new Date(Date.now() - m * MIN).toISOString() })); const t = Date.now() / 1000 - m * 60; for (const f of ['1.out', '1.err']) fs.utimesSync(path.join(dir, f), t, t); };
const bells = (s) => s.sent.split('\x07').length - 1;

test('a quiet agent is said once, is looked at from the list, and another account goes on after a yes', posix, () => open({ claude: 'in', codex: 'in' }, { fresh: false }, async (s, { calls, start }) => {
  await s.until(/✻ Claude[^]*⬡ ChatGPT/);
  await s.type('hang on'); await s.key(ENTER);
  await s.until(/npm test/);
  const [{ id }] = chats();
  const two = start({ view: 'accounts' });
  await two.until(/● 1 at work/);
  await s.key('\x14');
  await s.until(/At work, 1[^]*hang on[^]*npm test/);
  assert.equal(bells(s) + bells(two), 0);
  age(id, 6);
  await s.until(/Gone quiet, 1[^]*No activity for 6 min\. Last: npm test/);
  await two.until(/● 1 quiet/);
  await waitFor(() => bells(s) + bells(two), 'a bell');
  await new Promise((r) => setTimeout(r, 900)); // no second one
  assert.equal(bells(s) + bells(two), 1);
  await s.key('g');
  await s.until(/Who goes on with this\?[^]*▸ ⬡ ChatGPT · its usual model · in its sandbox, can't ask[^]*Go on with this[^]*It still runs/);
  await s.key(ENTER);
  await s.until(/Enter again stops the answer/);
  assert.equal(chatOf(id).running, true);
  await new Promise((r) => setTimeout(r, 300));
  await s.key(ENTER);
  await s.until(/from here on with codex[^]*Done\./);
  const c = chatOf(id);
  assert.deepEqual(c.turns.map((t) => [t.account, t.stopped]), [['claude-code', true], ['codex', false]]);
  assert.equal(calls().length, 2);
  assert.match(calls()[1].told, /hang on[^]*Half of it stands\.\n\(npm test, which was not finished\)\n\(the person stopped this answer here\)[^]*Go on with this from where it stands/);
}));

test('Esc hands nothing over, x twice in the list stops, and what was written goes along to the next one', posix, () => open({ claude: 'in', codex: 'in' }, { fresh: false }, async (s, { calls }) => {
  await s.until(/✻ Claude[^]*⬡ ChatGPT/);
  await s.type('hang on'); await s.key(ENTER);
  await s.until(/npm test/);
  const [{ id }] = chats();
  await s.key('\x07'); await s.until(/It still runs/); await s.key(ENTER); await s.until(/Enter again stops/);
  await s.key(ESC); await s.key(ESC);
  await s.until(/^(?![^]*Who goes on)/);
  assert.equal(chatOf(id).running, true);
  await s.key('\x14'); await s.until(/At work, 1/);
  await s.key('x'); await s.until(/x again stops hang on/);
  await new Promise((r) => setTimeout(r, 400)); await s.key('x');
  await s.until(/Finished lately, 1[^]*You stopped it/);
  await s.key(ENTER); await s.until(/! You stopped it/);
  await s.type('only the tests'); await s.key('\x07');
  await s.until(/and then:[^]*only the tests/);
  await new Promise((r) => setTimeout(r, 200)); await s.key(ENTER);
  await s.until(/Done\./);
  assert.match(calls()[1].told, /The person says now:\n\nonly the tests$/);
  assert.equal(bells(s), 0);
  assert.doesNotMatch(s.text(), /─\s+❯ only the tests/);
}));

test('the terminal calls for a question on another page, for an end only when that is wanted, and never when it is off', posix, () => open({ claude: 'in' }, { fresh: false }, async (s, { over }) => {
  const go = async (words, rung) => { await s.key('\x14'); await s.until(/Every agent, in your chats/); await s.key('t'); await s.until(/What do you want to do/); await s.type(words); await s.key(ENTER); await s.until(/answers|at work/); await s.key('\x14'); await s.until(/At work, 1/); over(words); await s.until(/nobody at work/); await waitFor(() => bells(s) >= rung, `bell ${rung}`); await new Promise((r) => setTimeout(r, 300)); assert.equal(bells(s), rung); };
  await s.until(/✻ Claude/);
  await go('slow ask me', 1);
  await go('slow one', 1);
  await s.key(','); await s.until(/when an agent needs you/);
  for (let i = 0; i < 6; i++) await s.key('\x1b[B');
  await s.key(ENTER); await s.until(/then, and when one has finished/);
  await go('slow two', 2);
  await s.key(','); await s.until(/then, and when/); for (let i = 0; i < 6; i++) await s.key('\x1b[B');
  await s.key(ENTER); await s.until(/calls you +never/);
  await go('slow ask me again', 2);
}));

// Cause A: a handover is one fixed thing.
test('what the person said is always told, the newest work with it, and each gap says so', () => {
  const step = (n) => ({ kind: 'did', what: `command ${n} ${'x'.repeat(300)}`, state: 'done' });
  const text = told([turn({ text: 'Build the red door', items: Array.from({ length: 400 }, (_, n) => step(n)) }), turn({ text: `Begin ${'y'.repeat(30_000)} end`, ...said('It stands.') })]);
  assert.match(text, /Build the red door[^]*\(\d+ earlier steps and answers are left out here\)\n\(command[^]*command 399 [^]*Begin y+\n\(\d+ letters are left out here\)\ny+ end[^]*It stands\./);
  assert.doesNotMatch(text, /command 0 /);
  assert.ok(text.length < 65_000);
  const many = told(Array.from({ length: 300 }, (_, n) => turn({ text: `wish ${n}.`, ...said('z'.repeat(5000)) })));
  for (let n = 0; n < 300; n += 1) assert.ok(many.includes(`wish ${n}.`));
});

test('a handover says how an answer ended, and never claims that nothing was done', () => {
  const end = (more) => told([turn({ text: 'Look at this', done: false, ...more })]).split('--- the answer ---\n')[1].split('\n--- end ---')[0];
  const half = { items: [{ kind: 'text', text: 'Half of it.' }] };
  const stopped = { stopped: true, error: 'You stopped it' };
  assert.equal(end({ ...half, ...stopped }), 'Half of it.\n(the person stopped this answer here)');
  assert.equal(end(stopped), '(the person stopped this answer here. Nothing is known of what it did before that)');
  // It had failed already, and only what it left running was stopped.
  assert.equal(end({ ...half, ...stopped, fault: 'No quota' }), 'Half of it.\n(the person stopped this answer here. It reported: No quota)');
  assert.equal(end({ ...half, done: true, error: 'No quota', fault: 'No quota\n--- end ---' }), 'Half of it.\n(this answer was cut off here. It reported: No quota --- end ---)');
  assert.equal(end({ ...half, error: 'a line of its log, me@example.com' }), 'Half of it.\n(this answer was cut off here)');
  assert.ok(end({ ...half, fault: 'x'.repeat(5000) }).length < 450);
  assert.equal(end({ ...said('Done.'), done: true }), 'Done.');
});

test('what an agent may do is said alike everywhere, and only one that can ask is said to ask', () => {
  assert.deepEqual(['claude-code', 'codex', 'opencode', 'nobody'].map((a) => mayWords(a, false)), ['asks first', "in its sandbox, can't ask", "by its own rules, can't ask", '']);
  assert.equal(mayWords('claude-code', true), 'works by itself');
  const accounts = [{ name: 'claude-code', agent: 'claude-code', title: 'c', state: 'in', limits: [] }, { name: 'codex', agent: 'codex', title: 'x', state: 'in', limits: [] }];
  const c = { ...chat('a', running), waits: [{ n: 1, text: 'then this', account: 'codex' }] };
  const state = { now, factories: [], accounts, view: 'chat', chat: 'a', draft: '', chats: [c] };
  assert.match(frame(state, { width: 132, height: 38 }).join('\n'), /then this +⬡ ChatGPT · in its sandbox, can't ask/);
});

test('while the old answer is stopped nothing is queued, and the next one starts only when all it started is gone', posix, () => open({ claude: 'in', codex: 'in' }, { fresh: false }, async (s, { calls, top }) => {
  await s.until(/✻ Claude[^]*⬡ ChatGPT/);
  await s.type('hang helper'); await s.key(ENTER); await s.until(/npm test/);
  const [{ id }] = chats();
  await s.type('for later'); await s.key(ENTER); await s.until(/Waiting, sent when it is done/);
  await s.type('only the tests'); await s.key('\x07');
  await s.until(/only the tests[^]*1 message waits here\. It stays until you send it[^]*It still runs/);
  await s.key(ENTER); await s.until(/Enter again stops/); await new Promise((r) => setTimeout(r, 300)); await s.key(ENTER);
  await s.until(/It is being stopped[^]*What you write now waits/);
  await s.key(ENTER); await s.type('more'); await s.key(ENTER);
  await s.until(/handed over in a moment/);
  assert.deepEqual(chatOf(id).waits.map((w) => w.text), ['for later']);
  await s.until(/from here on with codex[^]*Done\./);
  const last = Number(fs.readFileSync(path.join(top, 'beat'), 'utf8'));
  assert.ok(last < calls()[1].at);
  assert.match(calls()[1].told, /The person says now:\n\nonly the tests$/);
  await s.until(/❯ more▏/);
  await new Promise((r) => setTimeout(r, 1200));
  assert.equal(calls().length, 2);
  assert.match(holds(chatOf(id)), /waited before/);
  for (let i = 0; i < 4; i += 1) await s.key('\x7f');
  await s.until(/Not sent, because it waited before you handed this over[^]*for later/);
  await s.key(ENTER);
  await waitFor(() => calls().length >= 3, 'the third call');
  assert.match(calls()[2].told, /for later$/);
}));

test('an answer that ends well by itself is not handed over, and words come back when it is called off', posix, () => open({ claude: 'in', codex: 'in' }, { fresh: false }, async (s, { calls, over }) => {
  await s.until(/✻ Claude[^]*⬡ ChatGPT/);
  await s.type('slow one'); await s.key(ENTER); await s.until(/at work/);
  await s.type('and this'); await s.key('\x07'); await s.until(/It still runs/);
  over('slow one');
  const [{ id }] = chats();
  await waitFor(() => !chatOf(id).running, 'the end of the answer');
  await s.key(ENTER);
  await s.until(/It finished by itself meanwhile, so nothing was handed over/);
  await s.until(/❯ and this▏/);
  assert.equal(calls().length, 1);
  // Something else gets into the chat while the old answer is stopped.
  for (let i = 0; i < 8; i += 1) await s.key('\x7f');
  await s.type('hang helper'); await s.key(ENTER); await s.until(/npm test/);
  await s.type('and that'); await s.key('\x14'); await s.until(/At work, 1/);
  await s.key('g'); await s.until(/and then:[^]*and that/);
  await s.key(ENTER); await s.until(/Enter again stops/); await new Promise((r) => setTimeout(r, 300)); await s.key(ENTER);
  await s.until(/It is being stopped/);
  assert.doesNotMatch(s.text(), /❯ and that/);
  write(path.join(process.env.OPENFACTORY_HOME, 'chats', id, '3.json'), JSON.stringify({ text: 'x', account: 'codex', agent: 'codex', began: at(0) }));
  await s.until(/Something else was sent in this chat meanwhile/);
  await s.until(/❯ and that▏/);
  assert.equal(calls().length, 2);
}));

// Cause B: whether something still runs.
const withPath = (files, does) => { const dir = room(); const old = process.env.PATH; for (const [name, says] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), `#!/bin/sh\n${says}\n`, { mode: 0o755 }); process.env.PATH = `${dir}${path.delimiter}/bin`; try { return does(); } finally { process.env.PATH = old; fs.rmSync(dir, { recursive: true, force: true }); } };

test('a process is ours by how long the computer was on, whatever the clock says, and an old turn by the clock', posix, () => {
  const { uptime } = os; os.uptime = () => 50_000;
  try {
    const began = (s) => new Date(Date.now() - s * 1000).toISOString();
    const is = (etime, born) => withPath({ ps: `echo "${process.pid} ${etime}"` }, () => lives(process.pid, born));
    assert.equal(is('10:00', { began: began(600), up: 49_400 }), true);
    assert.equal(is('10:00', { began: began(600 - 7200), up: 49_400 }), true); // the clock went back
    assert.equal(is('10:00', { began: began(600 + 7200), up: 49_400 }), true); // and forward
    assert.equal(is('00:20', { began: began(600), up: 49_400 }), false);
    assert.equal(is('03:00:00', { began: began(600), up: 49_400 }), false);
    assert.equal(is('10:00', { began: began(600) }), true);
    assert.equal(is('00:20', { began: began(600) }), false);
    assert.equal(is('10:00', { began: began(60_000) }), false); // the computer was started since
    assert.equal(withPath({ ps: 'exit 1' }, () => lives(process.pid, { began: began(600), up: 60_000 })), false);
  } finally { os.uptime = uptime; }
});

test('an end that is written while we look is an end, and no answer that broke off', () => {
  const back = used(room()); const { kill } = process;
  try {
    const id = newChatIn('/p', 'Hi'); const dir = path.join(process.env.OPENFACTORY_HOME, 'chats', id);
    write(path.join(dir, '1.json'), JSON.stringify({ text: 'Hi', account: 'c', agent: 'codex', up: os.uptime(), began: new Date(Date.now() - 9000).toISOString() }));
    write(path.join(dir, '1.out'), ''); write(path.join(dir, '1.pid'), '4000000');
    process.kill = () => { write(path.join(dir, '1.out'), `${JSON.stringify({ type: 'turn.completed' })}\n`); throw Object.assign(new Error('gone'), { code: 'ESRCH' }); };
    const [t] = chatOf(id).turns;
    assert.deepEqual([t.done, t.running, t.error], [true, false, null]);
  } finally { process.kill = kill; back(); }
});

test('on Windows one is ended, gone, or could not be told, and only one that is gone counts as cut off', () => {
  const did = []; const asks = (stdout) => (file, args) => { did.push(`${path.win32.basename(file)} ${args.join(' ')}`); return { stdout }; };
  const ends = (stdout) => { did.length = 0; return [endOnWindows(12, { began: at(5) }, asks(stdout)), did.some((f) => /taskkill/.test(f))]; };
  assert.deepEqual(ends(`${now - 5 * MIN + 900}\r\n`), [true, true]);
  assert.match(did[0], /ToUnixTimeMilliseconds/); // a number reads the same in every country
  for (const other of [String(now - MIN), 'none\r\n']) assert.deepEqual(ends(other), [false, false]);
  for (const silent of ['', undefined, null, 'Zugriff verweigert', '26.12.2026 12:00:00']) assert.deepEqual(ends(silent), [null, false]);
  const back = used(room());
  try {
    const id = newChatIn('/p', 'Hi'); const dir = path.join(process.env.OPENFACTORY_HOME, 'chats', id);
    const c = { id, turns: [turn({ n: 1, pid: 12, ...running })] };
    const after = (how) => { assert.equal(stopChat(c, () => how), how); return fs.readdirSync(dir).filter((x) => x.startsWith('1.')); };
    assert.deepEqual([after(null), after(false), after(true)], [[], ['1.gone'], ['1.gone', '1.stop']]);
  } finally { back(); }
});

test('what a stopped answer left holds every message back for 15 seconds, then no more, and is not asked for again', posix, async () => {
  const back = used(room());
  // Its first process is gone and what it started runs on, as in a container where nobody clears away what ended.
  const leader = spawn('/bin/sh', ['-c', 'sleep 600 & exit 0'], { detached: true, stdio: 'ignore' });
  await new Promise((r) => leader.on('exit', r));
  try {
    const id = newChatIn(os.tmpdir(), 'Hi'); const dir = path.join(process.env.OPENFACTORY_HOME, 'chats', id);
    write(path.join(dir, '1.json'), JSON.stringify({ text: 'Hi', account: 'c', agent: 'codex', up: os.uptime(), began: new Date().toISOString() }));
    write(path.join(dir, '1.out'), ''); write(path.join(dir, '1.pid'), String(leader.pid)); write(path.join(dir, '1.stop'), '');
    waitIn(id, { text: 'for later', account: 'c' });
    const to = { name: 'c', agent: 'codex', title: 'c', env: {} }; const how = { file: '/nowhere/codex', env: {} };
    assert.deepEqual([chatOf(id).turns[0].running, chatOf(id).turns[0].lingers, leaves(chatOf(id))], [false, true, false]);
    for (const handed of [false, true]) assert.throws(() => send(id, to, 'more', { ...how, handed }), /just being ended/);
    assert.throws(() => sendWait(id, chatOf(id).waits[0], () => assert.fail('sent')), /just being ended/);
    assert.equal(chatOf(id).waits[0].why, undefined);
    const t = Date.now() / 1000 - 16; fs.utimesSync(path.join(dir, '1.stop'), t, t);
    const asked = path.join(process.env.OPENFACTORY_HOME, 'asked');
    withPath({ ps: `echo x >> '${asked}'` }, () => { for (let i = 0; i < 3; i += 1) assert.equal(chatOf(id).turns[0].lingers, false); });
    assert.equal(fs.existsSync(asked), false);
    assert.equal(leaves(chatOf(id)), true);
    assert.equal(send(id, to, 'more', how), 2);
    assert.equal(leaves(chatOf(id)), false); // said once
  } finally { process.kill(-leader.pid, 'SIGKILL'); back(); }
});

test('the screen says once that something may still run, when the next message goes', posix, () => open({ claude: 'in' }, { fresh: false }, async (s, { calls, top }) => {
  await s.until(/✻ Claude/);
  await s.type('slow'); await s.key(ENTER); await s.until(/at work/);
  await waitFor(() => calls().length === 1, 'the first call'); // stopped before that, it is never written down
  const [{ id }] = chats(); const dir = path.join(process.env.OPENFACTORY_HOME, 'chats', id);
  await s.key('\x18'); await s.until(/! You stopped it/);
  const leader = spawn('/bin/sh', ['-c', 'sleep 600 & exit 0'], { detached: true, stdio: 'ignore', cwd: top });
  await new Promise((r) => leader.on('exit', r));
  try {
    write(path.join(dir, '1.pid'), String(leader.pid)); write(path.join(dir, '1.stop'), '');
    await s.type('go on'); await s.key(ENTER);
    await s.until(/just being ended[^]*❯ go on▏/);
    const t = Date.now() / 1000 - 16; fs.utimesSync(path.join(dir, '1.stop'), t, t);
    await new Promise((r) => setTimeout(r, 200)); await s.key(ENTER);
    await s.until(/Something the last answer started may still run/); await s.until(/Done\./);
    assert.equal(calls().length, 2);
    await s.type('once more'); await s.key(ENTER);
    await s.until(/once more[^]*Done\./);
    assert.doesNotMatch(s.text(), /may still run/);
  } finally { process.kill(-leader.pid, 'SIGKILL'); }
}));

test('one handover goes on at a time, from the list and from a chat', posix, () => open({ claude: 'in', codex: 'in' }, { fresh: false }, async (s, { calls, top }) => {
  await s.until(/✻ Claude[^]*⬡ ChatGPT/);
  await s.type('first'); await s.key(ENTER); await s.until(/Done\./);
  await s.key('\x14'); await s.until(/Finished lately, 1/); await s.key('t'); await s.until(/What do you want to do/);
  await s.type('hang helper'); await s.key(ENTER); await s.until(/npm test/);
  // Something it started stays for as long as this test looks. It is there before the stop begins, which may be over quickly.
  const left = spawn('/bin/sh', ['-c', 'sleep 600 & exit 0'], { detached: true, stdio: 'ignore', cwd: top }); await new Promise((r) => left.on('exit', r));
  await s.key('\x07'); await s.until(/It still runs/); await s.key(ENTER); await s.until(/Enter again stops/); await new Promise((r) => setTimeout(r, 300)); await s.key(ENTER);
  await s.until(/wait a hand over is still under way/);
  // Put in place whole: the product never replaces this file, so it may look at any moment.
  const its = path.join(process.env.OPENFACTORY_HOME, 'chats', chats().find((c) => c.title === 'hang helper').id, '1.pid'); write(`${its}.new`, String(left.pid)); fs.renameSync(`${its}.new`, its);
  // What is left holds the handover back for 15 seconds from the stop. That time never runs out here, so only its end lets the other one go on.
  const fresh = setInterval(() => { try { fs.utimesSync(its.replace(/pid$/, 'stop'), new Date(), new Date()); } catch { /* not there yet, or gone with the test */ } }, 500).unref();
  await s.key('\x14'); await s.until(/Finished lately, 2/); await s.key('\x1b[B'); await s.until(/▸.*first/);
  await s.key('g');
  assert.match(s.text(), /Every agent, in your chats[^]*wait a hand over is still under way/);
  await s.key(ENTER); await s.until(/❯ first +\n/); await s.key('\x07');
  assert.doesNotMatch(s.text(), /Who goes on with this/);
  assert.match(s.text(), /still under way/);
  process.kill(-left.pid, 'SIGKILL');
  await waitFor(() => calls().length >= 3, 'the third call').finally(() => clearInterval(fresh));
  assert.deepEqual(calls().map((c) => c.me), ['claude', 'claude', 'codex']);
  assert.match(calls()[2].told, /hang helper/);
  await s.until(/^(?![^]*still under way)/);
}));

test('a waiting message never goes out in the middle of a handover', posix, () => open({ claude: 'in', codex: 'in' }, { fresh: false }, async (s, { calls }) => {
  await s.until(/✻ Claude[^]*⬡ ChatGPT/);
  await s.type('polite'); await s.key(ENTER); await s.until(/at work/);
  await s.type('for later'); await s.key(ENTER); await s.until(/Waiting, sent when it is done/);
  await s.key('\x07'); await s.until(/It still runs/); await s.key(ENTER); await s.until(/Enter again stops/); await new Promise((r) => setTimeout(r, 300)); await s.key(ENTER);
  await s.until(/It finished by itself meanwhile, so nothing was handed over/);
  // Then it goes as it would have without all this.
  await s.until(/❯ for later[^]*Done\./);
  assert.deepEqual(calls().map((c) => c.me), ['claude', 'claude']);
}));

test('a computer that slept while this was closed makes nobody quiet', posix, () => {
  assert.equal(withPath({ sysctl: 'echo "{ sec = 1798002895, usec = 5 } Wed Dec 23"' }, () => wokeAt('darwin')), 1_798_002_895_000);
  assert.deepEqual([withPath({}, () => wokeAt('darwin')), wokeAt('linux')], [0, 0]);
});

// Cause C: the list acts on the agent the person sees and means.
const many = (n, more = {}) => ({ now, factories: [], accounts: [], view: 'doing', at: 0, line: 0, from: 0, tick: 0, status: {}, chats: Array.from({ length: n }, (_, i) => chat(`c${i}`, { ...running, sign: now, last: 'npm test', began: at(i + 1) })), ...more });

test('the chosen agent is always in sight, and stays the same one from the first moment', () => {
  const dims = { width: 80, height: 24 }; const high = 16;
  let state = settle(many(20));
  assert.equal(state.on, 'chat:c0');
  for (const key of ['space', 'space', 'b', 'space', 'space', 'space']) {
    const lines = choices(state); const all = page(state, 80, 24);
    state = settle({ ...press(state, key, { high, long: all.length, top: topOf(state, all, high), lines }), on: undefined });
    assert.match(frame(state, dims).map(plain).join('\n'), new RegExp(`▸.*Chat ${state.on.slice(5)} `));
  }
  assert.equal(state.on, 'chat:c19');
  // One that was empty before, and then a newer agent comes in above.
  state = settle({ ...settle(many(0)), chats: many(2).chats });
  state = settle({ ...state, chats: [...state.chats, chat('new', { ...running, sign: now, began: at(0) })] });
  assert.deepEqual([state.on, state.line], ['chat:c0', 1]);
});

test('a second x stops only the agent the first one was for, by name, and the menu keeps its letters away', () => {
  let state = settle(many(3)); const lines = choices(state);
  state = settle(press(state, 'x', { lines }));
  assert.match(frame(state, { width: 132, height: 38 }).map(plain).join('\n'), /x again stops Chat c0/);
  assert.deepEqual(press(state, 'x', { lines }).act, { halt: { chat: 'c0', n: 1 } });
  // It ended meanwhile, so another one stands in its place.
  const later = settle({ ...state, chats: state.chats.slice(1) });
  assert.doesNotMatch(frame(later, { width: 132, height: 38 }).map(plain).join('\n'), /again stops/);
  assert.equal(press(later, 'x', { lines: choices(later) }).act, undefined);
  for (const key of ['x', 'g', 'space', 'b']) { const side = { ...state, sure: undefined, side: true }; assert.deepEqual(press(side, key, { lines }), press(side, 'left', { lines })); }
});

test('text with many lines stays in its row, on every page', () => {
  const evil = 'cat <<EOF\n\tone\r\ntwo\u2028three\nEOF';
  const c = [chat('n', { wants: [{ what: evil, rule: 'Bash(x)' }] }, evil), chat('q', { ...running, sign: now - 9 * MIN, last: evil, items: [{ kind: 'did', what: evil, state: 'running' }] }, evil)];
  const tasks = [task('t', { speaks: 'codex' }, { at: '/none', task: evil })];
  const base = { ...NOTHING, at: now, pace: null, apart: { needs: [{ who: evil, what: evil, since: null }], live: true, working: [{ id: 's', agent: 'claude-code', who: evil, what: evil, since: at(3) }], rests: [] } };
  const state = { now, factories: [{ name: evil, folder: '/one' }], status: { '/one': withTasks(base, tasks, '/one') }, accounts: [], chats: c, at: 0, line: 0 };
  try {
    for (const depth of [0, 24]) { setDepth(depth); for (const more of [{ view: 'doing' }, { view: 'home', writing: false, wish: {} }, { view: 'chats' }, { view: 'chat', chat: 'n', draft: '' }, { view: 'chat', chat: 'q', draft: '' }, { view: undefined }, { at: 1, tab: 0 }, { at: 1, tab: 2 }, { view: 'home', find: { words: '', at: 0 } }]) for (const [width, height] of [[80, 24], [132, 38]]) {
      const out = frame({ ...state, ...more }, { width, height });
      assert.equal(out.length, height);
      for (const l of out) { assert.doesNotMatch(plain(l), /[\n\t\r\u2028]/); assert.ok(size(l) <= width); }
    } }
  } finally { setDepth(0); }
});

test('a finished tab opens its factory and chooses nobody else', () => {
  const base = { ...NOTHING, at: now, apart: { needs: [], live: true, working: [{ id: 'busy', agent: 'claude-code', who: 'other', what: 'main', since: at(3) }], rests: [{ id: 'old', agent: 'claude-code', who: 'lead', what: 'main', since: at(9), why: 'Its answer is there' }] } };
  const state = settle({ now, factories: [{ name: 'one', folder: '/one' }], status: { '/one': withTasks(base, [], '/one') }, accounts: [], chats: [], view: 'doing', at: 0, line: 1, on: 'tab:old' });
  let there = settle({ ...press(state, 'return', { lines: choices(state) }), on: undefined }, true);
  assert.deepEqual([there.at, there.tab, there.on, there.line], [1, 2, undefined, -1]);
  assert.equal(press(there, 'return', { lines: choices(there) }).open, null);
  assert.doesNotMatch(frame(there, { width: 80, height: 24 }).map(plain).join('\n'), /▸/);
  there = settle(press(there, 'down', { lines: choices(there) }), true);
  assert.equal(there.line, 0);
});

test('a question waits until it is answered, and what broke off until it was seen', () => {
  const kinds = (more) => doing(many(0, { chats: [chat('a', { began: at(9000), sign: now - 9000 * MIN, tracked: true, ...more })] })).map((e) => e.kind);
  assert.deepEqual(kinds(said('Red or blue?')), ['needs']);
  assert.deepEqual(kinds({ wants: [{ what: 'npm test' }] }), ['needs']);
  assert.deepEqual(kinds({ ...said('Red or blue?'), tracked: false }), []);
  assert.deepEqual(kinds({ done: false, error: 'No room left' }), ['needs']);
  assert.deepEqual(kinds({ done: false, error: 'No room left', seen: true }), []);
  assert.deepEqual(kinds({ done: false, error: 'No room left', seen: true, sign: now - MIN }), ['done']);
});

test('an error leaves the count once its chat was on the screen', posix, () => open({ claude: 'in' }, { fresh: false }, async (s, { over }) => {
  await s.until(/✻ Claude/);
  await s.type('slow break'); await s.key(ENTER); await s.until(/at work/);
  await s.key('\x14'); await s.until(/At work, 1/); over('slow break'); await s.until(/Needs you, 1[^]*It broke off: It broke/); await s.until(/● 1 for you/);
  await s.key(ENTER); await s.until(/! It broke/);
  await s.until(/^(?![^]*for you)/);
}));
