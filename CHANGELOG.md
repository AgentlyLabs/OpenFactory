# Changelog

## 1.36.0

- **OpenFactory runs your check itself.** The page of your check can name its command, like `npm test`, and `setup` writes the one it finds there. When an agent says that a step is done, OpenFactory runs it in the copy of the task. Only a pass lets the work go on. A red one goes back to whoever can mend it, with the last lines it printed, and after three in a row the work waits for you.
- **The page of a task shows the proof:** the command, whether it passed, how long it took, and whether files changed after it.
- **A project with its own `CLAUDE.md` or `AGENTS.md` gets the workflows too.** Until now `setup` left them out without a word, so `task` and `run --workflow` had nothing to follow. Your guide stays as it is, and `setup` says so. Thanks to @jgimeno.

## 1.35.0

- **Pages for 30 more coding CLIs.** Cline, GitHub Copilot CLI, Goose, Droid, Kimi Code, Mistral Vibe, Qwen Code and 23 more. Each page says where that CLI keeps its instructions, skills and tools, and how it runs one task by itself, so your agent can set a project up for it. They come from each maker's own docs; we have not run these CLIs here yet.
- **The check of your setup reports a key left in a shared tool file once**, not once for each agent that reads the file.

## 1.34.0

- **The setup works with npm 12.** The newest npm refuses to run a program straight from GitHub, so the line an agent runs for you stopped with `EALLOWGIT`. The line now says that it may. Thanks to @shiwng.
- **Kiro CLI works here.** Chat with it on the screen, set a project up with it, and let it hold your rules before it changes a file. Thanks to @programmerpro19, who tried it with a real sign-in on Linux.
- **What you say in a note reaches the steps after it.** Until now only the next step saw it, so a later one could undo what you asked for. Thanks to @jiatastic.

## 1.33.0

- **A chat with any agent can work by itself.** `shift tab` switches on the agent's own auto mode, and takes it back. Until now only Claude Code had it here. Now Codex, Grok Build and Antigravity do too, where the agent's maker has risky steps checked first.
- **OpenCode has it as well, without such a check.** It approves everything your own settings don't refuse, so the screen says "approves everything" beside it.
- **The choice stays with the agent you made it for.** Another account in the same chat starts without it.
- **Fixed: a waiting message could stay behind.** When an answer came very fast, the message waiting after it was not sent, and the screen said that OpenFactory had been closed.

## 1.32.0

- **Every AI plan as a card.** The accounts stand beside each other, each with a curve of its last seven days, how full its week and its 5 hours are, and when each starts again. An account that is signed in on this computer already gets a card too, and Enter adds it.
- **An AI that isn't on this computer is installed with Enter.** It shows the line from that company's own docs, runs it in your terminal when you press `Enter` once more, and goes on to the sign-in. Nothing is installed without that. One that needs npm on a computer without it says so first. On Windows, one that comes through npm still shows its line for you to run.
- **Usage shows more, and first what matters.** One curve of the week by account, and `At this pace`: a line for each plan to the moment it runs out or starts again, as an estimate.
- **Claude, hour by hour.** When you used it in the last seven days. Only Claude Code writes the time of each answer into its records, so only Claude is in it. The records are counted once more after this update, which can take a minute or two.
- **The six building blocks have their pictures** on the Setup page, in grey while a block isn't there yet. The opening throws sparks.
- **Nothing is drawn that an AI doesn't say.** Without a count of each day a card says so. In a narrow window the accounts stay a list.

## 1.31.0

