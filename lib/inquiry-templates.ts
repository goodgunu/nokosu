// 販売店への問い合わせ文の下書き。コピーするだけで、送るのは本人。純粋な部分。
import { factValue, displayName } from "@/lib/format";
import { totalYen } from "@/lib/library-sort";
import { SOURCE_LABEL, sourceOf } from "@/lib/sites";
import type { ArchiveRecord } from "@/lib/types";

export type InquiryId = "stock" | "underbody" | "total" | "visit" | "history";

export const INQUIRY_TEMPLATES: { id: InquiryId; label: string }[] = [
  { id: "stock", label: "在庫確認" },
  { id: "underbody", label: "下回り写真の追加" },
  { id: "total", label: "支払総額の見積もり" },
  { id: "history", label: "修復歴・記録簿の確認" },
  { id: "visit", label: "来店の予約" },
];

function manLabel(yen: number | null): string {
  if (yen == null) return "";
  const man = yen / 10_000;
  return `${Number.isInteger(man) ? man : man.toFixed(1)}万円`;
}

export function inquiryContext(record: Pick<ArchiveRecord, "title" | "maker" | "model" | "shopName" | "source" | "id" | "sourceUrl" | "totalPrice" | "basePrice" | "priceYen" | "highlights" | "sections">) {
  const year = factValue(record, "年式").replace(/\s+/g, " ").trim();
  const distance = factValue(record, "走行距離").replace(/\s+/g, " ").trim();
  return {
    shop: record.shopName?.trim() || "ご担当者",
    car: displayName(record as ArchiveRecord) || record.title,
    price: manLabel(totalYen(record)),
    year,
    distance,
    url: record.sourceUrl,
    site: SOURCE_LABEL[sourceOf(record)] ?? "掲載サイト",
  };
}

export function buildInquiry(id: InquiryId, record: Parameters<typeof inquiryContext>[0], name = ""): string {
  const c = inquiryContext(record);
  const spec = [c.year, c.distance].filter(Boolean).join("・");
  const carLine = `【お問い合わせの車両】${c.car}${spec ? `（${spec}）` : ""}${c.price ? ` 支払総額 ${c.price}` : ""}\n${c.url}`;
  const head = `${c.shop} 様\n\nはじめまして。${c.site}の掲載を見てご連絡しました。\n${carLine}\n\n`;
  const tail = `\n\nお手数をおかけしますが、よろしくお願いいたします。\n${name.trim() || "（お名前）"}`;
  const body: Record<InquiryId, string> = {
    stock: "こちらの車両は、現在も在庫がありますでしょうか。商談中の場合も含めて教えていただけると助かります。",
    underbody: "購入を検討しています。下回り（フレーム・足回り・マフラー周り）のサビの状態が分かる写真を、追加で何枚か送っていただけますでしょうか。",
    total: `住所は（市区町村）です。この住所で登録・納車した場合の支払総額を、諸費用の内訳つきで教えていただけますでしょうか。${c.price ? `掲載の支払総額 ${c.price} との違いがあれば、その理由もお願いします。` : ""}`,
    history: "修復歴の有無と、どの部位の修理かを教えていただけますでしょうか。あわせて、整備記録簿の有無と、直近の点検・整備の内容も知りたいです。",
    visit: "実車を見に伺いたいと考えています。（日付）の（時間）ごろはご都合いかがでしょうか。難しければ、近い日程の候補をいただけると助かります。",
  };
  return head + body[id] + tail;
}
