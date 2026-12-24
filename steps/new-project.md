# Start from an empty folder

For the coding agent doing the setup, when the audit found an empty folder. The rules in `openfactory guide setup` hold here too: ask
nothing, make nothing up. You set up how the work goes. The program comes with the first job, once the person says what they want.

1. **Write `AGENTS.md`** with these four parts. Leave nothing in angle brackets. An agent that reads another file imports it, for
   example a `CLAUDE.md` with the one line `@AGENTS.md`.

   ```markdown
   # <the folder's name>

   ## First job
   There is no program here yet. When the person says what they want to build, run `npx --yes github:AgentlyLabs/openfactory#v1.1.1 guide first-job`
   and follow it. Without that command: ask what you must know in one message, with your best guess for each, then build the smallest version that
   runs from start to finish, with one command that checks it, and write down here what it is for and how to check it. Then take out this part, from its heading to the next one. The rest of this file stays.

   ## How we work
   - The agent the person talks to leads. It asks what it needs, cuts the work into pieces, hands them on where that helps, and answers for
     the result.
   - A second agent, in a fresh session that didn't write the change, reviews it before it merges, a small fix included.
   - The last message about every change ends with one of these lines: `Reviewed by: <which agent, and what it found>` or `Not reviewed`.
   - After you open a pull request, read failed checks and comments, fix the cause, and go on until it is through.
   - The person decides the merge.
   - When a person corrects you, a review finds a real problem, or a check fails for a reason you should have known, add the missing
     fact to the file it belongs in, in the same pull request.

   ## Ask first
   Reading, tests, builds and edits in this folder go without asking. Ask before you delete data, send a message, spend money, touch
   production, or change who has access.
   ```

   The words `<which agent, and what it found>` stay as they are: that is the form of the line.
2. **Write a `.gitignore`** that keeps `.env` files, installed packages and build output out.
3. **Run `git init`,** as a command of its own, when the folder isn't in Git. Some sandboxes refuse it. That stops nothing else: the
   person runs this one command.
4. **Run the audit.** The rows that need a program fail until the first job is done. That is right: leave them, and write no answer
   and no empty file to make them pass.
5. **Report in a few lines:** what is there now, how many rows pass, that the rest come with the program, and anything that waits on them. End with:
   **"What do you want to build?"**
