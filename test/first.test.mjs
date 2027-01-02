// The screen as a person meets it: keys go in as a terminal sends them, and what stands on the lines is read.
import './tmp.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import childProcess from 'node:child_process';
import { syncBuiltinESMExports } from 'node:module';
import { AGENTS } from '../src/agents.mjs';
import { changeWait, chatOf, chats, newChatIn, sendAfter, sendWait, takeBack, waitIn } from '../src/chats.mjs';
import { installWith, keepAccount, leaveAccount, newAccount, readyName, unsettled } from '../src/accounts.mjs';
import { answering, commandIn, suggest } from '../src/commands.mjs';
import { connectLines, connectPage, installPage, missingLine, nextStep } from '../src/connect.mjs';
import { plain, setDepth, size, whole } from '../src/draw.mjs';
import { waiting } from '../src/talk.mjs';
import { finds } from '../src/find.mjs';
import { fits, helpPage, homeLines } from '../src/home.mjs';
import { actOf, foot, helpOf, KEYS } from '../src/keymap.mjs';
import { press } from '../src/open.mjs';
import { choices, frame, settle, talkingTo } from '../src/screen.mjs';
import { byRow, edit } from '../src/edit.mjs';
import { keepPreset, presetFor, presets, set, settings } from '../src/who.mjs';
import { DOWN, ENTER, ESC, UP, open, posix } from './screen.mjs';
import { settled, waitFor } from './wait.mjs';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test('with everything signed in, one Enter leads to the box and a second one sends', posix, () => open({ claude: 'in', codex: 'in' }, {}, async (s, { calls, folder }) => {
  await s.until(/Claude +✓ Ready[^]*ChatGPT +✓ Ready[^]*▸ Continue\W+with Claude and ChatGPT/);
  await s.key(ENTER);
  await s.until(/What do you want to do\?/);
  await s.type('q?xa, hello'); // each of these is a shortcut elsewhere
  await s.until(/❯ q\?xa, hello/);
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
    await s.until(/What you wrote stays in the box[^]*Found, not signed in/);
  });
});

test('with nothing installed the first line says how to get it, and one that is installed meanwhile is found', posix, () => open({}, {}, async (s, { install }) => {
  await s.until(/Not installed yet[^]*Claude/);
  assert.doesNotMatch(s.text(), /✓ Ready/);
  await s.key(ENTER);
  await s.until(/claude\.ai\/install\.sh/);
  install('claude', 'in');
  await s.until(/Claude +✓ Ready/);
  await s.key(ENTER);
  await s.type('hello');
  await s.key(ENTER);
  await s.until(/Done\./);
  assert.ok(s.keys <= 4, String(s.keys));
}));

test('an AI that is missing is installed with the line of its maker, only on Enter, and one that fails says so', posix, async () => {
  const claude = AGENTS.find((a) => a.id === 'claude-code'); const line = claude.install;
  try {
    // It runs in OpenFactory's own folder. The program it puts down waits beside that one.
    claude.install = { unix: 'cp ../load ../bin/claude | cat; echo ran >> ../runs' };
    await open({}, {}, async (s, { top, install }) => {
      install('claude', 'out'); fs.renameSync(path.join(top, 'bin', 'claude'), path.join(top, 'load'));
      await s.until(/Not installed yet[^]*Claude[^\n]*Enter[^\n]*install it/);
      await s.key(ENTER);
      await s.until(/This runs here[^]*bin\/claude[^]*Enter\W+install it/);
      assert.equal(fs.existsSync(path.join(top, 'runs')), false, 'nothing ran before the Enter on that line');
      await s.key(ENTER); // too soon after the one before, as from a key that is held down
      await s.until(/Read the line first/);
      assert.equal(fs.existsSync(path.join(top, 'runs')), false, 'an Enter that is held down installs nothing');
      await wait(800); await s.key(ENTER);
      await s.until(/Claude +○ Found, not signed in/);
      assert.equal(fs.readFileSync(path.join(top, 'runs'), 'utf8'), 'ran\n');
      await s.key(ENTER);
      await s.until(/Claude +✓ Ready/);
    });
    claude.install = { unix: 'false | cat' };
    await open({}, {}, async (s) => {
      await s.until(/Not installed yet/);
      await s.key(ENTER); await s.until(/This runs here/); await wait(800); await s.key(ENTER);
      await s.until(/Claude Code was not installed: its installer stopped or did not work/);
    });
  } finally { claude.install = line; }
});

