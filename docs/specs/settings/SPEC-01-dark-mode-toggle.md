# Spec: Dark-mode toggle on the settings screen
Spec ID: SPEC-01
Status: planned
Supersedes: none

## Problem and user

The project currently has no UI, no settings screen, and no theming at all
(`src/greet.js` is the only application code). This spec defines a
**hypothetical greenfield feature**, per explicit instruction, to give the
SDD rehearsal workflow (`spec-creator` → `implementation-planner` →
`run-plan` → `implementer` → `plan-verifier`/`architecture-reviewer`) a
small, realistic feature to work against.

User: any end user of the (hypothetical) application who opens the
settings screen and wants the interface to render in a dark color scheme,
either because they prefer it or because their OS is set to dark mode.

## Goals / Non-goals

Goals:
- Add a dark-mode toggle control on the settings screen.
- Apply the selected theme (light/dark) to the whole page/app immediately
  on toggle.
- Persist the user's explicit choice across sessions.
- Default to the OS-level `prefers-color-scheme` setting when the user has
  not made an explicit choice yet.
- Make the toggle keyboard-operable and screen-reader accessible.

Non-goals:
- Custom/branded themes beyond light and dark.
- Per-component theme overrides or user-defined color customization.
- Server-side/account-level sync of theme preference across devices —
  persistence is client-side only (`localStorage` or equivalent).
- Cross-tab live sync of theme changes — each open tab/window resolves its
  own theme independently on load; a change in one tab does not push to
  other already-open tabs.
- A third, explicit "follow system" toggle state — the OS-level
  `prefers-color-scheme` value is used only as the initial default before
  the user's first explicit choice (AC-1, AC-10); the toggle itself is a
  two-state light/dark control.
- Debouncing/throttling of rapid repeated toggling — each toggle
  activation is a synchronous, independent write; "last write wins" is
  sufficient (see Edge cases).

## User stories

- As a user, I want a dark-mode toggle on the settings screen so I can
  switch the interface to dark colors.
- As a user, I want my theme choice remembered the next time I open the
  app, so I don't have to re-toggle it every session.
- As a user whose OS is set to dark mode, I want the app to start in dark
  mode by default before I've made an explicit choice.
- As a keyboard/screen-reader user, I want the toggle to be operable and
  clearly announce its current state.

## Acceptance criteria (EARS)

- AC-1: WHEN the user opens the settings screen for the first time with no
  stored theme preference, the system shall apply the theme matching the
  OS-level `prefers-color-scheme` setting.
- AC-2: WHEN the user activates the dark-mode toggle, the system shall
  switch the applied theme to dark within the same interaction (no page
  reload required).
- AC-3: WHEN the user deactivates the dark-mode toggle, the system shall
  switch the applied theme back to light within the same interaction.
- AC-4: WHEN the user changes the toggle, the system shall persist the
  selected theme value ("light" or "dark") to client-side storage.
- AC-5: WHEN the settings screen (or app) loads and a persisted theme
  preference exists, the system shall apply that stored preference instead
  of the OS-level default.
- AC-6: IF the persisted theme value is missing, corrupted, or not one of
  the allowed values ("light", "dark"), THEN the system shall fall back to
  the OS-level `prefers-color-scheme` default and shall not throw an
  unhandled error.
- AC-7: WHILE the toggle has keyboard focus, the system shall allow
  activation via the Enter or Space key.
- AC-8: The system shall expose the toggle's current state via an
  accessible name and an `aria-checked` (or equivalent) attribute, so
  assistive technology announces the current theme state correctly.
- AC-9: IF client-side storage is unavailable (e.g., disabled or blocked by
  the browser), THEN the system shall still allow toggling the theme for
  the current session without persisting it, and shall not throw an
  unhandled error.
- AC-10: IF the OS-level `prefers-color-scheme` preference changes while no
  explicit user choice has been persisted, THEN the system shall update the
  applied theme to match the new OS preference.

## Edge cases

- No stored preference and the environment has no `prefers-color-scheme`
  support → falls back to light. Mapped to AC-6.
- Persisted value is corrupted/unexpected (e.g. `"blue"`, `null`, invalid
  JSON) → mapped to AC-6.
- Client-side storage disabled or throws on read/write (private browsing,
  blocked storage) → mapped to AC-9.
