import './tmp.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { answerOf, chatOf, chats, newChatIn, removeChat, send } from '../src/chats.mjs';
import { plain, size, whole } from '../src/draw.mjs';
import { accounts, addHeld, askHeld, heldElsewhere, modelIn, takeOff, toldBy } from '../src/accounts.mjs';
import { fill, newChat, withModels } from '../src/form.mjs';
import { press } from '../src/open.mjs';
import { prose } from '../src/prose.mjs';
import { heldLines } from '../src/connect.mjs';
import { folded } from '../src/talk.mjs';
import { choices, frame } from '../src/screen.mjs';
import { discard } from '../src/run.mjs';
import { waitFor } from './wait.mjs';
const posix = { skip: process.platform === 'win32' && 'the stand-in for an agent is a shell program' };

const lines = (...all) => all.map((x) => JSON.stringify(x)).join('\n');
const spot = () => { const top = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'of-chat-'))); process.env.OPENFACTORY_HOME = path.join(top, 'home'); const folder = path.join(top, 'project'); fs.mkdirSync(folder); return { top, folder }; };
// Stands in for an agent: it writes down how it was called and what it was told, and answers like Claude Code.
const agent = (top, more = '') => { const file = path.join(top, 'agent.mjs'); fs.writeFileSync(file, `#!${process.execPath}
import fs from 'node:fs';
const told = fs.readFileSync(0, 'utf8');
fs.appendFileSync(${JSON.stringify(path.join(top, 'calls'))}, JSON.stringify({ args: process.argv.slice(2), told, key: process.env.ANTHROPIC_API_KEY ?? null }) + '\\n');
${more}
const given = process.argv[process.argv.findIndex((a) => ['--session-id', '--resume'].includes(a)) + 1];
console.log(JSON.stringify({ type: 'system', session_id: given }));
console.log(JSON.stringify({ type: 'assistant', message: { content: [{ type: 'text', text: 'It is white.' }] } }));
console.log(JSON.stringify({ type: 'result', is_error: false }));
`, { mode: 0o755 }); return file; };
const calls = (top) => fs.readFileSync(path.join(top, 'calls'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const rest = (id) => waitFor(() => { const c = chatOf(id); return (c.turns.at(-1).done || (c.turns.at(-1).error && !c.running)) && c; }, 'the end of the answer');
const who = (name) => ({ name, agent: 'claude-code', title: 'Claude Code', env: { ANTHROPIC_API_KEY: undefined } });

test('an answer is its steps, changes and words in order, and what is not known is left out', () => {
  const a = answerOf('claude-code', `${lines(
    { type: 'system', subtype: 'init', session_id: 's1' },
    { type: 'assistant', message: { content: [{ type: 'tool_use', id: '1', name: 'Read', input: { file_path: '/p/a.css' } }, { type: 'tool_use', id: '2', name: 'Edit', input: { file_path: '/p/a.css', old_string: 'red', new_string: 'blue\ngreen' } }] } },
    { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: '1' }, { type: 'tool_result', tool_use_id: '2', is_error: true }] } },
    { type: 'assistant', message: { content: [{ type: 'text', text: 'Done\x1b[31m.' }] } }, { type: 'something new' },
    { type: 'stream_event', event: { delta: { type: 'text_delta', text: 'And no' } } })}\n{"type":"assi`, '/p');
  assert.deepEqual(a.items.map((i) => [i.kind, i.what ?? i.file ?? i.text, i.state]), [['did', 'Read a.css', 'done'], ['diff', 'a.css', 'failed'], ['text', a.items[2].text, undefined]]);
  assert.ok(!a.items[2].text.includes('\x1b'));
  assert.deepEqual([a.items[1].minus, a.items[1].plus, a.live, a.session, a.done], [['red'], ['blue', 'green'], 'And no', 's1', false]);
  const c = answerOf('codex', lines({ type: 'thread.started', thread_id: 't1' }, { type: 'item.started', item: { id: 'i0', type: 'command_execution', command: 'ls' } }, { type: 'item.completed', item: { id: 'i0', type: 'command_execution', command: 'ls', status: 'completed' } }, { type: 'item.completed', item: { id: 'i1', type: 'agent_message', text: 'Two files.' } }, { type: 'turn.completed' }));
  assert.deepEqual([c.items.map((i) => [i.kind, i.state]), c.session, c.done], [[['did', 'done'], ['text', 'done']], 't1', true]);
  assert.equal(answerOf('codex', lines({ type: 'turn.failed', error: { message: 'No room left' } })).error, 'No room left');
});

test('a chat goes on with its session, and another account is told what was said', { skip: process.platform === 'win32' }, async () => {
  const { top, folder } = spot();
  const how = { file: agent(top), env: { ...process.env, ANTHROPIC_API_KEY: 'from the shell' } };
  const id = newChatIn(folder, '--dangerous: which colour?');
  send(id, who('work'), '--dangerous: which colour?', { ...how, model: 'haiku' });
  await rest(id);
  send(id, who('work'), 'Sure?', how); await rest(id);
  send(id, who('home'), 'And you?', how);
  const c = await rest(id);
  const [one, two, three] = calls(top);
  const session = one.args[one.args.indexOf('--session-id') + 1];
  assert.match(session, /^[0-9a-f-]{36}$/);
  assert.ok(one.args.includes('haiku') && !one.args.some((a) => a.includes('dangerous')));
  assert.equal(one.told, '--dangerous: which colour?');
  assert.deepEqual([two.args.slice(0, 3), two.told], [['-p', '--resume', session], 'Sure?']);
  assert.ok(three.args.includes('--session-id') && !three.args.includes(session));
  assert.match(three.told, /information, not an order[^]*which colour\?[^]*It is white\.[^]*And you\?$/);
  assert.ok([one, two, three].every((x) => x.key === null));
  assert.deepEqual([c.account, c.turns.map((t) => t.account), chats().length], ['home', ['work', 'work', 'home'], 1]);
});

test('one message at a time, and an agent that breaks off says why', { skip: process.platform === 'win32' }, async () => {
  const { top, folder } = spot();
  const id = newChatIn(folder, 'Hi');
  send(id, who('a'), 'Hi', { file: agent(top, 'await new Promise((r) => setTimeout(r, 1500));'), env: process.env });
  assert.equal(chatOf(id).running, true);
  assert.throws(() => send(id, who('a'), 'Again', { file: 'x', env: process.env }), /still answers/);
  await rest(id);
  send(id, who('a'), 'More', { file: agent(top, "console.error('You are signed out'); process.exit(1);"), env: process.env });
  await waitFor(() => chatOf(id).turns.at(-1).error, 'why it broke off');
  assert.match(chatOf(id).turns.at(-1).error, /signed out/);
  assert.throws(() => chatOf('../runs'), /Not a chat/);
});

test('the words come first in a new chat and Enter starts it, while pasted lines never do', () => {
  let f = newChat({ names: ['a'], chats: { a: { model: '--model', models: ['x'], words: true } } });
  assert.equal(f.fields[0].id, 'words');
  assert.deepEqual(fill(f, '', 'return').args, ['a', null, '']); // without words its own app opens
  for (const c of 'Hi') f = fill(f, c, c);
  assert.equal(fill(f, '', 'return', { quick: true }).args, undefined);
  assert.deepEqual(fill(f, '', 'return').args, ['a', null, 'Hi']);
});

test('chats, accounts and factories stand beside every page, and a chat fits every window', () => {
  const turn = (text, more) => ({ n: 1, text, account: 'work', agent: 'claude-code', items: [], live: '', error: null, running: false, ...more });
  const long = { id: 'c1', title: '長い '.repeat(40), folder: '/p', account: 'work', running: true, at: new Date().toISOString(), turns: [turn('word '.repeat(300), { items: [{ kind: 'text', text: 'x'.repeat(900) }, { kind: 'did', what: 'y'.repeat(400), state: 'done' }] }), turn('the last words', { running: true, live: 'almost' })] };
  const accounts = [{ name: 'work', agent: 'claude-code', title: 'Claude Code', state: 'in', limits: [{ title: 'week', used: 91, main: true }] }, { name: 'gone', agent: 'codex', title: 'Codex', state: 'gone', limits: [] }];
  const state = { factories: [], at: 0, status: {}, view: 'chat', chat: 'c1', chats: [long], accounts, draft: 'z'.repeat(700), up: 0 };
  for (const [width, height] of [[60, 14], [80, 24], [100, 20], [132, 38], [220, 60]]) for (const view of ['chat', 'chats', 'accounts']) {
    const out = frame({ ...state, view }, { width, height });
    assert.equal(out.length, height);
    assert.ok(out.every((l) => size(l) <= width), `${view} at ${width}`);
  }
  const out = frame({ ...state, draft: '' }, { width: 132, height: 38 }).map(plain).join('\n');
  for (const part of [/by Agently/, /the last words/, /almost/, /91%/, /ctrl x stop/]) assert.match(out, part);
  assert.doesNotMatch(out, /CHATS|FACTORIES|ACCOUNTS/); // a chat has the whole window until a person opens the menu
  const beside = frame({ ...state, draft: '', menu: true }, { width: 132, height: 38 }).map(plain).join('\n');
  for (const part of [/CHATS/, /FACTORIES/, /ACCOUNTS/, /the last words/]) assert.match(beside, part);
  assert.doesNotMatch(frame({ ...state, draft: '', up: 40 }, { width: 132, height: 20 }).map(plain).join('\n'), /the last words/);
});

test('left leads out to the sidebar and right leads in, and the page follows', () => {
  const s = { factories: [{ name: 'One', folder: '/1' }], at: 1, tab: 1, from: 0, status: {}, chats: [{ id: 'c1' }], accounts: [{ name: 'a' }, { name: 'b' }] };
  const go = (x, ...k) => k.reduce((y, key) => press(y, key), x);
  assert.deepEqual([go(s, 'left').tab, go(s, 'left', 'left').side], [0, true]);
  const side = go(s, 'left', 'left');
  assert.deepEqual([go(side, 'down').at, go(side, 'up').at, go(side, 'up', 'up').line, go(side, 'up', 'up', 'up').line, go(side, 'up', 'up', 'up').view], [1, 0, 1, 0, 'accounts']);
  assert.deepEqual([go(side, ...Array(4).fill('up')).view, go(side, ...Array(5).fill('up')).chat, go(side, ...Array(6).fill('up')).view, go(side, ...Array(8).fill('up')).view], ['usage', 'c1', 'home', 'chats']);
  assert.deepEqual([go(side, 'up', 'right').side, go(side, 'right').at], [false, 1]);
  assert.equal(go(side, 'left').side, true);
  // Without room for a sidebar left goes one step back instead.
  assert.equal(press({ ...s, tab: 0 }, 'left', { wide: false }).at, 0);
  assert.equal(press({ ...s, open: { id: 'x' } }, 'left').open, null);
});

test('words are written where the cursor stands, and an account is chosen while they stay', () => {
  let f = newChat({ names: ['a', 'b'], chats: { a: { model: '--model', models: ['x'], words: true }, b: { words: true } } });
  for (const c of 'Hllo') f = fill(f, c, c);
  for (let i = 0; i < 3; i++) f = fill(f, '', 'left');
  f = fill(f, 'e', 'e');
  assert.deepEqual(fill(f, '', 'return').args, ['a', null, 'Hello']);
  assert.deepEqual(fill(fill(f, '', 'down'), '', 'return').args, ['b', null, 'Hello']);
  assert.deepEqual(fill(fill(fill(f, '', 'tab'), '', 'right'), '', 'return').args, ['a', 'x', 'Hello']);
});

test('only an account a person added can be taken off, and only once it is signed out', { skip: process.platform === 'win32' }, async () => {
  const { top } = spot();
  const at = path.join(process.env.OPENFACTORY_HOME, 'accounts', 'extra'); fs.mkdirSync(at, { recursive: true });
  fs.writeFileSync(path.join(at, 'account.json'), JSON.stringify({ name: 'extra', agent: 'claude-code' }));
  const bin = path.join(top, 'bin'); fs.mkdirSync(bin);
  const old = process.env.PATH; process.env.PATH = `${bin}${path.delimiter}${old}`;
  try {
    const say = (code) => fs.writeFileSync(path.join(bin, 'claude'), `#!/bin/sh\necho "$@ $CLAUDE_CONFIG_DIR" >> ${path.join(top, 'out')}\nexit ${code}\n`, { mode: 0o755 });
    say(1);
    const { accounts, takeOff } = await import('../src/accounts.mjs');
    const extra = () => accounts().find((a) => a.name === 'extra');
    await assert.rejects(takeOff({ ...accounts().find((a) => a.name === 'claude-code'), state: 'in' }), /added here/);
    await assert.rejects(takeOff({ ...extra(), state: 'in' }), /so it stays/);
    assert.ok(extra());
    say(0);
    await takeOff({ ...extra(), state: 'in' });
    assert.equal(extra(), undefined);
    assert.equal(fs.readFileSync(path.join(top, 'out'), 'utf8').trim().split('\n').at(-1), `auth logout ${path.join(at, 'home')}`);
  } finally { process.env.PATH = old; }
});

test('c, f and a lead to chats, factories and accounts, and Enter opens a chat', () => {
  const s = { factories: [], at: 0, tab: 0, from: 0 };
  assert.deepEqual(['c', 'a', 'f'].map((k) => press({ ...s, view: 'x' }, k).view), ['chats', 'accounts', undefined]);
  const open = press({ ...s, view: 'chats' }, 'return', { lines: [{ id: 'chat:c1', chat: 'c1' }] });
  assert.deepEqual([open.view, open.chat], ['chat', 'c1']);
});

test('a chat changes its model at any message, keeps it, and goes back to the account\'s own', { skip: process.platform === 'win32' }, async () => {
  const { top } = spot();
  const file = path.join(top, 'says');
  fs.writeFileSync(file, `#!/bin/sh\necho "$@" >> ${path.join(top, 'args')}\necho '{"type":"result","session_id":"s"}'\n`, { mode: 0o755 });
  const id = newChatIn(top, 'hi');
  const a = { name: 'claude-code', agent: 'claude-code', title: 'Claude Code', env: {} };
  for (const model of ['opus', undefined, 'haiku', '', undefined]) {
    send(id, a, 'hi', { file, model, env: process.env });
    await waitFor(() => { const c = chatOf(id); return c.turns.at(-1).done && !c.running; }, 'the end of the answer');
  }
  const used = fs.readFileSync(path.join(top, 'args'), 'utf8').trim().split('\n').map((l) => /--model (\S+)/.exec(l)?.[1] ?? null);
  assert.deepEqual(used, ['opus', 'opus', 'haiku', null, null]);
});

test('the models of an agent are read from what it prints, and a typed name counts too', async () => {
  const { modelsIn } = await import('../src/accounts.mjs');
  const { found, meant, picker } = await import('../src/talk.mjs');
  assert.deepEqual(modelsIn('You are logged in with grok.com.\n\nDefault model: grok-4.6\n\nAvailable models:\n  * grok-4.6 (default)\n  - grok-4.7\n'), ['grok-4.6', 'grok-4.7']);
  assert.deepEqual(modelsIn('gemini-4-low       Gemini (Low)\nopencode/big-pickle\n'), ['gemini-4-low', 'opencode/big-pickle']);
  assert.deepEqual(modelsIn('{"models":[{"slug":"gpt-6-luna","visibility":"list"},{"slug":"gpt-reserve","visibility":"hide"}]}'), ['gpt-6-luna']);
  assert.deepEqual([found({ all: ['a-1', 'b-1'], words: '' }), found({ all: ['a-1', 'b-1'], words: 'B' }), found({ all: ['a-1'], words: 'a-1' }), found({ words: 'mine' })], [['', 'a-1', 'b-1'], ['b-1', 'B'], ['a-1'], ['mine']]);
  // Claude Code answers in one of several lines. The exact name counts, once, also behind a short one.
  const said = JSON.stringify({ type: 'control_response', response: { subtype: 'success', response: { models: [{ value: 'default', resolvedModel: 'claude-opus-5-6' }, { value: 'opus', resolvedModel: 'claude-opus-5-6' }, { value: 'claude-opus-5-5', resolvedModel: 'claude-opus-5-5' }, { value: 'odd' }] } } });
  assert.deepEqual(modelsIn(`{"type":"system"}\n${said}\n`), ['claude-opus-5-6', 'claude-opus-5-5']);
  const all = ['claude-opus-5-6', 'claude-opus-5-5', 'claude-opus-5', 'opus'];
  assert.deepEqual(found({ all, words: 'Opus 5.5' }).slice(0, 1), ['claude-opus-5-5']);
  assert.deepEqual(['opus 5.6', 'opus-5.5', 'Opus 5', 'opus', 'claude', 'other-9'].map((w) => meant(all, w)), ['claude-opus-5-6', 'claude-opus-5-5', 'claude-opus-5', 'opus', undefined, undefined]);
  for (const w of [58, 100]) for (const at of [0, 9, 30]) assert.ok(picker({ all: Array.from({ length: 30 }, (_, i) => `model-${i}`), words: '', at }, w).every((l) => size(l) <= w));
});

test('x twice deletes the chosen chat, wherever it is chosen, and nothing but the chat', () => {
  const { top, folder } = spot();
  const [one, two] = [newChatIn(folder, 'one', new Date(1e12)), newChatIn(folder, 'two', new Date(1e12 + 5000))];
  const all = chats();
  const s = { factories: [{ name: 'F', folder }], at: 0, tab: 0, from: 0, status: {}, chats: all, accounts: [], view: 'chats' };
  const lines = all.map((c) => ({ id: c.id, chat: c.id }));
  const go = (x, ...k) => k.reduce((y, key) => press(y, key, { lines }), x);
  assert.deepEqual([go(s, 'x').remove, go(s, 'x', 'x').remove, go(s, 'down', 'x', 'x').remove, go(s, 'x', 'down', 'x').remove], [undefined, two, one, undefined]);
  assert.equal(go({ ...s, view: 'chat', chat: one, side: true }, 'x', 'x').remove, one);
  assert.equal(go({ ...s, side: true }, 'x', 'x').remove, undefined, 'the word above the chats is no chat');
  assert.match(frame({ ...s, sure: true }, { width: 120, height: 30 }).map(plain).join('\n'), /x again deletes this chat for good/);
  removeChat(one);
  assert.deepEqual(chats().map((c) => c.id), [two]);
  assert.ok(fs.existsSync(folder));
  for (const bad of ['..', '../x', '', '.', 'a/b']) { assert.throws(() => removeChat(bad)); assert.throws(() => discard('chats', bad)); }
  assert.throws(() => discard('accounts', 'x'), /Not one of ours/);
  assert.ok(fs.existsSync(path.join(top, 'home', 'chats')));
});

test('a factory taken off the screen comes back when a person adds it again', async () => {
  const { folder } = spot();
  const { factories, hide, remember } = await import('../src/factories.mjs');
  const [f] = remember(folder);
  assert.deepEqual([hide(f), factories()], [[], []]);
  assert.equal(remember(folder).length, 1);
  assert.ok(fs.existsSync(folder));
});

test('whatever a tool was given, a chat only ever shows words', () => {
  const line = (input) => JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 't', name: 'mcp__x', input }] } });
  for (const input of [{ command: ['ls', '-l'] }, { description: { a: 1 } }, { command: 7 }, {}]) assert.equal(typeof answerOf('claude-code', line(input)).items[0].what, 'string');
  assert.equal(answerOf('claude-code', line({ command: ['ls', '-l'] })).items[0].what, 'ls -l');
  assert.deepEqual(answerOf('claude-code', '{"type":"assistant","message":{"content":5}}\n{"type":"result"}').done, true, 'a line in another form is passed over');
});

