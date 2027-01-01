# goose

How goose does what [the standard](../STANDARD.md) asks. Checked against https://goose-docs.ai/docs on 2027-01-01. We have not run it.

| The standard asks for | In goose |
|---|---|
| Instructions | `AGENTS.md` and `.goosehints` |
| Rules for one part of the code | An `AGENTS.md` or `.goosehints` in that folder |
| Repeatable jobs | Skills in `.agents/skills/` (also `.goose/skills/` and `.claude/skills/`) |
| Safe actions run, risky ones stop | Modes: autonomous (the default), smart approval, manual approval. A `PreToolUse` hook in a plugin under `.agents/plugins/` can block a call. |
| Upkeep on a schedule | `goose run` in a scheduled CI job, or `goose schedule add` |

**Worth knowing**
- No `install` in the JSON: the Windows way takes more than one line. macOS and Linux: `curl -fsSL https://github.com/aaif-goose/goose/releases/download/stable/download_cli.sh | bash`. https://goose-docs.ai/docs/getting-started/installation
- The project now lives at https://github.com/aaif-goose/goose, not `block/goose`.

**Work by itself**
- One task: `goose run --no-session -t "<task>"`. https://goose-docs.ai/docs/guides/running-tasks
- Lets it change files and run commands: the default mode does. `GOOSE_MODE=auto` says so. https://goose-docs.ai/docs/guides/managing-tools/goose-permissions and https://goose-docs.ai/docs/guides/config-files
- Keeps it from editing: no option of `goose run` found. The CLI reference names a `chat` mode for `/mode`; whether `GOOSE_MODE=chat` holds for a run is not said. https://goose-docs.ai/docs/guides/goose-cli-commands
- Sign in: `goose configure` picks the model provider. https://goose-docs.ai/docs/guides/goose-cli-commands

## What the audit reads

```json
{
  "id": "goose",
  "name": "goose",
  "command": "goose",
  "docs": "https://goose-docs.ai/docs/quickstart",
  "uses": [
    "(^|/)\\.goosehints$",
    "(^|/)\\.goose/"
  ],
  "instructions": [
    "AGENTS.md",
    ".goosehints"
  ],
  "sharesAgentsMd": "native",
  "skills": "(^|/)\\.(agents|goose|claude)/skills/[^/]+/SKILL\\.md$",
  "stops": [
    {
      "file": "(^|/)\\.agents/plugins/[^/]+/hooks/hooks\\.json$",
      "text": "PreToolUse"
    }
  ],
  "hooks": "(^|/)\\.agents/plugins/[^/]+/hooks/hooks\\.json$",
  "ci": "\\bgoose\\s+run\\b"
}
```
