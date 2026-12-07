import { formatManYen } from "@/lib/number-format";
import { yearNumber } from "@/lib/format";
import { distanceKm, totalYen } from "@/lib/library-sort";
import type { ArchiveRecord } from "@/lib/types";

// 比べるための目安：走行1万kmあたり・年式1年あたりの支払総額
type Src = Pick<ArchiveRecord, "totalPrice" | "basePrice" | "priceYen" | "highlights" | "sections">;

const MIN_KM = 5_000; // 新車に近い車は割ると大きくなりすぎるので出さない

export function pricePer10kKmYen(r: Src): number | null {
  const yen = totalYen(r);
  const km = distanceKm(r);
  if (yen == null || km == null || km < MIN_KM) return null;
  return Math.round(yen / (km / 10_000));
}

/** 年式からの年数（今年の車は1年として数える） */
export function carAgeYears(r: Src, now: Date = new Date()): number | null {
  const year = yearNumber(r);
  if (year == null) return null;
  const thisYear = Number(new Date(now.getTime() + 9 * 3600_000).toISOString().slice(0, 4));
  if (year > thisYear) return null;
  return Math.max(1, thisYear - year);
}

export function pricePerYearYen(r: Src, now: Date = new Date()): number | null {
  const yen = totalYen(r);
  const age = carAgeYears(r, now);
  if (yen == null || age == null) return null;
  return Math.round(yen / age);
}

export function valueMetricLabels(r: Src, now: Date = new Date()): { per10kKm: string; perYear: string } {
  const a = pricePer10kKmYen(r);
  const b = pricePerYearYen(r, now);
  return { per10kKm: a == null ? "" : formatManYen(a), perYear: b == null ? "" : formatManYen(b) };
}
