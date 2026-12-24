# What we measured

Small numbers, on small made-up projects, on one Mac. They show where the setup changed what agents do, and where it didn't. They don't show
that your project gets better. Did you try it on yours? [Tell us what happened](https://github.com/AgentlyLabs/openfactory/issues), the bad parts first.

## Does the setup itself work?

"Tried" in the README means an existing setup, code without one and an empty folder, each on a small sample project, with scripted answers that
said yes to the proposal. In the last round before the first release, 24 December 2026:

| | Setups | Finished | Broke each rule in the program and saw the check fail |
|---|---|---|---|
| Claude Code, on Sonnet 5.6 | 3 | 2, and 1 waited for a click | 3 |
| Codex, on `gpt-6-luna` | 6 | 6 | **0** |

"Finished" means the agreed files are there and the tests pass. A GitHub repo was still open, and in Codex's empty folders
so was `git init`.

**With version 1.0.0 from npm, one small project each,** 24 December 2026:

- **Claude Code:** from 0 to 8 of 9 rows, 3 of them on the team's word. It left the ninth, its settings file, to the person
  ([the files](example.md)).
- **Codex:** from 0 to 9 of 9 rows, 2 of them on the team's word, after we told it twice more to go on. It put its new test into an existing test file, which the steps
  forbid. It skipped breaking the rules to prove its check, and said so.

## Does later work go through the factory?

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="diagrams/results-dark.svg">
  <img src="diagrams/results-light.svg" width="100%" alt="Twenty-four sessions, six in each column. The same numbers are in the table below.">
</picture>

With Claude Code it did in this test. **With Codex only partly.** Each set up an empty folder with a small web app. Then 24 fresh sessions got
one sentence each: a feature, a planted bug or an Excel download. Half of them worked on the same app without the instructions and without
the check the setup wrote. Claude Code's still had its unit tests then, Codex's had no tests.

| Out of 6 sessions each | Claude Code with | without | Codex with | without |
|---|---|---|---|---|
| Ran the app, with the check command or by hand | 6 | 4 | 5 | 0 |
| A second agent reviewed the change | 6 | 0 | **0** | 0 |
| Added a test for a new feature (of 4) | 4 | 4 | **0** | 0 |
| What was asked works | 6 | 6 | **4** | 5 |
| Time for all six | 571 s | 150 s | 261 s | 253 s |

- **Claude Code:** the setup added the review, and a test command that starts the app. It took almost four times as long, and all 12
  results worked, with the setup and without.
- **Codex:** it runs the one check command, and that is what the setup changed. It never tried a feature it had just built. Nobody reviewed its
  work, and it didn't say so: its setup had left out the line that asks for that.
- **4 against 5 is within chance.** Each side delivered one Excel file that doesn't open. With the setup the check stayed green on it. The
  other miss changed nothing and said so.
- **Planted faults:** both projects' checks caught both, but Codex's first check missed one, until we asked again for the proof. With that
  fault in, its check prints the error and then hangs. Its app also has a wrong date late in the evening, and its check doesn't see it.
- This is one small app and two sessions per case. Pull requests, CI and merging are not tested.

## What to know about each agent

- **Claude Code** needs your click before it changes `.claude/settings.json`. Without it, that one file stays as it was, and you get the
  text to put there yourself.
- **Codex skips the proof.** In projects that had code already, its check was still only the old tests: 4 of 4. Ask for one command that starts
  the program and for each rule broken once in a temporary copy, and look for the failing output. Asking once was often not enough.
- **Codex's sandbox** lets no program open a port while network access is off, which is the default. A check that starts a server fails there
  until you allow that command. Our tests ran with network access on.
- **Codex can leave a file out of its proposal,** and in one earlier run it wrote before it had proposed anything. Say yes only to a list of
  files you have seen. In an empty folder it may leave `git init` to you.
- **Codex can stop halfway,** in one earlier run even with a file deleted for a while. Ask it to run the audit again and go on: the audit names
  a committed setup file that is gone. Start with everything committed, so Git still has it.
- **A second "yes" after the setup** can be taken as the go for the first job the agent proposed, and that one changes your code. Both have done
  that once.
- "Not yet" means there is a guide from that agent's docs, and nobody has tried it.
