"use client";

import { useLayoutEffect, useRef, type RefObject } from "react";
import { prefersReducedMotion } from "./reduced-motion";
import { MOTION_DURATION, MOTION_EASING } from "./tokens";

const ATTR = "data-flip-id";
const EPS = 0.5;

function inViewport(r: DOMRect, vw: number, vh: number): boolean {
  return r.bottom > 0 && r.right > 0 && r.top < vh && r.left < vw;
}

function clearFlipStyle(el: HTMLElement) {
  el.style.transition = "";
  el.style.transform = "";
  el.style.willChange = "";
}

/**
 * 並べ替え・絞り込みでカードの位置が変わったとき、transform だけで滑らかに移動します（FLIP）。
 * 各子に `data-flip-id={item.id}` を付け、並び順のキー配列（またはそれを文字列化したもの）を渡してください。
 *
 * const ref = useRef<HTMLUListElement>(null);
 * useFlipList(ref, items.map((i) => i.id));
 * <ul ref={ref}>{items.map((item) => <li key={item.id} data-flip-id={item.id}>…</li>)}</ul>
 *
 * 差分が 0.5px 未満・画面外・新規の要素は飛ばしません。「視差効果を減らす」では何もしません。
 */
export function useFlipList(
  containerRef: RefObject<HTMLElement | null>,
  keys: readonly (string | number)[] | string,
): void {
  const prevRef = useRef<Map<string, DOMRect>>(new Map());
  const keySig = Array.isArray(keys) ? keys.map(String).join("\0") : String(keys);

  useLayoutEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    const nodes = [...root.querySelectorAll<HTMLElement>(`[${ATTR}]`)];
    // 前回の移動が残っていると getBoundingClientRect がずれるので、先に外す
    for (const el of nodes) clearFlipStyle(el);
    void root.offsetWidth;

    const next = new Map<string, DOMRect>();
    for (const el of nodes) {
      const id = el.getAttribute(ATTR);
      if (id) next.set(id, el.getBoundingClientRect());
    }

    const prev = prevRef.current;
    prevRef.current = next;
    if (prefersReducedMotion() || prev.size === 0) return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const duration = MOTION_DURATION.base;
    const easing = MOTION_EASING.out;
    const cleanups: Array<() => void> = [];

    for (const el of nodes) {
      const id = el.getAttribute(ATTR);
      if (!id) continue;
      const first = prev.get(id);
      const last = next.get(id);
      if (!first || !last) continue;
      const dx = first.left - last.left;
      const dy = first.top - last.top;
      if (Math.abs(dx) < EPS && Math.abs(dy) < EPS) continue;
      if (!inViewport(first, vw, vh) && !inViewport(last, vw, vh)) continue;

      el.style.transition = "none";
      el.style.willChange = "transform";
      el.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
      void el.offsetWidth;
      el.style.transition = `transform ${duration}ms ${easing}`;
      el.style.transform = "translate3d(0, 0, 0)";

      const done = () => {
        el.removeEventListener("transitionend", onEnd);
        window.clearTimeout(timer);
        clearFlipStyle(el);
      };
      const onEnd = (e: TransitionEvent) => {
        if (e.target !== el || e.propertyName !== "transform") return;
        done();
      };
      el.addEventListener("transitionend", onEnd);
      const timer = window.setTimeout(done, duration + 80);
      cleanups.push(done);
    }

    return () => {
      for (const c of cleanups) c();
    };
  }, [containerRef, keySig]);
}
