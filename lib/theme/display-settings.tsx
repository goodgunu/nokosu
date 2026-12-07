"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import {
  parseTextSize,
  parseThemePref,
  TEXT_SIZES,
  textSizeLabel,
  type TextSize,
  type ThemePref,
} from "./theme";

declare global {
  interface Window {
    __nkApplyTheme?: () => void;
  }
}

type Snapshot = string; // "theme|size"（useSyncExternalStore は同じ値なら再描画しないので文字列にする）

function read(): Snapshot {
  const d = document.documentElement;
  return `${parseThemePref(d.getAttribute("data-theme-pref"))}|${parseTextSize(d.getAttribute("data-text-size"))}`;
}

function subscribe(onChange: () => void) {
  const mo = new MutationObserver(onChange);
  mo.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme-pref", "data-text-size"],
  });
  return () => mo.disconnect();
}

function save(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* 保存できなくても、この画面では切り替える */
  }
}

const THEMES: { value: ThemePref; label: string }[] = [
  { value: "system", label: "自動" },
  { value: "light", label: "ライト" },
  { value: "dark", label: "ダーク" },
];

/**
 * ヘッダーに置く「表示」ボタン。押すと小さなパネルが開き、
 * 色（自動・ライト・ダーク）と文字の大きさ（標準・大きめ・特大）を選べます。
 * 選んだ設定は localStorage（storageKey と storageKey-text）に残り、次からは描画前に反映されます。
 * パネルの出し入れは opacity だけ（視差効果を減らす設定では動きなし）。
 */
export function DisplaySettings({
  storageKey,
  className = "",
}: {
  storageKey: string;
  className?: string;
}) {
  const snap = useSyncExternalStore<Snapshot | null>(
    subscribe,
    read,
    () => null,
  );
  const [theme, size] = snap
    ? (snap.split("|") as [ThemePref, TextSize])
    : [null, null];
  // パネルの位置（画面に対する px）。null なら閉じている。
  // ヘッダーは文字を大きくした時に縮めて表示するので、パネルは body 直下に出して画面の右端にそろえる。
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);
  const open = pos !== null;
  const wrapRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPos(null);
        btnRef.current?.focus();
      }
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!wrapRef.current?.contains(t) && !panelRef.current?.contains(t))
        setPos(null);
    };
    const onScroll = () => setPos(null);
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  const apply = () => {
    if (window.__nkApplyTheme) window.__nkApplyTheme();
  };
  const pickTheme = (v: ThemePref) => {
    save(storageKey, v === "system" ? null : v);
    apply();
  };
  const pickSize = (v: TextSize) => {
    save(`${storageKey}-text`, v === "m" ? null : v);
    apply();
  };

  return (
    <div
      ref={wrapRef}
      className={`display-settings relative shrink-0 ${className}`}
    >
      <button
        ref={btnRef}
        type="button"
        aria-label="表示の設定（色・文字の大きさ）"
        aria-expanded={open}
        aria-controls={panelId}
        data-control="display-settings"
        onClick={() => {
          if (open) return setPos(null);
          const r = btnRef.current!.getBoundingClientRect();
          setPos({
            top: Math.round(r.bottom + 6),
            right: 12,
          });
        }}
        className="theme-toggle inline-flex size-11 items-center justify-center rounded-full"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          width="22"
          height="22"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="8.5" cy="9" r="5.5" />
          <path d="M8.5 3.5a5.5 5.5 0 0 1 0 11Z" fill="currentColor" />
          <path d="M13 21l3.5-9 3.5 9M14.2 18h4.6" />
        </svg>
      </button>
      {pos &&
        createPortal(
          <div
            ref={panelRef}
            id={panelId}
            role="dialog"
            aria-label="表示の設定"
            className="display-settings-panel"
            style={{ top: pos.top, right: pos.right }}
          >
            <fieldset>
              <legend>色</legend>
              <div className="display-settings-seg">
                {THEMES.map((t) => (
                  <button
                    key={t.value}
                    type="button"
                    aria-pressed={theme === t.value}
                    onClick={() => pickTheme(t.value)}
                    data-control={`theme-${t.value}`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend>文字の大きさ</legend>
              <div className="display-settings-seg">
                {TEXT_SIZES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={size === s}
                    onClick={() => pickSize(s)}
                    data-control={`text-${s}`}
                  >
                    {textSizeLabel(s)}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>,
          document.body,
        )}
    </div>
  );
}
