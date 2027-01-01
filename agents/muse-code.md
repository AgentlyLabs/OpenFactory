# Muse Code

How Muse Code does what [the standard](../STANDARD.md) asks. Checked against https://dev.meta.ai/docs/muse-code on 2027-01-01. We have not run it.

| The standard asks for | In Muse Code |
|---|---|
| Instructions | `AGENTS.md`, then `CLAUDE.md`, `.agents/AGENTS.md`, `.claude/CLAUDE.md`: the first one in each folder. Only once the project is trusted. |
| Rules for one part of the code | A deeper instructions file wins over a higher one |
| Repeatable jobs | Skills in `.agents/skills/` (also `.claude/skills/` and `.codex/skills/`) |
| Safe actions run, risky ones stop | Approvals and a sandbox are on from the start. Project hooks in `.muse/hooks.json`, once trusted. |
| Roles kept apart | Agents in `.agents/agents/` |
| Upkeep on a schedule | `muse exec` in a scheduled CI job with `META_API_KEY` |
| Work with the laptop closed | The same command in CI |

**Worth knowing**
- MCP servers are in the person's own settings, not in the project.
- Without trust, project instructions are ignored. A run without a person may need `--trust-workspace`.

**Work by itself**
- One task: `muse exec "<task>"`. https://dev.meta.ai/docs/muse-code/extending
- Lets it change files and run commands: `--disable-approval` skips the questions and keeps the sandbox; `--yolo` drops both and trusts the folder. https://dev.meta.ai/docs/muse-code/extending and https://dev.meta.ai/docs/muse-code/permissions
- Keeps it from editing: a Read-only profile, set as `permissions.default_profile` in the person's `~/.config/muse/settings.json`. No command option for it was found. https://dev.meta.ai/docs/muse-code/permissions
- Sign in: `/login` in `muse` (browser or key), or `META_API_KEY`. https://dev.meta.ai/docs/muse-code/auth

## What the audit reads

```json
{
  "id": "muse-code",
  "name": "Muse Code",
  "command": "muse",
  "install": {
    "unix": "curl -fsSL https://dev.meta.ai/install.sh | bash",
    "windows": "irm https://dev.meta.ai/install.ps1 | iex"
  },
  "docs": "https://dev.meta.ai/docs/muse-code",
  "uses": [
    "(^|/)\\.muse/"
  ],
  "instructions": [
    "AGENTS.md"
  ],
  "alsoReads": [
    "CLAUDE.md",
    ".agents/AGENTS.md",
    ".claude/CLAUDE.md"
  ],
  "sharesAgentsMd": "native",
  "skills": "(^|/)\\.(agents|codex|claude)/skills/[^/]+/SKILL\\.md$",
  "subagents": "(^|/)\\.agents/agents/.+\\.md$",
  "stops": [
    {
      "file": "(^|/)\\.muse/hooks\\.json$",
      "text": "PreToolUse"
    }
  ],
  "hooks": "(^|/)\\.muse/hooks\\.json$",
  "ci": "\\bmuse\\s+exec\\b|dev\\.meta\\.ai/install"
}
```
