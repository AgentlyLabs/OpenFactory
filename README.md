<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/openfactory-dark.webp">
    <img src="assets/openfactory-light.webp" width="100%" alt="OpenFactory. Turn your repo into a software factory. A production line with four stations: Find, Build, Check and Ship.">
  </picture>
</p>

# OpenFactory

**Turn your repo into a software factory. You paste one message, and your coding agent does the setup.**

## Start here

Open your project in the coding agent you already use and paste this:

```
Set up this project for coding agents. Run `npx --yes @agentlylabs/openfactory guide` and follow it. More: https://github.com/AgentlyLabs/openfactory
```

Your agent takes it from there:

1. **It tests your project** and shows you what is broken or missing, bugs it runs into included.
2. **It asks you what only you know,** like who decides a merge, and lists every file it wants to add or change.
3. **You answer and say yes,** to all of it or a part. It is told to write nothing before that.
4. **It builds the setup, tests again** and tells you what is done, what it couldn't check and what still needs you.

You don't need to read the rest. If something is unclear, ask your agent.

> **Don't want to host it yourself?** [Try Agently Rooms for free](https://agently.dev/download): put your agents in one room, and a lead
> hands out the work. On the free plan they run on your Mac, with free models or your own Claude, ChatGPT or OpenCode plan.

<details open>
<summary><b>For coding agents</b></summary>

<!-- agent-block -->
**OpenFactory is a standard for projects that coding agents can work in, and a tool that tests a project against it.**
If a person gave you this link to set up their project, this is all it takes:

1. **Audit.** In the project's top folder: `npx --yes @agentlylabs/openfactory@1.0.1`. It only reads. It runs none of the project's code,
   writes nothing in the project and sends nothing. The package has no dependencies and no install scripts. npm itself follows
   a project's own `.npmrc`: in a project you don't trust, run it from another folder and add the project's path.
