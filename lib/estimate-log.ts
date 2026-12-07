// 見積もりの記録（手入力）。販売店でもらった見積もりの支払総額・下取り・値引きを残して、掲載の価格と並べる
export type EstimateEntry = {
  id: string;
  at: string; // ISO
  totalYen: number; // 見積もりの支払総額（値引き後）
  tradeInYen?: number; // 下取り
  discountYen?: number; // 値引き（見積もりに書いてあった額。支払総額にはすでに入っている前提）
  note?: string;
};

export const ESTIMATE_MAX = 10;
const NOTE_MAX = 60;
const YEN_MAX = 100_000_000;

function yen(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  const n = Math.round(value);
  return n > 0 && n <= YEN_MAX ? n : undefined;
}

export function sanitizeEstimates(input: unknown): EstimateEntry[] {
  if (!Array.isArray(input)) return [];
  const out: EstimateEntry[] = [];
  for (const raw of input) {
    if (!raw || typeof raw !== "object") continue;
    const r = raw as Record<string, unknown>;
    const totalYen = yen(r.totalYen);
    if (!totalYen) continue;
    const at = typeof r.at === "string" && !Number.isNaN(Date.parse(r.at)) ? r.at : "";
    if (!at) continue;
    const id = typeof r.id === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(r.id) ? r.id : `e${out.length}-${Date.parse(at)}`;
    const entry: EstimateEntry = { id, at, totalYen };
    const tradeIn = yen(r.tradeInYen);
    if (tradeIn) entry.tradeInYen = tradeIn;
    const discount = yen(r.discountYen);
    if (discount) entry.discountYen = discount;
    const note = typeof r.note === "string" ? r.note.trim().slice(0, NOTE_MAX) : "";
    if (note) entry.note = note;
    out.push(entry);
    if (out.length >= ESTIMATE_MAX) break;
  }
  return out;
}

/** 万円の入力（"215.5"）を円に。空・不正は undefined */
export function manInputToYen(raw: string): number | undefined {
  const text = raw.trim().replace(/[,，]/g, "").replace(/[０-９．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
  if (!text) return undefined;
  const n = Number(text);
  return Number.isFinite(n) && n > 0 ? yen(n * 10_000) : undefined;
}

export type EstimateView = {
  entry: EstimateEntry;
  netYen: number; // 下取りを引いた実際に払う額
  diffFromListedYen: number | null; // 見積もり支払総額 − 掲載の支払総額（マイナスは安い）
};

export function estimateViews(entries: EstimateEntry[], listedTotalYen: number | null): EstimateView[] {
  return entries.map((entry) => ({
    entry,
    netYen: Math.max(0, entry.totalYen - (entry.tradeInYen ?? 0)),
    diffFromListedYen: listedTotalYen == null ? null : entry.totalYen - listedTotalYen,
  }));
}

export function diffLabel(diff: number | null): string {
  if (diff == null) return "";
  if (diff === 0) return "掲載の支払総額と同じ";
  const man = (Math.abs(diff) / 10_000).toFixed(1).replace(/\.0$/, "");
  return diff < 0 ? `掲載より${man}万円安い` : `掲載より${man}万円高い`;
}
