# Contributing

`npm test` needs Node 18 or newer and nothing else. The rules of the code are in [AGENTS.md](AGENTS.md).

## Report a false alarm
The most useful thing you can send. [Open an issue](https://github.com/AgentlyLabs/openfactory/issues) with the line it printed and
the text it read. A fix starts with a test that shows it.

## Add an agent
Add `agents/<id>.md`, shaped like the others: how that agent does each row, from its current docs, and the JSON block the audit
reads. That is all. The table in the README says "Yes" for an agent once someone has done all three setups with it, from the pasted sentence to the last audit,
in a new session, and says so in the pull request.

## Change the standard
Open an issue first, with a project where the standard was wrong or missed something. [MAINTAINING.md](MAINTAINING.md) says how a
change goes in, and [ROADMAP.md](ROADMAP.md) what comes next.

## The check asks for `upkeep` or `tools`
The answers in `.openfactory.json` are older than 180 days. Look whether they still hold, then change the text or the day.

## Change a page or a picture
Examples in [docs/rows.md](docs/rows.md) and [docs/example.md](docs/example.md) are run by the tests, so change them like code. The diagrams come from one file:
change `docs/diagrams/build.mjs`, then run `node docs/diagrams/build.mjs`.
