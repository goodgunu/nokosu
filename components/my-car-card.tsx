"use client";

import { sanitizeMyCar, snapshotForMyCar } from "@/lib/my-car";
import type { ArchiveRecord } from "@/lib/types";

/** 「買った」の車に出すマイカーの記録（買ったときの掲載内容） */
export function MyCarCard({ record }: { record: ArchiveRecord }) {
  if (record.watchStatus !== "bought") return null;
  const saved = sanitizeMyCar(record.myCar);
  const snap = saved ?? snapshotForMyCar(record);
  const day = new Date(snap.at).toLocaleDateString("ja-JP", { timeZone: "Asia/Tokyo" });
  const rows: [string, string][] = [
    ["支払総額", snap.totalPrice],
    ["車両本体", snap.basePrice],
    ["年式", snap.year ? `${snap.year}年` : ""],
    ["走行距離", snap.mileage],
    ["販売店", snap.shopName],
  ];
  return (
    <section className="mt-4 rounded-xl border p-4 shadow-sm" style={{ borderColor: "#F0C8AE", background: "#FFF7F0", color: "#7A2E0B" }} data-section="my-car">
      <h2 className="text-sm font-bold">マイカー</h2>
      <p className="mt-1 text-xs leading-5">
        {saved ? `${day}に「買った」にしたときの掲載内容です。掲載が変わったり終わったりしても、この記録は残ります。` : "買ったときの記録がないので、いまの掲載内容を表示しています。"}
      </p>
      <dl className="mt-2 grid grid-cols-[5rem_1fr] gap-x-3 gap-y-1 text-sm">
        {rows
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-xs leading-6">{k}</dt>
              <dd className="font-bold tabular-nums">{v}</dd>
            </div>
          ))}
      </dl>
    </section>
  );
}
