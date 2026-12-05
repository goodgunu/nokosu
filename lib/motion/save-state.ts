// 保存ボタンの状態の流れ（純粋な関数。画面なしでテストできます）。
// idle（ふだん）→ saving（保存中）→ done（チェック）→ idle。失敗したら error → idle。

export type SaveState = "idle" | "saving" | "done" | "error";
export type SaveEvent = "press" | "resolve" | "reject" | "reset";

/** 状態の移り変わり。押せるのは idle の時だけ（保存中・チェック中の二重押しは無視） */
export function saveReducer(state: SaveState, event: SaveEvent): SaveState {
  switch (event) {
    case "press":
      return state === "idle" || state === "error" ? "saving" : state;
    case "resolve":
      return state === "saving" ? "done" : state;
    case "reject":
      return state === "saving" ? "error" : state;
    case "reset":
      return "idle";
  }
}

export type SaveTiming = {
  /** 保存中の表示を最低どれだけ見せるか（ミリ秒）。一瞬で終わっても点滅しないように */
  minSavingMs: number;
  /** チェックを見せてから idle に戻るまで（ミリ秒） */
  doneMs: number;
  /** エラー表示から idle に戻るまで（ミリ秒） */
  errorMs: number;
};

export const SAVE_TIMING: SaveTiming = { minSavingMs: 350, doneMs: 1400, errorMs: 1800 };

/**
 * 「視差効果を減らす」の人は、一瞬の点滅を作らないよう保存中の最低時間をなくします。
 * チェックや失敗の表示は、動きではなく「状態」なので同じ時間だけ残します。
 */
export function resolveSaveTiming(reduced: boolean, overrides: Partial<SaveTiming> = {}): SaveTiming {
  // undefined（指定なし）は標準の値のまま。{ doneMs: undefined } が標準を消さないようにする
  const base: SaveTiming = { ...SAVE_TIMING };
  for (const k of Object.keys(base) as Array<keyof SaveTiming>) {
    const v = overrides[k];
    if (typeof v === "number" && Number.isFinite(v) && v >= 0) base[k] = v;
  }
  return reduced ? { ...base, minSavingMs: 0 } : base;
}

/** 状態ごとの読み上げ文（aria-live 用） */
export function saveAnnouncement(state: SaveState, labels: { saving: string; done: string; error: string }): string {
  if (state === "saving") return labels.saving;
  if (state === "done") return labels.done;
  if (state === "error") return labels.error;
  return "";
}
