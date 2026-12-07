import type { ReactNode } from "react";

// 状態バッジの共通部品（修復歴・車検・終了・値下げ・掲載日数・長期在庫など）。
// 形（丸み・余白・文字の大きさ）をそろえ、色は意味ごとに決まった組み合わせだけを使う
export type StatusTone = "drop" | "warn" | "ended" | "notice" | "listed" | "neutral";

const TONE: Record<StatusTone, { className: string; style?: React.CSSProperties }> = {
  drop: { className: "", style: { background: "var(--live, #E8F8EE)", color: "#046C30" } },
  warn: { className: "border border-red-300 bg-red-50 text-red-700" },
  ended: { className: "bg-black/75 text-white" },
  notice: { className: "border", style: { borderColor: "#F0C8AE", background: "#FFF7F0", color: "#7A2E0B" } },
  listed: { className: "", style: { background: "#FFF1E6", color: "#9C3D12" } },
  neutral: { className: "border", style: { borderColor: "#D6D3D1", color: "#57534E", background: "#FFFFFF" } },
};

export function StatusBadge({
  tone,
  children,
  title,
  className = "",
  ...data
}: {
  tone: StatusTone;
  children: ReactNode;
  title?: string;
  className?: string;
} & Record<`data-${string}`, string | number | undefined>) {
  const t = TONE[tone];
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-bold tabular-nums ${t.className} ${className}`}
      style={t.style}
      title={title}
      data-status-tone={tone}
      {...data}
    >
      {children}
    </span>
  );
}
