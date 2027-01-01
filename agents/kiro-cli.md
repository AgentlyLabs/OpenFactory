# Kiro CLI

How Kiro CLI does what [the standard](../STANDARD.md) asks. Checked against https://kiro.dev/docs/ on 2026-12-31, and tried with version 3.14.0 on Linux. **Not tried by us** on Windows and Mac.

| The standard asks for | In Kiro CLI |
|---|---|
| Instructions | `AGENTS.md`. It doesn't read `CLAUDE.md`, unless a steering file takes it in with `#[[file:CLAUDE.md]]`, is a link to it or holds the same text, and is there from the start (`inclusion: always`, or none). |
| Rules for one part of the code | `.kiro/steering/<topic>.md` with `inclusion: fileMatch` and a `fileMatchPattern`, or an `AGENTS.md` in that folder. By its docs: ours wasn't there when a chat began at the top. |
| Repeatable jobs | `.kiro/skills/<name>/SKILL.md` or `.agents/skills/<name>/SKILL.md`, with `name` and `description` |
| Safe actions run, risky ones stop | A `PreToolUse` hook in `.kiro/hooks/<name>.json`. `permissions` in an agent of `.kiro/agents/` hold for that agent only. The person's own rules are in `~/.kiro/settings/permissions.yaml`, never in the project. |
| The team's tools | `mcpServers` in `.kiro/settings/mcp.json` |
| Roles kept apart | `.kiro/agents/<role>.md`, with `tools` that leave out `write` and `shell` |
| A second agent reviews | `kiro-cli chat --v3 --no-interactive` in CI on `pull_request`, with the key in `KIRO_API_KEY` |
| Upkeep on a schedule | The same command in CI on `schedule` |
| Work with the laptop closed | `kiro-cli chat --cloud` |

**Two engines.** Only the newer one, v3, runs `.kiro/hooks/`. The older one, v2, passes them over, also with a person at the keyboard: tried on 2026-12-31. By `kiro-cli chat --help`, v2 starts when a person chose it (`--v2`, the setting `chat.agentEngine`, or an answer when Kiro 2 became 3), and without a person unless an option or that setting asks for v3. So everything here starts it with `--v3`, and so should you.

**Its hook for [the rules of a factory](../docs/factory.md#a-rule-that-holds-by-itself)**
- Read on 2026-12-31, https://kiro.dev/docs/hooks/ and https://kiro.dev/docs/hooks/types/: `PreToolUse` in `.kiro/hooks/*.json` runs before a tool, and code 2 refuses it.
- Tried on 2026-12-31: a refused command, a new file and an edit did not happen, also with `--trust-all-tools`, and what no rule refuses still ran.
- The entry has no `matcher` on purpose. With `shell|write`, and with `run_command` among the names, the command ran all the same: the hook calls the shell `execute_bash`.
- It runs a hooks file only when that says `"version": "v1"`: without it, or with another value, the refused command ran.
- One entry that isn't as Kiro wants it, and it passes over the whole file, ours in it too: tried with a wrong one beside a good one. `openfactory rules` doesn't see that.
- Kiro has a tool, `createHook`, that writes `.kiro/hooks/<id>.json`, this file too. Nothing holds that unless a rule does: `Edit: .kiro/**`. An ordinary chat here refuses it, one by itself doesn't.
- Kiro reads `.kiro/hooks/` only in the folder it starts in. Started in a folder below, it holds no rule and doesn't say so.
- Renaming a symbol with its `code` tool names one file, and only that one is looked at. Other files that use the symbol can change too. We did not try it.
- Rewriting a pattern with that tool is held by the file it names. When it names none, nothing tells which files it will change, and no `Edit:` line holds it. We did not try it.
- A script that crashes (code 1), takes longer than its time or can't start, as on a computer without `node`, lets the action go on.

**A chat here**
- Kiro can't ask in it, so it refuses what it would ask about: edits and most commands. What the person allowed in their `permissions.yaml` runs. Only loading a skill is allowed on top (`--trust-tools=disclose_context`), or v3 would refuse that too.
- **Only in a project you trust.** Without a person Kiro trusts the folder unasked: its hooks run and its MCP servers start. An agent of the project can allow commands too, and `.kiro/settings/cli.json` can choose that agent. Tried on 2026-12-31.
- `--trust-tools=write` is left out: by Kiro's docs it also allows deleting files, and writing outside the project.
- By itself (`shift tab`): `--trust-all-tools`. Nothing checks a step first, so the screen says "approves everything". `deny` rules and hooks still hold.
- One sign-in for each computer: with `KIRO_HOME` set to an empty folder it was still signed in, though its docs say the sign-in moves too.

## What the audit reads

```json
{
  "id": "kiro-cli",
  "name": "Kiro CLI",
  "command": "kiro-cli",
  "account": { "signIn": ["login"], "signOut": ["logout"], "state": ["whoami"] },
  "chat": { "open": ["chat", "--v3"], "model": "--model", "models": ["auto"], "list": ["chat", "--list-models"],
    "ask": { "first": ["chat", "--v3", "--no-interactive", "--trust-tools=disclose_context"], "next": ["chat", "--v3", "--no-interactive", "--trust-tools=disclose_context", "--resume-id", "{session}"], "last": ["--output-format", "stream-json"],
      "alone": { "says": "approves everything", "first": ["chat", "--v3", "--no-interactive", "--trust-all-tools"], "next": ["chat", "--v3", "--no-interactive", "--trust-all-tools", "--resume-id", "{session}"] } } },
  "install": { "unix": "curl -fsSL https://cli.kiro.dev/install | bash", "windows": "irm 'https://cli.kiro.dev/install.ps1' | iex" },
  "docs": "https://kiro.dev/docs/cli/",
  "uses": ["(^|/)\\.kiro/(steering|skills|agents|hooks|settings)/"],
  "instructions": ["AGENTS.md"],
  "sharesAgentsMd": "native",
  "includes": "^(?!---((?!\\n---)[^])*\\ninclusion:\\s*[\"']?(manual|fileMatch|auto)\\b)[^]*({text}|#\\[\\[[Ff][Ii][Ll][Ee]:\\s*(\\./)?{file}(:[\\d-]+)?\\s*\\]\\])",
  "rules": "(^|/)\\.kiro/steering/.+\\.md$",
  "skills": "(^|/)\\.(kiro|agents)/skills/[^/]+/SKILL\\.md$",
  "subagents": "(^|/)\\.kiro/agents/.+\\.(md|json)$",
  "stops": [{ "file": "(^|/)\\.kiro/hooks/[^/]+\\.json$", "text": "(\\[|\"trigger\"\\s*:\\s*)\"[Pp]reToolUse\"" }],
  "hooks": "(^|/)\\.kiro/hooks/[^/]+\\.json$",
  "tools": [{ "file": "(^|/)\\.kiro/settings/mcp\\.json$", "key": "mcpServers", "comments": true }],
  "ci": "\\bkiro-cli\\s+chat\\b|cli\\.kiro\\.dev/install",
  "holds": {"file": ".kiro/hooks/openfactory.json", "at": ["hooks"], "trigger": "^[Pp]reToolUse$", "needs": {"version": "v1"}, "first": {"version": "v1"}, "entry": {"name": "OpenFactory rules", "trigger": "PreToolUse", "action": {"type": "command", "command": "node {script}"}, "timeout": 15}, "steps": false, "windows": false, "person": "start it with kiro-cli --v3 in this folder, and trust the folder when it asks. Its older engine, v2, passes the hook over. A chat here starts with --v3 and doesn't ask."}
}
```
