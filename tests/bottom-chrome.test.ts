import assert from "node:assert/strict";
import test from "node:test";
import {
  BOTTOM_BAR_ATTR,
  BOTTOM_BAR_BG,
  BOTTOM_BAR_CLASS,
  FOOTER_INVIEW_ATTR,
  libraryMainPadClass,
  mergeFooterVisibility,
  NK_TOTOP_CLASS,
  shouldHideTotopNearFooter,
} from "../lib/bottom-chrome";

test("比較バーが出ているときだけ、一覧に下余白を付ける", () => {
  assert.equal(libraryMainPadClass(0), "");
  assert.equal(libraryMainPadClass(1), "pb-28");
  assert.equal(libraryMainPadClass(3), "pb-28");
});

test("下のバーは透けない色と、safe-area を含む余白のクラスを持つ", () => {
  assert.equal(BOTTOM_BAR_BG, "#FFF7F0");
  assert.match(BOTTOM_BAR_CLASS, /pb-\[max\(0\.75rem,env\(safe-area-inset-bottom\)\)\]/);
  assert.doesNotMatch(BOTTOM_BAR_CLASS, /\/95|backdrop-blur/);
  assert.equal(BOTTOM_BAR_ATTR, "data-nk-bottom-bar");
  assert.equal(NK_TOTOP_CLASS, "nk-totop");
});

test("フッターが見えているときだけ、トップへ戻るを隠す", () => {
  assert.equal(shouldHideTotopNearFooter(false), false);
  assert.equal(shouldHideTotopNearFooter(true), true);
  assert.equal(FOOTER_INVIEW_ATTR, "data-nk-footer-inview");
});

test("複数のフッターのうち、どれか1つでも見えていれば隠す", () => {
  const a = { id: "a" } as unknown as Element;
  const b = { id: "b" } as unknown as Element;
  const map = new Map<Element, boolean>();
  assert.equal(mergeFooterVisibility(map, [{ target: a, isIntersecting: false }]), false);
  assert.equal(mergeFooterVisibility(map, [{ target: b, isIntersecting: true }]), true);
  assert.equal(mergeFooterVisibility(map, [{ target: b, isIntersecting: false }]), false);
  assert.equal(mergeFooterVisibility(map, [
    { target: a, isIntersecting: true },
    { target: b, isIntersecting: false },
  ]), true);
});
