import { listingAgeBadge } from "@/lib/listing-age";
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
  const badge = listingAgeBadge(record, now ?? Date.now());
  if (!badge) return null;
  const listed = badge.kind === "listed";
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${listed ? "" : "border"} ${className}`}
      style={listed ? { background: "#FFF1E6", color: "#9C3D12" } : { borderColor: "#D6D3D1", color: "#57534E", background: "#FFFFFF" }}
      title={badge.title}
      data-age={badge.kind}
      data-age-days={badge.days}
    >
      {badge.label}
      <span className="sr-only">（{badge.title}）</span>
    </span>
  );
}
