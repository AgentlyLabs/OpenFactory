---
name: openfactory
description: Set up a project so any coding agent can find work in it, build it, check it and ship it. Audits it against the OpenFactory standard, builds the setup without questions, and proves the result.
argument-hint: "[audit | fix]"
disable-model-invocation: true
---

The person asked for: `$ARGUMENTS` (empty means all of it, `audit` means only the audit, `fix` means [a repair](../../steps/fix.md)).

Read [the steps](../../steps/setup.md) and follow them. This is the installed copy, so instead of npx use
`node "${CLAUDE_SKILL_DIR}/../../src/cli.mjs"` wherever the steps say `openfactory`.