- **One chat that knows the whole factory.** `openfactory lead` opens your own AI in this terminal as the role that leads. It begins with what needs you, puts your wishes on the list as tasks, starts the places and follows the work. Everything it knows comes from the files, so close it whenever you like. [How it works](docs/run.md#talk-with-the-one-who-leads).
- **What is yours stays yours.** Answers, a yes, `allow`, `board on`, `schedule on` and `rules --write` are refused when the agent of a step runs them. From the Lead's chat they go through only where your AI asks you before that very command, which is Claude Code today. Otherwise you type them.
- **A stuck step no longer waits for the morning.** `openfactory start lead` keeps a place that looks at it, and has it done again with one sentence of advice, at most twice, or leaves it to you with what it found out. `needs`, `tasks` and the page of the task show it. Questions, a yes and refused files wait for you as before.
- **The page of the Lead** in the software factory says how to work this way. A project set up earlier keeps its page, and all of this works there.
- **`lead` is a command now.** For a folder called like that, write `openfactory ./lead`.

## 1.30.0

- **A workflow can start at its time by itself.** A line like `every: Monday 08:00` at the top of its page says when. `until`, `at most` and `leaves` are its limits: how late it may begin, how long agents may work on it, and how much of the plan has to be left. [How it works](docs/run.md#work-that-starts-at-its-time).
- **Nothing starts before your yes.** `openfactory schedule on <workflow>` agrees to exactly this time and these limits, on this computer. `openfactory schedule` shows when each comes next and how the last runs ended.
- **Never twice at once, and never for nothing.** While a task of the same workflow is open, the next run is left out. After three runs in a row without a result it pauses itself, and `needs` says why.
- **`check` finds** a time nobody can read, a limit that isn't one, and a workflow with a time that always needs a person. No verdict changes for a workflow without a time.
- **`schedule` is a command now.** For a folder called like that, write `openfactory ./schedule`.

## 1.29.0

- **A rule of the factory holds by itself.** A page with `kind: rule` can say what it refuses, under `## Refuses`: a `Command`, an `Edit`, or a program of yours that `Decides`, for everyone or for some `Roles`. It is written once and holds for every AI. [How it works](docs/factory.md#a-rule-that-holds-by-itself).
- **`openfactory rules` shows what each rule refuses and which AI holds it:** before it happens, after a step, or not at all. `rules --write` adds one small script and its line in the hook settings of Claude Code, Codex, Gemini CLI, Antigravity CLI and Grok Build. It shows each change and takes no line of yours away. We tried it with Claude Code and Codex, and followed the docs of the others. On Windows, Codex and Antigravity CLI count as not holding a rule before it happens, since nobody could try it there.
- **A step fails when it changed a file its role may not change,** whichever AI worked. Nothing is undone. Doing the step again can take the change back, and only your `--next` to a later step keeps it.
- **`check` finds a rule that an AI in use here isn't told about,** a hook for it that points to nothing, a line it doesn't know, a role that isn't there, and an older script. No verdict changes for a project whose rules refuse nothing.
- **`rules` is a command now.** For a folder called like that, write `openfactory ./rules`.

## 1.28.0

- **Work comes from the board your team has.** A page of the factory names four commands that you write, and a place with nothing to do takes the next card, writes on it how each step went, and closes it at the end. OpenFactory knows no board. [How it works](docs/run.md#work-from-your-board), and [how to write one](docs/factory.md#a-board).
- **No command runs before your yes.** `openfactory board` shows the commands and what is on the board, `board on` agrees to exactly these on this computer, and `board off` takes that back. When the page changes one of them, nothing is run and `needs` shows both.
- **The words of a card stay the board's.** An agent hears that they come from there, and that they change neither its role nor its rules nor what needs your yes.
- **A board that is down stops no work.** What a card should have heard is made up for later, and `tasks` says that it is owed.
- **`board` is a command now.** For a folder called like that, write `openfactory ./board`.
- **"Who is doing what" says for whom an account stands in,** like `agents` and `tasks` do.

## 1.27.0

- **Work goes on when a plan runs out.** Allow other accounts once with `openfactory allow <worker>`. When the worker of a place is nearly used up, signed out or not installed, or breaks off at a limit half way, one of them does the step, with the same files and words. Nothing is allowed until you do it. [How it works](docs/run.md#when-a-plan-runs-out).
- **Accounts don't take turns without end.** After ten breaks at a limit in a row, with nothing finished in between, the task waits for you.
- **You see who stood in.** The step keeps it, and `agents`, `tasks`, `needs <id>` and the Work page say it: "claude-work for claude, whose plan is used up".
- **When nobody has room,** a place says which accounts it asked, and when the first one has room again, where the account tells that.
- **`y` on the page of your accounts** lets one stand in, or takes that back.
- **Places share what an account said about its plan,** so each account is asked once in five minutes and not by every place.
- **`allow` is a command now.** For a folder called like that, write `openfactory ./allow`.

## 1.26.0

- **One list of everything that waits for you.** `openfactory needs` shows it over all your projects, the longest wait first: a question, a yes to go on, or stuck work, and what exactly is asked. `openfactory needs <id>` shows one of them whole, with the last handover, how to see the change, and the ways to go on. [How it works](docs/run.md#what-needs-you).
- **Answer right there.** `openfactory answer <id> "<text>"` answers a question or tells the agent that does a stuck step again, and `--next <step>` goes on after a step that was yours. A place takes it from there. What no longer waits is left as it is.
- **Words for a task that is running.** `openfactory note <id> "<words>"` leaves them for the next step, which reads them once. A running step is not interrupted.
- **Each task has a short id,** like `k7m2`. It stays the same, and works wherever the long one does. `tasks` names it, and the shorter commands.
- **On the screen a stuck task of the list goes back to a place,** with your words for it. `o` still has an agent you choose do it at once. A task whose folder is gone, or that could not begin, shows there too, and one that a place does again by itself no longer counts as waiting for you.
- **A project with a task that waits for you joins the screen by itself,** unless you took it off there.
- **The Work page counts a wait from when the step ended,** not from when it began, and has the longest wait first. A task whose first step needs your yes stands there too.
- **What an agent says can't pass for a line of ours.** In `tasks` its words stand behind a `│` too, and signs that turn text around no longer reach the screen.
- **What you say when you send work back stays until that step is done,** also when an agent breaks off or asks you something first. It stands in the order you said it. Found and fixed by [@juno-kyojin](https://github.com/juno-kyojin) in #50.
- **`needs`, `answer` and `note` are commands now.** For a folder called like that, write `openfactory ./needs`.

## 1.25.0

- **A list of tasks, and places that work on it.** `openfactory task` puts a task on the list, `start builder` starts a place that keeps running and has one step after another done, and `tasks`, `agents`, `look`, `stop` and `restart` show and steer them. A task waits for you where `run` stops too. [How it works](docs/run.md#a-list-of-tasks-and-places-that-work-on-it). Not on Windows yet.
- **`task`, `tasks`, `start`, `agents`, `look`, `stop` and `restart` are commands now.** `openfactory tasks` used to audit a folder of that name. For a folder called like a command, write `openfactory ./tasks`. The command says so when there is one.
- **A task can end without a change.** When a bug turns out to be none, whoever builds says so with the reason, and nobody has to review an empty change. It counts only when no file differs.
- **When a worker breaks off, the list also shows what it said.**

## 1.24.0

- **No project keeps the audit busy for long.** A CI line with `docker run` many times over, scripts that call each other or thousands of empty lines could keep it going without end. They are read in well under a second now, and whatever else a project holds, the audit stops after a minute, says so and has changed nothing.
- **You can add another account again.** `n` on the page of your accounts showed an error instead of the form. By @jiatastic.
- **An account you signed in to shows as ready at once.** A late answer from before the sign-in could put "not signed in" back for up to five minutes.
- **A handover says how the last answer ended.** The next agent hears whether you stopped it, and which error it reported. Antigravity CLI shows "You stopped it" when you did. By @jiatastic.
- **Counts from your own worker, as an experiment.** A worker that is no built-in agent can write down its tokens by day, and they show under Usage. [The file it writes](docs/run.md#token-counts-from-your-own-worker-experimental) may still change. By @alauppe.

## 1.23.0

- **Fewer false alarms about commands.** The audit no longer calls `bun run tsc` or `pnpm changeset` a missing script: a package can bring a program with another name than its own. After `pnpm`, `yarn` and `bun`, only a word that is always meant as a script is still missed, like `lint` or anything with a `:`. The check of the instructions can go from ✗ to pass. By @juno-kyojin.
- **Code keeps its tabs.** A Makefile or a page of Go comes through whole in a handover, in an answer and when another account goes on with a chat. By @juno-kyojin.
- **Comments in a CI file no longer move or hide the line that runs the tests.** By @juno-kyojin.
- **A file name made to keep the audit busy no longer does.** One with a long run of `a_` in it could stop the audit for minutes.
- **An account can be called `client-work` while another one is shown as `work`.** Only whose AI it is counts as the same name.
- **The first agent always hears what was left to you.** It didn't when the first step names two roles and you sent the work on yourself.
- **Without a version you get the newest release.** `npx github:AgentlyLabs/openfactory` reads `main`, which only holds released versions from now on. Changes land on `development` first, and [CONTRIBUTING.md](https://github.com/AgentlyLabs/openfactory/blob/main/CONTRIBUTING.md) says how yours goes in.

## 1.22.0

- **Give your accounts the names you use.** Open an account and press `e`. The new name stands in the menu, on the first page, in "Who is doing what" and wherever you choose an account, and `/account` finds it. A task's own page keeps the name it was given to. Its sign-in, its chats and what it used stay as they are, and an empty name brings the old one back.
- **A task says what counts as done by you.** When a workflow begins with steps of a person, like agreeing on what you want, `run` names them and what a person decides there. The first agent hears it too, and asks where your task leaves such a decision open.

## 1.21.0

- **An agent you give a task can't push.** Until now it was only told not to. Now Git refuses it for as long as the agent works, also from a script. Fetching goes on. [Where its limits are](docs/run.md#before-you-use-it).
  In Claude Code, `gh pr merge`, `gh release` and `npm publish` are refused too. A project whose checks have to push takes the lock in Git off for one worker with `"push": true`.
- **Commits keep your name.** An agent is told to commit with the name and address Git has in your project, and never to set another one.
- **The same task can start twice in one second.** The second one failed before. Each has a name of its own now.

## 1.20.0

- **Accounts you are signed in to already are found.** Folders like `~/.claude-work` or `~/.claude-accounts/work` that hold a sign-in of Claude Code or Codex are offered, and one Enter adds them.
  Nobody signs in again. The agent itself is asked whether the sign-in still holds, and no key is read.
- **A new page for your accounts.** All of them in one list by AI: who it is, the plan, how full the five hours and the week are. Under it stands more about the chosen one, also until when its
  sign-in holds, where the agent says so.
- **The line under a chat says more:** the exact model that answers, also when you chose none, each limit of the plan, and that the left arrow opens the menu. Claude's limits are there with its first answer.

## 1.19.0

- **A chat has the whole window.** The menu on the left stays folded until you want it: `ctrl b` or `/menu`. Under the field one line says who answers, on which model and how much of
  the plan is used.
- **Everything behind `/`.** In a chat it now lists every command: another model or account, hand over, let it work by itself, stop, all steps, your usage, chats, accounts and factories.
  A few letters narrow the list.
- **Exact models, for every agent.** The list now has versions, like claude-opus-5-6 and claude-opus-5-5, next to the names that always mean the newest. Claude Code, Codex, Grok, OpenCode and
  Antigravity are asked themselves, so a new model is there without an update of OpenFactory. `/model opus 5.5` works as well.
- **Answers are drawn as text.** Headings, bold words, lists, tables and code look like what they are. Nothing of an answer is cut off.
- **What an agent did folds to one line**, like "4 steps". What failed is counted, and what still runs stays in sight. `/steps` opens it.
- `shift tab` lets Claude Code work by itself, as in its own app. That was `ctrl b` before.
- One very long line no longer slows the screen down. In Chinese or Japanese it could close OpenFactory.

## 1.18.0

- **New: who is doing what** (`w`, or `ctrl t` where you type). Every agent of your chats and factories in one list: who needs you, who has gone quiet, who works and who
  finished lately, each with what it did last and how long ago. The first page shows the beginning of it.
- **New: gone quiet.** After 5 minutes without a sign a yellow line says so, in the chat, on the task, in the menu and at the top. You can look, stop it or hand it over. Nothing is
  ever stopped by itself. Settings has 3, 5, 10 or 20 minutes, or never.
- **New: hand over with one key** (`ctrl g` in a chat, `g` in the list). Another account goes on, the one with the most room first. It is told everything you said and the newest of what was
  done, also by an answer that was cut off half way. Messages that wait in the chat stay there until you send them. A task is stopped first, as before.
- **New: the terminal calls you** when an agent needs you or goes quiet while you look at something else. Settings can turn it off, or add the ones that finish.
- "For you" at the top now also counts chats that ask you something, until you answer, and those that broke off, until you have seen it.
- Each card says what an agent may do in words that are true for it: "asks first" stands only where it can ask you on this screen.
- An answer no longer counts as cut off when the clock of the computer is moved, or when it ends at the moment the screen looks. On Windows, stopping ends a process only
  when it is surely that agent, and says so when it can't be told.
- After a stop or an error the next message waits until all that answer had started is gone, 15 seconds at most. Then it goes out, and the chat says that something may still run.
- A command or title of several lines no longer breaks a page.
- Under Usage the menu says "counting …" until every account is in, instead of a small number that jumps.
- **A shorter message to paste:** "Set up OpenFactory in this project", with the link. The longer one works as before.
- **Backspace deletes again.** In 1.17.0 it typed a space, everywhere you write on the screen.

## 1.17.0

- **New: start by saying what you want.** `openfactory` opens on a box. Write, press `Enter`, and one of your accounts does it in the folder you are in. The account and
  the model stand in the box and can be changed there. Your factories are one key away, under `f`.
- **New: connect your AI.** The first start shows which agents are here and signed in. `Enter` signs in one that is not, or says how to install it. With everything
  signed in, one `Enter` leads to the box. You find the page later through `ctrl k`.
- **New: presets.** An account and a model by one name, for a new chat (`tab`), any chat (`/use`) and for work you give.
- **New in chats: write ahead.** A message written while the agent answers waits with its account, model and permission, and is sent when the answer ends well. A question mark near the end of the answer holds it,
  and so does a request for permission, an error or a stop. `↑` takes it back, and in an empty box brings back what
  you said before. `/` lists the commands.
- **New: settings (`,`) and help (`?`).** The help, the bottom line and the keys come from one table.
- Find (`ctrl k`) also does things: a chat with a chosen account, a preset, settings. Lines with the same name say what tells them apart.
- Accounts appear at once with the numbers they gave last, and say how old those are. Agents that are not installed are listed with how to get them.
- After a sign-in the screen says whether it worked, and what to press when it did not.
- Leaving with words you have not sent asks once, in the bottom line. `/new` keeps what you had begun to write on the first page. A text of any length can be pasted.
- One more account counts only once it is signed in, and its name is taken while you sign in. A sign-in you leave gives the name back. When OpenFactory is closed
  in between, the next start looks whether it worked. An account or a preset can't have the name of an agent, like `codex`.
- What you stop no longer counts as failed.
- Giving work names a reviewer only when it is settled. With several, one that nobody chose says "whoever is free when it starts".
- `Esc` on the page of all factories now leads to the first page. `q` still leaves.
- **New: a Usage page** (`s`, or `openfactory usage`). How much of every plan is used now and when it starts again, with what needs a look first. When a limit will be
  used up before that, an estimate says when. Below stand the tokens of 7 or 30 days, by account, model and project, and how the work of each account ended.
- **New tokens and tokens from the cache stand apart.** Before, one number held both, and most of it was the cache.
- `openfactory usage --days 30` shows a month. `--json` keeps its fields and adds the new ones.
- The first count after this update goes over the history again, now for 60 days. The page shows what it has so far while it runs.
- The page of the setup report names who makes OpenFactory. The links to Agently in the README can be counted, and the download opens its page.

## 1.16.0

- **New: use your team in every project.** `openfactory save <name>` keeps the roles, workflows, extensions, departments and limits of a project, and
  `openfactory setup --from <name>` starts another one with them. `--from ../other-project` takes them straight from a folder.
- **New: watch an agent work.** An open task shows what Claude Code or Codex reads, runs and changes, while it does it.
- **New: talk to the agent of a task** (`t`, or `run --on <id> --say "..."`), once it has stopped. It goes on in its own session. A question gets an answer and
  moves nothing. A change goes on along the workflow, so it is reviewed again. Nothing can reach an agent while it works, and the screen says so.
- **New: one page for your decision.** The way so far with who did each step, what happened, the files, and what the review said is open. `Enter` has your own agent
  do the step, `b` sends the work back, `d` shows the change line by line. OpenFactory still never merges.
- **New: choose which AI works for each role,** on the Setup page. It is suggested when you give work, and `run` uses it. `--with` and `--review-with` still win.
- **`run` says who does each role before it starts,** and keeps that with the task. When you name nobody and have two accounts, another one reviews than the one that
  builds. Before, one account did both. An agent that is not signed in, or whose plan is nearly used up, is left out of that choice.
- When an agent stops because of its plan or an error, the task says the reason it gave.

## 1.15.0

- **New: the screen says when a newer version is out.** `u` installs it and opens the new one in its place. `openfactory update` does the same from the terminal.
  It reads the public list of versions through `git` and `npm`, and says nothing about you. `OPENFACTORY_NO_UPDATE_CHECK=1` turns the look off.

## 1.14.0

- **New: set up a factory in any folder, from the screen** (`n`). A folder that is not there yet becomes a new project. Then one of your accounts fits it to the
  project in a chat, right there.
- **New: hand any open point to a chat** (`c` on an open line): a rule that doesn't hold, a number past its limit, a question for you. You see the words first.
- **New: statistics for your accounts.** Tokens by day and by model, every account side by side, this week against the one before. On the accounts page, or as
  `openfactory usage`. Claude Code's come from its own records on this computer, only the counts are taken. Codex says its own.
- **Codex says its limits live now**, every five minutes, also before its first piece of work. That uses nothing of your plan.
- **New: `ctrl k` finds everything** by a few letters: chats, factories, tasks, accounts, and what waits for you.
- **New: allow what an agent asks for, in the chat.** When Claude Code wants to run something it may not, the chat shows exactly what. `y` allows that and nothing
  wider, in that chat only. `ctrl b` lets it work by itself, as it does when you give it work. Before, it could only stop there.
- **When a plan is almost used up, the chat asks** and offers the two accounts with the most room. One key moves the chat, with everything said so far. Nothing
  moves by itself.
- The Setup page shows the six building blocks with what is in them, and the team.
- An open task shows which files it changed. A new chat can start in another folder.

## 1.13.0

- **New: chats stay inside the screen** (`t`). Talk to Claude Code, Codex, Grok Build, OpenCode or Antigravity CLI, see what each one did and changed, and go on
  later. Change the model (`ctrl o` or `/model`) or the account (`ctrl s`) between two messages. Another account gets a copy of what was said.
- **New: an accounts page that tracks.** How much of each limit is used, when it starts again and how it went over time. Sign in again, or take an account away.
- **New look, with a menu at the side.** The arrows lead everywhere: left goes out, right goes in. Text fields have a real cursor.
- Delete a chat, or take a factory off the screen, with `x` twice. The project and its files stay, and `p` brings a factory back.
- New guide for Antigravity CLI. Grok Build and Antigravity follow their own docs, we have not signed in with them ourselves.
- `Esc` answers at once. It took half a second.

## 1.12.0

- **New: the whole way runs inside the screen.** Set up a factory, give work (`n`), follow each step, answer questions, send work on or back, stop it. Tasks are
  read every two seconds, and go on when the screen is closed. [Which keys](docs/good-to-know.md#everything-from-one-screen)
- **New: your accounts in one place** (`c`), as many as you like of each kind. For Claude Code and Codex: the plan, how much is left, when it starts again, and
  which one does the work. It needs no factory: `openfactory accounts`. Grok Build and Gemini CLI sign in and chat, OpenCode chats. Each agent signs in by itself; no password or key is ever read.
- **New: open a chat** (`t`) with the account and the model you choose.
- `setup --json` and `new --json` now set up, and say which files are new and how many rows hold. `--json` alone still only checks.
- Codex is found inside the ChatGPT app for Mac too.

## 1.11.0

- **New: every line on the screen opens.** Choose it with the arrows, press Enter, and it says what it is, why it matters and what to do. An open point of
  the setup, a number past its limit or a question for you can go to your own agent with one key, and you see the words first.
  [How](docs/good-to-know.md#open-a-line-and-hand-it-on)
- **New look inside.** Large numbers, this week against the one before, a mark where each limit is, and a count on each tab that wants a look.
- The arrows up and down now choose a line. `Esc` leads back, and to all factories.
- Fixed: in terminals with 256 colours the dark ground turned blue.

## 1.10.1

- The screen is calmer. The opening is the builder at the belt again, and inside there are only the facts: no characters, no boxes, and nothing said
  twice. What could not be read stands first on its page.

## 1.10.0

- **New: `openfactory run "..." --workflow feature` follows a whole workflow,** with a fresh agent for each step, back to building when a review finds
  something, until a person is needed. It never merges or goes live by itself. [How](docs/run.md#follow-a-whole-workflow)
- **A new software factory knows what it builds on, and starts with numbers.** Pages for the check, for where it runs and for the design rules, used
  by the workflows. Two first limits are counted from Git, with no job to write. [How](docs/good-to-know.md#watch-your-own-numbers)
- **The software factory goes all the way to live.** A feature and a bug end when they were seen working where people use them. New pages: stop harm
  now, and change something large in waves. A feature that takes days has rules of its own: a real try on the first day, one owner, no early dates.
- **New: work that isn't in Git counts too.** A team keeps a list of what it finished, and `pace` and the screen read it.
  [How](docs/good-to-know.md#count-work-that-isnt-in-git)
- `openfactory add seo` puts an SEO department next to your team: four roles, two workflows, and a standard of its own. New, and not yet
  tried on real pages.
- **New: extensions.** A page in `factory/extensions/` for each service, rule or check your work builds on, with the names of the secrets it needs
  and whether a person decides first. Roles say what they reach, steps say what they use, and the check holds them to it, whatever the work is.
  [How](docs/factory.md#an-extension)
- Fixed: a factory with Windows line endings was broken on every page, and a comment inside a list hid what came after it.
- **New: the crew.** Five small workers open the factory with you and stand on every page. What they do and say follows from what is true there: they
  worry when a number is past its limit, and sleep when nobody works.
- **New: departments.** `factory/departments/<name>/` holds another team with its own roles, workflows and standard, and may use what the main one has.
  [How](docs/factory.md#departments)
- **New: a factory can bring its own standard.** `"standard"` in `factory.json` picks from the nine rows and adds others, so a team that ships no code
  is held to what matters there. Without it nothing changes. [How](docs/factory.md#a-standard-of-its-own)
- **New: live factories find their own way onto the screen.** A project where Claude Code is open joins the list, from every account and every
  worktree. Running ones come first, the others stand under "Not running now". Press `x` twice to hide one.
- **New: a number can say it rests on too few cases,** with `"enough": false`. It is shown, and never counts as fine.
- **New: goals for big pieces of work.** A file in the folder you name as `goals` keeps what is live today, every real try, every change to the plan, every hold and
  every date. `openfactory goals` and the screen say what is off: a day without a real try, a hold past its end, a date given too early.
- The claim is the open standard for AI factories. The software factory is the first one.

## 1.9.0

- **New: a screen for all your factories.** `openfactory` in a terminal opens it: what shipped, how fast, who is at work and what waits for you, with
  the reasons when a factory needs a look. Enter adds the project you are in. An agent, which has no terminal, still gets the check.
- **New: `pace`** says what landed, how long it took and how much was repair, 7 days against the 7 before. From Git alone.
- To see what works in one project from a terminal, name the folder: `openfactory .`

## 1.8.0

- **New: your own team.** A setup now makes `factory/`: one page for each role, and one for each kind of work with its steps, who does each, when it
  goes where and where a person decides. Change them, add to them or take them out. [How](docs/factory.md).
- **The check reads it.** It finds steps that lead nowhere, roles that don't exist, an agent's own file that says something else, and any way
  through a workflow on which nobody else reads the change.
- **`setup` adds what a new role needs.** Run it again after adding one. It still changes no file that is there.
- `factory/` takes the place of `docs/roles.md` and `docs/workflows/` in new setups. A project that has those keeps them, and they still count.

## 1.7.0

- **New: rules of your own.** Under `expects` in `.openfactory.json`, a team adds what it expects on top of the standard. Each becomes a row of
  the check, marked as the team's own. [How](STANDARD.md#expecting-more-than-the-standard).
- **A factory is now a configuration.** The roles, the workflows and the nine rows for software live in
  [`factories/software/`](factories/software/factory.json) instead of in the code. A setup makes the same files as before.
- **Fixed in `run`:** a review could count although the reviewer had changed a file, when that happened in the same second Git last looked.
- **Fixed:** a very long text in the settings could make the audit hang, and comparing with an earlier result no longer calls a removed rule a fix.

## 1.6.0

- **New: `run` gives a task to an agent.** It works in a worktree of its own and leaves a handover. Another agent goes on where it stopped, or
  reviews the change in a fresh session. Works with Claude Code and Codex as they are, and with any command line agent you list.
  [How, and what to know first](docs/run.md).

## 1.5.0

- **A project with instructions of its own gets the three roles too,** unless it has agent files already. Its own rules win: where a person
  merges, a person keeps merging.
- **New in the audit:** it says when a reviewer in Claude Code has the tools to edit what it reviews. Worth a look; it fails nothing.

## 1.4.0

- **Three roles in every new setup:** lead, builder and reviewer. `docs/roles.md` says what each does and never does, for every agent. In Claude
  Code, files in `.claude/agents/` also take the editing tools from the lead and the reviewer. Both keep a shell, so there "edits nothing" is a
  rule, as all of it is in Codex. A project with instructions of its own keeps its files and gets none of these.
- **New check:** in Claude Code, `disallowedTools: Bash(git push*)` takes away the whole shell, not that one command. The audit now says so.

## 1.3.0

- **New: `openfactory watch`** compares your own numbers with your own limits, such as how long a check may take. Your job writes the numbers
  to a file, the limits stand in `.openfactory.json`, and it exits 1 when one needs a look. A number nobody measured, or an old one, never
  counts as fine. It runs nothing and sends nothing. [How to use it](docs/good-to-know.md#watch-your-own-numbers).

## 1.2.3

- A shorter README, which says first that this works with any model and any coding agent. The details moved to
  [Good to know](docs/good-to-know.md).
- A project started from an empty folder without a network also writes down what needs protecting.

## 1.2.2

- The way of working fits any kind of software: a project names what it protects under "Security", and changes to that get two reviewers. The
  list of areas that stood there before fitted some products and not others.
- The workflow pages say who merges, as `AGENTS.md` does.

## 1.2.1

- **`setup` and `new` put the building blocks in place themselves,** before the agent does anything: `AGENTS.md`, the file that points Claude
  Code to it, `.gitignore` and a CI job that runs the tests. Until now the agent wrote all of them, so one that stopped halfway left nothing.
- Four workflows come with it, one page each: build a feature, fix a bug, review a change, upkeep. They are yours to change and add to.
- They only make new files. `setup --plan` shows them and writes none.
- The way of working they bring: one agent leads, one task has one session, parts of a feature join at once, a second agent reviews, and **the
  agent merges by itself** once the check is green and the review has nothing open. People decide the risky things.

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
