// How the work flows, from Git alone: what reached the main branch, how long it took, and how much of it repaired something.
// This week against the week before. Counts only: no names, no messages.
import { bars } from './draw.mjs';
import { git } from './read.mjs';
import { withUnit } from './watch.mjs';

const DAY = 86_400_000;
export const DAYS = 14;
const MOST = 40_000;
const REPAIR = /^(merge )?(branch |pull request #\d+ from \S+?\/)?['"]?(hot|bug)?fix(es|ed)?\b|^revert\b/i;
const middle = (list) => { const s = [...list].sort((a, b) => a - b); return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : null; };

function mainBranch(root, asked) {
  const is = (ref) => git(root, ['rev-parse', '--verify', '-q', '--end-of-options', `${ref}^{commit}`]).status === 0;
  if (asked !== undefined) return is(asked) ? asked : null;
  return ['origin/HEAD', 'origin/main', 'origin/master', 'main', 'master', 'HEAD'].find(is) ?? null;
}

/** Null when Git can't say, as in a folder without a commit. */
export function pace(root, { branch, now = Date.now() } = {}) {
  const ref = mainBranch(root, branch);
  if (!ref) return null;
  // Work that started long before it landed still has its first commit in sight.
  const r = git(root, ['log', '--no-show-signature', '-z', '-n', String(MOST), `--since=${new Date(now - 60 * DAY).toISOString()}`, '--format=%H%x1f%P%x1f%ct%x1f%at%x1f%s', '--end-of-options', ref], { maxBuffer: 1 << 28 });
  if (r.status !== 0) return null;
  const order = r.stdout.split('\0').filter(Boolean).map((l) => { const [id, parents, ct, at, subject] = l.split('\x1f'); return { id, parents: parents.split(' ').filter(Boolean), landed: ct * 1000, made: at * 1000, subject }; });
  const all = new Map(order.map((c) => [c.id, c]));
  const line = [];
  for (let c = order[0]; c; c = all.get(c.parents[0])) line.push(c);
  // Oldest first: what an earlier change brought in belongs to it, and to no later one.
  const seen = new Set();
  const bring = (from) => {
    let first = Infinity;
    const todo = [from];
    while (todo.length) {
      const c = all.get(todo.pop());
      if (!c || seen.has(c.id)) continue;
      seen.add(c.id);
      if (c.parents.length < 2) first = Math.min(first, c.made);
      todo.push(...c.parents);
    }
    return first;
  };
  const changes = [];
  for (const c of line.reverse()) {
    seen.add(c.id);
    const firsts = c.parents.slice(1).map(bring);
    if (now - c.landed < DAYS * DAY) changes.push({ ago: Math.max(0, (now - c.landed) / DAY), took: firsts.length && Number.isFinite(Math.min(...firsts)) ? Math.max(0, c.landed - Math.min(...firsts)) / 3_600_000 : null, repair: REPAIR.test(c.subject), undone: /^revert\b/i.test(c.subject) });
  }
  const days = Array(DAYS).fill(0);
  for (const c of changes) days[DAYS - 1 - Math.floor(c.ago)] += 1;
  const week = (list) => ({ shipped: list.length, hours: middle(list.map((c) => c.took).filter((t) => t !== null)), repairs: list.filter((c) => c.repair).length, undone: list.filter((c) => c.undone).length });
  return { branch: ref, days, now: week(changes.filter((c) => c.ago < 7)), before: week(changes.filter((c) => c.ago >= 7)), last: line.at(-1) ? new Date(line.at(-1).landed).toISOString() : null, partial: order.length >= MOST || git(root, ['rev-parse', '--is-shallow-repository']).stdout.trim() === 'true' };
}

/** How well a factory runs, with every reason. What could not be read is never called good. */
export function verdict(s) {
  if (s.error) return { state: 'unknown', why: [s.error] };
  const over = s.numbers.filter((n) => n.state === 'over').map((n) => `${n.title} is over its limit`);
  const p = s.pace;
  const slower = p && !p.partial && p.before.shipped >= 5 && p.now.shipped < p.before.shipped * 0.6 ? [`It ships less: ${p.now.shipped} changes in 7 days, ${p.before.shipped} the week before`] : [];
  const longer = p && p.now.hours !== null && p.before.hours !== null && p.now.shipped >= 5 && p.before.shipped >= 5 && p.now.hours > p.before.hours * 1.5 && p.now.hours - p.before.hours >= 2 ? ['A change takes longer to land than the week before'] : [];
  const broken = s.findings.filter((f) => f.level === 'problem').length;
  const look = [...s.problems, ...(s.needs.length ? [`${s.needs.length} ${s.needs.length === 1 ? 'thing waits' : 'things wait'} for you`] : []), ...over, ...slower, ...longer, ...(broken ? [`The setup has ${broken} ${broken === 1 ? 'fault' : 'faults'}`] : [])];
  if (look.length) return { state: 'look', why: look };
  const unread = s.numbers.filter((n) => n.state === 'none' || n.state === 'old').length;
  if (unread) return { state: 'unknown', why: [`${unread} of ${s.numbers.length} numbers were not measured lately`] };
  if (!s.numbers.length && !p?.now.shipped && !p?.before.shipped) return { state: 'unknown', why: ['Nothing was shipped in 14 days, and there are no limits yet'] };
  return { state: 'good', why: [] };
}

const time = (h) => (h === null ? '–' : h < 1 ? `${Math.max(1, Math.round(h * 60))} min` : h < 48 ? `${Math.round(h * 10) / 10} h` : `${Math.round(h / 24)} days`);
const part = (n, of) => (of ? `${Math.round((n / of) * 100)}%` : '–');
const moved = (a, b) => (a === null || !b ? '' : Math.round((a / b - 1) * 100) === 0 ? '=' : `${a > b ? '↑' : '↓'} ${Math.abs(Math.round((a / b - 1) * 100))}%`);

/** The lines of this week against the one before: [title, now, before, change]. */
export const table = ({ now, before }) => [
  ['Changes shipped', String(now.shipped), String(before.shipped), moved(now.shipped, before.shipped)],
  ['First commit to landed, typical', time(now.hours), time(before.hours), moved(now.hours, before.hours)],
  ['Share that were repairs', part(now.repairs, now.shipped), part(before.repairs, before.shipped), ''],
  ['Taken back', String(now.undone), String(before.undone), ''],
];
export const typical = (p) => (p ? time(p.now.hours) : '–');

export function toPace(p, name) {
  if (!p) return `${name}: Git has no history to read here`;
  return [`${name}, on ${p.branch}: the last 7 days and the 7 before`, '', ...table(p).map(([t, a, b, m]) => `  ${t.padEnd(33)}${a.padStart(8)}${b.padStart(10)}  ${m}`), '', `  ${bars(p.days)}  shipped on each of ${DAYS} days, ${Math.min(...p.days)} to ${Math.max(...p.days)}`, ...(p.partial ? ['', '  Only a part of the history is here, so the numbers are too low.'] : [])].join('\n');
}

/** A number of the team's own over time. */
export const trendLine = (n) => (n.trend ? `${bars(n.trend)}  ${n.over ? `${n.over}, ` : ''}${withUnit(Math.min(...n.trend.filter((v) => v !== null)), n.unit)} to ${withUnit(Math.max(...n.trend), n.unit)}` : null);
