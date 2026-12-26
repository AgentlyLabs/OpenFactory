// Which AI works for each role of a factory: the person's own choice, in their home folder and never in the project. Each choice is a new small file,
// and the newest one for a role counts.
import fs from 'node:fs';
import path from 'node:path';
import { git } from './read.mjs';
import { home, keepNew, own } from './run.mjs';

const real = (dir) => { try { return fs.realpathSync.native(path.resolve(dir)); } catch { return path.resolve(dir); } };
/** The project a folder belongs to, so every part of it has the same choice. */
const topOf = (folder) => { try { const r = git(folder, ['rev-parse', '--show-toplevel']); return real(r.status === 0 ? r.stdout.trim() : folder); } catch { return real(folder); } };

/** Who was chosen: `{ builder: 'claude', reviewer: 'codex' }`, without the roles nobody chose for. */
export function chosenFor(folder) {
  const at = path.join(home(), 'roles');
  if (!fs.existsSync(at)) return {};
  const top = topOf(folder);
  const all = {};
  for (const f of fs.readdirSync(at).filter((x) => x.endsWith('.json')).sort()) {
    let c;
    try { c = JSON.parse(fs.readFileSync(path.join(at, f), 'utf8')); } catch { continue; } // one that broke while it was written
    if (c?.folder === top && typeof c.role === 'string') all[c.role] = typeof c.worker === 'string' ? c.worker : null;
  }
  return Object.fromEntries(Object.entries(all).filter(([, w]) => w));
}

/** Who does each role of a new task: the one named for it now, else the one chosen for the role, else one that is here. Whoever reads is another
 *  one than whoever builds where there is one, unless the person named one for everything. `roles` are `{ id, reads }`. The command and the form
 *  on the screen both go by this. */
export function assign(roles, { names, who, reader, chosen = {} }) {
  const reads = roles.filter((r) => r.reads).map((r) => reader ?? chosen[r.id]);
  const first = who ?? roles.map((r) => !r.reads && chosen[r.id]).find(Boolean) ?? names.find((n) => !reads.includes(n)) ?? names[0];
  const other = who ?? names.find((n) => n !== first) ?? first;
  return Object.fromEntries(roles.map((r) => [r.id, r.reads ? reader ?? chosen[r.id] ?? other : who ?? chosen[r.id] ?? first]));
}

/** Who does one step of a task that may have begun: the one named for it now, then who did this same kind of work in it, then who was settled at
 *  its start. A builder that only looked did another kind of work, so whoever did that doesn't build because of it. `given` and `workers` are
 *  what older versions kept. */
export function whoDoes({ by, reads, flowing, who, reader, did = [], does = {}, given = [], workers = [] }) {
  return (reads && flowing ? reader : who) ?? did.findLast((s) => s.role === by && (!flowing || s.reads === undefined || s.reads === reads))?.worker ?? does[by] ?? given[Number(reads)]
    ?? (flowing ? did.findLast((s) => s.reads === reads)?.worker : undefined) ?? workers[Number(reads)] ?? who;
}

let count = 0;
/** Keeps a choice. Without a worker the role is open again. */
export function choose(folder, role, worker) {
  const name = `${String(Date.now()).padStart(15, '0')}-${String(count++).padStart(6, '0')}-${process.pid}.json`;
  keepNew(own('roles'), name, JSON.stringify({ folder: topOf(folder), role, worker: worker ?? null }));
}
