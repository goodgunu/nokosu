import assert from "node:assert/strict";
import test from "node:test";
import { carsensorCatalogUrl, carsensorSimilarSearchUrl } from "../lib/carsensor-market-link";
import type { ArchiveRecord } from "../lib/types";

function car(over: Partial<ArchiveRecord> = {}): ArchiveRecord {
  return {
    id: "1",
    source: "carsensor",
    sourceUrl: "https://www.carsensor.net/usedcar/detail/AU1/index.html",
    savedAt: "2026-11-01T00:00:00.000Z",
    updatedAt: "2026-11-01T00:00:00.000Z",
    lastCheckedAt: "2026-11-01T00:00:00.000Z",
    availability: "ended",
    watchStatus: "passed",
    memo: "",
    title: "プリウス",
    maker: "トヨタ",
    model: "プリウス",
    color: "",
    totalPrice: "220万円",
    basePrice: "",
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
  } as ArchiveRecord;
}

test("コードがあれば車種一覧URL（index.html）", () => {
  const url = carsensorCatalogUrl({ csMakerCode: "TO", csModelCode: "051" });
  assert.equal(url, "https://www.carsensor.net/usedcar/bTO/s051/index.html");
  assert.equal(
    carsensorSimilarSearchUrl(car({ csMakerCode: "TO", csModelCode: "051" })),
    url,
  );
});

test("コードがなければフリーワード検索", () => {
  const url = carsensorSimilarSearchUrl(car({ csMakerCode: undefined, csModelCode: undefined }));
  assert.ok(url);
  assert.match(url!, /freeword/);
});

test("掲載中はボタン用URLを出してもよいが、UI側で隠す", () => {
  assert.ok(carsensorSimilarSearchUrl(car({ availability: "live", csMakerCode: "TO", csModelCode: "086" })));
});
