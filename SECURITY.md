# Security

People run OpenFactory because of a link, so a fault that lets it write, connect, start a program or show a key is urgent.

**Report it in private:** [open a security report](https://github.com/AgentlyLabs/openfactory/security/advisories/new). Please don't open a
public issue for it. Send the smallest project that shows the fault.

What counts:
- the audit runs any of a project's code, writes anything, uses the network or reads outside the folder,
- it prints a key it should have hidden,
- a text in a project makes the audit's own output tell an agent to do something harmful,
- the steps lead an agent to change your app's code, or to do what should wait for your yes.

What doesn't: a project that fools its own audit into a pass.

Fixes go into the newest version, so use that one.

[What holds each promise, and the test behind it](docs/how-it-works.md#why-it-is-safe-to-run).
