import { factValue, isBlankValue } from "@/lib/format";
import type { ArchiveRecord } from "@/lib/types";

// 車検の残り（か月）。「2027(R09)年5月」「2026年10月」「R8年3月」「令和8年3月」などから読む。
// 満了はその月の末とみなし、今月なら0か月。読めない・「整備付」「なし」は null
type Src = Pick<ArchiveRecord, "highlights" | "sections">;

export function inspectionText(r: Src): string {
  for (const label of ["車検有無", "車検", "車検有効期限", "車検満了"]) {
    const v = factValue(r, label);
    if (v && !isBlankValue(v)) return v;
  }
  return "";
}

export function parseInspectionYm(text: string): { year: number; month: number } | null {
  const t = text.normalize("NFKC").replace(/\s+/g, "");
  let year: number | null = null;
  const western = t.match(/(20\d{2})(?:\([^)]*\))?年?[/.-]?(\d{1,2})月?/);
  let month: number | null = null;
  if (western) {
    year = Number(western[1]);
    month = Number(western[2]);
  } else {
    const reiwa = t.match(/(?:令和|R)(\d{1,2}|元)年?[/.-]?(\d{1,2})月?/i);
    if (reiwa) {
      year = 2018 + (reiwa[1] === "元" ? 1 : Number(reiwa[1]));
      month = Number(reiwa[2]);
    }
  }
  if (year == null || month == null || month < 1 || month > 12) return null;
  return { year, month };
}

export function inspectionMonthsLeft(r: Src, now: Date = new Date()): number | null {
  const ym = parseInspectionYm(inspectionText(r));
  if (!ym) return null;
  const jst = new Date(now.getTime() + 9 * 3600_000);
  const nowIndex = jst.getUTCFullYear() * 12 + jst.getUTCMonth();
  const endIndex = ym.year * 12 + (ym.month - 1);
  const left = endIndex - nowIndex;
  return left > 60 ? null : left; // 5年より先はおかしな値なので出さない
}

export function inspectionLeftLabel(left: number | null): string {
  if (left == null) return "";
  if (left < 0) return "車検切れ";
  if (left === 0) return "車検は今月まで";
  if (left >= 12) {
    const y = Math.floor(left / 12);
    const m = left % 12;
    return `車検あと${y}年${m ? `${m}か月` : ""}`;
  }
  return `車検あと${left}か月`;
}
