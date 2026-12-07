"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, Plus, Trash2 } from "lucide-react";
import {
  checklistProgress,
  DEALER_CHANNELS,
  dealerChannelLabel,
  initialChecklist,
  newChecklistItem,
  newDealerLog,
  presetChecklist,
  sanitizeChecklist,
  sanitizeDealerLogs,
  type ChecklistItem,
  type DealerChannel,
  type DealerLogItem,
} from "@/lib/negotiation-memo";
import { formatMonthDay } from "@/lib/format";
import { useExit, useFlipList } from "@/lib/motion";
import { patchListing } from "@/lib/remote";
import type { ArchiveRecord } from "@/lib/types";

type Props = {
  record: ArchiveRecord;
  onChange: (next: ArchiveRecord) => void;
};

export function NegotiationMemoCard({ record, onChange }: Props) {
  const [openCheck, setOpenCheck] = useState(false);
  const [openLogs, setOpenLogs] = useState(false);
  const [checklist, setChecklist] = useState<ChecklistItem[]>(() => initialChecklist(record.inspectionChecklist));
  const [logs, setLogs] = useState<DealerLogItem[]>(() => sanitizeDealerLogs(record.dealerLogs) ?? []);
  const [customLabel, setCustomLabel] = useState("");
  const [channel, setChannel] = useState<DealerChannel>("phone");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setChecklist(initialChecklist(record.inspectionChecklist));
    setLogs(sanitizeDealerLogs(record.dealerLogs) ?? []);
  }, [record.id, record.inspectionChecklist, record.dealerLogs]);

  const progress = checklistProgress(checklist);

  // 消す時は、まず小さく透明になってから外す。残りの項目は useFlipList でそっと詰まる
  const checkRef = useRef<HTMLUListElement>(null);
  const logRef = useRef<HTMLUListElement>(null);
  useFlipList(checkRef, checklist.map((item) => item.id));
  useFlipList(logRef, logs.map((item) => item.id));
  const exitItem = useExit<string>({ onDone: (id) => removeItem(id) });
  const exitLog = useExit<string>({ onDone: (id) => removeLog(id) });

  async function persist(nextChecklist: ChecklistItem[], nextLogs: DealerLogItem[]) {
    setBusy(true);
    setMessage("");
    setError("");
    const optimistic = { ...record, inspectionChecklist: nextChecklist, dealerLogs: nextLogs };
    onChange(optimistic);
    try {
      const saved = await patchListing(record.id, { inspectionChecklist: nextChecklist, dealerLogs: nextLogs });
      onChange(saved.record);
      setChecklist(initialChecklist(saved.record.inspectionChecklist));
      setLogs(sanitizeDealerLogs(saved.record.dealerLogs) ?? []);
      setMessage("保存しました");
    } catch {
      onChange(record);
      setChecklist(initialChecklist(record.inspectionChecklist));
      setLogs(sanitizeDealerLogs(record.dealerLogs) ?? []);
      setError("保存できませんでした。もう一度お試しください。");
    } finally {
      setBusy(false);
    }
  }

  function toggleItem(id: string) {
    const next = checklist.map((item) => (item.id === id ? { ...item, checked: !item.checked } : item));
    setChecklist(next);
    void persist(next, logs);
  }

  function loadPresets() {
    const next = presetChecklist(checklist);
    setChecklist(next);
    void persist(next, logs);
  }

  function addCustom() {
    const item = newChecklistItem(customLabel);
    if (!item || checklist.length >= 20) return;
    const next = [...checklist, item];
    setChecklist(next);
    setCustomLabel("");
    void persist(next, logs);
  }

  function removeItem(id: string) {
    const next = checklist.filter((item) => item.id !== id);
    setChecklist(next);
    void persist(next, logs);
  }

  function addLog() {
    const entry = newDealerLog({ channel, note });
    if (!entry) return;
    const next = [entry, ...logs].slice(0, 40);
    setLogs(next);
    setNote("");
    void persist(checklist, next);
  }

  function removeLog(id: string) {
    const next = logs.filter((item) => item.id !== id);
    setLogs(next);
    void persist(checklist, next);
  }

  return (
    <section className="mt-8 space-y-3" data-section="negotiation-memo">
      <div className="rounded-xl border bg-card px-4 py-3 shadow-sm" style={{ borderColor: "#F0C8AE" }}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-bold">見に行く前・現車確認チェック（{progress.checked}/{progress.total || "−"}）</h2>
            <p className="text-muted-foreground text-xs leading-5">修復歴・記録簿・車検の残り・タイヤの溝・下回りのサビなどを、1台ごとにチェックできます。</p>
          </div>
          <button
            type="button"
            className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full px-2 text-xs font-bold"
            style={{ color: "#7A2E0B" }}
            aria-expanded={openCheck}
            onClick={() => setOpenCheck((v) => !v)}
            data-control="toggle-checklist"
          >
            {openCheck ? "閉じる" : "開く"}
            <ChevronDown className="size-4 transition-transform" style={{ transform: openCheck ? "rotate(180deg)" : "none" }} aria-hidden />
          </button>
        </div>
        {openCheck && (
          <div className="mt-3 space-y-2 border-t pt-3" style={{ borderColor: "#F0C8AE" }}>
            {checklist.length === 0 && (
              <p className="text-muted-foreground text-xs leading-5">まだ項目がありません。「定番の項目を足す」から始められます。</p>
            )}
            <ul className="space-y-1" ref={checkRef}>
              {checklist.map((item) => (
                <li key={item.id} data-flip-id={item.id} className="flex items-center gap-2" {...exitItem.itemProps(item.id)}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={item.checked}
                    disabled={busy}
                    onClick={() => toggleItem(item.id)}
                    className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-lg px-2 text-left text-sm"
                    data-checklist-item={item.id}
                  >
                    <span
                      className="inline-flex size-6 shrink-0 items-center justify-center rounded-md border text-xs font-bold"
                      style={item.checked ? { background: "#E4682C", borderColor: "#E4682C", color: "#FFFFFF" } : { borderColor: "#F0C8AE", color: "#7A2E0B" }}
                      aria-hidden
                    >
                      {item.checked ? "✓" : ""}
                    </span>
                    <span className={item.checked ? "text-muted-foreground line-through" : ""}>{item.label}</span>
                  </button>
                  <button type="button" className="inline-flex size-11 items-center justify-center rounded-full" style={{ color: "#7A2E0B" }} aria-label={`${item.label}を削除`} onClick={() => exitItem.remove(item.id)} disabled={busy}>
                    <Trash2 className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-2 pt-1">
              <button type="button" disabled={busy} onClick={loadPresets} className="min-h-11 rounded-full border px-4 text-xs font-bold" style={{ borderColor: "#F0C8AE", color: "#7A2E0B" }} data-control="load-presets">
                定番の項目を足す
              </button>
            </div>
            <form
              className="flex gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                addCustom();
              }}
            >
              <input
                value={customLabel}
                onChange={(event) => setCustomLabel(event.target.value)}
                placeholder="自分で項目を追加"
                className="min-h-11 flex-1 rounded-lg border bg-background px-3 text-sm"
                maxLength={40}
              />
              <button type="submit" disabled={busy || !customLabel.trim()} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full disabled:opacity-50" style={{ background: "#E4682C", color: "#FFFFFF" }} aria-label="項目を追加">
                <Plus className="size-5" />
              </button>
            </form>
          </div>
        )}
      </div>

      <div className="rounded-xl border bg-card px-4 py-3 shadow-sm" style={{ borderColor: "#F0C8AE" }}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-bold">販売店との連絡履歴（{logs.length}件）</h2>
            <p className="text-muted-foreground text-xs leading-5">電話や来店の内容を、車ごとに残しておけます。</p>
          </div>
          <button
            type="button"
            className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full px-2 text-xs font-bold"
            style={{ color: "#7A2E0B" }}
            aria-expanded={openLogs}
            onClick={() => setOpenLogs((v) => !v)}
            data-control="toggle-dealer-logs"
          >
            {openLogs ? "閉じる" : "開く"}
            <ChevronDown className="size-4 transition-transform" style={{ transform: openLogs ? "rotate(180deg)" : "none" }} aria-hidden />
          </button>
        </div>
        {openLogs && (
          <div className="mt-3 space-y-3 border-t pt-3" style={{ borderColor: "#F0C8AE" }}>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="連絡手段">
              {DEALER_CHANNELS.map((item) => {
                const on = channel === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setChannel(item.id)}
                    className="min-h-10 rounded-full border px-3 text-xs font-bold"
                    style={on ? { background: "#E4682C", borderColor: "#E4682C", color: "#FFFFFF" } : { background: "#FFFFFF", borderColor: "#F0C8AE", color: "#7A2E0B" }}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
            <form
              className="flex gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                addLog();
              }}
            >
              <input
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="連絡した内容（例：試乗の予約をした）"
                className="min-h-11 flex-1 rounded-lg border bg-background px-3 text-sm"
                maxLength={500}
              />
              <button type="submit" disabled={busy || !note.trim()} className="min-h-11 shrink-0 rounded-full px-4 text-xs font-bold disabled:opacity-50" style={{ background: "#E4682C", color: "#FFFFFF" }}>
                連絡を記録する
              </button>
            </form>
            {logs.length === 0 ? (
              <p className="text-muted-foreground text-xs leading-5">まだ連絡の記録はありません。</p>
            ) : (
              <ul className="space-y-2" ref={logRef}>
                {logs.map((item) => (
                  <li key={item.id} data-flip-id={item.id} className="flex gap-2 rounded-lg px-2 py-2" style={{ background: "#FFF7F0" }} {...exitLog.itemProps(item.id)}>
                    <div className="min-w-0 flex-1 text-sm">
                      <p className="flex flex-wrap items-center gap-2 text-xs font-bold" style={{ color: "#7A2E0B" }}>
                        <span>{formatMonthDay(item.at)}</span>
                        <span className="rounded-full px-2 py-0.5" style={{ background: "#FFFFFF" }}>{dealerChannelLabel(item.channel)}</span>
                      </p>
                      <p className="mt-1 leading-6">{item.note}</p>
                    </div>
                    <button type="button" className="inline-flex size-11 shrink-0 items-center justify-center rounded-full" style={{ color: "#7A2E0B" }} aria-label="この連絡を削除" onClick={() => exitLog.remove(item.id)} disabled={busy}>
                      <Trash2 className="size-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
      <p role="status" className="text-xs font-bold" style={{ color: error ? "#B91C1C" : "#166534" }} data-negotiation="feedback">
        {error || message}
      </p>
    </section>
  );
}
