// Big pieces of work: each rule fires on the case it is for, and stays quiet on a goal that follows them all.
import './tmp.mjs';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { goalProblem, goals, judge } from '../src/goals.mjs';
import { NOTHING } from '../src/factories.mjs';
import { verdict } from '../src/pace.mjs';
import { page, TABS } from '../src/screen.mjs';

const CLI = fileURLToPath(new URL('../src/cli.mjs', import.meta.url));
const now = Date.parse('2026-12-10T12:00:00Z');
const good = {
  title: 'Voice', owner: 'lead', branch: 'feat/voice', plan: 'docs/voice.md', started: '2026-12-01', live: { what: '2.3 s', on: '2026-12-01' },
  tries: [{ on: '2026-12-01T15:00:00Z', guard: 'a test account', whole: true }, { on: '2026-12-10T08:00:00Z', guard: 'a test account' }],
  changes: [{ what: 'another ear', yes: '2026-12-03, the founder' }], holds: [{ what: 'reads only', why: 'acting is unproven', until: '2026-12-12' }],
  dates: [{ said: '2026-12-02', from: '2026-12-11', to: '2026-12-13' }],
};
const off = (change, at = now) => { const { look, ask } = judge({ ...good, ...change }, at); return [...look, ...ask.map((x) => `ask: ${x}`)]; };

test('a goal that follows every rule is quiet, and so is one that is done', () => {
  assert.deepEqual(off({}), []);
  assert.deepEqual(off({ tries: [], live: null, done: true }), []);
});

test('each rule fires on its own case, and says it once', () => {
  assert.deepEqual(off({ live: undefined }), ['what is live today was never measured']);
  assert.deepEqual(off({ tries: [good.tries[0]] }), ['no real try for 8 days or more']);
  assert.deepEqual(off({ tries: [], dates: [] }), ['nobody has tried the whole thing yet']);
  assert.deepEqual(off({ tries: [], dates: [], live: undefined }, Date.parse('2026-12-01T20:00:00Z')), [], 'the first day is for the first try');
  assert.deepEqual(off({ tries: [good.tries[0], { on: '2026-12-10T08:00:00Z' }] }), ['the try of 2026-12-10 does not say what kept it safe']);
  assert.deepEqual(off({ changes: [{ what: 'behind the windows' }] }), ['ask: a change to the agreed plan needs your yes: behind the windows']);
  assert.deepEqual(off({ holds: [{ what: 'reads only', why: 'unproven' }] }), ['"reads only" is on hold without a reason and an end date']);
  assert.deepEqual(off({ holds: [{ what: 'reads only', why: 'unproven', until: '2026-12-08' }] }), ['"reads only" is still on hold, past its end on 2026-12-08']);
  assert.deepEqual(off({ holds: [{ what: 'reads only', why: 'unproven', until: '2026-12-10' }] }), [], 'the last day still counts');
  assert.deepEqual(off({ holds: [{ what: 'reads only', ended: '2026-12-05' }] }), []);
  assert.deepEqual(off({ dates: [{ ...good.dates[0], said: '2026-11-30' }] }), ['a date was given before the first try of the whole thing']);
  assert.deepEqual(off({ dates: [{ said: '2026-12-02', from: '2026-12-11', to: '2026-12-11' }] }), ['its date is one day, not a range']);
});

test('a day without a time is the whole day, and a time is that moment', () => {
  assert.deepEqual(off({ dates: [{ ...good.dates[0], said: '2026-12-01' }] }), [], 'a date said on the day of the first try');
  assert.deepEqual(off({ tries: [good.tries[0], { on: '2026-12-09', guard: 'x' }] }, Date.parse('2026-12-10T00:05:00Z')), [], 'a try yesterday evening');
  assert.deepEqual(off({ holds: [{ what: 'reads only', why: 'unproven', until: '2026-12-09' }] }, Date.parse('2026-12-10T01:00:00Z')), [], 'still the ninth in California');
  assert.deepEqual(off({ holds: [{ what: 'reads only', why: 'unproven', until: '2026-12-10T11:00:00Z' }] }), ['"reads only" is still on hold, past its end on 2026-12-10']);
  assert.deepEqual(off({ tries: [good.tries[0]] }, Date.parse('2026-12-12T16:00:00Z')).slice(0, 1), ['no real try for 11 days or more']);
  assert.deepEqual(off({ tries: [good.tries[0]] }, Date.parse('2026-12-02T16:00:00Z')), ['no real try for 1 day or more']);
});

