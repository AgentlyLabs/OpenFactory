import './tmp.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { answerOf, chatOf, newChatIn, send } from '../src/chats.mjs';
import { projectFolder } from '../src/base.mjs';
import { plain, size } from '../src/draw.mjs';
import { NOTHING } from '../src/factories.mjs';
import { finds, spot } from '../src/find.mjs';
import { commandOf, fill, newChat, newFactory } from '../src/form.mjs';
import { linesOf } from '../src/lines.mjs';
import { changesOf } from '../src/change.mjs';
import { folderFrom, press } from '../src/open.mjs';
import { choices, frame, settle, talkingTo } from '../src/screen.mjs';
import { waitFor } from './wait.mjs';

const dims = { width: 132, height: 44 };
const text = (state, d = dims) => frame(state, d).map(plain).join('\n');
const account = (name, used, more) => ({ name, agent: 'claude-code', title: 'Claude Code', state: 'in', limits: used === null ? [] : [{ title: 'week', used, main: true, resets: null }], ...more });
const said = (a) => ({ id: 'c1', title: 'Pricing', folder: '/p', account: a, running: false, at: new Date().toISOString(), turns: [{ n: 1, text: 'hi', account: a, agent: 'claude-code', items: [], live: '', error: null, running: false }] });
const type = (f, words) => [...words].reduce((x, c) => fill(x, c, c), f);

test('near the end of a plan the chat asks, offers the ones with most room, and moves nothing by itself', () => {
  const accounts = [account('claude-code', 97), account('claude-b', 40), account('claude-c', 12), account('claude-d', 99), account('claude-e', 5, { state: 'out' }), account('gem', 1, { agent: 'gemini-cli' })];
  const state = { chats: [said('claude-code')], chat: 'c1', view: 'chat', accounts, factories: [], status: {} };
  assert.deepEqual(talkingTo(state).move.map((a) => a.name), ['claude-c', 'claude-b']);
  assert.equal(talkingTo(state).account.name, 'claude-code');
  assert.match(text(state), /almost used up[^]*1 go on with .*12% used .*2 go on with .*40% used/);
  assert.deepEqual(talkingTo({ ...state, next: 'claude-c' }).move, []);
  assert.match(text({ ...state, next: 'claude-c' }), /Your next message goes there/);
  // With room, while it answers, or with nobody to move to, it asks nothing.
  assert.deepEqual(talkingTo({ ...state, accounts: [account('claude-code', 50), ...accounts.slice(1)] }).move, []);
  assert.deepEqual(talkingTo({ ...state, chats: [{ ...said('claude-code'), running: true }] }).move, []);
  assert.deepEqual(talkingTo({ ...state, accounts: [accounts[0], accounts[3], accounts[4]] }).move, []);
  for (const d of [{ width: 60, height: 14 }, { width: 80, height: 24 }]) { const out = frame(state, d); assert.equal(out.length, d.height); assert.ok(out.every((l) => size(l) <= d.width)); }
});

const status = { ...NOTHING, at: Date.now(), needs: [{ who: 'Main', what: 'Which price?', since: null }], working: [{ who: 'builder', what: 'Export notes', since: null }], rows: [{ id: 'merge', station: 'ship', title: 'Merge rule', state: 'fail' }], numbers: [],
  setup: { home: true, start: 'setup', team: { roles: [{ id: 'lead', name: 'Lead', edits: false, reviews: false, hands: ['builder'] }, { id: 'builder', name: 'Builder', edits: true, reviews: false, hands: ['reviewer'] }, { id: 'reviewer', name: 'Reviewer', edits: false, reviews: true, hands: [] }], flows: ['Build a feature', 'Fix a bug'], asks: 3, checks: 2, steps: 9 } } };
const all = { factories: [{ name: 'Shop', folder: '/shop' }, { name: 'Site', folder: '/site' }], at: 0, tab: 0, status: { '/shop': status, '/site': status }, chats: [said('work')], accounts: [account('claude-work', 3)] };