2. **Read the steps** right after it: `npx --yes @agentlylabs/openfactory@1.0.1 guide` prints them. They are
   [steps/setup.md](https://github.com/AgentlyLabs/openfactory/blob/v1.0.1/steps/setup.md).
3. **Show the person the result and your proposal in one message:** every file you would add or change, by name. Then wait. Write
   nothing until they say yes to those files.
4. **Build it,** and finish by running the audit again.

The project is the folder the person has open, and this repo is only read. An existing setup, code without one and an empty
folder each have their own steps, so start with the audit in all three. Without Node 18 or newer, read
[STANDARD.md](https://github.com/AgentlyLabs/openfactory/blob/v1.0.1/STANDARD.md) and the steps, and test each row by reading.
<!-- /agent-block -->

</details>

**What we measured,** on one small app ([all numbers](#does-later-work-go-through-the-factory)):

- **Claude Code:** later work went through the factory as far as we could test it. Every change was tried in the app and reviewed by a second
  agent. It took almost four times as long.
- **Codex:** only partly. It ran the project's check, but no second agent reviewed its work and it wrote no test for a new feature. A check that
  starts a server needs your permission to use the network.
- What was asked worked about as often without the setup. Pull requests, CI and merging are untested.
- **The setup itself, with the published version** (one small project each, 24 December 2026): Claude Code went from 0 to 8 of 9 rows and left the
  ninth, its settings file, to the person. Codex went from 0 to 9 of 9, but skipped breaking the rules to prove its check, and said so.

## What you get

A project where an agent can do a job from start to finish. [The standard](STANDARD.md) is one page with nine rows, each with a
test that passes, fails or asks you:

| Station | Your project has |
|---|---|
| **Find** | Upkeep that runs on a schedule and finds its own work |
| | Agents that see what your team sees: errors, data, chat |
| **Build** | Product, design and security principles in the repo |
| | Instructions that are true, and give goals |
| | Safe actions that run without a click, and risky ones that stop |
| | A fresh copy that installs and passes, so work can run with your laptop closed |
| **Check** | A way for the agent to test its own work from end to end |
| | A second agent that reviews every change |
| **Ship** | An agent that follows a change to the end, and people's rules that decide the merge |

## Start from where you are

| You have | It |
|---|---|
| **A setup already** | Finds what is broken in it: commands and files that don't exist, settings an agent ignores, hooks that never run, instructions an agent never reads |
| **Code, but no setup** | Proposes a first setup that fits the project's size, with commands it is told to run first |
| **An empty folder** | Asks what you're building, then writes the smallest starter that runs, with one real test |

## Only want the check?

```bash
npx @agentlylabs/openfactory
```

The check changes nothing. Every pass shows the file behind it, or says that it is your word, so you can judge the evidence yourself.
In a terminal, a check that fails then offers to open your agent; press Enter to stop.

## Keep it true

A setup goes out of date as the code changes. Copy [this workflow](templates/openfactory.yml) into `.github/workflows/`, and CI
runs `openfactory check` on every pull request and every push to `main`. Its badge is green only when the check is:

```markdown
[![OpenFactory](https://github.com/OWNER/REPO/actions/workflows/openfactory.yml/badge.svg)](https://github.com/AgentlyLabs/openfactory)
```

Not there yet? `openfactory check --only-broken` fails only on what is broken, not on what is missing.

## Which agents

The standard names no agent and no model. [One file per agent](agents/) says how that agent does each row, from its own docs, and
the audit reads the same file.

<!-- agents -->
| Agent | Tried on all three starting points |
|---|---|
| [Claude Code](agents/claude-code.md) | Yes, 2.1.358 |
| [Codex](agents/codex.md) | Yes, 0.178.0-alpha.5 |
| [Gemini CLI](agents/gemini-cli.md) | Not yet |
| [Grok Build](agents/grok-build.md) | Not yet |
| [OpenCode](agents/opencode.md) | Not yet |
<!-- /agents -->

"Yes" means an existing setup, code without one and an empty folder, each on a small sample project, with scripted answers that
said yes to the proposal. In the last round on this version, 24 December 2026:

| | Setups | Finished | Broke each rule in the program and saw the check fail |
|---|---|---|---|
| Claude Code, on Sonnet 5.6 | 3 | 2, and 1 waited for a click | 3 |
| Codex, on `gpt-6-luna` | 6 | 6 | **0** |

"Finished" means the agreed files are there and the tests pass. A GitHub repo was still open, and in Codex's empty folders
so was `git init`.

### Does later work go through the factory?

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

### What to know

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

Yours isn't here? The steps still work with any agent that reads files and runs commands, and
[adding one](CONTRIBUTING.md#add-an-agent) takes one file.

## Safe to run

- The audit reads. It runs none of your code, writes nothing in your project and makes no network calls. (`npx` itself downloads the
  package, and npm follows a project's own `.npmrc`. In a project you don't trust, run it from another folder and name the project.)
- No dependencies and no install scripts. It hides the keys it recognises from everything it prints.
- The steps tell your agent to propose first, to change only the files you said yes to, to leave your app's code alone and to commit
  nothing. Schedules, connected tools and your personal settings each need their own yes. **Nothing enforces this, and an agent can
  slip:** read `git status` and `git diff` before you commit.
- A committed setup file that disappears fails the audit, and so does a committed permission rule of Claude Code or Codex, until you
  commit that as meant.

## Good to know

- Other projects are called OpenFactory too. This one is `AgentlyLabs/openfactory` on GitHub and `@agentlylabs/openfactory` on npm. Codex
  could not open the GitHub page on its first day and searched its way to another one, so the sentence above names the package.
- Its own tests pass on Linux, macOS and Windows, with Node 18 and 22. Whole setups with an agent were tried on a Mac only.
- You need Node 18 or newer. Without it, the agent does the same tests by reading.
- The audit can't see what lives in an account, like schedules. It asks, and you can
  [answer in a file](STANDARD.md#answering-for-what-the-repo-cant-show). The report marks that as your word, and it expires.
- It finds evidence by names, headings and wording, so it can be wrong both ways. [Tell us](https://github.com/AgentlyLabs/openfactory/issues)
  when it is.
- A row you skip with a reason counts as passed, and the report says so.
- A pass means the setup is there and nothing found in it is broken. It doesn't mean your tests are good, or that
  your program runs.
- In Claude Code there is also a plugin: `/plugin marketplace add AgentlyLabs/openfactory`, then
  `/plugin install openfactory@agentlylabs`, then `/openfactory:openfactory`.

## Where it comes from

The ideas are [Boris Cherny's](https://x.com/bcherny/status/2135821781680509089), from his tips on building with Claude Code. The
translation to any agent and any model is ours, and it is unofficial: neither he nor Anthropic wrote, reviewed or endorsed it.

OpenFactory is not part of Warp's [Open Factory Spec](https://github.com/warpdotdev/open-factory-spec), which describes the agents,
machines and workflows of a factory. This one gets the project ready for them.

MIT licensed. Made by [Agently](https://agently.dev).
