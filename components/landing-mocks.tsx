import Image from "next/image";
import { SpecChip } from "@/components/spec-chip";
import { SOURCE_BADGE_CLASS } from "@/components/source-badge";
import { SOURCE_LABEL } from "@/lib/sites";

const ORANGE = "#E4682C";

function Price({ size = 22 }: { size?: number }) {
  return (
    <p className="flex items-baseline gap-1 leading-none">
      <span className="text-[10px] font-bold" style={{ color: "#666666" }}>支払総額</span>
      <span className="font-extrabold tabular-nums" style={{ color: ORANGE, fontSize: size }}>138.6</span>
      <span className="text-[11px] font-bold">万円</span>
    </p>
  );
}

function Badge() {
  return (
    <span className={`inline-flex shrink-0 items-center rounded-full border px-1.5 py-0.5 text-[9px] leading-none font-bold ${SOURCE_BADGE_CLASS.carsensor}`}>
      {SOURCE_LABEL.carsensor}
    </span>
  );
}

export function MiniCard({ ended }: { ended: boolean }) {
  return (
    <div className="flex overflow-hidden rounded-2xl border bg-white shadow-sm">
      <div className="relative w-[40%] shrink-0 self-stretch bg-[#F2F2F2]">
        <Image src="/86-card-2.jpg" alt="" fill sizes="140px" className={`object-cover ${ended ? "grayscale" : ""}`} style={{ objectPosition: "20% 50%" }} />
      </div>
      <div className="min-w-0 flex-1 border-l-2 p-2.5" style={{ borderColor: ORANGE }}>
        <p className="text-[10px] font-medium" style={{ color: "#666666" }}>トヨタ</p>
        <p className="text-[13px] leading-snug font-bold">86 GT</p>
        <div className="mt-1"><Price size={20} /></div>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-1 gap-y-1 text-[11px]">
          <Badge />
          <span className={ended ? "font-bold text-black" : "font-bold text-live"}>{ended ? "掲載終了" : "掲載中"}</span>
          <span className="text-muted-foreground"> ・ 検討中</span>
        </p>
      </div>
    </div>
  );
}

// 1枚のカードが「掲載中」から「掲載終了」に変わっても、写真とメモが残ることを見せる。
// 画面に入ると1回だけ、状態の表示がクロスフェードする（opacity のみ。繰り返さない）。動きは globals.css の .kc-*
export function MockList() {
  return (
    <div role="img" aria-label="掲載中だった車が掲載終了になっても、写真とメモが残る（サンプル）" className="kc mt-4">
      <div className="flex overflow-hidden rounded-2xl border bg-white shadow-sm">
        <div className="relative w-[40%] shrink-0 self-stretch bg-[#F2F2F2]">
          <Image src="/86-card-2.jpg" alt="" fill sizes="140px" className="object-cover" style={{ objectPosition: "20% 50%" }} />
          <span className="kc-ended-tag absolute top-1.5 left-1.5 rounded-full bg-black/75 px-2 py-0.5 text-[10px] leading-none font-bold text-white">掲載終了</span>
        </div>
        <div className="min-w-0 flex-1 border-l-2 p-2.5" style={{ borderColor: ORANGE }}>
          <p className="text-[10px] font-medium" style={{ color: "#666666" }}>トヨタ</p>
          <p className="text-[13px] leading-snug font-bold">86 GT</p>
          <div className="mt-1"><Price size={20} /></div>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-1 gap-y-1 text-[11px]">
            <Badge />
            <span className="kc-status inline-grid">
              <span className="kc-live font-bold text-live" aria-hidden>掲載中</span>
              <span className="kc-ended font-bold text-black">掲載終了</span>
            </span>
            <span className="text-muted-foreground"> ・ 検討中</span>
          </p>
          <p className="kc-memo mt-1.5 rounded-lg px-2 py-1 text-[11px] leading-4 font-bold" style={{ background: "#FFF1E6", color: "#9C3D12" }}>
            メモ「電話した。試乗OK」
          </p>
        </div>
      </div>
      <p className="mt-2 rounded-xl px-3 py-2 text-center text-[12px] leading-5 font-bold" style={{ background: "#FFFFFF", color: "#9C3D12", border: "1px solid #F0C8AE" }}>
        掲載が終わっても、写真もメモも残ります
      </p>
    </div>
  );
}

// アプリの一覧（library.tsx）の実カードと同じ構成のサンプル
export function AppCard() {
  return (
    <div className="border-border min-w-0 overflow-hidden rounded-2xl border bg-white shadow-sm">
      <div className="bg-muted relative aspect-[16/10] w-full overflow-hidden">
        <Image src="/86-card-2.jpg" alt="" fill sizes="(max-width: 359px) 280px, 320px" className="object-cover" style={{ objectPosition: "30% 50%" }} />
      </div>
      <div className="min-w-0 border-t-2 p-3 pb-3.5" style={{ borderColor: ORANGE }}>
        <p className="text-muted-foreground text-xs font-medium tracking-wide">トヨタ</p>
        <h3 className="text-[17px] leading-snug font-bold">86 GT</h3>
        <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
          <p className="flex items-baseline gap-1 leading-none whitespace-nowrap">
            <span className="text-muted-foreground text-[11px] font-bold">支払総額</span>
            <span className="text-[26px] font-extrabold tabular-nums" style={{ color: ORANGE }}>138.6</span>
            <span className="text-sm font-bold">万円</span>
          </p>
          <p className="text-muted-foreground text-[15px] whitespace-nowrap">
            車体価格 <span className="text-foreground font-medium tabular-nums">129万円</span>
          </p>
        </div>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          <SpecChip label="年式" value="2013年" />
          <SpecChip label="走行" value="5.2万km" />
          <SpecChip label="色" value="オレンジメタリック" />
        </div>
        <p className="mt-2.5 flex flex-wrap items-center gap-x-1 gap-y-1 text-xs">
          <span className={`mr-1 inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[10px] leading-none font-bold ${SOURCE_BADGE_CLASS.carsensor}`}>
            {SOURCE_LABEL.carsensor}
          </span>
          <span className="text-live font-bold">掲載中</span>
          <span className="text-muted-foreground"> ・ 検討中 ・ 愛知県</span>
        </p>
      </div>
    </div>
  );
}
