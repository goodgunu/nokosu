// 「保存データをすべて削除」の確認まわり（画面とAPIで共通）
export const DELETE_ALL_PHRASE = "すべて削除";

export function deleteAllReady(typed: string): boolean {
  return typed.trim() === DELETE_ALL_PHRASE;
}
