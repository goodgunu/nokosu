import type { ArchiveRecord } from "@/lib/types";

// 見に行く順番メモ：販売店ごとにまとめて、順番と一言メモをこのブラウザに残す。地図は検索リンクだけ（こちらからは取りに行かない）
export const VISIT_PLAN_KEY = "nokosu-visit-plan";
const NOTE_MAX = 200;

export type VisitPlan = { order: string[]; notes: Record<string, string> };
export type ShopGroup = { key: string; shopName: string; address: string; cars: ArchiveRecord[] };

type Car = Pick<ArchiveRecord, "id" | "shopName" | "shopAddress" | "watchStatus" | "availability">;

export function shopKey(r: Pick<ArchiveRecord, "shopName" | "shopAddress">): string {
  const name = (r.shopName || "").replace(/\s+/g, " ").trim();
  const address = (r.shopAddress || "").replace(/\s+/g, " ").trim();
  return `${name || "販売店不明"}|${address}`;
}

/** 見送り・買った・掲載終了の車は外し、販売店ごとにまとめる。保存した順番が先、残りは台数の多い順 */
export function groupByShop<T extends Car>(records: T[], order: string[]): (Omit<ShopGroup, "cars"> & { cars: T[] })[] {
  const map = new Map<string, { key: string; shopName: string; address: string; cars: T[] }>();
  for (const r of records) {
    if (r.watchStatus === "passed" || r.watchStatus === "bought" || r.availability === "ended") continue;
    const key = shopKey(r);
    const hit = map.get(key);
    if (hit) hit.cars.push(r);
    else map.set(key, { key, shopName: (r.shopName || "").trim() || "販売店不明", address: (r.shopAddress || "").trim(), cars: [r] });
  }
  const groups = [...map.values()];
  const rank = (key: string) => {
    const i = order.indexOf(key);
    return i === -1 ? Number.MAX_SAFE_INTEGER : i;
  };
  return groups.sort((a, b) => rank(a.key) - rank(b.key) || b.cars.length - a.cars.length || a.shopName.localeCompare(b.shopName, "ja"));
}

/** 表示中の並びを元に、1つ上（-1）・下（+1）へ動かした順番を返す */
export function moveShop(currentKeys: string[], key: string, delta: -1 | 1): string[] {
  const keys = [...currentKeys];
  const i = keys.indexOf(key);
  const j = i + delta;
  if (i === -1 || j < 0 || j >= keys.length) return keys;
  [keys[i], keys[j]] = [keys[j], keys[i]];
  return keys;
}

export function mapSearchUrl(shopName: string, address: string): string {
  const query = [shopName === "販売店不明" ? "" : shopName, address].filter(Boolean).join(" ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function parseVisitPlan(raw: string | null | undefined): VisitPlan {
  try {
    const data = JSON.parse(raw || "{}") as Partial<VisitPlan>;
    const order = Array.isArray(data.order) ? data.order.filter((k): k is string => typeof k === "string").slice(0, 200) : [];
    const notes: Record<string, string> = {};
    if (data.notes && typeof data.notes === "object") {
      for (const [k, v] of Object.entries(data.notes)) {
        if (typeof v === "string" && v.trim()) notes[k] = v.slice(0, NOTE_MAX);
      }
    }
    return { order, notes };
  } catch {
    return { order: [], notes: {} };
  }
}
