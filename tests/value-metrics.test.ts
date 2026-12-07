import test from "node:test";
import assert from "node:assert/strict";
import { carAgeYears, pricePer10kKmYen, pricePerYearYen, valueMetricLabels } from "../lib/value-metrics";
import { COMPARE_ROWS } from "../lib/compare-rows";
import type { ArchiveRecord } from "../lib/types";

const rec = (totalPrice: string, year?: string, km?: string) =>
  ({
    totalPrice, basePrice: "", priceYen: null, sections: [],
    highlights: [...(year ? [{ label: "年式", value: year }] : []), ...(km ? [{ label: "走行距離", value: km }] : [])],
  }) as unknown as ArchiveRecord;
const now = new Date("2026-12-07T03:00:00Z");

test("走行1万kmあたり・年式1年あたり", () => {
  const r = rec("200万円", "2018", "8万km");
  assert.equal(pricePer10kKmYen(r), 250_000);
  assert.equal(carAgeYears(r, now), 8);
  assert.equal(pricePerYearYen(r, now), 250_000);
  assert.deepEqual(valueMetricLabels(r, now), { per10kKm: "25万円", perYear: "25万円" });
});

test("目安にならないときは出さない", () => {
  assert.equal(pricePer10kKmYen(rec("200万円", "2026", "3,000km")), null); // 5千km未満
  assert.equal(carAgeYears(rec("200万円", "2026"), now), 1);
  assert.equal(pricePerYearYen(rec("200万円"), now), null);
  assert.equal(pricePer10kKmYen(rec("", "2018", "8万km")), null);
  const row = COMPARE_ROWS.find((r) => r.label.startsWith("1万km"))!;
  assert.equal(row.show!([rec("", "2018")]), false);
  assert.equal(row.value(rec("200万円", "2018", "8万km")), "25万円");
});
