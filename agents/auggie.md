# Auggie

How Auggie does what [the standard](../STANDARD.md) asks. Checked against https://docs.augmentcode.com/cli on 2027-01-01. We have not run it.

| The standard asks for | In Auggie |
|---|---|
| Instructions | `AGENTS.md`; `CLAUDE.md` in a folder without one |
| Rules for one part of the code | `.augment/rules/`, applied always, by description or by hand |
| Repeatable jobs | Skills in `.augment/skills/`, `.claude/skills/` or `.agents/skills/`; commands in `.augment/commands/` |
| Safe actions run, risky ones stop | `toolPermissions` in `.augment/settings.json`; `PreToolUse` hooks there |
| The team's tools | `mcpServers` in `.augment/settings.json` |
| Roles kept apart | Agents in `.augment/agents/` |
| A second agent reviews | Augment's PR review workflow for GitHub (`augmentcode/review-pr`) |
| Upkeep on a schedule | `auggie --print` in a scheduled CI job with `AUGMENT_SESSION_AUTH` |
| Work with the laptop closed | The same command in CI |

**Worth knowing**
- These pages describe version 1.x. Their banner still says "prerelease", while the install page calls 1.x the stable `latest`.
- The automation page says non-interactive mode may be switched off in an enterprise agreement.
- Windows is listed as WSL only.

**Work by itself**
- One task: `auggie --print "<task>"`. https://docs.augmentcode.com/cli/reference
- Lets it change files and run commands: `--permission <tool>:allow` sets a rule for one run. A call set to `ask-user` is refused when nobody can answer. What happens with no rule is not said plainly. https://docs.augmentcode.com/cli/permissions
- Keeps it from editing: `--tools read,grep,find,ls`, or `--remove-tool` for `edit`, `write` and `bash`. https://docs.augmentcode.com/cli/reference. Not tried.
- Sign in: `auggie auth login`; `auggie token print` gives the session for CI. https://docs.augmentcode.com/cli/setup-auggie/authentication

## What the audit reads

```json
{
  "id": "auggie",
  "name": "Auggie",
  "command": "auggie",
  "install": {
    "unix": "npm install -g @augmentcode/auggie",
    "windows": "npm install -g @augmentcode/auggie"
  },
  "docs": "https://docs.augmentcode.com/cli/overview",
  "uses": [
    "(^|/)\\.augment/",
    "(^|/)\\.augment-guidelines$"
  ],
  "instructions": [
    "AGENTS.md"
  ],
  "alsoReads": [
    "CLAUDE.md",
    ".augment-guidelines"
  ],
  "sharesAgentsMd": "native",
  "rules": "(^|/)\\.augment/rules/.+\\.mdc?$",
  "skills": "(^|/)\\.(augment|claude|agents)/skills/[^/]+/SKILL\\.md$",
  "commands": "(^|/)\\.(augment|claude)/commands/.+\\.md$",
  "subagents": "(^|/)\\.augment/agents/[^/]+\\.md$",
  "settings": "(^|/)\\.augment/settings\\.json$",
  "personalSettings": "(^|/)\\.augment/settings\\.local\\.json$",
  "stops": [
    {
      "file": "(^|/)\\.augment/settings\\.json$",
      "text": "\"PreToolUse\"|\"deny\""
    }
  ],
  "hooks": "(^|/)\\.augment/settings\\.json$",
  "tools": [
    {
      "file": "(^|/)\\.augment/settings\\.json$",
      "key": "mcpServers"
    }
  ],
  "ci": "\\bauggie\\s+(--print|-p)\\b|augmentcode/augment-agent"
}
```
