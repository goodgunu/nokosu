"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from "react";

/** 指を離した時に「次へ / 前へ」と判定する横の距離（px） */
export const SWIPE_THRESHOLD = 50;
/** 速いフリックなら、距離が短くても進める速さ（px/ms） */
export const SWIPE_VELOCITY = 0.5;
/** 速いフリックでも最低限動かす距離（px） */
export const SWIPE_MIN_FLICK = 16;
/** 端の写真でさらに引っぱった時の重さ（小さいほど動かない） */
export const SWIPE_EDGE_RESISTANCE = 0.3;
/** 横方向の動きだと判断するまでの距離（px。縦スクロールとの見分け用） */
export const SWIPE_INTENT = 8;

/**
 * 指を離した時の判定（純粋関数）。-1 = 前へ戻る / 0 = 元の位置 / 1 = 次へ進む。
 * dx は横に動いた距離（左へ動かすと負＝次へ）、dt は指が触れていた時間（ミリ秒）。
 */
export function resolveSwipe(
  dx: number,
  dt: number,
  options: { threshold?: number; velocity?: number; minFlick?: number } = {},
): -1 | 0 | 1 {
  const { threshold = SWIPE_THRESHOLD, velocity = SWIPE_VELOCITY, minFlick = SWIPE_MIN_FLICK } = options;
  const dist = Math.abs(dx);
  if (!Number.isFinite(dist) || dist === 0) return 0;
  const fast = dt > 0 && dist / dt >= velocity && dist >= minFlick;
  if (dist < threshold && !fast) return 0;
  return dx < 0 ? 1 : -1;
}

/** 範囲内に収めた番号（count が 0 なら 0） */
export function clampIndex(index: number, count: number): number {
  if (!(count > 0)) return 0;
  return Math.max(0, Math.min(Math.floor(index), count - 1));
}

/** 端の写真でさらに外へ引っぱった時は、指の動きを重くします（純粋関数） */
export function dampEdge(dx: number, index: number, count: number, resistance: number = SWIPE_EDGE_RESISTANCE): number {
  const atStart = index <= 0 && dx > 0;
  const atEnd = index >= count - 1 && dx < 0;
  return atStart || atEnd ? dx * resistance : dx;
}

export type UseSwipeGalleryOptions = {
  /** 写真の枚数 */
  count: number;
  initialIndex?: number;
  /** 次へ進む距離（px。標準 50） */
  threshold?: number;
  /** 番号が変わった時に呼ばれます */
  onChange?: (index: number) => void;
  /** true（標準）なら、枠にフォーカスがある時に ← → キーで切り替え */
  keyboard?: boolean;
};

export type SwipeViewportProps = {
  onPointerDown: (e: PointerEvent<HTMLElement>) => void;
  onPointerMove: (e: PointerEvent<HTMLElement>) => void;
  onPointerUp: (e: PointerEvent<HTMLElement>) => void;
  onPointerCancel: (e: PointerEvent<HTMLElement>) => void;
  onClickCapture: (e: React.MouseEvent<HTMLElement>) => void;
  onKeyDown: (e: KeyboardEvent<HTMLElement>) => void;
  tabIndex: number;
  "data-motion-gallery": "";
};

export type UseSwipeGallery = {
  index: number;
  setIndex: (index: number) => void;
  next: () => void;
  prev: () => void;
  canPrev: boolean;
  canNext: boolean;
  /** 横に並べる箱（.motion-gallery-track）に付ける ref。transform はここに書き込まれます */
  trackRef: RefObject<HTMLDivElement | null>;
  /** 外側の枠（.motion-gallery-viewport）に spread する props */
  viewportProps: SwipeViewportProps;
};