test('ctrl k finds everything by name, what waits for the person first, and leads to exactly that line', () => {
  const list = finds({ ...all, find: { words: '', at: 0 } });
  assert.equal(list[0].kind, 'for you');
  for (const kind of ['for you', 'factory', 'chat', 'account', 'do']) assert.ok(list.some((x) => x.kind === kind), kind);
  const one = finds({ ...all, find: { words: 'site price', at: 0 } });
  assert.equal(one.length, 1);
  const to = settle({ ...all, ...one[0].to, tab: 2 }, true);
  assert.deepEqual([to.at, choices(to)[to.line].title], [2, 'Which price?']);
  assert.deepEqual(finds({ ...all, find: { words: 'new factory', at: 0 } }).map((x) => x.act.form.kind), ['factory']);
  assert.match(text({ ...all, find: { words: 'zzz', at: 0 } }), /Nothing has that name/);
  // The chosen one stays chosen when something new stands above it.
  const chat = list.findIndex((x) => x.kind === 'chat');
  const more = { ...all, status: { ...all.status, '/shop': { ...status, needs: [...status.needs, { who: 'x', what: 'New question', since: null }] } } };
  const later = finds({ ...more, find: { words: '', at: 0 } });
  assert.equal(later[spot({ at: chat, on: list[chat].id }, later)].kind, 'chat');
  assert.equal(new Set(list.map((x) => x.id)).size, list.length);
  for (const d of [{ width: 60, height: 14 }, { width: 80, height: 24 }, dims]) { const out = frame({ ...all, find: { words: '', at: list.length - 1 } }, d); assert.equal(out.length, d.height); assert.ok(out.every((l) => size(l) <= d.width)); assert.ok(out.map(plain).join('\n').includes(list.at(-1).title)); }
});

test('a factory shows its six building blocks and its team, whatever the roles are called', () => {
  const out = text({ ...all, at: 1, tab: 4 });
  for (const part of [/Roles/, /Lead, Builder, Reviewer/, /Workflows/, /Build a feature, Fix a bug/, /Checks/, /Limits/, /3 of 9 steps/, /Standard/, /Numbers/, /The team/, /hands to Reviewer/]) assert.match(out, part);
  assert.doesNotMatch(text({ ...all, at: 1, tab: 4, status: { ...all.status, '/shop': { ...status, setup: { home: false, start: 'code' } } } }), /The team/);
});

test('what an agent can take on goes to a chat too, with the words the person read to their end', () => {
  const line = linesOf(status, 'Setup').find((x) => x.id === 'row:merge');
  const act = line.acts.find((a) => a.key === 'c');
  assert.equal(act.form.words, line.task);
  const open = { ...all, at: 1, tab: 4, open: line };
  assert.equal(press(open, 'c', { ready: false }).act, undefined);
  assert.equal(press(open, 'c', { ready: true }).act, act);
  const form = newChat({ names: ['a', 'b'], chats: { a: { words: true }, b: {} }, words: line.task, folder: '/shop' });
  assert.deepEqual(commandOf(form).args, ['a', null, line.task, '/shop']);
  // Past an account that takes no words, they are still there.
  assert.equal(fill(fill(form, '', 'down'), '', 'down').fields[0].value, line.task);
});

test('a chat can begin in another folder, and a factory in any, but never in the whole home folder', () => {
  const top = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'of-vision-')));
  assert.equal(folderFrom('~/x', top), path.join(os.homedir(), 'x'));
  assert.equal(folderFrom('x', top), path.join(top, 'x'));
  assert.equal(folderFrom('~x', top), path.join(top, '~x'));
  assert.equal(projectFolder(path.join(top, 'new')), path.join(top, 'new'));
  assert.ok(fs.statSync(path.join(top, 'new')).isDirectory());
  assert.throws(() => projectFolder(path.join(top, 'no', 'where')), /no folder/);
  assert.throws(() => projectFolder(os.homedir()), /home folder/);
  fs.writeFileSync(path.join(top, 'file'), '');
  assert.throws(() => projectFolder(path.join(top, 'file')), /not a folder/);
  assert.deepEqual(commandOf(type(newFactory(''), 'shop')).args, ['shop']);
  assert.equal(commandOf(newFactory('')).missing, 'folder');
  const paste = (f, t) => [...t].reduce((x, c) => fill(x, c, undefined, { quick: true }), f).fields[0].value;
  assert.deepEqual(['/tmp/other', '~/x', 'C:\\work'].map((t) => paste(newFactory('~/here'), t)), ['/tmp/other', '~/x', 'C:\\work'], 'a whole path that is pasted replaces the one suggested');
  assert.equal(type(newFactory('~/here'), '/sub').fields[0].value, '~/here/sub', 'what is typed goes on after it');
  assert.equal(type(newFactory('~/here'), '-2').fields[0].value, '~/here-2');
  assert.equal(type(newFactory('~/here'), '-2/x').fields[0].value, '~/here-2/x');
  assert.match(text({ ...all, form: newFactory('~/') }), /New factory[^]*The folder of your project/);
});

