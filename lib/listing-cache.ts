// 一覧で持っている車のデータを、詳細へ移る間だけ覚えておく（詳細をすぐ描けると、写真が一覧からつながって見える）
import type { ArchiveRecord } from "@/lib/types";

const cache = new Map<string, ArchiveRecord>();

export function rememberListing(record: ArchiveRecord): void {
  cache.set(record.id, record);
  if (cache.size > 20) cache.delete(cache.keys().next().value as string);
}

export function peekListing(id: string): ArchiveRecord | undefined {
  return cache.get(id);
}

// 詳細の一番上の写真が、どの画面の写真から来たか（共有要素の名前の頭につける）。
//   photo = 一覧、cmp-photo = 比較、mkt-photo = 同じ車種の相場
export type PhotoOrigin = "photo" | "cmp-photo" | "mkt-photo";

const ORIGINS: readonly PhotoOrigin[] = ["photo", "cmp-photo", "mkt-photo"];
const origins = new Map<string, PhotoOrigin>();

export function rememberPhotoOrigin(id: string, origin: PhotoOrigin): void {
  origins.delete(id);
  origins.set(id, origin);
  if (origins.size > 20) origins.delete(origins.keys().next().value as string);
}

export function photoOriginPrefix(id: string): PhotoOrigin {
  const found = origins.get(id);
  return found && ORIGINS.includes(found) ? found : "photo";
}
