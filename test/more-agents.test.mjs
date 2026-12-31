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
const { askAccount, fromBilling, fromGroups, kinds } = await import('../src/accounts.mjs');
const { AGENTS } = await import('../src/agents.mjs');
const { mayWords } = await import('../src/who.mjs');
const lines = (...l) => l.map((x) => JSON.stringify(x)).join('\n');
const DIFF = { kind: 'diff', file: 'a.css', minus: ['white'], plus: ['black'] };

test('every agent with a chat of its own can chat inside the screen', () => {
  assert.deepEqual(AGENTS.filter((a) => canChat(a.id)).map((a) => a.id), ['antigravity', 'claude-code', 'codex', 'grok-build', 'opencode']);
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
    assert.deepEqual(await talk('antigravity', 'agy', 'line one\n{"event":"x"}'), [['line one\n{"event":"x"} false', 'c9'], ['and now? true', 'c9']]);
  } finally { process.env.PATH = old; }
});

test('every agent that chats here can work by itself, with its own options in place of the usual ones', () => {
  const chatting = AGENTS.filter((a) => canChat(a.id));
  assert.deepEqual(chatting.filter((a) => !canAlone(a.id)).map((a) => a.id), []);
  const flags = { 'claude-code': ['--permission-mode', 'auto'], codex: ['--approve-for-me'], 'grok-build': ['--permission-mode', 'auto'], antigravity: ['--mode', 'auto'], opencode: ['--auto'] };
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
