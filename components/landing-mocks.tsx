import Image from "next/image";
import { SpecChip } from "@/components/spec-chip";
import { SOURCE_BADGE_CLASS } from "@/components/source-badge";
import { SOURCE_LABEL } from "@/lib/sites";
import { Reveal } from "@/lib/motion";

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
        <Image src="/86-card-2.jpg" alt="例のトヨタ 86 GT" fill sizes="140px" className={`object-cover ${ended ? "grayscale" : ""}`} style={{ objectPosition: "20% 50%" }} />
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
          <Image src="/86-card-2.jpg" alt="例のトヨタ 86 GT" fill sizes="140px" className="object-cover" style={{ objectPosition: "20% 50%" }} />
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
        <Image src="/86-card-2.jpg" alt="例のトヨタ 86 GT" fill sizes="(max-width: 359px) 280px, 320px" className="object-cover" style={{ objectPosition: "30% 50%" }} />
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

// ログイン前のトップで「保存したあと、LINEにどんなお知らせが届くか」を見せるトーク画面の見本。
// 実際の通知（lib/notify.ts の digestText）と同じ書き方で、値下げの朝と掲載終了の朝の2通を並べる（通知は1日1通）。
// 動きは画面に入ったとき1回だけ（Reveal：transform + opacity。視差を減らす設定では動かさない）
const LINE_TALK_BG = "#7F9FCB";

function NoticeBubble({ title, children, time }: { title: string; children: React.ReactNode; time: string }) {
  return (
    <div className="flex items-start gap-1.5">
      <Image src="/nokosu-icon.jpg" alt="のこす" width={56} height={56} className="size-7 shrink-0 rounded-full object-cover" />
      <div className="flex min-w-0 flex-1 items-end gap-1">
        <div className="min-w-0 flex-1 rounded-2xl rounded-tl-sm bg-white px-3 py-2.5 text-[12px] leading-[1.6]" style={{ color: "#1C1917" }}>
          <p className="font-bold">のこすからのお知らせ</p>
          <p className="mt-1.5 font-bold" style={{ color: "#9C3D12" }}>{title}</p>
          {children}
        </div>
        <span className="shrink-0 text-[10px]" style={{ color: "#33425e" }}>{time}</span>
      </div>
    </div>
  );
}

export function LineNoticeMock() {
  return (
    <div
      role="img"
      aria-label="LINEに届くお知らせの見本。値下げ：日産 GT-R プレミアムエディション、1,280万円から1,270万円に10万円値下げ。掲載終了：トヨタ 86 GT 2013年、掲載が終わりました、記録はのこすに残っています。"
      className="mx-auto w-full max-w-sm overflow-hidden rounded-3xl shadow-lg lg:mx-0"
      style={{ background: LINE_TALK_BG }}
      data-landing="line-notice-mock"
    >
      <div className="flex items-center gap-2 px-4 pt-3 pb-2 text-[13px] font-bold" style={{ background: LINE_TALK_BG, color: "#111" }}>
        <span className="flex-1">のこす</span>
        <span className="rounded-full px-2 py-0.5 text-[10px] font-bold text-white" style={{ background: "#06C755" }}>LINE</span>
      </div>
      <div className="flex flex-col gap-3 px-3 pt-1 pb-4">
        <span className="mx-auto rounded-full px-2.5 py-0.5 text-[10px] text-white" style={{ background: "rgba(0,0,0,0.25)" }}>きのう</span>
        <Reveal variant="fade-up" delay={150}>
          <NoticeBubble title="【値下げ】1台" time="7:12">
            <p className="mt-0.5">・日産 GT-R プレミアムエディション</p>
            <p className="pl-2.5">
              <span className="tabular-nums">1,280万円 → </span>
              <span className="font-extrabold tabular-nums" style={{ color: "#9C3D12" }}>1,270万円</span>
            </p>
            <p className="mt-1 inline-flex rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: "#E7F6EC", color: "#046C30" }}>10万円値下げ</p>
          </NoticeBubble>
        </Reveal>
        <span className="mx-auto rounded-full px-2.5 py-0.5 text-[10px] text-white" style={{ background: "rgba(0,0,0,0.25)" }}>今日</span>
        <Reveal variant="fade-up" delay={650}>
          <NoticeBubble title="【掲載終了】1台" time="7:09">
            <p className="mt-0.5">・トヨタ 86 GT 2013年</p>
            <p className="pl-2.5">掲載が終わりました。記録はのこすに残っています。</p>
          </NoticeBubble>
        </Reveal>
      </div>
    </div>
  );
}
