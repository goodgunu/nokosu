"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import dynamic from "next/dynamic";
import { BadgeCheck, Camera, JapaneseYen, ListChecks, NotebookPen, Store } from "lucide-react";
import { LineNoticeMock, MockList } from "@/components/landing-mocks";
import { LoginOptions } from "@/components/login-options";
import { LineAddLink, LINE_ACCOUNT_ID, LINE_ADD_FRIEND_URL } from "@/components/line-add-link";
import { Wordmark } from "@/components/wordmark";
import { HeroHeading, KenBurns, Reveal, SectionReveal, Stagger, heroStyle } from "@/lib/motion";
import { DisplaySettings } from "@/lib/theme/display-settings";

// 画面の下のほう（LINEの使い方の見本）は、別ファイルに分けて後から読み込む。最初の画面の実行を軽くするため。
// サーバーでは先に描くので、見た目・JSなしの表示は変わらない。
const LandingLineFlow = dynamic(() => import("@/components/landing-line-flow").then((m) => m.LandingLineFlow));
// ホーム画面に追加する案内（ページの下のほう）。これも別ファイルに分けて、最初の画面の実行を軽くする
const AddToHomeGuide = dynamic(() => import("@/components/add-to-home-guide").then((m) => m.AddToHomeGuide));

const kept = [
  ["写真", "掲載の写真を選んで残す", Camera],
  ["支払総額", "本体価格と諸費用も", JapaneseYen],
  ["状態", "年式、距離、修復歴、車検", BadgeCheck],
  ["装備", "ナビ、ETC、スマートキー", ListChecks],
  ["販売店・出品者", "店名・出品者名と所在地", Store],
  ["メモ", "エアロ、車高調、ホイールなどのカスタム内容", NotebookPen],
] as const;

const SITES = ["カーセンサー", "グーネット", "カババ", "ヤフオク"] as const;

