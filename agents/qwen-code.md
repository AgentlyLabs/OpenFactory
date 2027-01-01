# Qwen Code

How Qwen Code does what [the standard](../STANDARD.md) asks. Checked against https://qwenlm.github.io/qwen-code-docs/en/users/ on 2027-01-01. We have not run it.

| The standard asks for | In Qwen Code |
|---|---|
| Instructions | `QWEN.md`, and `AGENTS.md` too when the project has one. |
| Repeatable jobs | `.qwen/skills/<name>/SKILL.md` or `.agents/skills/<name>/SKILL.md`. Commands in `.qwen/commands/`. |
| Safe actions run, risky ones stop | `permissions.allow`, `ask` and `deny` in `.qwen/settings.json`. A `PreToolUse` hook there can refuse too, but by default a hook that fails or times out lets the call through. |
| The team's tools | `mcpServers` in `.qwen/settings.json`, or `.mcp.json` |
| Roles kept apart | Subagents in `.qwen/agents/` |
| A second agent reviews | Its GitHub action, `QwenLM/qwen-code-action` |

**Work by itself**
- One task: `qwen -p "<task>"`. A call that would need approval is declined and the run goes on. Read on https://qwenlm.github.io/qwen-code-docs/en/users/features/headless.
- Changes files and runs commands unasked: `--approval-mode yolo` (or `--yolo`). It is not a sandbox. Read on https://qwenlm.github.io/qwen-code-docs/en/users/features/headless.
- Kept from editing: `--approval-mode plan`. Read on https://qwenlm.github.io/qwen-code-docs/en/users/features/approval-mode.
- Sign-in: run `qwen`, then `/auth`. In CI, keys go in environment variables. Read on https://qwenlm.github.io/qwen-code-docs/en/users/configuration/auth.

## What the audit reads

```json
{
  "id": "qwen-code",
  "name": "Qwen Code",
  "command": "qwen",
  "install": {"unix": "curl -fsSL https://qwen-code-assets.oss-cn-hangzhou.aliyuncs.com/installation/install-qwen-standalone.sh | bash", "windows": "irm https://qwen-code-assets.oss-cn-hangzhou.aliyuncs.com/installation/install-qwen-standalone.ps1 | iex"},
  "docs": "https://qwenlm.github.io/qwen-code-docs/en/users/overview",
  "uses": ["(^|/)QWEN\\.md$", "(^|/)\\.qwen/"],
  "instructions": ["AGENTS.md", "QWEN.md"],
  "sharesAgentsMd": "native",
  "skills": "(^|/)\\.(qwen|agents)/skills/[^/]+/SKILL\\.md$",
  "commands": "(^|/)\\.qwen/commands/.+\\.md$",
  "subagents": "(^|/)\\.qwen/agents/.+\\.md$",
  "settings": "(^|/)\\.qwen/settings\\.json$",
  "stops": [{"file": "(^|/)\\.qwen/settings\\.json$", "text": "\"(PreToolUse|deny|ask)\""}],
  "tools": [{"file": "(^|/)\\.qwen/settings\\.json$", "key": "mcpServers"}, {"file": "(^|/)\\.mcp\\.json$", "key": "mcpServers"}],
  "ci": "qwen-code-action|\\bqwen\\s+(-p|--prompt)\\b|@qwen-code/qwen-code"
}
```
