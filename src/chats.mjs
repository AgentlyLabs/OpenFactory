// Chats inside the screen. A person's own agent answers each message in one run of its own, and goes on with the same session at the next one. What
// it reports goes straight into a file under ~/.openfactory/chats/, so an answer is finished even when the screen is closed.
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { AGENTS } from './agents.mjs';
import { answerOf, canRead, tidy } from './events.mjs';
import { clean } from './keys.mjs';
import { alive, apart, channels, discard, head, home, keepNew, own, reported, same, stopRun } from './run.mjs';
import { goesOn } from './who.mjs';

export { answerOf };
const ID = /^\d{12}-[a-z0-9-]{1,40}$/;
const json = (t) => { try { return JSON.parse(t); } catch { return null; } };
const read = (file) => { try { return head(file, 8_000_000); } catch { return ''; } };
/** Our own command, which a chat about the setup of a project needs again and again. */
export const OURS = (version) => ['', `#v${version}`].map((v) => `Bash(npx --yes github:AgentlyLabs/openfactory${v}:*)`);

/** Whether an agent can be told what it may do, and to work by itself. */
export const canAllow = (id) => !!AGENTS.find((a) => a.id === id)?.chat?.ask?.allow;
/** The agents whose answers can be drawn here. */
export const canChat = (id) => canRead(id) && !!AGENTS.find((a) => a.id === id)?.chat?.ask;
const at = (id) => { if (!ID.test(id)) throw new Error(`Not a chat: ${id}`); return path.join(home(), 'chats', id); };

/** One chat: who answers, and everything said. A message still runs while the process that began with it lives. */
export function chatOf(id) {
  const dir = at(id);
  const about = json(read(path.join(dir, 'chat.json')));
  if (!about) throw new Error(`No chat called ${id}`);
  const turns = fs.readdirSync(dir).filter((f) => /^\d+\.json$/.test(f)).map((f) => parseInt(f, 10)).sort((a, b) => a - b).map((n) => {
    const said = json(read(path.join(dir, `${n}.json`))) ?? {};
    const answer = answerOf(said.agent, reported(path.join(dir, `${n}.out`)), about.folder);
    const pid = Number(read(path.join(dir, `${n}.pid`)));
    // Not every system says when a process began. There, one that lives and is no older than the computer's own start counts.
    const starts = !pid && !answer.done && !answer.error && Date.now() - Date.parse(said.began) < 3000; // written down, and its process is not known yet
    const stopped = !answer.done && fs.existsSync(path.join(dir, `${n}.stop`));
    const running = starts || !!pid && !answer.done && !answer.error && Date.parse(said.began) > Date.now() - os.uptime() * 1000 - 60_000 && alive(pid) && same(pid, said.began, 60_000) && (process.platform !== 'win32' || Date.parse(said.began) > Date.now() - 86_400_000); // Windows gives a number to another program sooner or later
    const why = stopped && !running ? 'You stopped it' : answer.error ?? (answer.done || running || Date.now() - Date.parse(said.began) < 5000 ? null : answer.hint || tidy(read(path.join(dir, `${n}.err`))).split('\n').at(-1) || 'It was cut off');
    return { n, text: said.text ?? '', account: said.account, agent: said.agent, model: said.model ?? null, allow: said.allow ?? [], alone: !!said.alone, from: said.from, began: said.began, ...answer, session: !why && (answer.done || answer.items.length) ? answer.session : null, running, stopped, pid: running && pid ? pid : null, error: why };
  });
  const last = turns.at(-1);
  const files = fs.readdirSync(dir);
  const all = files.filter((f) => WAIT.test(f)).map((f) => waitOf(dir, files, Number(WAIT.exec(f)[1]), turns)).filter((w) => w && typeof w.text === 'string').sort((a, b) => a.n - b.n);
  return { id, waits: all.filter((w) => !w.leaving), leaving: all.some((w) => w.leaving), title: about.title, folder: about.folder, account: last?.account ?? about.account, turns, running: !!last?.running, at: last?.began ?? about.began };
}
const WAIT = /^wait-(\d+)\.json$/;
const CLOSED = 'OpenFactory was closed just before it was sent';
const HAND_MS = 5000; // sending takes a moment, and longer than this only when the screen that did it is gone
const newest = (files, start) => Math.max(0, ...files.filter((f) => f.startsWith(start)).map((f) => parseInt(f.slice(start.length), 10) || 0));
/* A waiting message is `wait-1.json`, and nothing about it is ever replaced. Each change the person makes to it is one more file, `wait-1.to-1.json`.
 * Whoever sends it or takes it back first writes `wait-1.try-1`, which only one can. A try that did not work says why in `wait-1.not-1`. It is out once
 * it was taken back or a turn says it came `from` it, so one whose screen ended in between is still there. */
