import './tmp.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { AGENTS } from '../src/agents.mjs';
import { plain, size } from '../src/draw.mjs';
import { NOTHING, withTasks } from '../src/factories.mjs';
import { whereTo } from '../src/flow.mjs';
import { commandOf, fill, formOf, newRole, newTask } from '../src/form.mjs';
import { changesOf, linesOf } from '../src/change.mjs';
import { liveOf, press } from '../src/open.mjs';
import { assign, whoDoes } from '../src/roles.mjs';
import { load, reported, said, standing } from '../src/run.mjs';
import { choices, frame, readToEnd } from '../src/screen.mjs';
import { taskLine, taskOf } from '../src/tasks.mjs';
import { CLI, project } from './helpers.mjs';
import { waitFor } from './wait.mjs';

const now = Date.parse('2026-12-26T12:00:00Z');
const began = '2026-12-26T11:50:00Z';
const roles = { lead: { file: 'f/roles/lead.md' }, builder: { file: 'f/roles/builder.md', edits: true }, reviewer: { file: 'f/roles/reviewer.md', reviews: true } };
const step = (id, title, by, next) => ({ id, title, by: [by], next: next.map((to) => ({ to })), asks: [] });
const flow = { id: 'feature', file: 'f/workflows/feature.md', roles, steps: [step('build', '1. Build', 'builder', ['review']), step('review', '2. Review', 'reviewer', ['build', 'merge']), step('merge', '3. Merge', 'lead', ['end'])] };
const did = (n, id, role, worker, more) => ({ n, step: id, role, worker, reads: role === 'reviewer', ok: true, seconds: 120, began, handover: '', ...more });
const run = (...steps) => ({ id: 't1', task: 'Export notes', project: '/one', base: 'a'.repeat(40), branch: 'openfactory-t1', work: '/runs/t1/work', flow, steps });
const built = did(1, 'build', 'builder', 'claude', { next: 'review', agent: 'claude-code', session: 's1', changed: true, handover: 'Built it.\nNext: review' });
const passed = did(2, 'review', 'reviewer', 'codex', { next: 'merge', agent: 'codex', session: 's2', handover: 'A blank name is still taken.\nNext: merge' });
const helpers = [{ name: 'Claude Code' }, { name: 'Codex' }];
const at = (r, more = {}) => { const s = withTasks({ ...NOTHING, at: now, apart: { working: [], needs: [], live: true } }, [r], '/one'); const state = { factories: [{ name: 'one', folder: '/one' }], status: { '/one': s }, at: 1, tab: 2, from: 0, now, helpers, ...more }; return { ...state, open: choices(state)[0] }; };
const shows = (state, dims = { width: 132, height: 90 }) => { const all = frame(state, dims); for (const l of all) assert.ok(size(l) <= dims.width, plain(l)); assert.equal(all.length, dims.height); return all.map(plain).join('\n'); };

test('the page of a finished review shows the way, who did it, what changed and what is still open', () => {
  const state = at(run(built, passed), { changed: { id: 'task:t1', files: [{ file: 'export.js', plus: 86, minus: 4 }, { file: 'new.js', plus: null, minus: 0 }], plus: 86, minus: 4 } });
  const page = shows(state);
  for (const part of [/Your call/, /Build +Review +Merge/, /Claude +⬡ ChatGPT +for lead/, /What happened/, /Ready for "Merge"/, /2 files +│?.*\+86 -4/, /The review by codex said[^]*A blank name is still taken/, /Enter.*Have Claude Code do it/, /OpenFactory itself never merges, and ran no check of its own/]) assert.match(page, part);
  assert.doesNotMatch(page, /tests? pass/i);
  shows(state, { width: 80, height: 24 }); shows(state, { width: 60, height: 14 });
  assert.match(shows(at(run(built, passed, did(3, 'build', 'builder', 'claude', { next: 'merge', changed: true })))), /Files changed after this review/);
  assert.match(shows(at(run({ ...built, next: 'merge' }))), /Nobody has reviewed this/);
});

test('a task that is done without a change says why, and offers no change to look at', () => {
  const t = taskOf(run({ ...built, next: 'end', changed: false, nothing: 'the date was right', handover: 'Tried it.\nNo change: the date was right' }));
  const line = taskLine(t);
  assert.equal(t.state, 'end');
  assert.deepEqual(line.parts, [['Now', ['Done without a change: the date was right']]]);
  assert.ok(!line.acts.some((a) => a.diff));
  const sent = taskOf(run({ ...built, next: 'end', nothing: 'the date was right' }, did(2, 'build', 'person', 'you', { next: 'end' })));
  assert.equal(sent.nothing, null);
});

