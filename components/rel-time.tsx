"use client";

import { useState, useSyncExternalStore } from "react";
import { jstDateTime } from "@/lib/check-log";
import { relativeJa } from "@/lib/relative-time";

/**
 * 「3日前」を優先して出し、タップ（または title）で正確な日時（日本時間）を見せる。
 * 最初の描画は正確な日時にして、表示後に相対表示へ切り替える（サーバーとブラウザの時刻差でずれないように）。
 */
export function RelTime({ value, className = "", suffix = "" }: { value: string; className?: string; suffix?: string }) {
  const exact = jstDateTime(value);
  const now = useSyncExternalStore(subscribeMinute, minuteNow, serverNow);
  const [showExact, setShowExact] = useState(false);
  if (!exact) return null;
  const rel = now == null ? "" : relativeJa(value, now);
  const label = showExact || !rel ? `${exact}（日本時間）` : rel;
  return (
    <button
      type="button"
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        setShowExact((v) => !v);
      }}
      className={`inline cursor-pointer underline decoration-dotted underline-offset-4 ${className}`}
      title={`${exact}（日本時間）`}
      aria-label={`${rel ? `${rel}、` : ""}${exact}（日本時間）`}
    >
      <time dateTime={value}>{label}</time>
      {suffix}
    </button>
  );
}

// 1分ごとに進む時計。サーバーでは null（正確な日時を出す）にして、表示のずれを防ぐ
let current = 0;
function minuteNow(): number {
  const t = Math.floor(Date.now() / 60_000) * 60_000;
  if (t !== current) current = t;
  return current;
}
function serverNow(): number | null {
  return null;
}
function subscribeMinute(onChange: () => void): () => void {
  const timer = window.setInterval(onChange, 60_000);
  return () => window.clearInterval(timer);
}
