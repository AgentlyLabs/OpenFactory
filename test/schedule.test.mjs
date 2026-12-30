// Workflows that start at their time, by a clock the test sets: when a time comes, who may begin it, what a run came to, and when it pauses itself.
import './tmp.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { audit } from '../src/audit.mjs';
import { toNeeds } from '../src/needs.mjs';
import { doStep, byPerson, whereTo } from '../src/flow.mjs';
import { readFactory } from '../src/factory.mjs';
import { move, schedules, taker, tasks, waitingSchedules } from '../src/list.mjs';
import { load, spent } from '../src/run.mjs';
import { agreeTime, toSchedule, toWaiting } from '../src/schedule.mjs';
import { taskLine, taskOf } from '../src/tasks.mjs';
import { commit, project } from './helpers.mjs';
import { CALM, rig, role, STAY, unix, until, wait } from './places.mjs';

const HOUR = 3_600_000;
const upkeep = (time) => `---\nname: Tidy\ndoes: a small repair\nstarts: its day comes\ndone: one thing is better\n${time}\n---\n## 1. Look\n- By: editor\n- Next: end, when nothing needs doing\n- Next: write, when something does\n## 2. Write\n- By: writer\n## 3. Publish\n- By: lead\n- Next: end\n`;
const pages = (time, more) => ({ 'AGENTS.md': '# x\n', 'factory/factory.json': { openfactory: 1 }, 'factory/roles/writer.md': role('Writer', 'edits: yes'), 'factory/roles/editor.md': role('Editor', 'reviews: yes'), 'factory/roles/lead.md': role('Lead', 'edits: no'), 'factory/workflows/tidy.md': upkeep(time), ...more });

// A place that looks every few minutes, from one moment to another, in the time zone of a city. It says when each run began, as the clock on the wall there.
function began(zone, time, from, to, { asleep = [], every = 10, since = from } = {}) {
  const code = `const { dueNow, nextOf } = await import(${JSON.stringify(new URL('../src/schedule.mjs', import.meta.url).href)});
    const [time, from, to, asleep, every, since] = ${JSON.stringify([time, from, to, asleep, every, since])}; const at = (s) => new Date(s).getTime(); const had = []; const out = [];
    for (let now = at(from); now <= at(to); now += every * 60000) { if (asleep.length && now > at(asleep[0]) && now < at(asleep[1])) continue; const s = dueNow(time, { now, since: at(since), had }); if (!s) continue; had.push(s.day); const next = nextOf(time, { now, since: at(since) }); if (!(next.at > now)) throw new Error('next'); out.push(new Date(now).toLocaleString('sv-SE').slice(5, 16)); }
    console.log(JSON.stringify(out));`;
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', code], { env: { ...process.env, TZ: zone }, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout);
}
const day = (at, more) => ({ on: [0, 1, 2, 3, 4, 5, 6], at: at * 60, ...more });
const B = 'Europe/Berlin';

test('every form of time comes when it says, over a week and over New Year', () => {
  assert.deepEqual(began(B, { on: [1], at: 480 }, '2026-12-20T00:00', '2027-01-05T00:00'), ['12-21 08:00', '12-28 08:00', '01-04 08:00']);
  assert.deepEqual(began(B, day(1), '2026-12-29T12:00', '2027-01-02T12:00'), ['12-30 01:00', '12-31 01:00', '01-01 01:00', '01-02 01:00']);
  assert.deepEqual(began(B, { on: [1, 2, 3, 4, 5], at: 450 }, '2026-12-31T00:00', '2027-01-06T00:00'), ['12-31 07:30', '01-01 07:30', '01-04 07:30', '01-05 07:30']);
  assert.deepEqual(began(B, { hours: 6 }, '2026-12-31T10:00', '2027-01-01T11:00'), ['12-31 16:00', '12-31 22:00', '01-01 04:00', '01-01 10:00']);
  // The clock was set back after the yes: the first time after it is next.
  assert.deepEqual(began(B, { hours: 6 }, '2026-12-31T03:00', '2026-12-31T17:00', { since: '2026-12-31T10:00' }), ['12-31 16:00']);
  // What came before the yes is not caught up on.
  assert.deepEqual(began(B, day(8), '2026-12-29T10:00', '2026-12-30T09:00'), ['12-30 08:00']);
});

