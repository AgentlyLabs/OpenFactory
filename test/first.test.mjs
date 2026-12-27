// The screen as a person meets it: keys go in as a terminal sends them, and what stands on the lines is read.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import { AGENTS } from '../src/agents.mjs';
import { changeWait, chatOf, chats, newChatIn, sendAfter, sendWait, takeBack, waitIn } from '../src/chats.mjs';
import { keepAccount, leaveAccount, newAccount, readyName, unsettled } from '../src/accounts.mjs';
import { answering, commandIn, suggest } from '../src/commands.mjs';
import { connectLines, connectPage, nextStep } from '../src/connect.mjs';
import { plain, setDepth, size, whole } from '../src/draw.mjs';
import { waiting } from '../src/talk.mjs';
import { finds } from '../src/find.mjs';
import { fits, helpPage, homeLines } from '../src/home.mjs';
import { actOf, foot, helpOf, KEYS } from '../src/keymap.mjs';
import { press, show } from '../src/open.mjs';
import { choices, frame, settle, talkingTo } from '../src/screen.mjs';
import { byRow, edit } from '../src/edit.mjs';
import { keepPreset, presetFor, presets, set, settings } from '../src/who.mjs';
import { CLI } from './helpers.mjs';

// A try never reaches a program this computer really has: it is found only on the PATH below.
for (const a of AGENTS) delete a.places;

const UP = '\x1b[A'; const DOWN = '\x1b[B'; const ESC = '\x1b'; const ENTER = '\r';
const posix = { skip: process.platform === 'win32' && 'the stand-in agents are scripts with a first line' };

// Stands in for Claude Code and Codex, and writes down each call.
const AGENT = `#!${process.execPath}
import fs from 'node:fs'; import path from 'node:path';
const me = path.basename(process.argv[1]); const top = path.dirname(path.dirname(process.argv[1])); const args = process.argv.slice(2);
const how = JSON.parse(fs.readFileSync(path.join(top, 'how.json'), 'utf8'))[me];
const mark = path.join(top, me + '.signed'); const isIn = ['in', 'late'].includes(how) || fs.existsSync(mark);
const wait = (ms) => new Promise((r) => setTimeout(r, ms)); const say = (o) => console.log(JSON.stringify(o));
if (args[1] === 'status') { if (how === 'hang') await wait(60000); if (how === 'late') await wait(900); if (!isIn) process.exit(1); if (me === 'claude') say({ loggedIn: true, subscriptionType: 'max' }); process.exit(0); }
if (args[0] === 'login' || args[1] === 'login') { if (how === 'cancel') process.exit(1); fs.writeFileSync(mark, ''); process.exit(0); }
if (args.includes('/usage')) { say({ result: 'Current session: 34% used' }); process.exit(0); }
if (args[0] === 'app-server') process.exit(1);
const told = fs.readFileSync(0, 'utf8').trim(); fs.appendFileSync(path.join(top, 'calls'), JSON.stringify({ me, args, told }) + '\\n');
if (/slow/.test(told)) await wait(1200);
if (/break/.test(told)) { console.error('It broke'); process.exit(1); }
const text = /ask me/.test(told) ? 'Red or blue?' : 'Done.';
if (me === 'codex') { say({ type: 'thread.started', thread_id: 't' }); say({ type: 'item.completed', item: { id: 'i', type: 'agent_message', text } }); say({ type: 'turn.completed' }); }
else { say({ type: 'system', session_id: args[args.findIndex((a) => ['--session-id', '--resume'].includes(a)) + 1] }); say({ type: 'assistant', message: { content: [{ type: 'text', text }] } }); say({ type: 'result', is_error: false, permission_denials: /need/.test(told) ? [{ tool_name: 'Bash', tool_input: { command: 'npm test' } }] : [] }); }
`;

