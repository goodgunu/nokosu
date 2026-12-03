"use client";

import { useLayoutEffect, type RefObject } from "react";
import { prefersReducedMotion } from "./reduced-motion";
import { MOTION_DURATION, MOTION_EASING } from "./tokens";

export type UseLineDrawOptions = {
  /**
   * false の間は線を描かず待って、true になったら左から描きます。
   * 省略時は、付いた時点で描きます。
   * 画面に入ってから描きたい時は `const [ref, inView] = useInView(); useLineDraw(ref, { inView })` のようにしてください。
   */
  inView?: boolean;
  /** 描画にかける時間（ミリ秒。標準 700） */
  duration?: number;
};

/**
 * SVG の `<path>` / `<polyline>` などを、実長を測って左から右へ描きます。
 * CSS だけでも描けます（`.motion-draw-line` と `pathLength="1"`、描くときに `data-drawn="true"`）。
 * 「視差効果を減らす」では最初から描ききった状態です。
 */
export function useLineDraw<T extends SVGGeometryElement>(
  ref: RefObject<T | null>,
  options: UseLineDrawOptions = {},
): void {
  const { inView = true, duration = MOTION_DURATION.draw } = options;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof el.getTotalLength !== "function") return;
    const len = el.getTotalLength();
    if (!Number.isFinite(len) || len <= 0) return;

    if (prefersReducedMotion()) {
      el.style.strokeDasharray = String(len);
      el.style.strokeDashoffset = "0";
      el.style.transition = "none";
      el.setAttribute("data-drawn", "true");
      return;
    }

    el.style.strokeDasharray = String(len);
    el.style.transition = "none";

    if (!inView) {
      el.style.strokeDashoffset = String(len);
      el.removeAttribute("data-drawn");
      return;
    }

    el.style.strokeDashoffset = String(len);
    void el.getBoundingClientRect();
    el.style.transition = `stroke-dashoffset ${duration}ms ${MOTION_EASING.out}`;
    el.style.strokeDashoffset = "0";
    el.setAttribute("data-drawn", "true");
  }, [ref, inView, duration]);
}
