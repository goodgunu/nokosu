// 保存履歴内の同車種相場比較。純粋ロジックのみ。
import { manYenLabel } from "@/lib/price-chart";
import { totalYen } from "@/lib/library-sort";
import type { ArchiveRecord } from "@/lib/types";

export type SameModelPeer = {
  id: string;
  name: string; // 短い表示名
  yen: number;
  display: string;
  availability: ArchiveRecord["availability"];
  photoCount: number; // 0なら写真なし（サムネを出さない）
  updatedAt: string; // 写真のURLのキャッシュ用
};

export type SameModelMarket = {
  key: string; // 正規化した車種キー（例: トヨタ 86）
  count: number;
  minYen: number;
  maxYen: number;
  avgYen: number;
  minDisplay: string;
  maxDisplay: string;
  avgDisplay: string;
  rank: number; // 1 = 最安
  vsAvgYen: number; // この車 − 平均（マイナスなら平均より安い）
  vsAvgLabel: string; // 「平均より15万円安い」など
  rangePct: number; // 0〜100（最安=0、最高=100）
  peers: SameModelPeer[]; // 自分以外、最大5件、安い順
};

const MIN_KEY_LEN = 2;

function zenkakuToHankaku(text: string): string {
  return text.replace(/[Ａ-Ｚａ-ｚ０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0)).replace(/　/g, " ");
}

function cleanToken(text: string): string {
  return zenkakuToHankaku(text)
    .replace(/[／/｜|・･]/gu, " ")
    .replace(/[()（）【】\[\]「」『』]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// メーカー＋車種を正規化。グレード以降のノイズは落とす。短すぎ・空は ""
export function sameModelKey(record: Pick<ArchiveRecord, "maker" | "model" | "title">): string {
  const maker = cleanToken(record.maker || "");
  const model = cleanToken(record.model || "");
  if (maker && model && model !== maker && model.length >= MIN_KEY_LEN) {
    // モデル名にメーカーが重複している場合は落とす
    const modelOnly = model.toLowerCase().startsWith(maker.toLowerCase() + " ") ? model.slice(maker.length).trim() : model;
    if (modelOnly.length >= MIN_KEY_LEN) return `${maker} ${modelOnly}`.replace(/\s+/g, " ").trim();
  }
  // title からメーカーの次の語を取る（短い英数字・カタカナの車種名）
  let rest = cleanToken(record.title || "");
  if (maker && rest.toLowerCase().startsWith(maker.toLowerCase())) rest = rest.slice(maker.length).trim();
  const tokens = rest.split(" ").filter(Boolean);
  const car = tokens.find((token) => {
    if (token.length < MIN_KEY_LEN) return false;
    if (/^\d+(\.\d+)?$/.test(token)) return false; // 排気量など
    if (/^(GT|G|X|S|Z|RS|Type|タイプ|パッケージ|エディション|リミテッド|プレミアム)$/i.test(token)) return false;
    return true;
  });
  if (maker && car) return `${maker} ${car}`;
  if (car && car.length >= 3) return car;
  return "";
}

export function displayPrice(record: Pick<ArchiveRecord, "totalPrice" | "basePrice" | "priceYen">, yen: number): string {
  const text = (record.totalPrice || record.basePrice || "").trim();
  if (text) return text;
  return manYenLabel(yen);
}

export function shortCarName(record: Pick<ArchiveRecord, "maker" | "model" | "title" | "totalPrice" | "basePrice">): string {
  const key = sameModelKey(record);
  const grade = cleanToken(record.title || "")
    .replace(new RegExp(`^${cleanToken(record.maker || "")}\\s*`, "i"), "")
    .replace(new RegExp(`^${cleanToken(record.model || "")}\\s*`, "i"), "")
    .trim();
  const name = [key || record.maker, grade.slice(0, 24)].filter(Boolean).join(" ").trim();
  return name || record.title || "保存した車";
}

export function sameModelMarket(
  current: ArchiveRecord,
  listings: ArchiveRecord[],
): SameModelMarket | null {
  const key = sameModelKey(current);
  if (!key) return null;
  const currentYen = totalYen(current);
  if (currentYen == null) return null;

  const peersAll = listings
    .map((item) => {
      const yen = totalYen(item);
      if (yen == null) return null;
      if (sameModelKey(item) !== key) return null;
      return { record: item, yen };
    })
    .filter((item): item is { record: ArchiveRecord; yen: number } => Boolean(item))
    .sort((a, b) => a.yen - b.yen || a.record.id.localeCompare(b.record.id));

  if (!peersAll.length) return null;

  const yens = peersAll.map((p) => p.yen);
  const minYen = yens[0];
  const maxYen = yens[yens.length - 1];
  const avgYen = Math.round(yens.reduce((sum, n) => sum + n, 0) / yens.length);
  const rankIndex = peersAll.findIndex((p) => p.record.id === current.id);
  const rank = rankIndex >= 0 ? rankIndex + 1 : peersAll.filter((p) => p.yen < currentYen).length + 1;
  const vsAvgYen = currentYen - avgYen;
  const vsAvgLabel =
    vsAvgYen === 0
      ? "平均と同じ価格"
      : vsAvgYen < 0
        ? `平均より${manYenLabel(Math.abs(vsAvgYen))}安い`
        : `平均より${manYenLabel(vsAvgYen)}高い`;
  const span = maxYen - minYen;
  const rangePct = span <= 0 ? 50 : Math.round(((currentYen - minYen) / span) * 100);

  const peers: SameModelPeer[] = peersAll
    .filter((p) => p.record.id !== current.id)
    .slice(0, 5)
    .map((p) => ({
      id: p.record.id,
      name: shortCarName(p.record).slice(0, 40),
      yen: p.yen,
      display: displayPrice(p.record, p.yen),
      availability: p.record.availability,
      photoCount: p.record.photoCount || 0,
      updatedAt: p.record.updatedAt,
    }));

  return {
    key,
    count: peersAll.length,
    minYen,
    maxYen,
    avgYen,
    minDisplay: manYenLabel(minYen),
    maxDisplay: manYenLabel(maxYen),
    avgDisplay: manYenLabel(avgYen),
    rank,
    vsAvgYen,
    vsAvgLabel,
    rangePct: Math.max(0, Math.min(100, rangePct)),
    peers,
  };
}


// <DistributionBar> に渡す値。最安〜最高の棒に、平均の目印と、この車のマーカーを置く。
export type SameModelDistribution = {
  min: number;
  max: number;
  median: number; // 平均を目印にする
  value: number; // この車の価格
  label: string; // 読み上げ用（必須）
};

export function sameModelDistribution(market: SameModelMarket): SameModelDistribution {
  const value = market.avgYen + market.vsAvgYen;
  const min = Math.min(market.minYen, value);
  const max = Math.max(market.maxYen, value);
  return {
    min,
    max,
    median: market.avgYen,
    value,
    label: `同じ車種の相場は${market.minDisplay}から${market.maxDisplay}、平均は${market.avgDisplay}。この車は${market.count}台中${market.rank}番目に安く、${market.vsAvgLabel}です。`,
  };
}
