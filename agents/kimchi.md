# Kimchi

How Kimchi does what [the standard](../STANDARD.md) asks. Checked against https://docs.kimchi.dev/docs/kimchi-cli on 2027-01-01. We have not run it.

| The standard asks for | In Kimchi |
|---|---|
| Instructions | `AGENTS.md`, else `CLAUDE.md`, in each folder from the file system's top down to where it starts. A `.local.md` file beside it is added. |
| Repeatable jobs | `.kimchi/skills/` or `.agents/skills/`, and other agents' skill folders |
| Safe actions run, risky ones stop | The default mode asks before each tool. Deny rules in `.kimchi/permissions.json`. A project's own files count only once it is trusted. |

**Work by itself**
- One task: `kimchi --print "<task>"`. It ends with 3 when blocked tools left it without an answer. https://github.com/getkimchi/kimchi/blob/master/docs/non-interactive-runs.md
- Unasked: `--yolo`; deny rules still hold. `--auto` has a classifier check. `--dangerously-skip-permissions` skips deny rules too. https://github.com/getkimchi/kimchi/blob/master/src/cli-args.ts
- Kept from editing: `--plan`, read-only. The docs don't show it together with `--print`. https://docs.kimchi.dev/docs/kimchi-cli
- Sign in: `kimchi login`, or `KIMCHI_API_KEY`. https://github.com/getkimchi/kimchi
- Instructions and skills read at https://docs.kimchi.dev/docs/coding-skills and the README.

## What the audit reads

```json
{
  "id": "kimchi",
  "name": "Kimchi",
  "command": "kimchi",
  "install": {
    "unix": "curl -fsSL https://github.com/getkimchi/kimchi/releases/latest/download/install.sh | bash",
    "windows": "irm https://github.com/getkimchi/kimchi/releases/latest/download/install.ps1 | iex"
  },
  "docs": "https://docs.kimchi.dev/docs/kimchi-cli",
  "uses": [
    "(^|/)\\.kimchi/"
  ],
  "instructions": [
    "AGENTS.md",
    "CLAUDE.md"
  ],
  "sharesAgentsMd": "native",
  "skills": "(^|/)\\.(kimchi|agents)/skills/[^/]+/SKILL\\.md$",
  "ci": "\\bkimchi\\s+(-\\S+\\s+)*(-p|--print)\\b|getkimchi/kimchi"
}
```
