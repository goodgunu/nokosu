import assert from "node:assert/strict";
import { existsSync, statSync } from "node:fs";
import test from "node:test";
import { OG_TITLE_LIMIT, ogCardData, splitMaker, truncateTitle } from "../lib/share-og";
import type { PublicListing } from "../lib/share";

function listing(over: Partial<PublicListing> = {}): PublicListing {
  return {
    name: "日産 GT-R プレミアムエディション",
    year: "2019年式",
    priceLabel: "支払総額",
    price: "498.0万円",
    availability: "live",
    sourceUrl: "https://example.com",
    equipment: [],
    mileage: "3.2万km",
    color: "",
    repairHistory: "なし",
    photoCount: 1,
    coverIndex: 0,
    sharedAt: "2026-10-20T00:00:00.000Z",
    ...over,
  };
}

test("車名・メーカー・価格・スペックを整える", () => {
  const d = ogCardData(listing());
  assert.equal(d.maker, "日産");
  assert.equal(d.title, "GT-R プレミアムエディション");
  assert.equal(d.priceLabel, "支払総額");
  assert.equal(d.price, "498.0万円");
  assert.deepEqual(d.facts, ["2019年式", "3.2万km", "修復歴なし"]);
  assert.deepEqual(d.badges, []);
  assert.match(d.alt, /日産 GT-R プレミアムエディション 2019年式/);
});

test("値下げ中は緑バッジ、掲載終了は終了バッジ（終了が優先）", () => {
  assert.deepEqual(ogCardData(listing({ priceDropLabel: "10万円値下げ" })).badges, [{ kind: "drop", text: "10万円値下げ" }]);
  assert.deepEqual(ogCardData(listing({ availability: "ended", priceDropLabel: "10万円値下げ" })).badges, [{ kind: "ended", text: "掲載終了" }]);
});

test("長い車名は省略し、古い共有（項目なし）・価格なしでも壊れない", () => {
  const long = "あ".repeat(80);
  const t = truncateTitle(long);
  assert.equal(Array.from(t).length, OG_TITLE_LIMIT);
  assert.ok(t.endsWith("…"));
  const old = ogCardData({ name: "", year: "", priceLabel: "支払総額", price: "", availability: "live", sourceUrl: "", equipment: [], photoCount: 0, coverIndex: 0, sharedAt: "x" });
  assert.equal(old.title, "保存した車");
  assert.equal(old.price, "");
  assert.deepEqual(old.facts, []);
  assert.equal(splitMaker("GT-R").maker, "");
  assert.deepEqual(splitMaker("BMW 320i"), { maker: "BMW", model: "320i" });
});

test("日本語フォントが同梱されている", () => {
  assert.ok(existsSync("lib/fonts/NotoSansJP-Bold-subset.otf"));
  assert.ok(statSync("lib/fonts/NotoSansJP-Bold-subset.otf").size > 500_000);
});
