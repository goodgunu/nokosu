"use client";

import { useSyncExternalStore } from "react";
import { nextThemePref, parseThemePref, themeLabel, type ThemePref } from "./theme";

declare global {
  interface Window {
    __nkApplyTheme?: () => void;
  }
}

function systemDark(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function readPref(): ThemePref {
  return parseThemePref(document.documentElement.getAttribute("data-theme-pref"));
}

// <html data-theme-pref> の変化（このボタン・別タブ・端末の設定）を追いかける
function subscribe(onChange: () => void) {
  const mo = new MutationObserver(onChange);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme-pref"] });
  return () => mo.disconnect();
}

/**
 * ヘッダーに置く、表示テーマの切り替えボタン（自動 → 反対の色 → 同じ色 → 自動）。
 * 選んだ設定は localStorage に残します。切り替えに動きは付けません（ぱっと変わる）。
 */
export function ThemeToggle({ storageKey, className = "" }: { storageKey: string; className?: string }) {
  // サーバーの HTML では null（中身なしで同じ大きさの枠だけ）。画面が動き出したら今の設定を読む
  const pref = useSyncExternalStore<ThemePref | null>(subscribe, readPref, () => null);

  const onClick = () => {
    const next = nextThemePref(pref ?? readPref(), systemDark());
    try {
      if (next === "system") localStorage.removeItem(storageKey);
      else localStorage.setItem(storageKey, next);
    } catch {
      /* 保存できなくても、この画面では切り替える */
    }
    if (window.__nkApplyTheme) window.__nkApplyTheme();
    else document.documentElement.classList.toggle("dark", next === "dark" || (next === "system" && systemDark()));
    document.documentElement.setAttribute("data-theme-pref", next);
  };

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={pref ? themeLabel(pref) : "表示の切り替え"}
      title={pref ? themeLabel(pref) : undefined}
      data-control="theme-toggle"
      className={`theme-toggle inline-flex size-11 shrink-0 items-center justify-center rounded-full ${className}`}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {pref === "light" ? (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
          </>
        ) : pref === "dark" ? (
          <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
        ) : pref === "system" ? (
          <>
            <circle cx="12" cy="12" r="8" />
            <path d="M12 4a8 8 0 0 1 0 16Z" fill="currentColor" />
          </>
        ) : null}
      </svg>
    </button>
  );
}
