# OpenFactory specification

**Version 1.** OpenFactory is the open standard for AI factories. This is its first one, the software factory: what it must have, and how to tell. It
fixes what must be true and leaves how to each team. This page is for people who build tools on the standard, or who want to know exactly what a verdict means. To set up a
project you need only the [README](README.md); for the nine rows in plain words, read [STANDARD.md](STANDARD.md).

The words MUST, MUST NOT, SHOULD and MAY are used as in [RFC 2119](https://www.rfc-editor.org/rfc/rfc2119).

- [1. Terms](#1-terms)
- [2. The rows](#2-the-rows)
- [3. Findings](#3-findings)
- [4. Verdicts](#4-verdicts)
- [5. Answers](#5-answers)
- [6. The report](#6-the-report)
- [7. Agent files](#7-agent-files)
- [8. What a checker must never do](#8-what-a-checker-must-never-do)
- [9. Conformance](#9-conformance)
- [10. Versions](#10-versions)

## 1. Terms

| Term | Meaning |
|---|---|
| **Project** | One folder and what is in it, usually a git repository |
| **Agent** | A program that changes code from instructions in plain language, such as Claude Code or Codex |
| **Checker** | A program that tests a project against this specification. `openfactory` is one. |
| **Station** | One of four stages of work: `find`, `build`, `check`, `ship`, in that order |
| **Row** | One requirement, with a fixed `id` |
| **Finding** | One thing a checker noticed, with a level |
| **Evidence** | A file, and a line where there is one, that a row rests on |
| **Answer** | What the team says about a row that the repository can't show |

## 2. The rows

A checker MUST judge these nine rows and MUST report them in this order. The team's own rows (5) come after them.

| Station | Row | The project MUST have |
|---|---|---|
| `find` | `upkeep` | A job in CI that starts an agent on a schedule |
| `find` | `tools` | At least one tool connected for an agent, with no key that the checker recognises in the file |
| `build` | `principles` | A page, or a heading with text under it, for each of product, design and security |
| `build` | `instructions` | An instructions file that every agent the project uses reads, and in which the imports, the settings and the npm, pnpm, yarn, bun, make and just commands are real |
| `build` | `safety` | At least one rule that stops an agent before a risky action, and no setting that the agent ignores |
| `build` | `fresh-copy` | Git with a remote, a lockfile for Node packages, and CI that runs the tests |
| `check` | `self-check` | Tests, and a stated way for an agent to see that its change works |
| `check` | `second-review` | A review by a second agent, asked for in CI, the instructions, an agent's review rules or the team's factory, with no way around it in the factory's workflows unless CI reviews every change |
| `ship` | `merge` | What the agent does until a change is through, and who decides the merge |

[Each row with an example that fails and one that passes](docs/rows.md) shows how `openfactory` tests them.

## 3. Findings

| Level | Mark | Meaning | Effect on the row |
|---|---|---|---|
| `problem` | ✗ | Something is there and broken | Fails, whatever the team answers |
| `missing` | + | Something isn't there | Fails, unless the team answers |
| `ask` | ? | The repository can't show it | Asks, unless the team answers |
| `warn` | ! | Worth a look | None |
| `info` | i | A note | None |

A finding of level `problem` MUST rest on something the checker read, and SHOULD name the file and the line. When a checker isn't sure that
something is broken, it MUST use `warn` or `ask` instead: **a false alarm is a defect of the checker, not of the project.**

`missing` means that the checker didn't find it. `openfactory` looks for certain names, headings and English wording, so a thing can be there and still count as missing. Its
message MUST say what it looked for.

## 4. Verdicts

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/verdicts-dark.webp">
  <img src="assets/verdicts-light.webp" width="100%" alt="How a row gets its verdict. The rules are in the block below.">
</picture>

The verdict of a row is one of `pass`, `fail`, `ask` and `skip`. A checker MUST take it from the row's findings in this order:

```text
if any finding is a problem              -> fail
else if none is missing or ask           -> pass
else if a valid answer exists            -> skip when it says "skip", otherwise pass
else if any finding is missing           -> fail
else                                     -> ask
```

A verdict that rests on an answer MUST carry the answer's text and day (`said`, `on`), and MUST be counted apart (`onWord`). A project **meets**
the standard when every row is `pass` or `skip`.

## 5. Answers

A team answers for a row in `.openfactory.json` in the project's top folder
([schema](schemas/answers.schema.json)):

```json
{
  "answers": {
    "upkeep": { "yes": "Weekly flaky test task, in the owner's scheduled tasks", "on": "2026-12-24" },
    "tools": { "skip": "A library with nothing running, so no errors or data to see", "on": "2026-12-24" }
  }
}
```

- `yes` says where the thing really is. `skip` says why it isn't worth having here. An answer MUST have exactly one of them, of at least 10 characters.
- Other fields MAY be there, such as `by`, and have no effect.
- `on` is the day someone last looked, as `YYYY-MM-DD`, and MUST NOT lie in the future. A checker allows one day for time zones.
- An answer counts for **180 days**. After that the row asks or fails until someone looks again and changes the day, or removes the answer.
- An answer for an unknown row, without a text or without a real day is itself a `problem`.
- An answer MUST NOT change a row that has a `problem`.

### The team's own rows

A team MAY expect more than the standard, under `expects` in the same file: by a name of its own, a `station`, a `title`, a `why`, a `file`, and
`says`, one text or a list. Such a row passes when Git keeps the file in the project and it holds every text, where any run of spaces and line
breaks counts as one space. It is `missing` when it doesn't, and `ask` when the file can't be read. An expectation that breaks these rules or
has another field is a `problem`. A checker MUST show that the row and its words are the team's, and MAY limit their number and length.

### The team's own factory

A project MAY describe its team in `factory/`, or in `.factory/`: `factory.json` with `"openfactory": 1`, a page for each role in `roles/` and one for
each kind of work in `workflows/`. [The form](docs/factory.md). A checker that reads it MUST report a page that breaks the form, or names a role
or a step that isn't there, as a `problem` of `instructions`. A fact of a step is one line. It MUST report `missing` for `second-review` when a workflow has a way to its end on
which no other role that reviews has read what a role that edits made. A review by an agent in CI covers every way. Which roles there are is the team's choice, but when none reviews and CI doesn't
either, that is `missing` for `second-review` too. A checker MUST ignore a folder without that marker.

## 6. The report

`openfactory --json` prints one object ([schema](schemas/report.schema.json)):

| Field | Type | Meaning |
|---|---|---|
| `version` | number | The version of this specification: `1` |
| `tool` | string | The version of the checker |
| `root` | string | The folder that was read |
| `facts` | object | What the checker found out about the project: languages, agents, instructions, CI, tests, starting point |
| `rows` | array | The nine, then the team's own with `own`: `station`, `id`, `title`, `state`, `evidence`, and `said` with `on` when the team answered for something open |
| `findings` | array | `row`, `level`, `id`, `message`, and `file` with `line` where there is one |
| `met` | number | Rows that are `pass` or `skip` |
| `onWord` | number | Rows that rest on an answer and don't fail |
| `meets` | boolean | Every row is met, the team's own too |

A finding's `id`, such as `dead-command`, is stable within a version. Its `message` is for people and may change at any time, so a tool
SHOULD read the `id`.

| Exit code | When |
|---|---|
| `0` | The audit ran. With `check`: the project meets the standard, or with `--only-broken` has no `problem` |
| `1` | With `check` only: it doesn't |
| `2` | The command itself was wrong |

In a terminal, `openfactory` offers to open a coding agent when a row fails, and `new`, `setup` and `fix` always do. After that the exit code is the agent's.

## 7. Agent files

What an agent reads is data, never code. Each agent is one file, `agents/<id>.md`: a page for people, and one JSON block that a checker loads
([schema](schemas/agent.schema.json)). It says which files show that a project uses the agent, where its instructions, rules, skills, hooks and
tools live, which settings it ignores in a project, and what counts as a stop.

- No row MAY depend on a certain agent. A project that uses an agent without a file here is judged by `AGENTS.md` alone.
- Every fact MUST come from the agent's own current documentation or a stated observation, with the day it was checked.
- `tested` holds the agent's version once someone has done the setup with it from all three starting points.

## 8. What a checker must never do

People run a checker because a link told them to. So it:

- MUST NOT run, import or install anything from the project. It MAY start `git`, with every program, hook and remote that the project's own git
  settings name switched off.
- MUST NOT open a network connection.
- MUST NOT write to the project.
- MUST NOT read a file outside the project, also not through a link. It SHOULD say that the link is there.
- MUST NOT print a key it recognises, not in a message, a path or the JSON.
- MUST remove terminal control codes from everything it prints.
- MUST end on hostile input: endless files, very long lines, broken JSON, folders it may not open.

[How `openfactory` keeps these](docs/how-it-works.md#why-it-is-safe-to-run), and the test behind each.

## 9. Conformance

- **A project** conforms to version 1 when a conforming checker says it meets the standard. Whoever claims that SHOULD also say how many rows
  rest on the team's word, as in "9 of 9 rows pass, 2 of them on the team's word".
- **A checker** conforms to version 1 when it judges the nine rows (2), uses the levels and verdicts as given (3, 4), honours answers (5), prints a
  report that fits the schema (6) and keeps every rule in 8. It MAY find more or less than `openfactory` within a row.

This version passes on form where form is all a file can show: that a check is named, not that it is good. A checker MUST say so where it matters, and
[the setup](steps/setup.md#4-prove-it) covers the rest by breaking the program in a copy.

## 10. Versions

- **This specification** has whole numbers. A new or removed row, a stricter test or a changed field in the report needs a new version. A clearer
  sentence doesn't.
- **The tool** follows [semantic versioning](https://semver.org). It says which version of the specification it checks in `version`.
- Found a hole, or a rule that can't hold for some agent? [Open an issue](https://github.com/AgentlyLabs/openfactory/issues) before a pull request.
