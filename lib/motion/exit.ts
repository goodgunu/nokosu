"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "./reduced-motion";

/** 消える動きの長さ（ミリ秒）。motion.css の --motion-dur-exit と同じ値 */
export const EXIT_DURATION = 220;

/** 動きが終わるまで待つ時間。「視差効果を減らす」では 0（すぐ消す） */
export function exitDelay(reduced: boolean, duration: number = EXIT_DURATION): number {
  return reduced ? 0 : Math.max(0, duration);
}

export type UseExitOptions<K extends string | number = string> = {
  /** 消える動きが終わった時に呼ばれます。ここで本当にリストから外してください（外すと残りのカードが useFlipList で寄ります） */
  onDone: (key: K) => void;
  /** 動きの長さ（標準 220） */
  duration?: number;
};

/**
 * 「消す」動きの補助。消すカードを透明に・少し小さくして（opacity + transform）、終わったら onDone で本当に外します。
 * 高さは動かしません。外れたあとの「詰める」動きは、既存の useFlipList が transform で行います。
 *
 * const ref = useRef<HTMLUListElement>(null);
 * useFlipList(ref, items.map((i) => i.id));
 * const exit = useExit<string>({ onDone: (id) => setItems((xs) => xs.filter((x) => x.id !== id)) });
 * <ul ref={ref}>
 *   {items.map((item) => (
 *     <li key={item.id} data-flip-id={item.id} {...exit.itemProps(item.id)}>
 *       <button onClick={() => exit.remove(item.id)}>削除</button>
 *     </li>
 *   ))}
 * </ul>
 *
 * 「視差効果を減らす」では、その場で onDone を呼びます。同じカードを 2 回押しても 1 回しか呼ばれません。
 */
export function useExit<K extends string | number = string>(options: UseExitOptions<K>) {
  const [exiting, setExiting] = useState<ReadonlySet<K>>(() => new Set());
  const pending = useRef(new Map<K, number>());
  const opts = useRef(options);
  useEffect(() => {
    opts.current = options;
  });

  useEffect(() => {
    const map = pending.current;
    return () => {
      for (const t of map.values()) window.clearTimeout(t);
      map.clear();
    };
  }, []);

  const remove = useCallback((key: K) => {
    if (pending.current.has(key)) return;
    const finish = () => {
      pending.current.delete(key);
      setExiting((prev) => {
        if (!prev.has(key)) return prev;
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
      opts.current.onDone(key);
    };
    const wait = exitDelay(prefersReducedMotion(), opts.current.duration);
    if (wait === 0) {
      pending.current.set(key, 0);
      finish();
      return;
    }
    setExiting((prev) => new Set(prev).add(key));
    pending.current.set(key, window.setTimeout(finish, wait + 30));
  }, []);

  const itemProps = useCallback(
    (key: K) => (exiting.has(key) ? ({ "data-exit": "", "aria-hidden": true } as const) : ({} as { "data-exit"?: ""; "aria-hidden"?: true })),
    [exiting],
  );

  return { remove, itemProps, isExiting: (key: K) => exiting.has(key), exitingCount: exiting.size };
}
