"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type RefObject } from "react";

export type ChartPoint = { x: number; y: number };

/**
 * x 座標がいちばん近い点の番号を返します（折れ線グラフ用の純粋関数）。点がなければ -1。
 * x が同じ点が複数ある時は、先に出てくる方です。
 */
export function nearestPointIndex(points: ReadonlyArray<ChartPoint>, x: number): number {
  if (!points.length || !Number.isFinite(x)) return -1;
  let best = -1;
  let bestDist = Infinity;
  for (let i = 0; i < points.length; i++) {
    const d = Math.abs(points[i].x - x);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  return best;
}

/** 画面上の位置（clientX）を、SVG の viewBox の x 座標に直します */
export function clientToViewBoxX(clientX: number, rect: { left: number; width: number }, viewBoxWidth: number): number {
  if (!(rect.width > 0)) return 0;
  return ((clientX - rect.left) / rect.width) * viewBoxWidth;
}

export type TooltipAlign = "left" | "center" | "right";

/** 端の点では、吹き出しがはみ出さないように左右どちらかに寄せます（fraction は 0〜1 の横位置） */
export function tooltipAlign(fraction: number, edge: number = 0.18): TooltipAlign {
  if (fraction < edge) return "left";
  if (fraction > 1 - edge) return "right";
  return "center";
}

export type UseChartTooltipOptions = {
  /** SVG の viewBox の幅（points の x が使っている座標の幅） */
  viewBoxWidth: number;
  /** 点ごとの読み上げ用ラベル（キーボードでフォーカスした時に読まれます） */
  labels?: ReadonlyArray<string>;
};

export type ChartTooltipState = {
  /** 触れている点の番号（なければ null） */
  active: number | null;
  /** 吹き出しの位置（SVG を包む箱の左上からの px。active が null の時は null） */
  position: { x: number; y: number; align: TooltipAlign } | null;
  /** 吹き出しに付ける style（transform で位置を決める。opacity は data-active と CSS が担当） */
  tooltipStyle: CSSProperties;
  /** SVG に spread する props（ref も入っています） */
  svgProps: {
    ref: RefObject<SVGSVGElement | null>;
    onPointerMove: (e: PointerEvent<SVGSVGElement>) => void;
    onPointerDown: (e: PointerEvent<SVGSVGElement>) => void;
    onPointerLeave: (e: PointerEvent<SVGSVGElement>) => void;
    onKeyDown: (e: KeyboardEvent<SVGSVGElement>) => void;
    style: CSSProperties;
  };
  /** 点（circle など）をキーボードで選べるようにしたい時に spread する props（任意） */
  getPointProps: (index: number) => {
    tabIndex: number;
    onFocus: () => void;
    onBlur: () => void;
    "aria-label"?: string;
  };
  clear: () => void;
};

/**
 * 純粋 SVG の折れ線グラフ用。指やマウスの横位置から、いちばん近い点を選んで、日付と価格の吹き出しを出します。
 * SVG は幅 100%・高さ auto（viewBox と同じ縦横比）で、吹き出しは同じ position:relative の箱の中に置いてください。
 *
 * const t = useChartTooltip(points, { viewBoxWidth: 320 });
 * <div className="relative">
 *   <svg viewBox="0 0 320 120" {...t.svgProps}>…{t.active !== null && <circle cx={points[t.active].x} cy={points[t.active].y} r="4" />}</svg>
 *   <div className="motion-chart-tooltip" data-active={t.active !== null} data-align={t.position?.align} style={t.tooltipStyle}>
 *     <div className="motion-chart-tooltip-body">{t.active !== null && `${dates[t.active]}　${prices[t.active]}`}</div>
 *   </div>
 * </div>
 *
 * 触れていない時は吹き出しは opacity 0 になります。タッチは離しても残り、外をタップするか Esc で消えます。
 */
export function useChartTooltip(points: ReadonlyArray<ChartPoint>, options: UseChartTooltipOptions): ChartTooltipState {
  const { viewBoxWidth, labels } = options;
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [state, setState] = useState<{ index: number; x: number; y: number; align: TooltipAlign } | null>(null);
  const lastIndex = useRef<number>(-1);

  const clear = useCallback(() => {
    lastIndex.current = -1;
    setState(null);
  }, []);

  const select = useCallback(
    (index: number) => {
      const svg = svgRef.current;
      const p = points[index];
      if (!p) return clear();
      const width = svg?.getBoundingClientRect().width ?? viewBoxWidth;
      const scale = width / viewBoxWidth;
      lastIndex.current = index;
      setState({ index, x: p.x * scale, y: p.y * scale, align: tooltipAlign(p.x / viewBoxWidth) });
    },
    [points, viewBoxWidth, clear],
  );

  const fromPointer = useCallback(
    (e: PointerEvent<SVGSVGElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const i = nearestPointIndex(points, clientToViewBoxX(e.clientX, rect, viewBoxWidth));
      if (i < 0) return clear();
      if (i !== lastIndex.current) select(i);
    },
    [points, viewBoxWidth, select, clear],
  );

  const active = state && points[state.index] ? state.index : null;

  useEffect(() => {
    if (active === null) return;
    const onDown = (e: globalThis.PointerEvent) => {
      const svg = svgRef.current;
      if (svg && e.target instanceof Node && svg.contains(e.target)) return;
      clear();
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") clear();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [active, clear]);

  const position = active !== null && state ? { x: state.x, y: state.y, align: state.align } : null;

  return {
    active,
    position,
    tooltipStyle: { transform: position ? `translate3d(${position.x}px, ${position.y}px, 0)` : "translate3d(0, 0, 0)" },
    svgProps: {
      ref: svgRef,
      onPointerMove: fromPointer,
      onPointerDown: fromPointer,
      onPointerLeave: (e) => {
        if (e.pointerType === "mouse") clear();
      },
      onKeyDown: (e) => {
        if (!points.length) return;
        const cur = lastIndex.current;
        if (e.key === "ArrowRight") {
          e.preventDefault();
          select(Math.min(points.length - 1, cur < 0 ? 0 : cur + 1));
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          select(Math.max(0, cur < 0 ? points.length - 1 : cur - 1));
        }
      },
      style: { touchAction: "pan-y" },
    },
    getPointProps: (index) => ({
      tabIndex: 0,
      onFocus: () => select(index),
      onBlur: clear,
      "aria-label": labels?.[index],
    }),
    clear,
  };
}
