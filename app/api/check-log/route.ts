import { readCheckLog } from "@/lib/check-log-store";
import { accountState } from "@/lib/current-user";
import { userFolderOf } from "@/lib/store";

// 毎朝の自動チェックとLINE通知の記録（ログインしている本人の分だけ）
export async function GET() {
  const state = await accountState().catch(() => ({ status: "anonymous" as const }));
  if (state.status !== "ready") return Response.json({ message: "ログインしてください。" }, { status: 401 });
  const log = await readCheckLog(userFolderOf(state.email));
  return Response.json(log, { headers: { "Cache-Control": "private, no-store" } });
}
