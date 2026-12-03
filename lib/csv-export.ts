// 保存している車の一覧を CSV にする（Excel で文字化けしないよう、先頭に BOM を付けた UTF-8）。
// 画面からもテストからも使う純粋な関数だけを置く
import { cardInfo } from "@/lib/card-info";
import { factValue, isBlankValue, vehicleHeading } from "@/lib/format";
import { endSummary } from "@/lib/listing-end";
import { jstDateKey, listingAgeBadge } from "@/lib/listing-age";
import { SOURCE_LABEL, sourceOf } from "@/lib/sites";
import { watchLabel, type ArchiveRecord } from "@/lib/types";

export const CSV_BOM = "\uFEFF";

// 1つのセルを CSV 用に整える。
// - カンマ・改行・ダブルクォートを含むときは "..." で囲み、" は "" にする
// - =, +, -, @, タブ, CR で始まる文字列は、Excel が数式として実行しないよう先頭に ' を付ける（CSVインジェクション対策）
export function csvCell(value: unknown): string {
  let text = value == null ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  if (/[",\r\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function toCsv(rows: unknown[][]): string {
  // Excel が読みやすい CRLF 区切り
  return CSV_BOM + rows.map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

function fact(record: ArchiveRecord, ...labels: string[]): string {
  for (const label of labels) {
    const value = factValue(record, label);
    if (value && !isBlankValue(value)) return value.replace(/\s+/g, " ").trim();
  }
  return "";
}

function firstSavedPrice(record: ArchiveRecord): string {
  const first = (record.priceHistory ?? []).find((point) => point.totalPrice || point.priceYen != null);
  if (!first) return record.totalPrice || record.basePrice || "";
  return first.totalPrice || (first.priceYen != null ? `${first.priceYen.toLocaleString("ja-JP")}円` : "");
}

function memoText(record: ArchiveRecord): string {
  if (record.memoEntries?.length) return record.memoEntries.map((entry) => entry.text.trim()).filter(Boolean).join("\n");
  return record.memo.trim();
}

export const CSV_COLUMNS = [
  "車名",
  "メーカー",
  "掲載サイト",
  "掲載状況",
  "支払総額（現在／終了時）",
  "車両本体価格",
  "初回保存時の価格",
  "終了時の価格の見出し",
  "終了日",
  "年式",
  "走行距離",
  "色",
  "修復歴",
  "車検",
  "地域",
  "販売店・出品者",
  "掲載日数",
  "掲載開始日",
  "お気に入り",
  "検討状況",
  "検討メモ",
  "保存日",
  "最終確認日",
  "掲載元URL",
] as const;

export function recordCsvRow(record: ArchiveRecord, now: string | number | Date = Date.now()): string[] {
  const heading = vehicleHeading(record);
  const info = cardInfo(record);
  const end = endSummary(record);
  const age = listingAgeBadge(record, now);
  const availability = record.availability === "ended" ? "掲載終了" : record.availability === "live" ? "掲載中" : "未確認";
  return [
    heading.heading || record.title,
    heading.maker || record.maker,
    SOURCE_LABEL[sourceOf(record)],
    availability,
    end ? end.price : record.totalPrice || "",
    record.basePrice || "",
    firstSavedPrice(record),
    end ? end.priceLabel : "",
    end ? (end.dateLabel === "終了日不明" ? "不明" : jstDateKey(record.endInfo?.at)) || "不明" : "",
    info.year,
    info.distance,
    info.color,
    info.repairText,
    fact(record, "車検有無", "車検"),
    info.region,
    record.shopName || "",
    age ? age.label : "",
    jstDateKey(record.listedAt),
    record.favorite ? "はい" : "",
    watchLabel(record.watchStatus),
    memoText(record),
    jstDateKey(record.savedAt),
    jstDateKey(record.lastCheckedAt),
    record.sourceUrl,
  ];
}

export function buildListingsCsv(records: ArchiveRecord[], now: string | number | Date = Date.now()): string {
  return toCsv([[...CSV_COLUMNS], ...records.map((record) => recordCsvRow(record, now))]);
}

export function csvFilename(now: string | number | Date = Date.now()): string {
  return `nokosu-list-${jstDateKey(now) || "export"}.csv`;
}
