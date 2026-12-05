"use client";

import type { ElementType } from "react";
import { Stagger, type StaggerProps } from "./reveal";

/**
 * 第4弾：セクションの見出しと中身を、画面に入るたびに順番に出す入れ物。
 * 直接の子（見出し → 中身 → 中身…）が上から順に少しずつずれて現れます。
 * 既存の <Stagger> の「入るたびに出る」版です（once={false} と step={70} が標準）。
 *
 * <SectionReveal className="grid gap-4">
 *   <h2>最近の保存</h2>
 *   <p>説明</p>
 *   <ul>…</ul>
 * </SectionReveal>
 *
 * 一度だけでよいときは once を付けます。ずらすのは最初の 10 件まで、「視差効果を減らす」では最初から全部見えます。
 */
export function SectionReveal<E extends ElementType = "section">(props: StaggerProps<E>) {
  const { as, once = false, step = 70, variant = "fade-up", ...rest } = props as StaggerProps<"div"> & { as?: ElementType };
  return <Stagger {...(rest as StaggerProps<"div">)} as={(as ?? "section") as "div"} once={once} step={step} variant={variant} />;
}
