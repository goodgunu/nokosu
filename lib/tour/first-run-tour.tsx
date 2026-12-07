"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { browserStorage, markTourDone, tourKey } from "./tour-state";

export type TourSite = "oku" | "nokosu";

export type FirstRunTourProps = { site: TourSite; onDone: () => void };

type Step = {
  title: string;
  body: string;
  /** 光らせる場所の候補（前から順に探す。見つからなければ画面の真ん中に案内だけ出す） */
  target?: string[];
};

// 通知の設定（読み込めなかった時は、LINEの友だち追加の案内）
const NOTIFY_TARGETS = ["#notify-setting", "#line-add-card", '[data-section="line-add"]'];

// 貼る → 残る → 知らせる
const STEPS: Record<TourSite, Step[]> = {
  oku: [
    {
      title: "まず1件、貼って残す",
      body: "気になる出品ページのURLを、この欄に貼って「おく」を押すだけ。ヤフオクやメルカリなどの共有メニューから、公式LINE「おく」へ送っても残せます。",
      target: ["#yahoo-url"],
    },
    {
      title: "ここにカードで残ります",
      body: "タイトル・価格・写真・終了日時をカードに記録し、毎朝1回たしかめます。出品が消えても、残した内容はここで見返せます。2件以上なら選んで並べて比べられます。",
      target: ['[data-library="paged"]', '[data-empty="none"]'],
    },
    {
      title: "値下げ・終了をLINEで知らせる",
      body: "LINEの通知をオンにすると、値下げや終了間近を「おく」がLINEでお知らせします。",
      target: NOTIFY_TARGETS,
    },
  ],
  nokosu: [
    {
      title: "まず1台、貼って残す",
      body: "気になる中古車の詳細ページURL（カーセンサー・グーネット・カババ・ヤフオク）を、この欄に貼るだけ。各アプリの共有ボタンから、公式LINE「のこす」へ送っても残せます。",
      target: ["#carsensor-url"],
    },
    {
      title: "ここにカードで残ります",
      body: "価格・写真・スペック・掲載状況をカードに記録し、毎朝たしかめます。掲載が終わっても、残した内容はここで見返せます。2台以上なら選んで並べて比べられます。",
      target: ['[data-library="paged"]', '[data-library="empty"]'],
    },
    {
      title: "値下げ・掲載終了をLINEで知らせる",
      body: "LINEの通知をオンにすると、値下げや掲載終了を「のこす」がLINEでお知らせします。",
      target: NOTIFY_TARGETS,
    },
  ],
};

const RING: Record<TourSite, string> = { oku: "#ffdc00", nokosu: "#E4682C" };

function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function findTarget(selectors?: string[]): HTMLElement | null {
  for (const sel of selectors ?? []) {
    const el = document.querySelector<HTMLElement>(sel);
    if (!el) continue;
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return el;
  }
  return null;
}

const CSS = `
.fr-tour-layer{position:fixed;inset:0;z-index:80}
.fr-tour-layer[data-dim="1"]{background:rgb(0 0 0 / .45)}
.fr-tour-hole{position:fixed;z-index:80;pointer-events:none;border-radius:14px;outline:3px solid var(--fr-ring);outline-offset:2px;box-shadow:0 0 0 200vmax rgb(0 0 0 / .45)}
.fr-tour-card{position:fixed;left:12px;right:12px;z-index:81;margin:0 auto;max-width:420px;max-height:calc(100dvh - 24px);overflow:auto;padding:16px;border-radius:18px;background:#fff;color:#111;box-shadow:0 12px 36px rgb(0 0 0 / .28);font-size:15px;line-height:1.7;animation:fr-tour-in .2s ease-out both}
.fr-tour-card[data-pos="top"]{top:calc(12px + env(safe-area-inset-top))}
.fr-tour-card[data-pos="bottom"]{bottom:calc(12px + env(safe-area-inset-bottom))}
.fr-tour-card[data-pos="center"]{top:50%;translate:0 -50%}
html.dark .fr-tour-card{background:#26262a;color:#ececec;box-shadow:0 12px 36px rgb(0 0 0 / .6),0 0 0 1px rgb(255 255 255 / .1)}
.fr-tour-card h2{margin:0 2.5rem .25rem 0;font-size:1.05em;font-weight:700;line-height:1.5}
.fr-tour-card p{margin:0}
.fr-tour-count{font-size:12px;font-weight:700;opacity:.7}
.fr-tour-close{position:absolute;top:6px;right:6px;display:inline-flex;width:44px;height:44px;align-items:center;justify-content:center;border-radius:999px;color:inherit}
.fr-tour-actions{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8px;margin-top:14px}
.fr-tour-actions button{min-height:44px;padding:0 16px;border-radius:999px;font-weight:700;font-size:14px}
.fr-tour-primary{background:#111;color:#fff}
html.dark .fr-tour-primary{background:#ececec;color:#111}
.fr-tour-secondary{color:inherit;text-decoration:underline;text-underline-offset:3px}
.fr-tour-card button:focus-visible{outline:2px solid currentColor;outline-offset:2px}
@keyframes fr-tour-in{from{opacity:0;transform:translateY(8px)}}
@media (prefers-reduced-motion: reduce){.fr-tour-card{animation:none}}
`;

