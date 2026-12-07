"use client";

import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { useEffect, useState } from "react";
import { ArchiveImage } from "@/components/archive-image";
import { carsensorMarketUrl } from "@/lib/carsensor-market-link";
import { rememberPhotoOrigin } from "@/lib/listing-cache";
import { DistributionBar, NAV_FORWARD, vtStyle } from "@/lib/motion";
import { fetchListings, photoSrc } from "@/lib/remote";
import { sameModelDistribution, sameModelKey, sameModelMarket, type SameModelMarket } from "@/lib/same-model-market";
import type { ArchiveRecord } from "@/lib/types";

function CarsensorMarketLink({ record }: { record: ArchiveRecord }) {
  const href = carsensorMarketUrl(record);
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full border px-3 text-xs font-bold"
      style={{ borderColor: "#F0C8AE", color: "#7A2E0B", background: "#FFF7F0" }}
      data-same-model="carsensor-link"
    >
      カーセンサーでこの車種の相場を見る
      <ExternalLink className="size-3.5 shrink-0" aria-hidden />
    </a>
  );
}

export function SameModelMarketCard({ record }: { record: ArchiveRecord }) {
  const [market, setMarket] = useState<SameModelMarket | null | undefined>(undefined);
  const key = sameModelKey(record);

  useEffect(() => {
    let cancelled = false;
    if (!key) {
      setMarket(null);
      return;
    }
    fetchListings()
      .then((listings) => {
        if (!cancelled) setMarket(sameModelMarket(record, listings));
      })
      .catch(() => {
        if (!cancelled) setMarket(null);
      });
    return () => {
      cancelled = true;
    };
  }, [record.id, key, record.totalPrice, record.basePrice, record.priceYen, record.maker, record.model, record.title]);

  if (!key) return null;
  if (market === undefined) {
    return (
      <section className="mt-8 rounded-xl border bg-card px-4 py-3 shadow-sm" style={{ borderColor: "#F0C8AE" }} data-section="same-model">
        <p className="text-muted-foreground text-xs leading-5">同じ車種の相場を調べています…</p>
        <CarsensorMarketLink record={record} />
      </section>
    );
  }
  if (!market || market.count < 2) {
    return (
      <section className="mt-8 rounded-xl border bg-card px-4 py-3 shadow-sm" style={{ borderColor: "#F0C8AE" }} data-section="same-model">
        <h2 className="text-sm font-bold">同じ車種の相場</h2>
        <p className="text-muted-foreground mt-1 text-xs leading-5" data-same-model="hint">
          同じ車種（{key}）をもう1台保存すると、自分の保存履歴の中で相場を比べられます。
        </p>
        <CarsensorMarketLink record={record} />
      </section>
    );
  }

  const cheaper = market.vsAvgYen < 0;
  const badgeStyle = cheaper
    ? { background: "#E8F8EE", color: "#046C30" }
    : market.vsAvgYen > 0
      ? { background: "#FFF1E6", color: "#7A2E0B" }
      : { background: "#F5F5F4", color: "#57534E" };

  return (
    <section className="mt-8 rounded-xl border bg-card px-4 py-4 shadow-sm" style={{ borderColor: "#F0C8AE" }} data-section="same-model">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-bold">同じ車種の相場（{market.key}）</h2>
        <p className="text-muted-foreground text-xs">{market.count}台中 {market.rank}番目に安い</p>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        {[
          { label: "最安", value: market.minDisplay },
          { label: "平均", value: market.avgDisplay },
          { label: "最高", value: market.maxDisplay },
        ].map((item) => (
          <div key={item.label} className="rounded-lg px-2 py-2" style={{ background: "#FFF7F0" }}>
            <p className="text-xs font-bold" style={{ color: "#7A2E0B" }}>{item.label}</p>
            <p className="mt-1 text-sm font-extrabold tabular-nums" style={{ color: "#E4682C" }}>{item.value}</p>
          </div>
        ))}
      </div>

      {/* 最安〜最高の棒。画面に入ると伸びて、この車のマーカーがすべって止まる */}
      <DistributionBar className="mt-4" {...sameModelDistribution(market)}>
        <div className="text-muted-foreground mt-1 flex justify-between text-xs" aria-hidden>
          <span>安い</span>
          <span>この車</span>
          <span>高い</span>
        </div>
      </DistributionBar>

      <p className="mt-3 inline-flex rounded-full px-2.5 py-1 text-xs font-bold" style={badgeStyle} data-same-model="vs-avg">
        {market.vsAvgLabel}
      </p>

      {market.peers.length > 0 && (
        <ul className="mt-3 space-y-2 border-t pt-3" style={{ borderColor: "#F0C8AE" }}>
          {market.peers.map((peer) => (
            <li key={peer.id}>
              <Link
                href={`/listings/${peer.id}`}
                className="flex min-h-11 items-center gap-3 text-sm"
                data-same-model-peer={peer.id}
                transitionTypes={[NAV_FORWARD]}
                onClick={() => rememberPhotoOrigin(peer.id, "mkt-photo")}
              >
                {peer.photoCount > 0 ? (
                  <span
                    className="bg-muted block aspect-[4/3] w-14 shrink-0 overflow-hidden rounded-md"
                    style={{ ...vtStyle("mkt-photo", peer.id), viewTransitionClass: "motion-morph" }}
                  >
                    <ArchiveImage src={photoSrc(peer.id, 0, peer.updatedAt)} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
                  </span>
                ) : null}
                <span className="min-w-0 flex-1 truncate font-bold" style={{ color: "#7A2E0B" }}>
                  {peer.name}
                  {peer.availability === "ended" ? <span className="text-muted-foreground ml-1 text-xs font-normal">掲載終了（記録あり）</span> : null}
                </span>
                <span className="shrink-0 tabular-nums font-extrabold" style={{ color: "#E4682C" }}>{peer.display}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <CarsensorMarketLink record={record} />
    </section>
  );
}
