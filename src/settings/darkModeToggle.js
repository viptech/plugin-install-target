/**
 * Dark-mode toggle UI control (SPEC-01, T5). Built with native DOM APIs
 * (EventTarget-style `addEventListener`, element attributes) but every
 * DOM-adjacent dependency — the element factory (`document`-like),
 * storage, `matchMedia`, and the root element the theme is applied to —
 * is injected, so this stays testable with a hand-written stub instead of
 * jsdom.
 */

import {
  applyTheme,
  persistTheme,
  readStoredTheme,
  resolveTheme,
  watchSystemTheme,
} from "./theme.js";

const ACTIVATION_KEYS = new Set(["Enter", " ", "Spacebar"]);

/**
 * Creates a keyboard/pointer-operable dark-mode toggle control.
 *
 * @param {object} deps
 * @param {{createElement: Function}} deps.document - document-like factory.
 * @param {{getItem: Function, setItem: Function}} [deps.storage] - storage-like object.
 * @param {Function} [deps.matchMedia] - matchMedia-like function.
 * @param {object} [deps.rootElement] - element the resolved theme is applied to.
 * @param {string} [deps.storageKey]
 * @param {string} [deps.accessibleName]
 * @returns {{element: object, getTheme: Function, destroy: Function}}
 */
export function createDarkModeToggle({
  document,
  storage,
  matchMedia,
  rootElement,
  storageKey,
  accessibleName = "Dark mode",
} = {}) {
  if (!document || typeof document.createElement !== "function") {
    throw new TypeError(
      "createDarkModeToggle requires an injected document-like { createElement } factory"
    );
  }

  const element = document.createElement("button");
  element.setAttribute("type", "button");
  element.setAttribute("role", "switch");
  element.setAttribute("aria-label", accessibleName);
  element.setAttribute("tabindex", "0");

  let hasExplicitPreference = readStoredTheme(storage, storageKey) !== null;
  let theme = resolveTheme(storage, matchMedia, storageKey);

  applyTheme(rootElement, theme);
  syncAriaChecked();

  function syncAriaChecked() {
    element.setAttribute("aria-checked", theme === "dark" ? "true" : "false");
  }

  function setTheme(nextTheme) {
    theme = nextTheme;
    hasExplicitPreference = true;
    applyTheme(rootElement, theme);
    persistTheme(storage, theme, storageKey);
    syncAriaChecked();
    if (typeof element.dispatchEvent === "function") {
      element.dispatchEvent({ type: "change", theme });
    }
  }

  function toggle() {
    setTheme(theme === "dark" ? "light" : "dark");
  }

  element.addEventListener("click", () => {
    toggle();
  });

  element.addEventListener("keydown", (event) => {
    if (!event || !ACTIVATION_KEYS.has(event.key)) {
      return;
    }
    if (typeof event.preventDefault === "function") {
      event.preventDefault();
    }
    toggle();
  });

  const unwatchSystemTheme = watchSystemTheme(matchMedia, (systemTheme) => {
    if (hasExplicitPreference) {
      return;
    }
    theme = systemTheme;
    applyTheme(rootElement, theme);
    syncAriaChecked();
  });

  return {
    element,
    getTheme: () => theme,
    destroy: () => unwatchSystemTheme(),
  };
}
