**OpenFactory is the open standard for building software with AI agents, and the tool that tests a project against it.**
If a person gave you this link to set up their project, this is all it takes:

1. **Audit.** In the project's top folder: `npx --yes github:AgentlyLabs/openfactory#v1.1.1`. It only reads. It runs none of the project's code,
   writes nothing in the project and sends nothing. The package has no dependencies and no install scripts. npm itself follows
   a project's own `.npmrc`: in a project you don't trust, run it from another folder and add the project's path.
2. **Read the steps** right after it: `npx --yes github:AgentlyLabs/openfactory#v1.1.1 guide` prints them. They are
   [steps/setup.md](https://github.com/AgentlyLabs/openfactory/blob/v1.1.1/steps/setup.md).
3. **Set it up, and ask nothing.** Their message is the go for the setup's own files. Leave the app's code and its tests alone, commit
   nothing, and mark what you guessed. Accounts, schedules, connected tools and anything that costs money wait for them. Only if they
   asked to see a plan first, show it and wait.
4. **Prove it and report** in one message: the audit before and after, what you added, what you couldn't check and what waits on them. Then
   ask what they want to build.

The project is the folder the person has open, and this repo is only read. An existing setup, code without one and an empty
folder each have their own steps, so start with the audit in all three. Without Node 18 or newer, read
[STANDARD.md](https://github.com/AgentlyLabs/openfactory/blob/v1.1.1/STANDARD.md) and the steps, and test each row by reading.
