// 共有ページのOGP画像に載せる表示データの整形（純粋関数）。描画は app/api/share/[sid]/og/route.tsx
import type { PublicListing } from "@/lib/share";

export type OgCardData = {
  title: string; // 車名（長いときは省略）
  maker: string; // 先頭のメーカー名（分けられないときは ""）
  priceLabel: string;
  price: string; // 空ならカードに価格を出さない
  badges: { kind: "drop" | "ended"; text: string }[];
  facts: string[]; // 年式・走行距離など（最大4つ）
  alt: string;
};

export const OG_TITLE_LIMIT = 30;

const MAKERS = ["トヨタ", "日産", "ホンダ", "マツダ", "スバル", "スズキ", "ダイハツ", "三菱", "レクサス", "いすゞ", "日野", "BMW", "メルセデス・ベンツ", "メルセデスベンツ", "アウディ", "フォルクスワーゲン", "ポルシェ", "ボルボ", "ミニ", "MINI", "ジープ", "フォード", "シボレー", "テスラ", "プジョー", "ルノー", "フィアット", "アルファロメオ", "ジャガー", "ランドローバー", "ランボルギーニ", "フェラーリ", "マセラティ", "ベントレー"];

export function truncateTitle(text: string, limit = OG_TITLE_LIMIT): string {
  const chars = Array.from(text.replace(/\s+/g, " ").trim());
  return chars.length > limit ? `${chars.slice(0, limit - 1).join("")}…` : chars.join("");
}

export function splitMaker(name: string): { maker: string; model: string } {
  const clean = name.replace(/\s+/g, " ").trim();
  const maker = MAKERS.find((m) => clean.startsWith(`${m} `) || clean.startsWith(`${m}　`));
  if (maker) return { maker, model: clean.slice(maker.length).trim() };
  const [first, ...rest] = clean.split(" ");
  if (rest.length && /^[A-Za-z\u30A0-\u30FF]{2,12}$/.test(first)) return { maker: first, model: rest.join(" ") };
  return { maker: "", model: clean };
}

export function ogCardData(listing: PublicListing): OgCardData {
  const { maker, model } = splitMaker(listing.name || "");
  const title = truncateTitle(model || listing.name || "保存した車");
  const badges: OgCardData["badges"] = [];
  if (listing.availability === "ended") badges.push({ kind: "ended", text: "掲載終了" });
  else if (listing.priceDropLabel) badges.push({ kind: "drop", text: listing.priceDropLabel });
  const facts = [listing.year, listing.mileage, listing.color, listing.repairHistory ? `修復歴${listing.repairHistory}` : ""]
    .map((v) => (v || "").trim())
    .filter(Boolean)
    .slice(0, 4);
  const full = [listing.name, listing.year].filter(Boolean).join(" ");
  return {
    title,
    maker,
    priceLabel: listing.priceLabel,
    price: (listing.price || "").trim(),
    badges,
    facts,
    alt: `${full || "保存した車"}の共有カード`,
  };
}
