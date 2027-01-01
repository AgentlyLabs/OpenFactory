# Devin CLI

How Devin CLI does what [the standard](../STANDARD.md) asks. Checked against https://docs.devin.ai/cli on 2027-01-01. We have not run it.

| The standard asks for | In Devin CLI |
|---|---|
| Instructions | `AGENTS.md`, also `CLAUDE.md` |
| Rules for one part of the code | `.devin/rules/*.md` with a `trigger`, or an `AGENTS.md` in that folder |
| Repeatable jobs | Skills in `.devin/skills/` or `.agents/skills/` |
| Safe actions run, risky ones stop | `permissions` (`allow`, `ask`, `deny`) in `.devin/config.json`; `PreToolUse` hooks in `.devin/hooks.v1.json` |
| The team's tools | `.devin/mcp_config.json` |
| Roles kept apart | Subagents in `.devin/agents/` or `.agents/agents/` |

**Work by itself**
- One task: `devin -p "<task>" --respect-workspace-trust false`. The option is needed in a folder nobody trusted yet, and skips that check. https://docs.devin.ai/cli/reference/commands
- Lets it change files and run commands: `--permission-mode accept-edits` for file edits, `--permission-mode dangerous` for everything. https://docs.devin.ai/cli/reference/permissions
- Keeps it from editing: no option for a `-p` run found. `/plan` is read-only but is typed in a chat. A `deny` rule in `.devin/config.json` blocks what it names. Same pages.
- Sign in: `devin auth login` (`--force-manual-token-flow` without a browser). https://docs.devin.ai/cli/reference/commands

## What the audit reads

```json
{
  "id": "devin-cli",
  "name": "Devin CLI",
  "command": "devin",
  "install": {
    "unix": "curl -fsSL https://cli.devin.ai/install.sh | bash",
    "windows": "irm https://static.devin.ai/cli/setup.ps1 | iex"
  },
  "docs": "https://docs.devin.ai/cli",
  "uses": [
    "(^|/)\\.devin/"
  ],
  "instructions": [
    "AGENTS.md"
  ],
  "alsoReads": [
    "AGENTS.local.md",
    "AGENT.md",
    "CLAUDE.md",
    ".windsurfrules"
  ],
  "sharesAgentsMd": "native",
  "rules": "(^|/)\\.devin/(rules/[^/]+|global_rules)\\.md$",
  "skills": "(^|/)\\.(devin|agents|windsurf)/skills/[^/]+/SKILL\\.md$",
  "subagents": "(^|/)\\.(devin|agents)/agents/.+\\.md$",
  "settings": "(^|/)\\.devin/config\\.json$",
  "personalSettings": "(^|/)\\.devin/config\\.local\\.json$",
  "stops": [
    {
      "file": "(^|/)\\.devin/config\\.json$",
      "text": "\"(deny|ask)\"\\s*:\\s*\\[\\s*\"|\"PreToolUse\""
    },
    {
      "file": "(^|/)\\.devin/hooks\\.v1\\.json$",
      "text": "PreToolUse"
    }
  ],
  "hooks": "(^|/)\\.devin/(hooks\\.v1|config)\\.json$",
  "tools": [
    {
      "file": "(^|/)\\.devin/mcp_config\\.json$",
      "key": "mcpServers"
    }
  ],
  "ci": "\\bdevin\\s+(-p|--print)\\b|cli\\.devin\\.ai/install"
}
```
