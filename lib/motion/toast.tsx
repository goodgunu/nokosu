"use client";

import { useEffect, useRef, useState } from "react";

const EVENT = "motion:toast";

/**
 * 画面の下からスッと出る小さなお知らせ（コピー完了・保存完了など）。
 * どこからでも showToast("コピーしました") で出せます。<ToastHost /> は layout に 1 回だけ。
 */
export function showToast(message: string): void {
  if (typeof window === "undefined" || !message) return;
  window.dispatchEvent(new CustomEvent(EVENT, { detail: message }));
}

export function ToastHost() {
  const [toast, setToast] = useState<{ id: number; text: string; leaving: boolean } | null>(null);
  const hide = useRef<number | undefined>(undefined);
  const remove = useRef<number | undefined>(undefined);

  useEffect(() => {
    const onToast = (e: Event) => {
      const text = String((e as CustomEvent).detail || "");
      window.clearTimeout(hide.current);
      window.clearTimeout(remove.current);
      setToast({ id: Date.now(), text, leaving: false });
      hide.current = window.setTimeout(() => {
        setToast((t) => (t ? { ...t, leaving: true } : t));
        remove.current = window.setTimeout(() => setToast(null), 250);
      }, 2200);
    };
    window.addEventListener(EVENT, onToast);
    return () => {
      window.removeEventListener(EVENT, onToast);
      window.clearTimeout(hide.current);
      window.clearTimeout(remove.current);
    };
  }, []);

  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex justify-center px-4">
      {toast && (
        <p
          key={toast.id}
          className="motion-toast rounded-full bg-[#0f1419] px-4 py-2.5 text-sm font-bold text-white shadow-lg"
          data-leaving={toast.leaving ? "true" : undefined}
        >
          {toast.text}
        </p>
      )}
    </div>
  );
}
