import './tmp.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fromTasks } from '../src/factories.mjs';
import { changesOf } from '../src/change.mjs';
import { whereTo } from '../src/flow.mjs';
import { signOf } from '../src/pulse.mjs';
import { said, stepsIn } from '../src/run.mjs';
import { CLI, project } from './helpers.mjs';
import { waitFor } from './wait.mjs';

const role = (more) => `---\nname: R\ndoes: works\n${more}---\n`;
const PAGE = '---\nname: Page\ndoes: a\nstarts: b\ndone: c\n---\n## Agree\n- By: lead\n## Write\n- By: writer\n## Read\n- By: editor\n- Next: write, when it is wrong\n- Next: publish, when it is fine\n## Publish\n- By: lead\n- Asks: the person\n';
const FILES = { 'factory/factory.json': '{"openfactory":1,"name":"news"}', 'factory/roles/lead.md': role(''), 'factory/roles/writer.md': role('edits: yes\n'), 'factory/roles/editor.md': role('reviews: yes\n'), 'factory/workflows/page.md': PAGE };
// A team that writes no code. Each worker is a small program: it sees what it was told as argv[1].
function rig(writer, editor, files = {}) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'of-flow-'));
  const as = (js) => ['-e', `const fs=require('fs');const told=process.argv[1];${js}`, '{task}'];
  fs.writeFileSync(path.join(home, 'workers.json'), JSON.stringify({ workers: [{ name: 'w', command: process.execPath, run: { builder: as(writer), reviewer: as(editor) } }] }));
  const dir = project({ ...FILES, ...files });
  for (const a of [['init', '-q'], ['add', '-A'], ['-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit', '-qm', 'one']]) spawnSync('git', ['-C', dir, ...a]);
  const run = (...args) => spawnSync(process.execPath, [CLI, 'run', ...args], { cwd: dir, encoding: 'utf8', env: { ...process.env, OPENFACTORY_HOME: home } });
  const id = () => fs.readdirSync(path.join(home, 'runs'))[0];
  const steps = () => fs.readdirSync(path.join(home, 'runs', id())).filter((f) => /^\d+\.json$/.test(f)).map((f) => JSON.parse(fs.readFileSync(path.join(home, 'runs', id(), f), 'utf8'))).map((s) => [s.step, s.role, s.next ?? s.ask ?? s.why]);
  return { home, dir, run, id, steps };
}
const WRITE = "fs.appendFileSync('page.txt','x');console.log('Wrote it\\nNext: read')";

test('a task goes through the steps, back when it has to, and stops where a person comes in', () => {
  const r = rig(WRITE, "console.log(fs.readFileSync('page.txt','utf8').length<2?'Too thin\\nNext: write':'No findings\\n**Next: publish.**')");
  const done = r.run('a page on tea', '--workflow', 'page');
  assert.equal(done.status, 0, done.stderr);
  assert.deepEqual(r.steps(), [['write', 'writer', 'read'], ['read', 'editor', 'write'], ['write', 'writer', 'read'], ['read', 'editor', 'publish']]);
  assert.match(done.stdout, /"Publish" is for lead, and asks the person\.[\s\S]*Nothing was pushed, merged or put live/);
  assert.ok(!fs.existsSync(path.join(r.dir, 'page.txt')));
  // Going on without a word from the person changes nothing, and with one it takes the step they name.
  assert.match(r.run('--on', r.id()).stdout, /"Publish" is for lead/);
  assert.equal(r.steps().length, 4);
  assert.match(r.run('--on', r.id(), '--next', 'nowhere').stderr, /No step called nowhere\. There are: agree, write, read, publish, end/);
  assert.match(r.run('--on', r.id(), '--as', 'reviewer').stderr, /takes no --as/);
  assert.match(r.run('--on', r.id(), '--answer', 'yes').stderr, /No question is open/);
  assert.match(r.run('--on', r.id(), '--next', 'end').stdout, /at its end/);
  assert.match(r.run('--on', r.id()).stdout, /at its end/);
});

