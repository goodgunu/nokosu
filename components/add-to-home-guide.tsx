"use client";

import { useEffect, useId, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { Collapse, useCollapse } from "@/lib/motion";

export type AddToHomeGuideProps = {
  /** 案内に出すアプリ名（例: "おく" / "のこす"） */
  appName: string;
  /**
   * "lp"（標準）はトップ用の手順カード。最初から手順が見えます。
   * "app" はログイン後用のコンパクトな折りたたみ。閉じると次回から出ません。
   */
  variant?: "lp" | "app";
  /** 色味。省略時は、このリポの標準（おく／のこす）になります */
  accent?: "oku" | "nokosu";
  className?: string;
};

type OsTab = "ios" | "android";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

const DEFAULT_ACCENT: "oku" | "nokosu" = "nokosu";
const DISMISS_EVENT = "a2hs-dismissed";

function dismissKey(appName: string) {
  return `a2hs-dismissed-${appName}`;
}

function getStandalone(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (window.matchMedia("(display-mode: standalone)").matches) return true;
    if (window.matchMedia("(display-mode: window-controls-overlay)").matches) return true;
  } catch {
    /* ignore */
  }
  return Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
}

function subscribeStandalone(onStoreChange: () => void) {
  const mqs = ["(display-mode: standalone)", "(display-mode: window-controls-overlay)"].map((q) => {
    try {
      return window.matchMedia(q);
    } catch {
      return null;
    }
  });
  for (const mq of mqs) mq?.addEventListener("change", onStoreChange);
  return () => {
    for (const mq of mqs) mq?.removeEventListener("change", onStoreChange);
  };
}

function detectOs(): OsTab {
  if (typeof navigator === "undefined") return "ios";
  const ua = navigator.userAgent || "";
  if (/Android/i.test(ua)) return "android";
  if (/iPhone|iPad|iPod/i.test(ua)) return "ios";
  if (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) return "ios";
  return "ios";
}

function subscribeNever() {
  return () => {};
}

function getTrue() {
  return true;
}

function getFalse() {
  return false;
}

function getServerOs(): OsTab {
  return "ios";
}


function useDismissed(appName: string, enabled: boolean): boolean {
  const key = dismissKey(appName);
  return useSyncExternalStore(
    (onStoreChange) => {
      if (!enabled) return () => {};
      const onStorage = (event: StorageEvent) => {
        if (event.key === key || event.key === null) onStoreChange();
      };
      window.addEventListener("storage", onStorage);
      window.addEventListener(DISMISS_EVENT, onStoreChange);
      return () => {
        window.removeEventListener("storage", onStorage);
        window.removeEventListener(DISMISS_EVENT, onStoreChange);
      };
    },
    () => {
      if (!enabled) return false;
      try {
        return localStorage.getItem(key) === "1";
      } catch {
        return false;
      }
    },
    getFalse,
  );
}

/**
 * ホーム画面への追加手順。LP とログイン後の両方で同じ部品を使います。
 *
 * <AddToHomeGuide appName="おく" variant="lp" />
 * <AddToHomeGuide appName="おく" variant="app" />
 */
