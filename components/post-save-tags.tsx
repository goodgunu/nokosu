"use client";

import { useState } from "react";
import { addTag, removeTag, sanitizeTags, usedTagCandidates } from "@/lib/tags";
import { patchListing } from "@/lib/remote";
import type { ArchiveRecord } from "@/lib/types";

/** 保存した直後に出す「タグを付ける」。前に使ったタグを候補に出す。付けなくてもよい */
export function PostSaveTags({
  record,
  listings,
  onSaved,
  onClose,
}: {
  record: ArchiveRecord;
  listings: ArchiveRecord[];
  onSaved: (next: ArchiveRecord) => void;
  onClose: () => void;
}) {
  const [tags, setTags] = useState(() => sanitizeTags(record.tags));
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const candidates = usedTagCandidates(listings, tags);

  async function save(next: string[]) {
    const before = tags;
    setTags(next);
    setBusy(true);
    setError("");
    try {
      const saved = await patchListing(record.id, { tags: next });
      onSaved(saved.record);
    } catch {
      setTags(before);
      setError("タグを保存できませんでした。もう一度お試しください。");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3 rounded-xl border bg-card p-3" data-library="post-save-tags">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-bold">タグを付けておく？</p>
        <button type="button" className="inline-flex min-h-11 items-center px-2 text-xs text-muted-foreground underline underline-offset-4" onClick={onClose}>
          {tags.length ? "閉じる" : "あとで"}
        </button>
      </div>
      {tags.length > 0 && (
        <ul className="mt-1 flex flex-wrap gap-2" aria-label="付けたタグ">
          {tags.map((tag) => (
            <li key={tag}>
              <button
                type="button"
                disabled={busy}
                className="inline-flex min-h-11 items-center gap-1 rounded-full px-3 text-xs font-bold text-white"
                style={{ background: "var(--orange, #E4682C)" }}
                onClick={() => void save(removeTag(tags, tag))}
                aria-label={`${tag}を外す`}
              >
                {tag}
                <span aria-hidden>×</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {candidates.length > 0 && (
        <>
          <p className="text-muted-foreground mt-2 text-xs">前に使ったタグ</p>
          <ul className="mt-1 flex flex-wrap gap-2">
            {candidates.map((tag) => (
              <li key={tag}>
                <button
                  type="button"
                  disabled={busy}
                  className="inline-flex min-h-11 items-center rounded-full border px-3 text-xs font-bold"
                  style={{ borderColor: "var(--border, #F0C8AE)", color: "var(--orange-ink, #7A2E0B)" }}
                  onClick={() => void save(addTag(tags, tag))}
                >
                  ＋{tag}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <form
        className="mt-2 flex gap-2"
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
          付ける
        </button>
      </form>
      {error && <p className="text-destructive mt-2 text-xs">{error}</p>}
    </div>
  );
}
