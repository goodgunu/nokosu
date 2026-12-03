"use client";

import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { DEFAULT_NOTIFY_PREFS, sanitizeNotifyPrefs, type NotifyPrefs } from "@/lib/notify-prefs";

const DROP_CHOICES: { value: NotifyPrefs["minDropYen"]; label: string }[] = [
  { value: 0, label: "すべての値下げ" },
  { value: 10000, label: "1万円以上" },
  { value: 50000, label: "5万円以上" },
  { value: 100000, label: "10万円以上" },
];
const ENDING_CHOICES: { value: NotifyPrefs["endingSoonHours"]; label: string }[] = [
  { value: 0, label: "オフ" },
  { value: 24, label: "終了24時間前" },
  { value: 72, label: "終了3日前" },
];
const HOURS = Array.from({ length: 24 }, (_, h) => h);

function Choice<T extends number>({ name, value, choices, onChange }: { name: string; value: T; choices: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={name} className="mt-2 flex flex-wrap gap-2">
      {choices.map((choice) => {
        const on = choice.value === value;
        return (
          <button
            key={choice.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(choice.value)}
            className="min-h-10 rounded-full border px-3 text-xs font-bold"
            style={on ? { background: "#E4682C", borderColor: "#E4682C", color: "#FFFFFF" } : { background: "#FFFFFF", borderColor: "#F0C8AE", color: "#7A2E0B" }}
            data-choice={`${name}-${choice.value}`}
          >
            {choice.label}
          </button>
        );
      })}
    </div>
  );
}

