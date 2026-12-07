"use client";

import { useEffect, useState, type ComponentType } from "react";
import { browserStorage, shouldShowTour, tourKey } from "./tour-state";
import type { FirstRunTourProps, TourSite } from "./first-run-tour";

/**
 * ログイン後の一覧にだけ置く入口。はじめての人のときだけ、案内の本体を後から読み込みます
 * （dynamic import。トップの紹介ページやほかの画面には何も足しません）。
 */
export function FirstRunTourLauncher({ site }: { site: TourSite }) {
  const [Tour, setTour] = useState<ComponentType<FirstRunTourProps> | null>(null);

  useEffect(() => {
    if (!shouldShowTour(browserStorage(), tourKey(site))) return;
    let alive = true;
    // 一覧が描き終わってから読み込む（表示の速さに影響させない）
    const start = () =>
      import("./first-run-tour").then((m) => {
        if (alive) setTour(() => m.FirstRunTour);
      });
    const id = window.setTimeout(start, 600);
    return () => {
      alive = false;
      window.clearTimeout(id);
    };
  }, [site]);

  if (!Tour) return null;
  return <Tour site={site} onDone={() => setTour(null)} />;
}
