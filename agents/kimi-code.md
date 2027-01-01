# Kimi Code

How Kimi Code does what [the standard](../STANDARD.md) asks. Checked against https://moonshotai.github.io/kimi-code/en/ on 2027-01-01. We have not run it.

| The standard asks for | In Kimi Code |
|---|---|
| Instructions | `AGENTS.md`, or `.kimi-code/AGENTS.md` |
| Repeatable jobs | Skills in `.kimi-code/skills/` or `.agents/skills/` |
| Safe actions run, risky ones stop | `[[permission.rules]]` with `allow`, `ask` or `deny`. A project's own are in `.kimi-code/local.toml`, read only in a trusted workspace. Hooks are set only in the person's `~/.kimi-code/config.toml`, and a failed one lets the action go on. |
| The team's tools | `mcpServers` in `.kimi-code/mcp.json` |
| Roles kept apart | Agent files in `.kimi-code/agents/` or `.agents/agents/`, with `tools` and `disallowedTools` |

**Work by itself**
- One task: `kimi -p "<task>"`. Read on https://moonshotai.github.io/kimi-code/en/reference/kimi-command.
- Changes files and runs commands unasked: `-p` does so already. `deny` rules still hold. `--yolo`, `--auto` and `--plan` are refused beside `-p`. Read on https://moonshotai.github.io/kimi-code/en/reference/kimi-command.
- Kept from editing: no switch for it. `--agent-file <file>` with an agent whose `tools` are only `Read`, `Grep` and `Glob`. Read on https://moonshotai.github.io/kimi-code/en/customization/agents.
- Sign-in: run `kimi`, then `/login`, with a Kimi account or an API key. Read on https://moonshotai.github.io/kimi-code/en/guides/getting-started.

## What the audit reads

```json
{
  "id": "kimi-code",
  "name": "Kimi Code",
  "command": "kimi",
  "install": {"unix": "npm install -g @moonshot-ai/kimi-code", "windows": "npm install -g @moonshot-ai/kimi-code"},
  "docs": "https://moonshotai.github.io/kimi-code/en/guides/getting-started",
  "uses": ["(^|/)\\.kimi-code/"],
  "instructions": ["AGENTS.md", ".kimi-code/AGENTS.md"],
  "sharesAgentsMd": "native",
  "skills": "(^|/)\\.(kimi-code|agents)/skills/[^/]+/SKILL\\.md$",
  "subagents": "(^|/)\\.(kimi-code|agents)/agents/.+\\.md$",
  "settings": "(^|/)\\.kimi-code/local\\.toml$",
  "stops": [{"file": "(^|/)\\.kimi-code/local\\.toml$", "text": "decision\\s*=\\s*\"(deny|ask)\""}],
  "tools": [{"file": "(^|/)\\.kimi-code/mcp\\.json$", "key": "mcpServers"}],
  "ci": "\\bkimi\\b[^\\n]*\\s(-p|--prompt)\\b|@moonshot-ai/kimi-code"
}
```
