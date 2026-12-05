// サーバーでもそのまま使える部品（"use client" なし・JS は一切増えません）。
import type { CSSProperties } from "react";

export type ScrollTintProps = {
  /** ページの一番上にいる時の色味（標準 あたたかい黄） */
  from?: string;
  /** ページの一番下にいる時の色味（標準 うすい青） */
  to?: string;
  /** 色の濃さの上限（0〜1。標準 0.06 = ほんの少し） */
  max?: number;
  /** "behind"（標準）は内容の後ろ、"front" は内容の前（とても薄いので文字は読めます）。body に背景色がある時は "front" */
  layer?: "behind" | "front";
  className?: string;
};

/**
 * スクロールにあわせて、背景の色味がほんの少し変わる、画面いっぱいの色の層。
 * 動かすのは色の層の opacity だけ（background-color は動かしません）。
 * CSS の scroll-driven animation（animation-timeline: scroll()）で動くので、スクロールの監視 JS はありません。
 * 対応していないブラウザ・「視差効果を減らす」では、動かず "from" の色味がうすく付いたままです。
 *
 * <ScrollTint from="#fde68a" to="#bae6fd" />     ← app/layout.tsx の <body> の中に 1 つ
 */
export function ScrollTint({ from = "#fbbf24", to = "#38bdf8", max = 0.06, layer = "behind", className }: ScrollTintProps) {
  const style = {
    "--motion-tint-from": from,
    "--motion-tint-to": to,
    "--motion-tint-max": Math.max(0, Math.min(1, max)),
  } as CSSProperties;
  return <div aria-hidden="true" data-layer={layer} className={className ? `motion-scroll-tint ${className}` : "motion-scroll-tint"} style={style} />;
}