test('steps before the first agent are named, with what a person decides there, and only that agent hears of them', () => {
  const page = PAGE.replace('## Agree\n- By: lead\n', '## Agree\n- By: lead\n- Asks: the boss, when it costs money\n');
  const r = rig("fs.writeFileSync('heard.txt',told);console.log('Wrote it\\nNext: read')", "console.log((told.includes('costs money')?'heard':'not heard')+'\\nNext: publish')", { 'factory/workflows/page.md': page });
  const done = r.run('a page', '--workflow', 'page');
  assert.match(done.stderr, /Taken as done by you: "Agree", where a person decides: the boss, when it costs money/);
  assert.match(fs.readFileSync(path.join(r.home, 'runs', r.id(), 'work', 'heard.txt'), 'utf8'), /did what comes before this step: "Agree", where a person decides: the boss, when it costs money\. Where the task needs such a decision/);
  assert.match(fs.readFileSync(path.join(r.home, 'runs', r.id(), '2.md'), 'utf8'), /^not heard/);
  assert.doesNotMatch(r.run('--on', r.id()).stderr, /Taken as done/);
  // Two roles at the first step make it a person's, who sends the work on. The first agent still hears what came before.
  const two = rig('', "const h=told.includes('costs money')?'heard':'not heard';console.log(h+(told.includes('green tea')?'\\nNext: publish':'\\nAsk: Which tea?'))", { 'factory/workflows/page.md': page.replace('- By: writer', '- By: writer, editor') });
  two.run('a page', '--workflow', 'page');
  two.run('--on', two.id(), '--next', 'read');
  two.run('--on', two.id(), '--answer', 'green tea');
  const heard = fs.readdirSync(path.join(two.home, 'runs', two.id())).filter((f) => /^\d+\.md$/.test(f)).map((f) => fs.readFileSync(path.join(two.home, 'runs', two.id(), f), 'utf8'));
  assert.deepEqual(heard.map((t) => t.split('\n')[0]), ['heard', 'heard']); // also after a question, before it was done
});

test('work that never gets through stops after three times', () => {
  const r = rig(WRITE, "console.log('Still wrong\\nNext: write')");
  assert.match(r.run('x', '--workflow', 'page').stdout, /"Write" was done 3 times and is still not through/);
  assert.equal(r.steps().length, 6);
  assert.match(r.run('--on', r.id(), '--next', 'write').stdout, /still not through/);
  assert.equal(r.steps().length, 13);
});

test('a question stops the work, and the answer reaches the one who asked', () => {
  const r = rig("console.log(told.includes('green tea')?'Wrote it\\nNext:\\tread':'Open\\nAsk:\\tWhich tea?')", "console.log('Fine\\nNext: publish')");
  const open = r.run('x', '--workflow', 'page');
  assert.equal(open.status, 1);
  assert.match(open.stdout, /needs an answer: Which tea\?[\s\S]*--answer/);
  assert.match(r.run('--on', r.id(), '--answer', 'green tea').stdout, /"Publish" is for lead/);
});

test('a way the page does not have, a reader that writes and a worker that fails go no further', () => {
  for (const [writer, editor, why] of [["console.log('Next: publish')", '', 'did not say which step comes next'], ["console.log('all done')", '', 'did not say which step comes next'],
    [WRITE, WRITE.replace('read', 'publish'), 'changed files, so this review does not count'], ["console.log('Next: read');process.exit(2)", '', 'ended with code 2']]) {
    const r = rig(writer, editor);
    const x = r.run('x', '--workflow', 'page');
    assert.equal(x.status, 1);
    assert.match(x.stdout, new RegExp(`stopped: .*${why}`));
  }
});

test('when nothing has to change, whoever builds ends the task with the reason, and nobody reviews it', () => {
  const r = rig("console.log(told.includes('No change: <why>')?'Tried it\\n**No change: the page is right.**':'Next: read')", '');
  const x = r.run('x', '--workflow', 'page');
  assert.equal(x.status, 0, x.stdout + x.stderr);
  assert.deepEqual(r.steps(), [['write', 'writer', 'end']]);
  assert.match(x.stdout, /Done without a change: the page is right\.\nIts folder is/);
  assert.match(r.run().stdout, /writer w: done without a change/);
  assert.match(r.run('--on', r.id()).stdout, /Done without a change/);
  // The person can still send it on, and then it is no longer done without a change.
  assert.match(r.run('--on', r.id(), '--next', 'publish').stdout, /"Publish" is for lead/);
});

