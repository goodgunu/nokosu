"use client";

import { useCallback, useId, useState, type ComponentPropsWithRef, type ReactNode } from "react";

/** 震えの合図（data-shake に入れる値）。phase が変わるたびに a と b が入れ替わるので、同じ要素でも毎回動き直します */
export function shakeAttr(phase: number): "a" | "b" | undefined {
  if (!phase || phase < 1) return undefined;
  return phase % 2 === 1 ? "a" : "b";
}

/**
 * 小さく震える動き（transform だけ）を、好きな要素に付けるフック。
 *
 * const sh = useShake();
 * <form {...sh.props} onSubmit={(e) => { if (!ok) { e.preventDefault(); sh.shake(); } }}>
 *
 * 「視差効果を減らす」の人には震えません。
 */
export function useShake() {
  const [phase, setPhase] = useState(0);
  const shake = useCallback(() => setPhase((p) => p + 1), []);
  return { shake, props: { "data-shake": shakeAttr(phase) } as { "data-shake": "a" | "b" | undefined } };
}

type FieldOwnProps = {
  /** 入力欄の名前（フォーカス・入力済みで上に小さく浮きます） */
  label: ReactNode;
  /** エラー文。付くと赤い印（aria-invalid）になり、欄が小さく震えます */
  error?: string | null;
  /** 補足の説明（エラーが無い時に出ます） */
  hint?: string;
  /** 値を変えずに、もう一度震わせたい時に数字を増やします */
  shake?: number;
  /** "input"（標準）か "textarea" */
  as?: "input" | "textarea";
  /** 外側の箱のクラス */
  wrapperClassName?: string;
};

export type FloatingFieldProps = FieldOwnProps &
  Omit<ComponentPropsWithRef<"input">, keyof FieldOwnProps | "placeholder"> & { rows?: number };

/**
 * フローティングラベルの入力欄。ラベルは欄の中にあって、フォーカスか入力があると transform で上に小さく浮きます。
 * 値の管理は普通の input と同じ（value / onChange でも defaultValue でも OK）。className は input 本体に付きます。
 * エラー文の行は最初から高さを確保してあるので、エラーが出ても画面はずれません。
 *
 * <FloatingField label="お名前" name="name" autoComplete="name" required error={errors.name} className="rounded-xl border px-3" />
 * <FloatingField as="textarea" rows={4} label="お問い合わせ内容" name="body" />
 */
export function FloatingField(props: FloatingFieldProps) {
  const { label, error, hint, shake = 0, as = "input", wrapperClassName, className, id, ref, rows, ...rest } = props;
  const auto = useId();
  const fieldId = id ?? `ff-${auto}`;
  const msgId = `${fieldId}-msg`;
  // エラーが付いた時・shake が増えた時に、描く時点で震えの合図を進める（React の推奨パターン）
  const sig = `${error ? 1 : 0}|${shake}`;
  const [prevSig, setPrevSig] = useState(sig);
  const [phase, setPhase] = useState(0);
  if (sig !== prevSig) {
    setPrevSig(sig);
    if (error) setPhase((p) => p + 1);
  }
  const message = error || hint;
  const common = {
    id: fieldId,
    placeholder: " ",
    "aria-invalid": error ? true : undefined,
    "aria-describedby": message ? msgId : undefined,
    className: className ? `motion-field-control ${className}` : "motion-field-control",
  };
  return (
    <div className={wrapperClassName ? `motion-field-wrap ${wrapperClassName}` : "motion-field-wrap"}>
      <div className="motion-field" data-invalid={error ? "" : undefined} data-shake={shakeAttr(phase)}>
        {as === "textarea" ? (
          <textarea {...(rest as object)} {...common} rows={rows ?? 3} ref={ref as never} />
        ) : (
          <input {...rest} {...common} ref={ref} />
        )}
        <label htmlFor={fieldId} className="motion-field-label">
          {label}
        </label>
      </div>
      <p id={msgId} className="motion-field-msg" data-error={error ? "" : undefined} role={error ? "alert" : undefined}>
        {message}
      </p>
    </div>
  );
}
