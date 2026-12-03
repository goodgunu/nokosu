// 値下げ・掲載終了のLINE通知。
// 毎朝の確認（runDailyCheck）で見つけた変化をユーザーごとの待ち行列にためて、
// 確認が終わったら1ユーザー1日1通にまとめてLINEで送る。
import { yenFromManDisplay } from "@/lib/format";
import { shareCarName, shareYear } from "@/lib/share";
import {
  deleteAppJson,
  favoriteIdsInFolder,
  favoriteRecordsInFolder,
  listNotifyPrefsFolders,
  folderOfRecordPath,
  listLineLinkNames,
  listNotifyQueueFolders,
  readAppJson,
  userFolderOf,
  writeAppJson,
} from "@/lib/store";
import type { ArchiveRecord } from "@/lib/types";
import { recordNotice } from "@/lib/check-log-store";
import { sanitizeNotifyPrefs, isEndingSoon, isInQuietHours, meetsPriceDropThreshold, type NotifyPrefs } from "@/lib/notify-prefs";
import { readNotifyPrefs } from "@/lib/notify-prefs-store";

export type NotifyEvent = {
  id: string;
  kind: "drop" | "ended" | "ending";
  name: string;
  before?: string;
  after?: string;
  dropYen?: number;
  endsAt?: string; // kind=ending のとき、終了予定日時（ISO）
  at: string;
};

export type NotifyQueue = { events: NotifyEvent[] };

export type NotifySettings = {
  enabled?: boolean; // false のときだけ送らない（未設定はオン）
  lineUserId?: string;
  lastSentDay?: string; // 送った日（日本時間 YYYY-MM-DD）
  endingSent?: Record<string, string>; // 終了前リマインドを送った車（車ID → そのときの終了予定日時）。連打しない印
  updatedAt?: string;
};

export const DIGEST_ITEM_LIMIT = 10;

const settingsPath = (folder: string) => `notify/${folder}.json`;
const queuePath = (folder: string) => `notify-queue/${folder}.json`;

export function isLineUserId(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{8,64}$/.test(value);
}

// ---- 変化の見つけ方 ----

function yenPair(before: ArchiveRecord, after: ArchiveRecord): [number, number] | null {
  const bt = yenFromManDisplay(before.totalPrice || "");
  const at = yenFromManDisplay(after.totalPrice || "");
  if (bt != null && at != null) return [bt, at];
  if (before.priceYen != null && after.priceYen != null) return [before.priceYen, after.priceYen];
  return null;
}

function carName(record: ArchiveRecord): string {
  const name = shareCarName(record) || record.title || "保存した車";
  const year = shareYear(record);
  return year ? `${name} ${year}` : name;
}

export function detectEvents(before: ArchiveRecord, after: ArchiveRecord, now = new Date()): NotifyEvent[] {
  const at = now.toISOString();
  const events: NotifyEvent[] = [];
  if (before.availability !== "ended" && after.availability === "ended") {
    events.push({ id: after.id, kind: "ended", name: carName(after), at });
    return events;
  }
  const pair = yenPair(before, after);
  if (pair && pair[1] < pair[0]) {
    events.push({
      id: after.id,
      kind: "drop",
      name: carName(after),
      before: before.totalPrice || before.basePrice,
      after: after.totalPrice || after.basePrice,
      dropYen: pair[0] - pair[1],
      at,
    });
  }
  return events;
}

// LINEで知らせるのは、お気に入り（ハート）に入れた車だけ。
// たくさん保存しても通知が増えすぎないようにする（一覧の表示や価格の記録は全部の車で続ける）
export function notifiableEvents(record: Pick<ArchiveRecord, "favorite">, events: NotifyEvent[]): NotifyEvent[] {
  return record.favorite === true ? events : [];
}

// 同じ車の同じ種類は1件にまとめる（値下げは最初の価格→最新の価格）
export function mergeEvents(current: NotifyEvent[], added: NotifyEvent[]): NotifyEvent[] {
  const merged = [...current];
  for (const event of added) {
    const index = merged.findIndex((item) => item.id === event.id && item.kind === event.kind);
    if (index < 0) {
      merged.push(event);
      continue;
    }
    const old = merged[index];
    if (event.kind === "drop") {
      const first = yenFromManDisplay(old.before || "");
      const last = yenFromManDisplay(event.after || "");
      merged[index] = {
        ...event,
        before: old.before,
        dropYen: first != null && last != null ? first - last : (old.dropYen ?? 0) + (event.dropYen ?? 0),
      };
    } else {
      merged[index] = event;
    }
  }
  // 掲載終了になった車の値下げは、終了の知らせだけにする
  const ended = new Set(merged.filter((item) => item.kind === "ended").map((item) => item.id));
  return merged.filter((item) => item.kind === "ended" || !ended.has(item.id)).filter((item) => item.kind !== "drop" || (item.dropYen ?? 0) > 0);
}

