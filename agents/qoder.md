# Qoder CLI

How Qoder CLI does what [the standard](../STANDARD.md) asks. Checked against https://docs.qoder.com/cli/overview on 2027-01-01. We have not run it.

| The standard asks for | In Qoder CLI |
|---|---|
| Instructions | `AGENTS.md`, and `AGENTS.local.md`. A project's `AGENTS.md` is cut at 24 KiB a file and 32 KiB in all. |
| Rules for one part of the code | An `AGENTS.md` in that folder, or `.qoder/rules/**/*.md` |
| Repeatable jobs | `.qoder/skills/<name>/SKILL.md` or `.agents/skills/`. Commands in `.qoder/commands/`. |
| Safe actions run, risky ones stop | Permission rules and `PreToolUse` hooks in `.qoder/settings.json`. A hook that exits with 2 blocks. |
| The team's tools | `.mcp.json` |
| Roles kept apart | Subagents in `.qoder/agents/` |
| A second agent reviews | Its GitHub action, `QoderAI/qoder-action` |

**Work by itself**
- One task: `qoder -p "<task>"`. What would ask is denied. Read on https://docs.qoder.com/cli/run-in-scripts.
- Changes files and runs commands unasked: `--yolo`. `--permission-mode accept_edits` allows edits but not shell commands. Read on https://docs.qoder.com/cli/run-in-scripts.
- Kept from editing: `--tools "Read,Grep,Glob"`, which limits its built-in tools. Read on https://docs.qoder.com/cli/cli-reference.
- Sign-in: `/login` in the chat, or `QODER_PERSONAL_ACCESS_TOKEN`. Read on https://docs.qoder.com/cli/authentication.

## What the audit reads

```json
{
  "id": "qoder",
  "name": "Qoder CLI",
  "command": "qoder",
  "install": {"unix": "curl -fsSL https://qoder.com/install | bash", "windows": "irm https://qoder.com/install.ps1 | iex"},
  "docs": "https://docs.qoder.com/cli/overview",
  "uses": ["(^|/)\\.qoder/"],
  "instructions": ["AGENTS.md"],
  "sharesAgentsMd": "native",
  "alsoReads": ["AGENTS.local.md"],
  "skills": "(^|/)\\.(qoder|agents)/skills/[^/]+/SKILL\\.md$",
  "commands": "(^|/)\\.qoder/commands/.+\\.md$",
  "subagents": "(^|/)\\.qoder/agents/.+\\.md$",
  "settings": "(^|/)\\.qoder/settings\\.json$",
  "stops": [{"file": "(^|/)\\.qoder/settings\\.json$", "text": "\"(PreToolUse|deny|ask)\""}],
  "tools": [{"file": "(^|/)\\.mcp\\.json$", "key": "mcpServers"}],
  "ci": "qoder-action|\\bqoder\\s+(-p|--print)\\b|@qoder-ai/qodercli"
}
```
