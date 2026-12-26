// The sign-ins of a person that can do work: what each has left, who is busy, and one more when they want it. Every agent signs in by itself,
// in a folder of its own. We never open that folder's keys, and never move work to another account without the person.
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { AGENTS } from './agents.mjs';
import { cleanEnv, factories } from './factories.mjs';
import { clean } from './keys.mjs';
import { projectOf } from './live.mjs';
import { within } from './read.mjs';
import { added, apart, find, home, keepNew, own, tail, whereIs, workers } from './run.mjs';
import os from 'node:os';

const DAY = 86_400_000;
export const FULL = 95; // percent: from here on an account is no good first choice
const agentOf = (id) => AGENTS.find((a) => a.id === id);
const json = (t) => { try { return JSON.parse(t); } catch { return null; } };
const envOf = (a) => ({ ...apart(cleanEnv(own('.'), { own: true })), ...a.env });
const place = () => own('accounts');
// No project has a say in which program that is: not one on the list, and not the one the person is in.
function where(command) {
  const all = [own('.'), projectOf(process.cwd())?.root, ...factories().map((f) => f.folder)].filter((d) => d && d !== os.homedir() && fs.existsSync(d)).map((d) => fs.realpathSync.native(d));
  return all.map((d) => find(command, d)).find((f) => f && !all.some((d) => within(d, path.resolve(f)) || within(d, fs.realpathSync.native(f)))) ?? null;
}
// What still answers when the person leaves is ended, and nothing more is asked.
const open = new Set();
let left = false;
export function endAsking() { left = true; for (const c of open) c.kill(); }
const tell = (file, args, env) => new Promise((resolve) => { if (left) { resolve({ ok: false, out: '' }); return; } const child = execFile(file, args, { cwd: place(), env, timeout: 45_000, maxBuffer: 1 << 22, windowsHide: true }, (e, out) => { open.delete(child); resolve({ ok: !e, out: out ?? '' }); }); open.add(child); child.stdin?.end(); });

const PLANS = { max_20x: 'Max 20x', max_5x: 'Max 5x' };
const word = (t) => (typeof t === 'string' && t ? PLANS[t] ?? t[0].toUpperCase() + t.slice(1) : null);
const windowOf = (m) => (m <= 300 ? 'Now, 5 hours' : m <= 1440 ? 'Today' : m <= 10_080 ? 'This week' : 'This month');
/** The limits in what `claude -p /usage` prints: percent and when they start again. */
export const fromUsage = (text) => [...text.matchAll(/^Current (session|week)(?: \(([^)]+)\))?: (\d+(?:\.\d+)?)% used(?:.*?resets ([^\n(]+))?/gm)].map(([, kind, of, used, resets]) => ({ title: kind === 'session' ? 'Now, 5 hours' : of && !/^all/.test(of) ? `This week, ${of}` : 'This week', used: Number(used), resets: resets?.trim() ?? null, main: kind === 'session' || !of || /^all/.test(of) }));
/** The limits in the last lines of a Codex session. One that has started again since says nothing about now. */
export function fromLog(text, now) {
  const line = text.split('\n').findLast((l) => l.includes('"rate_limits":{'));
  const find = (o) => (o && typeof o === 'object' ? o.rate_limits ?? Object.values(o).map(find).find(Boolean) : undefined);
  const r = line && find(json(line));
  return !r ? null : { plan: word(r.plan_type), limits: [r.primary, r.secondary].filter((w) => w && Number.isFinite(w.used_percent) && !(w.resets_at * 1000 < now)).map((w) => ({ title: windowOf(w.window_minutes), used: w.used_percent, resets: w.resets_at ? new Date(w.resets_at * 1000).toISOString() : null, main: true })) };
}
/** The limits in `agy usage --json`: groups of models that share a limit for five hours and one for the week. The first group is the plan's own. */
export const fromGroups = (said) => (said?.command?.data?.groups ?? []).flatMap((g, i) => (g.buckets ?? []).filter((b) => Number.isFinite(b.remaining_fraction) && ['5h', 'weekly'].includes(b.window)).map((b) => ({
  title: `${b.window === '5h' ? 'Now, 5 hours' : 'This week'}${i ? `, ${g.name ?? 'other models'}` : ''}`, used: Math.round((1 - b.remaining_fraction) * 100), resets: Date.parse(b.reset_time) > 0 ? new Date(b.reset_time).toISOString() : null, main: !i })));
