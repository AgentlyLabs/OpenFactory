# Review a change

**Starts when** a change is ready to merge, and only then: once for the whole feature, not for each part.

**Done means** every finding that breaks something is fixed or answered with a reason, by someone other than its author.

1. **A fresh session reads it,** one that didn't write it. It gets the change, what it should do, and `AGENTS.md`.
2. **It looks for what breaks:** wrong results, lost data, open doors, other code that relied on the old way, a test that would pass without
   the change. Each finding names the line and a case where it fails. No style.
3. **Check each finding** in the code before acting on it. Some are wrong.
4. **Fix the cause,** then have the fixes read once more. Two rounds at most: still finding problems of the same kind means the design is wrong.

**How much:** one reviewer for most changes, two for a change to what "Security" in `AGENTS.md` protects.

**A person comes in** when the reviewer and the author can't settle it.
