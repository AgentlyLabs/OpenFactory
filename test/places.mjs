// Two or more places at work with made-up agents, in a home of their own: for the tests of places, and of what waits for the person.
import './tmp.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { CLI, commit, project } from './helpers.mjs';

// The agents here are small Node programs. None of them outlives five minutes, whatever happens to the test.
export const STAY = 'setTimeout(()=>{},300000);';
export const unix = { skip: process.platform === 'win32' };
export const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
export const wait = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
export const until = async (what, ms = 40_000) => { for (const since = Date.now(); !what(); await wait(50)) assert.ok(Date.now() - since < ms, `waited too long for ${what}`); };
export const role = (name, more) => `---\nname: ${name}\ndoes: works\n${more}\n---\n# ${name}\n`;
export const PAGE = '---\nname: Page\ndoes: a\nstarts: b\ndone: c\n---\n## 1. Write\n- By: writer\n## 2. Read\n- By: editor\n- Next: write, when it is wrong\n- Next: publish, when it is fine\n## 3. Publish\n- By: lead\n- Next: end\n';
export const WRITE = "fs.appendFileSync('page.txt','x');console.log('Wrote it\\nNext: read')";
export const FINE = "console.log('Fine\\nNext: publish')";

// In the process of a place a minute is a second, and how busy the computer is, the test says: tests run on busy computers too.
export const CALM = "import fs from 'node:fs';import os from 'node:os';import path from 'node:path';if(process.argv.includes('--stay')){const s=globalThis.setTimeout;globalThis.setTimeout=(f,ms,...a)=>s(f,ms===3000?20:ms>=60000&&ms<=1800000?ms/60:ms,...a);const n={user:0,nice:0,sys:0,irq:0,idle:0};os.cpus=()=>{n[fs.existsSync(path.join(process.env.OPENFACTORY_HOME,'load'))?'user':'idle']+=1e9;return [{times:{...n}}]}}";
export function rig(t, { writer = WRITE, editor = FINE, limit, files = {}, home = fs.mkdtempSync(path.join(os.tmpdir(), 'of-home-')) } = {}) {
  const as = (js) => ['-e', `const fs=require('fs');const told=process.argv[1];const mark=(f)=>fs.appendFileSync(${JSON.stringify(home)}+'/'+f,process.pid+'\\n');${js}`, '{task}'];
  fs.writeFileSync(path.join(home, 'workers.json'), JSON.stringify({ workers: [{ name: 'w', command: process.execPath, run: { builder: as(writer), reviewer: as(editor) } }] }));
  const dir = commit(project({ 'AGENTS.md': '# x\n', 'factory/factory.json': { openfactory: 1 }, 'factory/roles/writer.md': role('Writer', 'edits: yes'), 'factory/roles/editor.md': role('Editor', 'reviews: yes'), 'factory/roles/lead.md': role('Lead', 'edits: no'), 'factory/workflows/page.md': PAGE, ...files }));
  const calm = path.join(home, 'calm.mjs');
  fs.writeFileSync(calm, CALM);
  const env = { ...process.env, OPENFACTORY_HOME: home, NODE_OPTIONS: `--import ${pathToFileURL(calm).href}` };
  const call = (...args) => spawnSync(process.execPath, [CLI, ...args], { cwd: dir, encoding: 'utf8', env });
  const good = (...args) => { const s = call(...args); assert.equal(s.status, 0, s.stderr); return s.stdout; };
  if (limit) good('tasks', '--at-once', String(limit));
  const at = (id, f) => path.join(home, 'runs', id, f);
  const marks = (f) => { try { return fs.readFileSync(path.join(home, f), 'utf8').trim().split('\n').map(Number); } catch { return []; } };
  if (process.platform !== 'win32') t.after(() => call('stop', 'all'));
  const tasks = () => JSON.parse(good('tasks', '--json')).tasks;
  return { home, dir, env, call, good, at, marks, tasks, add: (words) => good('task', words).trim().split(': ')[1], task: (id) => tasks().find((x) => x.id === id), places: () => JSON.parse(good('agents', '--json')).places,
    steps: (id) => fs.readdirSync(path.join(home, 'runs', id)).filter((f) => /^\d+\.start$/.test(f)).map((f) => parseInt(f, 10)).sort((a, b) => a - b).map((n) => { try { const s = JSON.parse(fs.readFileSync(at(id, `${n}.json`), 'utf8')); return [s.step, s.next ?? s.ask ?? s.why]; } catch { return [JSON.parse(fs.readFileSync(at(id, `${n}.start`), 'utf8')).step, null]; } }),
    pid: (name, n = 1) => JSON.parse(fs.readFileSync(path.join(home, 'agents', name, `${n}.start`), 'utf8')).pid };
}
// Ends a place the way a computer that goes down does: with its agent, and without a word.
export const cutOff = async (r, name, agent) => { const pid = r.pid(name); process.kill(pid, 'SIGKILL'); try { process.kill(-agent, 'SIGKILL'); } catch { /* it has ended */ } await until(() => !alive(pid) && !alive(agent)); };
