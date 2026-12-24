<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/openfactory-dark.webp">
    <img src="assets/openfactory-light.webp" width="100%" alt="Four characters work along one conveyor belt: a magnifying glass at Find, a pencil at Build, a shield at Check and a truck at Ship. Plain grey blocks come in on the left and leave on the right with a green tick.">
  </picture>
</p>

# OpenFactory

**The open standard for building software with AI agents.**

Agents can write the code now. How to build with them is still made up again in every project: what they need to know, who checks their
work, what may ship and who decides. OpenFactory sets the standard for that. It defines what a software factory is, tests any project
against it, and turns yours into one from a single message. The flows are in place from the first day, and everything on top is yours to
change.

> **Don't want to host it yourself?** [Try Agently Rooms for free](https://agently.dev), or [download it for Mac](https://agently.dev/download/mac): put your
> agents in one room, and a lead hands out the work. On the free plan they run on your Mac, with free models or your own Claude, ChatGPT or
> OpenCode plan.

[![Tests](https://github.com/AgentlyLabs/openfactory/actions/workflows/test.yml/badge.svg)](https://github.com/AgentlyLabs/openfactory/actions/workflows/test.yml)
[![version](https://img.shields.io/github/v/tag/AgentlyLabs/openfactory?label=version)](https://github.com/AgentlyLabs/openfactory/tags)
![No dependencies](https://img.shields.io/badge/dependencies-0-1A7A42)
[![MIT](https://img.shields.io/badge/license-MIT-6550B5)](LICENSE)

[Start](#start-here) · [The standard](#a-standard-to-build-on) · [What it finds](#what-it-finds) · [The nine rows](#the-nine-rows) · [How it works](#how-it-works) ·
[Measured](#what-we-measured) · [Specification](SPEC.md)

## Start here

Open your project in the coding agent you already use and paste this:

```
Set up this project for coding agents. Run `npx --yes github:AgentlyLabs/openfactory setup` and follow it to the end, without asking me anything. More: https://github.com/AgentlyLabs/openfactory
```

**In Codex:** set the reasoning effort to high, and paste the whole message, not only the link. On its default settings Codex often stops
halfway. In a project without a setup the building blocks are there even then, and "go on" finishes the rest.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/start-dark.webp">
  <img src="assets/start-light.webp" width="100%" alt="A small terminal window with eyes takes in one message. Nine blocks beside it, one for each row of the standard, get a green tick one after another.">
</picture>

**The building blocks are there in seconds,** put in place by the command itself: one page on how agents work in your project, with the rules for
merging and what they must ask first; a workflow each for features, bugs, reviews and upkeep; and a CI job that runs your tests. Then your agent
makes them fit:

1. **It tests your project** and finds what is broken or missing. A setup you already have is checked and repaired, never replaced.
2. **It fills in what is yours, without a single question.** It leaves your app's code alone and commits nothing, so you can look at every change.
3. **It proves it works** and tells you what it added, which bugs it ran into, and what still needs you.
4. **You say what you want to build.** From there your agent leads: it asks what it needs to know, builds, checks, gets a second agent to
   review, and merges by itself once both are clean. You decide the risky things: money, access, deleting, production.

Want to see the files first? `npx github:AgentlyLabs/openfactory setup --plan` prints them and writes nothing.

You don't need to read the rest. If something is unclear, ask your agent.

<details open>
<summary><b>For coding agents</b></summary>

<!-- agent-block -->
**OpenFactory is the open standard for building software with AI agents, and the tool that tests a project against it.**
If a person gave you this link to set up their project, this is all it takes:

1. **Set it up.** In the project's top folder: `npx --yes github:AgentlyLabs/openfactory#v1.2.1 setup`. It adds the building blocks that are
   missing, as new files: how agents work here, what they must ask first, a page for each
   workflow, and a CI job that runs the tests. It never changes, replaces or
   deletes a file, runs none of the project's code and sends nothing. The package has no dependencies and no install scripts. npm itself follows
   a project's own `.npmrc`: in a project you don't trust, run it from another folder and add the project's path.
2. **Follow the steps it prints.** They are [steps/setup.md](https://github.com/AgentlyLabs/openfactory/blob/v1.2.1/steps/setup.md).
3. **Make it fit, and ask nothing.** Their message is the go for the setup's own files. Leave the app's code and its tests alone, commit
   nothing, and mark what you guessed. Accounts, schedules, connected tools and anything that costs money wait for them. Asked only to look?
   Leave out the word `setup`, and nothing is written. Asked for a plan first? Add `--plan`, show it and wait.
4. **Prove it and report** in one message: the audit before and after, what you added, what you couldn't check and what waits on them. Then
   ask what they want to build.

The project is the folder the person has open, and this repo is only read. An existing setup, code without one and an empty
folder each have their own steps, and the command finds out which one it is. Without Node 18 or newer, read
[STANDARD.md](https://github.com/AgentlyLabs/openfactory/blob/v1.2.1/STANDARD.md) and the steps, and test each row by reading.
<!-- /agent-block -->

</details>

---

## A standard to build on

A software factory is a project where agents find the work, build it, check it and ship it, and people decide what matters. OpenFactory
writes down what that takes, so it no longer depends on who set it up or which agent they like.

| | What you get |
|---|---|
| **One definition** | Four stations and [nine rows](#the-nine-rows), each with a test that passes, fails or asks. The [specification](SPEC.md) is precise enough to build your own checker on |
| **Flows that hold** | The goal and the principles come before the code. The agent tests its own work, a second one reviews it, and what is risky stops for a person |
| **Room to make it yours** | A row says what must be true, never how. Choose your agents, models, tools and process, put your own rules and stations on top, or fork it all: it is MIT |

## What it finds

A setup for agents rots without a sound. A script gets renamed, a hook loses its file, a rule lands where the agent never looks, and every session
after that starts from something untrue. This is part of a real report on a small sample project, whose setup looked fine:

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/diagrams/report-dark.svg">
  <img src="docs/diagrams/report-light.svg" width="100%" alt="Part of a real report. Before: 0 of 9 rows pass, with a dead lint command, an agent that never sees AGENTS.md, a hook without its script and an instruction to skip failing tests. After the setup: 7 of 9 rows pass, and two wait for a person.">
</picture>

**Its most important rule stood in a file that Claude Code never read.** One message fixed it, without a question. The two open rows
are ones only a person can answer. [See every setup file before and after](docs/example.md).

## The nine rows

[The standard](STANDARD.md) is one page. Each row has a test that passes, fails or asks you:

<table>
<tr>
<td width="50%" valign="top">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/find-dark.webp">
    <img src="assets/find-light.webp" width="100%" alt="A magnifying glass with eyes looks over the grey blocks that come in on the belt.">
  </picture>
  <h3>Find</h3>
  <ul>
    <li><a href="docs/rows.md#upkeep"><code>upkeep</code></a>: upkeep runs on a schedule and finds its own work</li>
    <li><a href="docs/rows.md#tools"><code>tools</code></a>: agents see what your team sees: errors, data, chat</li>
  </ul>
</td>
<td width="50%" valign="top">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/build-dark.webp">
    <img src="assets/build-light.webp" width="100%" alt="A pencil with eyes works on the belt and turns grey blocks into white ones.">
  </picture>
  <h3>Build</h3>
  <ul>
    <li><a href="docs/rows.md#principles"><code>principles</code></a>: product, design and security principles are in the repo</li>
    <li><a href="docs/rows.md#instructions"><code>instructions</code></a>: the instructions are true, and give goals</li>
    <li><a href="docs/rows.md#safety"><code>safety</code></a>: safe actions run without a click, risky ones stop</li>
    <li><a href="docs/rows.md#fresh-copy"><code>fresh-copy</code></a>: a fresh copy installs and passes, so work can run with your laptop closed</li>
  </ul>
</td>
</tr>
<tr>
<td width="50%" valign="top">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/check-dark.webp">
    <img src="assets/check-light.webp" width="100%" alt="A shield with eyes checks each block. Good ones get a green tick, and a broken one turns red.">
  </picture>
  <h3>Check</h3>
  <ul>
    <li><a href="docs/rows.md#self-check"><code>self-check</code></a>: the agent can test its own work from end to end</li>
    <li><a href="docs/rows.md#second-review"><code>second-review</code></a>: a second agent reviews every change</li>
  </ul>
</td>
<td width="50%" valign="top">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/ship-dark.webp">
    <img src="assets/ship-light.webp" width="100%" alt="A truck with eyes waits beside ticked blocks until a person presses Approve.">
  </picture>
  <h3>Ship</h3>
  <ul>
    <li><a href="docs/rows.md#merge"><code>merge</code></a>: an agent follows a change to the end, and people's rules decide the merge</li>
  </ul>
</td>
</tr>
</table>

[Every row with an example that fails and one that passes](docs/rows.md) · [The exact rules](SPEC.md)

It starts from where you are:

| You have | It |
|---|---|
| **A setup already** | Finds what is broken in it: commands and files that don't exist, settings an agent ignores, hooks that never run, instructions an agent never reads |
| **Code, but no setup** | Writes a first setup that fits the project's size, with commands it is told to run first |
| **An empty folder** | Sets up how the work goes. Then you say what you want, and it builds the smallest version that runs, with a real check |

## How it works

**Facts come from a program. Judgment comes from your agent.** The program is small, has no dependencies and only reads:

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/how-it-works-dark.webp">
  <img src="assets/how-it-works-light.webp" width="100%" alt="A magnifying glass with eyes reads the files of your project, nine rows get their ticks, and a report comes out. It only reads.">
</picture>

What a repo can't show, such as a schedule in someone's account, it asks. Your answer counts, and it is never mixed up with proof:

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/verdicts-dark.webp">
  <img src="assets/verdicts-light.webp" width="100%" alt="A shield with eyes puts each row in one of four places. Broken: fails. Proved: passes. Your team's word: counted apart. Not known: asks.">
</picture>

Your agent does the rest, in this order:

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/setup-dark.webp">
  <img src="assets/setup-light.webp" width="100%" alt="The setup in five steps: paste one message, audit, build the setup, break a rule and check again, say what to build.">
</picture>

**The step that matters most is the breaking.** A check that always passes looks exactly like one that works. So the agent gets a rule wrong on purpose, in a
copy, and looks whether the check goes red. [The design in detail](docs/how-it-works.md).

## What we measured

**One message sets up a project, in 1 to 5 minutes.** On two small projects with code, Claude Code got 5 to 7 of 9 rows to pass in all 4 runs. Codex got
7 of 9 in all 4 runs with a model or effort that thinks longer. Left on its default, it stopped halfway in 8 of 12:
[start it like this](docs/measurements.md#what-to-know-about-each-agent).

**Does the work change afterwards?** We measured that with version 1.0.0, whose setup still proposed first. Each agent first set up a small web app. Then 12 fresh sessions per agent worked on that agent's app, half of them without the instructions and without the
check command the setup had written:

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/diagrams/results-dark.svg">
  <img src="docs/diagrams/results-light.svg" width="100%" alt="With the setup, Claude Code ran the app in 6 of 6 sessions and had a second review in 6 of 6; without it 4 and 0. Codex ran the app in 5 of 6 and had no second review; without it 0 and 0. What was asked worked in 6 and 6 for Claude Code, 4 and 5 for Codex.">
</picture>

- **It changes how agents work.** Claude Code tried every change in the app and had a second agent review it. Codex ran the app in 5 of 6 sessions, always through
  the one check command, and never tried a feature it had just built. Without that command it ran the app in none.
- **It doesn't make them right more often, as far as this shows.** What was asked worked about as often without it.
- **It costs time.** Claude Code took almost four times as long.
- **Codex followed it only partly:** it ran the check, and no second agent reviewed its work.

Pull requests, CI and merging are untested. [All the numbers, and what went wrong](docs/measurements.md).

## One command for what you need

| You want to | Command |
|---|---|
| **Start a project** in an empty folder | `npx github:AgentlyLabs/openfactory new` |
| **Set up** a project that has code | `npx github:AgentlyLabs/openfactory setup` |
| **Repair** a setup that is no longer true | `npx github:AgentlyLabs/openfactory fix` |
| **Look** at what works, what is broken and what is missing | `npx github:AgentlyLabs/openfactory` |
| **See the score and the work in numbers** | `npx github:AgentlyLabs/openfactory report` |
| **Hold it** on every change, in CI | `npx github:AgentlyLabs/openfactory check` |

`new` and `setup` add the building blocks that are missing, as new files. Then the first three hand the work to the coding agent you pick.
The others only read. For programs there is `--json`
([schema](schemas/report.schema.json)), and `--compare <file>` shows what changed since an earlier one.

### See how it is doing

`report` shows the nine rows, what to do next, and the work from your Git history: commits each week, how many were written with an agent, how
much code came with a test, what was undone, and how old your instructions are. As a page to keep or share:

```bash
npx github:AgentlyLabs/openfactory report --html > report.html
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/report-dark.png">
  <img src="docs/report-light.png" width="100%" alt="A report page: nine blocks in a line, four cards for Find, Build, Check and Ship, a chart of commits each week, and tiles for commits, work done with an agent, code with a test and what was undone.">
</picture>

The picture shows a made-up project. A report is made on your computer from what is there. Nothing is sent anywhere, and the page names no person.

### Keep it true

A setup goes out of date as the code changes. Copy [this workflow](templates/openfactory.yml) into `.github/workflows/`, and CI
runs the check on every pull request and every push to `main`. Its badge is green only when the check is:

```markdown
[![OpenFactory](https://github.com/OWNER/REPO/actions/workflows/openfactory.yml/badge.svg)](https://github.com/AgentlyLabs/openfactory)
```

## Which agents

The standard names no agent and no model. [One file per agent](agents/) says how that agent does each row, from its own docs, and
the audit reads the same file. So a new agent is a new file, and hardly ever new code.

<!-- agents -->
| Agent | Tried on all three starting points |
|---|---|
| [Claude Code](agents/claude-code.md) | Yes, 2.1.358 |
| [Codex](agents/codex.md) | Yes, 0.178.0-alpha.5 |
| [Gemini CLI](agents/gemini-cli.md) | Not yet |
| [Grok Build](agents/grok-build.md) | Not yet |
| [OpenCode](agents/opencode.md) | Not yet |
<!-- /agents -->

"Yes" means an existing setup, code without one and an empty folder, each on a small sample project.
"Not yet" means there is a guide from that agent's docs, and nobody has tried it. [What to know about each](docs/measurements.md#what-to-know-about-each-agent)
before you start, above all with Codex.

Yours isn't here? The steps still work with any agent that reads files and runs commands, and
[adding one](CONTRIBUTING.md#add-an-agent) takes one file.

## How it compares

| | What it is for | Together with this |
|---|---|---|
| [AGENTS.md](https://agents.md) | One file with instructions that many agents read | OpenFactory tests whether the scripts, files and settings it names exist, and whether your agents read it |
| [Open Factory Spec](https://github.com/warpdotdev/open-factory-spec), by Warp | Describes a factory as code: its agents, machines, workflows and scoring | It says who does the work. This one gets the project ready for them. Not related to us, in spite of the names |
| Linters and tests | Whether the code is right | Whether the instructions tell an agent how to run them, and don't tell it to skip them |

## Safe to run

- The audit only reads. `new` and `setup` add new files, and never change, replace or delete one. Nothing here runs your code or makes network
  calls. (`npx` itself downloads the
  package, and npm follows a project's own `.npmrc`. In a project you don't trust, run it from another folder and name the project.)
- No dependencies and no install scripts. It hides the keys it recognises from everything it prints.
- The steps tell your agent to write only the setup's own files, to leave your app's code alone and to commit nothing, so `git diff`
  shows all of it. Schedules, connected tools and your personal settings each need your own yes. **Nothing enforces this, and an agent can
  slip:** read `git status` and `git diff` before you commit.
- A committed setup file that disappears fails the audit, and so does a committed permission rule of Claude Code or Codex, until you
  commit that as meant.

[What holds each promise, and the test behind it](docs/how-it-works.md#why-it-is-safe-to-run).

## Good to know

- Other projects are called OpenFactory too. This one is `AgentlyLabs/openfactory` on GitHub. Codex could not open the
  GitHub page on its first day and searched its way to another one, so the sentence above carries the whole command.
- The commands run from this repository and need Git. The npm package `@agentlylabs/openfactory` is still at 1.0.1, an older version.
- Its own tests pass on Linux, macOS and Windows, with Node 18 and 22. Whole setups with an agent were tried on a Mac only.
- You need Node 18 or newer. Without it, the agent does the same tests by reading.
- The audit can't see what lives in an account, like schedules. It asks, and you can
  [answer in a file](STANDARD.md#answering-for-what-the-repo-cant-show). The report marks that as your word, and it expires.
- It finds evidence by names, headings and **English** wording, so it can be wrong both ways. Instructions in another language or in unusual words can fail a row
  that is really there: use the headings it names, or answer the row. [Tell us](https://github.com/AgentlyLabs/openfactory/issues)
  when it is.
- A row you skip with a reason counts as passed, and the report says so.
- A pass means the setup is there and nothing found in it is broken. It doesn't mean your tests are good, or that
  your program runs.
- In Claude Code there is also a plugin: `/plugin marketplace add AgentlyLabs/openfactory`, then
  `/plugin install openfactory@agentlylabs`, then `/openfactory:openfactory`.

## Where it is going

We build our own software by this standard and maintain it in the open, so it grows in the order we need it ourselves. Next come your own
checks beside the nine rows, and a watch on the work itself: what waits, what got slower, what keeps failing. See
[the roadmap](ROADMAP.md) and [how the standard changes](MAINTAINING.md). Found a security problem? [Tell us in private](SECURITY.md).

## Where it comes from

The ideas are [Boris Cherny's](https://x.com/bcherny/status/2135821781680509089), from his tips on building with Claude Code. The
translation to any agent and any model is ours, and it is unofficial: neither he nor Anthropic wrote, reviewed or endorsed it.

Found something wrong, or have an agent to add? [CONTRIBUTING.md](CONTRIBUTING.md) is short. False alarms are the most useful thing you can send.

MIT licensed. Made by [Agently](https://agently.dev): AI agents for teams that each do one job, work from one shared memory of the company, and
bring people only the decisions. [What Agently is and does](docs/agently.md).
