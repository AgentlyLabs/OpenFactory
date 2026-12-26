// What each account used, day by day and model by model. Claude Code writes the count of every answer into its own records on this computer, and
// only those counts are taken from there, never a word that was said. Codex says it itself. Nothing is sent, and no plan is used up by asking.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { AGENTS } from './agents.mjs';
import { accounts } from './accounts.mjs';
import { clean } from './keys.mjs';
import { discard, home, keepNew } from './run.mjs';

export const SPAN = 14; // days
const DAY = 86_400_000;
const LONG_MS = 20_000; // for one pass. What is left is counted at the next one
const LONG_LINE = 1 << 25;
const ANSWER = Buffer.from('"type":"assistant"');
const COUNT = Buffer.from('"usage":{');
export const dayOf = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/** The last `n` days, the newest last. */
export const lastDays = (n, now = Date.now()) => Array.from({ length: n }, (_, i) => { const d = new Date(now); d.setDate(d.getDate() - (n - 1 - i)); return dayOf(d); });

function files(dir, since, deep = 0) {
  let all = [];
  try { all = fs.readdirSync(dir, { withFileTypes: true }); } catch { return []; }
  return all.flatMap((f) => {
    const at = path.join(dir, f.name);
    if (f.isDirectory()) return deep < 5 ? files(at, since, deep + 1) : [];
    if (!f.isFile() || !f.name.endsWith('.jsonl')) return [];
    try { const s = fs.statSync(at); return s.mtimeMs >= since ? [{ at, size: s.size, time: s.mtimeMs }] : []; } catch { return []; }
  });
}
/** Adds the answers in one record from `from` on. Answers where the next pass begins: after the last whole line. */
function read(file, from, add, until) {
  const fd = fs.openSync(file, 'r');
  try {
    const part = Buffer.alloc(1 << 22);
    let rest = Buffer.alloc(0);
    let at = from;
    let over = false; // inside a line far too long to be an answer
    for (;;) {
      const n = fs.readSync(fd, part, 0, part.length, at + rest.length);
      if (!n) return at;
      const all = Buffer.concat([rest, part.subarray(0, n)]);
      let i = 0;
      if (over) { const end = all.indexOf(10); if (end < 0) { at += all.length; rest = Buffer.alloc(0); continue; } i = end + 1; over = false; }
      for (let j = all.indexOf(10); j >= 0; j = all.indexOf(10, i)) {
        const line = all.subarray(i, j);
        i = j + 1;
        if (line.includes(COUNT) && line.includes(ANSWER)) try { add(JSON.parse(line)); } catch { /* not a line of its kind */ }
      }
      at += i;
      rest = Buffer.from(all.subarray(i));
      if (rest.length > LONG_LINE) { at += rest.length; rest = Buffer.alloc(0); over = true; }
      if (!over && Date.now() > until) return at;
    }
  } finally { fs.closeSync(fd); }
}

