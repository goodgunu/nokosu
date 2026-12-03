// LINE通知の条件の読み書き（サーバーだけ）。notify-prefs/<folder>.json
import { DEFAULT_NOTIFY_PREFS, sanitizeNotifyPrefs, type NotifyPrefs } from "@/lib/notify-prefs";
import { readAppJson, writeAppJson } from "@/lib/store";

const prefsPath = (folder: string) => `notify-prefs/${folder}.json`;

export async function readNotifyPrefs(folder: string): Promise<NotifyPrefs> {
  if (!/^[a-f0-9]{20}$/.test(folder)) return { ...DEFAULT_NOTIFY_PREFS };
  return sanitizeNotifyPrefs(await readAppJson<unknown>(prefsPath(folder)).catch(() => null));
}

export async function writeNotifyPrefs(folder: string, raw: unknown): Promise<NotifyPrefs> {
  if (!/^[a-f0-9]{20}$/.test(folder)) throw new Error("保存先が不正です。");
  const prefs = { ...sanitizeNotifyPrefs(raw), updatedAt: new Date().toISOString() };
  await writeAppJson(prefsPath(folder), prefs);
  return prefs;
}
