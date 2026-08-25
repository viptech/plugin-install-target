import { test } from "node:test";
import assert from "node:assert/strict";
import { createDarkModeToggle } from "./darkModeToggle.js";

/** Lightweight hand-written element stub — no jsdom. */
function createFakeElement(tagName) {
  const attributes = {};
  const listeners = new Map();
  const classes = new Set();
  const dispatched = [];
  return {
    tagName,
    setAttribute: (name, value) => {
      attributes[name] = String(value);
    },
    getAttribute: (name) => (name in attributes ? attributes[name] : null),
    addEventListener: (type, listener) => {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(listener);
    },
    removeEventListener: (type, listener) => {
      listeners.get(type)?.delete(listener);
    },
    dispatchEvent: (event) => {
      dispatched.push(event);
      for (const listener of listeners.get(event.type) ?? []) {
        listener(event);
      }
      return true;
    },
    classList: {
      add: (name) => classes.add(name),
      remove: (name) => classes.delete(name),
      contains: (name) => classes.has(name),
    },
    _attributes: attributes,
    _dispatched: dispatched,
    _fire(type, event = {}) {
      for (const listener of listeners.get(type) ?? []) {
        listener({ type, ...event });
      }
    },
  };
}

function createFakeDocument() {
  return {
    createElement: (tagName) => createFakeElement(tagName),
  };
}

function createMemoryStorage(initial = {}) {
  const store = { ...initial };
  return {
    getItem: (key) => (key in store ? store[key] : null),
    setItem: (key, value) => {
      store[key] = value;
    },
    _store: store,
  };
}

function createMatchMedia(matchesDark) {
  const listeners = new Set();
  const mql = {
    matches: matchesDark,
    addEventListener: (type, listener) => listeners.add(listener),
    removeEventListener: (type, listener) => listeners.delete(listener),
    _emit(matches) {
      mql.matches = matches;
      for (const listener of listeners) listener({ matches });
    },
  };
  return { matchMedia: () => mql, mql };
}

test("createDarkModeToggle requires an injected document-like factory", () => {
  assert.throws(() => createDarkModeToggle({}), TypeError);
});

// --- AC-8: accessible name + aria-checked reflects state -----------------

test("the toggle exposes role=switch, an accessible name, and initial aria-checked", () => {
  const document = createFakeDocument();
  const storage = createMemoryStorage({ theme: "light" });
  const { matchMedia } = createMatchMedia(false);
  const rootElement = createFakeElement("html");

  const { element } = createDarkModeToggle({
    document,
    storage,
    matchMedia,
    rootElement,
    storageKey: "theme",
    accessibleName: "Dark mode",
  });

  assert.equal(element.getAttribute("role"), "switch");
  assert.equal(element.getAttribute("aria-label"), "Dark mode");
  assert.equal(element.getAttribute("aria-checked"), "false");
});

// --- AC-2 / AC-3: pointer activation switches theme within the interaction

test("clicking the toggle switches from light to dark and back", () => {
  const document = createFakeDocument();
  const storage = createMemoryStorage({ theme: "light" });
  const { matchMedia } = createMatchMedia(false);
  const rootElement = createFakeElement("html");

  const { element, getTheme } = createDarkModeToggle({
    document,
    storage,
    matchMedia,
    rootElement,
    storageKey: "theme",
  });

  element._fire("click");
  assert.equal(getTheme(), "dark");
  assert.equal(element.getAttribute("aria-checked"), "true");
  assert.equal(rootElement.getAttribute("data-theme"), "dark");

  element._fire("click");
  assert.equal(getTheme(), "light");
  assert.equal(element.getAttribute("aria-checked"), "false");
  assert.equal(rootElement.getAttribute("data-theme"), "light");
});

// --- AC-7: keyboard activation on Enter/Space -----------------------------

test("Enter key activates the toggle", () => {
  const document = createFakeDocument();
  const storage = createMemoryStorage({ theme: "light" });
  const { matchMedia } = createMatchMedia(false);
  const rootElement = createFakeElement("html");

  let prevented = false;
  const { element, getTheme } = createDarkModeToggle({
    document,
    storage,
    matchMedia,
    rootElement,
    storageKey: "theme",
  });

  element._fire("keydown", {
    key: "Enter",
    preventDefault: () => {
      prevented = true;
    },
  });

  assert.equal(getTheme(), "dark");
  assert.equal(prevented, true);
});

test("Space key activates the toggle", () => {
  const document = createFakeDocument();
  const storage = createMemoryStorage({ theme: "light" });
  const { matchMedia } = createMatchMedia(false);
  const rootElement = createFakeElement("html");

  const { element, getTheme } = createDarkModeToggle({
    document,
    storage,
    matchMedia,
    rootElement,
    storageKey: "theme",
  });

  element._fire("keydown", { key: " ", preventDefault: () => {} });
  assert.equal(getTheme(), "dark");
});

test("other keys do not activate the toggle", () => {
  const document = createFakeDocument();
  const storage = createMemoryStorage({ theme: "light" });
  const { matchMedia } = createMatchMedia(false);
  const rootElement = createFakeElement("html");

  const { element, getTheme } = createDarkModeToggle({
    document,
    storage,
    matchMedia,
    rootElement,
    storageKey: "theme",
  });

  element._fire("keydown", { key: "Tab", preventDefault: () => {} });
  assert.equal(getTheme(), "light");
});

// --- AC-4: persists the selected value on change --------------------------

test("activating the toggle persists the new theme to storage", () => {
  const document = createFakeDocument();
  const storage = createMemoryStorage({ theme: "light" });
  const { matchMedia } = createMatchMedia(false);
  const rootElement = createFakeElement("html");

  const { element } = createDarkModeToggle({
    document,
    storage,
    matchMedia,
    rootElement,
    storageKey: "theme",
  });

  element._fire("click");
  assert.equal(storage._store.theme, "dark");
});

// --- AC-10 vs AC-5: OS changes only apply while no explicit choice exists -

test("OS preference changes update the theme only until the user makes an explicit choice", () => {
  const document = createFakeDocument();
  const storage = createMemoryStorage(); // no explicit preference yet
  const { matchMedia, mql } = createMatchMedia(false);
  const rootElement = createFakeElement("html");

  const { getTheme } = createDarkModeToggle({
    document,
    storage,
    matchMedia,
    rootElement,
    storageKey: "theme",
  });

  assert.equal(getTheme(), "light");

  mql._emit(true);
  assert.equal(getTheme(), "dark");
  assert.equal(rootElement.getAttribute("data-theme"), "dark");
});

test("once the user has toggled explicitly, further OS preference changes are ignored", () => {
  const document = createFakeDocument();
  const storage = createMemoryStorage();
  const { matchMedia, mql } = createMatchMedia(false);
  const rootElement = createFakeElement("html");

  const { element, getTheme } = createDarkModeToggle({
    document,
    storage,
    matchMedia,
    rootElement,
    storageKey: "theme",
  });

  element._fire("click"); // explicit choice: dark
  assert.equal(getTheme(), "dark");

  mql._emit(false); // OS switches to light — must NOT override the explicit choice
  assert.equal(getTheme(), "dark");
});

test("destroy() unsubscribes from OS preference change notifications", () => {
  const document = createFakeDocument();
  const storage = createMemoryStorage();
  const { matchMedia, mql } = createMatchMedia(false);
  const rootElement = createFakeElement("html");

  const { destroy, getTheme } = createDarkModeToggle({
    document,
    storage,
    matchMedia,
    rootElement,
    storageKey: "theme",
  });

  destroy();
  mql._emit(true);
  assert.equal(getTheme(), "light");
});
