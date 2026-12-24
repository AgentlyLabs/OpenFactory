# Contributing

`npm test` needs Node 18 or newer and nothing else. The rules of the code are in [AGENTS.md](AGENTS.md).

## Report a false alarm
The most useful thing you can send. [Open an issue](https://github.com/AgentlyLabs/openfactory/issues) with the line it printed and
the text it read. A fix starts with a test that shows it.

## Add an agent
Add `agents/<id>.md`, shaped like the others: how that agent does each row, from its current docs, and the JSON block the audit
reads. That is all. The table in the README lists an agent once someone has done all three setups with it, from the pasted sentence to the last audit,
in a new session, and says so in the pull request.

## Change the standard
Open an issue first. A row needs a test a script can run, and must hold for every agent.