- OS-level scheme changes at runtime while the user has an explicit saved
  preference → the explicit preference must win, no override. Mapped to
  AC-5/AC-10 (AC-10 only applies "while no explicit user choice has been
  persisted").
- Rapid repeated toggling → each activation is a synchronous, independent
  write; the last state is the one applied and persisted (no debouncing —
  see Non-goals). No flicker or out-of-order write of a stale intermediate
  state is expected since each write completes synchronously before the
  next activation can occur.
- Multiple browser tabs open, theme changed in one → other open tabs are
  not required to live-sync (see Non-goals); each tab resolves its own
  theme independently the next time it loads or reloads.

## Non-functional requirements

- Theme application on load shall avoid a visible flash of the wrong theme
  (FOUC): the resolved theme (persisted value, else OS default) shall be
  determined and applied before the settings screen's first meaningful
  paint where technically feasible.
- The toggle interaction shall visually apply the new theme within one
  rendering frame of user activation (no perceptible lag).
- The toggle shall meet WCAG 2.1 AA: sufficient color contrast in both
  light and dark states, a `switch`/`checkbox`-equivalent accessible role,
  keyboard operability (AC-7), and correct state announcement (AC-8).
- The persisted theme value read from client-side storage shall be treated
  as untrusted input: it shall be validated against a strict allowlist
  (`"light" | "dark"`) before being applied, and shall never be used to
  construct dynamic class names, inline styles, or DOM content without
  that allowlist check (see Untrusted inputs).
- The toggle component shall be implemented as vanilla JS + DOM
  (`EventTarget`/native DOM APIs), consistent with this repository's
  existing plain ESM, no-build-step convention (`src/greet.js`) — no UI
  framework (e.g. React) is introduced by this feature.

## Inputs and provenance

- User interaction with the toggle (pointer click, keyboard Enter/Space) —
  trusted, originates from in-app UI.
- OS-level `prefers-color-scheme` media query value — provided by the
  browser/OS, not directly editable through this app's UI, but not
  guaranteed stable (can change at runtime, e.g. OS switches at sunset).
- Persisted theme value read back from client-side storage (e.g.
  `localStorage`) — see Untrusted inputs below.

## Untrusted inputs

- The theme value read from client-side storage is untrusted: it can be
  edited directly by the user (devtools/extensions) or become corrupted,
  and must not be assumed to be one of the two allowed values.
- Guardrails (per AC-6, AC-9, and the NFR above):
  - Validate against a strict allowlist (`"light"`, `"dark"`) on every
    read; anything else is treated as absent and triggers the OS-default
    fallback.
  - Never interpolate the raw stored string directly into a CSS class,
    inline style, or `innerHTML`/DOM attribute — only ever branch on the
    validated, allowlisted value.
  - Wrap storage reads/writes in error handling so a thrown
    `SecurityError`/`QuotaExceededError` (storage disabled/full) degrades
    to session-only theming rather than crashing the settings screen.

## Open questions

None. All prior [NEEDS CLARIFICATION] items were resolved by explicit
user decision:
- UI stack: vanilla JS + DOM (no framework).
- Cross-tab sync: out of scope (non-goal).
- Server-side/cross-device sync: out of scope (non-goal).
- "Follow system" as a persisted third state: out of scope (OS preference
  is only the initial default) (non-goal).
- Debouncing/throttling: not required (non-goal).

## Tasks

- [ ] T1 Implement a theme-storage read/validate/fallback utility (allowlist check, OS-default fallback on invalid/missing value) → AC-6 → src/settings/theme.test.js
- [ ] T2 Implement OS `prefers-color-scheme` detection with a runtime change listener → AC-1, AC-10 → src/settings/theme.test.js
- [ ] T3 Implement theme persistence on toggle change (write validated value to client-side storage) → AC-4 → src/settings/theme.test.js
- [ ] T4 Implement theme resolution/application on load, prioritizing a valid persisted value over the OS default → AC-5 → src/settings/theme.test.js
- [ ] T5 Implement the toggle UI control: pointer + keyboard (Enter/Space) activation, accessible name, `aria-checked` state → AC-2, AC-3, AC-7, AC-8 → src/settings/darkModeToggle.test.js
- [ ] T6 Add storage-unavailable and corrupted-value error handling so no unhandled throw occurs and session-only theming still works → AC-6, AC-9 → src/settings/theme.test.js
