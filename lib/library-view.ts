// 一覧の見た目：カード（写真大きめ）か、コンパクト（1行ずつ）か。このブラウザに覚える
export type LibraryView = "card" | "compact";
export const LIBRARY_VIEW_KEY = "nokosu-library-view";

export function parseLibraryView(value: unknown): LibraryView {
  return value === "compact" ? "compact" : "card";
}

export function readLibraryView(storage: Pick<Storage, "getItem"> | undefined | null): LibraryView {
  try {
    return parseLibraryView(storage?.getItem(LIBRARY_VIEW_KEY));
  } catch {
    return "card";
  }
}

export function writeLibraryView(storage: Pick<Storage, "setItem"> | undefined | null, view: LibraryView): void {
  try {
    storage?.setItem(LIBRARY_VIEW_KEY, view);
  } catch {
    // 保存できないブラウザでは、その場だけ切り替える
  }
}