// 一覧に出す「LINE通知の条件」。折りたたんでおき、開くと値下げの金額・終了前リマインド・おやすみ時間帯を選べる
export function NotifyPrefsCard() {
  const [prefs, setPrefs] = useState<NotifyPrefs | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/notify-prefs", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled) setPrefs(data ? sanitizeNotifyPrefs(data) : { ...DEFAULT_NOTIFY_PREFS });
      })
      .catch(() => {
        if (!cancelled) setPrefs({ ...DEFAULT_NOTIFY_PREFS });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function update(patch: Partial<NotifyPrefs>) {
    setPrefs((current) => (current ? { ...current, ...patch } : current));
    setMessage("");
    setError("");
  }

  async function save() {
    if (!prefs || busy) return;
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const response = await fetch("/api/notify-prefs", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(prefs),
      });
      if (!response.ok) throw new Error();
      setPrefs(sanitizeNotifyPrefs(await response.json()));
      setMessage("保存しました");
    } catch {
      setError("保存できませんでした。もう一度お試しください。");
    } finally {
      setBusy(false);
    }
  }

  const current = prefs ?? DEFAULT_NOTIFY_PREFS;
  const summary = [
    current.minDropYen ? `値下げは${current.minDropYen / 10000}万円以上` : "値下げはすべて",
    current.endingSoonHours ? (current.endingSoonHours === 24 ? "終了24時間前に通知" : "終了3日前に通知") : "",
    current.quietHoursEnabled && current.quietStartHour !== current.quietEndHour ? `${current.quietStartHour}時〜${current.quietEndHour}時はおやすみ` : "",
  ]
    .filter(Boolean)
    .join(" ・ ");

  return (
    <section className="rounded-xl border bg-card px-4 py-3 shadow-sm" style={{ borderColor: "#F0C8AE" }} data-section="notify-prefs">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 text-sm leading-6">
          <h2 className="font-bold">LINE通知の条件</h2>
          <p className="text-muted-foreground text-xs leading-5" data-notify-prefs="summary">
            {prefs ? summary : "読み込んでいます…"}
          </p>
        </div>
        <button
          type="button"
          className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-full px-2 text-xs font-bold"
          style={{ color: "#7A2E0B" }}
          aria-expanded={open}
          aria-controls="notify-prefs-body"
          data-control="toggle-notify-prefs"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? "閉じる" : "変更する"}
          <ChevronDown className="size-4 transition-transform" style={{ transform: open ? "rotate(180deg)" : "none" }} aria-hidden />
        </button>
      </div>
      {open && prefs && (
        <div id="notify-prefs-body" className="mt-2 space-y-4 border-t pt-3" style={{ borderColor: "#F0C8AE" }}>
          <p className="rounded-lg px-2.5 py-1.5 text-xs font-bold" style={{ background: "#FFF1E6", color: "#7A2E0B" }}>
            LINE通知は、お気に入り（♡）の車だけに届きます。通知が多すぎると感じたら、ここで絞れます。
          </p>

          <div>
            <h3 className="text-sm font-bold">値下げのお知らせ</h3>
            <p className="text-muted-foreground text-xs leading-5">選んだ金額以上に下がったときだけ知らせます。小さな値下げも、価格の記録には残ります。</p>
            <Choice name="値下げ" value={prefs.minDropYen} choices={DROP_CHOICES} onChange={(minDropYen) => update({ minDropYen })} />
          </div>

          <div>
            <h3 className="text-sm font-bold">終了前のお知らせ</h3>
            <p className="text-muted-foreground text-xs leading-5">ヤフオクなど、終了日時がある車が対象です。同じ車へのお知らせは1回だけです。</p>
            <Choice name="終了前" value={prefs.endingSoonHours} choices={ENDING_CHOICES} onChange={(endingSoonHours) => update({ endingSoonHours })} />
          </div>

          <div>
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold">おやすみ時間</h3>
                <p className="text-muted-foreground text-xs leading-5">この時間（日本時間）は通知を送りません。送れなかった分は、次の確認のときにまとめて送ります。</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={prefs.quietHoursEnabled}
                aria-label="おやすみ時間"
                onClick={() => update({ quietHoursEnabled: !prefs.quietHoursEnabled })}
                className="relative h-7 w-12 shrink-0 rounded-full transition-colors"
                style={{ background: prefs.quietHoursEnabled ? "#E7692F" : "#D6D3D1" }}
                data-control="quiet-switch"
              >
                <span
                  className="absolute top-0.5 left-0.5 size-6 rounded-full bg-white shadow transition-transform duration-[var(--motion-dur-base)] ease-[var(--motion-ease-out)]"
                  style={{ transform: prefs.quietHoursEnabled ? "translate3d(1.25rem, 0, 0)" : "none" }}
                />
              </button>
            </div>
            {prefs.quietHoursEnabled && (
              <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                <label className="flex items-center gap-1">
                  <span className="text-xs font-bold">はじまり</span>
                  <select
                    className="min-h-10 rounded-lg border bg-white px-2 text-sm"
                    value={prefs.quietStartHour}
                    onChange={(e) => update({ quietStartHour: Number(e.target.value) })}
                    data-control="quiet-start"
                  >
                    {HOURS.map((h) => (
                      <option key={h} value={h}>{h}時</option>
                    ))}
                  </select>
                </label>
                <span aria-hidden>〜</span>
                <label className="flex items-center gap-1">
                  <span className="text-xs font-bold">おわり</span>
                  <select
                    className="min-h-10 rounded-lg border bg-white px-2 text-sm"
                    value={prefs.quietEndHour}
                    onChange={(e) => update({ quietEndHour: Number(e.target.value) })}
                    data-control="quiet-end"
                  >
                    {HOURS.map((h) => (
                      <option key={h} value={h}>{h}時</option>
                    ))}
                  </select>
                </label>
              </div>
            )}
            {prefs.quietHoursEnabled && prefs.quietStartHour === prefs.quietEndHour && (
              <p className="text-muted-foreground mt-1 text-xs leading-5">はじまりとおわりが同じ時刻のときは、おやすみ時間は使われません。</p>
            )}
            <p className="text-muted-foreground mt-1 text-xs leading-5">毎朝の確認は7時ごろです。7時を含めると、その朝は送られません。</p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => void save()}
              className="min-h-11 rounded-full px-5 text-sm font-bold disabled:opacity-60"
              style={{ background: "#E4682C", color: "#FFFFFF" }}
              data-control="save-notify-prefs"
            >
              {busy ? "保存しています…" : "保存する"}
            </button>
            <span role="status" className="text-xs font-bold" style={{ color: error ? "#B91C1C" : "#166534" }} data-notify-prefs="feedback">
              {error || message}
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
