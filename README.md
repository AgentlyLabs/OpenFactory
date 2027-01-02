<p align="center">
  <a href="https://openfactory.agently.dev/film.mp4"><img src="assets/film.webp" width="100%" alt="The film: OpenFactory opens in a terminal, shows every AI account as a card, the tokens of the week, the hours you use them and the six building blocks of a factory. Then Claude builds, Codex reviews and sends it back."></a>
</p>

<h1 align="center">OpenFactory</h1>

<h3 align="center">Made by <a href="https://agently.dev/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=openfactory">Agently</a></h3>

<h2 align="center">The open standard for AI factories</h2>

<p align="center"><b>Running on the AI plans you already pay for.</b><br>Connect Claude Code, Codex, Grok and more in one terminal. One AI builds, another reviews, and you make the decisions.</p>

<p align="center"><b><a href="https://openfactory.agently.dev/film.mp4">Watch the film</a></b> · <b><a href="https://openfactory.agently.dev">Try the live demo</a></b> · <b><a href="#the-spec-a-factory-is-a-folder">Read the spec</a></b> · <a href="#start-here">Set up a factory</a></p>

<p align="center"><sub>Accounts, usage and the building blocks look like this today. The board and the task page of the film come next.</sub></p>

<p align="center">
  <a href="https://github.com/AgentlyLabs/openfactory/actions/workflows/test.yml"><img src="https://github.com/AgentlyLabs/openfactory/actions/workflows/test.yml/badge.svg" alt="Tests"></a>
  <a href="https://www.npmjs.com/package/@agentlylabs/openfactory"><img src="https://img.shields.io/npm/v/@agentlylabs/openfactory?label=version" alt="version"></a>
  <img src="https://img.shields.io/badge/dependencies-0-1A7A42" alt="No dependencies">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-6550B5" alt="MIT"></a>
</p>

<table>
<tr>
<td width="50%" valign="top"><a href="#connect-your-ai"><img src="assets/accounts.webp" width="100%" alt="Two Claude accounts side by side, each with its tokens of the week and how much of the five hours and of the week is used"></a><br><b>All your AI plans, one terminal</b><br>See every limit, and choose who answers.<br><b><a href="#connect-your-ai">Connect your AI</a></b></td>
<td width="50%" valign="top"><a href="#turn-your-agents-into-a-factory"><img src="assets/factory.webp" width="100%" alt="Four block characters on one conveyor belt: Find, Build, Check and Ship"></a><br><b>Your own AI factory</b><br>One AI builds, your tests check, another AI reviews.<br><b><a href="#start-here">Set up a factory</a></b></td>
</tr>
</table>

```bash
npm install -g @agentlylabs/openfactory   # once
openfactory                               # from then on, anywhere
```

It finds the AI tools you have. **One is missing? Press `Enter`, and its maker's own installer runs.**

