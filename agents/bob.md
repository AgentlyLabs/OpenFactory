# IBM Bob

How IBM Bob does what [the standard](../STANDARD.md) asks. Checked against https://bob.ibm.com/docs/shell on 2027-01-01. We have not run it.

| The standard asks for | In IBM Bob |
|---|---|
| Instructions | `AGENTS.md` at the top, in parent folders and in folders below, and `~/.bob/AGENTS.md`. |
| Rules for one part of the code | An `AGENTS.md` in that folder. Rules for one mode go in `.bob/rules-<mode>/`, for all modes in `.bob/rules/`. |
| Repeatable jobs | `.bob/skills/<name>/SKILL.md` |
| Safe actions run, risky ones stop | The `approval` key, with lists of approved and denied commands, in the person's own `~/.bob/settings/settings.json`. `bob run` approves all tools ahead. |
| The team's tools | `mcpServers` in `.bob/mcp.json` |
| Roles kept apart | Custom modes in `.bob/custom_modes.yaml`, each with its tool groups |

**Work by itself**
- One task: `bob run "<task>"`. https://bob.ibm.com/docs/shell/getting-started/start-bobshell-non-interactive
- Unasked: nothing to add, all tools are approved ahead. `--trust` trusts the folder and `--accept-license` accepts the license without a question. Same page.
- Kept from editing: `--mode ask` (no editing and no commands), or `--disable-tool-groups edit,execute`. MCP tools stay in both. `--mode plan` still writes Markdown and text files. https://bob.ibm.com/docs/shell/core-concepts/tools
- Sign in: `bob run` needs an API key in `BOB_API_KEY`; the browser sign-in of the chat is not used. A key of type general also needs `--team-id`. https://bob.ibm.com/docs/shell/getting-started/install-and-setup
- The docs say Bob Shell 1.x support ends on 2027-01-06 and versions up to 2.0.8 on 2027-02-06. https://bob.ibm.com/docs/shell

## What the audit reads

```json
{
  "id": "bob",
  "name": "IBM Bob",
  "command": "bob",
  "install": {
    "unix": "curl -fsSL https://bob.ibm.com/download/bobshell.sh | bash",
    "windows": "powershell -ep Bypass \"iwr https://bob.ibm.com/download/bobshell.ps1 -OutFile $env:TMP\\bob.ps1; &$env:TMP\\bob.ps1\""
  },
  "docs": "https://bob.ibm.com/docs/shell",
  "uses": [
    "(^|/)\\.bob/(rules[^/]*/|skills/|mcp\\.json$|custom_modes\\.yaml$)"
  ],
  "instructions": [
    "AGENTS.md"
  ],
  "sharesAgentsMd": "native",
  "rules": "(^|/)\\.bob/rules[^/]*/",
  "skills": "(^|/)\\.bob/skills/[^/]+/SKILL\\.md$",
  "tools": [
    {
      "file": "(^|/)\\.bob/mcp\\.json$",
      "key": "mcpServers"
    }
  ],
  "ci": "\\bbob\\s+run\\b|bob\\.ibm\\.com/download/bobshell"
}
```
