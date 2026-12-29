# The factory in your project

`factory/` says how your team is set up: who does what, how work moves, and where a person decides. It is plain text, for people and for every
agent. The default is a lead, a builder and a reviewer. **All of it is yours to change.**

```text
factory/
  factory.json      "openfactory": 1, the name, and if you want them a model for every role and "at-once": how many tasks places work on at once
  roles/            one page for each role
  workflows/        one page for each kind of work
  extensions/       one page for each service, rule or check they build on, if you have any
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
| `reaches` | The [extensions](#an-extension) it may use, like `site, brand-voice` |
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
| `Uses` | The [extensions](#an-extension) this step works with. Whoever does the step has to reach them |
| `Asks` | A person decides something here, and what |
| `Changes: nothing` | A role that edits only reads in this step |

Everything else under the heading is text for whoever does it: only a line that starts with one of these words and a colon is read, and none in a
code block or a comment. Numbers in front of a step's name and capital letters don't
matter.

## An extension

Roles and workflows are the same for any kind of work. What differs is what they build on: a team that ships code has a host, one that writes
has a website and a voice. Each of those is a page of its own, so you can add, swap or drop it without touching the rest.

`factory/extensions/site.md`:

```markdown
---
name: Our website
does: shows an article to everyone
kind: service
secrets: SITE_TOKEN
asks: yes
---
# Our website

Save as a draft first. Look at the draft on a phone before you publish it.
```

| At the top | Means |
|---|---|
| `name`, `does` | What it is, in one line each. Both are needed |
| `kind` | `service` for something outside, `rule` for what has to be kept, `check` for what says yes or no. Needed |
| `secrets` | The **names** of the secrets it needs, in capitals with `_` between the words, like `SITE_TOKEN`. Never a value: that stays where you keep your secrets, and one found here fails the check |
| `asks` | `yes` when a person decides before it is used. Every step that uses it then needs an `Asks` line, unless only a person does that step |

OpenFactory connects to nothing and reads no secret. The page tells people and agents what there is, and the check holds the roles and
workflows to it.

## A standard of its own

Without more, a factory is held to the [nine rows](../STANDARD.md) of OpenFactory, which look at a project that ships code. A team that makes
something else brings its own in `factory.json`:

```text
"standard": [
  "instructions",
  { "id": "second-review", "title": "Someone else reads every article" },
  { "id": "sources", "station": "check", "title": "Every fact has a source",
    "why": "A wrong fact costs readers.", "file": "guide.md", "says": "link each fact" },
  { "id": "readers", "station": "find", "title": "We know what readers ask", "why": "Else we guess." }
]
```

- **A row of ours** is named by its id, and is tested the way we test it. It can have a title of its own.
- **A row of yours** needs a `station` (find, build, check or ship), a `title` and a `why`. With a `file`, the check looks whether it is there, and
  holds the words in `says`. Without one, a person [answers it](../STANDARD.md).
- `instructions` always stays: that row is where a broken setup shows.

Two things keep a short list honest. Every report says how many rows of ours are left out, and `openfactory` names them. And what is broken
is still found and still fails, under `instructions`: a key in a file, an open door in the settings, a file nothing can read.

## The same team in every project

```bash
openfactory save ours           # in the project that has the team
openfactory setup --from ours   # in any other one
```

`save` keeps the roles, workflows, extensions and departments, and from `.openfactory.json` the limits you watch and what you expect, in `~/.openfactory/teams/`.
It names the files next to them that stay behind, like a script. The commands and the answers of the project
stay behind, because the next one has its own. `openfactory save` alone lists your teams, and saving under the same name again renews it for the next project:
those that started with it keep what they have. A project that has a `factory/` already is left alone, and one
with an `.openfactory.json` of its own keeps that file.

To share a team, share its project: `openfactory setup --from ../their-project` takes it straight from the folder. Files with a key in them are refused.

## Departments

One project can hold several teams. Each stands in `factory/departments/<name>/` and has the form of a factory: its `factory.json`, roles,
workflows, extensions and standard. SEO next to software looks like this:

```text
factory/
  factory.json  roles/  workflows/  extensions/     the main one
  departments/
    seo/
      factory.json  roles/  workflows/  extensions/
```

`openfactory add seo` puts a first version of that one in place: a lead, a researcher, a writer and an editor, two workflows, and what they
build on. It is new and has not run on real pages yet, so read it as a start. It adds files and changes none.

- A department can use the extensions of the main factory, like a brand voice, and has more of its own, under other names. What the main
  factory asks a person first, a department asks too.
- Every role needs a name nobody else has, like `seo-writer`: an agent knows a role by its name alone.
- Its answers and expectations go into a `.openfactory.json` in its own folder.
- `openfactory` shows each department with its own rows, and `check` passes when all of them do. What is broken in the project as a
  whole, like a key in a file, is said once, by the main factory. What is broken in a department's own pages always fails there.

## What the check finds

| It says | Row |
|---|---|
| A step, a role or a page that is named and isn't there, a step nobody reaches or leaves, a field it doesn't know | `instructions` fails |
| An agent's own file that lets a role do what its page says it doesn't, or the other way round | `instructions` fails |
| A step that uses what its role doesn't reach, or that should ask a person and doesn't, and a secret that isn't just a name | `instructions` fails |
| A way through a workflow on which nobody else reads what a role made, and which way that is | `second-review` fails |
| A role with no file in an agent that could have one | worth a look |

It reads the pages. It can't see whether an agent followed them: that takes the project's own check, the review and
[your own numbers](good-to-know.md#watch-your-own-numbers). [`openfactory run`](run.md#follow-a-whole-workflow) takes a
task along a workflow, until a person is needed.
