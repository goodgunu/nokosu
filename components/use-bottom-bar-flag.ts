"use client";

import { useEffect } from "react";
import { BOTTOM_BAR_ATTR } from "@/lib/bottom-chrome";

/** 画面下の固定バーが出ている間、html に印を付けて「トップへ戻る」をバーの上へ上げる */
export function useBottomBarFlag(active: boolean) {
  useEffect(() => {
    const root = document.documentElement;
    if (active) root.setAttribute(BOTTOM_BAR_ATTR, "");
    else root.removeAttribute(BOTTOM_BAR_ATTR);
    return () => root.removeAttribute(BOTTOM_BAR_ATTR);
  }, [active]);
}
