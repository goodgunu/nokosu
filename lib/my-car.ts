import { factValue, isBlankValue, yearNumber } from "@/lib/format";
import { normalizeDistanceText } from "@/lib/number-format";
import type { ArchiveRecord } from "@/lib/types";

// 「買った」にしたときの掲載内容をマイカーとして残す（あとで掲載が変わっても、買ったときの内容が見られる）
export type MyCarSnapshot = {
  at: string;
  title: string;
  totalPrice: string;
  basePrice: string;
  mileage: string;
  year: string;
  shopName: string;
  sourceUrl: string;
};

const s = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

export function snapshotForMyCar(record: ArchiveRecord, at: string = new Date().toISOString()): MyCarSnapshot {
  const mileage = factValue(record, "走行距離");
  const year = yearNumber(record);
  return {
    at,
    title: s(record.title, 300),
    totalPrice: s(record.totalPrice, 40),
    basePrice: s(record.basePrice, 40),
    mileage: mileage && !isBlankValue(mileage) ? normalizeDistanceText(mileage).slice(0, 40) : "",
    year: year ? String(year) : "",
    shopName: s(record.shopName, 120),
    sourceUrl: s(record.sourceUrl, 300),
  };
}

export function sanitizeMyCar(input: unknown): MyCarSnapshot | undefined {
  if (!input || typeof input !== "object") return undefined;
  const r = input as Record<string, unknown>;
  if (typeof r.at !== "string" || Number.isNaN(Date.parse(r.at))) return undefined;
  return {
    at: r.at,
    title: s(r.title, 300),
    totalPrice: s(r.totalPrice, 40),
    basePrice: s(r.basePrice, 40),
    mileage: s(r.mileage, 40),
    year: s(r.year, 8),
    shopName: s(r.shopName, 120),
    sourceUrl: s(r.sourceUrl, 300),
  };
}

/** 状態が変わったときのマイカー記録：「買った」になったら残す（すでにあればそのまま）。ほかに戻したら外す */
export function myCarAfterStatus(record: ArchiveRecord, nextStatus: ArchiveRecord["watchStatus"], at?: string): MyCarSnapshot | undefined {
  if (nextStatus !== "bought") return undefined;
  return sanitizeMyCar(record.myCar) ?? snapshotForMyCar(record, at);
}
