<p align="center">
  <img src="assets/screen.webp" width="100%" alt="The screen opens with the builder at its belt, then shows two factories, then the overview, the performance and the numbers of a real one">
</p>

<h1 align="center">OpenFactory</h1>

<p align="center"><b>The open standard for software factories run by AI agents.</b><br>Any model. Any coding agent. Your own team and rules.</p>

<p align="center">
  <a href="https://github.com/AgentlyLabs/openfactory/actions/workflows/test.yml"><img src="https://github.com/AgentlyLabs/openfactory/actions/workflows/test.yml/badge.svg" alt="Tests"></a>
  <a href="https://github.com/AgentlyLabs/openfactory/tags"><img src="https://img.shields.io/github/v/tag/AgentlyLabs/openfactory?label=version" alt="version"></a>
  <img src="https://img.shields.io/badge/dependencies-0-1A7A42" alt="No dependencies">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-6550B5" alt="MIT"></a>
</p>

Agents do good work when the place they work in is set up well: clear roles, a way for work to move, checks that can fail, and limits on what
they decide alone. **OpenFactory gives you that place, as plain files you own.**

One message turns your project into a software factory: agents build, check, review and ship, and you decide what matters.

> ### Don't want to host it yourself? Use Agently Rooms
>
> **[Agently](https://agently.dev)** is the company behind OpenFactory. It gives your team AI agents that each do one job, share one memory of your
> company, and bring you only the decisions.
>
> **An Agently Room is this same idea, as an app.** A lead and its agents plan the work, do it and report back in one place, for any kind of work,
> not only software. Nothing to host, and nothing to set up in a repo.
>
> **[Try Agently Rooms for free](https://agently.dev)** · [Download for Mac](https://agently.dev/download/mac) · [How the two compare](#the-same-idea-as-an-app-agently-rooms)

## Start here

Open your project in your coding agent and paste this:

```
Set up this project for coding agents. Run `npx --yes github:AgentlyLabs/openfactory setup` and follow it to the end, without asking me anything. More: https://github.com/AgentlyLabs/openfactory
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/start-dark.webp">
  <img src="assets/start-light.webp" width="100%" alt="A small terminal window with eyes takes in one message. Nine blocks beside it, one for each row of the standard, get a green tick one after another.">
</picture>

1. **The building blocks appear in seconds:** how agents work here, a `factory/` folder with three roles and four workflows and, for common stacks, a CI job that runs your tests.
2. **Your agent makes them fit.** No questions, no changes to your app's code, nothing committed.
3. **You say what to build.** Your agent builds it, checks it, has a second agent review it, and merges by itself once both are clean.

You decide the risky things: money, access, deleting, production. A project that already has instructions keeps them, and your agent repairs what is wrong.

## See how it runs

```bash
npx github:AgentlyLabs/openfactory
```

This opens the screen at the top of this page: what shipped, how fast, who is at work and what waits for you, for all your factories. The
first time, Enter adds the project you are in.

**This is our own factory, live:** Agently, built by agents. The numbers are real, and the names of the tasks are covered.

<img src="assets/screen-performance.png" width="100%" alt="The performance page of Agently: a chart of changes shipped each day for 14 days, and this week against the one before for changes shipped, time to land and repairs">

It reads Git, your setup, and the tasks you gave to agents with `run`. Agents you opened by hand it can't see, unless
[a command of yours tells it](docs/good-to-know.md#your-own-numbers-and-agents-on-the-screen).

## The same idea as an app: Agently Rooms

OpenFactory sets up a factory in your code, and you run it from a terminal. **An Agently Room is the same idea as an app:** a lead and its agents
work together in one place, for any kind of work, with nothing to set up in a repo.

| Your factory here | In an Agently Room |
|---|---|
| A lead who hands out the work | A lead who plans, hands out the work and reports back |
| Roles, each with a page | Agents with one job each, and your teammates next to them |
| Workflows | Standing work that you ask for in plain words |
| Rules in the project | The room's memory, which every agent in it follows |
| Risky steps wait for a person | A card asks you before an agent sends, deletes or pays |
| `openfactory`, the screen | The room's status: its goal, its tasks and who does what |
| Your own Claude or ChatGPT plan | The same plan, on your Mac |

**Take OpenFactory** to run a factory inside your own code, from a terminal. **Take a Room** when you want the team without running it yourself,
or for work outside code. They are two products: a room doesn't check a repo against the nine rows, and OpenFactory needs no account.

Agently is free to start, without a card, on a Mac with Apple silicon: with free models, or with your own Claude, ChatGPT or OpenCode plan.
[What Agently is and does](docs/agently.md)

**[Try Agently Rooms for free](https://agently.dev)** or [download it for Mac](https://agently.dev/download/mac).

## What a factory is

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/openfactory-dark.webp">
    <img src="assets/openfactory-light.webp" width="100%" alt="Four characters work along one conveyor belt: a magnifying glass at Find, a pencil at Build, a shield at Check and a truck at Ship. Plain grey blocks come in on the left and leave on the right with a green tick.">
  </picture>
</p>

**Six pillars, the same in every factory. What you put in them makes it yours.**

| Pillar | The question it answers | In the software factory |
|---|---|---|
| **Roles** | Who does what? | A lead, a builder and a reviewer. Nobody reviews their own change |
| **Workflows** | How does work move? | Build a feature, fix a bug, review a change, weekly upkeep |
| **Checks** | How do we know it's good? | The project's own tests, a try of the real program, a second agent |
| **Limits** | What waits for a person? | Money, access, deleting, production |
| **Standard** | Does all of it still hold? | [Nine rows](#the-nine-rows), one test for each |
| **Numbers** | Does work flow? | Yours, held to your own limits |

**Software engineering is the default, and the only factory that is ready.** It is [a folder of plain files](factories/software), so that other
kinds of work can follow. [What comes next](ROADMAP.md#more-factories)

## Make it yours

The default is a start, not a rule. Tell your agent what you want, and it changes the page:

| Say | What changes |
|---|---|
| *"Add a security reviewer for payments"* | [Your team](docs/factory.md): the roles, and who hands work to whom |
| *"I want to approve every release"* | [Your workflows](docs/factory.md): the steps, and where a person decides |
| *"Work must be claimed before it is edited"* | [Your rules](STANDARD.md#expecting-more-than-the-standard): a row of your own, next to the nine |
| *"A merge may wait 15 minutes at most"* | [Your numbers](docs/good-to-know.md#watch-your-own-numbers): a limit, and why it matters |

A step in a workflow is this short. The check says so when it leads nowhere, or lets a change through unread:

```markdown
## Review
- By: reviewer
- Next: build, when a finding breaks something
- Next: merge, when nothing is open
```

We use it on our own repo first, with our own roles, rules and numbers.

## Works with any CLI

OpenFactory is **model agnostic and CLI agnostic**. If your coding agent can read files and run commands, it can set this up: Claude Code, Codex, Gemini CLI,
Grok Build, OpenCode, Antigravity, Cursor or any other, with any model.

What it sets up is plain files in your repo, so the instructions and workflows stay when you switch agents or use several. Settings and connected tools are set
per agent, and these have a guide of their own:

<!-- agents -->
[Claude Code](agents/claude-code.md) · [Codex](agents/codex.md) · [Gemini CLI](agents/gemini-cli.md) · [Grok Build](agents/grok-build.md) · [OpenCode](agents/opencode.md) · [add yours](CONTRIBUTING.md#add-an-agent)
<!-- /agents -->

We run our own test setups with Claude Code and Codex. Tried another one? [Tell us how it went](https://github.com/AgentlyLabs/openfactory/issues).

| You have | You get |
|---|---|
| **An empty folder** | The way of working first, then the smallest version that runs |
| **Code, but no setup** | A first setup that fits the project |
| **A setup already** | What is broken in it, found and repaired, never replaced |

## The nine rows

What the software factory is held to: four stations, nine rows, one test for each. [The standard](STANDARD.md) is one page.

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

A row says what must be true, never how.

## What it finds

A setup for agents breaks without a sound: a renamed script, a hook without its file, a rule where the agent never looks.

<img src="assets/setup-page.webp" width="100%" alt="The Setup page of the screen for a small sample project. Before the setup, 0 of 9 rows hold: a lint command that does not exist, an agent that never sees AGENTS.md, a hook without its script, an instruction to skip failing tests. After it, 7 of 9 hold, and two wait for a person.">

The Setup page of the screen, before and after, on a small sample project. [See every file before and after](docs/example.md).

## How it works

**A small program finds the facts. Your agent does the judging.**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/how-it-works-dark.webp">
  <img src="assets/how-it-works-light.webp" width="100%" alt="A magnifying glass with eyes reads the files of your project, nine rows get their ticks, and a report comes out. It only reads.">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/setup-dark.webp">
  <img src="assets/setup-light.webp" width="100%" alt="The setup in five steps: paste one message, audit, build the setup, break a rule and check again, say what to build.">
</picture>

**The step that matters most is the breaking.** The agent gets a rule wrong on purpose, in a copy, and sees whether the check goes red.
[The design in detail](docs/how-it-works.md).

## Commands

Each one starts with `npx github:AgentlyLabs/openfactory`:

| Add | To |
|---|---|
| `new` | Start a project in an empty folder |
| `setup` | Set up a project that has code. With `--plan` it shows the files and writes none |
| `fix` | Repair a setup that is no longer true |
| nothing | Open the screen with all your factories. An agent gets the check instead |
| `.` | See what works, what is broken and what is missing in this project |
| `open [folder]` | Add a project to the screen, and open it |
| `pace` | See what shipped and how fast, 7 days against the 7 before |
| `report` | See the score and the work in numbers. With `--html > report.html` it is a page to share |
| `run "<task>"` | Give a task to Claude Code, Codex or any agent you list, in a worktree of its own. Another one goes on or reviews. [How](docs/run.md) |
| `watch` | Hold your own numbers to your own limits, such as how long a check may take. [How](docs/good-to-know.md#watch-your-own-numbers) |
| `check` | Hold it on every change, [in CI](templates/openfactory.yml) |

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/report-dark.png">
  <img src="docs/report-light.png" width="100%" alt="A report page: nine blocks in a line, four cards for Find, Build, Check and Ship, a chart of commits each week, and tiles for commits, work done with an agent, code with a test and what was undone.">
</picture>

A report of a made-up project. It is made on your computer, and nothing is sent anywhere.

## What we measured

- **Setup takes 1 to 5 minutes.** On small sample projects with code, Claude Code got 5 to 7 of 9 rows to pass.
- **Agents check their work more.** In a small test with version 1.0.0, Claude Code tried every change in the app and had a second agent review it. Codex ran
  the check in 5 of 6 sessions, and skipped the review.
- **It takes Claude Code longer,** almost four times in that test, and the results weren't right more often. Codex took about as long as before.
- Pull requests, CI and merging are untested.

[All the numbers, and what went wrong](docs/measurements.md).

## Safe to run

- **Setup only adds files.** It never changes, replaces or deletes one, and runs none of your code. Repairs are your agent's work.
- **An agent starts only when you ask:** when you pick one after a setup, or with `run`, in a worktree apart from your folder. Use it in projects you trust: the agent runs their checks.
- **No dependencies, no install scripts, nothing sent.**
- **Your agent is told to leave your app's code alone and commit nothing.** Nothing enforces that, so read `git status` and `git diff` before you commit.

It needs Git and Node 18 or newer. [What holds each promise](docs/how-it-works.md#why-it-is-safe-to-run) · [Good to know](docs/good-to-know.md)

<details>
<summary><b>For coding agents: the exact steps</b></summary>

<!-- agent-block -->
**OpenFactory is the open standard for building software with AI agents, and the tool that tests a project against it.**
If a person gave you this link to set up their project, this is all it takes:

1. **Set it up.** In the project's top folder: `npx --yes github:AgentlyLabs/openfactory#v1.9.0 setup`. It adds the building blocks that are
   missing, as new files: how agents work here, what they must ask first, a page for each
   workflow, and a CI job that runs the tests. It never changes, replaces or
   deletes a file, runs none of the project's code and sends nothing. The package has no dependencies and no install scripts. npm itself follows
   a project's own `.npmrc`: in a project you don't trust, run it from another folder and add the project's path.
2. **Follow the steps it prints.** They are [steps/setup.md](https://github.com/AgentlyLabs/openfactory/blob/v1.9.0/steps/setup.md).
3. **Make it fit, and ask nothing.** Their message is the go for the setup's own files. Leave the app's code and its tests alone, commit
   nothing, and mark what you guessed. Accounts, schedules, connected tools and anything that costs money wait for them. Asked only to look?
   Leave out the word `setup`, and nothing is written. Asked for a plan first? Add `--plan`, show it and wait.
4. **Prove it and report** in one message: the audit before and after, what you added, what you couldn't check and what waits on them. Then
   ask what they want to build.

The project is the folder the person has open, and this repo is only read. An existing setup, code without one and an empty
folder each have their own steps, and the command finds out which one it is. Without Node 18 or newer, read
[STANDARD.md](https://github.com/AgentlyLabs/openfactory/blob/v1.9.0/STANDARD.md) and the steps, and test each row by reading.
<!-- /agent-block -->

</details>

## Join in

[Roadmap](ROADMAP.md) · [Specification](SPEC.md) · [Contributing](CONTRIBUTING.md) · [How the standard changes](MAINTAINING.md) · [Security](SECURITY.md)

We build our own software by this standard and maintain it in the open. False alarms are the most useful thing you can send.

The ideas are [Boris Cherny's](https://x.com/bcherny/status/2135821781680509089), from his tips on building with Claude Code. The translation to any agent and
any model is ours, and unofficial: neither he nor Anthropic wrote, reviewed or endorsed it.

MIT licensed. Made by [Agently](https://agently.dev): AI agents for teams that each do one job, work from one shared memory of the company, and
bring people only the decisions. [What Agently is and does](docs/agently.md).
