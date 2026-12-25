// Reads a factory: who does what, how work moves, who may stop it. The one in a project and the default in factories/ have the same form:
// factory.json, a page for each role in roles/ and one for each kind of work in workflows/.
import { clean } from './keys.mjs';
import { frontmatter } from './read.mjs';

/** Where a project keeps it. The second is for a project that has a folder of its own called "factory". */
export const HOMES = ['factory', '.factory'];
const NAME = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
const MODEL = /^[a-z0-9][\w.:/-]{0,78}(?<!:)(\[\w+\])?$/i;
const MOST = 50; // pages of each kind, and steps on a page
const LONG = 300; // letters in one fact
const FIELDS = {
  roles: { needs: ['name', 'does'], may: ['never', 'use', 'edits', 'reviews', 'hands-to', 'at-once', 'model'] },
  workflows: { needs: ['name', 'does', 'starts', 'done'], may: [] },
};
// A value as YAML means it: without its quotes, or without the comment behind it.
const plain = (v) => { const t = String(v).trim(); const q = /^(["'])(.*?)\1\s*(#.*)?$/.exec(t); return q ? q[2] : t.replace(/(^|\s)#.*$/, '').trim(); };
const slug = (v) => v.trim().replace(/^\d+\s*[.):-]?\s+/, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
const names = (v) => plain(v).replace(/^\[|\]$/g, '').split(/,|(?:^|\s)-\s/).map(slug).filter(Boolean);

/** The factory's own file under `home`, parsed, or null when this folder is something else. */
export function isFactory(text) {
  try { return Object.hasOwn(Object(JSON.parse(text)), 'openfactory'); } catch { return /"openfactory"\s*:/.test(text); }
}

// The lines a reader sees as text: what stands in a code block or a comment is empty here, so line numbers stay true.
function shown(text) {
  const lines = text.split('\n');
  const closes = lines.findLastIndex((l) => l.includes('-->'));
  let fence = null;
  let note = false;
  return lines.map((l, i) => {
    if (fence) { const m = /^\s*(`{3,}|~{3,})\s*$/.exec(l); if (m && m[1][0] === fence[0] && m[1].length >= fence.length) fence = null; return ''; }
    let out = '';
    for (let rest = l; ;) {
      if (note) { const end = rest.indexOf('-->'); if (end < 0) return out; note = false; rest = rest.slice(end + 3); }
      const open = rest.replace(/`[^`]*`/g, (c) => ' '.repeat(c.length)).indexOf('<!--');
      if (open < 0 || i > closes || (i === closes && !rest.slice(open).includes('-->'))) { out += rest; break; }
      out += rest.slice(0, open);
      rest = rest.slice(open + 4);
      note = true;
    }
    const m = /^\s*(?:(?:[-*+]|\d+[.)])\s+)*(`{3,}|~{3,})(.*)$/.exec(out);
    if (m && !(m[1][0] === '`' && m[2].includes('`'))) { fence = m[1]; return ''; }
    return out;
  });
}

// The steps of a workflow: a heading of the second level for each. A fact is one whole line, "- By: ...", and so are Next, Asks and Changes.
// It starts at the edge of the page. No other line is ever read as one, and none is joined to it, so text can stand anywhere.
function stepsOf(text, bad) {
  const steps = [];
  shown(text).forEach((l, i) => {
    const line = i + 1;
    const h = /^ {0,3}##\s+(.+?)\s*#*$/.exec(l);
    if (h) { steps.push({ id: slug(h[1]), title: h[1], line, by: [], next: [], asks: [], reads: false }); return; }
    const s = steps.at(-1);
    const m = s && /^[-*+] +(?:\*\*|__)?(By|Next|Asks|Changes)(?::(?:\*\*|__)?|(?:\*\*|__):)\s*(.*?)\s*$/i.exec(l);
    if (!m) return;
    const [what, says] = [m[1].toLowerCase(), m[2]];
    if (!says || says.endsWith(',')) bad(`"${m[1]}" has to stand on one line, to its end.`, line);
    if (what === 'by') s.by.push(...names(says));
    else if (what === 'asks') s.asks.push(says);
    else if (what === 'next') { const [to, ...when] = says.split(','); s.next.push({ to: slug(to), ...(when.length ? { when: when.join(',').trim() } : {}), line }); }
    else if (/^nothing\.?$/i.test(plain(says))) s.reads = true;
    else bad('"Changes" can only say "nothing". Without that line, a role that edits is taken to change something.', line);
  });
  if (steps.length > MOST) { bad(`Has ${steps.length} steps, and ${MOST} is the most.`); return null; }
  const known = new Set();
  steps.forEach((s, i) => {
    if (!s.id || s.id === 'end') bad(`The step "${s.title}" needs another name.`, s.line);
    else if (known.has(s.id)) bad(`Two steps are called "${s.title}".`, s.line);
    known.add(s.id);
    if (!s.next.length) s.next.push({ to: steps[i + 1]?.id ?? 'end', line: s.line });
  });
  return steps;
}

/** `list` holds the names of the files under the factory's folder, `read` gives one of them. */
export function readFactory(list, read) {
  const problems = [];
  const bad = (file) => (message, line) => problems.push({ file, message, ...(line ? { line } : {}) });
  let own = {};
  try { own = JSON.parse(read('factory.json')); } catch { bad('factory.json')('Isn\'t valid JSON, so nothing can read this factory.'); }
  if (own === null || typeof own !== 'object' || Array.isArray(own)) own = {};
  else if (own.openfactory !== undefined && own.openfactory !== 1) bad('factory.json')('"openfactory" is the version of this form, and has to be 1.');
  const model = (file, v) => { if (v === undefined || v === '' || (typeof v === 'string' && MODEL.test(v) && clean(v) === v)) return v; bad(file)('"model" has to be the name of a model, on one line.'); return undefined; };
  own.model = model('factory.json', own.model);
  const pages = (kind) => {
    const found = list.filter((f) => new RegExp(`^${kind}/[^/]+\\.md$`).test(f) && !/\/README\.md$/i.test(f)).sort();
    if (found.length > MOST) bad(found[MOST])(`Only the first ${MOST} pages are read.`);
    const taken = new Set();
    return found.slice(0, MOST).flatMap((file) => {
      const id = slug(clean(file.slice(kind.length + 1, -3)));
      const say = bad(file);
      const text = read(file).split('\n').map(clean).join('\n'); // before anything is taken from it, so nothing taken can hold a key
      const head = frontmatter(text);
      if (!NAME.test(id) || id === 'person') { say('Needs a file name of letters, numbers and dashes, and "person" is taken.'); return []; }
      if (taken.has(id)) { say(`Is the second page called "${id}".`); return []; }
      taken.add(id);
      if (!head) { say(`Needs its facts at the top, between two lines of ---: ${FIELDS[kind].needs.join(', ')}.`); return []; }
      const { needs, may } = FIELDS[kind];
      const gone = needs.filter((k) => !plain(head[k] ?? ''));
      if (gone.length) say(`Has no ${gone.map((k) => `"${k}"`).join(' and no ')} at the top.`);
      for (const k of needs.concat(may)) if ((head[k] ?? '').length > LONG) say(`"${k}" is longer than ${LONG} letters. The rest belongs in the text below.`);
      for (const k of Object.keys(head)) if (![...needs, ...may].includes(k) && !k.startsWith('x-')) say(`Has an unknown "${k.slice(0, 40)}" at the top. It can have: ${[...needs, ...may].join(', ')}.`);
      return [{ id, file, text, head: Object.fromEntries(Object.entries(head).map(([k, v]) => [k, plain(v).slice(0, LONG)])) }];
    });
  };
  const roles = new Map(pages('roles').map(({ id, file, head }) => {
    const yes = (k) => { if (head[k] !== undefined && !/^(yes|no|true|false)$/i.test(head[k])) bad(file)(`"${k}" has to be yes or no.`); return /^(yes|true)$/i.test(head[k] ?? ''); };
    if (head['at-once'] !== undefined && !/^[1-9]\d{0,2}$/.test(head['at-once'])) bad(file)('"at-once" has to be a number from 1 to 999.');
    const runs = model(file, head.model) || own.model;
    return [id, { id, file, name: head.name || id, does: head.does || '', never: head.never, use: head.use, edits: yes('edits'), reviews: yes('reviews'), hands: names(head['hands-to'] ?? ''), ...(runs ? { model: runs } : {}) }];
  }));
  if (!roles.size) bad('factory.json')('This factory has no role: add a page to roles/.');
  for (const r of roles.values()) for (const to of r.hands) if (!roles.has(to)) bad(r.file)(`Hands work to "${to}", and there is no such role.`);
  const workTypes = new Map(pages('workflows').map(({ id, file, text, head }) => {
    const say = bad(file);
    const steps = stepsOf(text, say);
    if (!steps) return [id, { id, file, name: head.name || id, does: head.does || '', steps: [] }];
    if (!steps.length) say('Has no steps: give each a heading like "## build", with "- By: <role>" under it.');
    const by = new Map(steps.map((s) => [s.id, s]));
    for (const s of steps) {
      if (!s.by.length) say(`The step "${s.id}" doesn't say who does it: add "- By: <role>".`, s.line);
      for (const r of s.by) if (r !== 'person' && !roles.has(r)) say(`The step "${s.id}" is done by "${r}", and there is no such role.`, s.line);
      for (const n of s.next) if (n.to !== 'end' && !by.has(n.to)) say(`The step "${s.id}" goes on to "${n.to}", and there is no such step.`, n.line);
      if (s.next.filter((n) => !n.when).length > 1) say(`The step "${s.id}" has two ways on without saying when: "- Next: <step>, when ...".`, s.line);
    }
    // From the first step on: every step is reached, and from every step there is a way to the end.
    const walk = (from, ways) => { const seen = new Set(from); for (const id of seen) for (const n of ways(id)) seen.add(n); return seen; };
    const ahead = walk(steps.slice(0, 1).map((s) => s.id), (id) => (by.get(id)?.next ?? []).map((n) => n.to));
    const back = walk(['end'], (id) => steps.filter((s) => s.next.some((n) => n.to === id)).map((s) => s.id));
    for (const s of steps) if (!ahead.has(s.id)) say(`No step leads to "${s.id}". Add a line to the step before it: "- Next: ${s.id}, when ...".`, s.line);
    const stuck = steps.filter((s) => ahead.has(s.id) && !back.has(s.id));
    if (stuck.length) say(`The work never gets to the end from here: ${stuck.map((s) => `"${s.id}"`).join(', ')}. The last of them needs "- Next: end".`, stuck[0].line);
    return [id, { id, file, name: head.name || id, does: head.does || '', steps }];
  }));
  return { name: own.name, title: own.title, standard: own.standard, roles, workTypes, problems };
}

/** The ways through a workflow on which what one role made reaches the end, and no other role that reviews has read it. */
export function unreviewed({ roles, workTypes }) {
  const found = [];
  for (const w of workTypes.values()) {
    const by = new Map(w.steps.map((s) => [s.id, s]));
    const readers = (s, maker) => s.by.some((r) => r !== maker && roles.get(r)?.reviews);
    for (const maker of roles.values()) {
      if (!maker.edits || !w.steps.length) continue;
      // One walk for each maker over (step, is something of theirs still unread), so it ends whatever the page says.
      const seen = new Map();
      const queue = [[w.steps[0].id, false, null]];
      for (const [id, open, from] of queue) {
        const key = `${id} ${open}`;
        if (seen.has(key)) continue;
        seen.set(key, from);
        if (id === 'end') { if (open) break; continue; }
        const s = by.get(id);
        if (!s) continue;
        const now = (open || (!s.reads && s.by.includes(maker.id))) && !readers(s, maker.id);
        for (const n of s.next) queue.push([n.to, now, key]);
      }
      if (!seen.has('end true')) continue;
      const way = [];
      for (let k = 'end true'; k; k = seen.get(k)) way.unshift(k.split(' ')[0]);
      found.push({ file: w.file, workflow: w.name, role: maker.id, way });
    }
  }
  return found;
}

/** What an agent's own file for a role holds: what the agent itself can enforce, and where the rest stands. */
export function roleFile(agent, role, home) {
  const facts = { name: role.id, description: JSON.stringify([role.does, role.use].filter(Boolean).map((t) => t.replace(/[.\s]*$/, '.')).join(' ').replace(/^./, (c) => c.toUpperCase())) };
  if (!role.edits) facts[agent.wholeToolOnly] = agent.roleFile.blocks.join(', ');
  if (role.model) facts.model = role.model;
  return {
    file: agent.roleFile.path.replace('{role}', role.id), why: role.does,
    text: `---\n${Object.entries(facts).map(([k, v]) => `${k}: ${v}`).join('\n')}\n---\nYou are the ${role.name.toLowerCase()}. Read \`${home}/${role.file}\` first and follow it: it says what you do, and what you never do.\n`,
  };
}

/** Where an agent's own file for a role says something else than the role's page. */
export function roleDiffers(agent, role, text) {
  const own = frontmatter(text) ?? {};
  const listed = (v) => plain(v ?? '').replace(/\([^)]*\)/g, '').split(/[,\s]+/).map((t) => t.replace(/[[\]'"]/g, '')).filter(Boolean);
  const [blocked, only] = [listed(own[agent.wholeToolOnly]), listed(own.tools)];
  const still = Object.entries(agent.readOnlyWhen ?? {}).some(([k, v]) => plain(own[k] ?? '') === v);
  const free = still ? [] : agent.editTools.filter((t) => !blocked.includes(t) && (own.tools === undefined || only.includes(t)));
  if (!role.edits && free.length) return `its page says it edits nothing, and here it can (${free.join(', ')})`;
  if (role.edits && !free.length) return 'its page says it edits, and here it can\'t';
  if (own.name !== undefined && plain(own.name) !== role.id) return `it has to be called "${role.id}", and here its name is "${plain(own.name)}"`;
  const model = plain(own.model ?? '');
  if (role.model && model !== role.model) return `the factory says the model "${role.model}", and here it ${model ? `is "${model}"` : 'has none'}`;
  return null;
}

/** An agent's own file for a role: where a setup puts it, or anywhere beside that under the role's name. */
export function heldIn(agent, role, files, inside, read) {
  const usual = agent.roleFile.path.replace('{role}', role.id);
  return inside(usual) ? usual : files.find((f) => f.startsWith(`${agent.roleFile.path.split('/{role}')[0]}/`) && plain(frontmatter(read(f))?.name ?? '') === role.id);
}
