"use client";

import { ExternalLink } from "lucide-react";
import { carsensorSimilarSearchUrl } from "@/lib/carsensor-market-link";
import type { ArchiveRecord } from "@/lib/types";

/** 掲載終了のときだけ。カーセンサーの検索へ飛ぶ（取得はしない） */
export function SimilarCarsLink({ record }: { record: ArchiveRecord }) {
  if (record.availability !== "ended") return null;
  const href = carsensorSimilarSearchUrl(record);
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full border px-3 text-sm font-bold"
      style={{ borderColor: "var(--border, #F0C8AE)", color: "var(--orange-ink, #7A2E0B)", background: "var(--card, #FFF7F0)" }}
      data-control="similar-cars"
    >
      似た車を探す
      <ExternalLink className="size-3.5 shrink-0" aria-hidden />
    </a>
  );
}
