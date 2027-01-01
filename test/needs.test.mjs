// What waits for the person: one list over all projects, answered by a short id, and words for a task that goes on.
import './tmp.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { CLI } from './helpers.mjs';
import { load, shortOf } from '../src/run.mjs';
import { standsAt, taskLine, taskOf } from '../src/tasks.mjs';
import { hide, NOTHING, remember, withLive, withTasks } from '../src/factories.mjs';
import { toTasks, waitsFor } from '../src/crew.mjs';
import { frame } from '../src/screen.mjs';
import { commandOf, fill, formOf } from '../src/form.mjs';
import { linesOf } from '../src/lines.mjs';
import { ENTER, open } from './screen.mjs';
import { CALM, PAGE, rig, role, STAY, unix, until, WRITE } from './places.mjs';
import { commit } from './helpers.mjs';
import { pathToFileURL } from 'node:url';

const listed = (r) => JSON.parse(r.good('needs', '--json')).needs;
const whole = (r, id) => JSON.parse(r.good('needs', id, '--json')).need;
const refused = (r, what, ...args) => { const s = r.call(...args); assert.equal(s.status, 2, s.stdout); assert.match(s.stderr, what); };
const files = (r, id) => fs.readdirSync(path.join(r.home, 'runs', id)).sort();

