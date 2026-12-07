import assert from "node:assert/strict";
import test from "node:test";
import { chartGeometry, chartPointsOf, manYenLabel, priceChartSummary } from "../lib/price-chart";
import type { ArchiveRecord } from "../lib/types";

function rec(over: Partial<ArchiveRecord> = {}): ArchiveRecord {
  return {
    id: "AU1000000001",
    source: "carsensor",
    sourceUrl: "https://www.carsensor.net/usedcar/detail/AU1000000001/index.html",
    savedAt: "2026-11-01T00:00:00.000Z",
    updatedAt: "2026-11-20T00:00:00.000Z",
    lastCheckedAt: "2026-11-20T00:00:00.000Z",
    availability: "live",
    watchStatus: "watching",
    memo: "",
    title: "86 GT",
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

test("価格点列を時系列で整形し、同じ円はまとめる", () => {
  const points = chartPointsOf(
    rec({
      priceHistory: [
        { at: "2026-11-01T00:00:00.000Z", priceYen: 2_500_000, totalPrice: "250万円" },
        { at: "2026-11-05T00:00:00.000Z", priceYen: 2_500_000, totalPrice: "250万円" },
        { at: "2026-11-10T00:00:00.000Z", priceYen: 2_300_000, totalPrice: "230万円" },
      ],
      totalPrice: "220万円",
      priceYen: 2_200_000,
      lastCheckedAt: "2026-11-20T00:00:00.000Z",
    }),
  );
  assert.equal(points.length, 3);
  assert.equal(points[0].yen, 2_500_000);
  assert.equal(points[1].yen, 2_300_000);
  assert.equal(points[2].yen, 2_200_000);
  assert.equal(points[2].display, "220万円");
  assert.match(points[0].label, /\d+\/\d+/);
});

test("通算値下げ額と長期掲載＋値下げのハイライト", () => {
  const now = "2026-11-20T00:00:00.000Z";
  const summary = priceChartSummary(
    rec({
      listedAt: "2026-11-01T00:00:00.000Z",
      priceHistory: [
        { at: "2026-11-01T00:00:00.000Z", priceYen: 2_500_000, totalPrice: "250万円" },
        { at: "2026-11-15T00:00:00.000Z", priceYen: 2_200_000, totalPrice: "220万円" },
      ],
      totalPrice: "220万円",
      priceYen: 2_200_000,
    }),
    now,
  );
  assert.equal(summary.totalDropYen, 300_000);
  assert.equal(summary.totalDropLabel, "通算30万円値下げ");
  assert.equal(summary.longListedDrop, true);
  assert.match(summary.highlight, /掲載19日/);
  assert.match(summary.highlight, /通算30万円値下げ/);
  assert.equal(manYenLabel(100_000), "10万円");

  const short = priceChartSummary(
    rec({
      listedAt: "2026-11-18T00:00:00.000Z",
      priceHistory: [
        { at: "2026-11-18T00:00:00.000Z", priceYen: 2_300_000, totalPrice: "230万円" },
        { at: "2026-11-19T00:00:00.000Z", priceYen: 2_200_000, totalPrice: "220万円" },
      ],
    }),
    now,
  );
  assert.equal(short.longListedDrop, false);
  assert.equal(short.highlight, "");
  assert.ok(short.totalDropYen != null && short.totalDropYen > 0);
});

test("履歴がなくても保存価格を出し、最終確認日があれば平らな線になる", () => {
  const flat = priceChartSummary(
    rec({
      priceHistory: undefined,
      totalPrice: "220万円",
      priceYen: 2_200_000,
      savedAt: "2026-11-01T00:00:00.000Z",
      lastCheckedAt: "2026-11-20T00:00:00.000Z",
    }),
  );
  assert.equal(flat.points.length, 2);
  assert.equal(flat.points[0].yen, flat.points[1].yen);
  assert.equal(flat.totalDropYen, null);
  const geo = chartGeometry(flat.points);
  assert.equal(geo.dots.length, 2);
  assert.ok(geo.line.startsWith("M"));
  const multi = chartGeometry([
    { at: "a", label: "11/1", yen: 100, display: "x" },
    { at: "b", label: "11/2", yen: 80, display: "y" },
  ]);
  assert.match(multi.line, /^M/);
  assert.equal(multi.dots.length, 2);
  assert.ok(multi.dots[1].y > multi.dots[0].y); // 値下げは下へ
});

test("価格が変わらなくても、保存日と最終確認の2点でグラフを出せる", () => {
  const points = chartPointsOf(
    rec({
      priceHistory: [{ at: "2026-11-01T00:00:00.000Z", priceYen: 2_200_000, totalPrice: "220万円" }],
      totalPrice: "220万円",
      priceYen: 2_200_000,
      savedAt: "2026-11-01T00:00:00.000Z",
      lastCheckedAt: "2026-11-20T00:00:00.000Z",
    }),
  );
  assert.equal(points.length, 2);
  assert.equal(points[0].yen, 2_200_000);
  assert.equal(points[1].yen, 2_200_000);
});
