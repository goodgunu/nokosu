"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";

export type SlideTab = { id: string; label: ReactNode; disabled?: boolean };

export type SlideTabsProps = {
  tabs: ReadonlyArray<SlideTab>;
  /** 選ばれているタブの id */
  value: string;
  onChange: (id: string) => void;
  /** tablist の読み上げ名（必須） */
  ariaLabel: string;
  /** タブ 1 つずつのボタンに付けるクラス（見た目はサイトごとに） */
  tabClassName?: string;
  className?: string;
  /** 付けると id="{idPrefix}-tab-{id}" と aria-controls="{idPrefix}-panel-{id}" が付きます */
  idPrefix?: string;
};

/** 選ばれたタブの下の線の位置と幅（px）。純粋関数（テスト用に切り出し） */
export function indicatorTransform(left: number, width: number): string {
  return `translate3d(${Math.round(left * 100) / 100}px, 0, 0) scaleX(${Math.max(0, Math.round(width * 100) / 100)})`;
}

/** 矢印キーで次にフォーカスするタブの番号（disabled は飛ばす）。なければ -1 */
export function nextTabIndex(tabs: ReadonlyArray<{ disabled?: boolean }>, from: number, key: string): number {
  const n = tabs.length;
  if (!n) return -1;
  const enabled = (i: number) => !tabs[i].disabled;
  if (key === "Home") return tabs.findIndex((_, i) => enabled(i));
  if (key === "End") {
    for (let i = n - 1; i >= 0; i--) if (enabled(i)) return i;
    return -1;
  }
  const step = key === "ArrowRight" ? 1 : key === "ArrowLeft" ? -1 : 0;
  if (!step) return -1;
  for (let k = 1; k <= n; k++) {
    const i = (from + step * k + n * k) % n;
    if (enabled(i)) return i;
  }
  return -1;
}

/** タブの並び順から、中身を動かす向きを決めます（純粋関数） */
export function tabDirection(order: ReadonlyArray<string>, prev: string, next: string): "forward" | "back" | "none" {
  const a = order.indexOf(prev);
  const b = order.indexOf(next);
  if (a < 0 || b < 0 || a === b) return "none";
  return b > a ? "forward" : "back";
}

/**
 * 切り替えた向きを返します。中身に data-dir={dir} と key={value} を付けると、その向きから少しスライドして出ます（.motion-tab-panel）。
 *
 * const dir = useTabDirection(ids, value);
 * <div key={value} className="motion-tab-panel" data-dir={dir} role="tabpanel">…</div>
 */
export function useTabDirection(order: ReadonlyArray<string>, value: string): "forward" | "back" | "none" {
  const [state, setState] = useState<{ value: string; dir: "forward" | "back" | "none" }>({ value, dir: "none" });
  if (state.value !== value) setState({ value, dir: tabDirection(order, state.value, value) });
  return state.value === value ? state.dir : tabDirection(order, state.value, value);
}

/**
 * アクセシブルなタブ（role=tablist / tab、矢印キー、Home / End）。選ばれたタブの下の線が、
 * transform（translateX と scaleX）だけでスライドします（タブの実寸から計算・視差効果を減らすでは瞬時）。
 * 線の色は color（currentColor）か --motion-tabs-indicator-color、太さは --motion-tabs-indicator-height。
 *
 * <SlideTabs ariaLabel="表示の切り替え" value={tab} onChange={setTab} tabs={[{ id: "info", label: "情報" }, { id: "memo", label: "メモ" }]} />
 */
export function SlideTabs({ tabs, value, onChange, ariaLabel, tabClassName, className, idPrefix }: SlideTabsProps) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const refs = useRef(new Map<string, HTMLButtonElement>());
  const [box, setBox] = useState<{ left: number; width: number } | null>(null);
  const [ready, setReady] = useState(false);

  const measure = useCallback(() => {
    const el = refs.current.get(value);
    if (!el) return setBox(null);
    setBox((cur) => (cur && cur.left === el.offsetLeft && cur.width === el.offsetWidth ? cur : { left: el.offsetLeft, width: el.offsetWidth }));
  }, [value]);

  useLayoutEffect(measure, [measure, tabs]);

  useEffect(() => {
    if (!box || ready) return;
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, [box, ready]);

  useEffect(() => {
    const list = listRef.current;
    if (!list || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(list);
    refs.current.forEach((b) => ro.observe(b));
    return () => ro.disconnect();
  }, [measure, tabs]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const from = tabs.findIndex((t) => t.id === value);
    const to = nextTabIndex(tabs, from, e.key);
    if (to < 0) return;
    e.preventDefault();
    const t = tabs[to];
    onChange(t.id);
    refs.current.get(t.id)?.focus();
  };

  const indicatorStyle: CSSProperties = box ? { transform: indicatorTransform(box.left, box.width) } : {};

  return (
    <div ref={listRef} role="tablist" aria-label={ariaLabel} className={className ? `motion-tabs ${className}` : "motion-tabs"} onKeyDown={onKeyDown}>
      {tabs.map((t) => {
        const selected = t.id === value;
        return (
          <button
            key={t.id}
            ref={(el) => {
              if (el) refs.current.set(t.id, el);
              else refs.current.delete(t.id);
            }}
            type="button"
            role="tab"
            id={idPrefix ? `${idPrefix}-tab-${t.id}` : undefined}
            aria-controls={idPrefix ? `${idPrefix}-panel-${t.id}` : undefined}
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            disabled={t.disabled}
            onClick={() => onChange(t.id)}
            className={tabClassName}
          >
            {t.label}
          </button>
        );
      })}
      <span aria-hidden="true" className="motion-tabs-indicator" data-ready={ready ? "true" : undefined} data-measured={box ? "true" : undefined} style={indicatorStyle} />
    </div>
  );
}
