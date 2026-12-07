import test from "node:test";
import assert from "node:assert/strict";
import { myCarAfterStatus, sanitizeMyCar, snapshotForMyCar } from "../lib/my-car";
import type { ArchiveRecord } from "../lib/types";

const rec = {
  id: "AU1", title: "トヨタ プリウス S", totalPrice: "200万円", basePrice: "180万円", shopName: "A店", sourceUrl: "https://www.carsensor.net/x",
  highlights: [{ label: "年式", value: "2019(R01)" }, { label: "走行距離", value: "3.2万km" }], sections: [], watchStatus: "watching",
} as unknown as ArchiveRecord;

test("買ったにしたときの掲載内容を残す", () => {
  const snap = snapshotForMyCar(rec, "2026-12-07T02:00:00Z");
  assert.equal(snap.totalPrice, "200万円");
  assert.equal(snap.year, "2019");
  assert.equal(snap.shopName, "A店");
  assert.ok(snap.mileage.includes("3.2"));
  assert.deepEqual(sanitizeMyCar(snap), snap);
  assert.equal(sanitizeMyCar({ at: "x" }), undefined);
  assert.equal(sanitizeMyCar(null), undefined);
});

test("買ったで作る・すでにあれば変えない・ほかに戻すと外す", () => {
  const first = myCarAfterStatus(rec, "bought", "2026-12-07T02:00:00Z")!;
  assert.equal(first.at, "2026-12-07T02:00:00Z");
  const later = { ...rec, totalPrice: "150万円", myCar: first } as ArchiveRecord;
  assert.equal(myCarAfterStatus(later, "bought")!.totalPrice, "200万円");
  assert.equal(myCarAfterStatus(later, "watching"), undefined);
});
