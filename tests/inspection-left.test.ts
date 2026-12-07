import test from "node:test";
import assert from "node:assert/strict";
import { inspectionLeftLabel, inspectionMonthsLeft, parseInspectionYm } from "../lib/inspection-left";
import type { ArchiveRecord } from "../lib/types";

const now = new Date("2026-12-07T03:00:00Z");
const rec = (label: string, value: string) => ({ highlights: [{ label, value }], sections: [] }) as unknown as ArchiveRecord;

test("車検の表記を読む", () => {
  assert.deepEqual(parseInspectionYm("2027(R09)年5月"), { year: 2027, month: 5 });
  assert.deepEqual(parseInspectionYm("2026年10月"), { year: 2026, month: 10 });
  assert.deepEqual(parseInspectionYm("R8年3月"), { year: 2026, month: 3 });
  assert.deepEqual(parseInspectionYm("令和９年１月まで"), { year: 2027, month: 1 });
  assert.equal(parseInspectionYm("車検整備付"), null);
  assert.equal(parseInspectionYm("なし"), null);
  assert.equal(parseInspectionYm("2027年13月"), null);
});

test("残りのか月と表示", () => {
  assert.equal(inspectionMonthsLeft(rec("車検有無", "2027(R09)年5月"), now), 5);
  assert.equal(inspectionMonthsLeft(rec("車検", "2026年12月"), now), 0);
  assert.equal(inspectionMonthsLeft(rec("車検有効期限", "2026年10月"), now), -2);
  assert.equal(inspectionMonthsLeft(rec("車検", "2040年1月"), now), null);
  assert.equal(inspectionMonthsLeft(rec("色", "白"), now), null);
  assert.equal(inspectionLeftLabel(5), "車検あと5か月");
  assert.equal(inspectionLeftLabel(14), "車検あと1年2か月");
  assert.equal(inspectionLeftLabel(24), "車検あと2年");
  assert.equal(inspectionLeftLabel(0), "車検は今月まで");
  assert.equal(inspectionLeftLabel(-2), "車検切れ");
  assert.equal(inspectionLeftLabel(null), "");
});
