# Changelog

## 1.9.0

- **New: a screen for all your factories.** `openfactory` in a terminal opens it: what shipped, how fast, who is at work and what waits for you, with
  the reasons when a factory needs a look. Enter adds the project you are in. An agent, which has no terminal, still gets the check.
- **New: `pace`** says what landed, how long it took and how much was repair, 7 days against the 7 before. From Git alone.
- To see what works in one project from a terminal, name the folder: `openfactory .`

## 1.8.0

- **New: your own team.** A setup now makes `factory/`: one page for each role, and one for each kind of work with its steps, who does each, when it
  goes where and where a person decides. Change them, add to them or take them out. [How](docs/factory.md).
- **The check reads it.** It finds steps that lead nowhere, roles that don't exist, an agent's own file that says something else, and any way
  through a workflow on which nobody else reads the change.
- **`setup` adds what a new role needs.** Run it again after adding one. It still changes no file that is there.
- `factory/` takes the place of `docs/roles.md` and `docs/workflows/` in new setups. A project that has those keeps them, and they still count.

## 1.7.0

- **New: rules of your own.** Under `expects` in `.openfactory.json`, a team adds what it expects on top of the standard. Each becomes a row of
  the check, marked as the team's own. [How](STANDARD.md#expecting-more-than-the-standard).
- **A factory is now a configuration.** The roles, the workflows and the nine rows for software live in
  [`factories/software/`](factories/software/factory.json) instead of in the code. A setup makes the same files as before.
- **Fixed in `run`:** a review could count although the reviewer had changed a file, when that happened in the same second Git last looked.
- **Fixed:** a very long text in the settings could make the audit hang, and comparing with an earlier result no longer calls a removed rule a fix.

## 1.6.0

- **New: `run` gives a task to an agent.** It works in a worktree of its own and leaves a handover. Another agent goes on where it stopped, or
  reviews the change in a fresh session. Works with Claude Code and Codex as they are, and with any command line agent you list.
  [How, and what to know first](docs/run.md).

## 1.5.0

- **A project with instructions of its own gets the three roles too,** unless it has agent files already. Its own rules win: where a person
  merges, a person keeps merging.
- **New in the audit:** it says when a reviewer in Claude Code has the tools to edit what it reviews. Worth a look; it fails nothing.

## 1.4.0

- **Three roles in every new setup:** lead, builder and reviewer. `docs/roles.md` says what each does and never does, for every agent. In Claude
  Code, files in `.claude/agents/` also take the editing tools from the lead and the reviewer. Both keep a shell, so there "edits nothing" is a
  rule, as all of it is in Codex. A project with instructions of its own keeps its files and gets none of these.
- **New check:** in Claude Code, `disallowedTools: Bash(git push*)` takes away the whole shell, not that one command. The audit now says so.

## 1.3.0

- **New: `openfactory watch`** compares your own numbers with your own limits, such as how long a check may take. Your job writes the numbers
  to a file, the limits stand in `.openfactory.json`, and it exits 1 when one needs a look. A number nobody measured, or an old one, never
  counts as fine. It runs nothing and sends nothing. [How to use it](docs/good-to-know.md#watch-your-own-numbers).

## 1.2.3

- A shorter README, which says first that this works with any model and any coding agent. The details moved to
  [Good to know](docs/good-to-know.md).
- A project started from an empty folder without a network also writes down what needs protecting.

## 1.2.2

- The way of working fits any kind of software: a project names what it protects under "Security", and changes to that get two reviewers. The
  list of areas that stood there before fitted some products and not others.
- The workflow pages say who merges, as `AGENTS.md` does.

## 1.2.1

- **`setup` and `new` put the building blocks in place themselves,** before the agent does anything: `AGENTS.md`, the file that points Claude
  Code to it, `.gitignore` and a CI job that runs the tests. Until now the agent wrote all of them, so one that stopped halfway left nothing.
- Four workflows come with it, one page each: build a feature, fix a bug, review a change, upkeep. They are yours to change and add to.
- They only make new files. `setup --plan` shows them and writes none.
- The way of working they bring: one agent leads, one task has one session, parts of a feature join at once, a second agent reviews, and **the
  agent merges by itself** once the check is green and the review has nothing open. People decide the risky things.

## 1.1.1

- Every command runs straight from this repository: `npx github:AgentlyLabs/openfactory`. It needs Git and Node, and no npm package.

## 1.1.0

- An answer with both a `yes` and a `skip` is now called broken. Before, it counted as a skip and showed the text of the yes.
- **The setup asks nothing.** One message sets the project up, from an empty folder too. What you want to build is a talk for afterwards: the agent
  that leads asks then. Add "show me the plan first" to see it before anything is written.
- **A command for what you need:** `new`, `setup` and `fix` hand the work to your agent. The plain audit and `check` stay as they were.
- **`report`** shows the score, what to do next and the work from your Git history, in the terminal or as one page (`--html`).
- A new description of what OpenFactory is for, and new pictures.
- The repo says [where it is going](ROADMAP.md), [how the standard changes](MAINTAINING.md) and how to [report a security problem](SECURITY.md).
- The repo has a [specification](SPEC.md), schemas, an example for each row and the measurements on their own page.

## 1.0.1

The sentence to paste names the npm package. An agent that could not open the GitHub page had searched for the name and found another
project.

## 1.0.0

First release: the standard with nine rows, the audit, the steps for all three starting points, and the check for CI.
