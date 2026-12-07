import { SOURCE_LABEL, sourceOf, type Source } from "@/lib/sites";
import { distanceKm, totalYen } from "@/lib/library-sort";
import { yearNumber } from "@/lib/format";
import type { ArchiveRecord, WatchStatus } from "@/lib/types";

export type StatusFilter = "all" | WatchStatus | "ended";
export type SourceFilter = "all" | Source;

export function matchesStatus(listing: ArchiveRecord, filter: StatusFilter): boolean {
  if (filter === "all") return true;
  if (filter === "ended") return listing.availability === "ended";
  return listing.watchStatus === filter;
}

export function matchesQuery(listing: ArchiveRecord, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  const haystack = [
    listing.title,
    listing.maker,
    listing.model,
    listing.shopName,
    listing.memo,
    listing.color,
    listing.totalPrice,
    ...(listing.memoEntries ?? []).map((entry) => entry.text),
    ...((listing as { tags?: string[] }).tags ?? []),
  ]
    .join(" ")
    .toLowerCase();
  return haystack.includes(needle);
}

// 状態タブ・検索で絞ったあとの、サイト別の件数
export function sourceCounts(
  listings: ArchiveRecord[],
  filter: StatusFilter,
  query: string,
): Record<SourceFilter, number> {
  const counts: Record<SourceFilter, number> = { all: 0, carsensor: 0, goonet: 0, kabaha: 0, "yahoo-auction": 0 };
  for (const listing of listings) {
    if (!matchesStatus(listing, filter) || !matchesQuery(listing, query)) continue;
    counts.all += 1;
    counts[sourceOf(listing)] += 1;
  }
  return counts;
}

export function filterListings(
  listings: ArchiveRecord[],
  filter: StatusFilter,
  source: SourceFilter,
  query: string,
): ArchiveRecord[] {
  return listings.filter(
    (listing) =>
      matchesStatus(listing, filter) &&
      (source === "all" || sourceOf(listing) === source) &&
      matchesQuery(listing, query),
  );
}

export type AvailabilityFilter = "all" | "live" | "ended";

export type ExtraFilter = {
  maker: string; // "" はすべて
  availability: AvailabilityFilter;
  favoritesOnly: boolean;
  /** 支払総額の下限・上限（円）。null は指定なし */
  priceMinYen: number | null;
  priceMaxYen: number | null;
  /** 年式の下限・上限（西暦）。null は指定なし */
  yearMin: number | null;
  yearMax: number | null;
  /** 走行距離の下限・上限（km）。null は指定なし */
  distanceMinKm: number | null;
  distanceMaxKm: number | null;
};

export const NO_EXTRA_FILTER: ExtraFilter = {
  maker: "",
  availability: "all",
  favoritesOnly: false,
  priceMinYen: null,
  priceMaxYen: null,
  yearMin: null,
  yearMax: null,
  distanceMinKm: null,
  distanceMaxKm: null,
};

/** 入力欄の数字を円・年・km に直す。空や不正は null */
export function parseFilterNumber(raw: string): number | null {
  const text = raw.trim().replace(/,/g, "");
  if (!text) return null;
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
}

/** 万円の入力を円にする（例: "220" → 2_200_000） */
export function manYenToYen(raw: string): number | null {
  const n = parseFilterNumber(raw);
  return n == null ? null : Math.round(n * 10_000);
}

export function makerOf(listing: Pick<ArchiveRecord, "maker">): string {
  return (listing.maker || "").trim();
}

// 一覧にあるメーカー（件数の多い順、同数は名前順）
export function makerOptions(listings: ArchiveRecord[]): { maker: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const listing of listings) {
    const maker = makerOf(listing);
    if (maker) counts.set(maker, (counts.get(maker) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([maker, count]) => ({ maker, count }))
    .sort((a, b) => b.count - a.count || a.maker.localeCompare(b.maker, "ja"));
}

export function matchesExtra(listing: ArchiveRecord, extra: ExtraFilter): boolean {
  if (extra.maker && makerOf(listing) !== extra.maker) return false;
  if (extra.availability === "ended" && listing.availability !== "ended") return false;
  if (extra.availability === "live" && listing.availability === "ended") return false;
  if (extra.favoritesOnly && !listing.favorite) return false;
  const yen = totalYen(listing);
  if (extra.priceMinYen != null && (yen == null || yen < extra.priceMinYen)) return false;
  if (extra.priceMaxYen != null && (yen == null || yen > extra.priceMaxYen)) return false;
  const year = yearNumber(listing);
  if (extra.yearMin != null && (year == null || year < extra.yearMin)) return false;
  if (extra.yearMax != null && (year == null || year > extra.yearMax)) return false;
  const km = distanceKm(listing);
  if (extra.distanceMinKm != null && (km == null || km < extra.distanceMinKm)) return false;
  if (extra.distanceMaxKm != null && (km == null || km > extra.distanceMaxKm)) return false;
  return true;
}

export function isExtraActive(extra: ExtraFilter): boolean {
  return (
    Boolean(extra.maker) ||
    extra.availability !== "all" ||
    extra.favoritesOnly ||
    extra.priceMinYen != null ||
    extra.priceMaxYen != null ||
    extra.yearMin != null ||
    extra.yearMax != null ||
    extra.distanceMinKm != null ||
    extra.distanceMaxKm != null
  );
}

/** いまかかっている条件を短い言葉で（0件のときに何を外せばいいか見せる） */
export function activeFilterLabels(query: string, sourceFilter: SourceFilter, extra: ExtraFilter): string[] {
  const out: string[] = [];
  if (query.trim()) out.push(`検索「${query.trim().slice(0, 20)}」`);
  if (sourceFilter !== "all") out.push(SOURCE_LABEL[sourceFilter]);
  if (extra.maker) out.push(extra.maker);
  if (extra.availability === "live") out.push("掲載中だけ");
  if (extra.availability === "ended") out.push("掲載終了だけ");
  if (extra.favoritesOnly) out.push("お気に入りだけ");
  if (extra.priceMinYen != null || extra.priceMaxYen != null) out.push("支払総額");
  if (extra.yearMin != null || extra.yearMax != null) out.push("年式");
  if (extra.distanceMinKm != null || extra.distanceMaxKm != null) out.push("走行距離");
  return out;
}
