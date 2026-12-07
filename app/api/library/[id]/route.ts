import { currentUser, unauthorized } from "@/lib/current-user";
import { deleteRecord, getRecord, isListingId, putRecord } from "@/lib/store";
import { withEndInfo } from "@/lib/listing-end";
import { sanitizeChecklist, sanitizeDealerLogs } from "@/lib/negotiation-memo";
import { sanitizeTags } from "@/lib/tags";
import { sanitizeRating } from "@/lib/rating";
import { sanitizeEstimates } from "@/lib/estimate-log";
import { myCarAfterStatus } from "@/lib/my-car";
import { sanitizeCarMinDropYen } from "@/lib/notify-prefs";
import type { ArchiveRecord, MemoEntry, WatchStatus } from "@/lib/types";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Context) {
  const user = await currentUser(request);
  if (!user) return unauthorized();
  const { id } = await context.params;
  if (!isListingId(id)) return Response.json({ message: "車両が見つかりません。" }, { status: 404 });
  const record = await getRecord(user.email, id);
  if (!record) return Response.json({ message: "この車はアカウントにありません。" }, { status: 404 });
  return Response.json({ record });
}

export async function PATCH(request: Request, context: Context) {
  const user = await currentUser(request);
  if (!user) return unauthorized();
  const { id } = await context.params;
  const record = await getRecord(user.email, id);
  if (!record) return Response.json({ message: "この車はアカウントにありません。" }, { status: 404 });
  let body: Partial<ArchiveRecord>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ message: "更新を読み取れませんでした。" }, { status: 400 });
  }
  const next: ArchiveRecord = {
    ...record,
    updatedAt: new Date().toISOString(),
  };
  if (typeof body.memo === "string") next.memo = body.memo.slice(0, 4000);
  if (Array.isArray(body.memoEntries)) {
    next.memoEntries = body.memoEntries.slice(0, 40).flatMap((entry) => {
      if (!entry || typeof entry !== "object") return [];
      const item = entry as Partial<MemoEntry>;
      if (typeof item.text !== "string" || !item.text.trim()) return [];
      const at = typeof item.at === "string" && !Number.isNaN(Date.parse(item.at)) ? item.at : new Date().toISOString();
      return [{ at, text: item.text.trim().slice(0, 500) }];
    });
  }
  if (isWatchStatus(body.watchStatus)) {
    next.watchStatus = body.watchStatus;
    const myCar = myCarAfterStatus(record, body.watchStatus);
    if (myCar) next.myCar = myCar;
    else delete next.myCar;
  }
  if (typeof body.favorite === "boolean") {
    if (body.favorite) next.favorite = true;
    else delete next.favorite;
  }
  if (body.availability === "live" || body.availability === "ended" || body.availability === "unknown") {
    next.availability = body.availability;
  }
  if (typeof body.lastCheckedAt === "string") next.lastCheckedAt = body.lastCheckedAt;
  if ("inspectionChecklist" in body) {
    const list = sanitizeChecklist(body.inspectionChecklist);
    if (list && list.length) next.inspectionChecklist = list;
    else delete next.inspectionChecklist;
  }
  if ("dealerLogs" in body) {
    const logs = sanitizeDealerLogs(body.dealerLogs);
    if (logs && logs.length) next.dealerLogs = logs;
    else delete next.dealerLogs;
  }
  if ("estimates" in body) {
    const estimates = sanitizeEstimates(body.estimates);
    if (estimates.length) next.estimates = estimates;
    else delete next.estimates;
  }
  if ("rating" in body) {
    const rating = sanitizeRating(body.rating);
    if (rating) next.rating = rating;
    else delete next.rating;
  }
  if ("tags" in body) {
    const tags = sanitizeTags(body.tags);
    if (tags.length) next.tags = tags;
    else delete next.tags;
  }
  if ("notifyMinDropYen" in body) {
    // 数値で車ごとのしきい値を設定。null など使えない値は設定を外す（共通の設定に戻る）
    const yen = sanitizeCarMinDropYen(body.notifyMinDropYen);
    if (yen != null) next.notifyMinDropYen = yen;
    else delete next.notifyMinDropYen;
  }
  // 掲載終了の印が付いたときは、そのときの価格と日付を残す（すでに記録があればそのまま）
  const saved = next.availability === record.availability ? next : withEndInfo(record, next);
  await putRecord(user.email, saved);
  return Response.json({ record: saved });
}

export async function DELETE(request: Request, context: Context) {
  const user = await currentUser(request);
  if (!user) return unauthorized();
  const { id } = await context.params;
  await deleteRecord(user.email, id);
  return Response.json({ ok: true });
}

function isWatchStatus(value: unknown): value is WatchStatus {
  return value === "watching" || value === "contacted" || value === "passed" || value === "bought";
}
