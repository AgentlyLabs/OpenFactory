# Antigravity CLI

How Antigravity CLI does what [the standard](../STANDARD.md) asks. Checked against https://antigravity.google/docs on 2026-12-26.

| The standard asks for | In Antigravity CLI |
|---|---|
| Instructions | `AGENTS.md` or `GEMINI.md`, from the folder it starts in up to the top of the repo |
| Rules for one part of the code | `.agents/rules/<name>.md`. Without the facts at its top, or with a `trigger` it does not know, a rule is dropped without a word. |
| Repeatable jobs | `.agents/skills/<name>/SKILL.md` |
| Safe actions run, risky ones stop | Permission rules (deny wins over ask, ask over allow) and its modes, set by each person. A `PreToolUse` hook in `.agents/hooks.json` can refuse, but one that crashes lets the action through. |
| The team's tools | `mcpServers` in `.agents/mcp_config.json` |
| Roles kept apart | `factory/roles/` through `AGENTS.md`, or `.agents/agents/<role>.md` |
| A second agent reviews | A second run with only the change to read. Or run it in CI. |
| Upkeep on a schedule | A scheduled CI job |
| Work with the laptop closed | Its remote agents, or CI |

**Good to know**
- Google's own plans moved here from Gemini CLI. Gemini CLI still works with a key.
- It keeps its sign-in in the computer's keychain, so OpenFactory knows one Antigravity account for each computer so far.

## What the audit reads

```json
{
  "id": "antigravity",
  "name": "Antigravity CLI",
  "command": "agy",
  "account": { "signIn": ["login"], "signOut": ["logout"], "state": ["login", "--status"], "usage": ["usage", "--json"] },
  "chat": { "model": "--model", "models": [], "list": ["models"],
    "ask": { "as": "event", "first": ["--mode", "accept-edits", "--disable-slash-commands"], "next": ["--mode", "accept-edits", "--disable-slash-commands", "--conversation", "{session}"], "last": ["--input-format", "stream-json", "--output-format", "stream-json"] } },
  "docs": "https://antigravity.google/docs/",
  "uses": ["(^|/)\\.agents/(rules/|hooks\\.json$|mcp_config\\.json$)"],
  "instructions": ["AGENTS.md", "GEMINI.md"],
  "sharesAgentsMd": "native",
  "rules": "(^|/)\\.agents/rules/[^/]+\\.md$",
  "skills": "(^|/)\\.agents/skills/[^/]+/SKILL\\.md$",
  "stops": [{ "file": "(^|/)\\.agents/hooks\\.json$", "text": "\"PreToolUse\"" }],
  "hooks": "(^|/)\\.agents/hooks\\.json$",
  "tools": [{ "file": "(^|/)\\.agents/mcp_config\\.json$", "key": "mcpServers" }],
  "ci": "\\bagy\\s+(-p|--print|--prompt)\\b|antigravity\\.google/cli"
}
```
