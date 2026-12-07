"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SiteHeader } from "@/components/site-header";
import { fetchListings } from "@/lib/remote";
import { displayName } from "@/lib/format";
import type { ArchiveRecord } from "@/lib/types";
import { groupByShop, mapSearchUrl, moveShop, parseVisitPlan, VISIT_PLAN_KEY, type VisitPlan } from "@/lib/visit-plan";

function readPlan(): VisitPlan {
  try {
    return parseVisitPlan(localStorage.getItem(VISIT_PLAN_KEY));
  } catch {
    return { order: [], notes: {} };
  }
}

function writePlan(plan: VisitPlan) {
  try {
    localStorage.setItem(VISIT_PLAN_KEY, JSON.stringify(plan));
  } catch {
    // 保存できないブラウザでは、その場だけ
  }
}

export function VisitPlanScreen() {
  const [records, setRecords] = useState<ArchiveRecord[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [plan, setPlan] = useState<VisitPlan>(() => (typeof window === "undefined" ? { order: [], notes: {} } : readPlan()));

  useEffect(() => {
    fetchListings()
      .then(setRecords)
      .catch(() => setFailed(true));
  }, []);

  const groups = useMemo(() => groupByShop(records ?? [], plan.order), [records, plan.order]);

  function update(next: VisitPlan) {
    setPlan(next);
    writePlan(next);
  }

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
        <h1 className="text-xl font-bold">見に行く順番メモ</h1>
        <p className="text-muted-foreground mt-1 text-sm leading-6">
          検討中の車を販売店ごとにまとめました。▲▼で回る順番を決めて、一言メモを残せます（このブラウザに残ります）。地図は検索を開くだけです。
        </p>
        {failed ? (
          <p className="mt-6 rounded-xl border bg-card px-4 py-6 text-sm" data-visit="login">
            ログインすると、保存した車から見に行く順番を作れます。<Link href="/" className="font-bold underline underline-offset-4">トップへ戻る</Link>
          </p>
        ) : records == null ? (
          <div className="mt-6 space-y-3" aria-busy="true">
            <p className="text-muted-foreground text-sm">保存を読み込んでいます</p>
            {[0, 1].map((i) => (
              <div key={i} className="motion-skeleton h-32 rounded-xl border bg-black/5" aria-hidden />
            ))}
          </div>
        ) : groups.length === 0 ? (
          <p className="mt-6 rounded-xl border border-dashed bg-card px-4 py-6 text-sm" data-visit="empty">
            検討中の車がありません（見送り・買った・掲載終了の車は入りません）。<Link href="/" className="font-bold underline underline-offset-4">一覧へ戻る</Link>
          </p>
        ) : (
          <ol className="mt-5 space-y-3" data-visit="groups">
            {groups.map((group, index) => {
              const keys = groups.map((g) => g.key);
              return (
                <li key={group.key} className="rounded-xl border bg-card p-4 shadow-sm" data-visit="shop">
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full text-sm font-bold text-white" style={{ background: "#E4682C" }} aria-hidden>
                      {index + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h2 className="font-bold break-words">{group.shopName}</h2>
                      {group.address && <p className="text-muted-foreground text-xs leading-5 break-words">{group.address}</p>}
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <button
                        type="button"
                        className="h-11 w-11 rounded-lg border border-border bg-card text-sm disabled:opacity-40"
                        disabled={index === 0}
                        aria-label={`${group.shopName}を1つ前へ`}
                        onClick={() => update({ ...plan, order: moveShop(keys, group.key, -1) })}
                      >
                        ▲
                      </button>
                      <button
                        type="button"
                        className="h-11 w-11 rounded-lg border border-border bg-card text-sm disabled:opacity-40"
                        disabled={index === groups.length - 1}
                        aria-label={`${group.shopName}を1つ後ろへ`}
                        onClick={() => update({ ...plan, order: moveShop(keys, group.key, 1) })}
                      >
                        ▼
                      </button>
                    </div>
                  </div>
                  <ul className="mt-2 space-y-1 text-sm">
                    {group.cars.map((car) => (
                      <li key={car.id}>
                        <Link href={`/listings/${car.id}`} className="inline-flex min-h-11 items-center underline underline-offset-4">
                          {displayName(car)}
                          {car.totalPrice ? `（${car.totalPrice}）` : ""}
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <label className="mt-2 block text-xs font-bold">
                    <span className="text-muted-foreground">メモ（時間・持ち物など）</span>
                    <input
                      defaultValue={plan.notes[group.key] ?? ""}
                      maxLength={200}
                      placeholder="例：10時に予約、下取り車の車検証"
                      className="border-border mt-1 h-11 w-full rounded-lg border bg-background px-3 text-sm font-normal"
                      onBlur={(event) => {
                        const notes = { ...plan.notes };
                        const value = event.target.value.trim();
                        if (value) notes[group.key] = value;
                        else delete notes[group.key];
                        update({ ...plan, notes });
                      }}
                    />
                  </label>
                  {group.address || group.shopName !== "販売店不明" ? (
                    <a
                      href={mapSearchUrl(group.shopName, group.address)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 inline-flex min-h-11 items-center text-sm font-bold underline underline-offset-4"
                      style={{ color: "#7A2E0B" }}
                    >
                      地図で探す（Googleマップが開きます）
                    </a>
                  ) : null}
                </li>
              );
            })}
          </ol>
        )}
      </main>
    </>
  );
}
