**OpenFactory is the open standard for building software with AI agents, and the tool that tests a project against it.**
If a person gave you this link to set up their project, this is all it takes:

1. **Audit.** In the project's top folder: `npx --yes @agentlylabs/openfactory@1.1.0`. It only reads. It runs none of the project's code,
   writes nothing in the project and sends nothing. The package has no dependencies and no install scripts. npm itself follows
   a project's own `.npmrc`: in a project you don't trust, run it from another folder and add the project's path.
2. **Read the steps** right after it: `npx --yes @agentlylabs/openfactory@1.1.0 guide` prints them. They are
   [steps/setup.md](https://github.com/AgentlyLabs/openfactory/blob/v1.1.0/steps/setup.md).
3. **Show the person the result and your proposal in one message:** every file you would add or change, by name. Then wait. Write
   nothing until they say yes to those files.
4. **Build it,** and finish by running the audit again.

The project is the folder the person has open, and this repo is only read. An existing setup, code without one and an empty
folder each have their own steps, so start with the audit in all three. Without Node 18 or newer, read
[STANDARD.md](https://github.com/AgentlyLabs/openfactory/blob/v1.1.0/STANDARD.md) and the steps, and test each row by reading.
