// Says when a newer version is out, and installs it when the person asks. Only the screen and `update` look, through git and npm, which read the
// public list of versions and say nothing about the person or their projects. OPENFACTORY_NO_UPDATE_CHECK=1 turns the look off.
import fs from 'node:fs';
import path from 'node:path';
import { execFile, spawnSync } from 'node:child_process';
import { program } from './read.mjs';
import { own } from './run.mjs';

const NAME = '@agentlylabs/openfactory';
const REPO = 'AgentlyLabs/openfactory';
const parts = (v) => /^(\d{1,6})\.(\d{1,6})\.(\d{1,6})$/.exec(String(v))?.slice(1).map(Number);
export const newer = (a, b) => { const [x, y] = [parts(a), parts(b)]; if (!x || !y) return false; const i = x.findIndex((n, j) => n !== y[j]); return i >= 0 && x[i] > y[i]; };
const newest = (all) => all.filter(parts).reduce((a, b) => (!a || newer(b, a) ? b : a), null);
/** The newest version among what `git ls-remote --tags` prints. */
export const fromTags = (text) => newest([...String(text).matchAll(/refs\/tags\/v(\d+\.\d+\.\d+)$/gm)].map((m) => m[1]));

const cmd = process.platform === 'win32';
// npm is a .cmd file on Windows, which only a shell can start. Every word given to it is one of ours or a checked version number.
const say = (command, args, ms) => new Promise((resolve) => {
  const cwd = own('.');
  const file = cmd && command === 'npm' ? 'npm' : program(command, cwd);
  if (!file) return resolve('');
  const env = { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_SSH_COMMAND: 'ssh -o BatchMode=yes' };
  try { execFile(file, args, { cwd, env, timeout: ms, windowsHide: true, shell: cmd && command === 'npm', maxBuffer: 1 << 22 }, (e, out) => resolve(e ? '' : out)).stdin?.end(); } catch { resolve(''); }
});
/** The newest version there is and where to install it from, or null when nobody answers. npm first, for it needs no git. */
export async function latest({ ms = 8000, tell = say } = {}) {
  const [tags, npm] = await Promise.all([tell('git', ['ls-remote', '--tags', `https://github.com/${REPO}`], ms), tell('npm', ['view', NAME, 'version'], ms)]);
  const [here, there] = [fromTags(tags), newest([String(npm).trim()])];
  const version = newest([here, there].filter(Boolean));
  return version && { version, from: version === there ? `${NAME}@${version}` : `github:${REPO}#v${version}` };
}
export const mayLook = (env = process.env) => !env.OPENFACTORY_NO_UPDATE_CHECK && !env.CI;

/** How this copy came here: a clone of the repo, a run through npx, or an installed command. */
export const kindOf = (root) => (/[\\/]_npx[\\/]/.test(root) ? 'npx' : /[\\/]node_modules[\\/]/.test(root) ? 'installed' : 'clone');
const versionAt = (root) => { try { return JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version; } catch { return null; } };

/** Installs the newest version over this one. Answers with what to tell the person, and whether this copy is the new one now. */
export async function update(root, { find = latest, install = (from) => spawnSync(cmd ? 'npm' : program('npm', own('.')) ?? 'npm', ['install', '-g', from], { cwd: own('.'), stdio: 'inherit', shell: cmd }).status, log = console.log } = {}) {
  const now = versionAt(root);
  const next = await find();
  if (!next) return { ok: false, text: 'Could not read the list of versions. Is this computer online?' };
  if (!newer(next.version, now)) return { ok: true, text: `You have the newest version, ${now}.` };
  const kind = kindOf(root);
  const by = `npm install -g ${next.from}`;
  if (kind === 'clone') return { ok: false, text: `${next.version} is out, you have ${now}. This is a clone of the repo: git pull there brings it.` };
  if (kind === 'npx') return { ok: false, text: `${next.version} is out, and this one ran through npx without being installed. To have it as a command:\n  ${by}` };
  log(`${now} → ${next.version}\n${by}\n`);
  if (install(next.from) !== 0) return { ok: false, text: `That did not work. You still have ${now}. Try it yourself:\n  ${by}` };
  // Another program than npm may have put this copy here, and then npm's lands elsewhere.
  if (versionAt(root) !== next.version) return { ok: false, text: `npm installed ${next.version}, but the copy that ran is another one, in ${root}. Update it with the program that installed it.` };
  return { ok: true, done: true, text: `Updated to ${next.version}.` };
}
