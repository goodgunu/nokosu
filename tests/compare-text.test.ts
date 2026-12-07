import test from "node:test";
import assert from "node:assert/strict";
import { compareText } from "../lib/compare-text";
import type { ArchiveRecord } from "../lib/types";

const rec = (id: string, totalPrice: string, year: string) =>
  ({
    id, title: `トヨタ プリウス ${id}`, maker: "トヨタ", model: "プリウス", totalPrice, basePrice: "", priceYen: null, color: "", shopName: "", shopAddress: "",
    highlights: [{ label: "年式", value: year }], sections: [], equipment: [], watchStatus: "watching", availability: "live", savedAt: "2026-12-01T00:00:00Z",
  }) as unknown as ArchiveRecord;

test("比べた内容を文字にする。いちばん良い値に◎、URLは入れない", () => {
  const text = compareText([rec("A", "200万円", "2019"), rec("B", "180万円", "2018")]);
  assert.match(text, /^のこすで2台を比べました/);
  assert.match(text, /【1台目】/);
  assert.match(text, /支払総額：180万円（◎）/);
  assert.match(text, /年式：2019（◎）/);
  assert.doesNotMatch(text, /https?:/);
});
