# fx

How fx does what [the standard](../STANDARD.md) asks. Checked against https://fx.sh/docs on 2027-01-01. We have not run it.

| The standard asks for | In fx |
|---|---|
| Instructions | `AGENTS.md` where it starts, in parent folders below the home folder, in folders below, and `~/.fx/AGENTS.md`. Not `CLAUDE.md`, unless `AGENTS.md` links to one beside it. |
| Rules for one part of the code | An `AGENTS.md` in that folder, loaded when a tool first works there |
| Repeatable jobs | `.fx/skills` or `.agents/skills`. Not `.claude/skills`. |
| Safe actions run, risky ones stop | The default mode, `auto`, runs routine work and has a model check the rest. Rules (`allow`, `ask`, `deny`) live in the person's `~/.fx/settings.json`; a project's `.fx.json` can't set them. |
| The team's tools | `.mcp.json`; the person's `~/.fx/mcp.json` wins |

Experimental, by its README. macOS and Linux only; the install line is `curl -fsSL https://fx.sh/setup.sh | bash`. https://github.com/vercel-labs/fx

**Work by itself**
- One task: `fx ask "<task>"`; `--json` for structured output. https://fx.sh/docs/using-fx/fx-ask
- Unasked: the default edits ordinary project files and runs what passes its check; held actions can't be approved without a terminal and the run can end with 1. `--full-access` runs all, and skips the `deny` rules too. https://fx.sh/docs/using-fx/fx-ask/reference and https://fx.sh/docs/configure-fx/permissions
- Kept from editing: no option and no read-only mode in the docs. Same pages.
- Sign in: `fx login`, or `fx login vercel|google|codex|grok`. https://github.com/vercel-labs/fx
- Instructions read at https://fx.sh/docs/configure-fx/project-instructions, MCP at https://fx.sh/docs/capabilities/mcp

## What the audit reads

```json
{
  "id": "fx",
  "name": "fx",
  "command": "fx",
  "docs": "https://fx.sh/docs",
  "uses": [
    "(^|/)\\.fx\\.json$",
    "(^|/)\\.fx/"
  ],
  "instructions": [
    "AGENTS.md"
  ],
  "sharesAgentsMd": "native",
  "skills": "(^|/)\\.(fx|agents)/skills/[^/]+/SKILL\\.md$",
  "settings": "(^|/)\\.fx\\.json$",
  "tools": [
    {
      "file": "(^|/)\\.mcp\\.json$",
      "key": "mcpServers"
    }
  ],
  "ci": "\\bfx\\s+ask\\b|fx\\.sh/setup\\.sh"
}
```
