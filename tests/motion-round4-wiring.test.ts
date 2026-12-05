import assert from "node:assert/strict";
import test from "node:test";
import { photoOriginPrefix, rememberPhotoOrigin } from "../lib/listing-cache";
import { sameModelDistribution, sameModelMarket } from "../lib/same-model-market";
import type { ArchiveRecord } from "../lib/types";

function car(id: string, yen: number, over: Partial<ArchiveRecord> = {}): ArchiveRecord {
  return {
    id,
    source: "carsensor",
    sourceUrl: `https://www.carsensor.net/usedcar/detail/${id}/index.html`,
    savedAt: "2026-11-01T00:00:00.000Z",
    updatedAt: "2026-11-02T00:00:00.000Z",
    lastCheckedAt: "2026-11-01T00:00:00.000Z",
    availability: "live",
    watchStatus: "watching",
    memo: "",
    title: "86 GT",
    maker: "トヨタ",
    model: "86",
    color: "",
    totalPrice: `${Math.round(yen / 10_000)}万円`,
    basePrice: "",
    priceYen: yen,
    expenseNote: "",
    highlights: [],
    sections: [],
    equipment: [],
    shopName: "",
    shopAddress: "",
    shopUrl: "",
    photoCount: 3,
    ...over,
  } as ArchiveRecord;
}

test("相場の棒: 最安・最高・平均・この車の位置と読み上げ文を作る", () => {
  const a = car("A", 2_000_000);
  const b = car("B", 2_300_000);
  const c = car("C", 2_600_000);
  const market = sameModelMarket(b, [a, b, c])!;
  const d = sameModelDistribution(market);
  assert.equal(d.min, 2_000_000);
  assert.equal(d.max, 2_600_000);
  assert.equal(d.median, 2_300_000);
  assert.equal(d.value, 2_300_000);
  assert.ok(d.label.length > 10);
  assert.match(d.label, /3台中2番目/);
});

test("相場の棒: この車が範囲の外でも、棒の端からはみ出さない", () => {
  const market = sameModelMarket(car("A", 2_000_000), [car("A", 2_000_000), car("B", 2_400_000)])!;
  const d = sameModelDistribution(market);
  assert.ok(d.value >= d.min && d.value <= d.max);
});

test("相場の他の車: 写真の枚数と更新日時を持つ（サムネ用）", () => {
  const a = car("A", 2_000_000, { photoCount: 0 });
  const b = car("B", 2_300_000, { photoCount: 5, updatedAt: "2026-11-05T00:00:00.000Z" });
  const market = sameModelMarket(a, [a, b])!;
  assert.equal(market.peers.length, 1);
  assert.equal(market.peers[0].photoCount, 5);
  assert.equal(market.peers[0].updatedAt, "2026-11-05T00:00:00.000Z");
});

test("写真の共有要素の名前: 来た画面を覚えて、覚えていなければ一覧（photo）", () => {
  assert.equal(photoOriginPrefix("never-seen"), "photo");
  rememberPhotoOrigin("x1", "cmp-photo");
  assert.equal(photoOriginPrefix("x1"), "cmp-photo");
  rememberPhotoOrigin("x1", "mkt-photo");
  assert.equal(photoOriginPrefix("x1"), "mkt-photo");
  rememberPhotoOrigin("x1", "photo");
  assert.equal(photoOriginPrefix("x1"), "photo");
});

test("写真の来た画面の記憶は20件まで（古いものから忘れる）", () => {
  for (let i = 0; i < 25; i += 1) rememberPhotoOrigin(`old-${i}`, "cmp-photo");
  assert.equal(photoOriginPrefix("old-0"), "photo");
  assert.equal(photoOriginPrefix("old-24"), "cmp-photo");
});
