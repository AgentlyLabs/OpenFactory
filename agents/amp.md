# Amp

How Amp does what [the standard](../STANDARD.md) asks. Checked against https://ampcode.com/docs on 2027-01-01. We have not run it.

| The standard asks for | In Amp |
|---|---|
| Instructions | `AGENTS.md`. `AGENT.md` or `CLAUDE.md` only in a folder without one. |
| Rules for one part of the code | An `AGENTS.md` in that folder, or a file it mentions with `globs` at its top. It reads `.claude/rules/` too. |
| Repeatable jobs | Skills in `.agents/skills/` or `.claude/skills/` |
| Safe actions run, risky ones stop | It does not ask before tools. A plugin in `.amp/plugins/` can refuse a call on `tool.call`. |
| The team's tools | `amp.mcpServers` in `.amp/settings.json` |
| Upkeep on a schedule | `amp -x` in a scheduled CI job with `AMP_API_KEY`, or Amp's own Automations |
| Work with the laptop closed | `amp -ox` runs it on Amp's servers |

**Worth knowing**
- The CLI page says Windows is supported through WSL, and also gives a Windows install line.
- The settings page says a project's settings can't set `amp.dangerouslyAllowAll` or `amp.mcpPermissions`.

**Work by itself**
- One task: `amp -x "<task>"`. It exits 1 when a tool call needs approval. https://ampcode.com/docs/cli/execute-mode
- Lets it change files and run commands: nothing to add, it does not ask. https://ampcode.com/docs/tools
- Keeps it from editing: no option found on the pages read. `amp.tools.disable` in the settings switches named tools off. https://ampcode.com/docs/cli/settings
- Sign in: `amp login`. In CI an access token in `AMP_API_KEY`. https://ampcode.com/docs/cli

## What the audit reads

```json
{
  "id": "amp",
  "name": "Amp",
  "command": "amp",
  "install": {
    "unix": "curl -fsSL https://ampcode.com/install.sh | bash",
    "windows": "powershell -c \"irm https://ampcode.com/install.ps1 | iex\""
  },
  "docs": "https://ampcode.com/docs/cli",
  "uses": [
    "(^|/)\\.amp/(settings\\.jsonc?$|plugins/)"
  ],
  "instructions": [
    "AGENTS.md"
  ],
  "alsoReads": [
    "AGENT.md",
    "CLAUDE.md"
  ],
  "sharesAgentsMd": "native",
  "skills": "(^|/)\\.(agents|claude)/skills/[^/]+/SKILL\\.md$",
  "settings": "(^|/)\\.amp/settings\\.jsonc?$",
  "stops": [
    {
      "file": "(^|/)\\.amp/plugins/.+\\.[jt]s$",
      "text": "tool\\.call"
    }
  ],
  "hooks": "(^|/)\\.amp/plugins/",
  "tools": [
    {
      "file": "(^|/)\\.amp/settings\\.jsonc?$",
      "key": "amp.mcpServers",
      "comments": true
    }
  ],
  "ci": "\\bamp\\s+(-x|--execute)\\b|ampcode\\.com/install"
}
```
