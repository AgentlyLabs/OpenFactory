import './tmp.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { chatOf, holds, newChatIn, takeBack, waitIn } from '../src/chats.mjs';
import { broken, edit, nameOf } from '../src/edit.mjs';
import { fromTerminal } from '../src/terminal.mjs';
import { readyName } from '../src/accounts.mjs';
import { AGENTS } from '../src/agents.mjs';
import { finds } from '../src/find.mjs';
import { isNew, own } from '../src/run.mjs';
import { dropPreset, goesOn, greets, keepPreset, presetFor, presets, set, settings, startsWith, withPresets } from '../src/who.mjs';

const home = () => { process.env.OPENFACTORY_HOME = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'of-core-'))); return process.env.OPENFACTORY_HOME; };
const type = (s, ...keys) => keys.reduce((x, k) => edit(x, k.length === 1 ? k : '', k), s);

test('text is edited the same way everywhere, one whole sign at a time', () => {
  assert.deepEqual(type({ text: '' }, 'a', 'b', 'left', 'c'), { text: 'acb', caret: 2 });
  assert.deepEqual(type({ text: 'one two' }, 'meta-left', 'x'), { text: 'one xtwo', caret: 5 });
  assert.deepEqual(type({ text: 'one two' }, 'ctrl-w', 'backspace'), { text: 'one', caret: 3 });
  assert.equal(type({ text: 'hi 👩‍💻' }, 'backspace').text, 'hi ');
  assert.equal(edit({ text: 'ab' }, ' ', 'backspace').text, 'a'); // a terminal sends a sign along with this key, which is no letter
  assert.equal(edit({ text: 'a' }, '', 'escape'), null);
  assert.equal(edit({ text: 'a' }, '\x0b', 'ctrl-k'), null);
  assert.deepEqual([{ name: 'k', ctrl: true }, { name: 'b', meta: true }, { name: 'up' }, {}, { name: 'escape', meta: true }].map(nameOf), ['ctrl-k', 'meta-b', 'up', undefined, 'escape']);
});

test('a key is the same one, in whatever form the terminal sends it', async () => {
  const heard = async (...parts) => {
    const got = []; const keys = fromTerminal((can) => got.push(can ? 'can tell' : 'cannot tell'));
    readline.emitKeypressEvents(keys, { escapeCodeTimeout: 40 }); keys.on('keypress', (char, key) => got.push(nameOf(key) ?? char));
    for (const p of parts) keys.write(p);
    await new Promise((r) => setTimeout(r, 150));
    return got.join(' ');
  };
  const all = [
    [['\r', '\x1b[13u', '\x1b[13;5u', '\x1b[57414u'], 'return'], [['\x1b\r', '\x1b[13;2u', '\x1b[27;2;13~', '\x1b[13;66u', '\x1b[13;3u'], 'meta-return'],
    [['\n', '\x1b[106;5u'], 'enter'], [['\x1b', '\x1b[27u'], 'escape'], [['\x0b', '\x1b[107;5u', '\x1b[27;5;107~', '\x1b[1083::107;5u'], 'ctrl-k'], [['\x03', '\x1b[99;5u'], 'ctrl-c'],
    [['\x1bb', '\x1b[98;3u'], 'meta-b'], [['\x1b[Z', '\x1b[9;2u'], 'shift-tab'], [['\x1b\x7f', '\x1b[127;3u'], 'meta-backspace'],
    [['\x1b[A', '\x1b[1;129A', '\x1b[57419u'], 'up'], [['\x1b[1;2A', '\x1b[1;66A', '\x1b[57419;2u'], 'shift-up'], [['\x1b[5~', '\x1b[5;65~', '\x1b[57421u'], 'pageup'], [['7', '\x1b[57406u'], '7'],
    [['é'], 'é'], [['\x1b[?0u', '\x1b[?5u'], 'can tell'], [['\x1b[1089;5u', '\x1b[27;5;1089~'], 'cannot tell'], [['\x1b[99;9u', '\x1b[57441u', '\x1b[9;5u'], ''], [['\x1b[200~a\x1b[201~'], 'paste-start a paste-end'],
  ];
  await Promise.all(all.flatMap(([forms, name]) => forms.map(async (f) => assert.equal(await heard(f), name, JSON.stringify(f)))));
  // A key, and a letter, can come in two parts.
  for (const [a, b] of [['\x1b[27;2;', '13~'], ['\x1b', '[13;2u'], ['\x1b[1', '3;2u']]) assert.equal(await heard(a, b), 'meta-return', JSON.stringify([a, b]));
  assert.equal(await heard(Buffer.from('é').subarray(0, 1), Buffer.from('é').subarray(1)), 'é');
});