test('Enter has the own agent do it only after its words were read, b sends it back to who built it', () => {
  const state = at(run(built, passed));
  const early = press(state, 'return', { ready: false, long: 90, high: 20 });
  assert.deepEqual([early.start, early.from], [undefined, 20]); // one screen on, never to the end at once
  assert.deepEqual(press(state, 'return', { ready: true }).start, { helper: 0, task: state.open.task });
  assert.equal(readToEnd(state, Array(200).fill(''), { width: 132, height: 38 }), false);
  const back = press(state, 'b', { ready: true }).act;
  assert.deepEqual(commandOf(formOf(back.form, taskOf(run(built, passed)), ['claude'])).args, ['run', '--on', 't1', '--next', 'build']);
  // A step the person only says yes to asks for that, and starts nothing by itself.
  const gated = { ...run(built), flow: { ...flow, steps: flow.steps.map((s) => (s.id === 'review' ? { ...s, gate: true } : s)) } };
  assert.equal(press(at(gated), 'return', { ready: true }).act.form.first, 'review');
});

test('a running step shows what its agent does, and says that words cannot reach it', () => {
  const r = run(built, did(2, 'review', 'reviewer', 'codex', { ok: false, running: true, pid: 1 }));
  const live = { id: 'task:t1', items: [{ kind: 'did', what: 'Read export.js', state: 'done' }, { kind: 'diff', file: 'export.js', plus: ['two'], minus: ['one'], state: 'done' }, { kind: 'did', what: 'npm test', state: 'running' }] };
  const page = shows(at(r, { live }));
  for (const part of [/Right now: Review/, /Read export\.js/, /export\.js +\+1 -1/, /npm test/, /can't reach it while it works/]) assert.match(page, part);
  assert.deepEqual(taskLine(taskOf(r)).acts.map((a) => a.key), ['s']);
  assert.match(shows(at(r)), /says what it did only when it is done/);
});

test('an answer moves nothing: not where a task stands, not what was handed over', () => {
  const only = did(3, 'build', 'builder', 'claude', { asked: 'Why so?', only: true, changed: false, session: 's1', handover: 'Because.\nOnly an answer' });
  const lost = did(4, 'build', 'builder', 'claude', { asked: 'And?', ok: false, changed: false, why: 'ended with code 1' });
  const t = run(built, passed, only, lost);
  assert.deepEqual([standing(t.steps).length, whereTo(t).at.id, taskOf(t).state], [2, 'merge', 'waits']);
  assert.ok(said(t.steps).includes('Built it.') && !said(t.steps).includes('Because.'));
  assert.match(shows(at(t)), /Why so\?[^]*Because\./);
  // One that changed something, or was cut off, counts.
  assert.equal(taskOf(run(built, passed, { ...lost, changed: true })).state, 'failed');
  assert.equal(taskOf(run(built, passed, { ...lost, changed: undefined })).state, 'failed');
});

test('the form to talk names who can still be asked', () => {
  const t = taskOf(run(built, passed));
  const form = formOf(taskLine(t).acts.find((a) => a.key === 't').form, t, ['claude', 'codex']);
  assert.deepEqual(form.fields[1].options.map((o) => o.label), ['Review: codex', 'Build: claude']);
  assert.equal(commandOf(form).missing, 'say');
  let f = [...'Why?'].reduce((x, c) => fill(x, c, c), form);
  f = fill(fill(f, '', 'down'), '', 'right');
  assert.deepEqual(commandOf(f).args, ['run', '--on', 't1', '--say', 'Why?', '--to', '1']);
  assert.equal(formOf({ kind: 'talk', task: 't1' }, t, []).blocked, true);
  assert.ok(!taskLine(taskOf(run({ ...built, session: undefined }))).acts.some((a) => a.key === 't'));
});

test('which AI works for a role is chosen on the Setup page, and suggested when work is given', () => {
  const team = { roles: [{ id: 'lead', name: 'Lead', hands: [] }, { id: 'builder', name: 'Builder', edits: true, hands: [] }, { id: 'reviewer', name: 'Reviewer', reviews: true, hands: [] }], flows: ['Feature'], asks: 1, checks: 1, steps: 3 };
  const s = { ...NOTHING, at: now, tasks: [], setup: { home: true, team }, ai: { reviewer: 'codex' } };
  const state = { factories: [{ name: 'one', folder: '/one' }], status: { '/one': s }, at: 1, tab: 4, now, helpers };
  assert.match(shows(state), /Builder.*no fixed AI[^]*Reviewer.*codex/);
  const lines = choices(state).filter((l) => l.id.startsWith('role:'));
  assert.deepEqual(lines.map((l) => l.id), ['role:builder', 'role:reviewer']); // a lead is the person's own agent
  const form = newRole({ ...lines[1].acts[0].form, names: ['claude', 'codex'], now: 'codex' });
  assert.deepEqual([commandOf(form).args, commandOf(fill(form, '', 'left')).args, commandOf(fill(form, '', 'right')).args], [['reviewer', 'codex'], ['reviewer', 'claude'], ['reviewer', null]]);
  const give = newTask({ flows: [{ id: 'feature', name: 'Feature' }], names: ['claude', 'codex'], ai: { reviewer: 'codex', builder: 'gone' } });
  const filled = [...'x'].reduce((x, c) => fill(x, c, c), give);
  assert.deepEqual(commandOf(filled).args, ['run', 'x', '--workflow', 'feature', '--review-with', 'codex', '--with', 'claude']); // the one chosen for building is gone, and the run gets both names as they stand here
  assert.equal(give.fields[3].options[0].does, 'reviewer: codex');
  assert.equal(give.fields[2].options[give.fields[2].at].value, 'claude');
});

test('a step done three times is not ready: the page says why, and what the person decides', () => {
  const round = [1, 3, 5].flatMap((n) => [{ ...built, n }, { ...passed, n: n + 1, next: 'build' }]);
  const asks = { ...flow, steps: flow.steps.map((s) => (s.id === 'build' ? { ...s, asks: ['the size of the change'] } : s)) };
  const page = shows(at({ ...run(...round), flow: asks }));
  assert.match(page, /was done 3 times and is still not through[^]*You decide here: the size of the change[^]*Stopped at "Build"/);
  assert.doesNotMatch(page, /Ready for|say yes/);
});

test('only somebody with the role of a reviewer has reviewed, and a file changed later by anybody is said', () => {
  const twice = { ...flow, steps: flow.steps.map((s) => (s.id === 'review' ? { ...s, by: ['builder'], reads: true } : s)) };
  const page = shows(at({ ...run(built, { ...passed, role: 'builder', reads: true }), flow: twice }));
  assert.match(page, /Nobody has reviewed this/);
  assert.doesNotMatch(page, /The review by/);
  const files = { id: 'task:t1', files: [], plus: 0, minus: 0, lines: [] };
  assert.match(shows(at(run(built, passed), { changed: { ...files, later: true } })), /Files changed after this review/);
  assert.doesNotMatch(shows(at(run(built, passed), { changed: { ...files, later: false } })), /Files changed after/);
});

test('what could not be read is said, and never looks like no change', () => {
  const lost = { changed: { id: 'task:t1', files: [], lines: [], error: 'not a git repository' } };
  for (const more of [lost, { ...lost, diff: true }]) { const page = shows(at(run(built, passed), more)); assert.match(page, /could not be read: not a git repository/); assert.doesNotMatch(page, /No file changed/); }
});

test('a task that stopped says the reason of the step that stopped it, also after a question was answered', () => {
  const t = taskOf(run(built, did(2, 'review', 'reviewer', 'codex', { ok: false, why: 'ended with code 1', changed: true }), did(3, 'build', 'builder', 'claude', { asked: 'Why?', only: true, changed: false })));
  assert.equal(t.state, 'failed');
  assert.match(taskLine(t).parts[0][1][0], /^Stopped: ended with code 1$/);
  assert.match(withTasks({ ...NOTHING, apart: { working: [], needs: [], live: true } }, [run(...[built, did(2, 'review', 'reviewer', 'codex', { ok: false, why: 'ended with code 1', changed: true }), did(3, 'build', 'builder', 'claude', { asked: 'Why?', only: true, changed: false })])], '/one').needs[0].what, /ended with code 1$/);
});

test('a change is read by its own counts, so a line that looks like a heading stays', () => {
  const patch = ['diff --git a/q.sql b/q.sql', 'index 1..2 100644', '--- a/q.sql', '+++ b/q.sql', '@@ -1,2 +1,2 @@ x', '--- old comment', '-a', '+++ b', '+index', '\\ No newline at end of file', 'diff --git a/n b/n', 'new file mode 100644', '--- /dev/null', '+++ b/n', '@@ -0,0 +1 @@', '+one', ''].join('\n');
  assert.deepEqual(linesOf(patch).map((l) => `${l.kind}|${l.text}`), ['file|q.sql', '@|@@ -1,2 +1,2 @@ x', '-|--- old comment', '-|-a', '+|+++ b', '+|+index', 'note|\\ No newline at end of file', 'file|n', 'note|new file mode 100644', '@|@@ -0,0 +1 @@', '+|+one']);
});

test('the list, the lines and the mark come from one reading, new files too', () => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'of-work-'));
  const g = (...a) => spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'core.autocrlf=false', '-C', work, ...a], { encoding: 'utf8' }).stdout.trim();
  const put = (f, t) => fs.writeFileSync(path.join(work, f), t);
  g('init', '-q'); put('a b.txt', 'one\n'); put('old name.txt', 'x\ny\nz\n'); g('add', '.'); g('commit', '-qm', 'a');
  const r = { id: 't1', work, base: g('rev-parse', 'HEAD'), steps: [{}] };
  const none = changesOf(r);
  assert.deepEqual([none.files, none.lines, none.error], [[], [], undefined]);
  put('a b.txt', 'two\n'); g('mv', 'old name.txt', 'new name.txt'); put('fresh.txt', '-- a\n++ b\n'); fs.writeFileSync(path.join(work, 'pic'), Buffer.from([0, 1, 2]));
  const c = changesOf(r);
  assert.deepEqual(c.files.map((f) => f.file).sort(), ['a b.txt', 'fresh.txt', 'new name.txt', 'pic']);
  const text = c.lines.map((l) => l.text).join('\n');
  for (const part of [/^a b\.txt$/m, /^-one$/m, /^\+two$/m, /^\+-- a$/m, /^\+\+\+ b$/m, /not text/, /^rename to new name\.txt$/m]) assert.match(text, part);
  // Another content with the same counts is another state.
  put('a b.txt', 'six\n'); const d = changesOf(r); put('fresh.txt', '-- a\n++ c, longer\n');
  assert.equal(new Set([none.stamp, c.stamp, d.stamp, changesOf(r).stamp]).size, 4);
  put('long.txt', 'l\n'.repeat(900));
  const long = changesOf(r);
  assert.ok(long.lines.length === 400 && long.more > 400);
});

