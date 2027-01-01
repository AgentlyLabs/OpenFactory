# siGit Code

How siGit Code does what [the standard](../STANDARD.md) asks. Checked against https://github.com/getsigit/sigit on 2027-01-01: its README, `docs/`, `CHANGELOG.md` and `examples/skills/README.md` there. We have not run it.

| The standard asks for | In siGit Code |
|---|---|
| Instructions | `AGENTS.md`, or `CLAUDE.md`. With both in one folder, `AGENTS.md`. (`CHANGELOG.md`; the README and `docs/` don't name them) |
| Repeatable jobs | `.sigit/skills/` or `.claude/skills/`. Commands in `.sigit/commands/` or `.claude/commands/`. |
| Safe actions run, risky ones stop | Without a person, a changing tool that would ask is refused |
| The team's tools | `.sigit/mcp.toml` |
| Roles kept apart | `.sigit/agents/` or `.claude/agents/`. Their `tools:` can only narrow a read-only set. |

**Its hook for [the rules of a factory](../docs/factory.md#a-rule-that-holds-by-itself)**
- `docs/hooks.md`: hooks stand in the person's `~/.config/sigit/settings.toml`, not in the project, and one that fails does not stop the action. So a rule isn't held here.

**Work by itself**
- One task: `sigit run "<task>"`, with `--cwd <path>` for the project. It exits 0 when the turn ended, also when a tool was refused. (`docs/headless.md`)
- Change files and run commands unasked: one `--allow-tool <name>` for each tool, such as `edit_file` or `run_command`. (`docs/headless.md`)
- Kept from editing: leave those out, or name them with `--deny-tool <name>`, which wins over grants and settings. A person's settings may allow more, so deny rather than leave out. (`docs/headless.md`)
- A run makes at most 24 rounds of tool calls; `--max-tool-rounds <n>` changes that.
- Sign in: none for the model on your own computer, which is downloaded at the first start (1 to 2 GB). `sigit login` for its cloud. (`docs/install.md`, `docs/mcp.md`, `docs/headless.md`)

## What the audit reads

```json
{
  "id": "sigit",
  "name": "siGit Code",
  "command": "sigit",
  "install": {
    "unix": "npm install -g @getsigit/sigit",
    "windows": "npm install -g @getsigit/sigit"
  },
  "docs": "https://github.com/getsigit/sigit/blob/main/docs/README.md",
  "uses": [
    "(^|/)\\.sigit/"
  ],
  "instructions": [
    "AGENTS.md",
    "CLAUDE.md"
  ],
  "sharesAgentsMd": "native",
  "skills": "(^|/)\\.(sigit|claude)/skills/[^/]+/SKILL\\.md$",
  "commands": "(^|/)\\.(sigit|claude)/commands/.+\\.md$",
  "subagents": "(^|/)\\.(sigit|claude)/agents/.+\\.md$",
  "ci": "\\bsigit\\s+(run|-p)\\b|@getsigit/sigit"
}
```
