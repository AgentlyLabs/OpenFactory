# Deep Agents Code

How Deep Agents Code does what [the standard](../STANDARD.md) asks. Checked against https://docs.langchain.com/oss/deepagents/code/ on 2027-01-01. We have not run it.

| The standard asks for | In Deep Agents Code |
|---|---|
| Instructions | `.deepagents/AGENTS.md` (preferred) and `AGENTS.md` at the top. Both are read and combined. |
| Repeatable jobs | `.agents/skills/` or `.deepagents/skills/`, each `<name>/SKILL.md` |
| Safe actions run, risky ones stop | Risky tool calls ask by default. Without a person, the shell runs only what `--shell-allow-list` names. Hooks are described for the person's `~/.deepagents/hooks.json`. |
| The team's tools | `.mcp.json` or `.deepagents/.mcp.json`. Without a person, a project's servers are skipped unless approved before or `--trust-project-mcp` is given. |
| Roles kept apart | Subagents in `.deepagents/agents/<name>/AGENTS.md`, with `name`, `description` and `model` |

The program is `dcode`; the docs now call it Deep Agents Code. The docs' install line is `curl -LsSf https://langch.in/dcode | bash`. We found no one line for Windows.

**Work by itself**
- One task: `dcode -n "<task>"`. https://docs.langchain.com/oss/deepagents/code/quickstart
- Unasked: add `-S all` for any command (`-S recommended` or a list allows less). `-y` and `--yolo` are ignored here. The pages don't say plainly that file edits go through unasked. https://docs.langchain.com/oss/deepagents/code/cli-reference
- Kept from editing: `--allow-fs-tools ls,read_file,glob,grep` leaves out writing, deleting and the shell. Same page. It says nothing of MCP tools.
- Sign in: `/auth` in a session, or `dcode auth set <provider>` with the key from input or `--from-env`. Same page.
- Other pages read there: `configuration`, `memory-and-skills`, `mcp-tools`, `subagents`, `approval-modes`.

## What the audit reads

```json
{
  "id": "deepagents",
  "name": "Deep Agents Code",
  "command": "dcode",
  "docs": "https://docs.langchain.com/oss/deepagents/code/",
  "uses": [
    "(^|/)\\.deepagents/"
  ],
  "instructions": [
    "AGENTS.md",
    ".deepagents/AGENTS.md"
  ],
  "sharesAgentsMd": "native",
  "skills": "(^|/)\\.(agents|deepagents)/skills/[^/]+/SKILL\\.md$",
  "subagents": "(^|/)\\.deepagents/agents/[^/]+/AGENTS\\.md$",
  "tools": [
    {
      "file": "(^|/)(\\.deepagents/)?\\.mcp\\.json$",
      "key": "mcpServers"
    }
  ],
  "ci": "\\bdcode\\s+(-\\S+\\s+)*(-n|--non-interactive)\\b|langch\\.in/dcode"
}
```
