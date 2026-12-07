import { priceDropBadge } from "@/lib/price-drop-badge";
import type { ArchiveRecord } from "@/lib/types";

export function PriceDropBadgeView({
  record,
  className = "",
}: {
  record: Pick<ArchiveRecord, "priceHistory" | "totalPrice" | "basePrice" | "priceYen">;
  className?: string;
}) {
  const badge = priceDropBadge(record);
  if (!badge) return null;
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-bold ${className}`}
      style={{ background: "var(--live, #E8F8EE)", color: "#046C30" }}
      data-badge="price-drop"
      title={badge.dropLabel}
    >
      {badge.rateLabel}
      <span className="mx-1 opacity-50">·</span>
      {badge.dropLabel}
    </span>
  );
}
