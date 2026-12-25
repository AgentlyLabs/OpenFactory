# Give a task to any agent

`run` hands one task to one agent of yours, apart from your own work, and keeps what the next one needs to go on.

```bash
npx --yes github:AgentlyLabs/openfactory run "Refuse an empty file, with a test"
npx --yes github:AgentlyLabs/openfactory run --on <id> --as reviewer --with codex
```

| Step | What happens |
|---|---|
| **Build** | The agent works in a Git worktree of its own, on the branch `openfactory-<id>`. OpenFactory doesn't touch your folder |
| **Hand over** | Its last message is kept as the handover: what is done, what it ran, what is open |
| **Go on** | It stopped halfway? `--on <id> --with <worker>` gives another one the same folder and the handover |
| **Review** | `--as reviewer` starts a fresh session that reads the change. If a file that Git doesn't ignore changed meanwhile, the review doesn't count. "Not ready" ends with exit code 1 |

OpenFactory itself never pushes or merges, and tells the agent not to. When the agent couldn't commit, the last line says where the work is.

## Your workers

Without a list, `run` takes the agents it finds here that we tried it with: Claude Code and Codex. To add others, or a second sign-in,
make `~/.openfactory/workers.json`:

```json
{
  "workers": [
    { "name": "claude", "agent": "claude-code" },
    { "name": "claude-work", "agent": "claude-code", "env": { "CLAUDE_CONFIG_DIR": "/home/me/.claude-work" } },
    { "name": "codex", "agent": "codex", "minutes": 30 },
    { "name": "mine", "command": "my-agent", "run": { "builder": ["--print", "{task}"], "reviewer": ["--print", "--read-only", "{task}"] } }
  ]
}
```

- **Any command line agent fits** if it takes the task as an argument, ends by itself and prints its last message. `{task}` is where the words go.
- **You sign in with each tool yourself.** The list refuses keys it recognises, and `run` never reads or keeps a sign-in.
- **You or your lead choose who goes on.** `run` doesn't move to another account by itself. Check what your plans allow before you use several.

## Before you use it

- **Only in a project you trust.** The agent runs the project's checks, which is its code, and Claude Code also runs the hooks in its settings.
- **What the agent may do is up to its own permissions.** Claude Code starts in auto mode and Codex in its sandbox, both without the MCP tools you
  connected for yourself. Not pushing and staying in its folder are told to it, and not enforced by us. Your own `run` line changes how it starts.
- The list is in your home folder, so a project can't add a worker.
- The logs hold what the agent printed, readable only by you. Keys we recognise are taken out of the handover, not out of the logs.
- On Windows it is untested.
- A worker stops after 60 minutes, or after its `minutes`. So does what it started, unless that cut itself loose.
- Everything about a task is in `~/.openfactory/runs/<id>/`: the task, each handover, each log and the worktree. The branch, and Git's copies of
  the files, are in your project's `.git`. Nothing cleans up for you: `git worktree remove` takes the worktree away when you are done.
- Codex in its sandbox can't commit in a worktree (seen on 2026-12-25), so its work waits there for you or the next worker to commit.
