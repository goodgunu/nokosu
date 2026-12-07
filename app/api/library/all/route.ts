import { currentUser, unauthorized } from "@/lib/current-user";
import { deleteAllUserData } from "@/lib/store";
import { DELETE_ALL_PHRASE } from "@/lib/delete-all";

export const maxDuration = 60;

// 本人の保存データをすべて削除する。画面で2回確認したうえで、確認の言葉も一緒に送ってもらう
export async function DELETE(request: Request) {
  const user = await currentUser(request);
  if (!user) return unauthorized();
  let body: { confirm?: unknown } = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  if (body.confirm !== DELETE_ALL_PHRASE) {
    return Response.json({ message: "確認の言葉が違います。" }, { status: 400 });
  }
  const result = await deleteAllUserData(user.email);
  return Response.json({ ok: true, deleted: result.deleted });
}
