"use client";

import { useEffect, useState } from "react";
import { BackToTop } from "@/lib/motion";
import {
  FOOTER_INVIEW_ATTR,
  mergeFooterVisibility,
  NK_TOTOP_CLASS,
  shouldHideTotopNearFooter,
} from "@/lib/bottom-chrome";

/**
 * 「トップへ戻る」。
 * - スクロール中は隠す（カードの操作を覆わない）
 * - 狭い画面では左下へ寄せる
 * - フッターが画面に入ったら隠す（プライバシーポリシー等に重ならない）
 * - 隠れている間は押せず、フォーカスも来ない（親に inert）
 */
export function NkBackToTop() {
  const [scrolling, setScrolling] = useState(false);
  const [footerInView, setFooterInView] = useState(false);
  const hideForFooter = shouldHideTotopNearFooter(footerInView);

  useEffect(() => {
    let timer = 0;
    const onScroll = () => {
      setScrolling(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setScrolling(false), 220);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const visibility = new Map<Element, boolean>();
    const io = new IntersectionObserver(
      (entries) => {
        setFooterInView(mergeFooterVisibility(visibility, entries));
      },
      { root: null, threshold: 0, rootMargin: "0px" },
    );

    const watch = () => {
      for (const el of document.querySelectorAll("footer")) {
        if (visibility.has(el)) continue;
        visibility.set(el, false);
        io.observe(el);
      }
    };
    watch();
    const mo = new MutationObserver(watch);
    mo.observe(document.body, { childList: true, subtree: true });

    return () => {
      io.disconnect();
      mo.disconnect();
      root.removeAttribute(FOOTER_INVIEW_ATTR);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (hideForFooter) root.setAttribute(FOOTER_INVIEW_ATTR, "");
    else root.removeAttribute(FOOTER_INVIEW_ATTR);
    return () => root.removeAttribute(FOOTER_INVIEW_ATTR);
  }, [hideForFooter]);

  return (
    <div {...(hideForFooter ? ({ inert: true } as { inert: boolean }) : {})}>
      <BackToTop
        threshold={900}
        className={NK_TOTOP_CLASS}
        data-nk-scrolling={scrolling ? "" : undefined}
        data-nk-footer={hideForFooter ? "" : undefined}
      />
    </div>
  );
}
