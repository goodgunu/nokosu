"use client";

import { useState } from "react";
import { listingAgeBadge, longStockSignal } from "@/lib/listing-age";
import { StatusBadge } from "@/components/status-badge";
import type { ArchiveRecord } from "@/lib/types";

// 「掲載から○日」（掲載サイトの掲載開始日から）と「保存から○日」（のこすに保存した日から）を見分けられる小さな印。
// 掲載開始日はオレンジ系の塗り、保存日は灰色の枠線にして、文言も変える
export function ListingAgeBadge({
  record,
  now,
  className = "",
}: {
  record: Pick<ArchiveRecord, "listedAt" | "savedAt" | "availability" | "endInfo">;
  now?: number;
  className?: string;
}) {
  // 表示した時点の時刻で数える（再描画のたびに変わらないよう最初の1回だけ読む）
  const [mountedAt] = useState(() => Date.now());
  const badge = listingAgeBadge(record, now ?? mountedAt);
  if (!badge) return null;
  const listed = badge.kind === "listed";
  const long = longStockSignal(record, now ?? mountedAt);
  return (
    <>
      <StatusBadge tone={listed ? "listed" : "neutral"} className={className} title={badge.title} data-age={badge.kind} data-age-days={badge.days}>
        {badge.label}
        <span className="sr-only">（{badge.title}）</span>
      </StatusBadge>
      {long && (
        <StatusBadge tone="notice" className="ml-1" title={long.title} data-badge="long-stock">
          {long.label}
        </StatusBadge>
      )}
    </>
  );
}
