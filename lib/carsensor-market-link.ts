// カーセンサー相場ページへのリンクURL組み立てと、掲載HTMLからのコード抽出。
// 取得・スクレイピングの新規リクエストはしない。
import { sameModelKey } from "@/lib/same-model-market";
import type { ArchiveRecord, ParsedListing } from "@/lib/types";

export type CarsensorMarketLinkInput = Pick<
  ArchiveRecord,
  "maker" | "model" | "title" | "sourceUrl" | "csMakerCode" | "csModelCode"
>;

export type CarsensorModelCodes = {
  csMakerCode: string;
  csModelCode: string;
};

// メーカーは2〜3英字、車種は2〜6英数字。URLに入れる前に検証する。
const MAKER_CODE_RE = /^[A-Z]{2,3}$/;
const MODEL_CODE_RE = /^[0-9A-Z]{2,6}$/;

export function normalizeCarsensorModelCodes(
  makerCode: unknown,
  modelCode: unknown,
): CarsensorModelCodes | null {
  if (typeof makerCode !== "string" || typeof modelCode !== "string") return null;
  const csMakerCode = makerCode.trim().toUpperCase();
  const csModelCode = modelCode.trim().toUpperCase();
  if (!MAKER_CODE_RE.test(csMakerCode) || !MODEL_CODE_RE.test(csModelCode)) return null;
  return { csMakerCode, csModelCode };
}

export function carsensorCodesFrom(
  input: { csMakerCode?: string; csModelCode?: string } | null | undefined,
): CarsensorModelCodes | null {
  return normalizeCarsensorModelCodes(input?.csMakerCode, input?.csModelCode);
}

// 新しいコードがあればそれを使い、無ければ以前の保存分を残す（毎日チェックでの穴埋め用）。
export function carsensorCodesForRecord(
  listing?: Pick<ParsedListing, "csMakerCode" | "csModelCode"> | null,
  previous?: Pick<ArchiveRecord, "csMakerCode" | "csModelCode"> | null,
): CarsensorModelCodes | null {
  return carsensorCodesFrom(listing) ?? carsensorCodesFrom(previous);
}

/**
 * すでに取得済みの掲載ページHTMLから、メーカー・車種コードを取る。
 * この車の相場リンク（/usedcar/souba/XX_SYYY/）を優先し、
 * それが無いときは /usedcar/bXX/sYYY/ の出現が多い組を使う。
 */
export function extractCarsensorModelCodes(html: string): CarsensorModelCodes | null {
  if (!html) return null;
  for (const match of html.matchAll(/\/usedcar\/souba\/([A-Za-z]{2,3})_S([0-9A-Za-z]{2,6})(?=[/?#"]|$)/gi)) {
    const codes = normalizeCarsensorModelCodes(match[1], match[2]);
    if (codes) return codes;
  }

  const counts = new Map<string, { n: number; codes: CarsensorModelCodes }>();
  for (const match of html.matchAll(/\/usedcar\/b([A-Za-z]{2,3})\/s([0-9A-Za-z]{2,6})(?=[/?#"]|$)/gi)) {
    const codes = normalizeCarsensorModelCodes(match[1], match[2]);
    if (!codes) continue;
    const key = `${codes.csMakerCode}/${codes.csModelCode}`;
    const prev = counts.get(key);
    if (prev) prev.n += 1;
    else counts.set(key, { n: 1, codes });
  }
  if (counts.size === 0) return null;
  if (counts.size === 1) return [...counts.values()][0].codes;

  let best: { n: number; codes: CarsensorModelCodes } | null = null;
  for (const item of counts.values()) {
    if (!best || item.n > best.n) best = item;
  }
  if (!best) return null;
  const ties = [...counts.values()].filter((item) => item.n === best.n);
  // 関連車種リンクが同じ回数だけあるときは推測しない。相場リンクか、明らかに多い組だけ採用。
  if (ties.length !== 1 || best.n < 2) return null;
  return best.codes;
}

export function carsensorSoubaUrl(codes: CarsensorModelCodes): string {
  return `https://www.carsensor.net/usedcar/b${codes.csMakerCode}/s${codes.csModelCode}/souba/`;
}

/** 同じ車種の在庫一覧（相場ページではなく、探す用）。実測で 200 を返す形 */
export function carsensorCatalogUrl(codes: CarsensorModelCodes): string {
  return `https://www.carsensor.net/usedcar/b${codes.csMakerCode}/s${codes.csModelCode}/index.html`;
}

/**
 * 終了した掲載向け「似た車を探す」リンク。
 * コードがあれば車種一覧、なければフリーワード検索。データ取得はしない。
 */
export function carsensorSimilarSearchUrl(record: CarsensorMarketLinkInput): string | null {
  const codes = carsensorCodesFrom(record);
  if (codes) return carsensorCatalogUrl(codes);
  const key = sameModelKey(record);
  if (!key) return null;
  return `https://www.carsensor.net/usedcar/freeword/${encodeURIComponent(key)}/index.html`;
}

/**
 * 同じ車種のカーセンサー相場（または検索）ページURL。
 * コードがあれば車種の相場ページ、なければ車種名のフリーワード検索。
 * robots.txt で Disallow の /usedcar/search.php は使わない。
 * 車種もコードも取れなければ null。
 */
export function carsensorMarketUrl(record: CarsensorMarketLinkInput): string | null {
  const codes = carsensorCodesFrom(record);
  if (codes) return carsensorSoubaUrl(codes);
  const key = sameModelKey(record);
  if (!key) return null;
  return `https://www.carsensor.net/usedcar/freeword/${encodeURIComponent(key)}/index.html`;
}
