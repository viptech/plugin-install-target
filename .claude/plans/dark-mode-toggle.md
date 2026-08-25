# Development Plan — Dark-mode toggle on the settings screen

**Execution mode:** multi-agent

## Context

`docs/specs/settings/SPEC-01-dark-mode-toggle.md` (status: ready, all open
questions closed) defines a hypothetical greenfield dark-mode toggle
feature for the settings screen. The project currently has no UI and no
theming — `src/greet.js` is the only application code — so this is a
from-scratch feature built purely to give the SDD rehearsal workflow
(`spec-creator` → `implementation-planner` → `run-plan` → `implementer` →
`plan-verifier`/`architecture-reviewer`) a small, realistic target.

Outcome: a vanilla JS + DOM theme module and toggle control that (a)
resolves the initial theme from a persisted, allowlist-validated
preference or else the OS `prefers-color-scheme` default, (b) applies and
persists the user's explicit choice on toggle, (c) tracks OS preference
changes only while no explicit choice exists, and (d) is keyboard-operable
and screen-reader accessible — all covered by `node --test` tests with no
new runtime or dev dependencies (no jsdom).

## Modules involved

- `src/settings/` (new) — `theme.js` + `theme.test.js`, and
  `darkModeToggle.js` + `darkModeToggle.test.js`, following the existing
  `src/greet.js` / `src/greet.test.js` side-by-side pattern.

No other module in this repo is touched (`src/greet.js` stays as-is).

## Constraints

- Plain ESM JavaScript, no build step; source and its test live side by
  side under `src/` (`foo.js` / `foo.test.js`) — `CLAUDE.md` (project),
  "Conventions" section.
- Test runtime is Node's built-in `node --test`; no external test
  framework, "keep it that way so the SDD workflow rehearsal has nothing
  exotic to trip over" — `CLAUDE.md` (project), "Conventions" section.
  This repo has no jsdom or other DOM-shim dependency (`package.json` has
  zero `dependencies`/`devDependencies`), and per the confirmed decision
  above none is to be added.
- This repo deliberately carries no local `spec-creator`,
  `implementation-planner`, `implementer`, `plan-verifier`, `run-plan`,
  `researcher`, or `architecture-reviewer` — those must come from the
  installed `sdd-engineering` plugin, not from local `.claude/agents/` or
  `.claude/skills/` — `CLAUDE.md` (project), top section.
- Spec constraint: vanilla JS + DOM (`EventTarget`/native DOM APIs), no UI
  framework — SPEC-01, "Non-functional requirements".
- Spec constraint (confirmed decision, not in original spec text): all DOM
  dependencies (storage, `matchMedia`, `document`/target element) must be
  passed into the module's functions as parameters (dependency injection)
  rather than referenced via the global `window`/`document`/`localStorage`
  — this is what makes `theme.js` unit-testable under plain `node --test`
  without jsdom.
- Spec non-goals — must NOT be implemented: cross-tab sync, server-side
  sync, a third "auto"/"follow system" persisted state, debouncing/
  throttling of toggle activations — SPEC-01, "Non-goals".
- Untrusted-input handling: the persisted theme value must be validated
  against a strict allowlist (`"light" | "dark"`) on every read; anything
  else is treated as absent; never interpolate the raw stored string into
  a class name, inline style, or DOM content — SPEC-01, "Untrusted
  inputs".
- Storage reads/writes must be wrapped in error handling so a thrown
  `SecurityError`/`QuotaExceededError` degrades to session-only theming
  without an unhandled throw — SPEC-01, AC-9 and "Untrusted inputs".
- No root or module `INSIGHTS.md` exists in this repo at planning time —
  nothing to cite or contradict there.

## Skills the implementer will use

None of this repo's own `.claude/` (there is only `.claude/settings.json`,
no local skills/agents — verified during Step 1). Any skills used during
implementation (e.g. TDD workflow, vanilla-JS/DOM patterns) will come
solely from the installed `sdd-engineering` plugin's `implementer` agent,
per this project's explicit design as an install-target with no local
copies. The implementer should NOT reach for any React/UI-framework or
DOM-testing-library skill — the spec and the constraints above rule out
both a framework and a jsdom-based test setup.

## Ordered steps

All work lands in a new `src/settings/` directory, mirroring
`src/greet.js` / `src/greet.test.js`.

1. **T1 — theme-storage read/validate/fallback utility** (`AC-6` →
   `src/settings/theme.js`, tested in `src/settings/theme.test.js`).
   Implement a function (e.g. `readStoredTheme(storage)`) that reads a raw
   value from an injected storage-like object (`{ getItem, setItem }`
   shape, not global `localStorage`), validates it against the
   `"light" | "dark"` allowlist, and returns `null`/undefined-equivalent
   for anything missing, corrupted, or not in the allowlist — never
   throws.

