import { test } from "node:test";
import assert from "node:assert/strict";
import {
  applyTheme,
  getSystemTheme,
  isValidTheme,
  persistTheme,
  readStoredTheme,
  resolveTheme,
  watchSystemTheme,
} from "./theme.js";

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

function createThrowingStorage() {
  return {
    getItem: () => {
      throw new Error("SecurityError: storage disabled");
    },
    setItem: () => {
      throw new Error("QuotaExceededError: storage full");
    },
  };
}

function createMatchMedia(matchesDark) {
  const listeners = new Set();
  const mql = {
    matches: matchesDark,
    addEventListener: (type, listener) => {
      if (type === "change") listeners.add(listener);
    },
    removeEventListener: (type, listener) => {
      if (type === "change") listeners.delete(listener);
    },
    // test helper, not part of the real MediaQueryList API
    _emit(matches) {
      mql.matches = matches;
      for (const listener of listeners) {
        listener({ matches });
      }
    },
    _listenerCount: () => listeners.size,
  };
  return { matchMedia: () => mql, mql };
}

// --- isValidTheme / allowlist ---------------------------------------

test("isValidTheme accepts only the light/dark allowlist", () => {
  assert.equal(isValidTheme("light"), true);
  assert.equal(isValidTheme("dark"), true);
  assert.equal(isValidTheme("blue"), false);
  assert.equal(isValidTheme(null), false);
  assert.equal(isValidTheme(undefined), false);
  assert.equal(isValidTheme(""), false);
});

// --- T1 / AC-6: readStoredTheme ---------------------------------------

test("readStoredTheme returns a valid persisted value", () => {
  const storage = createMemoryStorage({ theme: "dark" });
  assert.equal(readStoredTheme(storage, "theme"), "dark");
});

test("readStoredTheme returns null when nothing is stored", () => {
  const storage = createMemoryStorage();
  assert.equal(readStoredTheme(storage, "theme"), null);
});

test("readStoredTheme returns null for a corrupted/unexpected value", () => {
  const storage = createMemoryStorage({ theme: "blue" });
  assert.equal(readStoredTheme(storage, "theme"), null);
});

test("readStoredTheme returns null instead of throwing when storage.getItem throws", () => {
  const storage = createThrowingStorage();
  assert.doesNotThrow(() => readStoredTheme(storage, "theme"));
  assert.equal(readStoredTheme(storage, "theme"), null);
});

test("readStoredTheme returns null when no storage is provided", () => {
  assert.equal(readStoredTheme(undefined, "theme"), null);
});

// --- T2 / AC-1, AC-10: getSystemTheme / watchSystemTheme ---------------

test("getSystemTheme returns dark when the OS media query matches dark", () => {
  const { matchMedia } = createMatchMedia(true);
  assert.equal(getSystemTheme(matchMedia), "dark");
});

test("getSystemTheme returns light when the OS media query does not match dark", () => {
  const { matchMedia } = createMatchMedia(false);
  assert.equal(getSystemTheme(matchMedia), "light");
});

test("getSystemTheme falls back to light when matchMedia is missing", () => {
  assert.equal(getSystemTheme(undefined), "light");
});

test("watchSystemTheme invokes the callback when the OS preference changes", () => {
  const { matchMedia, mql } = createMatchMedia(false);
  const seen = [];
  const unwatch = watchSystemTheme(matchMedia, (theme) => seen.push(theme));

  mql._emit(true);
  mql._emit(false);

  assert.deepEqual(seen, ["dark", "light"]);
  unwatch();
  assert.equal(mql._listenerCount(), 0);
});

test("watchSystemTheme returns a no-op unsubscribe when matchMedia is unusable", () => {
  const unwatch = watchSystemTheme(undefined, () => {});
  assert.doesNotThrow(() => unwatch());
});

// --- T3 / AC-4, AC-9: persistTheme --------------------------------------

test("persistTheme writes a validated theme to storage", () => {
  const storage = createMemoryStorage();
  const wrote = persistTheme(storage, "dark", "theme");
  assert.equal(wrote, true);
  assert.equal(storage._store.theme, "dark");
});

test("persistTheme refuses to write a non-allowlisted value", () => {
  const storage = createMemoryStorage();
  const wrote = persistTheme(storage, "blue", "theme");
  assert.equal(wrote, false);
  assert.equal("theme" in storage._store, false);
});

test("persistTheme swallows a throwing storage.setItem without throwing", () => {
  const storage = createThrowingStorage();
  assert.doesNotThrow(() => persistTheme(storage, "dark", "theme"));
  assert.equal(persistTheme(storage, "dark", "theme"), false);
});

// --- T4 / AC-5: resolveTheme --------------------------------------------

test("resolveTheme prefers a valid persisted value over the OS default", () => {
  const storage = createMemoryStorage({ theme: "light" });
  const { matchMedia } = createMatchMedia(true); // OS says dark
  assert.equal(resolveTheme(storage, matchMedia, "theme"), "light");
});

test("resolveTheme falls back to the OS default when nothing valid is persisted", () => {
  const storage = createMemoryStorage({ theme: "blue" });
  const { matchMedia } = createMatchMedia(true);
  assert.equal(resolveTheme(storage, matchMedia, "theme"), "dark");
});

// --- T4: applyTheme -----------------------------------------------------

function createFakeElement() {
  const classes = new Set();
  const attributes = {};
  return {
    setAttribute: (name, value) => {
      attributes[name] = value;
    },
    getAttribute: (name) => attributes[name],
    classList: {
      add: (name) => classes.add(name),
      remove: (name) => classes.delete(name),
      contains: (name) => classes.has(name),
    },
    _attributes: attributes,
  };
}

test("applyTheme sets data-theme and the matching class, never the raw string", () => {
  const el = createFakeElement();
  applyTheme(el, "dark");
  assert.equal(el._attributes["data-theme"], "dark");
  assert.equal(el.classList.contains("dark"), true);
  assert.equal(el.classList.contains("light"), false);

  applyTheme(el, "light");
  assert.equal(el._attributes["data-theme"], "light");
  assert.equal(el.classList.contains("light"), true);
  assert.equal(el.classList.contains("dark"), false);
});

test("applyTheme ignores a non-allowlisted theme value (untrusted input)", () => {
  const el = createFakeElement();
  applyTheme(el, "<img src=x>");
  assert.equal("data-theme" in el._attributes, false);
});

test("applyTheme does nothing when no root element is provided", () => {
  assert.doesNotThrow(() => applyTheme(undefined, "dark"));
});

// --- T6 / AC-6, AC-9: combined error-handling scenarios -----------------

test("a throwing storage still resolves to the OS default without throwing (AC-9)", () => {
  const storage = createThrowingStorage();
  const { matchMedia } = createMatchMedia(true);
  assert.doesNotThrow(() => resolveTheme(storage, matchMedia, "theme"));
  assert.equal(resolveTheme(storage, matchMedia, "theme"), "dark");
});

test("corrupted stored values (null, malformed) fall back to the OS default (AC-6)", () => {
  const { matchMedia } = createMatchMedia(false);

  const nullStorage = createMemoryStorage({ theme: null });
  assert.equal(resolveTheme(nullStorage, matchMedia, "theme"), "light");

  const malformedStorage = createMemoryStorage({ theme: "{not json" });
  assert.equal(resolveTheme(malformedStorage, matchMedia, "theme"), "light");
});
