import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import { AccountProvider } from "@/components/account-provider";
import { Suspense } from "react";
import { MotionBoot } from "@/lib/motion/motion-boot";
import { NavProgress, PageTransition, ScrollTint, ToastHost } from "@/lib/motion";
import { NkBackToTop } from "@/components/nk-back-to-top";
import { JsonLd, buildSiteJsonLd } from "@/components/json-ld";
import { CONTACT_EMAIL, OPERATOR_NAME } from "@/lib/legal";
import { AUTH_HINT_SCRIPT } from "@/lib/auth-hint";
import { themeScript } from "@/lib/theme/theme-script";
import "./globals.css";
import "@/lib/motion/motion.css";
import "./theme-dark.css";

const SITE_URL = "https://fleet-maple-mto3zo3.vercel.app";
const SITE_DESCRIPTION = "カーセンサー・グーネット・カババ・ヤフオクの中古車掲載を、掲載終了の前に自分のアカウントへ残すメモ。値下げや掲載終了はLINEでお知らせします。";
const OG_IMAGE = { url: "/og.jpg", width: 1200, height: 630, alt: "のこす　気になった車を、消える前に残す。" };

const SITE_JSON_LD = buildSiteJsonLd({
  name: OPERATOR_NAME,
  url: SITE_URL,
  email: CONTACT_EMAIL,
  logo: `${SITE_URL}/icon.png`,
  description: SITE_DESCRIPTION,
  publisher: { name: OPERATOR_NAME, url: SITE_URL },
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "のこす｜気になった中古車を、消える前に残す",
    template: "%s · のこす",
  },
  description: SITE_DESCRIPTION,
  openGraph: {
    type: "website",
    locale: "ja_JP",
    siteName: "のこす",
    url: "/",
    title: "のこす｜気になった中古車を、消える前に残す",
    description: SITE_DESCRIPTION,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: "のこす｜気になった中古車を、消える前に残す",
    description: SITE_DESCRIPTION,
    images: [OG_IMAGE.url],
  },
  icons: {
    apple: "/apple-icon.png",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <JsonLd data={SITE_JSON_LD} />
      </head>
      <body className="bg-background text-foreground min-h-full">
        {/* 表示テーマ（ダーク）を最初の描画の前に決める。白い画面が一瞬出ないように */}
        <script dangerouslySetInnerHTML={{ __html: themeScript("nokosu-theme") }} />
        <MotionBoot />
        {/* ログインのクッキーがある人は、画面が動き出すまでトップを隠して「確認しています」を出す */}
        <script dangerouslySetInnerHTML={{ __html: AUTH_HINT_SCRIPT }} />
        <style>{`
          :root {
            --orange: #E4682C;
            --orange-ink: #7A2E0B;
            --live: #008A00;
            --green: #E4682C;
            --background: #F7F7F7;
            --foreground: #111111;
            --card: #FFFFFF;
            --card-foreground: #111111;
            --primary: #E4682C;
            --primary-foreground: #FFFFFF;
            --secondary: #F7F7F7;
            --secondary-foreground: #111111;
            --muted: #F2F2F2;
            --muted-foreground: #666666;
            --border: #E5E5E5;
            --input: #E5E5E5;
            --ring: #E4682C;
          }
        `}</style>
        <ClerkProvider
          signInUrl="/"
          signUpUrl="/"
          signInForceRedirectUrl="/"
          signUpForceRedirectUrl="/"
          signInFallbackRedirectUrl="/"
          signUpFallbackRedirectUrl="/"
        >
          <AccountProvider>
            <Suspense fallback={null}>
              <NavProgress />
            </Suspense>
            <PageTransition>{children}</PageTransition>
            <ToastHost />
          </AccountProvider>
        </ClerkProvider>
        {/* 背景の色味がスクロールでほんの少し変わる（opacity だけ・上限5%）。body に背景色があるので前面の薄い層 */}
        <ScrollTint from="#F8D3B8" to="#BFE8CF" max={0.05} layer="front" />
        {/* 下へ進んだら、右下に「一番上へ」。下のバーに重ならないよう --motion-totop-bottom を globals.css で指定 */}
        <NkBackToTop />
      </body>
    </html>
  );
}
