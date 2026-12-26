# Roadmap

OpenFactory is the standard we build our own software by, and we maintain it in the open for everyone else. So it grows in the order
we need it ourselves. From here on, a new part runs on [Agently](https://agently.dev)'s own code first and goes public once it has held
there.

Nothing below has a date. What is out is in the [changelog](CHANGELOG.md).

| Part | The question it answers | Where it stands |
|---|---|---|
| **Set up** | Is this project ready for agents to find work in, build, check and ship? | Released: nine rows, the audit, the steps for three starting points |
| **Maintain** | Is it still ready after this change? | Released: `openfactory check` in CI. Next: it runs on every change to our own setup |
| **Make it yours** | Does it still hold what we expect of ourselves? | Released: your own roles, team, workflows and rules, and the check holds the project to them. Next: `run` follows a workflow by itself |
| **Run** | Can any agent take a task, and another review it? | Released for Claude Code, Codex and agents you list. Next: our own daily work goes through it |
| **Watch** | Is the work flowing, or is something stuck? | Released: your numbers against your limits. Next: how they change over weeks |
| **Improve** | What costs us the most, and did the fix help? | Planned, after Watch |
| **More factories** | Do the same pillars hold for other kinds of work? | Started: the software factory is a configuration now. Next: extensions, and rows a factory brings itself. After that a second factory |

## Watch
A setup can pass every row while the work stands still: jobs wait, a check gets slower each week, the same test fails again and again. So
you write down a number and its limit, your own job measures it, and `openfactory watch` compares.
[How](docs/good-to-know.md#watch-your-own-numbers). It runs none of your code, sends nothing and needs no account.

## Improve
Planned, not built yet. Each week the biggest waste, in hours lost, will become one task with its number. Weeks later the same number
will be read again, and if the fix didn't help, the report will say so.

## More factories
An AI factory is the same six building blocks, set up for one kind of work: roles, workflows, checks, limits, a standard and numbers.
Software is the one we put our weight behind, because we work in it every day. Today the audit still
looks for tests, Git and CI, so it judges software only. A second factory comes when it can prove its work is good without them.

Two things have to move out of the core first: where the work is counted (Git today), and which factory `setup` installs.

## What it won't become
- A coding agent, or tied to one agent or model.
- A dashboard that needs an account.
- A score to show off. A row that stops predicting trouble goes.

Missing something? [Open an issue](https://github.com/AgentlyLabs/openfactory/issues/new/choose) with the problem you had, not the feature.
