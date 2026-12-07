import type { ArchiveRecord, EndInfo } from "@/lib/types";
import { jstMonthDay } from "@/lib/listing-age";

export const DEFAULT_FINAL_LABEL = "最終価格";

function validIso(value: unknown): value is string {
  return typeof value === "string" && value.length <= 40 && !Number.isNaN(Date.parse(value));
}

function cleanText(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

// 保存データの endInfo を確かめて返す（形が違えば undefined。古い保存データは endInfo なし）
export function sanitizeEndInfo(input: unknown): EndInfo | undefined {
  if (!input || typeof input !== "object") return undefined;
  const value = input as Partial<EndInfo>;
  if (!validIso(value.at)) return undefined;
  const priceYen = typeof value.priceYen === "number" && Number.isFinite(value.priceYen) ? Math.round(value.priceYen) : null;
  return {
    at: value.at,
    exact: value.exact === true,
    price: cleanText(value.price, 40),
    priceYen,
    label: cleanText(value.label, 20) || DEFAULT_FINAL_LABEL,
  };
}

export function sanitizeListedAt(input: unknown): string | undefined {
  return validIso(input) ? input : undefined;
}

// 掲載終了を記録する。
// - 終了に変わった時点で、そのときの価格（ヤフオクは落札価格／最終価格）と終了日を endInfo に残す
// - 掲載サイトが終了日時を出している（ヤフオク）なら、その日時を「正確な終了日」として使う
// - 出していないサイトは、のこすが終了を見つけた日（毎朝の確認日）を「ごろ」付きで残す
// - すでに記録があれば上書きしない（サイトの正確な日時が新しく取れたときだけ差し替える）
// - 前から終了していて記録がない古いデータには、日付を作らない（間違った終了日を残さないため）
export function withEndInfo(
  previous: Pick<ArchiveRecord, "availability" | "endInfo"> | undefined | null,
  next: ArchiveRecord,
  options: { now?: Date; siteEndedAt?: string; finalLabel?: string; finalPrice?: string } = {},
): ArchiveRecord {
  if (next.availability !== "ended") {
    if (!next.endInfo) return next;
    const rest = { ...next };
    delete rest.endInfo;
    return rest;
  }
  const kept = previous?.availability === "ended" ? sanitizeEndInfo(previous.endInfo) : undefined;
  const siteEndedAt = validIso(options.siteEndedAt) ? options.siteEndedAt : undefined;
  if (kept && (kept.exact || !siteEndedAt)) return { ...next, endInfo: kept };
  if (!siteEndedAt && previous?.availability === "ended") {
    const rest = { ...next };
    delete rest.endInfo;
    return rest;
  }
  const noBid = next.totalPrice === "落札なし";
  const price = options.finalPrice || (noBid ? next.basePrice : next.totalPrice || next.basePrice) || "";
  const endInfo: EndInfo = {
    at: siteEndedAt ?? (options.now ?? new Date()).toISOString(),
    exact: Boolean(siteEndedAt),
    price: price.slice(0, 40),
    priceYen: typeof next.priceYen === "number" && Number.isFinite(next.priceYen) ? next.priceYen : null,
    label: options.finalLabel || DEFAULT_FINAL_LABEL,
  };
  return { ...next, endInfo };
}

export type EndSummary = {
  priceLabel: string;
  price: string;
  dateLabel: string;
};

// 終了したカードの主情報（価格の見出し・価格・終了日）。終了していなければ null
export function endSummary(record: Pick<ArchiveRecord, "availability" | "endInfo" | "totalPrice" | "basePrice">): EndSummary | null {
  if (record.availability !== "ended") return null;
  const info = sanitizeEndInfo(record.endInfo);
  if (info) {
    const day = jstMonthDay(info.at);
    return {
      priceLabel: info.label,
      price: info.price || record.totalPrice || record.basePrice,
      dateLabel: day ? (info.exact ? `${day} 終了` : `${day}ごろ終了`) : "終了日不明",
    };
  }
  // 記録が始まる前に終了していた古いデータ
  const noBid = record.totalPrice === "落札なし";
  return {
    priceLabel: DEFAULT_FINAL_LABEL,
    price: (noBid ? record.basePrice : record.totalPrice || record.basePrice) || "",
    dateLabel: "終了日不明",
  };
}

/** 掲載が終わった車の言い方。記録は消えないことを一緒に伝える */
export const ENDED_KEPT_LABEL = "掲載終了（記録は残っています）";
