# Set up a project

For the coding agent doing the setup. The goal: this project meets [the standard](../STANDARD.md), so an agent can **find**
work in it, **build** it, **check** it and **ship** it. If the person asked only for an audit, stop after step 2.

`openfactory` below means `npx --yes @agentlylabs/openfactory@1.0.0`. `openfactory guide <name>` prints any other file named here.

## Done means

- Every row the person said yes to **passes** in the last audit, or is answered in `.openfactory.json`, or waits on the person with
  the exact step. If a row still fails, read its message, fix it and run the audit again.
- If they said yes to the check: **one command checks the project,** and it uses the real program, not only its parts. You saw it pass.
  Then you broke the **program** in a temporary copy, once for each rule the check holds, and each time the test for that rule failed.

A yes to the proposal covers all of its steps: carry on to the end without asking again, unless a step needs its own yes.
Before that, end a message only with the proposal or a question. "I will now do this" is not an end: do it first.

**One blocked step stops only itself.** Call a step blocked only after you tried it and read the error: a typing mistake is
yours to fix, and "this may not be allowed" is not a refusal. When it really is refused, don't look for a way around it and don't
put the file somewhere else. List it as waiting, with the exact text or command for the person, and finish all the other steps.
That goes for a check too: if one can't run here, say "not checked" and still write the files.

## Rules

- **Audit, propose, build, prove, in that order.** Write nothing before the person says yes to files you named to them. A yes to
  the audit, or to going on, is not that yet: show the proposal first.
- **Every claim has evidence:** a file and line, or a command you ran and what it printed. If you couldn't check something,
  say "not checked". Never guess a command, a path or a number.
- **Keep what works.** A setup that differs from this one is not a gap. Never delete or replace a file: add to it, and take
  out only the lines that are broken. A rule that still works stays, like a command the person already allowed. The audit fails when
  one is gone: put it back, and never commit to make that pass.
- **Set up the project, not the product.** Never change the app's code or its tests. The check may need new files of its own, and they
  are in your proposal. List the bugs you come across. The one exception is an empty folder, where you write the smallest starter that
  runs.
- **Never print a secret** or put one in a file. Schedules, connected tools and settings in the person's home folder each
  need a yes to that exact thing. The person signs in and pays for things themselves.
- **Ask at most five questions in total,** each with your best guess as the default.
- **Fit the size.** A small project may need two files. Every file you add is one more to keep true.

## 1. Audit

Run it in the project's top folder, and save the first result outside the project for step 5:

```bash
openfactory --json > <a temporary folder>/openfactory-before.json
```

It reads the repo and runs none of its code. Without Node 18 or newer, test each row of the standard by reading.

`facts.start` says which of three starting points it found. Tell the person which, and let them correct it:

| Found | What it means | What you do |
|---|---|---|
| `setup` | A setup exists | All the steps below. Fix what is broken before adding anything. |
| `code` | Code, but no agent setup | The same steps. The proposal is a whole first setup, sized to the project. |
| `empty` | An empty folder | Read `openfactory guide new`, and come back here for step 5. |

The script finds facts. You judge them:

1. **Confirm each ✗, + and ! yourself.** Look in hidden folders like `.claude/` too: many search tools skip them. Drop what is
   wrong here, and say so. Look at the evidence of the rows that pass too: a matching word is not always the real thing.
2. **Prove the check works.** Run the project's own tests. Then start the project the way its docs say and use one main
   flow. **Do that in a temporary copy of the project,** so it can't touch the files the person uses, and read the code for where
   it saves things: a home folder or a server is still the real one. Ask before anything that installs packages, needs a paid
   service or touches real data. Stop what you started. **If no single command starts the program and uses it, the verdict for
   `self-check` is Fix,** even though the audit passes that row: it can't see this.
3. **Read the instructions** for what a script can't see: rules that contradict each other, recipes that spell out steps an
   agent can work out, a rule the code clearly doesn't follow.
4. **Ask one question for the `?` rows:** which tools are connected, and which schedules and reviews run. Those live
   outside the repo. Their answer goes in `.openfactory.json` (`openfactory guide standard` shows how), with today's date, and only
   what they say really runs. A `?` that names a file is yours to read and settle.

## 2. Show the result

This and the proposal below go in one message. Don't stop in between to ask whether to go on.

One sentence first: what holds this project back most. Then a table with all nine rows, in the standard's order:

| Station | Row | What you have | Verdict |
|---|---|---|---|

The verdicts are **Keep**, **Fix** (there, but broken or out of date), **Add** (missing, and worth it here) and **Skip** (not
worth it here, with the reason). Name the file and line. Below it, list at most three bugs you found in the app.

## 3. Propose

1. **The files** as they would be afterwards: only those that matter to an agent, each marked `keep`, `change` or `new`,
   with a few words on why. Every row marked Fix or Add has a file or a step here, and every Skip goes in `.openfactory.json`.
2. **At most five steps,** most useful first, marking any that need the person.
3. **One question:** all of it, some of it, or change it? The questions for the `?` rows go here too. **Wait for the answer.**

A working check comes first, because everything after it depends on it. Name its one command in the proposal, and the rules it will hold:
the three to five that would hurt most if they were wrong, from the person's words, the docs or the code. Then true instructions. Schedules come last, and
never before the check passes.

## 4. Build what they said yes to

Read `openfactory guide build`, only for the rows you are changing, and the guide for the agent they use: `claude-code`,
`codex`, `grok-build`, `gemini-cli` or `opencode`. Add an agent's own files only for agents this project uses. If the
project's agent has no guide, use its current docs, and say so.

## 5. Prove it

1. Run the project's check command from start to finish. Then break its rules in a temporary copy of the project:
   - Install and build again in the copy, since a copied environment or build can still run the original's code. See the check pass there
     first. Give the copy's full path in every command that changes something, so a slip can't reach the project.
   - One rule at a time, change the line of the **program** that holds it, so that the program still runs but gets the rule wrong, like `<`
     to `<=`. Run the check, see the test for that rule fail, and put the line back. A changed test proves nothing, and neither does a
     crash, a missing package or a refused port.
   - The check still passes? Then no test holds that rule, or a second line holds it too. Break that line as well, or add a test to your
     own file. The project's existing tests stay as they are.
   - The program already breaks a rule before you touch it? In an empty folder, fix your starter. Anywhere else change neither: keep that
     test out of the command, list the bug under "Waiting on you", and make it the first job.
   - The command takes more than a few minutes? Run only the part that holds the rule, and say so.

2. Run the audit against the first result:

   ```bash
   openfactory --compare <the file from step 1>
   ```

   No saved result? Then run it without `--compare`. That never holds up the rest.

3. Look at the files (`git status`), so you report what is really there. Then end with this, every line filled in. Write "not
   checked" and why where that is the truth:

   ```
   Before and after: <both scores from the audit>
   The check passes: <the one command, and what it printed>
   It uses the program by: <how it starts it, and what it does there>
   The check fails when a rule is broken: <one line for each rule: the rule | the file and line you broke in the copy | what the check printed>
   Waiting on you: <each open thing, with the exact text or command>
   Not checked: <what you did not try>
   The first job to hand over: <one sentence>
   ```

   That first job gives the result wanted, not the steps, with a number in it where one fits, and is bigger than they would
   normally ask for. If you found a bug worth fixing, make it that.

Leave the changes uncommitted for them to read, unless they asked for a commit.