test('no run is lost and none comes twice when the clock is changed', () => {
  // In Berlin 02:00 to 03:00 is missing on 28 March 2027, and comes twice on 31 October.
  assert.deepEqual(began(B, day(2.5), '2027-03-27T00:00', '2027-03-30T00:00'), ['03-27 02:30', '03-28 03:30', '03-29 02:30']);
  assert.deepEqual(began(B, day(2.5, { until: 175 }), '2027-03-27T00:00', '2027-03-30T00:00'), ['03-27 02:30', '03-28 03:30', '03-29 02:30']);
  assert.deepEqual(began(B, day(2.5), '2027-10-30T00:00', '2027-11-02T00:00'), ['10-30 02:30', '10-31 02:30', '11-01 02:30']);
  assert.deepEqual(began(B, { on: [0], at: 150 }, '2027-10-24T04:00', '2027-11-07T01:00'), ['10-31 02:30']);
  // Hours are hours: the clock says another one afterwards.
  assert.deepEqual(began(B, { hours: 6 }, '2027-03-27T19:00', '2027-03-28T15:00'), ['03-28 01:00', '03-28 08:00', '03-28 14:00']);
  assert.deepEqual(began('America/New_York', day(1.5), '2026-10-31T00:00', '2026-11-03T00:00'), ['10-31 01:30', '11-01 01:30', '11-02 01:30']);
});

test('what was missed begins once, unless "until" has passed', () => {
  const asleep = ['2026-12-28T00:30', '2026-12-31T03:00'];
  assert.deepEqual(began(B, day(1), '2026-12-27T00:00', '2027-01-01T02:00', { asleep }), ['12-27 01:00', '12-31 03:00', '01-01 01:00']);
  assert.deepEqual(began(B, { hours: 6 }, '2026-12-28T00:00', '2026-12-31T08:00', { asleep }), ['12-31 03:00', '12-31 06:00']);
  assert.deepEqual(began(B, day(1, { until: 360 }), '2026-12-27T00:00', '2027-01-01T02:00', { asleep }), ['12-27 01:00', '12-31 03:00', '01-01 01:00']);
  const late = ['2026-12-28T00:30', '2026-12-31T06:00'];
  assert.deepEqual(began(B, day(1, { until: 360 }), '2026-12-27T00:00', '2027-01-01T02:00', { asleep: late }), ['12-27 01:00', '01-01 01:00']);
  // A night that ends on the next day.
  assert.deepEqual(began(B, day(22, { until: 360 }), '2026-12-27T00:00', '2026-12-28T07:00', { asleep: ['2026-12-27T21:00', '2026-12-28T05:50'] }), ['12-28 05:50']);
  assert.deepEqual(began(B, day(22, { until: 360 }), '2026-12-27T00:00', '2026-12-28T07:00', { asleep: ['2026-12-27T21:00', '2026-12-28T06:00'] }), []);
});