test('the second slip goes to the person, and their answer settles it until the date moves again', () => {
  const d = (said, to) => ({ said, from: '2026-12-10', to });
  const twice = [d('2026-12-02', '2026-12-11'), d('2026-12-04', '2026-12-12'), d('2026-12-06', '2026-12-14')];
  assert.deepEqual(off({ dates: twice.slice(0, 2) }), []);
  assert.deepEqual(off({ dates: twice }), ['ask: its date moved 2 times: decide what to leave out']);
  assert.deepEqual(off({ dates: twice, cut: { on: '2026-12-06', what: 'other languages' } }), []);
  assert.deepEqual(off({ dates: [...twice.slice(0, 2), d('2026-12-06T10:00:00Z', '2026-12-14')], cut: { on: '2026-12-06', what: 'x' } }), [], 'an answer on the same day');
  assert.deepEqual(off({ dates: [...twice, d('2026-12-09', '2026-12-16')], cut: { on: '2026-12-06', what: 'x' } }), ['ask: its date moved 3 times: decide what to leave out']);
  assert.deepEqual(off({ dates: [d('2026-12-02', '2026-12-14'), d('2026-12-04', '2026-12-12'), d('2026-12-06', '2026-12-11')] }), [], 'earlier is no slip');
});

test('a file that is no goal says why, and never passes as quiet', () => {
  assert.equal(goalProblem(good), null);
  assert.match(goalProblem({ ...good, owner: ' ' }), /lacks owner/);
  assert.match(goalProblem({ ...good, started: 'soon' }), /"started"/);
  assert.match(goalProblem({ ...good, tries: 'none' }), /"tries" as a list/);
  assert.match(goalProblem({ ...good, tries: [{ guard: 'x' }] }), /date as "on"/);
  assert.match(goalProblem([]), /not an object/);
  for (const [wrong, why] of [[{ done: 'false' }, /"done"/], [{ holds: [{ what: 'x', ended: 'not yet' }] }, /"ended"/], [{ tries: [{ on: '2027-05-01' }] }, /"tries".*still to come/],
    [{ started: '2026-02-30' }, /"started"/], [{ started: '2027-12-01' }, /still to come/], [{ holds: [{ what: 'x', ended: '2027-01-01' }] }, /"holds"/], [{ changes: [{ what: 'x', yes: '2062-01-01, me' }] }, /"changes"/],
    [{ live: 'not measured yet' }, /"live"/], [{ live: {} }, /"live"/], [{ cut: { on: '2062-12-01', what: 'x' } }, /"cut"/],
    [{ dates: [{ said: '2026-12-02', from: '2026-12-11', to: 'soon' }] }, /date as "to"/], [{ cut: { what: 'x' } }, /"cut"/]]) assert.match(goalProblem({ ...good, ...wrong }, now), why);
  assert.deepEqual(off({ changes: [{ what: 'another ear', yes: 'no, not asked yet' }] }), ['ask: a change to the agreed plan needs your yes: another ear']);
});

test('the Work page shows each open goal, what is off, and the parts its owner lets land alone', () => {
  const goal = { title: 'Voice', owner: 'lead', tries: 2, done: false, look: ['no real try for 2 days or more'], ask: [], alone: ['feat/fix may land by itself: members need it'] };
  const shown = (goals) => page({ factories: [{ name: 'x', folder: 'x' }], at: 1, tab: TABS.indexOf('Work'), status: { x: { ...NOTHING, goals } }, now }, 100).join('\n');
  assert.match(shown([goal]), /Voice[\s\S]*no real try for 2 days or more[\s\S]*feat\/fix may land by itself: members need it/);
  assert.doesNotMatch(shown([{ ...goal, done: true }]), /Big pieces of work/);
});

