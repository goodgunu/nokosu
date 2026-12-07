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
import { effectiveMinDropYen, sanitizeCarMinDropYen, sanitizeNotifyPrefs, isEndingSoon, isInQuietHours, meetsPriceDropThreshold, type NotifyPrefs } from "@/lib/notify-prefs";
import { carsensorSimilarSearchUrl } from "@/lib/carsensor-market-link";
import { sourceOf, type Source } from "@/lib/sites";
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
  // ここから下は文面と条件のための任意項目（古い待ち行列の分には無い。無いときは従来どおり）
  source?: Source; // どのサイトの車か（おすすめの一言を変える）
  minDropYen?: number; // この車だけの「○円以上下がったときだけ」。無いときは通知の条件の共通設定
  similarUrl?: string; // kind=ended のとき、似た車を探すリンク（検索ページ。取得はしない）
  finalPrice?: string; // kind=ended のとき、終了時の価格（落札価格など）
  finalLabel?: string;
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
const LINE_TEXT_LIMIT = 4900; // LINEの文字数の上限は5000字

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

// 「買った」（watchStatus は bought。状態が無い・ほかの状態はこれまでどおり対象）
export function isBoughtCar(record: { watchStatus?: string } | null | undefined): boolean {
  return record?.watchStatus === "bought";
}

// LINEで知らせるのは、お気に入り（ハート）に入れた車だけ。
// たくさん保存しても通知が増えすぎないようにする（一覧の表示や価格の記録は全部の車で続ける）
// 「買った」にした車は、お気に入りでも通知しない
export function notifiableEvents(record: Pick<ArchiveRecord, "favorite"> & Partial<ArchiveRecord>, events: NotifyEvent[]): NotifyEvent[] {
  return record.favorite === true && !isBoughtCar(record) ? enrichEvents(record, events) : [];
}

