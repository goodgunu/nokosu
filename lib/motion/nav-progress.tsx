"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/**
 * 画面の一番上に出る細い読み込みバー。ページ移動している間だけ出ます。
 * 同じサイト内のリンクを押した時に始まり、URL が変わったら終わります（transform と opacity だけ）。
 * 「視差効果を減らす」の人には CSS 側で動きを止めます。layout に 1 回だけ置いてください（Suspense の中）。
 */
export function NavProgress() {
  const pathname = usePathname();
  const search = useSearchParams();
  const [state, setState] = useState<"idle" | "loading" | "done">("idle");
  const timer = useRef<number | undefined>(undefined);
  const startTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const href = a.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("javascript:")) return;
      let url: URL;
      try {
        url = new URL(a.href, location.href);
      } catch {
        return;
      }
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return;
      window.clearTimeout(timer.current);
      window.clearTimeout(startTimer.current);
      // すぐ終わる移動ではバーを出さない（チラつき防止）
      startTimer.current = window.setTimeout(() => setState("loading"), 120);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  useEffect(() => {
    window.clearTimeout(startTimer.current);
    setState((s) => (s === "loading" ? "done" : "idle"));
    timer.current = window.setTimeout(() => setState("idle"), 400);
    return () => window.clearTimeout(timer.current);
  }, [pathname, search]);

  return <div aria-hidden="true" className="motion-nav-progress" data-state={state} />;
}