test('a report is read in whole lines, however long it or one of its lines is', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'of-long-'));
  const file = path.join(dir, '1.out');
  const line = (n, size) => JSON.stringify({ n, x: 'é'.repeat(size) });
  const whole = (...all) => { fs.writeFileSync(file, `${all.join('\n')}\n`); const read = reported(file).trimEnd().split('\n').map((l) => JSON.parse(l).n); return [read.length, read[0], read.at(-1)]; };
  assert.deepEqual(whole(...Array.from({ length: 81 }, (_, i) => line(i, 50_000))), [81, 0, 80]); // one of them crosses 8 MB
  const [some, first, last] = whole(...Array.from({ length: 200 }, (_, i) => line(i, 50_000)));
  assert.ok(some < 200 && first === 0 && last === 199);
  assert.equal(whole(line(0, 10), line(1, 6_000_000))[2], 1);
  // The live steps too: a newest line longer than what is read at first.
  const say = (t) => JSON.stringify({ type: 'assistant', message: { content: [{ type: 'text', text: t }] } });
  const live = { id: 't1', at: dir, work: dir, steps: [{ n: 1, running: true, speaks: 'claude-code' }] };
  fs.writeFileSync(file, `${say('early')}\n${say('x'.repeat(500_000))}\n`);
  assert.equal(liveOf(live).items.at(-1).text.length, 500_000);
  fs.writeFileSync(file, '{"type":"system"}\n');
  assert.deepEqual([liveOf(live).items, liveOf(live).some], [[], true]);
});