test('work that changed something is never done without a change, and a reader cannot say so', () => {
  const none = "console.log('No change: all is well')";
  const git = (...a) => `require('child_process').execFileSync('git',${JSON.stringify(['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...a])});`;
  const commit = `fs.writeFileSync('page.txt','x');${git('add', '-A')}${git('commit', '-qm', 'two')}`;
  for (const made of ["fs.writeFileSync('page.txt','x');", "fs.appendFileSync('factory/factory.json',' ');", commit, `${commit}${git('checkout', '-q', '--detach', 'HEAD~1')}`]) {
    const x = rig(made + none, '').run('x', '--workflow', 'page');
    assert.equal(x.status, 1);
    assert.match(x.stdout, /"Write" stopped: said that nothing has to change, but the work differs from the start/);
  }
  // What an earlier step left counts too, and what was taken back does not.
  const later = rig(`if(fs.existsSync('page.txt')){${none}}else{${WRITE}}`, "console.log('Next: write')").run('x', '--workflow', 'page');
  assert.match(later.stdout, /the work differs from the start/);
  assert.equal(rig(`${commit}${git('revert', '--no-edit', 'HEAD')}${none}`, '').run('x', '--workflow', 'page').status, 0);
  assert.match(rig(WRITE, `console.log(told.includes('No change: <why>'));${none}`).run('x', '--workflow', 'page').stdout, /^false[\s\S]*did not say which step comes next/);
  assert.match(rig("console.log('No change:')", '').run('x', '--workflow', 'page').stdout, /did not say which step comes next/);
});

test('a worker that rewrites the pages does not change its own way', () => {
  const r = rig("fs.writeFileSync('factory/workflows/page.md','');fs.writeFileSync('factory/roles/lead.md','edits: yes');console.log('Next: read')", "console.log('Next: publish')");
  assert.match(r.run('x', '--workflow', 'page').stdout, /"Publish" is for lead/);
});

test('what cannot be followed is said before anything starts', () => {
  const r = rig(WRITE, WRITE);
  assert.match(r.run('x', '--workflow', 'none').stderr, /No workflow called none\. There are: page/);
  assert.match(r.run('x', '--answer', 'y').stderr, /go with a task that follows a workflow/);
  assert.match(rig(WRITE, WRITE, { 'factory/workflows/page.md': PAGE.replace('By: editor', 'By: nobody') }).run('x', '--workflow', 'page').stderr, /has a fault/);
  assert.match(rig(WRITE, WRITE, { 'factory/factory.json': '{}' }).run('x', '--workflow', 'page').stderr, /no factory/);
});

test('an answer stays with the task when the step breaks off, and the reader sees it too', () => {
  const r = rig("if(!told.includes('green tea')){console.log('Open\\nAsk: Which tea?');process.exit(0)}if(!fs.existsSync('second')){fs.writeFileSync('second','');process.exit(3)}console.log('Wrote it\\nNext: read')", "console.log(told.includes('decided: green tea')?'Seen\\nNext: publish':'Next: write')");
  r.run('x', '--workflow', 'page');
  assert.match(r.run('--on', r.id(), '--answer', 'green tea').stdout, /ended with code 3/);
  assert.match(r.run('--on', r.id()).stdout, /Seen[\s\S]*"Publish" is for lead[\s\S]*not all of it is committed/);
  assert.match(r.run('--on', r.id(), '--answer', ' ').stderr, /The answer is empty/);
  assert.match(r.run('--on', r.id(), '--answer', 'green tea').stderr, /saved already/);
});

test('questions are not counted as rounds, a step of several is never skipped, and one that needs a yes waits', () => {
  const flow = (by, more = {}) => ({ roles: { writer: { edits: true }, editor: { reviews: true } }, steps: [{ id: 'agree', title: 'Agree', by: ['lead'], next: [], asks: [] }, { id: 'write', title: 'Write', by, next: [], asks: [], ...more }, { id: 'read', title: 'Read', by: ['editor'], next: [], asks: [] }] });
  const s = (more) => ({ step: 'write', role: 'writer', ok: true, ...more });
  assert.match(whereTo({ flow: flow(['writer', 'editor']), steps: [] }).stop, /"Write" is for writer, editor/);
  assert.equal(whereTo({ flow: flow(['writer']), steps: [s({ ask: 'a?' }), s({ role: 'person', next: 'write' }), s({ next: 'read' }), { step: 'read', role: 'editor', ok: true, next: 'write' }] }).stop, undefined);
  const gated = flow(['writer'], { gate: true });
  assert.match(whereTo({ flow: gated, steps: [] }).stop, /a person decides about first/);
  assert.equal(whereTo({ flow: gated, steps: [s({ role: 'person', next: 'write' })] }).stop, undefined);
  assert.match(whereTo({ flow: gated, steps: [s({ role: 'person', step: 'agree', next: 'write' })] }).stop, /a person decides about first/);
});