/** The limit in what Grok Build says of its plan. */
export function fromBilling(b) {
  const c = b?.config; const p = c?.currentPeriod;
  const [from, to] = [p?.start ?? c?.billingPeriodStart, p?.end ?? c?.billingPeriodEnd].map((t) => Date.parse(t));
  return { plan: word(b?.subscription_tier), limits: Number.isFinite(c?.creditUsagePercent) ? [{ title: windowOf(from && to ? (to - from) / 60_000 : Infinity), used: Math.round(c.creditUsagePercent), resets: to ? new Date(to).toISOString() : null, main: true }] : [] };
}
/** What Codex says of itself: its limits as they are now, and what was used on each day. Null when it can't be asked that way. */
export function fromServer({ rate, days, now = Date.now() }) {
  const r = rate?.rateLimits;
  const limits = [r?.primary, r?.secondary].filter((w) => w && Number.isFinite(w.usedPercent) && !(w.resetsAt && w.resetsAt * 1000 < now)).map((w) => ({ title: windowOf(w.windowDurationMins), used: w.usedPercent, resets: w.resetsAt ? new Date(w.resetsAt * 1000).toISOString() : null, main: true }));
  const used = (Array.isArray(days?.dailyUsageBuckets) ? days.dailyUsageBuckets : []).filter((d) => /^\d{4}-\d\d-\d\d$/.test(d?.startDate) && Number.isFinite(d.tokens)).slice(-60).map((d) => ({ day: d.startDate, tokens: d.tokens }));
  return r ? { plan: word(r.planType), limits, used: used.length ? { days: used } : null } : null;
}
function askServer(file, args, env) {
  return new Promise((resolve) => {
    if (left) { resolve(null); return; }
    const got = {};
    const child = execFile(file, args, { cwd: place(), env, timeout: 15_000, maxBuffer: 1 << 24, windowsHide: true }, () => { open.delete(child); resolve(got.rate ? got : null); });
    open.add(child);
    let rest = '';
    const say = (m) => child.stdin.write(`${JSON.stringify(m)}\n`);
    child.stdin.on('error', () => {});
    child.stdout.on('data', (t) => {
      const lines = `${rest}${t}`.split('\n'); rest = lines.pop();
      for (const d of lines.map(json)) {
        if (d?.id === 1 && d.result) { say({ method: 'initialized' }); say({ id: 2, method: 'account/rateLimits/read' }); say({ id: 3, method: 'account/usage/read' }); }
        if (d?.id === 2) got.rate = d.result ?? {};
        if (d?.id === 3) got.days = d.result ?? {}; // an older one does not know this question
        if (got.rate && got.days) child.kill();
      }
    });
    say({ id: 1, method: 'initialize', params: { clientInfo: { name: 'openfactory', title: 'OpenFactory', version: '1' } } });
  });
}
/** Asks an agent over its own protocol, one JSON line for each question: is anybody signed in, and what does the plan say. Null when nobody is. */
function askLines(file, args, env, question) {
  return new Promise((resolve) => {
    if (left) { resolve(null); return; }
    const child = execFile(file, args, { cwd: place(), env, timeout: 20_000, maxBuffer: 1 << 22, windowsHide: true }, () => { open.delete(child); resolve(said); });
    open.add(child);
    let said; let rest = '';
    const ask = (id, method, params) => child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    child.stdin.on('error', () => {});
    child.stdout.on('data', (t) => {
      const lines = `${rest}${t}`.split('\n'); rest = lines.pop();
      for (const d of lines.map(json)) {
        if (d?.id === 1) { if (d.result?.authMethods?.some((m) => m.id === 'cached_token')) ask(2, 'authenticate', { methodId: 'cached_token', _meta: { headless: true } }); else { said = null; child.kill(); } }
        if (d?.id === 2) { if (d.error) { said = null; child.kill(); } else { said = {}; ask(3, question, {}); } }
        if (d?.id === 3) { said = d.result ?? {}; child.kill(); }
      }
    });
    ask(1, 'initialize', { protocolVersion: 1, clientCapabilities: {} });
  });
}
const names = (dir) => { try { return fs.readdirSync(dir).sort().reverse(); } catch { return []; } };
function newestLog(at) {
  for (const y of names(at).slice(0, 2)) for (const m of names(path.join(at, y)).slice(0, 3)) for (const d of names(path.join(at, y, m)).slice(0, 8)) for (const f of names(path.join(at, y, m, d)).slice(0, 6)) {
    try { const t = tail(path.join(at, y, m, d, f), 400_000); if (t.includes('"rate_limits":{')) return t; } catch { /* the next one */ }
  }
  return '';
}

