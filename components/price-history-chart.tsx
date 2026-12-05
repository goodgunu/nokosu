"use client";

import { useMemo } from "react";
import { ListingAgeBadge } from "@/components/listing-age-badge";
import { chartGeometry, manYenLabel, priceChartSummary } from "@/lib/price-chart";
import { useChartTooltip } from "@/lib/motion";
import type { ArchiveRecord } from "@/lib/types";

const W = 320;
const H = 140;

export function PriceHistoryChart({ record }: { record: ArchiveRecord }) {
  const summary = priceChartSummary(record);
  const { points, totalDropLabel, longListedDrop, highlight } = summary;
  const geo = useMemo(() => chartGeometry(points, W, H), [points]);
  const chartPoints = useMemo(() => geo.dots.map((d) => ({ x: d.x, y: d.y })), [geo.dots]);
  const labels = useMemo(() => points.map((p) => `${p.label} ${p.display}`), [points]);
  const tip = useChartTooltip(chartPoints, { viewBoxWidth: W, labels });

  if (points.length === 0) return null;
  const latest = points[points.length - 1];

  return (
    <section className="mt-4 rounded-xl border bg-card p-4 shadow-sm" style={{ borderColor: "#F0C8AE" }} data-section="price-chart">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-sm font-bold">価格の推移</h2>
        <ListingAgeBadge record={record} />
        {totalDropLabel && (
          <span className="rounded-full px-2.5 py-1 text-xs font-bold" style={{ background: "#E8F8EE", color: "#046C30" }} data-price-chart="drop">
            {totalDropLabel}
          </span>
        )}
      </div>
      {longListedDrop && highlight && (
        <p className="mt-2 rounded-lg px-2.5 py-1.5 text-xs font-bold leading-5" style={{ background: "#FFF1E6", color: "#7A2E0B" }} data-price-chart="highlight">
          長く残って値下げされた車です（{highlight}）
        </p>
      )}

      {points.length === 1 ? (
        <p className="text-muted-foreground mt-3 text-xs leading-5" data-price-chart="single">
          現在の価格を記録中（毎朝の確認で価格が変わると、グラフで推移が見られます）
          <span className="mt-1 block font-bold" style={{ color: "#E4682C" }}>
            {latest.display}
          </span>
        </p>
      ) : (
        <div className="relative mt-3">
          <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`価格の推移。最新 ${latest.display}`} {...tip.svgProps}>
            <path d={geo.line} fill="none" stroke="#F0C8AE" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
            {geo.dots.map((dot) => {
              const isLast = dot.index === geo.dots.length - 1;
              const dropped = dot.index > 0 && dot.point.yen < geo.dots[dot.index - 1].point.yen;
              const active = tip.active === dot.index;
              const fill = active || isLast ? "#E4682C" : dropped ? "#046C30" : "#9C3D12";
              return (
                <g key={`${dot.point.at}-${dot.index}`}>
                  <circle cx={dot.x} cy={dot.y} r={active || isLast ? 5.5 : 4} fill={fill} {...tip.getPointProps(dot.index)} />
                  {(isLast || dot.index === 0 || dropped) && (
                    <text x={dot.x} y={Math.max(12, dot.y - 10)} textAnchor="middle" fontSize="10" fontWeight="700" fill={fill} aria-hidden>
                      {manYenLabel(dot.point.yen).replace("万円", "")}
                    </text>
                  )}
                  <text x={dot.x} y={H - 8} textAnchor="middle" fontSize="10" fill="#57534E" aria-hidden>
                    {dot.point.label}
                  </text>
                </g>
              );
            })}
          </svg>
          <div className="motion-chart-tooltip" data-active={tip.active !== null} data-align={tip.position?.align} style={tip.tooltipStyle}>
            <div className="motion-chart-tooltip-body">
              {tip.active !== null ? `${points[tip.active].label}　${points[tip.active].display}` : ""}
            </div>
          </div>
          <p className="text-muted-foreground mt-1 text-xs leading-5">
            最新 <span className="font-bold" style={{ color: "#E4682C" }}>{latest.display}</span>
            {points[0].yen > latest.yen ? `（はじめ ${points[0].display}）` : ""}
            <span className="ml-1">・点に触れると日付と価格が出ます</span>
          </p>
        </div>
      )}
    </section>
  );
}
