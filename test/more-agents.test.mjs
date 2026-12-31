// Grok Build, OpenCode and Antigravity CLI: what they report becomes the same steps, and what they say of a plan the same limits. Stand-ins speak for the
// programs, in the words of their own documentation.
import './tmp.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { waitFor } from './wait.mjs';

const top = fs.mkdtempSync(path.join(os.tmpdir(), 'of-more-'));
process.env.OPENFACTORY_HOME = path.join(top, 'of');
const { answerOf, canAlone, canChat, chatOf, newChatIn, send } = await import('../src/chats.mjs');
const { askAccount, fromBilling, fromGroups, kinds, openWith } = await import('../src/accounts.mjs');
const { AGENTS } = await import('../src/agents.mjs');
const { mayWords } = await import('../src/who.mjs');
const lines = (...l) => l.map((x) => JSON.stringify(x)).join('\n');
const DIFF = { kind: 'diff', file: 'a.css', minus: ['white'], plus: ['black'] };

test('every agent with a chat of its own can chat inside the screen', () => {
  assert.deepEqual(AGENTS.filter((a) => canChat(a.id)).map((a) => a.id), ['antigravity', 'claude-code', 'codex', 'grok-build', 'kiro-cli', 'opencode']);
});

test('Grok Build: words in pieces, a changed file and a failed command', () => {
  const said = [{ type: 'thought', data: 'hm' }, { type: 'text', data: 'I look ' }, { type: 'text', data: 'first.' },
    { type: 'tool_call', toolCallId: '1', toolName: 'search_replace', status: 'in_progress', rawInput: { file_path: '/p/a.css', old_string: 'white', new_string: 'black' } },
    { type: 'tool_call_update', toolCallId: '1', status: 'completed' }, { type: 'tool_call', toolCallId: '2', toolName: 'run_terminal_command', rawInput: { command: 'npm test' } }, { type: 'tool_call_update', toolCallId: '2', status: 'failed' }, { type: 'text', data: 'Done.' }];
  const now = answerOf('grok-build', lines(...said), '/p');
  assert.deepEqual([now.done, now.live], [false, 'Done.']);
  const end = answerOf('grok-build', lines(...said, { type: 'end', stopReason: 'end_turn', sessionId: 's1' }), '/p');
  assert.deepEqual(end.items, [{ kind: 'text', text: 'I look first.' }, { ...DIFF, id: '1', state: 'done' }, { kind: 'did', what: 'npm test', id: '2', state: 'failed' }, { kind: 'text', text: 'Done.' }]);
  assert.deepEqual([end.session, end.done, end.live, end.error], ['s1', true, '', null]);
  assert.equal(answerOf('grok-build', lines({ type: 'error', message: 'No plan' })).error, 'No plan');
});

test('OpenCode: it is done at the last step only, and an error keeps its words', () => {
  const said = [{ type: 'step_start', sessionID: 'ses_1', part: {} }, { type: 'tool_use', sessionID: 'ses_1', part: { callID: 'c', tool: 'edit', state: { status: 'completed', input: { filePath: '/p/a.css', oldString: 'white', newString: 'black' } } } }, { type: 'step_finish', sessionID: 'ses_1', part: { reason: 'tool-calls' } }];
  assert.equal(answerOf('opencode', lines(...said), '/p').done, false);
  const end = answerOf('opencode', lines(...said, { type: 'text', part: { text: 'Black now.' } }, { type: 'step_finish', part: { reason: 'stop' } }), '/p');
  assert.deepEqual([end.items, end.session, end.done], [[{ ...DIFF, id: 'c', state: 'done' }, { kind: 'text', text: 'Black now.' }], 'ses_1', true]);
  assert.equal(answerOf('opencode', lines({ type: 'error', error: { name: 'ProviderAuthError', data: { message: 'Sign in first' } } })).error, 'Sign in first');
});

