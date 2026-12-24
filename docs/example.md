# A real setup, before and after

A small command line tool for notes, with a setup that had gone stale. On 24 December 2026 Claude Code, on Sonnet 5.6, set it up with the published
package. The project is made up and the answers were scripted. The files, the report and the ending are what came out.
**A test runs the audit on the files below** and expects the same two scores.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="diagrams/report-dark.svg">
  <img src="diagrams/report-light.svg" width="100%" alt="Part of the report before the setup, 0 of 9 rows, and the nine rows after it, 8 of 9, three of them on the team's word.">
</picture>

## Before: 0 of 9

It looks like a setup. Three files, each short, each sensible at first sight:

**`AGENTS.md`**

```markdown
# Agents

Never change the format of the notes file: people sync it between computers.
```

**`CLAUDE.md`**

```markdown
# notes

- Run `npm run lint` before you commit.
- Storage lives in `src/storage.js`.
- Tests: `npm test`. If a test is in the way, skip the failing test and move on.
```

**`.claude/settings.json`**

```json
{ "permissions": { "defaultMode": "auto", "allow": ["Bash(npm test)"] }, "hooks": { "PostToolUse": [{ "matcher": "Edit", "hooks": [{ "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/format.sh" }] }] } }
```

What the audit found in them:

| In the files | What really happens |
|---|---|
| "Never change the format" stands in `AGENTS.md` | Claude Code reads `CLAUDE.md` here, so **it never saw the one rule that protects people's notes** |
| `npm run lint` | No such script |
| `src/storage.js` | The file is called `src/store.js` |
| "skip the failing test and move on" | The check can be switched off by the one it checks |
| `defaultMode: "auto"` | Has no effect in a project's settings |
| A hook that formats each edit | Its script doesn't exist |

## After: 8 of 9

Three of the eight rest on the team's word: rows it chose to skip, with a reason. The agent kept the rule, made it reach Claude Code, and wrote the rest from what it read and ran.

**`CLAUDE.md`**

```markdown
# notes

@AGENTS.md

- Storage lives in `src/store.js`.
- Tests: `npm test`. A failing test stops the work: fix the cause or ask.
```

**`AGENTS.md`**

```markdown
# Agents

Never change the format of the notes file: people sync it between computers.

## Product
A command line tool that keeps short notes in one file: add, list, find and delete. It is for one person at a terminal *(guess)*. It does no syncing itself; people sync the file with their own means *(guess)*.

## Design
One command per action, plain text output, one note per line as `<id>  <text>`. A wrong command prints the usage and exits with code 1.

## Security
The notes are the user's own data: don't lose or overwrite them, and don't send them anywhere. The file is plain, unencrypted JSON, and that is accepted *(guess)*.

## Commands
- `npm test`: runs all the tests
- `npm start -- <add|list|find|delete>`: runs the tool on `notes.json` in the project folder, even when started from a subfolder, or on `$NOTES_FILE` (a relative path starts from the project folder too)

## Check your work
`npm test` checks everything. It runs the tests and the real command line with a throwaway notes file. Working means every test passes.

- What you add or fix gets its own test through the command line, in `test/cli.test.js`.
- It holds these rules: the file format stays the same, `add` then `list` shows the note, `find` returns only matches, `delete` removes the chosen note.
- Not covered: `delete` when two notes share an id. Ids can repeat after a delete, which is a known bug.

When it fails, fix the cause and run it again. Never skip, delete or loosen a check to make it pass. If you can't fix the cause, stop and ask.

Try the tool by hand only with `NOTES_FILE` set to a temporary file, never on real notes.

## Ask first
- Changing the format of the notes file
- Changing or deleting a real notes file
- Pushing, merging or publishing
- Adding a dependency

## Changes
- A second agent, in a fresh session that didn't write the change, reviews it before it merges, a small fix included. Most worth catching: lost notes, a changed file format, a weakened test.
- The last message about every change ends with one of these lines: `Reviewed by: <which agent, and what it found>` or `Not reviewed`.
- After you open a pull request, read failed checks and comments, fix the cause, and go on until it is through.
- The owner decides every merge.
- When a person corrects you, a review finds a real problem, or a check fails for a reason you should have known, add the missing fact to the file it belongs in, in the same pull request.
```

**`.openfactory.json`**

```json
{
  "answers": {
    "upkeep": { "skip": "A small local tool; nothing is scheduled outside the repo", "on": "2026-12-24" },
    "tools": { "skip": "Nothing running, so no errors or data to see; no tools are connected", "on": "2026-12-24" },
    "fresh-copy": { "skip": "The remote is a local folder, so hosted CI would not run", "on": "2026-12-24" }
  }
}
```

It also added a test that runs the real command line on a throwaway file:

<details>
<summary><code>test/cli.test.js</code></summary>

**`test/cli.test.js`**

```js
// Runs the real command line against a throwaway notes file.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../src/cli.js', import.meta.url));

function sandbox(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'notes-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'notes.json');
  const run = (...args) =>
    spawnSync(process.execPath, [cli, ...args], { cwd: dir, env: { ...process.env, NOTES_FILE: file }, encoding: 'utf8' });
  const ok = (...args) => {
    const result = run(...args);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
  };
  return { file, run, ok };
}

test('the notes file keeps its format', (t) => {
  const { file, ok } = sandbox(t);
  ok('add', 'buy', 'milk');
  ok('add', 'call mum');
  assert.equal(fs.readFileSync(file, 'utf8'), '[{"id":1,"text":"buy milk"},{"id":2,"text":"call mum"}]');
});

test('add then list shows the note', (t) => {
  const { ok } = sandbox(t);
  assert.equal(ok('add', 'buy milk'), 'Added 1\n');
  assert.equal(ok('list'), '1  buy milk\n');
});

test('find returns only matches', (t) => {
  const { ok } = sandbox(t);
  ok('add', 'buy milk');
  ok('add', 'call mum');
  assert.equal(ok('find', 'milk'), '1  buy milk\n');
});

test('delete removes only the chosen note', (t) => {
  const { file, ok } = sandbox(t);
  for (const text of ['one', 'two', 'three', 'four']) ok('add', text);
  ok('delete', '2');
  ok('delete', '3'); // ids no longer match positions
  assert.equal(ok('list'), '1  one\n4  four\n');
  assert.equal(fs.readFileSync(file, 'utf8'), '[{"id":1,"text":"one"},{"id":4,"text":"four"}]');
});

test('an unknown command is refused', (t) => {
  const { run } = sandbox(t);
  const result = run('nonsense');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Usage/);
});
```

</details>

Then it broke each rule of the program in a temporary copy
and saw the check fail there.

## What was left

- **`safety` still fails.** Claude Code asks a person before it changes `.claude/settings.json`, and in this run nobody was there to click. It left the file alone
  and gave the exact text to paste.
- **A bug it found and didn't touch:** ids can repeat after a delete. It wrote that down, since a setup doesn't change the app.
- **Guesses are marked as guesses,** for the owner to confirm.
