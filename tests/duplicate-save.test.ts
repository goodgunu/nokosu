import test from "node:test";
import assert from "node:assert/strict";
import { alreadySavedText, findSaved, RESAVED_NOTICE, savedDetailHref } from "../lib/duplicate-save";

test("同じ車を見つけて「もう保存しています」と保存日を出す", () => {
  const list = [{ id: "cs-1", savedAt: "2026-11-30T16:00:00Z" }, { id: "cs-2", savedAt: "x" }];
  assert.equal(findSaved(list, "cs-1")?.id, "cs-1");
  assert.equal(findSaved(list, "cs-9"), undefined);
  assert.equal(findSaved(list, ""), undefined);
  assert.equal(alreadySavedText(list[0]), "もう保存しています（2026/12/01に保存）");
  assert.equal(alreadySavedText(list[1]), "もう保存しています");
  assert.equal(alreadySavedText(undefined), "");
  assert.equal(savedDetailHref("cs-1"), "/listings/cs-1");
  assert.equal(RESAVED_NOTICE, "すでに保存してあります。内容を更新しました。");
});
