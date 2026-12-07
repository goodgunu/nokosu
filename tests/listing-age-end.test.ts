import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { jstDateKey, jstDaysBetween, jstMonthDay, listingAgeBadge } from "../lib/listing-age";
import { endSummary, sanitizeEndInfo, withEndInfo } from "../lib/listing-end";
import { kabahaListedAt, parseKabahaHtml } from "../lib/parse-kabaha";
import { parseYahooAuctionHtml } from "../lib/parse-yahoo-auction";
import { sanitizeImportedRecord } from "../lib/save-kept";
import type { ArchiveRecord } from "../lib/types";

const fixture = (name: string) => fs.readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8");

function rec(over: Partial<ArchiveRecord> = {}): ArchiveRecord {
  return {
    id: "AU1234567890",
    source: "carsensor",
    sourceUrl: "https://www.carsensor.net/usedcar/detail/AU1234567890/index.html",
    savedAt: "2026-11-01T03:00:00.000Z",
    updatedAt: "2026-11-01T03:00:00.000Z",
    lastCheckedAt: "2026-11-01T03:00:00.000Z",
    availability: "live",
    watchStatus: "watching",
    memo: "",
    title: "テスト車",
    maker: "",
    model: "",
    color: "",
    totalPrice: "120万円",
    basePrice: "110万円",
    priceYen: 1200000,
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

test("JSTの日付またぎで日数を数える", () => {
  // UTC 14:59 = JST 23:59、UTC 15:00 = JST 翌0:00
  assert.equal(jstDateKey("2026-12-02T14:59:59Z"), "2026-12-02");
  assert.equal(jstDateKey("2026-12-02T15:00:00Z"), "2026-12-03");
  assert.equal(jstDaysBetween("2026-12-02T14:59:59Z", "2026-12-02T15:00:00Z"), 1);
  // 同じUTC日付でもJSTでは日が変わる
  assert.equal(jstDaysBetween("2026-12-02T10:00:00Z", "2026-12-02T16:00:00Z"), 1);
  // UTCでは日が変わるがJSTでは同じ日（JST 9:00〜23:59）
  assert.equal(jstDaysBetween("2026-12-02T00:00:00Z", "2026-12-02T14:00:00Z"), 0);
  assert.equal(jstDaysBetween("2026-12-01T23:30:00Z", "2026-12-02T00:30:00Z"), 0);
  assert.equal(jstDaysBetween("2026-12-05T00:00:00Z", "2026-12-01T00:00:00Z"), 0);
  assert.equal(jstDaysBetween("bad", "2026-12-01T00:00:00Z"), null);
  assert.equal(jstMonthDay("2026-10-17T07:26:53Z"), "10月17日");
});

test("掲載開始日があれば「掲載から○日」、無ければ「保存から○日」", () => {
  const now = Date.parse("2026-12-03T05:00:00Z");
  const listed = listingAgeBadge(rec({ listedAt: "2026-11-20T15:30:00Z" }), now);
  assert.equal(listed?.kind, "listed");
  assert.equal(listed?.label, "掲載から12日");
  const today = listingAgeBadge(rec({ listedAt: "2026-12-02T15:10:00Z" }), now);
  assert.equal(today?.label, "本日掲載");
  const saved = listingAgeBadge(rec(), now);
  assert.equal(saved?.kind, "saved");
  assert.equal(saved?.label, "保存から32日");
  assert.match(saved?.title ?? "", /保存した日/);
  const savedToday = listingAgeBadge(rec({ savedAt: "2026-12-02T15:00:00Z" }), now);
  assert.equal(savedToday?.label, "本日保存");
  // 掲載開始日がおかしい値なら保存日に戻す
  assert.equal(listingAgeBadge(rec({ listedAt: "not-a-date" }), now)?.kind, "saved");
  // 終了した車は終了日で止める
  const ended = listingAgeBadge(
    rec({ listedAt: "2026-10-10T06:09:02Z", availability: "ended", endInfo: { at: "2026-10-17T07:26:53Z", exact: true, price: "75.1万円", priceYen: 751000, label: "落札価格" } }),
    now,
  );
  assert.equal(ended?.label, "掲載7日で終了");
});

test("掲載終了に変わったときに最終価格と終了日を残す", () => {
  const now = new Date("2026-12-03T22:05:00Z");
  const live = rec();
  const ended = withEndInfo(live, { ...live, availability: "ended" }, { now });
  assert.deepEqual(ended.endInfo, { at: now.toISOString(), exact: false, price: "120万円", priceYen: 1200000, label: "最終価格" });
  assert.equal(endSummary(ended)?.dateLabel, "12月4日ごろ終了");
  assert.equal(endSummary(ended)?.price, "120万円");
  // 次の日の確認でも、最初の記録を上書きしない
  const later = withEndInfo(ended, { ...ended, totalPrice: "999万円" }, { now: new Date("2026-12-05T22:00:00Z") });
  assert.equal(later.endInfo?.at, now.toISOString());
  assert.equal(later.endInfo?.price, "120万円");
  // サイトの終了日時が取れたら差し替える
  const exact = withEndInfo(ended, { ...ended }, { siteEndedAt: "2026-12-03T12:00:00.000Z", finalLabel: "落札価格", finalPrice: "118万円" });
  assert.equal(exact.endInfo?.exact, true);
  assert.equal(exact.endInfo?.label, "落札価格");
  assert.equal(endSummary(exact)?.dateLabel, "12月3日 終了");
  // 前から終了していて記録が無い古いデータには日付を作らない
  const legacy = rec({ availability: "ended" });
  const refreshed = withEndInfo(legacy, { ...legacy }, { now });
  assert.equal(refreshed.endInfo, undefined);
  assert.equal(endSummary(refreshed)?.dateLabel, "終了日不明");
  assert.equal(endSummary(refreshed)?.price, "120万円");
  // 掲載中に戻ったら記録を外す
  assert.equal(withEndInfo(ended, { ...ended, availability: "live" }).endInfo, undefined);
  assert.equal(endSummary(rec()), null);
  // ヤフオクの落札なし
  const noBid = withEndInfo(live, { ...live, availability: "ended", totalPrice: "落札なし", basePrice: "50万円" }, { now });
  assert.equal(noBid.endInfo?.price, "50万円");
});

test("古い保存データ・読み込みデータとの互換", () => {
  assert.equal(sanitizeEndInfo(undefined), undefined);
  assert.equal(sanitizeEndInfo({ at: "x" }), undefined);
  assert.deepEqual(sanitizeEndInfo({ at: "2026-10-17T07:26:53Z", price: "75.1万円" }), {
    at: "2026-10-17T07:26:53Z",
    exact: false,
    price: "75.1万円",
    priceYen: null,
    label: "最終価格",
  });
  const imported = sanitizeImportedRecord({
    ...rec({ availability: "ended" }),
    listedAt: "2026-10-10T06:09:02Z",
    endInfo: { at: "2026-10-17T07:26:53Z", exact: true, price: "75.1万円", priceYen: 751000, label: "落札価格" },
  });
  assert.equal(imported?.listedAt, "2026-10-10T06:09:02Z");
  assert.equal(imported?.endInfo?.label, "落札価格");
  const old = sanitizeImportedRecord(rec());
  assert.equal(old?.listedAt, undefined);
  assert.equal(old?.endInfo, undefined);
});

test("ヤフオク: 開始日時・終了日時・落札価格を読む", () => {
  const html = fixture("yahoo-b1247824667.html").replace('"endTime"', '"startTime": "2026-10-10T15:09:02+09:00", "endTime"');
  const result = parseYahooAuctionHtml(html, "https://auctions.yahoo.co.jp/jp/auction/b1247824667", Date.parse("2026-10-17T16:40:00+09:00"));
  assert.equal(result.status, "ok");
  if (result.status !== "ok") return;
  assert.equal(result.listing.listedAt, "2026-10-10T06:09:02.000Z");
  assert.equal(result.listing.ended, true);
  assert.equal(result.listing.endedAt, "2026-10-17T07:26:53.000Z");
  assert.ok(result.listing.finalLabel?.startsWith("落札価格") || result.listing.finalLabel?.startsWith("最終価格"));
  assert.equal(result.listing.finalPrice, result.listing.basePrice);
});

test("カババ: 「公開」の日付を掲載開始日として読む", () => {
  assert.equal(kabahaListedAt('<p>公開 <time datetime="2026-10-16T06:20:59.160364">x</time>'), "2026-10-15T21:20:59.000Z");
  assert.equal(kabahaListedAt("<p>最終更新 <time datetime=\"2026-10-16T06:20:59\">"), "");
  const live = parseKabahaHtml(fixture("kabaha-live.html"), "https://www.car-byebuy.com/Trade/Cars/Details/1");
  assert.equal(live.status, "ok");
  if (live.status === "ok") assert.equal(jstDateKey(live.listing.listedAt), "2026-10-16");
});

test("長期在庫のサイン：掲載から90日／保存から60日以上の掲載中だけ", async () => {
  const { longStockSignal } = await import("../lib/listing-age");
  const now = "2026-12-07T03:00:00Z";
  assert.equal(longStockSignal({ savedAt: "2026-11-01T00:00:00Z", availability: "live" } as never, now), null);
  assert.match(longStockSignal({ savedAt: "2026-10-01T00:00:00Z", availability: "live" } as never, now)!.label, /交渉の余地/);
  assert.equal(longStockSignal({ savedAt: "2026-10-01T00:00:00Z", availability: "ended" } as never, now), null);
  assert.equal(longStockSignal({ savedAt: "2026-12-01T00:00:00Z", listedAt: "2026-10-01T00:00:00Z", availability: "live" } as never, now), null);
  assert.ok(longStockSignal({ savedAt: "2026-12-01T00:00:00Z", listedAt: "2026-08-01T00:00:00Z", availability: "live" } as never, now));
});
