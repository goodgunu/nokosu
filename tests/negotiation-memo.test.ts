import assert from "node:assert/strict";
import test from "node:test";
import {
  CHECKLIST_PRESETS,
  checklistProgress,
  dealerChannelLabel,
  newChecklistItem,
  newDealerLog,
  presetChecklist,
  initialChecklist,
  sanitizeChecklist,
  sanitizeDealerLogs,
} from "../lib/negotiation-memo";
import { sanitizeImportedRecord } from "../lib/save-kept";
import type { ArchiveRecord } from "../lib/types";

test("定番プリセット：見に行く前の項目（修復歴・記録簿・車検・タイヤ・下回り）を含む", () => {
  assert.equal(CHECKLIST_PRESETS.length, 13);
  const labels = CHECKLIST_PRESETS.map((item) => item.label).join(" ");
  for (const word of ["修復歴", "記録簿", "車検", "タイヤの溝", "下回り"]) assert.ok(labels.includes(word), word);
  const list = presetChecklist();
  assert.equal(list.length, 13);
  assert.ok(list.every((item) => item.checked === false));
  const kept = presetChecklist([{ id: "engine", label: "旧", checked: true }]);
  assert.equal(kept.find((item) => item.id === "engine")?.checked, true);
  // 自分で足した項目は消さず、足りない定番だけ後ろに足す
  const custom = presetChecklist([{ id: "mine", label: "自分の項目", checked: true }]);
  assert.equal(custom[0].id, "mine");
  assert.equal(custom.length, 14);
  assert.deepEqual(initialChecklist(undefined).map((item) => item.id), CHECKLIST_PRESETS.map((item) => item.id));
  assert.equal(initialChecklist([{ id: "x", label: "既存", checked: false }]).length, 1);
  assert.equal(dealerChannelLabel("phone"), "電話");
  assert.equal(dealerChannelLabel("visit"), "来店");
});

test("sanitizeChecklist: 不正入力除去・件数上限・後方互換", () => {
  assert.equal(sanitizeChecklist(undefined), undefined);
  assert.equal(sanitizeChecklist(null), undefined);
  assert.deepEqual(sanitizeChecklist([]), []);
  const cleaned = sanitizeChecklist([
    null,
    { id: "a", label: " 外装 ", checked: true },
    { id: "a", label: "重複ID", checked: false },
    { label: "ラベルだけ", checked: "yes" },
    { id: "x", label: "", checked: true },
    { id: "y", checked: true },
  ]);
  assert.ok(cleaned);
  assert.equal(cleaned!.length, 3);
  assert.equal(cleaned![0].label, "外装");
  assert.equal(cleaned![0].checked, true);
  assert.notEqual(cleaned![1].id, "a");
  assert.equal(cleaned![2].checked, false);
  const many = sanitizeChecklist(Array.from({ length: 30 }, (_, i) => ({ id: `i${i}`, label: `項目${i}`, checked: false })));
  assert.equal(many!.length, 20);
});

test("sanitizeDealerLogs: 新しい順・不正除去", () => {
  assert.equal(sanitizeDealerLogs(undefined), undefined);
  const logs = sanitizeDealerLogs([
    { id: "1", at: "2026-11-02T00:00:00.000Z", channel: "phone", note: "電話した" },
    { id: "2", at: "2026-11-05T00:00:00.000Z", channel: "weird", note: "来店予約" },
    { id: "3", at: "bad", channel: "email", note: "  " },
    { id: "4", at: "2026-11-01T00:00:00.000Z", channel: "line", note: "LINEで質問" },
  ]);
  assert.equal(logs!.length, 3);
  assert.equal(logs![0].note, "来店予約");
  assert.equal(logs![0].channel, "other");
  assert.equal(logs![1].channel, "phone");
  assert.equal(logs![2].channel, "line");
  assert.ok(logs![2].id);
  assert.equal(newDealerLog({ channel: "phone", note: "  " }), null);
  assert.equal(newDealerLog({ channel: "email", note: "見積依頼" })?.channel, "email");
  assert.equal(newChecklistItem("  "), null);
  assert.equal(checklistProgress([{ id: "a", label: "a", checked: true }, { id: "b", label: "b", checked: false }]).checked, 1);
});

test("sanitizeImportedRecord がチェックリストと連絡履歴を残す（後方互換）", () => {
  const base: ArchiveRecord = {
    id: "AU1234567890",
    source: "carsensor",
    sourceUrl: "https://www.carsensor.net/usedcar/detail/AU1234567890/index.html",
    savedAt: "2026-11-01T00:00:00.000Z",
    updatedAt: "2026-11-01T00:00:00.000Z",
    lastCheckedAt: "2026-11-01T00:00:00.000Z",
    availability: "live",
    watchStatus: "watching",
    memo: "",
    title: "テスト",
    maker: "トヨタ",
    model: "86",
    color: "",
    totalPrice: "200万円",
    basePrice: "190万円",
    priceYen: 2_000_000,
    expenseNote: "",
    highlights: [],
    sections: [],
    equipment: [],
    shopName: "",
    shopAddress: "",
    shopUrl: "",
    qualityComment: "",
    photoCount: 0,
    photoTotal: 0,
    photosTruncated: false,
    savedPhotos: [],
    inspectionChecklist: [{ id: "engine", label: "エンジン始動・異音", checked: true }],
    dealerLogs: [{ id: "d1", at: "2026-11-02T00:00:00.000Z", channel: "phone", note: "在庫確認" }],
  };
  const imported = sanitizeImportedRecord(base);
  assert.ok(imported);
  assert.equal(imported!.inspectionChecklist?.[0].checked, true);
  assert.equal(imported!.dealerLogs?.[0].note, "在庫確認");
  const old = sanitizeImportedRecord({ ...base, inspectionChecklist: undefined, dealerLogs: undefined });
  assert.ok(old);
  assert.equal(old!.inspectionChecklist, undefined);
  assert.equal(old!.dealerLogs, undefined);
});
