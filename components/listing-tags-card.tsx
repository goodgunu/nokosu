"use client";

import { useState } from "react";
import { addTag, removeTag, sanitizeTags } from "@/lib/tags";
import { patchListing } from "@/lib/remote";
import type { ArchiveRecord } from "@/lib/types";

export function ListingTagsCard({
  record,
  onChange,
}: {
  record: ArchiveRecord;
  onChange: (next: ArchiveRecord) => void;
}) {
  const tags = sanitizeTags(record.tags);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(nextTags: string[]) {
    setBusy(true);
    setError("");
    const optimistic = { ...record, tags: nextTags.length ? nextTags : undefined };
    onChange(optimistic);
    try {
      const saved = await patchListing(record.id, { tags: nextTags });
      onChange(saved.record);
    } catch {
      onChange(record);
      setError("タグを保存できませんでした。もう一度お試しください。");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-4 rounded-xl border bg-card p-4 shadow-sm" data-section="tags">
      <h2 className="text-sm font-bold">タグ</h2>
      <p className="text-muted-foreground mt-1 text-xs leading-5">短い言葉を付けて、一覧の検索で見つけやすくします。</p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {tags.map((tag) => (
          <li key={tag}>
            <button
              type="button"
              disabled={busy}
              className="inline-flex min-h-11 items-center gap-1 rounded-full border px-3 text-xs font-bold"
              style={{ borderColor: "var(--border, #F0C8AE)", color: "var(--orange-ink, #7A2E0B)" }}
              onClick={() => void save(removeTag(tags, tag))}
              aria-label={`${tag}を外す`}
            >
              {tag}
              <span aria-hidden>×</span>
            </button>
          </li>
        ))}
        {tags.length === 0 && <li className="text-muted-foreground text-xs">まだタグはありません</li>}
      </ul>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const next = addTag(tags, draft);
          if (next.length === tags.length) return;
          setDraft("");
          void save(next);
        }}
      >
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={20}
          placeholder="例：通勤、赤、家族"
          enterKeyHint="done"
          aria-label="新しいタグ"
          className="border-border h-11 min-w-0 flex-1 rounded-lg border bg-background px-3 text-sm"
          disabled={busy}
        />
        <button
          type="submit"
          disabled={busy || !draft.trim()}
          className="inline-flex h-11 min-w-11 items-center justify-center rounded-full px-4 text-xs font-bold text-white disabled:opacity-50"
          style={{ background: "var(--orange, #E4682C)" }}
        >
          追加する
        </button>
      </form>
      {error && <p className="text-destructive mt-2 text-xs">{error}</p>}
    </section>
  );
}
