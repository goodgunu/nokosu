// 値下げ率・保存からの値下がり額（表示用の純粋ロジック）
import { manYenLabel } from "@/lib/price-chart";
import { priceDropYen, totalYen } from "@/lib/library-sort";
import { yenFromManDisplay } from "@/lib/format";
import type { ArchiveRecord } from "@/lib/types";

export type PriceDropBadge = {
  dropYen: number;
  dropLabel: string; // 「30万円値下げ」
  ratePct: number; // 整数％（切り捨て）
  rateLabel: string; // 「12%値下げ」
};

function firstYen(record: Pick<ArchiveRecord, "priceHistory" | "totalPrice" | "basePrice" | "priceYen">): number | null {
  const points = record.priceHistory ?? [];
  if (points.length) {
    const p = points[0];
    return yenFromManDisplay(p.totalPrice || "") ?? p.priceYen;
  }
  return totalYen(record);
}

/** 値下げがあればバッジ用の文言。値下げなし・不明は null */
export function priceDropBadge(
  record: Pick<ArchiveRecord, "priceHistory" | "totalPrice" | "basePrice" | "priceYen">,
): PriceDropBadge | null {
  const dropYen = priceDropYen(record);
  if (dropYen == null || dropYen <= 0) return null;
  const first = firstYen(record);
  const ratePct = first && first > 0 ? Math.floor((dropYen / first) * 100) : 0;
  return {
    dropYen,
    dropLabel: `${manYenLabel(dropYen)}値下げ`,
    ratePct,
    rateLabel: ratePct > 0 ? `${ratePct}%値下げ` : manYenLabel(dropYen) + "値下げ",
  };
}

/** 一覧の「保存してから待ったおかげで、合計○万円下がりました」。下がった車が無ければ null */
export function savingsSummary(
  records: Pick<ArchiveRecord, "priceHistory" | "totalPrice" | "basePrice" | "priceYen">[],
): { totalYen: number; count: number; label: string } | null {
  let total = 0;
  let count = 0;
  for (const record of records) {
    const drop = priceDropYen(record);
    if (drop != null && drop > 0) {
      total += drop;
      count += 1;
    }
  }
  if (!count) return null;
  return { totalYen: total, count, label: `保存してから待ったおかげで、合計${manYenLabel(total)}下がりました（${count}台）` };
}
