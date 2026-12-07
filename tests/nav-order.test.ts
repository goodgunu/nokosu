import test from "node:test";
import assert from "node:assert/strict";
import { decodeNavOrder, encodeNavOrder, isTypingTarget, neighbors } from "../lib/nav-order";

test("一覧の並びから前後の車", () => {
  const order = decodeNavOrder(encodeNavOrder(["a", "b", "c"]));
  assert.deepEqual(neighbors(order, "b"), { prev: "a", next: "c", index: 1, total: 3 });
  assert.deepEqual(neighbors(order, "a"), { prev: null, next: "b", index: 0, total: 3 });
  assert.equal(neighbors(order, "z").index, -1);
  assert.deepEqual(decodeNavOrder("broken"), []);
  assert.deepEqual(decodeNavOrder(JSON.stringify(["a", 1, null])), ["a"]);
});

test("入力中はキー操作を横取りしない", () => {
  assert.equal(isTypingTarget({ tagName: "input" } as never), true);
  assert.equal(isTypingTarget({ tagName: "TEXTAREA" } as never), true);
  assert.equal(isTypingTarget({ tagName: "DIV", isContentEditable: true } as never), true);
  assert.equal(isTypingTarget({ tagName: "BUTTON" } as never), false);
  assert.equal(isTypingTarget(null), false);
});
