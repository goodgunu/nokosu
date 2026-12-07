"use client";

import { useState } from "react";
import { nextRating, ratingLabel, RATING_MAX, sanitizeRating } from "@/lib/rating";
import { patchListing } from "@/lib/remote";
import type { ArchiveRecord } from "@/lib/types";

const STARS = Array.from({ length: RATING_MAX }, (_, i) => i + 1);

/** 詳細画面の「自分の評価」。同じ星をもう一度押すと外れる */
export function StarRatingInput({
  record,
  onChange,
}: {
  record: ArchiveRecord;
  onChange: (next: ArchiveRecord) => void;
}) {
  const rating = sanitizeRating(record.rating);
  const [error, setError] = useState("");

  async function choose(star: number) {
    const next = nextRating(rating, star);
    setError("");
    onChange({ ...record, rating: next });
    try {
      const saved = await patchListing(record.id, { rating: next ?? null });
      onChange(saved.record);
    } catch {
      onChange(record);
      setError("評価を保存できませんでした。もう一度お試しください。");
    }
  }

  return (
    <div className="mt-3" data-detail="rating">
      <div className="flex items-center gap-2">
        <span className="text-muted-foreground text-xs">自分の評価</span>
        <div role="radiogroup" aria-label="自分の評価（星1〜5）" className="flex">
          {STARS.map((star) => {
            const on = rating != null && star <= rating;
            return (
              <button
                key={star}
                type="button"
                role="radio"
                aria-checked={rating === star}
                aria-label={`星${star}つ`}
                className="inline-flex h-11 w-11 items-center justify-center text-2xl leading-none"
                style={{ color: on ? "var(--orange, #E4682C)" : "var(--border, #F0C8AE)" }}
                onClick={() => void choose(star)}
              >
                {on ? "★" : "☆"}
              </button>
            );
          })}
        </div>
      </div>
      <p className="text-muted-foreground text-xs">{rating ? "同じ星をもう一度押すと外せます" : "星を押すと、一覧で「自分の評価が高い順」に並べられます"}</p>
      {error && <p className="text-destructive mt-1 text-xs">{error}</p>}
    </div>
  );
}

/** 一覧カードの小さな表示（評価があるときだけ） */
export function StarRatingView({ rating, className = "" }: { rating?: number; className?: string }) {
  const r = sanitizeRating(rating);
  if (!r) return null;
  return (
    <span className={`text-xs ${className}`} style={{ color: "var(--orange-ink, #7A2E0B)" }} aria-label={ratingLabel(r)} data-card="rating">
      <span aria-hidden>{"★".repeat(r)}{"☆".repeat(RATING_MAX - r)}</span>
    </span>
  );
}
