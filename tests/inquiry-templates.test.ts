import test from "node:test";
import assert from "node:assert/strict";
import { buildInquiry, INQUIRY_TEMPLATES } from "../lib/inquiry-templates";
import type { ArchiveRecord } from "../lib/types";

const record = {
  title: "トヨタ プリウス S", maker: "トヨタ", model: "プリウス", shopName: "テスト自動車", sourceUrl: "https://www.carsensor.net/usedcar/detail/AU0000000000/index.html",
  totalPrice: "189.5万円", basePrice: "170万円", priceYen: null,
  highlights: [{ label: "年式", value: "2019年" }, { label: "走行距離", value: "3.2万km" }], sections: [],
} as unknown as ArchiveRecord;

test("問い合わせの下書き：車名・価格・URL・店名が入り、種類ごとに本文が変わる", () => {
  const texts = INQUIRY_TEMPLATES.map((item) => buildInquiry(item.id, record, "山田"));
  for (const text of texts) {
    assert.match(text, /テスト自動車 様/);
    assert.match(text, /189\.5万円/);
    assert.match(text, /AU0000000000/);
    assert.match(text, /2019年・3\.2万km/);
    assert.match(text, /山田$/);
  }
  assert.equal(new Set(texts).size, texts.length);
  assert.match(buildInquiry("underbody", record), /下回り/);
  assert.match(buildInquiry("stock", { ...record, shopName: "" } as ArchiveRecord), /ご担当者 様[\s\S]*（お名前）$/);
});