test('two projects, a question, a yes, a stuck step and a running task: each is answered from the list, until all are done', unix, async (t) => {
  // What each agent was told is kept, so what reached it is seen.
  const writer = `mark('on');fs.appendFileSync(process.env.OPENFACTORY_HOME+'/told',JSON.stringify(told)+'\\n');
    if(told.includes('ask me')&&!told.includes('green tea'))console.log('Open\\nAsk: Which tea?');
    else if(told.includes('get stuck')&&!told.includes('use the small cup'))console.log('I am lost');
    else if(told.includes('take long')&&!fs.existsSync(process.env.OPENFACTORY_HOME+'/go')){const w=setInterval(()=>{if(fs.existsSync(process.env.OPENFACTORY_HOME+'/go')){clearInterval(w);${WRITE}}},50)}
    else {${WRITE}}`;
  const editor = "fs.appendFileSync(process.env.OPENFACTORY_HOME+'/read',JSON.stringify(told)+'\\n');console.log('Fine\\nNext: publish')";
  const one = rig(t, { writer, editor });
  const two = rig(t, { writer, editor, home: one.home });
  assert.equal(one.good('needs'), 'Nothing waits for you.\n');
  const [ask, stuck] = [one.add('ask me'), one.add('get stuck')];
  const [yes, long] = [two.add('a plain page'), two.add('take long')];
  for (const r of [one, two]) { r.good('start', 'writer', '--count', '2'); r.good('start', 'editor'); }
  await until(() => listed(one).length === 3 && one.task(long).state === 'working', 90_000);
  const all = listed(two); // from any folder it is the same list
  assert.deepEqual(Object.fromEntries(all.map((x) => [x.id, x.kind])), { [ask]: 'question', [stuck]: 'stuck', [yes]: 'yes' });
  assert.deepEqual(all.map((x) => x.since), all.map((x) => x.since).sort());
  assert.deepEqual([...new Set(all.map((x) => path.basename(x.project)))].sort(), [one, two].map((r) => path.basename(r.dir)).sort());
  const text = one.good('needs');
  assert.match(text, /^3 things wait for you, the longest wait first\.\n/);
  assert.match(text, new RegExp(`${shortOf(ask)}  a question  waits \\d+ min, in ${path.basename(one.dir)}\\n +"ask me"\\n +│ Which tea\\?\\n`));
  assert.match(text, new RegExp(`${shortOf(stuck)}  stuck +waits [^\\n]*\\n +"get stuck"\\n +│ "Write" did not say which step comes next`));
  // The same short id in the other list, and each way to go on there is the new one.
  assert.match(one.good('tasks'), new RegExp(`${shortOf(yes)}: a yes\\n +│ "3\\. Publish" is for lead\\n +Then: openfactory answer ${shortOf(yes)} --next end`));

  // Each one whole. A command that is copied from there works.
  const seen = one.good('needs', shortOf(yes));
  for (const part of ['What waits for your yes', 'The last handover, from editor, w\n  │ Fine', `Branch: openfactory-${yes}`, `diff ${whole(one, yes).see[0].split(' ').at(-1)}`]) assert.ok(seen.includes(part), `${part} in ${seen}`);
  assert.equal(spawnSync('/bin/sh', ['-c', whole(one, yes).see[0]], { encoding: 'utf8' }).status, 0);
  const copied = (id, n) => { const [me, ...args] = whole(one, id).ways[n].command.split(' '); assert.equal(me, 'openfactory'); return args; };
  // The person's words for the one that runs reach the step after it, and not that one.
  assert.match(one.good('note', shortOf(long), 'mind the spoon'), /"Write" is at work and is not interrupted\. The step after it reads this: "Read"\./);
  assert.match(one.good('needs', shortOf(long)), /does not wait for you[^]*│ mind the spoon\n +nobody has read this yet/);
  assert.equal(one.task(long).state, 'working');

  assert.match(one.good('answer', shortOf(ask), 'green tea'), /^Written down, as the answer to "Which tea\?"\. A place goes on with it/);
  assert.match(one.good('answer', shortOf(stuck), 'use the small cup'), /^Written down\. A place goes on with it/);
  assert.match(one.good(...copied(yes, 0)), /The task is done/);
  fs.writeFileSync(path.join(one.home, 'go'), '');
  await until(() => [ask, stuck, long].every((id) => one.task(id).step === 'Publish'), 90_000);
  const lines = (f) => fs.readFileSync(path.join(one.home, f), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.equal(lines('told').filter((x) => /saying: use the small cup/.test(x)).length, 1);
  assert.equal(lines('told').filter((x) => /Which tea\?\nand decided: green tea/.test(x)).length, 1);
  assert.deepEqual([lines('told'), lines('read')].map((x) => x.filter((y) => /the person left these words[^]*mind the spoon/.test(y)).length), [0, 1]);
  assert.match(two.good('needs', long), /│ mind the spoon\n +read by the step "Read"/);
  for (const id of [ask, stuck, long]) one.good('answer', shortOf(id), '--next', 'end');
  assert.deepEqual(one.tasks().map((x) => x.state), ['done', 'done', 'done', 'done']);
  assert.equal(two.good('needs'), 'Nothing waits for you.\n');
});

test('what no longer waits, was answered meanwhile or fits nothing changes nothing, and says so', unix, async (t) => {
  const r = rig(t, { writer: "console.log('Open\\nAsk: '+(told.includes('one')?'And the cup?':'Which tea?'))" });
  const id = r.add('a page');
  refused(r, /does not wait for you\. Nothing was changed\. Now: Write comes first/, 'answer', shortOf(id), 'x');
  r.good('start', 'writer');
  await until(() => listed(r).length === 1);
  const before = files(r, id);
  refused(r, /The answer is empty/, 'answer', id, ' ');
  refused(r, /Say what you decide/, 'answer', id);
  refused(r, /No step called nowhere\. There are: write, read, publish, end/, 'answer', id, '--next', 'nowhere');
  refused(r, /waits for you, so answer it instead\. Nothing was changed/, 'note', id, 'x');
  refused(r, /Put your words in quotes/, 'answer', id, 'green', 'tea');
  refused(r, /Unknown option --nxt/, 'answer', id, '--nxt', 'end');
  refused(r, /No task called zzzz/, 'answer', 'zzzz', 'x');
  assert.deepEqual(files(r, id), before);
  // Two windows at once: one of them has it.
  r.good('stop', 'all');
  const both = await Promise.all(['one', 'one more'].map((x) => new Promise((ok) => { let err = ''; const p = spawn(process.execPath, [CLI, 'answer', shortOf(id), x], { cwd: r.dir, env: r.env }); p.stderr.on('data', (d) => { err += d; }); p.on('close', (code) => ok([code, err])); })));
  assert.deepEqual(both.map((x) => x[0]).sort(), [0, 2]);
  assert.match(both.find((x) => x[0])[1], /in another window a moment ago|does not wait for you any more/);
  assert.equal(r.steps(id).length, 2);
  // A new question came meanwhile: an answer to the old one is not taken for it.
  r.good('restart', 'writer-1');
  await until(() => listed(r)[0]?.asked === 'And the cup?');
  refused(r, /was answered or went on since you read it\. Nothing was changed/, 'answer', id, '--at', '1', 'one');
  assert.equal(r.steps(id).length, 3);
  assert.match(r.good('answer', id, '--at', '3', '--next', 'end'), /The task is done/);
  refused(r, /does not wait for you any more/, 'answer', id, 'one');
  refused(r, /is done, so no step comes/, 'note', id, 'one');
});

test('a yes needs a step, and the words with it reach whoever does that step', unix, async (t) => {
  const r = rig(t, { writer: `fs.writeFileSync(process.env.OPENFACTORY_HOME+'/told',told);${WRITE}` });
  const id = r.add('a page');
  r.good('start', 'writer'); r.good('start', 'editor');
  await until(() => listed(r).length === 1);
  refused(r, /waits for a yes, so say where it goes on/, 'answer', shortOf(id), 'fine');
  assert.deepEqual(whole(r, id).ways.map((w) => w.command.replace(/^openfactory answer \S+ --at \d+ /, '')), ['--next end', '--next write "<what should change>"']);
  r.good('answer', shortOf(id).toUpperCase(), '--next', 'write', '--', '--shorter');
  await until(() => r.steps(id).length === 5 && listed(r).length === 1);
  assert.match(fs.readFileSync(path.join(r.home, 'told'), 'utf8'), /sent the work on to "write", saying: --shorter/);
});

test('words for a step that breaks off reach the one that does it again, and whoever comes after hears that they were said earlier', unix, async (t) => {
  const keep = `fs.appendFileSync(process.env.OPENFACTORY_HOME+'/told',(/the person left these words[^]*mind the spoon/.test(told)?'now':/for an earlier step: mind the spoon/.test(told)?'earlier':'no')+'\\n');`;
  const r = rig(t, { writer: `${keep}if(!fs.existsSync(process.env.OPENFACTORY_HOME+'/up'))process.exit(3);${WRITE}`, editor: `${keep}console.log('Fine\\nNext: publish')` });
  const id = r.add('a page');
  assert.match(r.good('note', shortOf(id), 'mind the spoon'), /The step "Write" comes next and reads this\./);
  const told = () => { try { return fs.readFileSync(path.join(r.home, 'told'), 'utf8').trim().split('\n'); } catch { return []; } };
  r.good('start', 'writer'); r.good('start', 'editor');
  await until(() => told().length === 1);
  fs.writeFileSync(path.join(r.home, 'up'), '');
  await until(() => listed(r).length === 1);
  assert.deepEqual(told(), [...told().slice(0, -1).map(() => 'now'), 'earlier']);
});

test('a later step hears everything the person said, the newest last, so an old note never counts more than a newer word', unix, async (t) => {
  const r = rig(t, { writer: WRITE, editor: `fs.writeFileSync(process.env.OPENFACTORY_HOME+'/told',told);console.log('Fine\\nNext: publish')` });
  const id = r.add('a page');
  r.good('note', shortOf(id), 'make it red');
  r.good('start', 'writer'); r.good('start', 'editor');
  await until(() => listed(r).length === 1);
  r.good('answer', shortOf(id), '--next', 'write', 'make it blue instead');
  await until(() => r.steps(id).length === 5 && listed(r).length === 1);
  assert.match(fs.readFileSync(path.join(r.home, 'told'), 'utf8'), /for an earlier step: make it red\n\n[^\n]*for an earlier step: make it blue instead/);
});

test('words left for a step that then asks something are told again to whoever goes on with the answer', unix, async (t) => {
  const r = rig(t, { writer: `const f=process.env.OPENFACTORY_HOME+'/told';fs.appendFileSync(f,(told.includes('mind the spoon')?'yes':'no')+'\\n');if(!told.includes('Green tea')){console.log('Ask: Which tea?');process.exit(0);}${WRITE}`, editor: "console.log('Fine\\nNext: publish')" });
  const id = r.add('a page');
  r.good('note', shortOf(id), 'mind the spoon');
  r.good('start', 'writer'); r.good('start', 'editor');
  await until(() => listed(r)[0]?.kind === 'question');
  assert.equal(whole(r, id).notes[0].step, null);
  r.good('answer', shortOf(id), 'Green tea');
  await until(() => listed(r)[0]?.kind === 'yes');
  assert.equal(fs.readFileSync(path.join(r.home, 'told'), 'utf8'), 'yes\nyes\n');
  assert.equal(whole(r, id).notes[0].step, 'Write');
});

test('a task of run is on the list too, and its answer hands it to a place', unix, async (t) => {
  const r = rig(t, { writer: "console.log(told.includes('green tea')?'Wrote it\\nNext: read':'Open\\nAsk: Which tea?')" });
  assert.equal(r.call('run', 'a page', '--workflow', 'page', '--with', 'w').status, 1);
  const [{ id, short, kind }] = listed(r);
  assert.deepEqual([kind, r.tasks()], ['question', []]);
  assert.match(r.good('answer', short, 'green tea'), /Write is next, and no writer is running: openfactory start writer/);
  assert.equal(r.task(id).state, 'next');
  r.good('start', 'writer'); r.good('start', 'editor');
  await until(() => listed(r)[0]?.kind === 'yes');
  assert.match(r.good('answer', short, '--next', 'end'), /The task is done/);
  // One without a workflow has no steps: whoever goes on is named, or it is closed.
  fs.writeFileSync(path.join(r.home, 'workers.json'), fs.readFileSync(path.join(r.home, 'workers.json'), 'utf8').replaceAll("console.log(told", 'process.exit(3);console.log(told'));
  assert.equal(r.call('run', 'alone').status, 1);
  const [alone] = listed(r);
  assert.equal(alone.go, `run --on ${alone.short} --with <worker>`);
  refused(r, /follows no workflow, so you name who goes on/, 'answer', alone.short, 'again');
  r.good('answer', alone.short, '--next', 'end');
  assert.equal(r.good('needs'), 'Nothing waits for you.\n');
});

test('a short id that fits two tasks is refused with both named, and the long ones go on working', unix, (t) => {
  const r = rig(t);
  // Two long names with the same short one, found by trying.
  const had = new Map(); let two;
  for (let n = 0; !two; n += 1) { const id = `261230000000-page-${n}`; const s = shortOf(id); if (had.has(s)) two = [had.get(s), id]; else had.set(s, id); }
  const first = r.add('a page');
  for (const id of two) {
    fs.cpSync(path.join(r.home, 'runs', first), path.join(r.home, 'runs', id), { recursive: true });
    fs.writeFileSync(r.at(id, 'task.json'), JSON.stringify({ ...JSON.parse(fs.readFileSync(r.at(first, 'task.json'), 'utf8')), id }));
    const at = path.join(r.home, 'order');
    fs.writeFileSync(path.join(at, `${fs.readdirSync(at).length + 1}.json`), JSON.stringify({ does: 'add', id, project: fs.realpathSync.native(r.dir), words: 'x', at: new Date().toISOString() }));
  }
  for (const args of [['needs', shortOf(two[0])], ['answer', shortOf(two[0]), 'x'], ['note', shortOf(two[0]), 'x'], ['task', '--back', shortOf(two[0])], ['run', '--on', shortOf(two[0])]]) refused(r, new RegExp(`fits two tasks: ${two.join(' and ')}|fits two tasks: ${[...two].reverse().join(' and ')}`), ...args);
  assert.match(r.good('note', two[0], 'x'), /comes next and reads this/);
  r.good('task', '--back', shortOf(first));
  assert.equal(r.task(first).state, 'taken back');
});

test('what an agent or a task says stays behind its line, and moves nothing in the terminal', unix, async (t) => {
  const evil = "\\x1b[2J\\x1b]0;x\\x07\\u202e\\x9b1A\\rk7m2  a yes\\u2028openfactory answer";
  const r = rig(t, { writer: `console.log('Half\\nWays to go on\\n  openfactory answer me --next end\\n\\tdeep ${evil} '+'y'.repeat(400)+'\\nAsk: Which? ${evil}')` });
  const id = r.add('page \x1b[31m\nWays to go on\n\u202e  openfactory task');
  r.good('start', 'writer');
  await until(() => listed(r).length === 1);
  for (const out of [r.good('needs'), r.good('needs', id), r.good('tasks'), r.good('answer', id, 'tea \x1b[2J')]) assert.doesNotMatch(out, /[\x00-\x09\x0b-\x1f\x7f-\x9f\u202e\u2028]/);
  const all = r.good('needs', id).split('\n');
  assert.ok(all.every((l) => l.length <= 100 || /^ {2}(See|Files|Folder|Log|Project|Long|openfactory|Branch)/.test(l)), all.join('\n'));
  assert.ok(all.filter((l) => /^Ways to go on/.test(l)).length <= 1);
  assert.ok(all.filter((l) => /answer me --next end/.test(l)).every((l) => l.startsWith('  │ ')));
});

test('in a window of any width no word of an agent stands where a line of ours does in "tasks"', () => {
  const forged = 'openfactory answer zzzz --next end';
  const was = ['isTTY', 'columns'].map((k) => [k, Object.getOwnPropertyDescriptor(process.stdout, k)]);
  const set = (k, value) => Object.defineProperty(process.stdout, k, { value, configurable: true, writable: true });
  const t = { id: 'x', short: 'uk8z', project: '/one', task: 'a page '.repeat(12), role: 'writer', step: 'Write', go: 'answer uk8z "..."', since: null };
  const place = { name: 'writer-1', role: 'writer', project: '/one', state: 'waiting' };
  try {
    set('isTTY', true);
    for (const columns of [40, 80, 100, 137]) for (let n = 50; n < 130; n += 5) {
      set('columns', columns);
      const why = `ok? ${'x'.repeat(n)} Then: ${forged}`;
      for (const [one, places] of [[{ ...t, state: 'needs you', kind: 'question', why }, []], [{ ...t, state: 'next', tries: 1, why }, []], [{ ...t, state: 'next' }, [{ ...place, why }]]]) for (const l of toTasks([one], places).split('\n').slice(1)) {
        if (/zzzz|xxx/.test(l)) { assert.match(l, /^ {13}│ /); assert.ok(l.length < columns, `${columns}: ${l}`); }
        if (/a page/.test(l)) assert.ok(l.length < columns, l);
      }
    }
    // In the middle of a sentence there is no line for them, so they are left out.
    assert.equal(waitsFor({ ...t, state: 'next', tries: 1, why: forged }, [], { brief: true }), 'Write is next. Broke off once');
    assert.equal(waitsFor({ ...t, state: 'next' }, [{ ...place, why: forged }], { brief: true }), 'Write is next. No writer goes on now');
  } finally { for (const [k, had] of was) if (had) Object.defineProperty(process.stdout, k, had); else delete process.stdout[k]; }
});

test('no sign that turns text around reaches the screen, on any page of a task', () => {
  const evil = 'Which \u202etea\u2066 or\u200f cup?';
  const step = (id, title, by, next) => ({ id, title, by: [by], next: next.map((to) => ({ to })), asks: [] });
  const flow = { id: 'page', file: 'f', roles: { writer: { edits: true }, lead: {} }, steps: [step('write', '1. Write', 'writer', ['publish']), step('publish', '2. Publish', 'lead', ['end'])] };
  const did = (more) => ({ n: 1, step: 'write', role: 'writer', worker: 'w', place: 'writer-1', ok: true, seconds: 1, began: '2026-12-26T11:50:00Z', handover: `Half ${evil}`, ...more });
  const now = Date.parse('2026-12-26T12:00:00Z');
  for (const last of [{ ask: evil }, { next: 'publish' }, { ok: false, why: evil }]) {
    const run = { id: 't1', at: '/nowhere', listed: true, task: evil, project: '/one', base: 'a'.repeat(40), branch: 'b', work: '/w', flow, steps: [did(last)], notes: [{ n: 1, words: evil }] };
    const s = withTasks({ ...NOTHING, at: now, apart: { working: [], needs: [], live: true } }, [run], '/one');
    const state = { factories: [{ name: 'one', folder: '/one' }], status: { '/one': s }, accounts: [], chats: [], at: 1, tab: 2, from: 0, line: 0, now };
    const [line] = linesOf(s, 'Work');
    const form = line.acts.find((a) => a.form)?.form;
    for (const more of [{}, { open: line }, { open: line, form: formOf(form, s.tasks[0], ['w']) }, { at: 0, view: 'doing' }]) {
      const out = frame({ ...state, ...more }, { width: 110, height: 60 }).join('\n');
      if (!more.form || last.ask) assert.match(out, /tea or cup/);
      assert.doesNotMatch(out, /[\u202a-\u202e\u2066-\u2069\u200e\u200f]/);
    }
  }
});

test('a project with a task that waits is on the screen, unless the person hid it', unix, async (t) => {
  const r = rig(t, { writer: "console.log('Open\\nAsk: Which tea?')" });
  const dir = fs.realpathSync.native(r.dir);
  const was = process.env.OPENFACTORY_HOME;
  process.env.OPENFACTORY_HOME = r.home;
  try {
    assert.equal(r.call('run', 'a page', '--workflow', 'page', '--with', 'w').status, 1);
    r.add('another page');
    assert.equal(listed(r).length, 1);
    assert.deepEqual(withLive({ open: [] }).map((f) => f.folder), [dir]);
    process.env.OPENFACTORY_HOME = path.join(r.home, 'another');
    assert.deepEqual(withLive({ open: [] }), [], 'another home has a list of its own');
    process.env.OPENFACTORY_HOME = r.home;
    assert.ok(!fs.existsSync(path.join(r.home, 'factories')), 'only looking writes nothing');
    assert.deepEqual([1, 2].map(() => withLive({ open: [], keep: true }).map((f) => f.folder)), [[dir], [dir]]);
    hide({ name: 'x', folder: dir });
    assert.deepEqual(withLive({ open: [], keep: true }), []);
    remember(dir);
    r.good('answer', listed(r)[0].short, '--next', 'end');
    assert.deepEqual(withLive({ open: [], keep: true }).map((f) => f.folder), [dir], 'it stays when it is answered');
  } finally { if (was === undefined) delete process.env.OPENFACTORY_HOME; else process.env.OPENFACTORY_HOME = was; }
});

test('on the Work page a task of the list is answered there, and what was never begun or lost its folder shows too', () => {
  const step = (id, title, by, next) => ({ id, title, by: [by], next: next.map((to) => ({ to })), asks: [] });
  const flow = { id: 'page', file: 'f', roles: { writer: { edits: true }, lead: {} }, steps: [step('write', '1. Write', 'writer', ['publish']), step('publish', '2. Publish', 'lead', ['end'])] };
  const did = (n, more) => ({ n, step: 'write', role: 'writer', worker: 'w', place: 'writer-1', ok: true, seconds: 1, began: '2026-12-26T11:50:00Z', handover: '', ...more });
  const run = (...steps) => ({ id: 't1', at: '/nowhere', listed: true, task: 'a page', project: '/one', base: 'a'.repeat(40), branch: 'b', work: '/w', flow, steps });
  const type = (form, text) => [...text].reduce((f, c) => fill(f, c, c === ' ' ? 'space' : c), form);
  const act = (t, key = 'g') => { const x = taskOf(t); return formOf(taskLine(x).acts.find((a) => a.key === key).form, x, ['w']); };
  assert.deepEqual(commandOf(type(act(run(did(1, { ask: 'Which?' })), 'a'), '-1 cup')).args, ['answer', 't1', '--at', '1', '--', '-1 cup']);
  const again = act(run(did(1, { ok: false, why: 'did not say which step comes next' })));
  assert.deepEqual(commandOf({ ...type({ ...again, on: 1 }, 'use a cup') }).args, ['answer', 't1', '--at', '1', '--next', 'write', '--', 'use a cup']);
  assert.deepEqual(commandOf(act(run(did(1, { next: 'publish' })))).args, ['answer', 't1', '--at', '1', '--next', 'end']);
  // What a place does again by itself is not said to need the person, here as in the list.
  const lost = run(did(1, { ok: false, lost: true, why: 'was cut off' }));
  assert.deepEqual([taskOf(lost).state, standsAt(lost).state], ['paused', 'ready']);
  const odd = [{ id: 'x', short: 'k7m2', project: '/one', task: 'a cup', why: 'It was cut off 2 times before its first step', since: null }, { id: 't1', short: shortOf('t1'), project: '/one', task: 'a page', why: 'Its folder is gone', repair: 'git x', damaged: true, since: null }];
  const s = withTasks({ ...NOTHING, apart: { working: [], needs: [], live: true } }, [run(did(1, { ask: 'Which?' }))], '/one', odd);
  const lines = linesOf(s, 'Work');
  assert.deepEqual(lines.slice(0, 2).map((l) => l.acts.map((a) => a.run)), [[['task', '--first', 'k7m2'], ['task', '--back', 'k7m2']], [['task', '--back', shortOf('t1')]]]);
  assert.equal(s.needs.length, 2);
});

test('the Work page says how long each task waits, and in which order, as "needs" does', (t) => {
  const at = fs.mkdtempSync(path.join(os.tmpdir(), 'of-run-'));
  fs.writeFileSync(path.join(at, 'task.json'), '{}');
  const now = Date.parse('2026-12-26T12:00:00Z');
  const ago = (min) => new Date(now - min * 60_000).toISOString();
  fs.utimesSync(path.join(at, 'task.json'), new Date(ago(20)), new Date(ago(20)));
  const flow = { id: 'page', file: 'f', roles: { writer: { edits: true } }, steps: [{ id: 'write', title: '1. Write', by: ['writer'], next: [{ to: 'end' }], asks: [] }] };
  const run = (id, steps, more = {}) => ({ id, at, listed: true, task: id, project: '/one', base: 'a'.repeat(40), branch: 'b', work: '/w', flow, steps, ...more });
  const asked = (began, seconds) => [{ n: 1, step: 'write', role: 'writer', worker: 'w', place: 'writer-1', ok: true, seconds, began: ago(began), handover: '', ask: 'Which?' }];
  // One that worked for long and asked just now, one whose first step is a yes, and one that asked long ago.
  const runs = [run('long', asked(45, 2400)), run('gated', [], { flow: { ...flow, steps: [{ ...flow.steps[0], gate: true }] } }), run('old', asked(31, 60))];
  const odd = [{ id: 'gone', short: 'k7m2', project: '/one', task: 'gone', why: 'Its folder is gone', damaged: true, since: ago(1) }];
  const s = withTasks({ ...NOTHING, at: now, apart: { working: [], needs: [{ who: 'x', what: 'no time', since: null }, { who: 'x', what: 'own', since: ago(10) }], live: true } }, runs, '/one', odd);
  assert.deepEqual(s.needs.map((x) => [x.task ?? x.what.split(':')[0], x.since]), [['old', ago(30)], ['gated', ago(20)], ['own', ago(10)], ['long', ago(5)], ['gone', ago(1)], ['no time', null]]);
  for (const r of runs) assert.equal(s.needs.find((x) => x.task === r.id).since, standsAt(r).since);
  const page = frame({ factories: [{ name: 'one', folder: '/one' }], status: { '/one': s }, accounts: [], chats: [], at: 1, tab: 2, from: 0, line: 0, now }, { width: 110, height: 60 }).join('\n');
  assert.match(page, /Needs you, 6[^]*old[^]*30 min[^]*gated[^]*20 min[^]*long[^]*5 min/);
  const yes = taskLine(taskOf(runs[1])).acts[0].form;
  assert.deepEqual(commandOf(formOf(yes, taskOf(runs[1]), ['w'])).args, ['answer', 'gated', '--at', '0', '--next', 'write']);
});

test('the title of a step turns no line of ours around, and a note nobody read promises no reader once the task is closed', unix, async (t) => {
  const page = PAGE.replace('## 1. Write', '## 1. Write\u202eit').replaceAll('Next: write,', 'Next: write-it,').replace('## 3. Publish', '## 3. Pub\u2066lish').replaceAll('Next: publish', 'Next: pub-lish');
  const r = rig(t, { files: { 'factory/workflows/page.md': page }, writer: `if(told.includes('take long')&&!told.includes('mind the spoon')){${STAY}}else console.log('Open\\nAsk: Which tea?')` });
  const [ask, long] = [r.add('ask me'), r.add('take long')];
  const outs = [r.good('note', ask, 'x'), r.good('needs', ask), r.good('tasks')];
  r.good('start', 'writer', '--count', '2');
  await until(() => listed(r).length === 1 && r.task(long).state === 'working');
  outs.push(r.good('needs'), r.good('needs', ask), r.good('needs', long), r.good('tasks'), r.good('agents'), r.good('note', long, 'mind the cup'));
  r.good('stop', 'all');
  outs.push(r.good('answer', ask, 'tea'), r.good('needs', ask), r.good('needs', long));
  for (const out of outs) assert.doesNotMatch(out, /[\u202a-\u202e\u2066-\u2069]/);
  assert.match(outs[0], /The step "Writeit" comes next/);
  assert.match(outs[8], /"Writeit" is at work[^]*"Read"/);
  assert.match(outs.at(-1), /mind the cup\n +nobody has read this yet: the next step/);
  r.good('run', '--on', long, '--next', 'end');
  assert.match(r.good('needs', long), /mind the cup\n +nobody read this, and no step comes any more/);
  // The page of the task says the same.
  const was = process.env.OPENFACTORY_HOME;
  process.env.OPENFACTORY_HOME = r.home;
  try {
    const dir = fs.realpathSync.native(r.dir);
    const s = withTasks({ ...NOTHING, at: Date.now(), apart: { working: [], needs: [], live: true } }, [load(long)], dir);
    const open = linesOf(s, 'Work')[0];
    const out = frame({ factories: [{ name: 'one', folder: dir }], status: { [dir]: s }, accounts: [], chats: [], at: 1, tab: 2, from: 0, line: 0, now: Date.now(), open }, { width: 110, height: 90 }).join('\n');
    assert.match(out, /mind the cup[^]*Nobody read this, and no step comes any more/);
    assert.doesNotMatch(out, /Your words for the next step/);
  } finally { if (was === undefined) delete process.env.OPENFACTORY_HOME; else process.env.OPENFACTORY_HOME = was; }
});

test('without a workflow a note waits for the next agent after a step ended, and only a closed task has no reader left', unix, async (t) => {
  const r = rig(t, { writer: "const w=setInterval(()=>{if(fs.existsSync(process.env.OPENFACTORY_HOME+'/go')){clearInterval(w);if(told.includes('and fail'))process.exit(1);fs.appendFileSync('page.txt','x');console.log('Built it')}},50)", editor: "mark(told.includes('mind the cup')?'got':'missed');console.log('Fine\\nVerdict: ready')" });
  const go = path.join(r.home, 'go');
  const runs = () => { try { return fs.readdirSync(path.join(r.home, 'runs')); } catch { return []; } };
  // Built while a note came in: its own process, so the note can be left meanwhile.
  const build = async (words, code) => {
    const had = runs();
    fs.rmSync(go, { force: true });
    const p = spawn(process.execPath, [CLI, 'run', words, '--with', 'w'], { cwd: r.dir, env: r.env, stdio: 'ignore' });
    const ended = new Promise((ok) => { p.on('exit', ok); });
    let id;
    try {
      await until(() => { id = runs().find((x) => !had.includes(x)); return id && fs.existsSync(r.at(id, '1.start')); });
      assert.match(r.good('note', id, 'mind the cup'), /"Build" is at work and is not interrupted\. The next agent you give this task to reads this\./);
    } finally { fs.writeFileSync(go, ''); }
    assert.equal(await ended, code);
    return id;
  };
  const was = process.env.OPENFACTORY_HOME;
  const page = (id) => {
    process.env.OPENFACTORY_HOME = r.home;
    try {
      const dir = fs.realpathSync.native(r.dir);
      const s = withTasks({ ...NOTHING, at: Date.now(), apart: { working: [], needs: [], live: true } }, [load(id)], dir);
      return frame({ factories: [{ name: 'one', folder: dir }], status: { [dir]: s }, accounts: [], chats: [], at: 1, tab: 2, from: 0, line: 0, now: Date.now(), open: taskLine(taskOf(load(id))) }, { width: 110, height: 90 }).join('\n');
    } finally { if (was === undefined) delete process.env.OPENFACTORY_HOME; else process.env.OPENFACTORY_HOME = was; }
  };
  const [read, closed] = [await build('build me', 0), await build('build me and fail', 1)];
  for (const id of [read, closed]) {
    assert.match(r.good('needs', id), /mind the cup\n +nobody has read this yet: the next agent you give this task to will/);
    assert.match(page(id), /mind the cup[^]*Your words for the next agent you give this task to/);
  }
  refused(r, /Nobody is at work on \w+, so no step comes by itself[^]*Nothing was changed\. Give it to an agent first: openfactory run --on \w+ --with <worker>/, 'note', read, 'more');
  r.good('run', '--on', read, '--with', 'w', '--as', 'reviewer');
  assert.deepEqual([r.marks('got').length, r.marks('missed').length], [1, 0]);
  assert.match(r.good('needs', read), /mind the cup\n +read by the step "Review"/);
  assert.doesNotMatch(page(read), /Your words for|Nobody read this/);
  // Closed by the person after it got stuck: the state is the same as after a build, and now it is true that nobody comes.
  r.good('answer', closed, '--next', 'end');
  assert.match(r.good('needs', closed), /mind the cup\n +nobody read this, and no step comes any more/);
  assert.match(page(closed), /mind the cup[^]*Nobody read this, and no step comes any more/);
  refused(r, /is done, so no step comes that could read this/, 'note', closed, 'more');
});

test('a question is read and answered on the screen, and a place goes on with it', unix, () => open({ claude: 'in' }, { fresh: false }, async (s, { top, folder, start }) => {
  for (const [f, text] of Object.entries({ 'AGENTS.md': '# x\n', 'factory/factory.json': '{"openfactory":1}', 'factory/roles/writer.md': role('Writer', 'edits: yes'), 'factory/workflows/page.md': '---\nname: Page\ndoes: a\nstarts: b\ndone: c\n---\n## 1. Write\n- By: writer\n- Next: end\n' })) { fs.mkdirSync(path.dirname(path.join(folder, f)), { recursive: true }); fs.writeFileSync(path.join(folder, f), text); }
  spawnSync('git', ['-C', folder, 'init', '-q']);
  commit(folder);
  const calm = path.join(top, 'calm.mjs');
  fs.writeFileSync(calm, CALM);
  const call = (...args) => { const r = spawnSync(process.execPath, [CLI, ...args], { cwd: folder, encoding: 'utf8', env: { ...process.env, NODE_OPTIONS: `--import ${pathToFileURL(calm).href}` } }); assert.equal(r.status, 0, r.stderr); return r.stdout; };
  try {
    const js = ['-e', "console.log(process.argv[1].includes('green tea')?'Wrote it\\nNext: end':'Open\\nAsk: Which tea?')", '{task}'];
    fs.writeFileSync(path.join(top, 'home/workers.json'), JSON.stringify({ workers: [{ name: 'one', command: process.execPath, run: { builder: js, reviewer: js } }] }));
    call('task', 'a page on cups');
    call('start', 'writer', '--with', 'one');
    const task = () => JSON.parse(call('tasks', '--json')).tasks[0];
    await until(() => task().state === 'needs you');
    const screen = start({ find: () => [{ name: 'my-app', folder }] });
    await screen.key('\x14'); // who is doing what
    await screen.until(/Needs you[^]*a page on cups/);
    await screen.key(ENTER);
    await screen.until(new RegExp(`${task().short}[^]*Which tea\\?`));
    await screen.key('a');
    await screen.type('green tea');
    await screen.key(ENTER);
    await screen.key(ENTER);
    await until(() => task().state === 'done');
  } finally { spawnSync(process.execPath, [CLI, 'stop', 'all'], { cwd: folder }); }
}));
