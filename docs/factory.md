# The factory in your project

`factory/` says how your team is set up: who does what, how work moves, and where a person decides. It is plain text, for people and for every
agent. The default is a lead, a builder and a reviewer. **All of it is yours to change.**

```text
factory/
  factory.json      "openfactory": 1, the name, and a model for every role if you want one
  roles/            one page for each role
  workflows/        one page for each kind of work
```

A project that has a folder called `factory` for something else gets `.factory/` instead.

## Change it

Tell your agent what you want, like *"Add a security reviewer. It reads every change to payments, after the first reviewer."* It then:

1. changes a page, or adds one,
2. runs `openfactory setup`, which adds the files a new role needs in an agent that has role files, like `.claude/agents/` in Claude Code.
   It changes no file that is there,
3. runs `openfactory`, which says where the pages contradict each other or the agent's own files, and repairs that.

`"openfactory": 1` in `factory.json` is what tells this folder from any other called `factory`: without it, nothing here is read.

Whoever wants no reviewer can take it out. Nothing stops that, and the row `second-review` then says that nobody else reads the changes, unless
an agent reviews them in CI.

## A role

`factory/roles/security-reviewer.md`:

```markdown
---
name: Security reviewer
does: reads each change to payments, and reports what opens a door
never: edits, commits or merges
edits: no
reviews: yes
---
# Security reviewer

Look for a way to see, change or pay for something that isn't yours. Give each finding its line and the steps that show it.
```

| At the top | Means |
|---|---|
| `name`, `does` | Who it is, in one line each. Both are needed |
| `never` | What it leaves to others |
| `use` | When to start it. It goes into the agent's own file, where the lead looks for it |
| `edits` | `yes` when it changes files. Without it: no. In Claude Code, a role that edits nothing gets no editing tools. It keeps the shell, so there it is a rule |
| `reviews` | `yes` when it reads what others made |
| `hands-to` | The roles it gives work to, like `builder, reviewer`. So a lead can have leads under it |
| `at-once` | How many of it may work at the same time. For the lead to keep: nothing enforces it |
| `model` | The model it runs on, as Claude Code calls it. Without it, `"model"` in `factory.json`, or the agent's own default |

The file's name is the role's name for workflows, with dashes: `security-reviewer`. Each fact is one line of 300 letters at most. Anything else at the top is a mistake, unless it starts with `x-`. Below it, write
whatever the role has to know.

## A workflow

`factory/workflows/payment.md`:

```markdown
---
name: Change a payment
does: from a wish to a payment that is safe
starts: something about paying has to change
done: both reviewers found nothing open, and it is merged
---
# Change a payment

## Build
- By: builder

## Review
- By: reviewer
- Next: build, when a finding breaks something
- Next: security, when nothing is open

## Security
- By: security-reviewer
- Next: build, when a finding opens a door
- Next: merge, when nothing is open

## Merge
- By: lead
- Asks: the person, before it goes live
- Next: end
```

Each heading of the second level is a step, and the first one is where it starts. Up to 50 fit on a page. Under it, each of these is one line that
starts at the edge of the page, like `- By: builder`:

| Line | Means |
|---|---|
| `By` | Who does it: one role, several with commas, or `person` |
| `Next` | Where it goes, and when. Without it: to the step below, or to the end after the last. `end` is the end |
| `Asks` | A person decides something here, and what |
| `Changes: nothing` | A role that edits only reads in this step |

Everything else under the heading is text for whoever does it: only a line that starts with one of these words and a colon is read, and none in a
code block or a comment. Numbers in front of a step's name and capital letters don't
matter.

## What the check finds

| It says | Row |
|---|---|
| A step, a role or a page that is named and isn't there, a step nobody reaches or leaves, a field it doesn't know | `instructions` fails |
| An agent's own file that lets a role do what its page says it doesn't, or the other way round | `instructions` fails |
| A way through a workflow on which nobody else reads what a role made, and which way that is | `second-review` fails |
| A role with no file in an agent that could have one | worth a look |

It reads the pages. It can't see whether an agent followed them: that takes the project's own check, the review and
[your own numbers](good-to-know.md#watch-your-own-numbers). [`openfactory run`](run.md) still knows two roles, builder and reviewer, and you
say which comes next.
