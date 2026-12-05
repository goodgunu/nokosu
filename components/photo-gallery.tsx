"use client";

import { useCallback, useEffect, useState } from "react";
import { ArchiveImage } from "@/components/archive-image";
import { SharedElement, useSwipeGallery, vtName } from "@/lib/motion";

export type GalleryPhoto = {
  url: string;
  caption: string;
  category: string;
};

export function PhotoNote({ caption, category }: { caption: string; category: string }) {
  const note = caption.trim();
  const label = category.trim();
  if (!note && !label) return null;
  return (
    <div className="mt-2">
      {label && label !== note ? <p className="text-muted-foreground text-xs">{label}</p> : null}
      {note ? <p className="text-sm leading-7">{note}</p> : null}
    </div>
  );
}

function Lightbox({
  photos,
  title,
  initialIndex,
  onClose,
}: {
  photos: GalleryPhoto[];
  title: string;
  initialIndex: number;
  onClose: () => void;
}) {
  const g = useSwipeGallery({ count: photos.length, initialIndex });
  const current = photos[g.index] ?? photos[0];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return (
    <div role="dialog" aria-modal="true" className="motion-crossfade fixed inset-0 z-50 flex flex-col bg-black/90" onClick={onClose}>
      <div className="flex items-center justify-between px-4 py-3 text-white" onClick={(e) => e.stopPropagation()}>
        <span className="text-sm font-medium tabular-nums">
          {g.index + 1} / {photos.length}
        </span>
        <button type="button" aria-label="閉じる" onClick={onClose} className="rounded-full bg-white/10 px-3 py-1.5 text-lg leading-none hover:bg-white/20">
          ×
        </button>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden" onClick={(e) => e.stopPropagation()}>
        {photos.length > 1 && (
          <button
            type="button"
            aria-label="前の写真"
            onClick={g.prev}
            disabled={!g.canPrev}
            className="absolute left-2 z-10 hidden rounded-full bg-white/15 px-3 py-2 text-white hover:bg-white/25 disabled:opacity-30 sm:block"
          >
            ‹
          </button>
        )}
        <div className="motion-gallery-viewport h-full w-full" {...g.viewportProps}>
          <div className="motion-gallery-track" ref={g.trackRef}>
            {photos.map((photo, i) => (
              <div key={`${photo.url}-${i}`} className="motion-gallery-slide" aria-hidden={i !== g.index}>
                <ArchiveImage
                  src={photo.url}
                  alt={i === g.index ? photo.caption || title : ""}
                  className="max-h-[80vh] max-w-[100vw] object-contain select-none"
                  draggable={false}
                />
              </div>
            ))}
          </div>
        </div>
        {photos.length > 1 && (
          <button
            type="button"
            aria-label="次の写真"
            onClick={g.next}
            disabled={!g.canNext}
            className="absolute right-2 z-10 hidden rounded-full bg-white/15 px-3 py-2 text-white hover:bg-white/25 disabled:opacity-30 sm:block"
          >
            ›
          </button>
        )}
      </div>
      {(current.caption || current.category) && (
        <p className="px-4 py-3 text-center text-sm text-white/90" onClick={(e) => e.stopPropagation()}>
          {[current.category, current.caption].filter((v, i, a) => v && a.indexOf(v) === i).join(" ・ ")}
        </p>
      )}
    </div>
  );
}

export function PhotoGallery({
  photos,
  title,
  transitionId,
  transitionPrefix = "photo",
}: {
  photos: GalleryPhoto[];
  title: string;
  transitionId?: string;
  /** 共有要素の名前の頭。一覧から来たら "photo"、比較なら "cmp-photo"、相場なら "mkt-photo" */
  transitionPrefix?: string;
}) {
  const [open, setOpen] = useState(false);
  const [startIndex, setStartIndex] = useState(0);
  const close = useCallback(() => setOpen(false), []);

  if (!photos.length) {
    return (
      <div className="bg-muted text-muted-foreground grid aspect-[4/3] place-items-center rounded-xl border">
        写真は保存されていません
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {photos.map((photo, i) => {
          const tile = (
            <button
              key={`${photo.url}-${i}`}
              type="button"
              onClick={() => {
                setStartIndex(i);
                setOpen(true);
              }}
              className="motion-press overflow-hidden rounded-lg border border-border bg-card shadow-sm"
              data-detail-photo={i === 0 && transitionId ? transitionId : undefined}
            >
              <ArchiveImage src={photo.url} alt={photo.caption || photo.category || title} className="aspect-[4/3] w-full object-cover" />
            </button>
          );
          return i === 0 && transitionId ? (
            <SharedElement key={`${photo.url}-${i}`} name={vtName(transitionPrefix, transitionId)}>
              {tile}
            </SharedElement>
          ) : (
            tile
          );
        })}
      </div>

      {open && <Lightbox photos={photos} title={title} initialIndex={startIndex} onClose={close} />}
    </>
  );
}