export function AddToHomeGuide({
  appName,
  variant = "lp",
  accent = DEFAULT_ACCENT,
  className,
}: AddToHomeGuideProps) {
  const mounted = useSyncExternalStore(subscribeNever, getTrue, getFalse);
  const standalone = useSyncExternalStore(subscribeStandalone, getStandalone, getFalse);
  const detectedOs = useSyncExternalStore(subscribeNever, detectOs, getServerOs);
  const [tabOverride, setTabOverride] = useState<OsTab | null>(null);
  const os = tabOverride ?? detectedOs;
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [installing, setInstalling] = useState(false);
  const dismissed = useDismissed(appName, variant === "app");
  const collapse = useCollapse(false);
  const uid = useId();
  const iosTabId = `${uid}-tab-ios`;
  const androidTabId = `${uid}-tab-android`;
  const iosPanelId = `${uid}-panel-ios`;
  const androidPanelId = `${uid}-panel-android`;

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (mounted && standalone) return null;
  if (variant === "app" && (!mounted || dismissed)) return null;

  const theme = accent === "nokosu" ? NOKOSU : OKU;
  const rootClass = [
    "min-w-0",
    variant === "lp" ? theme.lpCard : theme.appCard,
    className,
  ]
    .filter(Boolean)
    .join(" ");

  function selectTab(next: OsTab) {
    setTabOverride(next);
  }

  function onTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, current: OsTab) {
    const next = current === "ios" ? "android" : "ios";
    if (event.key === "ArrowRight" || event.key === "ArrowLeft" || event.key === "Home" || event.key === "End") {
      event.preventDefault();
      selectTab(next);
      const targetId = next === "ios" ? iosTabId : androidTabId;
      document.getElementById(targetId)?.focus();
    }
  }

  function dismiss() {
    try {
      localStorage.setItem(dismissKey(appName), "1");
    } catch {
      /* ignore */
    }
    try {
      window.dispatchEvent(new Event(DISMISS_EVENT));
    } catch {
      /* ignore */
    }
  }

  async function install() {
    if (!promptEvent || installing) return;
    setInstalling(true);
    try {
      await promptEvent.prompt();
      await promptEvent.userChoice;
      setPromptEvent(null);
    } catch {
      /* 手順のほうで追加できます */
    } finally {
      setInstalling(false);
    }
  }

  const tabs = (
    <div
      className={`grid grid-cols-2 gap-1 rounded-full p-1 ${theme.tabList}`}
      style={theme.tabListStyle}
      role="tablist"
      aria-label="機種の手順"
    >
      <TabButton
        id={iosTabId}
        panelId={iosPanelId}
        selected={os === "ios"}
        theme={theme}
        onClick={() => selectTab("ios")}
        onKeyDown={(e) => onTabKeyDown(e, "ios")}
      >
        iPhone
      </TabButton>
      <TabButton
        id={androidTabId}
        panelId={androidPanelId}
        selected={os === "android"}
        theme={theme}
        onClick={() => selectTab("android")}
        onKeyDown={(e) => onTabKeyDown(e, "android")}
      >
        Android
      </TabButton>
    </div>
  );

  const steps = (
    <div className="min-w-0">
      <div
        role="tabpanel"
        id={iosPanelId}
        aria-labelledby={iosTabId}
        hidden={os !== "ios"}
      >
        <ol className="mt-3 space-y-2.5">
          <Step n={1} theme={theme}>
            Safari でこのページを開き、画面下の共有ボタン
            <ShareIcon />
            （四角から上向き矢印）をタップします
          </Step>
          <Step n={2} theme={theme}>
            メニューを下へスクロールして「ホーム画面に追加」をタップします
          </Step>
          <Step n={3} theme={theme}>
            右上の「追加」をタップすると、ホーム画面にアイコンが並びます
          </Step>
        </ol>
        <p className={`mt-3 text-xs leading-5 ${theme.muted}`}>
          ※LINEの中で開いている場合は、右下のメニューから「Safariで開く」を選んでから操作してください
        </p>
      </div>
      <div
        role="tabpanel"
        id={androidPanelId}
        aria-labelledby={androidTabId}
        hidden={os !== "android"}
      >
        {promptEvent ? (
          <div className="mt-3">
            <button
              type="button"
              className={`motion-press inline-flex min-h-11 w-full items-center justify-center rounded-full px-4 text-sm font-bold ${theme.install}`}
              style={theme.installStyle}
              onClick={() => void install()}
              disabled={installing}
            >
              {installing ? "追加の画面を開いています…" : "ホーム画面に追加する"}
            </button>
            <p className={`mt-2 text-xs leading-5 ${theme.muted}`}>または、次の手順でも追加できます。</p>
          </div>
        ) : null}
        <ol className={promptEvent ? "mt-2 space-y-2.5" : "mt-3 space-y-2.5"}>
          <Step n={1} theme={theme}>
            Chrome でこのページを開き、右上のメニュー
            <KebabIcon />
            をタップします
          </Step>
          <Step n={2} theme={theme}>
            「ホーム画面に追加」または「アプリをインストール」をタップします
          </Step>
          <Step n={3} theme={theme}>
            確認画面で「追加（インストール）」をタップすると、ホーム画面にアイコンが並びます
          </Step>
        </ol>
        <p className={`mt-3 text-xs leading-5 ${theme.muted}`}>
          ※LINEの中で開いている場合は、右上のメニューから「他のアプリで開く」→ Chrome を選んでから操作してください
        </p>
      </div>
    </div>
  );

  if (variant === "app") {
    return (
      <aside className={rootClass} style={theme.appCardStyle} aria-label={`${appName}をホーム画面に追加`}>
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <p className={`text-sm font-bold ${theme.title}`} style={theme.titleStyle}>
              ホーム画面に追加
            </p>
            <p className={`mt-0.5 text-xs leading-5 ${theme.muted}`}>
              ホーム画面に追加すると、{appName}をアイコンからすぐ開けます。
            </p>
          </div>
          <button
            type="button"
            className="motion-press inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg leading-none text-[#111111] hover:bg-black/5"
            aria-label="ホーム画面への追加案内を閉じる"
            onClick={dismiss}
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button
            {...collapse.buttonProps}
            className={`motion-press inline-flex min-h-9 items-center rounded-full px-3 text-xs font-bold ${theme.install}`}
            style={theme.installStyle}
          >
            {collapse.open ? "手順を閉じる" : "手順を見る"}
          </button>
        </div>
        <Collapse {...collapse.collapseProps} className="min-w-0">
          <div className="pt-3">
            {tabs}
            {steps}
          </div>
        </Collapse>
      </aside>
    );
  }

  return (
    <section className={rootClass} style={theme.lpCardStyle} aria-label={`${appName}をホーム画面に追加`}>
      <h2 className={`text-base font-bold ${theme.title}`} style={theme.titleStyle}>
        ホーム画面に追加
      </h2>
      <p className={`mt-1 text-sm leading-6 text-[#111111]`}>
        {appName}を、アプリのようにホーム画面からすぐ開けるようにできます。
      </p>
      <div className="mt-3">{tabs}</div>
      {steps}
    </section>
  );
}

