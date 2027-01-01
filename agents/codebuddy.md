# CodeBuddy Code

How CodeBuddy Code does what [the standard](../STANDARD.md) asks. Checked against https://www.codebuddy.ai/docs/cli/overview on 2027-01-01. We have not run it.

| The standard asks for | In CodeBuddy Code |
|---|---|
| Instructions | `CODEBUDDY.md` or `.codebuddy/CODEBUDDY.md`. `AGENTS.md` only when the project has no `CODEBUDDY.md`. |
| Rules for one part of the code | A `CODEBUDDY.md` in that folder, or files in `.codebuddy/rules/` |
| Repeatable jobs | `.codebuddy/skills/` or `.agents/skills/`. Commands in `.codebuddy/commands/`. |
| Safe actions run, risky ones stop | Permission rules and `PreToolUse` hooks in `.codebuddy/settings.json` |
| The team's tools | `.mcp.json` |
| Roles kept apart | Subagents in `.codebuddy/agents/`, with `disallowedTools` |

**With both files, `AGENTS.md` is not read.** A team that shares `AGENTS.md` keeps no `CODEBUDDY.md`, or takes it in with an `@AGENTS.md` line there (its import syntax).

**Work by itself**
- One task: `codebuddy -p "<task>"`. Without a permission option, what needs one is blocked. Read on https://www.codebuddy.ai/docs/cli/headless.
- Changes files and runs commands unasked: `-y` (`--dangerously-skip-permissions`). Very risky commands may still want a yes. Read on https://www.codebuddy.ai/docs/cli/headless and https://www.codebuddy.ai/docs/cli/cli-reference.
- Kept from editing: `--tools "Read,Glob,Grep"`, which limits its built-in tools. Read on https://www.codebuddy.ai/docs/cli/cli-reference.
- Sign-in: in the chat, or `CODEBUDDY_API_KEY`. Read on https://www.codebuddy.ai/docs/cli/iam.

## What the audit reads

```json
{
  "id": "codebuddy",
  "name": "CodeBuddy Code",
  "command": "codebuddy",
  "install": {"unix": "npm install -g @tencent-ai/codebuddy-code", "windows": "npm install -g @tencent-ai/codebuddy-code"},
  "docs": "https://www.codebuddy.ai/docs/cli/overview",
  "uses": ["(^|/)CODEBUDDY(\\.local)?\\.md$", "(^|/)\\.codebuddy/"],
  "instructions": ["AGENTS.md", "CODEBUDDY.md"],
  "sharesAgentsMd": "native",
  "skills": "(^|/)\\.(codebuddy|agents)/skills/[^/]+/SKILL\\.md$",
  "commands": "(^|/)\\.codebuddy/commands/.+\\.md$",
  "subagents": "(^|/)\\.codebuddy/agents/.+\\.md$",
  "settings": "(^|/)\\.codebuddy/settings\\.json$",
  "stops": [{"file": "(^|/)\\.codebuddy/settings\\.json$", "text": "\"(PreToolUse|deny|ask)\""}],
  "tools": [{"file": "(^|/)\\.mcp\\.json$", "key": "mcpServers"}],
  "ci": "\\b(codebuddy|cbc)\\s+(-p|--print)\\b|@tencent-ai/codebuddy-code"
}
```
