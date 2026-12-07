import assert from "node:assert/strict";
import test from "node:test";
import { nextThemePref, parseThemePref, resolveTheme, themeLabel } from "../lib/theme/theme";
import { themeScript } from "../lib/theme/theme-script";

test("theme: parses stored values safely", () => {
  assert.equal(parseThemePref("dark"), "dark");
  assert.equal(parseThemePref("light"), "light");
  assert.equal(parseThemePref(null), "system");
  assert.equal(parseThemePref("blue"), "system");
});

test("theme: system follows the device setting", () => {
  assert.equal(resolveTheme("system", true), "dark");
  assert.equal(resolveTheme("system", false), "light");
  assert.equal(resolveTheme("light", true), "light");
  assert.equal(resolveTheme("dark", false), "dark");
});

test("theme: first press always changes the look, then cycles back to system", () => {
  assert.equal(nextThemePref("system", false), "dark");
  assert.equal(nextThemePref("dark", false), "light");
  assert.equal(nextThemePref("light", false), "system");
  assert.equal(nextThemePref("system", true), "light");
  assert.equal(nextThemePref("light", true), "dark");
  assert.equal(nextThemePref("dark", true), "system");
});

test("theme: every state has a label", () => {
  for (const p of ["system", "light", "dark"] as const) assert.match(themeLabel(p), /表示/);
});

test("theme: inline script uses the key, sets the dark class and parses", () => {
  const s = themeScript("oku-theme");
  assert.ok(s.includes('"oku-theme"'));
  assert.ok(s.includes('classList.toggle("dark"'));
  assert.doesNotThrow(() => new Function(s));
});

test("theme: inline script applies stored dark before paint", () => {
  const classes = new Set<string>();
  const attrs: Record<string, string> = {};
  const fakeDoc = {
    documentElement: {
      classList: { toggle: (c: string, on: boolean) => (on ? classes.add(c) : classes.delete(c)) },
      setAttribute: (k: string, v: string) => (attrs[k] = v),
    },
  };
  const fakeWin: Record<string, unknown> = {
    matchMedia: () => ({ matches: false, addEventListener: () => {} }),
    addEventListener: () => {},
  };
  const store = { getItem: () => "dark" };
  new Function("document", "window", "localStorage", themeScript("k"))(fakeDoc, fakeWin, store);
  assert.ok(classes.has("dark"));
  assert.equal(attrs["data-theme-pref"], "dark");
});

test("text size: parses, scales and labels", async () => {
  const { parseTextSize, textScale, textSizeLabel } = await import("../lib/theme/theme");
  assert.equal(parseTextSize("xl"), "xl");
  assert.equal(parseTextSize("l"), "l");
  assert.equal(parseTextSize("huge"), "m");
  assert.equal(parseTextSize(null), "m");
  assert.equal(textScale("m"), 1);
  assert.equal(textScale("l"), 1.125);
  assert.equal(textScale("xl"), 1.25);
  assert.equal(textSizeLabel("xl"), "特大");
});

test("text size: inline script applies the stored size before paint", () => {
  const attrs: Record<string, string> = {};
  const fakeDoc = {
    documentElement: { classList: { toggle: () => {} }, setAttribute: (k: string, v: string) => (attrs[k] = v) },
  };
  const fakeWin = { matchMedia: () => ({ matches: false, addEventListener: () => {} }), addEventListener: () => {} };
  const store = { getItem: (k: string) => (k === "oku-theme-text" ? "xl" : null) };
  new Function("document", "window", "localStorage", themeScript("oku-theme"))(fakeDoc, fakeWin, store);
  assert.equal(attrs["data-text-size"], "xl");
  assert.equal(attrs["data-theme-pref"], "system");
});
