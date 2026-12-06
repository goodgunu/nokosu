import assert from "node:assert/strict";
import test from "node:test";
import {
  BOTTOM_BAR_ATTR,
  BOTTOM_BAR_BG,
  BOTTOM_BAR_CLASS,
  libraryMainPadClass,
  NK_TOTOP_CLASS,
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
