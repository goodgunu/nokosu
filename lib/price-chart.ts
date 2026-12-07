// 価格変動グラフ用の純粋ロジック。描画は components/price-history-chart.tsx
import { yenFromManDisplay } from "@/lib/format";
import { listingAgeBadge, jstMonthDay } from "@/lib/listing-age";
import { priceDropYen } from "@/lib/library-sort";
import type { ArchiveRecord, PricePoint } from "@/lib/types";

export type ChartPoint = {
  at: string;
  label: string; // 日付ラベル（例: 10/1）
  yen: number;
  display: string; // 表示用価格
};

export type PriceChartSummary = {
  points: ChartPoint[];
  ageDays: number | null;
  ageLabel: string; // 掲載から○日 / 保存から○日
  totalDropYen: number | null;
  totalDropLabel: string; // 「通算10万円値下げ」など。値下げなしは ""
  // 掲載/保存から7日以上 かつ 通算値下げあり
  longListedDrop: boolean;
  highlight: string; // 「掲載12日・通算10万円値下げ」など。該当しなければ ""
};

const LONG_DAYS = 7;

export function manYenLabel(yen: number): string {
  const man = Math.round(yen / 1000) / 10;
  return `${man.toLocaleString("ja-JP", { maximumFractionDigits: 1 })}万円`;
}

function yenOf(point: Pick<PricePoint, "totalPrice" | "priceYen">): number | null {
  return yenFromManDisplay(point.totalPrice || "") ?? (typeof point.priceYen === "number" && Number.isFinite(point.priceYen) ? point.priceYen : null);
}

function displayOf(point: Pick<PricePoint, "totalPrice" | "priceYen">, yen: number): string {
  const text = (point.totalPrice || "").trim();
  if (text) return text;
  return manYenLabel(yen);
}

function dayLabel(iso: string): string {
  const day = jstMonthDay(iso);
  if (day) return day.replace("月", "/").replace("日", "");
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return "";
  const d = new Date(ms + 9 * 60 * 60 * 1000);
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
}

// priceHistory と現在価格から、時系列の価格点を組み立てる（同じ円は連続で1点にまとめる）
export function chartPointsOf(
  record: Pick<ArchiveRecord, "priceHistory" | "priceYen" | "totalPrice" | "basePrice" | "savedAt" | "updatedAt" | "lastCheckedAt">,
): ChartPoint[] {
  const raw: PricePoint[] = [...(record.priceHistory ?? [])];
  const currentYen = yenFromManDisplay(record.totalPrice || "") ?? record.priceYen ?? yenFromManDisplay(record.basePrice || "");
  const currentDisplay = (record.totalPrice || record.basePrice || "").trim();
  if (currentYen != null) {
    const at = record.lastCheckedAt || record.updatedAt || record.savedAt;
    const last = raw[raw.length - 1];
    const lastYen = last ? yenOf(last) : null;
    if (lastYen !== currentYen) {
      raw.push({ at, priceYen: currentYen, totalPrice: currentDisplay || manYenLabel(currentYen) });
    } else if (last && !last.totalPrice && currentDisplay) {
      raw[raw.length - 1] = { ...last, totalPrice: currentDisplay };
    }
  }
  if (!raw.length && currentYen != null) {
    raw.push({
      at: record.savedAt,
      priceYen: currentYen,
      totalPrice: currentDisplay || manYenLabel(currentYen),
    });
  }

  const points: ChartPoint[] = [];
  for (const point of raw) {
    const yen = yenOf(point);
    if (yen == null || Number.isNaN(Date.parse(point.at))) continue;
    const prev = points[points.length - 1];
    if (prev && prev.yen === yen) {
      // 途中の同じ価格は日付だけ進める（点は増やさない）
      points[points.length - 1] = { ...prev, at: point.at, label: dayLabel(point.at), display: displayOf(point, yen) };
      continue;
    }
    points.push({ at: point.at, label: dayLabel(point.at), yen, display: displayOf(point, yen) });
  }
  // 価格が一度も変わっていなくても、保存日〜最終確認日で平らな線を出す
  if (points.length === 1) {
    const only = points[0];
    const startAt = record.savedAt || "";
    const endAt = record.lastCheckedAt || record.updatedAt || "";
    if (startAt && startAt !== only.at && !Number.isNaN(Date.parse(startAt))) {
      points.unshift({ at: startAt, label: dayLabel(startAt), yen: only.yen, display: only.display });
    } else if (endAt && endAt !== only.at && !Number.isNaN(Date.parse(endAt))) {
      points.push({ at: endAt, label: dayLabel(endAt), yen: only.yen, display: only.display });
    }
  }
  return points.slice(-30);
}

export function priceChartSummary(
  record: Pick<ArchiveRecord, "priceHistory" | "priceYen" | "totalPrice" | "basePrice" | "savedAt" | "updatedAt" | "lastCheckedAt" | "listedAt" | "availability" | "endInfo">,
  now: string | number | Date = Date.now(),
): PriceChartSummary {
  const points = chartPointsOf(record);
  const age = listingAgeBadge(record, now);
  const drop = priceDropYen(record);
  // 履歴が1点で現在価格だけだと priceDropYen は null。通算は最初→最後で再計算
  let totalDropYen = drop;
  if (totalDropYen == null && points.length >= 2) {
    const delta = points[0].yen - points[points.length - 1].yen;
    totalDropYen = delta > 0 ? delta : null;
  }
  const totalDropLabel = totalDropYen != null ? `通算${manYenLabel(totalDropYen)}値下げ` : "";
  const ageDays = age?.days ?? null;
  const ageLabel = age?.label ?? "";
  const longListedDrop = ageDays != null && ageDays >= LONG_DAYS && totalDropYen != null;
  const highlight = longListedDrop
    ? [age?.kind === "listed" ? `掲載${ageDays}日` : `保存${ageDays}日`, totalDropLabel].filter(Boolean).join("・")
    : "";
  return { points, ageDays, ageLabel, totalDropYen, totalDropLabel, longListedDrop, highlight };
}

// SVG 折れ線用の座標（padding 付き viewBox 座標系）
export function chartGeometry(
  points: ChartPoint[],
  width = 320,
  height = 140,
  pad = { top: 18, right: 16, bottom: 28, left: 12 },
): { line: string; dots: { x: number; y: number; point: ChartPoint; index: number }[]; minYen: number; maxYen: number } {
  if (points.length === 0) return { line: "", dots: [], minYen: 0, maxYen: 0 };
  const yens = points.map((p) => p.yen);
  let minYen = Math.min(...yens);
  let maxYen = Math.max(...yens);
  if (minYen === maxYen) {
    minYen = Math.max(0, minYen - 50_000);
    maxYen = maxYen + 50_000;
  }
  const innerW = Math.max(1, width - pad.left - pad.right);
  const innerH = Math.max(1, height - pad.top - pad.bottom);
  const xAt = (i: number) => pad.left + (points.length === 1 ? innerW / 2 : (i / (points.length - 1)) * innerW);
  const yAt = (yen: number) => pad.top + ((maxYen - yen) / (maxYen - minYen)) * innerH;
  const dots = points.map((point, index) => ({ x: xAt(index), y: yAt(point.yen), point, index }));
  const line = dots.map((d, i) => `${i === 0 ? "M" : "L"}${d.x.toFixed(1)} ${d.y.toFixed(1)}`).join(" ");
  return { line, dots, minYen, maxYen };
}
