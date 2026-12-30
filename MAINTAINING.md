# How OpenFactory is maintained

For maintainers, and for anyone who builds on the standard and wants to know how it changes.

## Who decides
Agently maintains it. A person decides every merge, release and change to the standard. Agents do much of the work and never decide these.

## What GitHub holds for us
- Changes land on `development`: a maintainer puts the pull request into the merge queue, which is the yes to it, and the queue runs the four
  tests on the result. Nobody gets past the queue.
- `main` is what people run without naming a version. Only an admin moves it, only forward, and only to a commit whose four tests are green. That
  it is one of `development` is on us; a tag on any other commit prepares nothing on npm.
- A version tag never moves and is never deleted.
- The jobs can only read, apart from the issue the weekly one opens, and the package on npm and the release page on GitHub that
  [a version tag](.github/workflows/release.yml) makes. The job for the page may write to the repo, because GitHub has no smaller permission for
  it, so it runs none of our code. No secret is kept on GitHub. Every action is pinned to an exact commit, and
  Dependabot proposes newer ones.
- Before you start the tests of someone new, read the whole change: the tests run what is in it.

## How the standard changes
1. **It starts with a real case,** in an issue: a project where the standard was wrong, or missed what went wrong.
2. **A row needs a test a script can run,** must hold for every agent, and says what must be true, never how.
3. **We live with it first.** From here on, a new row or a stricter test runs on our own code before it is released.
4. **Nobody's green check turns red without a word.** The changelog names every verdict that can change and what to do about it. The
   template for CI pins an exact version, so a project moves when its team decides. [SPEC.md](SPEC.md#10-versions) has the rules for
   version numbers.
5. **Rows can go.** One that raises false alarms we can't fix, or never finds anything, is removed.

## Every week
[A scheduled job](.github/workflows/upkeep.yml) runs the tests and `npm run upkeep`. It opens one issue when something needs a person:
- an agent's file in `agents/` was last checked against that agent's docs more than 40 days ago,
- an answer in `.openfactory.json` is close to its 180 days,
- the tests fail on `main`.

It closes that issue once nothing is due. Closed by hand while something still is, it comes back the next Monday.

## A false alarm
It goes before everything else, because one costs more trust than ten true findings earn. First a test with the smallest project that
shows it, then the fix, then a release.

## A release
1. The tests pass on Linux and Windows with Node 18 and 22, and on a Mac.
2. The audit runs on a dozen real public projects, read only. Every ✗ that is new is checked by hand.
3. When the steps changed: a whole setup with each agent the README's table marks "Yes", in a new session.
4. The changelog says what changes for a user. The exact version in the block for agents, the steps and the CI
   template moves with it. `node scripts/release-notes.mjs` shows the text the release page will get.
5. A maintainer says yes, then: `main` moves to that commit of `development`, and the tag goes on it. The tag prepares the package on npm,
   and it is public once a maintainer approves it there. The release page on GitHub is public right after the package is prepared, with the
   version's part of the changelog; without that part nothing is published. A version with a harmful fault is marked as deprecated with the
   reason, never removed.
