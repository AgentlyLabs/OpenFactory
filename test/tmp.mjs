// What every test file loads first, so it starts clean, and so does all it starts.
// An agent that runs the tests hands on its own session: its account, and a lock against pushing. None of that reaches a test.
// Every folder a test file makes stands in one of its own, which goes when the file ends or is stopped, and so does every program its tests
// started. What a killed run left behind goes at the next start.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ChildProcess, spawnSync } from 'node:child_process';
import { afterEach } from 'node:test';

for (const key of Object.keys(process.env)) if (/^(GIT_CONFIG_|CLAUDE|AI_AGENT$|OPENFACTORY_(ROLE|LEAD)$)/.test(key)) delete process.env[key];

const NAME = 'of-tests-';
const OURS = '.of-tests'; // stands in each of them, so nothing else ever goes, and holds the number of the process that made it
const OLD_MS = 6 * 3600_000;
const real = os.tmpdir();
// The mark goes last: a removal that breaks off is finished at the next start.
const remove = (dir) => { try { for (const f of [...fs.readdirSync(dir).filter((n) => n !== OURS), '.']) fs.rmSync(path.join(dir, f), { recursive: true, force: true, maxRetries: 3 }); } catch { /* A program a test started may still hold it: the next start removes it. */ } };

// What runs now, without what has ended and only waits to be cleared away. `says` is its command and, where the system shows it, its environment.
function running() {
  const ps = spawnSync('ps', ['axeww', '-o', 'pid=,ppid=,pgid=,stat=,command='], { encoding: 'utf8', maxBuffer: 1 << 28, env: { PATH: '/usr/bin:/bin', LC_ALL: 'C' } });
  return (ps.stdout ?? '').split('\n').map((l) => /^\s*(\d+)\s+(\d+)\s+(\d+)\s+([^Z\s]\S*)\s(.*)$/.exec(l)).filter(Boolean)
    .map(([, pid, parent, group, , says]) => ({ pid: Number(pid), parent: Number(parent), group: Number(group), says })).filter((p) => p.pid !== ps.pid && p.pid !== process.pid);
}
const isOpen = (child) => child.exitCode === null && child.signalCode === null;
/** Ends the programs that were started with this folder as their TMPDIR, these children, and all that either of them started. A worker has a group of
 *  its own and lives on without its runner, so ending the children alone is not enough. */
function end(dir, children = []) {
  if (process.platform === 'win32') {
    for (const c of children) if (c.pid && isOpen(c)) spawnSync(path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'taskkill.exe'), ['/pid', String(c.pid), '/T', '/F'], { stdio: 'ignore' });
    return;
  }
  for (let round = 0; round < 50; round += 1) {
    const all = running();
    // The number of a child that has ended still names the group it left behind, unless another program has that number by now.
    const ours = new Set(children.filter((c) => c.pid && (isOpen(c) || !all.some((p) => p.pid === c.pid))).map((c) => c.pid));
    for (const p of all) if (`${p.says} `.split(` TMPDIR=${dir}`).slice(1).some((rest) => /^[/ ]/.test(rest))) ours.add(p.pid);
    for (let size = -1; size !== ours.size;) { size = ours.size; for (const p of all) if (ours.has(p.parent) || ours.has(p.group)) ours.add(p.pid); }
    const left = all.filter((p) => ours.has(p.pid));
    if (!left.length) return;
    for (const p of left) try { process.kill(p.pid, 'SIGKILL'); } catch { /* it has ended */ }
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20);
  }
}

const gone = (pid) => { if (!(pid > 0)) return false; try { process.kill(pid, 0); return false; } catch (e) { return e.code === 'ESRCH'; } };
for (const name of fs.readdirSync(real).filter((n) => /^of-tests-[A-Za-z0-9]{6}$/.test(n))) {
  const dir = path.join(real, name);
  try {
    const at = fs.lstatSync(dir);
    if (at.isDirectory() && fs.existsSync(path.join(dir, OURS)) && (Date.now() - at.mtimeMs > OLD_MS || gone(Number(fs.readFileSync(path.join(dir, OURS), 'utf8'))))) { end(dir); remove(dir); }
  } catch { /* Another test file was faster. */ }
}

const own = fs.mkdtempSync(path.join(real, NAME));
fs.writeFileSync(path.join(own, OURS), String(process.pid));
for (const key of ['TMPDIR', 'TMP', 'TEMP']) process.env[key] = own;

// Every child passes here, also one that src/ starts within a test. Node 18 announces none in its diagnostics channel.
const started = new Set();
const { spawn } = ChildProcess.prototype;
ChildProcess.prototype.spawn = function (...a) { started.add(this); return spawn.apply(this, a); };
const endStarted = () => { const children = [...started]; started.clear(); end(own, children); };
// Also after a test that failed halfway: a program it left running would keep the whole file from ending. And a signal is heard only when Node gets a
// turn, which tests that never wait don't give it: without one, a stopped file would work on through all of them.
afterEach(async () => { if (started.size) endStarted(); await new Promise((turn) => { setImmediate(turn); }); });
process.on('exit', () => { endStarted(); remove(own); });
for (const [signal, code] of [['SIGINT', 130], ['SIGTERM', 143], ['SIGHUP', 129]]) process.on(signal, () => process.exit(code));
// When what runs the tests is gone first, nobody reads this any more. Left alone, Node ends on that without the 'exit' above.
for (const out of [process.stdout, process.stderr]) out.on('error', () => process.exit(1));
