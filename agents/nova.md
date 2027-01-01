# Nova

How Nova does what [the standard](../STANDARD.md) asks. Checked against https://www.npmjs.com/package/@compass-ai/nova on 2027-01-01: its maker's README there, version 1.1.72, and https://compass-ai-docs.azurewebsites.net/nova/en/getting-started/overview. We have not run it.

| The standard asks for | In Nova |
|---|---|
| Instructions | `AGENTS.md`. Where there is none it reads `NOVA.md`. With both in one place only `AGENTS.md` is read. It doesn't look in folders below. |
| Repeatable jobs | Commands in `.nova/commands/<name>.md` (`.compass/commands/` in older projects), and skills |
| Safe actions run, risky ones stop | Approval modes and hooks. A chat starts in `SMART`; `/approve` changes it. |
| The team's tools | MCP servers, managed with `nova mcp` |

**Work by itself**
- One task: `nova --print "<task>"`. Only the final answer goes to stdout. A failed run prints no partial answer. (npm page)
- Change files and run commands unasked: the pages name no option for one task. The npm page mentions `--unleash` only in passing and doesn't say what it does. Find out before use.
- Kept from editing: no option found. The docs' examples ask for it in the words of the task, which holds nothing.
- Sign in: `nova setup`, once, before the first task. (npm page)
- Needs Node.js 22.13.0 or newer. It is proprietary software.
- The README of its GitHub repository (Compass-Agentic-Platform/nova) is older than the npm page and names neither `--print` nor `AGENTS.md`.

## What the audit reads

```json
{
  "id": "nova",
  "name": "Nova",
  "command": "nova",
  "install": { "unix": "npm install -g @compass-ai/nova", "windows": "npm install -g @compass-ai/nova" },
  "docs": "https://compass-ai-docs.azurewebsites.net/nova/en/getting-started/overview",
  "uses": ["(^|/)NOVA(\\.local)?\\.md$", "(^|/)\\.(nova|compass)/"],
  "instructions": ["AGENTS.md", "NOVA.md"],
  "sharesAgentsMd": "native",
  "commands": "(^|/)\\.(nova|compass)/commands/.+\\.md$",
  "ci": "@compass-ai/nova|\\bnova\\s+--print\\b"
}
```