const programOf = (agent) => (agent.account?.command ? { ...agent, command: agent.account.command } : agent);
/** Every account here, before anybody asked it a thing: those that do work, and those that so far only chat. */
export function accounts() {
  const here = own('.');
  const work = workers(AGENTS, here);
  const mine = new Set(added(AGENTS).map((w) => w.name));
  const has = (name) => work.some((w) => w.name === name);
  const talk = [...AGENTS.filter((a) => a.chat && !a.run && whereIs(programOf(a), here)).map((a) => ({ name: a.id, agent: a.id, env: {} })), ...added(AGENTS).filter((w) => !w.run)].filter((w) => !has(w.name)).map((w) => ({ ...w, talks: true, command: programOf(agentOf(w.agent)).command }));
  return [...work, ...talk].map((w) => ({ name: w.name, agent: w.agent ?? null, title: agentOf(w.agent)?.name ?? w.command, command: w.command, env: w.env, state: 'asking', plan: null, limits: [], can: !!agentOf(w.agent)?.account, chats: !!agentOf(w.agent)?.chat, talks: !!w.talks, added: mine.has(w.name) }));
}

const HOURS = 24;
/** What was used at each hour this computer looked, the newest last. */
const pastOf = (name) => { const at = path.join(home(), 'usage', name); return names(at).slice(0, HOURS).reverse().map((f) => Number(tail(path.join(at, f), 20))).filter(Number.isFinite); };
/** What an account said of its limits before, the newest last: one reading for each hour somebody looked, for the last twelve days. */
export function readingsOf(name, now = Date.now()) {
  const at = path.join(home(), 'limits', name);
  const first = new Date(now - 12 * DAY).toISOString();
  return names(at).filter((f) => f >= first).reverse().map((f) => json(tail(path.join(at, f), 20_000))).filter((r) => Number.isFinite(r?.at) && r.at <= now && Array.isArray(r.limits));
}
/** Takes an account a person added off the list, after its agent signed it out. The folder stays, and is only passed over. */
export async function takeOff(a) {
  const how = agentOf(a.agent)?.account;
  if (!a.added) throw new Error('Only an account you added here can be removed here');
  const file = where(a.command);
  if (how.signOut && file && !['out', 'gone'].includes(a.state) && !(await tell(file, how.signOut, envOf(a))).ok) throw new Error(`${a.title} could not sign it out, so it stays`);
  keepNew(path.join(place(), a.name), 'removed', new Date().toISOString());
}