test('the check finds a time nobody can read, a limit that is none, and a way that always needs a person', () => {
  const says = (time, more) => [audit(project(pages(time, more)))].flatMap((r) => [...r.findings, ...(r.departments ?? []).flatMap((d) => d.findings)]).filter((f) => f.id === 'bad-factory').map((f) => f.message).join('\n');
  for (const good of ['x-a: b', 'every: Monday 08:00\nuntil: 06:00\nat most: 90 minutes\nleaves: 50 percent', 'every: "day 1:00"', 'every: weekday 07:30', 'every: 6 hours\nat most: 5 minutes # short', 'every: 1 hour']) assert.equal(says(good), '', good);
  for (const bad of ['Mondays 08:00', 'Monday', 'Monday 8', 'day 24:00', 'day 08:00 sharp', '0 hours', 'hour', 'constructor 08:00']) assert.match(says(`every: ${bad}`), /"every" is a time nobody can read/, bad);
  for (const [line, what] of [['until: late', /"until" has to be another time/], ['until: 08:00', /"until" has to be another time/], ['at most: 0 minutes', /"at most" has to be a number of minutes/], ['at most: long', /"at most"/], ['leaves: 101 percent', /"leaves" has to be a part/]]) assert.match(says(`every: day 08:00\n${line}`), what, line);
  assert.match(says('every: 6 hours\nuntil: 06:00'), /not with hours/);
  assert.match(says('at most: 90 minutes'), /"at most" goes with a time, and this workflow has none/);
  assert.match(says('evry: day 08:00'), /It can have: name, does, starts, done, every, until, at most, leaves\./);
  // However a limit is written, it is read or it is said. None is passed over without a word.
  const read = (time) => { const f = { 'factory.json': '{"openfactory":1}', 'roles/editor.md': role('Editor', 'reviews: yes'), 'roles/writer.md': role('Writer', 'edits: yes'), 'roles/lead.md': role('Lead', 'edits: no'), 'workflows/tidy.md': upkeep(time) }; const r = readFactory(Object.keys(f), (x) => f[x]); return [r.workTypes.get('tidy').time, r.problems.map((p) => p.message).join()]; };
  for (const [line, k, v] of [['At most: 90 minutes', 'most', 90], ['at most : 90 minutes', 'most', 90], ['at  most: 90 minutes', 'most', 90], ['AT MOST:90 minutes', 'most', 90], ['atmost: 90 minutes', 'most', 90], ['at-most: 90 minutes', 'most', 90], ['Until: 06:00', 'until', 360], ['until : 06:00', 'until', 360], ['Leaves: 90 percent', 'leaves', 90], ['leaves\t: 90%', 'leaves', 90]]) { const [time, bad] = read(`every: day 01:00\n${line}`); assert.deepEqual([time[k], bad], [v, ''], line); assert.equal(Object.keys(time.says).length, 2, line); }
  for (const every of ['Every: day 01:00', 'every : day 01:00']) assert.deepEqual(read(every)[0].says, { every: 'day 01:00' });
  for (const line of ['at most 90 minutes', '"at most": 90 minutes', '  at most: 90 minutes', '- until: 06:00', 'Until 06:00', 'leaves 50 percent']) { assert.match(read(`x-a: b\nevery: day 01:00\nx-b: c\n${line}`)[1], /Nothing reads the line/, line); assert.equal(read(`x-b: c\n${line}`)[1], '', line); }
  assert.equal(read('every: day 01:00\n# at most: 90 minutes\nx-b: it goes on\n  until all is read')[1], '');
  // Whoever only reads has to have a way to the end. One that edits can always say that nothing has to change.
  const way = (time, steps) => says('x-a: b', { 'factory/workflows/other.md': upkeep(time).split('## 1.')[0] + steps });
  const reads = '## Look\n- By: editor\n## Publish\n- By: lead\n';
  assert.match(way('every: day 08:00', reads), /no way to its end without a person/);
  assert.equal(way('x-a: b', reads), '');
  assert.match(way('every: day 08:00', '## Agree\n- By: lead\n## Write\n- By: writer\n'), /no way to its end without a person/);
  assert.equal(way('every: day 08:00', '## Write\n- By: writer\n## Publish\n- By: lead\n'), '');
  assert.match(says('x-a: b', Object.fromEntries(Object.entries(pages('every: day 08:00')).filter(([f]) => f.startsWith('factory/')).map(([f, t]) => [f.replace('factory/', 'factory/departments/seo/').replace(/(writer|editor|lead)\.md/, 'seo-$1.md'), typeof t === 'string' ? t.replace(/By: /g, 'By: seo-') : t]))), /Only a workflow of the main factory/);
});

