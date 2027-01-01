# Poolside

How Poolside does what [the standard](../STANDARD.md) asks. Checked against https://docs.poolside.ai/cli/pool on 2027-01-01. We have not run it.

| The standard asks for | In Poolside |
|---|---|
| Instructions | `AGENTS.md` at the top and in folders below, and `~/.config/poolside/AGENTS.md`. |
| Rules for one part of the code | An `AGENTS.md` in that folder |
| Repeatable jobs | `.poolside/skills/` or `.agents/skills/` |
| Safe actions run, risky ones stop | `allow`, `deny` and `disabled` for tools and paths in `.poolside/settings.yaml`. `deny` wins. A `PreToolUse` hook there can block with exit code 2, but a failed hook lets the action go on. |
| The team's tools | `mcp_servers` in the settings |
| Roles kept apart | `subagents` in the settings |

The program is `pool`. https://github.com/poolsideai/pool

**Work by itself**
- One task: `pool exec -p "<task>"`; `-o json` prints events. https://docs.poolside.ai/cli/cli-reference
- Unasked: `--unsafe-auto-allow`. Deny rules still hold. https://docs.poolside.ai/permissions
- Kept from editing: no option. Settings can switch tools off (`tools.<name>.disabled: true`); `paths` rules don't bind what the shell runs. Same page.
- Sign in: `pool login`. Without it, `POOLSIDE_API_KEY` and `POOLSIDE_STANDALONE_BASE_URL`. https://github.com/poolsideai/pool
- Windows is a preview (beta). https://docs.poolside.ai/cli/install

## What the audit reads

```json
{
  "id": "poolside",
  "name": "Poolside",
  "command": "pool",
  "install": {
    "unix": "curl -fsSL https://downloads.poolside.ai/pool/install.sh | sh",
    "windows": "irm https://downloads.poolside.ai/pool/install.ps1 | iex"
  },
  "docs": "https://docs.poolside.ai/cli/pool",
  "uses": [
    "(^|/)\\.poolside/"
  ],
  "instructions": [
    "AGENTS.md"
  ],
  "sharesAgentsMd": "native",
  "skills": "(^|/)\\.(poolside|agents)/skills/[^/]+/SKILL\\.md$",
  "settings": "(^|/)\\.poolside/settings\\.yaml$",
  "personalSettings": "(^|/)\\.poolside/settings\\.local\\.yaml$",
  "stops": [
    {
      "file": "(^|/)\\.poolside/settings(\\.local)?\\.yaml$",
      "text": "PreToolUse"
    }
  ],
  "hooks": "(^|/)\\.poolside/settings(\\.local)?\\.yaml$",
  "tools": [
    {
      "file": "(^|/)\\.poolside/settings(\\.local)?\\.yaml$",
      "key": "mcp_servers"
    }
  ],
  "ci": "\\bpool\\s+exec\\b|downloads\\.poolside\\.ai/pool"
}
```
