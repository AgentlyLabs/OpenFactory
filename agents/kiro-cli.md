# Kiro CLI

How Kiro CLI does what [the standard](../STANDARD.md) asks. Checked against https://kiro.dev/docs/ on 2026-12-31, and tried with version 3.14.0 on Linux.

| The standard asks for | In Kiro CLI |
|---|---|
| Instructions | `AGENTS.md`. It doesn't read `CLAUDE.md`. |
| Rules for one part of the code | `.kiro/steering/<topic>.md` with `inclusion: fileMatch` and a `fileMatchPattern`, or an `AGENTS.md` in that folder |
| Repeatable jobs | `.kiro/skills/<name>/SKILL.md` or `.agents/skills/<name>/SKILL.md`, with `name` and `description` |
| Safe actions run, risky ones stop | A `PreToolUse` hook in `.kiro/hooks/<name>.json`, or `permissions` with `deny` or `ask` in an agent of `.kiro/agents/`. The person's own rules are in `~/.kiro/settings/permissions.yaml`, never in the project. |
| The team's tools | `mcpServers` in `.kiro/settings/mcp.json` |
| Roles kept apart | `.kiro/agents/<role>.md`, with `tools` that leave out `write` and `shell` |
| A second agent reviews | `kiro-cli chat --v3 --no-interactive` in CI on `pull_request`, with the key in `KIRO_API_KEY` |
| Upkeep on a schedule | The same command in CI on `schedule` |
| Work with the laptop closed | `kiro-cli chat --cloud` |

**Two engines.** Without a person Kiro starts its older engine, v2, unless told otherwise, and v2 passes over `.kiro/hooks/`. So everything here starts it with `--v3`.

**Its hook for [the rules of a factory](../docs/factory.md#a-rule-that-holds-by-itself)**
- Read on 2026-12-31, https://kiro.dev/docs/hooks/ and https://kiro.dev/docs/hooks/types/: `PreToolUse` in `.kiro/hooks/*.json` runs before a tool, and code 2 refuses it.
- Tried on 2026-12-31: a refused command, a new file and an edit did not happen, also with `--trust-all-tools`, and what no rule refuses still ran.
- The entry has no `matcher` on purpose. With `shell|write`, and with `run_command` among the names, the command ran all the same: the hook calls the shell `execute_bash`.
- A script that crashes (code 1) or takes longer than its time lets the action go on.

**A chat here**
- Kiro can't ask in it, so it refuses what it would ask about: edits and most commands. What the person allowed in their `permissions.yaml` runs. Only loading a skill is allowed on top (`--trust-tools=disclose_context`), or v3 would refuse that too.
- `--trust-tools=write` is left out: by Kiro's docs it also allows deleting files, and writing outside the project.
- By itself (`shift tab`): `--trust-all-tools`. Nothing checks a step first, so the screen says "approves everything". `deny` rules and hooks still hold.
- One sign-in for each computer: `KIRO_HOME` moves its settings, and the sign-in stays.

## What the audit reads

```json
{
  "id": "kiro-cli",
  "name": "Kiro CLI",
  "command": "kiro-cli",
  "account": { "signIn": ["login"], "signOut": ["logout"], "state": ["whoami"] },
  "chat": { "model": "--model", "models": [], "list": ["chat", "--list-models"],
    "ask": { "first": ["chat", "--v3", "--no-interactive", "--trust-tools=disclose_context"], "next": ["chat", "--v3", "--no-interactive", "--trust-tools=disclose_context", "--resume-id", "{session}"], "last": ["--output-format", "stream-json"],
      "alone": { "says": "approves everything", "first": ["chat", "--v3", "--no-interactive", "--trust-all-tools"], "next": ["chat", "--v3", "--no-interactive", "--trust-all-tools", "--resume-id", "{session}"] } } },
  "install": { "unix": "curl -fsSL https://cli.kiro.dev/install | bash", "windows": "irm 'https://cli.kiro.dev/install.ps1' | iex" },
  "docs": "https://kiro.dev/docs/cli/",
  "uses": ["(^|/)\\.kiro/(steering|skills|agents|hooks|settings|specs)/"],
  "instructions": ["AGENTS.md"],
  "sharesAgentsMd": "native",
  "rules": "(^|/)\\.kiro/steering/.+\\.md$",
  "skills": "(^|/)\\.(kiro|agents)/skills/[^/]+/SKILL\\.md$",
  "subagents": "(^|/)\\.kiro/agents/[^/]+\\.md$",
  "stops": [
    { "file": "(^|/)\\.kiro/hooks/[^/]+\\.json$", "text": "\"PreToolUse\"" },
    { "file": "(^|/)\\.kiro/agents/[^/]+\\.(json|md)$", "text": "\\beffect\"?\\s*:\\s*[\"']?(deny|ask)\\b" }
  ],
  "hooks": "(^|/)\\.kiro/hooks/[^/]+\\.json$",
  "tools": [{ "file": "(^|/)\\.kiro/settings/mcp\\.json$", "key": "mcpServers" }],
  "ci": "\\bkiro-cli\\s+chat\\b|cli\\.kiro\\.dev/install",
  "holds": {"file": ".kiro/hooks/openfactory.json", "at": ["hooks"], "first": {"version": "v1"}, "entry": {"name": "OpenFactory rules", "trigger": "PreToolUse", "action": {"type": "command", "command": "node \"$(git rev-parse --show-toplevel)/{from}{script}\""}, "timeout": 15}, "windows": false, "person": "start Kiro in this project and trust the folder when it asks. Its older engine (--v2) passes the hook over."}
}
```