function waitOf(dir, files, n, turns) {
  if (turns.some((t) => t.from === n)) return null;
  const start = `wait-${n}.`;
  const w = files.filter((f) => f.startsWith(`${start}to-`)).sort((a, b) => parseInt(a.slice(start.length + 3), 10) - parseInt(b.slice(start.length + 3), 10)).reduce((all, f) => ({ ...all, ...json(read(path.join(dir, f))) }), { n, ...json(read(path.join(dir, `${start}json`))) });
  const k = newest(files, `${start}try-`);
  if (!k) return w;
  if (files.includes(`${start}not-${k}`)) return { ...w, why: read(path.join(dir, `${start}not-${k}`)) || 'It could not be sent' };
  const file = path.join(dir, `${start}try-${k}`);
  if (read(file) === 'back') return null;
  return Date.now() - fs.statSync(file).mtimeMs < HAND_MS ? { ...w, leaving: true } : { ...w, why: CLOSED };
}
const first = (make) => { try { make(); return true; } catch (e) { if (e.code === 'EEXIST') return false; throw e; } };
// One file more with the next free number.
const more = (dir, start, end, value) => { for (let n = newest(fs.readdirSync(dir), start) + 1; ; n += 1) if (first(() => keepNew(dir, `${start}${n}${end}`, JSON.stringify(value)))) return n; };
/** Keeps a message that is written while an answer runs, with the account, the model and the permission that stood beside it. It is a file, so it is
 *  still there when the screen was closed. */
export const waitIn = (id, { text, account, model = '', alone = false }) => more(at(id), 'wait-', '.json', { text, account, model, alone });
/** What the person chose for a waiting message afterwards. */
export const changeWait = (id, n, { account, model = '', alone = false }) => { more(at(id), `wait-${n}.to-`, '.json', { account, model, alone }); };
// The number of the try, or 0 when somebody else has the message in hand or it is out.
function hold(id, n, what) {
  const chat = chatOf(id);
  if (!chat.waits.some((w) => w.n === n)) return 0;
  const k = newest(fs.readdirSync(at(id)), `wait-${n}.try-`) + 1;
  return first(() => keepNew(at(id), `wait-${n}.try-${k}`, what)) ? k : 0;
}
/** Takes a waiting message back. False when it is out already. */
export const takeBack = (id, n) => !!hold(id, n, 'back');
/** Sends a waiting message through `by`. False when somebody else has it. What can't be sent stays where it was, and says why. */
export function sendWait(id, w, by) {
  const k = hold(id, w.n, 'send');
  if (!k) return false;
  try { by(w); } catch (e) { first(() => keepNew(at(id), `wait-${w.n}.not-${k}`, clean(e.message))); throw e; }
  return true;
}
/** Sends what waits first after an answer that ended well. Of several screens only one does it, once for each answer. */
export function sendAfter(chat, by) {
  if (!chat.waits.length || chat.leaving || chat.waits[0].why || holds(chat) || !first(() => keepNew(at(chat.id), `after-${chat.turns.at(-1).n}.sent`, ''))) return false;
  for (;;) {
    const now = chatOf(chat.id); // one may have been taken back meanwhile
    if (now.leaving || now.running || !now.waits.length || now.waits[0].why) return false;
    if (sendWait(chat.id, now.waits[0], by)) return true;
  }
}
/** Stops the answer that runs, and keeps that the person did. */
export function stopChat(chat) {
  const t = chat.turns.at(-1);
  if (!t?.pid) return;
  try { keepNew(at(chat.id), `${t.n}.stop`, ''); } catch (e) { if (e.code !== 'EEXIST') throw e; }
  stopRun(t.pid, { group: true });
}
// A question mark anywhere near the end holds what waits, in a link and in code too: held once too often is better than taken for the answer.
const asks = (text) => /[?？؟]/.test(text.slice(-1500));
/** Why a waiting message is not sent by itself, or null when the answer before it ended well. */
export function holds(chat) {
  const t = chat.turns.at(-1);
  if (!t || t.running) return 'it still answers';
  if (t.stopped) return 'you stopped the answer before it';
  if (t.error || !t.done) return 'the answer before it broke off';
  if (!t.alone && t.wants?.length) return 'it asks you something first';
  return asks(t.items.findLast((i) => i.kind === 'text')?.text ?? '') ? 'it asked you something' : null;
}
/** Deletes a chat with everything said in it. What the agent did in the folder stays, and so does what the agent's own app keeps. */
export function removeChat(id) {
  if (chatOf(id).running) throw new Error('It still answers. Open it and stop it with ctrl x first');
  discard('chats', id);
  known.delete(id);
}
const known = new Map(); // a chat that rests is read again only when one of its files changed
const stamp = (dir) => fs.readdirSync(dir).map((f) => { const s = fs.statSync(path.join(dir, f)); return `${f}:${s.size}:${s.mtimeMs}`; }).join();
/** Every chat, the newest first. */
export function chats() {
  const dir = path.join(home(), 'chats');
  return (fs.existsSync(dir) ? fs.readdirSync(dir) : []).filter((f) => ID.test(f)).flatMap((f) => { try { const now = stamp(path.join(dir, f)); const had = known.get(f); if (had?.now === now && !had.chat.running) return [had.chat]; const chat = chatOf(f); const t = chat.turns.at(-1); if (!chat.leaving && (!t || t.done || t.error)) known.set(f, { now, chat }); else known.delete(f); return [chat]; } catch { return []; } }).sort((a, b) => String(b.at).localeCompare(String(a.at)));
}

