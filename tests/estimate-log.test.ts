import test from "node:test";
import assert from "node:assert/strict";
import { diffLabel, estimateViews, manInputToYen, sanitizeEstimates, ESTIMATE_MAX } from "../lib/estimate-log";

test("見積もりの記録は壊れた値を外し、最大10件", () => {
  const ok = { id: "e1", at: "2026-12-07T01:00:00Z", totalYen: 2_150_000, tradeInYen: 300_000, discountYen: 50_000, note: " 〇〇店 " };
  const list = sanitizeEstimates([ok, { at: "x", totalYen: 1 }, { at: ok.at, totalYen: -5 }, null, "bad", { at: ok.at, totalYen: 1e12 }]);
  assert.deepEqual(list, [{ ...ok, note: "〇〇店" }]);
  assert.deepEqual(sanitizeEstimates("x"), []);
  assert.equal(sanitizeEstimates(Array.from({ length: 15 }, () => ok)).length, ESTIMATE_MAX);
});

test("万円の入力と、掲載との差・下取り後の額", () => {
  assert.equal(manInputToYen("215.5"), 2_155_000);
  assert.equal(manInputToYen("２１５"), 2_150_000);
  assert.equal(manInputToYen(""), undefined);
  assert.equal(manInputToYen("abc"), undefined);
  const [v] = estimateViews([{ id: "a", at: "2026-12-07T00:00:00Z", totalYen: 2_100_000, tradeInYen: 300_000 }], 2_200_000);
  assert.equal(v.netYen, 1_800_000);
  assert.equal(v.diffFromListedYen, -100_000);
  assert.equal(diffLabel(-100_000), "掲載より10万円安い");
  assert.equal(diffLabel(25_000), "掲載より2.5万円高い");
  assert.equal(diffLabel(0), "掲載の支払総額と同じ");
  assert.equal(estimateViews([{ id: "a", at: "x", totalYen: 1 }], null)[0].diffFromListedYen, null);
});
