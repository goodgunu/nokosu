import assert from "node:assert/strict";
import test from "node:test";
import { sameModelKey, sameModelMarket } from "../lib/same-model-market";
import type { ArchiveRecord } from "../lib/types";

function car(id: string, over: Partial<ArchiveRecord> = {}): ArchiveRecord {
  return {
    id,
    source: "carsensor",
    sourceUrl: `https://www.carsensor.net/usedcar/detail/${id}/index.html`,
    savedAt: "2026-11-01T00:00:00.000Z",
    updatedAt: "2026-11-01T00:00:00.000Z",
    lastCheckedAt: "2026-11-01T00:00:00.000Z",
    availability: "live",
    watchStatus: "watching",
    memo: "",
    title: "86 2.0 GT",
    maker: "トヨタ",
    model: "86",
    color: "",
    totalPrice: "220万円",
    basePrice: "210万円",
    priceYen: 2_200_000,
    expenseNote: "",
    highlights: [],
    sections: [],
    equipment: [],
    shopName: "",
    shopAddress: "",
    shopUrl: "",
    qualityComment: "",
    photoCount: 0,
    photoTotal: 0,
    photosTruncated: false,
    savedPhotos: [],
    ...over,
  };
}

test("車種キーの正規化：グレード違いを同じ車種に揃える", () => {
  assert.equal(sameModelKey(car("1", { title: "86 2.0 GT" })), "トヨタ 86");
  assert.equal(sameModelKey(car("2", { title: "86 GTリミテッド", model: "86" })), "トヨタ 86");
  assert.equal(sameModelKey(car("3", { maker: "日産", model: "GT-R", title: "GT-R プレミアムエディション" })), "日産 GT-R");
  assert.equal(sameModelKey(car("4", { maker: "", model: "", title: "x" })), "");
  assert.equal(sameModelKey(car("5", { maker: "ＢＭＷ", model: "３２０ｉ", title: "３２０ｉ Ｍスポーツ" })), "BMW 320i");
});

test("最安・平均・最高・順位・平均差額・他車リスト", () => {
  const a = car("A", { totalPrice: "200万円", priceYen: 2_000_000, title: "86 GT" });
  const b = car("B", { totalPrice: "230万円", priceYen: 2_300_000, title: "86 GTリミテッド" });
  const c = car("C", { totalPrice: "260万円", priceYen: 2_600_000, title: "86 2.0 GT" });
  const other = car("D", { maker: "日産", model: "GT-R", title: "GT-R", totalPrice: "900万円", priceYen: 9_000_000 });
  const market = sameModelMarket(b, [a, b, c, other]);
  assert.ok(market);
  assert.equal(market!.key, "トヨタ 86");
  assert.equal(market!.count, 3);
  assert.equal(market!.minYen, 2_000_000);
  assert.equal(market!.maxYen, 2_600_000);
  assert.equal(market!.avgYen, 2_300_000);
  assert.equal(market!.rank, 2);
  assert.equal(market!.vsAvgYen, 0);
  assert.match(market!.vsAvgLabel, /平均と同じ/);
  assert.equal(market!.rangePct, 50);
  assert.equal(market!.peers.length, 2);
  assert.equal(market!.peers[0].id, "A"); // 安い順
  assert.equal(market!.peers[0].yen, 2_000_000);

  const cheap = sameModelMarket(a, [a, b, c]);
  assert.equal(cheap!.rank, 1);
  assert.ok(cheap!.vsAvgYen < 0);
  assert.match(cheap!.vsAvgLabel, /安い/);
  assert.equal(cheap!.rangePct, 0);
});

test("1台のみ・価格欠損は相場カードを出さない／ヒント用に count=1", () => {
  const only = car("ONLY");
  const market = sameModelMarket(only, [only]);
  assert.ok(market);
  assert.equal(market!.count, 1);
  assert.equal(market!.peers.length, 0);

  const noPrice = car("NP", { totalPrice: "", basePrice: "", priceYen: null });
  assert.equal(sameModelMarket(noPrice, [noPrice, only]), null);

  const unknown = car("U", { maker: "", model: "", title: "?" });
  assert.equal(sameModelKey(unknown), "");
  assert.equal(sameModelMarket(unknown, [unknown]), null);
});
