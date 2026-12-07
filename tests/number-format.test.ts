import test from "node:test";
import assert from "node:assert/strict";
import { formatManKm, formatManYen, normalizeDistanceText } from "../lib/number-format";

test("数字の書き方：車は万円、走行距離は万km（1万km未満はkm）", () => {
  assert.equal(formatManYen(1_895_000), "189.5万円");
  assert.equal(formatManYen(12_800_000), "1,280万円");
  assert.equal(formatManYen(null), "");
  assert.equal(formatManKm(32_000), "3.2万km");
  assert.equal(formatManKm(8_500), "8,500km");
  assert.equal(formatManKm(100_000), "10万km");
  assert.equal(normalizeDistanceText("32,000km"), "3.2万km");
  assert.equal(normalizeDistanceText("3.2 万km"), "3.2万km");
  assert.equal(normalizeDistanceText("8500km"), "8,500km");
  assert.equal(normalizeDistanceText("不明"), "不明");
});
