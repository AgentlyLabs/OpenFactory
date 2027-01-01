import './tmp.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { plain, size } from '../src/draw.mjs';
import { endAll } from '../src/factories.mjs';
import { press } from '../src/open.mjs';
import { frame } from '../src/screen.mjs';
import { byNpm, fromTags, installOf, kindOf, latest, mayLook, newer, update } from '../src/update.mjs';
import { waitFor } from './wait.mjs';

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
  const quiet = { find, ours: async () => true, log: () => {} };
  const asked = [];
  assert.match((await update(at, { ...quiet, install: () => 1 })).text, /did not work. You still have 1\.0\.0/);
  assert.match((await update(at, { ...quiet, install: () => 0 })).text, /another one\. Update it with/);
  assert.match((await update(at, { ...quiet, ours: async () => false, install: () => assert.fail('a second copy') })).text, /npm did not install this copy/);
  const root = (out) => byNpm(at, { tell: async () => out });
  assert.deepEqual([await root(`${path.join(top, 'lib', 'node_modules')}\n`), await root(path.join(top, 'other')), await root('')], [true, false, false]);
  assert.deepEqual(await update(at, { ...quiet, install: (from) => { asked.push(from); copy('lib/node_modules/openfactory', '2.0.0'); return 0; } }), { ok: true, done: true, text: 'Updated to 2.0.0.' });
  assert.deepEqual(asked, ['x@2.0.0']);
  const never = { ...quiet, install: () => assert.fail('nothing to install') };
  assert.equal((await update(at, never)).text, 'You have the newest version, 2.0.0.');
  assert.deepEqual(installOf('github:AgentlyLabs/openfactory#v2.0.0'), ['install', '-g', '--allow-git=root', 'github:AgentlyLabs/openfactory#v2.0.0']);
  assert.deepEqual(installOf('x@2.0.0'), ['install', '-g', 'x@2.0.0']);
  assert.match((await update(at, { ...quiet, find: async () => ({ version: '3.0.0', from: 'github:AgentlyLabs/openfactory#v3.0.0' }), install: () => 1 })).text, /npm install -g --allow-git=root github:AgentlyLabs\/openfactory#v3\.0\.0/);
  assert.match((await update(copy('_npx/1/node_modules/openfactory', '1.0.0'), never)).text, /npm install -g x@2\.0\.0/);
  assert.match((await update(copy('work/openfactory', '1.0.0'), never)).text, /git pull/);
  assert.equal((await update(at, { ...never, find: async () => null })).ok, false);
  assert.equal(kindOf('C:\\x\\npm\\node_modules\\@agentlylabs\\openfactory'), 'installed');
});

test('the screen says when a newer version is out, and u is nothing without one', () => {
  const state = { factories: [], at: 0, status: {}, view: 'accounts', chats: [], accounts: [], now: Date.now() };
  const see = (more, width = 132) => frame({ ...state, ...more }, { width, height: 24 }).map(plain);
  assert.match(see({ newer: { version: '1.15.0', can: true } })[0], /↑ 1\.15\.0 is out.*u updates/);
  assert.doesNotMatch(see({ newer: { version: '1.15.0', can: false } })[0], /u updates/);
  assert.match(see({ newer: { version: '1.15.0', can: true } }, 80)[0], /↑ 1\.15\.0/);
  assert.doesNotMatch(see({})[0], /↑/);
  for (const width of [60, 80, 99, 100, 132]) assert.ok(see({ newer: { version: '10.10.10', can: true } }, width).every((l) => size(l) <= width));
  assert.equal(press({ ...state, newer: { version: '1.15.0', can: true } }, 'u', { high: 20, long: 20 }).quit, 'update');
  assert.equal(press({ ...state, newer: { version: '1.15.0', can: false } }, 'u', { high: 20, long: 20 }).quit, undefined);
  assert.equal(press(state, 'u', { high: 20, long: 20 }).quit, undefined);
});

test('the look never starts a git or npm that the project brings, and leaving ends it at once', { skip: process.platform === 'win32' }, async () => {
  const project = path.join(top, 'project'); const outside = path.join(top, 'tools');
  const put = (dir, name, text) => { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, name), `#!/bin/sh\n${text}\n`, { mode: 0o755 }); };
  for (const dir of [path.join(project, 'bin'), path.join(project, 'node_modules', '.bin')]) for (const name of ['git', 'npm']) put(dir, name, `touch "${path.join(top, 'ran')}"; echo 9.9.9`);
  const its = path.join(top, 'npm.pid'); put(outside, 'npm', `echo $$ > "${its}"; echo 1.2.3`); put(outside, 'git', 'exec sleep 90');
  const [was, wasPath] = [process.cwd(), process.env.PATH];
  try {
    process.chdir(project);
    process.env.PATH = [path.join(project, 'node_modules', '.bin'), path.join(project, 'bin'), outside, '/bin', '/usr/bin'].join(path.delimiter);
    const asked = latest({ ms: 90_000 }); // so only leaving ends the git that hangs in time
    await waitFor(() => { try { process.kill(Number(fs.readFileSync(its, 'utf8')), 0); return false; } catch (e) { return e.code === 'ESRCH'; } }, 'the end of npm');
    await new Promise((r) => setTimeout(r, 100)); // what it printed is read by then
    const left = Date.now();
    endAll();
    assert.deepEqual(await asked, { version: '1.2.3', from: '@agentlylabs/openfactory@1.2.3' });
    assert.ok(Date.now() - left < 4500);
    assert.equal(fs.existsSync(path.join(top, 'ran')), false);
  } finally { endAll(); process.chdir(was); process.env.PATH = wasPath; }
});