/** The names in what an agent prints as its models: a line for each, or a list as JSON. */
export function modelsIn(out) {
  const list = json(out)?.models;
  if (Array.isArray(list)) return list.filter((m) => m.slug && m.visibility !== 'hide').map((m) => clean(m.slug));
  return [...new Set(out.split('\n').flatMap((l) => /^\s*(?:[-*•✓]\s+)?([a-z][\w.:/@#-]*[-/][\w.:/@#-]+)(?:\s|$)/i.exec(clean(l))?.[1] ?? []))];
}
/** The models an account can chat with. Those we know come first, then what the agent itself lists. */
export async function modelsOf(a) {
  const chat = agentOf(a.agent)?.chat;
  const file = chat?.list && where(a.command);
  const said = file ? await tell(file, chat.list, envOf(a)) : null;
  return [...new Set([...(chat?.models ?? []), ...(said?.ok ? modelsIn(said.out) : [])])];
}

/** What an account says about itself. No tokens are spent, and its name and address stay out of it. */
export async function askAccount(a, now = Date.now()) {
  const how = agentOf(a.agent)?.account;
  const file = where(a.command);
  if (!file) return { ...a, state: 'gone' };
  if (!how?.state && !how?.asks) return { ...a, state: 'unknown' };
  const env = envOf(a);
  let plan = null;
  let limits = [];
  if (how.asks) {
    const b = await askLines(file, how.asks.with, env, how.asks.plan);
    if (!b) return { ...a, state: b === null ? 'out' : 'unknown' };
    ({ plan, limits } = fromBilling(b));
  } else {
    const said = await tell(file, how.state, env);
    if (!said.ok) return { ...a, state: 'out' };
    const about = json(said.out);
    plan = word(about?.planTier) ?? word(about?.subscriptionType);
  }
  if (how.usage) { const u = json((await tell(file, how.usage, env)).out); limits = u?.command ? fromGroups(u) : fromUsage(u?.result ?? ''); }
  const live = how.server ? await askServer(file, how.server, env) : null;
  const told = live && fromServer({ ...live, now });
  if (told) { plan ??= told.plan; limits = told.limits; a = { ...a, used: told.used }; } else if (how.log) { const r = fromLog(newestLog(path.join(a.env[how.home] ?? process.env[how.home] ?? path.join(process.env.HOME ?? process.env.USERPROFILE ?? '', how.usual), how.log)), now); if (r) { plan ??= r.plan; limits = r.limits; } }
  const main = limits.find((l) => l.main);
  if (main) try { keepNew(path.join(own('usage'), a.name), `${new Date(now).toISOString().slice(0, 13)}.json`, String(main.used)); } catch { /* this hour has one */ }
  if (limits.length) try { keepNew(path.join(own('limits'), a.name), `${new Date(now).toISOString().slice(0, 13)}.json`, JSON.stringify({ at: now, plan, limits: clean(limits) })); } catch { /* this hour has one */ }
  return clean({ ...a, state: 'in', plan, limits, past: pastOf(a.name), readings: readingsOf(a.name, now), at: now });
}

export const worst = (a) => Math.max(-1, ...a.limits.filter((l) => l.main).map((l) => l.used));
export const usable = (a) => !['out', 'gone'].includes(a.state) && worst(a) < FULL;
/** What each account did through `openfactory run`: who is busy, and the last seven days. */
export function workOf(tasks, now = Date.now()) {
  const by = {};
  for (const t of tasks) for (const s of t.steps) if (s.role !== 'person') {
    const w = (by[s.worker] ??= { busy: 0, steps: 0, seconds: 0 });
    if (s.running) w.busy += 1;
    else if (now - Date.parse(s.began) < 7 * DAY) { w.steps += 1; w.seconds += s.seconds ?? 0; }
  }
  return by;
}

/** The agents one more account can be made for. */
export const kinds = () => AGENTS.filter((a) => a.account?.home && whereIs(programOf(a), own('.'))).map((a) => ({ value: a.id, label: a.name }));
/** One more sign-in, with a folder of its own. The agent itself does the signing in. */
export function newAccount(agent, name) {
  const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  if (!id) throw new Error('It needs a name with letters or digits');
  if (accounts().some((w) => w.name === id) || fs.existsSync(path.join(place(), id))) throw new Error(`There is an account called ${id} already`);
  keepNew(path.join(place(), id, 'home'), '.openfactory', 'The sign-in of an account you added to OpenFactory. Your agent keeps it here.\n');
  keepNew(path.join(place(), id), 'account.json', JSON.stringify({ name: id, agent }, null, 2));
  return accounts().find((a) => a.name === id);
}
/** What runs in the person's terminal: the agent's own sign-in, or a chat with this account, on the model they chose. */
export function openWith(a, { signIn, model, words } = {}) {
  const { account, chat } = agentOf(a.agent) ?? {};
  const file = where(a.command);
  if (!file) throw new Error(`${a.title} is not installed here, or only inside a project`);
  // One word alone could be the name of a command, like "logout". With a space after it, it is only a word.
  const said = words && chat?.words ? [/\s/.test(words) ? words : `${words} `] : [];
  return { name: a.title, file, args: signIn ? account.signIn : [...(model && chat?.model ? [chat.model, model] : []), ...said], env: a.env };
}
/** What a chat with each account can be told as it opens: the model, and the first words. */
export const chatsOf = (all) => Object.fromEntries(all.map((a) => [a.name, agentOf(a.agent)?.chat ?? {}]));
