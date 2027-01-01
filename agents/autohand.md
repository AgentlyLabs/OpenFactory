# Autohand Code

How Autohand Code does what [the standard](../STANDARD.md) asks. Checked against https://docs.autohand.ai/working-with-autohand-code/cli on 2027-01-01. We have not run it.

| The standard asks for | In Autohand Code |
|---|---|
| Instructions | `AGENTS.md` at the top, in the parent folder and in folders below, and `~/.autohand/AGENTS.md`. The closer one wins. |
| Rules for one part of the code | An `AGENTS.md` in that folder |
| Repeatable jobs | `.autohand/skills/` |
| Safe actions run, risky ones stop | It asks before dangerous actions by default. A project's shared config can add hooks, not permissions. Hooks count only in a trusted workspace. |
| The team's tools | `mcp` in the project's `.autohand/config.*`, used after the workspace is trusted |

**Work by itself**
- One task: `autohand -p "<task>"`. https://docs.autohand.ai/working-with-autohand-code/headless-mode
- Unasked: `--unrestricted`, or `--yes` to confirm risky actions. https://docs.autohand.ai/working-with-autohand-code/cli-reference
- Kept from editing: `--restricted`, which the docs call read-only: it denies dangerous actions. Same headless page.
- Sign in: `autohand login`. A machine without one waits for a browser; there use `--bare` with `AUTOHAND_PROVIDER=autohandai` and an API key. Same headless page.
- Instructions read at https://docs.autohand.ai/working-with-autohand-code/agents-md; skills and settings at https://github.com/autohandai/code-cli (`README.md`, `docs/config-reference.md`). Needs Node.js 22.

## What the audit reads

```json
{
  "id": "autohand",
  "name": "Autohand Code",
  "command": "autohand",
  "install": {
    "unix": "npm install -g autohand-cli",
    "windows": "npm install -g autohand-cli"
  },
  "docs": "https://docs.autohand.ai/working-with-autohand-code/cli",
  "uses": [
    "(^|/)\\.autohand/"
  ],
  "instructions": [
    "AGENTS.md"
  ],
  "sharesAgentsMd": "native",
  "skills": "(^|/)\\.autohand/skills/[^/]+/SKILL\\.md$",
  "settings": "(^|/)\\.autohand/config\\.(json|toml|ya?ml)$",
  "personalSettings": "(^|/)\\.autohand/settings\\.local\\.json$",
  "ci": "\\bautohand\\s+(-\\S+\\s+)*(-p|--prompt)\\b|autohand-cli"
}
```
