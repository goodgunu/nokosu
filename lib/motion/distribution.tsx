"use client";

import type { CSSProperties, ReactNode } from "react";
import { useInView } from "./use-in-view";

/** 値が範囲（min〜max）のどこにあるか（0〜1）。範囲が 0 や数字が壊れている時は 0.5 */
export function distPosition(value: number, min: number, max: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(min) || !Number.isFinite(max) || max <= min) return 0.5;
  return Math.max(0, Math.min(1, (value - min) / (max - min)));
}

/** 色をつける帯（範囲の left と width、どちらも 0〜1）。range が無い時は全体 */
export function distBand(range: readonly [number, number] | undefined, min: number, max: number): { left: number; width: number } {
  if (!range) return { left: 0, width: 1 };
  const a = distPosition(Math.min(range[0], range[1]), min, max);
  const b = distPosition(Math.max(range[0], range[1]), min, max);
  return { left: a, width: Math.max(0.02, b - a) };
}

export type DistributionBarProps = {
  /** 棒の左端・右端の値（例：同じ車種の保存の最安・最高） */
  min: number;
  max: number;
  /** 色をつける帯（例：中心の半分 [p25, p75]）。無ければ全体 */
  range?: readonly [number, number];
  /** 自分の車の値（マーカー）。無ければマーカーなし */
  value?: number;
  /** 中央値などの目印（細い線）。無ければなし */
  median?: number;
  /** 読み上げ用の説明（必須。例："同じ車種の相場 80万〜240万円。この車は 150万円"） */
  label: string;
  /** 棒の下などに添えたい中身（端の数字など） */
  children?: ReactNode;
  className?: string;
  /** 画面に入る前から出す（既に見えている場所用） */
  immediate?: boolean;
};

const pct = (n: number) => `${(n * 100).toFixed(2)}%`;

/**
 * 相場の分布バー。画面に入ると、棒が左から scaleX で伸び、そのあと自分の車のマーカーが translateX ですべって止まります。
 * 動かすのは transform と opacity だけ。棒の高さは CSS で決まっているので CLS はありません。
 * JS が動かない・「視差効果を減らす」では、最初から完成した形で出ます。
 * 色は --motion-dist-fill / --motion-dist-marker / --motion-dist-track、高さは --motion-dist-height で変えられます。
 *
 * <DistributionBar min={min} max={max} range={[p25, p75]} value={mine} median={med} label="同じ車種の相場…" />
 */
export function DistributionBar({ min, max, range, value, median, label, children, className, immediate }: DistributionBarProps) {
  const [ref, inView] = useInView<HTMLDivElement>({ once: true, threshold: 0.3, immediate });
  const band = distBand(range, min, max);
  const style = {
    "--_dist-left": pct(band.left),
    "--_dist-width": pct(band.width),
    "--_dist-pos": value == null ? "0%" : pct(distPosition(value, min, max)),
    "--_dist-median": median == null ? "0%" : pct(distPosition(median, min, max)),
  } as CSSProperties;
  return (
    <div className={className ? `motion-dist ${className}` : "motion-dist"} data-dist data-revealed={inView ? "" : undefined} style={style}>
      <div ref={ref} className="motion-dist-track" role="img" aria-label={label}>
        <div className="motion-dist-band">
          <div className="motion-dist-fill" />
        </div>
        {median != null ? <div className="motion-dist-median" /> : null}
        {value != null ? (
          <div className="motion-dist-slider">
            <div className="motion-dist-marker" />
          </div>
        ) : null}
      </div>
      {children}
    </div>
  );
}
