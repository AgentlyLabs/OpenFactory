# Roadmap

OpenFactory is the standard we build our own software by, and we maintain it in the open for everyone else. So it grows in the order
we need it ourselves. From here on, a new part runs on [Agently](https://agently.dev)'s own code first and goes public once it has held
there.

Nothing below has a date. What is out is in the [changelog](CHANGELOG.md).

| Part | The question it answers | Where it stands |
|---|---|---|
| **Set up** | Is this project ready for agents to find work in, build, check and ship? | Released: nine rows, the audit, the steps for three starting points |
| **Maintain** | Is it still ready after this change? | Released: `openfactory check` in CI. Next: it runs on every change to our own setup |
| **Watch** | Is the work flowing, or is something stuck? | Planned |
| **Improve** | What costs us the most, and did the fix help? | Planned, after Watch |

## Watch
Planned, not built yet. A setup can pass every row while the work stands still: jobs wait, a check gets slower each week, the same test fails again and again.

- **Your own checks beside the nine rows.** You write down a number and its limit, such as "no short job waits longer than 10 minutes".
  Your own job will write the numbers to a file, and OpenFactory will compare.
- **It stays a reader.** It will run none of your code, send nothing and need no account.

## Improve
Planned, not built yet. Each week the biggest waste, in hours lost, will become one task with its number. Weeks later the same number
will be read again, and if the fix didn't help, the report will say so.

## What it won't become
- A coding agent, or tied to one agent or model.
- A dashboard that needs an account.
- A score to show off. A row that stops predicting trouble goes.

Missing something? [Open an issue](https://github.com/AgentlyLabs/openfactory/issues/new/choose) with the problem you had, not the feature.