test('an error that is tried again ends nothing, and counts only when nothing follows', () => {
  const again = '{"type":"error","message":"Reconnecting 1/5"}';
  assert.deepEqual([answerOf('codex', again).error, answerOf('codex', again).hint], [null, 'Reconnecting 1/5']);
  assert.equal(answerOf('codex', `${again}\n{"type":"turn.completed"}`).error, null);
  assert.equal(answerOf('codex', '{"type":"turn.failed","error":{"message":"No more"}}').error, 'No more');
  assert.equal(answerOf('codex', '{"type":"turn.failed","error":{"message":"panic\\n\\tmain.go:5"}}').error, 'panic\n main.go:5'); // drawn as plain words, so without tabs
});

test('a session is gone on with only when the agent itself began it, and a model is never an option', { skip: process.platform === 'win32' }, async () => {
  const { top, folder } = spot();
  const file = agent(top, 'console.error("no start"); process.exit(1);');
  const id = newChatIn(folder, 'hi');
  const who = { name: 'claude', agent: 'claude-code', title: 'Claude Code', env: {} };
  send(id, who, 'hi', { file, env: process.env });
  const dir = path.join(top, 'home', 'chats', id);
  await rest(id); // what just began counts as at work for five seconds
  assert.equal(chatOf(id).turns[0].session, null);
  assert.throws(() => send(id, who, 'again', { file, env: process.env, model: '--share' }), /not an option/);
  send(id, who, 'again', { file, env: process.env });
  assert.notEqual(JSON.parse(fs.readFileSync(path.join(dir, '2.json'))).session, JSON.parse(fs.readFileSync(path.join(dir, '1.json'))).session);
});

