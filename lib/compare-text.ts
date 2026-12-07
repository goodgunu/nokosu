import { COMPARE_ROWS, bestIds, mainEquipment } from "@/lib/compare-rows";
import { vehicleHeading } from "@/lib/format";
import type { ArchiveRecord } from "@/lib/types";

// 比べる画面の中身を文字にする（LINEやメモに貼る用。URLは載せない＝のこすの中の情報だけ）
export function compareText(records: ArchiveRecord[]): string {
  const rows = COMPARE_ROWS.filter((row) => !row.show || row.show(records));
  const blocks = records.map((record, i) => {
    const h = vehicleHeading(record);
    const name = [h.maker, h.heading || record.title].filter(Boolean).join(" ");
    const lines = rows.map((row) => {
      const best = bestIds(records, row).has(record.id) ? "（◎）" : "";
      return `${row.label}：${row.value(record)}${best}`;
    });
    const equipment = mainEquipment(record);
    if (equipment.length) lines.push(`主な装備：${equipment.join("、")}`);
    return [`【${i + 1}台目】${name}`, ...lines].join("\n");
  });
  return [`のこすで${records.length}台を比べました（◎はいちばん良い値）`, ...blocks].join("\n\n");
}
