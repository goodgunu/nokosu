// LINE通知の条件（ユーザーごと）。形の確認と判定だけの純粋な部分。
// 保存は lib/notify-prefs-store.ts。設定が無い・古い・壊れているときは、これまでと同じ動き（すべての値下げを通知）になる。
export const MIN_DROP_OPTIONS = [0, 10000, 50000, 100000] as const;
export const ENDING_SOON_OPTIONS = [0, 24, 72] as const;

export type NotifyPrefs = {
  minDropYen: 0 | 10000 | 50000 | 100000; // この金額以上の値下げだけ通知（0=すべて）
  endingSoonHours: 0 | 24 | 72; // 終了のこの時間前にお知らせ（0=オフ）
  quietHoursEnabled: boolean;
  quietStartHour: number; // 0〜23（日本時間）
  quietEndHour: number; // 0〜23（日本時間）。この時刻からは送ってよい
  updatedAt?: string;
};

export const DEFAULT_NOTIFY_PREFS: NotifyPrefs = {
  minDropYen: 0,
  endingSoonHours: 0,
  quietHoursEnabled: false,
  quietStartHour: 22,
  quietEndHour: 7,
};

function hour(value: unknown, fallback: number): number {
  const n = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  return typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= 23 ? n : fallback;
}

export function sanitizeNotifyPrefs(raw: unknown): NotifyPrefs {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const minDropYen = (MIN_DROP_OPTIONS as readonly unknown[]).includes(r.minDropYen) ? (r.minDropYen as NotifyPrefs["minDropYen"]) : DEFAULT_NOTIFY_PREFS.minDropYen;
  const endingSoonHours = (ENDING_SOON_OPTIONS as readonly unknown[]).includes(r.endingSoonHours)
    ? (r.endingSoonHours as NotifyPrefs["endingSoonHours"])
    : DEFAULT_NOTIFY_PREFS.endingSoonHours;
  const prefs: NotifyPrefs = {
    minDropYen,
    endingSoonHours,
    quietHoursEnabled: r.quietHoursEnabled === true,
    quietStartHour: hour(r.quietStartHour, DEFAULT_NOTIFY_PREFS.quietStartHour),
    quietEndHour: hour(r.quietEndHour, DEFAULT_NOTIFY_PREFS.quietEndHour),
  };
  if (typeof r.updatedAt === "string" && r.updatedAt.length <= 40 && !Number.isNaN(Date.parse(r.updatedAt))) prefs.updatedAt = r.updatedAt;
  return prefs;
}

export function tokyoHour(now: Date): number {
  const h = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Tokyo", hour: "2-digit", hourCycle: "h23" }).format(now));
  return Number.isFinite(h) ? h % 24 : 0;
}

// おやすみ時間帯（日本時間）。開始 <= 時刻 < 終了。日をまたぐ（22時〜7時）も同じ日の中（12時〜14時）も扱う。開始=終了はオフ扱い
export function isInQuietHours(prefs: Pick<NotifyPrefs, "quietHoursEnabled" | "quietStartHour" | "quietEndHour">, now: Date): boolean {
  if (!prefs.quietHoursEnabled) return false;
  const { quietStartHour: start, quietEndHour: end } = prefs;
  if (start === end) return false;
  const h = tokyoHour(now);
  return start < end ? h >= start && h < end : h >= start || h < end;
}

// dropYen は正の値下げ額
export function meetsPriceDropThreshold(dropYen: number, prefs: Pick<NotifyPrefs, "minDropYen">): boolean {
  return Number.isFinite(dropYen) && dropYen > 0 && dropYen >= prefs.minDropYen;
}

// 掲載中で終了予定日時があり、残り時間が 0 より大きく endingSoonHours 時間以内
export function isEndingSoon(endTimeIso: string | undefined | null, prefs: Pick<NotifyPrefs, "endingSoonHours">, now: Date): boolean {
  if (!prefs.endingSoonHours || !endTimeIso) return false;
  const end = Date.parse(endTimeIso);
  if (Number.isNaN(end)) return false;
  const remaining = end - now.getTime();
  return remaining > 0 && remaining <= prefs.endingSoonHours * 3_600_000;
}
