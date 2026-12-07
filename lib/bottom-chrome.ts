// 画面下の固定バー（比較バー・詳細の操作バー）と「トップへ戻る」の重なりを避けるための定数とヘルパー。

/** html に付ける印。バーが出ている間、トップへ戻るボタンをバーの上へ上げる */
export const BOTTOM_BAR_ATTR = "data-nk-bottom-bar";

/** html に付ける印。フッターが画面に入っている間、トップへ戻るを隠す */
export const FOOTER_INVIEW_ATTR = "data-nk-footer-inview";

/** 一覧の比較バー・詳細の操作バーの共通クラス（透けないベージュ、下余白に safe-area） */
export const BOTTOM_BAR_CLASS =
  "fixed inset-x-0 bottom-0 z-40 border-t p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]";

/** ブランドに合わせた不透明なベージュ（半透明だと後ろの文字が透ける） */
export const BOTTOM_BAR_BG = "#FFF7F0";

/** 一覧の main に、比較バーが出ている間だけ付ける下余白（詳細画面の pb-28 に合わせる） */
export function libraryMainPadClass(compareCount: number): string {
  return compareCount > 0 ? "pb-28" : "";
}

/** トップへ戻るを、スクロール中は隠す・狭い画面では左下へ寄せる、ためのクラス */
export const NK_TOTOP_CLASS = "nk-totop";

/** フッターが画面に入っているとき、トップへ戻るを隠す */
export function shouldHideTotopNearFooter(footerInView: boolean): boolean {
  return Boolean(footerInView);
}

/**
 * IntersectionObserver の通知を受けて、どれか1つの footer でも見えていれば true。
 * Map は呼び出し側が持ち、ページ遷移で増えた footer も同じ Map に足せます。
 */
export function mergeFooterVisibility(
  map: Map<Element, boolean>,
  entries: ReadonlyArray<{ target: Element; isIntersecting: boolean }>,
): boolean {
  for (const entry of entries) map.set(entry.target, entry.isIntersecting);
  for (const visible of map.values()) {
    if (visible) return true;
  }
  return false;
}
