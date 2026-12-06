"use client";

import { useEffect, useState } from "react";
import { BackToTop } from "@/lib/motion";
import { NK_TOTOP_CLASS } from "@/lib/bottom-chrome";

/**
 * 「トップへ戻る」。スクロール中は隠して、カードの「比べる」や相場の数字を覆わないようにする。
 * 狭い画面では左下へ寄せる（右端の操作と重なりにくい）。位置の上げ下げは globals.css の --motion-totop-bottom。
 */
export function NkBackToTop() {
  const [scrolling, setScrolling] = useState(false);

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

  return (
    <BackToTop
      threshold={900}
      className={NK_TOTOP_CLASS}
      data-nk-scrolling={scrolling ? "" : undefined}
    />
  );
}
