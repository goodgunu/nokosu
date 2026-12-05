"use client";

import { useSyncExternalStore, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { prefersReducedMotion } from "./reduced-motion";

export const BACK_TO_TOP_THRESHOLD = 480;

/** どれだけスクロールしたら出すか */
export function shouldShowTop(scrollY: number, threshold: number = BACK_TO_TOP_THRESHOLD): boolean {
  return Number.isFinite(scrollY) && scrollY > threshold;
}

/** 「視差効果を減らす」では、なめらかに戻らず一瞬で戻る */
export function topScrollBehavior(reduced: boolean): ScrollBehavior {
  return reduced ? "auto" : "smooth";
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener("scroll", onChange, { passive: true });
  return () => window.removeEventListener("scroll", onChange);
}

export type BackToTopProps = Omit<ComponentPropsWithoutRef<"button">, "onClick" | "children"> & {
  /** 何 px スクロールしたら出すか（標準 480） */
  threshold?: number;
  /** ボタンの名前（読み上げ用。標準 "ページの一番上へ戻る"） */
  label?: string;
  /** 中身（標準は上向きの矢印） */
  children?: ReactNode;
};

/**
 * スクロールすると下からふわっと現れる「トップへ戻る」ボタン（opacity + transform）。押すとなめらかに一番上へ。
 * スクロールの値を読むだけで、レイアウトは測りません。出る・消えるの切り替わる時だけ描き直します。
 * 隠れている間は押せず、フォーカスも来ません（inert）。画面右下に固定です（位置は --motion-totop-right / --motion-totop-bottom）。
 *
 * <BackToTop />          ← app/layout.tsx の <body> の中に 1 つ
 */
export function BackToTop({ threshold = BACK_TO_TOP_THRESHOLD, label = "ページの一番上へ戻る", className, children, ...rest }: BackToTopProps) {
  const visible = useSyncExternalStore(
    subscribe,
    () => shouldShowTop(window.scrollY, threshold),
    () => false,
  );
  return (
    <button
      type="button"
      {...rest}
      className={className ? `motion-totop ${className}` : "motion-totop"}
      data-visible={visible ? "" : undefined}
      aria-label={label}
      aria-hidden={visible ? undefined : true}
      tabIndex={visible ? undefined : -1}
      inert={!visible}
      onClick={() => window.scrollTo({ top: 0, behavior: topScrollBehavior(prefersReducedMotion()) })}
    >
      {children ?? (
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path d="M10 16V4M4.5 9.5 10 4l5.5 5.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </button>
  );
}
