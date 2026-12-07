import test from "node:test";
import assert from "node:assert/strict";
import { LIBRARY_VIEW_KEY, parseLibraryView, readLibraryView, writeLibraryView } from "../lib/library-view";

test("一覧の見た目は card が既定。compact だけ覚える", () => {
  assert.equal(parseLibraryView("compact"), "compact");
  assert.equal(parseLibraryView("x"), "card");
  assert.equal(parseLibraryView(null), "card");
  const map = new Map<string, string>();
  const storage = { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v) };
  assert.equal(readLibraryView(storage), "card");
  writeLibraryView(storage, "compact");
  assert.equal(map.get(LIBRARY_VIEW_KEY), "compact");
  assert.equal(readLibraryView(storage), "compact");
  const broken = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } };
  assert.equal(readLibraryView(broken), "card");
  assert.doesNotThrow(() => writeLibraryView(broken, "card"));
});
