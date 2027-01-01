# GitHub Copilot CLI

How GitHub Copilot CLI does what [the standard](../STANDARD.md) asks. Checked against https://docs.github.com/en/copilot/how-tos/copilot-cli on 2027-01-01. We have not run it.

| The standard asks for | In GitHub Copilot CLI |
|---|---|
| Instructions | `AGENTS.md`, `.github/copilot-instructions.md`, `CLAUDE.md` and `GEMINI.md` |
| Rules for one part of the code | `.github/instructions/**/*.instructions.md` with an `applyTo` pattern |
| Repeatable jobs | Skills in `.github/skills/`, `.agents/skills/` or `.claude/skills/` |
| Safe actions run, risky ones stop | `--deny-tool` wins over every allow. A `preToolUse` hook in `.github/hooks/*.json`. |
| The team's tools | `.mcp.json` or `.github/mcp.json`, once the folder is trusted |
| Roles kept apart | Agents in `.github/agents/` |
| Upkeep on a schedule | `copilot -p` in a scheduled CI job, with `COPILOT_GITHUB_TOKEN` |
| Work with the laptop closed | The same command in CI |

**Worth knowing**
- Setting `COPILOT_ALLOW_ALL` to exactly `true` also trusts the folder, so its hooks and MCP servers load.
- VS Code's Copilot reads `.github/copilot-instructions.md` too, so that file alone does not prove the CLI is used (our note, not from these pages).

**Work by itself**
- One task: `copilot -p '<task>' -s --no-ask-user`. https://docs.github.com/en/copilot/how-tos/copilot-cli/automate-copilot-cli/run-cli-programmatically
- Lets it change files and run commands: `--allow-tool='write, shell'` for some, `--allow-all-tools` for all. Same page and https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-command-reference
- Keeps it from editing: no read-only switch. `--deny-tool='write, shell'` refuses file changes and commands. The command reference. Not tried.
- Sign in: `copilot login`, or `COPILOT_GITHUB_TOKEN` in CI. The command reference.

## What the audit reads

```json
{
  "id": "copilot-cli",
  "name": "GitHub Copilot CLI",
  "command": "copilot",
  "install": {
    "unix": "curl -fsSL https://gh.io/copilot-install | bash",
    "windows": "winget install GitHub.Copilot"
  },
  "docs": "https://docs.github.com/en/copilot/how-tos/copilot-cli",
  "uses": [
    "(^|/)\\.github/copilot-instructions\\.md$",
    "(^|/)\\.github/instructions/.+\\.instructions\\.md$",
    "(^|/)\\.github/copilot/settings(\\.local)?\\.json$"
  ],
  "instructions": [
    "AGENTS.md",
    ".github/copilot-instructions.md"
  ],
  "alsoReads": [
    "CLAUDE.md",
    ".claude/CLAUDE.md",
    "GEMINI.md"
  ],
  "sharesAgentsMd": "native",
  "rules": "(^|/)\\.github/instructions/.+\\.instructions\\.md$",
  "skills": "(^|/)\\.(github|agents|claude)/skills/[^/]+/SKILL\\.md$",
  "commands": "(^|/)\\.claude/commands/.+\\.md$",
  "subagents": "(^|/)\\.github/agents/.+\\.md$",
  "settings": "(^|/)\\.github/copilot/settings\\.json$",
  "personalSettings": "(^|/)\\.github/copilot/settings\\.local\\.json$",
  "stops": [
    {
      "file": "(^|/)\\.github/hooks/[^/]+\\.json$",
      "text": "[Pp]reToolUse"
    }
  ],
  "hooks": "(^|/)\\.github/hooks/[^/]+\\.json$",
  "tools": [
    {
      "file": "(^|/)(\\.mcp\\.json|\\.github/mcp\\.json)$",
      "key": "mcpServers",
      "comments": true
    }
  ],
  "ci": "\\bcopilot\\s+(-p|--prompt)\\b|COPILOT_GITHUB_TOKEN|@github/copilot\\b"
}
```
