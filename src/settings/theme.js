/**
 * Vanilla JS + DOM theme resolution/persistence utilities for the
 * dark-mode toggle feature (SPEC-01). All DOM-adjacent dependencies
 * (storage, matchMedia, the element to apply the theme to) are passed in
 * as parameters rather than read from globals, so this module stays
 * unit-testable under plain `node --test` with no jsdom.
 */

export const THEME_STORAGE_KEY = "theme";
const DARK_MEDIA_QUERY = "(prefers-color-scheme: dark)";
const ALLOWED_THEMES = new Set(["light", "dark"]);

/** Strict allowlist check — never trust a raw stored/queried value. */
export function isValidTheme(value) {
  return typeof value === "string" && ALLOWED_THEMES.has(value);
}

/**
 * Reads and validates a persisted theme from an injected storage-like
 * object (`{ getItem, setItem }` shape — e.g. `localStorage`, or a stub).
 * Never throws: a missing storage, a throwing storage, or a value outside
 * the allowlist all resolve to `null` (AC-6, AC-9).
 */
export function readStoredTheme(storage, key = THEME_STORAGE_KEY) {
  if (!storage || typeof storage.getItem !== "function") {
    return null;
  }
  try {
    const raw = storage.getItem(key);
    return isValidTheme(raw) ? raw : null;
  } catch {
    // Corrupted/blocked storage (e.g. SecurityError) degrades to "absent".
    return null;
  }
}

/**
 * Persists a validated theme value to the injected storage. Swallows any
 * thrown error (e.g. SecurityError/QuotaExceededError) so the caller can
 * keep theming the current session even when the write fails (AC-4, AC-9).
 * Returns true on a successful write, false otherwise.
 */
export function persistTheme(storage, theme, key = THEME_STORAGE_KEY) {
  if (!isValidTheme(theme)) {
    return false;
  }
  if (!storage || typeof storage.setItem !== "function") {
    return false;
  }
  try {
    storage.setItem(key, theme);
    return true;
  } catch {
    return false;
  }
}

/**
 * Reads the current OS-level `prefers-color-scheme` value via an injected
 * `matchMedia`-like function (not the global `window.matchMedia`). Falls
 * back to "light" if `matchMedia` is missing/throws/returns nothing usable.
 */
export function getSystemTheme(matchMedia) {
  if (typeof matchMedia !== "function") {
    return "light";
  }
  try {
    const mql = matchMedia(DARK_MEDIA_QUERY);
    return mql && mql.matches ? "dark" : "light";
  } catch {
    return "light";
  }
}

/**
 * Subscribes to runtime OS `prefers-color-scheme` changes via the media
 * query's `change` event (AC-10). Returns an unsubscribe function. If the
 * injected `matchMedia` is unusable, returns a no-op unsubscribe instead
 * of throwing.
 */
export function watchSystemTheme(matchMedia, onChange) {
  if (typeof matchMedia !== "function" || typeof onChange !== "function") {
    return () => {};
  }
  try {
    const mql = matchMedia(DARK_MEDIA_QUERY);
    if (!mql || typeof mql.addEventListener !== "function") {
      return () => {};
    }
    const listener = (event) => {
      onChange(event && event.matches ? "dark" : "light");
    };
    mql.addEventListener("change", listener);
    return () => {
      if (typeof mql.removeEventListener === "function") {
        mql.removeEventListener("change", listener);
      }
    };
  } catch {
    return () => {};
  }
}

/**
 * Resolves the theme that should be applied on load: a valid persisted
 * preference wins over the OS default (AC-5); with no valid persisted
 * value, falls back to the OS `prefers-color-scheme` default (AC-1, AC-6).
 */
export function resolveTheme(storage, matchMedia, key = THEME_STORAGE_KEY) {
  const stored = readStoredTheme(storage, key);
  return stored ?? getSystemTheme(matchMedia);
}

/**
 * Applies a validated theme to an injected root element by toggling a
 * `data-theme` attribute and a `light`/`dark` class — never interpolates
 * the raw/untrusted value, only ever the allowlisted `theme` argument.
 */
export function applyTheme(rootElement, theme) {
  if (!isValidTheme(theme) || !rootElement) {
    return;
  }
  if (typeof rootElement.setAttribute === "function") {
    rootElement.setAttribute("data-theme", theme);
  }
  if (rootElement.classList && typeof rootElement.classList.add === "function") {
    const other = theme === "dark" ? "light" : "dark";
    rootElement.classList.add(theme);
    if (typeof rootElement.classList.remove === "function") {
      rootElement.classList.remove(other);
    }
  }
}
