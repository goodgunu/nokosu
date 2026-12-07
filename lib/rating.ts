export const RATING_MAX = 5;

/** 星の評価（1〜5の整数）。それ以外は undefined（未評価） */
export function sanitizeRating(value: unknown): number | undefined {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= RATING_MAX ? value : undefined;
}

/** 同じ星をもう一度押したら評価を外す */
export function nextRating(current: number | undefined, tapped: number): number | undefined {
  const t = sanitizeRating(tapped);
  if (!t) return sanitizeRating(current);
  return sanitizeRating(current) === t ? undefined : t;
}

export function ratingLabel(rating: number | undefined): string {
  const r = sanitizeRating(rating);
  return r ? `自分の評価：星${r}つ` : "自分の評価：まだ";
}
