// The text of a version's page under "Releases" on GitHub: its part of CHANGELOG.md. release.yml runs it before anything is published,
// and a version without a part stops there. To see the text before the tag: node scripts/release-notes.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function releaseNotes(root) {
  const { version, homepage } = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const lines = fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8').split(/\r?\n/);
  const start = lines.findIndex((l) => l.trimEnd() === `## ${version}`);
  if (start < 0) throw new Error(`CHANGELOG.md has no part "## ${version}". Write what changes for a user, then release.`);
  const next = lines.findIndex((l, i) => i > start && /^## /.test(l));
  const text = lines.slice(start + 1, next < 0 ? undefined : next).join('\n').trim();
  if (!text) throw new Error(`CHANGELOG.md says nothing under "## ${version}". Write what changes for a user, then release.`);
  // A link to a file of the repo leads nowhere from the release page, so it gets the whole address, at this version.
  return text.replace(/\]\((?![a-z][a-z\d+.-]*:|[#/])/gi, `](${homepage}/blob/v${version}/`);
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    console.log(releaseNotes(path.join(path.dirname(fileURLToPath(import.meta.url)), '..')));
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