2. **T2 — OS `prefers-color-scheme` detection with change listener**
   (`AC-1`, `AC-10` → `src/settings/theme.js`, tested in
   `src/settings/theme.test.js`). Implement a function that takes an
   injected `matchMedia`-like function (not global `window.matchMedia`)
   and returns the current OS-preferred theme (`"light"` or `"dark"`),
   plus a way to subscribe to runtime changes (e.g. accepting a callback
   and returning an unsubscribe function) via the media query's
   `change` event.

3. **T3 — theme persistence on toggle change** (`AC-4` →
   `src/settings/theme.js`, tested in `src/settings/theme.test.js`).
   Implement a function (e.g. `persistTheme(storage, theme)`) that writes
   the validated theme value to the injected storage, wrapped so a thrown
   `SecurityError`/`QuotaExceededError` is caught and swallowed (session
   theming continues even if the write fails) — covers `AC-9` together
   with T6.

4. **T4 — theme resolution/application on load** (`AC-5` →
   `src/settings/theme.js`, tested in `src/settings/theme.test.js`).
   Implement a function that combines T1 + T2: prefer a valid persisted
   value over the OS default; if no persisted value exists, use the OS
   `prefers-color-scheme` result. Implement theme *application* (e.g.
   toggling a class or attribute on an injected root element) as a
   separate, narrow function so it stays framework-free and easy to unit
   test by inspecting the injected element/object rather than a real
   `document`.

5. **T5 — toggle UI control** (`AC-2`, `AC-3`, `AC-7`, `AC-8` →
   `src/settings/darkModeToggle.js`, tested in
   `src/settings/darkModeToggle.test.js`). Build the control using native
   DOM APIs (`EventTarget`/element creation) but keep the target element
   and any DOM factory injectable so tests can pass in a lightweight
   hand-written stub (an object exposing just the properties/methods the
   code touches: `addEventListener`, `setAttribute`, `getAttribute`,
   `dispatchEvent`, class-list-equivalent) instead of pulling in jsdom.
   Cover: pointer activation, keyboard activation on Enter/Space,
   accessible name, and `aria-checked` reflecting current state on every
   change (immediate, same-interaction — no reload).

6. **T6 — storage-unavailable / corrupted-value error handling**
   (`AC-6`, `AC-9` → `src/settings/theme.js`, tested in
   `src/settings/theme.test.js`). Add/verify try/catch wrapping around
   every storage read and write path from T1/T3/T4 so a throwing storage
   object never produces an unhandled exception — the toggle must still
   work for the current session, just without persistence. Add explicit
   test cases for a storage object whose `getItem`/`setItem` throw, and
   for corrupted stored values (`"blue"`, `null`, malformed values) to
   confirm the OS-default fallback path (ties back to T1/T4).

7. Wire T1–T4 (`theme.js`) and T5 (`darkModeToggle.js`) together only at
   the level the spec requires: `darkModeToggle.js` calls into
   `theme.js`'s persistence/resolution functions on activation, but the
   two files stay independently testable per the two test files named in
   the spec's task table.

8. No FOUC-avoidance wiring into an actual HTML page is required by this
   plan — the spec's NFR about pre-paint theme resolution is a concern
   for how a future consuming page would call `theme.js` on load; there
   is no HTML entry point in this repo to wire it into, so this plan
   covers only the theme-resolution function itself (T4), not a live
   page integration. Flag this explicitly as an assumption in the
   implementer's summary rather than inventing an HTML page.

## Test plan

Per `CLAUDE.md` (project) and `package.json`, the project's test command
is:

```sh
npm test
```

which runs `node --test` (Node's built-in test runner, picking up
`*.test.js` files, including the new `src/settings/theme.test.js` and
`src/settings/darkModeToggle.test.js`, alongside the existing
`src/greet.test.js`).

A pass means: `npm test` exits 0, with visible `# pass` counts covering
all `test(...)` blocks in both new files and no `# fail` entries. Every
AC referenced in the Tasks table (AC-1 through AC-10) should have at
least one corresponding assertion across `theme.test.js` /
`darkModeToggle.test.js`.

No separate `TESTING.md` or test-docs file exists in this repo — the
command above is derived directly from `CLAUDE.md` and `package.json`,
per Step 1.4's instruction to say so rather than guess when no dedicated
doc exists.

## Out of scope

Architecture review and security review are NOT part of this plan or the
implementer's job — per the confirmed multi-agent execution mode, those
are handled by the `plan-verifier`/`architecture-reviewer` loop invoked
through `run-plan` after `implementer` finishes, up to 3 review/fix
rounds. Updating `docs/specs/settings/SPEC-01-dark-mode-toggle.md`'s
status field (e.g. to "planned") is also out of scope for this plan and
for the `implementation-planner` role generally — the user has confirmed
they will do that themselves.
