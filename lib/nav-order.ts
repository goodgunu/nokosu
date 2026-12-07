// 一覧で見ていた並び（絞り込み・並べ替えのあと）をこのタブに覚えて、詳細で「前の車／次の車」に使う
export const NAV_ORDER_KEY = "nokosu-nav-order";
const MAX = 500;

export function encodeNavOrder(ids: string[]): string {
  return JSON.stringify(ids.slice(0, MAX));
}

export function decodeNavOrder(raw: string | null | undefined): string[] {
  try {
    const data = JSON.parse(raw || "[]");
    return Array.isArray(data) ? data.filter((v): v is string => typeof v === "string").slice(0, MAX) : [];
  } catch {
    return [];
  }
}

export function neighbors(order: string[], id: string): { prev: string | null; next: string | null; index: number; total: number } {
  const index = order.indexOf(id);
  if (index === -1) return { prev: null, next: null, index: -1, total: order.length };
  return { prev: order[index - 1] ?? null, next: order[index + 1] ?? null, index, total: order.length };
}

/** 入力中（テキスト欄・選択・編集可能な要素）はキー操作を横取りしない */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== "object") return false;
  const el = target as { tagName?: string; isContentEditable?: boolean };
  const tag = (el.tagName || "").toUpperCase();
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || Boolean(el.isContentEditable);
}
