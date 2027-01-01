# Cortex Code

How Cortex Code does what [the standard](../STANDARD.md) asks. Checked against https://docs.snowflake.com/en/user-guide/cortex-code/cortex-code-cli on 2027-01-01. We have not run it.

| The standard asks for | In Cortex Code |
|---|---|
| Instructions | `AGENTS.md`. Read on https://docs.snowflake.com/en/user-guide/cortex-code/cortex-code, which names it and says no more. |
| Repeatable jobs | Skills in `.cortex/skills/` or `.claude/skills/` |
| Safe actions run, risky ones stop | Hooks in `.cortex/settings.json` or `.claude/settings.json`. Batch runs deny what isn't approved beforehand. |
| The team's tools | The person's own `~/.snowflake/cortex/mcp.json` |
| Roles kept apart | Subagents in `.cortex/agents/` or `.claude/agents/` |

Snowflake now calls it CoCo CLI. It needs a Snowflake account with its models.

**Work by itself**
- One task: `cortex -p "<task>"`, or `cortex exec "<task>"`. A call that needs approval is denied. Read on https://docs.snowflake.com/en/user-guide/cortex-code/cli-reference.
- Changes files and runs commands unasked: `--bypass`, or `--allowed-tools` with the tools by name. The docs list `--bypass` among the options and show no run with it beside `-p`. Read on https://docs.snowflake.com/en/user-guide/cortex-code/cli-reference and https://docs.snowflake.com/en/user-guide/cortex-code/tools.
- Kept from editing: `--disallowed-tools "write" "edit" "bash"`. Read on https://docs.snowflake.com/en/user-guide/cortex-code/tools.
- Sign-in: run `cortex` and pick or make a Snowflake connection. It is kept in `~/.snowflake/connections.toml`. Read on https://docs.snowflake.com/en/user-guide/cortex-code/cortex-code-cli.

## What the audit reads

```json
{
  "id": "cortex-code",
  "name": "Cortex Code",
  "command": "cortex",
  "install": {"unix": "curl -LsS https://ai.snowflake.com/static/cc-scripts/install.sh | sh", "windows": "irm https://ai.snowflake.com/static/cc-scripts/install.ps1 | iex"},
  "docs": "https://docs.snowflake.com/en/user-guide/cortex-code/cortex-code-cli",
  "uses": ["(^|/)\\.cortex/"],
  "instructions": ["AGENTS.md"],
  "sharesAgentsMd": "native",
  "skills": "(^|/)\\.(cortex|claude)/skills/[^/]+/SKILL\\.md$",
  "subagents": "(^|/)\\.(cortex|claude)/agents/.+\\.md$",
  "settings": "(^|/)\\.(cortex|claude)/settings\\.json$",
  "stops": [{"file": "(^|/)\\.(cortex|claude)/settings\\.json$", "text": "\"PreToolUse\""}],
  "ci": "\\bcortex\\s+(exec|-p|--print)\\b|ai\\.snowflake\\.com/static/cc-scripts"
}
```
