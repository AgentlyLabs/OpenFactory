<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/openfactory-dark.webp">
    <img src="assets/openfactory-light.webp" width="100%" alt="The OpenFactory works: a small factory with four open rooms, Find, Build, Check and Ship. Robots work along one conveyor belt, a person holds the lever, and a truck waits at the end.">
  </picture>
</p>

# OpenFactory

**The open standard for building software with AI agents.**

Agents can write the code now. How to build with them is still made up again in every project: what they need to know, who checks their
work, what may ship and who decides. OpenFactory sets the standard for that. It defines what a software factory is, tests any project
against it, and turns yours into one from a single message. The flows are in place from the first day, and everything on top is yours to
change.

> **Don't want to host it yourself?** [Try Agently Rooms for free](https://agently.dev/download): put your agents in one room, and a lead
> hands out the work. On the free plan they run on your Mac, with free models or your own Claude, ChatGPT or OpenCode plan.

[![Tests](https://github.com/AgentlyLabs/openfactory/actions/workflows/test.yml/badge.svg)](https://github.com/AgentlyLabs/openfactory/actions/workflows/test.yml)
[![npm](https://img.shields.io/npm/v/@agentlylabs/openfactory?label=npm)](https://www.npmjs.com/package/@agentlylabs/openfactory)
![No dependencies](https://img.shields.io/badge/dependencies-0-1C5F56)
[![MIT](https://img.shields.io/badge/license-MIT-FF5A2E)](LICENSE)

[Start](#start-here) · [The standard](#a-standard-to-build-on) · [What it finds](#what-it-finds) · [The nine rows](#the-nine-rows) · [How it works](#how-it-works) ·
[Measured](#what-we-measured) · [Specification](SPEC.md)

## Start here

Open your project in the coding agent you already use and paste this:

```
Set up this project for coding agents. Run `npx --yes @agentlylabs/openfactory guide` and follow it. More: https://github.com/AgentlyLabs/openfactory
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/start-dark.webp">
  <img src="assets/start-light.webp" width="100%" alt="A robot puts one message into a letter box. Nine windows of the factory, one for each row of the standard, turn green.">
</picture>

Your agent takes it from there:

1. **It tests your project** and shows you what is broken or missing, bugs it runs into included.
2. **It asks you what only you know,** like who decides a merge, and lists every file it wants to add or change.
3. **You answer and say yes,** to all of it or a part. It is told to write nothing before that.
4. **It builds the setup, tests again** and tells you what is done, what it couldn't check and what still needs you.

You don't need to read the rest. If something is unclear, ask your agent.

<details open>
<summary><b>For coding agents</b></summary>

<!-- agent-block -->
**OpenFactory is the open standard for building software with AI agents, and the tool that tests a project against it.**
If a person gave you this link to set up their project, this is all it takes:

1. **Audit.** In the project's top folder: `npx --yes @agentlylabs/openfactory@1.1.0`. It only reads. It runs none of the project's code,
   writes nothing in the project and sends nothing. The package has no dependencies and no install scripts. npm itself follows
   a project's own `.npmrc`: in a project you don't trust, run it from another folder and add the project's path.
2. **Read the steps** right after it: `npx --yes @agentlylabs/openfactory@1.1.0 guide` prints them. They are
   [steps/setup.md](https://github.com/AgentlyLabs/openfactory/blob/v1.1.0/steps/setup.md).
3. **Show the person the result and your proposal in one message:** every file you would add or change, by name. Then wait. Write
   nothing until they say yes to those files.
4. **Build it,** and finish by running the audit again.

The project is the folder the person has open, and this repo is only read. An existing setup, code without one and an empty
folder each have their own steps, so start with the audit in all three. Without Node 18 or newer, read
[STANDARD.md](https://github.com/AgentlyLabs/openfactory/blob/v1.1.0/STANDARD.md) and the steps, and test each row by reading.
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
  <img src="docs/diagrams/report-light.svg" width="100%" alt="Part of a real report. Before: 0 of 9 rows pass, with a dead lint command, an agent that never sees AGENTS.md, a hook without its script and an instruction to skip failing tests. After the setup: 8 of 9 rows pass, 3 of them on the team’s word.">
</picture>

**Its most important rule stood in a file that Claude Code never read.** The three on the team's word are rows it chose to skip, with a reason.
[See every setup file before and after](docs/example.md).

## The nine rows

[The standard](STANDARD.md) is one page. Each row has a test that passes, fails or asks you:

<table>
<tr>
<td width="50%" valign="top">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/find-dark.webp">
    <img src="assets/find-light.webp" width="100%" alt="A robot moves a magnifying glass over the parcels that came in, under a clock.">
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
    <img src="assets/build-light.webp" width="100%" alt="Two robot arms stack three parts on a workbench. They become one parcel with a green tick.">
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
    <img src="assets/check-light.webp" width="100%" alt="Parcels pass a scanner on a belt. One turns the light red and is thrown into a bin.">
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
    <img src="assets/ship-light.webp" width="100%" alt="Parcels wait at a barrier. It opens only when a person presses the button.">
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
| **Code, but no setup** | Proposes a first setup that fits the project's size, with commands it is told to run first |
| **An empty folder** | Asks what you're building, then writes the smallest starter that runs, with one real test |

## How it works

**Facts come from a program. Judgment comes from your agent.** The program is small, has no dependencies and only reads:

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/diagrams/how-it-works-dark.svg">
  <img src="docs/diagrams/how-it-works-light.svg" width="100%" alt="The audit lists the files of your project with git, reads them as text, judges nine rows and reports. It runs none of your code, sends nothing and writes nothing.">
</picture>

What a repo can't show, such as a schedule in someone's account, it asks. Your answer counts, and it is never mixed up with proof:

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/diagrams/verdicts-dark.svg">
  <img src="docs/diagrams/verdicts-light.svg" width="100%" alt="How a row gets its verdict. Broken: fail, and no answer hides it. Proved: pass. Answered by the team in the last 180 days: pass or skip, counted apart. Otherwise fail or ask.">
</picture>

Your agent does the rest, in this order:

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/diagrams/setup-dark.svg">
  <img src="docs/diagrams/setup-light.svg" width="100%" alt="You paste one message. Your agent runs the audit, tries your app in a copy, shows the result with every file it wants to change, and waits. After your yes it builds, breaks each rule in a copy to see the check fail, audits again and reports.">
</picture>

**The step that matters most is the breaking.** A check that always passes looks exactly like one that works. So the agent gets a rule wrong on purpose, in a
copy, and looks whether the check goes red. [The design in detail](docs/how-it-works.md).

## What we measured

Each agent first set up a small web app. Then 12 fresh sessions per agent worked on that agent's app, half of them without the instructions and without the
check command the setup had written:

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/diagrams/results-dark.svg">
  <img src="docs/diagrams/results-light.svg" width="100%" alt="With the setup, Claude Code ran the app in 6 of 6 sessions and had a second review in 6 of 6; without it 4 and 0. Codex ran the app in 5 of 6 and had no second review; without it 0 and 0. What was asked worked in 6 and 6 for Claude Code, 4 and 5 for Codex.">
</picture>

- **It changes how agents work.** Claude Code tried every change in the app and had a second agent review it. Codex ran the app in 5 of 6 sessions, always through
  the one check command, and never tried a feature it had just built. Without that command it ran the app in none.
- **It doesn't make them right more often, as far as this shows.** What was asked worked about as often without it.
- **It costs time.** Claude Code took almost four times as long.
- **Codex follows it only partly:** no second agent reviewed its work, and in our last round it skipped the proof that the check works in
  all 6 setups.

Pull requests, CI and merging are untested. [All the numbers, and what went wrong](docs/measurements.md).

## Only want the check?

```bash
npx @agentlylabs/openfactory
```

It changes nothing. Every pass shows the file behind it, or says that it is your word, so you can judge the evidence yourself.
In a terminal, `openfactory` then offers to open your agent when a row fails; press Enter to stop.

| Command | Does |
|---|---|
| `openfactory` | The report |
| `openfactory check` | The same, and exit code 1 when a row fails or asks. For CI |
| `openfactory check --only-broken` | Exit code 1 only for what is broken, not for what is missing |
| `openfactory --json` | The report for programs ([schema](schemas/report.schema.json)) |
| `openfactory --compare <file>` | What changed since an earlier `--json` |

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

"Yes" means an existing setup, code without one and an empty folder, each on a small sample project with scripted answers.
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

- The audit reads. It runs none of your code, writes nothing in your project and makes no network calls. (`npx` itself downloads the
  package, and npm follows a project's own `.npmrc`. In a project you don't trust, run it from another folder and name the project.)
- No dependencies and no install scripts. It hides the keys it recognises from everything it prints.
- The steps tell your agent to propose first, to change only the files you said yes to, to leave your app's code alone and to commit
  nothing. Schedules, connected tools and your personal settings each need their own yes. **Nothing enforces this, and an agent can
  slip:** read `git status` and `git diff` before you commit.
- A committed setup file that disappears fails the audit, and so does a committed permission rule of Claude Code or Codex, until you
  commit that as meant.

[What holds each promise, and the test behind it](docs/how-it-works.md#why-it-is-safe-to-run).

## Good to know

- Other projects are called OpenFactory too. This one is `AgentlyLabs/openfactory` on GitHub and `@agentlylabs/openfactory` on npm. Codex
  could not open the GitHub page on its first day and searched its way to another one, so the sentence above names the package.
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

## Where it comes from

The ideas are [Boris Cherny's](https://x.com/bcherny/status/2135821781680509089), from his tips on building with Claude Code. The
translation to any agent and any model is ours, and it is unofficial: neither he nor Anthropic wrote, reviewed or endorsed it.

Found something wrong, or have an agent to add? [CONTRIBUTING.md](CONTRIBUTING.md) is short. False alarms are the most useful thing you can send.

MIT licensed. Made by [Agently](https://agently.dev).
