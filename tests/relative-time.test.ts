import test from "node:test";
import assert from "node:assert/strict";
import { relativeJa } from "../lib/relative-time";

test("相対時間：分・時間・日・か月・年", () => {
  const now = Date.parse("2026-12-07T10:00:00Z");
  assert.equal(relativeJa("2026-12-07T09:59:40Z", now), "たった今");
  assert.equal(relativeJa("2026-12-07T09:45:00Z", now), "15分前");
  assert.equal(relativeJa("2026-12-07T07:00:00Z", now), "3時間前");
  assert.equal(relativeJa("2026-12-04T10:00:00Z", now), "3日前");
  assert.equal(relativeJa("2026-10-01T10:00:00Z", now), "2か月前");
  assert.equal(relativeJa("2024-12-01T10:00:00Z", now), "2年前");
  assert.equal(relativeJa("2026-12-09T10:00:00Z", now), "2日後");
  assert.equal(relativeJa("bad", now), "");
});
