"use client";

import dynamic from "next/dynamic";
import { SiteHeader } from "@/components/site-header";

// 一覧（ログイン後の画面）は大きいので、ログインしてから読み込む。
// ログイン前のトップ（ランディング）では一覧のJSを読まない＝初回の読み込みと実行が軽くなる。
// サーバーでは元から一覧を描いていない（ログイン確認中はランディング）ので、ssr:false で失うものはない
const Library = dynamic(() => import("@/components/library").then((m) => m.Library), {
  ssr: false,
  loading: () => (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
        <div className="min-h-[100svh]" aria-busy="true">
          <p className="text-muted-foreground mb-3 text-sm">保存を読み込んでいます</p>
          <div className="space-y-3" aria-hidden>
            {[0, 1, 2].map((i) => (
              <div key={i} className="motion-skeleton h-56 rounded-2xl border bg-black/5" />
            ))}
          </div>
        </div>
      </main>
    </>
  ),
});

export function LibraryLazy({ lineReady = false }: { lineReady?: boolean }) {
  return <Library lineReady={lineReady} />;
}