test('one rule says who does each role, and whoever reads is another one where there is one', () => {
  const team = [{ id: 'writer' }, { id: 'editor', reads: true }];
  const names = ['a', 'b', 'c'];
  for (const [how, want] of [[{}, ['a', 'b']], [{ who: 'b' }, ['b', 'b']], [{ who: 'b', reader: 'c' }, ['b', 'c']], [{ reader: 'a' }, ['b', 'a']], [{ chosen: { editor: 'a' } }, ['b', 'a']], [{ chosen: { writer: 'b' } }, ['b', 'a']], [{ who: 'c', chosen: { editor: 'a', writer: 'b' } }, ['c', 'a']], [{ names: ['a'] }, ['a', 'a']]]) assert.deepEqual(Object.values(assign(team, { names, ...how })), want, JSON.stringify(how));
  // The form says it for a role nobody chose for as well, by the same rule: the one named for building does all that is open.
  const f = newTask({ flows: [{ id: 'feature', name: 'F' }], names, team: [...team, { id: 'checker', reads: true }], ai: { editor: 'c' } });
  assert.equal(f.fields[3].options[0].does, 'editor: c · checker: a');
  // Of several reviewers one was chosen: the form names no other, and no name goes along that would decide it.
  const some = newTask({ flows: [{ id: 'feature', name: 'F' }], names, team: [...team, { id: 'checker', reads: true }], ai: { writer: 'a', editor: 'c' } });
  assert.equal(some.fields[3].options[0].does, 'editor: c · checker: whoever is free when it starts');
  assert.deepEqual(commandOf([...'x'].reduce((x, c) => fill(x, c, c), some)).args, ['run', 'x', '--workflow', 'feature']);
  // A first review goes to somebody else than who built it.
  const simple = taskOf({ ...run(built), flow: undefined });
  assert.deepEqual(commandOf(formOf(taskLine(simple).acts[0].form, simple, ['claude', 'codex'])).args.slice(3), ['--with', 'codex', '--as', 'reviewer']);
});