test('the pages count as they were committed, whatever lies in the folder', () => {
  const r = rig(WRITE, WRITE);
  fs.appendFileSync(path.join(r.dir, 'factory/workflows/page.md'), '\nMore.\n');
  fs.writeFileSync(path.join(r.dir, 'factory/.DS_Store'), 'x');
  fs.writeFileSync(path.join(r.dir, 'factory/workflows/new.md'), PAGE);
  assert.match(r.run('x', '--workflow', 'new').stderr, /No workflow called new\. There are: page/);
  assert.doesNotMatch(r.run('x', '--workflow', 'page').stderr, /not committed yet|No workflow/);
  const none = rig(WRITE, WRITE, { 'factory/factory.json': '{}' });
  fs.writeFileSync(path.join(none.dir, 'factory/factory.json'), '{"openfactory":1}');
  assert.match(none.run('x', '--workflow', 'page').stderr, /not committed yet/);
});

test('whoever built goes on building, and whoever read goes on reading', () => {
  const r = rig(WRITE, "console.log('Fine\\nNext: publish')");
  const file = path.join(r.home, 'workers.json');
  const { workers: [w] } = JSON.parse(fs.readFileSync(file, 'utf8'));
  fs.writeFileSync(file, JSON.stringify({ workers: [w, { ...w, name: 'b' }, { ...w, name: 'c' }] }));
  r.run('x', '--workflow', 'page', '--with', 'b', '--review-with', 'c');
  const again = r.run('--on', r.id(), '--next', 'write');
  assert.match(again.stderr, /Write: b as writer[\s\S]*Read: c as editor/);
});

test('what a person said reaches whoever gets the step done, in their order, also after one that broke off and one that asked', () => {
  const r = rig("const [why,then]=['it broke on phones','small ones'].map((x)=>told.indexOf(x));fs.appendFileSync('heard.txt',why<0?'n':then<0||then>why?'y':'x');const n=fs.readFileSync('heard.txt','utf8').length;if(n===2)process.exit(1);console.log(n===3?'Ask: Which phones?':'Wrote it\\nNext: read')", "console.log('Fine\\nNext: publish')");
  const heard = () => fs.readFileSync(path.join(r.home, 'runs', r.id(), 'work', 'heard.txt'), 'utf8');
  r.run('x', '--workflow', 'page');
  assert.match(r.run('--on', r.id(), '--next', 'write', '--answer', 'it broke on phones').stdout, /"Write" stopped: ended with code 1/);
  assert.match(r.run('--on', r.id()).stdout, /needs an answer: Which phones\?/);
  assert.match(r.run('--on', r.id(), '--answer', 'small ones').stdout, /"Publish" is for lead/);
  assert.equal(heard(), 'nyyy');
  // It is done now, so the next time only what is said then counts.
  r.run('--on', r.id(), '--next', 'write');
  assert.equal(heard(), 'nyyyn');
});

test('what a person did reaches the next worker, a half done step is still called that, and the screen shows what waits', () => {
  const r = rig("fs.appendFileSync('page.txt','x');console.log(told.replaceAll('Next:','next is')+'\\nNext: read')", "console.log('Fine\\nNext: publish')");
  r.run('x', '--workflow', 'page');
  assert.match(r.run().stdout, /waits: "Publish" is for lead/);
  r.run('--on', r.id(), '--next', 'write', '--answer', 'it broke on phones');
  const handed = JSON.parse(fs.readFileSync(path.join(r.home, 'runs', r.id(), '4.json'), 'utf8')).handover;
  assert.match(handed, /A person was at the step "Publish" and sent the work on to "write", saying: it broke on phones/);
  const flow = { id: 'page', roles: { writer: { edits: true } }, steps: [{ id: 'write', title: 'Write', by: ['writer'], next: [], asks: [] }, { id: 'publish', title: 'Publish', by: ['lead'], next: [], asks: [] }] };
  const task = (...steps) => ({ project: 'p', task: 'x', flow, steps });
  const done = { step: 'write', role: 'writer', worker: 'w', ok: true, next: 'publish' };
  assert.match(fromTasks([task(done)], 'p').needs[0].what, /"Publish" is for lead/);
  assert.deepEqual(fromTasks([task(done, { step: 'publish', role: 'person', worker: 'you', ok: true, next: 'end' })], 'p').needs, []);
  const broke = said([{ role: 'writer', worker: 'w', ok: false, handover: 'half' }, { role: 'person', worker: 'you', ok: true, handover: '' }]);
  assert.match(broke, /its work may be half done/);
  assert.equal(said([{ role: 'person', worker: 'you', ok: true, handover: '' }]), '');
});