// Cut down from what kiro-cli 3.14.0 wrote with --v3 on 2026-12-31, in projects made for it.
const kiro = (update) => ({ type: 'sessionUpdate', data: { sessionId: 'sess_1', update } });
const kiroSays = (text) => kiro({ sessionUpdate: 'agent_message_chunk', content: { type: 'text', text } });
const kiroEnds = { type: 'runFinished', data: { sessionId: 'sess_1', status: 'success', stopReason: 'end_turn', finalText: 'Done.', finalTextTruncated: false } };

test('Kiro CLI: words in pieces, a file it read and changed, and one step for each call', () => {
  const css = '/p/a.css';
  const said = [{ type: 'runStarted', data: { payloadSchema: 'acp', acpProtocolVersion: 1, engine: 'v3' } }, { type: 'sandboxStatus', data: { sessionId: 'sess_1', status: 'disabled' } }, kiroSays('I look '), kiroSays('first.'),
    kiro({ sessionUpdate: 'tool_call', toolCallId: 't1', title: 'Read File', kind: 'read', rawInput: { path: css, offset: null, limit: null } }), kiro({ sessionUpdate: 'tool_call_update', toolCallId: 't1', status: 'in_progress', rawInput: { path: css } }),
    kiro({ sessionUpdate: 'tool_call_update', toolCallId: 't1', status: 'completed', title: 'Read File', rawInput: { path: css }, rawOutput: { message: 'body { color: white }' } }),
    kiro({ sessionUpdate: 'tool_call', toolCallId: 't2', title: 'Replace in File', kind: 'edit', status: 'in_progress', rawInput: { path: css, oldStr: 'white', newStr: 'black' } }), kiro({ sessionUpdate: 'tool_call_update', toolCallId: 't2', status: 'pending', content: [{ type: 'diff', path: '', oldText: '', newText: '' }] }),
    kiro({ sessionUpdate: 'session_info_update', _meta: { kiro: { pendingInteraction: { toolCallId: 't2', question: 'Replace in File' } } } }), kiro({ sessionUpdate: 'tool_call_update', toolCallId: 't2', status: 'completed', title: 'Replace in File', rawInput: { path: css, oldStr: 'white', newStr: 'black', replace_all: false } }), kiroSays('Do'), kiroSays('ne.')];
  const now = answerOf('kiro-cli', lines(...said), '/p');
  assert.deepEqual([now.done, now.live, now.session], [false, 'Done.', 'sess_1']);
  const end = answerOf('kiro-cli', lines(...said, kiroEnds), '/p');
  assert.deepEqual(end.items, [{ kind: 'text', text: 'I look first.' }, { kind: 'did', what: 'Read a.css', id: 't1', state: 'done' }, { ...DIFF, id: 't2', state: 'done' }, { kind: 'text', text: 'Done.' }]);
  assert.deepEqual([end.done, end.live, end.error], [true, '', null]);
});

test('Kiro CLI: a new file, a command it was not allowed, and a skill', () => {
  const end = answerOf('kiro-cli', lines(kiro({ sessionUpdate: 'tool_call', toolCallId: 't1', title: 'Write File', kind: 'edit', rawInput: { path: '/p/b.txt', text: 'hi' } }), kiro({ sessionUpdate: 'tool_call_update', toolCallId: 't1', status: 'completed' }),
    kiro({ sessionUpdate: 'tool_call', toolCallId: 't2', title: 'Create made.txt', kind: 'execute', rawInput: { command: 'touch made.txt', description: 'Create made.txt' } }), kiro({ sessionUpdate: 'tool_call_update', toolCallId: 't2', status: 'failed', rawOutput: { message: 'The user rejected this tool call' } }),
    kiro({ sessionUpdate: 'tool_call', toolCallId: 't3', title: 'Load skill: codeword', rawInput: { id: 'skill::codeword' } }), kiro({ sessionUpdate: 'tool_call_update', toolCallId: 't3', status: 'completed' }), kiroEnds), '/p');
  assert.deepEqual(end.items, [{ kind: 'diff', file: 'b.txt', minus: [], plus: ['hi'], id: 't1', state: 'done' }, { kind: 'did', what: 'Create made.txt', id: 't2', state: 'failed' }, { kind: 'did', what: 'Load skill: codeword', id: 't3', state: 'done' }]);
});

