# Kilo CLI

How Kilo CLI does what [the standard](../STANDARD.md) asks. Checked against https://kilo.ai/docs/code-with-ai/platforms/cli on 2027-01-01. We have not run it.

| The standard asks for | In Kilo CLI |
|---|---|
| Instructions | `AGENTS.md`. It also takes `CLAUDE.md` and `CONTEXT.md`. |
| Rules for one part of the code | An `AGENTS.md` in that folder, loaded when it reads a file there |
| Repeatable jobs | `.kilo/skills/`, `.agents/skills/` or `.claude/skills/`. Commands in `.kilo/commands/`. |
| Safe actions run, risky ones stop | `permission` in `kilo.jsonc`: `allow`, `ask` or `deny`. The last rule that matches wins. |
| The team's tools | `mcp` in `kilo.jsonc` |
| Roles kept apart | Agents in `.kilo/agents/`, with their own `permission` |

**Work by itself**
- One task: `kilo run "<task>"`. What would ask is rejected, and the run then ends with 1. Read on https://kilo.ai/docs/code-with-ai/platforms/cli.
- Changes files and runs commands unasked: `--auto`. `deny` rules still hold. Read on https://kilo.ai/docs/code-with-ai/platforms/cli.
- Kept from editing: `--agent ask`, its read-only agent. Read on https://kilo.ai/docs/code-with-ai/agents/using-agents and https://kilo.ai/docs/code-with-ai/platforms/cli-reference.
- Sign-in: run `kilo`, then `/connect`, or use `kilo auth`. Read on https://kilo.ai/docs/code-with-ai/platforms/cli.

## What the audit reads

```json
{
  "id": "kilo",
  "name": "Kilo CLI",
  "command": "kilo",
  "install": {"unix": "npm install -g @kilocode/cli", "windows": "npm install -g @kilocode/cli"},
  "docs": "https://kilo.ai/docs/code-with-ai/platforms/cli",
  "uses": ["(^|/)kilo\\.jsonc?$", "(^|/)\\.kilo(code)?/"],
  "instructions": ["AGENTS.md"],
  "sharesAgentsMd": "native",
  "alsoReads": ["CLAUDE.md", "CONTEXT.md"],
  "skills": "(^|/)\\.(kilo|agents|claude)/skills/[^/]+/SKILL\\.md$",
  "commands": "(^|/)\\.kilo/commands/.+\\.md$",
  "subagents": "(^|/)\\.kilo/agents/.+\\.md$",
  "settings": "(^|/)kilo\\.jsonc?$",
  "stops": [{"file": "(^|/)kilo\\.jsonc?$", "text": "\"(ask|deny)\""}],
  "tools": [{"file": "(^|/)kilo\\.jsonc?$", "key": "mcp"}],
  "ci": "\\bkilo\\s+run\\b|@kilocode/cli"
}
```
