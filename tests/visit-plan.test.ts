import test from "node:test";
import assert from "node:assert/strict";
import { groupByShop, mapSearchUrl, moveShop, parseVisitPlan, shopKey } from "../lib/visit-plan";

const car = (id: string, shopName: string, extra: Record<string, string> = {}) =>
  ({ id, shopName, shopAddress: `${shopName}の住所`, watchStatus: "watching", availability: "live", ...extra }) as never;

test("販売店ごとにまとめ、見送り・終了は外す。保存した順番が先", () => {
  const list = [car("1", "A店"), car("2", "B店"), car("3", "B店"), car("4", "C店", { watchStatus: "passed" }), car("5", "D店", { availability: "ended" }), car("6", "")];
  const groups = groupByShop(list, []);
  assert.deepEqual(groups.map((g) => g.shopName), ["B店", "A店", "販売店不明"]);
  assert.equal(groups[0].cars.length, 2);
  const keyA = shopKey({ shopName: "A店", shopAddress: "A店の住所" });
  assert.equal(groupByShop(list, [keyA])[0].shopName, "A店");
});

test("順番の入れ替えと地図の検索リンク、保存データの読み込み", () => {
  assert.deepEqual(moveShop(["a", "b", "c"], "b", -1), ["b", "a", "c"]);
  assert.deepEqual(moveShop(["a", "b"], "a", -1), ["a", "b"]);
  assert.deepEqual(moveShop(["a", "b"], "x", 1), ["a", "b"]);
  assert.equal(mapSearchUrl("A店", "東京都 1-2"), "https://www.google.com/maps/search/?api=1&query=A%E5%BA%97%20%E6%9D%B1%E4%BA%AC%E9%83%BD%201-2");
  assert.equal(mapSearchUrl("販売店不明", ""), "https://www.google.com/maps/search/?api=1&query=");
  assert.deepEqual(parseVisitPlan("broken"), { order: [], notes: {} });
  assert.deepEqual(parseVisitPlan(JSON.stringify({ order: ["a", 1], notes: { a: "10時", b: "" } })), { order: ["a"], notes: { a: "10時" } });
});
