# Fix a bug

**Starts when** something doesn't do what it should: a report, a failed check, an error in the logs.

**Done means** the cause is gone, a test holds it, and it was seen working where it broke.

1. **See it fail.** Reproduce it, and write a test that fails because of it. Can't be reproduced? Say what you tried, and never guess a fix.
2. **Find the cause,** not the place where it shows. Look for the same mistake elsewhere.
3. **Fix the cause** with the smallest change that removes it. Is it the second problem of this kind? Change the design that keeps
   producing it.
4. **The check and [the review](review.md),** then merge as `AGENTS.md` allows.
5. **Look where it broke** that it works now. Only then is it closed.

**When people can't work because of it:** first undo the change that caused it, or make the smallest safe repair. The full fix and its test come
right after, the same day.

**A person comes in** when the fix changes what the product promises, and for anything under "Ask first" in `AGENTS.md`.