const Real = Date;
/** A home, a project and a clock of this test alone. What agents do is written down by hand. */
async function set(time, does, more) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'of-home-'));
  const made = commit(project(pages(time, more)));
  const dir = spawnSync('git', ['-C', made, 'rev-parse', '--show-toplevel'], { encoding: 'utf8' }).stdout.trim();
  let shift = 0;
  const clock = (to) => { shift = new Real(to).getTime() - Real.now(); };
  const later = (hours) => { shift += hours * HOUR; };
  globalThis.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + shift); } static now() { return Real.now() + shift; } };
  process.env.OPENFACTORY_HOME = home;
  const place = (name, as = 'editor') => taker({ name, project: dir, role: as });
  const yes = () => agreeTime(dir, 'tidy', schedules(dir)[0].time.says);
  const begin = async (by = place('editor-1')) => { const t = by.due(3); return t ? (await by.take(3, undefined, t.due))?.run.id ?? null : null; };
  const step = (id, is) => { const run = load(id); const n = run.last + 1; const at = whereTo(run).at; const about = { n, worker: 'w', role: at.by[0], place: 'x-1', step: at.id, ok: true, why: '', began: new Date().toISOString(), seconds: 60, handover: 'Looked at it all.\nNext: x', changed: false, ...is }; fs.writeFileSync(path.join(run.at, `${n}.start`), JSON.stringify(about)); fs.writeFileSync(path.join(run.at, `${n}.json`), JSON.stringify(about)); };
  const order = () => fs.readdirSync(path.join(home, 'order')).sort((a, b) => parseInt(a, 10) - parseInt(b, 10)).map((f) => JSON.parse(fs.readFileSync(path.join(home, 'order', f), 'utf8')));
  const page = (text) => { fs.writeFileSync(path.join(dir, 'factory/workflows/tidy.md'), text); commit(dir); };
  try { clock('2026-12-28T12:00'); return await does({ home, dir, clock, later, place, yes, begin, step, order, page, now: () => schedules(dir)[0], text: () => toSchedule(schedules(dir), {}) }); } finally { globalThis.Date = Real; delete process.env.OPENFACTORY_HOME; }
}

test('nothing starts before the yes, and a page that changed waits for a new one', () => set('every: day 01:00', async (s) => {
  s.clock('2026-12-30T02:00');
  assert.equal(await s.begin(), null);
  assert.match(s.text(), /It is off: you did not say yes\. To agree[^]*openfactory schedule on tidy/);
  s.yes();
  assert.equal(await s.begin(), null); // the time of this night came before the yes
  s.later(24);
  s.page(upkeep('every: day 02:30'));
  assert.equal(await s.begin(), null);
  for (const text of [s.text(), toNeeds([], 100, waitingSchedules().map(toWaiting))]) assert.match(text, /You agreed to: every: day 01:00\nNow it says: every: day 02:30\nTo agree to that: openfactory schedule on tidy/);
  // Other words on the page change nothing about the yes.
  s.page(`${upkeep('every: day 01:00')}\nMore about it.\n`);
  assert.deepEqual(waitingSchedules(), []);
  assert.ok(await s.begin());
  agreeTime(s.dir, 'tidy', null);
  s.later(48);
  assert.equal(await s.begin(), null);
  assert.throws(() => agreeTime(s.dir, 'tidy', null), /nothing to take back/);
}));

test('a time that comes while the places are asked is not passed over', () => set('every: day 01:00', async (s) => {
  s.yes(); s.clock('2026-12-29T00:59:50');
  const read = schedules(s.dir);
  s.clock('2026-12-29T01:00:10'); // asking for the room of a plan can take this long
  assert.match(toSchedule(read, {}), /Next: Tue,? 29 Dec,? 01:00/);
}));

test('a yes inside the project counts for nothing', () => set('every: day 01:00', async (s) => {
  s.yes();
  const home = path.join(s.dir, '.openfactory');
  fs.cpSync(s.home, home, { recursive: true });
  process.env.OPENFACTORY_HOME = home;
  s.clock('2026-12-30T02:00');
  assert.equal(s.now().yes, 'off');
  assert.throws(s.yes, /is inside the project, and no project may hold your yes/);
}));

test('of two places at the same moment one begins it, and the next run is left out while a task of this workflow is open', () => set('every: day 01:00', async (s) => {
  s.yes(); s.clock('2026-12-29T01:00:30');
  const [a, b] = [s.place('editor-1'), s.place('editor-2')];
  const [x, y] = [a.due(3), b.due(3)];
  assert.ok(x && y);
  const got = await Promise.all([a.take(3, undefined, x.due), b.take(3, undefined, y.due)]);
  assert.equal(got.filter(Boolean).length, 1);
  const { id } = got.find(Boolean).run;
  assert.equal(fs.readdirSync(path.join(s.home, 'runs')).length, 1); // the other one left nothing
  assert.equal(s.place('writer-1', 'writer').due(3), undefined);
  s.step(id, { next: 'write', reads: true });
  s.step(id, { next: 'publish', changed: true });
  assert.equal(tasks()[0].state, 'needs you'); // the schedule gives no yes to the step of a person
  s.later(24);
  assert.equal(await s.begin(), null);
  for (const p of [a, b]) p.leaveOut();
  assert.deepEqual(s.order().filter((e) => e.does === 'left').map((e) => [e.id, e.schedule, e.day]), [[null, 'tidy', '2026-12-30']]);
  assert.match(s.text(), /left out: \w{4} of the same workflow was not over/);
  byPerson(load(id), { next: 'end' });
  assert.equal(await s.begin(), null); // that day had its turn
  s.later(24);
  assert.ok(await s.begin());
  assert.equal(s.order().filter((e) => e.does === 'left').length, 1);
}));

