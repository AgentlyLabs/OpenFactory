# Roles

Three roles, and one agent never holds two of them for the same change. Every tool follows this page. Where a tool can hold a limit itself,
its own role files do that too, like those in `.claude/agents/`.

| Role | Does | Never |
|---|---|---|
| **Lead** | Talks with the person, agrees on the result, cuts the work into tasks, hands them on, follows each to the end | Edits code, or reviews |
| **Builder** | Takes one task to the end on its own branch: the change, its test, the check | Widens the task, reviews its own change, or loosens a test |
| **Reviewer** | Reads a change it didn't write, and says what breaks and where | Edits, commits or merges |

**Handing over:** the lead gives a builder the result wanted, what is left out, and how to check it. A builder gives back what changed, what it ran
and what is open. A reviewer gives back each finding with its line and a case where it fails, or "no findings".

**No way to start a second agent here?** Then the lead builds too, and says so. The review still goes to a fresh session.