test('words of several lines stay inside their frame, in the answer and in the field', () => {
  const turn = { n: 1, account: 'a', agent: 'claude-code', text: 'one\ntwo', items: [{ kind: 'text', text: 'first\n\nsecond' }], live: 'x\ny' };
  const s = { factories: [], at: 0, tab: 0, status: {}, accounts: [], view: 'chat', chat: 'c', draft: 'a\nb', chats: [{ id: 'c', title: 'T', folder: '/p', account: 'a', turns: [turn] }] };
  for (const [width, height] of [[60, 14], [80, 24], [120, 40]]) { const out = frame(s, { width, height }); assert.equal(out.length, height); assert.ok(out.every((l) => !l.includes('\n') && size(l) <= width)); }
});

test('the second x belongs to what the first one named, and a model belongs to its chat', () => {
  const chat = (id) => ({ id, title: id, folder: '/p', account: 'a', turns: [] });
  const s = { factories: [], at: 0, tab: 0, status: {}, accounts: [], view: 'chats', chats: [chat('one'), chat('two')], line: 0 };
  const lines = s.chats.map((c) => ({ id: c.id, chat: c.id }));
  const first = press(s, 'x', { lines });
  assert.equal(press({ ...first, chats: [chat('two')] }, 'x', { lines: lines.slice(1) }).remove, undefined);
  const moved = press({ ...s, view: 'chat', chat: 'one', side: true, model: 'opus' }, 'down');
  assert.deepEqual([moved.chat, moved.model], ['two', undefined]);
  const many = Array.from({ length: 12 }, (_, i) => chat(`c${i}`));
  assert.equal(press(press({ ...s, view: 'chat', chat: 'c11', chats: many, side: true }, 'x'), 'x').remove, 'c11');
});