test('a task of a person goes first, and one of the same workflow keeps the run out', () => set('every: day 01:00', async (s) => {
  const { addTask, flowFor } = await import('../src/list.mjs');
  s.yes(); s.clock('2026-12-29T01:00:30');
  const a = s.place('editor-1');
  const mine = addTask(s.dir, 'look at this', flowFor(s.dir, 'other'));
  assert.equal(a.due(3), undefined);
  assert.equal(a.next(3).id, mine);
  move(mine, 'back');
  const due = a.due(3);
  assert.equal(due.id, 'tidy 2026-12-29');
  // It is asked once more when it begins.
  move(mine, 'first');
  assert.equal(await a.take(3, undefined, due.due), null);
  move(mine, 'back');
  const same = addTask(s.dir, 'tidy this', flowFor(s.dir, 'tidy'));
  await a.take(3);
  s.step(same, { ask: 'Which one?' });
  assert.equal(a.due(3), undefined);
  a.leaveOut();
  assert.equal(s.order().at(-1).does, 'left');
  assert.equal(fs.readdirSync(path.join(s.home, 'runs')).length, 2);
}, { 'factory/workflows/other.md': upkeep('x-a: b') }));

test('each way a run can end, and the count of three', () => set('every: day 01:00', async (s) => {
  s.yes(); s.clock('2026-12-29T01:00:30');
  const run = async (...steps) => { const id = await s.begin(); assert.ok(id, s.text()); for (const x of steps) if (typeof x === 'function') x(id); else s.step(id, x); s.place('editor-1').next(3); s.later(24); return s.now().runs.at(-1); };
  const close = (id) => byPerson(load(id), { next: 'end' });
  const good = [
    [[{ next: 'end', handover: 'Looked at it all.\n\n- Ran: nothing\n\nNot reviewed\n\nNext: end' }], /^nothing needed doing: Looked at it all$/],
    [[{ next: 'write' }, { next: 'end', nothing: 'it is tidy' }], /^nothing needed doing: it is tidy$/],
    [[{ next: 'write' }, { next: 'publish', changed: true }, close], /^done$/],
  ];
  const bad = [
    [[{ ok: false, why: 'said nothing at the end' }, close], /you closed it before it was through/],
    [[{ ask: 'Which?' }, close], /closed it before/],
    [[{ ok: false, why: 'said nothing at the end' }, { role: 'lead', leads: true, leaves: 'a key is missing', handover: 'Leave: a key is missing' }, close], /you closed it before it was through/],
    [[{ ok: false, why: 'said nothing at the end' }, { role: 'lead', leads: true, ok: false, changed: true, why: 'broke off' }, { next: 'end', handover: 'Next: end' }], /and not why/],
    [[{ next: 'end', handover: 'Next: end' }], /and not why/],
    [[{ ok: false, over: true, why: 'ran out of time' }], /^out of time$/],
  ];
  for (const [i, [steps, what]] of bad.entries()) { // never three of these in a row
    const r = await run(...steps);
    assert.ok(r.none); assert.match(r.why, what);
    const [its, says] = good[i % good.length];
    const g = await run(...its);
    assert.ok(!g.none && !g.open, g.why); assert.match(g.why, says);
  }
  assert.equal(s.now().none, undefined);
  await run(...bad.at(-1)[0]);
  // One that is stuck is none at once, and keeps the next ones out.
  const stuck = await run({ ok: false, why: 'did not say which step comes next' });
  assert.ok(stuck.none); assert.match(stuck.why, /got stuck: .*did not say which step/);
  assert.equal(await s.begin(), null);
  s.place('editor-1').leaveOut();
  assert.equal(s.now().none, undefined); // what is left out does not count
  close(stuck.id);
  s.later(24);
  // One that waits for its person counts after a week.
  const waits = await run({ next: 'write' }, { next: 'publish', changed: true });
  assert.ok(waits.open);
  s.later(24 * 5);
  assert.equal(s.now().none, undefined);
  s.later(24 * 2);
  assert.equal(s.now().none.length, 3);
  const said = toNeeds([], 100, waitingSchedules().map(toWaiting));
  assert.match(said, /The schedule of "Tidy" waits for you\.[^]*paused itself, because the last 3 runs brought nothing:\n.*out of time\n.*you closed it[^\n]*\n.*waits for you for more than a week[^]*openfactory schedule on tidy\n[^]*openfactory schedule off tidy/);
  assert.match(s.text(), /It paused itself/);
  assert.equal(await s.begin(), null);
  // It came to a result after all, so there are no three in a row any more.
  close(waits.id);
  assert.equal(s.now().none, undefined);
  for (let i = 0; i < 3; i += 1) await run(...bad.at(-1)[0]);
  assert.equal(s.now().none.length, 3);
  assert.equal(await s.begin(), null);
  // While it is paused its time stays due, and the places look every moment: they read no more than the newest runs, however many there are.
  const by = s.place('editor-1');
  by.due(3); by.leaveOut();
  const [real, opened] = [fs.readFileSync, new Set()];
  fs.readFileSync = (f, ...a) => { const m = /[\\/]runs[\\/]([^\\/]+)/.exec(String(f)); if (m) opened.add(m[1]); return real(f, ...a); };
  try { by.due(3); by.leaveOut(); } finally { fs.readFileSync = real; }
  assert.deepEqual([...opened].sort(), s.now().none.map((r) => r.id).sort());
  s.yes(); // on again
  assert.deepEqual([s.now().none, waitingSchedules()], [undefined, []]);
  s.later(24);
  assert.ok(await s.begin());
}));