test('who only looked does not build because of it, and nobody ends up reviewing their own work', () => {
  const does = { builder: 'a', reviewer: 'b' };
  const did = [{ role: 'builder', reads: true, worker: 'b' }]; // Look, given to the one who reads
  assert.equal(whoDoes({ by: 'builder', reads: false, flowing: true, did, does }), 'a');
  assert.equal(whoDoes({ by: 'reviewer', reads: true, flowing: true, did, does }), 'b');
  assert.equal(whoDoes({ by: 'builder', reads: false, flowing: true, did, given: ['a', 'b'] }), 'a');
  assert.equal(whoDoes({ by: 'builder', reads: false, flowing: true, did: [...did, { role: 'builder', reads: false, worker: 'c' }], does }), 'c');
  assert.equal(whoDoes({ by: 'builder', reads: false, flowing: true, did, does, who: 'd' }), 'd');
});

test('a file that is changed, deleted or restored after the review is said, and a commit is no change', () => {
  const work = project({ 'a.txt': 'one\n', 'b.txt': 'two\n' });
  const git = (...a) => spawnSync('git', ['-C', work, ...a], { encoding: 'utf8' }).stdout.trim();
  git('config', 'user.name', 'x'); git('config', 'user.email', 'x@example.com'); git('add', '-A'); git('commit', '-qm', 'one');
  const base = git('rev-parse', 'HEAD');
  const at = fs.mkdtempSync(path.join(os.tmpdir(), 'of-run-'));
  fs.writeFileSync(path.join(work, 'a.txt'), 'changed\n'); fs.writeFileSync(path.join(work, 'new.txt'), 'new\n');
  spawnSync('git', ['-C', work, 'add', '-A'], { env: { ...process.env, GIT_INDEX_FILE: path.join(at, '2.after') } });
  const task = { id: 't1', at, work, base, steps: [{ n: 2, role: 'reviewer', reads: true, ok: true, began: new Date().toISOString(), seconds: 1 }] };
  const later = () => changesOf(task).later;
  assert.equal(later(), false);
  git('add', '-A'); git('commit', '-qm', 'two'); assert.equal(later(), false);
  fs.unlinkSync(path.join(work, 'new.txt')); assert.equal(later(), true);
  fs.writeFileSync(path.join(work, 'new.txt'), 'new\n'); assert.equal(later(), false);
  git('checkout', base, '--', 'a.txt'); assert.equal(later(), true);
  // One very long line is shortened, whatever is in it.
  fs.writeFileSync(path.join(work, 'a.txt'), `${'x'.repeat(300000)}\u{1f600}\n`);
  assert.ok(changesOf(task).lines.every((l) => l.text.length < 600));
});

test('an agent that reports what it does can go on in its session when it stopped', () => {
  for (const id of ['claude-code', 'codex']) {
    const { run: how } = AGENTS.find((a) => a.id === id);
    for (const mode of ['builder', 'reviewer']) {
      assert.ok(how.resume[mode].includes('{session}') && how.resume[mode].includes('{task}'));
      // It may do then what it may do at its first step, and no more.
      assert.deepEqual(how.resume[mode].filter((a) => !['resume', '--resume', '{session}'].includes(a)).sort(), [...how[mode]].sort());
    }
  }
});

