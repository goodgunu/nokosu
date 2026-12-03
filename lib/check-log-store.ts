// 毎朝の自動チェック・LINE通知の記録の読み書き（サーバーだけ）
import { addCheckRun, addNotice, sanitizeCheckLog, type CheckLog, type FolderRunTally, type NoticeEntry } from "@/lib/check-log";
import { readAppJson, writeAppJson } from "@/lib/store";

const logPath = (folder: string) => `check-log/${folder}.json`;

export async function readCheckLog(folder: string): Promise<CheckLog> {
  if (!/^[a-f0-9]{20}$/.test(folder)) return { runs: [], notices: [] };
  return sanitizeCheckLog(await readAppJson<unknown>(logPath(folder)).catch(() => null));
}

export async function recordCheckRuns(tally: Map<string, FolderRunTally>, now: Date): Promise<void> {
  const at = now.toISOString();
  for (const [folder, run] of tally) {
    if (!/^[a-f0-9]{20}$/.test(folder)) continue;
    const next = addCheckRun(await readCheckLog(folder), { at, ...run });
    await writeAppJson(logPath(folder), next).catch(() => undefined);
  }
}

export async function recordNotice(folder: string, entry: Omit<NoticeEntry, "day">): Promise<void> {
  if (!/^[a-f0-9]{20}$/.test(folder)) return;
  const next = addNotice(await readCheckLog(folder), entry);
  await writeAppJson(logPath(folder), next).catch(() => undefined);
}