test('"at most" counts all steps together, stops the one at work, and asks nothing', () => set('every: day 01:00\nat most: 2 minutes', async (s) => {
  s.yes(); s.clock('2026-12-29T01:00:30');
  const id = await s.begin();
  s.step(id, { next: 'write', seconds: 118 });
  const pid = path.join(s.home, 'pid');
  const worker = { name: 'w', command: process.execPath, minutes: 60, env: {}, run: { builder: ['-e', `require('fs').writeFileSync('half.txt','half');require('fs').writeFileSync(${JSON.stringify(pid)},String(process.pid));${STAY}`, '{task}'], reviewer: ['{task}'] } };
  const r = load(id);
  const done = await doStep(r, whereTo(r).at, worker, { place: 'writer-1' });
  assert.deepEqual([done.ok, done.over, done.why, done.told], [false, true, 'ran out of time: the whole run may take 2 minutes at most', undefined]);
  assert.ok(done.seconds >= 1 && done.seconds < 30, String(done.seconds));
  assert.throws(() => process.kill(Number(fs.readFileSync(pid, 'utf8')), 0));
  assert.equal(fs.readFileSync(path.join(r.work, 'half.txt'), 'utf8'), 'half');
  const by = s.place('writer-1', 'writer');
  assert.equal(by.next(3), undefined); by.next(3);
  assert.deepEqual([tasks()[0].state, waitingSchedules()], ['out of time', []]);
  assert.equal(taskLine(taskOf(load(id))).now, 'over');
  assert.ok(spent(load(id)) >= 119);
  // Whoever goes on with it does so without that limit.
  byPerson(load(id), { next: 'write' });
  assert.equal(tasks()[0].state, 'next');
  const again = await doStep(load(id), whereTo(load(id)).at, { ...worker, run: { ...worker.run, builder: ['-e', "setTimeout(()=>console.log('Wrote it\\nNext: publish'),1500)", '{task}'] } }, { place: 'writer-1' });
  assert.deepEqual([again.ok, again.next], [true, 'publish']);
}));

