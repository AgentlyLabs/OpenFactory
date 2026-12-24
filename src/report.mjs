// The audit as text for a person or an agent to read.
import { clean } from './keys.mjs';
import { ROWS } from './standard.mjs';

const STATE = { pass: 'Pass', fail: 'Fail', ask: 'Ask', skip: 'Skip' };
const MARK = { problem: '✗', missing: '+', warn: '!', ask: '?', info: 'i' };
const START = { setup: 'a project with an agent setup', code: 'code with no agent setup yet', empty: 'an empty folder' };
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const where = (f) => (f.file ? `${f.file}${f.line ? `:${f.line}` : ''}` : '');

// What the audit proved and what it was told are never one number.
const score = (r) => `${r.met} of ${r.rows.length} rows pass${r.onWord ? `, ${r.onWord} of them on the team's word` : ''}`;

export function toText(r) {
  const about = [START[r.facts.start], r.facts.stacks.join(', '), r.facts.packageManager, r.facts.tests.files && `${r.facts.tests.files} test file${r.facts.tests.files === 1 ? '' : 's'}`, r.facts.agents.length && `set up for ${r.facts.agents.join(', ')}`].filter(Boolean);
  const out = [`OpenFactory: ${score(r)}`, `Found ${about.join(' · ')}`];
  for (const station of [...new Set(ROWS.map((x) => x.station))]) {
    out.push('', station.toUpperCase());
    for (const row of r.rows.filter((x) => x.station === station)) {
      out.push(`${STATE[row.state].padEnd(5)}${row.title}  (${row.id})`);
      if (row.said) out.push(`       Said by the team on ${row.on}, not checked here: ${row.said}`);
      const mine = r.findings.filter((f) => f.row === row.id && !(row.said && ['missing', 'ask'].includes(f.level)));
      if (!row.said && row.evidence.length) out.push(`       ${row.evidence.slice(0, 3).map((e) => `${e.what}: ${where(e) || 'yes'}`).join(', ')}${row.evidence.length > 3 ? ` and ${row.evidence.length - 3} more` : ''}`);
      for (const f of mine.slice(0, 10)) out.push(`     ${MARK[f.level]} ${where(f) ? `${where(f)}  ` : ''}${f.message}`);
      if (mine.length > 10) out.push(`     … and ${mine.length - 10} more (--json shows all)`);
    }
  }
  out.push('', "✗ broken   + missing   ? the repo can't show it   ! worth a look, doesn't fail   i note");
  return out.join('\n');
}

export function toDiff(earlier, after) {
  const before = clean(earlier); // it comes from a file
  const key = (f) => [f.id, f.file ?? '', f.message].join('|');
  const now = new Set(after.findings.map(key));
  const old = new Set(before.findings.map(key));
  const shown = (f) => ['problem', 'warn', 'missing'].includes(f.level);
  const fixed = before.findings.filter((f) => shown(f) && !now.has(key(f)) && !after.findings.some((x) => x.row === f.row && x.level === 'ask' && f.level === 'missing')); // a question is not a fix;
  const added = after.findings.filter((f) => shown(f) && !old.has(key(f)));
  const line = (mark, f) => `  ${mark} ${f.file ? `${f.file}  ` : ''}${f.message}`;
  const out = [`Before: ${score(before)}`, `After:  ${score(after)}`, ''];
  for (const a of after.rows) out.push(`${cap(a.station).padEnd(6)} ${a.id.padEnd(14)} ${STATE[before.rows.find((b) => b.id === a.id)?.state ?? 'ask'].padEnd(4)} → ${STATE[a.state]}${a.said ? ` (said by the team on ${a.on})` : ''}`);
  if (fixed.length) out.push('', `Fixed (${fixed.length})`, ...fixed.map((f) => line('✓', f)));
  if (added.length) out.push('', `New since then (${added.length})`, ...added.map((f) => line(MARK[f.level], f)));
  return out.join('\n');
}
