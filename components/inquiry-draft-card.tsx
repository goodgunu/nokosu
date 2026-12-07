"use client";

import { useEffect, useMemo, useState } from "react";
import { buildInquiry, INQUIRY_TEMPLATES, type InquiryId } from "@/lib/inquiry-templates";
import type { ArchiveRecord } from "@/lib/types";

const NAME_KEY = "nokosu-inquiry-name";

// 問い合わせ文の下書き。コピーするだけで、こちらからは送りません
export function InquiryDraftCard({ record }: { record: ArchiveRecord }) {
  const [kind, setKind] = useState<InquiryId>("stock");
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [copied, setCopied] = useState("");

  useEffect(() => {
    try {
      setName(localStorage.getItem(NAME_KEY) ?? "");
    } catch {}
  }, []);

  const draft = useMemo(() => buildInquiry(kind, record, name), [kind, record, name]);
  useEffect(() => setText(draft), [draft]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied("コピーしました。メールや問い合わせフォームに貼り付けて送ってください。");
    } catch {
      setCopied("コピーできませんでした。文章を長押しして選んでください。");
    }
  }

  return (
    <section className="mt-4 rounded-xl border bg-card p-4 shadow-sm" style={{ borderColor: "#F0C8AE" }} data-section="inquiry-draft">
      <h2 className="text-sm font-bold">問い合わせの下書き</h2>
      <p className="text-muted-foreground mt-1 text-xs leading-5">車名と価格を入れた文をコピーできます。送るのはご自身です（のこすからは送りません）。</p>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="下書きの種類">
        {INQUIRY_TEMPLATES.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={kind === item.id}
            onClick={() => {
              setKind(item.id);
              setCopied("");
            }}
            className={`min-h-11 rounded-full border px-3 text-xs font-bold ${kind === item.id ? "border-[#E4682C] bg-[#E4682C] text-white" : "border-border bg-card text-[#7A2E0B]"}`}
            data-inquiry={item.id}
          >
            {item.label}
          </button>
        ))}
      </div>
      <label className="mt-3 flex flex-col gap-1 text-xs font-bold">
        <span className="text-muted-foreground">お名前（この端末にだけ覚えます）</span>
        <input
          value={name}
          maxLength={40}
          onChange={(event) => {
            setName(event.target.value);
            try {
              localStorage.setItem(NAME_KEY, event.target.value);
            } catch {}
          }}
          className="min-h-11 rounded-lg border bg-background px-3 text-sm font-normal"
          placeholder="例：山田"
        />
      </label>
      <textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        rows={9}
        className="mt-3 w-full rounded-lg border bg-background p-3 text-sm leading-6"
        aria-label="下書きの文章"
      />
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => void copy()} className="min-h-11 rounded-full px-5 text-sm font-bold text-white" style={{ background: "#E4682C" }} data-control="copy-inquiry">
          文章をコピーする
        </button>
        <p className="text-muted-foreground text-xs" aria-live="polite">{copied}</p>
      </div>
    </section>
  );
}
