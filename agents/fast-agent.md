# fast-agent

How fast-agent does what [the standard](../STANDARD.md) asks. Checked against https://fast-agent.ai on 2027-01-01. We have not run it.

| The standard asks for | In fast-agent |
|---|---|
| Instructions | `AGENTS.md` in the workspace, through the default system prompt. An agent with its own prompt needs `{{file_silent:AGENTS.md}}` in it. |
| Repeatable jobs | `.fast-agent/skills`, `.agents/skills` or `.claude/skills` |
| The team's tools | `mcp.servers` in `fast-agent.yaml` |

Needs Python 3.12 and `uv`. https://github.com/evalstate/fast-agent

**Work by itself**
- One task: `fast-agent go --message "<task>"`; `--prompt-file` takes it from a file. The docs call this one-shot. https://fast-agent.ai/ref/go_command/
- Unasked: add `-x` for the shell and files on this computer. We found no approval step described. Same page.
- Kept from editing: `--no-shell` takes away the shell and the file tools, reading too. MCP tools stay as set. Same page.
- Sign in: an API key in a variable such as `ANTHROPIC_API_KEY` or in `fast-agent.secrets.yaml`. https://fast-agent.ai/ref/config_file/
- Instructions read at https://fast-agent.ai/agents/instructions/, skills at https://fast-agent.ai/guides/skills/

## What the audit reads

```json
{
  "id": "fast-agent",
  "name": "fast-agent",
  "command": "fast-agent",
  "install": {
    "unix": "uv tool install -U fast-agent-mcp",
    "windows": "uv tool install -U fast-agent-mcp"
  },
  "docs": "https://fast-agent.ai",
  "uses": [
    "(^|/)fast-agent(\\.secrets)?\\.yaml$",
    "(^|/)\\.fast-agent/"
  ],
  "instructions": [
    "AGENTS.md"
  ],
  "sharesAgentsMd": "native",
  "skills": "(^|/)\\.(fast-agent|agents|claude)/skills/[^/]+/SKILL\\.md$",
  "settings": "(^|/)fast-agent\\.yaml$",
  "ci": "\\bfast-agent\\s+go\\b|fast-agent-mcp"
}
```
