import test from "node:test";
import assert from "node:assert/strict";
import { refreshStoredCar, withCheckFailure } from "../lib/daily-check";
import type { ArchiveRecord } from "../lib/types";

const base = {
  id: "AU0000000009", sourceUrl: "https://www.carsensor.net/usedcar/detail/AU0000000009/index.html", savedAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z", lastCheckedAt: "2026-12-01T00:00:00Z", availability: "live", watchStatus: "watching",
} as ArchiveRecord;

test("読み取り失敗：状態は変えず、続けて失敗した回数を数える", () => {
  const once = withCheckFailure(base, "2026-12-02T00:00:00Z");
  assert.equal(once.availability, "live");
  assert.equal(once.checkFailCount, 1);
  assert.equal(once.lastCheckedAt, base.lastCheckedAt);
  const twice = withCheckFailure(once, "2026-12-03T00:00:00Z");
  assert.equal(twice.checkFailCount, 2);
  assert.equal(twice.availability, "live");
});

test("通信エラーでは終了にしない（リクエストは1回だけ）", async () => {
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = (async () => {
    calls += 1;
    throw new Error("network");
  }) as typeof fetch;
  try {
    const next = await refreshStoredCar({ ...base, checkFailCount: 2 }, new Date("2026-12-04T00:00:00Z"));
    assert.equal(next.availability, "live");
    assert.equal(next.checkFailCount, 3);
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = original;
  }
});