test('a task shows what it changed since it began, committed or not', () => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'of-change-'));
  const g = (...a) => spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-C', work, ...a], { encoding: 'utf8' }).stdout.trim();
  g('init', '-q'); fs.writeFileSync(path.join(work, 'a.txt'), 'one\ntwo\n'); g('add', '.'); g('commit', '-qm', 'a');
  const run = { id: 't1', work, base: g('rev-parse', 'HEAD'), steps: [{}] };
  fs.writeFileSync(path.join(work, 'b.txt'), 'new\n'); g('add', '.'); g('commit', '-qm', 'b');
  fs.writeFileSync(path.join(work, 'a.txt'), 'one\n'); fs.writeFileSync(path.join(work, 'c.txt'), 'c\n');
  const { id, as, files, plus, minus } = changesOf(run);
  assert.deepEqual({ id, as, files, plus, minus }, { id: 'task:t1', as: '1 false', files: [{ file: 'a.txt', plus: 0, minus: 1 }, { file: 'b.txt', plus: 1, minus: 0 }, { file: 'c.txt', plus: null, minus: 0 }], plus: 1, minus: 1 });
  // A step that ended is read again, and a folder that is gone is no crash.
  assert.notEqual(changesOf({ ...run, steps: [{ running: true }] }).as, changesOf(run).as);
  assert.match(changesOf({ ...run, work: path.join(work, 'gone') }).error, /folder is gone/);
  assert.match(changesOf({ ...run, base: 'gone' }).error, /gone/);
});

test('what an agent was not allowed to do is shown whole, and y allows exactly that and nothing wider', () => {
  const wants = (...all) => answerOf('claude-code', JSON.stringify({ type: 'result', permission_denials: all.map(([tool_name, tool_input]) => ({ tool_name, tool_input })) })).wants;
  assert.deepEqual(wants(['Bash', { command: 'npm test; git commit -m "a"' }]), [{ what: 'npm test; git commit -m "a"', rule: 'Bash(npm test; git commit -m "a")' }]);
  // A star stands for many commands, a hidden sign for something nobody saw, and a long one does not fit.
  for (const command of ['git commit -m "Fix (a) Bash support"', 'npm test \u202egnp', 'npm\u200b test', 'rm *.log', 'npm test\u001b[2K', `echo ${'x'.repeat(700)}`]) assert.equal(wants(['Bash', { command }])[0].rule, null, command.slice(0, 20));
  assert.deepEqual(wants(['WebFetch', { url: 'https://example.com/a' }], ['Edit', { file_path: '/etc/hosts' }]).map((x) => x.rule), ['WebFetch(domain:example.com)', null]);
  const chat = said('claude-work'); chat.turns[0].wants = wants(['Bash', { command: 'npm test' }]);
  const state = { ...all, view: 'chat', chat: 'c1', chats: [chat], up: 0 };
  assert.match(text(state), /It asks you first[^]*npm test[^]*y allow this and go on/);
  assert.equal(talkingTo(state).may.length, 1);
  const both = { ...said('claude-work') }; both.turns[0].wants = wants(['Edit', { file_path: '/etc/hosts' }], ['Bash', { command: 'npm test' }]);
  assert.match(text({ ...state, chats: [both] }), /npm test[^]*Edit \/etc\/hosts[^]*only be allowed in its own app/);
  // Not while it is scrolled away, for another account, in a window too low for it, or for an agent that takes no such word.
  assert.equal(talkingTo({ ...state, up: 3 }).may.length, 0);
  assert.equal(talkingTo({ ...state, next: 'x', accounts: [...all.accounts, account('x', 1)] }).may.length, 0);
  assert.equal(talkingTo({ ...state, room: 90, high: 8 }).may.length, 0);
  assert.equal(talkingTo({ ...state, room: 46, high: 40 }).may.length, 0);
  assert.equal(talkingTo({ ...state, note: 'It did not work' }).may.length, 0);
  assert.match(text({ ...state, alone: { 'claude-work': true }, model: 'a-model-with-a-very-long-name-indeed', draft: 'x' }, { width: 60, height: 24 }), /works by itself/);
  assert.equal(talkingTo({ ...state, accounts: [account('claude-work', 3, { agent: 'codex' })] }).may.length, 0);
});

