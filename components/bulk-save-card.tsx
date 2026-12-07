"use client";

import { useRef, useState } from "react";
import { bulkSummary, planBulkSave, runBulkSave, BULK_SAVE_MAX, type BulkOutcome } from "@/lib/bulk-save";
import { requestArchive } from "@/lib/save-listing";
import { saveKept } from "@/lib/remote";
import type { ParsedListing } from "@/lib/types";

const OUTCOME_TEXT: Record<BulkOutcome["kind"], string> = {
  saved: "保存しました",
  skipped: "もう保存しています",
  ended: "掲載が終わっていました",
  error: "保存できませんでした",
};

/** まとめて保存（最大10件）。1件ずつ間を空けて取りに行く。写真は取らず文章だけ残す */
export function BulkSaveCard({ savedIds, onDone }: { savedIds: string[]; onDone: () => Promise<void> | void }) {
  const [text, setText] = useState("");
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [results, setResults] = useState<BulkOutcome[]>([]);
  const [summary, setSummary] = useState("");
  const stopRef = useRef(false);
  const plan = planBulkSave(text);

  async function start() {
    if (running || !plan.targets.length) return;
    stopRef.current = false;
    setRunning(true);
    setResults([]);
    setSummary("");
    setProgress({ done: 0, total: plan.targets.length });
    const saved = new Set(savedIds);
    const outcomes = await runBulkSave(plan.targets, {
      fetchOne: (url) => requestArchive(url, 1),
      saveOne: async (listing) => {
        await saveKept(listing as ParsedListing, null);
      },
      wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
      isSaved: (id) => saved.has(id),
      shouldStop: () => stopRef.current,
      onProgress: (done, total, last) => {
        setProgress({ done, total });
        setResults((current) => [...current, last]);
      },
    });
    setSummary(bulkSummary(outcomes, plan.targets.length));
    setRunning(false);
    if (outcomes.some((o) => o.kind === "saved")) {
      setText("");
      await onDone();
    }
  }

  return (
    <div className="mt-3 rounded-xl border bg-card p-3" data-library="bulk-save">
      <p className="text-sm font-bold">まとめて保存（{BULK_SAVE_MAX}件まで）</p>
      <p className="text-muted-foreground mt-1 text-xs leading-5">
        URLを1行に1つずつ貼ってください。サイトに負担をかけないよう、1件ずつ間を空けて読み取ります（10件で1分ほど）。写真は取らずに文章だけ残すので、写真はあとで1台ずつ貼り直すと選べます。
      </p>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={4}
        disabled={running}
        aria-label="まとめて保存するURL"
        placeholder={"https://www.carsensor.net/usedcar/detail/…\nhttps://www.goo-net.com/usedcar/spread/goo/…"}
        className="border-border mt-2 w-full rounded-lg border bg-background px-3 py-2 text-sm"
      />
      {text.trim() && !running && (
        <p className="text-muted-foreground mt-1 text-xs leading-5" data-bulk="plan">
          {plan.targets.length}件を保存します。
          {plan.overflow > 0 && ` ${plan.overflow}件は${BULK_SAVE_MAX}件を超えたので外しました。`}
          {plan.duplicates > 0 && ` 同じ車の${plan.duplicates}件はまとめました。`}
          {plan.invalid.length > 0 && ` 詳細ページのURLではない${plan.invalid.length}件は外しました。`}
        </p>
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        {running ? (
          <button
            type="button"
            className="h-11 rounded-full border border-border bg-card px-4 text-sm font-bold text-[#7A2E0B]"
            onClick={() => {
              stopRef.current = true;
            }}
          >
            止める（いまの1件のあとで止まります）
          </button>
        ) : (
          <button
            type="button"
            disabled={!plan.targets.length}
            className="h-11 rounded-full px-5 text-sm font-bold text-white disabled:opacity-50"
            style={{ background: "#E4682C" }}
            onClick={() => void start()}
          >
            {plan.targets.length ? `${plan.targets.length}件をまとめて保存する` : "まとめて保存する"}
          </button>
        )}
      </div>
      {progress && running && (
        <p className="mt-2 text-xs" aria-live="polite">
          {progress.done}/{progress.total}件 読み取りました
        </p>
      )}
      {results.length > 0 && (
        <ul className="mt-2 space-y-1 text-xs leading-5" data-bulk="results">
          {results.map((r) => (
            <li key={r.id}>
              {r.kind === "saved" ? r.title || r.id : r.id}：{OUTCOME_TEXT[r.kind]}
              {r.kind === "error" ? `（${r.label}）` : ""}
            </li>
          ))}
        </ul>
      )}
      {summary && <p className="mt-2 text-sm font-bold" aria-live="polite">{summary}</p>}
    </div>
  );
}
