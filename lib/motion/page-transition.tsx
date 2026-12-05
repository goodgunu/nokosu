"use client";

import { ViewTransition, type ReactNode } from "react";
import { NAV_BACK, NAV_FORWARD } from "./shared";

/**
 * ページの中身を包む箱。<Link transitionTypes={[NAV_FORWARD]}> で進むと右から、NAV_BACK で戻ると左から入れ替わります。
 * 種類が付いていない移動は何もしない（今まで通りの切り替え）。ヘッダーは包まないので動きません。
 */
export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition
      name="motion-page"
      default="none"
      update={{ [NAV_FORWARD]: "motion-nav-forward", [NAV_BACK]: "motion-nav-back", default: "none" }}
    >
      {children}
    </ViewTransition>
  );
}
