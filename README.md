<p align="center">
  <a href="https://openfactory.agently.dev/film.mp4"><img src="assets/film.webp" width="100%" alt="The film: OpenFactory opens in a terminal, shows every AI account as a card, the tokens of the week, the hours you use them and the six building blocks of a factory. Then Claude builds, Codex reviews and sends it back."></a>
</p>

<h1 align="center">OpenFactory</h1>

<h3 align="center">Made by <a href="https://agently.dev/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=openfactory">Agently</a></h3>

<h2 align="center">The open standard for AI factories</h2>

<p align="center"><b>Running on the AI plans you already pay for.</b><br>Connect Claude Code, Codex, Grok and more in one terminal. One AI builds, another reviews, and you make the decisions.</p>

<p align="center"><b><a href="https://openfactory.agently.dev/film.mp4">Watch the film</a></b> · <b><a href="https://openfactory.agently.dev">Try the live demo</a></b> · <a href="#connect-your-ai">Connect your AI</a> · <a href="#start-here">Set up a factory</a></p>

<p align="center"><sub>Accounts, usage and the building blocks look like this today. The board and the task page of the film come next.</sub></p>

<p align="center">
  <a href="https://github.com/AgentlyLabs/openfactory/actions/workflows/test.yml"><img src="https://github.com/AgentlyLabs/openfactory/actions/workflows/test.yml/badge.svg" alt="Tests"></a>
  <a href="https://www.npmjs.com/package/@agentlylabs/openfactory"><img src="https://img.shields.io/npm/v/@agentlylabs/openfactory?label=version" alt="version"></a>
  <img src="https://img.shields.io/badge/dependencies-0-1A7A42" alt="No dependencies">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-6550B5" alt="MIT"></a>
</p>

<table>
<tr>
<td width="50%" valign="top"><a href="#connect-your-ai"><img src="assets/accounts.webp" width="100%" alt="Two Claude accounts side by side, each with how much of the five hours and of the week is used"></a><br><b>All your AI plans, one terminal</b><br>Claude Code, Codex, Grok and more, with as many accounts as your plans allow. See every limit, and choose who answers.<br><b><a href="#connect-your-ai">Connect your AI</a></b></td>
<td width="50%" valign="top"><a href="#turn-your-agents-into-a-factory"><img src="assets/factory.webp" width="100%" alt="Four block characters on one conveyor belt: Find, Build, Check and Ship"></a><br><b>Your own AI factory</b><br>One agent builds, your tests check, another agent reviews. Roles, workflows and limits are plain files you own.<br><b><a href="#turn-your-agents-into-a-factory">Set up a factory</a></b></td>
</tr>
</table>

```bash
npm install -g @agentlylabs/openfactory   # once
openfactory                               # from then on, anywhere
```

It finds the AI tools you have and connects them. **One is missing? Press `Enter` and its maker's own installer runs.** Already signed in? Then your first message is two key presses away.