export function LandingPage() {
  const [url, setUrl] = useState("");
  const [showLogin, setShowLogin] = useState(false);
  const [xError, setXError] = useState("");
  const [urlError, setUrlError] = useState("");

  // ログイン画面の「Xで続ける」で失敗して戻ってきたときの文言（/sso-callback が保存する）
  useEffect(() => {
    const stored = sessionStorage.getItem("nokosu-x-sso-error");
    if (stored) {
      sessionStorage.removeItem("nokosu-x-sso-error");
      setXError(stored);
    }
  }, []);

  function openLogin(nextUrl?: string) {
    const pending = (nextUrl ?? url).trim();
    if (pending) sessionStorage.setItem("nokosu-pending-url", pending);
    setShowLogin(true);
  }

  return (
    <div className="min-h-full" style={{ background: "#FFFFFF", color: "#1C1917" }}>
      <header style={{ background: "#E4682C", color: "#FFFFFF" }}>
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-1.5 px-3 py-2 sm:gap-3 sm:px-7">
          <span className="shrink-0 [&_img]:h-[22px] [&_img]:w-auto sm:[&_img]:h-[26px]"><Wordmark height={26} /></span>
          <nav className="flex shrink-0 items-center gap-1 sm:gap-2.5" aria-label="ログイン">
            <DisplaySettings storageKey="nokosu-theme" className="-mx-1" />
            <a
              href="/api/auth/line-login?next=%2F"
              className="inline-flex h-11 shrink-0 items-center whitespace-nowrap rounded-full px-3 text-xs font-bold text-white sm:px-4 sm:text-sm"
              style={{ background: "#06C755" }}
              data-control="header-line"
              onClick={() => {
                const pending = url.trim();
                if (pending) sessionStorage.setItem("nokosu-pending-url", pending);
              }}
            >
              LINEではじめる
            </a>
            <button
              type="button"
              className="inline-flex h-11 shrink-0 items-center whitespace-nowrap rounded-full px-3 text-xs font-bold sm:px-4 sm:text-sm"
              style={{ background: "#FFFFFF", color: "#7A2E0B" }}
              data-control="header-other"
              onClick={() => openLogin()}
            >
              <span className="sm:hidden">ほかの方法</span>
              <span className="hidden sm:inline">メール・Googleなど</span>
            </button>
          </nav>
        </div>
      </header>
      {xError ? (
        <p role="alert" className="px-4 py-2 text-center text-xs font-bold" style={{ background: "#FEE2E2", color: "#B91C1C" }}>
          {xError}
        </p>
      ) : null}

      <section style={{ background: "#F8D3B8", color: "#1C1917" }}>
        <div className="mx-auto max-w-6xl px-4 pt-4 sm:px-7 sm:pt-8">
          {/* スマホではヒーローを横長（2:1、最大200px）にして、見出し・ボタン・URL入力欄が最初の画面に入るようにする */}
          <Reveal skip className="relative aspect-[2/1] max-h-[200px] w-full overflow-hidden rounded-3xl sm:aspect-[16/8] sm:max-h-none" data-landing="hero-image">
            {/* ゆっくり1回だけ寄る（transform のみ・枠からはみ出た分は隠れる） */}
            {/* .motion-kenburns の position:relative は Tailwind の absolute より強いので、位置は style で指定する */}
            <KenBurns seconds={22} style={{ position: "absolute", inset: 0 }}>
              <Image
                src="/gtr-hero-3.jpg"
                alt="オレンジのGT-Rの写真"
                fill
                loading="eager"
                fetchPriority="high"
                // 枠の余白を引いた幅（px-4=32px、sm:px-7=56px、最大は max-w-6xl から余白を引いた 1096px）。
                // 100vw だと、高解像度のスマホで必要以上に大きい画像を取りにいくことがある。
                sizes="(min-width: 1152px) 1096px, (min-width: 640px) calc(100vw - 56px), calc(100vw - 32px)"
                className="object-cover"
                style={{ objectPosition: "50% 55%" }}
              />
            </KenBurns>
          </Reveal>
        </div>
        <div className="mx-auto grid max-w-6xl items-center gap-4 px-4 pt-5 pb-8 sm:gap-6 sm:px-7 sm:py-12 lg:grid-cols-[minmax(0,1.15fr)_minmax(240px,0.85fr)] lg:gap-8">
          <div>
            <p className="motion-hero-in text-xs font-bold tracking-[0.14em]" style={{ ...heroStyle(0), color: "#7A2E0B" }}>
              掲載が終わる前に
            </p>
            <HeroHeading className="nk-hero mt-2 text-[1.7rem] leading-snug font-bold tracking-tight sm:text-4xl">
              {"気になった車を、\n消える前に残す。"}
            </HeroHeading>
            <p className="motion-hero-in nk-rise mt-2.5 max-w-xl text-sm leading-6 sm:mt-3 sm:text-base sm:leading-7" style={heroStyle(3)}>
              中古車の掲載は、掲載期間が終わったりページが消えたりすると開けなくなります。URLを残すと、価格も写真も、自分のアカウントに残ります。
            </p>
            <div className="motion-hero-in mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 sm:mt-5 sm:gap-3" style={heroStyle(4)}>
              <a
                href="/api/auth/line-login?next=%2F"
                className="motion-press inline-flex h-12 items-center justify-center rounded-full px-6 text-sm font-bold text-white shadow-sm"
                style={{ background: "#06C755" }}
                data-control="hero-line"
                onClick={() => {
                  const pending = url.trim();
                  if (pending) sessionStorage.setItem("nokosu-pending-url", pending);
                }}
              >
                LINEではじめる（無料）
              </a>
              <button
                type="button"
                className="inline-flex h-11 items-center text-xs font-bold underline underline-offset-4 sm:text-sm"
                style={{ color: "#7A2E0B" }}
                onClick={() => openLogin()}
              >
                メール・Googleなどでログイン
              </button>
            </div>
            <p className="motion-hero-in mt-2 text-xs leading-5 sm:mt-3 sm:text-sm sm:leading-6" style={{ ...heroStyle(5), color: "#7A2E0B" }}>
              カーセンサー・グーネットなどの共有ボタンから、公式LINE「のこす」に送っても残せます。
            </p>
          </div>
          <Reveal
            as="form"
            variant="fade-up"
            immediate
            index={2}
            className="text-foreground rounded-xl bg-white p-4"
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              const value = url.trim();
              if (!value) {
                setUrlError("中古車の詳細ページのURLを貼ってください。");
                document.getElementById("landing-url")?.focus();
                return;
              }
              if (!/^https?:\/\//i.test(value)) {
                setUrlError("「https://」から始まるURLを貼ってください。");
                document.getElementById("landing-url")?.focus();
                return;
              }
              setUrlError("");
              openLogin(value);
            }}
          >
            <p className="text-sm font-bold">対応サイト</p>
            <ul className="mt-1.5 flex flex-wrap gap-1.5" aria-label="対応サイト" data-landing="sites">
              {SITES.map((site) => (
                <li key={site} className="rounded-full px-2.5 py-1 text-xs font-bold" style={{ background: "#FFF1E6", color: "#7A2E0B" }}>
                  {site}
                </li>
              ))}
            </ul>
            <label htmlFor="landing-url" className="mt-3 block text-xs" style={{ color: "#57534E" }}>
              中古車の詳細ページのURL
            </label>
            <input
              id="landing-url"
              value={url}
              onChange={(event) => {
                setUrl(event.target.value);
                if (urlError) setUrlError("");
              }}
              placeholder="https://… をここに貼る"
              className="mt-1.5 w-full rounded-lg border px-3 py-3 text-base sm:text-sm"
              style={{ borderColor: urlError ? "#DC2626" : "#E5E5E5" }}
              inputMode="url"
              autoCapitalize="off"
              autoCorrect="off"
              aria-invalid={urlError ? true : undefined}
              aria-describedby={urlError ? "landing-url-error" : undefined}
            />
            {urlError ? (
              <p id="landing-url-error" role="alert" className="mt-1.5 text-xs font-bold" style={{ color: "#B91C1C" }}>
                {urlError}
              </p>
            ) : null}
            <button type="submit" className="motion-press mt-2.5 w-full rounded-lg py-3 text-[15px] font-bold text-white" style={{ background: "#E4682C" }} >
              掲載を残す
            </button>
            <p className="text-muted-foreground mt-2.5 text-xs leading-5">
              価格、写真、装備、販売店を読み取ります。写真はあとから選べます。
            </p>
          </Reveal>
        </div>
      </section>

      <section id="daily-check" style={{ background: "#E7692F", color: "#FFFFFF" }}>
        <Stagger className="mx-auto grid max-w-6xl items-center gap-6 px-4 py-9 sm:px-7 sm:py-12 lg:grid-cols-2 lg:gap-12">
          <div>
            <p className="text-xs font-bold tracking-[0.14em] text-white/90">毎朝7時ごろに自動チェック</p>
            <h2 className="mt-2 text-[1.65rem] leading-snug font-extrabold tracking-tight sm:text-4xl">
              毎朝、自動で確認。
              <br />
              値下げも掲載終了もわかる。
            </h2>
            <p className="mt-3 max-w-md text-sm leading-7 text-white/95 sm:text-base">
              残した掲載は、毎朝7時ごろに自動でチェックします。価格が変わると一覧に出ます。
            </p>
            <div className="mt-5 max-w-md rounded-2xl bg-white p-4 shadow-lg" style={{ color: "#1C1917" }} data-promo-line>
              <p className="flex items-center gap-2 text-base font-extrabold">
                <span className="grid size-7 shrink-0 place-items-center rounded-full" style={{ background: "#06C755" }} aria-hidden>
                  <Image src="/icon-line.png" alt="" width={16} height={15} />
                </span>
                値下げや掲載終了を、LINEでお知らせ
              </p>
              <p className="mt-2 text-sm leading-6" style={{ color: "#57534E" }}>
                LINEで連携すると、一覧でお気に入り（♡）に入れた車の値下げや掲載終了が見つかった朝に、LINEへお知らせが届きます（1日1通にまとめます）。
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <a
                  href="/api/auth/line-login?next=%2F"
                  className="motion-press inline-flex h-11 items-center justify-center rounded-full px-5 text-sm font-bold text-white"
                  style={{ background: "#06C755" }}
                  onClick={() => {
                    const pending = url.trim();
                    if (pending) sessionStorage.setItem("nokosu-pending-url", pending);
                  }}
                >
                  LINEではじめる（無料）
                </a>
              </div>
            </div>
          </div>
          <div className="relative mx-auto w-full max-w-sm overflow-hidden rounded-2xl bg-white shadow-lg lg:mx-0" style={{ color: "#1C1917" }} data-promo-card>
            <div className="relative aspect-[16/10] w-full">
              <Image src="/gtr-hero-3.jpg" alt="例のオレンジのGT-R" fill sizes="(min-width: 1024px) 384px, 90vw" className="object-cover" style={{ objectPosition: "30% 50%" }} />
              <span className="absolute top-2.5 left-2.5 rounded-full px-2.5 py-0.5 text-xs font-bold text-white shadow" style={{ background: "#E7692F" }}>例</span>
            </div>
            <div className="border-t-2 p-4" style={{ borderTopColor: "#E7692F" }}>
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium" style={{ color: "#44403C" }}>日産</p>
                <span className="text-xs" style={{ color: "#44403C" }}>今朝の確認</span>
              </div>
              <p className="mt-0.5 text-[17px] leading-snug font-bold">GT-R プレミアムエディション</p>
              <Reveal variant="fade" className="pd">
                <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <span className="text-xs font-bold" style={{ color: "#44403C" }}>支払総額</span>
                  <span className="pd-old text-base font-bold tabular-nums line-through decoration-2" style={{ color: "#57534E" }}>1,280万円</span>
                  <span className="pd-arrow text-[20px] font-bold" style={{ color: "#E7692F" }} aria-hidden>→</span>
                  <span className="pd-new text-[2rem] leading-none font-extrabold tabular-nums" style={{ color: "#E7692F" }}>1,270<span className="text-sm font-bold" style={{ color: "#1C1917" }}>万円</span></span>
                </div>
                <p className="pd-badge mt-3 inline-flex items-center rounded-full px-3 py-1 text-sm font-bold" style={{ background: "#E7F6EC", color: "#046C30" }}>
                  10万円値下げ
                </p>
              </Reveal>
              <p className="mt-2.5 text-xs leading-5" style={{ color: "#44403C" }}>※ 表示のイメージです。実際の金額ではありません。</p>
            </div>
          </div>
        </Stagger>
        <SectionReveal as="div" once className="mx-auto grid max-w-6xl items-center gap-5 px-4 pb-10 sm:px-7 sm:pb-12 lg:grid-cols-2 lg:gap-12" data-landing="line-notice">
          <div className="lg:order-2">
            <p className="text-xs font-bold tracking-[0.14em] text-white/90">LINEに届くお知らせ</p>
            <h2 className="mt-2 text-xl leading-snug font-extrabold sm:text-2xl">値下げの朝も、掲載が終わった朝も、LINEでわかる。</h2>
            <p className="mt-2 max-w-md text-sm leading-7 text-white/95">
              お気に入り（♡）に入れた車に変化があった朝は、こんなお知らせが1日1通にまとまって届きます。リンクから、のこすに残した写真とメモをすぐ開けます。
            </p>
            <p className="mt-2 text-xs leading-6 text-white/90">※ 表示のイメージです。実際の車・金額ではありません。</p>
          </div>
          <LineNoticeMock />
        </SectionReveal>
      </section>

      {showLogin && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
          onClick={(event) => {
            if (event.target === event.currentTarget) setShowLogin(false);
          }}
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-5">
            <p className="text-xs font-bold tracking-[0.14em]" style={{ color: "#7A2E0B" }}>ログイン・新規登録</p>
            <h2 className="mt-1 text-lg font-bold">のこすをはじめる</h2>
            <p className="text-muted-foreground mt-1 mb-4 text-xs leading-5">はじめての方は、そのまま登録されます。登録済みの方はそのままログインできます。</p>
            <LoginOptions />
            <button type="button" className="text-muted-foreground mt-3 w-full text-xs" onClick={() => setShowLogin(false)}>
              閉じる
            </button>
          </div>
        </div>
      )}

      <section className="px-4 py-8 sm:px-7" style={{ background: "#FFF6EF" }}>
        <div className="mx-auto max-w-6xl">
          <h2 className="text-lg font-bold">アカウントに残るもの</h2>
          <Stagger as="ul" variant="fade" step={30} className="mt-3 grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-3">
            {kept.map(([title, body, Icon]) => (
              <li key={title} className="rounded-2xl border bg-white p-3.5 shadow-sm sm:p-4" style={{ borderColor: "#F0C8AE" }}>
                <span className="grid size-9 place-items-center rounded-xl text-white" style={{ background: "#E4682C" }}>
                  <Icon className="size-[18px]" aria-hidden />
                </span>
                <p className="mt-2.5 text-sm font-bold">{title}</p>
                <p className="mt-1 text-xs leading-5" style={{ color: "#44403C" }}>{body}</p>
              </li>
            ))}
          </Stagger>
        </div>
      </section>

      <section id="after" className="px-4 pt-5 pb-7 sm:px-7" style={{ background: "#F9E3D0" }}>
        <div className="mx-auto max-w-6xl">
          <Reveal className="max-w-md">
            <h2 className="text-lg font-bold">残る</h2>
            <p className="text-muted-foreground mt-1 text-sm leading-6">掲載が終わっても、アカウントに残る。メモを書いたり、2〜3台を並べて比較したり、共有リンクで家族に見せたりもできます。</p>
            <MockList />
          </Reveal>
        </div>
      </section>

      <LandingLineFlow />

      <section style={{ background: "#E7F6EC" }}>
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-7">
          <Reveal variant="fade">
            <h2 className="text-lg font-bold">LINEに送ると、その場で残る</h2>
            <p className="text-muted-foreground mt-2 max-w-2xl text-sm leading-7">
              下のボタンで公式LINE「のこす」を友だち追加します。IDは {LINE_ACCOUNT_ID} です。追加したあと、各サイトの共有から「のこす」を選ぶと、アカウントに保存されます。
            </p>
            <p className="text-muted-foreground mt-2 max-w-2xl text-xs leading-6">
              ※ アカウントを作らずに友だち追加だけしてURLを送った場合、最初の1回だけ「アカウントをつないで保存」のボタンが返ります。そこから連携すると保存され、次からは送るだけで保存されます。
            </p>
            <div className="mt-4">
              <LineAddLink />
            </div>
          </Reveal>
        </div>
      </section>

      <section className="px-4 py-8 sm:px-7" style={{ background: "#FFF6EF" }} data-landing="pricing-and-storage">
        <SectionReveal as="div" once className="mx-auto max-w-6xl">
          <h2 className="text-lg font-bold">料金と保存について</h2>
          <dl className="mt-3 grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border bg-white p-4 shadow-sm" style={{ borderColor: "#F0C8AE" }}>
              <dt className="text-sm font-bold" style={{ color: "#7A2E0B" }}>料金</dt>
              <dd className="text-muted-foreground mt-1 text-xs leading-6">
                無料で使えます。有料プランへの自動移行はありません。
              </dd>
            </div>
            <div className="rounded-2xl border bg-white p-4 shadow-sm" style={{ borderColor: "#F0C8AE" }}>
              <dt className="text-sm font-bold" style={{ color: "#7A2E0B" }}>保存件数・保存期間</dt>
              <dd className="text-muted-foreground mt-1 text-xs leading-6">
                保存件数の上限はなく、ご自身で削除しないかぎり写真やメモも含めてアカウントに残ります。
              </dd>
            </div>
            <div className="rounded-2xl border bg-white p-4 shadow-sm" style={{ borderColor: "#F0C8AE" }}>
              <dt className="text-sm font-bold" style={{ color: "#7A2E0B" }}>毎朝の確認とLINE通知</dt>
              <dd className="text-muted-foreground mt-1 text-xs leading-6">
                毎朝7時ごろに価格と掲載状況を自動確認します。LINE通知は、お気に入り（♡）に入れた車だけ1日1通にまとめて届きます。
              </dd>
            </div>
          </dl>
          <p className="mt-3 text-sm">
            <a href="/faq" className="inline-flex min-h-11 items-center font-bold underline underline-offset-4" style={{ color: "#7A2E0B" }} data-landing="faq-link">
              よくある質問・料金と保存について詳しく見る
            </a>
          </p>
          <div className="mt-4" data-landing="add-to-home">
            <AddToHomeGuide appName="のこす" variant="lp" />
          </div>
        </SectionReveal>
      </section>

      <footer style={{ background: "#E4682C", color: "#FFFFFF" }}>
        <div className="mx-auto max-w-6xl px-4 pt-5 pb-4 sm:px-7">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Wordmark height={22} />
            <p className="text-xs text-white/90">気になる車を、いつでも見返せる場所。</p>
            <span className="flex-1" />
            <nav className="-mx-2 flex flex-wrap" aria-label="規約">
              <a href="/faq" className="inline-flex min-h-11 items-center px-2 text-sm font-bold underline-offset-4 hover:underline">よくある質問</a>
              <a href="/contact" className="inline-flex min-h-11 items-center px-2 text-sm font-bold underline-offset-4 hover:underline">お問い合わせ</a>
              <a href="/privacy" className="inline-flex min-h-11 items-center px-2 text-sm font-bold underline-offset-4 hover:underline">プライバシーポリシー</a>
              <a href="/terms" className="inline-flex min-h-11 items-center px-2 text-sm font-bold underline-offset-4 hover:underline">利用規約</a>
            </nav>
          </div>
          <p className="mt-2 text-xs leading-5 text-white/90" data-landing="disclaimer">
            のこすは個人が運営するサービスで、カーセンサー・グーネット・カババ・ヤフオクなど各サイトの公式サービスではありません。掲載の文章と写真の権利は、販売店・出品者と各サイトにあります。
          </p>
        </div>
      </footer>
    </div>
  );
}
