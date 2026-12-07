"use client";

import { useEffect, useState } from "react";
import { Collapse } from "@/lib/motion";

type State = { available: boolean; enabled: boolean };

// 一覧の下に出す「LINE通知」の切り替え
export function NotifySettingCard() {
  const [state, setState] = useState<State | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/notify", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<State>) : null))
      .then((data) => {
        if (!cancelled && data) setState(data);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  async function toggle() {
    if (!state || busy) return;
    const enabled = !state.enabled;
    setBusy(true);
    setError("");
    setState({ ...state, enabled });
    try {
      const response = await fetch("/api/notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled }),
      });
      if (!response.ok) throw new Error();
      setState((await response.json()) as State);
    } catch {
      setState({ ...state });
      setError("切り替えられませんでした。もう一度お試しください。");
    } finally {
      setBusy(false);
    }
  }

  if (!state) return null;
  return (
    <section id="notify-setting" className="scroll-mt-4 rounded-2xl border bg-card p-4 shadow-sm" style={{ borderColor: "#F0C8AE" }} data-section="notify">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-bold">LINE通知</h2>
          <p className="text-muted-foreground mt-1 text-xs leading-5">
            {state.available
              ? "毎朝の確認で、お気に入り（ハート）に入れた車の値下げや掲載終了が見つかったら、LINEでお知らせします。1日1通にまとめます。"
              : "LINEとつなぐと、お気に入り（ハート）に入れた車の値下げや掲載終了をLINEでお知らせできます。上の「LINE連携」からつないでください。"}
          </p>
        </div>
        {state.available && (
          <button
            type="button"
            role="switch"
            aria-checked={state.enabled}
            aria-label="LINE通知"
            disabled={busy}
            onClick={() => void toggle()}
            className="relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-60"
            style={{ background: state.enabled ? "#E7692F" : "#D6D3D1" }}
          >
            <span
              className="absolute top-0.5 left-0.5 size-6 rounded-full bg-white shadow transition-transform duration-[var(--motion-dur-base)] ease-[var(--motion-ease-out)]"
              style={{ transform: state.enabled ? "translate3d(1.25rem, 0, 0)" : "none" }}
            />
          </button>
        )}
      </div>
      <p className="mt-2 rounded-lg px-2.5 py-1.5 text-xs font-bold" style={{ background: "#FFF1E6", color: "#9C3D12" }} data-notify="favorites-only">
        LINE通知はお気に入りの車だけに届きます。車のカードの♡を押すと、お気に入りに入ります。
      </p>
      {state.available && (
        <>
          <Collapse open={state.enabled}>
            <p className="mt-2 text-xs leading-5" data-notify="on-detail">
              <span className="font-bold" style={{ color: "#9C3D12" }}>オン</span>
              <span className="text-muted-foreground"> ・ 毎朝の確認のあと、お気に入りの車に変化があればLINEに届きます。</span>
            </p>
          </Collapse>
          <Collapse open={!state.enabled}>
            <p className="mt-2 text-xs leading-5" data-notify="off-detail">
              <span className="font-bold" style={{ color: "#6B6560" }}>オフ</span>
              <span className="text-muted-foreground"> ・ LINEには送りません。値下げや掲載終了は一覧で確認できます。</span>
            </p>
          </Collapse>
        </>
      )}
      {error && <p className="mt-2 text-xs font-bold text-red-600">{error}</p>}
    </section>
  );
}
