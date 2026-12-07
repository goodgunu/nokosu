import { canonicalListingUrl } from "@/lib/carsensor-url";
import { archiveErrorReason, ARCHIVE_ERROR_LABEL } from "@/lib/archive-error";

// まとめて保存：一度に10件まで。取りに行くのは1件ずつ、間を空ける（外のサイトへの負荷を増やさない）
export const BULK_SAVE_MAX = 10;
export const BULK_SAVE_GAP_MS = 4000;

export type BulkTarget = { url: string; id: string };
export type BulkPlan = { targets: BulkTarget[]; invalid: string[]; duplicates: number; overflow: number };

/** 貼られた文字から、保存するURLを決める（同じ車は1回だけ、11件目以降は外す） */
export function planBulkSave(text: string, max = BULK_SAVE_MAX): BulkPlan {
  const lines = text
    .split(/[\s\u3000]+/)
    .map((line) => line.trim())
    .filter(Boolean);
  const seen = new Set<string>();
  const valid: BulkTarget[] = [];
  const invalid: string[] = [];
  let duplicates = 0;
  for (const line of lines) {
    const canonical = canonicalListingUrl(line);
    if (!canonical) {
      invalid.push(line.slice(0, 80));
      continue;
    }
    if (seen.has(canonical.id)) {
      duplicates += 1;
      continue;
    }
    seen.add(canonical.id);
    valid.push({ url: canonical.url, id: canonical.id });
  }
  return { targets: valid.slice(0, max), invalid, duplicates, overflow: Math.max(0, valid.length - max) };
}

export type BulkOutcome =
  | { kind: "saved"; id: string; title: string }
  | { kind: "skipped"; id: string }
  | { kind: "ended"; id: string }
  | { kind: "error"; id: string; label: string };

export type BulkDeps = {
  fetchOne: (url: string) => Promise<{ status: "ok"; listing: { id: string; title: string } & object } | { status: "ended" } | { status: "error"; message: string }>;
  saveOne: (listing: { id: string; title: string } & object) => Promise<void>;
  wait: (ms: number) => Promise<void>;
  isSaved?: (id: string) => boolean;
  shouldStop?: () => boolean;
  onProgress?: (done: number, total: number, last: BulkOutcome) => void;
  gapMs?: number;
};

/** 1件ずつ順番に。保存済みの車は取りに行かない。取りに行った後だけ間を空ける */
export async function runBulkSave(targets: BulkTarget[], deps: BulkDeps): Promise<BulkOutcome[]> {
  const out: BulkOutcome[] = [];
  const gap = deps.gapMs ?? BULK_SAVE_GAP_MS;
  let fetched = false;
  for (const target of targets) {
    if (deps.shouldStop?.()) break;
    let outcome: BulkOutcome;
    if (deps.isSaved?.(target.id)) {
      outcome = { kind: "skipped", id: target.id };
    } else {
      if (fetched) await deps.wait(gap);
      if (deps.shouldStop?.()) break;
      fetched = true;
      try {
        const result = await deps.fetchOne(target.url);
        if (result.status === "ok") {
          await deps.saveOne(result.listing);
          outcome = { kind: "saved", id: target.id, title: result.listing.title };
        } else if (result.status === "ended") {
          outcome = { kind: "ended", id: target.id };
        } else {
          outcome = { kind: "error", id: target.id, label: ARCHIVE_ERROR_LABEL[archiveErrorReason(target.url, result.message)] };
        }
      } catch {
        outcome = { kind: "error", id: target.id, label: ARCHIVE_ERROR_LABEL.temporary };
      }
    }
    out.push(outcome);
    deps.onProgress?.(out.length, targets.length, outcome);
  }
  return out;
}

export function bulkSummary(outcomes: BulkOutcome[], total: number): string {
  const n = (kind: BulkOutcome["kind"]) => outcomes.filter((o) => o.kind === kind).length;
  const parts = [`${n("saved")}台を保存しました`];
  if (n("skipped")) parts.push(`${n("skipped")}台はもう保存しています`);
  if (n("ended")) parts.push(`${n("ended")}台は掲載が終わっていました`);
  if (n("error")) parts.push(`${n("error")}台は保存できませんでした`);
  if (outcomes.length < total) parts.push(`${total - outcomes.length}台は止めたので取りに行っていません`);
  return `${parts.join("。")}。`;
}