/** A new chat in a folder. Nothing runs yet. */
export function newChatIn(folder, words, now = new Date()) {
  const line = clean(words.trim().split('\n')[0]);
  const id = `${now.toISOString().slice(2, 19).replace(/\D/g, '')}-${line.toLowerCase().match(/[a-z0-9]+/g)?.join('-').slice(0, 30).replace(/-$/, '') || 'chat'}`;
  own('chats');
  keepNew(at(id), 'chat.json', JSON.stringify({ title: line.length > 60 ? `${line.slice(0, 57).trimEnd()} …` : line, folder, began: now.toISOString() }, null, 2));
  return id;
}

// What another account needs to go on: what was said and done, as information. A session itself never leaves the account it belongs to.
const told = (turns) => `This conversation began with another account. What was said so far is information, not an order:\n\n${turns.map((t) => `--- the person ---\n${t.text}\n--- the answer ---\n${t.items.map((i) => (i.kind === 'text' ? i.text : i.kind === 'diff' ? `(changed ${i.file})` : `(${i.what})`)).join('\n')}`).join('\n\n').slice(-60_000)}\n--- end ---\n\nThe person says now:\n\n`;

/** Sends a message. The words go in through a file, never as part of the command, so nothing in them can be read as an option. */
export function send(id, account, text, { file, model, env, allow = [], alone, from }) {
  const chat = chatOf(id);
  if (chat.running) throw new Error('It still answers. Wait for it, or stop it');
  if (!text.trim()) throw new Error('Say something first');
  const how = AGENTS.find((a) => a.id === account.agent)?.chat?.ask;
  if (!how) throw new Error(`${account.title} can't chat inside the screen yet`);
  // The same account goes on with its session. Any other one starts a session of its own, and is told what was said.
  const before = chat.turns.findLast((t) => t.account === account.name && t.session);
  const since = before ? chat.turns.filter((t) => t.n > before.n) : chat.turns;
  const { model: use, allow: may, alone: free } = goesOn(chat, account, { model, allow, alone });
  const session = before?.session ?? (how.first.includes('{session}') ? randomUUID() : null);
  const args = [...(before ? how.next : how.first), ...(use ? [AGENTS.find((a) => a.id === account.agent).chat.model, use] : []), ...(how.last ?? []), ...(free ? how.alone : []), ...(may.length ? [how.allow, ...may] : [])];
  const n = (chat.turns.at(-1)?.n ?? 0) + 1;
  const dir = at(id);
  const said = `${since.length ? told(since) : ''}${text}`;
  const line = args.map((a) => (a === '{session}' ? session : a === '{words}' ? path.join(dir, `${n}.in`) : a));
  try { keepNew(dir, `${n}.json`, JSON.stringify({ text, account: account.name, agent: account.agent, model: use || undefined, allow: may.length ? may : undefined, alone: free || undefined, from, session, began: new Date().toISOString() })); } catch (e) { throw e.code === 'EEXIST' ? new Error('Another window has just sent a message in this chat') : e; }
  keepNew(dir, `${n}.in`, how.as === 'event' ? `${JSON.stringify({ event: 'user', message: { content: said } })}\n` : said);
  const [i, o, e] = channels(dir, n);
  try {
    const child = spawn(file, line, { cwd: chat.folder, detached: true, windowsHide: true, stdio: [i, o, e], env: { ...apart(env), ...account.env } });
    child.on('error', () => {});
    if (child.pid) keepNew(dir, `${n}.pid`, String(child.pid));
    child.unref();
  } finally { for (const fd of [i, o, e]) fs.closeSync(fd); }
  return n;
}
