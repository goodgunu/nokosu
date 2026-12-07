import { jstDateKey } from "@/lib/listing-age";
import type { ArchiveRecord } from "@/lib/types";

// おく（きなこ）と同じ言い方にそろえる
export const ALREADY_SAVED_LABEL = "もう保存しています";
export const RESAVED_NOTICE = "すでに保存してあります。内容を更新しました。";

export function findSaved<T extends Pick<ArchiveRecord, "id">>(listings: T[], id: string | undefined | null): T | undefined {
  if (!id) return undefined;
  return listings.find((item) => item.id === id);
}

/** 「もう保存しています（2026/12/01に保存）」 */
export function alreadySavedText(record: Pick<ArchiveRecord, "savedAt"> | undefined): string {
  if (!record) return "";
  const day = jstDateKey(record.savedAt);
  return day ? `${ALREADY_SAVED_LABEL}（${day.replace(/-/g, "/")}に保存）` : ALREADY_SAVED_LABEL;
}

export function savedDetailHref(id: string): string {
  return `/listings/${id}`;
}
