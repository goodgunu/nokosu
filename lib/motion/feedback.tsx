import type { ComponentPropsWithoutRef, CSSProperties } from "react";

export type CheckMarkProps = Omit<ComponentPropsWithoutRef<"svg">, "children"> & {
  /** 見た目の大きさ（px。標準 16） */
  size?: number;
  /** 読み上げ用の短い説明（付けると aria-hidden は外れます） */
  label?: string;
};

/**
 * 保存成功やステータス変更のときに出すチェック。線がすっと描かれて、軽く弾みます。
 * 「視差効果を減らす」では最初から描ききった印だけが見えます。
 *
 * {saved && <CheckMark size={16} label="保存しました" />}
 */
export function CheckMark({ size = 16, label, className, style, ...rest }: CheckMarkProps) {
  const cls = className ? `motion-check-draw ${className}` : "motion-check-draw";
  return (
    <svg
      {...rest}
      className={cls}
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      style={{ width: size, height: size, ...(style as CSSProperties | undefined) }}
    >
      <path
        className="motion-check-path"
        d="M3.2 8.3 6.6 11.6 12.8 4.4"
        pathLength="1"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
