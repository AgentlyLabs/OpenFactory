// The rows of STANDARD.md, in its order. test/standard.test.mjs keeps the two the same.
export const ROWS = [
  ['find', 'upkeep', 'Upkeep runs on a schedule and finds its own work'],
  ['find', 'tools', 'The agent sees what the team sees'],
  ['build', 'principles', 'Product, design and security principles are in the repo'],
  ['build', 'instructions', 'The instructions are true, and give goals'],
  ['build', 'safety', 'Safe actions run without a click, risky ones stop'],
  ['build', 'fresh-copy', 'A fresh copy installs and passes'],
  ['check', 'self-check', 'The agent can test its own work from end to end'],
  ['check', 'second-review', 'A second agent reviews every change'],
  ['ship', 'merge', "An agent follows a change to the end, and people's rules decide the merge"],
].map(([station, id, title]) => ({ station, id, title }));
