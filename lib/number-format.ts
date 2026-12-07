// 数字の書き方の決まり（のこす全体で共通）
// - 車の価格：万円（小数1桁まで）。例 189.5万円
// - 走行距離：1万km以上は万km（小数1桁まで）、1万km未満は km（3桁区切り）。例 3.2万km / 8,500km

export function formatManYen(yen: number | null | undefined): string {
  if (yen == null || !Number.isFinite(yen)) return "";
  const man = Math.round(yen / 1000) / 10;
  return `${man.toLocaleString("ja-JP", { maximumFractionDigits: 1 })}万円`;
}

export function formatManKm(km: number | null | undefined): string {
  if (km == null || !Number.isFinite(km) || km < 0) return "";
  if (km < 10_000) return `${Math.round(km).toLocaleString("ja-JP")}km`;
  const man = Math.round(km / 1000) / 10;
  return `${man.toLocaleString("ja-JP", { maximumFractionDigits: 1 })}万km`;
}

/** 掲載ページの走行距離の書き方（「32,000km」「3.2万km」「3.2 万km」など）を、決まりの形にそろえる。読めなければそのまま */
export function normalizeDistanceText(text: string): string {
  const raw = (text || "").trim();
  if (!raw) return "";
  const compact = raw.replace(/,/g, "").replace(/\s+/g, "");
  const man = compact.match(/^(\d+(?:\.\d+)?)万(?:km|ｋｍ|キロ)?$/i);
  if (man) return formatManKm(Number(man[1]) * 10_000);
  const km = compact.match(/^(\d+(?:\.\d+)?)(?:km|ｋｍ|キロ)$/i);
  if (km) return formatManKm(Number(km[1]));
  return raw;
}
