"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { decodeNavOrder, isTypingTarget, NAV_ORDER_KEY, neighbors } from "@/lib/nav-order";

function subscribe() {
  return () => {};
}

/** 詳細の下に出す「前の車／次の車」。一覧で見ていた並びの順。←→キーでも移れる */
export function ListingNav({ id }: { id: string }) {
  const router = useRouter();
  const raw = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return sessionStorage.getItem(NAV_ORDER_KEY);
      } catch {
        return null;
      }
    },
    () => null,
  );
  const { prev, next, index, total } = neighbors(decodeNavOrder(raw), id);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (isTypingTarget(event.target)) return;
      // 写真の拡大などダイアログが開いているときは動かさない
      if (document.querySelector('[aria-modal="true"], dialog[open]')) return;
      if (event.key === "ArrowLeft" && prev) router.push(`/listings/${prev}`);
      if (event.key === "ArrowRight" && next) router.push(`/listings/${next}`);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [prev, next, router]);

  if (index === -1 || total < 2) return null;
  const btn = "inline-flex min-h-11 items-center rounded-full border border-border bg-card px-4 text-sm font-bold";
  return (
    <nav className="mt-8 flex items-center justify-between gap-2" aria-label="保存した車の前後" data-detail="listing-nav">
      {prev ? (
        <Link href={`/listings/${prev}`} className={btn} aria-keyshortcuts="ArrowLeft">
          ← 前の車
        </Link>
      ) : (
        <span />
      )}
      <span className="text-muted-foreground text-xs tabular-nums">
        {index + 1} / {total}台
      </span>
      {next ? (
        <Link href={`/listings/${next}`} className={btn} aria-keyshortcuts="ArrowRight">
          次の車 →
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
