import { accountState } from "@/lib/current-user";
import { readNotifyPrefs, writeNotifyPrefs } from "@/lib/notify-prefs-store";
import { userFolderOf } from "@/lib/store";

const NO_STORE = { "Cache-Control": "private, no-store" };

async function folderOrNull(): Promise<string | null> {
  const state = await accountState().catch(() => ({ status: "anonymous" as const }));
  return state.status === "ready" ? userFolderOf(state.email) : null;
}

export async function GET() {
  const folder = await folderOrNull();
  if (!folder) return Response.json({ message: "ログインしてください。" }, { status: 401 });
  return Response.json(await readNotifyPrefs(folder), { headers: NO_STORE });
}

export async function PUT(request: Request) {
  const folder = await folderOrNull();
  if (!folder) return Response.json({ message: "ログインしてください。" }, { status: 401 });
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return Response.json({ message: "設定を読み取れませんでした。" }, { status: 400 });
  try {
    return Response.json(await writeNotifyPrefs(folder, body), { headers: NO_STORE });
  } catch {
    return Response.json({ message: "保存できませんでした。もう一度お試しください。" }, { status: 500 });
  }
}
