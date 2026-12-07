"use client";

import { useState } from "react";
import { diffLabel, estimateViews, manInputToYen, sanitizeEstimates, ESTIMATE_MAX, type EstimateEntry } from "@/lib/estimate-log";
import { formatManYen } from "@/lib/number-format";
import { totalYen } from "@/lib/library-sort";
import { patchListing } from "@/lib/remote";
import type { ArchiveRecord } from "@/lib/types";

/** 見積もりの記録。販売店でもらった見積もりを手で入れて、掲載の価格と並べる */
export function EstimateLogCard({ record, onChange }: { record: ArchiveRecord; onChange: (next: ArchiveRecord) => void }) {
  const entries = sanitizeEstimates(record.estimates);
  const listed = totalYen(record);
  const views = estimateViews(entries, listed);
  const [total, setTotal] = useState("");
  const [tradeIn, setTradeIn] = useState("");
  const [discount, setDiscount] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(next: EstimateEntry[]) {
    setBusy(true);
    setError("");
    onChange({ ...record, estimates: next.length ? next : undefined });
    try {
      const saved = await patchListing(record.id, { estimates: next });
      onChange(saved.record);
      return true;
    } catch {
      onChange(record);
      setError("見積もりを保存できませんでした。もう一度お試しください。");
      return false;
    } finally {
      setBusy(false);
    }
  }

  const totalYenInput = manInputToYen(total);
  const field = "border-border h-11 w-full rounded-lg border bg-background px-3 text-sm";

  return (
    <section className="mt-4 rounded-xl border bg-card p-4 shadow-sm" data-section="estimate-log">
      <h2 className="text-sm font-bold">見積もりの記録</h2>
      <p className="text-muted-foreground mt-1 text-xs leading-5">
        お店でもらった見積もりを手で残して、掲載の支払総額{listed != null ? `（${formatManYen(listed)}）` : ""}と比べます。
      </p>
      {views.length > 0 && (
        <ul className="mt-3 space-y-2">
          {views.map(({ entry, netYen, diffFromListedYen }) => (
            <li key={entry.id} className="rounded-lg border px-3 py-2 text-sm" data-estimate="row">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-bold tabular-nums">
                    見積もり {formatManYen(entry.totalYen)}
                    {diffFromListedYen != null && (
                      <span className={`ml-2 text-xs ${diffFromListedYen < 0 ? "text-live" : "text-muted-foreground"}`}>{diffLabel(diffFromListedYen)}</span>
                    )}
                  </p>
                  <p className="text-muted-foreground text-xs leading-5">
                    {new Date(entry.at).toLocaleDateString("ja-JP", { timeZone: "Asia/Tokyo" })}
                    {entry.discountYen ? ` ・ 値引き ${formatManYen(entry.discountYen)}` : ""}
                    {entry.tradeInYen ? ` ・ 下取り ${formatManYen(entry.tradeInYen)} → 実際に払う額 ${formatManYen(netYen)}` : ""}
                    {entry.note ? ` ・ ${entry.note}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  className="inline-flex h-11 min-w-11 shrink-0 items-center justify-center text-xs text-muted-foreground underline"
                  onClick={() => void save(entries.filter((e) => e.id !== entry.id))}
                  aria-label="この見積もりを消す"
                >
                  消す
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {entries.length < ESTIMATE_MAX && (
        <form
          className="mt-3 grid grid-cols-2 gap-2"
          onSubmit={async (event) => {
            event.preventDefault();
            if (!totalYenInput) return;
            const entry: EstimateEntry = {
              id: `e${Date.now().toString(36)}`,
              at: new Date().toISOString(),
              totalYen: totalYenInput,
              ...(manInputToYen(tradeIn) ? { tradeInYen: manInputToYen(tradeIn) } : {}),
              ...(manInputToYen(discount) ? { discountYen: manInputToYen(discount) } : {}),
              ...(note.trim() ? { note: note.trim().slice(0, 60) } : {}),
            };
            if (await save([...entries, entry])) {
              setTotal("");
              setTradeIn("");
              setDiscount("");
              setNote("");
            }
          }}
        >
          <label className="flex flex-col gap-1 text-xs font-bold">
            <span className="text-muted-foreground">支払総額（万円）</span>
            <input inputMode="decimal" value={total} onChange={(e) => setTotal(e.target.value)} placeholder="例：215" className={field} disabled={busy} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-bold">
            <span className="text-muted-foreground">値引き（万円・任意）</span>
            <input inputMode="decimal" value={discount} onChange={(e) => setDiscount(e.target.value)} placeholder="例：5" className={field} disabled={busy} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-bold">
            <span className="text-muted-foreground">下取り（万円・任意）</span>
            <input inputMode="decimal" value={tradeIn} onChange={(e) => setTradeIn(e.target.value)} placeholder="例：30" className={field} disabled={busy} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-bold">
            <span className="text-muted-foreground">メモ（任意）</span>
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={60} placeholder="例：〇〇店・コーティング込み" className={field} disabled={busy} />
          </label>
          <button
            type="submit"
            disabled={busy || !totalYenInput}
            className="col-span-2 h-11 rounded-full text-sm font-bold text-white disabled:opacity-50"
            style={{ background: "#E4682C" }}
          >
            見積もりを残す
          </button>
        </form>
      )}
      <p className="text-muted-foreground mt-2 text-xs leading-5">値引きは見積もりの支払総額に入っている前提です。下取りは支払総額から引いて「実際に払う額」を出します。</p>
      {error && <p className="text-destructive mt-2 text-xs">{error}</p>}
    </section>
  );
}