/** Places at work by a clock that stands in a file. */
function timed(t, time, more = {}) {
  const r = rig(t, { files: pages(time), ...more });
  const file = path.join(r.home, 'clock');
  const put = (at) => { fs.writeFileSync(`${file}.new`, String(new Date(at).getTime() - Date.now())); fs.renameSync(`${file}.new`, file); };
  put('2026-12-28T12:00');
  fs.writeFileSync(path.join(r.home, 'calm.mjs'), `${CALM};{const D=Date;const by=()=>{try{return Number(fs.readFileSync(${JSON.stringify(file)},'utf8'))}catch{return 0}};globalThis.Date=class extends D{constructor(...a){if(a.length)super(...a);else super(D.now()+by())}static now(){return D.now()+by()}}}`);
  const room = (left, at) => { fs.mkdirSync(path.join(r.home, 'heard'), { recursive: true }); const n = fs.readdirSync(path.join(r.home, 'heard')).length + 1; fs.writeFileSync(path.join(r.home, `heard/w.${n}.json`), JSON.stringify({ at: new Date(at).getTime(), state: 'in', limits: [{ title: 'Now, 5 hours', used: 100 - left, main: true, resets: null }] })); };
  return { ...r, put, room };
}
const NONE = "mark('looked');console.log('All is tidy\\nNext: end')";

test('several places begin a run once at its time, it ends without a person, and the command says all of it', unix, async (t) => {
  const r = timed(t, 'every: day 01:00\nat most: 5 minutes', { editor: NONE });
  assert.match(r.good('schedule'), /^Tidy \(tidy\), from factory\/workflows\/tidy\.md\nevery: day 01:00 · at most: 5 minutes\nIt is off/);
  for (const [args, what] of [[['on'], /schedule takes on <workflow>/], [['on', 'page'], /No workflow page with a time.*There are: tidy/], [['off', 'tidy'], /not on, so there is nothing/], [['maybe', 'x'], /schedule takes on/]]) { const x = r.call('schedule', ...args); assert.equal(x.status, 2); assert.match(x.stderr, what); }
  assert.match(r.good('schedule', 'on', 'tidy'), /^You agreed to this[^]*It is on\. Next: Tue,? 29 Dec,? 01:00\nNo place for editor runs, so nothing will start: openfactory start editor\nNo run yet\./);
  assert.match(r.good('schedule', 'on', 'tidy'), /It is on already/);
  r.good('start', 'editor', '--count', '3');
  await wait(2500);
  assert.equal(r.tasks().length, 0);
  r.put('2026-12-29T01:00:10');
  await until(() => r.tasks()[0]?.state === 'done');
  await wait(2500);
  assert.deepEqual([r.tasks().length, r.marks('looked').length], [1, 1]);
  assert.match(r.good('schedule'), /Next: Wed,? 30 Dec,? 01:00\neditor-1, with w: nobody knows how much of its plan is left, so it begins anyway\n[^]*The last ones:\n {2}Tue,? 29 Dec,? 01:00 {2}\w{4}: nothing needed doing: All is tidy/);
  assert.equal(r.good('needs'), 'Nothing waits for you.\n');
  assert.match(r.good('schedule', 'off', 'tidy'), /^Off: tidy/);
});

test('a run waits while the plan has too little left, the work of a person goes on, and with room it begins', unix, async (t) => {
  const r = timed(t, 'every: day 01:00', { editor: NONE });
  r.good('schedule', 'on', 'tidy');
  r.room(20, '2026-12-29T01:00:10'); r.put('2026-12-29T01:00:10');
  r.good('start', 'editor');
  const left = () => (fs.existsSync(path.join(r.home, 'order')) ? fs.readdirSync(path.join(r.home, 'order')) : []).map((f) => JSON.parse(fs.readFileSync(path.join(r.home, 'order', f), 'utf8'))).filter((e) => e.does === 'left');
  await until(() => left().length === 1);
  assert.equal(left()[0].why, 'w had 20% of its plan left, and it takes 30%');
  assert.match(r.good('schedule'), /Its time came Tue[^]*editor-1, with w: 20% left\. It takes 30% to begin[^]*not begun: w had 20%/);
  const id = r.good('task', 'my own', '--workflow', 'tidy').trim().split(': ')[1];
  await until(() => r.task(id).state === 'done');
  assert.equal(r.tasks().length, 1);
  r.put('2026-12-30T01:00:10'); r.room(80, '2026-12-30T01:00:10');
  await until(() => r.tasks().length === 2 && r.tasks().every((x) => x.state === 'done'), 90_000);
});