// ---- 文面 ----

export function tokyoDay(date: Date): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

function tokyoMonthDay(date: Date): string {
  const parts = new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", month: "numeric", day: "numeric" }).formatToParts(date);
  const month = parts.find((p) => p.type === "month")?.value ?? "";
  const day = parts.find((p) => p.type === "day")?.value ?? "";
  return `${month}月${day}日`;
}

function tokyoMonthDayTime(iso: string | undefined): string {
  const t = Date.parse(iso || "");
  if (Number.isNaN(t)) return "近日";
  const parts = new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(t));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("month")}月${get("day")}日 ${get("hour")}:${get("minute")}`;
}

export function manText(yen: number): string {
  const man = Math.round(yen / 1000) / 10;
  return `${man.toLocaleString("ja-JP", { maximumFractionDigits: 1 })}万円`;
}

export function digestText(events: NotifyEvent[], origin: string, now = new Date()): string {
  const drops = events.filter((e) => e.kind === "drop").sort((a, b) => (b.dropYen ?? 0) - (a.dropYen ?? 0));
  const ended = events.filter((e) => e.kind === "ended");
  const ending = events.filter((e) => e.kind === "ending").sort((a, b) => Date.parse(a.endsAt || "") - Date.parse(b.endsAt || ""));
  const ordered = [...ending, ...drops, ...ended];
  const shown = ordered.slice(0, DIGEST_ITEM_LIMIT);
  const rest = ordered.length - shown.length;
  const link = (id: string) => `${origin.replace(/\/$/, "")}/listings/${id}?highlight=1`;
  const lines: string[] = [`のこすからのお知らせ（${tokyoMonthDay(now)}）`];
  const shownDrops = shown.filter((e) => e.kind === "drop");
  const shownEnded = shown.filter((e) => e.kind === "ended");
  const shownEnding = shown.filter((e) => e.kind === "ending");
  if (shownEnding.length) {
    lines.push("", `【もうすぐ終了】${ending.length}台`);
    for (const e of shownEnding) {
      lines.push(`・${e.name}`);
      lines.push(`  終了予定 ${tokyoMonthDayTime(e.endsAt)}（日本時間）`);
      lines.push(`  ${link(e.id)}`);
    }
  }
  if (shownDrops.length) {
    lines.push("", `【値下げ】${drops.length}台`);
    for (const e of shownDrops) {
      lines.push(`・${e.name}`);
      lines.push(`  ${e.before || "?"} → ${e.after || "?"}（${manText(e.dropYen ?? 0)}値下げ）`);
      lines.push(`  ${link(e.id)}`);
    }
  }
  if (shownEnded.length) {
    lines.push("", `【掲載終了】${ended.length}台`);
    for (const e of shownEnded) {
      lines.push(`・${e.name}`);
      lines.push("  掲載が終わりました。記録はのこすに残っています。");
      lines.push(`  ${link(e.id)}`);
    }
  }
  if (rest > 0) lines.push("", `ほか${rest}台。のこすの一覧で見られます。`);
  lines.push("", "お気に入り（ハート）に入れた車だけお知らせしています。通知の条件は、のこすの一覧の「LINE通知の条件」で変えられます。オフにするのは「LINE通知」からできます。");
  return lines.join("\n").slice(0, 4900);
}

// ---- 通知の条件（値下げのしきい値・終了前リマインド） ----

// 値下げは条件の金額未満を外す（価格の記録そのものは残る）。掲載終了などはそのまま
export function applyDropThreshold(events: NotifyEvent[], prefs: Pick<NotifyPrefs, "minDropYen">): NotifyEvent[] {
  return events.filter((event) => event.kind !== "drop" || meetsPriceDropThreshold(event.dropYen ?? 0, prefs));
}

// お気に入りの掲載中の車のうち、終了が近く、まだ同じ終了日時でお知らせしていないもの
export function endingSoonEvents(records: ArchiveRecord[], prefs: Pick<NotifyPrefs, "endingSoonHours">, sent: Record<string, string> | undefined, now: Date): NotifyEvent[] {
  if (!prefs.endingSoonHours) return [];
  const at = now.toISOString();
  return records.flatMap((record): NotifyEvent[] => {
    if (record.favorite !== true || record.availability === "ended") return [];
    if (!isEndingSoon(record.endsAt, prefs, now)) return [];
    if (sent?.[record.id] === record.endsAt) return [];
    return [{ id: record.id, kind: "ending", name: carName(record), endsAt: record.endsAt, at }];
  });
}

// ---- 保存 ----

export async function getNotifySettings(folder: string): Promise<NotifySettings | null> {
  return readAppJson<NotifySettings>(settingsPath(folder));
}

export async function putNotifySettings(folder: string, settings: NotifySettings): Promise<void> {
  await writeAppJson(settingsPath(folder), { ...settings, updatedAt: new Date().toISOString() });
}

export async function settingsForEmail(email: string): Promise<{ folder: string; settings: NotifySettings }> {
  const folder = userFolderOf(email);
  return { folder, settings: (await getNotifySettings(folder)) ?? {} };
}

export async function queueEventsForPath(pathname: string, events: NotifyEvent[]): Promise<void> {
  if (!events.length) return;
  const folder = folderOfRecordPath(pathname);
  if (!folder) return;
  const current = (await readAppJson<NotifyQueue>(queuePath(folder)))?.events ?? [];
  await writeAppJson(queuePath(folder), { events: mergeEvents(current, events).slice(-50) });
}

// links/（LINEとアカウントのつながり）から、フォルダ → LINEのユーザーID を作る
export async function linkedRecipients(): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  for (const name of await listLineLinkNames()) {
    const link = await readAppJson<{ lineUserId?: string; email?: string }>(name);
    if (link?.email && isLineUserId(link.lineUserId)) map.set(userFolderOf(link.email), link.lineUserId);
  }
  return map;
}

// ---- 送信 ----

type FetchLike = (url: string, init: { method: string; headers: Record<string, string>; body?: string }) => Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }>;

export async function remainingQuota(token: string, fetchImpl: FetchLike): Promise<number> {
  const headers = { Authorization: `Bearer ${token}` };
  try {
    const quota = await fetchImpl("https://api.line.me/v2/bot/message/quota", { method: "GET", headers });
    if (!quota.ok) return Number.POSITIVE_INFINITY;
    const q = (await quota.json()) as { type?: string; value?: number };
    if (q.type !== "limited" || typeof q.value !== "number") return Number.POSITIVE_INFINITY;
    const used = await fetchImpl("https://api.line.me/v2/bot/message/quota/consumption", { method: "GET", headers });
    if (!used.ok) return Number.POSITIVE_INFINITY;
    const u = (await used.json()) as { totalUsage?: number };
    return Math.max(q.value - (u.totalUsage ?? 0), 0);
  } catch {
    return Number.POSITIVE_INFINITY;
  }
}

const DROP_ON_STATUS = new Set([400, 403, 404]);

export type DigestResult = { sent: number; skipped: number; failed: number; waiting: number };

export async function sendDigests(input: {
  origin: string;
  token: string;
  now?: Date;
  fetchImpl?: FetchLike;
  // フォルダごとの、今お気に入りに入っている車のID（テストで差し替える）
  favorites?: (folder: string) => Promise<Set<string>>;
  // 通知の条件（テストで差し替える）
  prefsOf?: (folder: string) => Promise<NotifyPrefs>;
  // お気に入りの車の記録（終了前リマインド用。テストで差し替える）
  favoriteRecords?: (folder: string) => Promise<ArchiveRecord[]>;
  // 送る相手のフォルダを絞る（手動で確かめるとき用）
  onlyFolders?: string[];
  // 通知の結果をユーザーごとの記録に残す（テストで差し替える）
  log?: (folder: string, entry: { at: string; status: "sent" | "waiting" | "failed"; drops: number; ended: number; ending?: number; reason?: "quiet" }) => Promise<void>;
}): Promise<DigestResult> {
  const now = input.now ?? new Date();
  const today = tokyoDay(now);
  const fetchImpl = input.fetchImpl ?? (fetch as unknown as FetchLike);
  const result: DigestResult = { sent: 0, skipped: 0, failed: 0, waiting: 0 };
  const favoritesOf = input.favorites ?? favoriteIdsInFolder;
  const logNotice = input.log ?? recordNotice;
  const prefsOf = input.prefsOf ?? readNotifyPrefs;
  const favoriteRecordsOf = input.favoriteRecords ?? favoriteRecordsInFolder;
  const noticeOf = (events: NotifyEvent[], status: "sent" | "waiting" | "failed", reason?: "quiet") => ({
    at: now.toISOString(),
    status,
    drops: events.filter((event) => event.kind === "drop").length,
    ended: events.filter((event) => event.kind === "ended").length,
    ending: events.filter((event) => event.kind === "ending").length,
    ...(reason ? { reason } : {}),
  });
  // 待ち行列がある人に加えて、終了前リマインドをオンにしている人も見る
  const prefsFolders = await listNotifyPrefsFolders().catch(() => [] as string[]);
  const folders = Array.from(new Set([...(await listNotifyQueueFolders()), ...prefsFolders])).filter((folder) => !input.onlyFolders || input.onlyFolders.includes(folder));
  if (!folders.length) return result;
  const linked = await linkedRecipients();
  let quota = await remainingQuota(input.token, fetchImpl);
  for (const folder of folders) {
    const queued = (await readAppJson<NotifyQueue>(queuePath(folder)))?.events ?? [];
    // ためている間にお気に入りから外した車は送らない
    const favoriteIds = queued.length ? await favoritesOf(folder).catch(() => new Set<string>()) : new Set<string>();
    const prefs = await prefsOf(folder).catch(() => sanitizeNotifyPrefs(null));
    const settings = (await getNotifySettings(folder)) ?? {};
    const endingEvents = prefs.endingSoonHours
      ? endingSoonEvents(await favoriteRecordsOf(folder).catch(() => [] as ArchiveRecord[]), prefs, settings.endingSent, now)
      : [];
    const events = [...applyDropThreshold(queued.filter((event) => favoriteIds.has(event.id)), prefs), ...endingEvents];
    const to = linked.get(folder) ?? (isLineUserId(settings.lineUserId) ? settings.lineUserId : undefined);
    if (!events.length || !to || settings.enabled === false) {
      // LINE未連携・通知オフ・空の待ち行列は、ためずに捨てる
      await deleteAppJson(queuePath(folder)).catch(() => undefined);
      result.skipped += 1;
      continue;
    }
    if (settings.lastSentDay !== today && isInQuietHours(prefs, now)) {
      // おやすみ時間帯：送らずに待ち行列は残し、次の確認のときに送る
      result.waiting += 1;
      await logNotice(folder, noticeOf(events, "waiting", "quiet")).catch(() => undefined);
      continue;
    }
    if (settings.lastSentDay === today || quota <= 0) {
      // 今日はもう送った／無料枠を使い切った：あした以降に回す
      result.waiting += 1;
      // 今日もう送った人の記録（送信済み）は上書きしない
      if (settings.lastSentDay !== today) await logNotice(folder, noticeOf(events, "waiting")).catch(() => undefined);
      continue;
    }
    const response = await fetchImpl("https://api.line.me/v2/bot/message/push", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${input.token}`,
        "Content-Type": "application/json",
        "X-Line-Retry-Key": crypto.randomUUID(),
      },
      body: JSON.stringify({ to, messages: [{ type: "text", text: digestText(events, input.origin, now) }] }),
    }).catch(() => null);
    if (response?.ok) {
      quota -= 1;
      result.sent += 1;
      const endingSent = { ...(settings.endingSent ?? {}) };
      for (const event of endingEvents) if (event.endsAt) endingSent[event.id] = event.endsAt;
      const keptSent = Object.fromEntries(Object.entries(endingSent).filter(([, end]) => Date.parse(end) > now.getTime() - 7 * 86_400_000).slice(-100));
      await putNotifySettings(folder, { ...settings, lastSentDay: today, ...(Object.keys(keptSent).length ? { endingSent: keptSent } : {}) });
      await logNotice(folder, noticeOf(events, "sent")).catch(() => undefined);
      await deleteAppJson(queuePath(folder)).catch(() => undefined);
    } else if (response && DROP_ON_STATUS.has(response.status)) {
      // 送り先が不正・友だちでない等。ためても届かないので捨てる
      // （401=トークン不正、429=上限 などはこちらの問題なので、捨てずにあした送り直す）
      result.failed += 1;
      await deleteAppJson(queuePath(folder)).catch(() => undefined);
      await logNotice(folder, noticeOf(events, "failed")).catch(() => undefined);
    } else {
      result.failed += 1;
      await logNotice(folder, noticeOf(events, "failed")).catch(() => undefined);
    }
  }
  return result;
}

const DEFAULT_SITE_URL = "https://fleet-maple-mto3zo3.vercel.app";

export function siteOrigin(fallback: string): string {
  const configured = process.env.NOKOSU_SITE_URL || "";
  if (/^https?:\/\//.test(configured)) return configured.replace(/\/$/, "");
  const production = process.env.VERCEL_PROJECT_PRODUCTION_URL || "";
  if (production) return `https://${production}`;
  // Vercel上では、デプロイごとのURL（保護つき）ではなく本番URLを使う
  if (process.env.VERCEL) return DEFAULT_SITE_URL;
  return fallback;
}
