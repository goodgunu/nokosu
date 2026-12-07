"use client";

import { useMemo, useState } from "react";
import { loanEstimate, LOAN_MONTH_PRESETS } from "@/lib/loan-estimate";
import { manYenLabel } from "@/lib/price-chart";
import { totalYen } from "@/lib/library-sort";
import type { ArchiveRecord } from "@/lib/types";

export function LoanEstimateCard({ record }: { record: ArchiveRecord }) {
  const principal = totalYen(record);
  const [downMan, setDownMan] = useState("0");
  const [months, setMonths] = useState(60);
  const [rate, setRate] = useState("3.5");

  const estimate = useMemo(() => {
    if (principal == null) return null;
    const down = Math.round((Number(downMan) || 0) * 10_000);
    const annual = Number(rate);
    return loanEstimate({
      principalYen: principal,
      downPaymentYen: Number.isFinite(down) ? down : 0,
      months,
      annualRatePercent: Number.isFinite(annual) ? annual : 0,
    });
  }, [principal, downMan, months, rate]);

  if (principal == null) return null;

  return (
    <section className="mt-4 rounded-xl border bg-card p-4 shadow-sm" data-section="loan-estimate">
      <h2 className="text-sm font-bold">支払総額の目安・ローン月額</h2>
      <p className="text-muted-foreground mt-1 text-xs leading-5">
        支払総額 {manYenLabel(principal)} を元に、端末の中だけで計算します。<span className="font-bold">目安です。</span>
        実際の金利・手数料・ボーナス払いは販売店の見積もりで確認してください。
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <label className="flex flex-col gap-1 text-xs font-bold">
          <span className="text-muted-foreground">頭金（万円）</span>
          <input
            inputMode="decimal"
            value={downMan}
            onChange={(e) => setDownMan(e.target.value)}
            className="border-border h-11 rounded-lg border bg-background px-2 text-sm font-normal"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-bold">
          <span className="text-muted-foreground">回数（月）</span>
          <select
            value={months}
            onChange={(e) => setMonths(Number(e.target.value))}
            className="border-border h-11 rounded-lg border bg-background px-2 text-sm font-normal"
          >
            {LOAN_MONTH_PRESETS.map((m) => (
              <option key={m} value={m}>
                {m}回
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-bold">
          <span className="text-muted-foreground">年利（％）</span>
          <input
            inputMode="decimal"
            value={rate}
            onChange={(e) => setRate(e.target.value)}
            className="border-border h-11 rounded-lg border bg-background px-2 text-sm font-normal"
          />
        </label>
        <div className="flex flex-col justify-end rounded-lg px-2 py-1" style={{ background: "var(--muted, #FFF7F0)" }}>
          <span className="text-muted-foreground text-xs font-bold">月額の目安</span>
          <span className="text-lg font-extrabold tabular-nums" style={{ color: "var(--orange, #E4682C)" }}>
            {estimate ? manYenLabel(estimate.monthlyYen) : "—"}
          </span>
        </div>
      </div>
      {estimate && estimate.loanYen > 0 && (
        <p className="text-muted-foreground mt-2 text-xs leading-5">
          借入 {manYenLabel(estimate.loanYen)} ・ 総返済の目安 {manYenLabel(estimate.totalRepayYen)}
          （利息の目安 {manYenLabel(estimate.interestYen)}）
        </p>
      )}
    </section>
  );
}