test('Kiro CLI: a command that a hook refused is shown, and what a helper of its own says is not its answer', () => {
  const helper = { _meta: { kiro: { agentSubtaskId: 'h1' } } };
  assert.deepEqual(answerOf('kiro-cli', lines(kiro({ sessionUpdate: 'tool_call_update', toolCallId: 't1', status: 'failed', title: 'Run Command', rawInput: { command: 'git push' } }), kiroEnds)).items.map((i) => i.what), ['git push']); // no description, so the command itself
  const end = answerOf('kiro-cli', lines(kiroSays('Step 1'), kiro({ sessionUpdate: 'tool_call_update', toolCallId: 't1', status: 'failed', title: 'Run Command', rawInput: { command: 'touch no.txt', description: 'touch no.txt' } }), kiroSays('It was blocked.'),
    kiro({ sessionUpdate: 'tool_call', toolCallId: 't2', title: 'Sub-agent: general-task-execution', rawInput: { name: 'general-task-execution', prompt: 'Read a.txt' }, ...helper }), kiro({ sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: 'The file says hi' }, ...helper }), kiro({ sessionUpdate: 'tool_call_update', toolCallId: 't2', status: 'completed', ...helper }), kiroSays('Done.'), kiroEnds), '/p');
  assert.deepEqual(end.items, [{ kind: 'text', text: 'Step 1' }, { kind: 'did', what: 'touch no.txt', id: 't1', state: 'failed' }, { kind: 'text', text: 'It was blocked.' }, { kind: 'did', what: 'Sub-agent: general-task-execution', id: 't2', state: 'done' }, { kind: 'text', text: 'Done.' }]);
});

test('Kiro CLI: an end that failed keeps its words, and one without an end is not done', () => {
  const wrong = (message, sessionId = null) => ({ type: 'runError', data: { sessionId, stage: 'init', message } });
  const gone = answerOf('kiro-cli', lines(wrong("Session '0' not found")));
  assert.deepEqual([gone.error, gone.session, gone.done], ["Session '0' not found", null, false]);
  const cut = answerOf('kiro-cli', lines(kiroSays('A mill'), wrong('the run was ended by a signal', 'sess_1')));
  assert.deepEqual([cut.items, cut.error, cut.session, cut.done], [[{ kind: 'text', text: 'A mill' }], 'the run was ended by a signal', 'sess_1', false]);
  assert.equal(answerOf('kiro-cli', lines(kiroSays('A mill'))).done, false);
  assert.equal(answerOf('kiro-cli', lines({ ...kiroEnds, data: { ...kiroEnds.data, stopReason: 'refusal' } })).error, 'It declined to answer');
  assert.equal(answerOf('kiro-cli', lines({ ...kiroEnds, data: { ...kiroEnds.data, stopReason: 'cancelled' } })).error, 'It was stopped');
  assert.equal(answerOf('kiro-cli', lines(kiroSays('A'), wrong('gone'))).session, 'sess_1');
  for (const stopReason of ['end_turn', 'constructor', '__proto__', 7, null]) assert.equal(answerOf('kiro-cli', lines({ ...kiroEnds, data: { ...kiroEnds.data, stopReason } })).error, null);
});

test('Kiro CLI: always its newer engine, and an ordinary chat allows no tool that changes something', () => {
  const { ask, open: first } = AGENTS.find((a) => a.id === 'kiro-cli').chat;
  assert.deepEqual([ask.last, first], [['--output-format', 'stream-json'], ['chat', '--v3']]);
  for (const way of [ask.first, ask.next, ask.alone.first, ask.alone.next]) assert.ok(way.includes('--v3'));
  for (const way of [ask.first, ask.next]) assert.deepEqual(way.filter((x) => /trust/.test(x)), ['--trust-tools=disclose_context']);
  assert.equal(mayWords('kiro-cli', false), "by its own rules, can't ask");
  assert.equal(mayWords('kiro-cli', true), 'approves everything');
});

