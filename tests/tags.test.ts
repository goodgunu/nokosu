import assert from "node:assert/strict";
import test from "node:test";
import { addTag, removeTag, sanitizeTags } from "../lib/tags";

test("タグの整形・重複除去・上限", () => {
  assert.deepEqual(sanitizeTags([" 赤 ", "赤", "高速"]), ["赤", "高速"]);
  assert.deepEqual(sanitizeTags("通勤, 週末"), ["通勤", "週末"]);
  assert.equal(sanitizeTags(null).length, 0);
  assert.equal(sanitizeTags(Array.from({ length: 20 }, (_, i) => `t${i}`)).length, 12);
});

test("追加と削除", () => {
  assert.deepEqual(addTag(["赤"], "通勤"), ["赤", "通勤"]);
  assert.deepEqual(removeTag(["赤", "通勤"], "赤"), ["通勤"]);
});