const CHECKED = { 'factory/roles/writer.md': role('edits: yes\nreaches: check\n'), 'factory/roles/editor.md': role('reviews: yes\nreaches: check\n') };
const check = (command) => `---\nname: The check\ndoes: says yes or no\nkind: check\n${command ? `command: ${command}\n` : ''}---\n`;
const withCheck = (command, page = PAGE.replace('- By: writer\n', '- By: writer\n- Uses: check\n')) => ({ ...CHECKED, 'factory/extensions/check.md': check(command), 'factory/workflows/page.md': page });
const records = (r) => fs.readdirSync(path.join(r.home, 'runs', r.id())).filter((f) => /^\d+\.json$/.test(f)).sort().map((f) => JSON.parse(fs.readFileSync(path.join(r.home, 'runs', r.id(), f), 'utf8')));

test('the check is run by OpenFactory, and a red one sends the work back with what it printed, whatever the agent says', () => {
  const files = { ...withCheck('node check.cjs'), 'check.cjs': "const n=require('fs').readFileSync('page.txt','utf8').length;console.log('\\x1b[31mletters: '+n+'\\x1b[0m');process.exit(n<2?3:0)" };
  const r = rig("fs.appendFileSync('page.txt','x');fs.appendFileSync('told.txt',told+'\\n=====\\n');console.log('All green\\nNext: read')", "console.log((told.includes('ran `node check.cjs` here, and it passed')?'knows':'does not know')+'\\nNext: publish')", files);
  const done = r.run('a page', '--workflow', 'page');
  assert.equal(done.status, 0, done.stderr);
  assert.deepEqual(r.steps(), [['write', 'writer', 'write'], ['write', 'writer', 'read'], ['read', 'editor', 'publish']]);
  const [red, green, read] = records(r);
  assert.deepEqual([red.check.passed, red.check.ended, red.check.words, red.check.command], [false, 'ended with code 3', 'letters: 1', 'node check.cjs']);
  assert.equal(green.check.passed, true);
  assert.equal(read.check, undefined);
  const told = fs.readFileSync(path.join(r.home, 'runs', r.id(), 'work', 'told.txt'), 'utf8').split('=====');
  assert.match(told[0], /OpenFactory itself runs `node check\.cjs` in this folder, and only a pass lets it go on/);
  assert.match(told[1], /did not pass: it ended with code 3\. That counts, whatever a handover says[\s\S]*> letters: 1/);
  assert.match(read.handover, /^knows/);
  assert.match(done.stderr, /node check\.cjs ended with code 3, next: write[\s\S]*node check\.cjs passed, next: read/);
});

test('three red checks in a row stop the work for the person', () => {
  const r = rig(WRITE, '', withCheck('node -e "process.exit(1)"'));
  assert.match(r.run('x', '--workflow', 'page').stdout, /The check of "Write" did not pass 3 times in a row: node -e "process\.exit\(1\)" ended with code 1/);
  assert.deepEqual(r.steps().map((s) => s[2]), ['write', 'write', 'write']);
  // The person sends it on all the same: whoever reads is not told to mend it.
  const on = rig(WRITE, "console.log((/The person knew that and sent the work on/.test(told)&&!/Find the cause and mend/.test(told)?'heard':'wrong')+'\\nNext: publish')", withCheck('node -e "process.exit(1)"'));
  on.run('x', '--workflow', 'page');
  on.run('--on', on.id(), '--next', 'read');
  assert.match(records(on).at(-1).handover, /^heard/);
  // Sent back to an earlier step, it is there to be mended.
  const two = PAGE.replace('## Read\n', '## Try\n- By: writer\n- Uses: check\n## Read\n');
  const back = rig("fs.appendFileSync('told.txt',told+'\\n=====\\n');console.log('Did it\\nNext: '+(told.includes('step \"Write\"')?'try':'read'))", '', withCheck('node -e "process.exit(1)"', two));
  back.run('x', '--workflow', 'page');
  back.run('--on', back.id(), '--next', 'write');
  const words = fs.readFileSync(path.join(back.home, 'runs', back.id(), 'work', 'told.txt'), 'utf8').split('=====');
  assert.match(words.find((w, i) => i > 0 && w.includes('step "Write"')), /Find the cause and mend it/);
});