// From here on, a small program stands in for Claude Code. It reports the way that does.
const WINDOWS = process.platform === 'win32';
const role = (more) => `---\nname: R\ndoes: works\n${more}---\n`;
const PAGE = '---\nname: Page\ndoes: a\nstarts: b\ndone: c\n---\n## Write\n- By: writer\n## Read\n- By: editor\n- Next: write, when it is wrong\n- Next: publish, when it is fine\n## Publish\n- By: lead\n';
const FILES = { 'factory/factory.json': '{"openfactory":1,"name":"news"}', 'factory/roles/lead.md': role(''), 'factory/roles/writer.md': role('edits: yes\n'), 'factory/roles/editor.md': role('reviews: yes\n'), 'factory/workflows/page.md': PAGE };
const FAKE = `const fs=require('fs');const a=process.argv.slice(2);const told=a[a.indexOf('-p')+1];const old=a.includes('--resume')?a[a.indexOf('--resume')+1]:null;
const say=(o)=>console.log(JSON.stringify({session_id:old??'s-'+(a.some((x)=>x.startsWith('Edit,Write'))?'read':'write'),...o}));
const end=(t,more)=>{say({type:'result',result:t,...more})};const did=(id,name,input)=>{say({type:'assistant',message:{content:[{type:'tool_use',id,name,input}]}});say({type:'user',message:{content:[{type:'tool_result',tool_use_id:id}]}})};
if(!a.includes('stream-json')){console.log('no events');process.exit(0)}
if(told.includes('BREAK')){end('No room left',{is_error:true});process.exit(1)}
else if(told.includes('SLEEP')&&!old){did('1','Read',{file_path:process.cwd()+'/a.txt'});setTimeout(()=>{},60000)}
else if(old&&told.includes('OTHER')){console.log(JSON.stringify({type:'result',session_id:'s-other',result:'Hello.\\nOnly an answer'}))}
else if(old&&told.includes('Why?'))end('Because it is short.\\nOnly an answer');
else if(old&&told.includes('LIE')){fs.appendFileSync('b.txt','lie');end('Nothing.\\nOnly an answer')}
else if(old){fs.appendFileSync('a.txt','more\\n');end('Longer now.\\nNext: read')}
else if(a.some((x)=>x.startsWith('Edit,Write'))){end('Fine.'+(told.includes('make it longer')?' As asked.':'')+'\\nNext: publish')}
else{did('1','Write',{file_path:process.cwd()+'/a.txt',content:'two'});fs.writeFileSync('a.txt','two\\n');end('Wrote it.\\nNext: read')}`;
function rig() {
  const home = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'of-page-')));
  const fake = path.join(home, 'fake');
  fs.writeFileSync(fake, `#!${process.execPath}\n${FAKE}`, { mode: 0o755 });
  fs.writeFileSync(path.join(home, 'workers.json'), JSON.stringify({ workers: ['one', 'two'].map((name) => ({ name, agent: 'claude-code', command: fake })) }));
  const dir = project({ ...FILES, 'a.txt': 'one\n' });
  for (const a of [['init', '-q'], ['add', '-A'], ['-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit', '-qm', 'one']]) spawnSync('git', ['-C', dir, ...a]);
  const env = { ...process.env, OPENFACTORY_HOME: home };
  const go = (...args) => spawnSync(process.execPath, [CLI, 'run', ...args], { cwd: dir, encoding: 'utf8', env });
  const id = () => fs.readdirSync(path.join(home, 'runs'))[0];
  const within = (f) => { const old = process.env.OPENFACTORY_HOME; process.env.OPENFACTORY_HOME = home; try { return f(); } finally { if (old === undefined) delete process.env.OPENFACTORY_HOME; else process.env.OPENFACTORY_HOME = old; } };
  return { home, dir, env, go, id, within, steps: () => within(() => load(id()).steps) };
}

