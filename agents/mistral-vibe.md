# Mistral Vibe

How Mistral Vibe does what [the standard](../STANDARD.md) asks. Checked against https://docs.mistral.ai/vibe/code/cli on 2027-01-01. We have not run it.

| The standard asks for | In Mistral Vibe |
|---|---|
| Instructions | `AGENTS.md`, from the folder it runs in up to the top of the trusted folder. Without trust it isn't loaded. |
| Rules for one part of the code | An `AGENTS.md` in that folder, found when it reads files there |
| Repeatable jobs | `.vibe/skills/` or `.agents/skills/`, in a trusted folder |
| Safe actions run, risky ones stop | Approval policies, and a permission for each tool in `.vibe/config.toml`. `pre_tool` hooks in `.vibe/hooks.toml`, in trusted folders only. |
| The team's tools | `[[mcp_servers]]` in `.vibe/config.toml` |
| Roles kept apart | Agents in `.vibe/agents/*.toml`, with their own tools |

**Work by itself**
- One task: `vibe --trust -p "<task>"`. By default it accepts edits, and denies what would ask. `--trust` is needed for the project's files, as it never asks here. Read on https://github.com/mistralai/mistral-vibe/blob/main/docs/programmatic-mode.md and https://docs.mistral.ai/vibe/code/safety-approvals-permissions.
- Changes files and runs commands unasked: `--auto-approve` (or `--yolo`). Read on https://github.com/mistralai/mistral-vibe/blob/main/docs/programmatic-mode.md.
- Kept from editing: `--enabled-tools read_file`, which switches every other tool off. Read on https://github.com/mistralai/mistral-vibe/blob/main/docs/programmatic-mode.md.
- Sign-in: run `vibe` and sign in with a Mistral account or an API key, or set `MISTRAL_API_KEY`. Read on https://docs.mistral.ai/vibe/code/cli.
- Install: on macOS and Linux `curl -LsSf https://mistral.ai/vibe/install.sh | bash`. With uv, on any system: `uv tool install --python 3.14 mistral-vibe`. Read on https://github.com/mistralai/mistral-vibe#readme.

## What the audit reads

```json
{
  "id": "mistral-vibe",
  "name": "Mistral Vibe",
  "command": "vibe",
  "docs": "https://docs.mistral.ai/vibe/code/cli",
  "uses": [
    "(^|/)\\.vibe/"
  ],
  "instructions": [
    "AGENTS.md"
  ],
  "sharesAgentsMd": "native",
  "skills": "(^|/)\\.(vibe|agents)/skills/[^/]+/SKILL\\.md$",
  "subagents": "(^|/)\\.vibe/agents/.+\\.toml$",
  "settings": "(^|/)\\.vibe/config\\.toml$",
  "stops": [
    {
      "file": "(^|/)\\.vibe/hooks\\.toml$",
      "text": "\"pre_tool\""
    },
    {
      "file": "(^|/)\\.vibe/config\\.toml$",
      "text": "permission\\s*=\\s*\"(ask|never)\""
    }
  ],
  "hooks": "(^|/)\\.vibe/hooks\\.toml$",
  "ci": "\\bvibe\\b[^\\n]*\\s(-p|--prompt)\\b|mistral-vibe"
}
```
