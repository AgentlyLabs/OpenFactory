# Gemini CLI

How Gemini CLI does what [the standard](../STANDARD.md) asks. Checked against
https://github.com/google-gemini/gemini-cli/tree/main/docs on 2026-12-24.

| The standard asks for | In Gemini CLI |
|---|---|
| Instructions | `GEMINI.md`. It does not read `AGENTS.md` until you say so: `{ "context": { "fileName": ["AGENTS.md", "GEMINI.md"] } }` in `.gemini/settings.json`, or a line with `@AGENTS.md` in `GEMINI.md`. |
| Rules for one part of the code | A `GEMINI.md` in that folder |
| Repeatable jobs | `.agents/skills/<name>/SKILL.md` or `.gemini/skills/` |
| Safe actions run, risky ones stop | Policies, but only from the person's own `~/.gemini/policies/`: a project's `.gemini/policies/` is switched off. Hooks in `.gemini/settings.json` can refuse. |
| The team's tools | `mcpServers` in `.gemini/settings.json` |
| Roles kept apart | `.gemini/agents/<role>.md`. `tools` lists all it may use. |
| A second agent reviews | Not built in. Run it in CI. |
| Upkeep on a schedule | Not built in. Run it from a scheduled CI job. |
| Work with the laptop closed | Not built in. Run it in CI. |

## What the audit reads

```json
{
  "id": "gemini-cli",
  "name": "Gemini CLI",
  "command": "gemini",
  "account": { "home": "GEMINI_CLI_HOME", "signIn": [], "keys": ["GEMINI_API_KEY", "GOOGLE_API_KEY"] },
  "chat": { "model": "--model", "models": ["auto", "gemini-3.1-pro-preview", "gemini-3-pro-preview", "gemini-3.8-flash", "gemini-3.5-flash", "gemini-3-flash-preview", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-2.5-pro", "gemini-2.5-flash", "gemini-2.5-flash-lite"], "words": true },
  "install": { "unix": "npm install -g @google/gemini-cli", "windows": "npm install -g @google/gemini-cli" },
  "docs": "https://github.com/google-gemini/gemini-cli/blob/main/docs/",
  "uses": ["(^|/)GEMINI\\.md$", "(^|/)\\.gemini/(settings\\.json|commands/|skills/|agents/|hooks/)"],
  "instructions": ["GEMINI.md"],
  "sharesAgentsMd": "import",
  "sharesAgentsMdSetting": { "file": ".gemini/settings.json", "text": "\"fileName\"[^\\]}]*AGENTS\\.md" },
  "skills": "(^|/)\\.(agents|gemini)/skills/[^/]+/SKILL\\.md$",
  "settings": "(^|/)\\.gemini/settings\\.json$",
  "stops": [{ "file": "(^|/)\\.gemini/settings\\.json$", "text": "\"BeforeTool\"" }],
  "tools": [{ "file": "(^|/)\\.gemini/settings\\.json$", "key": "mcpServers" }],
  "ci": "run-gemini-cli|\\bgemini\\s+(-p|--prompt)\\b|@google/gemini-cli"
}
```
