import assert from "node:assert/strict";
import test from "node:test";
import {
  isExtraActive,
  manYenToYen,
  matchesExtra,
  matchesQuery,
  NO_EXTRA_FILTER,
  parseFilterNumber,
  type ExtraFilter,
} from "../lib/library-filter";
import type { ArchiveRecord } from "../lib/types";

function car(over: Partial<ArchiveRecord> = {}): ArchiveRecord {
  return {
    id: "x",
    source: "carsensor",
    sourceUrl: "https://www.carsensor.net/usedcar/detail/x/index.html",
    savedAt: "2026-11-01T00:00:00.000Z",
    updatedAt: "2026-11-01T00:00:00.000Z",
    lastCheckedAt: "2026-11-01T00:00:00.000Z",
    availability: "live",
    watchStatus: "watching",
    memo: "赤が好き",
    title: "86 GT",
    maker: "トヨタ",
    model: "86",
    color: "",
    totalPrice: "220万円",
    basePrice: "210万円",
    priceYen: 2_200_000,
    expenseNote: "",
    highlights: [
      { label: "年式", value: "2018年" },
      { label: "走行距離", value: "3.5万km" },
    ],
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
  } as ArchiveRecord;
}

test("万円と数字の読み取り", () => {
  assert.equal(manYenToYen("220"), 2_200_000);
  assert.equal(manYenToYen(""), null);
  assert.equal(parseFilterNumber("3,500"), 3500);
});

test("価格帯・年式・走行距離で絞る", () => {
  const a = car();
  const base: ExtraFilter = { ...NO_EXTRA_FILTER };
  assert.equal(matchesExtra(a, { ...base, priceMinYen: 2_000_000, priceMaxYen: 2_500_000 }), true);
  assert.equal(matchesExtra(a, { ...base, priceMaxYen: 2_000_000 }), false);
  assert.equal(matchesExtra(a, { ...base, yearMin: 2017, yearMax: 2019 }), true);
  assert.equal(matchesExtra(a, { ...base, yearMin: 2020 }), false);
  assert.equal(matchesExtra(a, { ...base, distanceMaxKm: 40_000 }), true);
  assert.equal(matchesExtra(a, { ...base, distanceMaxKm: 20_000 }), false);
  assert.equal(isExtraActive({ ...base, yearMin: 2018 }), true);
  assert.equal(isExtraActive(NO_EXTRA_FILTER), false);
});

test("キーワードはメモも見る", () => {
  assert.equal(matchesQuery(car(), "赤"), true);
  assert.equal(matchesQuery(car(), "BMW"), false);
});

test("0件のときに見せる、いまの条件の一覧", async () => {
  const { activeFilterLabels, NO_EXTRA_FILTER } = await import("../lib/library-filter");
  assert.deepEqual(activeFilterLabels("", "all", NO_EXTRA_FILTER), []);
  assert.deepEqual(
    activeFilterLabels(" 赤 ", "goonet", { ...NO_EXTRA_FILTER, favoritesOnly: true, availability: "live", priceMaxYen: 1_000_000 }),
    ["検索「赤」", "グーネット", "掲載中だけ", "お気に入りだけ", "支払総額"],
  );
});
