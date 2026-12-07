import type { ArchiveRecord } from "@/lib/types";

// 掲載日数バッジ。日付の区切りは日本時間（JST, UTC+9）で数える
const JST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

function toMs(value: string | number | Date | undefined | null): number | null {
  if (value == null || value === "") return null;
  const ms = value instanceof Date ? value.getTime() : typeof value === "number" ? value : Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

// 日本時間の暦日の通し番号（1970-01-01 JST = 0）
function jstDayNumber(ms: number): number {
  return Math.floor((ms + JST_OFFSET_MS) / DAY_MS);
}

// 日本時間の日付 YYYY-MM-DD（不正なら空文字）
export function jstDateKey(value: string | number | Date | undefined | null): string {
  const ms = toMs(value);
  if (ms == null) return "";
  return new Date(ms + JST_OFFSET_MS).toISOString().slice(0, 10);
}

// from から to までの日本時間の暦日の差（マイナスは0）。どちらか不正なら null
export function jstDaysBetween(from: string | number | Date | undefined | null, to: string | number | Date | undefined | null): number | null {
  const a = toMs(from);
  const b = toMs(to);
  if (a == null || b == null) return null;
  return Math.max(0, jstDayNumber(b) - jstDayNumber(a));
}

// 日本時間の「M月D日」
export function jstMonthDay(value: string | number | Date | undefined | null): string {
  const key = jstDateKey(value);
  if (!key) return "";
  const [, month, day] = key.split("-");
  return `${Number(month)}月${Number(day)}日`;
}

// 日本時間の「YYYY年M月D日」
export function jstFullDate(value: string | number | Date | undefined | null): string {
  const key = jstDateKey(value);
  if (!key) return "";
  const [year, month, day] = key.split("-");
  return `${year}年${Number(month)}月${Number(day)}日`;
}

export type AgeBadge = {
  // listed = 掲載サイトの掲載開始日から / saved = のこすに保存した日から
  kind: "listed" | "saved";
  days: number;
  label: string;
  // 読み上げ・ツールチップ用の説明
  title: string;
};

// 掲載開始日（listedAt）が取れていれば「掲載から○日」、取れないときは「保存から○日」。
// 掲載が終わった車は、終了日までの日数で止める（掲載開始日があるときは「掲載○日で終了」）
export function listingAgeBadge(
  record: Pick<ArchiveRecord, "listedAt" | "savedAt" | "availability" | "endInfo">,
  now: string | number | Date = Date.now(),
): AgeBadge | null {
  const ended = record.availability === "ended";
  const endAt = ended && record.endInfo?.at && toMs(record.endInfo.at) != null ? record.endInfo.at : null;
  const listedMs = toMs(record.listedAt);
  if (listedMs != null) {
    const until = endAt ?? now;
    const days = jstDaysBetween(listedMs, until);
    if (days != null) {
      const since = jstFullDate(listedMs);
      if (endAt) {
        return { kind: "listed", days, label: `掲載${days}日で終了`, title: `掲載開始 ${since}（掲載サイトの表示）から終了まで${days}日` };
      }
      return {
        kind: "listed",
        days,
        label: days === 0 ? "本日掲載" : `掲載から${days}日`,
        title: `掲載開始 ${since}（掲載サイトの表示）から${days}日`,
      };
    }
  }
  const days = jstDaysBetween(record.savedAt, endAt ?? now);
  if (days == null) return null;
  const since = jstFullDate(record.savedAt);
  return {
    kind: "saved",
    days,
    label: days === 0 ? "本日保存" : `保存から${days}日`,
    title: `のこすに保存した日（${since}）から${days}日。掲載開始日は掲載サイトから取れませんでした`,
  };
}

// 長期在庫のサイン。掲載開始日が分かれば掲載から90日以上、分からなければ保存から60日以上で、まだ掲載中の車だけ
export const LONG_STOCK_LISTED_DAYS = 90;
export const LONG_STOCK_SAVED_DAYS = 60;

export function longStockSignal(
  record: Pick<ArchiveRecord, "listedAt" | "savedAt" | "availability" | "endInfo">,
  now: string | number | Date = Date.now(),
): { days: number; label: string; title: string } | null {
  if (record.availability === "ended") return null;
  const badge = listingAgeBadge(record, now);
  if (!badge) return null;
  const limit = badge.kind === "listed" ? LONG_STOCK_LISTED_DAYS : LONG_STOCK_SAVED_DAYS;
  if (badge.days < limit) return null;
  const basis = badge.kind === "listed" ? `掲載から${badge.days}日` : `保存してから${badge.days}日（掲載開始日は不明）`;
  return { days: badge.days, label: "掲載が長め・交渉の余地ありかも", title: `${basis}たっています。値引きや諸費用の相談がしやすいことがあります（目安です）` };
}