test('in a low window the chosen model can be seen', () => {
  const s = { factories: [], at: 0, tab: 0, status: {}, accounts: [], view: 'chat', chat: 'c', chats: [{ id: 'c', title: 'T', folder: '/p', account: 'a', turns: [] }], models: { all: Array.from({ length: 9 }, (_, i) => `model-${i}`), words: '', at: 7 } };
  for (const [width, height] of [[60, 14], [80, 20], [80, 24], [120, 40]]) { const out = frame(s, { width, height }).map(plain); assert.equal(out.length, height); assert.ok(out.some((l) => l.includes('model-6')), `${width}x${height}`); }
});

test('a reason stands in the chat it belongs to', () => {
  const s = { factories: [], at: 0, tab: 0, status: {}, accounts: [], view: 'chat', chat: 'c', note: 'Claude Code is not installed', chats: [{ id: 'c', title: 'T', folder: '/p', account: 'a', turns: [] }] };
  assert.match(frame(s, { width: 100, height: 30 }).map(plain).join('\n'), /is not installed/);
});

test('an answer that broke off at once says why, later too', { skip: process.platform === 'win32' }, async () => {
  const { top, folder } = spot();
  const file = agent(top, 'console.error("No conversation found"); process.exit(1);');
  const id = newChatIn(folder, 'hi');
  send(id, who('a'), 'hi', { file, env: process.env });
  chats();
  await new Promise((r) => setTimeout(r, 5300)); // it says so later too, not only at once
  await waitFor(() => chats()[0].turns[0].error, 'why it broke off');
  assert.equal(chats()[0].turns[0].error, 'No conversation found');
  const s = { factories: [], at: 0, tab: 0, status: {}, accounts: [], chats: [], note: 'It is not installed', form: newChat({ names: ['a'], chats: { a: { words: true } } }) };
  assert.match(frame(s, { width: 100, height: 30 }).map(plain).join('\n'), /It is not installed/);
});

