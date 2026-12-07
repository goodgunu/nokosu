import { fetchListing } from "@/lib/fetch-listing";
import { checkDue, priceHistoryAfter } from "@/lib/price-history";
import { recordFromListing } from "@/lib/save-kept";
import { withEndInfo } from "@/lib/listing-end";
import { folderOfRecordPath, listAllStoredRecords, writeStoredRecord, type StoredRecord } from "@/lib/store";
import { tallyRun, type FolderRunTally } from "@/lib/check-log";
import { recordCheckRuns } from "@/lib/check-log-store";
import type { ArchiveRecord } from "@/lib/types";
import { detectEvents, isBoughtCar, notifiableEvents, queueEventsForPath, type NotifyEvent } from "@/lib/notify";

/** 読み取りに失敗した日の記録。状態（掲載中・終了）は変えず、続けて失敗した回数を1つ増やす */
export function withCheckFailure(record: ArchiveRecord, iso: string): ArchiveRecord {
  return { ...record, checkAttemptAt: iso, checkFailCount: Math.min((record.checkFailCount ?? 0) + 1, 99) };
}

export async function refreshStoredCar(record: ArchiveRecord, now = new Date()): Promise<ArchiveRecord> {
  const iso = now.toISOString();
  let parsed;
  try {
    parsed = (await fetchListing(record.sourceUrl)).parsed;
  } catch {
    return withCheckFailure(record, iso);
  }
  // 一時的に読めなかっただけでは終了にしない。続けて読めなかった回数だけ数える（取り直しはしない）
  if (parsed.status === "error") return withCheckFailure(record, iso);
  if (parsed.status === "ended") {
    // 掲載ページが消えた・掲載終了と出たサイト（カーセンサー・グーネットなど）。
    // 価格は最後に確認できた価格のまま、終了を見つけた日と一緒に残す
    const ended: ArchiveRecord = {
      ...record,
      availability: "ended",
      lastCheckedAt: iso,
      updatedAt: iso,
      checkAttemptAt: undefined,
      checkFailCount: undefined,
      priceHistory: priceHistoryAfter(record, {
        at: record.savedAt,
        priceYen: record.priceYen,
        totalPrice: record.totalPrice || record.basePrice,
      }),
    };
    return withEndInfo(record, ended, { now });
  }
  const next = recordFromListing(parsed.listing, record, record.savedPhotos, "live");
  delete next.checkFailCount;
  next.photoCount = record.savedPhotos.length;
  next.savedPhotos = record.savedPhotos;
  return next;
}

export async function runDailyCheck(options?: {
  now?: number;
  budgetMs?: number;
  limit?: number;
  refresh?: (record: ArchiveRecord) => Promise<ArchiveRecord>;
  load?: () => Promise<StoredRecord[]>;
  save?: (pathname: string, record: ArchiveRecord) => Promise<void>;
  notify?: (pathname: string, events: NotifyEvent[]) => Promise<void>;
  // ユーザーごとのチェック記録（一覧の「自動チェックの記録」に出す）。テストで差し替える
  log?: (tally: Map<string, FolderRunTally>, now: Date) => Promise<void>;
}): Promise<{ checked: number; remaining: number }> {
  const now = options?.now ?? Date.now();
  const budgetMs = options?.budgetMs ?? 40_000;
  const limit = options?.limit ?? 10;
  const refresh = options?.refresh ?? ((record) => refreshStoredCar(record, new Date(now)));
  const load = options?.load ?? listAllStoredRecords;
  const save = options?.save ?? writeStoredRecord;
  const notify = options?.notify ?? queueEventsForPath;
  const log = options?.log ?? recordCheckRuns;
  const tally = new Map<string, FolderRunTally>();
  const started = Date.now();
  const due = (await load())
    .filter((item) => !isBoughtCar(item.record) && checkDue(item.record, now))
    .sort((a, b) => (a.record.lastCheckedAt < b.record.lastCheckedAt ? -1 : 1));
  let checked = 0;
  for (const item of due) {
    if (checked >= limit || Date.now() - started >= budgetMs) break;
    try {
      const next = await refresh(item.record);
      await save(item.pathname, next);
      const found = detectEvents(item.record, next, new Date(now));
      tallyRun(tally, folderOfRecordPath(item.pathname), {
        ok: next.lastCheckedAt !== item.record.lastCheckedAt,
        drop: found.some((event) => event.kind === "drop"),
        ended: found.some((event) => event.kind === "ended"),
      });
      const events = notifiableEvents(next, found);
      if (events.length) await notify(item.pathname, events).catch(() => undefined);
    } catch {
      tallyRun(tally, folderOfRecordPath(item.pathname), { ok: false });
      await save(item.pathname, { ...item.record, checkAttemptAt: new Date(now).toISOString() }).catch(() => undefined);
    }
    checked += 1;
  }
  if (tally.size) await log(tally, new Date(now)).catch(() => undefined);
  return { checked, remaining: Math.max(due.length - checked, 0) };
}