type Theme = {
  lpCard: string;
  lpCardStyle?: CSSProperties;
  appCard: string;
  appCardStyle?: CSSProperties;
  title: string;
  titleStyle?: CSSProperties;
  muted: string;
  tabList: string;
  tabListStyle?: CSSProperties;
  tabSelected: string;
  tabSelectedStyle?: CSSProperties;
  tabIdle: string;
  tabIdleStyle?: CSSProperties;
  install: string;
  installStyle?: CSSProperties;
  stepNum: string;
  stepNumStyle?: CSSProperties;
};

const OKU: Theme = {
  lpCard: "rounded-2xl border border-[#E5C200] bg-white p-4 shadow-sm sm:p-5",
  appCard: "rounded-2xl border border-[#E5C200] bg-white px-3.5 py-3 shadow-sm",
  title: "text-[#111111]",
  muted: "text-[#555555]",
  tabList: "bg-[#FAF7F2] border border-[#E5C200]",
  tabSelected: "bg-[#ffdc00] text-[#111111]",
  tabIdle: "bg-transparent text-[#111111]",
  install: "bg-[#ffdc00] text-[#111111] hover:bg-[#f5c400]",
  stepNum: "bg-[#111111] text-white",
};

const NOKOSU: Theme = {
  lpCard: "rounded-2xl border bg-white p-4 shadow-sm sm:p-5",
  lpCardStyle: { borderColor: "#F0C8AE" },
  appCard: "rounded-2xl border bg-white px-3.5 py-3 shadow-sm",
  appCardStyle: { borderColor: "#F0C8AE" },
  title: "text-[#111111]",
  muted: "text-[#555555]",
  tabList: "border bg-[#FFF6EF]",
  tabListStyle: { borderColor: "#F0C8AE" },
  tabSelected: "text-white",
  tabSelectedStyle: { background: "#E4682C", color: "#ffffff" },
  tabIdle: "bg-transparent",
  tabIdleStyle: { color: "#9C3D12" },
  install: "text-white",
  installStyle: { background: "#E4682C", color: "#ffffff" },
  stepNum: "text-white",
  stepNumStyle: { background: "#E4682C", color: "#ffffff" },
};

function TabButton({
  id,
  panelId,
  selected,
  theme,
  onClick,
  onKeyDown,
  children,
}: {
  id: string;
  panelId: string;
  selected: boolean;
  theme: Theme;
  onClick: () => void;
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
  children: string;
}) {
  return (
    <button
      type="button"
      role="tab"
      id={id}
      aria-selected={selected}
      aria-controls={panelId}
      tabIndex={selected ? 0 : -1}
      className={`motion-press min-h-9 min-w-0 rounded-full px-3 text-sm font-bold ${
        selected ? theme.tabSelected : theme.tabIdle
      }`}
      style={selected ? theme.tabSelectedStyle : theme.tabIdleStyle}
      onClick={onClick}
      onKeyDown={onKeyDown}
    >
      {children}
    </button>
  );
}

function Step({ n, theme, children }: { n: number; theme: Theme; children: ReactNode }) {
  return (
    <li className="flex min-w-0 items-start gap-2.5 text-sm leading-6 text-[#111111]">
      <span
        className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${theme.stepNum}`}
        style={theme.stepNumStyle}
        aria-hidden="true"
      >
        {n}
      </span>
      <span className="min-w-0">{children}</span>
    </li>
  );
}

function ShareIcon() {
  return (
    <svg
      className="mx-0.5 mb-0.5 inline-block align-middle"
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M8 9.5V1.8M8 1.8 5.2 4.6M8 1.8 10.8 4.6"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M3 7.2v5.5c0 .7.6 1.3 1.3 1.3h7.4c.7 0 1.3-.6 1.3-1.3V7.2"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function KebabIcon() {
  return (
    <svg
      className="mx-0.5 mb-0.5 inline-block align-middle"
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="currentColor"
      aria-hidden="true"
    >
      <circle cx="8" cy="3.2" r="1.3" />
      <circle cx="8" cy="8" r="1.3" />
      <circle cx="8" cy="12.8" r="1.3" />
    </svg>
  );
}
