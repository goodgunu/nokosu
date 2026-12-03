"use client";

import { useEffect, useRef, useState, type CSSProperties, type ComponentPropsWithoutRef } from "react";
import { useReducedMotion } from "./reduced-motion";
import { MOTION_DURATION } from "./tokens";

export type UseCountUpOptions = {
  /** 補間にかける時間（ミリ秒。標準 320） */
  duration?: number;
  /** false なら動かさず、いつも最新の値を返します（標準 true） */
  enabled?: boolean;
  /** true なら、マウント時もカウントします（標準は、最初はそのまま出して、値が変わったときだけ動かす） */
  animateInitial?: boolean;
};

/**
 * 数の変化を requestAnimationFrame でなめらかに補間します（標準 320ms、ease-out）。
 * 最初の表示はそのまま出し、値が変わったときだけ数えます。
 * 「視差効果を減らす」では即座に最終値になります。
 */
export function useCountUp(value: number, options: UseCountUpOptions = {}): number {
  const { duration = MOTION_DURATION.price, enabled = true, animateInitial = false } = options;
  const reduced = useReducedMotion();
  const skipAnim = !enabled || reduced;
  const [shown, setShown] = useState(() => (animateInitial && !skipAnim ? 0 : value));
  const fromRef = useRef(animateInitial && !skipAnim ? 0 : value);
  const shownHold = useRef(animateInitial && !skipAnim ? 0 : value);
  const firstRef = useRef(true);

  useEffect(() => {
    const isFirst = firstRef.current;
    firstRef.current = false;

    if (skipAnim) {
      fromRef.current = value;
      shownHold.current = value;
      return;
    }

    const from = isFirst && animateInitial ? 0 : fromRef.current;
    if (from === value || !Number.isFinite(value) || !Number.isFinite(from)) {
      fromRef.current = value;
      shownHold.current = value;
      return;
    }

    const to = value;
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - t0) / Math.max(1, duration));
      const eased = 1 - (1 - t) ** 3;
      const next = from + (to - from) * eased;
      shownHold.current = next;
      setShown(next);
      if (t < 1) raf = requestAnimationFrame(tick);
      else fromRef.current = to;
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      fromRef.current = shownHold.current;
    };
  }, [value, duration, skipAnim, animateInitial]);

  if (skipAnim) return value;
  return shown;
}

export type AnimatedPriceProps = Omit<ComponentPropsWithoutRef<"span">, "children"> & {
  value: number;
  /** 表示用。補間中は小数が渡ることがあります（円なら Math.round してください） */
  format?: (n: number) => string;
  /** auto（標準）は、値が下がったら down、上がったら up */
  direction?: "up" | "down" | "auto";
  duration?: number;
};

type Pulse = { id: number; dir: "up" | "down" | null; prev: number };

function resolveDir(
  prev: number,
  next: number,
  direction: "up" | "down" | "auto",
): "up" | "down" | null {
  const auto: "up" | "down" | null = next > prev ? "up" : next < prev ? "down" : null;
  if (!auto) return null;
  return direction === "auto" ? auto : direction;
}

/**
 * 価格の変化をカウントしつつ、値下げは下向き＋薄い緑、値上がりは上向き＋薄い暖色で 1 回だけ動かします。
 * クラス `.motion-price-down` / `.motion-price-up` だけを付けても同じ動きになります。
 */
export function AnimatedPrice({
  value,
  format = defaultPriceFormat,
  direction = "auto",
  duration,
  className,
  style,
  ...rest
}: AnimatedPriceProps) {
  const reduced = useReducedMotion();
  const displayed = useCountUp(value, { duration, enabled: !reduced });
  const [pulse, setPulse] = useState<Pulse>({ id: 0, dir: null, prev: value });

  if (pulse.prev !== value) {
    setPulse({
      id: pulse.id + 1,
      dir: resolveDir(pulse.prev, value, direction),
      prev: value,
    });
  }

  const motionClass =
    !reduced && pulse.dir === "up"
      ? "motion-price-up"
      : !reduced && pulse.dir === "down"
        ? "motion-price-down"
        : "";
  const merged = [motionClass, className].filter(Boolean).join(" ");

  return (
    <span
      {...rest}
      key={pulse.id}
      className={merged || undefined}
      style={{ fontVariantNumeric: "tabular-nums", ...(style as CSSProperties | undefined) }}
    >
      {format(displayed)}
    </span>
  );
}

function defaultPriceFormat(n: number): string {
  return String(Math.round(n));
}