/** The real screen in a made-up terminal, with an empty home of its own. */
async function open(agents, { width = 132, height = 38, fresh = true, at, before } = {}, does) {
  const top = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'of-first-')));
  for (const d of ['bin', 'user/my-app', 'home']) fs.mkdirSync(path.join(top, d), { recursive: true });
  fs.writeFileSync(path.join(top, 'package.json'), '{"type":"module"}');
  const install = (name, how) => { agents[name] = how; fs.writeFileSync(path.join(top, 'how.json'), JSON.stringify(agents)); fs.writeFileSync(path.join(top, 'bin', name), AGENT, { mode: 0o755 }); };
  fs.writeFileSync(path.join(top, 'how.json'), '{}');
  for (const [name, how] of Object.entries(agents)) install(name, how);
  const old = {};
  const env = { PATH: `${path.join(top, 'bin')}${path.delimiter}/usr/bin${path.delimiter}/bin`, HOME: path.join(top, 'user'), USERPROFILE: path.join(top, 'user'), OPENFACTORY_HOME: path.join(top, 'home'), CLAUDE_CONFIG_DIR: undefined, CODEX_HOME: undefined };
  for (const [k, v] of Object.entries(env)) { old[k] = process.env[k]; if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  const folder = at === 'home' ? path.join(top, 'user') : path.join(top, 'user/my-app');
  const screens = [];
  const start = (more = {}) => {
    const stdin = Object.assign(new PassThrough(), { isTTY: true, setRawMode() {} });
    const rows = new Map(); const heard = {};
    const stdout = { columns: width, rows: height, isTTY: true, write(t) { for (const p of t.split(/(?=\x1b\[\d+;1H|\x1b\[2J|\x1b\[J)/)) { const m = /^\x1b\[(\d+);1H([^]*)\x1b\[K/.exec(p); if (m) rows.set(Number(m[1]), plain(m[2])); else if (p.startsWith('\x1b[2J')) rows.clear(); } return true; }, on(e, f) { heard[e] = f; }, off() {} };
    const s = { done: show([], CLI, { env: { NO_COLOR: '1' }, folder: 'my-app', fresh, wide: at === 'home', here: folder, add() {}, find: () => [], hide() {}, io: { stdin, stdout }, ...more }), stdin,
      text: () => [...rows].sort((a, b) => a[0] - b[0]).map((r) => r[1]).join('\n'),
      size: (w, h) => { stdout.columns = w; stdout.rows = h; rows.clear(); heard.resize(); },
      async until(what, ms = 9000) { const from = Date.now(); while (!what.test(s.text())) { if (Date.now() - from > ms) assert.fail(`never saw ${what} in\n${s.text()}`); await new Promise((r) => setTimeout(r, 20)); } },
      async key(k) { s.keys = (s.keys ?? 0) + 1; stdin.write(k); await new Promise((r) => setTimeout(r, k === ESC ? 620 : 170)); },
      async type(words) { for (const c of words) { stdin.write(c); await new Promise((r) => setTimeout(r, 14)); } await new Promise((r) => setTimeout(r, 60)); } };
    screens.push(s);
    return s;
  };
  try {
    before?.(folder);
    await does(start(), { top, folder, install, start, calls: () => (fs.existsSync(path.join(top, 'calls')) ? fs.readFileSync(path.join(top, 'calls'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : []) });
  } finally {
    for (const s of screens) { s.stdin.write('\x03'); await new Promise((r) => setTimeout(r, 50)); s.stdin.write('\x03'); await Promise.race([s.done, new Promise((r) => setTimeout(r, 3000))]); }
    for (const [k, v] of Object.entries(old)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
    fs.rmSync(top, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
}

test('with everything signed in, one Enter leads to the box and a second one sends', posix, () => open({ claude: 'in', codex: 'in' }, {}, async (s, { calls, folder }) => {
  await s.until(/Claude +✓ Ready[^]*ChatGPT +✓ Ready[^]*▸ Continue\W+with Claude and ChatGPT/);
  await s.key(ENTER);
  await s.until(/What do you want to do\?/);
  await s.type('q?xa, hello'); // each of these is a shortcut elsewhere
  assert.match(s.text(), /❯ q\?xa, hello/);
  await s.key(ENTER);
  await s.until(/Done\./);
  assert.equal(s.keys, 2);
  assert.deepEqual(calls().map((c) => [c.me, c.told]), [['claude', 'q?xa, hello']]);
  assert.equal(chats()[0].folder, folder);
}));

test('one that is not signed in signs in with its own app and comes back ready, and a sign-in that was left says so', posix, async () => {
  await open({ claude: 'out' }, {}, async (s) => {
    await s.until(/Claude +○ Found, not signed in/);
    await s.key(ENTER);
    await s.until(/Claude +✓ Ready[^]*▸ Continue/);
    await s.key(ENTER);
    await s.type('hello');
    await s.key(ENTER);
    await s.until(/Done\./);
    assert.equal(s.keys, 3);
  });
  await open({ claude: 'cancel' }, { width: 80, height: 24 }, async (s) => {
    await s.until(/not signed in/);
    await s.key(ENTER);
    await s.until(/is not signed in: its sign-in was closed or did not work\.\s+Press\W+Enter\s+to\s+try\s+again/);
    await s.key('c'); // going on without one is always possible
    await s.until(/What do you want to do\?/);
    await s.type('hello');
    await s.key(ENTER);
    assert.match(s.text(), /What you wrote stays in the box[^]*Found, not signed in/);
  });
});

test('with nothing installed the first line says how to get it, and one that is installed meanwhile is found', posix, () => open({}, {}, async (s, { install }) => {
  await s.until(/Not installed yet[^]*Claude/);
  assert.doesNotMatch(s.text(), /✓ Ready/);
  await s.key(ENTER);
  assert.match(s.text(), /claude\.ai\/install\.sh/);
  install('claude', 'in');
  await s.until(/Claude +✓ Ready/);
  await s.key(ENTER);
  await s.type('hello');
  await s.key(ENTER);
  await s.until(/Done\./);
  assert.ok(s.keys <= 4, String(s.keys));
}));

test('one that never answers holds nothing up, and the page fits when the window changes', posix, () => open({ claude: 'hang', codex: 'in' }, {}, async (s) => {
  await s.until(/ChatGPT +✓ Ready[^]*▸ Continue/);
  s.size(80, 24);
  await s.until(/Continue/);
  assert.ok(s.text().split('\n').every((l) => size(l) <= 80));
  await s.key(ESC);
  await s.until(/What do you want to do\?/);
}));

test('Esc leaves the box, letters are keys again, and ? shows the keys of the page', posix, () => open({ claude: 'in' }, { fresh: false }, async (s) => {
  await s.until(/What do you want to do\?/);
  await s.key(ESC);
  await s.key('?');
  await s.until(/Keys and help/);
  await s.key(ESC);
  await s.key(',');
  await s.until(/Settings[^]*New chats start with/);
  await s.key(ESC);
  await s.type('?');
  assert.match(s.text(), /❯ \?/);
}));

test('a chat in the whole home folder starts only after a second Enter', posix, () => open({ claude: 'in' }, { fresh: false, at: 'home' }, async (s, { calls }) => {
  await s.until(/✻ Claude/);
  await s.type('hello');
  await s.key(ENTER);
  await s.until(/whole home folder/);
  assert.equal(chats().length, 0);
  await s.type('!');
  await s.key(ENTER); // the words changed, so it asks again
  assert.equal(chats().length, 0);
  await s.key(ENTER);
  await s.until(/Done\./);
  assert.equal(calls().length, 1);
}));

test('what is written ahead waits, can be taken back, and is sent once when the answer ended well', posix, () => open({ claude: 'in' }, { fresh: false }, async (s, { calls, start }) => {
  await s.until(/✻ Claude/);
  await s.type('a slow one');
  await s.key(ENTER);
  const other = start(); // a second screen on the same chats
  await s.type('second'); await s.key(ENTER);
  await s.type('third'); await s.key(ENTER);
  assert.match(s.text(), /Waiting, sent when it is done[^]*second[^]*third/);
  await s.key(UP);
  await s.until(/❯ third/);
  await s.key('\x15');
  await s.until(/▎ second[^]*Done\.[^]*❯ Say something/);
  await new Promise((r) => setTimeout(r, 800));
  assert.deepEqual(calls().map((c) => c.told), ['a slow one', 'second']);
  // In an empty box up brings back what they said, and a wheel, which sends several at once, does not.
  await s.key(UP); await s.key(UP);
  assert.match(s.text(), /❯ a slow one/);
  await s.key(DOWN);
  assert.match(s.text(), /❯ second/);
  await s.key('\x15');
  await s.key(UP.repeat(5));
  assert.match(s.text(), /❯ Say something/);
  assert.ok(other);
}));

test('with nobody signed in, Enter leads to the sign-in, and the words are still there after it', posix, () => open({ claude: 'out' }, { fresh: false }, async (s, { calls }) => {
  await s.until(/What do you want to do/);
  await s.type('Say hello'); await s.key(ENTER);
  await s.until(/Connect your AI[^]*What you wrote stays[^]*Found, not signed in/);
  assert.equal(calls().length, 0);
  await s.key(ENTER);
  await s.until(/Claude +✓ Ready[^]*▸ Continue/);
  await s.key(ENTER);
  await s.until(/❯ Say hello/);
  await s.key(ENTER);
  await s.until(/▎ Say hello[^]*Done\./);
}));

test('a message whose screen was closed before the answer came is not sent by the next one, and says why', posix, () => open({ claude: 'in' }, { fresh: false }, async (s, { calls, start }) => {
  await s.until(/✻ Claude/);
  await s.type('a slow one'); await s.key(ENTER);
  await s.type('later'); await s.key(ENTER);
  await s.key('\x03');
  await s.done;
  await new Promise((r) => setTimeout(r, 1600));
  const again = start({ view: 'chats' });
  await again.until(/a slow one/);
  await again.key(ENTER);
  await again.until(/Not sent, because OpenFactory was closed[^]*later/);
  assert.equal(calls().length, 1);
  await again.key(ENTER);
  await again.until(/▎ later[^]*Done\./);
}));

test('nothing that waits is sent after a question, an error or a stop', posix, () => open({ claude: 'in' }, { fresh: false }, async (s, { calls }) => {
  await s.until(/✻ Claude/);
  for (const [words, why] of [['ask me slow', /Not sent, because it asked/], ['slow break', /Not sent, because/], ['slow stop', /Not sent, because/]]) {
    await s.type(words); await s.key(ENTER);
    await s.type('next'); await s.key(ENTER);
    if (words === 'slow stop') await s.key('\x18');
    await s.until(why);
    await new Promise((r) => setTimeout(r, 500));
    assert.equal(calls().filter((c) => /next$/.test(c.told)).length, 0, words);
    await s.key(UP); await s.key('\x15');
  }
}));

test('commands change who answers, and other words with a slash go to the agent as they are', posix, () => open({ claude: 'in', codex: 'in' }, { fresh: false, before: () => keepPreset({ name: 'plan', account: 'claude-code', model: 'big' }) }, async (s, { calls }) => {
  await s.until(/⬡ ChatGPT/);
  await s.type('/account codex'); await s.key(ENTER);
  await s.until(/my-app +⬡ ChatGPT/);
  await s.type('hello'); await s.key(ENTER);
  await s.until(/Done\./);
  await s.type('/');
  assert.match(s.text(), /\/model[^]*\/account[^]*\/use[^]*\/new[^]*\/help/);
  await s.type('use plan'); await s.key(ENTER);
  await s.until(/✻ Claude · big/);
  await s.type('/usr/bin is what?'); await s.key(ENTER);
  await s.until(/is what\?[^]*Done\.[^]*❯ Say something/);
  const [first, second] = calls();
  assert.equal(first.me, 'codex');
  assert.equal(second.args[second.args.indexOf('--model') + 1], 'big');
  assert.match(second.told, /\/usr\/bin is what\?$/);
}));

test('a command is only one when it is complete, and the list offers what fits', () => {
  assert.deepEqual([commandIn('/model opus', 'chat'), commandIn('/new', 'chat'), commandIn('/use', 'chat')].map((c) => [c.name, c.arg, !!c.lacks]), [['model', 'opus', false], ['new', '', false], ['use', '', true]]);
  for (const t of ['/usr/bin', '/models', 'say /new', '/new and more', '/help me with this', '/review']) assert.equal(commandIn(t, 'chat'), null, t);
  assert.deepEqual(suggest('/acc', 'chat', { accounts: [], presets: [] }).map((x) => x.text.trim()), ['/account']);
  assert.deepEqual(suggest('/use p', 'chat', { accounts: [], presets: [{ name: 'plan', account: 'a' }, { name: 'quick', account: 'b' }] }).map((x) => x.text), ['/use plan']);
  assert.equal(suggest('/usr', 'chat', { accounts: [], presets: [] }), null);
});

test('a preset is kept in a new file each time, and one whose account is gone says so', () => {
  const before = process.env.OPENFACTORY_HOME;
  process.env.OPENFACTORY_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'of-preset-'));
  try {
    keepPreset({ name: 'plan', account: 'claude', model: 'big' });
    keepPreset({ name: 'plan', account: 'claude', model: 'bigger' }, { was: 'plan' });
    assert.deepEqual(presets().map((p) => [p.name, p.model]), [['plan', 'bigger']]);
    assert.equal(presetFor('plan', [{ name: 'claude', agent: 'claude-code', state: 'in' }], presets()).model, 'bigger');
    assert.throws(() => presetFor('plan', [{ name: 'codex', agent: 'codex', state: 'in' }], presets()), /claude/);
    set('opening', false);
    set('opening', true);
    assert.equal(settings().opening, true);
    assert.ok(fs.readdirSync(path.join(process.env.OPENFACTORY_HOME, 'settings')).length >= 2, 'nothing is written over');
  } finally { fs.rmSync(process.env.OPENFACTORY_HOME, { recursive: true }); if (before === undefined) delete process.env.OPENFACTORY_HOME; else process.env.OPENFACTORY_HOME = before; }
});

test('the footer, the help and the keys come from one table', () => {
  for (const [place, acts] of Object.entries(KEYS)) {
    const seen = new Map();
    for (const [act, k] of Object.entries(acts)) for (const key of k.keys) { assert.ok(!seen.has(key), `${place}: ${key} means ${seen.get(key)} and ${act}`); seen.set(key, act); assert.equal(actOf(place, key), act); }
    for (const act of Object.keys(acts)) assert.equal(foot(place, act)[0], acts[act].show);
    assert.ok(helpOf(place).length);
  }
  for (const place of ['page', 'box', 'chat', 'connect']) for (const [width, height] of [[80, 24], [132, 38]]) {
    const lines = frame({ factories: [], status: {}, view: 'home', help: place, accounts: [], chats: [], missing: [], wish: {}, here: '/x' }, { width, height });
    assert.equal(lines.length, height);
    const text = lines.map(plain).join('\n');
    for (const [show] of helpOf(place)) assert.ok(text.includes(show), `${show} of ${place} at ${width}`);
  }
});

const account = (name, more) => ({ name, agent: 'claude-code', title: 'Claude Code', state: 'in', limits: [], can: true, ...more });
test('the lines of the first pages: what is here first, the sensible one chosen, and nothing said twice', () => {
  const lines = (list, missing = []) => connectLines(list.map((a) => ({ id: `account:${a.name}`, of: a, parts: [], acts: [] })), missing);
  const full = lines([account('claude'), account('codex', { agent: 'codex', title: 'Codex', limits: [{ main: true, used: 100, title: 'This week' }] })]);
  const page = connectPage(full, { line: 2, tick: 0 }, 92).map(plain).join('\n');
  assert.match(page, /Claude +✓ Ready[^]*ChatGPT +! Used up for now[^]*Continue\W+with Claude\n/);
  const mixed = lines([account('codex', { agent: 'codex', state: 'out' }), account('claude')], [{ agent: 'gemini-cli', title: 'Gemini' }]);
  assert.deepEqual(mixed.map((l) => l.of?.name ?? l.missing?.agent ?? l.id), ['claude', 'codex', 'gemini-cli', 'continue']);
  assert.equal(mixed[nextStep(mixed)].id, 'continue');
  const none = lines([account('claude', { state: 'out' })]);
  assert.equal(none[nextStep(none)].of.name, 'claude');
  assert.ok(mixed.every((l, i) => mixed.findIndex((x) => x.id === l.id) === i));
  // Beside the menu the accounts and factories are not listed again.
  const all = { accounts: [account('a')], chats: [], factories: [{ name: 'F', folder: '/f' }] };
  assert.ok(homeLines(all, fits(30)).some((l) => l.use === 'a') && !homeLines({ ...all, beside: true }, fits(30)).some((l) => l.use || l.of));
});

test('a wish only fills the box, and find offers what can be done', () => {
  const state = settle({ factories: [], status: {}, view: 'home', writing: false, at: 0, line: 0, accounts: [account('claude-code')], chats: [], missing: [], presets: [{ name: 'plan', account: 'claude-code' }], wish: {}, here: '/x', high: 30, beside: true });
  const lines = choices(state);
  const at = lines.findIndex((l) => l.fill);
  const after = press({ ...state, line: at }, 'return', { lines });
  assert.deepEqual([after.wish.words, after.writing, after.view], [lines[at].fill, true, 'home']);
  const acts = finds({ ...state, find: { words: '', at: 0 } }).filter((x) => x.kind === 'do').map((x) => x.title);
  for (const t of ['New chat', 'Use the preset plan', 'New chat with Claude', 'Add an account', 'Connect your AI', 'Settings and presets', 'Keys and help']) assert.ok(acts.includes(t), t);
});

test('every new page fits its window, with and without colour', () => {
  const chat = { id: 'c', title: '長い '.repeat(40), folder: '/p', account: 'a', at: new Date().toISOString(), turns: [], waits: [] };
  const base = { factories: [{ name: 'F', folder: '/f' }], status: {}, at: 0, line: 0, accounts: [account('a', { limits: [{ title: 'week', used: 91, main: true }] }), account('b', { state: 'out' }), account('c', { state: 'late' })], chats: [chat, { ...chat, id: 'd' }], missing: [{ agent: 'gemini-cli', title: 'Gemini', docs: 'https://example.com', install: 'get it' }], presets: [{ name: 'plan', account: 'a', model: 'm'.repeat(80) }, { name: 'gone', account: 'z' }], set: {}, wish: { words: 'word '.repeat(200) }, here: `/${'x'.repeat(200)}`, note: 'n'.repeat(300) };
  try {
    for (const depth of [0, 24]) { setDepth(depth); for (const [width, height] of [[60, 18], [80, 24], [132, 38], [220, 60]]) for (const more of [{ view: 'home', writing: true }, { view: 'home' }, { view: 'settings' }, { view: 'accounts', meet: true }, { view: 'accounts' }, { view: 'home', help: 'page' }]) {
      const out = frame({ ...base, ...more }, { width, height });
      assert.equal(out.length, height);
      for (const l of out) assert.ok(size(l) <= width, `${JSON.stringify(more)} ${size(l)} in ${width}`);
    } }
  } finally { setDepth(0); }
  assert.ok(helpPage('page', 100).length);
});

const modelOf = (c) => (c.args.includes('--model') ? c.args[c.args.indexOf('--model') + 1] : '');
const alone = (c) => c.args.lastIndexOf('auto') > 0;

test('a waiting message goes with what stood beside it, never with what the one before it had', posix, () => open({ claude: 'in' }, { fresh: false }, async (s, { calls }) => {
  await s.until(/✻ Claude/);
  await s.type('first slow'); await s.key(ENTER);
  await s.until(/It answers/);
  await s.key('\x02'); // by itself
  await s.type('/model opus'); await s.key(ENTER);
  await s.type('two'); await s.key(ENTER);
  await s.until(/two +✻ Claude · opus · works by itself/);
  await s.type('three'); await s.key(ENTER);
  await s.until(/three +✻ Claude · asks first/);
  await s.until(/▎ three[^]*Done\./);
  assert.deepEqual(calls().map((c) => [c.told, modelOf(c), alone(c)]), [['first slow', '', false], ['two', 'opus', true], ['three', '', false]]);
}));

test('of several held messages Enter sends the first, to the account that was chosen since', posix, () => open({ claude: 'in', codex: 'in' }, { fresh: false }, async (s, { calls }) => {
  await s.until(/⬡ ChatGPT/);
  await s.type('ask me slow'); await s.key(ENTER);
  for (const w of ['one', 'two']) { await s.type(w); await s.key(ENTER); }
  await s.until(/Not sent, because it asked[^]*one +✻ Claude[^]*two +✻ Claude[^]*enter sends the first +↑ takes back the last/);
  await s.key('\x13');
  await s.until(/one +⬡ ChatGPT[^]*two +✻ Claude/);
  assert.deepEqual(chats()[0].waits.map((w) => w.account), ['codex', 'claude-code']); // it stands with the message, not only on this screen
  await s.key(ENTER);
  await s.until(/▎ one[^]*Not sent, because it asked[^]*two +✻ Claude[^]*enter sends it/); // it was told the question, and asks it too
  await s.key(ENTER);
  await s.until(/▎ two/);
  assert.deepEqual(calls().map((c) => [c.me, c.told.split('\n').at(-1)]), [['claude', 'ask me slow'], ['codex', 'one'], ['claude', 'two']]);
}));

test('a long paste arrives whole', posix, () => open({ claude: 'in' }, { fresh: false }, async (s, { calls }) => {
  await s.until(/✻ Claude/);
  const long = `start ${'many words '.repeat(3000)}end`;
  s.stdin.write(`\x1b[200~${long}\x1b[201~`);
  await s.until(/words end/);
  await s.key(ENTER);
  await s.until(/Done\./);
  assert.equal(calls()[0].told, long);
}));

test('the chosen folder stays while an account is connected', posix, () => open({ claude: 'out' }, { fresh: false }, async (s, { top }) => {
  const other = path.join(top, 'user/other'); fs.mkdirSync(other);
  await s.until(/say what|own words/i);
  await s.type(`/folder ${other}`); await s.key(ENTER);
  await s.until(/in \S*other/);
  await s.type('hello'); await s.key(ENTER);
  await s.until(/Connect your AI[^]*Found, not signed in/);
  await s.key(ENTER);
  await s.until(/Claude +✓ Ready[^]*▸ Continue/);
  await s.key('c');
  await s.until(/❯ hello[^]*in \S*other/);
  await s.key(ENTER);
  await s.until(/Done\./);
  assert.equal(chats()[0].folder, other);
}));

test('a chat with an account that was chosen by name takes no preset and no model from before', posix, () => open({ claude: 'in', codex: 'in' }, { fresh: false, before: () => keepPreset({ name: 'plan', account: 'claude-code', model: 'opus' }) }, async (s, { calls }) => {
  await s.until(/⬡ ChatGPT/);
  await s.key('\t');
  await s.until(/✻ Claude · opus/);
  await s.key('\x0b'); await s.type('new chat with chatgpt'); await s.key(ENTER);
  await s.type('hi'); await s.key(ENTER);
  await s.until(/Done\./);
  assert.deepEqual(calls().map((c) => [c.me, modelOf(c)]), [['codex', '']]);
}));

test('Enter takes the command that is lit, and a command leaves no draft', posix, () => open({ claude: 'in' }, { fresh: false }, async (s, { calls }) => {
  await s.until(/✻ Claude/);
  await s.type('hello'); await s.key(ENTER);
  await s.until(/Done\./);
  await s.type('/he'); await s.key(ENTER);
  await s.until(/Keys in a chat/);
  await s.key(ESC);
  await s.type('/new'); await s.key(ENTER);
  await s.until(/What do you want to do\?/);
  await s.type('half a wish');
  await s.key(ESC); await s.key('c'); await s.key(ENTER);
  await s.until(/❯ Say something/);
  await s.type('/new'); await s.key(ENTER);
  await s.until(/❯ half a wish/);
  assert.equal(calls().length, 1);
}));

test('with words in the box the arrows stay in it, and leaving with words asks once', posix, () => open({ claude: 'in' }, { fresh: false }, async (s) => {
  await s.until(/✻ Claude/);
  await s.type('ab'); await s.key('\x1b\r'); await s.type('cd');
  await s.key(UP); await s.type('X'); await s.key(DOWN); await s.key(DOWN); await s.type('q');
  assert.match(s.text(), /❯ abX[^]*cdq/);
  await s.key(ESC); await s.key('q');
  await s.until(/not sent yet/);
  assert.match(s.text(), /abX/);
  await s.key('j'); await s.key('q');
  await s.until(/not sent yet/);
  await s.key('q');
  await Promise.race([s.done, new Promise((_, no) => setTimeout(() => no(new Error('it did not leave')), 2000))]);
}));

test('one more account that was not signed in is not kept, and its name is free again', posix, () => open({ claude: 'cancel', codex: 'in' }, {}, async (s, { top, install }) => {
  install('claude', 'in');
  await s.until(/Claude +✓ Ready[^]*a add another/);
  install('claude', 'cancel');
  await s.key('?'); await s.until(/Keys while you connect your AI[^]*One more account of the same AI/); await s.key(ESC);
  for (let i = 0; i < 6; i += 1) await s.key(UP);
  await s.key('a');
  await s.until(/was not added/);
  assert.ok(!fs.existsSync(path.join(top, 'home/accounts/work/account.json')));
  assert.equal(readyName('claude-code', 'Claude'), 'work');
  assert.ok(fs.existsSync(path.join(top, 'home/accounts/work/left-1')));
}));

test('two more accounts at once get two names, and one whose screen ended meanwhile is found at the next start', posix, async () => {
  await open({ claude: 'late', codex: 'in' }, {}, async (s, { top }) => {
    await s.until(/Claude +✓ Ready[^]*a add another/);
    for (let i = 0; i < 6; i += 1) await s.key(UP);
    await s.key('a'); await s.until(/Looking whether/); await s.key('a');
    await s.until(/3 connected/);
    for (const n of ['work', 'claude-2']) assert.equal(JSON.parse(fs.readFileSync(path.join(top, 'home/accounts', n, 'account.json'), 'utf8')).name, n);
  });
  const begun = () => { const at = path.join(process.env.OPENFACTORY_HOME, 'accounts/work'); fs.mkdirSync(path.join(at, 'home'), { recursive: true }); fs.writeFileSync(path.join(at, 'begun-1.json'), JSON.stringify({ agent: 'claude-code', pid: 2 ** 22 + 1, at: new Date().toISOString() })); };
  for (const [how, file] of [['in', 'account.json'], ['out', 'left-1']]) await open({ claude: how }, { before: begun }, async (s, { top }) => {
    const at = path.join(top, 'home/accounts/work', file);
    for (let i = 0; i < 200 && !fs.existsSync(at); i += 1) await new Promise((r) => setTimeout(r, 30));
    assert.ok(fs.existsSync(at), how);
  });
});

test('after a permission question each message goes with what was stored for it', posix, () => open({ claude: 'in' }, { fresh: false }, async (s, { calls }) => {
  await s.until(/✻ Claude/);
  await s.type('/model opus'); await s.key(ENTER);
  await s.type('need slow'); await s.key(ENTER);
  await s.until(/It answers/);
  await s.key('\x02'); await s.type('/model haiku'); await s.key(ENTER);
  await s.type('next'); await s.key(ENTER);
  await s.until(/It asks you first[^]*next +✻ Claude · haiku · works by itself[^]*y allow this/);
  await s.key('\x02');
  await s.until(/next +✻ Claude · haiku · asks first/); // a choice made now is one for that message
  await s.key('\x02');
  await s.until(/next +✻ Claude · haiku · works by itself/);
  await s.key('\x02'); await new Promise((r) => setTimeout(r, 800));
  await s.key('y');
  await s.until(/▎ next[^]*Done\./);
  assert.deepEqual(calls().map((c) => [c.told.split('\n').at(-1), modelOf(c), alone(c)]), [['need slow', 'opus', false], ['Go on.', 'opus', false], ['next', 'haiku', false]]);
}));

test('whether to leave without unsent words is asked where it is always in sight', posix, () => open({ claude: 'in' }, { fresh: false, width: 80, height: 16 }, async (s) => {
  await s.until(/✻ Claude/);
  await s.type(`${'many words '.repeat(20)}x`); await s.key('\x1b\r'); await s.type('a'); await s.key('\x1b\r'); await s.type('b'); await s.key(ENTER);
  await s.until(/Done\./);
  await s.type('draft'); await s.key('\x1b[5~'); await s.key('\x1b[5~'); await s.key('\x03');
  assert.match(s.text(), /not sent yet\. Same key again: leave/);
  await s.key('j');
  assert.doesNotMatch(s.text(), /not sent yet/);
}));

test('x takes a chat away from the first page too', posix, () => open({ claude: 'in' }, { fresh: false }, async (s) => {
  await s.until(/✻ Claude/);
  await s.type('hello'); await s.key(ENTER); await s.until(/Done\./);
  await s.key(ESC); await s.key(ESC);
  await s.until(/Go on with[^]*hello/);
  for (let i = 0; i < 8 && !/x delete/.test(s.text()); i += 1) await s.key(DOWN);
  await s.key('x'); await s.until(/again deletes this chat/); await new Promise((r) => setTimeout(r, 350)); await s.key('x');
  for (let i = 0; i < 100 && chats().length; i += 1) await new Promise((r) => setTimeout(r, 20));
  assert.equal(chats().length, 0);
}));

test('moving by rows keeps the column, and a long text loses nothing', () => {
  assert.deepEqual(byRow({ text: 'abc\nde\nfghi', caret: 3 }, 1, 40), { text: 'abc\nde\nfghi', caret: 6 });
  assert.equal(byRow({ text: 'one two three', caret: 9 }, -1, 8).caret, 1);
  assert.equal(byRow({ text: 'abc', caret: 1 }, 1, 40), null);
  assert.equal(edit({ text: 'a'.repeat(9000) }, 'b', 'b').text.length, 9001);
});

const alone0 = async (does) => {
  const before = process.env.OPENFACTORY_HOME;
  process.env.OPENFACTORY_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'of-wait-'));
  try { await does(process.env.OPENFACTORY_HOME); } finally { fs.rmSync(process.env.OPENFACTORY_HOME, { recursive: true }); if (before === undefined) delete process.env.OPENFACTORY_HOME; else process.env.OPENFACTORY_HOME = before; }
};

test('a waiting message is never lost and never sent twice, whatever ends in between', () => alone0((top) => {
  const id = newChatIn('/p', 'hello');
  const dir = path.join(top, 'chats', id);
  const turn = (n, more) => { fs.writeFileSync(path.join(dir, `${n}.json`), JSON.stringify({ text: 't', account: 'a', agent: 'claude-code', began: new Date().toISOString(), ...more })); fs.writeFileSync(path.join(dir, `${n}.out`), '{"type":"result","is_error":false}\n'); };
  const texts = () => chatOf(id).waits.map((w) => [w.text, w.why]);
  turn(1);
  waitIn(id, { text: 'one', account: 'a' }); waitIn(id, { text: 'two', account: 'a' });
  // What does not work stays first, says why and holds the rest. Nothing sends it by itself.
  assert.throws(() => sendAfter(chatOf(id), () => { throw new Error('no room'); }), /no room/);
  assert.deepEqual(texts(), [['one', 'no room'], ['two', undefined]]);
  assert.equal(sendAfter(chatOf(id), () => assert.fail('sent by itself')), false);
  const running = talkingTo({ chats: [{ ...chatOf(id), running: true }], chat: id, accounts: [] });
  assert.doesNotMatch(waiting(running, 100).join('\n'), /sent when it is done/);
  // Two at the same moment: the second finds it in the hand of the first.
  let again;
  assert.equal(sendWait(id, chatOf(id).waits[0], (w) => { again = sendWait(id, w, () => assert.fail('sent twice')); turn(2, { from: w.n }); }), true);
  assert.equal(again, false);
  assert.deepEqual(texts(), [['two', undefined]]);
  // The screen ended after it took the message and before it was sent: the message is there again and waits for a person.
  const w = chatOf(id).waits[0];
  fs.writeFileSync(path.join(dir, `wait-${w.n}.try-1`), 'send');
  assert.deepEqual([texts(), chatOf(id).leaving], [[], true]);
  assert.equal(takeBack(id, w.n), false);
  fs.utimesSync(path.join(dir, `wait-${w.n}.try-1`), new Date(Date.now() - 60_000), new Date(Date.now() - 60_000));
  assert.match(texts()[0][1], /closed just before/);
  // Of two screens one sends after an answer, once.
  waitIn(id, { text: 'three', account: 'a' });
  assert.equal(takeBack(id, w.n), true);
  const seen = chatOf(id);
  let sent = 0;
  assert.deepEqual([1, 2].map(() => sendAfter(seen, () => { sent += 1; })), [true, false]);
  assert.equal(sent, 1);
}));

test('a card shows what is stored, and a later choice is stored with it', () => alone0(() => {
  const id = newChatIn('/p', 'hello');
  const n = waitIn(id, { text: 'one', account: 'a', model: 'm' });
  const said = { state: 'in', agent: 'claude-code', limits: [] };
  const to = (more) => talkingTo({ chats: [{ ...chatOf(id), account: 'a', turns: [{ n: 1, account: 'a', model: 'old', alone: true, done: true, items: [] }] }], chat: id, accounts: [{ ...said, name: 'a' }, { ...said, name: 'b' }], ...more });
  const card = (t) => t.waits.map((w) => [w.account, w.model, w.alone])[0];
  assert.deepEqual([card(to()), card(to({ next: 'b', model: 'x', alone: true }))], [['a', 'm', false], ['a', 'm', false]]);
  changeWait(id, n, { account: 'b', model: 'x', alone: true }); changeWait(id, n, { account: 'b', model: 'y' });
  assert.deepEqual([card(to()), to().account.name, to().model], [['b', 'y', false], 'b', 'y']);
}));

test('the name of a new account is taken the moment its sign-in begins', () => alone0((top) => {
  const a = newAccount('claude-code', 'Work', { later: true });
  assert.throws(() => newAccount('claude-code', 'work', { later: true }), /going on already/);
  assert.throws(() => keepPreset({ name: 'work', account: 'x' }), /already/);
  assert.equal(readyName('claude-code', 'Claude', []), 'claude-2');
  assert.deepEqual(unsettled(), []); // this screen is still there
  leaveAccount(a);
  assert.equal(readyName('claude-code', 'Claude', []), 'work');
  const b = newAccount('claude-code', 'work', { later: true });
  leaveAccount(a); // a late word about the one before frees nothing
  assert.equal(readyName('claude-code', 'Claude', []), 'claude-2');
  keepAccount(b); keepAccount(b);
  for (const x of AGENTS) { assert.throws(() => newAccount('claude-code', x.id), /name of an agent/); assert.throws(() => keepPreset({ name: x.id, account: 'y' }), /name of an agent/); }
  fs.mkdirSync(path.join(top, 'accounts/lost'), { recursive: true });
  fs.writeFileSync(path.join(top, 'accounts/lost/begun-1.json'), JSON.stringify({ agent: 'codex', pid: 2 ** 22 + 1, at: new Date().toISOString() }));
  assert.deepEqual(unsettled().map((x) => [x.name, x.agent]), [['lost', 'codex']]);
}));

test('the list under /account holds exactly the accounts Enter takes', () => {
  const accounts = [{ name: 'a', agent: 'codex', state: 'in' }, { name: 'b', agent: 'codex', state: 'out' }, { name: 'c', agent: 'opencode', state: 'gone' }, { name: 'd', agent: 'nobody', state: 'in' }];
  const list = (place) => suggest('/account ', place, { accounts }).map((x) => x.label);
  assert.deepEqual([list('box'), list('chat')], [['a', 'd'], ['a']]);
  assert.deepEqual(answering(accounts, 'chat').map((a) => a.name), ['a']);
});

test('a long text is broken into rows once for each width', () => {
  const long = 'many words and more '.repeat(25_000);
  assert.equal(whole(long, 90), whole(long, 90));
  assert.notEqual(whole(long, 90), whole(long, 80));
  const t = byRow({ text: long, caret: 250_000 }, 1, 90);
  assert.equal(byRow(t, -1, 90).caret, 250_000);
});

test('Backspace takes the last letter away, on the first page and in a chat', posix, () => open({ claude: 'in' }, { fresh: false }, async (s) => {
  await s.until(/✻ Claude/);
  await s.type('hello'); await s.key('\x7f'); await s.key('\x7f'); await s.type('p me');
  await s.until(/❯ help me/);
  await s.key(ENTER); await s.until(/Done\./);
  await s.type('more'); await s.key('\x7f'); await s.type('ning');
  await s.until(/❯ morning/);
}));