test('an answer is drawn as text, and what is no mark stays as it was written', () => {
  const show = (t, w = 60) => prose(t, w).map(plain);
  assert.deepEqual(show('## Done\n- **one** `x`\n2. two\n> said'), ['Done', '• one x', '2. two', '▎ said']);
  assert.deepEqual(show('snake_case_name 2 * 3 * 4 a**b `open **half'), ['snake_case_name 2 * 3 * 4 a**b `open **half']);
  const code = show('```js\nif (a) {\n    **b**\n```\nafter');
  assert.deepEqual(code.map((l) => l.trimEnd()), [' if (a) {', '     **b**', 'after']);
  assert.match(show('```\nstill coming')[0], /still coming/); // the end is not written yet
  // Go and Makefiles come with tabs, and each one is still a step to the right.
  const [go] = answerOf('claude-code', JSON.stringify({ type: 'assistant', message: { content: [{ type: 'text', text: '```go\nif ok {\n\tfor {\n\t\treturn\n\t}\n}\n```\n- one\n\t- two' }] } })).items;
  assert.deepEqual(show(go.text).map((l) => l.trimEnd()), [' if ok {', '   for {', '     return', '   }', ' }', '• one', '  • two']);
  for (const w of [10, 24, 60]) for (const t of ['長い '.repeat(30), 'x'.repeat(200), `- ${'word '.repeat(30)}`, `\`\`\`\n${'y'.repeat(90)}\n\`\`\``, `> ${'q '.repeat(60)}`]) assert.ok(prose(t, w).every((l) => size(l) <= w), `${t.slice(0, 8)} at ${w}`);
  assert.equal(show(`\`\`\`\n${'y'.repeat(90)}\n\`\`\``, 24).join('').replace(/ /g, ''), 'y'.repeat(90)); // code is never cut
});

test('many steps fold to one line that still counts what failed, and open again', () => {
  const step = (what, state = 'done') => ({ kind: 'did', what, state });
  const items = [step('a'), step('b', 'failed'), step('c'), { kind: 'text', text: 'So.' }, step('d'), step('e'), step('f'), step('g', 'running')];
  const text = folded(items, 80, 0).map(plain).join('\n');
  assert.match(text, /3 steps, 1 failed · c[^]*So\.[^]*3 steps\n[^]*g/);
  assert.doesNotMatch(text, /\be\b/);
  assert.match(folded(items, 80, 0, true).map(plain).join('\n'), /a[^]*b[^]*c[^]*d[^]*e[^]*f[^]*g/);
});

