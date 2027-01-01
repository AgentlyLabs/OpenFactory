# GitLab Duo CLI

How GitLab Duo CLI does what [the standard](../STANDARD.md) asks. Checked against https://docs.gitlab.com/user/gitlab_duo_cli/ on 2027-01-01. We have not run it.

| The standard asks for | In GitLab Duo CLI |
|---|---|
| Instructions | `AGENTS.md` at the top of the project and in folders below, and a personal one. Also custom rules in `.gitlab/duo/chat-rules.md`. |
| Rules for one part of the code | An `AGENTS.md` in that folder |
| Repeatable jobs | `skills/<name>/SKILL.md` or `.agents/skills/<name>/SKILL.md`. Commands in `.agents/commands/`. |
| Safe actions run, risky ones stop | Hooks in `.gitlab/duo/hooks.json`. A project's hooks are off until started with `--enable-project-hooks`. |
| The team's tools | `.gitlab/duo/mcp.json`. MCP tools ask first unless the server has `approvedTools`. |

**Work by itself**
- One task: `duo run --goal "<task>"`, or `glab duo cli run --goal "<task>"`. https://docs.gitlab.com/user/gitlab_duo_cli/use/
- Unasked: `run` approves every tool itself. The docs say to use it with care, in a sandbox. Same page.
- Kept from editing: no option for `run`. Plan mode is read-only but belongs to the interactive chat. Same page.
- Sign in: start `duo`, give the instance URL and a personal access token with `api` scope. A signed-in `glab` is used too. https://docs.gitlab.com/user/gitlab_duo_cli/set_up/
- Other pages read: https://docs.gitlab.com/user/duo_agent_platform/customize/ (and `agents_md/`, `agent_skills/` under it), https://docs.gitlab.com/user/gitlab_duo/model_context_protocol/mcp_clients/

## What the audit reads

```json
{
  "id": "gitlab-duo",
  "name": "GitLab Duo CLI",
  "command": "duo",
  "install": {
    "unix": "bash <(curl --fail --silent --show-error --location \"https://gitlab.com/gitlab-org/editor-extensions/gitlab-lsp/-/raw/main/packages/cli/app/scripts/install_duo_cli.sh\")",
    "windows": "irm \"https://gitlab.com/gitlab-org/editor-extensions/gitlab-lsp/-/raw/main/packages/cli/app/scripts/install_duo_cli.ps1\" | iex"
  },
  "docs": "https://docs.gitlab.com/user/gitlab_duo_cli/",
  "uses": [
    "(^|/)\\.gitlab/duo/(chat-rules\\.md|mcp\\.json|hooks\\.json)$"
  ],
  "instructions": [
    "AGENTS.md"
  ],
  "sharesAgentsMd": "native",
  "alsoReads": [
    ".gitlab/duo/chat-rules.md"
  ],
  "skills": "(^|/)(\\.agents/)?skills/[^/]+/SKILL\\.md$",
  "commands": "(^|/)\\.agents/commands/",
  "settings": "(^|/)\\.gitlab/duo/hooks\\.json$",
  "tools": [
    {
      "file": "(^|/)\\.gitlab/duo/mcp\\.json$",
      "key": "mcpServers"
    }
  ],
  "ci": "\\bduo\\s+run\\b|\\bglab\\s+duo\\s+cli\\s+run\\b|install_duo_cli"
}
```
