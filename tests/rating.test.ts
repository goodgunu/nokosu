import test from "node:test";
import assert from "node:assert/strict";
import { nextRating, ratingLabel, sanitizeRating } from "../lib/rating";
import { presetIdOf, sortListings } from "../lib/library-sort";
import type { ArchiveRecord } from "../lib/types";

test("sanitizeRating は1〜5の整数だけ通す", () => {
  assert.equal(sanitizeRating(3), 3);
  for (const bad of [0, 6, 2.5, "4", null, undefined, Number.NaN]) assert.equal(sanitizeRating(bad), undefined);
});

test("同じ星をもう一度押すと外れる", () => {
  assert.equal(nextRating(undefined, 4), 4);
  assert.equal(nextRating(4, 2), 2);
  assert.equal(nextRating(4, 4), undefined);
  assert.equal(ratingLabel(undefined), "自分の評価：まだ");
  assert.equal(ratingLabel(5), "自分の評価：星5つ");
});

test("自分の評価が高い順。未評価は最後", () => {
  const rec = (id: string, rating?: number) => ({ id, savedAt: "2026-12-01T00:00:00Z", rating }) as unknown as ArchiveRecord;
  const sorted = sortListings([rec("a"), rec("b", 2), rec("c", 5), rec("d", 9)], { key: "rating", dir: "desc" });
  assert.deepEqual(sorted.map((r) => r.id).slice(0, 2), ["c", "b"]);
  assert.equal(presetIdOf({ key: "rating", dir: "desc" }), "rating-desc");
});
