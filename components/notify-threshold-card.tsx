"use client";

import { useState } from "react";
import { CAR_MIN_DROP_OPTIONS, sanitizeCarMinDropYen } from "@/lib/notify-prefs";
import { patchListing } from "@/lib/remote";
import type { ArchiveRecord } from "@/lib/types";

const label = (yen: number) => (yen === 0 ? "すべて" : `${yen / 10000}万円以上`);

// 車の詳細：この車だけの「○万円以上下がったときだけLINEでお知らせ」。未設定=一覧の「LINE通知の条件」に従う（これまでと同じ）
export function NotifyThresholdCard({ record, onChange }: { record: ArchiveRecord; onChange: (next: ArchiveRecord) => void }) {
  const current = sanitizeCarMinDropYen(record.notifyMinDropYen);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function choose(next: number | null) {
    if (busy || (next ?? undefined) === current) return;
    setBusy(true);
    setError("");
    const optimistic = { ...record };
    if (next == null) delete optimistic.notifyMinDropYen;
    else optimistic.notifyMinDropYen = next;
    onChange(optimistic);
    try {
      const saved = await patchListing(record.id, { notifyMinDropYen: next });
      onChange(saved.record);
    } catch {
      onChange(record);
      setError("保存できませんでした。少し待って、もう一度試してね。");
    } finally {
      setBusy(false);
    }
  }

  const options: { value: number | null; text: string }[] = [
    { value: null, text: "共通の設定" },
    ...CAR_MIN_DROP_OPTIONS.map((yen) => ({ value: yen as number, text: label(yen) })),
  ];

  return (
    <section className="mt-4 rounded-xl border bg-card p-4 shadow-sm" data-section="notify-threshold">
      <h2 className="text-sm font-bold">値下げ通知</h2>
      <p className="text-muted-foreground mt-1 text-xs leading-5">
        {current == null
          ? "この車の値下げは、一覧の「LINE通知の条件」に合わせてお知らせします。"
          : current === 0
            ? "この車は、値下げがあるたびにLINEでお知らせします。"
            : `この車は、${label(current)}下がったときだけLINEでお知らせします。`}
        {record.favorite !== true && "LINEに届くのは、お気に入り（♡）の車だけです。"}
      </p>
      <div role="radiogroup" aria-label="この車の値下げ通知の金額" className="mt-2 flex flex-wrap gap-2">
        {options.map((option) => {
          const selected = (option.value ?? undefined) === current;
          return (
            <button
              key={option.text}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={busy}
              onClick={() => void choose(option.value)}
              className={`inline-flex min-h-11 items-center rounded-full border px-3 text-xs ${selected ? "font-bold text-white" : "font-medium"}`}
              style={selected ? { background: "var(--orange, #E4682C)", borderColor: "var(--orange, #E4682C)" } : { borderColor: "var(--border, #F0C8AE)", color: "var(--orange-ink, #7A2E0B)" }}
              data-threshold={option.value ?? "default"}
            >
              {option.text}
            </button>
          );
        })}
      </div>
      {error && <p className="text-destructive mt-2 text-xs">{error}</p>}
    </section>
  );
}