test('Antigravity: pieces of an answer, a command, and an end that failed', () => {
  const step = (n, step_type, state, more) => ({ event: 'step_update', step_update: { conversation_id: 'c1', step_index: n, step_type, state, ...more } });
  const said = [{ event: 'init', conversation_id: 'c1', init: {} }, step(0, 'user_input', 'DONE'), step(1, 'tool', 'ACTIVE', { tool_name: 'run_command', tool_info: { parameters: { CommandLine: 'ls' } } }), step(1, 'tool', 'DONE', { tool_name: 'run_command', tool_info: { parameters: { CommandLine: 'ls' } } }), step(2, 'agent_response', 'ACTIVE', { text_delta: 'app' })];
  assert.equal(answerOf('antigravity', lines(...said)).live, 'app');
  const end = answerOf('antigravity', lines(...said, step(2, 'agent_response', 'DONE', { text_delta: 'le\n' }), { event: 'result', result: { status: 'SUCCESS', response: 'apple\n' } }));
  assert.deepEqual([end.items, end.session, end.done, end.error], [[{ kind: 'did', what: 'ls', id: 's1', state: 'done' }, { kind: 'text', text: 'apple' }], 'c1', true, null]);
  assert.equal(answerOf('antigravity', lines({ event: 'result', result: { status: 'ERROR', error: 'No quota' } })).error, 'No quota');
});

test('Antigravity: an answer the person stopped counts as stopped, although it reports an end itself', () => {
  const id = newChatIn(top, 'stop me', new Date(Date.now() + 60_000));
  const dir = path.join(process.env.OPENFACTORY_HOME, 'chats', id);
  fs.writeFileSync(path.join(dir, '1.json'), JSON.stringify({ text: 'stop me', account: 'antigravity', agent: 'antigravity', began: new Date(Date.now() - 60_000).toISOString() }));
  // What agy 1.6.4 wrote when it was stopped while it still waited for a tool server.
  fs.writeFileSync(path.join(dir, '1.out'), lines({ event: 'init', conversation_id: 'c1', init: {} }, { event: 'result', result: { conversation_id: 'c1', status: 'ERROR', response: '', error: 'interrupted', num_turns: 0, finished_reason: 'interrupted' } }));
  const last = () => { const t = chatOf(id).turns[0]; return [t.running, t.stopped, t.error, t.fault]; };
  assert.deepEqual(last(), [false, false, 'interrupted', 'interrupted']);
  fs.writeFileSync(path.join(dir, '1.stop'), '');
  assert.deepEqual(last(), [false, true, 'You stopped it', 'interrupted']);
});

test('what is left becomes what is used, and other models keep their own limit', () => {
  const limits = fromGroups({ command: { data: { groups: [{ buckets: [{ window: '5h', remaining_fraction: 0.25, reset_time: '2026-12-26T20:00:00Z' }, { window: 'weekly', remaining_fraction: 1, reset_time: '1970-01-01T00:00:00Z' }] }, { name: 'Claude', buckets: [{ window: 'weekly', remaining_fraction: 0 }] }] } } });
  assert.deepEqual(limits, [{ title: 'Now, 5 hours', used: 75, resets: '2026-12-26T20:00:00.000Z', main: true }, { title: 'This week', used: 0, resets: null, main: true }, { title: 'This week, Claude', used: 100, resets: null, main: false }]);
  assert.deepEqual(fromBilling({ subscription_tier: 'SuperGrok', config: { creditUsagePercent: 41.6, currentPeriod: { start: '2026-12-21T00:00:00Z', end: '2026-12-28T00:00:00Z' } } }), { plan: 'SuperGrok', limits: [{ title: 'This week', used: 42, resets: '2026-12-28T00:00:00.000Z', main: true }] });
  assert.deepEqual(fromBilling({}), { plan: null, limits: [] });
});

