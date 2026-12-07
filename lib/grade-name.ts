import { factValue, gradeLine, isBlankValue } from "@/lib/format";
import type { ArchiveRecord } from "@/lib/types";

// グレード名の表記ゆれをそろえる（全角英数→半角、半角カナ→全角、記号・宣伝の飾りを外す）。比べる画面で並べやすくする
const DECOR = /[★☆◆◇■□●○◎※♪！!]+/g;
const BRACKET_AD = /【[^】]{0,30}】|≪[^≫]{0,30}≫|《[^》]{0,30}》|\[[^\]]{0,30}\]/g;
// 古いiPhoneでも動くよう、後読みは使わない
const DASH_BEFORE = /[‐‑‒–—―−－]+(?=[0-9A-Za-z])/g;
const DASH_AFTER = /([0-9A-Za-z])[‐‑‒–—―−－]+/g;

export function normalizeGrade(text: string): string {
  if (!text) return "";
  let s = text.normalize("NFKC");
  s = s.replace(BRACKET_AD, " ").replace(DECOR, " ");
  s = s.replace(DASH_BEFORE, "-").replace(DASH_AFTER, "$1-");
  s = s.replace(/[、，,]/g, " ").replace(/\s*\/\s*/g, " / ");
  s = s.replace(/\(\s*\)/g, "");
  s = s.replace(/\s+/g, " ").trim();
  return s.slice(0, 60);
}

export function gradeName(record: Pick<ArchiveRecord, "maker" | "model" | "title" | "highlights" | "sections">): string {
  const fact = factValue(record, "グレード");
  const raw = fact && !isBlankValue(fact) ? fact : gradeLine(record);
  return normalizeGrade(raw);
}
