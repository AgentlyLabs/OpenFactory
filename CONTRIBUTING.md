# Contributing

`npm test` needs Node 18 or newer and nothing else. The rules of the code are in [AGENTS.md](AGENTS.md).

## How a pull request goes in
`main` is what people run, so it only holds released versions. Your work starts from `development` and goes back there: choose it as the base of
your pull request. GitHub suggests `main`; if you forget, we change it for you. `npx --yes --allow-git=root github:AgentlyLabs/openfactory#development` runs what comes next.

1. **Small and about one thing.** For something bigger, or a change to the standard, open an issue first.
2. **The tests run by themselves,** on Linux and Windows with Node 18 and 22. For your first one, a maintainer starts them after a look at the
   change. The Mac job is there to help: GitHub often has no Mac free and cancels it. That is not your fault, and we run the tests on a Mac.
3. **A maintainer reads it and decides.** An agent may help you write and review; say so in the description. You answer for what you send.
4. **It joins the merge queue.** GitHub tests it together with what is ahead of it, so you never have to bring your branch up to date unless there is
   a conflict. It goes in as one commit with your name, and the next release names you in the changelog.

Found a way to make it write, connect or show a key? [SECURITY.md](SECURITY.md) says how to tell us in private.
Everyone here follows the [code of conduct](CODE_OF_CONDUCT.md).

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