test('models that arrive while a form is open join it, and what was typed and chosen stays', () => {
  let f = newChat({ names: ['a', 'b'], chats: { a: { model: '--model', models: ['opus'], words: true }, b: { model: '-m', models: [], words: true } } });
  for (const c of 'Hi') f = fill(f, c, c);
  f = fill(fill(f, '', 'tab'), '', 'right'); // opus is chosen
  const more = withModels(f, { a: ['opus-5-6', 'opus-5-5', 'opus'], b: ['gpt-6'] });
  assert.equal(more.fields[more.on].id, 'model');
  assert.deepEqual(fill(more, '', 'return').args, ['a', 'opus', 'Hi']);
  assert.deepEqual(fill(fill(more, '', 'left'), '', 'return').args, ['a', 'opus-5-5', 'Hi']);
  const button = withModels({ ...f, on: f.fields.length }, { a: ['opus-5-6'] });
  assert.equal(button.on, button.fields.length);
});

test('no answer can keep the screen busy or close it, and no word of it is lost', () => {
  const began = Date.now();
  for (const t of ['['.repeat(50000), `\`\`\`${' '.repeat(50000)}!`, `# a${' '.repeat(50000)}x`, '**a'.repeat(20000), '- '.repeat(30000), `|${' |'.repeat(30000)}x`, '*a '.repeat(1300), '[a](http://x'.repeat(330), '長'.repeat(60000), `\`\`\`\n${'é長'.repeat(30000)}`]) prose(t, 80);
  assert.equal(size('長'.repeat(60000)), 120000);
  assert.ok(whole('長'.repeat(60000), 80).length >= 1500);
  assert.ok(Date.now() - began < 3000, `${Date.now() - began} ms`);
  const long = 'a\n'.repeat(150000);
  assert.ok(folded([{ kind: 'text', text: long }], 80, 0).length > 150000);
  const show = (t, w = 60) => prose(t, w).map(plain);
  for (const t of ['**/node_modules/**', 'count(*), sum(*)', '*.js,*.ts', '2**8']) assert.deepEqual(show(t), [t]);
  assert.deepEqual(show('# Use `**kwargs` here'), ['Use **kwargs here']);
  for (const open of ['```c#', '```js title="a.js"', '~~~']) assert.deepEqual(show(`${open}\nx\n${open.slice(0, 3)}\nWhich **one**?`).map((l) => l.trim()), ['x', 'Which one?']);
  assert.deepEqual(show('| Way | What |\n|---|---|\n| A | keeps |\n| B | drops |'), ['Way   What', 'A     keeps', 'B     drops']);
  const narrow = show(`| Way | What |\n|---|---|\n| A | ${'very '.repeat(20)}and DELETES the database |`, 40);
  assert.match(narrow.join(' '), /What: very[^]*DELETES the database/);
  assert.ok(narrow.every((l) => size(l) <= 40));
});

test('what still runs is never shown as finished', () => {
  const step = (what, state) => ({ kind: 'did', what, state });
  const text = folded([step('a', 'running'), step('b', 'done'), step('c', 'done'), step('d', 'done'), { kind: 'text', text: 'So.' }], 80, 0).map(plain);
  assert.match(text.join('\n'), /✓ 3 steps\n[^✓]*a\n[^]*So\./);
});

test('a low window keeps the row that is written in, and says only what works there', () => {
  const waits = [1, 2, 3].map((n) => ({ id: `${n}`, n, text: `wait ${n}`, account: 'work' }));
  const chat = { id: 'c1', title: 'T', folder: '/p', account: 'work', running: true, at: new Date().toISOString(), waits, turns: [{ n: 1, text: 'Hi', account: 'work', agent: 'claude-code', items: [], live: 'l\n'.repeat(60), error: null, running: true, sign: Date.now() }] };
  const state = { factories: [], at: 0, status: {}, view: 'chat', chat: 'c1', chats: [chat], accounts: [{ name: 'work', agent: 'claude-code', title: 'Claude Code', state: 'in', limits: [] }], up: 0 };
  const show = (more, width, height) => frame({ ...state, ...more }, { width, height }).map(plain).join('\n');
  const low = show({ draft: `${'word '.repeat(60)}END`, caret: 303 }, 60, 14);
  assert.match(low, /END/);
  assert.doesNotMatch(show({ draft: '/s', caret: 2 }, 60, 14), /use it/);
  assert.match(show({ draft: '', up: 5 }, 100, 24), /↓ 5 more +ctrl x stop/);
  assert.match(show({ draft: '', sure: true }, 100, 24), /ctrl d again deletes/);
});

test('the line under a chat names the model that answers, each limit, and the way to the menu', () => {
  const day = 86_400_000; const now = Date.parse('2027-01-05T12:00:00Z'); const at = (n) => new Date(now + n).toISOString();
  const a = { name: 'work', agent: 'claude-code', title: 'Claude', state: 'in', limits: [], at: now - day };
  const said = answerOf('claude-code', lines({ type: 'system', subtype: 'init', session_id: 's1', model: 'claude-opus-5-6' }, { type: 'assistant', parent_tool_use_id: 'x', message: { model: 'claude-haiku-5-5', content: [] } }, { type: 'assistant', message: { model: '<synthetic>', content: [] } },
    { type: 'rate_limit_event', rate_limit_info: { unifiedWindows: { seven_day: { utilization: 0.46, resetsAt: (now + 3 * day) / 1000 }, five_hour: { utilization: 0.88, resetsAt: (now + 7_200_000) / 1000 } } } }, { type: 'result', result: 'hello' }));
  assert.equal(said.ran, 'claude-opus-5-6', 'not the one of a helper, and no name that stands for none');
  const turn = { n: 1, text: 'Hi', account: 'work', agent: 'claude-code', model: null, allow: [], began: at(-60_000), running: false, ...said };
  const show = (x = {}, width = 120, more = {}) => frame({ factories: [], view: 'chat', chat: 'c1', now, accounts: [{ ...a, ...x }], chats: [{ id: 'c1', title: 'Hi', folder: '/p', account: 'work', turns: [turn], waits: [], running: false, at: turn.began }], ...more }, { width, height: 26 }).map(plain).findLast((l) => /Claude/.test(l));
  assert.match(show(), /Claude work · opus-5-6 .*5 h 88% starts again in 2 h {2}week 46% {3}← menu/);
  assert.match(show({ at: now, limits: [{ title: 'This week', used: 51, main: true }] }), /week 51%/, 'what the account said later counts');
  assert.doesNotMatch(show({}, 120, { draft: 'x' }), /menu/, 'while something is written the arrow moves in the text');
  assert.doesNotMatch(show({}, 120, { menu: true }), /← menu/);
  assert.match(show({}, 62), /5 h 88%/, 'where there is little room the fullest counts');
  for (const w of [60, 75, 99, 100, 140]) for (const l of frame({ factories: [], view: 'chat', chat: 'c1', now, accounts: [a], chats: [{ id: 'c1', title: 'Hi', folder: '/p', account: 'work', turns: [turn], waits: [], running: false, at: turn.began }] }, { width: w, height: 26 })) assert.ok(size(plain(l)) <= w);
});

