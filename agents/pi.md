# Pi

How Pi does what [the standard](../STANDARD.md) asks. Checked against https://pi.dev/docs/latest on 2027-01-01. We have not run it.

| The standard asks for | In Pi |
|---|---|
| Instructions | `AGENTS.md` or `CLAUDE.md`, from this folder and the ones above |
| Repeatable jobs | Skills in `.pi/skills/` or `.agents/skills/`; prompts in `.pi/prompts/` |
| Safe actions run, risky ones stop | It does not ask before tools and has no sandbox of its own. An extension in `.pi/extensions/` can block a call. |
| The team's tools | `.pi/mcp.json`, in a trusted project |
| Upkeep on a schedule | `pi -p` in a scheduled CI job |

**Worth knowing**
- A run without a person skips the project's `.pi/` settings, MCP servers and extensions unless `--approve` is given or the folder was trusted before. A hook kept there then does not hold.
- `AGENTS.md` and `CLAUDE.md` load even in a folder that is not trusted.

**Work by itself**
- One task: `pi -p "<task>"`. https://pi.dev/docs/latest/cli
- Lets it change files and run commands: nothing to add. `read`, `bash`, `edit` and `write` are on and it does not ask. https://pi.dev/docs/latest/security
- Keeps it from editing: `--tools read,grep,find,ls`. MCP tools stay unless `--no-mcp` is added. https://pi.dev/docs/latest/cli. Not tried.
- Sign in: `pi auth login <provider>` or `/login`. https://pi.dev/docs/latest/cli

## What the audit reads

```json
{
  "id": "pi",
  "name": "Pi",
  "command": "pi",
  "install": {
    "unix": "curl -fsSL https://pi.dev/install.sh | sh",
    "windows": "powershell -c \"irm https://pi.dev/install.ps1 | iex\""
  },
  "docs": "https://pi.dev/docs/latest",
  "uses": [
    "(^|/)\\.pi/(settings\\.json$|mcp\\.json$|SYSTEM\\.md$|APPEND_SYSTEM\\.md$|extensions/|skills/|prompts/|themes/)"
  ],
  "instructions": [
    "AGENTS.md"
  ],
  "alsoReads": [
    "CLAUDE.md",
    "AGENTS.override.md"
  ],
  "sharesAgentsMd": "native",
  "skills": "(^|/)\\.(pi|agents)/skills/[^/]+/SKILL\\.md$",
  "commands": "(^|/)\\.pi/prompts/.+\\.md$",
  "settings": "(^|/)\\.pi/settings\\.json$",
  "stops": [
    {
      "file": "(^|/)\\.pi/extensions/.+\\.[jt]s$",
      "text": "tool_call"
    }
  ],
  "hooks": "(^|/)\\.pi/extensions/",
  "tools": [
    {
      "file": "(^|/)\\.pi/mcp\\.json$",
      "key": "mcpServers"
    }
  ],
  "ci": "(^|[\\s;&|])pi\\s+(-p|--print)\\b|pi\\.dev/install|@earendil-works/pi-coding-agent"
}
```
