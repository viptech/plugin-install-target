## plugin-install-target

Minimal standalone project. Its only job is to be an **install/update/
rollback rehearsal target** for the `sdd-engineering` plugin published from
the `dev-digest-ai-marketplace` marketplace (see
`dev-digest/docs/specs/marketplace-extraction/architecture.md`, lab step 10
of L08's hands-on lab).

It deliberately carries **no local copies** of `spec-creator`,
`implementation-planner`, `implementer`, `plan-verifier`, `run-plan`,
`researcher`, or `architecture-reviewer` — any of those showing up in a
trace/telemetry capture here must have come from the installed plugin, not
from `.claude/agents/` or `.claude/skills/` in this repo.

## Commands

```sh
npm install   # no dependencies yet, but keeps the lifecycle real
npm test      # node --test src/
```

## Conventions

- Plain ESM JavaScript, no build step.
- Source and its test live side by side under `src/` (`foo.js` / `foo.test.js`).
- Runtime: Node.js built-in test runner (`node --test`), no external test
  framework — keep it that way so the SDD workflow rehearsal has nothing
  exotic to trip over.