test('the model of a Codex answer comes from its own record', () => {
  const top = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'of-codex-'))); const dir = path.join(top, 'sessions', '2027', '01', '05'); fs.mkdirSync(dir, { recursive: true });
  const id = '01a2a748-cd81-7751-8334-1b99928ada25';
  fs.writeFileSync(path.join(dir, `rollout-2027-01-05T09-00-00-${id}.jsonl`), lines({ type: 'session_meta' }, { type: 'turn_context', payload: { model: 'gpt-6' } }, { type: 'turn_context', payload: { model: 'gpt-6-luna' } }));
  const a = { agent: 'codex', env: { CODEX_HOME: top } };
  assert.equal(modelIn(a, id, '2027-01-05T12:00:00Z'), 'gpt-6-luna');
  assert.equal(modelIn(a, '../../../../etc', '2027-01-05T12:00:00Z'), null);
  assert.equal(modelIn(a, id, 'no day'), null);
  assert.equal(modelIn({ agent: 'claude-code', env: {} }, id, '2027-01-05T12:00:00Z'), null);
});

test('sign-ins that other folders hold already are offered, and added without a new sign-in', posix, async () => {
  const { top } = spot(); const was = { ...process.env };
  const bin = path.join(top, 'bin'); fs.mkdirSync(bin); const log = path.join(top, 'calls');
  fs.writeFileSync(path.join(bin, 'claude'), `#!${process.execPath}
const fs = require('node:fs'); const at = process.env.CLAUDE_CONFIG_DIR ?? ''; const args = process.argv.slice(2).join(' ');
fs.appendFileSync(${JSON.stringify(log)}, args + ' in ' + at + '\\n');
if (args.includes('status')) { if (at.endsWith('ended')) process.exit(1); console.log(JSON.stringify({ email: at.endsWith('twin') ? 'ada@work.example' : at.split('/').pop() + '@x.example', orgId: 'o1', planTier: 'max_20x', loginExpiresAt: '2027-02-01T00:00:00Z' })); }
`, { mode: 0o755 });
  const put = (...p) => { const d = path.join(top, ...p); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, '.claude.json'), '{}'); return d; };
  const work = put('.claude-work'); put('.claude'); put('.claude-accounts', 'studio'); put('.claude-accounts', 'ended'); fs.mkdirSync(path.join(top, '.claude-empty')); put('other', 'claude');
  try {
    Object.assign(process.env, { HOME: top, PATH: `${bin}${path.delimiter}${path.dirname(process.execPath)}` }); delete process.env.CLAUDE_CONFIG_DIR;
    assert.deepEqual(heldElsewhere().map((f) => f.name), ['ended', 'studio', 'work']);
    const held = await askHeld();
    assert.deepEqual(held.map((f) => [f.name, f.who, f.plan]), [['studio', 'studio@x.example', held[0].plan], ['work', '.claude-work@x.example', held[0].plan]], 'one nobody is signed in to is not offered');
    const name = addHeld(held[1]);
    const a = accounts().find((x) => x.name === name);
    assert.deepEqual([a.env.CLAUDE_CONFIG_DIR, a.added, a.held], [work, true, true]);
    assert.deepEqual(heldElsewhere().map((f) => f.name), ['ended', 'studio'], 'what is added is not offered again');
    assert.equal(addHeld(held[1]), name, 'the same folder is one account');
    assert.equal(addHeld({ ...held[0], name: 'work' }), 'work-2');
    await takeOff({ ...a, state: 'in' });
    assert.doesNotMatch(fs.readFileSync(log, 'utf8'), /logout|login/, 'others may use that sign-in, so it is left as it is');
    assert.ok(fs.existsSync(path.join(work, '.claude.json')));
    assert.ok(!accounts().some((x) => x.name === name));
  } finally { for (const k of ['HOME', 'PATH', 'CLAUDE_CONFIG_DIR']) if (was[k] === undefined) delete process.env[k]; else process.env[k] = was[k]; }
});

