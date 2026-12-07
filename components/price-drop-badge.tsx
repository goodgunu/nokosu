import { StatusBadge } from "@/components/status-badge";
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
    <StatusBadge tone="drop" className={className} data-badge="price-drop" title={badge.dropLabel}>
      {badge.rateLabel}
      <span className="mx-1 opacity-50">·</span>
      {badge.dropLabel}
    </StatusBadge>
  );
}
