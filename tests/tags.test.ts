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

test("前に使ったタグをよく使う順に候補にする（付いているものは除く）", async () => {
  const { usedTagCandidates } = await import("../lib/tags");
  const list = [{ tags: ["通勤", "赤"] }, { tags: ["家族", "通勤"] }, { tags: "bad" as unknown }, {}];
  assert.deepEqual(usedTagCandidates(list), ["通勤", "赤", "家族", "bad"]);
  assert.deepEqual(usedTagCandidates(list, ["通勤"]), ["赤", "家族", "bad"]);
  assert.deepEqual(usedTagCandidates(list, [], 1), ["通勤"]);
});
