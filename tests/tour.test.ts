import { test } from "node:test";
import assert from "node:assert/strict";
import { markTourDone, shouldShowTour, tourKey, TOUR_DONE_VALUE } from "../lib/tour/tour-state";

function memory() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => (m.has(k) ? m.get(k)! : null), setItem: (k: string, v: string) => void m.set(k, String(v)), m };
}

test("tour: shows on the first visit only", () => {
  const s = memory();
  const key = tourKey("oku");
  assert.equal(key, "oku-tour-done");
  assert.equal(shouldShowTour(s, key), true);
  // 開いただけでは印は付かない（リロードしても、閉じるまでは出る）
  assert.equal(shouldShowTour(s, key), true);
  markTourDone(s, key);
  assert.equal(s.m.get(key), TOUR_DONE_VALUE);
  assert.equal(shouldShowTour(s, key), false);
});

test("tour: keys are per site", () => {
  const s = memory();
  markTourDone(s, tourKey("oku"));
  assert.equal(shouldShowTour(s, tourKey("oku")), false);
  assert.equal(shouldShowTour(s, tourKey("nokosu")), true);
});

test("tour: any stored value counts as done", () => {
  const s = memory();
  s.setItem("nokosu-tour-done", "skipped-at-step-2");
  assert.equal(shouldShowTour(s, "nokosu-tour-done"), false);
});

test("tour: never shows when storage is missing or unwritable", () => {
  assert.equal(shouldShowTour(null, "k"), false);
  assert.equal(shouldShowTour(undefined, "k"), false);
  const readOnly = { getItem: () => null, setItem: () => { throw new Error("QuotaExceededError"); } };
  assert.equal(shouldShowTour(readOnly, "k"), false);
  const broken = { getItem: () => { throw new Error("SecurityError"); }, setItem: () => {} };
  assert.equal(shouldShowTour(broken, "k"), false);
  assert.doesNotThrow(() => markTourDone(readOnly, "k"));
  assert.doesNotThrow(() => markTourDone(null, "k"));
});
