---
name: The check
does: says whether the project works, and is the only way into the main branch
kind: check
---
# The check

`npm test` from the top folder, about two minutes on a laptop. Working means 0 failing. While you work, run the file you need: `node --test test/<file>`.
CI runs it again on Linux and Windows with Node 18 and 22, on the pull request and once more in the merge queue. Red means no merge, whoever asks. A test
that fails now and then is a bug of its own: write it down, never run it again until it passes.

A change to what the audit says also needs `node src/cli.mjs <a real project>`, with the file and line behind each new ✗ opened by hand.