// A project with a goals folder, on main, and the goal as it stands on its own branch at origin.
function repo(run) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'goals-'));
  const at = (when) => ({ encoding: 'utf8', env: { ...process.env, ...(when ? { GIT_COMMITTER_DATE: when } : {}) } });
  const run1 = (when, ...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-C', dir, ...a], at(when));
  const git = (...a) => run1(undefined, ...a);
  const put = (file, v) => { fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true }); fs.writeFileSync(path.join(dir, file), typeof v === 'string' ? v : JSON.stringify(v)); };
  const save = (m, when) => { git('add', '.'); run1(when, 'commit', '-qm', m); };
  try {
    git('init', '-q', '-b', 'main');
    put('.openfactory.json', { goals: 'goals' });
    run({ dir, git, put, save });
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
const asked = [{ what: 'behind the windows' }];

test('the branch of a goal says how it stands, until this checkout holds it or the goal is done', () => repo(({ dir, git, put, save }) => {
  put('goals/voice.json', good); save('one');
  git('checkout', '-q', '-b', 'feat/voice');
  put('goals/voice.json', { ...good, changes: asked }); save('two', '2098-01-01T00:00:00Z');
  git('update-ref', 'refs/remotes/origin/feat/voice', 'HEAD');
  put('goals/voice.json', good);
  assert.equal(goals(dir, now)[0].ask.length, 0, 'what is written here and not pushed yet counts');
  git('checkout', '-q', '-f', 'main');
  assert.equal(goals(dir, now)[0].ask.length, 1);
  // A squash merge leaves the branch behind at origin; what main says after it is newer.
  put('goals/voice.json', { ...good, changes: [{ what: asked[0].what, yes: '2026-12-10, by me' }] });
  save('squash', '2099-01-01T00:00:00Z');
  assert.deepEqual(goals(dir, now)[0].ask, []);
  put('goals/voice.json', { ...good, done: true });
  assert.deepEqual([goals(dir, now)[0].done, goals(dir, now)[0].ask], [true, []]);
}));

test('a project inside a larger repository reads its own goals', () => repo(({ dir, git, put, save }) => {
  put('goals/voice.json', { ...good, title: 'Parent' }); put('pkg/goals/voice.json', good); put('pkg/.openfactory.json', { goals: 'goals' }); save('one');
  git('checkout', '-q', '-b', 'x'); put('pkg/goals/voice.json', { ...good, title: 'Newer' }); save('two', '2098-01-01T00:00:00Z');
  git('update-ref', 'refs/remotes/origin/feat/voice', 'HEAD'); git('checkout', '-q', 'main');
  assert.deepEqual(goals(path.join(dir, 'pkg'), now).map((g) => g.title), ['Newer']);
}));

test('only a folder the project names is read, and one that cannot be read never counts as fine', () => repo(({ dir, put }) => {
  const say = () => goals(dir, now).flatMap((g) => g.look).join();
  put('.openfactory.json', {}); put('goals/match.json', { home: 2, away: 1 });
  assert.deepEqual(goals(dir, now), [], 'the data of a football app');
  put('.openfactory.json', '{');
  assert.match(say(), /nobody knows whether there are goals/);
  for (const bad of [7, '', '../x', '/etc']) { put('.openfactory.json', { goals: bad }); assert.match(say(), /needs "goals" as a folder/, String(bad)); }
  put('.openfactory.json', { goals: 'gone' });
  assert.match(say(), /can't be read/);
  if (process.platform === 'win32') return;
  const away = fs.mkdtempSync(path.join(os.tmpdir(), 'goals-away-'));
  fs.writeFileSync(path.join(away, 'secret-client.json'), '{}');
  fs.symlinkSync(away, path.join(dir, 'linked'));
  put('.openfactory.json', { goals: 'linked' });
  assert.match(say(), /no folder inside this project/);
  assert.doesNotMatch(say(), /secret-client/);
}));

test('the command and the verdict say what is off', () => repo(({ dir, put }) => {
  put('goals/voice.json', { ...good, changes: asked });
  assert.equal(verdict({ ...NOTHING, goals: [{ title: 'Voice', look: ['no real try for 2 days or more'], ask: [] }] }).why[0], 'Voice: no real try for 2 days or more');
  const run = () => spawnSync(process.execPath, [CLI, 'goals', dir], { encoding: 'utf8' });
  const said = run();
  assert.equal(said.status, 1);
  assert.match(said.stdout, /for you: a change to the agreed plan needs your yes/);
  put('goals/voice.json', '{');
  assert.match(goals(dir, now)[0].look[0], /goals\/voice\.json is not an object/);
  put('.openfactory.json', {});
  assert.equal(run().status, 0);
  assert.match(run().stdout, /No goals yet/);
}));
