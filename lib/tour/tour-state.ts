// はじめての人向けの案内（ツアー）を「1回だけ」出すための小さな判定。
// 閉じた・最後まで見た時点で localStorage に印を付け、以後は出しません。
// localStorage が使えない環境（プライベートモードの一部など）では、毎回出てしまわないよう出しません。

export type TourStorage = Pick<Storage, "getItem" | "setItem">;

export const TOUR_DONE_VALUE = "1";

export function tourKey(site: string): string {
  return `${site}-tour-done`;
}

/** まだ一度も閉じていない・見終わっていないなら true */
export function shouldShowTour(storage: TourStorage | null | undefined, key: string): boolean {
  if (!storage) return false;
  try {
    if (storage.getItem(key) !== null) return false;
    // 書けるかを先に確かめる（書けないと閉じても次また出てしまう）
    storage.setItem(`${key}-probe`, "1");
    return true;
  } catch {
    return false;
  }
}

/** 閉じた・最後まで見た。二度と出さない */
export function markTourDone(storage: TourStorage | null | undefined, key: string): void {
  try {
    storage?.setItem(key, TOUR_DONE_VALUE);
  } catch {
    /* 保存できなくても、この画面では閉じる */
  }
}

/** ブラウザの localStorage（使えなければ null） */
export function browserStorage(): TourStorage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}
