# Changelog

## 1.1.1

- Every command runs straight from this repository: `npx github:AgentlyLabs/openfactory`. It needs Git and Node, and no npm package.

## 1.1.0

- An answer with both a `yes` and a `skip` is now called broken. Before, it counted as a skip and showed the text of the yes.
- **The setup asks nothing.** One message sets the project up, from an empty folder too. What you want to build is a talk for afterwards: the agent
  that leads asks then. Add "show me the plan first" to see it before anything is written.
- **A command for what you need:** `new`, `setup` and `fix` hand the work to your agent. The plain audit and `check` stay as they were.
- **`report`** shows the score, what to do next and the work from your Git history, in the terminal or as one page (`--html`).
- A new description of what OpenFactory is for, and new pictures.
- The repo says [where it is going](ROADMAP.md), [how the standard changes](MAINTAINING.md) and how to [report a security problem](SECURITY.md).
- The repo has a [specification](SPEC.md), schemas, an example for each row and the measurements on their own page.

## 1.0.1

The sentence to paste names the npm package. An agent that could not open the GitHub page had searched for the name and found another
project.

## 1.0.0

First release: the standard with nine rows, the audit, the steps for all three starting points, and the check for CI.
