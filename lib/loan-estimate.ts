// ローン月額の目安（端末内の簡易計算。目安である旨を UI で明示すること）

export type LoanEstimateInput = {
  /** 支払総額など、ローン対象の円 */
  principalYen: number;
  /** 頭金（円） */
  downPaymentYen: number;
  /** 返済回数（月） */
  months: number;
  /** 年利（％）。例: 3.5 */
  annualRatePercent: number;
};

export type LoanEstimate = {
  loanYen: number; // 借入額
  monthlyYen: number; // 月額（四捨五入）
  totalRepayYen: number; // 総返済額
  interestYen: number; // 利息合計
};

/** 元利均等の月額。不正な入力は null */
export function loanEstimate(input: LoanEstimateInput): LoanEstimate | null {
  const principal = Math.round(input.principalYen);
  const down = Math.max(0, Math.round(input.downPaymentYen));
  const months = Math.round(input.months);
  const rate = input.annualRatePercent;
  if (!Number.isFinite(principal) || principal <= 0) return null;
  if (!Number.isFinite(months) || months < 1 || months > 600) return null;
  if (!Number.isFinite(rate) || rate < 0 || rate > 30) return null;
  const loanYen = Math.max(0, principal - down);
  if (loanYen <= 0) {
    return { loanYen: 0, monthlyYen: 0, totalRepayYen: 0, interestYen: 0 };
  }
  if (rate === 0) {
    const monthlyYen = Math.round(loanYen / months);
    return { loanYen, monthlyYen, totalRepayYen: monthlyYen * months, interestYen: monthlyYen * months - loanYen };
  }
  const r = rate / 100 / 12;
  const factor = Math.pow(1 + r, months);
  const monthlyYen = Math.round((loanYen * r * factor) / (factor - 1));
  const totalRepayYen = monthlyYen * months;
  return { loanYen, monthlyYen, totalRepayYen, interestYen: totalRepayYen - loanYen };
}

export const LOAN_MONTH_PRESETS = [12, 24, 36, 48, 60, 72, 84] as const;
