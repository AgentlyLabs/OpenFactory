import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { plain, size } from '../src/draw.mjs';
import { press } from '../src/open.mjs';
import { frame } from '../src/screen.mjs';
import { fromTags, kindOf, latest, mayLook, newer, update } from '../src/update.mjs';

const top = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'of-update-')));
process.env.OPENFACTORY_HOME = path.join(top, 'home');
const copy = (where, version) => { const at = path.join(top, ...where.split('/')); fs.mkdirSync(at, { recursive: true }); fs.writeFileSync(path.join(at, 'package.json'), JSON.stringify({ version })); return at; };

test('the newest version is found by number, wherever it stands, and strange answers are none', async () => {
  assert.deepEqual([newer('1.10.0', '1.9.9'), newer('1.9.9', '1.10.0'), newer('2.0.0', '2.0.0'), newer('x', '1.0.0'), newer('1.0.0-beta', '0.1.0')], [true, false, false, false, false]);
  const tags = 'a1\trefs/tags/v1.9.0\nb2\trefs/tags/v1.10.0\nb2\trefs/tags/v1.10.0^{}\nc3\trefs/tags/v9.0.0; rm -rf\nd4\trefs/heads/v8.0.0\n';
  assert.equal(fromTags(tags), '1.10.0');
  const says = (git, npm) => ({ tell: async (c) => (c === 'git' ? git : npm) });
  assert.deepEqual(await latest(says(tags, '1.9.0\n')), { version: '1.10.0', from: 'github:AgentlyLabs/openfactory#v1.10.0' });
  assert.deepEqual(await latest(says(tags, '1.10.0\n')), { version: '1.10.0', from: '@agentlylabs/openfactory@1.10.0' });
  assert.deepEqual(await latest(says('', '1.2.0\n')), { version: '1.2.0', from: '@agentlylabs/openfactory@1.2.0' });
  assert.equal(await latest(says('', 'npm error; echo')), null);
  assert.deepEqual([mayLook({}), mayLook({ CI: '1' }), mayLook({ OPENFACTORY_NO_UPDATE_CHECK: '1' })], [true, false, false]);
});

test('update installs over the copy that runs, and says so when it could not', async () => {
  const find = async () => ({ version: '2.0.0', from: 'x@2.0.0' });
  const at = copy('lib/node_modules/openfactory', '1.0.0');
  const quiet = { find, log: () => {} };
  const asked = [];
  assert.match((await update(at, { ...quiet, install: () => 1 })).text, /did not work. You still have 1\.0\.0/);
  assert.match((await update(at, { ...quiet, install: () => 0 })).text, /another one, in /);
  assert.deepEqual(await update(at, { ...quiet, install: (from) => { asked.push(from); copy('lib/node_modules/openfactory', '2.0.0'); return 0; } }), { ok: true, done: true, text: 'Updated to 2.0.0.' });
  assert.deepEqual(asked, ['x@2.0.0']);
  const never = { ...quiet, install: () => assert.fail('nothing to install') };
  assert.equal((await update(at, never)).text, 'You have the newest version, 2.0.0.');
  assert.match((await update(copy('_npx/1/node_modules/openfactory', '1.0.0'), never)).text, /npm install -g x@2\.0\.0/);
  assert.match((await update(copy('work/openfactory', '1.0.0'), never)).text, /git pull/);
  assert.equal((await update(at, { ...never, find: async () => null })).ok, false);
  assert.equal(kindOf('C:\\x\\npm\\node_modules\\@agentlylabs\\openfactory'), 'installed');
});

test('the screen says when a newer version is out, and u is nothing without one', () => {
  const state = { factories: [], at: 0, status: {}, view: 'accounts', chats: [], accounts: [], now: Date.now() };
  const see = (more, width = 132) => frame({ ...state, ...more }, { width, height: 24 }).map(plain);
  assert.match(see({ newer: '1.15.0' })[0], /↑ 1\.15\.0 is out.*u updates/);
  assert.match(see({ newer: '1.15.0' }, 80)[0], /↑ 1\.15\.0/);
  assert.doesNotMatch(see({})[0], /↑/);
  for (const width of [60, 80, 99, 100, 132]) assert.ok(see({ newer: '10.10.10' }, width).every((l) => size(l) <= width));
  assert.equal(press({ ...state, newer: '1.15.0' }, 'u', { high: 20, long: 20 }).quit, 'update');
  assert.equal(press(state, 'u', { high: 20, long: 20 }).quit, undefined);
});
