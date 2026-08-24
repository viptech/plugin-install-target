# plugin-install-target

A minimal, standalone Node.js project used as the **install target** for
rehearsing `dev-digest-ai-marketplace`'s `sdd-engineering` plugin:
install → run the SDD workflow → update to 1.1.0 → roll back to 1.0.0 via
the stable channel.

It has its own instructions (`CLAUDE.md`) and its own test command
(`npm test`), and intentionally ships none of the SDD agents/skills so a
trace can prove which behavior actually came from the installed plugin.

## Setup

```sh
npm install
npm test
```
