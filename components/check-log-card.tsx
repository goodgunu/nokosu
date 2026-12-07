"use client";

import { RelTime } from "@/components/rel-time";
import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { describeNotice, describeRun, jstDateTime, sanitizeCheckLog, type CheckLog } from "@/lib/check-log";
import { Collapse } from "@/lib/motion";

// 一覧の上に出す「毎朝の自動チェック」の記録。最終チェック時刻（日本時間）と、直近のチェック・LINE通知の履歴
export function CheckLogCard() {
  const [log, setLog] = useState<CheckLog | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/check-log", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled) setLog(sanitizeCheckLog(data));
      })
      .catch(() => {
        if (!cancelled) setLog(sanitizeCheckLog(null));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // 読み込み中も同じ高さの1行を出して、表示が後から押し下がらないようにする
  const latest = log?.runs[0];
  const history = log
    ? [
        ...log.runs.map((run) => ({ at: run.at, key: `r-${run.day}`, text: describeRun(run), kind: "check" as const })),
        ...log.notices.map((n) => ({ at: n.at, key: `n-${n.day}`, text: describeNotice(n), kind: "notice" as const })),
      ].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 10)
    : [];

  return (
    <section className="rounded-xl border bg-card px-4 py-3 shadow-sm" style={{ borderColor: "#F0C8AE" }} data-section="check-log" aria-live="polite">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 text-sm leading-6">
          <p className="font-bold">
            <span className="mr-1.5 inline-block size-2 rounded-full align-middle" style={{ background: latest ? "#06C755" : "#D6D3D1" }} aria-hidden />
            毎朝の自動チェック
          </p>
          <p className="text-muted-foreground text-xs leading-5" data-check-log="latest">
            {log === null
              ? "記録を読み込んでいます…"
              : latest
                ? <>最終チェック <RelTime value={latest.at} /> ・ {describeRun(latest)}</>
                : "毎朝7時ごろに、保存した車の価格と掲載状況を自動でチェックします。最初のチェックが終わると、ここに記録が出ます。"}
          </p>
        </div>
        {history.length > 0 && (
          <button
            type="button"
            className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-full px-2 text-xs font-bold"
            style={{ color: "#9C3D12" }}
            aria-expanded={open}
            aria-controls="check-log-history"
            data-control="toggle-check-log"
            onClick={() => setOpen((value) => !value)}
          >
            履歴
            <ChevronDown className="size-4 transition-transform duration-[var(--motion-dur-short)] ease-[var(--motion-ease-out)] [[aria-expanded=true]>&]:rotate-180" aria-hidden />
          </button>
        )}
      </div>
      {history.length > 0 && (
        <Collapse open={open} id="check-log-history">
          <ul className="mt-2 space-y-1.5 border-t pt-2" data-check-log="history">
            {history.map((item) => (
              <li key={item.key} className="flex gap-2 text-xs leading-5">
                <span className="text-muted-foreground w-[6.5rem] shrink-0 tabular-nums">{jstDateTime(item.at)}</span>
                <span className={item.kind === "notice" ? "font-bold" : ""} style={item.kind === "notice" ? { color: "#046C30" } : undefined}>{item.text}</span>
              </li>
            ))}
          </ul>
          <p className="text-muted-foreground mt-2 text-xs leading-5">時刻はすべて日本時間です。LINEのお知らせはお気に入り（♡）の車だけ、1日1通にまとめて届きます。</p>
        </Collapse>
      )}
    </section>
  );
}
