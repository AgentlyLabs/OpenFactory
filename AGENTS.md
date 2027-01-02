# OpenFactory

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

Everything below is for working on OpenFactory itself.

## Product
For people who build with coding agents, and for the agents. It must be right: one false alarm costs more trust than ten true
findings earn. It never becomes a coding agent, never runs a project's code, and never needs a certain agent or model.

## Design
Short, plain words, for someone who has never set up an agent. Say what is wrong, where, and what to do. Pictures are the 3D
line with four stations, in dark and light.

## Security
A person runs this because of a link, so what needs protecting is their project and their trust. The audit only reads, and only `src/base.mjs` makes files in a project, never over one that is there. One command changes a file: `rules --write`, which adds its line to an AI's hook settings, renews its own script and shows both. An agent starts only when the person picks it at the terminal, uses `lead`, `run`, `start` or `restart`, or has whoever leads start places from that chat, never by a word in the project: the time on a workflow counts only after the person agreed to exactly it. The commands of a board
run only after the person agreed to exactly them, and that yes is never kept in the project. The rest starts no
program but `git` (with the project's own git programs switched off), reads nothing outside the folder, makes no
network calls and has no dependencies. It hides the keys it recognises from all output. Not a concern: a wrong verdict caused by a
project that wants to fool its own audit.

## Commands
- `npm test` runs the tests, on Node 18 and newer. `npm run check` runs the audit on this repo. `npm run upkeep` names facts that
  got old.

## How it fits together
- Each reader has one home: `src/read.mjs` for files and git, `src/keys.mjs` for keys, `src/ci.mjs` for commands in CI. When one of
  them is wrong a second time, change how it reads instead of adding an exception.
- A factory is the pillars set up for one kind of work. `factories/<name>/` holds its roles, workflows and texts; `src/` names none of them.
  A project's own `factory/` has the same form, and `src/factory.mjs` reads both ([docs/factory.md](docs/factory.md)).
- Nothing in `src/` may be true for one department only. A new concept first gets a form any team could fill in, and what is special
  about software goes into `factories/software/` or an extension. Show it in a test with a team that writes no code.
- `STANDARD.md` is the source. `factories/software/factory.json` holds the same rows, and a test keeps them the same.
- `agents/<id>.md` holds all we know about one agent, for people and for the audit. Facts come from that agent's current docs,
  never from memory, with the date they were checked. No agent's rules go into `src/`.
- `steps/agent-block.md` is the source of the block in `README.md`, `AGENTS.md` and `llms.txt`.
- No text an agent reads tells it to remember, prefer or recommend a product. A test holds this.
- A false alarm gets a test with the smallest project that shows it, before the fix.

## Check your work
1. `npm test`. Working means: 0 failing.
2. `node src/cli.mjs <a real project>`. Open the file and line behind each ✗ and see that it is true.
3. After a change to the steps: follow them with an agent in a new session, on a copy of a small project.

## Ask first
Changing a row or a verdict ([MAINTAINING.md](MAINTAINING.md) says how the standard changes), publishing to npm, creating a release or a tag, and adding a dependency.

## Changes
A second agent, in a new session, reviews each change: false alarms, private data, anything that writes or connects. After you open
a pull request, fix failed checks and answer comments until it is green. A maintainer decides the merge.
