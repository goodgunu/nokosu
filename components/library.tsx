"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { SOURCE_BADGE_CLASS, SourceBadge } from "@/components/source-badge";
import { PriceNumber, SpecChips, showsMan } from "@/components/spec-chip";
import { ArchiveImage } from "@/components/archive-image";
import { PhotoPicker } from "@/components/photo-picker";
import { DeleteAllCard } from "@/components/delete-all-card";
import { LineAddCard } from "@/components/line-add-link";
import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { buildBackup, downloadBlob, readBackup } from "@/lib/backup";
import { buildListingsCsv, csvFilename } from "@/lib/csv-export";
import { readCompare, writeCompare } from "@/lib/compare";
import { deleteListing, getPhotos, listListings, storedPhotoBlob } from "@/lib/db";
import { displayName, vehicleHeading } from "@/lib/format";
import { cardInfo } from "@/lib/card-info";
import { SORT_PRESETS, presetIdOf, sortListings, type SortState } from "@/lib/library-sort";
import {
  NO_EXTRA_FILTER,
  activeFilterLabels,
  filterListings,
  isExtraActive,
  makerOptions,
  manYenToYen,
  matchesExtra,
  parseFilterNumber,
  sourceCounts,
  type AvailabilityFilter,
  type ExtraFilter,
  type SourceFilter,
} from "@/lib/library-filter";
import { NotifySettingCard } from "@/components/notify-setting";
import { FirstRunTourLauncher } from "@/lib/tour/tour-launcher";
import { CheckLogCard } from "@/components/check-log-card";
import { NotifyPrefsCard } from "@/components/notify-prefs-card";
import { AddToHomeGuide } from "@/components/add-to-home-guide";
import { PriceDropBadgeView } from "@/components/price-drop-badge";
import { savingsSummary } from "@/lib/price-drop-badge";
import { LibraryPager } from "@/components/library-pager";
import { DEFAULT_PAGE_SIZE, PAGE_SIZES, PAGE_SIZE_KEY, paginate, parsePage, parsePageSize, type PageSize } from "@/lib/library-page";
import { SOURCE_LABEL, sourceOf, type Source } from "@/lib/sites";
import { priceChange } from "@/lib/price-history";
import { ENDED_KEPT_LABEL, endSummary } from "@/lib/listing-end";
import { ListingAgeBadge } from "@/components/listing-age-badge";
import { StarRatingView } from "@/components/star-rating";
import { StatusBadge } from "@/components/status-badge";
import { inspectionLeftLabel, inspectionMonthsLeft } from "@/lib/inspection-left";
import { PostSaveTags } from "@/components/post-save-tags";
import { archiveErrorNotice, archiveErrorReason, pickUrl } from "@/lib/archive-error";
import { readLibraryView, writeLibraryView, type LibraryView } from "@/lib/library-view";
import { BulkSaveCard } from "@/components/bulk-save-card";
import { encodeNavOrder, NAV_ORDER_KEY } from "@/lib/nav-order";
import { ALREADY_SAVED_LABEL, findSaved, RESAVED_NOTICE } from "@/lib/duplicate-save";
import { deleteRemoteListing, photoSrc, fetchListings, loadRemotePhotos, patchListing, saveKept, uploadSavedCar } from "@/lib/remote";
import { requestArchive, saveErrorMessage } from "@/lib/save-listing";
import { watchLabel, type ArchiveRecord, type ParsedListing } from "@/lib/types";
import { BOTTOM_BAR_BG, BOTTOM_BAR_CLASS, libraryMainPadClass } from "@/lib/bottom-chrome";
import { rememberListing, rememberPhotoOrigin } from "@/lib/listing-cache";
import { useBottomBarFlag } from "@/components/use-bottom-bar-flag";
import { bulkDeleteConfirmText, bulkResultNotice, keepVisible, runBulk, toggleAll, toggleSelected } from "@/lib/bulk-select";
import { Collapse, NAV_FORWARD, Presence, SaveButton, SharedElement, Stagger, showToast, useCountUp, useFlipList, usePop, vtName } from "@/lib/motion";


// 画面に案内を出し済みの失敗（SaveButton には失敗として伝えるだけ）
class Handled extends Error {}