/**
 * 写真のスワイプ。指に合わせて横に付いてきて、離すとスナップします（transform だけ・視差効果を減らすでは瞬時に切り替え）。
 *
 * const g = useSwipeGallery({ count: photos.length });
 * <div className="motion-gallery-viewport" {...g.viewportProps}>
 *   <div className="motion-gallery-track" ref={g.trackRef}>
 *     {photos.map((p) => <div className="motion-gallery-slide" key={p.url}><img … /></div>)}
 *   </div>
 * </div>
 *
 * 縦スクロールは邪魔しません（touch-action: pan-y）。ドラッグした直後のクリックは無視します。
 */
export function useSwipeGallery(options: UseSwipeGalleryOptions): UseSwipeGallery {
  const { count, initialIndex = 0, threshold = SWIPE_THRESHOLD, keyboard = true } = options;
  const onChangeRef = useRef(options.onChange);
  useEffect(() => {
    onChangeRef.current = options.onChange;
  });
  const [rawIndex, setRawIndex] = useState(() => clampIndex(initialIndex, count));
  const index = clampIndex(rawIndex, count);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const indexRef = useRef(index);
  const countRef = useRef(count);
  const drag = useRef<{ id: number; x: number; y: number; t: number; width: number; dx: number; active: boolean } | null>(null);
  const suppressClick = useRef(false);

  const place = useCallback((i: number, dx = 0) => {
    const el = trackRef.current;
    if (!el) return;
    el.style.transform = dx ? `translate3d(calc(${-i * 100}% + ${dx}px), 0, 0)` : i === 0 ? "" : `translate3d(${-i * 100}%, 0, 0)`;
  }, []);

  useLayoutEffect(() => {
    indexRef.current = index;
    countRef.current = count;
    place(index);
  }, [index, count, place]);

  const setIndex = useCallback((i: number) => {
    const next = clampIndex(i, countRef.current);
    if (next === indexRef.current) {
      place(next);
      return;
    }
    indexRef.current = next;
    setRawIndex(next);
    onChangeRef.current?.(next);
  }, [place]);

  const next = useCallback(() => setIndex(indexRef.current + 1), [setIndex]);
  const prev = useCallback(() => setIndex(indexRef.current - 1), [setIndex]);

  const end = useCallback(
    (e: PointerEvent<HTMLElement>, cancelled: boolean) => {
      const d = drag.current;
      if (!d || d.id !== e.pointerId) return;
      drag.current = null;
      const track = trackRef.current;
      if (track) delete track.dataset.dragging;
      if (d.active) {
        suppressClick.current = true;
        setTimeout(() => {
          suppressClick.current = false;
        }, 0);
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {}
      }
      const dir = d.active && !cancelled ? resolveSwipe(d.dx, performance.now() - d.t, { threshold }) : 0;
      const before = indexRef.current;
      setIndex(before + dir);
      place(indexRef.current);
    },
    [place, setIndex, threshold],
  );

  const viewportProps: SwipeViewportProps = {
    onPointerDown: (e) => {
      if (countRef.current < 2 || (e.pointerType === "mouse" && e.button !== 0)) return;
      drag.current = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        t: performance.now(),
        width: e.currentTarget.getBoundingClientRect().width,
        dx: 0,
        active: false,
      };
    },
    onPointerMove: (e) => {
      const d = drag.current;
      if (!d || d.id !== e.pointerId) return;
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      if (!d.active) {
        if (Math.abs(dx) < SWIPE_INTENT || Math.abs(dx) <= Math.abs(dy)) return;
        d.active = true;
        d.t = performance.now();
        d.x = e.clientX;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {}
        if (trackRef.current) trackRef.current.dataset.dragging = "true";
        return;
      }
      d.dx = e.clientX - d.x;
      place(indexRef.current, dampEdge(d.dx, indexRef.current, countRef.current));
    },
    onPointerUp: (e) => end(e, false),
    onPointerCancel: (e) => end(e, true),
    onClickCapture: (e) => {
      if (suppressClick.current) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    onKeyDown: (e) => {
      if (!keyboard) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        next();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        prev();
      }
    },
    tabIndex: 0,
    "data-motion-gallery": "",
  };

  return { index, setIndex, next, prev, canPrev: index > 0, canNext: index < count - 1, trackRef, viewportProps };
}