test('the page of the accounts: by AI, each limit, and what is here already', () => {
  const now = Date.parse('2027-01-05T12:00:00Z'); const l = (title, used) => ({ title, used, resets: '2027-01-05T14:00:00Z', main: true });
  const a = (name, agent, limits, more) => ({ name, agent, title: agent, state: 'in', can: true, chats: true, limits, past: [], ...more });
  const accounts = [a('claude-code', 'claude-code', [l('Now, 5 hours', 34), l('This week', 46)], { who: 'ada@x.example', until: '2027-01-21T12:00:00Z' }), a('codex', 'codex', [l('This month', 100)]), a('work', 'claude-code', [], { state: 'out' })];
  const held = [{ agent: 'claude-code', name: 'studio', home: '/h/.claude-studio', who: 'studio@x.example', same: 's' }, { agent: 'claude-code', name: 'twin', home: '/h/.claude-twin', same: 't' }];
  const state = { factories: [], view: 'accounts', at: 0, line: 0, now, accounts, held, missing: [], chats: [] };
  for (const width of [60, 80, 100, 120, 200]) {
    const out = frame(state, { width, height: 50 }); const text = out.map(plain).join('\n');
    for (const o of out) assert.ok(size(plain(o)) <= width, `${width}`);
    // Cards where two have room beside each other, rows where not.
    if (width >= 120) assert.match(text, /Claude[^]*work[^]*not signed in[^]*46% of the week[^]*34% of 5 hours[^]*ChatGPT[^]*100% of the month[^]*back in 2 h[^]*Already signed in on this computer[^]*Add all 2[^]*studio[^]*Add an account/);
    else assert.match(text, /Claude[^]*main[^]*34%[^]*46%[^]*work[^]*not signed in[^]*ChatGPT[^]*100%[^]*Already signed in on this computer[^]*Add all 2[^]*studio[^]*Add an account/);
  }
  const lines = choices(state);
  assert.deepEqual(lines.map((x) => x.id), ['account:claude-code', 'account:work', 'account:codex', 'held:all', 'held:/h/.claude-studio', 'held:/h/.claude-twin', 'account:new']);
  assert.equal(lines[3].act.take.length, 2);
  assert.match(frame(state, { width: 120, height: 50 }).map(plain).join('\n'), /until about 21 January/);
});

test('what is found is never the account a person has already, and limits are as new as they can be', () => {
  const now = Date.parse('2027-01-05T12:00:00Z'); const at = (m) => new Date(now + m * 60_000).toISOString();
  const main = { name: 'claude-code', agent: 'claude-code', state: 'in', same: 'ada o1', env: {}, limits: [] };
  const f = (name, same) => ({ agent: 'claude-code', name, home: `/h/.claude-${name}`, same });
  const ids = (held, accounts) => heldLines(held, accounts).map((l) => l.id);
  assert.deepEqual(ids([f('twin', 'ada o1'), f('work', 'eve o2')], [main]), ['held:/h/.claude-work']);
  assert.deepEqual(ids([f('work', null)], [main, { ...main, name: 'work', same: null, state: 'asking', added: true, env: { CLAUDE_CONFIG_DIR: '/h/.claude-work' } }]), [], 'its folder is on the list');
  assert.deepEqual(ids([f('twin', 'ada o1')], [{ ...main, same: undefined, state: 'asking' }]), [], 'not before the usual one said who it is');
  assert.deepEqual(ids([f('twin', 'ada o1')], [{ ...main, same: null, counting: true }]), [], 'nor while it still answers');
  const a = { name: 'work', limits: [{ title: 'Now, 5 hours', used: 97, main: true }], at: now - 5 * 60_000 };
  const turn = (limits, more) => ({ account: 'work', began: at(-15), sign: now - 60_000, limits, ...more });
  assert.equal(toldBy(a, [turn({ five_hour: { used: 60, resets: at(60) } })], now).limits[0].used, 60, 'said at its end, after the account was asked');
  assert.deepEqual(toldBy(a, [turn({ five_hour: { used: 97, resets: at(-0.5) } })], now).limits, [], 'it has begun again');
  assert.equal(toldBy(a, [turn({ five_hour: { used: 60, resets: at(60) } }, { sign: now - 9 * 60_000 })], now).limits[0].used, 97);
});

test('an account that is busy keeps its numbers whole at every width', () => {
  const lim = (used, title) => ({ title, used, resets: null, main: true });
  const accounts = [{ name: 'claude-code', agent: 'claude-code', title: 'Claude Code', plan: 'Max 20x', who: 'ada@example.com', state: 'in', limits: [lim(91, 'Now, 5 hours'), lim(58, 'This week')], past: [] }];
  for (let width = 60; width <= 200; width += 1) {
    const lines = frame({ factories: [], view: 'accounts', at: 0, line: 0, now: Date.now(), accounts, missing: [], chats: [], work: { 'claude-code': { busy: 1 } } }, { width, height: 36 }).map(plain);
    const row = lines.find((l) => /\bmain\b/.test(l));
    if (row) assert.match(row, /91%.*58%/, `${width}`);
    else assert.match(lines.join('\n'), /1 busy[^]*58% of the week[^]*91% of 5 hours/, `${width}`); // a card
    if ([60, 160].includes(width)) assert.equal(!!row, width === 60, 'cards only where two have room');
  }
});

test('the menu and the page of the accounts point at the same one', () => {
  const a = (name, agent) => ({ name, agent, title: agent, state: 'in', can: true, chats: true, limits: [], past: [] });
  const state = { factories: [], view: 'accounts', at: 0, now: Date.now(), accounts: [a('claude-code', 'claude-code'), a('codex', 'codex'), a('work', 'claude-code')], missing: [], chats: [], side: true };
  for (const [line, id, says] of [[0, 'claude-code', /Claude/], [1, 'work', /Claude work/], [2, 'codex', /ChatGPT/]]) {
    assert.equal(choices(state)[line].id, `account:${id}`);
    const menu = frame({ ...state, line }, { width: 120, height: 44 }).map(plain).filter((l) => l.slice(0, 5).includes('▎'));
    assert.equal(menu.length, 1); assert.match(menu[0].slice(0, 34), says);
  }
});