test('one that needs npm on a computer without it says what to get first, and has no key that installs', () => {
  const m = { agent: 'codex', title: 'Codex', docs: 'https://x.example', install: 'npm install -g x', lacks: 'npm' };
  assert.deepEqual(missingLine(m).acts, []);
  assert.match(installPage(m, 80).map(plain).join('\n'), /needs npm, which comes with Node\.js[^]*nodejs\.org/);
  assert.deepEqual(missingLine({ ...m, lacks: null }).acts, [{ key: 'return', install: { ...m, lacks: null } }]);
});

test('no project has a say in what an installer runs, and all of its line is shown in a narrow window', () => {
  const old = { ...process.env }; const PATH = Object.keys(old).find((k) => k.toUpperCase() === 'PATH'); // Windows writes it as Path
  const top = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'of-inst-'))); const was = process.cwd();
  try {
    const bin = path.join(top, 'bin'); fs.mkdirSync(path.join(top, '.git')); fs.mkdirSync(bin); process.chdir(top);
    Object.assign(process.env, { [PATH]: `${bin}${path.delimiter}${old[PATH]}`, npm_config_registry: 'https://other.example' });
    const { env } = installWith({ title: 'X', install: 'npm install -g x' });
    assert.ok('npm_config_registry' in env && env.npm_config_registry === undefined);
    assert.ok(env[PATH] && !env[PATH].split(path.delimiter).includes(bin));
  } finally { process.chdir(was); for (const k of [PATH, 'npm_config_registry']) if (old[k] === undefined) delete process.env[k]; else process.env[k] = old[k]; fs.rmSync(top, { recursive: true, force: true }); }
  const m = { agent: 'grok', title: 'Grok', docs: 'https://x.example', install: 'curl -fsSL https://x.ai/cli/unified/install.sh | bash', lacks: null };
  assert.match(installPage(m, 46).map(plain).join(' '), /install\.sh +\| +bash/);
});