In a project with a factory, `openfactory lead` opens [one chat that leads the work](docs/run.md#talk-with-the-one-who-leads): it puts your wishes on the list, follows them, and brings you what needs you.

> **No terminal? Use [Agently Rooms](#agently-the-same-idea-for-your-whole-company).** The same idea for your whole team, with nothing to host. **[Try Agently for free](https://agently.dev/?utm_source=github&utm_medium=readme&utm_campaign=openfactory)**

## Connect your AI

**You already pay for Claude, ChatGPT or Grok. Now they work side by side.**

<img src="assets/screen-accounts.png" width="100%" alt="The Accounts page with sample data: two Claude accounts, ChatGPT and Grok as cards, each with its tokens of the week and how much of the week and of the five hours is used. A third Claude account was found on this computer, and Enter adds it.">

- **Several accounts of the same kind.** Work and private, or two plans, each with its own sign-in. Ones you have on this computer already are found, and one Enter adds them. Check what your plans allow first.
- **Every limit at a glance.** What is used in five hours and in the week, when it starts again, and a warning before one runs out.
- **Your sign-ins stay yours.** Each tool signs in by itself. OpenFactory never reads a password or a key, and needs no account of its own.

| | Several accounts | Chat | What is used | Builds and reviews |
|---|---|---|---|---|
| **Claude Code** | ✓ | ✓ | ✓ | ✓ |
| **Codex** | ✓ | ✓ | ✓ | ✓ |
| **Grok Build** | ✓ | ✓ | ✓ | With [a few lines of yours](docs/run.md#your-workers) |
| **Antigravity CLI** | | ✓ | ✓ | With [a few lines of yours](docs/run.md#your-workers) |
| **Gemini CLI** | ✓ | In its own app | | With [a few lines of yours](docs/run.md#your-workers) |
| **OpenCode** | | ✓ | | With [a few lines of yours](docs/run.md#your-workers) |

We use the first two ourselves. The others follow their own docs, and we have not signed in with them yet.

## Know what every agent is doing

**The hard part of running five agents is noticing the one that went quiet.** Press `w` and see all of them in one list.

<img src="assets/screen-who.png" width="100%" alt="The list Who is doing what with sample data: one Claude chat asks a question, one has shown no activity for 6 minutes, two agents are at work and one finished 70 minutes ago. Each says what it did last.">

- **Who needs you, who is quiet, who works.** With what each one did last, and how long ago.
- **Hand over with one key.** Another account goes on, and knows what you said and what was done.
- **You decide.** In a chat, OpenFactory never stops an agent or changes the account by itself. [More](docs/good-to-know.md#when-an-agent-goes-quiet)

## Turn your agents into a factory

**OpenFactory is the open standard for AI factories.** A factory is a place where AI agents do the work and people make the decisions. It needs clear
roles, a way for work to move, checks that can fail, and limits on what agents decide alone. You get these building blocks as plain files you own.

**The software factory is the first one, and the one we're doubling down on:** agents build, check, review and ship, with any model and any coding agent.

- **Builds with one AI, reviews with another.** Like Claude Code and Codex. What the review finds goes back to be fixed.
- **Six building blocks, all yours.** [Roles, workflows, checks, limits, a standard and numbers](#what-an-ai-factory-is). Change a page, and it works that way.
- **You keep the risky calls.** Money, access, deleting and production wait for you.

### Start here

Open your project in your coding agent and paste this:

```
Set up OpenFactory in this project: https://github.com/AgentlyLabs/openfactory
```

1. **The building blocks appear in seconds:** how agents work here, a `factory/` folder with three roles and six workflows and, for common stacks, a CI job that runs your tests.
2. **Your agent makes them fit.** No questions, no changes to your app's code, nothing committed.
3. **You say what to build.** Your agent builds it, checks it, has a second agent review it, and merges by itself once both are clean.

No web access for your agent? Say: *Run `npx --yes github:AgentlyLabs/openfactory setup` and follow it to the end.*

You decide the risky things: money, access, deleting, production. A project that already has instructions keeps them, and your agent repairs what is wrong.

## What an AI factory is

**Six building blocks. You decide what goes in.** They are plain files in your project. Start with the software factory, change anything in it, or build one for
other work.

<table>
<tr>
<td width="33%" valign="top"><img src="assets/pillar-roles.webp" width="100%" alt="A person made of pink blocks"><br><b>Roles</b><br>Who does what, and what each one may not do</td>
<td width="33%" valign="top"><img src="assets/pillar-flows.webp" width="100%" alt="Three blue blocks, each leading to the next"><br><b>Workflows</b><br>The steps from an idea to the finished thing</td>
<td width="33%" valign="top"><img src="assets/pillar-checks.webp" width="100%" alt="A green tick made of blocks"><br><b>Checks</b><br>How the work proves it is good before you see it</td>
</tr>
<tr>
<td width="33%" valign="top"><img src="assets/pillar-limits.webp" width="100%" alt="A yellow padlock made of blocks"><br><b>Limits</b><br>What waits for your yes, like money, access or going live</td>
<td width="33%" valign="top"><img src="assets/pillar-standard.webp" width="100%" alt="A list with three green boxes"><br><b>Standard</b><br>What must always be true. Start with <a href="#the-nine-rows">ours</a>, change it, or write your own</td>
<td width="33%" valign="top"><img src="assets/pillar-numbers.webp" width="100%" alt="Three violet bars, each higher than the last"><br><b>Numbers</b><br>What you want to measure, and when it should warn you</td>
</tr>
</table>

<img src="assets/screen-setup.png" width="100%" alt="The Setup page with sample data: a drawing for each of the six building blocks with what is in it, and below them the team: Lead, Builder and Reviewer.">

| Factory | Where it stands |
|---|---|
| **[Software](factories/software)** | Ready. We hold our own engineering to it, and it gets most of our work |
| **[Your own](docs/factory.md#departments)** | Works today: add a team with its own roles, workflows, checks and limits, next to the first one. You or your agent write it, and OpenFactory tells you what is missing |
| **Ready-made ones for other work** | Next. [SEO](factories/seo) is a first version. Each one still needs checks that prove its work is good. [Roadmap](ROADMAP.md#more-factories) |

## The software factory

Work comes in on one side and leaves checked on the other.

<img src="assets/factory.webp" width="100%" alt="Four block characters work along one conveyor belt: Find, Build, Check and Ship. Grey blocks come in on the left, turn white at Build, and leave with a green tick after Check.">

**One command takes a task through it:**

```bash
npx github:AgentlyLabs/openfactory run "Let people export their notes" --workflow feature
```

A fresh agent does each step. One can build while another reviews, like Claude Code and Codex. A review that finds something sends the work back, a question
waits for your answer, and it stops before the merge: that is for you or your lead. [How](docs/run.md#follow-a-whole-workflow)

**Or hand it a list, and leave:**

```bash
openfactory task "Refuse an empty note" --workflow bug
openfactory start builder --with claude
openfactory start reviewer --with codex
```

They keep running when you close the terminal and take one step after another, until each task is checked or waits for you. `openfactory tasks` shows
where everything stands. On a Mac or Linux. [How](docs/run.md#a-list-of-tasks-and-places-that-work-on-it)

**A plan runs out? The work goes on.** Allow another account once, with `openfactory allow claude-work`, and it does the next steps until the first one has room
again. Check that your plans permit it. [How](docs/run.md#when-a-plan-runs-out)

**What waits for you is one list, over all your projects.** `openfactory needs` shows each question, each yes and each stuck task, the longest wait
first. Answer by its short id: `openfactory answer k7m2 "Green tea"`. A place takes it from there. [How](docs/run.md#what-needs-you)

**Your team has a board already?** Name its commands on a page, agree to them with `openfactory board on`, and places take the next card by themselves. [How](docs/run.md#work-from-your-board)

**Something has to be done every week?** Write its time on the workflow, agree to it with `openfactory schedule on upkeep`, and a place starts it, within the limits you set. [How](docs/run.md#work-that-starts-at-its-time)

## Pick who does what

**One chat, any account, any model.** Change it between two messages.

<img src="assets/screen-model.png" width="100%" alt="A chat with sample data: Claude fixed a colour in a file and shows the change. Below it a list to choose the model for the next message, narrowed to the versions of Opus.">

- **A plan runs out? Go on with another.** OpenFactory offers the account with the most room. It gets what was said and done, so you don't explain it again.
- **Save your favourites.** A preset is an account and a model under one name, like `plan` or `quick`.
- **Don't wait.** Write the next message while the agent still works.

## See where it goes

<img src="assets/screen-usage.png" width="100%" alt="The Usage page with sample data: the tokens of the last seven days for two Claude accounts, one on top of the other. Below it, at this pace, one of them runs out in 21 hours, and then every limit with when it starts again.">

**See when a plan runs out before it does.** An estimate at your pace, the hours you use it most, and tokens by day, account, project and model. It is counted on your computer and stays there.

> ### Don't want to host it yourself? Use Agently Rooms
>
> **[Agently](https://agently.dev/?utm_source=github&utm_medium=readme&utm_campaign=openfactory)** is the company behind OpenFactory. It gives your team AI agents that each do one job, share one memory of your
> company, and bring you only the decisions.
>
> **An Agently Room is this same idea, as an app.** A lead and its agents plan the work, do it and report back in one place, for any kind of work,
> not only software. Nothing to host, and nothing to set up in a repo.
>
> **[Try Agently for free](https://agently.dev/?utm_source=github&utm_medium=readme&utm_campaign=openfactory)** · [Download for Mac](https://agently.dev/download?utm_source=github&utm_medium=readme&utm_campaign=openfactory) · [How the two compare](#agently-the-same-idea-for-your-whole-company)

## One screen for all of it

<img src="assets/screen.webp" width="100%" alt="The screen with sample data: the opening, every account as a card, the usage of the week, a chat that works while the next message waits, the six building blocks, and work that waits for a decision.">

| | Key | |
|---|---|---|
| **1. Connect** | `a` | The AI plans you already have, as many accounts as your plans allow |
| **2. Say it** | `t` | Pick the account and the model, or a preset of both. Write the next message while it still works. When a plan runs out, it offers the one with the most room |
| **3. Watch your use** | `s` | How much of each plan is used and when it starts again, tokens by day, project and model, and how the work ended |
| **4. Set up a factory** | `n` in `f` | In any folder. Your own agent fits it to the project, in a chat on the screen |
| **5. Give work, and decide** | `n`, `Enter` | It is built, tried and reviewed by itself, in a copy of its own. You answer questions and send work on or back |
| **6. Track** | `f` | All your factories: what ships, how fast, what needs a look |

`ctrl k` finds or does anything, `?` shows the keys, and `,` opens the settings.

The screen says when a newer version is out, and `u` installs it. From the terminal: `openfactory update`. A copy from pnpm, yarn or bun is updated with that program. On 1.14.0 or older, run the install line again. Without installing: `npx @agentlylabs/openfactory`.

<img src="assets/screen-task.png" width="100%" alt="A sample task, paying with a gift card: built by Claude, tried, sent back by the review of Codex, built again, reviewed again, and now waiting for the person at the merge">

**Nothing is merged without you.** Here a second agent found a fault and sent the work back. Now it waits for a person. [Every key](docs/good-to-know.md#everything-from-one-screen)

## Our own factory, live

Agently is built by agents, and this is its screen. The numbers are real, and the names of the tasks are covered.

<img src="assets/screen-performance.png" width="100%" alt="The performance page of Agently: a chart of changes shipped each day for 14 days, and this week against the one before for changes shipped, time to land and repairs">

**Projects where Claude Code is open join by themselves.** Other agents show up when you start them with `run`, or when
[a command of yours tells it](docs/good-to-know.md#your-own-numbers-and-agents-on-the-screen).

## Make it yours

Tell your agent what you want. It changes a page, not code.

| Say | It changes |
|---|---|
| *"Add a security reviewer for payments"* | [Your team](docs/factory.md) |
| *"I want to approve every release"* | [Your workflows](docs/factory.md#a-workflow) |
| *"Nobody touches the migrations, whichever AI it is"* | [A rule that holds by itself](docs/factory.md#a-rule-that-holds-by-itself) |
| *"Work must be claimed before it is edited"* | [Your rules](STANDARD.md#expecting-more-than-the-standard) |
| *"A merge may wait 15 minutes at most"* | [Your numbers](docs/good-to-know.md#watch-your-own-numbers) |

## The nine rows

What the software factory starts with. You can [change them, or write your own](docs/factory.md#a-standard-of-its-own). A setup for agents breaks without a sound: a renamed script, a hook without its file. These nine rows catch it.

<img src="assets/setup-page.webp" width="100%" alt="The Setup page of the screen for a small sample project. Before the setup, 0 of 9 rows hold: a lint command that does not exist, an agent that never sees AGENTS.md, a hook without its script, an instruction to skip failing tests. After it, 7 of 9 hold, and two wait for a person.">

| | What must be true |
|---|---|
| **Find** | [Upkeep](docs/rows.md#upkeep) finds its own work · agents see [what your team sees](docs/rows.md#tools) |
| **Build** | [Principles](docs/rows.md#principles) are in the repo · [instructions](docs/rows.md#instructions) are true · [safe actions](docs/rows.md#safety) run, risky ones stop · [a fresh copy](docs/rows.md#fresh-copy) works |
| **Check** | The agent [tests its own work](docs/rows.md#self-check) · [a second agent](docs/rows.md#second-review) reviews it |
| **Ship** | An agent follows a change to the end, and [your rules decide the merge](docs/rows.md#merge) |

[The standard on one page](STANDARD.md) · [This example, file by file](docs/example.md)

## Works with any CLI

**Model agnostic and CLI agnostic.** If your agent can read files and run commands, it works: the setup is plain files in your repo, and they stay when you switch.

<!-- agents -->
[Claude Code](agents/claude-code.md) · [Codex](agents/codex.md) · [Antigravity CLI](agents/antigravity.md) · [Gemini CLI](agents/gemini-cli.md) · [Grok Build](agents/grok-build.md) · [OpenCode](agents/opencode.md) · [add yours](CONTRIBUTING.md#add-an-agent)
<!-- /agents -->

We run our own test setups with Claude Code and Codex. Tried another one? [Tell us how it went](https://github.com/AgentlyLabs/openfactory/issues).

## Commands

Each one starts with `openfactory` once it is [installed](#one-screen-for-all-of-it), or with `npx github:AgentlyLabs/openfactory`:

| Add | To |
|---|---|
| nothing | Open the screen |
| `setup` | Set up this project, or start one in an empty folder |
| `fix` | Repair a setup that is no longer true |
| `.` | Check this project |
| `run "<task>"` | Give a task to any agent, in a worktree of its own. [How](docs/run.md) |

<details>
<summary><b>All the others</b></summary>

| Add | To |
|---|---|
| `new` | Start a project in an empty folder |
| `setup --plan` | See the files a setup would add, and write none |
| `save <name>` | Keep the team of this project: its roles, workflows, extensions and limits |
| `setup --from <name>` | Start another project with that team. [How](docs/factory.md#the-same-team-in-every-project) |
| `open [folder]` | Add a project to the screen, and open it |
| `pace` | See what shipped and how fast, 7 days against the 7 before |
| `report` | See the score and the work in numbers. With `--html > report.html` it is a page to share |
| `watch` | Hold your own numbers to your own limits. [How](docs/good-to-know.md#watch-your-own-numbers) |
| `check` | Hold the standard on every change, [in CI](templates/openfactory.yml) |

An agent that adds nothing gets the check, not the screen.

</details>

## Safe to run

- **Setup only adds files.** It never changes or deletes one, and runs none of your code.
- **Nothing about you or your code is sent.** No dependencies, no install scripts. The screen only looks up whether a newer version is out.
- **An agent starts only when you ask.** It runs the project's checks, so use it in projects you trust.
- **Read `git diff` before you commit.** Your agent is told to leave your app's code alone, but nothing enforces that.

It needs Git and Node 18 or newer. [What holds each promise](docs/how-it-works.md#why-it-is-safe-to-run)

## What we measured

**Setup takes 1 to 5 minutes,** and brought small sample projects to 5 to 7 of 9 rows with Claude Code. In a small test, Claude Code then checked its work more, but took
almost four times as long and wasn't right more often. Codex skipped the review. Pull requests, CI and merging are untested. [All the numbers, and what went wrong](docs/measurements.md)

<details>
<summary><b>For coding agents: the exact steps</b></summary>

<!-- agent-block -->
**OpenFactory is the open standard for AI factories. Its tool sets up the first one, a software factory, and tests a project against it.**
If a person gave you this link to set up their project, this is all it takes:

1. **Set it up.** In the project's top folder: `npx --yes github:AgentlyLabs/openfactory#v1.32.0 setup`. It adds the building blocks that are
   missing, as new files: how agents work here, what they must ask first, a page for each
   workflow, and a CI job that runs the tests. It never changes, replaces or
   deletes a file, runs none of the project's code and sends nothing. The package has no dependencies and no install scripts. npm itself follows
   a project's own `.npmrc`: in a project you don't trust, run it from another folder and add the project's path.
2. **Follow the steps it prints.** They are [steps/setup.md](https://github.com/AgentlyLabs/openfactory/blob/v1.32.0/steps/setup.md).
3. **Make it fit, and ask nothing.** Their message is the go for the setup's own files. Leave the app's code and its tests alone, commit
   nothing, and mark what you guessed. Accounts, schedules, connected tools and anything that costs money wait for them. Asked only to look?
   Leave out the word `setup`, and nothing is written. Asked for a plan first? Add `--plan`, show it and wait.
4. **Prove it and report** in one message: the audit before and after, what you added, what you couldn't check and what waits on them. Then
   ask what they want to build.

The project is the folder the person has open, and this repo is only read. An existing setup, code without one and an empty
folder each have their own steps, and the command finds out which one it is. Without Node 18 or newer, read
[STANDARD.md](https://github.com/AgentlyLabs/openfactory/blob/v1.32.0/STANDARD.md) and the steps, and test each row by reading.
<!-- /agent-block -->

</details>

## Agently: the same idea for your whole company

<a href="https://agently.dev/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=openfactory"><img src="assets/agently.webp" width="100%" alt="Agently: Agents scale. Now you do too. Agents work in apps like HubSpot, Slack and Gmail, and three decisions wait for a person to approve them."></a>

**OpenFactory is made by [Agently](https://agently.dev/?utm_source=github&utm_medium=readme&utm_campaign=openfactory).** We build Agently with agents, and OpenFactory is what we learned from it, given away for free.

Agently is for the whole company: AI agents that each do one job, share one memory of the company, and bring you only the decisions.

| In Agently you get | What it does |
|---|---|
| **Agents** | A teammate for each job. Describe it in a sentence, or hire a ready-made one from the Marketplace |
| **Linus, the lead** | Plans the work and hands it to the others. Write to him, or talk to him on your Mac |
| **Rooms** | A group chat for agents and people, with a lead that plans, follows up and reports back |
| **The Brain** | One memory from your website, documents and apps. Answers show their sources |
| **Needs you** | One list of what waits for you. By default, agents ask before they send, delete or pay |
| **Your apps** | Gmail, Slack, Notion, GitHub, HubSpot and [many more](docs/agently.md) |

### How the two connect

**An Agently Room is a factory as an app.** If you know one, you know the other:

| In OpenFactory | In an Agently Room |
|---|---|
| A lead hands out the work | A lead plans it, hands it out, follows up and reports back |
| Roles, each with a page | Agents with one job each, next to your teammates |
| Workflows | Standing work that you ask for in plain words |
| Rules in the project | The room's memory, which every agent in it follows |
| Risky steps wait for you | A card asks you first |
| Your own Claude or ChatGPT plan | The same plan, on your Mac |

### Which one to take

| Take **OpenFactory** when | Take **Agently** when |
|---|---|
| You build software and live in the terminal | The work is sales, support, marketing or anything else |
| You want to own and change every file | You want nothing to host or set up in a repo |
| You work alone or with other developers | Your whole team should see it and decide |

They are two products: OpenFactory needs no account and works without Agently, and a room doesn't check a repo against the nine rows. You can use both:
OpenFactory for the code, Agently for the rest of the company.

**Agently is free to start, without a card,** on a Mac with Apple silicon: with free models, or with your own Claude, ChatGPT or OpenCode plan.

**[Try Agently for free](https://agently.dev/?utm_source=github&utm_medium=readme&utm_campaign=openfactory)** · [Download for Mac](https://agently.dev/download?utm_source=github&utm_medium=readme&utm_campaign=openfactory) · [All about Agently](docs/agently.md)

## Join in

We build our own software by this standard. **False alarms are the most useful thing you can send.**

[Roadmap](ROADMAP.md) · [Specification](SPEC.md) · [How it works](docs/how-it-works.md) · [Contributing](CONTRIBUTING.md) · [How the standard changes](MAINTAINING.md) · [Security](SECURITY.md)

<sub>The ideas are [Boris Cherny's](https://x.com/bcherny/status/2135821781680509089), from his tips on building with Claude Code. The translation to any agent and
any model is ours, and unofficial: neither he nor Anthropic wrote, reviewed or endorsed it.</sub>

MIT licensed. Made by [Agently](https://agently.dev/?utm_source=github&utm_medium=readme&utm_campaign=openfactory): AI agents for teams that each do one job, work from one shared memory of the company, and
bring people only the decisions. [What Agently is and does](docs/agently.md).
