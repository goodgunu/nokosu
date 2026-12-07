import test from "node:test";
import assert from "node:assert/strict";
import { bulkResultNotice, keepVisible, runBulk, toggleAll, toggleSelected } from "../lib/bulk-select";

test("まとめて選ぶ：付け外しと、表示中だけ残す", () => {
  assert.deepEqual(toggleSelected([], "a"), ["a"]);
  assert.deepEqual(toggleSelected(["a", "b"], "a"), ["b"]);
  assert.deepEqual(keepVisible(["a", "b", "c"], ["c", "a"]), ["a", "c"]);
  assert.deepEqual(toggleAll(["a"], ["a", "b"]), ["a", "b"]);
  assert.deepEqual(toggleAll(["a", "b"], ["a", "b"]), []);
});

test("まとめて操作：失敗があっても残りを続け、結果を分けて返す", async () => {
  const result = await runBulk(["a", "b", "c"], async (id) => {
    if (id === "b") throw new Error("x");
  });
  assert.deepEqual(result, { done: ["a", "c"], failed: ["b"] });
  assert.match(bulkResultNotice("delete", 2, 1), /2台を削除しました。1台はできなかった/);
  assert.equal(bulkResultNotice("pass", 3, 0), "3台を見送りにしました。");
});