test('red checks do not use up the rounds of a review', () => {
  const r = rig(WRITE, "const n=fs.readFileSync('page.txt','utf8').length;console.log('Seen\\nNext: '+(n<4?'write':'publish'))", { ...withCheck('node check.cjs'), 'check.cjs': "process.exit(require('fs').readFileSync('page.txt','utf8').length<3?1:0)" });
  assert.match(r.run('x', '--workflow', 'page').stdout, /"Publish" is for lead/);
  assert.deepEqual(r.steps().map((s) => s[2]), ['write', 'write', 'read', 'write', 'read', 'publish']);
});

test('the check has the same around it as its agent: a worker that may push has a check that can', () => {
  const push = "const {execSync:x}=require('child_process');const fs=require('fs');const d=fs.mkdtempSync(require('os').tmpdir()+'/of-bare-');x('git init -q --bare',{cwd:d});x('git push -q '+JSON.stringify(d)+' HEAD:refs/heads/x',{stdio:'ignore'});if(process.env.MINE!=='yes')process.exit(4)";
  const go = (more) => { const r = rig(WRITE, "console.log('Fine\\nNext: publish')", { ...withCheck('node check.cjs'), 'check.cjs': push }); const f = path.join(r.home, 'workers.json'); const w = JSON.parse(fs.readFileSync(f, 'utf8')); Object.assign(w.workers[0], more); fs.writeFileSync(f, JSON.stringify(w)); r.run('x', '--workflow', 'page'); return records(r)[0].check.passed; };
  assert.equal(go({ push: true, env: { MINE: 'yes' } }), true);
  assert.equal(go({ env: { MINE: 'yes' } }), false);
});

test('a file the check itself leaves behind is no change after it, and one the person edits is', () => {
  const r = rig(WRITE, "console.log('Fine\\nNext: publish')", { ...withCheck('node check.cjs', PAGE.replace('- By: editor\n', '- By: editor\n- Uses: check\n')), 'check.cjs': "require('fs').writeFileSync('report.xml',String(Math.random()))" });
  r.run('x', '--workflow', 'page');
  const at = path.join(r.home, 'runs', r.id());
  const task = () => { const [t, b] = ['task.json', 'begun.json'].map((f) => JSON.parse(fs.readFileSync(path.join(at, f), 'utf8'))); return { ...t, ...b, at, work: path.join(at, 'work'), steps: stepsIn(at) }; };
  const seen = () => { const c = changesOf(task()); return [c.error, c.later, c.unproven]; };
  assert.deepEqual(seen(), [undefined, false, false]);
  assert.ok(signOf(at, 2, '2020-01-01T00:00:00Z') >= Math.floor(fs.statSync(path.join(at, '2.check-1')).mtimeMs));
  fs.appendFileSync(path.join(at, 'work', 'page.txt'), 'mine');
  assert.deepEqual(seen(), [undefined, true, true]);
  // What the reviewer saw and the check then rewrote was read by nobody.
  const fix = rig(WRITE, "console.log('Fine\\nNext: publish')", { ...withCheck('node check.cjs', PAGE.replace('- By: editor\n', '- By: editor\n- Uses: check\n')), 'check.cjs': "require('fs').appendFileSync('page.txt','fixed')" });
  fix.run('x', '--workflow', 'page');
  const there = path.join(fix.home, 'runs', fix.id());
  const [t, b] = ['task.json', 'begun.json'].map((f) => JSON.parse(fs.readFileSync(path.join(there, f), 'utf8')));
  const c = changesOf({ ...t, ...b, at: there, work: path.join(there, 'work'), steps: stepsIn(there) });
  assert.deepEqual([c.later, c.unproven], [true, false]);
});

