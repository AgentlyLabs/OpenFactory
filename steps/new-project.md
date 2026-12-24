# Start from an empty folder

For the coding agent doing the setup, when the audit found an empty folder. The rules in `openfactory guide setup` hold here
too. This is the one case where you write app code: the smallest starter that runs, with one command that checks it.

1. **Ask what they are building,** in one message, with your best guess for each:
   - What is it, and who is it for?
   - Which stack? Suggest one that fits, and say why in a sentence.
   - Which rules must never be wrong, what must it never do, and what needs protecting?
   - Where will the code live, for example a new GitHub repo? You can't create it without their yes.
2. **Propose,** in your very next message after their answers, the files, each with a few words: the starter, its check,
   `AGENTS.md` with the principles, the CI job, `.gitignore`, Git itself as the last step, and `.openfactory.json` for the rows that don't fit
   yet. Wait for the yes.
3. **Write the starter.** One thing that works from start to finish, made with the stack's own usual tool and layout. No
   features they didn't ask for. Pin the versions with a lockfile when there are packages. Add a `.gitignore`.
   If it has a port or saves data, both can be set from outside, so the check can use its own. Two kinds of rules have a trap:
   - **Dates:** "today" is the day in the person's time zone, not in UTC. Let the test set the time and the zone, and try 23:30 and 00:30.
   - **Limits:** two requests at the same moment must not both get the last place. Test it by sending several at once.
4. **Write the setup** with `openfactory guide build`, CI job included: it waits there for the day the project gets
   a remote. `AGENTS.md` names only commands you have run. The principles come from their answers: mark what you guessed as
   *(guess)*.
5. **Prove it** with step 5 of `openfactory guide setup`. Run the check, then break each rule in a temporary copy of the program
   and see the check fail. An audit that passes doesn't show that the program is there and runs: only this does.
6. **Then `git init`,** as a command of its own, when the folder isn't in git. Some sandboxes refuse it. That stops nothing else:
   every file is written by then, and the person runs this one command.

A remote, a schedule and a merge rule on the server need the person. Give the exact step for each.