test('a \\ before the cursor makes room for a new line', () => {
  assert.deepEqual(broken({ text: 'one\\' }), { text: 'one\n', caret: 4 });
  assert.deepEqual(broken({ text: 'one\\two', caret: 4 }), { text: 'one\ntwo', caret: 4 });
  for (const text of ['', 'one', 'one\\two']) assert.equal(broken({ text }), null);
});

test('settings and presets are small files, the newest counts and none is replaced', () => {
  const at = home();
  set('account', 'work'); set('opening', false); set('account', 'home'); set('made-up', 1); set('opening', 'yes');
  assert.deepEqual(settings(), { account: 'home' });
  assert.equal(keepPreset({ name: 'Plan it!', account: 'work', model: 'opus' }), 'plan-it');
  assert.throws(() => keepPreset({ name: 'plan it', account: 'x' }), /already/);
  assert.throws(() => keepPreset({ name: 'work', account: 'x' }, { taken: ['work'] }), /An account/);
  assert.throws(() => keepPreset({ name: 'x', account: 'x', model: '--yolo' }), /not an option/);
  keepPreset({ name: 'plan', account: 'home' }, { was: 'plan-it' });
  assert.deepEqual(presets(), [{ name: 'plan', account: 'home', model: '' }]);
  assert.throws(() => presetFor('plan', [{ name: 'work' }]), /works with home, and that account is not here any more/);
  assert.equal(presetFor('plan', [{ name: 'home', state: 'in' }]).of.name, 'home');
  dropPreset('plan');
  assert.throws(() => presetFor('plan', []), /no preset/);
  assert.equal(fs.readdirSync(path.join(at, 'presets')).length, 4);
});

test('work can be given to a preset, on its model and with the rights of its role', () => {
  home();
  const run = AGENTS.find((a) => a.id === 'claude-code').run;
  const w = [{ name: 'work', agent: 'claude-code', run, speaks: 'claude-code' }, { name: 'mine', run: { builder: ['{task}'], reviewer: ['{task}'] } }];
  keepPreset({ name: 'quick', account: 'work', model: 'haiku' }); keepPreset({ name: 'lost', account: 'gone' }); keepPreset({ name: 'own', account: 'mine', model: 'x' });
  const all = withPresets(w);
  assert.deepEqual(all.map((x) => x.name), ['work', 'mine', 'quick']);
  const q = all[2];
  assert.deepEqual([q.of, q.run.events, q.run.reviewer.slice(-2)], ['work', run.events, ['--model', 'haiku']]);
  assert.ok(q.run.reviewer.includes('--disallowedTools') && q.run.resume.builder.includes('haiku') && !run.builder.includes('haiku'));
});

