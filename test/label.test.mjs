// An account gets another name on the screen. What it is stays the same: its sign-in, its chats and what projects call it.
import './tmp.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { accounts, callIt, newAccount, readyName } from '../src/accounts.mjs';
import { accountFor, commandIn, suggest } from '../src/commands.mjs';
import { called } from '../src/talk.mjs';
import { ENTER, ESC, open, posix } from './screen.mjs';

test('an account is renamed on its page, answers under the new name, and keeps it after a restart', posix, () => open({ claude: 'in', codex: 'in' }, { fresh: false }, async (s, { calls, start }) => {
  await s.until(/What do you want to do\?/);
  await s.key(ESC);
  await s.key('a');
  await s.until(/main +Max[^\n]*34%/);
  await s.key(ENTER);
  await s.until(/Give it another name/);
  await s.key('e');
  await s.until(/What do you call Claude\?/);
  await s.type('Studio');
  await s.key(ENTER);
  await s.until(/▸ +Studio +Max|Claude +Studio/);
  assert.equal(accounts().find((a) => a.agent === 'claude-code').name, 'claude-code');
  const again = start();
  await again.until(/Claude Studio/);
  await again.type('/account studio');
  await again.until(/Studio +Claude Code/);
  await again.key(ENTER);
  await again.until(/in ~\/my-app[^\n]*Claude Studio/);
  assert.equal(calls().length, 0);
}));

test('two accounts never look the same, a name fits its line, and an empty one brings the old name back', posix, () => open({ claude: 'in', codex: 'in' }, { fresh: false }, async () => {
  const of = (name) => accounts().find((a) => a.name === name);
  callIt('claude-code', '  Claude   work \u0007');
  assert.deepEqual(called(of('claude-code')), ['Claude', 'work']);
  callIt('codex', 'work'); // another AI may have the same word
  assert.deepEqual(called(of('codex')).at(-1), 'work');
  assert.throws(() => callIt('codex', 'x'.repeat(31)), /at most 30/);
  assert.throws(() => callIt('nobody', 'x'), /not here/);
  const two = [of('claude-code'), { name: 'claude-2', agent: 'claude-code' }];
  assert.throws(() => callIt('claude-2', 'WORK', two), /called that already/);
  assert.equal(suggest('/account wo', 'box', { accounts: accounts() }).map((x) => x.text).join(), '/account claude-code,/account codex');
  // With two words, and as a name nobody else has, it is what the command takes.
  callIt('claude-code', 'Client A');
  assert.equal(suggest('/account client a', 'box', { accounts: accounts() })[0].text, '/account Client A');
  assert.deepEqual(commandIn('/account Client A', 'box'), { name: 'account', arg: 'Client A' });
  assert.equal(accountFor('client a', accounts()).name, 'claude-code');
  // The name on the screen goes before the one inside, and a new account never takes a name that is shown already.
  assert.equal(accountFor('work', [{ name: 'work', label: 'Old' }, { name: 'claude-code', label: 'work' }]).name, 'claude-code');
  assert.notEqual(readyName('codex', 'ChatGPT'), 'work');
  assert.throws(() => newAccount('codex', 'work'), /called work already/);
  assert.throws(() => newAccount('codex', 'chatgpt-work'), /called chatgpt-work already/);
  assert.doesNotThrow(() => newAccount('codex', 'client-work', { later: true })); // only whose AI it is comes off a name
  // A name without a Latin letter holds no other one back.
  assert.equal(readyName('codex', 'ChatGPT', [{ name: 'mine', agent: null, label: '工作' }, { name: 'claude-code', agent: 'claude-code', label: '工作' }]), 'work');
  // One of an agent we do not know has no brand to stand before its name.
  callIt('mine', 'Builder', [{ name: 'mine', agent: null }]);
  callIt('claude-code', '');
  assert.deepEqual(called(of('claude-code')), ['Claude', '']);
}));