const kept = (name) => { try { return fs.readdirSync(path.join(home(), 'counts')).filter((f) => f.startsWith(`${name}.`) && /^\d+$/.test(f.slice(name.length + 1))).sort(); } catch { return []; } };
const num = (n) => (Number.isFinite(n) && n > 0 ? n : 0);
/** Counts the records of one sign-in. What an earlier pass counted is kept, so only new lines are read. */
export function count(name, dir, { now = Date.now(), ms = LONG_MS } = {}) {
  const first = lastDays(SPAN, now)[0];
  const old = kept(name);
  let was = null;
  let read_ = -1; // another window may be writing the newest one now
  for (let i = old.length - 1; i >= 0 && !was; i -= 1) try { was = JSON.parse(fs.readFileSync(path.join(home(), 'counts', old[i], 'counts.json'), 'utf8')); read_ = i; } catch { /* the one before it */ }
  if (was?.dir !== dir || was.version !== 2) was = { files: {}, days: {}, seen: {} };
  const days = Object.fromEntries(Object.entries(was.days).filter(([d]) => d >= first));
  const seen = new Map(Object.entries(was.seen).filter(([d]) => d >= first).flatMap(([d, ids]) => ids.map(([id, written]) => [id, [d, written]])));
  const add = (d) => {
    const u = d.message?.usage; const id = d.message?.id; const model = d.message?.model;
    const day = dayOf(Date.parse(d.timestamp));
    // One answer stands on several lines, and a session that goes on elsewhere repeats what came before.
    if (!u || typeof id !== 'string' || typeof model !== 'string' || model.startsWith('<') || !/^\d{4}-/.test(day) || day < first) return;
    const had = seen.get(id);
    // A later line of the same answer can say that more was written.
    if (had) { const more = num(u.output_tokens) - had[1]; if (more > 0 && days[had[0]]?.[model]) { days[had[0]][model].written += more; had[1] += more; } return; }
    seen.set(id, [day, num(u.output_tokens)]);
    const m = ((days[day] ??= {})[model] ??= { read: 0, again: 0, written: 0, answers: 0 });
    m.read += num(u.input_tokens) + num(u.cache_creation_input_tokens); m.again += num(u.cache_read_input_tokens); m.written += num(u.output_tokens); m.answers += 1;
  };
  const done = {};
  let partial = false;
  const found = files(dir, new Date(`${first}T00:00:00`).getTime()).sort((a, b) => b.time - a.time);
  const until = Date.now() + ms; // from here on, so finding the files never eats all of it
  // The newest records first, so today is right even when the first pass is cut short.
  for (const f of found) {
    const from = was.files[f.at] <= f.size ? was.files[f.at] : 0;
    if (Date.now() > until) { partial = true; if (was.files[f.at] !== undefined) done[f.at] = was.files[f.at]; continue; }
    try { done[f.at] = from < f.size ? read(f.at, from, add, until) : from; } catch { continue; }
  }
  partial ||= Date.now() > until;
  const stamp = String(Math.max(now, Number(old.at(-1)?.slice(name.length + 1) ?? 0) + 1));
  try {
    keepNew(path.join(home(), 'counts', `${name}.${stamp}`), 'counts.json', JSON.stringify({ version: 2, dir, files: done, days, seen: [...seen].reduce((by, [id, [d, written]]) => { (by[d] ??= []).push([id, written]); return by; }, {}) }));
    for (const [i, f] of old.entries()) if (i <= read_ || now - Number(f.slice(name.length + 1)) > DAY) discard('counts', f);
  } catch { /* another window keeps the same counts */ }
  return { days, partial };
}

const agentOf = (id) => AGENTS.find((a) => a.id === id);
/** The counts of every account whose agent keeps them on this computer. */
export function usage({ now = Date.now(), ms = LONG_MS } = {}) {
  const until = Date.now() + ms;
  const had = new Set(); // two workers can share one sign-in, and it is counted once
  return clean(accounts().flatMap((a) => {
    const how = agentOf(a.agent)?.account;
    if (!how?.counts) return [];
    const at = path.resolve(a.env[how.home] ?? process.env[how.home] ?? path.join(os.homedir(), how.usual), how.counts);
    if (!fs.existsSync(at) || had.has(fs.realpathSync.native(at))) return [];
    had.add(fs.realpathSync.native(at));
    const { days, partial } = count(a.name, at, { now, ms: Math.max(1000, until - Date.now()) });
    return [{ name: a.name, partial, days: Object.entries(days).sort(([x], [y]) => x.localeCompare(y)).map(([day, models]) => ({ day, tokens: Object.values(models).reduce((n, m) => n + m.read + m.again + m.written, 0), written: Object.values(models).reduce((n, m) => n + m.written, 0), models: Object.fromEntries(Object.entries(models).map(([m, c]) => [m, c.read + c.again + c.written])) })) }];
  }));
}

/** What an account used over the last `n` days: each day, all of it, the days before that, and its models with the most used one first. */
export function sumOf(used, n = 7, now = Date.now()) {
  if (!used?.days?.length) return null;
  const by = new Map(used.days.map((d) => [d.day, d]));
  const all = lastDays(n * 2, now).map((d) => by.get(d) ?? { tokens: 0, written: 0, models: {} });
  const total = (l, k) => l.reduce((x, d) => x + (d[k] ?? 0), 0);
  const last = all.slice(n);
  const models = {};
  for (const d of last) for (const [m, t] of Object.entries(d.models ?? {})) models[m] = (models[m] ?? 0) + t;
  return { days: last.map((d) => d.tokens), today: last.at(-1).tokens, tokens: total(last, 'tokens'), before: total(all.slice(0, n), 'tokens'), written: total(last, 'written'), models: Object.entries(models).filter(([, t]) => t > 0).sort((a, b) => b[1] - a[1]), partial: !!used.partial };
}
export const many = (n) => (n >= 1e9 ? `${(n / 1e9).toFixed(1)}B` : n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e8 ? 0 : 1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}K` : String(Math.round(n)));
