"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { requestArchive, saveErrorMessage } from "@/lib/save-listing";
import { saveKept } from "@/lib/remote";

export function ShareTargetScreen({ listingUrl }: { listingUrl: string | null }) {
  const router = useRouter();
  const [message, setMessage] = useState(
    listingUrl ? "掲載を読み取っています" : "共有された文の中に、車両ページのURLが見つかりませんでした。",
  );
  const [error, setError] = useState(!listingUrl);

  useEffect(() => {
    if (!listingUrl) return;
    let cancelled = false;
    requestArchive(listingUrl)
      .then(async (result) => {
        if (cancelled) return;
        if (result.status === "ended") {
          setError(true);
          setMessage("この掲載はすでに終了していて、新しくは残せません。");
          return;
        }
        if (result.status === "error") {
          setError(true);
          setMessage(result.message);
          return;
        }
        const indexes = result.listing.photos.map((_, index) => index);
        const saved = await saveKept(result.listing, indexes);
        if (cancelled) return;
        setMessage("保存しました。開いています");
        router.replace(`/listings/${saved.record.id}`);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(true);
        setMessage(saveErrorMessage(err));
      });
    return () => {
      cancelled = true;
    };
  }, [listingUrl, router]);

  return (
    <main className="mx-auto max-w-xl space-y-4 px-4 py-16 text-sm leading-7">
      <p className="text-foreground" role="status">
        {message}
      </p>
      {error && (
        <p className="text-muted-foreground text-xs leading-6">
          ホームの入力欄にURLを貼って、保存することもできます。{" "}
          <Link href="/" className="font-bold underline underline-offset-4">
            一覧へ戻る
          </Link>
        </p>
      )}
    </main>
  );
}
