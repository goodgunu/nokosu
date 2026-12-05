"use client";

import { useCallback, useEffect, useReducer, useRef, type ComponentPropsWithoutRef, type MouseEvent, type ReactNode } from "react";
import { CheckMark } from "./feedback";
import { prefersReducedMotion } from "./reduced-motion";
import { resolveSaveTiming, saveAnnouncement, saveReducer, type SaveState, type SaveTiming } from "./save-state";
import { Spinner } from "./spinner";

export type UseSaveButtonOptions = Partial<SaveTiming> & {
  /** 成功した時（チェックが出る前）に呼ばれます */
  onSuccess?: () => void;
  /** 失敗した時に呼ばれます（例外はここに渡り、再スローはしません） */
  onError?: (error: unknown) => void;
};

/**
 * 保存ボタンの状態（idle → saving → done → idle）を動かすフック。
 * run(asyncFn) を呼ぶと保存中になり、終わるとチェック、少しして元に戻ります。
 * 保存中・チェック中の二重押しは無視します。画面を離れたら、タイマーは自動で止まります。
 *
 * const s = useSaveButton();
 * <button onClick={() => s.run(() => save())} aria-busy={s.state === "saving"}>…</button>
 */
export function useSaveButton(options: UseSaveButtonOptions = {}) {
  const [state, dispatch] = useReducer(saveReducer, "idle" as SaveState);
  const stateRef = useRef<SaveState>("idle");
  const timers = useRef<number[]>([]);
  const alive = useRef(true);
  const opts = useRef(options);
  useEffect(() => {
    opts.current = options;
  });

  const send = useCallback((event: Parameters<typeof saveReducer>[1]) => {
    stateRef.current = saveReducer(stateRef.current, event);
    dispatch(event);
  }, []);

  useEffect(() => {
    alive.current = true;
    const list = timers.current;
    return () => {
      alive.current = false;
      for (const t of list) window.clearTimeout(t);
      list.length = 0;
    };
  }, []);

  const later = useCallback((fn: () => void, ms: number) => {
    if (ms <= 0) {
      fn();
      return;
    }
    timers.current.push(window.setTimeout(fn, ms));
  }, []);

  const run = useCallback(
    async (task: () => Promise<unknown> | unknown): Promise<boolean> => {
      if (stateRef.current === "saving" || stateRef.current === "done") return false;
      const timing = resolveSaveTiming(prefersReducedMotion(), opts.current);
      const startedAt = Date.now();
      send("press");
      let ok = true;
      let failure: unknown;
      try {
        await task();
      } catch (e) {
        ok = false;
        failure = e;
      }
      const wait = Math.max(0, timing.minSavingMs - (Date.now() - startedAt));
      await new Promise<void>((resolve) => later(resolve, wait));
      if (!alive.current) return ok;
      if (ok) {
        send("resolve");
        opts.current.onSuccess?.();
        later(() => alive.current && send("reset"), timing.doneMs);
      } else {
        send("reject");
        opts.current.onError?.(failure);
        later(() => alive.current && send("reset"), timing.errorMs);
      }
      return ok;
    },
    [later, send],
  );

  return { state, run, busy: state === "saving", reset: () => send("reset") };
}

export type SaveButtonProps = Omit<ComponentPropsWithoutRef<"button">, "onClick" | "children"> & {
  /** 押された時の保存処理（async OK）。失敗は throw / reject します */
  onClick: (event: MouseEvent<HTMLButtonElement>) => Promise<unknown> | unknown;
  /** ふだんの中身（例："のこす"） */
  children: ReactNode;
  /** 保存中・完了・失敗の文言（標準 "保存中" "保存しました" "保存できませんでした"） */
  labels?: { saving?: ReactNode; done?: ReactNode; error?: ReactNode };
  /** 読み上げ用の文字（labels が JSX の時などに） */
  announce?: { saving?: string; done?: string; error?: string };
  onSuccess?: () => void;
  onError?: (error: unknown) => void;
} & Partial<SaveTiming>;

/**
 * 押すと「保存中」（くるくる）→ 終わるとチェック → 元に戻る、保存ボタン。
 * 4 つの文言を同じ場所に重ねるので、状態が変わってもボタンの大きさは変わりません（CLS なし）。
 * aria-busy / aria-live で状態を読み上げます。保存中は押しても反応しません（disabled にはせず、フォーカスは残ります）。
 *
 * <SaveButton onClick={() => saveListing(id)} className="rounded-xl bg-orange px-5 py-3 text-white">のこす</SaveButton>
 */
export function SaveButton(props: SaveButtonProps) {
  const { onClick, children, labels, announce, onSuccess, onError, minSavingMs, doneMs, errorMs, className, type = "button", ...rest } = props;
  const s = useSaveButton({ minSavingMs, doneMs, errorMs, onSuccess, onError });
  const text = {
    saving: labels?.saving ?? "保存中",
    done: labels?.done ?? "保存しました",
    error: labels?.error ?? "保存できませんでした",
  };
  const say = {
    saving: announce?.saving ?? (typeof text.saving === "string" ? text.saving : "保存しています"),
    done: announce?.done ?? (typeof text.done === "string" ? text.done : "保存しました"),
    error: announce?.error ?? (typeof text.error === "string" ? text.error : "保存できませんでした"),
  };
  return (
    <button
      {...rest}
      type={type}
      className={className ? `motion-save-btn ${className}` : "motion-save-btn"}
      data-state={s.state}
      aria-busy={s.state === "saving"}
      onClick={(e) => {
        if (s.state === "saving" || s.state === "done") return;
        void s.run(() => onClick(e));
      }}
    >
      <span className="motion-save-layer" data-layer="idle" aria-hidden={s.state !== "idle"}>{children}</span>
      <span className="motion-save-layer" data-layer="saving" aria-hidden="true">
        <Spinner size={14} />
        {text.saving}
      </span>
      <span className="motion-save-layer" data-layer="done" aria-hidden="true">
        <span className="motion-save-check">{s.state === "done" ? <CheckMark size={16} /> : null}</span>
        {text.done}
      </span>
      <span className="motion-save-layer" data-layer="error" aria-hidden="true">{text.error}</span>
      <span className="motion-visually-hidden" role="status" aria-live="polite">
        {saveAnnouncement(s.state, say)}
      </span>
    </button>
  );
}
