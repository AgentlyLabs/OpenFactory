// The real screen in a made-up terminal, with stand-in agents, for the tests that press keys.
import './tmp.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import { AGENTS } from '../src/agents.mjs';
import { plain } from '../src/draw.mjs';
import { show } from '../src/open.mjs';
import { CLI } from './helpers.mjs';
import { settled, waitFor } from './wait.mjs';

// A try never reaches a program this computer really has: it is found only on the PATH below.
for (const a of AGENTS) delete a.places;

export const UP = '\x1b[A'; export const DOWN = '\x1b[B'; export const ESC = '\x1b'; export const ENTER = '\r';
export const posix = { skip: process.platform === 'win32' && 'the stand-in agents are scripts with a first line' };

// Stands in for Claude Code and Codex, and writes down each call.
const AGENT = `#!${process.execPath}
import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process';
const me = path.basename(process.argv[1]); const top = path.dirname(path.dirname(process.argv[1])); const args = process.argv.slice(2);
const how = JSON.parse(fs.readFileSync(path.join(top, 'how.json'), 'utf8'))[me];
const mark = path.join(top, me + '.signed'); const isIn = ['in', 'late'].includes(how) || fs.existsSync(mark);
const wait = (ms) => new Promise((r) => setTimeout(r, ms)); const say = (o) => console.log(JSON.stringify(o));
if (args[1] === 'status') { if (how === 'hang') await wait(60000); if (how === 'late' || (how.startsWith('slow no') && !isIn)) await wait(900); if (!isIn) process.exit(1); if (me === 'claude') say({ loggedIn: true, subscriptionType: 'max' }); process.exit(0); }
if (args[0] === 'login' || args[1] === 'login') { if (how === 'cancel') process.exit(1); if (how === 'slow no, slow sign-in') await wait(1500); fs.writeFileSync(mark, ''); process.exit(0); }
if (args.includes('/usage')) { say({ result: 'Current session: 34% used' }); process.exit(0); }
if (args[0] === 'app-server') process.exit(1);
const told = fs.readFileSync(0, 'utf8').trim(); fs.appendFileSync(path.join(top, 'calls'), JSON.stringify({ me, args, told, at: Date.now() }) + '\\n');
// What it starts does not listen when it is asked to end, and says that it is still there.
if (me === 'claude' && /helper/.test(told)) fs.appendFileSync(path.join(top, 'helpers'), spawn(process.execPath, ['-e', "process.on('SIGTERM', () => {}); setInterval(() => require('fs').writeFileSync(process.argv[1], String(Date.now())), 40)", path.join(top, 'beat')], { stdio: 'ignore' }).pid + ' ');
// Asked to end, this one comes to a good end.
if (/polite/.test(told)) await new Promise((r) => { const t = setInterval(() => { if (!fs.existsSync(path.join(top, 'how.json'))) process.exit(1); }, 1000); process.on('SIGTERM', () => { clearInterval(t); r(); }); });
// A slow one answers when the test says so with over(), never by the clock: a busy computer types slowly. It goes when the test is gone.
const last = told.split('\\n').at(-1); const said = path.join(top, 'over');
if (/slow/.test(last)) for (const from = Date.now(); !(fs.existsSync(said) && fs.readFileSync(said, 'utf8').split('\\n').includes(last)); await wait(20)) if (!fs.existsSync(path.join(top, 'how.json')) || Date.now() - from > 120000) process.exit(1);
if (me === 'claude' && /hang/.test(told)) { say({ type: 'assistant', message: { content: [{ type: 'text', text: 'Half of it stands.' }, { type: 'tool_use', id: '1', name: 'Bash', input: { command: 'npm test' } }] } }); for (const from = Date.now(); fs.existsSync(top) && Date.now() - from < 600000;) await wait(200); process.exit(1); }
if (/break/.test(told)) { console.error('It broke'); process.exit(1); }
const text = /ask me/.test(told) ? 'Red or blue?' : 'Done.';
if (me === 'codex') { say({ type: 'thread.started', thread_id: 't' }); say({ type: 'item.completed', item: { id: 'i', type: 'agent_message', text } }); say({ type: 'turn.completed' }); }
else { say({ type: 'system', session_id: args[args.findIndex((a) => ['--session-id', '--resume'].includes(a)) + 1] }); say({ type: 'assistant', message: { content: [{ type: 'text', text }] } }); say({ type: 'result', is_error: false, permission_denials: /need/.test(told) ? [{ tool_name: 'Bash', tool_input: { command: 'npm test' } }] : [] }); }
`;

/** The real screen in a made-up terminal, with an empty home of its own. A message with "slow" in its last line is answered after `over(<that line>)`. `lag` is what a busy computer adds to each key, in ms. */
export async function open(agents, { width = 132, height = 38, fresh = true, at, before, lag = 0 } = {}, does) {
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
    const stdout = { columns: width, rows: height, isTTY: true, write(t) { s.sent += t; for (const p of t.split(/(?=\x1b\[\d+;1H|\x1b\[2J|\x1b\[J)/)) { const m = /^\x1b\[(\d+);1H([^]*)\x1b\[K/.exec(p); if (m) rows.set(Number(m[1]), plain(m[2])); else if (p.startsWith('\x1b[2J')) rows.clear(); } return true; }, on(e, f) { heard[e] = f; }, off() {} };
    const s = { sent: '' }; Object.assign(s, { done: show([], CLI, { env: { NO_COLOR: '1' }, folder: 'my-app', fresh, wide: at === 'home', here: folder, add() {}, find: () => [], hide() {}, io: { stdin, stdout }, ...more }), stdin,
      text: () => [...rows].sort((a, b) => a[0] - b[0]).map((r) => r[1]).join('\n'),
      size: (w, h) => { stdout.columns = w; stdout.rows = h; rows.clear(); heard.resize(); },
      async until(what) { await waitFor(() => what.test(s.text()), () => `${what} in\n${s.text()}`); },
      async key(k) { s.keys = (s.keys ?? 0) + 1; stdin.write(k); await new Promise((r) => setTimeout(r, (k === ESC ? 620 : 170) + lag)); },
      async type(words) { for (const c of words) { stdin.write(c); await new Promise((r) => setTimeout(r, 14 + lag)); } await new Promise((r) => setTimeout(r, 60)); } });
    screens.push(s);
    return s;
  };
  let went = false; let stuck;
  try {
    before?.(folder);
    await does(start(), { top, folder, install, start, over: (words) => fs.appendFileSync(path.join(top, 'over'), `${words}\n`), calls: () => (fs.existsSync(path.join(top, 'calls')) ? fs.readFileSync(path.join(top, 'calls'), 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []) });
    went = true;
  } finally {
    for (const s of screens) { s.stdin.write('\x03'); await new Promise((r) => setTimeout(r, 50)); s.stdin.write('\x03'); try { await settled(s.done, 'the screen close'); } catch (e) { stuck ??= e; } }
    for (const [k, v] of Object.entries(old)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
    // What a stand-in started ignores a polite end, and would write into the folder while it goes.
    const helpers = path.join(top, 'helpers');
    for (const pid of fs.existsSync(helpers) ? fs.readFileSync(helpers, 'utf8').trim().split(' ').map(Number) : []) try { process.kill(pid, 'SIGKILL'); } catch { /* gone already */ }
    fs.rmSync(top, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    if (went && stuck) throw stuck; // what the test itself found goes first
  }
}