/**
 * はじめての人向けの3ステップの案内。どのステップでも「×」「スキップ」・Esc で閉じられ、
 * 閉じた・見終わった時点で二度と出ません（localStorage の「サイト名-tour-done」）。
 * 下のボタン類をふさぎっぱなしにしないよう、光らせる場所と反対側（上か下）に出します。
 */
export function FirstRunTour({ site, onDone }: FirstRunTourProps) {
  const steps = STEPS[site];
  const [i, setI] = useState(0);
  const [pos, setPos] = useState<"top" | "bottom" | "center">("center");
  const [hole, setHole] = useState<{ top: number; left: number; width: number; height: number } | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const restoreRef = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const bodyId = useId();
  const step = steps[i];
  const last = i === steps.length - 1;

  const finish = useCallback(
    (thenFocus?: HTMLElement | null) => {
      markTourDone(browserStorage(), tourKey(site));
      onDone();
      const to = thenFocus ?? restoreRef.current;
      if (to && document.contains(to)) to.focus({ preventScroll: Boolean(!thenFocus) });
    },
    [site, onDone],
  );

  // 開いた時点のフォーカスを覚えておき、閉じたら戻す
  useEffect(() => {
    restoreRef.current = document.activeElement as HTMLElement | null;
  }, []);

  // ステップごとに、場所を画面に入れて光らせ（上に穴の空いた暗幕を重ねるだけ。ページ側には触らない）、案内を反対側に置く
  useEffect(() => {
    const el = findTarget(step.target);
    if (el) el.scrollIntoView({ block: "center", behavior: reducedMotion() ? "auto" : "smooth" });
    const measure = () => {
      if (!el) {
        setHole(null);
        setPos("center");
        return;
      }
      const r = el.getBoundingClientRect();
      setHole({ top: r.top - 4, left: r.left - 4, width: r.width + 8, height: r.height + 8 });
      setPos(r.top + r.height / 2 > window.innerHeight / 2 ? "top" : "bottom");
    };
    const raf = window.requestAnimationFrame(measure);
    const t = window.setTimeout(measure, reducedMotion() ? 0 : 450);
    window.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(t);
      window.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
  }, [step]);

  // フォーカスを案内の中に閉じ込める。Esc で閉じる
  useEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    card.querySelector<HTMLElement>("[data-tour-primary]")?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        finish();
        return;
      }
      if (e.key !== "Tab") return;
      const items = [...card.querySelectorAll<HTMLElement>("button, a[href]")].filter((b) => !b.hasAttribute("disabled"));
      if (items.length === 0) return;
      const first = items[0];
      const lastItem = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || !card.contains(document.activeElement))) {
        e.preventDefault();
        lastItem.focus();
      } else if (!e.shiftKey && (document.activeElement === lastItem || !card.contains(document.activeElement))) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [i, finish]);

  const turnOnNotify = () => {
    const setting = findTarget(NOTIFY_TARGETS);
    if (setting) setting.scrollIntoView({ block: "start", behavior: reducedMotion() ? "auto" : "smooth" });
    const control = setting?.querySelector<HTMLElement>("button, a[href], input");
    finish(control ?? setting);
  };

  return (
    <>
      <style>{CSS}</style>
      <div className="fr-tour-layer" data-dim={hole ? "0" : "1"} aria-hidden="true" />
      {hole && <div className="fr-tour-hole" aria-hidden="true" style={{ ...hole, ["--fr-ring" as string]: RING[site] }} />}
      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        className="fr-tour-card"
        data-pos={pos}
        data-tour-step={i + 1}
      >
        <button type="button" className="fr-tour-close" aria-label="案内を閉じる" onClick={() => finish()}>
          <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        <p className="fr-tour-count" aria-live="polite">
          {i + 1} / {steps.length}
        </p>
        <h2 id={titleId}>{step.title}</h2>
        <p id={bodyId}>{step.body}</p>
        <div className="fr-tour-actions">
          {last ? (
            <>
              <button type="button" className="fr-tour-secondary" onClick={() => finish()}>
                はじめる
              </button>
              <button type="button" className="fr-tour-primary" data-tour-primary onClick={turnOnNotify}>
                通知をオンにする
              </button>
            </>
          ) : (
            <>
              <button type="button" className="fr-tour-secondary" onClick={() => finish()}>
                スキップ
              </button>
              <button type="button" className="fr-tour-primary" data-tour-primary onClick={() => setI(i + 1)}>
                次へ
              </button>
            </>
          )}
        </div>
      </div>
    </>
  );
}