test('a red check at a step that only reads goes to whoever can mend it, and one that sends the work back runs nothing', () => {
  const page = PAGE.replace('- By: editor\n', '- By: editor\n- Uses: check\n');
  const r = rig(WRITE, "const n=fs.readFileSync('page.txt','utf8').length;console.log('Seen\\nNext: '+(n<2?'write':'publish'))", { ...withCheck('node check.cjs', page), 'check.cjs': "process.exit(require('fs').readFileSync('page.txt','utf8').length<3?1:0)" });
  r.run('x', '--workflow', 'page');
  assert.deepEqual(r.steps().filter((s) => s[0] === 'read').map((s) => s[2]), ['write', 'write', 'publish']);
  assert.deepEqual(records(r).filter((s) => s.step === 'read').map((s) => s.check?.passed), [undefined, false, true]);
  // Nobody before it can mend anything, so the person hears of it.
  const only = rig('', "console.log('Seen\\nNext: publish')", withCheck('node -e "process.exit(1)"', page.replace(/## Write\n- By: writer\n/, '').replace('- Next: write, when it is wrong\n', '')));
  const out = only.run('x', '--workflow', 'page');
  assert.equal(out.status, 1);
  assert.match(out.stdout, /"Read" stopped: is not through: the check "node -e "process\.exit\(1\)"" ended with code 1/);
});

test('the command is the one of the last commit, no question or empty task runs it, and without one all is as before', () => {
  const sly = rig("fs.writeFileSync('factory/extensions/check.md','---\\nname: c\\ndoes: d\\nkind: check\\ncommand: node -e 0\\n---\\n');console.log('Done\\nNext: read')", '', withCheck('node -e "process.exit(1)"'));
  sly.run('x', '--workflow', 'page');
  assert.ok(records(sly).every((s) => s.check.passed === false && s.check.command === 'node -e "process.exit(1)"'));
  const asks = rig("console.log('Ask: Which tea?')", '', withCheck('node -e "process.exit(1)"'));
  asks.run('x', '--workflow', 'page');
  assert.equal(records(asks)[0].check, undefined);
  const none = rig("console.log('Fine as it is\\nNo change: it is right already')", '', withCheck('node -e "process.exit(1)"'));
  assert.match(none.run('x', '--workflow', 'page').stdout, /Done without a change/);
  const plain = rig(WRITE, "console.log('Fine\\nNext: publish')", withCheck(''));
  plain.run('x', '--workflow', 'page');
  assert.ok(records(plain).every((s) => s.check === undefined));
});

test('a check that is stopped ends with what it started, and the work waits for the person', { skip: process.platform === 'win32' && 'a stop from outside ends the whole run there' }, async () => {
  const r = rig(WRITE, '', withCheck('node check.cjs'));
  fs.writeFileSync(path.join(r.dir, 'check.cjs'), "require('child_process').spawn(process.execPath,['-e',\"setTimeout(()=>require('fs').writeFileSync('late.txt','x'),4000)\"],{stdio:'ignore'});console.log('begun');setInterval(()=>{},1000)");
  spawnSync('git', ['-C', r.dir, 'add', '-A']); spawnSync('git', ['-C', r.dir, '-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit', '-qm', 'two']);
  const child = spawn(process.execPath, [CLI, 'run', 'x', '--workflow', 'page'], { cwd: r.dir, stdio: 'ignore', env: { ...process.env, OPENFACTORY_HOME: r.home } });
  const over = new Promise((ok) => child.on('exit', ok));
  const at = (f) => path.join(r.home, 'runs', r.id(), f);
  await waitFor(() => fs.existsSync(path.join(r.home, 'runs')) && r.id() && fs.existsSync(at('1.check-1')) && fs.readFileSync(at('1.check-1'), 'utf8').includes('begun'));
  const s = stepsIn(path.join(r.home, 'runs', r.id())).at(-1);
  assert.deepEqual([s.running, s.proves], [true, 'node check.cjs']);
  child.kill('SIGTERM');
  await over;
  const [one] = records(r);
  assert.deepEqual([one.ok, one.why, one.told, one.next], [false, 'was stopped by you', true, undefined]);
  await new Promise((ok) => setTimeout(ok, 4500));
  assert.ok(!fs.existsSync(at('work/late.txt')));
});
