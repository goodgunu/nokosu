import assert from "node:assert/strict";
import test from "node:test";
import { nearestPointIndex, clientToViewBoxX, tooltipAlign } from "../lib/motion/chart-tooltip";
import { clampIndex, dampEdge, resolveSwipe } from "../lib/motion/gallery";
import { indicatorTransform, nextTabIndex, tabDirection } from "../lib/motion/tabs";
import { vtName, vtStyle } from "../lib/motion/shared";

test("nearestPointIndex: x がいちばん近い点を選ぶ", () => {
  const pts = [{ x: 0, y: 10 }, { x: 100, y: 20 }, { x: 200, y: 5 }];
  assert.equal(nearestPointIndex(pts, -30), 0);
  assert.equal(nearestPointIndex(pts, 40), 0);
  assert.equal(nearestPointIndex(pts, 60), 1);
  assert.equal(nearestPointIndex(pts, 160), 2);
  assert.equal(nearestPointIndex(pts, 999), 2);
  assert.equal(nearestPointIndex([], 10), -1);
  assert.equal(nearestPointIndex(pts, Number.NaN), -1);
  assert.equal(nearestPointIndex([{ x: 5, y: 0 }], 500), 0);
});

test("clientToViewBoxX / tooltipAlign", () => {
  assert.equal(clientToViewBoxX(150, { left: 50, width: 200 }, 400), 200);
  assert.equal(clientToViewBoxX(10, { left: 0, width: 0 }, 400), 0);
  assert.equal(tooltipAlign(0.05), "left");
  assert.equal(tooltipAlign(0.5), "center");
  assert.equal(tooltipAlign(0.95), "right");
});

test("resolveSwipe: 距離と速さで次へ・前へ・戻る", () => {
  assert.equal(resolveSwipe(-60, 400), 1);
  assert.equal(resolveSwipe(60, 400), -1);
  assert.equal(resolveSwipe(-30, 400), 0);
  assert.equal(resolveSwipe(0, 100), 0);
  // 速いフリックは短くても進む（20px / 20ms = 1px/ms）
  assert.equal(resolveSwipe(-20, 20), 1);
  // 速くても 16px 未満は動かさない
  assert.equal(resolveSwipe(-10, 5), 0);
  assert.equal(resolveSwipe(-80, 400, { threshold: 100 }), 0);
  assert.equal(resolveSwipe(Number.NaN, 100), 0);
});

test("clampIndex / dampEdge", () => {
  assert.equal(clampIndex(5, 3), 2);
  assert.equal(clampIndex(-1, 3), 0);
  assert.equal(clampIndex(1.9, 3), 1);
  assert.equal(clampIndex(2, 0), 0);
  assert.equal(dampEdge(100, 0, 3), 30);
  assert.equal(dampEdge(-100, 0, 3), -100);
  assert.equal(dampEdge(-100, 2, 3), -30);
  assert.equal(dampEdge(100, 1, 3), 100);
});

test("tabs: 矢印キー・向き・線の位置", () => {
  const tabs = [{ id: "a" }, { id: "b", disabled: true }, { id: "c" }];
  assert.equal(nextTabIndex(tabs, 0, "ArrowRight"), 2);
  assert.equal(nextTabIndex(tabs, 2, "ArrowRight"), 0);
  assert.equal(nextTabIndex(tabs, 0, "ArrowLeft"), 2);
  assert.equal(nextTabIndex(tabs, 0, "End"), 2);
  assert.equal(nextTabIndex(tabs, 2, "Home"), 0);
  assert.equal(nextTabIndex(tabs, 0, "Enter"), -1);
  assert.equal(tabDirection(["a", "b", "c"], "a", "c"), "forward");
  assert.equal(tabDirection(["a", "b", "c"], "c", "b"), "back");
  assert.equal(tabDirection(["a", "b", "c"], "a", "a"), "none");
  assert.equal(tabDirection(["a"], "a", "zzz"), "none");
  assert.equal(indicatorTransform(12.345, 80), "translate3d(12.35px, 0, 0) scaleX(80)");
});

test("vtStyle は vtName と同じ名前を返す", () => {
  assert.equal(vtName("photo", "AU 1/2"), "photo-AU_1_2");
  assert.deepEqual(vtStyle("photo", 7), { viewTransitionName: "photo-7" });
});