// 文面とチェックに使う情報を、車の記録から足す（変化の見つけ方そのものは変えない）
export function enrichEvents(record: Partial<ArchiveRecord>, events: NotifyEvent[]): NotifyEvent[] {
  const minDropYen = sanitizeCarMinDropYen(record.notifyMinDropYen);
  const source = record.sourceUrl || record.id || record.source ? sourceOf(record) : undefined;
  return events.map((event) => {
    const extra: Partial<NotifyEvent> = {};
    if (source) extra.source = source;
    if (event.kind === "drop" && minDropYen != null) extra.minDropYen = minDropYen;
    if (event.kind === "ended") {
      const similar = record.sourceUrl ? carsensorSimilarSearchUrl({ maker: record.maker ?? "", model: record.model ?? "", title: record.title ?? "", sourceUrl: record.sourceUrl, csMakerCode: record.csMakerCode, csModelCode: record.csModelCode }) : null;
      if (similar) extra.similarUrl = similar;
      if (record.endInfo?.price) {
        extra.finalPrice = record.endInfo.price;
        extra.finalLabel = record.endInfo.label;
      }
    }
    return { ...event, ...extra };
  });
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

// 値下げのときの「次の一手」。ヤフオクはお店ではなく出品者なので、入札の話にする
function dropSuggestion(event: NotifyEvent): string {
  if (event.source === "yahoo-auction") return "入札する前に、上限額を決めておこう";
  if ((event.dropYen ?? 0) >= 100_000) return "大きめの値下げ。在庫があるうちに、お店に支払総額を聞いてみよう";
  return "お店に支払総額を聞いてみよう";
}

export function digestText(events: NotifyEvent[], origin: string, now = new Date(), recap?: WeeklyRecap | null): string {
  const drops = events.filter((e) => e.kind === "drop").sort((a, b) => (b.dropYen ?? 0) - (a.dropYen ?? 0));
  const ended = events.filter((e) => e.kind === "ended");
  const ending = events.filter((e) => e.kind === "ending").sort((a, b) => Date.parse(a.endsAt || "") - Date.parse(b.endsAt || ""));
  const ordered = [...ending, ...drops, ...ended];
  const link = (id: string) => `${origin.replace(/\/$/, "")}/listings/${id}?highlight=1`;
  const render = (count: number): string => {
    const shown = ordered.slice(0, count);
    const rest = ordered.length - shown.length;
    const lines: string[] = [`のこすからのお知らせ（${tokyoMonthDay(now)}）`];
    const shownDrops = shown.filter((e) => e.kind === "drop");
    const shownEnded = shown.filter((e) => e.kind === "ended");
    const shownEnding = shown.filter((e) => e.kind === "ending");
    // 1台は「車名／わけ／次の一手／リンク」の4行。台ごとに空行は入れず、種類ごとの見出しで区切る
    if (shownEnding.length) {
      lines.push("", `【もうすぐ終了】${ending.length}台`);
      for (const e of shownEnding) {
        lines.push(`・${e.name}`);
        lines.push(`  終了予定 ${tokyoMonthDayTime(e.endsAt)}（日本時間）`);
        lines.push("  次は：入札するか、上限額を決めておこう");
        lines.push(`  詳細 ${link(e.id)}`);
      }
    }
    if (shownDrops.length) {
      lines.push("", `【値下げ】${drops.length}台`);
      for (const e of shownDrops) {
        lines.push(`・${e.name}`);
        lines.push(`  ${e.before || "?"} → ${e.after || "?"}（${manText(e.dropYen ?? 0)}値下げ）`);
        lines.push(`  次は：${dropSuggestion(e)}`);
        lines.push(`  詳細 ${link(e.id)}`);
      }
    }
    if (shownEnded.length) {
      lines.push("", `【掲載終了】${ended.length}台`);
      for (const e of shownEnded) {
        lines.push(`・${e.name}`);
        lines.push(`  掲載が終わりました${e.finalPrice ? `（${e.finalLabel || "最終価格"} ${e.finalPrice}）` : ""}。記録はのこすに残っています。`);
        lines.push(e.similarUrl ? `  次は：似た車を探そう ${e.similarUrl}` : "  次は：詳細で記録を見返そう");
        lines.push(`  記録 ${link(e.id)}`);
      }
    }
    if (rest > 0) lines.push("", `ほか${rest}台。のこすの一覧で見られます。`);
    if (recap) lines.push("", ...recapLines(recap));
    lines.push("", "お気に入り（♡）の車だけお知らせしています。条件は一覧の「LINE通知の条件」と、車の詳細の「値下げ通知」で変えられます。", "「買った」にした車は、毎朝の確認と通知の対象外です。");
    return lines.join("\n");
  };
  // LINEの1通は5000字まで。入りきらないときは、後ろの車を「ほか○台」に回す（まとめと案内は残す）
  let count = Math.min(ordered.length, DIGEST_ITEM_LIMIT);
  let text = render(count);
  while (text.length > LINE_TEXT_LIMIT && count > 1) {
    count -= 1;
    text = render(count);
  }
  return text.slice(0, LINE_TEXT_LIMIT);
}

// ---- 週1のまとめ（月曜の朝7時の1通に付ける） ----

export type WeeklyRecap = { dropCars: number; dropYen: number; ended: number };

const WEEK_MS = 7 * 86_400_000;

export function isMondayInTokyo(now: Date): boolean {
  return new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Tokyo", weekday: "short" }).format(now) === "Mon";
}

function pointYen(point: { priceYen: number | null; totalPrice: string }): number | null {
  const total = yenFromManDisplay(point.totalPrice || "");
  return total ?? point.priceYen;
}

// お気に入りの車の、過去7日（now から7日前まで）の値下げ回数と合計・掲載終了の数。
// 値下げは通知の条件（車ごと→共通）に合うものだけ数える。通知されたものと数字が合うように
export function weeklyRecap(records: ArchiveRecord[], prefs: { minDropYen: number }, now: Date): WeeklyRecap {
  const since = now.getTime() - WEEK_MS;
  const recap: WeeklyRecap = { dropCars: 0, dropYen: 0, ended: 0 };
  for (const record of records) {
    if (record.favorite !== true || isBoughtCar(record)) continue;
    const history = record.priceHistory ?? [];
    const threshold = effectiveMinDropYen(record.notifyMinDropYen, prefs);
    let carDrop = 0;
    for (let i = 1; i < history.length; i += 1) {
      const at = Date.parse(history[i].at);
      if (!(at > since && at <= now.getTime())) continue;
      const before = pointYen(history[i - 1]);
      const after = pointYen(history[i]);
      if (before == null || after == null || after >= before) continue;
      if (meetsPriceDropThreshold(before - after, { minDropYen: threshold })) carDrop += before - after;
    }
    if (carDrop > 0) {
      recap.dropCars += 1;
      recap.dropYen += carDrop;
    }
    const endedAt = Date.parse(record.endInfo?.at || "");
    if (record.availability === "ended" && endedAt > since && endedAt <= now.getTime()) recap.ended += 1;
  }
  return recap;
}

export function recapLines(recap: WeeklyRecap): string[] {
  const lines = ["【先週のまとめ】"];
  if (!recap.dropCars && !recap.ended) return [...lines, "お気に入りの車に、大きな変化はありませんでした。"];
  if (recap.dropCars) lines.push(`値下げ ${recap.dropCars}台・合計${manText(recap.dropYen)}`);
  if (recap.ended) lines.push(`掲載終了 ${recap.ended}台`);
  return lines;
}

// ---- 通知の条件（値下げのしきい値・終了前リマインド） ----

// 値下げは条件の金額未満を外す（価格の記録そのものは残る）。掲載終了などはそのまま
// 車ごとの設定（event.minDropYen）があればそれを、なければ共通の設定を使う
export function applyDropThreshold(events: NotifyEvent[], prefs: { minDropYen: number }): NotifyEvent[] {
  return events.filter((event) => event.kind !== "drop" || meetsPriceDropThreshold(event.dropYen ?? 0, { minDropYen: effectiveMinDropYen(event.minDropYen, prefs) }));
}

// お気に入りの掲載中の車のうち、終了が近く、まだ同じ終了日時でお知らせしていないもの
export function endingSoonEvents(records: ArchiveRecord[], prefs: Pick<NotifyPrefs, "endingSoonHours">, sent: Record<string, string> | undefined, now: Date): NotifyEvent[] {
  if (!prefs.endingSoonHours) return [];
  const at = now.toISOString();
  return records.flatMap((record): NotifyEvent[] => {
    if (record.favorite !== true || record.availability === "ended" || isBoughtCar(record)) return [];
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
    // お気に入りの車の記録は、終了前リマインドと週1のまとめ、「買った」車の除外に使う。読むのは必要になったときに1回だけ
    let favoriteCars: ArchiveRecord[] | null | undefined; // null=読めなかった
    const loadFavoriteCars = async () => (favoriteCars === undefined ? (favoriteCars = await favoriteRecordsOf(folder).catch(() => null)) : favoriteCars);
    const endingEvents = prefs.endingSoonHours ? endingSoonEvents((await loadFavoriteCars()) ?? [], prefs, settings.endingSent, now) : [];
    // ためている間に「買った」にした車は送らない（記録が読めなかったときは、これまでどおり残す）
    const boughtIds = queued.length ? new Set(((await loadFavoriteCars()) ?? []).filter(isBoughtCar).map((record) => record.id)) : new Set<string>();
    const events = [...applyDropThreshold(queued.filter((event) => favoriteIds.has(event.id) && !boughtIds.has(event.id)), prefs), ...endingEvents];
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
    // 月曜の朝は、同じ1通の最後に先週のまとめを付ける（まとめだけの通知は送らない。ここまで来たのは、送ると決まった日だけ）
    const monday = isMondayInTokyo(now) ? await loadFavoriteCars() : null;
    const recap = monday ? weeklyRecap(monday, prefs, now) : null; // 記録が読めなかったときは、まとめなし
    const response = await fetchImpl("https://api.line.me/v2/bot/message/push", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${input.token}`,
        "Content-Type": "application/json",
        "X-Line-Retry-Key": crypto.randomUUID(),
      },
      body: JSON.stringify({ to, messages: [{ type: "text", text: digestText(events, input.origin, now, recap) }] }),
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
