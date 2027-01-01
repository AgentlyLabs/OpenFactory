# VT Code

How VT Code does what [the standard](../STANDARD.md) asks. Checked against https://github.com/vinhnx/VTCode on 2027-01-01. We have not run it.

| The standard asks for | In VT Code |
|---|---|
| Instructions | `AGENTS.md` from the top down to where it works, and a personal one. The config reference also names `CLAUDE.md`. It stops at 16384 bytes unless `agent.instruction_max_bytes` says otherwise. |
| Rules for one part of the code | An `AGENTS.md` in that folder, or `.vtcode/rules/**/*.md` with `paths` at the head |
| Safe actions run, risky ones stop | Policies for tools, and `pre_tool_use` hooks under `hooks.lifecycle` in `vtcode.toml` |
| The team's tools | `mcp.providers` in `vtcode.toml`, with `mcp.enabled` |

**Work by itself**
- One task: `vtcode exec "<task>"`. The workspace must be trusted as `full_auto` and `automation.full_auto` be on; without a terminal, `VTCODE_TRUST_WORKSPACE=full-auto` grants the trust. https://github.com/vinhnx/vtcode/blob/main/docs/user-guide/exec-mode.md
- Unasked: `--dangerously-skip-permissions`; explicit denies still hold. https://github.com/vinhnx/vtcode/blob/main/docs/user-guide/exec-mode.md
- Kept from editing: `--dry-run` forces read-only. Same exec page.
- Sign in: `vtcode login <provider>`, or `vtcode secret add <provider>` for a key. https://github.com/vinhnx/vtcode/blob/main/docs/user-guide/commands.md
- Instructions read at `docs/guides/memory-management.md` and `docs/config/config_field_reference.md` in that repository.

## What the audit reads

```json
{
  "id": "vtcode",
  "name": "VT Code",
  "command": "vtcode",
  "install": {
    "unix": "curl -fsSL https://raw.githubusercontent.com/vinhnx/vtcode/main/scripts/install.sh | bash",
    "windows": "irm https://raw.githubusercontent.com/vinhnx/vtcode/main/scripts/install.ps1 | iex"
  },
  "docs": "https://github.com/vinhnx/VTCode",
  "uses": [
    "(^|/)vtcode\\.toml$",
    "(^|/)\\.vtcode/"
  ],
  "instructions": [
    "AGENTS.md"
  ],
  "sharesAgentsMd": "native",
  "maxInstructionBytes": 16384,
  "rules": "(^|/)\\.vtcode/rules/.+\\.md$",
  "settings": "(^|/)vtcode\\.toml$",
  "stops": [
    {
      "file": "(^|/)vtcode\\.toml$",
      "text": "pre_tool_use"
    }
  ],
  "hooks": "(^|/)vtcode\\.toml$",
  "ci": "\\bvtcode\\s+(exec|review)\\b|vinhnx/vtcode"
}
```