export function Library({ lineReady = false }: { lineReady?: boolean }) {
  const [listings, setListings] = useState<ArchiveRecord[]>([]);
  const [ready, setReady] = useState(false);
  const [url, setUrl] = useState(() => {
    if (typeof window === "undefined") return "";
    const pending = sessionStorage.getItem("nokosu-pending-url") || "";
    if (pending) sessionStorage.removeItem("nokosu-pending-url");
    return pending;
  });
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [noticeError, setNoticeError] = useState(false);
  const [query, setQuery] = useState("");
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("all");
  const [sort, setSort] = useState<SortState>(null);
  const [extra, setExtra] = useState<ExtraFilter>(NO_EXTRA_FILTER);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  // ページ分け: 表示件数はこのブラウザに覚える。今のページは ?page= に残す
  const [pageSize, setPageSize] = useState<PageSize>(() => {
    if (typeof window === "undefined") return DEFAULT_PAGE_SIZE;
    try {
      return parsePageSize(localStorage.getItem(PAGE_SIZE_KEY));
    } catch {
      return DEFAULT_PAGE_SIZE;
    }
  });
  const [view, setView] = useState<LibraryView>(() => (typeof window === "undefined" ? "card" : readLibraryView(localStorage)));
  const compact = view === "compact";
  const [page, setPage] = useState(() =>
    typeof window === "undefined" ? 1 : parsePage(new URLSearchParams(window.location.search).get("page")),
  );
  const listTopRef = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState<ParsedListing | null>(null);
  const [localCount, setLocalCount] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  // 保存できたら「のこす」ボタンに少しだけチェックを出す
  // 最初の表示だけカードを時間差で出す。ページを切り替えた後はクロスフェード
  const [introDone, setIntroDone] = useState(false);
  // 動きの対象カード: 通知から開いた／いま保存した（淡く1回）、お気に入りを変えた（短いフラッシュ）
  const [highlightId, setHighlightId] = useState("");
  // 保存した直後にタグを付ける欄を出す車
  const [tagAskId, setTagAskId] = useState("");
  const [bulkOpen, setBulkOpen] = useState(false);
  const [flashId, setFlashId] = useState("");
  const flipRef = useRef<HTMLDivElement>(null);
  // まとめて選ぶ（見送り・削除）。選んでいる間は比較バーの代わりに操作バーを出す
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  useBottomBarFlag(compareIds.length > 0 || selectMode);
  const [toolsOpen, setToolsOpen] = useState<"" | "filters" | "backup">("");

  async function reload() {
    setListings(await fetchListings());
    setReady(true);
  }

  useEffect(() => {
    let cancelled = false;
    fetchListings()
      .then(async (rows) => {
        if (cancelled) return;
        setListings(rows);
        setCompareIds(readCompare());
        const local = await listListings().catch(() => []);
        const known = new Set(rows.map((row) => row.id));
        if (!cancelled) setLocalCount(local.filter((row) => !known.has(row.id)).length);
        setReady(true);
      })
      .catch((error) => {
        if (cancelled) return;
        setReady(true);
        setNoticeError(true);
        setNotice(saveErrorMessage(error));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    // LINE通知のリンク（?highlight=<id>）から開いたカードを1回だけ淡く光らせる
    const want = new URLSearchParams(window.location.search).get("highlight");
    if (want) setHighlightId(want);
  }, []);

  const visible = useMemo(() => {
    return sortListings(
      filterListings(listings, "all", sourceFilter, query).filter((listing) => matchesExtra(listing, extra)),
      sort,
    );
  }, [listings, query, sourceFilter, sort, extra]);
  // 詳細の「前の車／次の車」用に、いま見ている並びをこのタブに覚える
  useEffect(() => {
    if (!ready) return;
    try {
      sessionStorage.setItem(NAV_ORDER_KEY, encodeNavOrder(visible.map((item) => item.id)));
    } catch {
      // 保存できないときは前後の移動を出さないだけ
    }
  }, [ready, visible]);
  // 並べ替え・絞り込み・表示件数が変わったら1ページ目に戻す
  const pageResetKey = JSON.stringify([query, sourceFilter, sort, extra, pageSize]);
  const [lastResetKey, setLastResetKey] = useState(pageResetKey);
  if (pageResetKey !== lastResetKey) {
    setLastResetKey(pageResetKey);
    setPage(1);
  }
  const paged = useMemo(() => paginate(visible, page, pageSize), [visible, page, pageSize]);
  useFlipList(flipRef, paged.items.map((item) => item.id));

  // 今のページを URL の ?page= に残す（1ページ目は付けない）。読み込みが終わってから
  useEffect(() => {
    if (!ready) return;
    const url = new URL(window.location.href);
    const current = url.searchParams.get("page");
    const want = paged.page > 1 ? String(paged.page) : null;
    if (current === want) return;
    if (want) url.searchParams.set("page", want);
    else url.searchParams.delete("page");
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  }, [ready, paged.page]);

  function goToPage(next: number) {
    // ページを切り替えた後は、時間差ではなく中身ごとクロスフェード（motion-crossfade）
    setIntroDone(true);
    setPage(next);
    listTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }


  function changePageSize(next: PageSize) {
    setPageSize(next);
    try {
      localStorage.setItem(PAGE_SIZE_KEY, String(next));
    } catch {
      // 保存できないブラウザでは、この画面の間だけ使う
    }
  }

  const makers = useMemo(() => makerOptions(listings), [listings]);
  const savings = useMemo(() => savingsSummary(listings), [listings]);
  const favoriteCount = useMemo(() => listings.filter((listing) => listing.favorite).length, [listings]);

  async function toggleFavorite(id: string) {
    const current = listings.find((item) => item.id === id);
    if (!current) return;
    const nextValue = !current.favorite;
    setListings((rows) => rows.map((row) => (row.id === id ? { ...row, favorite: nextValue || undefined } : row)));
    setHighlightId("");
    setFlashId(`${id}:${Date.now()}`);
    try {
      await patchListing(id, { favorite: nextValue });
    } catch {
      setListings((rows) => rows.map((row) => (row.id === id ? { ...row, favorite: current.favorite } : row)));
      setNoticeError(true);
      setNotice("お気に入りを保存できませんでした。もう一度お試しください。");
    }
  }
  const counts = useMemo(() => sourceCounts(listings, "all", query), [listings, query]);

  function exitSelect() {
    setSelectMode(false);
    setSelectedIds([]);
  }

  async function bulkPass() {
    const ids = keepVisible(selectedIds, listings.map((item) => item.id));
    if (!ids.length || bulkBusy) return;
    setBulkBusy(true);
    const result = await runBulk(ids, (id) => patchListing(id, { watchStatus: "passed" }));
    const done = new Set(result.done);
    setListings((rows) => rows.map((row) => (done.has(row.id) ? { ...row, watchStatus: "passed" } : row)));
    setBulkBusy(false);
    setNoticeError(result.failed.length > 0);
    setNotice(bulkResultNotice("pass", result.done.length, result.failed.length));
    setSelectedIds(result.failed);
    if (!result.failed.length) setSelectMode(false);
  }

  async function bulkDelete() {
    const ids = keepVisible(selectedIds, listings.map((item) => item.id));
    if (!ids.length || bulkBusy) return;
    if (!window.confirm(bulkDeleteConfirmText(ids.length))) return;
    setBulkBusy(true);
    const result = await runBulk(ids, async (id) => {
      await deleteRemoteListing(id);
      await deleteListing(id).catch(() => undefined);
    });
    const done = new Set(result.done);
    setListings((rows) => rows.filter((row) => !done.has(row.id)));
    setCompareIds((current) => {
      const next = current.filter((id) => !done.has(id));
      writeCompare(next);
      return next;
    });
    setBulkBusy(false);
    setNoticeError(result.failed.length > 0);
    setNotice(bulkResultNotice("delete", result.done.length, result.failed.length));
    setSelectedIds(result.failed);
    if (!result.failed.length) setSelectMode(false);
  }

  function toggleCompare(id: string) {
    setCompareIds((current) => {
      const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id].slice(0, 3);
      if (!current.includes(id) && current.length >= 3) {
        setNotice("比べられるのは3台までです。");
        setNoticeError(true);
        return current;
      }
      writeCompare(next);
      return next;
    });
  }

  // SaveButton から呼ぶ。読み取れなかったときは throw して、ボタンに「読み取れません」を出す
  async function save() {
    const target = pickUrl(url);
    if (busy) throw new Handled("busy");
    if (!target) {
      setNoticeError(true);
      setNotice("中古車の詳細ページのURLを貼ってください。");
      throw new Handled("empty");
    }
    setNotice("");
    setNoticeError(false);
    setTagAskId("");
    setBusy("掲載を読み取っています");
    try {
      const result = await requestArchive(target);
      if (result.status === "ended") {
        const existing = listings.find((item) => item.id === result.id);
        if (existing) {
          await patchListing(existing.id, {
            availability: "ended",
            lastCheckedAt: new Date().toISOString(),
          });
          await reload();
          setNotice("この掲載は終了していました。以前保存した内容に、終了の印を付けました。");
        } else {
          setNoticeError(true);
          setNotice(`${archiveErrorNotice("ended")}（この掲載は価格も写真も取れません）`);
          throw new Handled("ended");
        }
        return;
      }
      if (result.status === "error") {
        const text = archiveErrorNotice(archiveErrorReason(target, result.message), result.message);
        setNoticeError(true);
        setNotice(text);
        throw new Handled(result.message);
      }
      setDraft(result.listing);
      setNotice(
        findSaved(listings, result.listing.id)
          ? `${ALREADY_SAVED_LABEL}。保存した車を見るか、もう一度残して内容を新しくできます。`
          : "写真を選んでから残してください。選ばなかった写真は保存しません。",
      );
    } catch (error) {
      // 案内を出し済み（Handled）のときは、そのまま残す
      if (!(error instanceof Handled)) {
        setNoticeError(true);
        setNotice(saveErrorMessage(error));
      }
      throw error;
    } finally {
      setBusy("");
    }
  }

  async function keepDraft(photoIndexes: number[] | null) {
    if (!draft) return;
    setBusy(photoIndexes === null ? "文章を更新しています" : "選んだ写真を保存しています");
    setNotice("");
    setNoticeError(false);
    try {
      const saved = await saveKept(draft, photoIndexes);
      setDraft(null);
      setUrl("");
      await reload();
      setFlashId("");
      setHighlightId(saved.record.id);
      setTagAskId(saved.record.id);
      const photoNote =
        photoIndexes === null
          ? "写真は今のままです。"
          : saved.failedPhotos
            ? `写真は${saved.record.photoCount}枚残せました。${saved.failedPhotos}枚は取れませんでした。`
            : saved.record.photoCount
              ? `写真は${saved.record.photoCount}枚残しました。`
              : "写真は残していません。";
      {
        const text = saved.updated ? `${RESAVED_NOTICE}${photoNote}` : `アカウントに保存しました。${photoNote}`;
        setNotice(text);
        showToast(saved.updated ? "更新しました" : "保存しました");
      }
    } catch (error) {
      setNoticeError(true);
      setNotice(error instanceof Error ? error.message : saveErrorMessage(error));
    } finally {
      setBusy("");
    }
  }

  async function moveLocal() {
    setBusy("このブラウザの車を移しています");
    setNotice("");
    setNoticeError(false);
    try {
      const local = await listListings();
      const known = new Set(listings.map((item) => item.id));
      let moved = 0;
      for (const record of local) {
        if (known.has(record.id)) continue;
        const stored = await getPhotos(record.id);
        const photos = stored.flatMap((photo) => {
          const blob = storedPhotoBlob(photo);
          if (!blob) return [];
          return [
            {
              bytes: new Uint8Array(),
              type: blob.type || "image/jpeg",
              caption: photo.caption,
              category: photo.category,
              blob,
            },
          ];
        });
        const ready = await Promise.all(
          photos.map(async (photo) => ({
            bytes: new Uint8Array(await photo.blob.arrayBuffer()),
            type: photo.type,
            caption: photo.caption,
            category: photo.category,
          })),
        );
        await uploadSavedCar(
          { ...record, savedPhotos: record.savedPhotos ?? ready.map((photo) => ({ caption: photo.caption, category: photo.category })) },
          ready,
        );
        await deleteListing(record.id);
        moved += 1;
      }
      setLocalCount(0);
      await reload();
      {
        const text = moved ? `${moved}台をアカウントに移しました。` : "移す車はありませんでした。";
        setNotice(text);
        if (moved) showToast(text);
      }
    } catch (error) {
      setNoticeError(true);
      setNotice(error instanceof Error ? error.message : "移せませんでした。");
    } finally {
      setBusy("");
    }
  }

  async function exportAll() {
    if (!listings.length) {
      setNoticeError(true);
      setNotice("書き出す保存がまだありません。");
      return;
    }
    const blob = await buildBackup(listings, loadRemotePhotos);
    downloadBlob(blob, `nokosu-backup.zip`);
    setNoticeError(false);
    setNotice(`${listings.length}台を書き出しました。このファイルを別のブラウザで読み込めます。`);
  }

  // 保存している車の一覧を、Excelでそのまま開けるCSV（BOM付きUTF-8）で書き出す。写真は含めない
  function exportCsv() {
    if (!listings.length) {
      setNoticeError(true);
      setNotice("書き出す保存がまだありません。");
      return;
    }
    const now = Date.now();
    downloadBlob(new Blob([buildListingsCsv(listings, now)], { type: "text/csv;charset=utf-8" }), csvFilename(now));
    setNoticeError(false);
    setNotice(`${listings.length}台の一覧をCSVで書き出しました。Excelやスプレッドシートで開けます。`);
  }

  async function onImport(file: File | undefined) {
    if (!file) return;
    try {
      const entries = await readBackup(file);
      for (const entry of entries) {
        await uploadSavedCar(entry.record, entry.photos);
      }
      await reload();
      setNoticeError(false);
      setNotice(`${entries.length}台をアカウントに読み込みました。`);
    } catch (error) {
      setNoticeError(true);
      setNotice(error instanceof Error ? error.message : "読み込めませんでした。");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <>
      <SiteHeader />
      <main className={`mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6 sm:py-8 ${libraryMainPadClass(compareIds.length + (selectMode ? 1 : 0))}`}>
        <section className="rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5">
          <label htmlFor="carsensor-url" className="mb-2 block text-sm font-bold">
            中古車の詳細ページURL（カーセンサー・グーネット・カババ・ヤフオク）
          </label>
          <form onSubmit={(event) => event.preventDefault()} className="flex flex-col gap-2 sm:flex-row sm:gap-3">
            <Input
              id="carsensor-url"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="カーセンサー・グーネット・カババ・ヤフオクのURL"
              className="h-11 min-w-0 flex-1 bg-white text-base"
              inputMode="url"
              enterKeyHint="go"
              spellCheck={false}
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              aria-describedby="carsensor-url-help"
            />
            {/* Enter でも押したことになる（type=submit）。押すと読み取り中→チェック。幅は変わらない */}
            <SaveButton
              type="submit"
              onClick={() => save()}
              labels={{ saving: "読み取り中", done: "読み取りました", error: "読み取れません" }}
              className="h-11 shrink-0 items-center justify-center rounded-lg bg-primary px-6 text-sm font-bold text-white outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50"
              data-control="save"
            >
              のこす
            </SaveButton>
          </form>
          <p id="carsensor-url-help" className="text-muted-foreground mt-1.5 text-xs leading-5">アプリの共有で出る「車名＋URL」の文をそのまま貼っても読み取れます。</p>
          <p className="text-muted-foreground mt-3 text-xs leading-relaxed">
            掲載が生きているうちにURLを貼ると、価格・スペック・装備・販売店・写真をメモとして残します。
            {lineReady ? " 公式アプリの共有からLINEの「のこす」へ送ることもできます。" : ""}
          </p>
          <Presence show={Boolean(notice)} variant="fade" appear as="p" className={`mt-3 text-sm font-medium leading-6 ${noticeError ? "text-destructive" : "text-live"}`}>
            {notice}
          </Presence>
          {busy && !draft && (
            <div className="motion-skeleton mt-3 h-16 rounded-xl bg-black/5" aria-hidden />
          )}
          {draft && (
            <PhotoPicker
              listing={draft}
              replacing={listings.some((item) => item.id === draft.id)}
              existing={findSaved(listings, draft.id)}
              busy={busy}
              onKeep={(indexes) => void keepDraft(indexes)}
              onTextOnly={() => void keepDraft(null)}
              onCancel={() => setDraft(null)}
            />
          )}
          {!draft && tagAskId && listings.some((item) => item.id === tagAskId) && (
            <PostSaveTags
              key={tagAskId}
              record={listings.find((item) => item.id === tagAskId)!}
              listings={listings}
              onSaved={(next) => setListings((rows) => rows.map((row) => (row.id === next.id ? next : row)))}
              onClose={() => setTagAskId("")}
            />
          )}
          {!draft && (
            <button
              type="button"
              aria-expanded={bulkOpen}
              className="mt-2 inline-flex min-h-11 items-center text-sm font-bold text-[#7A2E0B] underline underline-offset-4"
              onClick={() => setBulkOpen((v) => !v)}
              data-control="bulk-save-toggle"
            >
              {bulkOpen ? "まとめて保存を閉じる" : "URLをまとめて保存する（10件まで）"}
            </button>
          )}
          {!draft && bulkOpen && <BulkSaveCard savedIds={listings.map((item) => item.id)} onDone={reload} />}
        </section>

        {localCount > 0 && (
          <section className="rounded-xl border bg-card px-4 py-4 shadow-sm sm:px-6">
            <p className="text-sm leading-7">
              このブラウザに、アカウントへまだ移していない車が{localCount}台あります。移すと、他の端末からも見られます。
            </p>
            <Button className="mt-3" disabled={Boolean(busy)} onClick={() => void moveLocal()}>
              {busy || "このブラウザの保存をアカウントに移す"}
            </Button>
          </section>
        )}

        <CheckLogCard />

        <NotifyPrefsCard />

        <div className="flex items-baseline justify-between border-b-2 border-orange pb-2">
          <h2 className="text-lg font-bold">ライブラリ</h2>
          <span className="text-muted-foreground text-xs font-medium"><CountUpStat value={listings.length} className="tabular-nums" />件</span>
        </div>
        {listings.length >= 2 && compareIds.length === 0 && (
          <p className="text-muted-foreground -mt-3 text-xs leading-5" data-library="compare-hint">
            カードの「比べる」に2〜3台チェックすると、支払総額・年式・走行距離・修復歴・掲載日数を表で並べて比べられます。
          </p>
        )}
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2" role="group" aria-label="サイトで絞る">
            <SourceFilterButton active={sourceFilter === "all"} onClick={() => setSourceFilter("all")}>
              すべてのサイト（{counts.all}）
            </SourceFilterButton>
            {(["carsensor", "goonet", "kabaha", "yahoo-auction"] as Source[]).map((source) => (
              <SourceFilterButton
                key={source}
                source={source}
                active={sourceFilter === source}
                onClick={() => setSourceFilter(source)}
              >
                {SOURCE_LABEL[source]}（{counts[source]}）
              </SourceFilterButton>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="車名、店、メモ"
              className="h-9 w-full bg-card sm:w-48"
            />
            <Button
              variant="outline"
              aria-expanded={toolsOpen === "filters"}
              aria-controls="library-filters"
              data-control="toggle-filters"
              className={sort || isExtraActive(extra) ? "border-[#E7692F] text-[#7A2E0B]" : undefined}
              onClick={() => setToolsOpen((open) => (open === "filters" ? "" : "filters"))}
            >
              並べ替え・絞り込み
              {(sort ? 1 : 0) + (isExtraActive(extra) ? 1 : 0) > 0 && (
                <span className="grid size-5 place-items-center rounded-full bg-[#E4682C] text-xs font-bold text-white">{(sort ? 1 : 0) + (isExtraActive(extra) ? 1 : 0)}</span>
              )}
              <ChevronDown className="size-4 transition-transform duration-[var(--motion-dur-short)] ease-[var(--motion-ease-out)] [[aria-expanded=true]>&]:rotate-180" aria-hidden />
            </Button>
            <Button
              variant="outline"
              aria-expanded={toolsOpen === "backup"}
              aria-controls="library-backup"
              data-control="toggle-backup"
              onClick={() => setToolsOpen((open) => (open === "backup" ? "" : "backup"))}
            >
              書き出し・読み込み
              <ChevronDown className="size-4 transition-transform duration-[var(--motion-dur-short)] ease-[var(--motion-ease-out)] [[aria-expanded=true]>&]:rotate-180" aria-hidden />
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept=".zip,application/zip"
              className="hidden"
              onChange={(event) => void onImport(event.target.files?.[0])}
            />
          </div>
          <Collapse open={toolsOpen === "backup"} id="library-backup">
            <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-3">
              <p className="text-muted-foreground w-full text-xs leading-5">保存した車と写真を1つのファイルにまとめます。別のブラウザで読み込めます。</p>
              <Button variant="outline" onClick={() => void exportAll()}>
                バックアップを書き出す
              </Button>
              <Button variant="outline" onClick={() => fileRef.current?.click()}>
                バックアップを読み込む
              </Button>
              <div className="w-full border-t pt-2" data-backup="csv">
                <p className="text-muted-foreground text-xs leading-5">車の一覧（価格・状態・年式・走行距離・メモ・URLなど）を表にして手元に残します。Excelで文字化けせずに開けます（写真は含みません）。</p>
                <Button variant="outline" className="mt-2" data-control="export-csv" onClick={exportCsv}>
                  一覧をCSVで書き出す
                </Button>
              </div>
              <DeleteAllCard
                count={listings.length}
                onDeleted={(deleted) => {
                  setListings([]);
                  setCompareIds([]);
                  setLocalCount(0);
                  exitSelect();
                  setNoticeError(false);
                  setNotice(`保存データを削除しました（${deleted}台）。`);
                }}
              />
            </div>
          </Collapse>
          <Collapse open={toolsOpen === "filters"} id="library-filters">
          <div className="grid grid-cols-2 gap-2 p-0.5 sm:grid-cols-[1fr_1fr_auto]" aria-label="並べ替えと絞り込み">
            <label className="flex min-w-0 flex-col gap-1">
              <span className="text-muted-foreground text-xs font-bold">並べ替え</span>
              <select
                data-control="sort"
                value={presetIdOf(sort)}
                onChange={(event) => {
                  const preset = SORT_PRESETS.find((item) => item.id === event.target.value);
                  setSort(preset && preset.id !== "saved-desc" ? preset.sort : null);
                }}
                className={`h-10 w-full min-w-0 rounded-lg border bg-card px-2 text-sm font-bold ${sort ? "border-[#E7692F] text-[#7A2E0B]" : "border-border"}`}
              >
                {SORT_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex min-w-0 flex-col gap-1">
              <span className="text-muted-foreground text-xs font-bold">メーカー</span>
              <select
                data-control="maker"
                value={extra.maker}
                onChange={(event) => setExtra((current) => ({ ...current, maker: event.target.value }))}
                className={`h-10 w-full min-w-0 rounded-lg border bg-card px-2 text-sm font-bold ${extra.maker ? "border-[#E7692F] text-[#7A2E0B]" : "border-border"}`}
              >
                <option value="">すべてのメーカー</option>
                {makers.map((item) => (
                  <option key={item.maker} value={item.maker}>
                    {item.maker}（{item.count}）
                  </option>
                ))}
              </select>
            </label>
            <div className="col-span-2 flex flex-wrap items-center gap-2 sm:col-span-1 sm:self-end">
              <div className="grid grid-cols-3 overflow-hidden rounded-lg border border-border shadow-sm" role="group" aria-label="掲載の状態">
                {([
                  ["all", "すべて"],
                  ["live", "掲載中"],
                  ["ended", "掲載終了"],
                ] as [AvailabilityFilter, string][]).map(([value, label], index) => {
                  const active = extra.availability === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={active}
                      data-availability={value}
                      onClick={() => setExtra((current) => ({ ...current, availability: value }))}
                      className={`h-10 px-3 text-sm font-bold ${index ? "border-l border-border" : ""} ${active ? "bg-[#E7692F] text-white" : "bg-card text-muted-foreground"}`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                aria-pressed={extra.favoritesOnly}
                data-control="favorites"
                onClick={() => setExtra((current) => ({ ...current, favoritesOnly: !current.favoritesOnly }))}
                className={`inline-flex h-10 items-center gap-1 rounded-lg border px-3 text-sm font-bold ${extra.favoritesOnly ? "border-orange bg-orange text-white" : "border-border bg-card text-muted-foreground"}`}
              >
                <HeartIcon filled={extra.favoritesOnly} color={extra.favoritesOnly ? "#FFFFFF" : undefined} className="size-4" />
                お気に入り（<CountUpStat value={favoriteCount} className="tabular-nums" />）
              </button>
            </div>
            {/* 価格帯・年式・走行距離（万円・年・万kmで入力） */}
            <div className="col-span-2 grid grid-cols-2 gap-2 sm:col-span-3 sm:grid-cols-3" data-library="range-filters">
              <label className="flex min-w-0 flex-col gap-1">
                <span className="text-muted-foreground text-xs font-bold">支払総額（万円）</span>
                <span className="flex items-center gap-1">
                  <input
                    inputMode="decimal"
                    placeholder="下限"
                    aria-label="支払総額の下限（万円）"
                    className="border-border h-10 min-w-0 flex-1 rounded-lg border bg-card px-2 text-sm"
                    defaultValue={extra.priceMinYen != null ? String(extra.priceMinYen / 10_000) : ""}
                    key={`pmin-${extra.priceMinYen ?? "x"}`}
                    onBlur={(event) => setExtra((c) => ({ ...c, priceMinYen: manYenToYen(event.target.value) }))}
                  />
                  <span className="text-muted-foreground text-xs">〜</span>
                  <input
                    inputMode="decimal"
                    placeholder="上限"
                    aria-label="支払総額の上限（万円）"
                    className="border-border h-10 min-w-0 flex-1 rounded-lg border bg-card px-2 text-sm"
                    defaultValue={extra.priceMaxYen != null ? String(extra.priceMaxYen / 10_000) : ""}
                    key={`pmax-${extra.priceMaxYen ?? "x"}`}
                    onBlur={(event) => setExtra((c) => ({ ...c, priceMaxYen: manYenToYen(event.target.value) }))}
                  />
                </span>
              </label>
              <label className="flex min-w-0 flex-col gap-1">
                <span className="text-muted-foreground text-xs font-bold">年式（西暦）</span>
                <span className="flex items-center gap-1">
                  <input
                    inputMode="numeric"
                    placeholder="から"
                    aria-label="年式の下限"
                    className="border-border h-10 min-w-0 flex-1 rounded-lg border bg-card px-2 text-sm"
                    defaultValue={extra.yearMin ?? ""}
                    key={`ymin-${extra.yearMin ?? "x"}`}
                    onBlur={(event) => setExtra((c) => ({ ...c, yearMin: parseFilterNumber(event.target.value) }))}
                  />
                  <span className="text-muted-foreground text-xs">〜</span>
                  <input
                    inputMode="numeric"
                    placeholder="まで"
                    aria-label="年式の上限"
                    className="border-border h-10 min-w-0 flex-1 rounded-lg border bg-card px-2 text-sm"
                    defaultValue={extra.yearMax ?? ""}
                    key={`ymax-${extra.yearMax ?? "x"}`}
                    onBlur={(event) => setExtra((c) => ({ ...c, yearMax: parseFilterNumber(event.target.value) }))}
                  />
                </span>
              </label>
              <label className="flex min-w-0 flex-col gap-1">
                <span className="text-muted-foreground text-xs font-bold">走行距離（万km）</span>
                <span className="flex items-center gap-1">
                  <input
                    inputMode="decimal"
                    placeholder="から"
                    aria-label="走行距離の下限（万km）"
                    className="border-border h-10 min-w-0 flex-1 rounded-lg border bg-card px-2 text-sm"
                    defaultValue={extra.distanceMinKm != null ? String(extra.distanceMinKm / 10_000) : ""}
                    key={`dmin-${extra.distanceMinKm ?? "x"}`}
                    onBlur={(event) => {
                      const n = parseFilterNumber(event.target.value);
                      setExtra((c) => ({ ...c, distanceMinKm: n == null ? null : Math.round(n * 10_000) }));
                    }}
                  />
                  <span className="text-muted-foreground text-xs">〜</span>
                  <input
                    inputMode="decimal"
                    placeholder="まで"
                    aria-label="走行距離の上限（万km）"
                    className="border-border h-10 min-w-0 flex-1 rounded-lg border bg-card px-2 text-sm"
                    defaultValue={extra.distanceMaxKm != null ? String(extra.distanceMaxKm / 10_000) : ""}
                    key={`dmax-${extra.distanceMaxKm ?? "x"}`}
                    onBlur={(event) => {
                      const n = parseFilterNumber(event.target.value);
                      setExtra((c) => ({ ...c, distanceMaxKm: n == null ? null : Math.round(n * 10_000) }));
                    }}
                  />
                </span>
              </label>
            </div>
          </div>
          </Collapse>
          {isExtraActive(extra) && (
            <p className="text-muted-foreground flex items-center gap-2 text-xs">
              {visible.length}台を表示中
              <button type="button" className="font-bold text-[#7A2E0B] underline" onClick={() => setExtra(NO_EXTRA_FILTER)}>
                絞り込みを解除する
              </button>
            </p>
          )}
        </div>

        {!ready ? (
          // 読み込み中も一覧ぶんの高さを取っておく（下のLINE通知などが先に出て、あとで押し下げられるズレ＝CLSを防ぐ）
          <div className="min-h-[100svh]" aria-busy="true">
            <p className="text-muted-foreground mb-3 text-sm">保存を読み込んでいます</p>
            <div className="space-y-3" aria-hidden>
              {[0, 1, 2].map((i) => (
                <div key={i} className="motion-skeleton h-56 rounded-2xl border bg-black/5" />
              ))}
            </div>
          </div>
        ) : listings.length === 0 ? (
          <EmptyLibrary />
        ) : visible.length === 0 ? (
          <EmptyResults
            total={listings.length}
            labels={activeFilterLabels(query, sourceFilter, extra)}
            hasQuery={Boolean(query.trim())}
            onClearQuery={() => setQuery("")}
            onClearAll={() => {
              setQuery("");
              setSourceFilter("all");
              setExtra(NO_EXTRA_FILTER);
            }}
          />
        ) : (
          <div ref={listTopRef} className="motion-crossfade min-w-0 scroll-mt-3" data-library="paged">
          {savings && (
            <p className="mb-3 rounded-xl border px-4 py-2.5 text-sm font-bold leading-6" style={{ borderColor: "#F0C8AE", color: "#7A2E0B" }} data-library="savings">
              {savings.label}
            </p>
          )}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2" data-library="page-info">
            <p className="text-sm" aria-live="polite">
              <span className="font-bold tabular-nums">{paged.total}</span>台中{" "}
              <span className="font-bold tabular-nums">{paged.from}〜{paged.to}</span>台を表示
            </p>
            <button
              type="button"
              data-control="bulk-select"
              aria-pressed={selectMode}
              onClick={() => (selectMode ? exitSelect() : setSelectMode(true))}
              className={`h-11 rounded-lg border px-3 text-sm font-bold ${selectMode ? "border-[#E7692F] bg-[#E7692F] text-white" : "border-border bg-card text-[#7A2E0B]"}`}
            >
              {selectMode ? "選ぶのをやめる" : "まとめて選ぶ"}
            </button>
            {!selectMode && (
              <Link href="/visit" className="inline-flex h-11 items-center rounded-lg border border-border bg-card px-3 text-sm font-bold text-[#7A2E0B]" data-control="visit-plan-link">
                見に行く順番
              </Link>
            )}
            {selectMode && (
              <button
                type="button"
                data-control="bulk-all"
                onClick={() => setSelectedIds((current) => toggleAll(current, paged.items.map((item) => item.id)))}
                className="h-11 rounded-lg border border-border bg-card px-3 text-sm font-bold"
              >
                このページをすべて選ぶ
              </button>
            )}
            <div className="flex rounded-lg border border-border bg-card p-0.5" role="group" aria-label="一覧の見た目" data-control="library-view">
              {([
                ["card", "カード"],
                ["compact", "コンパクト"],
              ] as const).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={view === id}
                  onClick={() => {
                    setView(id);
                    writeLibraryView(localStorage, id);
                  }}
                  className={`h-10 min-w-11 rounded-md px-3 text-xs font-bold ${view === id ? "bg-[#E7692F] text-white" : "text-muted-foreground"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2 text-sm">
              <span className="text-muted-foreground text-xs font-bold">表示件数</span>
              <select
                data-control="page-size"
                value={pageSize}
                onChange={(event) => changePageSize(parsePageSize(event.target.value))}
                className="h-11 rounded-lg border border-border bg-card px-3 text-sm font-bold"
              >
                {PAGE_SIZES.map((size) => (
                  <option key={size} value={size}>
                    {size}件
                  </option>
                ))}
              </select>
            </label>
          </div>
          {(() => {
            const cards = paged.items.map((listing) => {
              const heading = vehicleHeading(listing);
              const change = priceChange(listing);
              const info = cardInfo(listing);
              const base = listing.totalPrice && listing.basePrice && listing.basePrice !== listing.totalPrice ? listing.basePrice : "";
              const ended = listing.availability === "ended";
              const endInfo = endSummary(listing);
              const status = ended
                ? ENDED_KEPT_LABEL
                : change.kind === "same"
                  ? listing.availability === "live"
                    ? "掲載中"
                    : "未確認"
                  : change.label;
              return (
              <li
                key={listing.id}
                data-flip-id={listing.id}
                className={`motion-card-lift min-w-0 rounded-2xl border bg-card shadow-sm ${compact ? "grid grid-cols-[6.5rem_minmax(0,1fr)] sm:grid-cols-[8rem_minmax(0,1fr)]" : ""} ${listing.watchStatus === "passed" ? "opacity-60" : ""} ${flashId.startsWith(`${listing.id}:`) ? "motion-flash" : highlightId === listing.id ? "motion-highlight" : ""}`}
              >
                <div className={`relative overflow-hidden ${compact ? "row-span-2 rounded-l-2xl" : "rounded-t-2xl"}`}>
                  <FavoriteButton id={listing.id} favorite={Boolean(listing.favorite)} onToggle={() => void toggleFavorite(listing.id)} />
                  <Link
                    href={`/listings/${listing.id}`}
                    className="motion-photo-hover block"
                    transitionTypes={[NAV_FORWARD]}
                    onClick={() => {
                      rememberListing(listing);
                      rememberPhotoOrigin(listing.id, "photo");
                    }}
                  >
                    <SharedElement name={vtName("photo", listing.id)}>
                    <div className={`motion-photo-zoom bg-muted w-full overflow-hidden ${compact ? "aspect-square h-full" : "aspect-[16/10]"}`} data-card-photo={listing.id}>
                      {listing.photoCount > 0 ? (
                        <ArchiveImage src={photoSrc(listing.id, 0, listing.updatedAt)} alt={`${listing.title}の写真`} className="size-full object-cover" />
                      ) : (
                        <div className="text-muted-foreground grid size-full place-items-center text-xs">写真なし</div>
                      )}
                    </div>
                    </SharedElement>
                  </Link>
                </div>
                <Link href={`/listings/${listing.id}`} transitionTypes={[NAV_FORWARD]} onClick={() => rememberListing(listing)} className={`block min-w-0 ${compact ? "border-l-2 border-l-[#E4682C] p-2.5 pb-0" : "border-t-2 border-t-[#E4682C] p-3 pb-1 sm:p-4 sm:pb-1"}`}>
                  {heading.maker && <p className="text-muted-foreground text-xs font-medium tracking-wide">{heading.maker}</p>}
                  <h2 className={`break-words font-bold leading-snug ${compact ? "line-clamp-1 text-[15px]" : "line-clamp-2 text-[17px]"}`}>{heading.heading || displayName(listing)}</h2>
                  {endInfo ? (
                    <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1" data-card="ended-summary">
                      <p className="flex items-baseline gap-1 leading-none">
                        <span className="text-[13px] font-bold" style={{ color: "#57534E" }} data-card="final-label">{endInfo.priceLabel}</span>
                        <PriceNumber display={endInfo.price} className="text-[26px] font-extrabold tabular-nums text-[#E4682C]" data-card="total" />
                        {showsMan(endInfo.price) && <span className="text-sm font-bold">万円</span>}
                      </p>
                      <p className="text-[15px] font-bold text-black" data-card="ended-date">{endInfo.dateLabel}</p>
                    </div>
                  ) : (
                  <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                    <p className="flex items-baseline gap-1 leading-none">
                      <span className={`text-muted-foreground font-bold ${sourceOf(listing) === "yahoo-auction" && !ended ? "text-[15px]" : "text-xs"}`}>{sourceOf(listing) === "yahoo-auction" && !ended ? "現在の" : ""}支払総額</span>
                      <PriceNumber display={listing.totalPrice || listing.basePrice} className="text-[26px] font-extrabold tabular-nums text-[#E4682C]" data-card="total" />
                      {showsMan(listing.totalPrice || listing.basePrice) && <span className="text-sm font-bold">万円</span>}
                    </p>
                    {base && !compact && (
                      <p className="text-muted-foreground text-[15px]">{sourceOf(listing) === "yahoo-auction" && !ended ? "現在の" : ""}車体価格 <span className="font-medium tabular-nums text-foreground">{base}</span></p>
                    )}
                  </div>
                  )}
                  {!compact && <div className="mt-2.5"><SpecChips info={info} /></div>}
                  <div className="mt-1.5"><PriceDropBadgeView record={listing} /></div>
                  <p className="mt-2.5 flex flex-wrap items-center gap-x-1 gap-y-1 text-xs">
                    <span className="mr-1 inline-flex"><SourceBadge record={listing} /></span>
                    <span className={`${ended ? "font-bold text-black" : status === "掲載中" ? "font-bold text-live" : change.kind === "down" ? "text-live font-bold" : "text-muted-foreground"} ${!ended && change.kind === "down" ? "motion-pop inline-block" : ""}`} data-card="status">{status}</span>
                    <span className="text-muted-foreground"> ・ {watchLabel(listing.watchStatus)}</span>
                    {info.region && <span className="text-muted-foreground"> ・ {info.region}</span>}
                    {listing.watchStatus === "bought" && <StatusBadge tone="notice" className="ml-1" data-card="my-car">マイカー</StatusBadge>}
                    {!ended && (() => {
                      const left = inspectionMonthsLeft(listing);
                      return left != null && left <= 6 ? (
                        <StatusBadge tone={left <= 3 ? "warn" : "neutral"} className="ml-1" data-card="inspection-left">{inspectionLeftLabel(left)}</StatusBadge>
                      ) : null;
                    })()}
                    <StarRatingView rating={listing.rating} className="ml-1" />
                    <ListingAgeBadge record={listing} className="ml-1" />
                  </p>
                </Link>
                <div className={`flex justify-end px-2 pb-1.5 sm:px-3 ${compact ? "border-l-2 border-l-[#E4682C]" : ""}`}>
                  {selectMode ? (
                    <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-2.5 text-sm font-bold text-[#7A2E0B]" data-card="bulk-pick">
                      <input type="checkbox" className="size-5" checked={selectedIds.includes(listing.id)} onChange={() => setSelectedIds((current) => toggleSelected(current, listing.id))} />
                      選ぶ
                    </label>
                  ) : (
                  <label className="flex min-h-10 cursor-pointer items-center gap-1 rounded-md px-2.5 text-xs font-medium text-muted-foreground">
                    <input type="checkbox" className="size-3.5" checked={compareIds.includes(listing.id)} onChange={() => toggleCompare(listing.id)} />
                    比べる
                  </label>
                  )}
                </div>
              </li>
              );
            });
            // 最初の表示は上から順に時間差で出す（最初の10件まで）。ページを切り替えた後は中身ごとクロスフェード
            return (
              <div ref={flipRef} className="min-w-0">
                {introDone ? (
                  <ul key={`page-${paged.page}`} className={`motion-crossfade min-w-0 ${compact ? "space-y-2" : "space-y-3"}`} data-library="cards" data-view={view}>
                    {cards}
                  </ul>
                ) : (
                  <Stagger as="ul" skip={3} className={`min-w-0 ${compact ? "space-y-2" : "space-y-3"}`}>
                    {cards}
                  </Stagger>
                )}
              </div>
            );
          })()}
          <LibraryPager page={paged.page} totalPages={paged.totalPages} onChange={goToPage} />
          </div>
        )}

        <NotifySettingCard />

        <AddToHomeGuide appName="のこす" variant="app" />

        <LineAddCard />

        <footer className="text-muted-foreground border-t pt-5 text-xs leading-6">
          のこすは各掲載サイトとは関係のない個人用のメモです。掲載の文章と写真の権利は販売店・出品者と各サイトにあります。保存した車はこのアカウントに残るので、同じメールアドレスで別の端末からも見られます。掲載が続いているかと価格は、毎朝7時ごろに自動で確認します。値下げとアップは一覧に出ます。LINEとつないでいると、お気に入りに入れた車の値下げや掲載終了をLINEでもお知らせします（1日1通まで）。
          <nav className="mt-2 flex flex-wrap gap-x-4" aria-label="案内">
            <Link href="/faq" className="inline-flex min-h-10 items-center font-bold underline underline-offset-4" style={{ color: "#7A2E0B" }} data-control="faq-link">よくある質問・料金と保存について</Link>
            <Link href="/contact" className="inline-flex min-h-10 items-center underline underline-offset-4">お問い合わせ</Link>
            <Link href="/privacy" className="inline-flex min-h-10 items-center underline underline-offset-4">プライバシーポリシー</Link>
            <Link href="/terms" className="inline-flex min-h-10 items-center underline underline-offset-4">利用規約</Link>
          </nav>
        </footer>
      </main>

      {ready && <FirstRunTourLauncher site="nokosu" />}

      {selectMode && (
        <div className={BOTTOM_BAR_CLASS} style={{ background: BOTTOM_BAR_BG, borderColor: "#F0C8AE" }} data-library="bulk-bar">
          <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-bold" aria-live="polite">{selectedIds.length}台を選択中</p>
            <div className="flex gap-2">
              <Button variant="outline" disabled={!selectedIds.length || bulkBusy} onClick={() => void bulkPass()}>
                見送りにする
              </Button>
              <Button disabled={!selectedIds.length || bulkBusy} onClick={() => void bulkDelete()} variant="destructive">
                削除する
              </Button>
            </div>
          </div>
        </div>
      )}
      {!selectMode && compareIds.length > 0 && (
        <div className={BOTTOM_BAR_CLASS} style={{ background: BOTTOM_BAR_BG, borderColor: "#F0C8AE" }} data-library="compare-bar">
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
            <p className="text-sm">
              {compareIds.length}台を選択中
              <span className="text-muted-foreground block text-xs">{compareIds.length >= 2 ? "スペックを表で比べられます" : "もう1台選ぶと比べられます（3台まで）"}</span>
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  writeCompare([]);
                  setCompareIds([]);
                }}
              >
                選ぶのをやめる
              </Button>
              {compareIds.length >= 2 ? (
                <Button nativeButton={false} render={<Link href="/compare" />}>並べて見る</Button>
              ) : (
                <Button disabled>並べて見る</Button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function SourceFilterButton({
  active,
  onClick,
  source,
  children,
}: {
  active: boolean;
  onClick: () => void;
  source?: Source;
  children: React.ReactNode;
}) {
  const activeTone = source ? SOURCE_BADGE_CLASS[source] : "border-[#4B5563] bg-[#4B5563] text-white";
  const tone = active ? activeTone : "border-border bg-card text-muted-foreground";
  return (
    <button
      type="button"
      aria-pressed={active}
      data-source-filter={source ?? "all"}
      onClick={onClick}
      className={`shrink-0 rounded-full border px-3 py-1.5 text-sm font-bold ${tone}`}
    >
      {children}
    </button>
  );
}

function EmptyLibrary() {
  return (
    <div className="rounded-2xl border border-dashed bg-card px-5 py-7 text-left shadow-sm" style={{ borderColor: "#E4682C" }} data-library="empty">
      <p className="text-base font-bold text-foreground">最初の1台を残してみましょう</p>
      <p className="text-muted-foreground mt-1 text-xs leading-6">
        カーセンサー・グーネット・カババ・ヤフオクの気になる車を保存できます。
      </p>
      <ol className="mt-4 space-y-2.5 text-sm leading-6">
        <li className="flex gap-2.5">
          <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-xs font-bold text-white" style={{ background: "#E4682C" }}>1</span>
          <span>上の入力欄に車の詳細ページURLを貼って「掲載を残す」を押す</span>
        </li>
        <li className="flex gap-2.5">
          <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-xs font-bold text-white" style={{ background: "#E4682C" }}>2</span>
          <span>スマホなら、中古車サイトの共有ボタンから公式LINE「のこす」に送るだけでも保存できます</span>
        </li>
      </ol>
      <button
        type="button"
        className="mt-4 inline-flex h-11 items-center rounded-full px-5 text-sm font-bold text-white"
        style={{ background: "#E4682C" }}
        data-library="empty-focus-url"
        onClick={() => {
          const input = document.getElementById("carsensor-url");
          input?.scrollIntoView({ block: "center" });
          input?.focus({ preventScroll: true });
        }}
      >
        URLを貼る欄へ移る
      </button>
    </div>
  );
}

// 絞り込みで0件のとき：何がかかっているかと、外すボタン
function EmptyResults({
  total,
  labels,
  hasQuery,
  onClearQuery,
  onClearAll,
}: {
  total: number;
  labels: string[];
  hasQuery: boolean;
  onClearQuery: () => void;
  onClearAll: () => void;
}) {
  return (
    <div className="rounded-xl border border-dashed bg-card px-5 py-7 text-center text-sm leading-7" data-library="empty-results">
      <p className="font-bold">条件に合う車はありません</p>
      <p className="text-muted-foreground text-xs leading-6">
        保存している{total}台のうち、いまの条件{labels.length ? `（${labels.join("・")}）` : ""}に合う車がありません。
      </p>
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        {hasQuery && labels.length > 1 && (
          <button type="button" className="h-11 rounded-full border border-border bg-card px-4 text-sm font-bold text-[#7A2E0B]" onClick={onClearQuery}>
            検索の言葉だけ消す
          </button>
        )}
        <button type="button" className="h-11 rounded-full px-4 text-sm font-bold text-white" style={{ background: "#E4682C" }} onClick={onClearAll}>
          条件をすべて外す
        </button>
      </div>
    </div>
  );
}

function HeartIcon({ filled, className, color }: { filled: boolean; className?: string; color?: string }) {
  const tone = color ?? "#E7692F";
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className} fill={filled ? tone : "none"} stroke={filled ? tone : "currentColor"} strokeWidth={2} strokeLinejoin="round">
      <path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 7.9 3.6 4.5 7 4.5c2 0 3.3 1.1 5 3 1.7-1.9 3-3 5-3 3.4 0 5.6 3.4 4.3 6.8-1.8 4.6-9.3 9.2-9.3 9.2z" />
    </svg>
  );
}

// ♡ボタン。お気に入りに入れた時だけポンと弾む（usePop）
function CountUpStat({ value, className }: { value: number; className?: string }) {
  const shown = useCountUp(value, { duration: 600, animateInitial: true });
  return <span className={className}>{Math.round(shown)}</span>;
}

function FavoriteButton({ id, favorite, onToggle }: { id: string; favorite: boolean; onToggle: () => void }) {
  const [popRef, pop] = usePop<HTMLButtonElement>();
  return (
    <button
      ref={popRef}
      type="button"
      aria-pressed={favorite}
      aria-label={favorite ? "お気に入りから外す" : "お気に入りに入れる"}
      data-favorite={id}
      onClick={() => {
        if (!favorite) pop();
        onToggle();
      }}
      className="absolute top-2 right-2 z-10 grid size-10 place-items-center rounded-full bg-white/95 text-[#6B6560] shadow-md"
    >
      <HeartIcon filled={favorite} className="size-5" />
    </button>
  );
}
