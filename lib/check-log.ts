// 毎朝の自動チェックと、LINE通知の軽い記録（ユーザーごと、直近 CHECK_LOG_LIMIT 件）。
// 「毎日のチェックが本当に動いている」ことを一覧で見せるためのもの。
// ここは形の確認と集計だけ（画面からも使う）。保存は lib/check-log-store.ts。
// 保存先は check-log/<フォルダ>.json。無い・壊れているときは空の記録として扱う（古いデータとも両立）
import { jstDateKey } from "@/lib/listing-age";

export const CHECK_LOG_LIMIT = 10;

export type CheckRun = {
  day: string; // 日本時間 YYYY-MM-DD
  at: string; // その日の最後のチェック時刻（ISO）
  checked: number; // 確認できた台数
  failed: number; // 読み取れなかった台数（あした見直す）
  drops: number; // 値下げが見つかった台数
  ended: number; // 掲載終了が見つかった台数
};

export type NoticeStatus = "sent" | "waiting" | "failed";

export type NoticeEntry = {
  day: string;
  at: string;
  status: NoticeStatus;
  drops: number;
  ended: number;
  ending?: number; // 終了前リマインドの台数
  reason?: "quiet"; // おやすみ時間帯のため見送った
};

export type CheckLog = { runs: CheckRun[]; notices: NoticeEntry[] };

export const EMPTY_CHECK_LOG: CheckLog = { runs: [], notices: [] };

function count(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.min(Math.floor(value), 100_000) : 0;
}

function iso(value: unknown): string | null {
  return typeof value === "string" && value.length <= 40 && !Number.isNaN(Date.parse(value)) ? value : null;
}

function dayKey(value: unknown, at: string): string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : jstDateKey(at);
}

// 保存された記録を確かめて、新しい順・上限件数に整える
export function sanitizeCheckLog(input: unknown): CheckLog {
  if (!input || typeof input !== "object") return { runs: [], notices: [] };
  const value = input as { runs?: unknown; notices?: unknown };
  const runs = (Array.isArray(value.runs) ? value.runs : []).flatMap((item): CheckRun[] => {
    if (!item || typeof item !== "object") return [];
    const r = item as Record<string, unknown>;
    const at = iso(r.at);
    if (!at) return [];
    return [{ day: dayKey(r.day, at), at, checked: count(r.checked), failed: count(r.failed), drops: count(r.drops), ended: count(r.ended) }];
  });
  const notices = (Array.isArray(value.notices) ? value.notices : []).flatMap((item): NoticeEntry[] => {
    if (!item || typeof item !== "object") return [];
    const n = item as Record<string, unknown>;
    const at = iso(n.at);
    if (!at) return [];
    const status: NoticeStatus = n.status === "sent" || n.status === "failed" ? n.status : "waiting";
    return [{ day: dayKey(n.day, at), at, status, drops: count(n.drops), ended: count(n.ended), ...(count(n.ending) ? { ending: count(n.ending) } : {}), ...(n.reason === "quiet" ? { reason: "quiet" as const } : {}) }];
  });
  const newest = <T extends { at: string }>(list: T[]) => [...list].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, CHECK_LOG_LIMIT);
  return { runs: newest(runs), notices: newest(notices) };
}

// 1回分のチェック結果を足す。毎朝のチェックは何回かに分けて動くので、同じ日（日本時間）は1行にまとめる
export function addCheckRun(log: CheckLog, run: Omit<CheckRun, "day"> & { day?: string }): CheckLog {
  const current = sanitizeCheckLog(log);
  const day = run.day ?? jstDateKey(run.at);
  const index = current.runs.findIndex((item) => item.day === day);
  const runs = [...current.runs];
  if (index >= 0) {
    const old = runs[index];
    runs[index] = {
      day,
      at: Date.parse(run.at) > Date.parse(old.at) ? run.at : old.at,
      checked: old.checked + count(run.checked),
      failed: old.failed + count(run.failed),
      drops: old.drops + count(run.drops),
      ended: old.ended + count(run.ended),
    };
  } else {
    runs.push({ day, at: run.at, checked: count(run.checked), failed: count(run.failed), drops: count(run.drops), ended: count(run.ended) });
  }
  return sanitizeCheckLog({ runs, notices: current.notices });
}

// LINE通知の結果を足す。同じ日は最後の結果で置き換える（送れなかった→あした送った、などが追える）
export function addNotice(log: CheckLog, entry: Omit<NoticeEntry, "day"> & { day?: string }): CheckLog {
  const current = sanitizeCheckLog(log);
  const day = entry.day ?? jstDateKey(entry.at);
  const notices = current.notices.filter((item) => item.day !== day);
  notices.push({ day, at: entry.at, status: entry.status, drops: count(entry.drops), ended: count(entry.ended), ...(count(entry.ending) ? { ending: count(entry.ending) } : {}), ...(entry.reason === "quiet" ? { reason: "quiet" as const } : {}) });
  return sanitizeCheckLog({ runs: current.runs, notices });
}

export type FolderRunTally = { checked: number; failed: number; drops: number; ended: number };

// 1回の巡回で見た車を、フォルダ（ユーザー）ごとに数える
export function tallyRun(tally: Map<string, FolderRunTally>, folder: string | null, result: { ok: boolean; drop?: boolean; ended?: boolean }): void {
  if (!folder) return;
  const current = tally.get(folder) ?? { checked: 0, failed: 0, drops: 0, ended: 0 };
  if (result.ok) current.checked += 1;
  else current.failed += 1;
  if (result.drop) current.drops += 1;
  if (result.ended) current.ended += 1;
  tally.set(folder, current);
}

// ---- 表示 ----

// 日本時間の「M月D日 H:MM」
export function jstDateTime(value: string): string {
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) return "";
  const d = new Date(ms + 9 * 60 * 60 * 1000);
  return `${d.getUTCMonth() + 1}月${d.getUTCDate()}日 ${d.getUTCHours()}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}

// 「3台を確認 ・ 値下げ1台 ・ 掲載終了1台」
export function describeRun(run: Pick<CheckRun, "checked" | "failed" | "drops" | "ended">): string {
  const parts = [`${run.checked}台を確認`];
  if (run.drops) parts.push(`値下げ${run.drops}台`);
  if (run.ended) parts.push(`掲載終了${run.ended}台`);
  if (!run.drops && !run.ended && run.checked) parts.push("変化なし");
  if (run.failed) parts.push(`${run.failed}台は読み取れず（あした再確認）`);
  return parts.join(" ・ ");
}

// 「LINEで送信（値下げ1台・掲載終了1台）」
export function describeNotice(entry: Pick<NoticeEntry, "status" | "drops" | "ended"> & { ending?: number; reason?: "quiet" }): string {
  const items = [entry.drops ? `値下げ${entry.drops}台` : "", entry.ended ? `掲載終了${entry.ended}台` : "", entry.ending ? `もうすぐ終了${entry.ending}台` : ""].filter(Boolean).join("・");
  const head =
    entry.reason === "quiet"
      ? "おやすみ時間帯のため、LINEのお知らせは見送りました"
      : entry.status === "sent"
        ? "LINEでお知らせしました"
        : entry.status === "waiting"
          ? "LINEのお知らせは翌朝に回しました"
          : "LINEに送れませんでした";
  return items ? `${head}（${items}）` : head;
}
