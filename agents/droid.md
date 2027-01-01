# Factory Droid

How Factory Droid does what [the standard](../STANDARD.md) asks. Checked against https://docs.factory.com/droid-exec/overview on 2027-01-01. We have not run it.

| The standard asks for | In Factory Droid |
|---|---|
| Instructions | `AGENTS.md`, and `CLAUDE.md` as a compatible name |
| Rules for one part of the code | An `AGENTS.md` in that folder, loaded when it reads or edits there |
| Repeatable jobs | Skills in `.factory/skills/` or `.agents/skills/`, commands in `.factory/commands/` |
| Safe actions run, risky ones stop | Autonomy levels (`--auto`), `permissionRules` in the settings, `PreToolUse` hooks in `.factory/hooks.json` |
| The team's tools | `.factory/mcp.json` |
| Roles kept apart | Custom droids in `.factory/droids/`, each with its own tool policy |
| A second agent reviews | The `Factory-AI/droid-action` GitHub action |
| Upkeep on a schedule | `droid exec` in a scheduled CI job, or its Automations |
| Work with the laptop closed | The same command in CI |

**Work by itself**
- One task: `droid exec "<task>"`. https://docs.factory.com/droid-exec/overview
- Lets it change files and run commands: `--auto low` for file edits, `--auto medium` or `--auto high` for more; `--skip-permissions-unsafe` for all. Same page.
- Keeps it from editing: nothing to add. Without `--auto` it is read-only. Same page.
- Sign in: `/login` in the CLI (browser), or `FACTORY_API_KEY` for `droid exec`. Same page and https://docs.factory.com/droid-cli/quickstart

## What the audit reads

```json
{
  "id": "droid",
  "name": "Factory Droid",
  "command": "droid",
  "install": {
    "unix": "curl -fsSL https://app.factory.ai/cli | sh",
    "windows": "irm https://app.factory.ai/cli/windows | iex"
  },
  "docs": "https://docs.factory.com/droid-cli/overview",
  "uses": [
    "(^|/)\\.factory/"
  ],
  "instructions": [
    "AGENTS.md"
  ],
  "alsoReads": [
    "CLAUDE.md"
  ],
  "sharesAgentsMd": "native",
  "skills": "(^|/)\\.(factory|agents?)/skills/.*SKILL\\.md$",
  "commands": "(^|/)\\.factory/commands/",
  "subagents": "(^|/)\\.factory/droids/[^/]+\\.md$",
  "settings": "(^|/)\\.factory/settings\\.json$",
  "personalSettings": "(^|/)\\.factory/settings\\.local\\.json$",
  "stops": [
    {
      "file": "(^|/)\\.factory/(hooks|settings)\\.json$",
      "text": "PreToolUse|permissionRules"
    }
  ],
  "hooks": "(^|/)\\.factory/(hooks|settings)\\.json$",
  "tools": [
    {
      "file": "(^|/)\\.factory/mcp\\.json$",
      "key": "mcpServers"
    }
  ],
  "ci": "\\bdroid\\s+exec\\b|Factory-AI/droid-action"
}
```
