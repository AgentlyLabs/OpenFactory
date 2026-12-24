// What needs a person because time passed: npm run upkeep. Prints one line for each, and nothing when all is well.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const AGENT_DAYS = 40;
// An answer counts for 180 days (SPEC.md); this leaves a month to look again.
export const ANSWER_DAYS = 150;

const daysSince = (day, now) => Math.floor((now - Date.parse(`${day}T00:00:00Z`)) / 86_400_000);

export function upkeep(root, now = Date.now()) {
  const due = [];
  for (const file of fs.readdirSync(path.join(root, 'agents')).filter((f) => f.endsWith('.md')).sort()) {
    const day = /\bChecked against\s+\S+\s+on\s+(\d{4}-\d{2}-\d{2})/.exec(fs.readFileSync(path.join(root, 'agents', file), 'utf8'))?.[1];
    if (!day || Number.isNaN(daysSince(day, now))) due.push(`agents/${file} doesn't say when it was checked against the agent's docs.`);
    else if (daysSince(day, now) > AGENT_DAYS) due.push(`agents/${file} was last checked on ${day}. Read that agent's docs again.`);
  }
  const { answers = {} } = JSON.parse(fs.readFileSync(path.join(root, '.openfactory.json'), 'utf8'));
  for (const [row, { on }] of Object.entries(answers)) if (!(daysSince(on, now) <= ANSWER_DAYS)) due.push(`.openfactory.json: the answer for ${row} is from ${on}. Look whether it still holds.`);
  return due;
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const line of upkeep(path.join(path.dirname(fileURLToPath(import.meta.url)), '..'))) console.log(`- ${line}`);
}
