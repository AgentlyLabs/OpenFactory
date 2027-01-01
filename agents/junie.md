# Junie CLI

How Junie CLI does what [the standard](../STANDARD.md) asks. Checked against https://junie.jetbrains.com/docs/junie-cli.html on 2027-01-01. We have not run it.

| The standard asks for | In Junie CLI |
|---|---|
| Instructions | `AGENTS.md`. A `.junie/AGENTS.md` is another place for it. |
| Repeatable jobs | Skills in `.junie/skills/` or `.agents/skills/`. Commands in `.junie/commands/`. |
| The team's tools | `mcpServers` in `.junie/mcp/mcp.json` |
| Roles kept apart | Subagents in `.junie/agents/` |
| A second agent reviews | Its GitHub action, `JetBrains/junie-github-action` |

The list of commands it may run without asking is the person's own, `~/.junie/allowlist.json`, not the project's.

**Work by itself**
- One task: `junie --trust-project "<task>"`, with `--auth="$JUNIE_API_KEY"` in CI. Without `--trust-project`, an untrusted project's `.junie/` is left out. Read on https://junie.jetbrains.com/docs/junie-headless.html.
- Changes files and runs commands unasked: the docs name no option for it without a person. `--brave` is for the interactive screen only. Read on https://junie.jetbrains.com/docs/parameters.html.
- Kept from editing: not fully. `--allowed-tools Read,Grep` limits its tools, but terminal tools stay on. Read on https://junie.jetbrains.com/docs/parameters.html.
- Sign-in: a token from https://junie.jetbrains.com/cli, or a JetBrains service account. Read on https://junie.jetbrains.com/docs/junie-headless.html.

## What the audit reads

```json
{
  "id": "junie",
  "name": "Junie CLI",
  "command": "junie",
  "install": {"unix": "curl -fsSL https://junie.jetbrains.com/install.sh | bash", "windows": "powershell -NoProfile -Command \"iex (irm 'https://junie.jetbrains.com/install.ps1')\""},
  "docs": "https://junie.jetbrains.com/docs/junie-cli.html",
  "uses": ["(^|/)\\.junie/"],
  "instructions": ["AGENTS.md", ".junie/AGENTS.md"],
  "sharesAgentsMd": "native",
  "skills": "(^|/)\\.(junie|agents)/skills/[^/]+/SKILL\\.md$",
  "commands": "(^|/)\\.junie/commands/.+\\.md$",
  "subagents": "(^|/)\\.junie/agents/.+\\.md$",
  "settings": "(^|/)\\.junie/config\\.json$",
  "tools": [{"file": "(^|/)\\.junie/mcp/mcp\\.json$", "key": "mcpServers"}],
  "ci": "junie-github-action|junie\\.jetbrains\\.com/install|@jetbrains/junie"
}
```
