# Dirac

How Dirac does what [the standard](../STANDARD.md) asks. Checked against https://github.com/dirac-run/dirac on 2027-01-01: its README, `cli/README.md` and `cli/man/dirac.1.md` there, and https://dirac.run/docs/cli. We have not run it.

| The standard asks for | In Dirac |
|---|---|
| Instructions | `AGENTS.md` |
| Safe actions run, risky ones stop | It asks before actions. Without a person, a task that needs an approval fails. `DIRAC_COMMAND_PERMISSIONS` holds `allow` and `deny` patterns for shell commands. |

**Work by itself**
- One task: `dirac --yolo "<task>"`. The result goes to stdout, progress to stderr. It exits with another code than 0 on a failure. (`cli/README.md`, man page)
- Change files and run commands unasked: `--yolo` approves what it would ask about. (same)
- Kept from editing: `--only-tools read_file,search_files,respond` gives it those tools only. Without `--yolo` it also stops at anything that needs an approval. `--plan` asks it to plan first, which is no lock. (`cli/README.md`)
- Sign in: `dirac auth`, or a provider's key variable such as `ANTHROPIC_API_KEY`. (`cli/README.md`)
- Needs Node.js 22.13 to 24.x.
- **The folders in `uses` below were read in its source** (`src/core/storage/fileNames.ts`), not in its docs: the docs speak of rules, skills and hooks but name no project folder. The same file names `.dirac/skills`, `.diracrules/skills`, `.agents/skills`, `.claude/skills` and `.ai/skills` as skill folders. Check before relying on them.

## What the audit reads

```json
{
  "id": "dirac",
  "name": "Dirac",
  "command": "dirac",
  "install": { "unix": "npm install -g dirac-cli", "windows": "npm install -g dirac-cli" },
  "docs": "https://dirac.run/docs/cli",
  "uses": ["(^|/)\\.diracrules(/|$)", "(^|/)\\.dirac/"],
  "instructions": ["AGENTS.md"],
  "sharesAgentsMd": "native",
  "ci": "\\bdirac\\s+(task\\s+)?(--yolo|-y|--json)\\b|\\bdirac-cli\\b"
}
```
