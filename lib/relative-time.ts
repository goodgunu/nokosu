// 「3日前」のような相対表示。純粋な部分（now を渡す）
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

export function relativeJa(value: string, now: number): string {
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) return "";
  const diff = now - ms;
  if (diff < 0) {
    const ahead = -diff;
    if (ahead < HOUR) return `${Math.max(1, Math.round(ahead / MIN))}分後`;
    if (ahead < DAY) return `${Math.round(ahead / HOUR)}時間後`;
    return `${Math.round(ahead / DAY)}日後`;
  }
  if (diff < MIN) return "たった今";
  if (diff < HOUR) return `${Math.floor(diff / MIN)}分前`;
  if (diff < DAY) return `${Math.floor(diff / HOUR)}時間前`;
  const days = Math.floor(diff / DAY);
  if (days < 30) return `${days}日前`;
  if (days < 365) return `${Math.floor(days / 30)}か月前`;
  return `${Math.floor(days / 365)}年前`;
}