> **No terminal? Use [Agently Rooms](#agently-the-same-idea-for-your-whole-company).** The same idea for your whole team, with nothing to host. **[Try Agently for free](https://agently.dev/?utm_source=github&utm_medium=readme&utm_campaign=openfactory)**

## Connect your AI

**You already pay for Claude, ChatGPT or Grok. Now they work side by side.**

<img src="assets/screen-accounts.png" width="100%" alt="The Accounts page with sample data: two Claude accounts, ChatGPT and Grok as cards, each with its tokens of the week and how much of the week and of the five hours is used. A third Claude account was found on this computer, and Enter adds it.">

- **Several accounts of one kind.** Work and private, each with its own sign-in. Check what your plans allow first.
- **Your sign-ins stay yours.** Each tool signs in by itself. OpenFactory never reads a password or a key, and needs no account of its own.

| | Several accounts | Chat | What is used | Builds and reviews |
|---|---|---|---|---|
| **Claude Code** | ✓ | ✓ | ✓ | ✓ |
| **Codex** | ✓ | ✓ | ✓ | ✓ |
| **Grok Build** | ✓ | ✓ | ✓ | With [a few lines of yours](docs/run.md#your-workers) |
| **Antigravity CLI** | | ✓ | ✓ | With [a few lines of yours](docs/run.md#your-workers) |
| **Gemini CLI** | ✓ | In its own app | | With [a few lines of yours](docs/run.md#your-workers) |
| **OpenCode** | | ✓ | | With [a few lines of yours](docs/run.md#your-workers) |
| **Kiro CLI** | | ✓ | | With [a few lines of yours](docs/run.md#your-workers) |
| **[30 more](#works-with-any-cli)** | | In its own app | | With [a few lines of yours](docs/run.md#your-workers) |

We use the first two ourselves. The others follow their own docs, and we have not signed in with them yet, except with Kiro CLI on Linux.

## See when a plan runs out

<img src="assets/screen-usage.png" width="100%" alt="The Usage page with sample data: the tokens of the last seven days for two Claude accounts, one on top of the other. Below it, at this pace, one of them runs out in 21 hours, and then every limit with when it starts again.">

**An estimate at your pace, before it happens.** With the hours you use it most, and tokens by day, account, project and model. It is counted on your computer and stays there.

## Know what every agent is doing

**The hard part of running five agents is noticing the one that went quiet.** Press `w`.

<img src="assets/screen-who.png" width="100%" alt="The list Who is doing what with sample data: one Claude chat asks a question and one task waits for a yes, one chat has shown no activity for 6 minutes, two agents are at work and one finished 70 minutes ago. Each says what it did last.">

- **Hand over with one key.** Another account goes on, and knows what was said and done.
- **You decide.** In a chat, OpenFactory never stops an agent or changes the account by itself. [More](docs/good-to-know.md#when-an-agent-goes-quiet)

## Pick who does what

**One chat, any account, any model.** Change it between two messages, and write the next one while the agent still works.

<img src="assets/screen-model.png" width="100%" alt="A chat with sample data: Claude made a search ask the server less often and shows the change. Below it the list to choose the model for the next message.">

## Turn your agents into a factory

**OpenFactory is the open standard for AI factories:** AI agents do the work, people make the decisions. The software factory is the first one, and the one we're doubling down on.

- **One AI builds, another reviews.** What the review finds goes back to be fixed.
- **You keep the risky calls.** Money, access, deleting and production wait for you.

<img src="assets/screen-task.png" width="100%" alt="A sample task, paying with a gift card: built by Claude, tried, sent back by the review of Codex, built again, reviewed again, and now waiting for the person at the merge">

### Start here

Open your project in your coding agent and paste this:

```
Set up OpenFactory in this project: https://github.com/AgentlyLabs/openfactory
```

1. **The building blocks appear in seconds:** how agents work here, a `factory/` folder with three roles and six workflows and, for common stacks, a CI job that runs your tests.
2. **Your agent makes them fit.** No questions, no changes to your app's code, nothing committed.
3. **You say what to build.** It is built, checked and reviewed by a second agent, and merged once both are clean.

No web access for your agent? Say: *Run `npx --yes --allow-git=root github:AgentlyLabs/openfactory setup` and follow it to the end.*

## What an AI factory is

**Six building blocks, and you decide what goes in.**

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

## The spec: a factory is a folder

**Everything above is a plain file in your project.** You can change every line, every AI can read it, and Git keeps its history.

```
factory/
  factory.json     what this factory is, and its standard
  roles/           who does what, one page each
  workflows/       the steps, who does each one and where the work goes next
  extensions/      checks, rules, services and boards
  departments/     more teams, each with a folder like this one
AGENTS.md          what needs your yes
.openfactory.json  what you measure, and when it warns you
```

A workflow is a page you can read aloud. Each heading is a step:

```markdown
## Review
- By: reviewer
- Next: build, when a finding breaks something
- Next: merge, when nothing is open

## Merge
- By: lead
- Asks: the person, before it goes live
```

A program can read it too. That is how OpenFactory gives each step to a fresh agent, sends work back, and stops where you said so.

- **[The spec, block by block](https://openfactory.agently.dev/spec)**: each file with an example, and what every line means
- **[Every line you can write](docs/factory.md)**: the full format
- **[SPEC.md](SPEC.md)**: the exact rules a checker follows, for people who build tools on the standard

### Make it yours

Tell your agent what you want. It changes a page, not code.

| Say | It changes |
|---|---|
| *"Add a security reviewer for payments"* | [Your team](docs/factory.md) |
| *"I want to approve every release"* | [Your workflows](docs/factory.md#a-workflow) |
| *"Nobody touches the migrations, whichever AI it is"* | [A rule that holds by itself](docs/factory.md#a-rule-that-holds-by-itself) |
| *"Work must be claimed before it is edited"* | [Your rules](STANDARD.md#expecting-more-than-the-standard) |
| *"A merge may wait 15 minutes at most"* | [Your numbers](docs/good-to-know.md#watch-your-own-numbers) |

### More factories

| Factory | Where it stands |
|---|---|
| **[Software](factories/software)** | Ready. We hold our own engineering to it, and it gets most of our work |
| **[Your own](docs/factory.md#departments)** | Works today: add a team with its own roles, workflows, checks and limits, next to the first one. You or your agent write it, and OpenFactory tells you what is missing |
| **Ready-made ones for other work** | Next. [SEO](factories/seo) is a first version. Each one still needs checks that prove its work is good. [Roadmap](ROADMAP.md#more-factories) |

## Give it work

**One task, start to end:**

```bash
npx --allow-git=root github:AgentlyLabs/openfactory run "Let people export their notes" --workflow feature
```

A fresh agent does each step, and it stops before the merge: that is for you or your lead. [How](docs/run.md#follow-a-whole-workflow)

**Or a list, and leave.** On a Mac or Linux they keep running when you close the terminal: [how](docs/run.md#a-list-of-tasks-and-places-that-work-on-it)

```bash
openfactory task "Refuse an empty note" --workflow bug
openfactory start builder --with claude-code
openfactory start reviewer --with codex
```

| You want | Use |
|---|---|
| One chat that leads the work | [`openfactory lead`](docs/run.md#talk-with-the-one-who-leads) |
| Everything that waits for you, over all projects | [`openfactory needs`](docs/run.md#what-needs-you) |
| The work to go on when a plan runs out | [`openfactory allow claude-work`](docs/run.md#when-a-plan-runs-out). Check that your plans permit it |
| Cards from the board your team has | [`openfactory board on`](docs/run.md#work-from-your-board) |
| Something done every week | [`openfactory schedule on upkeep`](docs/run.md#work-that-starts-at-its-time) |

## One screen for all of it

<img src="assets/screen.webp" width="100%" alt="The screen with sample data: the opening, every account as a card, the usage of the week, a chat that works while the next message waits, the six building blocks, and work that waits for a decision.">

| Key | |
|---|---|
| `a` | Your accounts |
| `t` | A new chat |
| `s` | Usage: limits and tokens |
| `f` | Your factories: what ships, how fast, what needs a look. `n` sets one up |
| `w` | Who is doing what |
| `ctrl k` | Find or do anything. `?` shows [every key](docs/good-to-know.md#everything-from-one-screen) |

A newer version? `u` installs it, or `openfactory update` from the terminal. On 1.14.0 or older, run the install line again.

## Our own factory, live

Agently is built by agents, and this is its screen. The numbers are real.

<img src="assets/screen-performance.png" width="100%" alt="The performance page of Agently: changes shipped each day for 14 days, and this week against the one before for changes shipped, time to land and repairs">

## The nine rows

**The standard the software factory starts with.** A setup for agents breaks without a sound: a renamed script, a hook without its file. These rows catch it, and you can [change them or write your own](docs/factory.md#a-standard-of-its-own).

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
[Claude Code](agents/claude-code.md) · [Codex](agents/codex.md) · [Antigravity CLI](agents/antigravity.md) · [Gemini CLI](agents/gemini-cli.md) · [Grok Build](agents/grok-build.md) · [OpenCode](agents/opencode.md) · [Kiro CLI](agents/kiro-cli.md)

**30 more, each with a page from its own docs.** It says where the instructions, skills and tools go, and how one task runs without a person. We have not run these yet:

[Amp](agents/amp.md) · [Auggie](agents/auggie.md) · [Autohand Code](agents/autohand.md) · [Cline CLI](agents/cline.md) · [CodeBuddy Code](agents/codebuddy.md) · [Cortex Code](agents/cortex-code.md) · [Deep Agents Code](agents/deepagents.md) · [Devin CLI](agents/devin-cli.md) · [Dirac](agents/dirac.md) · [Factory Droid](agents/droid.md) · [fast-agent](agents/fast-agent.md) · [fx](agents/fx.md) · [GitHub Copilot CLI](agents/copilot-cli.md) · [GitLab Duo CLI](agents/gitlab-duo.md) · [goose](agents/goose.md) · [IBM Bob](agents/bob.md) · [Junie CLI](agents/junie.md) · [Kilo CLI](agents/kilo.md) · [Kimchi](agents/kimchi.md) · [Kimi Code](agents/kimi-code.md) · [MiniMax Code](agents/minimax-code.md) · [Mistral Vibe](agents/mistral-vibe.md) · [Muse Code](agents/muse-code.md) · [Nova](agents/nova.md) · [Pi](agents/pi.md) · [Poolside](agents/poolside.md) · [Qoder CLI](agents/qoder.md) · [Qwen Code](agents/qwen-code.md) · [siGit Code](agents/sigit.md) · [VT Code](agents/vtcode.md) · [add yours](CONTRIBUTING.md#add-an-agent)
<!-- /agents -->

We run our own test setups with Claude Code and Codex. Tried another one? [Tell us how it went](https://github.com/AgentlyLabs/openfactory/issues).

## Commands

Each one starts with `openfactory` once it is installed, or with `npx --allow-git=root github:AgentlyLabs/openfactory`:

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

1. **Set it up.** In the project's top folder: `npx --yes --allow-git=root github:AgentlyLabs/openfactory#v1.36.0 setup`. It adds the building blocks that are
   missing, as new files: how agents work here, what they must ask first, a page for each
   workflow, and a CI job that runs the tests. It never changes, replaces or
   deletes a file, runs none of the project's code and sends nothing. The package has no dependencies and no install scripts. npm itself follows
   a project's own `.npmrc`: in a project you don't trust, run it from another folder and add the project's path.
2. **Follow the steps it prints.** They are [steps/setup.md](https://github.com/AgentlyLabs/openfactory/blob/v1.36.0/steps/setup.md).
3. **Make it fit, and ask nothing.** Their message is the go for the setup's own files. Leave the app's code and its tests alone, commit
   nothing, and mark what you guessed. Accounts, schedules, connected tools and anything that costs money wait for them. Asked only to look?
   Leave out the word `setup`, and nothing is written. Asked for a plan first? Add `--plan`, show it and wait.
4. **Prove it and report** in one message: the audit before and after, what you added, what you couldn't check and what waits on them. Then
   ask what they want to build.

The project is the folder the person has open, and this repo is only read. An existing setup, code without one and an empty
folder each have their own steps, and the command finds out which one it is. Without Node 18 or newer, read
[STANDARD.md](https://github.com/AgentlyLabs/openfactory/blob/v1.36.0/STANDARD.md) and the steps, and test each row by reading.
<!-- /agent-block -->

</details>

## Agently: the same idea for your whole company

<a href="https://agently.dev/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=openfactory"><img src="assets/agently.webp" width="100%" alt="Agently: Agents scale. Now you do too. Agents work in apps like HubSpot, Slack and Gmail, and three decisions wait for a person to approve them."></a>

**OpenFactory is made by [Agently](https://agently.dev/?utm_source=github&utm_medium=readme&utm_campaign=openfactory).** We build Agently with agents, and OpenFactory is what we learned from it, given away for free.

Agently is for the whole company: AI agents that each do one job, share one memory of the company, and bring you only the decisions. **An Agently Room is a factory as an app**, with nothing to host:

| In OpenFactory | In an Agently Room |
|---|---|
| A lead hands out the work | A lead plans it, hands it out, follows up and reports back |
| Roles, each with a page | Agents with one job each, next to your teammates |
| Workflows | Standing work that you ask for in plain words |
| Rules in the project | The room's memory, which every agent in it follows |
| Risky steps wait for you | A card asks you first |
| Your own Claude or ChatGPT plan | The same plan, on your Mac |

| Take **OpenFactory** when | Take **Agently** when |
|---|---|
| You build software and live in the terminal | The work is sales, support, marketing or anything else |
| You want to own and change every file | You want nothing to host or set up in a repo |
| You work alone or with other developers | Your whole team should see it and decide |

You can use both. They are two products: OpenFactory needs no account, and a room doesn't check a repo against the nine rows.

**Agently is free to start, without a card,** on a Mac with Apple silicon: with free models, or with your own Claude, ChatGPT or OpenCode plan.

**[Try Agently for free](https://agently.dev/?utm_source=github&utm_medium=readme&utm_campaign=openfactory)** · [Download for Mac](https://agently.dev/download?utm_source=github&utm_medium=readme&utm_campaign=openfactory) · [All about Agently](docs/agently.md)

## Join in

We build our own software by this standard. **False alarms are the most useful thing you can send.**

[Roadmap](ROADMAP.md) · [The spec](https://openfactory.agently.dev/spec) · [Its exact rules](SPEC.md) · [How it works](docs/how-it-works.md) · [Contributing](CONTRIBUTING.md) · [How the standard changes](MAINTAINING.md) · [Security](SECURITY.md)

<sub>The ideas are [Boris Cherny's](https://x.com/bcherny/status/2135821781680509089), from his tips on building with Claude Code. The translation to any agent and
any model is ours, and unofficial: neither he nor Anthropic wrote, reviewed or endorsed it.</sub>

MIT licensed. Made by [Agently](https://agently.dev/?utm_source=github&utm_medium=readme&utm_campaign=openfactory): AI agents for teams that each do one job, work from one shared memory of the company, and
bring people only the decisions. [What Agently is and does](docs/agently.md).
