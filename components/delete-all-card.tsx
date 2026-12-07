"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DELETE_ALL_PHRASE, deleteAllReady } from "@/lib/delete-all";
import { deleteListing, listListings } from "@/lib/db";
import { writeCompare } from "@/lib/compare";
import { deleteAllRemoteData } from "@/lib/remote";

// 保存データをすべて削除する。1段目で注意を出し、2段目で確認の言葉を入力してから消す
export function DeleteAllCard({ count, onDeleted }: { count: number; onDeleted: (deleted: number) => void }) {
  const [step, setStep] = useState<0 | 1>(0);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run() {
    if (!deleteAllReady(typed) || busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await deleteAllRemoteData(DELETE_ALL_PHRASE);
      // この端末に残っている古い保存（ログイン前の分）と、比べる選択も消す
      const local = await listListings().catch(() => []);
      for (const record of local) await deleteListing(record.id).catch(() => undefined);
      writeCompare([]);
      setStep(0);
      setTyped("");
      onDeleted(result.deleted);
    } catch {
      setError("削除できませんでした。少し待ってからもう一度お試しください。");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="w-full border-t pt-3" data-library="delete-all">
      {step === 0 ? (
        <Button variant="destructive" onClick={() => setStep(1)} disabled={count === 0} data-control="delete-all-start">
          保存データをすべて削除する
        </Button>
      ) : (
        <div className="space-y-2 rounded-lg border border-destructive/40 p-3">
          <p className="text-sm font-bold text-destructive">保存した{count}台の記録・メモ・写真・共有ページを、すべて削除します。元に戻せません。</p>
          <p className="text-muted-foreground text-xs leading-5">残したいときは、先に上の「バックアップを書き出す」か「一覧をCSVで書き出す」で手元に保存してください。アカウントとLINE連携・通知の設定は残ります。</p>
          <label className="flex flex-col gap-1 text-xs font-bold">
            <span>確認のため「{DELETE_ALL_PHRASE}」と入力してください</span>
            <input
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              className="min-h-11 rounded-lg border bg-background px-3 text-sm font-normal"
              autoComplete="off"
              data-control="delete-all-phrase"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => { setStep(0); setTyped(""); setError(""); }} disabled={busy}>
              やめる
            </Button>
            <Button variant="destructive" onClick={() => void run()} disabled={!deleteAllReady(typed) || busy} data-control="delete-all-confirm">
              {busy ? "削除しています…" : "すべて削除する"}
            </Button>
          </div>
          {error && <p className="text-xs font-bold text-destructive" role="alert">{error}</p>}
        </div>
      )}
    </div>
  );
}
