# Cline CLI

How Cline CLI does what [the standard](../STANDARD.md) asks. Checked against https://docs.cline.bot/usage/cli-overview on 2027-01-01. We have not run it.

| The standard asks for | In Cline CLI |
|---|---|
| Instructions | `AGENTS.md` at the top of the project |
| Rules for one part of the code | `.clinerules/` or `.cline/rules/`, with `paths` at the top of a file |
| Repeatable jobs | Skills in `.cline/skills/`, `.clinerules/skills/`, `.claude/skills/` or `.agents/skills/` |
| Safe actions run, risky ones stop | No allow or deny list for commands. A `PreToolUse` hook or plugin can cancel a call. |
| Roles kept apart | Agents in `.cline/agents/` |
| Upkeep on a schedule | `cline schedule`, or the command in a CI job |

**Worth knowing**
- https://docs.cline.bot/joining-replit: Cline is joining Replit. Cline accounts, credits and ClinePass end on 2027-01-15. The page says the CLI still works with your own model provider.
- Its default provider is `cline` (the account that is ending), so a worker needs another one set with `cline auth`.

**Work by itself**
- One task: `cline --json "<task>"`. https://docs.cline.bot/usage/cli-overview
- Lets it change files and run commands: the default with a task. `--auto-approve true` says so. https://docs.cline.bot/cli/cli-reference
- Keeps it from editing: `-p` (plan mode). https://docs.cline.bot/core-workflows/plan-and-act says plan mode can't change files or run commands. Not tried.
- Sign in: `cline auth`. https://docs.cline.bot/cli/cli-reference

## What the audit reads

```json
{
  "id": "cline",
  "name": "Cline CLI",
  "command": "cline",
  "install": {
    "unix": "npm i -g cline",
    "windows": "npm i -g cline"
  },
  "docs": "https://docs.cline.bot/usage/cli-overview",
  "uses": [
    "(^|/)\\.cline/",
    "(^|/)\\.clinerules(/|$)"
  ],
  "instructions": [
    "AGENTS.md"
  ],
  "alsoReads": [
    ".cursorrules",
    ".windsurfrules"
  ],
  "sharesAgentsMd": "native",
  "rules": "(^|/)(\\.cline/rules/.+|\\.clinerules/(?!(workflows|skills|hooks)/).+)\\.md$",
  "skills": "(^|/)\\.(cline|clinerules|claude|agents)/skills/[^/]+/SKILL\\.md$",
  "subagents": "(^|/)\\.cline/agents/",
  "ci": "\\bcline\\s+(--json|--auto-approve)\\b|\\bnpm\\s+(i|install)\\s+-g\\s+cline\\b"
}
```