test('one rule says who goes on in a chat, and one who a new chat starts with', () => {
  home();
  const chat = { turns: [{ account: 'a', model: 'opus', allow: ['x'], alone: true }, { account: 'b', model: null }] };
  const claude = (name) => ({ name, agent: 'claude-code', state: 'in' });
  assert.deepEqual(goesOn(chat, claude('a')), { model: 'opus', allow: ['x'], alone: true });
  assert.deepEqual(goesOn(chat, claude('b'), { allow: ['y'] }), { model: '', allow: ['y'], alone: false });
  assert.deepEqual(goesOn(chat, claude('a'), { model: '', alone: false }), { model: '', allow: ['x'], alone: false });
  assert.throws(() => goesOn(chat, claude('a'), { model: '--x' }), /not an option/);
  const all = [{ name: 'a', state: 'out' }, { name: 'b', state: 'in' }, { name: 'c', state: 'in' }];
  assert.equal(startsWith({}, all, { set: {} }).account.name, 'b');
  assert.deepEqual([startsWith({}, all, { set: { account: 'c', model: 'm' } }).model, startsWith({ account: 'b' }, all, { set: { account: 'c', model: 'm' } }).model], ['m', '']);
  assert.equal(startsWith({ account: 'gone' }, all, { set: {} }).account, undefined); // said, and never another one in its place
});

test('a message written ahead waits, goes once, and only after an answer that ended well', () => {
  home();
  const id = newChatIn('/p', 'hello');
  waitIn(id, { text: 'one', account: 'a' }); waitIn(id, { text: 'two', account: 'a' });
  assert.deepEqual(chatOf(id).waits.map((w) => w.text), ['one', 'two']);
  assert.deepEqual([takeBack(id, 1), takeBack(id, 1)], [true, false]);
  assert.deepEqual(chatOf(id).waits.map((w) => w.text), ['two']);
  const t = (more) => holds({ turns: [{ done: true, items: [{ kind: 'text', text: 'Done.' }], ...more }] });
  assert.equal(t(), null);
  const says = (text) => t({ items: [{ kind: 'text', text }] });
  for (const q of ['Which one?\n1. Red\n2. Blue', 'Shall I? Let me know.', '**Ready?**', '続けますか？はい', 'Red or blue?\n\nI wait.', 'deploy to https://x.com?', '_Delete them?_', 'Shall I?...', '```\nShall I?', 'I changed `a?.b`.', `Shall I?\n${`${'\t'.repeat(9)}x\n`.repeat(150)}`]) assert.equal(says(q), 'it asked you something', q);
  for (const no of ['Done.', `Why? ${'All of it is done. '.repeat(100)}`]) assert.equal(says(no), null, no);
  assert.match(t({ stopped: true }), /stopped/);
  for (const bad of [{ running: true }, { error: 'x' }, { done: false }, { wants: [{ what: 'x' }] }, { items: [{ kind: 'text', text: 'Red or blue?' }] }]) assert.ok(t(bad), JSON.stringify(bad));
});

test('the first start is known by its own mark, and a home from before it is never new', () => {
  const top = home();
  fs.rmSync(top, { recursive: true });
  assert.equal(isNew(), true);
  own('counts'); // `openfactory usage` came first
  assert.deepEqual([greets(), greets({ view: 'usage' }), greets({ dirs: ['.'] })], [true, false, false]);
  set('met', true);
  assert.deepEqual([isNew(), greets()], [true, false]);
  fs.rmSync(top, { recursive: true }); fs.mkdirSync(path.join(top, 'chats'), { recursive: true });
  assert.deepEqual([isNew(), greets()], [false, false]);
});

test('an account and a preset never share a name, and find lists what rests last', () => {
  home();
  keepPreset({ name: 'work', account: 'claude-code' });
  assert.equal(readyName('claude-code', 'Claude', []), 'claude-2');
  const chat = (id, running) => ({ id, title: id, running, turns: [] });
  const s = { working: [], needs: [], rows: [], numbers: [] };
  const list = finds({ chats: [chat('rests', false), chat('runs', true)], factories: [{ name: 'quiet', folder: '/q' }, { name: 'busy', folder: '/b' }], status: { '/q': s, '/b': { ...s, working: [{ who: 'x', what: 'y' }] } }, accounts: [{ name: 'claude-code', agent: 'claude-code', state: 'in' }] }).filter((x) => ['chat', 'factory', 'account'].includes(x.kind));
  assert.deepEqual(list.map((x) => x.title), ['busy', 'runs', 'Claude', 'rests', 'quiet']);
});