test('the programs are asked and answer in their own way', { skip: process.platform === 'win32' }, async () => {
  const bin = path.join(top, 'bin'); fs.mkdirSync(bin);
  const old = process.env.PATH; process.env.PATH = `${bin}${path.delimiter}${old}`;
  const make = (name, js) => fs.writeFileSync(path.join(bin, name), `#!${process.execPath}\nconst fs=require('fs');const a=process.argv.slice(2);const say=(o)=>console.log(JSON.stringify(o));${js}`, { mode: 0o755 });
  const grok = (id) => make('grok', `if(a[0]==='agent'){require('readline').createInterface({input:process.stdin}).on('line',(l)=>{const m=JSON.parse(l);say({id:m.id,result:m.method==='initialize'?{authMethods:[{id:'${id}'}]}:m.method==='_x.ai/billing'?{config:{creditUsagePercent:10}}:{}})})}
    else{const f=a[a.indexOf('--prompt-file')+1];say({type:'text',data:fs.readFileSync(f,'utf8')});say({type:'end',stopReason:'end_turn',sessionId:a[a.indexOf(a.includes('--resume')?'--resume':'--session-id')+1]})}`);
  const row = (agent, command) => ({ name: agent, agent, title: agent, command, env: {}, limits: [] });
  try {
    grok('cached_token');
    const g = await askAccount(row('grok-build', 'grok'));
    assert.deepEqual([g.state, g.limits.map((l) => l.used)], ['in', [10]]);
    grok('grok.com');
    assert.equal((await askAccount(row('grok-build', 'grok'))).state, 'out');
    make('agy', `if(a[0]==='login')process.exit(0);if(a[0]==='usage')say({command:{data:{groups:[{buckets:[{window:'5h',remaining_fraction:0.4}]}]}}});
      else{const m=JSON.parse(fs.readFileSync(0,'utf8'));say({event:'step_update',step_update:{conversation_id:'c9',step_index:1,step_type:'agent_response',state:'DONE',text_delta:m.message.content+' '+a.includes('--conversation')}});say({event:'result',result:{status:'SUCCESS'}})}`);
    const y = await askAccount(row('antigravity', 'agy'));
    assert.deepEqual([y.state, y.limits.map((l) => l.used)], ['in', [60]]);
    assert.ok(!kinds().some((k) => k.value === 'antigravity')); // one for each computer
    const talk = async (agent, command, words) => {
      const id = newChatIn(top, words, new Date(Date.now() + (agent === 'antigravity' ? 5000 : 0)));
      for (const w of [words, 'and now?']) { send(id, row(agent, command), w, { file: path.join(bin, command), env: process.env }); await waitFor(() => { const c = chatOf(id); return c.turns.at(-1).done && !c.running; }, 'the end of the answer'); }
      return chatOf(id).turns.map((t) => [t.items.at(-1)?.text, t.session]);
    };
    const [one, two] = await talk('grok-build', 'grok', '--always-approve "hi"');
    assert.deepEqual([one[0], two[0], one[1] === two[1]], ['--always-approve "hi"', 'and now?', true]);
    make('kiro-cli', `if(a[0]==='whoami')process.exit(1);const say2=(type,data)=>say({type,data:{sessionId:'sess_9',...data}});say2('sessionUpdate',{update:{sessionUpdate:'agent_message_chunk',content:{type:'text',text:fs.readFileSync(0,'utf8')+' '+(a[a.indexOf('--resume-id')+1]==='sess_9')}}});say2('runFinished',{stopReason:'end_turn'})`);
    assert.equal((await askAccount(row('kiro-cli', 'kiro-cli'))).state, 'out');
    // Its own app takes a model only behind the word chat.
    assert.deepEqual([openWith(row('kiro-cli', 'kiro-cli'), { model: 'auto' }).args, openWith(row('kiro-cli', 'kiro-cli'), { signIn: true }).args], [['chat', '--v3', '--model', 'auto'], ['login']]);
    assert.deepEqual(await talk('kiro-cli', 'kiro-cli', '--trust-all-tools "hi"'), [['--trust-all-tools "hi" false', 'sess_9'], ['and now? true', 'sess_9']]);
    assert.deepEqual(await talk('antigravity', 'agy', 'line one\n{"event":"x"}'), [['line one\n{"event":"x"} false', 'c9'], ['and now? true', 'c9']]);
  } finally { process.env.PATH = old; }
});

