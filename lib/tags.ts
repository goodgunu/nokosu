// 車メモのタグ（任意フィールド。古いデータと互換）

const TAG_MAX = 12;
const TAG_LEN = 20;

/** 文字列や配列から、使えるタグの配列にする。壊れていたら [] */
export function sanitizeTags(input: unknown): string[] {
  const raw = Array.isArray(input)
    ? input
    : typeof input === "string"
      ? input.split(/[,、\s]+/)
      : [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const tag = item.trim().slice(0, TAG_LEN);
    if (!tag) continue;
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(tag);
    if (out.length >= TAG_MAX) break;
  }
  return out;
}

export function addTag(tags: readonly string[], next: string): string[] {
  return sanitizeTags([...tags, next]);
}

export function removeTag(tags: readonly string[], target: string): string[] {
  const key = target.trim().toLowerCase();
  return tags.filter((t) => t.toLowerCase() !== key);
}

/** 前に使ったタグを、よく使う順に候補として出す（いま付いているものは除く） */
export function usedTagCandidates(listings: readonly { tags?: unknown }[], current: readonly string[] = [], limit = 8): string[] {
  const have = new Set(current.map((t) => t.toLowerCase()));
  const count = new Map<string, { tag: string; n: number; first: number }>();
  let order = 0;
  for (const item of listings) {
    for (const tag of sanitizeTags(item.tags)) {
      const key = tag.toLowerCase();
      if (have.has(key)) continue;
      const hit = count.get(key);
      if (hit) hit.n += 1;
      else count.set(key, { tag, n: 1, first: order++ });
    }
  }
  return [...count.values()]
    .sort((a, b) => b.n - a.n || a.first - b.first)
    .slice(0, limit)
    .map((v) => v.tag);
}