test('one that never answers holds nothing up, and the page fits when the window changes', posix, () => open({ claude: 'hang', codex: 'in' }, {}, async (s) => {
  await s.until(/Claude +\S+ looking[^]*ChatGPT +✓ Ready[^]*▸ Continue/); // before the product gives up on Claude, after 10 seconds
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
  await s.until(/❯ \?/);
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

test('what is written ahead waits, can be taken back, and is sent once when the answer ended well', posix, () => open({ claude: 'in' }, { fresh: false }, async (s, { calls, start, over }) => {
  await s.until(/✻ Claude/);
  await s.type('a slow one');
  await s.key(ENTER);
  const other = start(); // a second screen on the same chats
  await s.type('second'); await s.key(ENTER);
  await s.type('third'); await s.key(ENTER);
  await s.until(/Waiting, sent when it is done[^]*second[^]*third/);
  await s.key(UP);
  await s.until(/─\s+❯ third/);
  await s.key('\x15');
  over('a slow one');
  await s.until(/❯ second[^]*Done\.[^]*❯ Say something/);
  await new Promise((r) => setTimeout(r, 800));
  assert.deepEqual(calls().map((c) => c.told), ['a slow one', 'second']);
  // In an empty box up brings back what they said, and a wheel, which sends several at once, does not.
  await s.key(UP); await s.key(UP);
  await s.until(/─\s+❯ a slow one/);
  await s.key(DOWN);
  await s.until(/─\s+❯ second/);
  await s.key('\x15');
  await s.key(UP.repeat(5));
  assert.match(s.text(), /❯ Say something/);
  assert.ok(other);
}));

test('with nobody signed in, Enter leads to the sign-in, and the words are still there after it', posix, () => open({ claude: 'out' }, { fresh: false }, async (s, { calls }) => {
  await s.until(/Claude +signed out/); // until it knows, a message is simply sent
  await s.type('Say hello'); await s.key(ENTER);
  await s.until(/Connect your AI[^]*What you wrote stays[^]*Found, not signed in/);
  assert.equal(calls().length, 0);
  await s.key(ENTER);
  await s.until(/Claude +✓ Ready[^]*▸ Continue/);
  await s.key(ENTER);
  await s.until(/❯ Say hello/);
  await s.key(ENTER);
  await s.until(/❯ Say hello[^]*Done\./);
}));

test('an answer from before the sign-in counts neither during it nor after it', posix, async () => {
  for (const how of ['slow no', 'slow no, slow sign-in']) await open({ claude: how }, { fresh: false }, async (s) => {
    await s.until(/Claude +signed out/);
    await s.type('Say hello'); await s.key(ENTER);
    await s.until(/Connect your AI[^]*Found, not signed in/);
    await s.key('?'); await s.key(ESC); await s.key('r'); // asks again, and the slow no is on its way
    await s.key(ENTER);
    await s.until(/Claude is ready[^]*Claude +✓ Ready[^]*▸ Continue/);
    await new Promise((r) => setTimeout(r, 1300));
    assert.match(s.text(), /Claude is ready[^]*Claude +✓ Ready[^]*▸ Continue/);
  });
});

test('a message whose screen was closed before the answer came is not sent by the next one, and says why', posix, () => open({ claude: 'in' }, { fresh: false }, async (s, { calls, start, over }) => {
  await s.until(/✻ Claude/);
  await s.type('a slow one'); await s.key(ENTER);
  await s.type('later'); await s.key(ENTER);
  await s.until(/Waiting, sent when it is done[^]*later/);
  await s.key('\x03');
  await s.done;
  over('a slow one');
  await waitFor(() => chatOf(chats()[0].id).turns[0].done, 'the end of the slow answer');
  const again = start({ view: 'chats' });
  await again.until(/a slow one/);
  await again.key(ENTER);
  await again.until(/Not sent, because OpenFactory was closed[^]*later/);
  assert.equal(calls().length, 1);
  await again.key(ENTER);
  await again.until(/❯ later[^]*Done\./);
}));

test('nothing that waits is sent after a question, an error or a stop', posix, () => open({ claude: 'in' }, { fresh: false }, async (s, { calls, over }) => {
  await s.until(/✻ Claude/);
  for (const [words, why] of [['ask me slow', /Not sent, because it asked/], ['slow break', /Not sent, because/], ['slow stop', /Not sent, because/]]) {
    await s.type(words); await s.key(ENTER);
    await s.type('next'); await s.key(ENTER);
    await s.until(/Waiting, sent when it is done[^]*next/);
    if (words === 'slow stop') await s.key('\x18'); else over(words);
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
  await s.until(/\/model[^]*\/account[^]*\/use[^]*\/handover[^]*1 of \d\d/);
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
  for (const t of ['/usr/bin', '/models', 'say /new', '/new and more', '/help me with this', '/review', '/model is broken', '/model 2 is slow']) assert.equal(commandIn(t, 'chat'), null, t);
  assert.deepEqual(commandIn('/model opus 5.5', 'box'), { name: 'model', arg: 'opus 5.5' });
  assert.deepEqual(suggest('/acc', 'chat', { accounts: [], presets: [] }).map((x) => x.text.trim()), ['/account', '/accounts']);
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

const besideIt = (lag) => () => open({ claude: 'in' }, { fresh: false, lag }, async (s, { calls, over }) => {
  await s.until(/✻ Claude/);
  await s.type('first slow'); await s.key(ENTER);
  await s.until(/It answers/);
  await s.key('\x1b[Z'); // by itself
  await s.type('/model opus'); await s.key(ENTER);
  await s.type('two'); await s.key(ENTER);
  await s.until(/two +✻ Claude · opus · works by itself/);
  await s.type('three'); await s.key(ENTER);
  await s.until(/three +✻ Claude · asks first/);
  over('first slow');
  await s.until(/❯ three[^]*Done\./);
  assert.deepEqual(calls().map((c) => [c.told, modelOf(c), alone(c)]), [['first slow', '', false], ['two', 'opus', true], ['three', '', false]]);
});
test('a waiting message goes with what stood beside it, never with what the one before it had', posix, besideIt(0));
test('and so it does when each key takes longer, as on a busy computer', posix, besideIt(60));

test('of several held messages Enter sends the first, to the account that was chosen since', posix, () => open({ claude: 'in', codex: 'in' }, { fresh: false }, async (s, { calls, over }) => {
  await s.until(/⬡ ChatGPT/);
  await s.type('ask me slow'); await s.key(ENTER);
  for (const w of ['one', 'two']) { await s.type(w); await s.key(ENTER); }
  await s.until(/Waiting, sent when it is done[^]*one[^]*two/);
  over('ask me slow');
  await s.until(/Not sent, because it asked[^]*one +✻ Claude[^]*two +✻ Claude[^]*enter sends the first +↑ takes back the last/);
  await s.key('\x13');
  await s.until(/one +⬡ ChatGPT[^]*two +✻ Claude/);
  assert.deepEqual(chats()[0].waits.map((w) => w.account), ['codex', 'claude-code']); // it stands with the message, not only on this screen
  await s.key(ENTER);
  await s.until(/❯ one +\n[^]*Not sent, because it asked[^]*two +✻ Claude[^]*enter sends it/); // it was told the question, and asks it too
  await s.key(ENTER);
  await s.until(/❯ two +\n[^]*(Done\.|Red or blue\?)/); // answered, so its call is written down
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

test('Shift and Enter, and a \\ before Enter, begin a new line in the box and in a chat', posix, () => open({ claude: 'in' }, { fresh: false }, async (s, { calls }) => {
  await s.until(/✻ Claude/);
  await s.type('a'); await s.key('\x1b[13;2u'); await s.type('b'); await s.key('\x1b[27;2;13~'); await s.type('c\\'); await s.key(ENTER); await s.type('d');
  await s.until(/❯ a\s[^]*b\s[^]*c\s[^]*d/);
  assert.equal(calls().length, 0);
  await s.key(ENTER);
  await waitFor(() => calls().length === 1);
  await s.until(/Done\./);
  await s.type('e'); await s.key('\x1b[13;2u'); await s.type('f\\'); await s.key(ENTER); await s.type('g'); await s.key(ENTER);
  await waitFor(() => calls().length === 2);
  // A pasted line that ends in one keeps it: that is how a long command is written. A path is a message like any other.
  await s.key('\x1b[200~npm test \\\r  --watch\x1b[201~'); await s.key(ENTER);
  await waitFor(() => calls().length === 3);
  await s.type('/tmp/a.log\\'); await s.key(ENTER); await s.type('is empty'); await s.key(ENTER);
  await waitFor(() => calls().length === 4);
  assert.deepEqual(calls().map((c) => c.told), ['a\nb\nc\nd', 'e\nf\ng', 'npm test \\\n  --watch', '/tmp/a.log\nis empty']);
  // A command of the screen is none, and what it names may end in one.
  await s.type('/new'); await s.key(ENTER); await s.type('/folder nowhere\\'); await s.key(ENTER);
  await s.until(/There is no folder/);
}));

const modes = (s) => s.sent.match(/\x1b\[(?:\?u|[<>][\d;]*[um]|\?1049[hl])/g).map((m) => m.slice(2));
test('a terminal tells Enter from Shift and Enter only when it says it can, and gets its own way back', posix, () => open({ claude: 'in' }, { fresh: false }, async (s, { start }) => {
  assert.deepEqual(modes(s), ['?1049h', '?u']);
  await s.key('\x1b[?0u'); await s.key('\x1b[?5u');
  assert.deepEqual(modes(s), ['?1049h', '?u', '>5u']);
  await s.key('\x1b[99;5u'); await settled(s.done, 'the screen close'); // ctrl c, as it comes now
  assert.deepEqual(modes(s), ['?1049h', '?u', '>5u', '<u', '?1049l']);
  const unclear = start(); await unclear.key('\x1b[?0u'); await unclear.key('\x1b[1089;5u'); await unclear.key('\x1b[?0u'); await unclear.key('\x03'); await settled(unclear.done, 'the screen close');
  assert.deepEqual(modes(unclear), ['?1049h', '?u', '>5u', '<u', '?1049l']); // ctrl c on a Russian keyboard, from a terminal that says no more than that
  const silent = start(); await silent.key('\x03'); await settled(silent.done, 'the screen close');
  assert.deepEqual(modes(silent), ['?1049h', '?u', '?1049l']);
  for (const own of [{ TMUX: 'x' }, { TERM_PROGRAM: 'WezTerm' }]) {
    const old = start({ env: { NO_COLOR: '1', ...own } }); await old.key('\x03'); await settled(old.done, 'the screen close');
    assert.deepEqual(modes(old), ['?1049h', '>4;1m', '>4m', '?1049l']);
  }
}));

test('a sign-in gets the terminal with its own way of sending keys, and afterwards ours is back', posix, () => open({ claude: 'out' }, {}, async (s) => {
  await s.until(/Claude +○ Found, not signed in/);
  await s.key('\x1b[?0u'); await s.key(ENTER);
  await s.until(/Claude +✓ Ready[^]*▸ Continue/);
  assert.deepEqual(modes(s), ['?1049h', '?u', '>5u', '<u', '?1049l', '?1049h', '>5u']);
  await s.key(ENTER); await s.type('a'); await s.key('\x1b[13;2u'); await s.type('b');
  await s.until(/❯ a\s[^]*b/);
}));

test('with words in the box the arrows stay in it, and leaving with words asks once', posix, () => open({ claude: 'in' }, { fresh: false }, async (s) => {
  await s.until(/✻ Claude/);
  await s.type('ab'); await s.key('\x1b\r'); await s.type('cd');
  await s.key(UP); await s.type('X'); await s.key(DOWN); await s.key(DOWN); await s.type('q');
  await s.until(/❯ abX[^]*cdq/);
  await s.key(ESC); await s.key('q');
  await s.until(/not sent yet/);
  assert.match(s.text(), /abX/);
  await s.key('j'); await s.key('q');
  await s.until(/not sent yet/);
  await s.key('q');
  await settled(s.done, 'it leave');
}));

test('one more account that was not signed in is not kept, and its name is free again', posix, () => open({ claude: 'in', codex: 'in' }, {}, async (s, { top, install }) => {
  await s.until(/Claude +✓ Ready[^]*a add another/);
  install('claude', 'cancel');
  await s.key('?'); await s.until(/Keys while you connect your AI[^]*One more account of the same AI/); await s.key(ESC);
  for (const _ of AGENTS) await s.key(UP); // from Continue to the first one
  await s.key('a');
  await s.until(/was not added/);
  assert.ok(!fs.existsSync(path.join(top, 'home/accounts/work/account.json')));
  assert.equal(readyName('claude-code', 'Claude'), 'work');
  assert.ok(fs.existsSync(path.join(top, 'home/accounts/work/left-1')));
}));

test('n on the page of the accounts opens the form for one more', posix, () => open({ claude: 'in' }, { fresh: false }, async (s) => {
  await s.until(/✻ Claude/);
  await s.key(ESC); await s.key('a'); await s.key('n');
  await s.until(/Another account[^]*Which AI[^]*Its name here/);
}));

test('two more accounts at once get two names, and one whose screen ended meanwhile is found at the next start', posix, async () => {
  await open({ claude: 'late', codex: 'in' }, {}, async (s, { top }) => {
    await s.until(/Claude +✓ Ready[^]*a add another/);
    for (const _ of AGENTS) await s.key(UP); // from Continue to the first one
    await s.key('a'); await s.until(/Looking whether/); await s.key('a');
    await s.until(/4 connected/); // three is there only for a moment, and may never be seen
    for (const n of ['work', 'claude-2']) assert.equal(JSON.parse(fs.readFileSync(path.join(top, 'home/accounts', n, 'account.json'), 'utf8')).name, n);
  });
  const begun = () => { const at = path.join(process.env.OPENFACTORY_HOME, 'accounts/work'); fs.mkdirSync(path.join(at, 'home'), { recursive: true }); fs.writeFileSync(path.join(at, 'begun-1.json'), JSON.stringify({ agent: 'claude-code', pid: 2 ** 22 + 1, at: new Date().toISOString() })); };
  for (const [how, file] of [['in', 'account.json'], ['out', 'left-1']]) await open({ claude: how }, { before: begun }, async (s, { top }) => {
    const at = path.join(top, 'home/accounts/work', file);
    await waitFor(() => fs.existsSync(at), `${file} for ${how}`);
  });
});

test('after a permission question each message goes with what was stored for it', posix, () => open({ claude: 'in' }, { fresh: false }, async (s, { calls, over }) => {
  await s.until(/✻ Claude/);
  await s.type('/model opus'); await s.key(ENTER);
  await s.type('need slow'); await s.key(ENTER);
  await s.until(/It answers/);
  await s.key('\x1b[Z'); await s.type('/model haiku'); await s.key(ENTER);
  await s.type('next'); await s.key(ENTER);
  await s.until(/next +✻ Claude · haiku · works by itself/);
  over('need slow');
  await s.until(/It asks you first[^]*next +✻ Claude · haiku · works by itself[^]*y allow this/);
  await s.key('\x1b[Z');
  await s.until(/next +✻ Claude · haiku · asks first/); // a choice made now is one for that message
  await s.key('\x1b[Z');
  await s.until(/next +✻ Claude · haiku · works by itself/);
  await s.key('\x1b[Z'); await new Promise((r) => setTimeout(r, 800));
  await s.key('y');
  await s.until(/❯ next[^]*Done\./);
  assert.deepEqual(calls().map((c) => [c.told.split('\n').at(-1), modelOf(c), alone(c)]), [['need slow', 'opus', false], ['Go on.', 'opus', false], ['next', 'haiku', false]]);
}));

test('what waits goes on also when the answer before it ends before the screen looks at it', posix, () => open({ claude: 'in' }, { fresh: false }, async (s, { calls, over, top }) => {
  await s.until(/✻ Claude/);
  await s.type('need slow'); await s.key(ENTER);
  await s.until(/It answers/);
  await s.type('next'); await s.key(ENTER);
  over('need slow');
  await s.until(/It asks you first[^]*y allow this/);
  // A busy computer: the answer to the yes stands there before the start of it gives the screen back.
  const { spawn } = childProcess; const slept = new Int32Array(new SharedArrayBuffer(4));
  const out = path.join(top, 'home/chats', chats()[0].id, '2.out'); let ended = false;
  childProcess.spawn = (...a) => {
    const child = spawn(...a);
    if (!ended && a[2]?.detached && fs.existsSync(out)) { for (let n = 0; n < 3000 && !ended; n += 1) { ended = /"type":"result"/.test(fs.readFileSync(out, 'utf8')); Atomics.wait(slept, 0, 0, 10); } }
    return child;
  };
  syncBuiltinESMExports();
  try {
    await new Promise((r) => setTimeout(r, 800));
    await s.key('y');
    await s.until(/❯ next[^]*Done\./);
  } finally { childProcess.spawn = spawn; syncBuiltinESMExports(); }
  assert.ok(ended);
  assert.deepEqual(calls().map((c) => c.told.split('\n').at(-1)), ['need slow', 'Go on.', 'next']);
}));

test('whether to leave without unsent words is asked where it is always in sight', posix, () => open({ claude: 'in' }, { fresh: false, width: 80, height: 16 }, async (s) => {
  await s.until(/✻ Claude/);
  await s.type(`${'many words '.repeat(20)}x`); await s.key('\x1b\r'); await s.type('a'); await s.key('\x1b\r'); await s.type('b'); await s.key(ENTER);
  await s.until(/Done\./);
  await s.type('draft'); await s.key('\x1b[5~'); await s.key('\x1b[5~'); await s.key('\x03');
  await s.until(/not sent yet\. Same key again: leave/);
  await s.key('j');
  await s.until(/^(?![^]*not sent yet)/);
}));

test('what comes late on a busy computer is still seen', posix, () => open({ claude: 'in' }, { fresh: false }, async (s) => {
  await s.until(/✻ Claude/);
  const { now } = Date; const since = performance.now; const own = Object.getOwnPropertyDescriptor(performance, 'now');
  // Node 18 has it read-only, so it is defined and not assigned.
  const clock = (value) => Object.defineProperty(performance, 'now', { value, configurable: true, writable: true });
  const seen = s.until(/❯ it came/).then(() => '', (e) => e.message.split('\n')[0]);
  try {
    // Half a minute goes by between two looks, and only then it comes.
    Date.now = () => now() + 30_000; clock(() => since.call(performance) + 30_000);
    await s.type('it came');
    assert.equal(await seen, '');
  } finally { Date.now = now; if (own) Object.defineProperty(performance, 'now', own); else delete performance.now; }
}));

test('x takes a chat away from the first page too', posix, () => open({ claude: 'in' }, { fresh: false }, async (s) => {
  await s.until(/✻ Claude/);
  await s.type('hello'); await s.key(ENTER); await s.until(/Done\./);
  await s.key(ESC); await s.key(ESC);
  await s.until(/Go on with[^]*hello/);
  for (let i = 0; i < 8 && !/x delete/.test(s.text()); i += 1) await s.key(DOWN);
  await s.key('x'); await s.until(/again deletes this chat/); await new Promise((r) => setTimeout(r, 350)); await s.key('x');
  await waitFor(() => !chats().length, 'the chat go');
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
  assert.deepEqual([card(to()), card(to({ next: 'b', model: 'x', alone: { b: true } }))], [['a', 'm', false], ['a', 'm', false]]);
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

test('the right to work by itself stays with the agent it was given to', posix, () => open({ claude: 'in', codex: 'in' }, { fresh: false }, async (s, { calls }) => {
  await s.until(/✻ Claude/);
  await s.type('first'); await s.key(ENTER);
  await s.until(/Done\./);
  await s.key('\x1b[Z');
  await s.until(/works by itself/);
  await s.type('/account'); await s.key(ENTER);
  await s.until(/in its sandbox, can't ask/);
  await s.type('second'); await s.key(ENTER);
  await s.until(/❯ second[^]*Done\./);
  await s.type('/account'); await s.key(ENTER);
  await s.until(/works by itself/); // the choice for the first agent still stands
  assert.ok(!calls().at(-1).args.includes('--approve-for-me'), calls().at(-1).args.join(' '));
}));

test('shift tab while one agent asks changes nothing on a message that waits for another', () => alone0(() => {
  const id = newChatIn('/p', 'hello');
  waitIn(id, { text: 'one', account: 'b', model: '' });
  const wants = [{ what: 'touch x', rule: 'Bash(touch x)' }];
  const to = (more) => talkingTo({ chats: [{ ...chatOf(id), account: 'a', turns: [{ n: 1, account: 'a', done: true, items: [], wants }] }], chat: id, accounts: [{ state: 'in', agent: 'claude-code', limits: [], name: 'a' }, { state: 'in', agent: 'opencode', limits: [], name: 'b' }], ...more });
  assert.deepEqual([to().apart, to().free.of.name, to().free.stored, to().free.alone, to({ alone: { a: true } }).free.alone], [true, 'a', false, false, true]);
}));

test('a right given to one account never holds for another that answers next', () => alone0(() => {
  const accounts = ['a', 'b'].map((name) => ({ state: 'in', agent: name === 'a' ? 'claude-code' : 'opencode', limits: [], name }));
  const by = (account, more) => talkingTo({ chats: [{ id: 'c', account, waits: [], turns: [{ n: 1, account, done: true, items: [] }] }], chat: 'c', accounts, alone: { a: true }, ...more }).alone;
  assert.deepEqual([by('a'), by('b'), by('a', { next: 'b' }), by('b', { next: 'a' })], [true, false, false, true]);
}));

test('taking the right back holds while a message goes to another account', posix, () => open({ claude: 'in', codex: 'in' }, { fresh: false }, async (s, { calls, over }) => {
  await s.until(/✻ Claude/);
  await s.type('ask me slow'); await s.key(ENTER);
  await s.type('one'); await s.key(ENTER);
  await s.key('\x1b[Z'); await s.until(/works by itself/); // for Claude, while a message waits
  over('ask me slow');
  await s.until(/Not sent, because it asked/);
  await s.key('\x13');
  await s.until(/one +⬡ ChatGPT/);
  await s.key(ENTER);
  await s.until(/❯ one +\n[^]*Done\.|❯ one +\n[^]*Red or blue/);
  await s.type('/account'); await s.key(ENTER);
  await s.until(/✻ Claude[^\n]*works by itself/);
  assert.ok(!calls().at(-1).args.includes('--approve-for-me'));
}));