test('every agent that chats here can work by itself, with its own options in place of the usual ones', () => {
  const chatting = AGENTS.filter((a) => canChat(a.id));
  assert.deepEqual(chatting.filter((a) => !canAlone(a.id)).map((a) => a.id), []);
  const flags = { 'claude-code': ['--permission-mode', 'auto'], codex: ['--approve-for-me'], 'grok-build': ['--permission-mode', 'auto'], antigravity: ['--mode', 'auto'], opencode: ['--auto'], 'kiro-cli': ['--trust-all-tools'] };
  for (const { id, chat: { ask } } of chatting) for (const way of ['first', 'next']) {
    const usual = [...ask[way], ...(ask.last ?? [])]; const free = [...({ ...ask, ...ask.alone })[way], ...(({ ...ask, ...ask.alone }).last ?? [])];
    assert.ok(free.join(' ').includes(flags[id].join(' ')) && !usual.join(' ').includes(flags[id].join(' ')), `${id} ${way}: ${free}`);
    // An option given twice, or codex's sandbox beside it, is refused by some of them.
    assert.equal(new Set(free.filter((x) => x.startsWith('--'))).size, free.filter((x) => x.startsWith('--')).length, `${id} ${way}`);
    assert.ok(!free.includes('--sandbox') && !/accept-?edits/i.test(free.join(' ')), `${id} ${way}`);
    assert.deepEqual(free.filter((x) => /^\{/.test(x)), usual.filter((x) => /^\{/.test(x)), `${id} ${way}`);
  }
});

test('the screen says how it works by itself, and only for an agent that can', () => {
  assert.deepEqual(['claude-code', 'grok-build', 'codex', 'antigravity', 'opencode', 'gemini-cli'].map((id) => mayWords(id, true)), ['works by itself', 'works by itself', 'works by itself', 'works by itself', 'approves everything', '']);
  assert.deepEqual(['claude-code', 'grok-build', 'codex'].map((id) => mayWords(id, false)), ['asks first', "by its own rules, can't ask", "in its sandbox, can't ask"]);
});

test('by itself reaches the program, holds for the next message, and goes again', { skip: process.platform === 'win32' }, async () => {
  const seen = path.join(top, 'seen');
  const file = path.join(top, 'said-to');
  fs.writeFileSync(file, `#!${process.execPath}\nrequire('fs').appendFileSync(${JSON.stringify(seen)},JSON.stringify(process.argv.slice(2))+'\\n');console.log(JSON.stringify({type:'end',stopReason:'end_turn',sessionId:'s1'}));\n`, { mode: 0o755 });
  const id = newChatIn(top, 'by itself', new Date(Date.now() + 9000));
  const account = { name: 'g', agent: 'grok-build', title: 'Grok', env: {} };
  for (const alone of [undefined, true, undefined, false]) { send(id, account, 'go', { file, env: process.env, alone }); await waitFor(() => { const c = chatOf(id); return c.turns.at(-1).done && !c.running; }, 'the end of the answer'); }
  const modes = fs.readFileSync(seen, 'utf8').trim().split('\n').map((l) => { const a = JSON.parse(l); return a[a.indexOf('--permission-mode') + 1]; });
  assert.deepEqual(modes, ['acceptEdits', 'auto', 'auto', 'acceptEdits']);
});
