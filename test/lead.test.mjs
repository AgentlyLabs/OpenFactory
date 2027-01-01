// Whoever leads: the chat that opens with everything, what stays the person's there and in a step, and the place that looks at stuck tasks.
import './tmp.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { AGENTS } from '../src/agents.mjs';
import { factoryOf, leadOf } from '../src/flow.mjs';
import { wayIn } from '../src/lead.mjs';
import { begin, keep, load, shortOf, stopStep, toldNow } from '../src/run.mjs';
import { standsAt, taskLine, taskOf, toLookAt } from '../src/tasks.mjs';
import { CLI, commit, project } from './helpers.mjs';
import { FINE, PAGE, rig, role, STAY, unix, until, wait, WRITE } from './places.mjs';

const LEAD = { 'factory/roles/lead.md': role('Lead', 'edits: no\nhands-to: writer, editor') };
const led = (t, more = {}) => rig(t, { ...more, files: { ...LEAD, ...more.files } });
const need = (r, id) => JSON.parse(r.good('needs', id, '--json')).need;
// Work in the home of a rig, in this process, for what needs no agent.
const within = (r, does) => { const old = process.env.OPENFACTORY_HOME; process.env.OPENFACTORY_HOME = r.home; try { return does(); } finally { if (old === undefined) delete process.env.OPENFACTORY_HOME; else process.env.OPENFACTORY_HOME = old; } };
const load0 = (r, id) => within(r, () => load(id));
const DAY = 86_400_000;
const put = (r, id, ...steps) => within(r, () => {
  if (!fs.existsSync(r.at(id, 'begun.json'))) begin(id);
  for (const { ago = 0, ...s } of steps) { const n = load(id).last + 1; const about = { n, worker: 'w', place: 'writer-1', ok: true, why: '', began: new Date(Date.now() - ago).toISOString(), seconds: 1, handover: '', ...s }; fs.writeFileSync(r.at(id, `${n}.start`), JSON.stringify(about)); fs.writeFileSync(r.at(id, `${n}.json`), JSON.stringify(about)); }
});
// Agents that are led: the one that writes gets stuck until it is told about the small cup. What each was told is kept.
const writer = `fs.appendFileSync(process.env.OPENFACTORY_HOME+'/told',JSON.stringify(told)+'\\n');if(told.includes('small cup')){${WRITE}}else console.log('I am lost')`;
const leads = (js, other = FINE) => `if(told.startsWith('You are the lead')){fs.appendFileSync(process.env.OPENFACTORY_HOME+'/asked',JSON.stringify(told)+'\\n');${js}}else{${other}}`;
const said = (r, f) => { try { return fs.readFileSync(path.join(r.home, f), 'utf8').trim().split('\n').map((l) => JSON.parse(l)); } catch { return []; } };
const idle = async (r, id, looks) => { await until(() => r.places().find((p) => p.role === 'lead')?.state === 'waiting' && r.task(id).state === 'needs you' && said(r, 'asked').length === looks); await wait(700); assert.equal(said(r, 'asked').length, looks); };