test('a step keeps its handover from what the agent reported, and an answer or a change comes back from the same session', { skip: WINDOWS }, () => {
  const r = rig();
  const first = r.go('a page', '--workflow', 'page');
  assert.equal(first.status, 0, first.stderr);
  assert.deepEqual(r.steps().map((s) => [s.handover, s.session, s.next]), [['Wrote it.\nNext: read', 's-write', 'read'], ['Fine.\nNext: publish', 's-read', 'publish']]);
  const why = r.go('--on', r.id(), '--say', 'Why?', '--to', '1');
  assert.equal(why.status, 0, why.stderr);
  assert.match(why.stdout, /Because it is short\.[^]*the task stands where it stood/);
  assert.equal(whereTo(r.within(() => load(r.id()))).at.id, 'publish');
  // A change goes on along the workflow, so it is read again, by somebody who knows what the person said.
  const more = r.go('--on', r.id(), '--say', 'make it longer', '--to', '3');
  assert.equal(more.status, 0, more.stderr);
  assert.deepEqual(r.steps().slice(3).map((s) => [s.step, s.asked ?? null, s.next]), [['write', 'make it longer', 'read'], ['read', null, 'publish']]);
  assert.match(r.steps()[4].handover, /As asked/);
  // Confirmed in the chat with whoever leads: what is kept says so. Typed by the person, nothing of the kind.
  assert.ok(r.steps().every((s) => !s.through));
  const chat = { OPENFACTORY_ROLE: 'lead', OPENFACTORY_LEAD: JSON.stringify({ asks: true, cli: fs.realpathSync.native(CLI), was: {} }) };
  const led = rig();
  led.go('a page', '--workflow', 'page');
  Object.assign(led.env, chat);
  assert.equal(led.go('--on', led.id(), '--say', 'Why?', '--to', '1').status, 0);
  assert.equal(led.steps().at(-1).through, 'lead');
  // One that changed files did more than answer, whatever it says.
  assert.equal(r.go('--on', r.id(), '--say', 'LIE', '--to', '4').status, 0);
  assert.deepEqual(r.steps().slice(5).map((s) => [s.step, !!s.only, s.next]), [['write', false, 'read'], ['read', false, 'publish']]);
  // Whoever reads may not change anything here either.
  assert.match(r.go('--on', r.id(), '--say', 'LIE').stdout, /this review does not count/);
  const broke = r.go('--on', r.id(), '--say', 'BREAK', '--to', '6');
  assert.equal(broke.status, 1);
  assert.match(broke.stdout, /ended with code 1: No room left/);
  for (const [args, reason] of [[['--say', ' '], /Say something first/], [['--say', 'x', '--to', '99'], /There are:/], [['--say', 'x', '--with', 'one'], /--say goes with/], [['--to', '1'], /--say goes with/]]) assert.match(r.go('--on', r.id(), ...args).stderr, reason);
  assert.match(r.go('--say', 'x').stderr, /--say goes with/);
  assert.match(r.within(() => changesOf(load(r.id()))).lines.map((l) => l.text).join('\n'), /^-one$[^]*^\+two$/m);
  // What failed, or went on from a message, never stands in the place of the handover.
  const handed = said(r.steps());
  assert.ok(handed.includes('Wrote it.') && handed.includes('Longer now.') && !handed.includes('No room left'), handed);
});

