// The one way the tests wait for something that will come: look often, go on at once when it is there, and give up late, for a busy computer takes
// many times as long. A fixed time is only for showing that nothing comes, or for letting a guard of the product pass.
import assert from 'node:assert/strict';

const LATE_MS = 60_000;

/** Gives what `look` finds as soon as that is something. `what` says what never came, as words or as a function that makes them. */
export async function waitFor(look, what = look) {
  const from = performance.now();
  for (;;) {
    const found = await look();
    if (found) return found;
    if (performance.now() - from > LATE_MS) assert.fail(`never saw ${typeof what === 'function' && what !== look ? what() : what}`);
    await new Promise((r) => setTimeout(r, 20));
  }
}

/** The same for a promise that will settle. */
export async function settled(promise, what) {
  let over = false;
  promise.then(() => { over = true; }, () => { over = true; });
  await waitFor(() => over, what);
  return promise;
}
