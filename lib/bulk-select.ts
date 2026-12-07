// 一覧の「まとめて選ぶ」：選んだ車をまとめて見送りにする／削除する。純粋な部分だけ。

export const BULK_LIMIT = 100;

export function toggleSelected(current: string[], id: string): string[] {
  if (current.includes(id)) return current.filter((item) => item !== id);
  if (current.length >= BULK_LIMIT) return current;
  return [...current, id];
}

/** 表示中の車だけを残す（絞り込みで見えなくなった車は選択から外す） */
export function keepVisible(selected: string[], visibleIds: string[]): string[] {
  const set = new Set(visibleIds);
  return selected.filter((id) => set.has(id));
}

/** すべて選ぶ／すべて外す。表示中のものがすべて選ばれていれば外す */
export function toggleAll(selected: string[], visibleIds: string[]): string[] {
  const all = visibleIds.length > 0 && visibleIds.every((id) => selected.includes(id));
  return all ? [] : visibleIds.slice(0, BULK_LIMIT);
}

export function bulkDeleteConfirmText(count: number): string {
  return `選んだ${count}台を削除しますか？\n写真とメモも消え、元に戻せません。`;
}

/** 1台ずつ順に実行し、成功した id と失敗した id を返す（途中で失敗しても残りは続ける） */
export async function runBulk(ids: string[], action: (id: string) => Promise<unknown>): Promise<{ done: string[]; failed: string[] }> {
  const done: string[] = [];
  const failed: string[] = [];
  for (const id of ids) {
    try {
      await action(id);
      done.push(id);
    } catch {
      failed.push(id);
    }
  }
  return { done, failed };
}

export function bulkResultNotice(kind: "pass" | "delete", done: number, failed: number): string {
  const verb = kind === "pass" ? "見送りにしました" : "削除しました";
  if (!failed) return `${done}台を${verb}。`;
  return `${done}台を${verb}。${failed}台はできなかったので、少し待ってからもう一度お試しください。`;
}
