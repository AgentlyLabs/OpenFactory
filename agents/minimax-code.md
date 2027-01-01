# MiniMax Code

How MiniMax Code does what [the standard](../STANDARD.md) asks. Checked against https://agent.minimax.io/docs/cli/quick-start on 2027-01-01. We have not run it.

| The standard asks for | In MiniMax Code |
|---|---|
| Instructions | `AGENTS.md`. `mcode init .` writes one. |
| Repeatable jobs | Skills in `.minimax/skills`, `.agents/skills` or `.claude/skills` |
| The team's tools | `.mcp.json`. Each server has to be approved on the computer before it connects. |

Skills folders read in https://github.com/MiniMax-AI/minimax-code/blob/main/docs/tui-capabilities.md.

**Work by itself**
- One task: `mcode exec "<task>"`. It starts no screen. What would ask ends the run with an error. Read on https://agent.minimax.io/docs/cli/automation.
- Changes files and runs commands unasked: `--permission full`, which its docs keep for an isolated workspace. The default, `smart`, allows routine actions. Read on https://agent.minimax.io/docs/cli/security.
- Kept from editing: the pages read name no option for it. Read on https://agent.minimax.io/docs/cli/automation.
- Sign-in: `mcode login`, or `mcode login --region global` outside mainland China. Read on https://agent.minimax.io/docs/cli/quick-start.

## What the audit reads

```json
{
  "id": "minimax-code",
  "name": "MiniMax Code",
  "command": "mcode",
  "install": {"unix": "curl -fsSL https://filecdn.minimax.chat/public/install.sh | bash", "windows": "irm https://filecdn.minimax.chat/public/install.ps1 | iex"},
  "docs": "https://agent.minimax.io/docs/cli/quick-start",
  "uses": ["(^|/)\\.minimax/skills/"],
  "instructions": ["AGENTS.md"],
  "sharesAgentsMd": "native",
  "skills": "(^|/)\\.(minimax|agents|claude)/skills/[^/]+/SKILL\\.md$",
  "tools": [{"file": "(^|/)\\.mcp\\.json$", "key": "mcpServers"}],
  "ci": "\\bmcode\\s+exec\\b|@minimax-ai/code"
}
```
