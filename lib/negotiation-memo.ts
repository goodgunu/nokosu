// 商談・現車確認メモ（チェックリスト＋販売店への連絡履歴）。形の確認と正規化だけの純粋な部分。
import type { ChecklistItem, DealerChannel, DealerLogItem } from "@/lib/types";

export type { ChecklistItem, DealerChannel, DealerLogItem };

export const CHECKLIST_LIMIT = 20;
export const CHECKLIST_LABEL_LIMIT = 40;
export const DEALER_LOG_LIMIT = 40;
export const DEALER_NOTE_LIMIT = 500;

export const DEALER_CHANNELS: { id: DealerChannel; label: string }[] = [
  { id: "phone", label: "電話" },
  { id: "email", label: "メール" },
  { id: "visit", label: "来店" },
  { id: "line", label: "LINE" },
  { id: "other", label: "その他" },
];

// 見に行く前・現車確認の定番項目。id は古い保存と合わせるため変えない（後ろに足すだけ）
export const CHECKLIST_PRESETS: { id: string; label: string }[] = [
  { id: "exterior", label: "外装のキズ・凹み・再塗装" },
  { id: "underbody", label: "下回り・足回りのサビ" },
  { id: "repair-book", label: "修復歴・整備記録簿" },
  { id: "engine", label: "エンジン始動・異音" },
  { id: "testdrive", label: "試乗の確認" },
  { id: "inspection", label: "車検残・法定整備" },
  { id: "estimate", label: "見積書の諸費用内訳" },
  { id: "warranty", label: "保証内容・納車時期" },
  { id: "stock", label: "行く前に在庫と来店日時を確認" },
  { id: "tires", label: "タイヤの溝・製造年" },
  { id: "interior", label: "内装の汚れ・臭い・シート" },
  { id: "electric", label: "エアコン・ナビ・電装品の動作" },
  { id: "keys", label: "スペアキー・取扱説明書" },
];

export function dealerChannelLabel(channel: DealerChannel | string): string {
  return DEALER_CHANNELS.find((item) => item.id === channel)?.label ?? "その他";
}

function isChannel(value: unknown): value is DealerChannel {
  return value === "phone" || value === "email" || value === "visit" || value === "line" || value === "other";
}

function shortId(): string {
  return `n${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

// 定番の項目を足す。自分で足した項目とチェック済みの状態は残し、足りない定番だけを後ろに足す
export function presetChecklist(existing?: ChecklistItem[] | null): ChecklistItem[] {
  const current = existing ?? [];
  const have = new Set(current.map((item) => item.id));
  const missing = CHECKLIST_PRESETS.filter((item) => !have.has(item.id)).map((item) => ({ id: item.id, label: item.label, checked: false }));
  return [...current, ...missing].slice(0, CHECKLIST_LIMIT);
}

/** まだ一度も使っていない車に、最初から見せておく項目（保存はチェックしたときに初めて行う） */
export function initialChecklist(saved?: ChecklistItem[] | null): ChecklistItem[] {
  const list = sanitizeChecklist(saved) ?? [];
  return list.length ? list : presetChecklist([]);
}

export function sanitizeChecklist(input: unknown): ChecklistItem[] | undefined {
  if (!Array.isArray(input)) return undefined;
  const seen = new Set<string>();
  const items = input.slice(0, CHECKLIST_LIMIT).flatMap((entry): ChecklistItem[] => {
    if (!entry || typeof entry !== "object") return [];
    const item = entry as Partial<ChecklistItem>;
    const label = typeof item.label === "string" ? item.label.trim().slice(0, CHECKLIST_LABEL_LIMIT) : "";
    if (!label) return [];
    let id = typeof item.id === "string" ? item.id.trim().slice(0, 40) : "";
    if (!id || seen.has(id)) id = shortId();
    seen.add(id);
    return [{ id, label, checked: item.checked === true }];
  });
  return items.length ? items : [];
}

export function sanitizeDealerLogs(input: unknown): DealerLogItem[] | undefined {
  if (!Array.isArray(input)) return undefined;
  const items = input.slice(0, DEALER_LOG_LIMIT).flatMap((entry): DealerLogItem[] => {
    if (!entry || typeof entry !== "object") return [];
    const item = entry as Partial<DealerLogItem>;
    const note = typeof item.note === "string" ? item.note.trim().slice(0, DEALER_NOTE_LIMIT) : "";
    if (!note) return [];
    const at = typeof item.at === "string" && !Number.isNaN(Date.parse(item.at)) ? item.at : new Date().toISOString();
    const channel: DealerChannel = isChannel(item.channel) ? item.channel : "other";
    const id = typeof item.id === "string" && item.id.trim() ? item.id.trim().slice(0, 40) : shortId();
    return [{ id, at, channel, note }];
  });
  // 新しい順
  return items.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}

export function checklistProgress(items: ChecklistItem[] | undefined | null): { checked: number; total: number } {
  const list = items ?? [];
  return { checked: list.filter((item) => item.checked).length, total: list.length };
}

export function newDealerLog(input: { channel: DealerChannel; note: string; at?: string }): DealerLogItem | null {
  const note = input.note.trim().slice(0, DEALER_NOTE_LIMIT);
  if (!note) return null;
  return {
    id: shortId(),
    at: input.at && !Number.isNaN(Date.parse(input.at)) ? input.at : new Date().toISOString(),
    channel: isChannel(input.channel) ? input.channel : "other",
    note,
  };
}

export function newChecklistItem(label: string): ChecklistItem | null {
  const text = label.trim().slice(0, CHECKLIST_LABEL_LIMIT);
  if (!text) return null;
  return { id: shortId(), label: text, checked: false };
}
