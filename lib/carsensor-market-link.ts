// カーセンサー相場ページへのリンクURL組み立てのみ。取得・スクレイピングはしない。
import { sameModelKey } from "@/lib/same-model-market";
import type { ArchiveRecord } from "@/lib/types";

export type CarsensorMarketLinkInput = Pick<ArchiveRecord, "maker" | "model" | "title" | "sourceUrl">;

/**
 * 同じ車種のカーセンサー相場（または検索）ページURL。
 * 保存データにメーカー／車種コードがないため、車種名のフリーワード検索URLを返す。
 * robots.txt で Disallow の /usedcar/search.php は使わない。
 * 車種が取れなければ null。
 */
export function carsensorMarketUrl(record: CarsensorMarketLinkInput): string | null {
  const key = sameModelKey(record);
  if (!key) return null;
  // encodeURIComponent はスペースを %20 にする。カーセンサーの freeword パスで 200 を確認済み。
  return `https://www.carsensor.net/usedcar/freeword/${encodeURIComponent(key)}/index.html`;
}