test('what was allowed holds in its chat only, and working by itself until it is taken back', { skip: process.platform === 'win32' }, async () => {
  const top = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'of-allow-'))); process.env.OPENFACTORY_HOME = path.join(top, 'home');
  const file = path.join(top, 'agent.mjs');
  fs.writeFileSync(file, `#!${process.execPath}\nimport fs from 'node:fs';fs.readFileSync(0);fs.appendFileSync(${JSON.stringify(path.join(top, 'calls'))}, JSON.stringify(process.argv.slice(2)) + '\\n');console.log(JSON.stringify({ type: 'result', is_error: false }));`, { mode: 0o755 });
  const who = { name: 'claude-code', agent: 'claude-code', title: 'Claude Code', env: {} };
  const calls = () => (fs.existsSync(path.join(top, 'calls')) ? fs.readFileSync(path.join(top, 'calls'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : []);
  const go = async (id, more) => { send(id, who, 'hi', { file, env: process.env, ...more }); await waitFor(() => { const c = chatOf(id); return c.turns.at(-1).done && !c.running; }, 'the end of the answer'); return calls().at(-1); };
  const after = (a, k) => { const i = a.indexOf(k); return i < 0 ? [] : a.slice(i + 1); };
  const id = newChatIn(top, 'one');
  assert.deepEqual(after(await go(id), '--allowedTools'), []);
  assert.deepEqual(after(await go(id, { allow: ['Bash(npm test)'] }), '--allowedTools'), ['Bash(npm test)']);
  const alone = await go(id, { alone: true });
  assert.equal(alone[alone.lastIndexOf('--permission-mode') + 1], 'auto');
  assert.deepEqual(after(alone, '--allowedTools'), ['Bash(npm test)']);
  assert.ok((await go(id)).includes('auto'));
  assert.ok(!(await go(id, { alone: false })).includes('auto'));
  assert.deepEqual(after(await go(newChatIn(top, 'two')), '--allowedTools'), []);
});

test('the words stand on the page they are handed on from, also with no agent of ours here, and what is typed is never hidden', () => {
  const built = linesOf({ ...status, built: { ask: 'Set it up.', files: [], refused: [], rows: { of: 9, before: 0, now: 4 } } }, 'Setup').find((x) => x.id === 'setup');
  assert.match(text({ ...all, at: 1, tab: 4, open: built, helpers: [] }), /What your agent is told[^]*Set it up/);
  const low = { chats: [said('claude-code')], chat: 'c1', view: 'chat', accounts: [account('claude-code', 97), account('claude-b', 4)], factories: [], status: {}, draft: `${'word '.repeat(60)}THE-END` };
  assert.match(text(low, { width: 60, height: 14 }), /THE-END/);
  // An agent that answers here takes the words too, not only one that opens with them.
  assert.equal(newChat({ names: ['o'], chats: { o: { ask: { first: [], next: [] } } }, words: 'Fix it', folder: '/p' }).fields[0].value, 'Fix it');
});