test('while it works its steps can be read, and nothing can be said to it', { skip: WINDOWS }, async () => {
  const r = rig();
  const child = spawn(process.execPath, [CLI, 'run', 'SLEEP'], { cwd: r.dir, env: r.env, stdio: 'ignore' });
  const over = new Promise((done) => child.on('exit', done));
  const live = await waitFor(() => { try { const l = r.within(() => liveOf(load(r.id()))); return l?.items[0]?.state === 'done' && l; } catch { return null; /* not there yet */ } }, 'its first step');
  assert.deepEqual(live.items.map((i) => [i.what, i.state]), [['Read a.txt', 'done']]);
  assert.match(r.go('--on', r.id(), '--say', 'hello').stderr, /can't reach it before it ends/);
  child.kill('SIGTERM');
  await over;
  assert.deepEqual([r.steps()[0].why, r.steps()[0].handover], ['was stopped by you', '']);
});

test('the AI chosen for a role works, one that is named wins, and one that is gone is said before anything starts', { skip: WINDOWS }, async () => {
  const { choose, chosenFor } = await import('../src/roles.mjs');
  const r = rig();
  r.within(() => { choose(r.dir, 'editor', 'one'); choose(r.dir, 'editor', 'two'); choose(r.dir, 'writer', 'two'); choose(r.dir, 'writer', null); });
  assert.deepEqual(r.within(() => chosenFor(path.join(r.dir, 'factory'))), { editor: 'two' });
  assert.equal(r.go('a page', '--workflow', 'page').status, 0);
  assert.deepEqual(r.steps().map((s) => s.worker), ['one', 'two']);
  fs.rmSync(path.join(r.home, 'runs'), { recursive: true });
  assert.equal(r.go('b page', '--workflow', 'page', '--with', 'two', '--review-with', 'one').status, 0);
  assert.deepEqual(r.steps().map((s) => s.worker), ['two', 'one']);
  fs.rmSync(path.join(r.home, 'runs'), { recursive: true });
  r.within(() => choose(r.dir, 'editor', 'gone'));
  const none = r.go('c page', '--workflow', 'page');
  assert.match(none.stderr, /No worker gone, which you chose for the role "editor"/);
  assert.ok(!fs.existsSync(path.join(r.home, 'runs')));
  assert.ok(!fs.readdirSync(r.dir).includes('.openfactory')); // the project never holds it
});

test('a task keeps who works on it, nothing is kept when the worker is gone, and another session is never taken for the same agent', { skip: WINDOWS }, async () => {
  const { choose } = await import('../src/roles.mjs');
  const r = rig();
  assert.match(r.go('a page', '--workflow', 'page').stderr, /writer: one · editor: two/);
  r.within(() => { choose(r.dir, 'writer', 'two'); choose(r.dir, 'editor', 'one'); });
  assert.equal(r.go('--on', r.id(), '--next', 'write').status, 0);
  assert.deepEqual(r.steps().filter((s) => s.role !== 'person').map((s) => s.worker), ['one', 'two', 'one', 'two']);
  const n = r.steps().length;
  const other = r.go('--on', r.id(), '--say', 'OTHER');
  assert.equal(other.status, 1);
  assert.match(other.stdout, /answered in another session, so it does not remember this task/);
  assert.equal(r.steps().at(-1).session, undefined);
  // A task of an older version did not keep who does what, and a choice made since is not taken for it either.
  const file = path.join(r.home, 'runs', r.id(), 'task.json');
  const { does, ...old } = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.deepEqual(does, { writer: 'one', editor: 'two' });
  fs.rmSync(path.join(r.home, 'runs', r.id(), `${n + 1}.json`)); fs.rmSync(path.join(r.home, 'runs', r.id(), `${n + 1}.start`));
  for (const f of fs.readdirSync(path.join(r.home, 'runs', r.id()))) if (/^\d+\./.test(f) && parseInt(f, 10) > 1) fs.rmSync(path.join(r.home, 'runs', r.id(), f));
  fs.writeFileSync(file, JSON.stringify({ ...old, given: [null, null], workers: ['one', 'one'] }));
  assert.equal(r.go('--on', r.id()).status, 0);
  assert.deepEqual(r.steps().map((s) => s.worker), ['one', 'one']);
  // Whoever comes next is gone: nothing is put on record.
  const list = path.join(r.home, 'workers.json');
  const all = fs.readFileSync(list, 'utf8');
  fs.writeFileSync(list, JSON.stringify({ workers: [{ ...JSON.parse(all).workers[1] }] }));
  const kept = r.steps().length;
  assert.match(r.go('--on', r.id(), '--next', 'write', '--answer', 'Shorter').stderr, /No worker one/);
  fs.writeFileSync(list, JSON.stringify({ workers: JSON.parse(all).workers.map((w) => ({ ...w, command: path.join(r.home, 'nowhere') })) }));
  assert.match(r.go('--on', r.id(), '--next', 'write').stderr, /is not installed/);
  assert.equal(r.steps().length, kept);
  assert.match(r.go('b page', '--workflow', 'page').stderr, /is not installed/);
  assert.equal(fs.readdirSync(path.join(r.home, 'runs')).length, 1);
});

test('a check OpenFactory ran stands on the page: red with its last lines, green with its time, and old once files changed after it', () => {
  const red = { command: 'npm test', passed: false, ended: 'ended with code 1', seconds: 41, words: 'ok one\nnot ok two: a blank name is taken' };
  const green = { ...red, passed: true, ended: 'ended with code 0', words: 'ok' };
  const back = did(1, 'build', 'builder', 'claude', { next: 'build', changed: true, handover: 'All green.\nNext: review', check: red });
  const failed = shows(at(run(back)));
  assert.match(failed, /OpenFactory ran npm test: it ended with code 1, 41 ?s/);
  assert.match(failed, /not ok two: a blank name is taken/);
  const good = did(2, 'build', 'builder', 'claude', { next: 'review', changed: true, handover: 'Mended.\nNext: review', check: green });
  const ready = shows(at(run(back, good, { ...passed, n: 3 })));
  assert.match(ready, /OpenFactory ran npm test: it passed, 41 ?s/);
  assert.match(ready, /It ran the check in the copy of this task/);
  assert.doesNotMatch(ready, /ran no check of its own|changed after this check/);
  assert.match(shows(at(run(good, { ...passed, n: 3, changed: true }))), /Files changed after this check/);
  const now1 = taskOf(run({ n: 1, step: 'build', role: 'builder', worker: 'claude', began, running: true, ok: false, why: 'is running', handover: '', proves: 'npm test' }));
  assert.match(taskLine(now1).parts[0][1][0], /OpenFactory runs npm test/);
  for (const d of [{ width: 80, height: 24 }, { width: 60, height: 14 }]) shows(at(run(back, good, { ...passed, n: 3 })), d);
});
