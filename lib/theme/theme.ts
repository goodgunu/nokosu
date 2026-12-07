// 表示テーマ（ライト・ダーク・端末に合わせる）の小さなロジック。DOM に触らないのでテストできます。
// 実際の切り替えは theme-script.ts（描画前に走る小さなスクリプト）と theme-toggle.tsx が行います。

export type ThemePref = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

/** localStorage に入っている値を、使える設定に直す（よく分からない値は "system"） */
export function parseThemePref(value: unknown): ThemePref {
  return value === "light" || value === "dark" ? value : "system";
}

/** 設定と端末の設定から、実際に使うテーマを決める */
export function resolveTheme(pref: ThemePref, systemDark: boolean): ResolvedTheme {
  if (pref === "light" || pref === "dark") return pref;
  return systemDark ? "dark" : "light";
}

/**
 * ボタンを押した時の次の設定。
 * 最初の1回で必ず見た目が変わるように、端末と反対の色 → 端末と同じ色 → 自動、の順に回ります。
 */
export function nextThemePref(pref: ThemePref, systemDark: boolean): ThemePref {
  const opposite: ResolvedTheme = systemDark ? "light" : "dark";
  const same: ResolvedTheme = systemDark ? "dark" : "light";
  if (pref === "system") return opposite;
  if (pref === opposite) return same;
  return "system";
}

/** ボタンの読み上げ用のことば */
export function themeLabel(pref: ThemePref): string {
  if (pref === "light") return "表示：ライト（押すと切り替え）";
  if (pref === "dark") return "表示：ダーク（押すと切り替え）";
  return "表示：端末に合わせる（押すと切り替え）";
}

// ---------- 文字の大きさ（標準・大きめ・特大） ----------
export type TextSize = "m" | "l" | "xl";
export const TEXT_SIZES: readonly TextSize[] = ["m", "l", "xl"];

/** localStorage の値を、使える文字の大きさに直す（よく分からない値は標準） */
export function parseTextSize(value: unknown): TextSize {
  return value === "l" || value === "xl" ? value : "m";
}

/** 画面全体の文字の倍率（html の font-size に使う） */
export function textScale(size: TextSize): number {
  return size === "xl" ? 1.25 : size === "l" ? 1.125 : 1;
}

export function textSizeLabel(size: TextSize): string {
  return size === "xl" ? "特大" : size === "l" ? "大きめ" : "標準";
}