test('the chat of whoever leads begins with the whole factory: an empty one, a busy one, and one after a week', () => {
  const r = led({ after() {} });
  const empty = r.good('lead');
  for (const part of ['You are the lead of this project', 'factory/roles/lead.md, which is your role', '## What waits for the person\nNothing.', '## What is at work, and what comes next\nNothing. The list is empty.', 'They open this for the first time', '## Places\nNone was started', '- w: ', '- page: a (factory/workflows/page.md). Write (writer) > Read (editor) > Publish (lead)', 'task "<task>" --workflow <name>', 'note <id> "<words>"', '"done" means', 'What stays the person\'s']) assert.ok(empty.includes(part), `${part}\nis not in\n${empty}`);
  assert.ok(!/undefined|null|\[object/.test(empty), empty);
  assert.ok(!fs.existsSync(path.join(r.home, 'lead')), 'reading it is no opening');

  const [tea, milk, cups, salt] = ['a page on tea', 'a page on milk', 'a page on cups', 'a page on salt'].map(r.add);
  put(r, milk, { step: 'write', role: 'writer', ask: 'Which milk? \x1b[31mred', ago: 3 * DAY });
  for (const [id, ago] of [[cups, 2 * DAY], [salt, 9 * DAY]]) put(r, id, { step: 'write', role: 'writer', next: 'read', ago }, { step: 'read', role: 'editor', next: 'publish', ago }, { step: 'publish', role: 'person', next: 'end', ago });
  const part = (text, name) => text.split(`## ${name}`)[1].split('\n## ')[0];
  const busy = r.good('lead');
  assert.match(part(busy, 'What waits for the person'), new RegExp(`${shortOf(milk)}  a question[^]*"a page on milk"[^]*│ Which milk\\?`));
  assert.ok(!busy.includes('\x1b'));
  assert.match(part(busy, 'What is at work'), /a page on tea/);
  assert.doesNotMatch(part(busy, 'What is at work'), /milk|cups|salt/);
  assert.match(part(busy, 'What ended so far'), new RegExp(`${shortOf(cups)} "a page on cups": done [^]*, on the branch openfactory-${cups}[^]*"a page on salt": done`));

  // Opened a week ago: only what ended since then is news. Another project and another role have their own mark.
  within(r, () => { for (const [role, ago] of [['lead', 7], ['other', 1]]) keep('lead', { project: spawnSync('git', ['rev-parse', '--show-toplevel'], { cwd: r.dir, encoding: 'utf8' }).stdout.trim(), role, worker: 'w', at: new Date(Date.now() - ago * DAY).toISOString() }); });
  const week = r.good('lead');
  assert.match(part(week, 'What ended since they opened this last, on '), /a page on cups/);
  assert.doesNotMatch(week, /a page on salt/);
  assert.match(part(week, 'What waits for the person'), /Which milk/);
  assert.ok(tea);
});

test('which role leads: the only one, the one that was named, and a word for a factory without one', () => {
  const chief = { 'factory/roles/chief.md': role('Chief', 'edits: no\nhands-to: writer') };
  const none = rig({ after() {} });
  assert.match(none.call('lead').stderr, /No role leads here\.[^]*"hands-to: builder, reviewer"/);
  assert.equal(none.call('lead').status, 2);
  const two = led({ after() {} }, { files: chief });
  assert.match(two.call('lead').stderr, /Several roles lead here\. Name one: openfactory lead chief, openfactory lead lead/);
  assert.match(two.good('lead', 'chief'), /^You are the chief of this project/);
  assert.match(two.call('lead', 'writer').stderr, /writer is no role that leads/);
  assert.match(two.call('lead', 'a', 'b').stderr, /For a folder called lead: \.\/lead/);
  assert.match(two.call('start', 'reader').stderr, /reader/);
});

test('what the person decides is refused in a step, goes through a chat only where the AI asks them first, and is theirs to type', () => {
  const r = led({ after() {} }, { files: { 'factory/workflows/weekly.md': PAGE.replace('name: Page', 'name: Weekly\nevery: Monday 08:00\nuntil: 10:00\nat most: 60 minutes') } });
  const onList = (w) => r.good('task', w, '--workflow', 'page').trim().split(': ')[1];
  const [a, b, c, d] = ['one', 'two', 'three', 'four'].map((w) => { const id = onList(w); put(r, id, { step: 'write', role: 'writer', ask: 'Which?' }); return id; });
  const theirs = [['answer', shortOf(a), 'the green one'], ['run', '--on', b, '--answer', 'the red one'], ['run', '--on', c, '--next', 'end'], ['run', '--on', d, '--say', 'be short'], ['allow', 'w'], ['board', 'on'], ['schedule', 'on', 'weekly'], ['rules', '--write']];
  const as = (more, args) => spawnSync(process.execPath, [CLI, ...args], { cwd: r.dir, encoding: 'utf8', env: { ...r.env, ...more } });
  const all = () => fs.readdirSync(r.home, { recursive: true }).filter((f) => !/heard|calm/.test(String(f))).sort();
  const chat = (asks, cli = fs.realpathSync.native(CLI)) => ({ OPENFACTORY_ROLE: 'lead', OPENFACTORY_LEAD: JSON.stringify({ asks, cli, was: {} }) });
  const before = all();
  for (const args of theirs) {
    const inStep = as({ OPENFACTORY_ROLE: 'writer' }, args);
    assert.equal(inStep.status, 2, args.join(' '));
    assert.match(inStep.stderr, /This is the person's to say, and never an agent's in a step \(you work as writer\)/);
    const inChat = as(chat(false), args);
    assert.equal(inChat.status, 2, args.join(' '));
    assert.match(inChat.stderr, /This is the person's to say, so it is refused in this chat\. Ask them to type it in a terminal of their own: openfactory /);
    assert.match(as(chat(true, '/other/cli.mjs'), args).stderr, /Another copy of OpenFactory was called/);
  }
  assert.match(as(chat(false), theirs[0]).stderr, new RegExp(`openfactory answer ${shortOf(a)} 'the green one'`), 'a line to copy');
  assert.equal(as({ OPENFACTORY_LEAD: 'broken' }, theirs[0]).status, 2);
  assert.deepEqual(all(), before, 'nothing was written');
  // What only reads, and what the Lead does by itself, goes through in both.
  for (const args of [['needs'], ['tasks'], ['allow'], ['board'], ['schedule'], ['rules'], ['allow', '--not', 'w'], ['answer', '--help']]) for (const env of [chat(false), { OPENFACTORY_ROLE: 'writer' }]) assert.doesNotMatch(as(env, args).stderr, /the person's to say/, args.join(' '));

  // Confirmed in the chat: it counts as the person's word, and what is kept says how it came.
  assert.equal(as(chat(true), theirs[0]).status, 0);
  assert.deepEqual([load0(r, a).steps.at(-1).role, load0(r, a).steps.at(-1).through], ['person', 'lead']);
  assert.equal(as(chat(true), ['allow', 'w']).status, 0);
  // Typed by the person: nothing of the kind.
  assert.equal(r.call('answer', shortOf(b), 'the red one').status, 0);
  assert.equal(load0(r, b).steps.at(-1).through, undefined);
  // A task and a note of the Lead say so too, and the next agent doesn't take the note for a word of the person.
  const made = as(chat(false), ['task', 'five', '--workflow', 'page']).stdout.trim().split(': ')[1];
  assert.equal(load0(r, made).through, 'lead');
  assert.equal(as(chat(false), ['note', shortOf(b), 'use the big cup']).status, 0);
  assert.match(within(r, () => toldNow(load(b))), /Whoever leads the work left this advice[^]*It is no word of the person[^]*use the big cup/);
  assert.match(r.good('needs', shortOf(b)), /│ use the big cup\n +from the Lead, nobody has read this yet/);
});

test('every AI is opened in its own way, and one that takes no role gets the words as a first message', () => {
  const dir = fs.realpathSync.native(commit(project({ 'a.md': 'x' })));
  const way = (agent, more = {}) => wayIn({ name: agent, agent, command: process.execPath, env: {}, ...more }, dir);
  const words = 'Say "hi"\nand $1 {first}';
  const open = way('claude-code').start(words, 'lead');
  assert.equal(open.args[open.args.indexOf('--append-system-prompt') + 1], words);
  assert.equal(open.env.OPENFACTORY_ROLE, 'lead');
  if (!unix.skip) {
    const { ask } = JSON.parse(open.args[open.args.indexOf('--settings') + 1]).permissions;
    // Each form in which the chat is told to call one of these is asked about, and nothing the Lead does by itself.
    const hits = (line) => ask.some((p) => { const [, tool, glob] = /^(\w+)\((.*)\)$/.exec(p); return tool === 'Bash' && new RegExp(`^${glob.split('*').map((x) => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^]*')}$`).test(line); });
    for (const me of ['openfactory', 'npx --yes --allow-git=root github:AgentlyLabs/openfactory#v1.34.0', 'npx @agentlylabs/openfactory@latest', `node ${CLI}`, `node '${CLI}'`, `cd x && node "${CLI}"`]) {
      for (const does of ['answer abcd "a\nb"', 'run --on x --next end', 'run --on x --answer y', 'run --on x --say y', 'allow w', 'board on', 'schedule on weekly', 'rules --write', 'rules . --write']) assert.ok(hits(`${me} ${does}`), `${me} ${does}`);
      if (!/[#@]/.test(me)) assert.ok(!hits(`${me} task "the answer is no"`) && !hits(`${me} note abcd "the board on the wall"`), me);
      for (const does of ['needs', 'tasks', 'task "the page" --workflow page', 'note abcd "the wall"', 'start writer --count 2', 'stop all', 'schedule', 'board']) assert.ok(!hits(`${me} ${does}`), `${me} ${does}`);
    }
    assert.equal(way('claude-code').asks, true);
  }
  const codex = way('codex');
  assert.deepEqual([codex.asks, codex.plain], [false, false]);
  assert.ok(codex.start(words, 'lead').args.includes(`developer_instructions=${JSON.stringify(words)}`));
  const plain = way('gemini-cli');
  assert.deepEqual([plain.asks, plain.plain, plain.start(words, 'lead').args.at(-1).startsWith(words)], [false, true, true]);
  assert.equal(way('opencode'), null);
  assert.equal(wayIn({ name: 'mine', command: 'x', env: {} }, dir), null);
  for (const a of AGENTS.filter((x) => x.lead)) assert.ok(a.lead.open.some((x) => /\{(words|quoted)\}/.test(x)), a.id);
});

test('openfactory lead opens the AI of the person in the project, and its account stays in the chat', unix, () => {
  const r = led({ after() {} });
  const id = r.add('a page on tea');
  put(r, id, { step: 'write', role: 'writer', ask: 'Which tea?' });
  // Stands in for Claude Code: it keeps how it was opened, and answers through the chat, as if the person had confirmed it.
  const fake = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ai-')), 'fake.mjs'); // no account is asked with a program in the home of ours
  fs.writeFileSync(fake, `#!${process.execPath}\nimport fs from 'node:fs';import {spawnSync} from 'node:child_process';const a=process.argv.slice(2);if(!a.includes('--append-system-prompt')){fs.appendFileSync(${JSON.stringify(path.join(r.home, 'asked'))},JSON.stringify(a.join(' '))+'\\n');console.log(a.includes('/usage')?JSON.stringify({result:'Current session: 10% used'}):JSON.stringify({loggedIn:true}));process.exit(0);}
const call=(...x)=>spawnSync(process.execPath,[${JSON.stringify(CLI)},...x],{encoding:'utf8',input:''});const s=call('answer','${shortOf(id)}','green');
fs.writeFileSync(${JSON.stringify(path.join(r.home, 'opened'))},JSON.stringify({a,cwd:process.cwd(),role:process.env.OPENFACTORY_ROLE,mine:process.env.MY_PLAN,status:s.status,err:s.stderr}));if(process.env.FAKE_CLOSES)call('answer',process.env.FAKE_CLOSES,'--next','end');process.exit(Number(process.env.FAKE_ENDS??0));`, { mode: 0o755 });
  fs.writeFileSync(path.join(r.home, 'workers.json'), JSON.stringify({ workers: [{ name: 'mine', agent: 'claude-code', command: fake, env: { MY_PLAN: 'two' } }, { name: 'odd', command: process.execPath, run: { builder: ['{task}'], reviewer: ['{task}'] } }] }));
  const tty = `data:text/javascript,${encodeURIComponent("if(process.argv[2]==='lead')for(const x of ['stdin','stdout'])process[x].isTTY=true;")}`;
  const open = (more, ...args) => spawnSync(process.execPath, ['--import', tty, CLI, 'lead', ...args], { cwd: r.dir, encoding: 'utf8', env: { ...r.env, ...more }, input: '' });
  // Nobody chose an AI yet, so the accounts are asked, and each of them once: that can take half a minute.
  const failed = open({ FAKE_ENDS: '3' });
  assert.equal(failed.status, 3, failed.stderr);
  assert.equal(said(r, 'asked').filter((x) => x.includes('/usage')).length, 1);
  assert.ok(!fs.existsSync(path.join(r.home, 'lead')), 'one that broke off at once is no opening');
  const o = JSON.parse(fs.readFileSync(path.join(r.home, 'opened'), 'utf8'));
  assert.deepEqual([o.cwd, o.role, o.mine, o.status], [fs.realpathSync.native(r.dir), 'lead', 'two', 0], o.err);
  assert.match(o.a[o.a.indexOf('--append-system-prompt') + 1], /Which tea\?[^]*they are asked to confirm it before it runs/);
  assert.equal(load0(r, id).steps.at(-1).through, 'lead');
  assert.equal(open({}, '--with', 'mine').status, 0);
  assert.equal(fs.readdirSync(path.join(r.home, 'lead')).length, 1);
  assert.match(r.good('lead'), /What ended since they opened this last/);
  assert.equal(open({}).status, 0, 'the one they used last');
  // What ends while the chat is open was not in what it began with, so the next one still says it.
  const late = r.add('a page on late tea');
  put(r, late, { step: 'read', role: 'editor', next: 'publish' });
  assert.equal(open({ FAKE_CLOSES: shortOf(late) }).status, 0);
  assert.equal(load0(r, late).steps.at(-1)?.next, 'end');
  assert.match(r.good('lead').split('## What ended since')[1].split('\n## ')[0], /a page on late tea/);
  const odd = open({}, '--with', 'odd');
  assert.equal(odd.status, 2);
  assert.match(odd.stderr, /odd can't be opened with a role[^]*tell it: Run "openfactory lead"|odd can't be opened with a role[^]*tell it: Run "[^"]* lead"/);
  assert.match(open({}, '--with', 'nobody').stderr, /No worker nobody\. There are: mine, odd/);
});

test('a stuck task goes on after one advice, and everywhere it says so', unix, async (t) => {
  const r = led(t, { writer, editor: leads("console.log('It has no cup.\\n**Again:** use the small cup of `TEA_CUPS`**')") });
  const id = r.add('a page on tea');
  for (const x of ['writer', 'editor', 'lead']) r.good('start', x);
  await until(() => need(r, id)?.kind === 'yes');
  assert.deepEqual(load0(r, id).steps.map((s) => [s.step, s.role, s.ok, s.next ?? null]), [['write', 'writer', false, null], ['write', 'lead', true, 'write'], ['write', 'writer', true, 'read'], ['read', 'editor', true, 'publish']]);
  const [asked] = said(r, 'asked');
  assert.match(asked, /The step "1\. Write" of this task got stuck: [^]*did not say which step comes next[^]*a page on tea[^]*Again: <one sentence/);
  assert.match(said(r, 'told')[1], /Whoever leads the work left this advice[^]*It is no word of the person[^]*use the small cup/);
  assert.ok(!said(r, 'told')[1].includes('the person left these words'));
  assert.deepEqual(need(r, id).led, [{ says: 'Done again by the Lead, once', words: 'use the small cup of `TEA_CUPS`' }]);
  for (const args of [['needs'], ['tasks'], ['needs', shortOf(id)]]) assert.match(r.good(...args), /Done again by the Lead, once:\s+(│ )?use the small cup/, args.join(' '));
  const page = JSON.stringify(taskLine(within(r, () => taskOf(load(id)))));
  assert.match(page, /What the Lead did[^]*Done again by the Lead, once: use the small cup/);
  assert.match(page, /A look at Write/);
  // The yes is the person's, whatever the Lead's place does.
  await idle(r, id, 1);
  assert.equal(r.places().find((p) => p.role === 'lead').name, 'lead-1');
});

test('a task that is done still says what the Lead did for it', unix, async (t) => {
  const page = PAGE.replace(/## 2[^]*/, '- Next: end\n');
  const r = led(t, { writer: writer.replaceAll('Next: read', 'Next: end'), editor: leads("console.log('Again: use the small cup')"), files: { 'factory/workflows/page.md': page } });
  const id = r.add('a page on tea');
  r.good('start', 'writer'); r.good('start', 'lead');
  await until(() => r.task(id).state === 'done');
  assert.match(r.good('needs', shortOf(id)), /Done again by the Lead, once:\s+│ use the small cup/);
});

test('one that stays stuck is done again twice, then it waits, until a word of the person', unix, async (t) => {
  const r = led(t, { writer: writer.replaceAll('small cup', 'kettle'), editor: leads("console.log('Looked.\\nAgain: try way '+(1+(told.match(/try way/g)||[]).length))") });
  const id = r.add('a page on tea');
  r.good('start', 'writer'); r.good('start', 'lead');
  await idle(r, id, 2);
  assert.deepEqual(need(r, id).led.map((x) => x.says), ['Done again by the Lead, twice']);
  assert.match(said(r, 'asked')[1], /with this advice, and got stuck again:\n- try way 1/);
  assert.equal(r.steps(id).length, 5);
  assert.equal(need(r, id).kind, 'stuck');
  // The person has it done again, and it is stuck once more: from here on two looks are open again.
  r.good('answer', shortOf(id), 'think of the cup');
  await idle(r, id, 4);
  assert.deepEqual(load0(r, id).steps.map((s) => s.role), ['writer', 'lead', 'writer', 'lead', 'writer', 'person', 'writer', 'lead', 'writer', 'lead', 'writer']);
});

test('what it leaves stays with the person, with what it found out', unix, async (t) => {
  const r = led(t, { writer, editor: leads("console.log('The shop is shut.\\nIt opens on Monday.\\nLeave: a key for the shop is missing')") });
  const id = r.add('a page on tea');
  r.good('start', 'writer'); r.good('start', 'lead');
  await idle(r, id, 1);
  assert.deepEqual(need(r, id).led, [{ says: 'The Lead looked at it and leaves it to you', words: 'a key for the shop is missing', found: 'The shop is shut. It opens on Monday.' }]);
  assert.match(r.good('needs', shortOf(id)), /What the Lead did\n[^]*What it found out:\n +│ The shop is shut\.\n +│ It opens on Monday\./);
  assert.match(need(r, id).asked, /did not say which step comes next/, 'the reason is still the reason');
  assert.ok(!within(r, () => taskOf(load(id))).steps[1].said.some((l) => /^leave:/i.test(l)));
  r.good('answer', shortOf(id), 'use the small cup');
  await until(() => load0(r, id).steps.at(-1).next === 'read');
});

test('a question, a yes, a refused file and what the person stopped are no matter for the place of whoever leads', unix, async (t) => {
  const rule = '---\nname: Notes\ndoes: keeps notes\nkind: rule\n---\n# Notes\n\nThey stay.\n\n## Refuses\n- Edit: notes/**\n';
  const js = "if(told.includes('ask me'))console.log('Open\\nAsk: Which tea?');else if(told.includes('the notes')){fs.mkdirSync('notes',{recursive:true});fs.writeFileSync('notes/a','x');console.log('Did\\nNext: read')}else{" + WRITE + '}';
  const r = led(t, { writer: js, editor: leads("console.log('Again: go on')"), files: { 'factory/extensions/notes.md': rule } });
  const [ask, file, yes] = ['ask me', 'the notes', 'a plain page'].map(r.add);
  r.good('start', 'writer'); r.good('start', 'editor'); r.good('start', 'lead');
  await until(() => [ask, file, yes].every((id) => r.task(id).state === 'needs you'));
  assert.deepEqual([ask, file, yes].map((id) => need(r, id).kind), ['question', 'stuck', 'yes']);
  assert.ok(load0(r, file).steps.at(-1).refused);
  await wait(1500);
  assert.deepEqual(said(r, 'asked'), []);
  // By hand: a task on no list, and one the person stopped.
  const it = (steps, more = {}) => within(r, () => { const run = { ...load(file), steps, ...more }; return toLookAt(run, standsAt(run)); });
  const stuck = { n: 1, step: 'write', role: 'writer', worker: 'w', ok: false, why: 'lost', began: new Date().toISOString(), seconds: 1 };
  assert.equal(it([stuck])?.step.id, 'write');
  assert.equal(it([{ ...stuck, told: true }]), null);
  assert.equal(it([stuck], { listed: undefined }), null);
});

test('two places of whoever leads look at one stuck task once', unix, async (t) => {
  const r = led(t, { writer: writer.replaceAll('small cup', 'kettle'), editor: leads("setTimeout(()=>console.log('Leave: it needs a kettle'),900)") });
  const id = r.add('a page on tea');
  r.good('start', 'lead', '--count', '2');
  await until(() => r.places().filter((p) => p.role === 'lead' && p.state === 'waiting').length === 2);
  r.good('start', 'writer');
  await until(() => said(r, 'asked').length > 0 && load0(r, id).steps.at(-1).leaves);
  await wait(1000);
  assert.equal(said(r, 'asked').length, 1);
  assert.equal(load0(r, id).steps.filter((s) => s.leads).length, 1);
});

test('advice of an agent that changed a file does not count, and the file is no part of the next step unseen', unix, async (t) => {
  const r = led(t, { writer, editor: leads("fs.writeFileSync('mine.txt','x');console.log('Again: use the small cup')") });
  const id = r.add('a page on tea');
  r.good('start', 'writer'); r.good('start', 'lead');
  await idle(r, id, 1);
  assert.equal(said(r, 'told').length, 1, 'the step was not done again');
  const [x] = need(r, id).led;
  assert.equal(x.says, 'The Lead looked at it without a result');
  assert.match(x.words, /^It changed files, so its advice does not count/);
});

test('a project and a task of 1.31.0 go on as they are', unix, async (t) => {
  // The page of the Lead as 1.31.0 wrote it.
  const page = '---\nname: Lead\ndoes: leads the work and edits no code\nnever: edits code, or reviews\nuse: Start it with "claude --agent lead"\nedits: no\nhands-to: writer, editor\n---\n# Lead\n\nYou talk with the person.\n\nHand each task to a builder, and each finished change to a reviewer that didn\'t build it.\n';
  const r = rig(t, { writer, editor: leads("console.log('Again: use the small cup')"), files: { 'factory/roles/lead.md': page } });
  assert.equal(leadOf(factoryOf(r.dir).roles).id, 'lead');
  assert.match(r.good('lead'), /Agents that build or review are started by the places, and not by you, whatever an older page of your role says/);
  // A step that got stuck before there was a place for whoever leads: one that is started later takes it up.
  const id = r.add('a page on tea');
  r.good('start', 'writer');
  await until(() => need(r, id)?.kind === 'stuck');
  assert.equal(need(r, id).led, undefined);
  for (const x of ['editor', 'lead']) r.good('start', x);
  await until(() => need(r, id)?.kind === 'yes');
  assert.equal(said(r, 'asked').length, 1);
});

test('after a look the words of the person still reach the agent, and the one that looks', unix, async (t) => {
  const r = led(t, { writer: writer.replaceAll('small cup', 'kettle'), editor: leads("console.log('Again: go on')") });
  const id = r.add('a page on tea');
  r.good('start', 'writer');
  await until(() => need(r, id)?.kind === 'stuck');
  r.good('answer', shortOf(id), 'never use sugar');
  await until(() => said(r, 'told').length === 2 && need(r, id)?.kind === 'stuck');
  r.good('start', 'lead');
  await idle(r, id, 2);
  assert.deepEqual(said(r, 'told').map((x) => x.includes('never use sugar')), [false, true, true, true]);
  assert.deepEqual(said(r, 'asked').map((x) => x.includes('never use sugar')), [true, true]);
});

test('a look the person stopped does not begin again until they say something, and one that ended with its place does', unix, async (t) => {
  const r = led(t, { writer: writer.replaceAll('small cup', 'kettle'), editor: leads(STAY) });
  const id = r.add('a page on tea');
  const looking = (n) => until(() => said(r, 'asked').length === n && load0(r, id).steps.at(-1).running);
  r.good('start', 'writer'); r.good('start', 'lead');
  await looking(1);
  r.good('stop', 'lead-1');
  await until(() => !load0(r, id).steps.at(-1).running);
  r.good('restart', 'lead-1');
  await looking(2);
  within(r, () => { const run = load(id); stopStep(run, run.steps.at(-1)); }); // what "Stop it" on the screen does
  await idle(r, id, 2);
  r.good('answer', shortOf(id), 'think of the cup');
  await looking(3);
});

test('advice is for its own step, and an answer confirmed in the chat is a word of the person, also before the first step', () => {
  const r = led({ after() {} });
  const id = r.add('a page on tea');
  const look = { step: 'write', role: 'lead', leads: true, next: 'write', advice: 'end with the line' };
  const stuck = { step: 'write', role: 'writer', ok: false, why: 'lost' };
  put(r, id, stuck, look, stuck);
  const told = () => within(r, () => toldNow(load(id)));
  assert.match(told(), /end with the line/);
  r.good('answer', shortOf(id), '--next', 'read');
  assert.equal(told(), '', 'sent on to another step');

  // Only a look hides its last line, which stands with it already.
  put(r, id, { step: 'read', role: 'editor', reads: true, next: 'publish', handover: 'Leave: the cup as it is\nNext: publish' });
  assert.deepEqual(within(r, () => taskOf(load(id))).steps.at(-1).said, ['Leave: the cup as it is']);

  // Its card or its folder failed, so it waits for the person and was not begun.
  const early = r.add('a page on milk');
  const order = path.join(r.home, 'order');
  fs.writeFileSync(path.join(order, `${fs.readdirSync(order).length + 1}.json`), JSON.stringify({ does: 'stuck', id: early, project: load0(r, early).project, why: 'no folder', at: new Date().toISOString() }));
  const chat = { OPENFACTORY_ROLE: 'lead', OPENFACTORY_LEAD: JSON.stringify({ asks: true, cli: fs.realpathSync.native(CLI), was: {} }) };
  const s = spawnSync(process.execPath, [CLI, 'answer', shortOf(early), 'use oat milk'], { cwd: r.dir, encoding: 'utf8', env: { ...r.env, ...chat } });
  assert.equal(s.status, 0, s.stderr);
  assert.match(within(r, () => toldNow(load(early))), /the person left these words[^]*use oat milk/);
  assert.equal(load0(r, early).notes[0].confirmed, 'lead', 'what is kept says how it came');
});

test('a look of the Lead is no review, so another one than who built still reads the work', () => {
  const r = led({ after() {} });
  const file = path.join(r.home, 'workers.json');
  const { workers: [w] } = JSON.parse(fs.readFileSync(file, 'utf8'));
  fs.writeFileSync(file, JSON.stringify({ workers: ['a', 'b'].map((name) => ({ ...w, name })) }));
  const id = r.add('a page on tea');
  const step = { step: 'write', role: 'writer', worker: 'b', reads: false };
  put(r, id, { ...step, ok: false, why: 'did not say which step comes next' }, { ...step, role: 'lead', reads: true, leads: true, next: 'write', advice: 'use the small cup' }, { ...step, next: 'read' });
  assert.match(r.call('run', '--on', id).stderr, /Read: a as editor/);
});
